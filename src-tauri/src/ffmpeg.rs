// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Locating the bundled ffmpeg (sidecar / resource) and running it.
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::OnceLock;

pub const EXE: &str = if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" };

static FFMPEG: OnceLock<Option<PathBuf>> = OnceLock::new();
static RESOURCE_DIR: OnceLock<PathBuf> = OnceLock::new();

pub fn set_resource_dir(p: PathBuf) {
    let _ = RESOURCE_DIR.set(p);
}

pub fn command(path: &PathBuf) -> Command {
    let mut c = Command::new(path);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    c.stdin(Stdio::null());
    c
}

fn works(p: &PathBuf) -> bool {
    command(p)
        .arg("-hide_banner")
        .arg("-version")
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).contains("ffmpeg version"))
        .unwrap_or(false)
}

fn candidates() -> Vec<PathBuf> {
    let mut v = Vec::new();
    if let Ok(p) = std::env::var("SLAXXJAM_FFMPEG") {
        v.push(PathBuf::from(p));
    }
    if let Some(r) = RESOURCE_DIR.get() {
        v.push(r.join("ffmpeg").join(EXE));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            v.push(dir.join(EXE));
            v.push(dir.join("../lib/SlaxxJAM/ffmpeg").join(EXE));
            // dev builds: src-tauri/binaries/ffmpeg-<triple>
            for anc in dir.ancestors().take(5) {
                if let Ok(rd) = std::fs::read_dir(anc.join("binaries")) {
                    for e in rd.flatten() {
                        if e.file_name().to_string_lossy().starts_with("ffmpeg-") {
                            v.push(e.path());
                        }
                    }
                }
            }
        }
    }
    v.push(PathBuf::from(EXE));
    if cfg!(target_os = "macos") {
        v.push(PathBuf::from("/opt/homebrew/bin/ffmpeg"));
        v.push(PathBuf::from("/usr/local/bin/ffmpeg"));
    }
    v
}

pub fn path() -> Result<&'static PathBuf, String> {
    FFMPEG
        .get_or_init(|| candidates().into_iter().find(|c| works(c)))
        .as_ref()
        .ok_or_else(|| "ffmpeg wurde nicht gefunden / ffmpeg not found".to_string())
}

pub fn version() -> String {
    match path() {
        Ok(p) => command(p)
            .args(["-hide_banner", "-version"])
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .output()
            .map(|o| String::from_utf8_lossy(&o.stdout).lines().next().unwrap_or("").to_string())
            .unwrap_or_default(),
        Err(e) => e,
    }
}

/// Runs ffmpeg and returns stderr on failure.
pub fn run(args: &[String]) -> Result<(), String> {
    let p = path()?;
    let out = command(p)
        .args(args)
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        let err = String::from_utf8_lossy(&out.stderr);
        let tail: Vec<&str> = err.lines().rev().take(6).collect();
        Err(tail.into_iter().rev().collect::<Vec<_>>().join("\n"))
    }
}
