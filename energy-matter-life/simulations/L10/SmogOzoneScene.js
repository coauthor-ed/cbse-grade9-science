// SmogOzoneScene - blk-l10-s07 (3 beats) and the perspective pair blk-l10-s07b (3 beats, BEAT_MAPS[3] via steps 10-12).
// s07: one column of air, not to scale: the dark stratosphere with the ozone band and O3 pills at the top, the sky, a
// city street at the bottom (blocks, road, cars, a walker). Chips High up / Street level / Both (a beat presets one).
// High up: UV rays come down and most stop in the band. Street level: cars move, exhaust puffs rise, sunlight falls on
// the street, a smog haze grows and O3 pills appear in it. Both: both O3 groups lit, a dashed line 'Do not mix'.
// s07b (neutral, wide): b0 a growing town at dusk; b1 a coal power station lights the town at night (electricity
// running along the line); b2 by day its smoke, CO2 pills and haze over the same town, solar panels in front.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, keep, grow, sky, sun, tag, pill, ozoneBand, uvRays, smogHaze, sunBand, puffs, smoke, co2Out } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const PAIR = [10, 11, 12].map((i) => [{ idx: i, dwellMs: null }]);
const IDS = ['high', 'street', 'both'];
const CHIPS = [
  { id: 'high', label: 'High up', targets: ['high'], tone: 5 },
  { id: 'street', label: 'Street level', targets: ['street'], tone: 6 },
  { id: 'both', label: 'Both', targets: ['both'], tone: 4 },
];
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
/* the one UV ray that gets through the ozone is weaker: thinner and fainter than the stopped ones */
.sv-stage [data-narr="uv-pass"] { opacity: 0.4; }
.sv-stage [data-narr="uv-pass"] path { stroke-width: 2px !important; }
/* town b1: day and night turn while the station keeps the town lit (night at rest, day half way) */
@keyframes soNight { 0%, 38% { opacity: 1; } 50%, 88% { opacity: 0; } 100% { opacity: 1; } }
@keyframes soDay { 0%, 38% { opacity: 0; } 50%, 88% { opacity: 1; } 100% { opacity: 0; } }
.so-night { animation: soNight 10s linear infinite; }
.so-day { animation: soDay 10s linear infinite; }
@media (prefers-reduced-motion: reduce) { .so-night, .so-day { animation: none; } .so-day { opacity: 0; } }
/* portrait: the three chips on ONE compact row (the kit keeps 44 px tap height; text 14 px on screen) */
.sim-dom-root--portrait .tl-row { flex-wrap: nowrap; gap: 6px; padding: 6px 0 2px; }
.sim-dom-root--portrait .tl-chip { flex: 1 1 auto; min-width: 0; padding: 2px 8px; white-space: nowrap; overflow-wrap: normal;
  font-size: calc(var(--tl-text, 15px) * 0.94); }
