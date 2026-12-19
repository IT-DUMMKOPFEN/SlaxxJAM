// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// User interface wiring: header/toolbar, track headers, browser, inspector,
// menus, dialogs (save, export, settings, help/info/history), shortcuts.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tauriWin = () => window.__TAURI__.window.getCurrentWindow();

// ================================================================ modals
function modal(html, { cls = '', onClose = null, closable = true } = {}) {
  const root = document.createElement('div');
  root.className = 'modal';
  root.innerHTML = `<div class="dialog ${cls}">${html}</div>`;
  $('#modalRoot').appendChild(root);
  renderIcons(root);
  applyLang(LANG, root);
  const close = () => { root.remove(); if (onClose) onClose(); };
  root.addEventListener('pointerdown', e => { if (e.target === root && closable) close(); });
  root.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  root._close = close;
  return root;
}
function topModal() { const m = $$('#modalRoot .modal'); return m[m.length - 1]; }

function confirmBox(title, text, buttons) {
  return new Promise(res => {
    const m = modal(`<h2>${esc(title)}</h2><div class="dbody"><p style="margin:0;line-height:1.6">${text}</p></div>
      <div class="dfoot">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`,
      { onClose: () => res(null) });
    m.querySelectorAll('[data-i]').forEach(btn => btn.onclick = () => { const v = buttons[+btn.dataset.i].value; m.remove(); res(v); });
  });
}

function promptBox(title, label, value, type = 'text') {
  return new Promise(res => {
    const m = modal(`<h2>${esc(title)}</h2><div class="dbody"><div class="frow"><label>${esc(label)}</label>
      <input id="pIn" type="${type}" value="${esc(value)}" step="0.01" style="width:160px"></div></div>
      <div class="dfoot"><button class="btn" data-close>${t('btn.cancel')}</button><button class="btn primary" id="pOk">${t('btn.ok')}</button></div>`,
      { onClose: () => res(null) });
    const inp = m.querySelector('#pIn');
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
    const ok = () => { const v = inp.value; m.remove(); res(v); };
    m.querySelector('#pOk').onclick = ok;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  });
}

async function confirmDiscard() {
  if (!UI.dirty) return true;
  const v = await confirmBox(t('dlg.unsaved'), t('dlg.unsavedText', esc(projectName())), [
    { label: t('btn.cancel'), value: 'cancel' },
    { label: t('btn.discard'), value: 'discard', danger: true },
    { label: t('btn.save'), value: 'save', primary: true },
  ]);
  if (v === 'save') return await doSave(false);
  return v === 'discard';
}

// ================================================================ menus
function showMenu(x, y, items) {
  const m = $('#ctx');
  m.innerHTML = '';
  for (const it of items) {
    if (it === '-') { m.appendChild(document.createElement('hr')); continue; }
    if (!it) continue;
    const b = document.createElement('button');
    b.innerHTML = `${it.icon ? icon(it.icon) : '<span style="width:15px"></span>'}<span>${esc(it.label)}</span>${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ''}`;
    b.disabled = !!it.disabled;
    b.onclick = () => { hideMenu(); it.fn(); };
    m.appendChild(b);
  }
  m.hidden = false;
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 6) + 'px';
  m.style.top = Math.min(y, innerHeight - r.height - 6) + 'px';
}
function hideMenu() { $('#ctx').hidden = true; }

const MOD = navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Strg';
function kb(k) { return k.replace('Mod', LANG === 'de' ? MOD : (MOD === 'Strg' ? 'Ctrl' : MOD)); }

function showTimelineMenu(x, y, h) {
  const has = UI.sel.size > 0;
  const beat = h.beat != null ? TL.snap(h.beat) : posBeat();
  if (h.area === 'clip') {
    const cb = TL.snap(TL.beatAt(x - TL.cv.getBoundingClientRect().left));
    showMenu(x, y, [
      { label: t('m.splitHere'), icon: 'scissors', fn: () => splitAt(cb, selClips()) },
      { label: t('m.splitPlayhead'), icon: 'scissors', kbd: 'S', fn: () => splitAt(posBeat()) },
      '-',
      { label: t('m.copy'), icon: 'copy', kbd: kb('Mod+C'), fn: copySel },
      { label: t('m.cut'), icon: 'scissors', kbd: kb('Mod+X'), fn: cutSel },
      { label: t('m.duplicate'), icon: 'copy', kbd: kb('Mod+D'), fn: duplicateSel },
      '-',
      { label: t('m.fadeIn'), icon: 'fadeIn', fn: () => fadeSel('in') },
      { label: t('m.fadeOut'), icon: 'fadeOut', fn: () => fadeSel('out') },
      { label: t('m.louder'), icon: 'volUp', kbd: kb('Mod+↑'), fn: () => gainSel(1.5) },
      { label: t('m.quieter'), icon: 'volDown', kbd: kb('Mod+↓'), fn: () => gainSel(-1.5) },
      { label: t('m.normalize'), icon: 'normalize', fn: normalizeSel },
      { label: t('m.reverse'), icon: 'reverse', kbd: 'R', fn: reverseSel },
      { label: t('m.stretch'), icon: 'stretch', fn: stretchSel },
      { label: t('m.mute'), icon: 'mute', fn: muteSel },
      '-',
      { label: t('m.delete'), icon: 'trash', kbd: LANG === 'de' ? 'Entf' : 'Del', fn: deleteSel },
    ]);
  } else if (h.area === 'track') {
    showMenu(x, y, [
      { label: t('m.paste'), icon: 'paste', kbd: kb('Mod+V'), disabled: !UI.clipboard, fn: () => paste(beat, P.tracks[h.ti].id) },
      { label: t('m.importHere'), icon: 'import', fn: async () => importPaths(await invoke('pick_audio_files'), { trackId: P.tracks[h.ti].id, beat }) },
      { label: t('m.playheadHere'), icon: 'play', fn: () => seekBeat(beat) },
      '-',
      { label: t('m.selectAll'), kbd: kb('Mod+A'), fn: selectAll },
      { label: t('m.splitPlayhead'), icon: 'scissors', kbd: 'S', disabled: !has, fn: () => splitAt(posBeat()) },
    ]);
  } else if (h.area === 'ruler') {
    showMenu(x, y, [
      { label: t('m.loopStart'), icon: 'loop', fn: () => edit(() => { P.loop.start = beat; if (P.loop.end <= beat) P.loop.end = beat + P.beatsPerBar * 4; P.loop.on = true; }, 'loop') },
      { label: t('m.loopEnd'), icon: 'loop', fn: () => edit(() => { P.loop.end = Math.max(beat, P.loop.start + 1); P.loop.on = true; }, 'loop') },
      { label: P.loop.on ? t('m.loopOff') : t('m.loopOn'), icon: 'loop', kbd: 'L', fn: toggleLoop },
      '-',
      { label: t('m.playheadHere'), icon: 'play', fn: () => seekBeat(beat) },
    ]);
  }
}

// ================================================================ header / toolbar
function toggleLoop() {
  edit(() => {
    if (P.loop.end <= P.loop.start) {
      const b = Math.floor(posBeat() / P.beatsPerBar) * P.beatsPerBar;
      P.loop.start = b; P.loop.end = b + P.beatsPerBar * 4;
    }
    P.loop.on = !P.loop.on;
  }, 'loop');
}

function updateHeader() {
  $('#btnPlay').classList.toggle('on', UI.playing);
  $('#btnPlay').innerHTML = icon(UI.playing ? 'pause' : 'play');
  $('#btnLoop').classList.toggle('on', P.loop.on);
  $('#btnMetro').classList.toggle('on', !!P.metronome);
  $('#btnSnap').classList.toggle('on', !!S.snap);
  $('#btnStretch').classList.toggle('on', !!P.stretchAll);
  $('#btnAutoBpm').classList.toggle('on', !!S.autoBpm && !P.bpmManual);
  $('#btnFollow').classList.toggle('on', !!S.follow);
  $('#grid').value = S.grid;
  if (document.activeElement !== $('#bpm')) $('#bpm').value = P.bpm;
  $('#sig').value = String(P.beatsPerBar);
  $('#masterVol').value = P.masterGain;
  $('#masterVal').textContent = `${P.masterGain > 0 ? '+' : ''}${Number(P.masterGain).toFixed(1)} dB`;
  $('#btnUndo').disabled = !UI.undo.length;
  $('#btnRedo').disabled = !UI.redo.length;
  const has = UI.sel.size > 0;
  $('#btnSplit').disabled = !P.clips.length;
  $('#btnDup').disabled = !has;
  $('#btnDel').disabled = !has;
  updateLcd();
}

