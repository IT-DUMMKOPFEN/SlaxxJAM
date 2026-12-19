// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Sample pool: decoding (via ffmpeg), waveform peaks, tempo detection and
// the cache of time-stretched versions (Signalsmith Stretch – keeps pitch).
use crate::ffmpeg;
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, Mutex};

/// Internal sample rate of the whole engine (stereo, f32 interleaved).
pub const SR: u32 = 48000;
pub const PEAK_BLOCK: usize = 256;

pub type Buf = Arc<Vec<f32>>;

#[allow(dead_code)]
pub struct Sample {
    pub id: String,
    pub path: PathBuf,
    pub data: Buf,
}

impl Sample {
    pub fn frames(&self) -> usize {
        self.data.len() / 2
    }
}

#[derive(Default)]
pub struct Store {
    samples: Mutex<HashMap<String, Arc<Sample>>>,
    stretched: Mutex<HashMap<(String, i64), Buf>>,
    pending: Mutex<HashSet<(String, i64)>>,
}

pub fn factor_key(f: f64) -> i64 {
    (f * 100000.0).round() as i64
}

impl Store {
    pub fn get(&self, id: &str) -> Option<Arc<Sample>> {
        self.samples.lock().unwrap().get(id).cloned()
    }
    pub fn insert(&self, s: Sample) -> Arc<Sample> {
        let a = Arc::new(s);
        let mut st = self.stretched.lock().unwrap();
        st.retain(|k, _| k.0 != a.id);
        self.samples.lock().unwrap().insert(a.id.clone(), a.clone());
        a
    }
    pub fn remove(&self, id: &str) {
        self.samples.lock().unwrap().remove(id);
        self.stretched.lock().unwrap().retain(|k, _| k.0 != id);
    }
    pub fn clear(&self) {
        self.samples.lock().unwrap().clear();
        self.stretched.lock().unwrap().clear();
    }
    pub fn stretched(&self, id: &str, f: f64) -> Option<Buf> {
        self.stretched.lock().unwrap().get(&(id.to_string(), factor_key(f))).cloned()
    }
    /// Marks a stretch job as running; false if it already runs.
    pub fn begin_job(&self, id: &str, f: f64) -> bool {
        self.pending.lock().unwrap().insert((id.to_string(), factor_key(f)))
    }
    pub fn finish_job(&self, id: &str, f: f64, buf: Option<Buf>) {
        let k = (id.to_string(), factor_key(f));
        if let Some(b) = buf {
            let mut st = self.stretched.lock().unwrap();
            // keep the cache bounded: at most 3 tempo versions per sample
            let same: Vec<(String, i64)> = st.keys().filter(|x| x.0 == id).cloned().collect();
            if same.len() >= 3 {
                if let Some(old) = same.into_iter().next() {
                    st.remove(&old);
                }
            }
            st.insert(k.clone(), b);
        }
        self.pending.lock().unwrap().remove(&k);
    }
    pub fn pending_count(&self) -> usize {
        self.pending.lock().unwrap().len()
    }
}

