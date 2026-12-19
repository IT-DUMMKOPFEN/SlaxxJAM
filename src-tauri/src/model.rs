// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Project model as sent by the user interface (subset the engine needs).
use serde::Deserialize;

#[derive(Deserialize, Clone, Debug)]
#[serde(default, rename_all = "camelCase")]
pub struct Project {
    pub bpm: f64,
    pub beats_per_bar: u32,
    pub stretch_all: bool,
    pub master_gain: f64,
    pub metronome: bool,
    #[serde(rename = "loop")]
    pub loop_range: LoopRange,
    pub tracks: Vec<Track>,
    pub clips: Vec<Clip>,
}

impl Default for Project {
    fn default() -> Self {
        Project {
            bpm: 120.0,
            beats_per_bar: 4,
            stretch_all: true,
            master_gain: 0.0,
            metronome: false,
            loop_range: LoopRange::default(),
            tracks: Vec::new(),
            clips: Vec::new(),
        }
    }
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct LoopRange {
    pub on: bool,
    pub start: f64, // beats
    pub end: f64,   // beats
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct Track {
    pub id: String,
    pub gain: f64, // dB
    pub pan: f64,  // -1 .. 1
    pub mute: bool,
    pub solo: bool,
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Clip {
    pub id: String,
    pub track_id: String,
    pub sample_id: String,
    pub start: f64,  // beats
    pub offset: f64, // seconds into the source
    pub length: f64, // seconds of source used
    pub gain: f64,   // dB
    pub fade_in: f64,  // seconds on the timeline
    pub fade_out: f64, // seconds on the timeline
    pub reverse: bool,
    pub stretch: bool,
    pub src_bpm: Option<f64>,
    pub muted: bool,
}

pub fn db(v: f64) -> f32 {
    if v <= -80.0 {
        0.0
    } else {
        10f64.powf(v / 20.0) as f32
    }
}

impl Project {
    pub fn bpm(&self) -> f64 {
        self.bpm.clamp(20.0, 400.0)
    }
    /// Time-stretch factor of a clip (timeline length / source length).
    pub fn factor(&self, c: &Clip) -> f64 {
        if self.stretch_all && c.stretch {
            if let Some(b) = c.src_bpm {
                if b > 20.0 && b < 400.0 {
                    let f = b / self.bpm();
                    if (f - 1.0).abs() > 1e-4 {
                        return f;
                    }
                }
            }
        }
        1.0
    }
    pub fn beat_secs(&self) -> f64 {
        60.0 / self.bpm()
    }
}
