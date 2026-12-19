// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Core: project model, undo/redo, engine sync, import, transport, clip and
// track operations. Drawing lives in timeline.js, the DOM in ui.js.
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const COLORS = ['#3b8cff', '#3ad29f', '#ffb547', '#ff5d8f', '#a77bff', '#2fd3e0', '#ff7a45', '#8bd346', '#f25cd9', '#5c7cff', '#e8c547', '#56c7a7'];
const MAX_TRACKS = 32;
const MIN_CLIP_SEC = 0.01;
const GRID_BEATS = { bar: null, '2': 2, '1': 1, '0.5': 0.5, '0.25': 0.25 };

// ---------------------------------------------------------------- settings
const DEFAULT_SETTINGS = {
  lang: '', theme: 'dark', autoBpm: true, stretchDefault: true, follow: true, device: '',
  snap: true, grid: '1', tooltips: true, lastFileDir: '', embedDefault: 'ask', trackH: 76,
};
let S = Object.assign({}, DEFAULT_SETTINGS);
try { Object.assign(S, JSON.parse(localStorage.getItem('slaxxjam.settings') || '{}')); } catch (_) {}
function saveSettings() { try { localStorage.setItem('slaxxjam.settings', JSON.stringify(S)); } catch (_) {} }

// ---------------------------------------------------------------- state
const UI = {
  sel: new Set(), selTrack: null, ppb: 28, th: S.trackH || 76,
  playing: false, pos: 0, playStart: 0, previewing: false,
  dirty: false, file: null, undo: [], redo: [], peaks: {}, pending: 0,
  clipboard: null, busy: 0, busyText: '', loading: false,
};
let P = null;
let SMAP = new Map();

function uid(p) { return p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7); }
function round2(x) { return Math.round(x * 100) / 100; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function dbToLin(db) { return db <= -80 ? 0 : Math.pow(10, db / 20); }

function makeTrack(i) {
  return { id: uid('t'), name: t('tr.default', i + 1), color: COLORS[i % COLORS.length], gain: 0, pan: 0, mute: false, solo: false };
}

function newProject() {
  const p = {
    format: 'SlaxxJAM-Project', formatVersion: 1, app: 'SlaxxJAM',
    name: t('proj.untitled'), bpm: 120, bpmManual: false, beatsPerBar: 4, stretchAll: true, masterGain: 0, metronome: false,
    loop: { on: false, start: 0, end: 16 }, tracks: [], clips: [], samples: [], embed: null,
    export: null, created: new Date().toISOString(),
  };
  for (let i = 0; i < 6; i++) p.tracks.push(makeTrack(i));
  return p;
}

function normalizeProject(p) {
  const d = newProject();
  const out = Object.assign({}, d, p);
  out.loop = Object.assign({}, d.loop, p.loop || {});
  out.tracks = (p.tracks || []).slice(0, MAX_TRACKS).map((tr, i) => Object.assign(makeTrack(i), tr));
  if (!out.tracks.length) out.tracks = d.tracks;
  out.clips = (p.clips || []).map(c => Object.assign({ gain: 0, fadeIn: 0, fadeOut: 0, reverse: false, stretch: false, srcBpm: null, muted: false, offset: 0 }, c));
  out.samples = (p.samples || []).map(s => Object.assign({}, s));
  return out;
}

function rebuildMaps() { SMAP = new Map(P.samples.map(s => [s.id, s])); }

// ---------------------------------------------------------------- model helpers
const beatSec = () => 60 / P.bpm;
function sampleOf(c) { return SMAP.get(c.sampleId); }
function factor(c) {
  if (P.stretchAll && c.stretch && c.srcBpm > 20 && c.srcBpm < 400) {
    const f = c.srcBpm / P.bpm;
    if (Math.abs(f - 1) > 1e-4) return f;
  }
  return 1;
}
function clipBeats(c) { return c.length * factor(c) / beatSec(); }
function clipEnd(c) { return c.start + clipBeats(c); }
function songEndBeats() { return P.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0); }
function trackIndex(id) { return P.tracks.findIndex(t => t.id === id); }
function trackOf(id) { return P.tracks.find(t => t.id === id); }
function selClips() { return P.clips.filter(c => UI.sel.has(c.id)); }
function clipName(c) { const s = sampleOf(c); return s ? s.name.replace(/\.[^.]+$/, '') : '?'; }
function gridBeats() { return S.grid === 'bar' ? P.beatsPerBar : (GRID_BEATS[S.grid] || 1); }

