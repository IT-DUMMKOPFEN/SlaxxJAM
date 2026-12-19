// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Offline export: renders the song with the same mixer as the playback and
// writes WAV directly or MP3 / MP4 (720p with audio visualiser) via ffmpeg.
use crate::engine::Engine;
use crate::ffmpeg;
use crate::render::{resolve, Mixer};
use crate::samples::{self, SR};
use base64::Engine as _;
use serde::Deserialize;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

#[derive(Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct VideoOpts {
    pub background: String, // data:image/png;base64,... (1280x720, drawn by the UI)
    pub viz: String,        // bars | wave | spectrum | scope | none
    pub color: String,      // #rrggbb
    pub position: String,   // center | bottom
    pub mirror: bool,
    pub pulse: bool,
    pub vignette: bool,
    pub grain: bool,
    pub hue: bool,
    pub fade: bool,
    pub quality: String, // high | normal | small
}

#[derive(Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct ExportOpts {
    pub path: String,
    pub format: String, // wav | mp3 | mp4
    pub bits: u16,      // 16 | 24 | 32
    pub rate: u32,      // 44100 | 48000
    pub kbps: u32,
    pub normalize: bool,
    pub range: String, // all | loop
    pub tail: f64,
    pub title: String,
    pub artist: String,
    pub video: Option<VideoOpts>,
}

pub type Progress<'a> = &'a dyn Fn(&str, f64);

fn tmp_path(name: &str) -> PathBuf {
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    std::env::temp_dir().join(format!("slaxxjam_{stamp}_{name}"))
}

/// Renders the whole song (or the loop range) to stereo f32 at SR.
pub fn render_song(engine: &Arc<Engine>, o: &ExportOpts, cancel: &AtomicBool, prog: Progress) -> Result<Vec<f32>, String> {
    let p = engine.project();
    let store = &engine.store;
    let rt = loop {
        let (rt, missing) = resolve(&p, store);
        if missing.is_empty() {
            break rt;
        }
        prog("stretch", 0.0);
        for m in missing {
            if let Some(s) = store.get(&m.sample_id) {
                let buf = Arc::new(samples::stretch(&s.data, m.factor));
                store.begin_job(&m.sample_id, m.factor);
                store.finish_job(&m.sample_id, m.factor, Some(buf));
            }
            if cancel.load(Ordering::SeqCst) {
                return Err("cancel".into());
            }
        }
    };
    let (start, end) = if o.range == "loop" && rt.loop_end > rt.loop_start {
        (rt.loop_start, rt.loop_end)
    } else {
        (0, rt.end + (o.tail.clamp(0.0, 30.0) * SR as f64) as i64)
    };
    if end <= start || rt.clips.is_empty() {
        return Err("Nichts zu exportieren – keine Clips auf den Spuren. / Nothing to export – no clips on the tracks.".into());
    }
    let total = (end - start) as usize;
    let mut out = vec![0f32; total * 2];
    let mut mixer = Mixer::default();
    let block = 8192usize;
    let mut done = 0usize;
    while done < total {
        if cancel.load(Ordering::SeqCst) {
            return Err("cancel".into());
        }
        let n = (total - done).min(block);
        mixer.render(&rt, start + done as i64, &mut out[done * 2..], n, None, false);
        done += n;
        if (done / block) % 16 == 0 {
            prog("render", done as f64 / total as f64);
        }
    }
    if o.normalize {
        let pk = out.iter().fold(0f32, |m, x| m.max(x.abs()));
        if pk > 1e-6 {
            let g = 0.966 / pk; // -0.3 dBFS
            out.iter_mut().for_each(|x| *x *= g);
        }
    }
    Ok(out)
}

fn write_wav(path: &Path, data: &[f32], bits: u16) -> Result<(), String> {
    let spec = hound::WavSpec {
        channels: 2,
        sample_rate: SR,
        bits_per_sample: if bits == 32 { 32 } else { bits },
        sample_format: if bits == 32 { hound::SampleFormat::Float } else { hound::SampleFormat::Int },
    };
    let mut w = hound::WavWriter::create(path, spec).map_err(|e| e.to_string())?;
    match bits {
        32 => {
            for &x in data {
                w.write_sample(x).map_err(|e| e.to_string())?;
            }
        }
        24 => {
            for &x in data {
                w.write_sample((x.clamp(-1.0, 1.0) * 8_388_607.0) as i32).map_err(|e| e.to_string())?;
            }
        }
        _ => {
            // 16 bit with TPDF dither
            let mut seed: u32 = 0x1234_5678;
            let mut rnd = || {
                seed ^= seed << 13;
                seed ^= seed >> 17;
                seed ^= seed << 5;
                (seed as f32 / u32::MAX as f32) - 0.5
            };
            for &x in data {
                let d = (rnd() + rnd()) / 32768.0;
                w.write_sample(((x + d).clamp(-1.0, 1.0) * 32767.0).round() as i16).map_err(|e| e.to_string())?;
            }
        }
    }
    w.finalize().map_err(|e| e.to_string())
}

