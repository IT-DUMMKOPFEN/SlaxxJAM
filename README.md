<p align="center"><img src="design/logo-512.png" width="160" alt="SlaxxJAM"></p>

<h1 align="center">SlaxxJAM</h1>
<p align="center"><b>Musik-App für Samples und Loops · Music app for samples and loops</b><br>Windows 11 · macOS (Apple Silicon) · Linux (AppImage / .deb)<br><i>Done by IT-DUMMKOPFEN</i></p>

---

## 🇩🇪 Deutsch

SlaxxJAM ist eine schlanke Musik-App (DAW) im Stil von Cubase, Logic Pro, Samplitude/Music Maker, Studio Pro (Studio One) und Bitwig – bewusst schlicht, aber semiprofessionell.

### Download
Die fertigen Programme findest du unter **[Releases](https://github.com/IT-DUMMKOPFEN/SlaxxJAM/releases)** (oder als Build-Artefakte unter **Actions**):

| System | Datei |
|---|---|
| Windows 10/11 | `SlaxxJAM-x.y.z-Windows-Setup.exe` (Installer) oder `…-Portable.zip` |
| macOS (Apple Silicon M1–M4) | `SlaxxJAM-x.y.z-macOS-AppleSilicon.dmg` |
| Linux | `SlaxxJAM-x.y.z-Linux-x86_64.AppImage` oder `…-Linux-amd64.deb` |

**macOS:** DMG öffnen, SlaxxJAM in „Programme“ ziehen. Weil die App nicht von Apple notarisiert ist, einmalig im Terminal:
```
xattr -cr /Applications/SlaxxJAM.app
```
**Linux:** `chmod +x SlaxxJAM-*.AppImage` und starten – oder das **.deb-Paket** installieren. FFmpeg ist bei allen Systemen bereits enthalten.

### Funktionen
- **Import** von WAV, MP3, FLAC und OGG (außerdem AIFF, M4A, Opus) – per Dialog, Datei-Browser oder Drag & Drop direkt auf die Spuren
- **6 Spuren** zum Start, mit **+ / −** erweiterbar bis **32 Spuren** – mit Mute, Solo, Lautstärke, Panorama und Pegelanzeige
- **Wellenformen** auf den Spuren, Zoom, Loop-Bereich, Metronom
- **Snap** an Raster (Takt bis 1/16) und an Sample-Kanten – ein- und ausschaltbar
- **BPM** von Hand, per TAP oder **automatisch aus dem ersten Sample**; Tempo-Erkennung für jedes Sample
- Samples werden **im Takt positioniert** und an das Projekt-Tempo **angepasst, ohne die Tonhöhe zu ändern** (Signalsmith Stretch) – global und pro Clip schaltbar
- **Ein-/Ausblenden**, lauter/leiser, normalisieren, **umkehren**, teilen, duplizieren, kopieren/einfügen, Rückgängig/Wiederholen
- **Export** als **WAV** (16/24/32 Bit), **MP3** (bis 320 kbit/s) und **MP4-Video in 720p** mit Visualisierung (Frequenz-Balken, Wellenform, Spektrum, Vektorskop) und **Video-Effekten** (Spiegeln, Puls im Takt, Vignette, Filmkorn, Farbwechsel, Ein-/Ausblenden)
- Eigenes Projektformat **.sjam** – Samples wahlweise eingepackt oder verknüpft
- **Deutsch / Englisch**, Tag- und Nachtmodus, ausführliche **Hilfe**, **Info** und **Geschichte der Musikprogramme**

### Selbst bauen
Voraussetzungen: Node.js 20+, Rust (stable), unter Linux die Tauri-Abhängigkeiten (`libwebkit2gtk-4.1-dev`, `libasound2-dev`, `libclang-dev` …).
```
npm install
node scripts/fetch-ffmpeg.mjs   # lädt ein statisches FFmpeg nach src-tauri/binaries/
npx tauri build
```

---

## 🇬🇧 English

SlaxxJAM is a lean music app (DAW) in the style of Cubase, Logic Pro, Samplitude/Music Maker, Studio Pro (Studio One) and Bitwig – deliberately simple, yet semi-professional.

### Download
Get the ready-made apps from **[Releases](https://github.com/IT-DUMMKOPFEN/SlaxxJAM/releases)** (or as build artifacts under **Actions**).

**macOS:** open the DMG and drag SlaxxJAM to “Applications”. It is not notarized, so run once: `xattr -cr /Applications/SlaxxJAM.app`
**Linux:** `chmod +x SlaxxJAM-*.AppImage` and start it – or install the **.deb** package. FFmpeg is bundled on every system.

### Features
- **Import** WAV, MP3, FLAC and OGG (plus AIFF, M4A, Opus) – via dialog, file browser or drag & drop straight onto the tracks
- **6 tracks** to start with, expandable with **+ / −** up to **32 tracks** – with mute, solo, volume, pan and meters
- **Waveforms** on the tracks, zoom, loop range, metronome
- **Snap** to the grid (bar to 1/16) and to sample edges – can be switched on and off
- **BPM** by hand, by TAP or **automatically from the first sample**; tempo detection for every sample
- Samples are **placed on the beat** and **matched to the project tempo without changing their pitch** (Signalsmith Stretch) – switchable globally and per clip
- **Fade in/out**, louder/quieter, normalize, **reverse**, split, duplicate, copy/paste, undo/redo
- **Export** as **WAV** (16/24/32 bit), **MP3** (up to 320 kbit/s) and **MP4 video in 720p** with visualiser (frequency bars, waveform, spectrum, vectorscope) and **video effects** (mirror, pulse on the beat, vignette, film grain, colour cycle, fade in/out)
- Own **.sjam** project format – samples packed or linked
- **German / English**, day and night mode, detailed **help**, **about** and **history of music software**

### Build it yourself
```
npm install
node scripts/fetch-ffmpeg.mjs
npx tauri build
```

---

**Lizenz / License:** GNU GPL v3.0 or later · © IT-DUMMKOPFEN
Uses Tauri, cpal, Signalsmith Stretch (MIT) and FFmpeg (GPL).