function updateLcd() {
  $('#lcdBars').textContent = fmtBars(posBeat());
  $('#lcdTime').textContent = fmtTime(UI.pos);
}

let lastTitle = '';
function updateTitle() {
  const title = `${UI.dirty ? '• ' : ''}${projectName()} – SlaxxJAM`;
  if (title !== lastTitle) {
    lastTitle = title;
    document.title = title;
    tauriWin().setTitle(title).catch(() => {});
  }
  $('#stFile').textContent = UI.file ? UI.file : t('st.notSaved');
}

function wireHeader() {
  $('#btnNew').onclick = async () => { if (await confirmDiscard()) resetProject(); };
  $('#btnOpen').onclick = doOpen;
  $('#btnSave').onclick = () => doSave(false);
  $('#btnSave').oncontextmenu = e => { e.preventDefault(); doSave(true); };
  $('#btnExport').onclick = openExport;
  $('#btnUndo').onclick = undo;
  $('#btnRedo').onclick = redo;
  $('#btnHome').onclick = () => seek(0);
  $('#btnPlay').onclick = togglePlay;
  $('#btnStop').onclick = stopReturn;
  $('#btnLoop').onclick = toggleLoop;
  $('#btnMetro').onclick = () => edit(() => { P.metronome = !P.metronome; }, 'transport');
  $('#bpm').addEventListener('change', e => setBpm(e.target.value));
  $('#bpm').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); });
  $('#btnTap').onclick = tapTempo;
  $('#btnBpmFromSample').onclick = bpmFromSample;
  $('#sig').onchange = e => edit(() => { P.beatsPerBar = +e.target.value; }, 'tempo');
  $('#btnSnap').onclick = () => { S.snap = !S.snap; saveSettings(); updateHeader(); };
  $('#grid').onchange = e => { S.grid = e.target.value; saveSettings(); TL.requestDraw(); };
  $('#btnStretch').onclick = () => edit(() => { P.stretchAll = !P.stretchAll; }, 'tempo');
  $('#btnAutoBpm').onclick = () => {
    if (P.bpmManual) { edit(() => { P.bpmManual = false; }, 'tempo'); S.autoBpm = true; }
    else { S.autoBpm = !S.autoBpm; }
    saveSettings(); updateHeader();
    toast(S.autoBpm && !P.bpmManual ? t('msg.autoBpmOn') : t('msg.autoBpmOff'), '', null, 2500);
  };
  $('#btnAddTrack').onclick = addTrack;
  $('#btnDelTrack').onclick = () => askRemoveTrack(UI.selTrack || P.tracks[P.tracks.length - 1].id);
  $('#btnSplit').onclick = () => splitAt(posBeat());
  $('#btnDup').onclick = duplicateSel;
  $('#btnDel').onclick = deleteSel;
  $('#btnZoomIn').onclick = () => TL.zoomAt(1.4);
  $('#btnZoomOut').onclick = () => TL.zoomAt(1 / 1.4);
  $('#btnZoomFit').onclick = () => TL.zoomFit();
  $('#btnFollow').onclick = () => { S.follow = !S.follow; saveSettings(); updateHeader(); };
  let mBefore = null;
  $('#masterVol').addEventListener('pointerdown', () => { mBefore = snapshot(); });
  $('#masterVol').addEventListener('input', e => { P.masterGain = +e.target.value; syncEngine(); updateHeader(); });
  $('#masterVol').addEventListener('change', () => pushUndo(mBefore || snapshot(), 'mix'));
  $('#masterVol').addEventListener('dblclick', () => edit(() => { P.masterGain = 0; }, 'mix'));
  $('#btnHelp').onclick = () => openDoc('help');
  $('#btnInfo').onclick = () => openDoc('info');
  $('#btnHistory').onclick = () => openDoc('history');
  $('#btnSettings').onclick = openSettings;
  $('#btnLang').onclick = () => { S.lang = LANG === 'de' ? 'en' : 'de'; saveSettings(); setLanguage(S.lang); };
  $('#btnTheme').onclick = () => { S.theme = S.theme === 'light' ? 'dark' : 'light'; saveSettings(); applyTheme(); };
}

function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  $('#btnTheme').innerHTML = icon(S.theme === 'light' ? 'sun' : 'moon');
  TL.readColors();
}

function setLanguage(l) {
  applyLang(l);
  $('#btnLang').textContent = l.toUpperCase();
  renderHeads(); renderPool(); renderFiles(); renderInspector(); renderQuick(); updateTitle();
}

// ================================================================ track headers
function renderHeads() {
  const inner = $('#headsInner');
  inner.innerHTML = '';
  const th = UI.th;
  P.tracks.forEach((tr, i) => {
    const el = document.createElement('div');
    el.className = 'th' + (tr.id === UI.selTrack ? ' sel' : '') + (th < 70 ? ' compact' : '');
    el.style.top = (i * th) + 'px';
    el.style.height = th + 'px';
    el.dataset.id = tr.id;
    el.innerHTML = `
      <div class="col" style="background:${tr.color}" data-tip="${esc(t('tip.trackColor'))}"></div>
      <div class="body">
        <div class="r1">
          <input class="name" value="${esc(tr.name)}" readonly spellcheck="false">
          <button class="ms m ${tr.mute ? 'on' : ''}" data-tip="${esc(t('tip.mute'))}">M</button>
          <button class="ms s ${tr.solo ? 'on' : ''}" data-tip="${esc(t('tip.solo'))}">S</button>
        </div>
        <div class="r2"><span>Vol</span><input type="range" class="vol" min="-60" max="6" step="0.5" value="${tr.gain}"><span class="val">${fmtDb(tr.gain)}</span></div>
        <div class="r2 pan"><span>Pan</span><input type="range" class="pan" min="-100" max="100" step="1" value="${Math.round(tr.pan * 100)}"><span class="val">${fmtPan(tr.pan)}</span></div>
      </div>
      <div class="meter"><i></i></div>`;
    el.addEventListener('pointerdown', e => {
      if (UI.selTrack !== tr.id) { UI.selTrack = tr.id; $$('.th').forEach(x => x.classList.toggle('sel', x.dataset.id === tr.id)); TL.requestDraw(); }
    });
    const name = el.querySelector('.name');
    name.addEventListener('dblclick', () => { name.readOnly = false; name.focus(); name.select(); });
    name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') name.blur(); });
    name.addEventListener('blur', () => {
      name.readOnly = true;
      const v = name.value.trim() || tr.name;
      if (v !== tr.name) setTrack(tr.id, { name: v }, 'mix');
      name.value = v;
    });
    el.querySelector('.m').onclick = () => setTrack(tr.id, { mute: !tr.mute }, 'tracks');
    el.querySelector('.s').onclick = e => {
      if (e.ctrlKey || e.metaKey) edit(() => P.tracks.forEach(x => { x.solo = x.id === tr.id ? !tr.solo : false; }), 'tracks');
      else setTrack(tr.id, { solo: !tr.solo }, 'tracks');
    };
    el.querySelector('.col').onclick = e => {
      showMenu(e.clientX, e.clientY, COLORS.map((c, k) => ({
        label: `${t('m.color')} ${k + 1}`, fn: () => setTrack(tr.id, { color: c }, 'tracks'), icon: null, _c: c,
      })).concat(['-', { label: t('m.trackUp'), icon: 'up', disabled: i === 0, fn: () => moveTrack(tr.id, -1) },
        { label: t('m.trackDown'), disabled: i === P.tracks.length - 1, fn: () => moveTrack(tr.id, 1) },
        { label: t('m.trackDelete'), icon: 'trash', fn: () => askRemoveTrack(tr.id) }]));
      // colour swatches in the menu
      $$('#ctx button').slice(0, COLORS.length).forEach((b, k) => { b.querySelector('span').outerHTML = `<span style="width:15px;height:15px;border-radius:4px;background:${COLORS[k]}"></span>`; });
    };
    wireSlider(el.querySelector('.vol'), v => { tr.gain = v; el.querySelector('.r2 .val').textContent = fmtDb(v); }, 0);
    wireSlider(el.querySelector('input.pan'), v => { tr.pan = v / 100; el.querySelector('.r2.pan .val').textContent = fmtPan(tr.pan); }, 0);
    inner.appendChild(el);
  });
  $('#trackCount').textContent = `${P.tracks.length} / ${MAX_TRACKS}`;
  $('#btnAddTrack').disabled = P.tracks.length >= MAX_TRACKS;
  $('#btnDelTrack').disabled = P.tracks.length <= 1;
  bindTips(inner);
  TL.updateSize();
}

