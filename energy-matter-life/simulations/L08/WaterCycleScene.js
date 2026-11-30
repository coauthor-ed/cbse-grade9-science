// WaterCycleScene - blk-l08-s03 (3 beats) and the predict setup of blk-l08-s02. Fig 13.12 from the cast:
// a cross-section with the sea at the left, a snow mountain, a lake, trees, soil layers and ground water.
// Beat 0: sunlight on sea and lake, vapour rises (evaporation, transpiration) and gathers into a cloud.
// Beat 1: rain on the mountain, run off down to the sea, drops sink to the ground water; tap a name.
// Beat 2: run off carries mineral specks to the sea, where plankton live.
// Setup: two field sections, heavy rain on the left, gentle rain on the right, nothing else (no answer).
import { SvgScene, shade } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { deepSea, seaLife } from './SeaLife.js';
import { RUN, COL, sky, cloud, tag, track, sunBand, riseUp, condense, rainFall, seep, stream } from '../shared/EmlFlow.js';
const f1 = (v) => (+v).toFixed(1);

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const SETUP = [[{ idx: 3, dwellMs: null }]];
const CHIPS = [
  { id: 'precipitation', label: 'Precipitation', targets: ['precipitation'], tone: 7 },
  { id: 'run-off', label: 'Run off', targets: ['run-off'], tone: 1 },
  { id: 'infiltration', label: 'Infiltration', targets: ['infiltration'], tone: 3 },
  { id: 'ground-water', label: 'Ground water', targets: ['ground-water', 'groundwater'], tone: 5 },
];
const BASE = ['sky', 'sun'];
const LIT = [
  ['sunlight', 'absorbed', 'sea', 'lake', 'trees', 'evaporation', 'transpiration', 'condensation', 'condense', 'cloud', 'clouds'],
  ['clouds', 'cloud', 'precipitation', 'rain', 'mountain', 'snow', 'run-off', 'infiltration', 'ground-water', 'groundwater', 'soil', 'sea'],
  ['run-off', 'minerals', 'nutrients', 'plankton', 'fish', 'soil', 'bedrock', 'sea', 'seabed'],
];

/** D29n without see-through land: every data-narr group but ids goes grey and faint. */
function dimCss(ids) {
  const not = ids.map((i) => `:not([data-narr="${i}"])`).join('');
  return `<style>svg [data-narr]${not} { filter: grayscale(0.85) contrast(0.6) brightness(1.08); opacity: 0.55; }</style>`;
}
const CSS = Cast.CAST_CSS + `
.svs[data-step="1"] svg [data-narr="groundwater"] { filter: drop-shadow(0 0 6px var(--sim-accent)); }
`;

