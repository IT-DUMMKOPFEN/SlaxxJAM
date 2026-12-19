// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// The mixer: turns a resolved project into stereo audio. Used for realtime
// playback and for the offline export (identical sound).
use crate::model::{db, Project};
use crate::samples::{Buf, Store, SR};
use std::sync::atomic::{AtomicU32, Ordering};

pub const MAX_TRACKS: usize = 32;

pub struct RtClip {
    pub track: usize,
    pub start: i64, // timeline frame
    pub dur: i64,   // timeline frames
    pub off: i64,   // frame offset inside buf
    pub buf: Buf,
    pub gain: f32,
    pub fade_in: i64,
    pub fade_out: i64,
    pub reverse: bool,
}

pub struct RtTrack {
    pub gl: f32,
    pub gr: f32,
    pub audible: bool,
}

pub struct RtProject {
    pub clips: Vec<RtClip>,
    pub tracks: Vec<RtTrack>,
    pub master: f32,
    pub bpm: f64,
    pub bpb: u32,
    pub metronome: bool,
    pub loop_on: bool,
    pub loop_start: i64,
    pub loop_end: i64,
    /// last frame of the song (end of the last clip)
    pub end: i64,
}

impl RtProject {
    pub fn empty() -> Self {
        RtProject {
            clips: vec![],
            tracks: vec![],
            master: 1.0,
            bpm: 120.0,
            bpb: 4,
            metronome: false,
            loop_on: false,
            loop_start: 0,
            loop_end: 0,
            end: 0,
        }
    }
}

/// A clip whose tempo version is not computed yet.
pub struct Missing {
    pub sample_id: String,
    pub factor: f64,
}

/// Resolves the project against the sample store. Clips whose stretched
/// version is missing are skipped and reported.
pub fn resolve(p: &Project, store: &Store) -> (RtProject, Vec<Missing>) {
    let sr = SR as f64;
    let bs = p.beat_secs();
    let any_solo = p.tracks.iter().any(|t| t.solo);
    let tracks: Vec<RtTrack> = p
        .tracks
        .iter()
        .take(MAX_TRACKS)
        .map(|t| {
            let g = db(t.gain);
            let pan = t.pan.clamp(-1.0, 1.0) as f32;
            RtTrack {
                gl: g * (1.0 - pan).min(1.0),
                gr: g * (1.0 + pan).min(1.0),
                audible: !t.mute && (!any_solo || t.solo),
            }
        })
        .collect();
    let mut clips = Vec::new();
    let mut missing = Vec::new();
    let mut end = 0i64;
    for c in &p.clips {
        let Some(ti) = p.tracks.iter().take(MAX_TRACKS).position(|t| t.id == c.track_id) else { continue };
        let Some(s) = store.get(&c.sample_id) else { continue };
        let f = p.factor(c);
        let buf = if f == 1.0 {
            s.data.clone()
        } else if let Some(b) = store.stretched(&c.sample_id, f) {
            b
        } else {
            if !missing.iter().any(|m: &Missing| m.sample_id == c.sample_id && (m.factor - f).abs() < 1e-6) {
                missing.push(Missing { sample_id: c.sample_id.clone(), factor: f });
            }
            continue;
        };
        let start = (c.start * bs * sr).round() as i64;
        let dur = (c.length.max(0.0) * f * sr).round() as i64;
        let fin = c.start * bs + c.length * f;
        end = end.max((fin * sr) as i64);
        if dur <= 0 || c.muted {
            continue;
        }
        clips.push(RtClip {
            track: ti,
            start,
            dur,
            off: (c.offset.max(0.0) * f * sr).round() as i64,
            buf,
            gain: db(c.gain),
            fade_in: (c.fade_in.max(0.0) * sr) as i64,
            fade_out: (c.fade_out.max(0.0) * sr) as i64,
            reverse: c.reverse,
        });
    }
    let lr = &p.loop_range;
    let rt = RtProject {
        clips,
        tracks,
        master: db(p.master_gain),
        bpm: p.bpm(),
        bpb: p.beats_per_bar.max(1),
        metronome: p.metronome,
        loop_on: lr.on && lr.end > lr.start,
        loop_start: (lr.start.max(0.0) * bs * sr) as i64,
        loop_end: (lr.end.max(0.0) * bs * sr) as i64,
        end,
    };
    (rt, missing)
}

#[inline]
fn smooth(x: f32) -> f32 {
    let x = x.clamp(0.0, 1.0);
    x * x * (3.0 - 2.0 * x)
}