function wireSlider(el, apply, dflt) {
  let before = null;
  el.addEventListener('pointerdown', () => { before = snapshot(); });
  el.addEventListener('input', () => { apply(+el.value); syncEngine(); UI.dirty = true; });
  el.addEventListener('change', () => pushUndo(before || snapshot(), 'mix'));
  el.addEventListener('dblclick', () => { before = snapshot(); el.value = dflt; apply(dflt); syncEngine(); pushUndo(before, 'mix'); });
}

function fmtDb(v) { return v <= -60 ? '-∞' : `${v > 0 ? '+' : ''}${Number(v).toFixed(1)}`; }
function fmtPan(p) { const v = Math.round(p * 100); return v === 0 ? 'C' : (v < 0 ? `L${-v}` : `R${v}`); }

function moveTrack(id, d) {
  edit(() => {
    const i = trackIndex(id), j = i + d;
    if (j < 0 || j >= P.tracks.length) return;
    const [x] = P.tracks.splice(i, 1);
    P.tracks.splice(j, 0, x);
  }, 'tracks');
}

async function askRemoveTrack(id) {
  const tr = trackOf(id);
  if (!tr) return;
  const n = P.clips.filter(c => c.trackId === id).length;
  if (n) {
    const v = await confirmBox(t('dlg.delTrack'), t('dlg.delTrackText', esc(tr.name), n), [
      { label: t('btn.cancel'), value: false }, { label: t('btn.delete'), value: true, danger: true }]);
    if (!v) return;
  }
  removeTrack(id);
}

const meterVals = new Array(34).fill(0);
function updateMeters(m) {
  for (let i = 0; i < 34; i++) {
    const v = m ? (m[i] || 0) : 0;
    meterVals[i] = Math.max(v, meterVals[i] * 0.82);
  }
  const toPct = v => { const db = 20 * Math.log10(Math.max(v, 1e-5)); return clamp((db + 54) / 54 * 100, 0, 100); };
  $$('#headsInner .th').forEach((el, i) => { const m = el.querySelector('.meter i'); m.style.height = toPct(meterVals[i]) + '%'; m.style.setProperty('--mh', (UI.th - 12) + 'px'); });
  $('#mmL').style.width = toPct(meterVals[32]) + '%';
  $('#mmR').style.width = toPct(meterVals[33]) + '%';
}

// ================================================================ browser (pool + files)
let previewKey = null;
async function togglePreview(key, isFile) {
  if (previewKey === key) { previewKey = null; invoke('preview_stop'); renderPool(); renderFiles(); return; }
  previewKey = key;
  renderPool(); renderFiles();
  try {
    if (isFile) await invoke('preview_file', { path: key });
    else await invoke('preview_sample', { id: key });
  } catch (e) { toast(errText(e), 'err'); previewKey = null; renderPool(); renderFiles(); }
}

function renderPool() {
  const list = $('#poolList');
  if (!P.samples.length) {
    list.innerHTML = `<div class="bempty">${t('br.poolEmpty')}</div>`;
    return;
  }
  const uses = {};
  P.clips.forEach(c => { uses[c.sampleId] = (uses[c.sampleId] || 0) + 1; });
  list.innerHTML = '';
  for (const s of P.samples) {
    const el = document.createElement('div');
    el.className = 'bitem' + (s.missing ? ' missing' : '');
    const unsure = s.bpm && !s.isLoop && (s.bpmConfidence || 0) < 6;
    el.innerHTML = `<button class="ib small pv ${previewKey === s.id ? 'on' : ''}">${icon(previewKey === s.id ? 'stop' : 'play')}</button>
      <div style="flex:1;min-width:0"><div class="nm" title="${esc(s.path)}">${esc(s.name)}</div>
      <div class="meta">${fmtTime(s.duration || 0, false)} · ${t('br.used', uses[s.id] || 0)}</div></div>
      ${s.bpm ? `<span class="bpm ${unsure ? 'unsure' : ''}" title="${esc(unsure ? t('tip.bpmUnsure') : t('tip.bpmSure'))}">${round2(s.bpm)}</span>` : ''}`;
    el.querySelector('.pv').onclick = e => { e.stopPropagation(); if (!s.missing) togglePreview(s.id, false); };
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.pv') || s.missing) return;
      startItemDrag(e, { label: s.name, sample: s });
    });
    el.addEventListener('dblclick', () => { if (!s.missing) edit(() => { const c = addClip(s, UI.selTrack || P.tracks[0].id, TL.snap(posBeat())); UI.sel = new Set([c.id]); }); });
    el.addEventListener('contextmenu', e => { e.preventDefault(); poolMenu(e.clientX, e.clientY, s); });
    list.appendChild(el);
  }
}

function poolMenu(x, y, s) {
  showMenu(x, y, [
    { label: t('m.placePlayhead'), icon: 'plus', disabled: s.missing, fn: () => edit(() => { const c = addClip(s, UI.selTrack || P.tracks[0].id, TL.snap(posBeat())); UI.sel = new Set([c.id]); }) },
    { label: t('m.preview'), icon: 'play', disabled: s.missing, fn: () => togglePreview(s.id, false) },
    '-',
    { label: t('m.setBpm'), icon: 'metro', fn: async () => {
      const v = await promptBox(t('m.setBpm'), 'BPM', s.bpm || P.bpm, 'number');
      if (v == null) return;
      const b = round2(clamp(+v || 0, 0, 400));
      edit(() => { s.bpm = b || null; s.isLoop = true; P.clips.forEach(c => { if (c.sampleId === s.id) c.srcBpm = s.bpm; }); });
    } },
    { label: t('m.halfBpm'), disabled: !s.bpm, fn: () => edit(() => { s.bpm = round2(s.bpm / 2); P.clips.forEach(c => { if (c.sampleId === s.id) c.srcBpm = s.bpm; }); }) },
    { label: t('m.doubleBpm'), disabled: !s.bpm, fn: () => edit(() => { s.bpm = round2(s.bpm * 2); P.clips.forEach(c => { if (c.sampleId === s.id) c.srcBpm = s.bpm; }); }) },
    { label: t('m.redetect'), icon: 'refresh', disabled: s.missing, fn: async () => {
      const r = await invoke('redetect_tempo', { id: s.id, bpb: P.beatsPerBar });
      edit(() => { s.bpm = r.bpm != null ? round2(r.bpm) : null; s.bpmConfidence = r.bpmConfidence; s.isLoop = r.isLoop; P.clips.forEach(c => { if (c.sampleId === s.id) c.srcBpm = s.bpm; }); });
      toast(s.bpm ? t('msg.bpmDetected', s.bpm) : t('msg.noBpm'), s.bpm ? 'ok' : 'err');
    } },
    '-',
    { label: t('m.relink'), icon: 'link', fn: () => relinkSample(s) },
    { label: t('m.reveal'), icon: 'folder', disabled: s.missing, fn: () => invoke('reveal', { path: s.path }) },
    { label: t('m.removeSample'), icon: 'trash', fn: () => removeSample(s) },
  ]);
}

async function relinkSample(s) {
  const p = await invoke('pick_audio_file');
  if (!p) return;
  try {
    busy(1, t('st.loading'));
    const r = await loadSampleData(p, s.id);
    edit(() => { Object.assign(s, { path: p, name: r.name, frames: r.frames, duration: r.duration, peak: r.peak }); delete s.missing; });
  } catch (e) { toast(errText(e), 'err'); } finally { busy(-1); }
}

async function removeSample(s) {
  const n = P.clips.filter(c => c.sampleId === s.id).length;
  if (n) {
    const v = await confirmBox(t('dlg.removeSample'), t('dlg.removeSampleText', esc(s.name), n), [
      { label: t('btn.cancel'), value: false }, { label: t('btn.delete'), value: true, danger: true }]);
    if (!v) return;
  }
  edit(() => { P.clips = P.clips.filter(c => c.sampleId !== s.id); P.samples = P.samples.filter(x => x !== s); });
}

