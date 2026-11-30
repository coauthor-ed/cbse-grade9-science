// CarbonFastCycleScene - blk-l08-s05. The Fig 13.13 picture (CarbonPicture). Beat 0: carbon in the four spheres.
// Beat 1: photosynthesis takes CO2 from the air into the tree, respiration gives it back. Beat 2: the goat eats, breathes
// out CO2, and decomposition of the dead log returns CO2 to the air; tap a name to light that arc.
// Worlds (a made-up model): params plants (1 | 0), animals (1 | 0), burning (0 | 1); the air trend rises without plants
// or with extra burning, else it stays steady.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, tag, keep, tokenRun, sunBand, smoke, co2Out } from '../shared/EmlFlow.js';
import { carbonPicture, carbonArcs, burners, airPills, carbonLife, tagSpot } from './CarbonPicture.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const CHIPS = [
  { id: 'photosynthesis', label: 'Photosynthesis', targets: ['photosynthesis'], tone: 3 },
  { id: 'respiration', label: 'Respiration', targets: ['respiration'], tone: 7 },
  { id: 'decomp', label: 'Decomposition', targets: ['decomp'], tone: 8 },
];
const BAL = { plants: 1, animals: 1, burning: 0 };
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
.cf-gauge { font-size: 19px; }
`;

export class CarbonFastCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 350;
  // portrait: the same picture as landscape on a 500-wide design (one chip row; scale about 0.76 at 390)
  static PORTRAIT_WIDTH = 500;
  static PORTRAIT_HEIGHT = 462;
  static CONTROLS = [];
  static ARIA_LABEL = 'The carbon cycle: the air with carbon dioxide above a land with a tree, a white goat, a rotting log, a fire, an oil pump and a factory, the sea with plankton on the left and rock layers with coal, oil and gas below. Carbon dioxide moves from the air into the tree by photosynthesis and back by respiration; the goat eats the plant and breathes out carbon dioxide; decomposition of dead things returns it to the air.';
  static WORLDS = {
    balanced: { label: { en: 'Balanced' }, params: { ...BAL } },
    noPlants: { label: { en: 'No plants' }, params: { plants: 0, animals: 0, burning: 0 } },
    noAnimals: { label: { en: 'No animals' }, params: { plants: 1, animals: 0, burning: 0 } },
    extraBurning: { label: { en: 'Extra burning' }, params: { plants: 1, animals: 1, burning: 1 } },
  };
  /** Pure: a made-up model of the CO2 in the air. */
  static outcome({ plants = 1, burning = 0 } = {}) { return { airTrend: Number(plants) === 0 || Number(burning) === 1 ? 'rises' : 'steady' }; }

  tl = tapLight({ label: 'Arcs of the fast cycle', chips: CHIPS, onChange: () => { this.clockReset?.(); this.play(RUN); this.repaint(); } });
  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 290 : 258; }

  async setup() {
    this._w = { ...BAL };
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
  }
  destroy() { this.sprites?.remove(); this.tl.destroy(); super.destroy(); }
  enter(step) {
    this.tl?.set({ lit: null, disabled: step !== 2 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = step !== 2;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }

  applyWorldParams(p = {}) {
    for (const k of ['plants', 'animals', 'burning']) if (p[k] === 0 || p[k] === 1) this._w[k] = p[k];
    this.clockReset?.(); this.play(RUN);
    this.repaint();
  }
  worldValues() {
    const w = this._w ?? BAL;
    return { ...super.worldValues(), ...w, ...CarbonFastCycleScene.outcome(w) };
  }

  _focus(step, w) {
    const burn = w.burning ? ['factory', 'pump', 'fire', 'combustion', 'smoke', 'co2-out'] : [];
    if (step === 0) return ['sky', 'sun', 'air', 'tree', 'decomp', 'plankton', 'sea', 'seabed', 'grass', 'soil', 'bedrock', 'fossil', 'coal', 'oil', 'gas', 'atmosphere', 'biosphere', 'hydrosphere', 'geosphere'];
    const base = ['sky', 'sun', 'air', 'tree', ...burn];
    if (step === 1) return [...base, 'sunlight', 'absorbed', 'photosynthesis', 'respiration'];
    return [...base, 'decomp', 'decomposers', 'photosynthesis', 'respiration', 'eating', 'grass'];
  }

  paint(st) {
    const W = st.W, H = st.H, p = false, step = this.stepIndex, w = this._w ?? BAL, z = 24;
    const P = carbonPicture(W, H, { id: 'cf', portrait: p, plants: w.plants, burning: w.burning, gy: H * (p ? 0.66 : 0.7), airX: p ? 0.42 : 0.47 });
    const A = this.A = P.A;
    let s = `<defs><clipPath id="cfClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#cfClip)">` + P.svg;
    if (step === 0) {
      // the four spheres, each name beside its part of the picture (two-line where long), never on the crown or the rock
      const c = A.crown, cz = A.fossil.coal;
      s += `<g data-narr="atmosphere">${tag(A.sun.x + A.sun.r + 8, A.sun.y, 'Atmosphere', { size: z, align: 'left' })}</g>`;
      s += `<g data-narr="biosphere">${tag(c.x + c.r + 8, c.y + c.r * 0.3, 'Biosphere', { size: z, align: 'left' })}</g>`;
      s += `<g data-narr="hydrosphere">${tag(4, A.gy - (p ? 30 : 26), ['Hydro-', 'sphere'], { size: z, align: 'left' })}</g>`;
      s += `<g data-narr="geosphere">${p ? tag(W - 4, A.gy - 52, 'Geosphere', { size: 18, align: 'right' }) : tag(W - 4, A.gy - (st.portrait ? 86 : 100), 'Geosphere', { size: z, align: 'right' })}</g>`;
      if (A.H - cz.y - cz.h > 4) s += `<g data-narr="geosphere"><path d="M${Math.round(W - 40)} ${Math.round(A.gy - (p ? 40 : 86))}L${Math.round(cz.x + cz.w)} ${Math.round(cz.y + cz.h * 0.5)}" style="fill:none;stroke:var(--sim-label);stroke-width:2.2;stroke-linecap:round;stroke-dasharray:5 4"/></g>`;
    }
    // the air readout (a made-up model) as a plate in the sky's top right corner (tagSpot 'corner'); on beat 1 the
    // time tag stacks under it, a gap apart, never touching the arcs' tags
    // portrait shows the 500-wide design at about 270 px in the real app: text there is 23+ design px (12 px on screen)
    const trend = CarbonFastCycleScene.outcome(w).airTrend, sp = st.portrait, rz = sp ? 23 : 18;
    const rl = sp ? ['Air CO2:', trend, '(made up)'] : [`Air CO2: ${trend}`, 'made-up model'], rh = Math.round(rz * 1.3 + rz * 1.12 * (rl.length - 1));
    const rs = tagSpot(A, 'corner', { h: rh });
    s += `<g data-narr="air">${tag(rs.x, rs.y, rl, { size: rz, align: 'right', tone: trend === 'rises' ? 'var(--sim-danger, var(--sim-series-6))' : undefined })}</g>`;
    // portrait: Respiration takes the row under the readout (beside its arc ends), the time tag sits low on the right
    this._rh = rh;
    if (step === 1) { const dz = sp ? 23 : 18; s += tag(W - 6, sp ? A.gy - 30 : 6 + rh + 8 + Math.round(dz * 1.48) / 2, 'days to years', { size: dz, align: 'right' }); }
    const fo = this._focus(step, w);
    if (fo) s += Cast.focusCss(fo, 0.45);
    s += '</g>';
    return { svg: s };
  }

  repaint() {
    super.repaint();
    const step = this.stepIndex, w = this._w ?? BAL, lit = this.tl?.lit?.() ?? [];
    this.sprites?.paint((ctx, c) => { if (this.A) carbonLife(ctx, c, this.A, { animals: w.animals }); });
    const goatOn = step <= 1 || (step === 2 && (!lit.length || lit.includes('respiration')));
    this.sprites?.dim(goatOn ? false : true);
  }

  animate(st) {
    const live = this.live, A = this.A;
    if (!live || !A) return;
    keep(live, { run: RUN });
    const W = st.W, p = false, step = this.stepIndex, w = this._w ?? BAL, z = st.portrait ? 23 : 22, ps = st.portrait ? 30 : 26; // ps: pill size (subscript 12 px on screen at 390)
    const rising = CarbonFastCycleScene.outcome(w).airTrend === 'rises';
    const nb = step === 0 ? 2 : 0;
    airPills(live, A, rising ? nb + 3 : nb, { grow: rising ? 0.7 : 0, base: nb, from: step === 0 ? 2 : 0, size: ps });
    const R = carbonArcs(A), lit = this.tl?.lit?.() ?? [], TONE = { photosynthesis: 3, respiration: 7, decomp: 8 };
    const on = (id) => (step !== 2 || !lit.length ? true : lit.includes(id));
    // b2: each arc wears its chip colour, so the chips below read as the key
    const run = (key, pts, kind, n, id) => tokenRun(live, key, pts, kind, n, { narr: id, W, focus: on(id), period: 5, size: ps,
      trackCol: step === 2 && TONE[id] ? `var(--sim-series-${TONE[id]})` : undefined });
    // a tag beside its arc (anchor x, y; align), dimmed with the arc when another chip is lit
    const T = (x, y, text, id, al) => tag(x, y, text, { size: z, align: al, narr: id, alpha: on(id === 'eating' ? 'respiration' : id) ? 1 : 0.35,
      tone: TONE[id] ? `var(--sim-series-${TONE[id]})` : undefined });
    const c = A.crown, h = A.head, tags = [], t = live.t;
    const two = 1, one = 1; // one pill per short arc, so pills never pile (the long burn arc carries two)
    // the goat breathes out: a soft breath puff at its nose (time only), then CO2 up the goat's arc
    const puff = () => { const n = 3, q = []; for (let i = 0; i < n; i++) { const ph = ((t * 0.9 + i / n) % 1 + 1) % 1; q.push(`<circle cx="${Math.round(h.x - 6 + ph * 18)}" cy="${Math.round(h.y - 4 - ph * 30)}" r="${(4 + ph * 7).toFixed(1)}" style="fill:${COL.cloud};stroke:var(--sim-series-7);stroke-width:1.6;opacity:${(0.85 * (1 - ph)).toFixed(2)}"/>`); } live.attrs(live.shape('cf:puff', 'g', { html: `<g data-narr="respiration">${q.join('')}</g>` }), {}); };
    if (step === 1) {
      if (w.plants) {
        sunBand(live, 'sun', [A.sun.x + A.sun.r * 0.6, A.sun.y + A.sun.r * 0.6], [c.x - c.r * 0.55, c.y - c.r * 0.45], { n: 3, w: p ? 22 : 28, glow: false });
        run('ps', R.photo, 'CO2', one, 'photosynthesis');
        const ps = tagSpot(A, 'sea', { h: 46 });
        tags.push(T(ps.x, ps.y, ['Photo-', 'synthesis'], 'photosynthesis', 'left'));
        run('rs', R.resp, 'CO2', two, 'respiration');
      }
      if (w.animals) { puff(); run('rs2', R.resp2, 'CO2', two, 'respiration'); }
      // one Respiration tag for both arcs, in the sky right of the goat, clear of the readout and the time tag
      const rq = st.portrait ? { x: W - 6, y: 6 + (this._rh ?? 80) + 12 + 17, align: 'right' } : tagSpot(A, 'above', { x: A.goat.x + A.goat.len * 0.5 + 8, align: 'left', up: 30 });
      tags.push(T(rq.x, rq.y, 'Respiration', 'respiration', rq.align));
    }
    if (step === 2) {
      if (w.plants) run('ps', R.photo, 'CO2', one, 'photosynthesis');
      if (w.animals) {
        run('eat', R.eat, 'C', 1, 'eating');
        if (on('respiration')) puff();
        run('rs', R.resp2, 'CO2', two, 'respiration');
        tags.push(T(c.x - c.r * 0.2, Math.min(A.gy - 26, c.y + c.r * 1.55), 'eating', 'eating', 'right'));
      } else {
        run('rs', R.resp, 'CO2', two, 'respiration');
      }
      // the chips below name respiration and decomposition in their arc colours (the key), so no sky tags here
      run('dc', R.decomp, 'CO2', two, 'decomp');
    }
    live.attrs(live.shape('cf:tags', 'g', { html: tags.join('') }), {});
    if (w.burning) {
      burners(live, A);
      smoke(live, 'sm', A.chimney.x, A.chimney.y, { strength: 0.7, h: p ? 50 : 36 });
      co2Out(live, 'fo', A.fire.x, A.fire.gy - 40 * A.fire.s * 2, { n: 2, h: 60, size: ps });
      tokenRun(live, 'burn', R.burn, 'CO2', 2, { narr: 'combustion', W, focus: true, period: 4, size: ps });
    }
  }
}
