// NitrogenCycleScene - blk-l09-s02 (predict setup) and blk-l09-s03 (6 beats); q-l09-e01 seeks beats 1-5 (cardBeat).
// Fig 13.15 as a picture: air on top, a field in cross-section with moong (root nodules) at the left, wheat in the
// middle, the brown goat on the grass, decomposers (rotting log, mushrooms, leaf litter, droppings) at the right.
// The book's box loop runs round the picture as one tokenChain: N2 -fixation (right side down)-> ammonia
// -nitrification-> nitrite -> nitrate -denitrification (left side up)-> N2. Each beat lights its own step and dims
// the rest; every frame comes from the beat alone. The goat stays healthy in every beat.
// Setup (predict "Moong before wheat"): two plots, tall green wheat after moong, short pale wheat without; no roots,
// nodules, bacteria or tokens (they are the answer).
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, cloud, tag, formula, pill, track, keep, tokenChain, tokenRun, bacteriaSwarm, lightning, BACT_TONES, COL } from '../shared/EmlFlow.js';

const RUN = 24;
const MAP = [0, 1, 2, 3, 4, 5].map((i) => [{ idx: i, dwellMs: null }]);
const SETUP = 6, SET = [[{ idx: SETUP, dwellMs: null }]];
const DIM = 0.3;
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
// what each beat names (lit); the rest is dimmed
const LIT = [
  { moong: 1, wheat: 1 },
  { moong: 1 },
  {},
  { wheat: 1, goat: 1 },
  { dec: 1 },
  {},
];
// chain segments lit per beat (0 fixation, 1 NH3 -> NO2-, 2 NO2- -> NO3-, 3 denitrification) and the dim level
// segment 4 (N2 along the top lane) starts at the top-left corner: the form changes at the node, as in Fig 13.15
const SEG = [[[], 0.16], [[0], 0.22], [[1, 2], 0.22], [[], 0.2], [[], 0.2], [[3, 4], 0.55]];
// lap time chosen so the rest frame (t = RUN) puts one token mid-side on each side of the box, never at a node tag
const PER = 12.09, NK = 4;
const NOD = Cast.mixc('var(--sim-danger)', Cast.T('elev-peak', 96), 52);

const CSS = Cast.CAST_CSS + `
.nc-part { transition: opacity 0.4s ease; }
`;