fn hex_color(s: &str) -> String {
    let h = s.trim_start_matches('#');
    if h.len() == 6 && h.chars().all(|c| c.is_ascii_hexdigit()) {
        format!("0x{h}")
    } else {
        "0x7fc4ff".into()
    }
}

/// Builds the ffmpeg filter graph for the MP4 export.
pub fn video_filter(v: &VideoOpts, dur: f64, bpm: f64) -> String {
    let col = hex_color(&v.color);
    let (vw, vh, viz) = match v.viz.as_str() {
        "wave" => (1100, 260, "showwaves=s=1100x260:mode=cline:rate=30:colors=white:draw=full".to_string()),
        "spectrum" => (1100, 320, "showspectrum=s=1100x320:slide=scroll:mode=combined:color=intensity:scale=log:fscale=log:legend=0".to_string()),
        "scope" => (440, 440, "avectorscope=s=440x440:rate=30:zoom=1.4:draw=line:rc=255:gc=255:bc=255:ac=255:rf=20:gf=20:bf=20:af=20".to_string()),
        "none" => (0, 0, String::new()),
        _ => (1100, 220, "showcqt=s=1100x220:r=30:axis_h=0:sono_h=0:bar_g=2:bar_v=22:cscheme=1|1|1|1|1|1:basefreq=40:endfreq=14000".to_string()),
    };
    let mut g = String::new();
    g.push_str("[1:a]asplit[aout][av];");
    // background (optionally pulsing on the beat)
    if v.pulse {
        let b = 60.0 / bpm.clamp(20.0, 400.0);
        g.push_str(&format!(
            "[0:v]scale=w='trunc(1280*(1+0.035*exp(-7*mod(t,{b:.6})))/2)*2':h=-2:eval=frame,crop=1280:720,setsar=1[bg];"
        ));
    } else {
        g.push_str("[0:v]scale=1280:720,setsar=1[bg];");
    }
    let mut last = "bg".to_string();
    if !viz.is_empty() {
        let mirror = v.mirror && v.viz != "scope";
        let mh = if mirror { vh * 2 } else { vh };
        let input = if v.viz == "scope" { "[av]" } else { "[av]aformat=channel_layouts=mono," };
        g.push_str(&format!("{input}{viz},fps=30,format=gray,lut=c0='min(255,val*1.8)'[m0];"));
        if mirror {
            g.push_str("[m0]split[ma][mb];[mb]vflip[mc];[ma][mc]vstack[m1];");
        } else {
            g.push_str("[m0]null[m1];");
        }
        g.push_str(&format!("color=c={col}:s={vw}x{mh}:r=30:d={dur:.3},format=rgba[col];[col][m1]alphamerge[viz];"));
        let y = if v.position == "bottom" { format!("H-h-{}", if mirror { 20 } else { 40 }) } else { "(H-h)/2".to_string() };
        g.push_str(&format!("[bg][viz]overlay=x=(W-w)/2:y={y}:shortest=1[v1];"));
        last = "v1".into();
    }
    let mut chain: Vec<String> = Vec::new();
    if v.vignette {
        chain.push("vignette=PI/4".into());
    }
    if v.grain {
        chain.push("noise=alls=12:allf=t".into());
    }
    if v.hue {
        chain.push("hue=h=t*24".into());
    }
    if v.fade && dur > 4.0 {
        chain.push("fade=t=in:st=0:d=1.5".into());
        chain.push(format!("fade=t=out:st={:.3}:d=1.5", dur - 1.5));
    }
    chain.push("format=yuv420p".into());
    g.push_str(&format!("[{last}]{}[vout]", chain.join(",")));
    if v.fade && dur > 4.0 {
        g = g.replacen("[1:a]asplit[aout][av];", &format!("[1:a]afade=t=in:st=0:d=1.5,afade=t=out:st={:.3}:d=1.5,asplit[aout][av];", dur - 1.5), 1);
    }
    g
}

fn run_progress(args: &[String], dur: f64, cancel: &AtomicBool, prog: Progress) -> Result<(), String> {
    let ff = ffmpeg::path()?;
    let mut child = ffmpeg::command(ff)
        .args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let stderr = child.stderr.take();
    let errt = std::thread::spawn(move || {
        let mut lines: Vec<String> = Vec::new();
        if let Some(e) = stderr {
            for l in BufReader::new(e).lines().map_while(Result::ok) {
                lines.push(l);
                if lines.len() > 40 {
                    lines.remove(0);
                }
            }
        }
        lines
    });
    if let Some(out) = child.stdout.take() {
        for line in BufReader::new(out).lines().map_while(Result::ok) {
            if cancel.load(Ordering::SeqCst) {
                let _ = child.kill();
                let _ = child.wait();
                return Err("cancel".into());
            }
            if let Some(v) = line.strip_prefix("out_time_us=").or_else(|| line.strip_prefix("out_time_ms=")) {
                if let Ok(us) = v.trim().parse::<f64>() {
                    if dur > 0.0 {
                        prog("encode", (us / 1e6 / dur).clamp(0.0, 1.0));
                    }
                }
            }
        }
    }
    let st = child.wait().map_err(|e| e.to_string())?;
    let lines = errt.join().unwrap_or_default();
    if st.success() {
        Ok(())
    } else {
        Err(lines.iter().rev().take(5).rev().cloned().collect::<Vec<_>>().join("\n"))
    }
}

