// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Realtime playback: one audio thread owns the cpal output stream. The
// project snapshot is swapped lock-free (ArcSwap); transport uses atomics.
// The mixer runs at 48 kHz and is resampled (cubic) to the device rate.
use crate::model::Project;
use crate::render::{resolve, Meters, Mixer, RtProject};
use crate::samples::{self, Store, SR};
use arc_swap::{ArcSwap, ArcSwapOption};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::atomic::{AtomicBool, AtomicI64, AtomicU32, Ordering};
use std::sync::{mpsc, Arc, Mutex, OnceLock};
use tauri::{AppHandle, Emitter};

const NO_SEEK: i64 = i64::MIN;

pub struct Shared {
    pub rt: ArcSwap<RtProject>,
    pub playing: AtomicBool,
    pub pos: AtomicI64,
    pub seek: AtomicI64,
    pub meters: Meters,
    pub preview: ArcSwapOption<Vec<f32>>,
    pub preview_pos: AtomicI64,
    pub dev_rate: AtomicU32,
    pub dev_name: Mutex<String>,
    pub error: Mutex<Option<String>>,
}

enum Cmd {
    Open(String),
}

pub struct Engine {
    pub shared: Arc<Shared>,
    pub store: Arc<Store>,
    project: Mutex<Project>,
    tx: Mutex<mpsc::Sender<Cmd>>,
    pub app: OnceLock<AppHandle>,
}

impl Engine {
    pub fn new(store: Arc<Store>) -> Arc<Self> {
        let shared = Arc::new(Shared {
            rt: ArcSwap::from_pointee(RtProject::empty()),
            playing: AtomicBool::new(false),
            pos: AtomicI64::new(0),
            seek: AtomicI64::new(NO_SEEK),
            meters: Meters::new(),
            preview: ArcSwapOption::empty(),
            preview_pos: AtomicI64::new(0),
            dev_rate: AtomicU32::new(0),
            dev_name: Mutex::new(String::new()),
            error: Mutex::new(None),
        });
        let (tx, rx) = mpsc::channel();
        let sh = shared.clone();
        std::thread::Builder::new()
            .name("slaxxjam-audio".into())
            .spawn(move || audio_thread(sh, rx))
            .expect("audio thread");
        Arc::new(Engine { shared, store, project: Mutex::new(Project::default()), tx: Mutex::new(tx), app: OnceLock::new() })
    }

    pub fn open_device(&self, name: &str) {
        let _ = self.tx.lock().unwrap().send(Cmd::Open(name.to_string()));
    }

    pub fn set_project(self: &Arc<Self>, p: Project) {
        *self.project.lock().unwrap() = p;
        self.refresh();
    }

    pub fn project(&self) -> Project {
        self.project.lock().unwrap().clone()
    }

    /// Re-resolves the current project, starting background stretch jobs
    /// for clips whose tempo version is missing.
    pub fn refresh(self: &Arc<Self>) {
        let p = self.project.lock().unwrap().clone();
        let (rt, missing) = resolve(&p, &self.store);
        self.shared.rt.store(Arc::new(rt));
        for m in missing {
            if !self.store.begin_job(&m.sample_id, m.factor) {
                continue;
            }
            let me = self.clone();
            std::thread::spawn(move || {
                let buf = me.store.get(&m.sample_id).map(|s| Arc::new(samples::stretch(&s.data, m.factor)));
                me.store.finish_job(&m.sample_id, m.factor, buf);
                me.refresh();
                if let Some(app) = me.app.get() {
                    let _ = app.emit("stretch-done", me.store.pending_count());
                }
            });
        }
    }

    pub fn play(&self, from_sec: Option<f64>) {
        if let Some(s) = from_sec {
            self.seek(s);
        }
        self.shared.playing.store(true, Ordering::SeqCst);
    }
    pub fn stop(&self) {
        self.shared.playing.store(false, Ordering::SeqCst);
    }
    pub fn seek(&self, sec: f64) {
        let f = (sec.max(0.0) * SR as f64) as i64;
        self.shared.pos.store(f, Ordering::SeqCst);
        self.shared.seek.store(f, Ordering::SeqCst);
    }
    pub fn preview(&self, data: Option<Arc<Vec<f32>>>) {
        self.shared.preview_pos.store(0, Ordering::SeqCst);
        self.shared.preview.store(data);
    }
}

fn host() -> cpal::Host {
    #[cfg(target_os = "linux")]
    {
        if let Ok(h) = cpal::host_from_id(cpal::HostId::PulseAudio) {
            if h.default_output_device().is_some() {
                return h;
            }
        }
    }
    cpal::default_host()
}