let curDir = '';
let dirs = {};
async function openDir(p) {
  try {
    const r = await invoke('list_dir', { path: p || '' });
    curDir = r.path;
    S.lastFileDir = curDir; saveSettings();
    fileEntries = r.entries;
    fileParent = r.parent;
    renderFiles();
  } catch (e) { toast(errText(e), 'err'); }
}
let fileEntries = [], fileParent = null;
function renderFiles() {
  const list = $('#fileList');
  $('#curPath').textContent = '\u200E' + curDir + '\u200E';
  $('#curPath').title = curDir;
  $('#btnUp').disabled = !fileParent;
  if (!fileEntries.length) { list.innerHTML = `<div class="bempty">${t('br.noAudio')}</div>`; return; }
  list.innerHTML = '';
  for (const en of fileEntries) {
    const el = document.createElement('div');
    el.className = 'bitem' + (en.dir ? ' dir' : '');
    if (en.dir) {
      el.innerHTML = `${icon('folder')}<div class="nm">${esc(en.name)}</div>`;
      el.onclick = () => openDir(en.path);
    } else {
      el.innerHTML = `<button class="ib small pv ${previewKey === en.path ? 'on' : ''}">${icon(previewKey === en.path ? 'stop' : 'play')}</button>
        <div class="nm" title="${esc(en.path)}">${esc(en.name)}</div><span class="meta">${(en.size / 1048576).toFixed(1)} MB</span>`;
      el.querySelector('.pv').onclick = e => { e.stopPropagation(); togglePreview(en.path, true); };
      el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('.pv')) return;
        startItemDrag(e, { label: en.name, path: en.path });
      });
      el.addEventListener('dblclick', () => importPaths([en.path], { trackId: UI.selTrack || P.tracks[0].id, beat: TL.snap(posBeat()) }));
      el.addEventListener('contextmenu', e => {
        e.preventDefault();
        showMenu(e.clientX, e.clientY, [
          { label: t('m.placePlayhead'), icon: 'plus', fn: () => importPaths([en.path], { trackId: UI.selTrack || P.tracks[0].id, beat: TL.snap(posBeat()) }) },
          { label: t('m.toPool'), icon: 'import', fn: () => importPaths([en.path]) },
          { label: t('m.preview'), icon: 'play', fn: () => togglePreview(en.path, true) },
        ]);
      });
    }
    list.appendChild(el);
  }
}

function renderQuick() {
  const q = $('#quickDirs');
  q.innerHTML = '';
  for (const [k, p] of [['br.music', dirs.music], ['br.home', dirs.home], ['br.desktop', dirs.desktop], ['br.documents', dirs.documents]]) {
    if (!p) continue;
    const b = document.createElement('button');
    b.textContent = t(k);
    b.title = p;
    b.onclick = () => openDir(p);
    q.appendChild(b);
  }
}

function startItemDrag(e, item) {
  const x0 = e.clientX, y0 = e.clientY;
  let active = false;
  const ghost = $('#ghost');
  const beats = () => {
    if (!item.sample) return 4;
    const f = (S.stretchDefault && item.sample.bpm && P.stretchAll) ? item.sample.bpm / P.bpm : 1;
    return item.sample.duration * f / beatSec();
  };
  const move = ev => {
    if (!active && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5) {
      active = true;
      ghost.textContent = item.label;
      ghost.hidden = false;
    }
    if (!active) return;
    ghost.style.left = (ev.clientX + 12) + 'px';
    ghost.style.top = (ev.clientY + 10) + 'px';
    TL.setDrop(ev.clientX, ev.clientY, beats());
  };
  const up = ev => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    ghost.hidden = true;
    if (!active) return;
    const tgt = TL.setDrop(ev.clientX, ev.clientY, beats());
    TL.clearDrop();
    if (!tgt) return;
    if (item.sample) edit(() => { const c = addClip(item.sample, tgt.trackId, tgt.beat); UI.sel = new Set([c.id]); UI.selTrack = tgt.trackId; });
    else importPaths([item.path], tgt);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function wireBrowser() {
  $$('.tabs button').forEach(b => b.onclick = () => {
    $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    $('#paneP').hidden = b.dataset.tab !== 'pool';
    $('#paneF').hidden = b.dataset.tab !== 'files';
  });
  $('#btnImport').onclick = async () => importPaths(await invoke('pick_audio_files'));
  $('#btnPoolClean').onclick = () => {
    const used = new Set(P.clips.map(c => c.sampleId));
    const n = P.samples.filter(s => !used.has(s.id)).length;
    if (!n) { toast(t('msg.poolClean0'), '', null, 2000); return; }
    edit(() => { P.samples = P.samples.filter(s => used.has(s.id)); });
    toast(t('msg.poolClean', n), 'ok', null, 2500);
  };
  $('#btnUp').onclick = () => fileParent && openDir(fileParent);
  $('#btnPickDir').onclick = async () => { const p = await invoke('pick_folder'); if (p) openDir(p); };
}

// ================================================================ inspector
function renderInspector(soft = false) {
  const box = $('#inspector');
  if (soft && box.contains(document.activeElement)) { updateInspectorValues(); return; }
  const cs = selClips();
  if (!cs.length) {
    box.innerHTML = `<span class="ihint">${icon('info')} ${t('ins.hint')}</span>`;
    return;
  }
  if (cs.length > 1) {
    box.innerHTML = `<div class="ititle"><b>${t('ins.multi', cs.length)}</b><small>${t('ins.multiSub')}</small></div>
      <button class="ib" data-a="down">${icon('volDown')}</button><button class="ib" data-a="up">${icon('volUp')}</button>
      <button class="btn small" data-a="fin">${icon('fadeIn')}${t('ins.fadeIn')}</button>
      <button class="btn small" data-a="fout">${icon('fadeOut')}${t('ins.fadeOut')}</button>
      <button class="btn small" data-a="rev">${icon('reverse')}${t('ins.reverse')}</button>
      <button class="btn small" data-a="str">${icon('stretch')}${t('ins.stretch')}</button>
      <button class="btn small" data-a="norm">${icon('normalize')}${t('ins.normalize')}</button>
      <button class="btn small" data-a="dup">${icon('copy')}${t('ins.duplicate')}</button>
      <button class="btn small danger" data-a="del">${icon('trash')}${t('ins.delete')}</button>`;
    wireInspectorActions(box);
    return;
  }
  const c = cs[0];
  const s = sampleOf(c);
  const f = factor(c);
  box.innerHTML = `
    <div class="ititle"><b title="${esc(s?.path || '')}">${esc(clipName(c))}</b><small id="insSub"></small></div>
    <div class="ifield">${icon('volUp')}<input type="range" id="insGain" min="-36" max="18" step="0.1" value="${c.gain}"><span class="val" id="insGainV"></span>
      <button class="ib small" data-a="down" data-tip="${esc(t('m.quieter'))}">${icon('minus')}</button><button class="ib small" data-a="up" data-tip="${esc(t('m.louder'))}">${icon('plus')}</button></div>
    <div class="ifield"><button class="ib small" data-a="fin" data-tip="${esc(t('m.fadeIn'))}">${icon('fadeIn')}</button><input type="number" id="insFi" min="0" step="0.05" value="${c.fadeIn}"><span>s</span></div>
    <div class="ifield"><button class="ib small" data-a="fout" data-tip="${esc(t('m.fadeOut'))}">${icon('fadeOut')}</button><input type="number" id="insFo" min="0" step="0.05" value="${c.fadeOut}"><span>s</span></div>
    <label class="toggle"><input type="checkbox" id="insRev" ${c.reverse ? 'checked' : ''}>${t('ins.reverse')}</label>
    <label class="toggle"><input type="checkbox" id="insMute" ${c.muted ? 'checked' : ''}>${t('ins.mute')}</label>
    <label class="toggle" data-tip="${esc(t('tip.clipStretch'))}"><input type="checkbox" id="insStr" ${c.stretch ? 'checked' : ''}>${t('ins.stretch')}</label>
    <div class="ifield"><span>${t('ins.srcBpm')}</span><input type="number" id="insBpm" min="20" max="400" step="0.01" value="${c.srcBpm || ''}" placeholder="—">
      <button class="ib small" data-a="half" data-tip="÷2">½</button><button class="ib small" data-a="dbl" data-tip="×2">2×</button></div>
    <button class="btn small" data-a="norm">${icon('normalize')}${t('ins.normalize')}</button>
    <button class="btn small" data-a="split">${icon('scissors')}${t('ins.split')}</button>
    <button class="btn small" data-a="dup">${icon('copy')}</button>
    <button class="btn small danger" data-a="del">${icon('trash')}</button>`;
  wireInspectorActions(box);
  let before = null;
  const g = box.querySelector('#insGain');
  g.addEventListener('pointerdown', () => { before = snapshot(); });
  g.addEventListener('input', () => { c.gain = +g.value; syncEngine(); TL.requestDraw(); updateInspectorValues(); });
  g.addEventListener('change', () => pushUndo(before || snapshot(), 'clips-ui'));
  g.addEventListener('dblclick', () => { before = snapshot(); c.gain = 0; pushUndo(before, 'clips'); });
  const num = (id, fn) => {
    const el = box.querySelector(id);
    el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') el.blur(); });
    el.addEventListener('change', () => edit(() => fn(el.value), 'clips'));
  };
  num('#insFi', v => { const tl = c.length * factor(c); c.fadeIn = round2(clamp(+v || 0, 0, tl - c.fadeOut)); });
  num('#insFo', v => { const tl = c.length * factor(c); c.fadeOut = round2(clamp(+v || 0, 0, tl - c.fadeIn)); });
  num('#insBpm', v => { const b = +v; c.srcBpm = b >= 20 && b <= 400 ? round2(b) : null; if (!c.srcBpm) c.stretch = false; });
  box.querySelector('#insRev').onchange = e => edit(() => { c.reverse = e.target.checked; }, 'clips');
  box.querySelector('#insMute').onchange = e => edit(() => { c.muted = e.target.checked; }, 'clips');
  box.querySelector('#insStr').onchange = e => edit(() => { c.stretch = e.target.checked; if (c.stretch && !c.srcBpm) c.srcBpm = s?.bpm || P.bpm; }, 'clips');
  bindTips(box);
  updateInspectorValues();
}

function updateInspectorValues() {
  const cs = selClips();
  if (cs.length !== 1) return;
  const c = cs[0];
  const sub = $('#insSub'), gv = $('#insGainV');
  if (!sub) return;
  const tr = trackOf(c.trackId);
  const f = factor(c);
  sub.textContent = `${tr ? tr.name : ''} · ${fmtBars(c.start)} · ${(c.length * f).toFixed(2)} s${f !== 1 ? ` · ${Math.round(100 / f)} %` : ''}`;
  gv.textContent = `${c.gain > 0 ? '+' : ''}${c.gain.toFixed(1)} dB`;
  const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
  set('#insGain', c.gain); set('#insFi', c.fadeIn); set('#insFo', c.fadeOut);
}

function wireInspectorActions(box) {
  const A = {
    up: () => gainSel(1.5), down: () => gainSel(-1.5), fin: () => fadeSel('in'), fout: () => fadeSel('out'),
    rev: reverseSel, str: stretchSel, norm: normalizeSel, dup: duplicateSel, del: deleteSel, split: () => splitAt(posBeat()),
    half: () => applySel(c => { if (c.srcBpm) c.srcBpm = round2(c.srcBpm / 2); }),
    dbl: () => applySel(c => { if (c.srcBpm) c.srcBpm = round2(c.srcBpm * 2); }),
  };
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => A[b.dataset.a] && A[b.dataset.a]());
}