export class NitrogenCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 6: MAP, 0: SET, 1: SET, [Number.MAX_SAFE_INTEGER]: SET };
  static WIDTH = 580;
  static HEIGHT = 420;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 420;
  static CONTROLS = [];
  static ARIA_LABEL = 'The nitrogen cycle in a field. Nitrogen gas from the air becomes ammonia in moong root nodules and in the soil, then nitrite, then nitrate. Wheat takes up the nitrate through its roots and a brown goat eats the plants. Decomposers return ammonia to the soil, and denitrifying bacteria return nitrogen gas to the air.';

  css() { return CSS; }
  stageHeight() { return this.stepIndex === SETUP ? 380 : 420; }

  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }
  repaint() { super.repaint(); this.sprites?.paint((ctx, c) => this._life(ctx, c)); }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const T = 56, gy = p ? 204 : 210, Lx = p ? 38 : 44, R = W - (p ? 38 : 44), B = H - 30, TS = p ? 17 : 18; // 17 design px x 0.72 slide scale at 390 = 12.2 px
    const G = { W, H, p, T, gy, Lx, R, B, TS,
      mx: p ? 82 : 120, mh: p ? 74 : 100,
      wx: p ? 160 : 255, wh: p ? 84 : 96,
      gx: p ? 183 : 320, glen: p ? 62 : 88,
      dx: p ? 282 : 456, ds: p ? 0.51 : 0.7,
      lens: p ? { x: 212, y: 314, r: 48 } : { x: 300, y: 318, r: 64 },
      cl: p ? { x: R - 50, y: 104, s: 0.42, b: 0.5 } : { x: R - 70, y: 104, s: 0.55, b: 0.7 },
      n2x: p ? W * 0.3 : W * 0.36 };
    G.am = [R, gy + 62]; G.ni = [R, B]; G.na = [Lx, B];
    const nk = 1.3, h = G.mh;
    G.nod = { x: G.mx + 0.33 * h, y: gy + 0.38 * h, r: h * 0.035 * nk };
    const l = G.lens; G.core = { x: l.x + l.r * 0.12, y: l.y + l.r * 0.08, r: l.r * 0.62 };
    return G;
  }

  paint(st) {
    if (this.stepIndex === SETUP) { this.G = null; return { svg: this._setup(st) }; }
    const G = this._geo(st), { W, H, p, gy, B, Lx, R, TS } = G, s0 = this.stepIndex, lit = LIT[s0] ?? {};
    this.G = G;
    const part = (on, svg) => `<g class="nc-part" style="opacity:${on ? 1 : DIM}">${svg}</g>`;
    let s = `<defs><clipPath id="ncClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#ncClip)">`;
    s += sky({ W, horizon: gy + 6, id: 'nc' });
    if (s0 === 1) s += cloud(G.cl.x, G.cl.y, G.cl.s, { kind: 'cumulus' });
    s += Cast.soilBox(0, gy, W, H - gy, { id: 'ncsoil', roots: false });
    // deep wet soil where Pseudomonas works (beat 5)
    if (s0 === 5) s += `<ellipse cx="${f(Lx + (p ? 90 : 120))}" cy="${f(B - 58)}" rx="${p ? 96 : 130}" ry="44" style="fill:${COL.water};opacity:0.34"/>`
      + `<ellipse cx="${f(Lx + (p ? 80 : 108))}" cy="${f(B - 66)}" rx="${p ? 60 : 84}" ry="22" style="fill:${glossOf(COL.water, 40)};opacity:0.3"/>`;
    for (let i = 0; i < (p ? 6 : 9); i++) s += Cast.grassClump(W * (0.05 + i * (p ? 0.17 : 0.115) + hs(i, 3) * 0.03), gy + 3, 14 + hs(i, 5) * 8);
    // moong with root nodules (left)
    const A = {};
    s += part(lit.moong, Cast.moong(G.mx, gy, G.mh, { nodules: 7, nodSize: 1.3, at: A }));
    // wheat clump with its fibrous roots (middle)
    let wr = '';
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3, ex = G.wx + Math.sin(a) * (p ? 30 : 36), ey = gy + (p ? 34 : 42) * (0.75 + 0.25 * Math.cos(a));
      wr += `M${f(G.wx + (i - 3) * 2)} ${gy}Q${f(G.wx + Math.sin(a) * 10)} ${f(gy + 16)} ${f(ex)} ${f(ey)}`;
    }
    const rootC = Cast.mixc(Cast.LAND.sand, Cast.T('elev-peak'), 60);
    let wh = `<g data-narr="roots"><path d="${wr}" style="fill:none;stroke:${shade(rootC, 60)};stroke-width:4.5;stroke-linecap:round"/><path d="${wr}" style="fill:none;stroke:${rootC};stroke-width:2.4;stroke-linecap:round"/></g>`;
    for (const [dx, k] of [[-16, 0.94], [-6, 1.04], [5, 1], [15, 0.9]]) wh += Cast.wheat(G.wx + dx, gy + 1, G.wh * k, { ripe: 0.15 });
    if (s0 === 4) wh += Cast.leafLitter(G.wx - 40, gy + 2, 70);
    s += part(lit.wheat, wh);
    // decomposers (right): rotting log with fungus, mushrooms, goat droppings
    let dc = Cast.rottingLog(G.dx, gy + 2, G.ds) + Cast.mushrooms(G.dx - 72 * G.ds, gy + 2, G.ds * 1.1);
    const drop = shade(Cast.LAND.bark, 55);
    for (let i = 0; i < 4; i++) {
      const x = G.gx + G.glen * 0.3 + i * 7 - (i > 2 ? 10 : 0), y = gy + 1 - (i > 2 ? 6 : 0);
      dc += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="4.2" ry="3.4" style="fill:${drop};stroke:${shade(drop, 60)};stroke-width:1.2"/><circle cx="${f(x - 1.4)}" cy="${f(y - 1.2)}" r="1.2" style="fill:${glossOf(drop, 40)}"/>`;
    }
    s += part(lit.dec, `<g data-narr="decomposers">${dc}</g>`);
    // magnifier on a moong root nodule (beats 0 and 1): Rhizobium rods are drawn live over a plain nodule face
    if (s0 === 0 || (s0 === 1 && !p)) {
      const l = G.lens, c = G.core, nd = A.nodules?.[3] ?? G.nod;
      s += Cast.noduleZoom(l.x, l.y, l.r, { at: { x: nd.x, y: nd.y }, id: 'ncz' });
      s += `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(c.r)}" style="fill:${NOD};stroke:${shade(NOD, 55)};stroke-width:3"/>`;
      for (let i = 0; i < 5; i++) s += `<circle cx="${f(c.x + Math.cos(i * 1.3) * c.r * 0.5)}" cy="${f(c.y + Math.sin(i * 1.3) * c.r * 0.45)}" r="${f(c.r * 0.34)}" style="fill:none;stroke:${glossOf(NOD, 45)};stroke-width:1.6;opacity:0.7"/>`;
      s += `<ellipse cx="${f(c.x - c.r * 0.38)}" cy="${f(c.y - c.r * 0.5)}" rx="${f(c.r * 0.34)}" ry="${f(c.r * 0.14)}" style="fill:${glossOf(NOD, 30)};opacity:0.7"/>`;
    }
    s += this._tags(G, s0);
    s += '</g>';
    return { svg: s };
  }

  _tags(G, s0) {
    const { W, p, T, gy, Lx, R, B, TS } = G, out = [];
    const tg = (x, y, text, align, o = {}) => out.push(tag(x, y, text, { size: TS, align, ...o }));
    const step = (x, y, text, align) => tg(x, y, text, align, { tone: 'var(--sim-accent)' });
    const words = (t) => t.length * TS * 0.6;
    const node = (k, x, y, align) => {
      if (k === 'n2') { const z = p ? 20 : 18, fm = formula('N2', z); return tg(x, y, 'Atmospheric ' + fm.html, align, { size: Math.max(TS, 17), w: Math.max(TS, 17) * 0.6 * 12 + fm.w }); }
      return tg(x, y, { am: 'Ammonia', ni: 'Nitrite', na: 'Nitrate' }[k], align);
    };
    // each node tag sits beside the START of the segment whose form it names, clear of the lane and its pills
    const AM = [R - 40, G.am[1] + 36], NI = [R - 40, B - 36], NA = [Lx + 40, p ? B - 142 : B - 150];
    const l = G.lens;
    if (s0 === 0 || (s0 === 1 && !p)) {
      tg(l.x - l.r - (p ? 8 : 18), l.y - 14, ['Root', 'nodules'], 'right');
      tg(l.x - l.r - (p ? 8 : 18), l.y + 40, 'Rhizobium', 'right');
    } else if (s0 === 1) tg(G.mx + G.mh * 0.5, gy + 44, 'Rhizobium', 'left');
    if (s0 === 1) {
      node('n2', G.n2x, 24); node('am', AM[0], AM[1], 'right');
      if (p) step(R, 30, ['Nitrogen', 'fixation'], 'right'); else step(R, 24, 'Nitrogen fixation', 'right');
      tg(G.cl.x - (p ? 40 : 52), 92, ['Lightning:', 'a tiny amount'], 'right');
      if (p) tg(R - 40, gy + 150, 'Azotobacter', 'right'); else tg(R - 18, gy + 56, 'Azotobacter', 'right');
    }
    if (s0 === 2) {
      // only the three forms and the step word: the bacteria are drawn beside the change each one makes
      // one tag beside each node, inside the box corner; the step word at the loop centre, clear of all three
      node('am', R - 20, G.am[1] + (p ? 4 : 0), 'right'); node('ni', R - 20, B - 36, 'right'); node('na', Lx + (p ? 40 : 64), B - 36, 'left'); // clear of the dim NO3- lane pill
      step(p ? 180 : 290, gy + (p ? 28 : 34), 'Nitrification');
    }
    if (s0 === 3) {
      node('na', p ? Lx + 60 : NA[0], p ? B - 24 : NA[1], 'left');
      if (p) step(R - 20, gy + 128, 'Assimilation', 'right'); else step(G.wx + 46, gy + 70, 'Assimilation', 'left');
      tg(p ? 200 : G.gx, p ? 88 : 100, 'Goat eats wheat'); // portrait: clear of the dim N2 lane pill on the right edge
    }
    if (s0 === 4) {
      node('am', AM[0], AM[1], 'right');
      if (p) step(Lx + 16, gy + 150, 'Ammonification', 'left'); else step(Lx + 70, gy + 150, 'Ammonification', 'left');
      tg(G.dx - 60 * G.ds - 30, gy + 30, 'Decomposers', 'right');
    }
    if (s0 === 5) {
      node('n2', G.n2x, 24); node('am', p ? R - 20 : AM[0], p ? G.am[1] + 4 : AM[1], 'right'); node('ni', NI[0], NI[1], 'right'); node('na', NA[0], NA[1], 'left');
      step(Lx + 20, 92, 'Denitrification', 'left');
      tg(p ? Lx + 48 : 150, p ? B - 84 : B - 92, 'Pseudomonas', 'left');
      if (p) tg(R, 30, ['Cycle', 'complete'], 'right'); else tg(R, 24, 'Cycle complete', 'right');
    }
    return out.join('');
  }

  _setup(st) {
    const W = st.W, H = st.H, p = st.portrait, pad = 14, gap = 14, pw = (W - 2 * pad - gap) / 2, sy = Math.round(H * 0.62);
    let s = `<defs><clipPath id="ncClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#ncClip)">`;
    s += sky({ W, horizon: sy + 6, id: 'nc' });
    const tall = p ? 150 : 172;
    [[pad, 0.08, 1, 'ncA'], [pad + pw + gap, 0.72, 0.5, 'ncB']].forEach(([x0, ripe, k, id], j) => {
      s += Cast.soilBox(x0, sy, pw, H - sy - pad, { id, roots: false });
      s += `<rect x="${f(x0)}" y="${sy}" width="${f(pw)}" height="${H - sy - pad}" rx="10" style="fill:none;stroke:${shade(Cast.LAND.soil, 55)};stroke-width:3"/>`;
      for (let i = 0; i < 4; i++) s += Cast.grassClump(x0 + pw * (0.1 + i * 0.27), sy + 3, 12 + hs(i, j + 2) * 6);
      const n = p ? 5 : 7;
      for (let i = 0; i < n; i++) s += Cast.wheat(x0 + pw * (0.1 + 0.8 * i / (n - 1)), sy + 1, tall * k * (0.92 + hs(i, j + 7) * 0.14), { ripe });
      if (j === 0) {
        // moong stalks dug in: short straw pieces lying in the soil top
        const straw = Cast.mixc(Cast.LAND.sand, Cast.LAND.bark, 70);
        for (let i = 0; i < 12; i++) {
          const x = x0 + pw * (0.06 + 0.88 * hs(i, 31)), y = sy + 8 + hs(i, 33) * 18, a = (hs(i, 35) - 0.5) * 1.2, L2 = 9 + hs(i, 37) * 8;
          s += `<path d="M${f(x - Math.cos(a) * L2)} ${f(y - Math.sin(a) * L2)}L${f(x + Math.cos(a) * L2)} ${f(y + Math.sin(a) * L2)}" style="stroke:${shade(straw, 62)};stroke-width:5;stroke-linecap:round"/>`
            + `<path d="M${f(x - Math.cos(a) * L2)} ${f(y - Math.sin(a) * L2)}L${f(x + Math.cos(a) * L2)} ${f(y + Math.sin(a) * L2)}" style="stroke:${straw};stroke-width:2.6;stroke-linecap:round"/>`;
        }
      }
      s += tag(x0 + pw / 2, H - pad - 34, j === 0 ? 'After moong' : 'No moong', { size: p ? 16 : 20 });
    });
    s += tag(W / 2, 30, 'Why the difference?', { size: p ? 18 : 22, tone: 'var(--sim-accent)' });
    return s + '</g>';
  }

  _life(ctx, c) {
    const G = this.G;
    if (!G || this.stepIndex === SETUP) return;
    const s0 = this.stepIndex;
    Cast.goat(ctx, c, { x: G.gx, y: G.gy + 2 }, 'brown', { len: G.glen, facing: -1, pose: s0 === 3 ? 'graze' : 'stand' });
    this.sprites.dim(false); // the goat is never dimmed or greyed: the SVG parts round it are dimmed instead
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const s0 = this.stepIndex, t = L.t, { W, p, T, gy, Lx, R, B } = G;
    // the book's box loop: segment k carries the formula it starts from
    const n2 = [G.n2x, T];
    const segs = [
      { points: [n2, [R, T], G.am], formula: 'N2' },
      { points: [G.am, G.ni], formula: 'NH3' },
      { points: [G.ni, G.na], formula: 'NO2-' },
      { points: [G.na, [Lx, T]], formula: 'NO3-' },
      { points: [[Lx, T], n2], formula: 'N2' },
    ];
    const [litSegs, dimA] = SEG[s0] ?? [[], 0.2];
    tokenChain(L, 'ch', segs, { n: NK, period: PER, size: 26, smooth: false, focus: litSegs.length === 1 ? litSegs[0] : (litSegs.length ? null : -1), alpha: dimA, W, run: RUN, headSize: 0.9 });
    for (let i = 0; i < segs.length; i++) {
      const on = litSegs.includes(i), lane = L.get?.(`ch:s${i}t0`);
      L.attrs(L.shape(`ch:s${i}`, 'g'), { style: `opacity:${on ? 1 : dimA};transition:opacity 0.4s` });
      if (lane && on) { lane.style.opacity = '0.45'; lane.style.strokeWidth = '24'; }
    }
    // tokens on a dimmed step are dimmed too (same position rule as tokenChain)
    const Ls = segs.map((sg) => track(sg.points).L), Lt = Ls.reduce((a, b) => a + b, 0);
    for (let j = 0; j < NK; j++) {
      let S = ((((t / PER) + (j + 0.5) / NK) % 1) + 1) % 1 * Lt, i = 0;
      while (i < segs.length - 1 && S > Ls[i]) { S -= Ls[i]; i++; }
      const e = L.get?.(`ch:k${j}`);
      if (e) e.style.opacity = litSegs.includes(i) ? '1' : String(Math.max(dimA, 0.3));
    }
    const l = G.lens, c = G.core;
    if (s0 === 0 || (s0 === 1 && !p)) {
      bacteriaSwarm(L, 'rhiz', { x: c.x - c.r * 0.6, y: c.y - c.r * 0.55, w: c.r * 1.2, h: c.r * 1.1 }, { n: 4, kinds: ['rod'], len: p ? 24 : 30, tone: BACT_TONES[0], tail: false, seed: 3, run: RUN });
    }
    if (s0 === 0) {
      // N2 from the soil air into the nodule; ammonia out of it to the wheat roots
      tokenRun(L, 'n2in', [p ? [l.x + l.r + 60, gy] : [l.x + l.r + 100, gy - 4], [l.x + l.r * 0.8, l.y - l.r * 0.2], [c.x + c.r * 0.35, c.y + c.r * 0.1]], 'N2', 1, { period: 4, focus: true, run: RUN, W }); // one token rests at the path's midpoint (by length): landscape start pushed out so it rests off the lens rim
      tokenRun(L, 'nh3out', [[c.x, c.y - c.r * 0.9], p ? [l.x - 8, l.y - l.r - 34] : [l.x - 30, l.y - l.r - 36], p ? [G.wx - 10, gy + 34] : [G.wx - 33, gy + 40]], 'NH3', 1, { period: 4, focus: true, run: RUN, W }); // rests at the path midpoint = the bend above the lens: clear of the rim, the N2 pill and the Root nodules tag
      // an N2 pill drifts to a moong leaf and glances off unchanged
      const D = p ? 70 : 96, A0 = [G.mx + D, gy - 92], C0 = [G.mx + G.mh * 0.34, gy - G.mh * 0.62], E0 = [G.mx + D, gy - 34];
      const u = ((t / 3.2) % 1 + 1) % 1, k = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5, P0 = u < 0.5 ? A0 : C0, P1 = u < 0.5 ? C0 : E0;
      const x = P0[0] + (P1[0] - P0[0]) * k, y = P0[1] + (P1[1] - P0[1]) * k, al = u > 0.9 ? (1 - u) / 0.1 : u < 0.08 ? u / 0.08 : 1;
      L.attrs(L.shape('bounce', 'g', { html: pill('N2', 0, 0, { size: 26, narr: 'pill-n2' }) }), { transform: `translate(${f(x)} ${f(y)})`, style: `opacity:${f(al)}` });
      const sp = Math.max(0, 1 - Math.abs(u - 0.5) / 0.08);
      L.attrs(L.shape('spark', 'circle'), { cx: f(C0[0] - 6), cy: f(C0[1] + 2), r: f(4 + 8 * sp), style: `fill:none;stroke:${shade(Cast.LAND.stone, 80)};stroke-width:3;opacity:${f(sp * 0.9)}` });
    }
    if (s0 === 1) {
      const cl = G.cl;
      L.attrs(L.shape('bolt0', 'g', { html: lightning(cl.x, cl.y - 6, cl.b, { phase: 0.5 }) }), { style: 'opacity:0.5' });
      L.attrs(L.shape('bolt', 'g', { html: lightning(cl.x, cl.y - 6, cl.b, { phase: ((t + 0.4) / 2.2) % 1 }) }), {});
      bacteriaSwarm(L, 'azo', p ? { x: 104, y: gy + 96, w: 56, h: 34 } : { x: 396, y: gy + 20, w: 70, h: 14 }, { n: 3, kinds: ['oval'], len: p ? 34 : 30, tone: BACT_TONES[1], seed: 5, run: RUN });
    }
    if (s0 === 2) {
      bacteriaSwarm(L, 'nso', p ? { x: 110, y: gy + 88, w: 60, h: 22 } : { x: 300, y: gy + 86, w: 80, h: 24 }, { n: 3, kinds: ['curved'], len: p ? 30 : 32, tone: BACT_TONES[2], seed: 7, run: RUN });
      bacteriaSwarm(L, 'nbt', p ? { x: 190, y: B - 74, w: 36, h: 16 } : { x: 236, y: B - 52, w: 130, h: 20 }, { n: p ? 2 : 3, kinds: ['rod'], len: p ? 28 : 36, tone: BACT_TONES[3], seed: 9, run: RUN });
    }
    if (s0 === 3) {
      // nitrate up the roots into the wheat, then a token from the wheat to the goat
      tokenRun(L, 'assim', [p ? [Lx + 80, B - 52] : [Lx + 90, B - 24], p ? [G.wx - 40, B - 100] : [Lx + 170, B - 56], [G.wx - 4, gy + 44], [G.wx + 2, gy - 34]], 'NO3-', 3, { period: 5, focus: true, run: RUN, W, narr: 'assim' });
      const ear = [G.wx + 10, gy - G.wh * 0.8], mouth = [G.gx - G.glen * 0.5, gy - G.glen * 0.12];
      const tr = track([ear, [(ear[0] + mouth[0]) / 2, gy - G.wh - 6], mouth]);
      const u = ((t / 2.6) % 1 + 1) % 1, q = tr.at(u * tr.L), al = u > 0.85 ? (1 - u) / 0.15 : 1;
      const gr = Cast.mixc(Cast.LAND.leaf, Cast.LAND.grass, 60);
      const eat = L.shape('eat', 'g');
      L.attrs(eat, { 'data-narr': 'assim' });
      L.attrs(L.shape('eat:lane', 'path', { parent: eat }), { d: tr.d, style: `fill:none;stroke:${gr};stroke-width:5;stroke-dasharray:4 9;stroke-linecap:round;opacity:0.6` });
      L.attrs(L.shape('eat:k', 'g', { parent: eat, html: `<circle r="12" style="fill:${gr};stroke:${shade(gr, 55)};stroke-width:3"/><circle cx="-4" cy="-4" r="4" style="fill:${glossOf(gr, 40)}"/>` }), { transform: `translate(${f(q.x)} ${f(q.y)})`, style: `opacity:${f(al)}` });
    }
    if (s0 === 4) {
      bacteriaSwarm(L, 'dec', p ? { x: 150, y: gy + 52, w: 60, h: 34 } : { x: G.dx - 210, y: gy + 56, w: 110, h: 36 }, { n: 3, kinds: ['rod', 'oval', 'rod'], len: p ? 30 : 36, seed: 11, run: RUN });
      // ammonia rises out of the rotting matter and runs into the ammonia node from above-left (clear of its tag)
      tokenRun(L, 'amm', [[G.dx + 4, gy + 30], [R - (p ? 30 : 60), gy + 40], [R - 12, G.am[1] - 4]], 'NH3', 1, { period: 4.5, focus: true, run: RUN, W });
    }
    if (s0 === 5) {
      bacteriaSwarm(L, 'pse', p ? { x: 96, y: B - 58, w: 64, h: 30 } : { x: 110, y: B - 70, w: 150, h: 40 }, { n: 3, kinds: ['chain'], len: p ? 40 : 48, tone: BACT_TONES[0], seed: 13, run: RUN });
    }
  }
}