/// Decodes any audio file ffmpeg understands to stereo f32 at SR.
pub fn decode(path: &Path) -> Result<Vec<f32>, String> {
    let ff = ffmpeg::path()?;
    let mut child = ffmpeg::command(ff)
        .args(["-v", "error", "-nostdin", "-i"])
        .arg(path)
        .args(["-vn", "-map", "0:a:0", "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "2", "-ar"])
        .arg(SR.to_string())
        .arg("pipe:1")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    let mut err = String::new();
    let mut stderr = child.stderr.take();
    let errt = std::thread::spawn(move || {
        let mut s = String::new();
        if let Some(e) = stderr.as_mut() {
            let _ = e.read_to_string(&mut s);
        }
        s
    });
    if let Some(mut out) = child.stdout.take() {
        out.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    }
    let status = child.wait().map_err(|e| e.to_string())?;
    if let Ok(s) = errt.join() {
        err = s;
    }
    if bytes.len() < 8 {
        let msg = err.lines().last().unwrap_or("").to_string();
        return Err(if msg.is_empty() { format!("decode failed ({status})") } else { msg });
    }
    let n = bytes.len() / 8 * 2;
    let mut v = Vec::with_capacity(n);
    for ch in bytes.chunks_exact(4).take(n) {
        let x = f32::from_le_bytes([ch[0], ch[1], ch[2], ch[3]]);
        v.push(if x.is_finite() { x } else { 0.0 });
    }
    Ok(v)
}

/// min/max per PEAK_BLOCK frames of the mono mix, quantised to i8.
pub fn peaks(data: &[f32]) -> Vec<u8> {
    let frames = data.len() / 2;
    let blocks = frames.div_ceil(PEAK_BLOCK);
    let mut out = Vec::with_capacity(blocks * 2);
    for b in 0..blocks {
        let a = b * PEAK_BLOCK;
        let e = (a + PEAK_BLOCK).min(frames);
        let (mut lo, mut hi) = (0f32, 0f32);
        for i in a..e {
            let m = (data[i * 2] + data[i * 2 + 1]) * 0.5;
            lo = lo.min(m);
            hi = hi.max(m);
        }
        out.push(((lo.clamp(-1.0, 1.0) * 127.0).round() as i8) as u8);
        out.push(((hi.clamp(-1.0, 1.0) * 127.0).round() as i8) as u8);
    }
    out
}

pub fn peak_abs(data: &[f32], from: usize, to: usize) -> f32 {
    let a = (from * 2).min(data.len());
    let e = (to * 2).min(data.len());
    data[a..e].iter().fold(0f32, |m, x| m.max(x.abs()))
}

pub struct Tempo {
    pub bpm: Option<f64>,
    pub confidence: f64,
    pub is_loop: bool,
}

/// Tempo detection: onset-strength envelope + autocorrelation comb with a
/// mild preference around 120 BPM, then snapped to an exact loop length if
/// the file length matches a whole number of bars.
pub fn detect_tempo(data: &[f32], beats_per_bar: u32) -> Tempo {
    let none = Tempo { bpm: None, confidence: 0.0, is_loop: false };
    let frames = data.len() / 2;
    let dur = frames as f64 / SR as f64;
    if dur < 1.0 {
        return none;
    }
    let hop = 512usize;
    let rate = SR as f64 / hop as f64;
    let use_frames = frames.min(SR as usize * 90);
    let nb = use_frames / hop;
    let mut env = Vec::with_capacity(nb);
    let mut prev = 0f32;
    for b in 0..nb {
        let mut e = 0f64;
        for i in b * hop..(b + 1) * hop {
            let m = (data[i * 2] + data[i * 2 + 1]) * 0.5;
            let d = m - prev; // simple high-pass: emphasises attacks
            prev = m;
            e += (d * d) as f64;
        }
        env.push((1.0 + 2000.0 * (e / hop as f64).sqrt()).ln());
    }
    let mut onset = vec![0f64; nb];
    for i in 1..nb {
        onset[i] = (env[i] - env[i - 1]).max(0.0);
    }
    // remove slowly varying part
    let w = 16usize;
    let mut sm = vec![0f64; nb];
    for i in 0..nb {
        let a = i.saturating_sub(w);
        let e = (i + w).min(nb - 1);
        let s: f64 = onset[a..=e].iter().sum();
        sm[i] = s / (e - a + 1) as f64;
    }
    for i in 0..nb {
        onset[i] = (onset[i] - sm[i]).max(0.0);
    }
    let energy: f64 = onset.iter().map(|x| x * x).sum();
    if energy <= 1e-9 || nb < 64 {
        return none;
    }
    let interp = |x: f64| -> f64 {
        let i = x.floor() as usize;
        if i + 1 >= nb {
            return 0.0;
        }
        let f = x - i as f64;
        onset[i] * (1.0 - f) + onset[i + 1] * f
    };
    let score = |bpm: f64| -> f64 {
        let lag = 60.0 / bpm * rate;
        let mut s = 0.0;
        for (k, wk) in [(1.0, 1.0), (2.0, 0.5), (3.0, 0.25), (4.0, 0.5)] {
            let l = lag * k;
            let mut acc = 0.0;
            let mut i = 0usize;
            while (i as f64) + l < nb as f64 - 1.0 {
                acc += onset[i] * interp(i as f64 + l);
                i += 1;
            }
            s += wk * acc;
        }
        s
    };
    let mut best = (0.0, 0.0);
    let mut sum = 0.0;
    let mut cnt = 0.0;
    let mut bpm: f64 = 60.0;
    while bpm <= 200.0 {
        let prior = (-0.5 * ((bpm / 120.0).log2() / 0.9).powi(2)).exp();
        let s = score(bpm) * (0.6 + 0.4 * prior);
        sum += s;
        cnt += 1.0;
        if s > best.1 {
            best = (bpm, s);
        }
        bpm += 0.25;
    }
    // refine
    let mut b = best.0;
    let mut bs = best.1;
    let mut x = best.0 - 0.3;
    while x <= best.0 + 0.3 {
        let s = score(x);
        if s > bs {
            bs = s;
            b = x;
        }
        x += 0.02;
    }
    // octave correction into the comfortable 75..165 range
    if b < 80.0 && score(b * 2.0) > 0.6 * score(b) {
        b *= 2.0;
    } else if b > 165.0 && score(b / 2.0) > 0.6 * score(b) {
        b /= 2.0;
    }
    let conf = if sum > 0.0 { best.1 / (sum / cnt) } else { 0.0 };
    // no clear pulse (pads, speech, noise): better no tempo than a wrong one
    if conf < 2.5 {
        return Tempo { bpm: None, confidence: conf, is_loop: false };
    }
    // exact loop length?
    let bpb = beats_per_bar.max(1) as f64;
    for bars in [1.0, 2.0, 4.0, 8.0, 16.0, 32.0, 64.0] {
        let c = 60.0 * bars * bpb / dur;
        if !(60.0..=200.0).contains(&c) {
            continue;
        }
        for mult in [1.0, 2.0, 0.5] {
            let t = b * mult;
            if ((c - t) / t).abs() < 0.035 && (70.0..=190.0).contains(&c) {
                return Tempo { bpm: Some((c * 100.0).round() / 100.0), confidence: conf, is_loop: true };
            }
        }
    }
    if (b - b.round()).abs() < 0.15 {
        b = b.round();
    } else {
        b = (b * 10.0).round() / 10.0;
    }
    Tempo { bpm: Some(b), confidence: conf, is_loop: false }
}

/// Time-stretches stereo data by `factor` (output length = input × factor)
/// without changing the pitch.
pub fn stretch(data: &[f32], factor: f64) -> Vec<f32> {
    let frames = data.len() / 2;
    let out_frames = ((frames as f64) * factor).round().max(1.0) as usize;
    let mut out = vec![0f32; out_frames * 2];
    if frames < 16 {
        return out;
    }
    let mut st = signalsmith_stretch::Stretch::preset_default(2, SR);
    st.exact(data, &mut out);
    for x in out.iter_mut() {
        if !x.is_finite() {
            *x = 0.0;
        }
    }
    out
}

pub fn audio_ext(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    [".wav", ".mp3", ".flac", ".ogg", ".oga", ".aif", ".aiff", ".m4a", ".opus", ".wave"]
        .iter()
        .any(|e| n.ends_with(e))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore]
    fn tempo_report() {
        for f in std::env::var("SLAXX_FILES").unwrap_or_default().split(':').filter(|s| !s.is_empty()) {
            let d = super::decode(std::path::Path::new(f)).unwrap();
            let t = super::detect_tempo(&d, 4);
            println!("{f}: bpm={:?} conf={:.3} loop={}", t.bpm, t.confidence, t.is_loop);
        }
    }
}
