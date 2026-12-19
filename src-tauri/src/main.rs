// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Tauri entry point and the commands the user interface calls.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod engine;
mod export;
mod ffmpeg;
mod model;
mod project_io;
mod render;
mod samples;

use base64::Engine as _;
use engine::Engine;
use samples::{Sample, Store, PEAK_BLOCK, SR};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

struct AppState {
    engine: Arc<Engine>,
    cancel: Arc<AtomicBool>,
    cache: PathBuf,
    launch_file: Mutex<Option<String>>,
}

fn new_id() -> String {
    let n = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    format!("s{:x}", n)
}

fn import_impl(engine: &Arc<Engine>, path: &str, id: Option<String>, bpb: u32) -> Result<Value, String> {
    let p = PathBuf::from(path);
    if !p.is_file() {
        return Err(format!("Datei nicht gefunden / file not found: {path}"));
    }
    let data = samples::decode(&p)?;
    let tempo = samples::detect_tempo(&data, bpb);
    let peaks = samples::peaks(&data);
    let id = id.filter(|s| !s.is_empty()).unwrap_or_else(new_id);
    let frames = data.len() / 2;
    let name = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let peak = data.iter().fold(0f32, |m, x| m.max(x.abs()));
    engine.store.insert(Sample { id: id.clone(), path: p.clone(), data: Arc::new(data) });
    engine.refresh();
    Ok(json!({
        "id": id,
        "name": name,
        "path": p.to_string_lossy(),
        "frames": frames,
        "rate": SR,
        "duration": frames as f64 / SR as f64,
        "bpm": tempo.bpm,
        "bpmConfidence": tempo.confidence,
        "isLoop": tempo.is_loop,
        "peak": peak,
        "peakBlock": PEAK_BLOCK,
        "peaks": base64::engine::general_purpose::STANDARD.encode(peaks),
    }))
}

