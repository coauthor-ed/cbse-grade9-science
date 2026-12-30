// CurvedEarthScene - blk-l04-s01 (2 beats), blk-l04-s02 (predict setup), blk-l04-s03 (4 beats, worlds).
// The Sun cut by the left edge, the Earth an EmlFlow globe with real land, lit from the left. Rays are parallel by
// construction and end on the limb. The footprint of a beam of one square metre is 1 / cos(latitude) on the equinox:
// 1, about 1.15, 2, about 6 at 0, 30, 60, 80 degrees (outcome() is the one source of those numbers).
//   step 0 warm belt, cold caps     step 1 parallel rays on the lit side     step 2 setup: Sun, globe, equator only
//   step 3 one beam width at 0 and 60: short and long patch      step 4 tap a latitude: the beam on flat ground
//   step 5 distance: far Sun, tiny difference      step 6 a shell of air: the slanted ray crosses more of it
// Worlds: shape round | flat (a flat disc facing the Sun squarely: every ray meets it square, area 1 everywhere), lat.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, sun, tag, globe, loadGlobe, keep } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const M2 = [one(0), one(1)], SETUP = [one(2)], M4 = [one(3), one(4), one(5), one(6)];
const LATS = [0, 30, 60, 80];
const BEAM = 36;
const rad = (d) => d * Math.PI / 180;
const r1 = (v) => Math.round(v * 10) / 10;
const fillS = (c, more = '') => `style="fill:${c};${more}"`;
const areaText = (a) => (Math.abs(a - Math.round(a)) < 0.02 ? String(Math.round(a)) : a > 3 ? `about ${Math.round(a)}` : `about ${a.toFixed(2)}`);
const shareText = (a) => (a < 1.02 ? 'the full share' : a < 1.5 ? 'a little less' : a < 2.5 ? 'half as much' : 'about one sixth');

const CSS = Cast.CAST_CSS + `
.ce-chip { position: absolute; transform: translate(-50%, -50%); min-height: 56px; min-width: 76px; padding: 4px 12px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap; color: var(--sim-label);
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.ce-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); border-color: color-mix(in oklab, var(--sim-accent) 60%, black);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.ce-chip:active { transform: translate(-50%, calc(-50% + 3px)); }
.ce-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

/** A two-line word plate (same look as EmlFlow tag) centred on (x, y). */
function plate2(x, y, a, b, size, o = {}) {
  const w = Math.max(a.length, b.length) * size * 0.56 + 26, h = size * 2.6, X = x - w / 2, Y = y - h / 2, col = o.tone ?? COL.rim;
  return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}><rect x="${r1(X)}" y="${r1(Y + 3)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(size * 0.7)}" ${fillS(shade(col, 70))}/>`
    + `<rect x="${r1(X)}" y="${r1(Y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(size * 0.7)}" style="fill:color-mix(in oklab, var(--sim-bg-surface) 94%, transparent);stroke:${col};stroke-width:2.5"/>`
    + `<text x="${r1(x)}" y="${r1(y - size * 0.22)}" text-anchor="middle" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${a}</text>`
    + `<text x="${r1(x)}" y="${r1(y + size * 0.98)}" text-anchor="middle" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${b}</text></g>`;
}
const leader = (x0, y0, x1, y1) => `<path d="M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}" style="fill:none;stroke:${COL.rim};stroke-width:3;stroke-linecap:round"/><circle cx="${r1(x1)}" cy="${r1(y1)}" r="5" ${fillS(COL.rim)}/>`;