// ================================================================ files: open / save
async function doOpen(path) {
  if (!(await confirmDiscard())) return;
  const p = typeof path === 'string' ? path : await invoke('pick_project');
  if (p) loadProjectFile(p);
}

function askEmbed() {
  return new Promise(res => {
    let choice = P.embed != null ? P.embed : true;
    const m = modal(`<h2>${icon('save')}<span>${t('dlg.saveTitle')}</span></h2>
      <div class="dbody">
        <div class="choice ${choice ? 'on' : ''}" data-v="1"><input type="radio" name="emb" ${choice ? 'checked' : ''}><div><b>${t('dlg.embed')}</b><small>${t('dlg.embedText')}</small></div></div>
        <div class="choice ${!choice ? 'on' : ''}" data-v="0"><input type="radio" name="emb" ${!choice ? 'checked' : ''}><div><b>${t('dlg.link')}</b><small>${t('dlg.linkText')}</small></div></div>
        <label class="toggle" style="margin-top:8px"><input type="checkbox" id="embRemember">${t('dlg.remember')}</label>
      </div>
      <div class="dfoot"><button class="btn" data-close>${t('btn.cancel')}</button><button class="btn primary" id="embOk">${t('btn.continue')}</button></div>`,
      { onClose: () => res(null) });
    m.querySelectorAll('.choice').forEach(ch => ch.onclick = () => {
      choice = ch.dataset.v === '1';
      m.querySelectorAll('.choice').forEach(x => { x.classList.toggle('on', x === ch); x.querySelector('input').checked = x === ch; });
    });
    m.querySelector('#embOk').onclick = () => {
      if (m.querySelector('#embRemember').checked) { S.embedDefault = choice ? 'embed' : 'link'; saveSettings(); }
      m.remove();
      res(choice);
    };
  });
}

async function doSave(saveAs) {
  let path = UI.file;
  let embed = P.embed;
  if (!path || saveAs || embed == null) {
    if (S.embedDefault === 'embed') embed = true;
    else if (S.embedDefault === 'link') embed = false;
    else {
      embed = await askEmbed();
      if (embed == null) return false;
    }
  }
  if (!path || saveAs) {
    path = await invoke('pick_save', { kind: 'sjam', name: projectName() });
    if (!path) return false;
  }
  return await saveProjectTo(path, embed);
}

// ================================================================ export
const EX_DEFAULT = {
  format: 'wav', bits: 16, rate: 48000, kbps: 320, normalize: true, range: 'all', tail: 1,
  title: '', artist: '', video: {
    viz: 'bars', color: '#7fc4ff', position: 'center', mirror: true, pulse: true, vignette: true, grain: false, hue: false, fade: true,
    quality: 'normal', bgMode: 'gradient', bg1: '#1b3f7a', bg2: '#050d1f', bgImage: '', dim: 0.35, logo: true,
  },
};