pub fn export(engine: &Arc<Engine>, o: &ExportOpts, cancel: &AtomicBool, prog: Progress) -> Result<String, String> {
    let data = render_song(engine, o, cancel, prog)?;
    let dur = data.len() as f64 / 2.0 / SR as f64;
    let out = PathBuf::from(&o.path);
    let rate = if o.rate == 44100 { 44100 } else { SR };
    let s = |x: &str| x.to_string();
    match o.format.as_str() {
        "wav" => {
            let bits = match o.bits { 24 => 24, 32 => 32, _ => 16 };
            prog("encode", 0.2);
            if rate == SR {
                write_wav(&out, &data, bits)?;
            } else {
                let tmp = tmp_path("mix.wav");
                write_wav(&tmp, &data, 32)?;
                let codec = match bits { 24 => "pcm_s24le", 32 => "pcm_f32le", _ => "pcm_s16le" };
                let mut a = vec![s("-y"), s("-v"), s("error"), s("-nostdin"), s("-i"), tmp.to_string_lossy().to_string()];
                a.extend([s("-ar"), rate.to_string(), s("-c:a"), s(codec)]);
                if bits == 16 {
                    a.extend([s("-af"), s("aresample=dither_method=triangular")]);
                }
                a.push(out.to_string_lossy().to_string());
                let r = ffmpeg::run(&a);
                let _ = std::fs::remove_file(&tmp);
                r?;
            }
        }
        "mp3" => {
            let tmp = tmp_path("mix.wav");
            write_wav(&tmp, &data, 32)?;
            let kb = o.kbps.clamp(96, 320);
            let mut a = vec![s("-y"), s("-v"), s("error"), s("-nostdin"), s("-progress"), s("pipe:1"), s("-i"), tmp.to_string_lossy().to_string()];
            a.extend([s("-ar"), rate.to_string(), s("-c:a"), s("libmp3lame"), s("-b:a"), format!("{kb}k"), s("-id3v2_version"), s("3")]);
            if !o.title.is_empty() {
                a.extend([s("-metadata"), format!("title={}", o.title)]);
            }
            if !o.artist.is_empty() {
                a.extend([s("-metadata"), format!("artist={}", o.artist)]);
            }
            a.extend([s("-metadata"), s("encoder=SlaxxJAM"), out.to_string_lossy().to_string()]);
            let r = run_progress(&a, dur, cancel, prog);
            let _ = std::fs::remove_file(&tmp);
            r?;
        }
        "mp4" => {
            let v = o.video.clone().unwrap_or_default();
            let tmp = tmp_path("mix.wav");
            write_wav(&tmp, &data, 32)?;
            let bg = tmp_path("bg.png");
            let b64 = v.background.split(',').nth(1).unwrap_or("");
            let png = base64::engine::general_purpose::STANDARD.decode(b64).unwrap_or_default();
            if png.is_empty() {
                // plain dark background
                ffmpeg::run(&[
                    s("-y"), s("-v"), s("error"), s("-f"), s("lavfi"), s("-i"), s("color=c=0x0c2149:s=1280x720"),
                    s("-frames:v"), s("1"), bg.to_string_lossy().to_string(),
                ])?;
            } else {
                std::fs::write(&bg, png).map_err(|e| e.to_string())?;
            }
            let filter = video_filter(&v, dur, engine.project().bpm());
            let (crf, preset) = match v.quality.as_str() { "high" => ("18", "medium"), "small" => ("26", "veryfast"), _ => ("21", "veryfast") };
            let mut a = vec![
                s("-y"), s("-v"), s("error"), s("-nostdin"), s("-progress"), s("pipe:1"),
                s("-loop"), s("1"), s("-framerate"), s("30"), s("-t"), format!("{dur:.3}"), s("-i"), bg.to_string_lossy().to_string(),
                s("-i"), tmp.to_string_lossy().to_string(),
                s("-filter_complex"), filter,
                s("-map"), s("[vout]"), s("-map"), s("[aout]"),
                s("-c:v"), s("libx264"), s("-preset"), s(preset), s("-crf"), s(crf), s("-r"), s("30"),
                s("-c:a"), s("aac"), s("-b:a"), s("192k"), s("-ar"), rate.to_string(),
                s("-movflags"), s("+faststart"), s("-shortest"),
            ];
            if !o.title.is_empty() {
                a.extend([s("-metadata"), format!("title={}", o.title)]);
            }
            if !o.artist.is_empty() {
                a.extend([s("-metadata"), format!("artist={}", o.artist)]);
            }
            a.push(out.to_string_lossy().to_string());
            let r = run_progress(&a, dur, cancel, prog);
            let _ = std::fs::remove_file(&tmp);
            let _ = std::fs::remove_file(&bg);
            r?;
        }
        f => return Err(format!("unknown format {f}")),
    }
    prog("done", 1.0);
    Ok(out.to_string_lossy().to_string())
}