export class CurvedEarthScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 348;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static PORTRAIT_HEIGHT = 400;
  static BEAT_STEP_MAP = M4;
  static BEAT_MAPS = { 2: M2, 0: SETUP, 1: SETUP, [Number.MAX_SAFE_INTEGER]: SETUP, 4: M4 };
  static ARIA_LABEL = 'Parallel rays from the Sun reach the round Earth. A beam at the equator lights a short patch; the same beam near the pole spreads over a much longer strip of ground.';
  static CONTROLS = [
    {
      id: 'latitude',
      type: 'segmented',
      label: 'Latitude',
      options: [
        { value: '0°', label: '0°' },
        { value: '30°', label: '30°' },
        { value: '60°', label: '60°' },
        { value: '80°', label: '80°' },
      ],
      value: '0°',
    },
  ];
  static EPISODE_STATES = {
    'setup-equator': {
      params: { step: 2, shape: 'round', latitude: '0°' },
      interactiveControls: [],
      ariaLabel: 'The Sun shines on the round Earth, showing the equator and cold polar caps with no beam measured yet.',
    },
    'observe-latitude': {
      params: { step: 4, shape: 'round', latitude: '0°' },
      interactiveControls: ['latitude'],
      ariaLabel: 'Interactive Earth globe: switch latitude between 0, 30, 60, and 80 degrees to see how much ground one square metre of sunlight covers.',
      observations: {
        latitude: {
          '0°': { en: 'At 0° (the equator), 1 m² of sunlight covers 1 m² of ground — the full share.' },
          '30°': { en: 'At 30° latitude, 1 m² of sunlight spreads over about 1.15 m² — a little less per square metre.' },
          '60°': { en: 'At 60° latitude, 1 m² of sunlight spreads over 2 m² — each square metre gets half as much.' },
          '80°': { en: 'At 80° near the pole, 1 m² of sunlight spreads over about 6 m² — each square metre gets about one sixth.' },
        },
      },
    },
    'lab-compare-0-60': {
      params: { step: 3, shape: 'round', latitude: '60°' },
      interactiveControls: [],
      ariaLabel: 'Side-by-side comparison of one square metre of sunlight at 0 degrees covering 1 square metre and at 60 degrees spreading over 2 square metres.',
    },
    'lab-pole-80': {
      params: { step: 4, shape: 'round', latitude: '80°' },
      interactiveControls: [],
      ariaLabel: 'At 80 degrees latitude near the pole, one square metre of sunlight spreads over about 6 square metres so each square metre gets about one sixth.',
    },
    'lab-flat-disc': {
      params: { step: 4, shape: 'flat', latitude: '60°' },
      interactiveControls: [],
      ariaLabel: 'A flat disc facing the Sun squarely receives parallel rays at the same angle everywhere, so 1 square metre of beam covers 1 square metre of ground.',
    },
    'lab-distance': {
      params: { step: 5, shape: 'round', latitude: '60°' },
      interactiveControls: [],
      ariaLabel: 'The Sun is about 15 crore km from Earth, while the poles are only a few thousand km farther than the equator.',
    },
    'lab-air-path': {
      params: { step: 6, shape: 'round', latitude: '60°' },
      interactiveControls: [],
      ariaLabel: 'A uniform shell of air surrounds Earth; a slanted ray at 60 degrees crosses a longer path through that shell than a direct ray at the equator.',
    },
  };
  static WORLDS = {
    round: { label: { en: 'Round Earth' }, params: { shape: 'round', lat: 60 } },
    flat: { label: { en: 'Flat disc facing the Sun' }, params: { shape: 'flat', lat: 60 } },
    pole: { label: { en: 'Near the pole' }, params: { shape: 'round', lat: 80 } },
  };
  /** Pure: ground covered by one square metre of beam, and the share each square metre of ground gets. */
  static outcome({ shape = 'round', lat = 0 } = {}) {
    const l = Math.max(0, Math.min(89, Number(lat) || 0));
    const area = shape === 'flat' ? 1 : 1 / Math.cos(l * Math.PI / 180);
    return { area: Math.round(area * 1000) / 1000, perM2: Math.round((1 / area) * 1000) / 1000 };
  }

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 380 : 300; }

  _guard(id) {
    if (Array.isArray(this._episodeInteractiveControls)) {
      return this._episodeInteractiveControls.includes(id);
    }
    return true;
  }

  getControlValue(id) {
    if (id === 'latitude') return `${this._lat}°`;
    if (id === 'shape') return this._shape;
    if (id === 'step') return this.stepIndex;
    return undefined;
  }

  onControlChange(id, value) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'step') {
      const s = Number(value);
      if (Number.isFinite(s)) this.stepIndex = s;
    } else if (id === 'shape') {
      if (value === 'round' || value === 'flat') this._shape = value;
    } else if (id === 'latitude') {
      const m = String(value).match(/\d+/);
      if (m) this._lat = Math.max(0, Math.min(89, Number(m[0])));
    }
    this.clockReset?.();
    this.play?.(RUN);
    this.repaint();
  }

  async setup() {
    this._shape = 'round'; this._lat = 60; this.geo = null;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-lat]');
      if (!b || !this.root.contains(b)) return;
      if (!this._guard('latitude')) return;
      this._lat = Number(b.dataset.lat);
      this.clockReset?.(); this.play(RUN); this.repaint();
      this.recordObservation?.('latitude', `${this._lat}°`);
    };
    this.root.addEventListener('click', this._onClick);
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, Number.MAX_SAFE_INTEGER);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN); }
  busy() { return false; }

  applyWorldParams(p = {}) {
    if (p.step != null && Number.isFinite(Number(p.step))) {
      this.stepIndex = Number(p.step);
      if (this.root) this.root.dataset.step = String(this.stepIndex);
    }
    if (p.shape === 'round' || p.shape === 'flat') this._shape = p.shape;
    if (p.lat != null && Number.isFinite(Number(p.lat))) this._lat = Math.max(0, Math.min(89, Number(p.lat)));
    if (p.latitude != null) {
      const m = String(p.latitude).match(/\d+/);
      if (m) this._lat = Math.max(0, Math.min(89, Number(m[0])));
    }
    this.clockReset?.(); this.play?.(RUN); this.repaint();
  }
  worldValues() {
    const o = CurvedEarthScene.outcome({ shape: this._shape, lat: this._lat });
    return { ...super.worldValues(), shape: this._shape, lat: this._lat, ...o };
  }

  // ------------------------------------------------------------ layout
  _lay(st) {
    const W = st.W, H = st.H, P = st.portrait, step = this.stepIndex;
    const g = P ? { cx: step === 6 ? 244 : 216, cy: step === 4 || step === 3 ? 156 : 156, R: step === 6 ? 88 : step === 4 || step === 3 ? 96 : 102, sun: { x: 28, r: 26 }, fs: 22 }
      : step === 3 || step === 4 ? { cx: 384, cy: 152, R: 104, sun: { x: 48, r: 34 }, fs: 22 }
        : step === 6 ? { cx: 400, cy: 150, R: 98, sun: { x: 48, r: 34 }, fs: 22 }
          : { cx: 420, cy: 146, R: 112, sun: { x: 48, r: 34 }, fs: 22 };
    if (P && step === 0) { g.cy = 126; g.R = 96; }
    g.W = W; g.H = H; g.P = P; g.sun.y = g.cy;
    // the whole globe (and the air shell on step 6) stays inside the stage, rim and limb light included
    g.shell = step === 6 ? (P ? 26 : 30) : 0;
    g.cx = Math.min(g.cx, W - g.R - g.shell - (P ? 14 : 20));
    g.cy = Math.max(g.cy, g.R + g.shell + 14);
    g.panel = P ? { x: 10, y: 266, w: W - 20, h: 104 } : { x: 10, y: 184, w: 258, h: 106 };
    g.flat = step === 4 && this._shape === 'flat';
    return g;
  }
  /** x where a horizontal ray at y leaves the Sun disc (0 when the disc does not reach that height). */
  _sunX(g) { return g.sun.x + g.sun.r * 1.7; }
  /** x where a horizontal ray at y meets the lit (left) side of the Earth. */
  _limbX(g, y, R = g.R) {
    if (g.flat) return g.cx - 16;
    const d = y - g.cy; return g.cx - Math.sqrt(Math.max(0, R * R - d * d));
  }
  _latY(g, lat) { return g.cy - g.R * Math.sin(rad(lat)); }

  paint(st) {
    const g = this._lay(st), { W, H, P, cx, cy, R, fs } = g, step = this.stepIndex;
    this._g = g;
    let s = `<defs><clipPath id="ce-stage"><rect width="${W}" height="${H}" rx="18"/></clipPath><clipPath id="ce-disc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>`
      + `<linearGradient id="ce-space" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${COL.night}"/><stop offset="1" style="stop-color:${shade(COL.night, 70)}"/></linearGradient></defs>`;
    s += `<rect x="-2" y="-2" width="${W + 4}" height="${H + 4}" style="fill:url(#ce-space)"/>`;
    for (let i = 0; i < 30; i++) s += `<circle cx="${r1(W * (((i * 37) % 97) / 97))}" cy="${r1(H * (((i * 61) % 89) / 89))}" r="${i % 4 ? 1.3 : 2.2}" ${fillS('var(--sim-set-star)', 'opacity:0.8')}/>`;
    // the Sun
    // one Sun, the same small disc with its halo on every step (EmlFlow sun())
    s += sun(g.sun.x, g.sun.y, g.sun.r, { id: 'ef', W });
    s += `<defs><radialGradient id="ef-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.85"/><stop offset="0.45" style="stop-color:${COL.ray};stop-opacity:0.35"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`;
    if (step === 5) return { svg: s + this._distance(g) };
    // air shell (step 6) behind the Earth
    const shell = g.shell;
    if (shell) s += `<g data-narr="air"><circle cx="${cx}" cy="${cy}" r="${R + shell}" style="fill:${COL.cool};opacity:0.28"/><circle cx="${cx}" cy="${cy}" r="${R + shell}" style="fill:none;stroke:${glossOf(COL.cool, 40)};stroke-width:2.5;opacity:0.8"/></g>`;
    if (g.flat) s += this._flatDisc(g);
    else {
      const G = globe(this.geo, { cx, cy, r: R, lon: 25, lat: 0, roll: 0, sun: [25 - 90, 0], lats: [0], id: 'ce' });
      s += G.svg;
      // a firmer night side: shade the half turned away from the Sun (the terminator runs down the centre)
      s += `<defs><linearGradient id="ce-night" x1="0" y1="0" x2="1" y2="0"><stop offset="0.47" style="stop-color:${COL.night};stop-opacity:0"/><stop offset="0.6" style="stop-color:${COL.night};stop-opacity:0.32"/><stop offset="1" style="stop-color:${COL.night};stop-opacity:0.5"/></linearGradient></defs>`
        + `<circle data-narr="night" cx="${cx}" cy="${cy}" r="${R}" style="fill:url(#ce-night)"/>`;
      // cold caps and (step 0) the warm belt, clipped to the disc
      const capY = R * Math.sin(rad(54)), cold = 'color-mix(in oklab, var(--sim-ice) 70%, white)';
      const capOp = step === 0 || step === 2 ? 0.88 : 0.6;
      s += `<g clip-path="url(#ce-disc)"><g data-narr="poles"><rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${r1(R - capY)}" ${fillS(cold, `opacity:${capOp}`)}/><rect x="${cx - R}" y="${r1(cy + capY)}" width="${2 * R}" height="${r1(R - capY)}" ${fillS(cold, `opacity:${capOp}`)}/>`
        + `<path d="M${cx - R} ${r1(cy - capY)}H${cx + R}M${cx - R} ${r1(cy + capY)}H${cx + R}" style="stroke:${glossOf(COL.cool, 30)};stroke-width:2;opacity:0.7"/></g>`;
      if (step === 0) s += `<rect data-narr="equator" x="${cx - R}" y="${r1(cy - R * 0.34)}" width="${2 * R}" height="${r1(R * 0.68)}" ${fillS(COL.heat, 'opacity:0.42')}/>`;
      s += '</g>';
    }
    let over = '';
    if (step === 0) {
      if (P) {
        // two-line plates below the globe, off it, each with a leader to its place
        const pfs = 19;
        s += `<g data-narr="poles">${leader(82, H - 72, cx - R * 0.45, cy + R * 0.84)}${plate2(86, H - 42, 'Poles:', 'cold all year', pfs)}</g>`;
        s += `<g data-narr="equator">${leader(W - 44, H - 72, cx + R - 6, cy + 6)}${plate2(W - 92, H - 42, 'Equator:', 'warm all year', pfs)}</g>`;
      } else {
        const ex = cx - R, pw = 13 * fs * 0.56 + 26, tx = Math.max(pw / 2 + 10, ex - 110), ty = Math.min(H - 38, cy + 88);
        s += `<g data-narr="equator">${leader(tx + 60, ty - 28, ex + 12, cy + 4)}${plate2(tx, ty, 'Equator:', 'warm all year', fs)}</g>`;
        const qw = 20 * fs * 0.56 + 24, qx = Math.max(10, cx - 160 - qw);
        s += `<g data-narr="poles">${leader(qx + qw - 10, 34, cx - 50, cy - R + 14)}${tag(qx, 32, 'Poles: cold all year', { size: fs, align: 'left' })}</g>`;
      }
    }
    if (step === 1) s += P ? plate2(W / 2, H - 42, 'Sun and Earth', 'not drawn to scale', 24) : tag(W / 2 + 10, H - 24, 'Sun and Earth not drawn to scale', { size: fs - 2 });
    if (step === 2) {
      const ex = cx - R;
      s += P ? `<g data-narr="equator">${leader(56, cy + R + 20, ex + 8, cy)}${tag(14, cy + R + 36, 'Equator', { size: fs, align: 'left' })}</g>`
        : `<g data-narr="equator">${leader(ex - 40, cy, ex + 8, cy)}${tag(ex - 36, cy, 'Equator', { size: fs, align: 'right' })}</g>`;
    }
    if (step === 3) {
      s += this._patch(g, 0, 'patch-eq', P ? 'short' : 'short patch') + this._patch(g, 60, 'patch-pole', P ? 'long' : 'long patch');
      s += this._panel(g, [0, 60]);
    }
    if (step === 4) {
      s += this._patch(g, this._lat, 'patch');
      if (!g.flat && this._lat > 0) { const y = this._latY(g, this._lat), xx = R * Math.cos(rad(this._lat)); s += `<path d="M${r1(cx - xx)} ${r1(y)}H${r1(cx + xx)}" style="stroke:var(--sim-ice);stroke-width:2.5;stroke-dasharray:9 8;opacity:0.85"/>`; }
      s += this._panel(g, [this._lat]);
      if (this._guard('latitude')) {
        over = LATS.map((l, i) => {
          // landscape: a column at the right edge, 80 at the top and 0 at the bottom, clear of every beam
          const x = P ? W / 2 + (i - 1.5) * 82 : W - 31, y = P ? 26 : H - 44 - i * 64;
          return `<button type="button" class="tap btn ce-chip" data-lat="${l}" aria-pressed="${this._lat === l}" style="left:${x}px;top:${y}px${P ? ';min-height:44px;min-width:66px;font-size:20px' : ';min-height:46px;min-width:54px;padding:4px 8px;font-size:20px'}">${l}\u00b0</button>`;
        }).join('');
      }
    }
    if (step === 6) {
      const y60 = this._latY(g, 60), xo = this._limbX(g, y60, R + shell), xi = this._limbX(g, y60);
      const aw = 8 * fs * 0.56 + 24;
      s += `<g data-narr="air">${tag(Math.max(aw / 2 + 8, xo - aw / 2 - 8), y60 - (P ? 40 : 44), 'more air', { size: fs })}</g>`;
      s += P ? plate2(W / 2, H - 42, 'air drawn much', 'thicker than real', 24) : plate2(124, H - 38, 'air drawn much', 'thicker than real', fs - 2);
      this._air = { y60, xo, xi, eo: cx - R - shell, ei: cx - R };
    }
    return { svg: s, over, floor: H };
  }

  _flatDisc(g) {
    const { cx, cy, R } = g, x = cx - 4;
    // a flat disc seen edge-on, its broad face turned square to the Sun (left)
    return `<g data-narr="globe"><ellipse cx="${x + 6}" cy="${cy + 4}" rx="22" ry="${R}" ${fillS(shade(COL.sea, 50))}/>`
      + `<ellipse cx="${x}" cy="${cy}" rx="22" ry="${R}" ${fillS(COL.sea, `stroke:${shade(COL.sea, 55)};stroke-width:3`)}/>`
      + `<path d="M${x - 12} ${cy - R * 0.7}q-8 ${R * 0.2} 2 ${R * 0.45}q8 ${R * 0.2} -4 ${R * 0.5}" ${fillS('none', `stroke:${COL.land};stroke-width:9;stroke-linecap:round`)}/>`
      + `<ellipse cx="${x - 10}" cy="${cy - R * 0.2}" rx="7" ry="${R * 0.7}" ${fillS(glossOf(COL.seaLit, 40), 'opacity:0.45')}/>`
      + `<path d="M${x - 22} ${cy}h30" style="stroke:${COL.warm};stroke-width:3.5"/></g>`;
  }

  /** The bright patch a beam of BEAM px lights where it meets the ground at lat (on the limb, or on the flat face). */
  _patch(g, lat, narr, mark) {
    const y = this._latY(g, lat), y0 = y - BEAM / 2, y1 = y + BEAM / 2;
    let d = '';
    for (let i = 0; i <= 16; i++) { const yy = y0 + (y1 - y0) * i / 16; d += `${i ? 'L' : 'M'}${r1(this._limbX(g, yy) + 1)} ${r1(yy)}`; }
    let m = '';
    if (mark && !g.flat) {
      // the patch length marked on the globe: a bracket just inside the limb along the patch, end ticks, a word beside
      const k = 16, pt = (yy, off) => { const x = this._limbX(g, yy), nx = (x - g.cx) / g.R, ny = (yy - g.cy) / g.R; return [x - nx * off, yy - ny * off]; };
      let b = '';
      for (let i = 0; i <= k; i++) { const p = pt(y0 + (y1 - y0) * i / k, 16); b += `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`; }
      const t0a = pt(y0, 9), t0b = pt(y0, 23), t1a = pt(y1, 9), t1b = pt(y1, 23);
      b += `M${r1(t0a[0])} ${r1(t0a[1])}L${r1(t0b[0])} ${r1(t0b[1])}M${r1(t1a[0])} ${r1(t1a[1])}L${r1(t1b[0])} ${r1(t1b[1])}`;
      m = `<path d="${b}" style="fill:none;stroke:${shade(COL.heat, 70)};stroke-width:7;stroke-linecap:round;opacity:0.6"/>`
        + `<path d="${b}" style="fill:none;stroke:${glossOf(COL.heat, 45)};stroke-width:3.5;stroke-linecap:round"/>`;
      // the word sits above its beam, left of the limb, clear of both beam bands and the panel
      const fs = g.P ? 24 : 22, ty = y0 - 28, tx = Math.min(this._limbX(g, ty), this._limbX(g, y0)) - 6;
      m += tag(tx, ty, mark, { size: fs, align: 'right', tone: COL.heat });
    }
    return `<g data-narr="${narr}"><path d="${d}" style="fill:none;stroke:${COL.heat};stroke-width:13;stroke-linecap:round;opacity:0.45"/>`
      + `<path d="${d}" style="fill:none;stroke:${glossOf(COL.heat, 30)};stroke-width:6;stroke-linecap:round"/>${m}</g>`;
  }

  /** The beam laid on flat ground at each latitude: same beam width, footprint 1 / cos(lat). */
  _panel(g, lats) {
    const p = g.panel, P = g.P, fs = P ? 24 : 22, n = lats.length;
    let s = `<g data-narr="strip"><rect x="${p.x}" y="${p.y + 3}" width="${p.w}" height="${p.h}" rx="16" ${fillS(shade(COL.rim, 60))}/>`
      + `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="16" style="fill:color-mix(in oklab, var(--sim-bg-surface) 92%, transparent);stroke:${COL.rim};stroke-width:3"/>`;
    const b = P ? 26 : 30, cellW = p.w / n, gy = p.y + p.h - (P ? 30 : 38);
    this._strips = [];
    lats.forEach((la, i) => {
      const o = CurvedEarthScene.outcome({ shape: n === 1 ? this._shape : 'round', lat: la }), fw = b * o.area;
      const x0 = p.x + i * cellW, right = x0 + cellW - 12, gx = right - fw;
      // ground: soil strip with a grassy lit top
      s += `<rect x="${r1(x0 + 10)}" y="${gy}" width="${r1(cellW - 20)}" height="12" rx="5" ${fillS(Cast.LAND?.soil ?? COL.land, `stroke:${shade(COL.land, 60)};stroke-width:2`)}/>`
        + `<path d="M${r1(x0 + 12)} ${gy + 1.5}H${r1(x0 + cellW - 12)}" style="stroke:${glossOf(COL.land, 40)};stroke-width:3;stroke-linecap:round"/>`;
      // the footprint, glowing
      s += `<rect data-narr="footprint" x="${r1(gx)}" y="${gy - 4}" width="${r1(fw)}" height="9" rx="4" ${fillS(glossOf(COL.heat, 25), `stroke:${COL.heat};stroke-width:2`)}/>`;
      const label = n === 1 && g.flat ? `${areaText(o.area)} m\u00b2 at ${la}\u00b0` : `${la}\u00b0: ${areaText(o.area)} m\u00b2`;
      s += `<text x="${r1(x0 + cellW / 2)}" y="${gy + (P ? 28 : 29)}" text-anchor="middle" style="font:700 ${fs}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${label}</text>`;
      if (n === 1) s += `<text x="${p.x + 14}" y="${p.y + (P ? 24 : 28)}" style="font:700 ${fs}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}${P ? '' : ';font-size:20px'}">${P ? 'each m\u00b2 gets' : 'each m\u00b2:'} ${shareText(o.area)}</text>`;
      const e = rad(90 - (n === 1 && g.flat ? 0 : la)), dx = Math.cos(e), dy = Math.sin(e);
      const room = Math.max(10, gy - p.y - (n === 1 ? (P ? 34 : 40) : 12)), L = Math.min(room / Math.max(0.15, dy), (gx - x0 - 14) / Math.max(0.05, dx), 140);
      this._strips.push({ gx, gy: gy - 4, fw, dx, dy, L, b });
    });
    return s + '</g>';
  }

  _distance(g) {
    const { W, H, P, cy } = g, R = P ? 34 : 44, cx = W - R - (P ? 18 : 26), sx = this._sunX(g);
    const G = globe(this.geo, { cx, cy, r: R, lon: 25, lat: 0, sun: [25 - 90, 0], lats: [0], id: 'ced' });
    const mid = (sx + cx - R) / 2, fs = P ? 22 : 22;
    let s = G.svg + `<g data-narr="distance"><path d="M${sx} ${cy + R + 26}H${r1(mid - 10)}M${r1(mid + 10)} ${cy + R + 26}H${cx - R}" style="stroke:var(--sim-ice);stroke-width:3;stroke-dasharray:3 9;stroke-linecap:round"/>`
      + `<path d="M${r1(mid - 16)} ${cy + R + 38}l10 -24M${r1(mid - 2)} ${cy + R + 38}l10 -24" style="stroke:var(--sim-ice);stroke-width:3;stroke-linecap:round"/>`
      + tag(mid, cy + R + 64, 'about 15 crore km', { size: fs })
      // the tiny extra distance to the pole: from the equator's edge to below the pole
      + `<path d="M${cx - R} ${cy - R - 14}V${cy - R - 24}M${cx - R} ${cy - R - 19}H${cx}M${cx} ${cy - R - 14}V${cy - R - 24}" style="fill:none;stroke:${COL.warm};stroke-width:3;stroke-linecap:round"/>`
      + tag(cx - R / 2, cy - R - (P ? 50 : 54), 'a few thousand km', { size: P ? 24 : fs - 2, align: P ? 'right' : undefined }) + '</g>';
    this._dist = { sx, cx, R, cy };
    return s;
  }

  // ------------------------------------------------------------ motion
  /** Parallel horizontal rays as travelling dashes, each from the Sun to where it meets the ground. */
  _rays(L, key, ys, x0, x1, o = {}) {
    keep(L, o);
    const t = L.t, gIn = L.attrs(L.shape(`${key}:g`, 'g'), { 'data-narr': o.narr ?? 'rays', style: o.alpha != null ? `opacity:${o.alpha}` : null });
    const u = Math.min(1, t / 0.8), off = -t * 90, DA = 'stroke-dasharray:64 30';
    if (o.band) {
      const a = ys[0] - 10, b = ys[ys.length - 1] + 10;
      L.attrs(L.shape(`${key}:band`, 'path', { parent: gIn }), { d: `M${r1(x0(a))} ${r1(a)}L${r1(x0(a) + (x1(a) - x0(a)) * u)} ${r1(a)}L${r1(x0(b) + (x1(b) - x0(b)) * u)} ${r1(b)}L${r1(x0(b))} ${r1(b)}Z`, style: `fill:${COL.band}` });
    }
    ys.forEach((y, i) => {
      const a = x0(y), e = a + (x1(y) - a) * u, d = `M${r1(a)} ${r1(y)}L${r1(e)} ${r1(y)}`, op = typeof o.fade === 'function' ? o.fade(y) : 1;
      L.attrs(L.shape(`${key}:r${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:6.5;stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:${r1(0.55 * op * 100) / 100}` });
      L.attrs(L.shape(`${key}:g${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:4.5;stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:${op}` });
      L.attrs(L.shape(`${key}:c${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.ray};stroke-width:2;stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:${op}` });
    });
  }
  /** A slanted beam of b px onto a flat footprint (the panel). */
  _slant(L, key, q) {
    keep(L);
    const t = L.t, n = 3, off = -t * 60, u = Math.min(1, t / 0.8), DA = 'stroke-dasharray:22 12';
    const gB = L.attrs(L.shape(`${key}:g`, 'g'), { 'data-narr': 'beam' });
    // ray i ends on the footprint at gx + fw * (i + 0.5) / n, comes from up-left along -(dx, dy)
    const ends = Array.from({ length: n }, (_, i) => [q.gx + q.fw * (i + 0.5) / n, q.gy]);
    const A = [q.gx - q.dx * q.L, q.gy - q.dy * q.L], B = [q.gx + q.fw - q.dx * q.L, q.gy - q.dy * q.L];
    L.attrs(L.shape(`${key}:band`, 'path', { parent: gB }), { d: `M${r1(A[0])} ${r1(A[1])}L${r1(q.gx)} ${r1(q.gy)}L${r1(q.gx + q.fw)} ${r1(q.gy)}L${r1(B[0])} ${r1(B[1])}Z`, style: `fill:${COL.band};opacity:${r1(u)}` });
    L.attrs(L.shape(`${key}:top`, 'path', { parent: gB }), { d: `M${r1(A[0])} ${r1(A[1])}L${r1(B[0])} ${r1(B[1])}`, style: `fill:none;stroke:${COL.rayRim};stroke-width:4;stroke-linecap:round;opacity:${r1(u)}` });
    ends.forEach(([ex, ey], i) => {
      const sx = ex - q.dx * q.L, sy = ey - q.dy * q.L, d = `M${r1(sx)} ${r1(sy)}L${r1(sx + (ex - sx) * u)} ${r1(sy + (ey - sy) * u)}`;
      L.attrs(L.shape(`${key}:r${i}`, 'path', { parent: gB }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:5;stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:0.6` });
      L.attrs(L.shape(`${key}:c${i}`, 'path', { parent: gB }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:3;stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)}` });
    });
  }

  animate(st) {
    const g = this._g ?? this._lay(st), L = this.live, step = this.stepIndex, sx = (y) => this._sunX(g, y), lx = (y) => this._limbX(g, y);
    const beamYs = (lat) => { const y = this._latY(g, lat); return [-0.4, -0.13, 0.13, 0.4].map((k) => y + k * BEAM); };
    if (step === 1) {
      const n = 9, ys = Array.from({ length: n }, (_, i) => g.cy - g.R + 10 + (2 * g.R - 20) * i / (n - 1));
      this._rays(L, 'all', ys, sx, lx, { band: false });
    } else if (step === 3) {
      this._rays(L, 'eq', beamYs(0), sx, lx, { band: true, narr: 'beam' });
      this._rays(L, 'po', beamYs(60), sx, lx, { band: true, narr: 'beam' });
      (this._strips ?? []).forEach((q, i) => this._slant(L, `s${i}`, q));
    } else if (step === 4) {
      this._rays(L, 'la', beamYs(this._lat), sx, lx, { band: true, narr: 'beam' });
      (this._strips ?? []).forEach((q, i) => this._slant(L, `s${i}`, q));
    } else if (step === 5 && this._dist) {
      const d = this._dist, ys = [-0.7, -0.25, 0.25, 0.7].map((k) => d.cy + k * d.R);
      this._rays(L, 'far', ys, () => d.sx, (y) => d.cx - Math.sqrt(Math.max(0, d.R * d.R - (y - d.cy) ** 2)), { narr: 'rays' });
    } else if (step === 6 && this._air) {
      const a = this._air;
      // the short path (equator) and the long path (60 degrees) through the air, then the rays
      L.attrs(L.shape('ap:g', 'g'), { 'data-narr': 'air' });
      // the path through the air marked by a bracket just below each ray (the ray itself stays in view)
      const seg = (k, x0, x1, y) => L.attrs(L.shape(`ap:${k}`, 'path', { parent: L.get('ap:g') }), { d: `M${r1(x0)} ${r1(y + 6)}V${r1(y + 14)}H${r1(x1)}V${r1(y + 6)}`, style: `fill:none;stroke:${glossOf(COL.cool, 45)};stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round` });
      seg('s', a.eo, a.ei, g.cy); seg('l', a.xo, a.xi, a.y60);
      // each ray full until it enters the air, then weaker step by step along its path through the air:
      // the square ray (equator) loses a little over its short path, the slanted one far more over its long path
      this._rays(L, 'v', [g.cy], sx, () => a.eo, { narr: 'rays' });
      this._rays(L, 's', [a.y60], sx, () => a.xo, { narr: 'rays' });
      const fadeIn = (key, y, x0, x1, n, end) => {
        for (let i = 0; i < n; i++) {
          const op = 1 - (1 - end) * (i + 1) / n;
          this._rays(L, `${key}${i}`, [y], () => x0 + (x1 - x0) * i / n, () => x0 + (x1 - x0) * (i + 1) / n, { narr: 'rays', fade: () => op });
        }
      };
      fadeIn('vf', g.cy, a.eo, a.ei, 2, 0.75);
      fadeIn('sf', a.y60, a.xo, a.xi, 5, 0.12);
    }
  }
}