// ---------------------------------------------------------------- change / undo
const listeners = [];
function onChange(fn) { listeners.push(fn); }
function emitChange(kind) { listeners.forEach(fn => { try { fn(kind); } catch (e) { console.error(e); } }); }

function snapshot() { return JSON.stringify(P); }
function changed(kind = 'all') {
  UI.dirty = true;
  rebuildMaps();
  syncEngine();
  emitChange(kind);
}
function edit(fn, kind = 'all') {
  const before = snapshot();
  fn();
  if (snapshot() !== before) {
    UI.undo.push(before);
    if (UI.undo.length > 300) UI.undo.shift();
    UI.redo = [];
    changed(kind);
    return true;
  }
  return false;
}
function pushUndo(before, kind = 'all') {
  if (before && snapshot() !== before) {
    UI.undo.push(before);
    if (UI.undo.length > 300) UI.undo.shift();
    UI.redo = [];
    changed(kind);
  }
}
function restore(json) {
  P = normalizeProject(JSON.parse(json));
  const ids = new Set(P.clips.map(c => c.id));
  UI.sel = new Set([...UI.sel].filter(id => ids.has(id)));
  if (!trackOf(UI.selTrack)) UI.selTrack = P.tracks[0]?.id || null;
  changed('all');
}
function undo() { if (!UI.undo.length) return; UI.redo.push(snapshot()); restore(UI.undo.pop()); }
function redo() { if (!UI.redo.length) return; UI.undo.push(snapshot()); restore(UI.redo.pop()); }

let syncTimer = null;
function syncEngine() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => invoke('set_project', { project: P }).catch(e => console.error(e)), 12);
}

// ---------------------------------------------------------------- busy / toast
function busy(delta, text) {
  UI.busy = Math.max(0, UI.busy + delta);
  if (text) UI.busyText = text;
  emitChange('busy');
}

