// NitrogenFixationScene - blk-l09-s04, 3 beats. One soil world seen through round lenses, one view per beat:
// b0 a moong plant with its root nodules; a lens on one nodule shows Rhizobium rods in its cells, a second lens on
//    the soil shows Azotobacter ovals free between the crumbs; N2 pills come down from the air into each lens and
//    NH3 pills leave it (starts from -> makes).
// b1 two lenses in the soil: Nitrosomonas (curved rods) beside the NH3 -> NO2- run, Nitrobacter (short rods) beside
//    the NO2- -> NO3- run; the "starts from" pill is the big one at the start of each run.
// b2 deep wet soil: Pseudomonas chains in a lens; NO3- pills run in, N2 pills rise out of the soil to the air.
// The five name chips show the view where that bacterium works and light it (its partner dims).
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, tag, pill, bacterium, tokenRun, BACT_TONES } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const TONE = {
  rhizobium: BACT_TONES[0], azotobacter: BACT_TONES[1], nitrosomonas: BACT_TONES[2], nitrobacter: BACT_TONES[3],
  // violet: far from Azotobacter's pink (series-4) and from the other three species
  pseudomonas: 'color-mix(in oklab, var(--sim-series-5) 62%, var(--sim-strata-1))',
};
const NAMES = [['Rhizobium', 3, 0], ['Azotobacter', 4, 0], ['Nitrosomonas', 7, 1], ['Nitrobacter', 2, 1], ['Pseudomonas', 5, 2]];
const VIEW = Object.fromEntries(NAMES.map(([n, , v]) => [n.toLowerCase(), v]));
const SETS = [['rhizobium', 'azotobacter'], ['nitrosomonas', 'nitrobacter'], ['pseudomonas']];
const CHIPS = NAMES.map(([n, t]) => ({ id: n, label: n, targets: [n.toLowerCase()], tone: t }));
const r1 = (v) => Math.round(v * 10) / 10;
const RIM = Cast.mixc(Cast.LAND.stone, Cast.LAND.dark, 60);
const WET = 'color-mix(in oklab, var(--sim-series-1) 55%, var(--sim-bg-surface))';
// an italic species name (first line) over a plain second line; width from the plain letters
const nameTag = (x, y, name, line2, size, o = {}) => tag(x, y, [`<tspan style="font-style:italic">${name}</tspan>`, line2],
  { size, w: Math.max(name.length, line2.length) * size * 0.6, tone: o.tone, narr: o.narr, alpha: o.alpha });