function drawVideoBg(cv, o, preview) {
  const ctx = cv.getContext('2d');
  const W = 1280, H = 720;
  cv.width = W; cv.height = H;
  const v = o.video;
  const finish = img => {
    if (img) {
      const k = Math.max(W / img.width, H / img.height);
      const w = img.width * k, h = img.height * k;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      ctx.fillStyle = `rgba(0,0,0,${v.dim})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H / 2, W * 0.75);
      g.addColorStop(0, v.bg1); g.addColorStop(1, v.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (preview && v.viz !== 'none') {
      // layout preview of the visualiser (the real one is rendered by ffmpeg)
      ctx.fillStyle = v.color;
      ctx.globalAlpha = 0.55;
      const mirror = v.mirror && v.viz !== 'scope';
      const vh = { wave: 260, spectrum: 320, scope: 440 }[v.viz] || 220;
      const vw = v.viz === 'scope' ? 440 : 1100;
      const th = mirror ? vh * 2 : vh;
      const y0 = v.position === 'bottom' ? H - th - (mirror ? 20 : 40) : (H - th) / 2;
      const x0 = (W - vw) / 2;
      if (v.viz === 'scope') {
        ctx.beginPath(); ctx.ellipse(W / 2, y0 + th / 2, 150, 110, Math.PI / 4, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = v.color; ctx.stroke();
      } else if (v.viz === 'wave') {
        ctx.beginPath();
        for (let x = 0; x <= vw; x += 4) { const yy = y0 + vh / 2 + Math.sin(x / 23) * Math.sin(x / 140) * vh * 0.4; x ? ctx.lineTo(x0 + x, yy) : ctx.moveTo(x0 + x, yy); }
        ctx.lineWidth = 3; ctx.strokeStyle = v.color; ctx.stroke();
      } else {
        for (let x = 0; x < vw; x += 9) {
          const a = Math.abs(Math.sin(x / 47) * Math.cos(x / 131)) * 0.9 + 0.08;
          const bh = a * vh * (v.viz === 'spectrum' ? 0.5 : 1);
          if (mirror) ctx.fillRect(x0 + x, y0 + vh - bh, 6, bh * 2);
          else ctx.fillRect(x0 + x, y0 + vh - bh, 6, bh);
        }
      }
      ctx.globalAlpha = 1;
    }
    // text
    const center = v.position === 'bottom';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    if (o.title) {
      ctx.font = 'italic 900 64px Inter, "Segoe UI", system-ui, sans-serif';
      ctx.fillText(o.title, W / 2, center ? H * 0.36 : 110, W - 120);
    }
    if (o.artist) {
      ctx.font = '600 32px Inter, "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(220,232,250,.9)';
      ctx.fillText(o.artist, W / 2, center ? H * 0.36 + 56 : 160, W - 120);
    }
    ctx.shadowBlur = 0;
    if (v.logo) {
      const lg = document.querySelector('.brand img');
      ctx.globalAlpha = 0.85;
      try { ctx.drawImage(lg, W - 86, H - 86, 56, 56); } catch (_) {}
      ctx.font = 'italic 900 22px Inter, "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SlaxxJAM', W - 96, H - 50);
      ctx.globalAlpha = 1;
    }
  };
  if (v.bgMode === 'image' && v.bgImage) {
    const img = new Image();
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = v.bgImage;
    return new Promise(r => { img.addEventListener('load', () => r()); img.addEventListener('error', () => r()); });
  }
  finish(null);
  return Promise.resolve();
}

function openExport() {
  if (!P.clips.length) { toast(t('msg.nothingExport'), 'err'); return; }
  const o = JSON.parse(JSON.stringify(Object.assign({}, EX_DEFAULT, P.export || {})));
  o.video = Object.assign({}, EX_DEFAULT.video, (P.export && P.export.video) || {});
  if (!o.title) o.title = projectName();
  const m = modal(`<h2>${icon('export')}<span>${t('ex.title')}</span><button class="ib x" data-close>${icon('x')}</button></h2>
    <div class="dbody" id="exBody">
      <div class="frow"><label>${t('ex.format')}</label><div class="seg" id="exFmt"><button data-v="wav">WAV</button><button data-v="mp3">MP3</button><button data-v="mp4">MP4 ${t('ex.video')}</button></div></div>
      <div class="excols" id="exCols">
        <div>
          <div class="frow"><label>${t('ex.range')}</label><div class="seg" id="exRange"><button data-v="all">${t('ex.all')}</button><button data-v="loop" ${P.loop.end > P.loop.start ? '' : 'disabled'}>${t('ex.loop')}</button></div></div>
          <div class="frow"><label>${t('ex.rate')}</label><div class="seg" id="exRate"><button data-v="44100">44.1 kHz</button><button data-v="48000">48 kHz</button></div></div>
          <div class="frow" data-f="wav"><label>${t('ex.bits')}</label><div class="seg" id="exBits"><button data-v="16">16 Bit</button><button data-v="24">24 Bit</button><button data-v="32">32 Bit float</button></div></div>
          <div class="frow" data-f="mp3"><label>${t('ex.kbps')}</label><select id="exKbps"><option>128</option><option>192</option><option>256</option><option>320</option></select><span class="muted small">kbit/s</span></div>
          <div class="frow"><label>${t('ex.tail')}</label><input type="number" id="exTail" min="0" max="30" step="0.5"><span class="muted small">${t('ex.tailHint')}</span></div>
          <div class="frow"><label></label><label class="toggle"><input type="checkbox" id="exNorm">${t('ex.normalize')}</label></div>
          <div class="frow" data-f="mp3 mp4"><label>${t('ex.songTitle')}</label><input type="text" id="exT" style="flex:1"></div>
          <div class="frow" data-f="mp3 mp4"><label>${t('ex.artist')}</label><input type="text" id="exA" style="flex:1"></div>
          <div data-f="mp4">
            <div class="frow"><label>${t('ex.bg')}</label><div class="seg" id="exBgMode"><button data-v="gradient">${t('ex.gradient')}</button><button data-v="image">${t('ex.image')}</button></div></div>
            <div class="frow" id="exGradRow"><label></label><input type="color" class="colorin" id="exBg1"><input type="color" class="colorin" id="exBg2"><span class="muted small">${t('ex.gradHint')}</span></div>
            <div class="frow" id="exImgRow"><label></label><button class="btn small" id="exPickImg">${icon('image')}${t('ex.pickImage')}</button><span class="muted small">${t('ex.dim')}</span><input type="range" id="exDim" min="0" max="0.8" step="0.05" style="width:100px"></div>
            <div class="frow"><label></label><label class="toggle"><input type="checkbox" id="exLogo">${t('ex.logo')}</label></div>
          </div>
        </div>
        <div data-f="mp4">
          <canvas id="exPreview"></canvas>
          <div class="frow"><label>${t('ex.viz')}</label><select id="exViz">
            <option value="bars">${t('ex.vBars')}</option><option value="wave">${t('ex.vWave')}</option><option value="spectrum">${t('ex.vSpectrum')}</option>
            <option value="scope">${t('ex.vScope')}</option><option value="none">${t('ex.vNone')}</option></select>
            <input type="color" class="colorin" id="exCol" data-tip="${esc(t('ex.color'))}"></div>
          <div class="frow"><label>${t('ex.pos')}</label><div class="seg" id="exPos"><button data-v="center">${t('ex.center')}</button><button data-v="bottom">${t('ex.bottom')}</button></div></div>
          <div class="frow"><label>${t('ex.fx')}</label><div class="fx">
            <label class="toggle"><input type="checkbox" data-fx="mirror">${t('ex.fxMirror')}</label>
            <label class="toggle"><input type="checkbox" data-fx="pulse">${t('ex.fxPulse')}</label>
            <label class="toggle"><input type="checkbox" data-fx="vignette">${t('ex.fxVignette')}</label>
            <label class="toggle"><input type="checkbox" data-fx="grain">${t('ex.fxGrain')}</label>
            <label class="toggle"><input type="checkbox" data-fx="hue">${t('ex.fxHue')}</label>
            <label class="toggle"><input type="checkbox" data-fx="fade">${t('ex.fxFade')}</label>
          </div></div>
          <div class="frow"><label>${t('ex.quality')}</label><div class="seg" id="exQ"><button data-v="small">${t('ex.qSmall')}</button><button data-v="normal">${t('ex.qNormal')}</button><button data-v="high">${t('ex.qHigh')}</button></div></div>
          <div class="muted small">1280 × 720 (720p) · 30 fps · H.264 + AAC</div>
        </div>
      </div>
    </div>
    <div class="dfoot"><span class="muted small grow" id="exInfo"></span><button class="btn" data-close>${t('btn.cancel')}</button><button class="btn primary" id="exGo">${icon('export')}${t('ex.go')}</button></div>`,
    { cls: 'wide' });
  const q = s => m.querySelector(s);
  const seg = (id, get, set) => {
    const el = q(id);
    const upd = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get())));
    el.querySelectorAll('button').forEach(b => b.onclick = () => { set(b.dataset.v); upd(); refresh(); });
    upd();
  };
  const refresh = () => {
    m.querySelectorAll('[data-f]').forEach(el => { el.hidden = !el.dataset.f.split(' ').includes(o.format); });
    q('#exCols').classList.toggle('one', o.format !== 'mp4');
    m.querySelector('.dialog').classList.toggle('wide', o.format === 'mp4');
    q('#exGradRow').hidden = o.video.bgMode !== 'gradient';
    q('#exImgRow').hidden = o.video.bgMode !== 'image';
    const len = o.range === 'loop' ? (P.loop.end - P.loop.start) * beatSec() : songEndBeats() * beatSec() + o.tail;
    q('#exInfo').textContent = `${t('ex.length')}: ${fmtTime(len, false)}`;
    if (o.format === 'mp4') drawVideoBg(q('#exPreview'), o, true);
  };
  seg('#exFmt', () => o.format, v => { o.format = v; });
  seg('#exRange', () => o.range, v => { o.range = v; });
  seg('#exRate', () => o.rate, v => { o.rate = +v; });
  seg('#exBits', () => o.bits, v => { o.bits = +v; });
  seg('#exBgMode', () => o.video.bgMode, v => { o.video.bgMode = v; });
  seg('#exPos', () => o.video.position, v => { o.video.position = v; });
  seg('#exQ', () => o.video.quality, v => { o.video.quality = v; });
  const bind = (id, key, obj = o, ev = 'input', conv = x => x) => {
    const el = q(id);
    if (el.type === 'checkbox') el.checked = !!obj[key]; else el.value = obj[key];
    el.addEventListener(ev, () => { obj[key] = el.type === 'checkbox' ? el.checked : conv(el.value); refresh(); });
    el.addEventListener('keydown', e => e.stopPropagation());
  };
  bind('#exKbps', 'kbps', o, 'change', x => +x);
  bind('#exTail', 'tail', o, 'input', x => +x || 0);
  bind('#exNorm', 'normalize', o, 'change');
  bind('#exT', 'title');
  bind('#exA', 'artist');
  bind('#exBg1', 'bg1', o.video);
  bind('#exBg2', 'bg2', o.video);
  bind('#exDim', 'dim', o.video, 'input', x => +x);
  bind('#exLogo', 'logo', o.video, 'change');
  bind('#exViz', 'viz', o.video, 'change');
  bind('#exCol', 'color', o.video);
  m.querySelectorAll('[data-fx]').forEach(el => {
    el.checked = !!o.video[el.dataset.fx];
    el.onchange = () => { o.video[el.dataset.fx] = el.checked; refresh(); };
  });
  q('#exPickImg').onclick = async () => {
    const p = await invoke('pick_image');
    if (!p) return;
    try { o.video.bgImage = await invoke('read_image', { path: p }); refresh(); } catch (e) { toast(errText(e), 'err'); }
  };
  bindTips(m);
  refresh();
  q('#exGo').onclick = async () => {
    const path = await invoke('pick_save', { kind: o.format, name: o.title || projectName() });
    if (!path) return;
    const store = JSON.parse(JSON.stringify(o));
    store.video.bgImage = o.video.bgImage && o.video.bgImage.length < 3_000_000 ? o.video.bgImage : '';
    P.export = store;
    UI.dirty = true;
    let background = '';
    if (o.format === 'mp4') {
      const cv = document.createElement('canvas');
      await drawVideoBg(cv, o, false);
      background = cv.toDataURL('image/png');
    }
    m.remove();
    runExport(Object.assign({}, o, { path, video: o.format === 'mp4' ? Object.assign({}, o.video, { background }) : null }));
  };
}

async function runExport(opts) {
  if (UI.playing) pause();
  const m = modal(`<h2>${icon('export')}<span>${t('ex.running')}</span></h2>
    <div class="dbody"><p id="exPhase" class="muted" style="margin-top:0"></p><div class="progress"><i id="exBar"></i></div><p class="small muted" style="margin-bottom:0">${esc(opts.path)}</p></div>
    <div class="dfoot"><button class="btn" id="exCancel">${t('btn.cancel')}</button></div>`, { closable: false });
  const phases = { stretch: t('ex.phStretch'), render: t('ex.phRender'), encode: opts.format === 'mp4' ? t('ex.phVideo') : t('ex.phEncode'), done: t('ex.phDone') };
  const un = await listen('export-progress', e => {
    const { phase, pct } = e.payload;
    const total = phase === 'render' ? pct * 0.4 : phase === 'encode' ? 0.4 + pct * 0.6 : phase === 'done' ? 1 : 0.02;
    m.querySelector('#exBar').style.width = (total * 100).toFixed(1) + '%';
    m.querySelector('#exPhase').textContent = phases[phase] || phase;
  });
  m.querySelector('#exCancel').onclick = () => invoke('export_cancel');
  try {
    const out = await invoke('export_start', { opts });
    un();
    m.remove();
    const r = await confirmBox(t('ex.doneTitle'), t('ex.doneText', esc(out.split(/[\\/]/).pop())), [
      { label: t('btn.close'), value: 0 }, { label: t('ex.reveal'), value: 1, primary: true }]);
    if (r === 1) invoke('reveal', { path: out });
  } catch (e) {
    un();
    m.remove();
    if (errText(e) !== 'cancel') confirmBox(t('ex.failed'), esc(errText(e)).replace(/\n/g, '<br>'), [{ label: t('btn.ok'), value: 0, primary: true }]);
    else toast(t('ex.cancelled'), '', null, 2500);
  }
}

// ================================================================ settings
async function openSettings() {
  const devs = await invoke('list_devices').catch(() => []);
  const info = await invoke('app_info').catch(() => ({}));
  const m = modal(`<h2>${icon('gear')}<span>${t('set.title')}</span><button class="ib x" data-close>${icon('x')}</button></h2>
    <div class="dbody">
      <div class="frow"><label>${t('set.lang')}</label><div class="seg" id="sLang"><button data-v="de">Deutsch</button><button data-v="en">English</button></div></div>
      <div class="frow"><label>${t('set.theme')}</label><div class="seg" id="sTheme"><button data-v="dark">${t('set.dark')}</button><button data-v="light">${t('set.light')}</button></div></div>
      <div class="frow"><label>${t('set.device')}</label><select id="sDev" style="flex:1;max-width:320px"><option value="">${t('set.defaultDev')}</option>
        ${devs.map(d => `<option ${d === S.device ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div>
      <div class="frow"><label></label><span class="muted small">${esc(info.device || '–')} · ${info.deviceRate ? info.deviceRate + ' Hz' : ''} · ${t('set.engine')} 48 kHz / 32 Bit float</span></div>
      <div class="frow"><label>${t('set.tempo')}</label><label class="toggle"><input type="checkbox" id="sAuto">${t('set.autoBpm')}</label></div>
      <div class="frow"><label></label><label class="toggle"><input type="checkbox" id="sStr">${t('set.stretchDefault')}</label></div>
      <div class="frow"><label>${t('set.save')}</label><div class="seg" id="sEmb"><button data-v="ask">${t('set.ask')}</button><button data-v="embed">${t('set.embed')}</button><button data-v="link">${t('set.link')}</button></div></div>
      <div class="frow"><label>${t('set.view')}</label><label class="toggle"><input type="checkbox" id="sFollow">${t('set.follow')}</label></div>
      <div class="frow"><label></label><label class="toggle"><input type="checkbox" id="sTips">${t('set.tooltips')}</label></div>
      <div class="frow"><label>${t('set.trackH')}</label><input type="range" id="sTh" min="52" max="180" step="4" value="${UI.th}" style="width:180px"></div>
    </div>
    <div class="dfoot"><button class="btn danger" id="sReset">${t('set.reset')}</button><span class="grow"></span><button class="btn primary" data-close>${t('btn.close')}</button></div>`);
  const q = s => m.querySelector(s);
  const seg = (id, get, set) => {
    const el = q(id);
    const upd = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get())));
    el.querySelectorAll('button').forEach(b => b.onclick = () => { set(b.dataset.v); saveSettings(); upd(); });
    upd();
  };
  seg('#sLang', () => LANG, v => { S.lang = v; setLanguage(v); applyLang(v, m); });
  seg('#sTheme', () => S.theme, v => { S.theme = v; applyTheme(); });
  seg('#sEmb', () => S.embedDefault, v => { S.embedDefault = v; });
  q('#sDev').onchange = e => { S.device = e.target.value; saveSettings(); invoke('set_device', { name: S.device }); };
  const tog = (id, key, after) => { const el = q(id); el.checked = !!S[key]; el.onchange = () => { S[key] = el.checked; saveSettings(); updateHeader(); after && after(); }; };
  tog('#sAuto', 'autoBpm');
  tog('#sStr', 'stretchDefault');
  tog('#sFollow', 'follow');
  tog('#sTips', 'tooltips');
  q('#sTh').oninput = e => setTrackHeight(+e.target.value);
  q('#sReset').onclick = () => {
    const lang = S.lang;
    S = Object.assign({}, DEFAULT_SETTINGS, { lang });
    saveSettings(); applyTheme(); setTrackHeight(76); updateHeader();
    invoke('set_device', { name: '' });
    m.remove();
    toast(t('set.resetDone'), 'ok', null, 2000);
  };
}