export class WaterCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 0: SETUP, 1: SETUP, [Number.MAX_SAFE_INTEGER]: SETUP, 3: MAP };
  static ARIA_LABEL = 'A slice of land from the sea to a snow mountain, with a lake, trees, soil layers and ground water: water rises from sea, lake and trees, forms clouds, falls as rain, runs off to the sea and seeps down to the ground water.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 432;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 564;

  tl = tapLight({ label: 'Steps of the water cycle', chips: CHIPS, onChange: () => this.repaint() });
  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 420 : 340; }

  async setup() {
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
    this.repaint();
  }
  destroy() { this.tl.destroy(); super.destroy(); }
  enter() {
    if (!this.tl) return;
    const s = this._step();
    this.tl.set({ lit: null, disabled: s !== 1 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = s !== 1;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }
  _step() { return this.hostRole === 'setup' ? 3 : this.stepIndex; }

  _section(st) {
    const W = st.W, H = st.H, p = st.portrait;
    // strataH keeps the strata thin so the snow mountain is the hero (Fig 13.12); the plain sits D above the bottom
    const h = p ? 360 : 380, k = p ? 0.26 : 0.25, y = H - h * k;
    return Cast.section({ x: p ? -12 : -8, y, w: W + (p ? 24 : 16), h, strataH: k, id: 'wcx', sea: 'left', seaW: p ? 0.3 : undefined,
      lake: !p, mountain: 0.9, snow: 0.6, groundwater: 0.62, seed: 4 });
  }

  /** b0: the cloud forms over the middle; b1: it rains on the mountain side. */
  _cloud(st, S, step) {
    const p = st.portrait, b0 = step === 0;
    const cx = p ? (b0 ? 272 : 250) : (b0 ? 372 : S.peak.x - 83), fy = p ? 104 : (b0 ? 50 : 74), s = p ? 0.6 : (b0 ? 0.7 : 0.75);
    return { cx, fy, s, box: { x: cx - 76 * s, y: fy - 56 * s, w: 152 * s, h: 64 * s } };
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this._step();
    if (step === 3) return { svg: twoFields(W, H, p, 'wcf') };
    const S = this._section(st), C = this._cloud(st, S, step);
    this.S = S; this.C = C;
    const sunAt = { x: p ? 36 : 28, y: p ? 36 : 28, r: p ? 15 : 18 };
    this._sun = sunAt;
    let svg = `<defs><clipPath id="wcClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#wcClip)">`
      + sky({ W, horizon: S.soilTop + 8, sun: step === 0 ? sunAt : undefined, id: 'wcs' })
      + S.svg + deepSea(S, H, 'wcds');
    if (step === 1) svg += cloud(C.cx, C.fy, C.s, { narr: 'clouds' });
    if (step === 2) svg += seaLife(S, H, p);
    // tags: beside the thing they name, never on a flow, a ray band or another tag (boxes checked on full-size shots)
    const sz = p ? 18 : 24, q = (k) => (p ? k.p : k.l), gw = S.groundY;
    if (step === 0) {
      // spread over the stage: evaporation above the sea wisps (right of the sunlight band), transpiration above the
      // tree wisps, condensation and clouds either side of the cloud (portrait: both above / left of it with a leader)
      svg += tag(q({ l: 74, p: 58 }), q({ l: 150, p: 228 }), 'evaporation', { size: sz, narr: 'evaporation', align: 'left' });
      svg += tag(q({ l: 288, p: 296 }), q({ l: 106, p: 186 }), 'transpiration', { size: sz, narr: 'transpiration', align: p ? 'right' : undefined });
      svg += lead(C.box.x - 4, C.fy - 26, C.box.x + 10, C.fy - 22, 'condensation')
        + tag(C.box.x - (p ? 8 : 6), C.fy - 26, 'condensation', { size: sz, narr: 'condensation', align: 'right' });
      svg += p ? tag(C.cx, C.box.y - 26, 'clouds', { size: sz, narr: 'clouds' }) : tag(C.box.x + C.box.w + 6, C.fy - 30, 'clouds', { size: sz, narr: 'clouds', align: 'left' });
    } else if (step === 1) {
      const on = (id) => !this.tl.any() || this.tl.has(id);
      const fx = (x) => S.groundAt(x), xs = this._seepXs(S, p), lastX = xs[xs.length - 1];
      // precipitation: left of the falling rain, just under the cloud
      if (on('precipitation')) svg += tag(C.cx - (p ? 34 : 48), C.fy + (p ? 34 : 44), 'precipitation', { size: sz, narr: 'precipitation', align: 'right' });
      if (on('run-off')) svg += tag(q({ l: 100, p: 60 }), q({ l: 226, p: 300 }), 'run off', { size: sz, narr: 'run-off' });
      // infiltration: right of the last seep drops, in the soil band where nothing else is drawn
      if (on('infiltration')) svg += tag(lastX + (p ? 18 : 22), (fx(lastX) + gw) / 2 + 2, 'infiltration', { size: sz, narr: 'infiltration', align: 'left' });
      // ground water: under the water layer's left end
      if (on('ground-water')) svg += tag(S.seaSurface.x1 + (p ? 4 : 8), gw + (p ? 22 : 24), 'ground water', { size: sz, narr: 'ground-water', align: 'left' });
    } else {
      svg += tag(q({ l: 392, p: 250 }), q({ l: 118, p: 140 }), ['dissolved', 'minerals'], { size: p ? 18 : 26, narr: 'minerals', align: 'right' });
      svg += tag(q({ l: 6, p: 8 }), q({ l: 120, p: 210 }), ['nutrients to', 'the sea'], { size: p ? 18 : 26, narr: 'nutrients', align: 'left' });
    }
    // D29n: what the beat names stays bright
    let lit = LIT[step];
    if (step === 1 && this.tl.any()) lit = [...this.tl.lit(), 'clouds', 'cloud', ...(this.tl.has('precipitation') ? ['mountain', 'snow'] : [])];
    svg += dimCss([...BASE, ...lit]);
    svg += '</g>';
    return { svg };
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const step = this._step(), live = this.live;
    if (!st || !live) return;
    const W = st.W, H = st.H, p = st.portrait;
    if (step === 3) { twoFieldsLive(live, W, H, p); return; }
    const S = this.S, C = this.C;
    if (!S) return;
    const sea = S.seaSurface, lk = S.lake;
    if (step === 0) {
      const s = this._sun, sx = p ? 32 : 40, ex = p ? 72 : 100;
      sunBand(live, 'sb', [s.x + s.r * 0.3, s.y + s.r * 0.9], [sx, sea.y], { n: p ? 3 : 4, w: p ? 24 : 44, speed: 110, glow: 0.4 });
      riseUp(live, 'ev', ex, sea.y - 4, { w: p ? 44 : 70, h: p ? 96 : 78, n: 3, narr: 'evaporation' });
      if (lk) riseUp(live, 'el', lk.x, lk.y - lk.ry, { w: lk.rx * 1.1, h: 26, n: 2, narr: 'evaporation' });
      const tp = S.treeSpots[1] ?? S.treeSpots[0], top = tp.y - (p ? 72 : 88);
      riseUp(live, 'tr', tp.x, top, { w: 30, h: 24, n: 2, narr: 'transpiration' });
      condense(live, 'cd', C.box, { s: C.s, form: 3, narr: 'condensation' });
    } else if (step === 1) {
      const on = (id) => !this.tl.any() || this.tl.has(id);
      const fx = (x) => S.groundAt(x);
      if (on('precipitation')) {
        const rw = p ? 56 : 80, rx = C.cx - rw / 2;
        rainFall(live, 'rn', { x: rx, y: C.fy + 4, w: rw, h: Math.max(60, fx(C.cx) - C.fy - 14) }, { n: 14, narr: 'precipitation' });
      }
      if (on('run-off')) this._runOff(live, S, p);
      if (on('infiltration')) this._seepXs(S, p).forEach((x, i) => seep(live, `sp${i}`, x, fx(x) + 6, S.groundYAt(x), { w: p ? 36 : 40, n: 3, narr: 'infiltration' }));
    } else {
      this._runOff(live, S, p);
      this._specks(live, S, p);
    }
  }

  _seepXs(S, p) { return p ? [S.seepX[0], S.seepX[1]] : [S.seepX[0] - 32, S.seepX[0] + 20, S.seepX[1] + 21]; }

  /** Run off: a thin bright stream along the slope surface, down the plain into the sea (drops and flecks, no mud). */
  _runOff(live, S, p) {
    stream(live, 'ro', this._runPts(S), { w0: p ? 3 : 3.5, w1: p ? 8 : 10, narr: 'run-off' });
  }
  _runPts(S) {
    // down the mountain's lit face (the cast face bends like y ~ u^0.9 between foot and tip), then the plain
    const tip = S.peak, xl = S.landLine[1][0], by = S.soilTop + 6, rl = S.runLine;
    const face = [0.52, 0.36, 0.2, 0.06].map((u) => [xl + (tip.x - xl) * u + 7, by + (tip.y - by) * Math.pow(u, 0.9) + 3]);
    return [...face, [rl[3][0], rl[3][1] - 2], [rl[4][0], rl[4][1] - 1]];
  }

  /** Dissolved minerals: brown and white specks riding the run off from soil and rock down into the sea. */
  _specks(live, S, p) {
    const pts = [...this._runPts(S), [S.seaSurface.x0 + (S.seaSurface.x1 - S.seaSurface.x0) * 0.45, S.seaSurface.y + 30]];
    const tr = track(pts), t = live.t, n = p ? 7 : 9, per = 5.5;
    const g = live.shape('mn:g', 'g');
    g.setAttribute('data-narr', 'minerals');
    for (let i = 0; i < n; i++) {
      const u = ((t / per + i / n) % 1), a = tr.at(u * tr.L), wob = Math.sin(t * 3 + i) * 3;
      const col = i % 2 ? COL.cloud : Cast.LAND.soil;
      const op = Math.min(1, u * 8, (1 - u) * 6);
      live.attrs(live.shape(`mn:${i}`, 'circle', { parent: g }), { cx: (a.x + wob).toFixed(1), cy: (a.y - 6 + wob * 0.5).toFixed(1), r: p ? 5 : 5.5, style: `fill:${col};stroke:${shade(Cast.LAND.soil, 60)};stroke-width:1.8;opacity:${op.toFixed(2)}` });
    }
    live.more();
  }
}

/** A short ink leader from a tag edge (x0, y0) to the thing (x1, y1). */
function lead(x0, y0, x1, y1, narr) {
  return `<path data-narr="${narr}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" style="fill:none;stroke:${COL.ink};stroke-width:2.6;stroke-linecap:round;opacity:0.7"/>`;
}

// ---- the two fields of the predict (same rain: one hour, one week) -----------------------------
function fieldBoxes(W, H, p) {
  const gap = p ? 10 : 16, pw = (W - gap * 3) / 2, y = p ? 186 : 158, h = p ? 204 : 186;
  return [0, 1].map((i) => ({ x: gap + i * (pw + gap), y, w: pw, h }));
}
function twoFields(W, H, p, id) {
  const B = fieldBoxes(W, H, p);
  let s = `<defs><clipPath id="${id}Clip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#${id}Clip)">`
    + sky({ W, horizon: H, id: `${id}s` });
  B.forEach((b, i) => {
    s += `<g><clipPath id="${id}c${i}"><rect x="${b.x.toFixed(1)}" y="0" width="${b.w.toFixed(1)}" height="${H}" rx="12"/></clipPath><g clip-path="url(#${id}c${i})">`
      + Cast.section({ x: b.x - 4, y: b.y, w: b.w + 8, h: b.h, id: `${id}f${i}`, sea: false, mountain: 0, lake: false, trees: 1, slope: 1, groundwater: 0.45, seed: 2 }).svg
      + '</g></g>';
    const cx = b.x + b.w * 0.5, fy = p ? 136 : 96;
    s += i === 0 ? cloud(cx, fy, p ? 0.62 : 0.8, { narr: 'cloud', tone: shade(COL.cloud, 52) }) : cloud(cx, fy, p ? 0.5 : 0.62, { narr: 'cloud' });
    s += tag(cx, p ? 34 : 24, i === 0 ? (p ? ['All in', 'one hour'] : 'All in one hour') : (p ? ['Over', 'one week'] : 'Over one week'), { size: 26, narr: i === 0 ? 'burst' : 'slow' });
  });
  return s + '</g>';
}
function twoFieldsLive(live, W, H, p) {
  const B = fieldBoxes(W, H, p), fy = p ? 136 : 96;
  B.forEach((b, i) => {
    const cw = i === 0 ? (p ? 120 : 160) : (p ? 90 : 120), box = { x: b.x + b.w * 0.5 - cw / 2, y: fy + 2, w: cw, h: b.y - fy + b.h * 0.08 };
    rainFall(live, `rf${i}`, box, i === 0 ? { n: p ? 24 : 30, speed: 420, narr: 'rain' } : { n: p ? 5 : 6, speed: 150, narr: 'rain' });
  });
}