/// Peak meters: 32 tracks + master L/R (max since last read).
pub struct Meters {
    pub v: Vec<AtomicU32>,
}

impl Meters {
    pub fn new() -> Self {
        Meters { v: (0..MAX_TRACKS + 2).map(|_| AtomicU32::new(0)).collect() }
    }
    pub fn put(&self, i: usize, x: f32) {
        let slot = &self.v[i];
        let mut cur = slot.load(Ordering::Relaxed);
        while f32::from_bits(cur) < x {
            match slot.compare_exchange_weak(cur, x.to_bits(), Ordering::Relaxed, Ordering::Relaxed) {
                Ok(_) => return,
                Err(c) => cur = c,
            }
        }
    }
    pub fn take(&self) -> Vec<f32> {
        self.v.iter().map(|s| f32::from_bits(s.swap(0, Ordering::Relaxed))).collect()
    }
}

#[derive(Default)]
pub struct Mixer {
    tb: Vec<f32>,
}

impl Mixer {
    /// Renders `n` frames starting at timeline frame `start` into `out`
    /// (stereo interleaved, overwritten).
    pub fn render(&mut self, p: &RtProject, start: i64, out: &mut [f32], n: usize, meters: Option<&Meters>, realtime: bool) {
        let out = &mut out[..n * 2];
        out.fill(0.0);
        let nt = p.tracks.len();
        if self.tb.len() < nt * n * 2 {
            self.tb.resize(nt * n * 2, 0.0);
        }
        let tb = &mut self.tb[..nt * n * 2];
        tb.fill(0.0);
        let end = start + n as i64;
        for c in &p.clips {
            if c.track >= nt || !p.tracks[c.track].audible {
                continue;
            }
            let ce = c.start + c.dur;
            if ce <= start || c.start >= end {
                continue;
            }
            let a = start.max(c.start);
            let b = end.min(ce);
            let frames = (c.buf.len() / 2) as i64;
            let base = c.track * n * 2;
            let buf = &c.buf;
            for t in a..b {
                let lt = t - c.start;
                let src = if c.reverse { c.off + c.dur - 1 - lt } else { c.off + lt };
                if src < 0 || src >= frames {
                    continue;
                }
                let mut g = c.gain;
                if c.fade_in > 0 && lt < c.fade_in {
                    g *= smooth(lt as f32 / c.fade_in as f32);
                }
                let rem = c.dur - lt;
                if c.fade_out > 0 && rem < c.fade_out {
                    g *= smooth(rem as f32 / c.fade_out as f32);
                }
                let o = base + ((t - start) as usize) * 2;
                let s = (src as usize) * 2;
                tb[o] += buf[s] * g;
                tb[o + 1] += buf[s + 1] * g;
            }
        }
        let mut ml = 0f32;
        let mut mr = 0f32;
        for (ti, tr) in p.tracks.iter().enumerate() {
            if !tr.audible {
                continue;
            }
            let base = ti * n * 2;
            let mut pk = 0f32;
            for i in 0..n {
                let l = tb[base + i * 2] * tr.gl;
                let r = tb[base + i * 2 + 1] * tr.gr;
                pk = pk.max(l.abs()).max(r.abs());
                out[i * 2] += l;
                out[i * 2 + 1] += r;
            }
            if let Some(m) = meters {
                m.put(ti, pk);
            }
        }
        for i in 0..n {
            out[i * 2] *= p.master;
            out[i * 2 + 1] *= p.master;
            ml = ml.max(out[i * 2].abs());
            mr = mr.max(out[i * 2 + 1].abs());
        }
        if realtime && p.metronome {
            let spb = 60.0 / p.bpm * SR as f64;
            let len = (0.035 * SR as f64) as i64;
            for i in 0..n {
                let t = start + i as i64;
                if t < 0 {
                    continue;
                }
                let k = (t as f64 / spb).floor();
                let bstart = (k * spb).round() as i64;
                let ph = t - bstart;
                if ph >= 0 && ph < len {
                    let accent = (k as i64) % (p.bpb as i64) == 0;
                    let f = if accent { 1760.0 } else { 1320.0 };
                    let tt = ph as f32 / SR as f32;
                    let env = (-tt * 120.0).exp();
                    let v = (std::f32::consts::TAU * f * tt).sin() * env * if accent { 0.45 } else { 0.3 };
                    out[i * 2] += v;
                    out[i * 2 + 1] += v;
                }
            }
        }
        if let Some(m) = meters {
            m.put(MAX_TRACKS, ml);
            m.put(MAX_TRACKS + 1, mr);
        }
    }
}