`;
const L = Cast.LAND;
const r1 = (v) => Math.round(v * 10) / 10;
const LINE = 'var(--sim-label)';

/** A lattice power pylon at (x, gy), h tall: two legs, cross braces, two cross arms; lit left leg. */
function pylon(x, gy, h) {
  const col = Cast.mixc(L.stone, L.concrete, 60), w0 = h * 0.2, w1 = h * 0.05, top = gy - h;
  const lx = (u) => x - w0 + (w0 - w1) * u, rx = (u) => x + w0 - (w0 - w1) * u, y = (u) => gy - h * u;
  let d = `M${r1(lx(0))} ${r1(gy)}L${r1(x - w1)} ${r1(top)}M${r1(rx(0))} ${r1(gy)}L${r1(x + w1)} ${r1(top)}`;
  for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4; d += `M${r1(lx(a))} ${r1(y(a))}L${r1(rx(b))} ${r1(y(b))}M${r1(rx(a))} ${r1(y(a))}L${r1(lx(b))} ${r1(y(b))}`; }
  const arms = `M${r1(x - h * 0.24)} ${r1(top + h * 0.1)}H${r1(x + h * 0.24)}M${r1(x - h * 0.18)} ${r1(top + h * 0.28)}H${r1(x + h * 0.18)}`;
  return `<g class="ec-land">${Cast.shadow(x, gy, w0 * 2.4)}<path d="${d}${arms}" style="fill:none;stroke:${shade(col, 60)};stroke-width:4;stroke-linecap:round"/>`
    + `<path d="${d}${arms}" style="fill:none;stroke:${col};stroke-width:2.2;stroke-linecap:round"/>`
    + `<path d="M${r1(lx(0) + 1)} ${r1(gy)}L${r1(x - w1 + 1)} ${r1(top)}" style="fill:none;stroke:${glossOf(col, 50)};stroke-width:1.4"/></g>`;
}

export class SmogOzoneScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP };
  static WIDTH = 580;
  static HEIGHT = 396;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 320;
  static CONTROLS = [];
  static ARIA_LABEL = 'A column of air from a city street up to the stratosphere, not to scale. High up, the ozone layer stops most of the harmful ultraviolet rays. At street level, car exhaust reacts with sunlight to make smog and ground level ozone, which is harmful for health. It is the same gas in both places, and the two do not mix. In the second picture, a growing town at dusk, a coal power station lighting the town at night, and its smoke, carbon dioxide and haze over the town by day, with solar panels in front.';

  tl = tapLight({ label: 'Where is the ozone', chips: CHIPS, onChange: (lit) => { this._at = lit?.[0] ?? IDS[this.stepIndex] ?? 'high'; this.clockReset?.(); this.play(RUN); this.repaint(); } });
  css() { return CSS; }
  // portrait column: stage + one compact chip row (about 64 px) stays near 1 x width, so the phone does not shrink it
  stageHeight(st) { return st.portrait ? (this.stepIndex >= 10 ? 320 : 228) : 300; }

  async setup() {
    this._at = 'high';
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
  }
  destroy() { this.sprites?.remove(); this.tl.destroy(); super.destroy(); }
  enter(step) {
    const pair = step >= 10;
    this._at = IDS[step] ?? 'high';
    this.tl?.set({ lit: pair ? null : [this._at], disabled: pair });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = pair;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }

  // s07 and s07b both have 3 beats, so a beat-count map cannot tell them apart: the s07b block starts the scene in the
  // 'town' world (simulation.world: "town"), and its beats then map to steps 10-12.
  static WORLDS = {
    column: { label: { en: 'Air column' }, params: { view: 'column' } },
    town: { label: { en: 'Town' }, params: { view: 'town' } },
  };
  applyWorldParams(p = {}) {
    if (p.view !== 'town' && p.view !== 'column') return;
    this._view = p.view;
    const b = this.stepIndex >= 10 ? this.stepIndex - 10 : this.stepIndex;
    this._go(this._view === 'town' ? 10 + Math.min(2, b) : Math.min(2, b));
  }
  worldValues() { return { ...super.worldValues?.(), view: this._view ?? 'column' }; }
  _go(step) {
    if (this.stepIndex !== step) {
      this.stepIndex = step;
      if (this.root) this.root.dataset.step = String(step);
      this.clockReset?.();
      this.enter(step);
    }
    this.repaint();
  }
  onBeatChange(beat, count) {
    if (this._view === 'town') { this._go(10 + Math.max(0, Math.min(2, Math.trunc(Number.isFinite(beat) ? beat : 0)))); return; }
    super.onBeatChange(beat, count);
  }

  paint(st) {
    return this.stepIndex >= 10 ? this._paintTown(st) : this._paintColumn(st);
  }

  // ---------- s07: the column ----------
  _geoColumn(W, H, p) {
    // portrait (short 228 stage): the band a little higher and the stratosphere line lower, so 'Ozone layer' sits
    // between them, off the band and off the line
    const strat = Math.round(H * 0.36), y0 = Math.round(H * (p ? 0.09 : 0.13)), y1 = Math.round(H * (p ? 0.19 : 0.25));
    const gy = H - 6, road = gy - 22, maxH = H * (p ? 0.26 : 0.3);
    return { W, H, p, strat, y0, y1, gy, road, maxH, pillY: Math.round(H * 0.7) };
  }

  _paintColumn(st) {
    const W = st.W, H = st.H, p = st.portrait, at = this._at ?? 'high';
    const g = this.g = this._geoColumn(W, H, p), { strat, y0, y1, gy, maxH, pillY } = g;
    const z = p ? 20 : 24, R = W - 8;
    let s = `<defs><clipPath id="soClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="soStrat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.night}"/><stop offset="0.75" style="stop-color:color-mix(in oklab, ${COL.night} 70%, ${COL.skyTop})"/><stop offset="1" style="stop-color:color-mix(in oklab, ${COL.night} 40%, ${COL.skyTop})"/></linearGradient>`
      + `</defs><g clip-path="url(#soClip)">`;
    s += sky({ W, horizon: H, id: 'so' });
    s += `<g data-narr="strat"><rect x="0" y="0" width="${W}" height="${strat}" style="fill:url(#soStrat)"/>${Cast.stars(0, 0, W, y0, 10, 4)}`
      + `<path d="M0 ${strat}H${W}" style="fill:none;stroke:${glossOf(COL.skyTop, 40)};stroke-width:2;stroke-dasharray:10 8;opacity:0.7"/></g>`;
    // O3 pills in the band right of where the UV rays cross it (the left end keeps the 'UV rays' tag clear)
    s += ozoneBand(0, y0, y1, W, { id: 'soBand', pills: 0 });
    s += `<g data-narr="pill-o3">${pill('O3', W * (p ? 0.7 : 0.62), (y0 + y1) / 2 - 2)}${pill('O3', W * (p ? 0.9 : 0.88), (y0 + y1) / 2 - 2)}</g>`;
    // the city street at the bottom: blocks, road, trees
    s += Cast.city(-10, gy, W + 20, { blocks: true, maxH, lit: 0.2 });
    // street O3 pills (in the haze) and the 'do not mix' line
    const px = [W * 0.34, W * (p ? 0.72 : 0.66)];
    this._px = px;
    const lx = px[1];
    if (at === 'both') s += `<g data-narr="mix"><path d="M${r1(lx)} ${r1(y1 + 18)}L${r1(lx)} ${r1(pillY - 22)}" style="fill:none;stroke:${LINE};stroke-width:2.6;stroke-dasharray:8 7;stroke-linecap:round"/></g>`;
    // tags beside their things
    // 'UV rays' just left of where the rays come in; 'Not to scale' left, between the band and the stratosphere line
    s += tag(W * (p ? 0.48 : 0.36) - (p ? 30 : 40) - 12, 22, 'UV rays', { size: z, align: 'right' });
    // portrait: 'Ozone layer' under the band on the left (top right is where the rays and pills are)
    s += p ? tag(8, (y1 + strat) / 2, 'Ozone layer', { size: z, align: 'left' }) : tag(R, 20, 'Ozone layer', { size: z, align: 'right' });
    s += tag(R, (y1 + strat) / 2, 'Not to scale', { size: z, align: 'right' });
    // the street tags go on the live layer above the haze (under it they read faint and tinted)
    let tg = '';
    if (at !== 'high') tg += tag(W * (p ? 0.36 : 0.26), H * 0.5, ['Ground level', 'ozone'], { size: z });
    if (at === 'street') tg += tag(R, H * (p ? 0.56 : 0.5), 'Smog', { size: z, align: 'right' });
    // right of the dashed line, alone (nothing else on the right half at this height)
    if (at === 'both') tg += tag(R, H * (p ? 0.55 : 0.47), p ? ['Do not', 'mix'] : 'Do not mix', { size: z, align: 'right' });
    this._stTags = tg;
    const fo = at === 'high' ? ['sky', 'strat', 'ozone', 'pill-o3', 'uv', 'uv-pass', 'ozone-glow']
      : at === 'street' ? ['sky', 'buildings', 'road', 'trees', 'car', 'exhaust', 'sunlight', 'absorbed', 'reflected', 'sun', 'smog', 'street-ozone']
        : ['sky', 'strat', 'ozone', 'pill-o3', 'street-ozone', 'mix', 'smog', 'buildings', 'road', 'trees'];
    s += Cast.focusCss(fo, 0.4) + '</g>';
    return { svg: s };
  }

  // ---------- s07b: the town ----------
  _geoTown(W, H, p) {
    const gy = Math.round(H * 0.84), tx = Math.round(W * (p ? 0.5 : 0.44)), ss = p ? 0.58 : 0.62, sx = Math.round(W * (p ? 0.23 : 0.19));
    return { W, H, p, gy, tx, ss, sx, maxH: H * (p ? 0.36 : 0.44) };
  }

  _paintTown(st) {
    const W = st.W, H = st.H, p = st.portrait, b = this.stepIndex - 10;
    const g = this.g = this._geoTown(W, H, p), { gy, tx, ss, sx, maxH } = g;
    const z = p ? 20 : 24, R = W - 8, night = b === 1, dusk = b === 0;
    let s = `<defs><clipPath id="stClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="stDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.night};stop-opacity:0.55"/><stop offset="0.6" style="stop-color:var(--sim-sky-dusk);stop-opacity:0.5"/><stop offset="1" style="stop-color:${COL.warm};stop-opacity:0.45"/></linearGradient>`
      + `<linearGradient id="stNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.night}"/><stop offset="1" style="stop-color:color-mix(in oklab, ${COL.night} 72%, var(--sim-sky-dusk))"/></linearGradient>`
      + `<linearGradient id="stGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(L.grass, 70)}"/><stop offset="1" style="stop-color:${shade(L.grass, 78)}"/></linearGradient>`
      + `</defs><g clip-path="url(#stClip)">`;
    s += sky({ W, horizon: H, id: 'st' });
    if (dusk) s += `<rect width="${W}" height="${H}" style="fill:url(#stDusk)"/>`;
    // b1: a steady supply by day and by night: the sky turns night -> day -> night (CSS), the town stays lit throughout
    if (night) s += `<g data-narr="sky"><g class="so-day">${sun(W * 0.42, p ? 44 : 40, p ? 22 : 24, { id: 'stD', W })}</g><g class="so-night"><rect width="${W}" height="${H}" style="fill:url(#stNight)"/>${Cast.stars(0, 0, W, H * 0.5, 22, 7)}</g></g>`;
    if (b === 2) s += `<g data-narr="sun">${sun(W * 0.62, p ? 44 : 40, p ? 22 : 24, { id: 'st', W })}</g>`;
    // ground: a plain with a lit far edge, the town on it
    s += `<g class="ec-land"><path d="M-4 ${gy - 6}H${W + 4}V${H + 4}H-4Z" style="fill:url(#stGround);stroke:${shade(L.grass, 60)};stroke-width:2.2"/>`
      + `<path d="M0 ${gy - 4}H${W}" style="fill:none;stroke:${glossOf(L.grass, 45)};stroke-width:3;opacity:0.8"/></g>`;
    const lit = night ? 0.92 : dusk ? 0.55 : 0.1;
    const boxes = Cast.cityBlocks(tx, W + 6, gy, maxH, 5);
    let town = '';
    boxes.forEach((q, i) => {
      const blk = Cast.cityBlock(q, gy, { lit });
      town += dusk && i >= 3 ? `<g class="sv-grow" style="--d:${0.4 + (i - 3) * 0.5}s">${blk}</g>` : blk;
    });
    s += `<g data-narr="town">${town}</g>`;
    if (dusk) {
      // the town spreads onto the left too: small houses, two still going up
      const hs = p ? [[0.12, 'mud', 0.5], [0.34, 'concrete', 0.46]] : [[0.08, 'mud', 0.62], [0.24, 'concrete', 0.56], [0.38, 'mud', 0.58]];
      let h = '';
      hs.forEach(([u, kind, sc], i) => { const mk = kind === 'mud' ? Cast.mudHouse(W * u, gy, sc) : Cast.concreteHouse(W * u, gy, sc); h += i >= hs.length - 2 ? `<g class="sv-grow" style="--d:${0.9 + i * 0.5}s">${mk}</g>` : mk; });
      s += `<g data-narr="houses">${h}</g>`;
    }
    if (b >= 1) {
      // the coal power station on the left and the line to the town
      const at = {};
      s += Cast.powerStation(sx, gy, ss, { at, night, lit: night ? 1 : 0.3, id: 'stPw' });
      this.pw = at;
      const ph = p ? 74 : 92, p1 = sx + (tx - sx) * (p ? 0.62 : 0.55);
      s += `<g data-narr="line">${pylon(p1, gy, ph)}</g>`;
      this.wire = [[sx + 70 * ss, gy - 120 * ss], [p1, gy - ph + 2], [tx + 8, gy - (p ? 40 : 52)]];
    }
    if (b === 2) s += `<g data-narr="panels">${Cast.panelRows(p ? 8 : 10, H - (p ? 44 : 50), p ? 120 : 150, p ? 40 : 46, { rows: 2, cols: 4 })}</g>`;
    // tags beside their things (no tag judges)
    if (dusk) s += tag(tx + (W - tx) / 2, gy - maxH - (p ? 34 : 38), 'Growing town', { size: z });
    if (night) {
      // the station tag right beside its chimney top; the supply tag over the town
      const ch = this.pw?.chimney ?? { x: sx, y: gy - 150 * ss };
      s += tag(ch.x + 16, ch.y + 18, ['Coal power', 'station'], { size: z, align: 'left' }) + tag(R, p ? 40 : gy - maxH - 44, ['Electricity', 'day and night'], { size: z, align: 'right' });
    }
    if (b === 2) s += tag(R, gy - maxH - (p ? 34 : 38), 'Haze', { size: z, align: 'right' }) + tag(p ? 136 : 168, H - 24, 'Solar panels', { size: p ? 18 : 22, align: 'left' });
    const fo = dusk ? ['sky', 'town', 'houses', 'mudHouse', 'concreteHouse'] : night ? ['sky', 'town', 'stPw', 'line', 'electricity'] : ['sky', 'sun', 'stPw', 'town', 'power', 'smoke', 'co2-out', 'smog', 'panels'];
    s += Cast.focusCss(fo, 0.45) + '</g>';
    return { svg: s };
  }

  repaint() {
    super.repaint();
    this._life();
  }

  /** The walker on the street (s07 only), one fixed walking pose. */
  _life() {
    const g = this.g;
    if (!g || !this.sprites) return;
    const col = this.stepIndex < 10;
    this.sprites.paint((ctx, c) => {
      if (col) Cast.person(ctx, c, { x: g.W * 0.1, y: g.gy - 2 }, 'walker', { h: 92, facing: 1, phase: 0.25 });
    });
  }

  animate(st) {
    const live = this.live, g = this.g;
    if (!live || !g) return;
    keep(live, { run: RUN });
    const t = live.t, W = st.W, H = st.H, p = g.p;
    if (this.stepIndex >= 10) {
      const b = this.stepIndex - 10;
      if (b === 1 && this.wire) {
        // electricity: bright dashes running along the wire from the station to the town
        const [a, m, e] = this.wire, d = `M${r1(a[0])} ${r1(a[1])}Q${r1(m[0])} ${r1(m[1] + 22)} ${r1(m[0])} ${r1(m[1])}Q${r1(m[0])} ${r1(m[1] + 20)} ${r1(e[0])} ${r1(e[1])}`;
        live.attrs(live.shape('st:wire', 'path'), { d, style: `fill:none;stroke:${shade(L.stone, 55)};stroke-width:2.4` });
        live.attrs(live.shape('st:amp', 'path'), { d, 'data-narr': 'electricity', style: `fill:none;stroke:var(--sim-warning);stroke-width:4.5;stroke-linecap:round;stroke-dasharray:10 22;stroke-dashoffset:${r1(-t * 70)}` });
      }
      if (b === 2 && this.pw?.chimney) {
        const ch = this.pw.chimney;
        smoke(live, 'st:sm', ch.x, ch.y, { strength: 0.85, h: p ? 70 : 60, dir: [0.9, -1] });
        // CO2 lifts off up and to the left, apart from the smoke that drifts right over the town
        co2Out(live, 'st:co2', ch.x - 30, ch.y + 6, { n: 2, dir: [-0.55, -1], h: p ? 80 : 90, size: 26 });
        smogHaze(live, 'st:hz', { x: g.tx - 40, y: g.gy - g.maxH - 30, w: W - g.tx + 50, h: g.maxH + 24 }, { strength: 0.38, delay: 0.6 });
      }
      return;
    }
    const at = this._at ?? 'high', { y0, y1, strat, road, pillY } = g;
    if (at === 'high' || at === 'both') {
      uvRays(live, 'so:uv', [W * (p ? 0.48 : 0.36), -10], [W * (p ? 0.6 : 0.52), road - 6], { stopY: (y0 + y1) / 2, band: { y0, y1 }, pass: 0.2, n: 5, w: p ? 60 : 80, W, narr: { rays: 'uv', pass: 'uv-pass', band: 'ozone-glow' }, alpha: at === 'both' ? 0.5 : 1 });
    }
    if (at === 'street' || at === 'both') {
      // cars drive along the road; exhaust puffs leave each tailpipe
      const cs = p ? 0.62 : 0.8, span = W + 200;
      let cars = '';
      const pipes = [];
      [[0, 'var(--sim-series-6)'], [0.5, 'var(--sim-series-1)']].forEach(([ph, col], i) => {
        const x = ((ph * span + t * 46) % span) - 80, a = {};
        cars += Cast.car(x, road + 16, cs, { col, at: a });
        if (a.exhaust) pipes.push([a.exhaust.x, a.exhaust.y, i]);
      });
      live.attrs(live.shape('so:cars', 'g', { html: `<g data-narr="car">${cars}</g>` }), {});
      if (at === 'street') {
        for (const [x, y, i] of pipes) puffs(live, `so:ex${i}`, x, y, { dir: [-0.6, -1], d: 70, m: 3, s: p ? 1.1 : 1.4, narr: 'exhaust' });
        sunBand(live, 'so:sun', [W * (p ? 0.64 : 0.5), strat + 26], [W * (p ? 0.7 : 0.56), road - 4], { n: 5, w: p ? 40 : 54, reflect: 0, surfaceY: road - 4, glow: false });
      }
      // street O3 pills appear in the haze once it has formed (street), or are there at once (both)
      const pa = at === 'street' ? Math.max(0, Math.min(1, (t - 2.6) / 0.6)) : 1;
      // a lighter haze (the blocks stay readable through it) with a warm brown glow along its top and sides
      const hy = H * (p ? 0.5 : 0.48), hf = at === 'street' ? Math.max(0, Math.min(1, (t - 0.6) / 3)) : 1;
      smogHaze(live, 'so:hz', { x: 0, y: hy, w: W, h: road - hy + 6 }, { strength: 0.5, delay: at === 'street' ? 0.6 : 0, form: at === 'street' ? 3 : 0.01 });
      live.attrs(live.shape('so:hzw', 'g', { html: `<defs><linearGradient id="soHzW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.warm};stop-opacity:0"/><stop offset="0.45" style="stop-color:${Cast.mixc(L.soil, COL.warm, 45)};stop-opacity:0.22"/><stop offset="1" style="stop-color:${Cast.mixc(L.soil, COL.warm, 60)};stop-opacity:0"/></linearGradient>`
        + `<radialGradient id="soHzS" cx="0.5" cy="0.6" r="0.75"><stop offset="0.55" style="stop-color:${COL.warm};stop-opacity:0"/><stop offset="1" style="stop-color:${Cast.mixc(L.soil, COL.warm, 55)};stop-opacity:0.38"/></radialGradient></defs>`
        + `<rect x="0" y="${r1(road - (road - hy) * hf - 14)}" width="${W}" height="34" style="fill:url(#soHzW)"/>`
        + `<rect x="0" y="${r1(road - (road - hy) * hf)}" width="${W}" height="${r1((road - hy) * hf + 6)}" style="fill:url(#soHzS)"/>` }), { 'data-narr': 'smog' });
      live.attrs(live.shape('so:o3', 'g', { html: `<g data-narr="street-ozone">${(this._px ?? []).map((x) => pill('O3', x, pillY, { narr: 'street-ozone' })).join('')}</g>` }), { style: `opacity:${pa.toFixed(2)}` });
    }
    // keyed per view: a new key is created after the haze of the same pass, so it stays on top
    if (this._stTags) live.attrs(live.shape(`so:tags:${at}`, 'g', { html: this._stTags ?? '' }), {});
    void grow;
  }
}