#[tauri::command]
async fn import_audio(state: State<'_, AppState>, path: String, id: Option<String>, bpb: Option<u32>) -> Result<Value, String> {
    let engine = state.engine.clone();
    tauri::async_runtime::spawn_blocking(move || import_impl(&engine, &path, id, bpb.unwrap_or(4)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn remove_sample(state: State<'_, AppState>, id: String) {
    state.engine.store.remove(&id);
    state.engine.refresh();
}

#[tauri::command]
fn clear_samples(state: State<'_, AppState>) {
    state.engine.store.clear();
    state.engine.refresh();
}

#[tauri::command]
fn segment_peak(state: State<'_, AppState>, id: String, offset: f64, length: f64) -> f32 {
    match state.engine.store.get(&id) {
        Some(s) => {
            let a = (offset.max(0.0) * SR as f64) as usize;
            let e = ((offset + length).max(0.0) * SR as f64) as usize;
            samples::peak_abs(&s.data, a, e.min(s.frames()))
        }
        None => 0.0,
    }
}

#[tauri::command]
fn redetect_tempo(state: State<'_, AppState>, id: String, bpb: Option<u32>) -> Value {
    match state.engine.store.get(&id) {
        Some(s) => {
            let t = samples::detect_tempo(&s.data, bpb.unwrap_or(4));
            json!({ "bpm": t.bpm, "bpmConfidence": t.confidence, "isLoop": t.is_loop })
        }
        None => json!({ "bpm": null }),
    }
}

#[tauri::command]
fn set_project(state: State<'_, AppState>, project: model::Project) {
    state.engine.set_project(project);
}

#[tauri::command]
fn transport_play(state: State<'_, AppState>, from: Option<f64>) {
    state.engine.play(from);
}

#[tauri::command]
fn transport_stop(state: State<'_, AppState>) {
    state.engine.stop();
}

#[tauri::command]
fn transport_seek(state: State<'_, AppState>, sec: f64) {
    state.engine.seek(sec);
}

#[tauri::command]
fn get_status(state: State<'_, AppState>) -> Value {
    let sh = &state.engine.shared;
    json!({
        "playing": sh.playing.load(Ordering::Relaxed),
        "pos": sh.pos.load(Ordering::Relaxed) as f64 / SR as f64,
        "meters": sh.meters.take(),
        "pending": state.engine.store.pending_count(),
        "previewing": sh.preview.load().is_some(),
        "error": sh.error.lock().unwrap().clone(),
    })
}

#[tauri::command]
fn preview_sample(state: State<'_, AppState>, id: String) {
    let d = state.engine.store.get(&id).map(|s| s.data.clone());
    state.engine.preview(d);
}

#[tauri::command]
async fn preview_file(state: State<'_, AppState>, path: String) -> Result<(), String> {
    let engine = state.engine.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let data = samples::decode(Path::new(&path))?;
        engine.preview(Some(Arc::new(data)));
        Ok::<(), String>(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn preview_stop(state: State<'_, AppState>) {
    state.engine.preview(None);
}

#[tauri::command]
fn list_devices() -> Vec<String> {
    engine::list_devices()
}

#[tauri::command]
fn set_device(state: State<'_, AppState>, name: String) {
    state.engine.open_device(&name);
}

#[tauri::command]
fn app_info(state: State<'_, AppState>) -> Value {
    let sh = &state.engine.shared;
    json!({
        "version": env!("CARGO_PKG_VERSION"),
        "ffmpeg": ffmpeg::version(),
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "rate": SR,
        "device": sh.dev_name.lock().unwrap().clone(),
        "deviceRate": sh.dev_rate.load(Ordering::Relaxed),
        "error": sh.error.lock().unwrap().clone(),
    })
}

fn home() -> PathBuf {
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(|| PathBuf::from("/"))
}

#[tauri::command]
fn default_dirs(app: AppHandle) -> Value {
    let p = app.path();
    json!({
        "home": home().to_string_lossy(),
        "music": p.audio_dir().map(|x| x.to_string_lossy().to_string()).unwrap_or_default(),
        "documents": p.document_dir().map(|x| x.to_string_lossy().to_string()).unwrap_or_default(),
        "desktop": p.desktop_dir().map(|x| x.to_string_lossy().to_string()).unwrap_or_default(),
    })
}

#[tauri::command]
fn list_dir(path: String) -> Result<Value, String> {
    let p = if path.is_empty() { home() } else { PathBuf::from(&path) };
    let rd = std::fs::read_dir(&p).map_err(|e| format!("{}: {e}", p.display()))?;
    let mut dirs = Vec::new();
    let mut files = Vec::new();
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        let path = e.path();
        let is_dir = path.is_dir();
        if is_dir {
            dirs.push(json!({ "name": name, "path": path.to_string_lossy(), "dir": true }));
        } else if samples::audio_ext(&name) {
            let size = e.metadata().map(|m| m.len()).unwrap_or(0);
            files.push(json!({ "name": name, "path": path.to_string_lossy(), "dir": false, "size": size }));
        }
    }
    let key = |v: &Value| v["name"].as_str().unwrap_or("").to_lowercase();
    dirs.sort_by_key(key);
    files.sort_by_key(key);
    dirs.extend(files);
    Ok(json!({
        "path": p.to_string_lossy(),
        "parent": p.parent().map(|x| x.to_string_lossy().to_string()),
        "entries": dirs,
    }))
}

const AUDIO_EXT: &[&str] = &["wav", "mp3", "flac", "ogg", "oga", "aif", "aiff", "m4a", "opus"];

#[tauri::command]
async fn pick_audio_files(app: AppHandle) -> Vec<String> {
    app.dialog()
        .file()
        .add_filter("Audio (WAV, MP3, FLAC, OGG)", AUDIO_EXT)
        .blocking_pick_files()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
        .collect()
}

#[tauri::command]
async fn pick_audio_file(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("Audio", AUDIO_EXT)
        .blocking_pick_file()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
async fn pick_folder(app: AppHandle) -> Option<String> {
    app.dialog().file().blocking_pick_folder().and_then(|f| f.into_path().ok()).map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
async fn pick_project(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("SlaxxJAM (*.sjam)", &["sjam"])
        .blocking_pick_file()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
async fn pick_image(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("Bild / Image", &["png", "jpg", "jpeg", "webp", "bmp"])
        .blocking_pick_file()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
async fn pick_save(app: AppHandle, kind: String, name: String) -> Option<String> {
    let (label, ext) = match kind.as_str() {
        "wav" => ("WAV", "wav"),
        "mp3" => ("MP3", "mp3"),
        "mp4" => ("MP4 Video", "mp4"),
        _ => ("SlaxxJAM (*.sjam)", "sjam"),
    };
    let mut fname = name;
    if !fname.to_lowercase().ends_with(&format!(".{ext}")) {
        fname = format!("{fname}.{ext}");
    }
    app.dialog()
        .file()
        .add_filter(label, &[ext])
        .set_file_name(&fname)
        .blocking_save_file()
        .and_then(|f| f.into_path().ok())
        .map(|p| {
            let mut s = p.to_string_lossy().to_string();
            if !s.to_lowercase().ends_with(&format!(".{ext}")) {
                s.push('.');
                s.push_str(ext);
            }
            s
        })
}

#[tauri::command]
fn read_image(path: String) -> Result<String, String> {
    let data = std::fs::read(&path).map_err(|e| e.to_string())?;
    let lower = path.to_lowercase();
    let mime = if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".bmp") {
        "image/bmp"
    } else {
        "image/jpeg"
    };
    Ok(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(data)))
}

#[tauri::command]
fn project_save(path: String, project: Value, embed: bool) -> Result<(), String> {
    project_io::save(Path::new(&path), &project, embed)
}

#[tauri::command]
fn project_load(state: State<'_, AppState>, path: String) -> Result<Value, String> {
    project_io::load(Path::new(&path), &state.cache)
}

#[tauri::command]
fn launch_file(state: State<'_, AppState>) -> Option<String> {
    state.launch_file.lock().unwrap().take()
}

#[tauri::command]
async fn export_start(app: AppHandle, state: State<'_, AppState>, opts: export::ExportOpts) -> Result<String, String> {
    let engine = state.engine.clone();
    let cancel = state.cancel.clone();
    cancel.store(false, Ordering::SeqCst);
    tauri::async_runtime::spawn_blocking(move || {
        let app2 = app.clone();
        let prog = move |phase: &str, pct: f64| {
            let _ = app2.emit("export-progress", json!({ "phase": phase, "pct": pct }));
        };
        export::export(&engine, &opts, &cancel, &prog)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn export_cancel(state: State<'_, AppState>) {
    state.cancel.store(true, Ordering::SeqCst);
}

#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn reveal(path: String) -> Result<(), String> {
    tauri_plugin_opener::reveal_item_in_dir(path).map_err(|e| e.to_string())
}

/// CI self test (SLAXX_SMOKE=<result.json>): decode, tempo, stretch,
/// project round trip and all three export formats.
fn smoke(cache: PathBuf) -> Value {
    // own engine instance: the user interface also talks to the main engine
    let engine = Engine::new(Arc::new(Store::default()));
    let mut steps = serde_json::Map::new();
    let mut ok = true;
    let mut step = |name: &str, r: Result<Value, String>| {
        match r {
            Ok(v) => {
                steps.insert(name.into(), json!({ "ok": true, "info": v }));
            }
            Err(e) => {
                ok = false;
                steps.insert(name.into(), json!({ "ok": false, "error": e }));
            }
        }
    };
    step("ffmpeg", ffmpeg::path().map(|p| json!(p.to_string_lossy())));
    let dir = std::env::temp_dir().join("slaxxjam_smoke");
    let _ = std::fs::create_dir_all(&dir);
    // 4 bars at 125 BPM: kick on every beat
    let wav = dir.join("loop125.wav");
    let gen = (|| -> Result<Value, String> {
        let spec = hound::WavSpec { channels: 2, sample_rate: 44100, bits_per_sample: 16, sample_format: hound::SampleFormat::Int };
        let mut w = hound::WavWriter::create(&wav, spec).map_err(|e| e.to_string())?;
        let beat = 60.0 / 125.0;
        let total = (16.0 * beat * 44100.0) as usize;
        for i in 0..total {
            let t = i as f64 / 44100.0;
            let ph = t % beat;
            let kick = (std::f64::consts::TAU * (50.0 + 120.0 * (-ph * 30.0).exp()) * ph).sin() * (-ph * 9.0).exp();
            let hat = if ((t + beat / 2.0) % beat) < 0.02 { ((i * 7919) % 200) as f64 / 100.0 - 1.0 } else { 0.0 };
            let v = ((kick * 0.8 + hat * 0.2) * 30000.0) as i16;
            w.write_sample(v).map_err(|e| e.to_string())?;
            w.write_sample(v).map_err(|e| e.to_string())?;
        }
        w.finalize().map_err(|e| e.to_string())?;
        Ok(json!(wav.to_string_lossy()))
    })();
    step("generate", gen);
    let imp = import_impl(&engine, &wav.to_string_lossy(), Some("smoke".into()), 4);
    let bpm = imp.as_ref().ok().and_then(|v| v["bpm"].as_f64());
    step("import", imp.map(|v| json!({ "bpm": v["bpm"], "duration": v["duration"], "isLoop": v["isLoop"] })));
    step(
        "tempo",
        match bpm {
            Some(b) if (b - 125.0).abs() < 0.6 => Ok(json!(b)),
            other => Err(format!("expected 125, got {other:?}")),
        },
    );
    let pj = json!({
        "bpm": 100.0, "beatsPerBar": 4, "stretchAll": true, "masterGain": 0.0,
        "tracks": [{ "id": "t1", "gain": 0.0, "pan": 0.0 }],
        "clips": [{ "id": "c1", "trackId": "t1", "sampleId": "smoke", "start": 0.0, "offset": 0.0, "length": 7.68,
                    "gain": 0.0, "fadeIn": 0.1, "fadeOut": 0.5, "reverse": false, "stretch": true, "srcBpm": 125.0 }],
        "samples": [{ "id": "smoke", "name": "loop125.wav", "path": wav.to_string_lossy() }]
    });
    let p: model::Project = serde_json::from_value(pj.clone()).unwrap_or_default();
    engine.set_project(p);
    let sjam = dir.join("smoke.sjam");
    let rt = project_io::save(&sjam, &pj, true).and_then(|_| project_io::load(&sjam, &cache)).map(|v| json!(v["samples"][0]["path"]));
    step("project", rt);
    let cancel = AtomicBool::new(false);
    let prog = |_: &str, _: f64| {};
    for (fmt, extra) in [("wav", 0), ("mp3", 1), ("mp4", 2)] {
        let out = dir.join(format!("smoke.{fmt}"));
        let _ = std::fs::remove_file(&out);
        let o = export::ExportOpts {
            path: out.to_string_lossy().to_string(),
            format: fmt.into(),
            bits: 16,
            rate: if extra == 1 { 44100 } else { 48000 },
            kbps: 192,
            normalize: true,
            range: "all".into(),
            tail: 0.5,
            title: "Smoke".into(),
            artist: "IT-DUMMKOPFEN".into(),
            video: Some(export::VideoOpts {
                viz: "bars".into(),
                color: "#7fc4ff".into(),
                position: "center".into(),
                mirror: true,
                pulse: true,
                vignette: true,
                grain: true,
                hue: false,
                fade: true,
                quality: "small".into(),
                ..Default::default()
            }),
        };
        let r = export::export(&engine, &o, &cancel, &prog).and_then(|p| {
            let size = std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
            if size > 1000 { Ok(json!({ "path": p, "size": size })) } else { Err(format!("output too small: {size}")) }
        });
        step(&format!("export_{fmt}"), r);
    }
    json!({ "ok": ok, "steps": steps, "ffmpeg": ffmpeg::version(), "os": std::env::consts::OS })
}

fn main() {
    let store = Arc::new(Store::default());
    let engine = Engine::new(store);
    let launch = std::env::args().skip(1).find(|a| a.to_lowercase().ends_with(".sjam"));
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup({
            let engine = engine.clone();
            move |app| {
                if let Ok(r) = app.path().resource_dir() {
                    ffmpeg::set_resource_dir(r);
                }
                let cache = app.path().app_cache_dir().unwrap_or_else(|_| std::env::temp_dir().join("slaxxjam")).join("projects");
                let _ = std::fs::create_dir_all(&cache);
                let _ = engine.app.set(app.handle().clone());
                app.manage(AppState { engine: engine.clone(), cancel: Arc::new(AtomicBool::new(false)), cache: cache.clone(), launch_file: Mutex::new(launch) });
                if let Ok(out) = std::env::var("SLAXX_SMOKE") {
                    std::thread::spawn(move || {
                        let r = smoke(cache);
                        let ok = r["ok"].as_bool().unwrap_or(false);
                        let _ = std::fs::write(&out, serde_json::to_string_pretty(&r).unwrap_or_default());
                        std::process::exit(if ok { 0 } else { 1 });
                    });
                } else {
                    engine.open_device("");
                }
                Ok(())
            }
        })
        .invoke_handler(tauri::generate_handler![
            import_audio, remove_sample, clear_samples, segment_peak, redetect_tempo, set_project,
            transport_play, transport_stop, transport_seek, get_status, preview_sample, preview_file, preview_stop,
            list_devices, set_device, app_info, default_dirs, list_dir, pick_audio_files, pick_audio_file, pick_folder,
            pick_project, pick_image, pick_save, read_image, project_save, project_load, launch_file,
            export_start, export_cancel, open_url, reveal
        ])
        .build(tauri::generate_context!())
        .expect("error while building SlaxxJAM");
    app.run(|_app, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = &_event {
            for u in urls {
                if let Ok(p) = u.to_file_path() {
                    let s = p.to_string_lossy().to_string();
                    if let Some(st) = _app.try_state::<AppState>() {
                        *st.launch_file.lock().unwrap() = Some(s.clone());
                    }
                    let _ = _app.emit("open-file", s);
                }
            }
        }
    });
}