// ================================================================ help / info / history
async function openDoc(kind) {
  const info = kind === 'info' ? await invoke('app_info').catch(() => ({})) : null;
  const pages = docPages(kind, LANG, info);
  const title = { help: t('doc.help'), info: t('doc.info'), history: t('doc.history') }[kind];
  const ic = { help: 'help', info: 'info', history: 'history' }[kind];
  const m = modal(`<h2>${icon(ic)}<span>${title}</span><button class="ib x" data-close>${icon('x')}</button></h2>
    <div class="dbody" style="padding:0"><div class="doc"><nav></nav><article></article></div></div>`, { cls: 'full' });
  const nav = m.querySelector('nav'), art = m.querySelector('article');
  const show = i => {
    nav.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    art.innerHTML = pages[i].html;
    art.scrollTop = 0;
    art.querySelectorAll('a[data-url]').forEach(a => a.onclick = () => invoke('open_url', { url: a.dataset.url }));
  };
  pages.forEach((p, i) => {
    const b = document.createElement('button');
    b.textContent = p.title;
    b.onclick = () => show(i);
    nav.appendChild(b);
  });
  show(0);
}

// ================================================================ tooltips
let tipTimer = null;
function bindTips(root = document) {
  root.querySelectorAll('[data-tip]').forEach(el => {
    if (el._tip) return;
    el._tip = true;
    el.addEventListener('mouseenter', () => {
      clearTimeout(tipTimer);
      if (!S.tooltips) return;
      tipTimer = setTimeout(() => {
        const tip = $('#tooltip');
        tip.textContent = el.dataset.tip;
        tip.hidden = false;
        const r = el.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        tip.style.left = clamp(r.left + r.width / 2 - tr.width / 2, 6, innerWidth - tr.width - 6) + 'px';
        tip.style.top = (r.bottom + 8 + tr.height > innerHeight ? r.top - tr.height - 8 : r.bottom + 8) + 'px';
      }, 1100);
    });
    el.addEventListener('mouseleave', () => { clearTimeout(tipTimer); $('#tooltip').hidden = true; });
    el.addEventListener('pointerdown', () => { clearTimeout(tipTimer); $('#tooltip').hidden = true; });
  });
}

