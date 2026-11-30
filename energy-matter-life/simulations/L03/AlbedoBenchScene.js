// AlbedoBenchScene - blk-l03-s02 (predict setup), blk-l03-s03 (3 beats), blk-l03-d01 (detour, 1 beat).
// One desk lamp over trays of black soil, light soil and snow on a lab bench. Ray shares follow the albedo of each
// surface (TrayArt SURF: snow 0.85, light soil 0.35, black soil 0.10); every tray gets the same band of 8 rays.
//   step 0 setup: equal light on all three, no reflected rays, thermometers after one hour (black soil warmest)
//   step 1 the split: reflected rays turn back (snow most), the rest end in the tray, which glows; thermometers rise
//   step 2 reflected rays lit, incoming dimmed; an albedo bar and number under each tray, the word albedo
//   step 3 one tray large (Snow at rest); chips Snow / Light soil / Black soil; worlds and what-if land here
//   step 4 (detour, one beat) snow and black soil side by side, the current world's tray lit
// Worlds: params surface + albedo; a bare albedo draws the surface whose albedo is nearest.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, tag, keep, sunBand, clamp01 } from '../shared/EmlFlow.js';
import { SURF, nearestSurface, tray, tagBesideBand } from './TrayArt.js';

const SETUP = [[{ idx: 0, dwellMs: null }]];
const MAP = [1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const DETOUR = [[{ idx: 4, dwellMs: null }]];
const THREE = ['blackSoil', 'lightSoil', 'snow'];
const CHIPS = ['snow', 'lightSoil', 'blackSoil'];
const RUN_S = 16;
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const r1 = (v) => Math.round(v * 10) / 10;
const ease = (u) => 1 - (1 - clamp01(u)) ** 3;

const CSS = Cast.CAST_CSS + `
.ab-chip { position: absolute; transform: translate(-50%, -50%); min-height: 56px; min-width: 112px; padding: 4px 16px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap; color: var(--sim-label);
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.ab-chip.ab-p { font-size: 20px; min-width: 104px; padding: 4px 10px; }
.ab-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); border-color: color-mix(in oklab, var(--sim-accent) 60%, black);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.ab-chip:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.ab-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class AlbedoBenchScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 347;
  static PORTRAIT_HEIGHT = 554;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { [Number.MAX_SAFE_INTEGER]: SETUP, 0: SETUP, 1: DETOUR, 3: MAP };
  static ARIA_LABEL = 'One lamp shines the same light on trays of black soil, light soil and snow. Snow sends most of the rays back; black soil sends few back and takes in the rest, so it warms the most.';
  static CONTROLS = [];
  static WORLDS = {
    snowfield: { label: { en: 'A snowfield' }, params: { surface: 'snow', albedo: 0.85 } },
    blackSoilField: { label: { en: 'A field of black soil' }, params: { surface: 'blackSoil', albedo: 0.1 } },
    ocean: { label: { en: 'The open sea' }, params: { surface: 'ocean', albedo: 0.08 } },
  };
  /** Pure: the share of the light reflected and absorbed for an albedo. */
  static outcome({ albedo } = {}) {
    const a = Math.max(0, Math.min(1, Number(albedo) || 0));
    return { reflected: Math.round(a * 100) / 100, absorbed: Math.round((1 - a) * 100) / 100 };
  }

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 530 : 323; }

  async setup() {
    this._surf = 'snow'; this._a = 0.85;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-surf]');
      if (!b || !this.root.contains(b)) return;
      const k = b.dataset.surf;
      if (!SURF[k]) return;
      this._surf = k; this._a = SURF[k].albedo;
      this.clockReset?.(); this.play(RUN_S);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }

  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, Number.MAX_SAFE_INTEGER);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN_S); }
  busy() { return false; }

  applyWorldParams(p = {}) {
    if (p.albedo != null && Number.isFinite(Number(p.albedo))) this._a = Math.max(0, Math.min(1, Number(p.albedo)));
    if (p.surface && SURF[p.surface]) {
      this._surf = p.surface;
      if (p.albedo == null) this._a = SURF[p.surface].albedo;
    } else if (p.albedo != null) this._surf = nearestSurface(this._a);
    this.clockReset?.(); this.play(RUN_S);
    this.repaint();
  }
  worldValues() {
    const o = AlbedoBenchScene.outcome({ albedo: this._a });
    return { ...super.worldValues(), surface: this._surf, albedo: this._a, ...o };
  }

  // ------------------------------------------------------------ layout
  _geo(st) {
    const W = st.W, p = st.portrait, step = this.stepIndex;
    const view = step === 3 ? 'one' : step === 4 ? 'two' : 'three';
    const g = { view, p, fs: p ? 20 : 26 };
    if (view === 'three') {
      // portrait: the trays fill the width and stand deep (with their thermometers about a third of the stage)
      const w = p ? Math.min(150, W * 0.31) : 150, xs = (p ? [0.17, 0.5, 0.83] : [0.19, 0.5, 0.81]).map((k) => W * k);
      Object.assign(g, { lamp: { x: W / 2, y: p ? 112 : 84, w: p ? Math.min(300, W * 0.8) : 280 }, bench: p ? 300 : 204, front: p ? 392 : 264, stand: p ? W - 22 : W - 26,
        trays: THREE.map((k, i) => ({ k, cx: xs[i], y: p ? 276 : 176, w, n: 8, bw: w * (p ? 0.5 : 0.5), depth: p ? w * 0.5 : w * 0.3 })), name: p ? 412 : 284, bar: p ? 484 : 313 });
    } else if (view === 'one') {
      const cx = p ? W * 0.42 : 224, w = p ? Math.min(240, W * 0.66) : 240;
      Object.assign(g, { lamp: { x: p ? cx + w * 0.3 : 286, y: p ? 112 : 84, w: p ? Math.min(210, W * 0.6) : 220 }, bench: p ? 282 : 204, front: p ? 392 : 288, stand: p ? W - 22 : null,
        trays: [{ k: this._surf, cx, y: p ? 258 : 176, w, n: 10, bw: w * 0.46, depth: w * 0.2 }], name: p ? 494 : 446 });
      g.chips = CHIPS.map((k, i) => (p ? [W / 2 + (i - 1) * Math.min(116, W / 3), 486] : [W - 84, 110 + i * 70]));
    } else {
      const w = p ? Math.min(168, W * 0.45) : 190, xs = (p ? [0.255, 0.745] : [0.26, 0.74]).map((k) => W * k);
      Object.assign(g, { lamp: { x: W / 2, y: p ? 112 : 84, w: p ? Math.min(280, W * 0.78) : 300 }, bench: p ? 300 : 204, front: p ? 410 : 272, stand: p ? W - 22 : W - 26,
        trays: ['snow', 'blackSoil'].map((k, i) => ({ k, cx: xs[i], y: p ? 280 : 180, w, n: 10, bw: w * 0.55, depth: w * (p ? 0.4 : 0.2) })), name: p ? 440 : 298 });
    }
    return g;
  }

  paint(st) {
    const W = st.W, H = st.H, g = this._geo(st), step = this.stepIndex, fs = g.fs;
    this._g = g;
    let s = this._room(W, H, g) + this._lamp(W, g);
    g.trays.forEach((t, i) => {
      const T = tray(t.cx, t.y, t.w, t.k, { id: `ab${i}`, seed: i + 2, depth: t.depth });
      t.T = T;
      // the band of light for this tray: the lamp sits a little to one side of each target, so the reflected rays
      // leave at the mirror angle, away from the incoming band; the thermometer stands on the other side of the tray
      const side = g.view === 'one' ? 1 : t.cx > g.lamp.x + 40 ? -1 : 1, S = T.surf;
      const to = [t.cx - side * t.w * (g.p && g.view === 'three' ? 0.02 : 0.14), S.y], from = [to[0] + side * (g.view === 'one' ? (g.p ? 110 : 150) : 80), g.lamp.y + 16];
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
      Object.assign(t, { side, to, from, rLen: len * (g.view === 'one' ? (g.p ? 0.7 : 0.6) : g.p && side < 0 ? 0.3 : 0.62) });
      s += `<g data-narr="${SURF[t.k].narr}" style="opacity:${this._dim(t.k)}">${T.svg}</g>`;
    });
    let over = '';
    if (step === 0) s += tag(14, 32, 'after one hour', { size: fs, align: 'left' });
    if (step === 2) s += tag(14, 32, 'albedo', { size: fs + 2, align: 'left' });
    // names (and in step 2 the albedo bars) on the bench front, beside each tray, never on it
    g.trays.forEach((t, i) => {
      const n = SURF[t.k].narr, sur = SURF[t.k], ny = g.name + (g.p && g.view === 'three' && i === 1 ? 36 : 0);
      if (g.view !== 'one') s += `<g data-narr="${n}" style="opacity:${this._dim(t.k)}">${tag(g.p && g.view === 'three' ? Math.max(t.cx, 74) : t.cx, ny, sur.name, { size: g.p ? 20 : fs })}</g>`;
      if (step === 2) {
        const bw = g.p ? r1(t.w * 0.86) : 96, bx = r1(t.cx - (g.p ? bw / 2 : 66)), by = g.bar, bh = g.p ? 24 : 18;
        const num = g.p ? `<text x="${t.cx}" y="${by + bh / 2 + 26}" text-anchor="middle" style="font:700 24px var(--sim-font-display, var(--sim-font));fill:var(--sim-label)">${f2(sur.albedo)}</text>`
          : `<text x="${bx + bw + 8}" y="${by + 8}" style="font:700 24px var(--sim-font-display, var(--sim-font));fill:var(--sim-label)">${f2(sur.albedo)}</text>`;
        s += `<g data-narr="${n}"><rect x="${bx}" y="${by - bh / 2 + 3}" width="${bw}" height="${bh}" rx="${bh / 2}" style="fill:${shade(COL.ink, 40)};opacity:0.35"/>`
          + `<rect x="${bx}" y="${by - bh / 2}" width="${bw}" height="${bh}" rx="${bh / 2}" style="fill:var(--sim-bg-surface);stroke:${COL.ink};stroke-width:2.5"/>`
          + `<rect class="sv-grow" x="${bx}" y="${by - bh / 2}" width="${r1(Math.max(bh, bw * sur.albedo))}" height="${bh}" rx="${bh / 2}" style="fill:${COL.rayGlow};stroke:${COL.rayRim};stroke-width:2.5"/>`
          + num + '</g>';
      }
    });
    if (g.view === 'one') {
      const t = g.trays[0], sur = SURF[t.k], o = AlbedoBenchScene.outcome({ albedo: this._a });
      // the pressed chip names the surface; only a world surface without a chip (the sea) gets a name tag
      if (!CHIPS.includes(t.k)) s += `<g data-narr="${sur.narr}">${g.p ? tag(14, 30, sur.name, { size: fs + 2, align: 'left' }) : tag(W - 84, 40, sur.name, { size: fs })}</g>`;
      const thx = t.cx + t.side * t.w * 0.36, avoid = [[g.lamp.x - g.lamp.w / 2 - 6, g.lamp.y - 70, g.lamp.x + g.lamp.w / 2 + 6, g.lamp.y + 14], [thx - 26, t.to[1] - 140, thx + 26, t.to[1] + 20],
        [t.cx - t.w / 2 - 4, t.y - 4, t.cx + t.w / 2 + 4, H], ...(g.p ? (CHIPS.includes(t.k) ? [] : [[0, 0, 150, 54]]) : g.chips.map(([x, y]) => [x - 64, y - 32, x + 64, y + 32]))];
      s += tagBesideBand(t.from, t.to, t.bw, t.rLen, `reflected ${f2(o.reflected)}`, { size: g.p ? 22 : 24, tone: COL.rayRim, box: [6, 6, W - 6, t.y - 6], avoid,
        spots: g.p && CHIPS.includes(t.k) ? [[6 + (22 * 0.56 * 14 + 22) / 2, 32]] : [] });
      s += tag(t.cx, g.p ? 418 : 304, `absorbed ${f2(o.absorbed)}`, { size: g.p ? 22 : fs, tone: COL.heat });
      over = g.chips.map(([x, y], i) => {
        const k = CHIPS[i];
        return `<button type="button" class="tap btn ab-chip${g.p ? ' ab-p' : ''}" data-surf="${k}" aria-pressed="${this._surf === k}" style="left:${x}px;top:${y}px">${SURF[k].name}</button>`;
      }).join('');
    }
    return { svg: s, over, floor: H };
  }

  _dim(k) {
    if (this.stepIndex !== 4) return 1;
    return this._surf === k || !['snow', 'blackSoil'].includes(this._surf) ? 1 : 0.5;
  }

  _room(W, H, g) {
    const wall = Cast.mixc(Cast.LAND.concrete, Cast.LAND.sand, 72), wood = Cast.mixc(Cast.LAND.bark, Cast.LAND.sand, 62);
    let s = `<defs><linearGradient id="ab-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(wall, 85)}"/><stop offset="1" style="stop-color:${shade(wall, 86)}"/></linearGradient>`
      + `<radialGradient id="ab-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.9"/><stop offset="0.5" style="stop-color:${COL.ray};stop-opacity:0.3"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`;
    s += `<rect width="${W}" height="${H}" style="fill:url(#ab-wall)"/>`;
    // wall tiles band behind the bench
    const ty = g.bench - (g.p ? 70 : 60);
    s += `<rect x="0" y="${ty}" width="${W}" height="${g.bench - ty}" style="fill:${shade(wall, 94)}"/>`;
    for (let x = 0; x < W; x += 48) s += `<path d="M${x} ${ty}V${g.bench}" style="stroke:${shade(wall, 78)};stroke-width:1.5;opacity:0.7"/>`;
    s += `<path d="M0 ${ty + (g.bench - ty) / 2}H${W}M0 ${ty}H${W}" style="stroke:${shade(wall, 78)};stroke-width:1.5;opacity:0.7"/>`;
    // the bench: lit wooden top, shaded front with grain
    s += `<rect x="0" y="${g.bench}" width="${W}" height="${g.front - g.bench}" style="fill:${glossOf(wood, 88)}"/>`;
    for (let i = 0; i < 5; i++) { const y = g.bench + 8 + i * (g.front - g.bench - 12) / 5; s += `<path d="M0 ${r1(y)}Q${W * 0.4} ${r1(y + 3)} ${W} ${r1(y - 2)}" style="fill:none;stroke:${shade(wood, 84)};stroke-width:1.5;opacity:0.5"/>`; }
    s += `<rect x="0" y="${g.front}" width="${W}" height="${H - g.front}" style="fill:${shade(wood, 74)}"/>`;
    s += `<path d="M0 ${g.front + 2}H${W}" style="stroke:${glossOf(wood, 60)};stroke-width:4"/>`;
    for (let i = 0; i < 4; i++) { const y = g.front + 18 + i * 26; if (y < H - 6) s += `<path d="M0 ${y}Q${W * 0.6} ${y + 4} ${W} ${y}" style="fill:none;stroke:${shade(wood, 62)};stroke-width:1.5;opacity:0.5"/>`; }
    return s;
  }

  _lamp(W, g) {
    const L = g.lamp, mw = L.w, my = L.y, sh = Cast.mixc(Cast.LAND.pine, Cast.LAND.glass, 60), top = my - 58, tw = mw * 0.22;
    const armY = Math.max(8, top - 30), px = g.stand, metal = Cast.mixc(Cast.LAND.concrete, Cast.T('ice'), 70);
    let s = '<g data-narr="lamp">';
    if (px == null) {
      // hung from the ceiling: one stem straight up
      s += `<path d="M${L.x} 0V${top + 4}" style="stroke:${shade(metal, 55)};stroke-width:7;stroke-linecap:round"/>`;
    } else {
    // stand: base on the bench, pole, arm, stem
    s += `<ellipse cx="${px}" cy="${g.bench + 14}" rx="20" ry="7" style="fill:${shade(metal, 60)}"/>`;
    s += `<path d="M${px} ${g.bench + 10}V${armY}H${L.x}V${top + 4}" style="fill:none;stroke:${shade(metal, 55)};stroke-width:9;stroke-linejoin:round;stroke-linecap:round"/>`;
    s += `<path d="M${px - 2} ${g.bench + 6}V${armY + 3}" style="stroke:${glossOf(metal, 45)};stroke-width:2.5;opacity:0.8"/>`;
    s += `<circle cx="${px}" cy="${armY}" r="8" style="fill:${metal};stroke:${shade(metal, 50)};stroke-width:2.5"/>`;
    }
    // glow under the shade, then the shade (enamel dome with a lit left side and a shade side)
    s += `<ellipse cx="${L.x}" cy="${my + 10}" rx="${mw * 0.62}" ry="${mw * 0.2}" style="fill:url(#ab-glow)"/>`;
    s += `<path d="M${L.x - mw / 2} ${my}C${L.x - mw * 0.44} ${my - 34} ${L.x - tw - 10} ${top + 8} ${L.x - tw} ${top}H${L.x + tw}C${L.x + tw + 10} ${top + 8} ${L.x + mw * 0.44} ${my - 34} ${L.x + mw / 2} ${my}Z" style="fill:${sh};stroke:${shade(sh, 50)};stroke-width:3;stroke-linejoin:round"/>`;
    s += `<path d="M${L.x + tw * 0.3} ${top + 4}C${L.x + mw * 0.3} ${top + 14} ${L.x + mw * 0.42} ${my - 22} ${L.x + mw / 2 - 4} ${my - 2}H${L.x + mw * 0.2}C${L.x + mw * 0.16} ${my - 24} ${L.x + tw * 0.5} ${top + 16} ${L.x + tw * 0.3} ${top + 4}Z" style="fill:${shade(sh, 78)}"/>`;
    s += `<path d="M${L.x - tw - 4} ${top + 10}C${L.x - mw * 0.3} ${top + 26} ${L.x - mw * 0.4} ${my - 20} ${L.x - mw * 0.44} ${my - 8}" style="fill:none;stroke:${glossOf(sh, 50)};stroke-width:5;stroke-linecap:round;opacity:0.8"/>`;
    s += `<ellipse cx="${L.x}" cy="${my}" rx="${mw / 2}" ry="${r1(mw * 0.06)}" style="fill:${COL.sunLit};stroke:${shade(sh, 50)};stroke-width:3"/>`;
    s += `<ellipse cx="${L.x}" cy="${my - 2}" rx="${r1(mw * 0.12)}" ry="${r1(mw * 0.04)}" style="fill:${COL.sun};stroke:${COL.rayRim};stroke-width:2"/>`;
    return s + '</g>';
  }

  // ------------------------------------------------------------ motion
  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const g = this._g;
    if (!st || !g) return;
    const live = this.live, step = this.stepIndex;
    t = Number.isFinite(t) ? t : live.t;
    keep(live, { run: RUN_S });
    g.trays.forEach((tr, i) => {
      const sur = SURF[tr.k], a = g.view === 'one' ? this._a : sur.albedo, n = sur.narr, S = tr.T.surf;
      // band geometry (from, to, rLen, side) is set in paint
      sunBand(live, `b${i}`, tr.from, tr.to, { n: tr.n, w: tr.bw, surfaceY: S.y, reflect: step === 0 ? 0 : a, glow: step !== 0,
        reflectLen: tr.rLen, narr: { band: n, reflected: n, absorbed: n }, run: RUN_S });
      const dimIn = step === 2 ? 0.3 : 1, op = this._dim(tr.k);
      live.attrs(live.shape(`b${i}:in`, 'g'), { style: `opacity:${dimIn * op}` });
      live.attrs(live.shape(`b${i}:abs`, 'g'), { style: `opacity:${r1((step === 2 ? 0.4 : 1) * op * (0.2 + 0.8 * (1 - a)) * 100) / 100}` });
      live.attrs(live.shape(`b${i}:out`, 'g'), { style: `opacity:${op}` });
      // thermometer standing in the tray: after one hour in the setup, rising in step 1
      const target = 0.18 + 0.72 * (1 - a), lvl = step === 1 ? 0.22 + (target - 0.22) * ease((t - 0.6) / 2.2) : target;
      const th = g.view === 'one' ? (g.p ? 120 : 118) : g.view === 'two' ? (g.p ? 116 : 104) : (g.p ? 108 : 100);
      // portrait row of three: thermometers on the left, right, right side, so no two stand together
      const tx = g.p && g.view === 'three' ? tr.cx + (i === 0 ? -0.3 : 0.3) * tr.w : tr.cx + tr.side * tr.w * (g.view === 'one' ? 0.36 : 0.34), ty = S.y - th + 14;
      const tg = live.shape(`th${i}`, 'g');
      tg.innerHTML = Cast.thermometer(tx, ty, th, lvl);
      live.attrs(tg, { 'data-narr': n, style: `opacity:${(step === 2 ? 0.7 : 1) * op}` });
    });
  }
}
