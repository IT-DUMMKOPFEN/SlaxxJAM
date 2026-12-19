// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// The .sjam project format: a ZIP container with project.json and – if
// wanted – the audio files themselves (samples/<id>_<name>).
use serde_json::Value;
use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::CompressionMethod;

pub const FORMAT: &str = "SlaxxJAM-Project";
pub const FORMAT_VERSION: u32 = 1;

fn safe_name(s: &str) -> String {
    let n: String = s
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' })
        .collect();
    if n.is_empty() { "sample".into() } else { n }
}

pub fn save(path: &Path, project: &Value, embed: bool) -> Result<(), String> {
    let dir = path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    let mut pj = project.clone();
    pj["format"] = Value::from(FORMAT);
    pj["formatVersion"] = Value::from(FORMAT_VERSION);
    pj["embedded"] = Value::from(embed);
    let tmp = path.with_extension("sjam.tmp");
    let f = File::create(&tmp).map_err(|e| e.to_string())?;
    let mut zw = zip::ZipWriter::new(f);
    let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    zw.start_file("mimetype", stored).map_err(|e| e.to_string())?;
    zw.write_all(b"application/x-slaxxjam").map_err(|e| e.to_string())?;
    if let Some(arr) = pj.get_mut("samples").and_then(|v| v.as_array_mut()) {
        for s in arr.iter_mut() {
            let p = PathBuf::from(s.get("path").and_then(|v| v.as_str()).unwrap_or(""));
            let id = s.get("id").and_then(|v| v.as_str()).unwrap_or("x").to_string();
            let fname = p.file_name().map(|x| x.to_string_lossy().to_string()).unwrap_or_default();
            let rel = p
                .strip_prefix(&dir)
                .map(|r| r.to_string_lossy().replace('\\', "/"))
                .unwrap_or_else(|_| fname.clone());
            s["relPath"] = Value::from(rel);
            if let Some(o) = s.as_object_mut() {
                o.remove("embedded");
                o.remove("missing");
            }
            if embed && p.is_file() {
                let entry = format!("samples/{}_{}", safe_name(&id), safe_name(&fname));
                let mut data = Vec::new();
                File::open(&p).and_then(|mut f| f.read_to_end(&mut data)).map_err(|e| format!("{}: {e}", p.display()))?;
                zw.start_file(&entry, stored).map_err(|e| e.to_string())?;
                zw.write_all(&data).map_err(|e| e.to_string())?;
                s["embedded"] = Value::from(entry);
            }
        }
    }
    let json = serde_json::to_vec_pretty(&pj).map_err(|e| e.to_string())?;
    zw.start_file("project.json", deflated).map_err(|e| e.to_string())?;
    zw.write_all(&json).map_err(|e| e.to_string())?;
    zw.finish().map_err(|e| e.to_string())?;
    if path.exists() {
        let _ = std::fs::remove_file(path);
    }
    std::fs::rename(&tmp, path).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn load(path: &Path, cache: &Path) -> Result<Value, String> {
    let f = File::open(path).map_err(|e| e.to_string())?;
    let mut za = zip::ZipArchive::new(f).map_err(|_| "Keine gültige SlaxxJAM-Datei / not a valid SlaxxJAM file".to_string())?;
    let mut text = String::new();
    za.by_name("project.json")
        .map_err(|_| "project.json fehlt / missing".to_string())?
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    let mut pj: Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    let dir = path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    let stem = path.file_stem().map(|s| safe_name(&s.to_string_lossy())).unwrap_or_else(|| "project".into());
    let out_dir = cache.join(format!("{stem}_{stamp}"));
    if let Some(arr) = pj.get_mut("samples").and_then(|v| v.as_array_mut()) {
        for s in arr.iter_mut() {
            let mut resolved: Option<PathBuf> = None;
            if let Some(entry) = s.get("embedded").and_then(|v| v.as_str()).map(|x| x.to_string()) {
                if let Ok(mut zf) = za.by_name(&entry) {
                    let name = Path::new(&entry).file_name().map(|x| x.to_os_string()).unwrap_or_default();
                    std::fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
                    let target = out_dir.join(name);
                    let mut data = Vec::new();
                    zf.read_to_end(&mut data).map_err(|e| e.to_string())?;
                    std::fs::write(&target, data).map_err(|e| e.to_string())?;
                    resolved = Some(target);
                }
            }
            if resolved.is_none() {
                let p = PathBuf::from(s.get("path").and_then(|v| v.as_str()).unwrap_or(""));
                if p.is_file() {
                    resolved = Some(p.clone());
                } else {
                    let rel = s.get("relPath").and_then(|v| v.as_str()).unwrap_or("");
                    let c1 = dir.join(rel);
                    let c2 = dir.join(p.file_name().unwrap_or_default());
                    if !rel.is_empty() && c1.is_file() {
                        resolved = Some(c1);
                    } else if c2.is_file() {
                        resolved = Some(c2);
                    }
                }
            }
            match resolved {
                Some(r) => s["path"] = Value::from(r.to_string_lossy().to_string()),
                None => s["missing"] = Value::from(true),
            }
        }
    }
    Ok(pj)
}