function toast(msg, kind = '', action = null, ms = 4200) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = `<span>${msg}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = action.label;
    b.onclick = () => { action.fn(); el.remove(); };
    el.appendChild(b);
  }
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), ms);
}

function errText(e) { return String(e && e.message ? e.message : e); }

// ---------------------------------------------------------------- import
function decodePeaks(b64) {
  const bin = atob(b64 || '');
  const a = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = (bin.charCodeAt(i) << 24) >> 24;
  return a;
}

function sampleFromResult(r, old) {
  const s = Object.assign({}, old || {}, {
    id: r.id, name: r.name, path: r.path, frames: r.frames, duration: r.duration, peak: r.peak,
  });
  if (!old || old.bpm == null) {
    s.bpm = r.bpm != null ? round2(r.bpm) : null;
    s.bpmConfidence = r.bpmConfidence;
    s.isLoop = !!r.isLoop;
  }
  delete s.missing;
  return s;
}

async function loadSampleData(path, id) {
  const r = await invoke('import_audio', { path, id: id || null, bpb: P.beatsPerBar });
  UI.peaks[r.id] = decodePeaks(r.peaks);
  return r;
}

/** Imports files into the pool; with a target, places them on the timeline. */
async function importPaths(paths, target = null) {
  if (!paths || !paths.length) return [];
  const list = [];
  busy(1, t('st.importing'));
  try {
    for (const path of paths) {
      let s = P.samples.find(x => x.path === path && !x.missing);
      if (!s) {
        try {
          UI.busyText = t('st.importingFile', path.split(/[\\/]/).pop());
          emitChange('busy');
          const r = await loadSampleData(path, null);
          s = sampleFromResult(r);
          s._new = true;
        } catch (e) {
          toast(t('err.import', path.split(/[\\/]/).pop()) + '<br><small>' + errText(e) + '</small>', 'err', null, 7000);
          continue;
        }
      }
      list.push(s);
    }
  } finally {
    busy(-1);
  }
  if (!list.length) return [];
  edit(() => {
    for (const s of list) {
      if (s._new) { delete s._new; P.samples.push(s); }
    }
    rebuildMaps();
    if (target) {
      let beat = target.beat;
      let ti = trackIndex(target.trackId);
      if (ti < 0) ti = 0;
      const placed = [];
      for (const s of list) {
        const c = addClip(s, P.tracks[ti].id, beat);
        placed.push(c.id);
        if (target.spread && ti < P.tracks.length - 1) ti++;
        else beat = clipEnd(c);
      }
      UI.sel = new Set(placed);
    }
  });
  return list;
}

function addClip(s, trackId, beat) {
  if (!P.clips.length && S.autoBpm && !P.bpmManual && s.bpm) {
    P.bpm = round2(s.bpm);
    toast(t('msg.bpmFromSample', P.bpm, s.name), 'ok');
  }
  const c = {
    id: uid('c'), trackId, sampleId: s.id, start: Math.max(0, beat), offset: 0, length: s.duration,
    gain: 0, fadeIn: 0, fadeOut: 0, reverse: false,
    stretch: !!(S.stretchDefault && s.bpm), srcBpm: s.bpm || null, muted: false,
  };
  P.clips.push(c);
  return c;
}

// ---------------------------------------------------------------- transport
function play() {
  if (UI.playing) return;
  invoke('transport_play', { from: UI.pos });
  UI.playing = true;
  UI.playStart = UI.pos;
  emitChange('transport');
}
function pause() {
  if (!UI.playing) return;
  invoke('transport_stop');
  UI.playing = false;
  emitChange('transport');
}
function togglePlay() { UI.playing ? pause() : play(); }
function stopReturn() {
  if (UI.playing) { pause(); seek(UI.playStart); } else seek(0);
}
function seek(sec) {
  UI.pos = Math.max(0, sec);
  invoke('transport_seek', { sec: UI.pos });
  emitChange('pos');
}
function seekBeat(b) { seek(b * beatSec()); }
function posBeat() { return UI.pos / beatSec(); }

// ---------------------------------------------------------------- project files
function projectName() {
  if (UI.file) return UI.file.split(/[\\/]/).pop().replace(/\.sjam$/i, '');
  return P.name || t('proj.untitled');
}

async function loadProjectFile(path) {
  let data;
  try {
    data = await invoke('project_load', { path });
  } catch (e) {
    toast(t('err.open') + '<br><small>' + errText(e) + '</small>', 'err', null, 7000);
    return false;
  }
  if (UI.playing) pause();
  UI.loading = true;
  await invoke('clear_samples');
  P = normalizeProject(data);
  UI.peaks = {};
  UI.sel.clear();
  UI.undo = []; UI.redo = [];
  UI.file = path;
  UI.selTrack = P.tracks[0]?.id;
  rebuildMaps();
  busy(1, t('st.loading'));
  const missing = [];
  for (const s of P.samples) {
    if (s.missing) { missing.push(s.name); continue; }
    try {
      UI.busyText = t('st.importingFile', s.name);
      emitChange('busy');
      const r = await loadSampleData(s.path, s.id);
      Object.assign(s, { frames: r.frames, duration: r.duration, peak: r.peak });
      if (s.bpm === undefined) { s.bpm = r.bpm != null ? round2(r.bpm) : null; s.bpmConfidence = r.bpmConfidence; s.isLoop = !!r.isLoop; }
    } catch (e) {
      s.missing = true;
      missing.push(s.name);
    }
  }
  busy(-1);
  UI.loading = false;
  UI.pos = 0;
  invoke('transport_seek', { sec: 0 });
  rebuildMaps();
  syncEngine();
  UI.dirty = false;
  emitChange('all');
  emitChange('loaded');
  if (missing.length) toast(t('msg.missing', missing.length) + '<br><small>' + missing.slice(0, 5).join(', ') + '</small>', 'err', null, 9000);
  else toast(t('msg.opened', projectName()), 'ok');
  addRecent(path);
  return true;
}

async function saveProjectTo(path, embed) {
  P.embed = embed;
  P.saved = new Date().toISOString();
  try {
    busy(1, t('st.saving'));
    await invoke('project_save', { path, project: P, embed });
    UI.file = path;
    UI.dirty = false;
    P.name = projectName();
    emitChange('saved');
    toast(t('msg.saved', path.split(/[\\/]/).pop()), 'ok');
    addRecent(path);
    return true;
  } catch (e) {
    toast(t('err.save') + '<br><small>' + errText(e) + '</small>', 'err', null, 7000);
    return false;
  } finally {
    busy(-1);
  }
}

function addRecent(path) {
  let r = [];
  try { r = JSON.parse(localStorage.getItem('slaxxjam.recent') || '[]'); } catch (_) {}
  r = [path, ...r.filter(x => x !== path)].slice(0, 8);
  localStorage.setItem('slaxxjam.recent', JSON.stringify(r));
}
function recentFiles() { try { return JSON.parse(localStorage.getItem('slaxxjam.recent') || '[]'); } catch (_) { return []; } }

async function resetProject() {
  if (UI.playing) pause();
  await invoke('clear_samples');
  P = newProject();
  UI.peaks = {}; UI.sel.clear(); UI.undo = []; UI.redo = []; UI.file = null; UI.dirty = false;
  UI.selTrack = P.tracks[0].id;
  rebuildMaps();
  seek(0);
  syncEngine();
  emitChange('all');
  emitChange('loaded');
}

// ---------------------------------------------------------------- clip operations
function deleteSel() {
  if (!UI.sel.size) return;
  edit(() => { P.clips = P.clips.filter(c => !UI.sel.has(c.id)); UI.sel.clear(); });
}

function duplicateSel() {
  const cs = selClips();
  if (!cs.length) return;
  const minS = Math.min(...cs.map(c => c.start));
  const maxE = Math.max(...cs.map(clipEnd));
  const shift = maxE - minS;
  edit(() => {
    const ids = [];
    for (const c of cs) {
      const n = Object.assign({}, c, { id: uid('c'), start: c.start + shift });
      P.clips.push(n);
      ids.push(n.id);
    }
    UI.sel = new Set(ids);
  });
}

/** Splits clip c at timeline beat b; returns [left, right] or null. */
function splitClip(c, b) {
  const local = (b - c.start) * beatSec();          // timeline seconds into the clip
  const f = factor(c);
  const src = local / f;                              // source seconds
  if (src <= MIN_CLIP_SEC || src >= c.length - MIN_CLIP_SEC) return null;
  const r = Object.assign({}, c, { id: uid('c'), start: b, fadeIn: 0 });
  const l = c;
  if (!c.reverse) {
    r.offset = c.offset + src;
    r.length = c.length - src;
    l.length = src;
  } else {
    r.offset = c.offset;
    r.length = c.length - src;
    l.offset = c.offset + (c.length - src);
    l.length = src;
  }
  l.fadeOut = 0;
  P.clips.push(r);
  return [l, r];
}

function splitAt(b, clips) {
  const list = clips || (UI.sel.size ? selClips() : P.clips.filter(c => c.start < b && clipEnd(c) > b));
  edit(() => {
    const ids = [];
    for (const c of list) {
      if (c.start < b && clipEnd(c) > b) {
        const res = splitClip(c, b);
        if (res) ids.push(res[1].id);
      }
    }
    if (ids.length) UI.sel = new Set(ids);
  });
}

function applySel(fn, kind = 'clips') {
  if (!UI.sel.size) return;
  edit(() => selClips().forEach(fn), kind);
}
function reverseSel() { applySel(c => { c.reverse = !c.reverse; }); }
function gainSel(d) { applySel(c => { c.gain = round2(clamp(c.gain + d, -48, 18)); }); }
function muteSel() { applySel(c => { c.muted = !c.muted; }); }
function stretchSel() {
  const cs = selClips();
  if (!cs.length) return;
  const on = !cs.every(c => c.stretch);
  edit(() => cs.forEach(c => {
    if (on && !c.srcBpm) c.srcBpm = sampleOf(c)?.bpm || P.bpm;
    c.stretch = on;
  }));
}
function fadeSel(which) {
  // toggles a one-beat fade (or removes it)
  applySel(c => {
    const dur = clipBeats(c) * beatSec();
    const want = Math.min(beatSec(), dur / 2);
    if (which === 'in') c.fadeIn = c.fadeIn > 0 ? 0 : round2(want);
    else c.fadeOut = c.fadeOut > 0 ? 0 : round2(want);
  });
}
async function normalizeSel() {
  const cs = selClips();
  if (!cs.length) return;
  const gains = {};
  for (const c of cs) {
    const pk = await invoke('segment_peak', { id: c.sampleId, offset: c.offset, length: c.length });
    if (pk > 1e-5) gains[c.id] = round2(20 * Math.log10(0.966 / pk));
  }
  edit(() => cs.forEach(c => { if (gains[c.id] != null) c.gain = clamp(gains[c.id], -48, 36); }));
  toast(t('msg.normalized'), 'ok', null, 2000);
}

function copySel() {
  const cs = selClips();
  if (!cs.length) return;
  const minS = Math.min(...cs.map(c => c.start));
  const minT = Math.min(...cs.map(c => trackIndex(c.trackId)));
  UI.clipboard = cs.map(c => ({ c: Object.assign({}, c), dt: trackIndex(c.trackId) - minT, ds: c.start - minS }));
  toast(t('msg.copied', cs.length), '', null, 1600);
}
function cutSel() { copySel(); deleteSel(); }
function paste(beat = posBeat(), trackId = UI.selTrack) {
  if (!UI.clipboard) return;
  let ti = trackIndex(trackId);
  if (ti < 0) ti = 0;
  edit(() => {
    const ids = [];
    for (const it of UI.clipboard) {
      if (!SMAP.has(it.c.sampleId)) continue;
      const tIdx = clamp(ti + it.dt, 0, P.tracks.length - 1);
      const n = Object.assign({}, it.c, { id: uid('c'), trackId: P.tracks[tIdx].id, start: beat + it.ds });
      P.clips.push(n);
      ids.push(n.id);
    }
    UI.sel = new Set(ids);
  });
}
function selectAll() { UI.sel = new Set(P.clips.map(c => c.id)); emitChange('sel'); }

// ---------------------------------------------------------------- tracks
function addTrack() {
  if (P.tracks.length >= MAX_TRACKS) { toast(t('msg.maxTracks'), 'err'); return; }
  edit(() => {
    const tr = makeTrack(P.tracks.length);
    const i = trackIndex(UI.selTrack);
    if (i >= 0 && i < P.tracks.length - 1) P.tracks.splice(i + 1, 0, tr); else P.tracks.push(tr);
    UI.selTrack = tr.id;
  }, 'tracks');
}
function removeTrack(id) {
  if (P.tracks.length <= 1) { toast(t('msg.minTracks'), 'err'); return; }
  edit(() => {
    const i = trackIndex(id);
    P.tracks.splice(i, 1);
    P.clips = P.clips.filter(c => c.trackId !== id);
    UI.selTrack = P.tracks[Math.min(i, P.tracks.length - 1)].id;
  }, 'tracks');
}
function setTrack(id, patch, kind = 'mix') {
  edit(() => Object.assign(trackOf(id), patch), kind);
}

// ---------------------------------------------------------------- tempo
function setBpm(v, manual = true) {
  v = round2(clamp(Number(v) || 120, 20, 400));
  edit(() => { P.bpm = v; if (manual) P.bpmManual = true; }, 'tempo');
}

const tapTimes = [];
function tapTempo() {
  const now = performance.now();
  if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes.length = 0;
  tapTimes.push(now);
  if (tapTimes.length > 6) tapTimes.shift();
  if (tapTimes.length >= 3) {
    const d = (tapTimes[tapTimes.length - 1] - tapTimes[0]) / (tapTimes.length - 1);
    setBpm(Math.round(60000 / d * 10) / 10);
  }
}

function bpmFromSample() {
  const c = selClips()[0] || P.clips.slice().sort((a, b) => a.start - b.start)[0];
  const s = c ? sampleOf(c) : P.samples[0];
  const b = (c && c.srcBpm) || (s && s.bpm);
  if (!b) { toast(t('msg.noBpm'), 'err'); return; }
  setBpm(b);
  toast(t('msg.bpmFromSample', round2(b), s ? s.name : ''), 'ok');
}

// ---------------------------------------------------------------- time format
function fmtBars(beats) {
  const bpb = P.beatsPerBar;
  const b = Math.max(0, beats);
  const bar = Math.floor(b / bpb) + 1;
  const beat = Math.floor(b % bpb) + 1;
  const tick = Math.floor((b % 1) * 960);
  return `${String(bar).padStart(3, '0')}.${beat}.${String(tick).padStart(3, '0')}`;
}
function fmtTime(sec, ms = true) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${ms ? s.toFixed(3).padStart(6, '0') : String(Math.floor(s)).padStart(2, '0')}`;
}