/** A round lens on the soil: clipped inner picture, a thick lit rim, a leader to the spot it magnifies. */
function lens(id, x, y, r, inner, o = {}) {
  let s = '';
  if (o.at) {
    const a = Math.atan2(o.at.y - y, o.at.x - x), ex = x + Math.cos(a) * (r + 6), ey = y + Math.sin(a) * (r + 6);
    s += `<path d="M${r1(ex)} ${r1(ey)}L${r1(o.at.x)} ${r1(o.at.y)}" style="fill:none;stroke:${shade(RIM, 60)};stroke-width:5;stroke-linecap:round"/>`
      + `<path d="M${r1(ex)} ${r1(ey)}L${r1(o.at.x)} ${r1(o.at.y)}" style="fill:none;stroke:${glossOf(RIM, 40)};stroke-width:2;stroke-linecap:round"/>`
      + `<circle cx="${r1(o.at.x)}" cy="${r1(o.at.y)}" r="${r1(o.ring ?? 10)}" style="fill:none;stroke:${shade(RIM, 60)};stroke-width:3.5"/>`;
  }
  const bg = o.bg ?? Cast.soilBox(x - r, y - r, 2 * r, 2 * r, { id: `${id}-sb`, roots: false, r: 0 });
  s += `<defs><clipPath id="${id}-clip"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/></clipPath></defs>`
    + `<g clip-path="url(#${id}-clip)">${bg}${inner}</g>`
    + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 5)}" style="fill:none;stroke:${shade(RIM, 58)};stroke-width:15"/>`
    + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 5)}" style="fill:none;stroke:${RIM};stroke-width:9"/>`
    + `<path d="M${r1(x - (r + 5) * 0.97)} ${r1(y - (r + 5) * 0.24)}A${r1(r + 5)} ${r1(r + 5)} 0 0 1 ${r1(x - (r + 5) * 0.24)} ${r1(y - (r + 5) * 0.97)}" style="fill:none;stroke:${glossOf(RIM, 45)};stroke-width:3.5;stroke-linecap:round"/>`
    + `<path d="M${r1(x - r * 0.62)} ${r1(y - r * 0.5)}A${r1(r * 0.8)} ${r1(r * 0.8)} 0 0 1 ${r1(x - r * 0.2)} ${r1(y - r * 0.76)}" style="fill:none;stroke:var(--sim-bg-surface);stroke-width:5;stroke-linecap:round;opacity:0.45"/>`;
  return `<g data-narr="${o.narr ?? id}"${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>${s}</g>`;
}
/** Soil crumbs and air gaps inside a soil lens (seeded, no randomness at draw time). */
function crumbs(x, y, r, n, seed) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + seed, d = r * Math.sqrt((i + 0.5) / n) * 0.92, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, cr = r * (0.09 + 0.05 * ((i * 7 + seed) % 3));
    const c = Cast.mixc(Cast.LAND.soil, Cast.LAND.clay, 40 + 20 * (i % 3));
    s += `<ellipse cx="${r1(cx)}" cy="${r1(cy + 3)}" rx="${r1(cr)}" ry="${r1(cr * 0.78)}" style="fill:${shade(c, 55)}"/>`
      + `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(cr)}" ry="${r1(cr * 0.78)}" style="fill:${c};stroke:${shade(c, 62)};stroke-width:2"/>`
      + `<ellipse cx="${r1(cx - cr * 0.3)}" cy="${r1(cy - cr * 0.3)}" rx="${r1(cr * 0.38)}" ry="${r1(cr * 0.22)}" style="fill:${glossOf(c, 40)};opacity:0.8"/>`;
  }
  return s;
}