// ================================================================ keyboard
function onKey(e) {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' && !['range', 'checkbox', 'radio'].includes(e.target.type) || tag === 'textarea' || tag === 'select') return;
  if (topModal()) { if (e.key === 'Escape') topModal()._close(); return; }
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const run = fn => { e.preventDefault(); fn(); };
  if (mod) {
    if (k === 'z' && e.shiftKey) return run(redo);
    if (k === 'z') return run(undo);
    if (k === 'y') return run(redo);
    if (k === 's') return run(() => doSave(e.shiftKey));
    if (k === 'o') return run(doOpen);
    if (k === 'n') return run(async () => { if (await confirmDiscard()) resetProject(); });
    if (k === 'e') return run(openExport);
    if (k === 'd') return run(duplicateSel);
    if (k === 'c') return run(copySel);
    if (k === 'x') return run(cutSel);
    if (k === 'v') return run(() => paste());
    if (k === 'a') return run(selectAll);
    if (k === 't') return run(addTrack);
    if (k === 'i') return run(async () => importPaths(await invoke('pick_audio_files')));
    if (k === 'ArrowUp') return run(() => gainSel(1.5));
    if (k === 'ArrowDown') return run(() => gainSel(-1.5));
    if (k === '=' || k === '+') return run(() => TL.zoomAt(1.4));
    if (k === '-') return run(() => TL.zoomAt(1 / 1.4));
    return;
  }
  switch (k) {
    case ' ': return run(togglePlay);
    case 'Enter': return run(stopReturn);
    case 'Home': return run(() => seek(0));
    case 'End': return run(() => seekBeat(songEndBeats()));
    case 'Delete': case 'Backspace': return run(deleteSel);
    case 'Escape': return run(() => { UI.sel.clear(); hideMenu(); emitChange('sel'); });
    case 's': return run(() => splitAt(posBeat()));
    case 'r': return run(reverseSel);
    case 'n': return run(() => { S.snap = !S.snap; saveSettings(); updateHeader(); });
    case 'l': return run(toggleLoop);
    case 'm': return run(() => edit(() => { P.metronome = !P.metronome; }, 'transport'));
    case 't': return run(tapTempo);
    case 'f': return run(() => TL.zoomFit());
    case '+': case '=': return run(() => TL.zoomAt(1.4));
    case '-': return run(() => TL.zoomAt(1 / 1.4));
    case 'ArrowLeft': return run(() => seekBeat(Math.max(0, Math.round(posBeat() / gridBeats()) * gridBeats() - gridBeats())));
    case 'ArrowRight': return run(() => seekBeat(Math.round(posBeat() / gridBeats()) * gridBeats() + gridBeats()));
    case 'ArrowUp': case 'ArrowDown': return run(() => {
      const i = clamp(trackIndex(UI.selTrack) + (k === 'ArrowUp' ? -1 : 1), 0, P.tracks.length - 1);
      UI.selTrack = P.tracks[i].id; emitChange('sel');
    });
    case 'F1': return run(() => openDoc('help'));
  }
}

// ================================================================ status polling
let polling = false, lastPoll = 0;
function statusLoop(ts) {
  requestAnimationFrame(statusLoop);
  if (polling || ts - lastPoll < (UI.playing ? 28 : 90)) return;
  polling = true;
  lastPoll = ts;
  invoke('get_status').then(st => {
    if (UI.playing && st.playing) { UI.pos = st.pos; updateLcd(); TL.follow(); TL.requestDraw(); }
    if (UI.playing && posBeat() > TL.totalBeats() - 8) TL.updateSize();
    updateMeters(st.meters);
    if (previewKey && !st.previewing) { previewKey = null; renderPool(); renderFiles(); }
    if (st.pending !== UI.pending) { UI.pending = st.pending; renderFooter(); TL.requestDraw(); }
    const err = st.error ? t('st.audioErr') + ' ' + st.error : '';
    if ($('#stErr').textContent !== err) $('#stErr').textContent = err;
  }).catch(() => {}).finally(() => { polling = false; });
}

function renderFooter() {
  const b = UI.busy > 0 || UI.pending > 0;
  $('#stBusy').hidden = !b;
  $('#stBusyText').textContent = UI.busy > 0 ? UI.busyText : t('st.stretching', UI.pending);
}

// ================================================================ change dispatch
onChange(kind => {
  switch (kind) {
    case 'busy': renderFooter(); return;
    case 'pos': updateLcd(); TL.requestDraw(); return;
    case 'transport': updateHeader(); TL.requestDraw(); return;
    case 'loop': updateHeader(); TL.updateSize(); TL.requestDraw(); updateTitle(); return;
    case 'sel':
      renderInspector();
      $$('.th').forEach(x => x.classList.toggle('sel', x.dataset.id === UI.selTrack));
      updateHeader(); TL.requestDraw(); return;
    case 'clips-live': renderInspector(true); TL.requestDraw(); return;
    case 'clips-ui': updateHeader(); updateTitle(); TL.requestDraw(); return;
    case 'mix': updateHeader(); updateTitle(); return;
    case 'saved': updateTitle(); return;
    case 'loaded': TL.zoomFit(); return;
  }
  // tempo, clips, tracks, all
  if (kind === 'tracks' || kind === 'all') renderHeads();
  renderPool();
  renderInspector(kind === 'clips' || kind === 'tempo');
  updateHeader();
  updateTitle();
  TL.updateSize();
  TL.requestDraw();
});

// ================================================================ desktop drag & drop + events
async function wireTauriEvents() {
  try {
    const wv = window.__TAURI__.webview.getCurrentWebview();
    await wv.onDragDropEvent(ev => {
      const p = ev.payload;
      const dpr = window.devicePixelRatio || 1;
      if (p.type === 'over' || p.type === 'enter') {
        if (p.position) TL.setDrop(p.position.x / dpr, p.position.y / dpr, 4);
      } else if (p.type === 'drop') {
        const paths = p.paths || [];
        const proj = paths.find(x => /\.sjam$/i.test(x));
        const tgt = p.position ? TL.setDrop(p.position.x / dpr, p.position.y / dpr, 4) : null;
        TL.clearDrop();
        if (proj) { doOpen(proj); return; }
        const audio = paths.filter(x => /\.(wav|wave|mp3|flac|ogg|oga|aiff?|m4a|opus)$/i.test(x));
        if (!audio.length) { if (paths.length) toast(t('msg.unsupported'), 'err'); return; }
        importPaths(audio, tgt);
      } else {
        TL.clearDrop();
      }
    });
  } catch (e) { console.warn('drag-drop', e); }
  listen('stretch-done', () => TL.requestDraw());
  listen('open-file', e => { if (e.payload) doOpen(e.payload); });
  try {
    await tauriWin().onCloseRequested(async ev => {
      if (!UI.dirty) return;
      ev.preventDefault();
      if (await confirmDiscard()) { UI.dirty = false; await tauriWin().destroy(); }
    });
  } catch (e) { console.warn('close handler', e); }
}

// ================================================================ init
async function init() {
  setLang(S.lang || detectLang());
  if (!S.lang) { S.lang = LANG; saveSettings(); }
  document.documentElement.dataset.theme = S.theme;
  P = newProject();
  UI.selTrack = P.tracks[0].id;
  rebuildMaps();
  renderIcons();
  applyLang(LANG);
  $('#btnLang').textContent = LANG.toUpperCase();
  wireHeader();
  wireBrowser();
  applyTheme();
  TL.init();
  renderHeads();
  renderPool();
  renderInspector();
  updateHeader();
  updateTitle();
  renderFooter();
  bindTips();
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctx')) hideMenu(); });
  window.addEventListener('blur', hideMenu);
  syncEngine();
  requestAnimationFrame(statusLoop);
  wireTauriEvents();
  try { dirs = await invoke('default_dirs'); } catch (_) {}
  renderQuick();
  openDir(S.lastFileDir || dirs.music || dirs.home || '');
  if (S.device) invoke('set_device', { name: S.device });
  const lf = await invoke('launch_file').catch(() => null);
  if (lf) loadProjectFile(lf);
  else setTimeout(() => TL.zoomFit(), 50);
}

window.addEventListener('error', e => { console.error(e.error || e.message); if (/ResizeObserver/.test(e.message || '')) return; try { toast('⚠ ' + esc(e.message || e.error), 'err', null, 8000); } catch (_) {} });
window.addEventListener('unhandledrejection', e => { console.error(e.reason); try { toast('⚠ ' + esc(errText(e.reason)), 'err', null, 8000); } catch (_) {} });
window.addEventListener('DOMContentLoaded', init);