fn dev_name(d: &cpal::Device) -> String {
    d.description()
        .map(|x| x.name().to_string())
        .unwrap_or_else(|_| d.id().map(|i| i.to_string()).unwrap_or_default())
}

pub fn list_devices() -> Vec<String> {
    let h = host();
    let mut v: Vec<String> = h.output_devices().map(|it| it.map(|d| dev_name(&d)).collect()).unwrap_or_default();
    v.dedup();
    v
}

fn audio_thread(sh: Arc<Shared>, rx: mpsc::Receiver<Cmd>) {
    let mut _stream: Option<cpal::Stream> = None;
    while let Ok(cmd) = rx.recv() {
        match cmd {
            Cmd::Open(name) => {
                _stream = None;
                match open(&sh, &name) {
                    Ok(s) => {
                        _stream = Some(s);
                        *sh.error.lock().unwrap() = None;
                    }
                    Err(e) => {
                        *sh.error.lock().unwrap() = Some(e);
                        sh.dev_rate.store(0, Ordering::SeqCst);
                    }
                }
            }
        }
    }
}

fn open(sh: &Arc<Shared>, name: &str) -> Result<cpal::Stream, String> {
    let host = host();
    let mut dev = None;
    if !name.is_empty() {
        if let Ok(mut it) = host.output_devices() {
            dev = it.find(|d| dev_name(d) == name);
        }
    }
    let dev = dev.or_else(|| host.default_output_device()).ok_or("Kein Audio-Ausgabegerät / no audio output device")?;
    let cfg = dev.default_output_config().map_err(|e| e.to_string())?;
    let fmt = cfg.sample_format();
    let config: cpal::StreamConfig = cfg.into();
    let channels = config.channels as usize;
    let rate = config.sample_rate as u32;
    sh.dev_rate.store(rate, Ordering::SeqCst);
    *sh.dev_name.lock().unwrap() = dev_name(&dev);
    let mut gen = Gen::new(sh.clone(), rate);
    let sh2 = sh.clone();
    let stream = dev
        .build_output_stream_raw(
            config,
            fmt,
            move |data: &mut cpal::Data, _: &cpal::OutputCallbackInfo| gen.fill(data, channels),
            move |err| {
                *sh2.error.lock().unwrap() = Some(err.to_string());
            },
            None,
        )
        .map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    Ok(stream)
}

struct Gen {
    sh: Arc<Shared>,
    mixer: Mixer,
    pos: i64,
    ratio: f64,
    st: Vec<f32>,
    scratch: Vec<f32>,
    rbuf: Vec<f32>,
    rlen: usize,
    rpos: f64,
}

impl Gen {
    fn new(sh: Arc<Shared>, dev_rate: u32) -> Self {
        let pos = sh.pos.load(Ordering::SeqCst);
        let mut g = Gen {
            sh,
            mixer: Mixer::default(),
            pos,
            ratio: SR as f64 / dev_rate.max(1) as f64,
            st: Vec::new(),
            scratch: vec![0.0; 512 * 2],
            rbuf: Vec::new(),
            rlen: 0,
            rpos: 0.0,
        };
        g.reset();
        g
    }

    fn reset(&mut self) {
        self.rbuf.clear();
        self.rbuf.extend_from_slice(&[0.0, 0.0]);
        self.rlen = 1;
        self.rpos = 1.0;
    }

    /// Renders n frames at the internal rate.
    fn pull(&mut self, n: usize, dst: &mut [f32]) {
        let rt = self.sh.rt.load();
        if self.sh.playing.load(Ordering::Relaxed) {
            let mut done = 0usize;
            let mut guard = 0;
            while done < n && guard < 8 {
                guard += 1;
                let mut chunk = n - done;
                let before = rt.loop_on && self.pos < rt.loop_end;
                if before {
                    chunk = chunk.min((rt.loop_end - self.pos) as usize);
                }
                if chunk > 0 {
                    self.mixer.render(&rt, self.pos, &mut dst[done * 2..], chunk, Some(&self.sh.meters), true);
                    self.pos += chunk as i64;
                    done += chunk;
                }
                if before && self.pos >= rt.loop_end {
                    self.pos = rt.loop_start;
                }
            }
            if done < n {
                dst[done * 2..n * 2].fill(0.0);
            }
            self.sh.pos.store(self.pos, Ordering::Relaxed);
        } else {
            dst[..n * 2].fill(0.0);
        }
        // sample preview (pool / browser)
        if let Some(pv) = self.sh.preview.load_full() {
            let mut pp = self.sh.preview_pos.load(Ordering::Relaxed) as usize;
            let frames = pv.len() / 2;
            for i in 0..n {
                if pp >= frames {
                    break;
                }
                dst[i * 2] += pv[pp * 2] * 0.85;
                dst[i * 2 + 1] += pv[pp * 2 + 1] * 0.85;
                pp += 1;
            }
            if pp >= frames {
                self.sh.preview.store(None);
            }
            self.sh.preview_pos.store(pp as i64, Ordering::Relaxed);
        }
    }

