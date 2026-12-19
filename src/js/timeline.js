// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Arrangement view: canvas drawing (ruler, lanes, grid, clips with
// waveforms and fades, loop, playhead) and all mouse interaction.
const BLOCK_SEC = 256 / 48000;
const HDR = 16;   // clip header strip height
const EDGE = 6;   // trim handle width in px

const TL = {
  RH: 30,
  w: 0, h: 0, dpr: 1,
  drag: null, hover: null, drop: null, snapLine: null, marquee: null,
  colors: {},
  _raf: 0,

  init() {
    this.wrap = $('#tlwrap');
    this.cv = $('#tl');
    this.spacer = $('#tlspacer');
    this.ctx = this.cv.getContext('2d');
    new ResizeObserver(() => this.resize()).observe(this.wrap);
    this.wrap.addEventListener('scroll', () => { this.syncHeads(); this.requestDraw(); });
    this.wrap.addEventListener('wheel', e => this.onWheel(e), { passive: false });
    this.cv.addEventListener('pointerdown', e => this.onDown(e));
    this.cv.addEventListener('pointermove', e => this.onMove(e));
    this.cv.addEventListener('pointerup', e => this.onUp(e));
    this.cv.addEventListener('pointercancel', e => this.onUp(e));
    this.cv.addEventListener('pointerleave', () => { if (!this.drag) { this.hover = null; this.cv.style.cursor = ''; } });
    this.cv.addEventListener('dblclick', e => this.onDbl(e));
    this.cv.addEventListener('contextmenu', e => this.onContext(e));
    this.readColors();
    this.resize();
  },

  readColors() {
    const cs = getComputedStyle(document.documentElement);
    const g = n => cs.getPropertyValue(n).trim();
    this.colors = {
      bg: g('--tl-bg'), lane: g('--tl-lane'), lane2: g('--tl-lane2'), laneSel: g('--tl-lane-sel'),
      bar: g('--tl-bar'), beat: g('--tl-beat'), sub: g('--tl-sub'), ruler: g('--tl-ruler'), rulerText: g('--tl-ruler-text'),
      loop: g('--tl-loop'), loopEdge: g('--tl-loop-edge'), playhead: g('--tl-playhead'), line: g('--line'),
      accent: g('--accent'), accent2: g('--accent2'), text: g('--text'), text3: g('--text3'), danger: g('--danger'), warn: g('--warn'),
      light: document.documentElement.dataset.theme === 'light',
    };
    this.requestDraw();
  },

  resize() {
    this.dpr = window.devicePixelRatio || 1;
    this.w = this.wrap.clientWidth;
    this.h = this.wrap.clientHeight;
    this.cv.style.width = this.w + 'px';
    this.cv.style.height = this.h + 'px';
    this.cv.width = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
    this.updateSize();
    this.draw();
  },

  totalBeats() {
    const bpb = P.beatsPerBar;
    const end = Math.max(songEndBeats(), P.loop.on ? P.loop.end : 0, posBeat());
    return Math.max(64 * bpb, Math.ceil(end / bpb) * bpb + 16 * bpb);
  },

  updateSize() {
    if (!P) return;
    this.spacer.style.width = Math.ceil(this.totalBeats() * UI.ppb + this.w * 0.5) + 'px';
    this.spacer.style.height = Math.ceil(this.RH + P.tracks.length * UI.th + 80) + 'px';
    $('#headsInner').style.height = (P.tracks.length * UI.th + 80) + 'px';
    this.syncHeads();
  },

  syncHeads() { $('#headsInner').style.transform = `translateY(${-this.wrap.scrollTop}px)`; },

  requestDraw() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.draw(); });
  },

  get sx() { return this.wrap.scrollLeft; },
  get sy() { return this.wrap.scrollTop; },
  xOf(beat) { return beat * UI.ppb - this.sx; },
  beatAt(x) { return (x + this.sx) / UI.ppb; },
  trackAt(y) { return Math.floor((y - this.RH + this.sy) / UI.th); },
  yOf(ti) { return this.RH + ti * UI.th - this.sy; },

  local(e) {
    const r = this.cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  },

  /** Snaps a beat to the grid and – within 8 px – to clip edges, playhead and loop. */
  snap(b, ignore, noSnap) {
    if (!S.snap || noSnap) return Math.max(0, b);
    const g = gridBeats();
    let best = Math.round(b / g) * g;
    let bestD = Math.abs(best - b) * UI.ppb;
    const tol = 8;
    const cand = [posBeat()];
    if (P.loop.on) cand.push(P.loop.start, P.loop.end);
    for (const c of P.clips) {
      if (ignore && ignore.has(c.id)) continue;
      cand.push(c.start, clipEnd(c));
    }
    for (const x of cand) {
      const d = Math.abs(x - b) * UI.ppb;
      if (d < tol && d < bestD) { best = x; bestD = d; }
    }
    return Math.max(0, best);
  },

  // ------------------------------------------------------------ drawing
  draw() {
    if (!P || !this.ctx) return;
    const { ctx, w: W, h: H, RH } = this;
    const C = this.colors;
    const ppb = UI.ppb, th = UI.th, sx = this.sx, sy = this.sy;
    const bpb = P.beatsPerBar;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    // lanes
    P.tracks.forEach((tr, i) => {
      const y = this.yOf(i);
      if (y + th < RH || y > H) return;
      ctx.fillStyle = tr.id === UI.selTrack ? C.laneSel : (i % 2 ? C.lane2 : C.lane);
      ctx.fillRect(0, y, W, th);
      ctx.fillStyle = C.line;
      ctx.fillRect(0, y + th - 1, W, 1);
    });

    // grid
    const b0 = Math.floor(sx / ppb), b1 = Math.ceil((sx + W) / ppb);
    const g = gridBeats();
    const subOk = g < 1 && g * ppb >= 9;
    const beatOk = ppb >= 7;
    const tracksBottom = Math.min(H, this.yOf(P.tracks.length));
    if (subOk) {
      ctx.fillStyle = C.sub;
      for (let b = Math.floor(b0 / g) * g; b <= b1; b += g) {
        if (Math.abs(b - Math.round(b)) < 1e-6) continue;
        ctx.fillRect(Math.round(this.xOf(b)), RH, 1, tracksBottom - RH);
      }
    }
    let barStep = 1;
    while (barStep * bpb * ppb < 14) barStep *= 2;
    for (let b = b0; b <= b1; b++) {
      const isBar = b % bpb === 0;
      if (!isBar && !beatOk) continue;
      if (isBar && (b / bpb) % barStep !== 0) continue;
      ctx.fillStyle = isBar ? C.bar : C.beat;
      ctx.fillRect(Math.round(this.xOf(b)), RH, 1, tracksBottom - RH);
    }

    // loop shading
    if (P.loop.on && P.loop.end > P.loop.start) {
      const lx = this.xOf(P.loop.start), lw = (P.loop.end - P.loop.start) * ppb;
      ctx.fillStyle = C.loop;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(lx, RH, lw, tracksBottom - RH);
      ctx.globalAlpha = 1;
    }

    // clips
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, RH, W, H - RH);
    ctx.clip();
    for (const c of P.clips) {
      const ti = trackIndex(c.trackId);
      if (ti < 0) continue;
      const x = this.xOf(c.start), cw = clipBeats(c) * ppb;
      const y = this.yOf(ti) + 2, ch = th - 5;
      if (x > W || x + cw < 0 || y > H || y + ch < RH) continue;
      this.drawClip(c, P.tracks[ti], x, y, cw, ch);
    }
    // drop marker (from browser or desktop)
    if (this.drop && this.drop.ti >= 0) {
      const x = this.xOf(this.drop.beat), y = this.yOf(this.drop.ti) + 2;
      const wpx = Math.max(40, (this.drop.beats || 4) * ppb);
      ctx.fillStyle = C.accent;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x, y, wpx, th - 5);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.accent2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(x + 0.5, y + 0.5, wpx - 1, th - 6);
      ctx.setLineDash([]);
    }
    if (this.marquee) {
      const m = this.marquee;
      ctx.fillStyle = C.accent;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.accent2;
      ctx.strokeRect(Math.min(m.x0, m.x1) + 0.5, Math.min(m.y0, m.y1) + 0.5, Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0));
    }
    ctx.restore();
    if (this.snapLine != null) {
      ctx.fillStyle = C.accent2;
      ctx.fillRect(Math.round(this.xOf(this.snapLine)), RH, 1, tracksBottom - RH);
    }

    // ruler
    ctx.fillStyle = C.ruler;
    ctx.fillRect(0, 0, W, RH);
    ctx.fillStyle = C.line;
    ctx.fillRect(0, RH - 1, W, 1);
    if (P.loop.end > P.loop.start) {
      const lx = this.xOf(P.loop.start), lw = (P.loop.end - P.loop.start) * ppb;
      ctx.fillStyle = P.loop.on ? C.loop : 'rgba(128,140,160,.14)';
      ctx.fillRect(lx, 17, lw, 12);
      ctx.fillStyle = P.loop.on ? C.loopEdge : C.text3;
      ctx.fillRect(lx, 17, 2, 12);
      ctx.fillRect(lx + lw - 2, 17, 2, 12);
    }
    ctx.font = '600 11px Inter, "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    let labelStep = 1;
    while (labelStep * bpb * ppb < 42) labelStep *= 2;
    for (let b = Math.floor(b0 / bpb) * bpb; b <= b1; b += bpb) {
      const bar = b / bpb;
      const x = Math.round(this.xOf(b));
      if (bar % labelStep === 0) {
        ctx.fillStyle = C.rulerText;
        ctx.fillRect(x, 4, 1, RH - 5);
        ctx.fillText(String(bar + 1), x + 4, 4);
      } else if (bar % (labelStep / 2 || 1) === 0) {
        ctx.fillStyle = C.text3;
        ctx.fillRect(x, 16, 1, RH - 17);
      }
      if (beatOk && ppb >= 10) {
        ctx.fillStyle = C.text3;
        for (let k = 1; k < bpb; k++) ctx.fillRect(Math.round(this.xOf(b + k)), RH - 6, 1, 5);
      }
    }

    // playhead
    const px = Math.round(this.xOf(posBeat()));
    if (px >= -10 && px <= W + 10) {
      ctx.fillStyle = C.playhead;
      ctx.fillRect(px, RH - 2, 1.5, tracksBottom - RH + 2);
      ctx.beginPath();
      ctx.moveTo(px - 6, RH - 12);
      ctx.lineTo(px + 7.5, RH - 12);
      ctx.lineTo(px + 0.75, RH - 2);
      ctx.closePath();
      ctx.fill();
    }
  },

  drawClip(c, tr, x, y, w, h) {
    const ctx = this.ctx;
    const C = this.colors;
    const s = sampleOf(c);
    const peaks = UI.peaks[c.sampleId];
    const missing = !s || s.missing || !peaks;
    const sel = UI.sel.has(c.id);
    const col = missing ? C.danger : tr.color;
    const r = 5;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(w, 2), h, r);
    ctx.clip();
    ctx.fillStyle = col;
    ctx.globalAlpha = C.light ? 0.22 : 0.26;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = c.muted ? 0.45 : 0.9;
    ctx.fillRect(x, y, w, HDR);
    ctx.globalAlpha = 1;

    const f = factor(c);
    const bs = beatSec();
    const durSec = c.length * f;
    const top = y + HDR + 2, bot = y + h - 2;
    const mid = (top + bot) / 2, half = (bot - top) / 2;
    const gain = Math.min(2.2, dbToLin(c.gain));
    // waveform
    if (peaks && w > 2) {
      const nb = peaks.length >> 1;
      const secPerPx = bs / UI.ppb;
      const xa = Math.max(Math.floor(x), 0), xb = Math.min(Math.ceil(x + w), this.w);
      ctx.fillStyle = C.light ? 'rgba(10,30,70,.62)' : 'rgba(235,244,255,.78)';
      if (c.muted) ctx.globalAlpha = 0.4;
      for (let px = xa; px < xb; px++) {
        const t0 = (px - x) * secPerPx, t1 = t0 + secPerPx;   // timeline seconds inside clip
        if (t1 <= 0 || t0 >= durSec) continue;
        let s0 = t0 / f, s1 = t1 / f;                          // source seconds inside segment
        let a, b;
        if (c.reverse) { a = c.offset + c.length - s1; b = c.offset + c.length - s0; } else { a = c.offset + s0; b = c.offset + s1; }
        let i0 = Math.floor(a / BLOCK_SEC), i1 = Math.ceil(b / BLOCK_SEC);
        i0 = clamp(i0, 0, nb - 1); i1 = clamp(i1, i0 + 1, nb);
        let lo = 0, hi = 0;
        const step = Math.max(1, Math.floor((i1 - i0) / 64));
        for (let i = i0; i < i1; i += step) {
          const l = peaks[i * 2], u = peaks[i * 2 + 1];
          if (l < lo) lo = l;
          if (u > hi) hi = u;
        }
        let env = gain;
        const tm = (t0 + t1) / 2;
        if (c.fadeIn > 0 && tm < c.fadeIn) env *= smoothstep(tm / c.fadeIn);
        if (c.fadeOut > 0 && durSec - tm < c.fadeOut) env *= smoothstep((durSec - tm) / c.fadeOut);
        let yh = mid - Math.min(1, hi / 127 * env) * half;
        let yl = mid - Math.max(-1, lo / 127 * env) * half;
        if (yl - yh < 1) { yh = mid - 0.5; yl = mid + 0.5; }
        ctx.fillRect(px, yh, 1, yl - yh);
      }
      ctx.globalAlpha = 1;
    }
    // fades
    const pps = UI.ppb / bs;
    const fiw = c.fadeIn * pps, fow = c.fadeOut * pps;
    ctx.strokeStyle = C.light ? 'rgba(10,30,70,.8)' : 'rgba(255,255,255,.85)';
    ctx.lineWidth = 1.2;
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    if (fiw > 0.5) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      for (let i = 0; i <= 24; i++) { const p = i / 24; ctx.lineTo(x + p * fiw, bot - smoothstep(p) * (bot - top)); }
      ctx.lineTo(x + fiw, top);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const p = i / 24; ctx[i ? 'lineTo' : 'moveTo'](x + p * fiw, bot - smoothstep(p) * (bot - top)); }
      ctx.stroke();
    }
    if (fow > 0.5) {
      const xe = x + w;
      ctx.beginPath();
      ctx.moveTo(xe, top);
      for (let i = 0; i <= 24; i++) { const p = i / 24; ctx.lineTo(xe - p * fow, bot - smoothstep(p) * (bot - top)); }
      ctx.lineTo(xe - fow, top);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const p = i / 24; ctx[i ? 'lineTo' : 'moveTo'](xe - p * fow, bot - smoothstep(p) * (bot - top)); }
      ctx.stroke();
    }
    // header text
    ctx.font = '600 11px Inter, "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    let label = (c.reverse ? '◀ ' : '') + (c.muted ? '🔇 ' : '') + clipName(c);
    if (missing) label = '⚠ ' + label;
    const tags = [];
    if (f !== 1) tags.push(`⇔ ${round2(c.srcBpm)}→${round2(P.bpm)}`);
    else if (c.stretch && c.srcBpm && P.stretchAll) tags.push(`⇔ ${round2(c.srcBpm)}`);
    if (Math.abs(c.gain) >= 0.05) tags.push(`${c.gain > 0 ? '+' : ''}${c.gain.toFixed(1)} dB`);
    if (w > 30) {
      ctx.fillText(label, x + 6, y + HDR / 2 + 0.5, Math.max(10, w - 12));
      if (tags.length && w > 160) {
        const tw = ctx.measureText(tags.join('  ')).width;
        ctx.globalAlpha = 0.85;
        ctx.fillText(tags.join('  '), x + w - tw - 8, y + HDR / 2 + 0.5);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    // border + handles
    ctx.strokeStyle = sel ? (C.light ? '#0c1b36' : '#ffffff') : col;
    ctx.lineWidth = sel ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, Math.max(w - 1, 1), h - 1, r);
    ctx.stroke();
    if ((sel || (this.hover && this.hover.clip === c)) && w > 24) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      const hx1 = x + Math.max(fiw, 0), hx2 = x + w - Math.max(fow, 0);
      for (const hx of [hx1, hx2]) {
        ctx.beginPath();
        ctx.rect(clamp(hx, x + 1, x + w - 9), y + 3, 8, 8);
        ctx.fill();
        ctx.stroke();
      }
    }
  },

  // ------------------------------------------------------------ hit testing
  hit(x, y) {
    if (y < this.RH) return { area: 'ruler', beat: this.beatAt(x) };
    const ti = this.trackAt(y);
    if (ti < 0 || ti >= P.tracks.length) return { area: 'none', beat: this.beatAt(x), ti: -1 };
    const tr = P.tracks[ti];
    const bs = beatSec();
    for (let k = P.clips.length - 1; k >= 0; k--) {
      const c = P.clips[k];
      if (c.trackId !== tr.id) continue;
      const cx = this.xOf(c.start), cw = clipBeats(c) * UI.ppb;
      const cy = this.yOf(ti) + 2, ch = UI.th - 5;
      if (x < cx - 1 || x > cx + cw + 1 || y < cy || y > cy + ch) continue;
      const pps = UI.ppb / bs;
      if (y < cy + HDR && cw > 24) {
        const fx1 = clamp(cx + c.fadeIn * pps, cx + 1, cx + cw - 9) + 4;
        const fx2 = clamp(cx + cw - c.fadeOut * pps, cx + 1, cx + cw - 9) + 4;
        if (Math.abs(x - fx1) <= 6) return { area: 'clip', clip: c, part: 'fadeIn', ti };
        if (Math.abs(x - fx2) <= 6) return { area: 'clip', clip: c, part: 'fadeOut', ti };
      }
      const edge = Math.min(EDGE, cw / 4);
      if (x - cx <= edge) return { area: 'clip', clip: c, part: 'left', ti };
      if (cx + cw - x <= edge) return { area: 'clip', clip: c, part: 'right', ti };
      return { area: 'clip', clip: c, part: 'body', ti };
    }
    return { area: 'track', ti, beat: this.beatAt(x) };
  },

  cursorFor(h) {
    if (!h) return '';
    if (h.area === 'ruler') return 'text';
    if (h.area !== 'clip') return 'default';
    if (h.part === 'left' || h.part === 'right') return 'ew-resize';
    if (h.part === 'fadeIn' || h.part === 'fadeOut') return 'col-resize';
    return 'grab';
  },

  // ------------------------------------------------------------ pointer
  onDown(e) {
    hideMenu();
    if (e.button !== 0) return;
    const { x, y } = this.local(e);
    const h = this.hit(x, y);
    this.cv.setPointerCapture(e.pointerId);
    const base = { x0: x, y0: y, moved: false, before: snapshot() };
    if (h.area === 'ruler') {
      const lx1 = this.xOf(P.loop.start), lx2 = this.xOf(P.loop.end);
      const hasLoop = P.loop.end > P.loop.start;
      if (hasLoop && y >= 15 && Math.abs(x - lx1) < 6) this.drag = { ...base, mode: 'loopStart' };
      else if (hasLoop && y >= 15 && Math.abs(x - lx2) < 6) this.drag = { ...base, mode: 'loopEnd' };
      else if (e.shiftKey || (y >= 15 && e.altKey)) this.drag = { ...base, mode: 'loopNew', b0: this.snap(h.beat) };
      else { this.drag = { ...base, mode: 'seek' }; seekBeat(Math.max(0, h.beat)); }
      return;
    }
    if (h.area === 'clip') {
      const c = h.clip;
      if (e.ctrlKey || e.metaKey) {
        if (UI.sel.has(c.id)) UI.sel.delete(c.id); else UI.sel.add(c.id);
      } else if (e.shiftKey) {
        UI.sel.add(c.id);
      } else if (!UI.sel.has(c.id)) {
        UI.sel = new Set([c.id]);
      }
      UI.selTrack = c.trackId;
      emitChange('sel');
      if (!UI.sel.has(c.id)) { this.drag = null; return; }
      const orig = new Map(selClips().map(k => [k.id, { ...k, ti: trackIndex(k.trackId) }]));
      this.drag = { ...base, mode: h.part, clip: c, orig, copy: e.altKey };
      if (h.part === 'body') this.cv.style.cursor = 'grabbing';
      return;
    }
    if (h.area === 'track') {
      if (!(e.ctrlKey || e.metaKey || e.shiftKey)) UI.sel.clear();
      UI.selTrack = P.tracks[h.ti].id;
      emitChange('sel');
      this.drag = { ...base, mode: 'marquee', keep: new Set(UI.sel) };
      return;
    }
    UI.sel.clear();
    emitChange('sel');
  },

  onMove(e) {
    const { x, y } = this.local(e);
    const d = this.drag;
    if (!d) {
      this.hover = this.hit(x, y);
      this.cv.style.cursor = this.cursorFor(this.hover);
      this.requestDraw();
      return;
    }
    if (!d.moved && Math.abs(x - d.x0) + Math.abs(y - d.y0) < 3) return;
    d.moved = true;
    const noSnap = e.shiftKey && d.mode !== 'loopNew';
    const bs = beatSec();
    const dBeats = (x - d.x0) / UI.ppb;
    switch (d.mode) {
      case 'seek': seekBeat(Math.max(0, this.beatAt(x))); break;
      case 'loopNew': {
        const b1 = this.snap(this.beatAt(x));
        P.loop.start = Math.min(d.b0, b1);
        P.loop.end = Math.max(d.b0, b1);
        P.loop.on = P.loop.end > P.loop.start;
        syncEngine(); emitChange('loop');
        break;
      }
      case 'loopStart': P.loop.start = Math.min(this.snap(this.beatAt(x)), P.loop.end - 0.25); syncEngine(); emitChange('loop'); break;
      case 'loopEnd': P.loop.end = Math.max(this.snap(this.beatAt(x)), P.loop.start + 0.25); syncEngine(); emitChange('loop'); break;
      case 'marquee': {
        this.marquee = { x0: d.x0, y0: d.y0, x1: x, y1: y };
        const bA = this.beatAt(Math.min(d.x0, x)), bB = this.beatAt(Math.max(d.x0, x));
        const tA = this.trackAt(Math.min(d.y0, y)), tB = this.trackAt(Math.max(d.y0, y));
        UI.sel = new Set(d.keep);
        for (const c of P.clips) {
          const ti = trackIndex(c.trackId);
          if (ti >= tA && ti <= tB && c.start < bB && clipEnd(c) > bA) UI.sel.add(c.id);
        }
        emitChange('sel');
        break;
      }
      case 'body': {
        const o = d.orig.get(d.clip.id);
        let ns = this.snap(o.start + dBeats, new Set(d.orig.keys()), noSnap);
        let delta = ns - o.start;
        const minStart = Math.min(...[...d.orig.values()].map(k => k.start));
        if (minStart + delta < 0) delta = -minStart;
        let dt = Math.round((y - d.y0) / UI.th);
        const tis = [...d.orig.values()].map(k => k.ti);
        dt = clamp(dt, -Math.min(...tis), P.tracks.length - 1 - Math.max(...tis));
        for (const [id, k] of d.orig) {
          const c = P.clips.find(q => q.id === id);
          if (!c) continue;
          c.start = k.start + delta;
          c.trackId = P.tracks[k.ti + dt].id;
        }
        this.snapLine = o.start + delta;
        syncEngine(); emitChange('clips-live');
        break;
      }
      case 'left': case 'right': {
        const c = d.clip, o = d.orig.get(c.id);
        const s = sampleOf(c);
        const dur = s ? s.duration : o.offset + o.length;
        const f = factor(c);
        if (d.mode === 'left') {
          const nb = this.snap(o.start + dBeats, new Set([c.id]), noSnap);
          let dSrc = (nb - o.start) * bs / f;
          if (!c.reverse) dSrc = clamp(dSrc, -o.offset, o.length - MIN_CLIP_SEC);
          else dSrc = clamp(dSrc, -(dur - o.offset - o.length), o.length - MIN_CLIP_SEC);
          c.start = o.start + dSrc * f / bs;
          if (c.start < 0) { dSrc -= c.start * bs / f; c.start = 0; }
          c.length = o.length - dSrc;
          if (!c.reverse) c.offset = o.offset + dSrc;
          this.snapLine = c.start;
        } else {
          const oe = o.start + o.length * f / bs;
          const ne = this.snap(oe + dBeats, new Set([c.id]), noSnap);
          let dLen = (ne - oe) * bs / f;
          if (!c.reverse) dLen = clamp(dLen, MIN_CLIP_SEC - o.length, dur - o.offset - o.length);
          else dLen = clamp(dLen, MIN_CLIP_SEC - o.length, o.offset);
          c.length = o.length + dLen;
          if (c.reverse) c.offset = o.offset - dLen;
          this.snapLine = clipEnd(c);
        }
        const tl = c.length * f;
        c.fadeIn = Math.min(c.fadeIn, tl); c.fadeOut = Math.min(c.fadeOut, tl - c.fadeIn);
        syncEngine(); emitChange('clips-live');
        break;
      }
      case 'fadeIn': case 'fadeOut': {
        const c = d.clip;
        const cx = this.xOf(c.start), cw = clipBeats(c) * UI.ppb;
        const tl = c.length * factor(c);
        const pps = UI.ppb / bs;
        if (d.mode === 'fadeIn') c.fadeIn = round2(clamp((x - cx) / pps, 0, tl - c.fadeOut));
        else c.fadeOut = round2(clamp((cx + cw - x) / pps, 0, tl - c.fadeIn));
        syncEngine(); emitChange('clips-live');
        break;
      }
    }
    this.requestDraw();
  },

  onUp(e) {
    const d = this.drag;
    this.drag = null;
    this.snapLine = null;
    this.marquee = null;
    try { this.cv.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!d) return;
    if (d.mode === 'body' && d.moved && d.copy) {
      // Alt+drag: leave the originals where they were and keep copies
      const ids = [];
      for (const [id, k] of d.orig) {
        const c = P.clips.find(q => q.id === id);
        if (!c) continue;
        const n = { ...c, id: uid('c') };
        c.start = k.start; c.trackId = P.tracks[k.ti].id;
        P.clips.push(n);
        ids.push(n.id);
      }
      UI.sel = new Set(ids);
    }
    if (['body', 'left', 'right', 'fadeIn', 'fadeOut', 'loopNew', 'loopStart', 'loopEnd'].includes(d.mode) && d.moved) {
      pushUndo(d.before, d.mode.startsWith('loop') ? 'loop' : 'clips');
    }
    if (d.mode === 'loopNew' && !d.moved) { /* plain shift click */ }
    this.cv.style.cursor = this.cursorFor(this.hit(this.local(e).x, this.local(e).y));
    this.updateSize();
    this.requestDraw();
    emitChange('sel');
  },

  onDbl(e) {
    const { x, y } = this.local(e);
    const h = this.hit(x, y);
    if (h.area === 'track' || h.area === 'none') seekBeat(this.snap(h.beat));
    else if (h.area === 'ruler') {
      const bar = Math.floor(h.beat / P.beatsPerBar) * P.beatsPerBar;
      edit(() => { P.loop = { on: true, start: bar, end: bar + P.beatsPerBar * 4 }; }, 'loop');
    } else if (h.area === 'clip') {
      UI.sel = new Set([h.clip.id]);
      emitChange('sel');
      document.querySelector('#inspector input')?.focus();
    }
  },

  onContext(e) {
    e.preventDefault();
    const { x, y } = this.local(e);
    const h = this.hit(x, y);
    if (h.area === 'clip' && !UI.sel.has(h.clip.id)) { UI.sel = new Set([h.clip.id]); emitChange('sel'); }
    if (h.area === 'track') UI.selTrack = P.tracks[h.ti].id;
    showTimelineMenu(e.clientX, e.clientY, h);
  },

  onWheel(e) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const r = this.cv.getBoundingClientRect();
      const mx = e.clientX - r.left;
      this.zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, mx);
    } else if (e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY)) {
      e.preventDefault();
      this.wrap.scrollLeft += e.deltaY;
    } else if (e.altKey) {
      e.preventDefault();
      setTrackHeight(UI.th + (e.deltaY < 0 ? 8 : -8));
    }
  },

  zoomAt(k, mx = this.w / 2) {
    const beat = (mx + this.sx) / UI.ppb;
    UI.ppb = clamp(UI.ppb * k, 1.5, 480);
    this.updateSize();
    this.wrap.scrollLeft = Math.max(0, beat * UI.ppb - mx);
    this.requestDraw();
  },

  zoomFit() {
    const end = Math.max(songEndBeats(), P.beatsPerBar * 8);
    UI.ppb = clamp((this.w - 60) / end, 1.5, 480);
    this.updateSize();
    this.wrap.scrollLeft = 0;
    this.requestDraw();
  },

  follow() {
    if (!S.follow || !UI.playing || this.drag) return;
    const px = posBeat() * UI.ppb;
    if (px > this.sx + this.w * 0.88 || px < this.sx) this.wrap.scrollLeft = Math.max(0, px - this.w * 0.12);
  },

  /** Drop position for a drag from the browser/desktop (client coords). */
  setDrop(cx, cy, beats) {
    const r = this.cv.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) { this.clearDrop(); return null; }
    const x = cx - r.left, y = cy - r.top;
    let ti = this.trackAt(Math.max(y, this.RH));
    if (ti >= P.tracks.length) ti = P.tracks.length - 1;
    const beat = this.snap(this.beatAt(x));
    this.drop = { ti, beat, beats };
    this.requestDraw();
    return { trackId: P.tracks[ti].id, beat };
  },
  clearDrop() { if (this.drop) { this.drop = null; this.requestDraw(); } },
};

function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

function setTrackHeight(h) {
  UI.th = clamp(Math.round(h), 52, 180);
  S.trackH = UI.th;
  saveSettings();
  emitChange('tracks');
}