export class NitrogenFixationScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [MAP[0]] };
  static WIDTH = 580;
  static HEIGHT = 462;
  static PORTRAIT_HEIGHT = 570;
  static CONTROLS = [];
  static ARIA_LABEL = 'Soil seen through round lenses. Rhizobium lives in the root nodules of a moong plant and Azotobacter lives free in the soil; both change nitrogen gas into ammonia. Nitrosomonas starts from ammonia and makes nitrite; Nitrobacter starts from nitrite and makes nitrate. Pseudomonas in deep wet soil changes nitrate back into nitrogen gas, which rises to the air.';
  tl = tapLight({ label: 'Five bacteria', chips: CHIPS, onChange: () => { this.repaint(); this.play(RUN); } });
  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 370 : 316; }
  async setup() { await super.setup(); this.tl.mount(this.root, this); this.repaint(); this.play(RUN); }
  destroy() { this.tl.destroy(); super.destroy(); }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this.tl?.set?.({ lit: null }); this.play(RUN); }
  busy() { return false; }

  /** Which view (0 fix, 1 nitrify, 2 back to air) and which names are lit. */
  _state() {
    const t = this.tl.any() ? this.tl.lit() : null, view = t ? VIEW[t[0]] : this.stepIndex;
    return { view, lit: t ?? SETS[view] };
  }
  _lay(st, view) {
    const { W, H, portrait: p } = st, gy = p ? 64 : [64, 36, 50][view];
    // laid out on a 380 (portrait) or 580 frame; x values follow the real width
    const k = W / (p ? 380 : 580), fx = (v) => (Array.isArray(v) ? (typeof v[0] === 'number' ? [v[0] * k, ...v.slice(1)] : v.map(fx)) : v);
    const scale = (o) => { for (const key of ['v0', 'v1', 'v2']) o[key] = Object.fromEntries(Object.entries(o[key]).map(([n, v]) => [n, fx(v)])); return o; };
    return scale(p ? {
      W, H, p, gy, ts: 20, ps: 30,
      // a 370 stage so figure + five chips fit one phone view; NH3 runs start clear of the lens rims
      v0: { plant: [54, 46], a: [104, 146, 54], b: [278, 246, 52], ta: [108, 236], tb: [270, 336],
        n2a: [[190, 22], [132, 98]], n2b: [[340, 22], [306, 196]], nha: [[218, 150], [256, 126]], nhb: [[176, 292], [106, 300]] },
      v1: { a: [92, 118, 40], b: [92, 268, 40], ta: [96, 192], tb: [96, 342], pills: [[296, 104], [296, 222], [296, 340]] },
      v2: { a: [150, 196, 74], t: [150, 318], no3: [[336, 350], [222, 240]], n2: [[190, 106], [290, 28]], air: [116, 34] },
    } : {
      W, H, p, gy, ts: 22, ps: 32,
      v0: { plant: [62, 48], a: [166, 168, 72], b: [440, 166, 70], ta: [166, 287], tb: [448, 287],
        n2a: [[246, 24], [190, 108]], n2b: [[372, 24], [428, 110]], nha: [[290, 120], [296, 180]], nhb: [[328, 206], [326, 262]] },
      v1: { a: [160, 176, 64], b: [420, 176, 64], ta: [160, 287], tb: [420, 287], pills: [[62, 78], [290, 78], [518, 78]] },
      v2: { a: [196, 160, 80], t: [196, 286], no3: [[520, 268], [252, 182]], n2: [[220, 110], [330, 18]], air: [470, 34] },

    });
  }

  paint(st) {
    const { view, lit } = this._state(), L = this._lay(st, view), { W, H, gy, ts, ps } = L, on = (n) => lit.includes(n);
    const al = (n) => (on(n) ? 1 : 0.3);
    let s = sky({ W, horizon: gy + 4, id: 'nfx', stars: true }) + Cast.soilBox(0, gy, W, H - gy, { id: 'nfx-soil', roots: false, r: 0 });
    if (view === 2) {
      // deep wet soil: water fills the pores in the lower half
      s += `<defs><linearGradient id="nfx-wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${WET};stop-opacity:0"/><stop offset="0.45" style="stop-color:${WET};stop-opacity:0.34"/><stop offset="1" style="stop-color:${WET};stop-opacity:0.5"/></linearGradient></defs>`
        + `<rect x="0" y="${gy + 30}" width="${W}" height="${H - gy - 30}" style="fill:url(#nfx-wet)"/>`;
    }
    if (view === 0) s += this._fix(L, al);
    if (view === 1) s += this._nitr(L, al, ps, ts);
    if (view === 2) s += this._back(L, ts);
    return { svg: s };
  }

  _fix(L, al) {
    const V = L.v0, [px, ph] = V.plant, at = {};
    let s = Cast.moong(px, L.gy, ph, { nodules: 5, nodSize: 1.6, at, id: 'nfx-moong' });
    const nd = at.nodules?.[2] ?? { x: px, y: L.gy + 20, r: 6 };
    // Rhizobium: the cast nodule lens, its own rods taken out, our rods drawn in the nodule cells
    const [ax, ay, ar] = V.a;
    const nz = Cast.noduleZoom(ax, ay, ar, { id: 'nfx-nz' }).replace(/<g class="ec-land" data-narr="bacteria">[\s\S]*?<\/g><\/g>/, '');
    let rods = '';
    const nx = ax + ar * 0.12, ny = ay + ar * 0.08, nr = ar * 0.62;
    for (let k = 0; k < 9; k++) {
      const ring = k === 0 ? 0 : k < 4 ? 1 : 2, a = k * (ring === 1 ? 2.09 : 1.257) + ring * 0.5, d = ring * nr * 0.36;
      rods += bacterium(nx + Math.cos(a) * d, ny + Math.sin(a) * d, { len: L.p ? 26 : 38, angle: (k * 47) % 180, tone: TONE.rhizobium });
    }
    s += `<g data-narr="rhizobium" style="opacity:${al('rhizobium')}">`
      + `<path d="M${r1(ax - ar * 0.7)} ${r1(ay - ar * 0.72)}L${r1(nd.x)} ${r1(nd.y)}" style="fill:none;stroke:${shade(RIM, 60)};stroke-width:5;stroke-linecap:round"/>`
      + `<circle cx="${r1(nd.x)}" cy="${r1(nd.y)}" r="11" style="fill:none;stroke:${shade(RIM, 60)};stroke-width:3.5"/>`
      + nz + rods + `</g>`;
    // Azotobacter: free ovals between soil crumbs, no root
    const [bx, by, br] = V.b;
    let ov = crumbs(bx, by, br, 9, 1.3);
    for (const [u, v, a] of [[-0.42, -0.36, 20], [0.22, -0.5, -30], [0.5, 0.06, 60], [-0.12, 0.08, -10], [0.12, 0.52, 25], [-0.5, 0.36, 70]]) ov += bacterium(bx + u * br, by + v * br, { kind: 'oval', len: L.p ? 26 : 34, angle: a, tone: TONE.azotobacter, tail: true });
    s += lens('nfx-az', bx, by, br, ov, { narr: 'azotobacter', alpha: al('azotobacter'), at: L.p ? null : { x: bx + br * 0.35, y: L.gy + 14 }, ring: 8 });
    s += nameTag(V.ta[0], V.ta[1], 'Rhizobium', 'in root nodules', L.ts, { tone: TONE.rhizobium, narr: 'rhizobium', alpha: al('rhizobium') });
    s += nameTag(V.tb[0], V.tb[1], 'Azotobacter', 'free in soil', L.ts, { tone: TONE.azotobacter, narr: 'azotobacter', alpha: al('azotobacter') });
    return s;
  }

  _nitr(L, al, ps, ts) {
    const V = L.v1, [A, B, C] = V.pills;
    let s = '';
    const [ax, ay, ar] = V.a, [bx, by, br] = V.b;
    let ia = crumbs(ax, ay, ar, 8, 2.1), ib = crumbs(bx, by, br, 8, 0.7);
    for (const [u, v, a] of [[-0.4, -0.3, 20], [0.2, -0.5, -30], [0.48, 0.1, 50], [-0.1, 0.12, -10], [0.1, 0.52, 25], [-0.5, 0.36, 70]]) {
      ia += bacterium(ax + u * ar, ay + v * ar, { kind: 'curved', len: L.p ? 30 : 50, angle: a, tone: TONE.nitrosomonas });
      ib += bacterium(bx + u * br, by + v * br, { kind: 'rod', len: L.p ? 24 : 38, angle: a + 40, tone: TONE.nitrobacter });
    }
    s += lens('nfx-ns', ax, ay, ar, ia, { narr: 'nitrosomonas', alpha: al('nitrosomonas') });
    s += lens('nfx-nb', bx, by, br, ib, { narr: 'nitrobacter', alpha: al('nitrobacter') });
    // the stores: the "starts from" pill of each run is big; the end pill is the next run's start
    s += pill('NH3', A[0], A[1], { size: ps + 4, narr: 'nitrosomonas', alpha: al('nitrosomonas') });
    s += pill('NO2-', B[0], B[1], { size: ps + 4, alpha: Math.max(al('nitrosomonas'), al('nitrobacter')), narr: 'nitrobacter' });
    s += pill('NO3-', C[0], C[1], { size: ps - 2, narr: 'nitrobacter', alpha: al('nitrobacter') });
    s += nameTag(V.ta[0], V.ta[1], 'Nitrosomonas', 'from ammonia', ts, { tone: TONE.nitrosomonas, narr: 'nitrosomonas', alpha: al('nitrosomonas') });
    s += nameTag(V.tb[0], V.tb[1], 'Nitrobacter', 'from nitrite', ts, { tone: TONE.nitrobacter, narr: 'nitrobacter', alpha: al('nitrobacter') });
    return s;
  }

  _back(L, ts) {
    const V = L.v2, [x, y, r] = V.a;
    let inner = crumbs(x, y, r, 8, 0.4) + `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" style="fill:${WET};opacity:0.32"/>`;
    for (const [u, v, a] of [[-0.42, -0.32, 20], [0.24, -0.46, -25], [0.44, 0.14, 55], [-0.12, 0.1, -10], [0.08, 0.52, 20], [-0.5, 0.38, 65]]) inner += bacterium(x + u * r, y + v * r, { kind: 'chain', len: L.p ? 50 : 64, angle: a, tone: TONE.pseudomonas });
    let s = lens('nfx-ps', x, y, r, inner, { narr: 'pseudomonas' });
    s += nameTag(V.t[0], V.t[1], 'Pseudomonas', 'in wet soil', ts, { tone: TONE.pseudomonas, narr: 'pseudomonas' });
    s += tag(V.air[0], V.air[1], 'back to the air', { size: ts, tone: COL.cool, narr: 'pseudomonas' });
    return s;
  }

  animate(st, t) {
    const Lv = this.live, { view, lit } = this._state(), L = this._lay(st, view), on = (n) => lit.includes(n), W = L.W;
    if (view === 0) {
      const V = L.v0;
      tokenRun(Lv, 'n2a', V.n2a, 'N2', 1, { focus: on('rhizobium'), period: 4.2, W, narr: 'rhizobium' });
      tokenRun(Lv, 'nha', V.nha, 'NH3', 1, { focus: on('rhizobium'), period: 4.2, delay: -0.6, W, narr: 'rhizobium' });
      tokenRun(Lv, 'n2b', V.n2b, 'N2', 1, { focus: on('azotobacter'), period: 4.6, W, narr: 'azotobacter' });
      tokenRun(Lv, 'nhb', V.nhb, 'NH3', 1, { focus: on('azotobacter'), period: 4.6, delay: -2.8, W, narr: 'azotobacter' });
    } else if (view === 1) {
      const [A, B, C] = L.v1.pills, off = L.p ? 30 : 56;
      // portrait: each run is its own lane left of the store column, so a run pill never sits on a store pill
      const run1 = L.p ? [[A[0] - 72, A[1] + 16], [B[0] - 72, B[1] - 16]] : [[A[0] + off, A[1]], [B[0] - off, B[1]]];
      const run2 = L.p ? [[B[0] - 72, B[1] + 16], [C[0] - 72, C[1] - 16]] : [[B[0] + off, B[1]], [C[0] - off + 6, C[1]]];
      tokenRun(Lv, 'nh3', run1, 'NH3', 1, { focus: on('nitrosomonas'), period: 3.6, W, narr: 'nitrosomonas' });
      tokenRun(Lv, 'no2', run2, 'NO2-', 1, { focus: on('nitrobacter'), period: 3.6, delay: -1.8, W, narr: 'nitrobacter' });
    } else {
      const V = L.v2;
      tokenRun(Lv, 'no3', V.no3, 'NO3-', 2, { focus: true, period: 4.4, W, narr: 'pseudomonas' });
      tokenRun(Lv, 'n2up', V.n2, 'N2', 1, { focus: true, period: 4.4, delay: -2.2, W, narr: 'pseudomonas' });
    }
  }
}