    fn produce(&mut self, n: usize) {
        let s = self.sh.seek.swap(NO_SEEK, Ordering::SeqCst);
        if s != NO_SEEK {
            self.pos = s;
            self.reset();
        }
        if self.st.len() < n * 2 {
            self.st.resize(n * 2, 0.0);
        }
        if (self.ratio - 1.0).abs() < 1e-9 {
            let mut st = std::mem::take(&mut self.st);
            let mut done = 0;
            while done < n {
                let c = (n - done).min(4096);
                self.pull(c, &mut st[done * 2..]);
                done += c;
            }
            self.st = st;
            return;
        }
        for i in 0..n {
            loop {
                let idx = self.rpos.floor() as usize;
                if idx + 2 < self.rlen {
                    break;
                }
                let keep = idx.saturating_sub(1);
                if keep > 0 {
                    self.rbuf.drain(..keep * 2);
                    self.rlen -= keep;
                    self.rpos -= keep as f64;
                }
                let add = 256;
                let mut sc = std::mem::take(&mut self.scratch);
                if sc.len() < add * 2 {
                    sc.resize(add * 2, 0.0);
                }
                self.pull(add, &mut sc);
                self.rbuf.extend_from_slice(&sc[..add * 2]);
                self.scratch = sc;
                self.rlen += add;
            }
            let i0 = self.rpos.floor() as usize;
            let t = (self.rpos - i0 as f64) as f32;
            for ch in 0..2 {
                let y0 = self.rbuf[(i0 - 1) * 2 + ch];
                let y1 = self.rbuf[i0 * 2 + ch];
                let y2 = self.rbuf[(i0 + 1) * 2 + ch];
                let y3 = self.rbuf[(i0 + 2) * 2 + ch];
                // Catmull-Rom
                let a = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
                let b = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
                let c = -0.5 * y0 + 0.5 * y2;
                self.st[i * 2 + ch] = ((a * t + b) * t + c) * t + y1;
            }
            self.rpos += self.ratio;
        }
    }

    fn fill(&mut self, data: &mut cpal::Data, channels: usize) {
        let channels = channels.max(1);
        let frames = data.len() / channels;
        self.produce(frames);
        let st = &self.st;
        let get = |f: usize, c: usize| -> f32 {
            let l = st[f * 2];
            let r = st[f * 2 + 1];
            let v = if channels == 1 { (l + r) * 0.5 } else if c == 0 { l } else if c == 1 { r } else { 0.0 };
            v.clamp(-1.0, 1.0)
        };
        use cpal::SampleFormat as F;
        match data.sample_format() {
            F::F32 => {
                if let Some(s) = data.as_slice_mut::<f32>() {
                    for (i, x) in s.iter_mut().enumerate() {
                        *x = get(i / channels, i % channels);
                    }
                }
            }
            F::F64 => {
                if let Some(s) = data.as_slice_mut::<f64>() {
                    for (i, x) in s.iter_mut().enumerate() {
                        *x = get(i / channels, i % channels) as f64;
                    }
                }
            }
            F::I16 => {
                if let Some(s) = data.as_slice_mut::<i16>() {
                    for (i, x) in s.iter_mut().enumerate() {
                        *x = (get(i / channels, i % channels) * 32767.0) as i16;
                    }
                }
            }
            F::U16 => {
                if let Some(s) = data.as_slice_mut::<u16>() {
                    for (i, x) in s.iter_mut().enumerate() {
                        *x = ((get(i / channels, i % channels) * 32767.0) as i32 + 32768) as u16;
                    }
                }
            }
            F::I32 => {
                if let Some(s) = data.as_slice_mut::<i32>() {
                    for (i, x) in s.iter_mut().enumerate() {
                        *x = (get(i / channels, i % channels) as f64 * 2147483647.0) as i32;
                    }
                }
            }
            _ => {
                // unsupported format: silence
            }
        }
    }
}
