// OceanSurfaceScene - wind drags the surface of the sea (blk-l06-s09, 2 beats). A cut through the sea. Calm:
// no arrows. Wind: arrows over the water and a thin top layer moving; less below it; none deep down.
// Beat 1 lands with the wind on, and a big globe with the pressure belts and the three wind lanes (as WindBelt) shows
// where the winds come from. Cast sea cut-away (EmlCast) below ONE wavy surface (the cast top band is clipped off),
// EmlFlow wind arrows (airArrow), surface current dashes (current), globe bands + wind lanes.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, cloud, tag, keep, grow, easeOut, airArrow, current, loadGlobe, globe, ARROW, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
const RUN = 16;
const f = (v) => (Math.round(v * 10) / 10).toString();
// the three planetary winds (as WindBeltScene): start [lon, lat] -> end, lon turns by dLon along u^1.6
const WINDS = [
  { narr: 'trade', kind: 'warm', lon: 62, la0: 27, la1: 6, dLon: -42 },
  { narr: 'westerly', kind: 'warm', lon: 26, la0: 33, la1: 56, dLon: 48 },
  { narr: 'polar-east', kind: 'cool', lon: 80, la0: 81, la1: 63, dLon: -62 },
];
const TOP = Cast.mixc(glossOf(Cast.LAND.water, 80), Cast.T('elev-low'), 78);
const HULL = Cast.mixc(Cast.LAND.clay, 'var(--sim-series-6)', 70), SAIL = COL.cloud, MAST = Cast.mixc(Cast.LAND.soil, Cast.LAND.dark, 60);
const CSS = Cast.CAST_CSS + `
.os-row { display: flex; justify-content: center; gap: 14px; padding: 2px 0 6px; }
.os-chip { min-height: 50px; min-width: 120px; padding: 2px 18px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.os-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.os-chip:active { transform: translateY(3px); box-shadow: 0 calc(2px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.os-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;

export class OceanSurfaceScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 444;
  static PORTRAIT_WIDTH = 340;
  static PORTRAIT_HEIGHT = 444;
  static CONTROLS = [];
  static ARIA_LABEL = 'A cut through the sea with a sailing boat on top. When the wind blows, friction drags a thin top layer of water along as a surface current and the boat drifts with it; the deep water is not dragged along and moves only slowly. The same belts of pressure on the Earth drive the winds and so the surface currents.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 350 : 350; }
  async setup() {
    this._w = false;
    try { this.geo = await loadGlobe(); } catch (_) { this.geo = null; }
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-wind]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 0) return;
      const w = b.dataset.wind === 'on';
      if (w === this._w) return;
      this._w = w;
      if (w && !this._found) { this._found = true; this.after(1, () => this.celebrate?.()); }
      this.clockReset?.(); this.play(RUN);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter(step) { this._w = step === 1; this._found = false; this.play(RUN); }
  busy() { return false; }

  _geo(st) {
    // SY = top of the cast sea box; its top band (sea seen from above) is clipped off, so the sky meets ONE surface
    const W = st.W, H = st.H, p = st.portrait, b1 = this.stepIndex === 1, SY = 71, sh = H - SY + 4;
    const surf = SY + sh * 0.28, thermo = SY + sh * 0.56;
    const wy = (x) => surf + 3.5 * Math.sin(x * Math.PI * 2 / 46);
    const boat = b1 ? { x: p ? 222 : 356, y: surf + 1, s: p ? 0.52 : 0.72 } : { x: W * (p ? 0.42 : 0.38), y: surf + 1, s: p ? 0.66 : 0.75 };
    return { W, H, p, b1, SY, sh, surf, thermo, wy, boat, glb: p ? { cx: 96, cy: 184, r: 80 } : { cx: 122, cy: 180, r: 102 } };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, SY, sh, surf, thermo, wy } = G, b1 = G.b1;
    this.G = G;
    let s = `<defs><clipPath id="osClip"><rect width="${W}" height="${H}" rx="16"/></clipPath><clipPath id="osCut"><rect x="-20" y="${f(surf + 4)}" width="${W + 40}" height="${H}"/></clipPath></defs><g clip-path="url(#osClip)">`;
    s += sky({ W, horizon: surf + 8, id: 'os', stars: false });
    // the cloud stays in a corner, clear of the wind lanes
    s += b1 ? (p ? '' : cloud(W - 70, 46, 0.46)) : cloud(p ? 52 : 74, p ? 44 : 48, p ? 0.4 : 0.48);
    s += `<g clip-path="url(#osCut)">${Cast.landscape({ kind: 'sea', cut: true, x: -10, y: SY, w: W + 20, h: sh, id: 'oss' }).svg}</g>`;
    // the deep water in soft layers (darker down), not one flat fill
    let dl = '';
    for (const k of [0.3, 0.56, 0.8]) {
      const yy = thermo + (H - thermo) * k;
      dl += `M-4 ${f(yy)}` + Array.from({ length: 13 }, (_, i) => `q${f(W / 26)} ${i % 2 ? 5 : -5} ${f(W / 13)} 0`).join('');
    }
    s += `<g data-narr="deep"><path d="${dl}" style="fill:none;stroke:${shade('var(--sim-sea-deep)', 62)};stroke-width:5;stroke-linecap:round;opacity:0.35"/></g>`;
    // ONE sea surface: a gentle wave line with a lit edge, the water under it in the warm top colour
    let wd = `M-4 ${f(wy(-4))}`;
    for (let x = 0; x <= W + 4; x += 4) wd += `L${x} ${f(wy(x))}`;
    s += `<g data-narr="surface"><path d="${wd}L${W + 4} ${f(surf + 16)}L-4 ${f(surf + 16)}Z" style="fill:${glossOf(TOP, 80)}"/>`
      + `<path d="${wd}" style="fill:none;stroke:${shade(TOP, 72)};stroke-width:3;opacity:0.45;transform:translateY(3px)"/>`
      + `<path d="${wd}" style="fill:none;stroke:${glossOf(TOP, 35)};stroke-width:4;stroke-linecap:round"/></g>`;
    s += '</g>';
    if (b1) s += this._globe(G);
    s += Cast.focusCss(b1 ? ['sky', 'globe', 'land', 'band', 'equator', 'winds', 'trade', 'westerly', 'polar-east', 'wind', 'flow', 'surface', 'warm', 'cold', 'deep', 'boat'] : ['sky', 'cloud', 'surface', 'warm', 'cold', 'wind', 'flow', 'boat', 'deep'], 0.4);
    return { svg: s, over: '', head: b1 ? '' : this._chips() };
  }

  _chips() {
    const b = (id, label, on) => `<button type="button" class="tap btn os-chip" data-wind="${id}" aria-pressed="${on}">${label}</button>`;
    return `<div class="os-row">${b('off', 'Calm', !this._w)}${b('on', 'Wind', this._w)}</div>`;
  }

  // b1: a big globe in a rimmed round frame, the pressure belts as tinted bands (Low red, High blue) and the three
  // planetary wind lanes in both hemispheres (chunky lane + head, readable at rest; arrows ride on them in animate)
  _globe(G) {
    const { cx, cy, r } = G.glb;
    if (!this.geo) return '';
    const a = 0.3;
    const g = globe(this.geo, { cx, cy, r, lat: 0, lon: 20, roll: 0, night: 0, lats: [0, 30, -30, 60, -60], id: 'osg', bands: [
      { lat0: -7, lat1: 7, tone: 'Low', alpha: a }, { lat0: 23, lat1: 37, tone: 'High', alpha: a }, { lat0: -37, lat1: -23, tone: 'High', alpha: a },
      { lat0: 53, lat1: 67, tone: 'Low', alpha: a }, { lat0: -67, lat1: -53, tone: 'Low', alpha: a }, { lat0: 80, lat1: 90, tone: 'High', alpha: a }, { lat0: -90, lat1: -80, tone: 'High', alpha: a }] });
    this.GL = g;
    let w = '';
    for (const Wd of WINDS) {
      const col = Wd.kind === 'cool' ? COL.cool : COL.warm;
      for (const h of [1, -1]) {
        const pts = this._lane(Wd, h);
        if (pts.length < 3) continue;
        const d = pts.map((q, i) => `${i ? 'L' : 'M'}${f(q[0])} ${f(q[1])}`).join(''), e = pts[pts.length - 1], e2 = pts[pts.length - 2];
        const ang = Math.atan2(e[1] - e2[1], e[0] - e2[0]) * 180 / Math.PI;
        w += `<path d="${d}" style="fill:none;stroke:${shade(col, 60)};stroke-width:11;stroke-linecap:round;stroke-linejoin:round;opacity:0.55"/>`
          + `<path d="${d}" style="fill:none;stroke:${col};stroke-width:6;stroke-linecap:round;stroke-linejoin:round;opacity:0.65"/>`
          + `<g transform="translate(${f(e[0])} ${f(e[1])}) rotate(${f(ang)})">${ARROW(0.62, col)}</g>`;
      }
    }
    return `<circle cx="${cx}" cy="${cy}" r="${r + 7}" style="fill:${glossOf('var(--sim-bg-surface)', 30)};stroke:var(--sim-stroke);stroke-width:2.5"/>` + g.svg + `<g data-narr="winds">${w}</g>`;
  }
  _lane(Wd, h) {
    const out = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, q = this.GL?.at([Wd.lon + Wd.dLon * Math.pow(u, 1.6), h * (Wd.la0 + (Wd.la1 - Wd.la0) * u)]);
      if (q && q[2] !== false) out.push([q[0], q[1]]);
    }
    return out;
  }

  // a small sailing boat: hull with a lit top strake and a shaded belly, mast, boom, sail with a lit and a shade side
  _boat(x, y, s, fill) {
    const P = (pts) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${f(x + a * s)} ${f(y + b * s)}`).join('') + 'Z';
    const hull = P([[-62, -16], [64, -16], [48, 6], [-46, 6]]);
    let q = `<g data-narr="boat"><ellipse cx="${f(x)}" cy="${f(y + 7 * s)}" rx="${f(58 * s)}" ry="${f(5 * s)}" style="fill:${shade('var(--sim-sea-deep)', 70)};opacity:0.35"/>`;
    q += `<path d="${hull}" style="fill:${HULL};stroke:${shade(HULL, 55)};stroke-width:2.5;stroke-linejoin:round"/>`;
    q += `<path d="${P([[-46, 0], [50, 0], [48, 6], [-46, 6]])}" style="fill:${shade(HULL, 72)}"/>`;
    q += `<path d="${P([[-60, -16], [62, -16], [60, -11], [-58, -11]])}" style="fill:${glossOf(HULL, 60)}"/>`;
    q += `<rect x="${f(x - 3 * s)}" y="${f(y - 118 * s)}" width="${f(6 * s)}" height="${f(104 * s)}" rx="${f(2 * s)}" style="fill:${MAST};stroke:${shade(MAST, 60)};stroke-width:1.5"/>`;
    // sail: belly bulges forward (right) more with the wind; lit half then shaded half
    const bl = 10 + 18 * fill, top = [3, -114], foot = [3, -22], clew = [54, -24];
    const mid = [30 + bl * 0.7, -64];
    q += `<path d="M${f(x + top[0] * s)} ${f(y + top[1] * s)}Q${f(x + (mid[0] + 8) * s)} ${f(y + (mid[1] - 10) * s)} ${f(x + clew[0] * s)} ${f(y + clew[1] * s)}L${f(x + foot[0] * s)} ${f(y + foot[1] * s)}Z" style="fill:${SAIL};stroke:${shade(SAIL, 58)};stroke-width:2.5;stroke-linejoin:round"/>`;
    q += `<path d="M${f(x + top[0] * s)} ${f(y + top[1] * s)}Q${f(x + (mid[0] - 6) * s)} ${f(y + (mid[1] + 4) * s)} ${f(x + clew[0] * s)} ${f(y + clew[1] * s)}L${f(x + foot[0] * s)} ${f(y + foot[1] * s)}Z" style="fill:${shade(SAIL, 84)}"/>`;
    q += `<path d="M${f(x + 8 * s)} ${f(y - 100 * s)}L${f(x + 8 * s)} ${f(y - 30 * s)}" style="stroke:${glossOf(SAIL, 60)};stroke-width:${f(4 * s)};stroke-linecap:round;opacity:0.8"/>`;
    q += `<path d="M${f(x)} ${f(y - 22 * s)}L${f(x + 58 * s)} ${f(y - 22 * s)}" style="stroke:${MAST};stroke-width:${f(4 * s)};stroke-linecap:round"/>`;
    q += `<path d="M${f(x + 3 * s)} ${f(y - 118 * s)}l${f(-18 * s)} ${f(5 * s)}l${f(18 * s)} ${f(5 * s)}Z" style="fill:var(--sim-series-6);stroke:${shade('var(--sim-series-6)', 60)};stroke-width:1.2"/>`;
    return q + '</g>';
  }

  animate() {
    const L = this.live, G = this.G;
    if (!L || !G) return;
    keep(L, { run: RUN });
    const { W, H, p, SY, surf, thermo } = G, t = L.t, w = this._w, b1 = this.stepIndex === 1, z = p ? 21 : 24;
    // the boat drifts a little with the dragged layer once the wind blows (time-based, settles after 6 s)
    const dx = w ? (p ? 34 : 56) * easeOut(Math.min(1, t / 6)) : 0;
    L.shape('boat', 'g', { html: this._boat(G.boat.x + dx, G.boat.y, G.boat.s, w ? 1 : 0) });
    let tags = '';
    if (w) {
      const a = grow(t, 0, 0.8);
      // pale wind arrows: one lane in the sky, one low over the water that passes either side of the sail
      // wind lanes inside the stage: one high lane right of the cloud (b0) or right of the globe (b1), one low over
      // the water passing either side of the sail; every head ends well inside the right edge
      const bx = G.boat.x, sc = G.boat.s, ys = p ? 34 : 30, yw = surf - (p ? 26 : 30), xr = W - (p ? 34 : 40);
      const lanes = b1
        ? [[[p ? 186 : 250, ys], [W - (p ? 34 : 150), ys]], null, p ? null : [[bx + 76 * sc + 26, yw], [xr, yw]]]
        : [[[p ? 120 : 160, ys], [xr, ys]], [[14, yw], [bx - 70 * sc, yw]], [[bx + 76 * sc + 26, yw], [xr, yw]]];
      lanes.forEach((pts, i) => {
        if (!pts) return;   // the globe sits there on b1
        airArrow(L, `wind${i}`, pts, 'cool', { size: p ? 0.8 : 0.95, speed: 70, gap: p ? 110 : 140, narr: 'wind' });
        const g = L.get(`wind${i}:g`); if (g) L.attrs(g, { style: `opacity:${f(0.62 * a)}` });
      });
      // only the thin top layer is dragged along; it starts slowly and builds up
      const k = grow(t, 0.5, 1.2);
      const x0 = b1 ? G.glb.cx + G.glb.r + (p ? 14 : 18) : 8;
      current(L, 'top', [[x0, surf + 22], [W - (p ? 40 : 46), surf + 22]], 'warm', { w: p ? 11 : 13, speed: 18 + 30 * k, alpha: k, narr: 'flow' });
      if (b1) {
        // the moving winds on the globe ride on the lanes painted in _globe
        if (this.GL) for (const Wd of WINDS) for (const h of [1, -1]) {
          const pts = this._lane(Wd, h);
          if (pts.length > 2) airArrow(L, `gw${Wd.narr}${h}`, pts, Wd.kind, { track: false, gap: 40, speed: 26, size: p ? 0.34 : 0.4, narr: Wd.narr });
        }
        const gc = G.glb;
        tags += tag(p ? 14 : gc.cx, p ? 34 : 34, p ? ['pressure', 'belts'] : 'pressure belts', { size: z, align: p ? 'left' : undefined, narr: 'band' });
        tags += tag(gc.cx, gc.cy + gc.r + (p ? 36 : 34), 'winds', { size: z, tone: COL.cool, narr: 'winds' });
        tags += tag(W - 14, surf + (p ? 64 : 64), p ? ['surface', 'currents'] : 'surface currents', { size: z, align: 'right', tone: COL.warm, narr: 'flow' });
      } else {
        tags += tag(W - 14, surf + (p ? 64 : 66), ['thin top layer', 'dragged along'], { size: z, align: 'right', tone: COL.warm, narr: 'flow' });
        tags += tag(W * 0.5, thermo + (H - thermo) * 0.55, p ? ['deep water is', 'not dragged along'] : 'deep water is not dragged along', { size: z, narr: 'deep' });
      }
    } else tags += tag(W * 0.5, thermo + (H - thermo) * 0.55, 'calm sea', { size: z, narr: 'deep' });
    L.shape('tags', 'g', { html: tags });
  }
}
