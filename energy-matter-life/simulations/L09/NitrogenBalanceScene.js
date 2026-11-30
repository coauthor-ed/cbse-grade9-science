// NitrogenBalanceScene - blk-l09-s05, 3 beats (wave 4 rebuild on the cast). A field over a slice of soil. The five
// steps run as lanes of moving pills: fixers (moong nodules) take N2 from the air to ammonia, decomposers (litter and
// mushrooms) return ammonia, nitrifiers turn ammonia into nitrate, the wheat takes nitrate up, denitrifiers send N2
// back to the air. Level bars for three stores (air, the soil's ammonia and nitrate, living things) show only rise and fall. The brown
// goat (Fig 13.15) stands healthy in the field.
//   step 0 all five steps working: every lane moves, the bars wobble round the mark; tag "about as fast in as out"
//   step 1 one step stopped (rest: Decomposers); buttons Decomposers / Nitrifiers / Fixers pick another. The stopped
//          lane goes grey and still, the bars move to the outcome over 1.6 s, dead matter piles up, the wheat thins
//   step 2 rain washes nitrate off the field down the slope into a lake (runOff + NO3- pills), out of reach of the crop
// What-if (thinking contract): params decomposers, nitrifiers, fixers (1 | 0); static outcome(params) is pure and
// returns the block's option ids; applyWorldParams sets the stopped step; worldValues() adds the params.
import { SvgScene, shade, glossOf, tone } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, cloud, tag, bacterium, tokenRun, runOff, rainFall, BACT_TONES, clamp01, easeOut } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const STEPS = ['decomposers', 'nitrifiers', 'fixers'];
const BTN = { decomposers: 'Decomposers', nitrifiers: 'Nitrifiers', fixers: 'Fixers' };
const BTN_TONE = { decomposers: tone(4), nitrifiers: tone(7), fixers: tone(3) };
const LEVEL = { piles: 0.88, same: 0.5, steady: 0.5, healthy: 0.5, falls: 0.2, thin: 0.24 };
// three stores (storyboard): air N2, the soil (its ammonia and its nitrate, one band), living things. Dead matter is
// shown in the field (the pile), not as a bar.
// The soil is ONE bar: one rimmed track holding two thin fills (ammonia above, nitrate below) under one label whose
// two words carry the fill colours. Each entry: [store key, colour]; cells[i] holds its track box.
const BARS = [['air', tone(6)], ['ammonia', tone(5)], ['nitrate', tone(3)], ['plants', tone(2)]];
const word = (t, col) => `<tspan style="fill:${shade(col, 72)}">${t}</tspan>`;
// one short result tag per stopped step, in the sky slot (decomposers keep their own pile tag)
const RESULT = { nitrifiers: ['ammonia piles up,', 'nitrate falls'], fixers: ['less ammonia', 'comes in'] };
const RIM = 'color-mix(in oklab, var(--sim-label) 28%, transparent)';

