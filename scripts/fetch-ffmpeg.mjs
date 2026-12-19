// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Downloads a static ffmpeg for the current platform into
// src-tauri/binaries/ffmpeg-<target triple>[.exe] (Tauri sidecar naming).
// Source: the npm package "ffmpeg-static" (static GPL builds with libx264,
// libmp3lame and the audio visualisation filters SlaxxJAM uses).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const binDir = path.join(root, 'src-tauri', 'binaries');
fs.mkdirSync(binDir, { recursive: true });

const triple = execSync('rustc -vV').toString().match(/host: (\S+)/)[1];
const ext = process.platform === 'win32' ? '.exe' : '';
const target = path.join(binDir, `ffmpeg-${triple}${ext}`);
if (fs.existsSync(target) && !process.argv.includes('--force')) {
  console.log('ffmpeg already present:', target);
  process.exit(0);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slaxx-ff-'));
const sh = (cmd, cwd = tmp) => execSync(cmd, { stdio: 'inherit', cwd });

sh('npm init -y > ' + (process.platform === 'win32' ? 'NUL' : '/dev/null'));
sh('npm install --no-audit --no-fund ffmpeg-static@5');
const src = path.join(tmp, 'node_modules', 'ffmpeg-static', 'ffmpeg' + ext);
fs.copyFileSync(src, target);
fs.chmodSync(target, 0o755);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('ffmpeg ->', target, (fs.statSync(target).size / 1048576).toFixed(1) + ' MB');
execSync(`"${target}" -hide_banner -version`, { stdio: 'inherit' });