const CSS = Cast.CAST_CSS + `
.nb-btn { box-sizing: border-box; position: absolute; transform: translate(-50%, -50%); padding: 2px 2px; white-space: nowrap; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font-weight: 700; font-family: var(--sim-font-display, var(--sim-font)); color: var(--sim-label); text-align: center;
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--nb-tone); border-radius: 16px;
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--nb-tone) 60%, black); }
.nb-btn[aria-pressed="true"] { background: color-mix(in oklab, var(--nb-tone) 26%, var(--sim-bg-surface)); }
.nb-btn:active { transform: translate(-50%, calc(-50% + 3px)); }
.nb-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

/** A tag kept inside [x0, x1]: centre clamped by the longest line (0.6 x size a letter). */
function tagIn(x, y, text, size, x0, x1, o = {}) {
  const lines = Array.isArray(text) ? text : [text], w = Math.max(...lines.map((l) => l.length)) * size * 0.6 + 28;
  return tag(Math.min(x1 - w / 2, Math.max(x0 + w / 2, x)), y, text, { size, ...o });
}

export class NitrogenBalanceScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 348;
  static PORTRAIT_HEIGHT = 374;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static CONTROLS = [];
  static WORLDS = {
    working: { label: { en: 'All five steps working' }, params: { decomposers: 1, nitrifiers: 1, fixers: 1 } },
    noDecomposers: { label: { en: 'Decomposers stopped' }, params: { decomposers: 0, nitrifiers: 1, fixers: 1 } },
    noNitrifiers: { label: { en: 'Nitrifiers stopped' }, params: { decomposers: 1, nitrifiers: 0, fixers: 1 } },
    noFixers: { label: { en: 'Fixers stopped' }, params: { decomposers: 1, nitrifiers: 1, fixers: 0 } },
  };
  /** Pure: what each store does when a step stops (the block's option ids). */
  static outcome({ decomposers = 1, nitrifiers = 1, fixers = 1 } = {}) {
    const dead = decomposers ? 'same' : 'piles';
    const amm = !nitrifiers ? 'piles' : (!decomposers || !fixers) ? 'falls' : 'steady';
    const nit = (!nitrifiers || !decomposers || !fixers) ? 'falls' : 'steady';
    return { deadMatter: dead, ammonia: amm, nitrate: nit, plants: nit === 'falls' ? 'thin' : 'healthy' };
  }
  static ARIA_LABEL = 'A wheat field with a brown goat, over a slice of soil. Five steps move nitrogen round: bacteria in moong root nodules fix nitrogen gas into ammonia, decomposers return ammonia from dead matter, nitrifying bacteria turn ammonia into nitrate, the wheat takes nitrate up, and denitrifying bacteria send nitrogen gas back to the air. Level bars for ammonia, nitrate, plants and dead matter stay steady when all five work. Buttons stop the decomposers, the nitrifiers or the fixers: with the decomposers stopped, dead matter piles up, ammonia and nitrate fall and the wheat grows thin. Rain washes nitrate off the field into a lake, out of reach of the crop.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? [316, 374, 300][this.stepIndex] ?? 316 : 348; }

  async setup() {
    this._stop = null; this._world = null;
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act]');
      if (!b || !this.root.contains(b) || !STEPS.includes(b.dataset.act)) return;
      this._stop = b.dataset.act; this._world = null;
      this.clockReset?.(); this.repaint(); this.play(RUN);
    };
    this.root.addEventListener('click', this._onClick);
    this.repaint(); this.play(RUN);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); this.sprites?.remove(); super.destroy(); }
  repaint() { super.repaint(); this.sprites?.paint((ctx, c) => this._life(ctx, c)); }
  applyWorldParams(p = {}) {
    this._world = { decomposers: p.decomposers ?? 1, nitrifiers: p.nitrifiers ?? 1, fixers: p.fixers ?? 1 };
    this._stop = STEPS.find((k) => this._world[k] === 0) ?? null;
    this.clockReset?.(); this.repaint(); this.play(RUN);
  }
  params() {
    const s = this.stopped();
    return { decomposers: s === 'decomposers' ? 0 : 1, nitrifiers: s === 'nitrifiers' ? 0 : 1, fixers: s === 'fixers' ? 0 : 1 };
  }
  worldValues() { return { ...super.worldValues(), ...this.params() }; }
  /** The stopped step: a button or a world on steps 0-1; Decomposers at rest on step 1; none on step 2. */
  stopped() {
    if (this.stepIndex === 2) return null;
    if (this._stop) return this._stop;
    return this.stepIndex === 1 && !this._world ? 'decomposers' : null;
  }
  onBeatChange(beat, count) {
    this._stop = this._world ? (STEPS.find((k) => this._world[k] === 0) ?? null) : null;
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN); }
  busy() { return false; }

  /** Field box, points and sizes for this width (portrait: field on top, bars and buttons below). */
  _lay(st) {
    const { W, H, portrait: p } = st;
    const F = p ? { w: W, gy: 96, bot: 192 } : { w: 362, gy: 150, bot: H };
    const pt = (u, v) => [r1(u * F.w), r1(v >= 0 ? F.gy + v * (F.bot - F.gy) : F.gy + v * F.gy)];
    // three stores: portrait Air | Living things on one row, the soil bar (full width) on the next; landscape a column
    const cw = r1((W - 44) / 2), bw = r1((W - 44) / 3), lw = W - 406;
    const cells = p
      ? [{ x: 14, y: 222, w: cw, h: 18 }, { x: 14, y: 279, w: W - 28, h: 10 }, { x: 14, y: 291, w: W - 28, h: 10 }, { x: 30 + cw, y: 222, w: cw, h: 18 }]
      : [{ x: 382, y: 36, w: lw, h: 18 }, { x: 382, y: 114, w: lw, h: 10 }, { x: 382, y: 128, w: lw, h: 10 }, { x: 382, y: 178, w: lw, h: 18 }];
    const soilBox = p ? { x: 14, y: 274, w: W - 28, h: 30 } : { x: 382, y: 108, w: lw, h: 34 };
    const labels = p
      ? [[14, 214, 'Air'], [30 + cw, 214, 'Living things'], [14, 266, `Soil: ${word('ammonia', BARS[1][1])} and ${word('nitrate', BARS[2][1])}`]]
      : [[382, 28, 'Air'], [382, 82, `Soil: ${word('ammonia', BARS[1][1])}`], [382, 102, `and ${word('nitrate', BARS[2][1])}`], [382, 170, 'Living things']];
    const soil = p ? { x: 6, y: 246, w: W - 12, h: 64 } : { x: 374, y: 62, w: W - 390, h: 86 };
    const btns = STEPS.map((k, i) => (p ? { k, x: r1(14 + bw / 2 + i * (bw + 8)), y: 344, w: bw, h: 48, fs: 16 } : { k, x: r1(375 + (W - 382) / 2), y: 248 + i * 42, w: Math.min(178, W - 396), h: 38, fs: 20 }));
    return { W, H, p, F, pt, cells, soil, soilBox, labels, btns, fs: p ? 20 : 19, ts: p ? 18 : 21,
      wheatH: p ? 66 : 92, moongH: p ? 46 : 58, goatLen: p ? 70 : 86, mush: p ? 0.55 : 0.7,
      note: p ? [0.36 * W, 28] : [472, 270] };
  }
  /** The five lanes (matter goes first point -> last), each with the step that runs it and the pill it carries. */
  _lanes(L) {
    const { pt, p } = L, nd = this._nod;
    return [
      // starts well inside the field panel so the N2 pill (about 60 wide) never crosses its left edge
      { id: 'fixers', kind: 'N2', pts: [pt(0.17, -0.62), pt(0.15, -0.08), nd ? [nd.x, nd.y] : pt(0.08, 0.16), pt(0.17, 0.34)] },
      { id: 'decomposers', kind: 'NH3', pts: [pt(0.28, 0.04), pt(0.32, 0.2), pt(0.3, 0.33)] },
      { id: 'nitrifiers', kind: 'NH3', pts: [pt(0.4, 0.6), pt(0.5, 0.74), pt(0.57, 0.76)] },
      { id: 'plants', kind: 'NO3-', pts: [pt(p ? 0.8 : 0.74, 0.78), pt(p ? 0.9 : 0.83, 0.56), pt(p ? 0.9 : 0.84, 0.08)] },
      { id: 'denitrifiers', kind: 'N2', pts: [pt(0.63, 0.6), pt(0.68, 0.32), pt(0.69, -0.05), pt(0.69, -0.3)] },
    ];
  }

  paint(st) {
    const L = this._lay(st), { W, H, p, F, pt } = L, step = this.stepIndex;
    this.L = L;
    if (step === 2) return this._rain(L);
    const stop = this.stopped(), dim = (k) => (stop === k ? 0.4 : 1);
    let s = `<defs><clipPath id="nb-fc"><rect x="0" y="0" width="${F.w}" height="${F.bot}" rx="14"/></clipPath></defs><g clip-path="url(#nb-fc)">`
      + sky({ W: F.w, horizon: F.gy + 4, id: 'nb', stars: true }) + Cast.soilBox(0, F.gy, F.w, F.bot - F.gy, { id: 'nb-soil', roots: false });
    const at = {};
    const mo = Cast.moong(r1(0.09 * F.w), F.gy, L.moongH, { nodules: 4, nodSize: 1.3, at, id: 'nb-moong' });
    this._nod = at.nodules?.[0] ?? null;
    s += `<g data-narr="fixers" style="opacity:${dim('fixers')}">${mo}</g>`;
    s += `<g data-narr="dead">${Cast.leafLitter(r1(0.21 * F.w), F.gy - 2, r1(0.12 * F.w))}</g>`;
    s += `<g data-narr="decomposers" style="opacity:${dim('decomposers')}">${Cast.mushrooms(r1(0.37 * F.w), F.gy, L.mush)}</g>`;
    // the stores the lanes join, and the bacteria that run two of the steps (no faces)
    const [bx, by] = pt(0.42, 0.9), [dx, dy] = pt(0.78, 0.26);
    s += `<g style="opacity:${dim('nitrifiers')}">${bacterium(bx - 22, by, { kind: 'curved', len: 38, angle: -12, tone: BACT_TONES[2] })}${bacterium(bx + 22, by - 4, { kind: 'curved', len: 38, angle: 20, tone: BACT_TONES[2] })}</g>`;
    s += bacterium(dx, dy, { kind: 'chain', len: p ? 48 : 56, angle: 70, tone: BACT_TONES[3] });
    s += `</g><rect x="1.5" y="1.5" width="${F.w - 3}" height="${F.bot - 3}" rx="14" style="fill:none;stroke:${RIM};stroke-width:3"/>`;
    // the level bars: a track each with its name; the fill and the balance mark move on the live layer
    if (!p) s += `<rect x="368" y="2" width="${W - 370}" height="${H - 4}" rx="16" style="fill:var(--sim-bg-surface);stroke:${RIM};stroke-width:3"/>`;
    let bars = `<rect x="${L.soil.x}" y="${L.soil.y}" width="${L.soil.w}" height="${L.soil.h}" rx="12" style="fill:${Cast.LAND.soil};opacity:0.22"/>`;
    for (const [x, y, t] of L.labels) bars += `<text x="${x}" y="${y}" style="font:700 ${L.fs}px var(--sim-font-display, var(--sim-font));fill:var(--sim-label)">${t}</text>`;
    const sb = L.soilBox;
    bars += `<rect x="${sb.x}" y="${sb.y}" width="${sb.w}" height="${sb.h}" rx="12" style="fill:var(--sim-bg-deep);stroke:${RIM};stroke-width:2.5"/>`;
    [0, 3].forEach((i) => { const c = L.cells[i]; bars += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="9" style="fill:var(--sim-bg-deep);stroke:${RIM};stroke-width:2"/>`; });
    s += `<g data-narr="bars">${bars}</g>`;
    let over = '';
    if (step === 0) s += tagIn(L.note[0], L.note[1], ['about as fast', 'in as out'], L.ts, p ? 0 : 372, p ? 0.62 * W : W, { narr: 'balance' });
    if (step === 1) {
      for (const b of L.btns) over += `<button type="button" class="tap btn nb-btn" data-act="${b.k}" aria-pressed="${stop === b.k}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;font-size:${b.fs}px;--nb-tone:${BTN_TONE[b.k]}">${BTN[b.k]}</button>`;
      if (stop === 'decomposers') s += tagIn(0.36 * F.w, p ? 28 : F.gy - 80, ['dead matter', 'piles up'], L.ts, 0, 0.6 * F.w, { narr: 'dead' });
      if (RESULT[stop]) s += tagIn(0.36 * F.w, p ? 28 : F.gy - 80, RESULT[stop], L.ts, 0, 0.6 * F.w, { narr: 'dead' });
      if (stop) s += tagIn(0.86 * F.w, p ? 28 : 30, ['wheat', 'grows thin'], L.ts, 0.6 * F.w, F.w, { narr: 'plants' });
    }
    this._goat = { x: 0.54 * F.w, y: F.gy + 2, len: L.goatLen, facing: 1 };
    this.sprites?.dim(false); // the goat stays in full colour, healthy, in every beat
    return { svg: s, over, floor: H };
  }

  /** Step 2: a field on a slope, rain, run off into a lake. */
  _rain(L) {
    const { W, H, p } = L, top = p ? 150 : 156;
    const S = Cast.section({ x: -10, y: top, w: W + 20, h: H - top, id: 'nb-sec', sea: false, mountain: 0, lake: false, trees: 1, slope: 1, groundwater: 0 });
    const gA = (x) => S.groundAt(x), rx = p ? 62 : 78, lx = W - rx - 8, ly = gA(lx) + 12, ry = p ? 18 : 22;
    let s = sky({ W, horizon: H, id: 'nb2', stars: true }) + S.svg;
    // the lake: deep water with a shade side, a lit band and a rim, ripples
    s += `<g data-narr="lake"><ellipse cx="${r1(lx)}" cy="${r1(ly + 3)}" rx="${rx + 4}" ry="${ry + 4}" style="fill:${shade(COL.sea, 62)}"/>`
      + `<ellipse cx="${r1(lx)}" cy="${r1(ly)}" rx="${rx}" ry="${ry}" style="fill:${COL.sea};stroke:${shade(COL.sea, 70)};stroke-width:3"/>`
      + `<ellipse cx="${r1(lx - rx * 0.2)}" cy="${r1(ly - ry * 0.3)}" rx="${r1(rx * 0.62)}" ry="${r1(ry * 0.42)}" style="fill:${COL.seaLit};opacity:0.7"/>`
      + `<path d="M${r1(lx - rx * 0.5)} ${r1(ly + ry * 0.35)}q${r1(rx * 0.12)} -5 ${r1(rx * 0.24)} 0q${r1(rx * 0.12)} 5 ${r1(rx * 0.24)} 0" style="fill:none;stroke:${glossOf(COL.sea, 50)};stroke-width:2.5;stroke-linecap:round"/></g>`;
    for (const u of [0.05, 0.09, 0.13, 0.17, 0.21, 0.25]) s += Cast.wheat(r1(u * W), gA(u * W) + 2, p ? 84 : 104, { ripe: 0.9 });
    s += cloud(r1(W * 0.42), p ? 92 : 74, p ? 0.6 : 0.7, { kind: 'cumulus' });
    s += tagIn(lx, ly + ry + 34, 'to a lake', L.ts, 0, W, { narr: 'leach' });
    s += tagIn(p ? W - 80 : lx - 10, ly - ry - (p ? 100 : 62), ['out of reach', 'of the crop'], L.ts, 0, W, { narr: 'leach' });
    this._run = { pts: [0.08, 0.3, 0.52, 0.72].map((u) => [r1(u * W), r1(gA(u * W) - 4)]).concat([[r1(lx - rx * 0.55), r1(ly - 2)]]),
      rain: { x: W * 0.3, y: p ? 96 : 78, w: W * 0.26, h: gA(W * 0.43) - (p ? 100 : 82) } };
    this._goat = null;
    this.sprites?.dim(true);
    return { svg: s, over: '', floor: H };
  }

  _life(ctx, c) {
    const g = this._goat;
    if (g) Cast.goat(ctx, c, { x: g.x, y: g.y }, 'brown', { len: g.len, facing: g.facing ?? -1, pose: 'stand' });
  }

  animate(st, t) {
    const Lv = this.live, L = this.L ?? this._lay(st), step = this.stepIndex;
    if (step === 2) {
      const R = this._run;
      if (!R) return;
      rainFall(Lv, 'rain', R.rain, { n: 12, narr: 'rain' });
      runOff(Lv, 'wash', R.pts, { strength: 0.6, narr: 'leach' });
      tokenRun(Lv, 'no3', R.pts.map(([x, y]) => [x, y - 18]), 'NO3-', L.p ? 2 : 3, { period: 5, focus: true, W: L.W, narr: 'leach' });
      return;
    }
    const stop = this.stopped(), F = L.F, u = easeOut(clamp01((t - 0.3) / 1.6));
    // the five lanes: a stopped step is a still grey lane, the others carry their pills
    this._lanes(L).forEach((ln, i) => {
      if (ln.id === stop) {
        const d = 'M' + ln.pts.map(([x, y]) => `${x} ${y}`).join('L');
        Lv.attrs(Lv.shape(`stop-${ln.id}`, 'path'), { d, style: `fill:none;stroke:var(--sim-label);stroke-width:14;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:2 22;opacity:0.35` });
        return;
      }
      tokenRun(Lv, ln.id, ln.pts, ln.kind, 1, { period: 4.4, delay: -0.6 - i * 0.85, focus: step === 0 ? true : false, alpha: step === 0 ? 1 : 0.5, W: F.w, narr: step === 0 ? 'balance' : 'steps' });
    });
    // dead matter piles up when nothing breaks it down
    if (stop === 'decomposers') {
      const k = Math.round(u * 4);
      let h = '';
      for (let j = 0; j < k; j++) h += Cast.leafLitter(r1(0.19 * F.w + j * 3), F.gy - 6 - j * 6, r1(0.16 * F.w - j * 6));
      const g = Lv.shape('pile', 'g', { html: h });
      Lv.attrs(g, { 'data-narr': 'dead' });
    }
    // the wheat: five stalks; with less nitrate they grow thin (shorter, two drop away)
    const thin = stop ? u : 0, q = Math.round(thin * 10) / 10;
    let wh = '';
    [0.78, 0.82, 0.86, 0.9, 0.94].forEach((x, j) => {
      const a = j % 2 ? 1 - q : 1;
      if (a > 0.05) wh += `<g style="opacity:${r1(a)}">${Cast.wheat(r1(x * F.w), F.gy + 2, r1(L.wheatH * (1 - 0.38 * q) * (j % 2 ? 0.9 : 1)), { ripe: 0.9 - 0.4 * q })}</g>`;
    });
    Lv.attrs(Lv.shape('wheat', 'g', { html: wh }), { 'data-narr': 'plants' });
    // the bars: steady with a small wobble, or moving to the outcome of the stopped step
    const out = { ...NitrogenBalanceScene.outcome(this.params()), air: 'steady' }; // the air is a huge store: steady
    const gb = Lv.shape('bars', 'g');
    Lv.attrs(gb, { 'data-narr': 'bars' });
    L.cells.forEach((c, i) => {
      const [key, col] = BARS[i], target = LEVEL[out[key]] ?? 0.5, h = c.h, thin = h < 14;
      const lv = stop ? 0.5 + (target - 0.5) * u : 0.5 + 0.035 * Math.sin(t * 2.2 + i * 1.7);
      const x = thin ? c.x + 4 : c.x, cwid = thin ? c.w - 8 : c.w, w = Math.max(h, cwid * lv), y = c.y;
      Lv.attrs(Lv.shape(`bf${i}`, 'rect', { parent: gb }), { x, y, width: r1(w), height: h, rx: h / 2, style: `fill:${col};stroke:${shade(col, 66)};stroke-width:2` });
      Lv.attrs(Lv.shape(`bg${i}`, 'rect', { parent: gb }), { x: x + 5, y: y + 2, width: r1(Math.max(4, w - 10)), height: thin ? 3 : 5, rx: 2, style: `fill:${glossOf(col, 45)};opacity:0.75` });
      // one balance mark per bar (the soil bar's mark runs across its whole box)
      if (i === 2) return;
      const sb = L.soilBox, y0 = i === 1 ? sb.y - 4 : y - 5, y1 = i === 1 ? sb.y + sb.h + 4 : y + h + 5;
      Lv.attrs(Lv.shape(`bm${i}`, 'path', { parent: gb }), { d: `M${r1(c.x + c.w / 2)} ${y0}V${y1}`, style: 'fill:none;stroke:var(--sim-label);stroke-width:3;stroke-dasharray:4 3;opacity:0.7' });
    });
  }
}
