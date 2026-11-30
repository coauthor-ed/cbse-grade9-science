// OceanSinkScene - blk-l10-s01 (2 beats), the predict setup of blk-l10-s02, blk-l10-s03 (3 beats). One coast in
// section: the land is the left third (a coal power station, a forest partly cleared with a fire on the stumps), the
// sea cut away fills the right two thirds (deep water, a coral reef on the floor, plankton), CO2 pills in the air.
// Steps: 0 CO2 from the chimney and the fire rises; two runs take part of it down into the forest and into the sea
//        (carbon sinks). 1 the sea warms from the top down, a thermometer rises. 2 SETUP: the warm sea, CO2 above it,
//        'Same in future?' (no answer). 3 chips Cool sea / Warm sea: 3 of 4 pills go in (cool) or 1 of 4 (warm), with
//        a soda bottle pair in the land cut (cold: few bubbles, warm: many). 4 down at the reef: CO2 dissolves, the
//        strip marker moves to more acidic, the coral bleaches, plankton fade. 5 the pills the sinks did not take stay
//        in the air, heat turns back down, the station smokes, solar panels grow where the forest stood.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, tag, pill, tokenRun, co2Out, smoke, heatOut, fizz, acidStrip, school, easeOut, clamp01 } from '../shared/EmlFlow.js';

const m = (i) => [{ idx: i, dwellMs: null }];
const S01 = [m(0), m(1)], S03 = [m(3), m(4), m(5)], SET = [m(2)];
const CHIPS = [
  { id: 'cool', label: 'Cool sea', targets: ['cool'], tone: 1 },
  { id: 'warm', label: 'Warm sea', targets: ['warm'], tone: 6 },
];
// which of the 4 pills above the sea go in (s03 b0): cool 3 of 4, warm 1 of 4
const GO_IN = { cool: [0, 1, 3], warm: [1] };
// D29n: groups each step does not name go grey and faint
const LAND = ['power', 'forest', 'fire', 'smoke', 'co2-out'];
const DIM = [[], [...LAND, 'sinks'], [...LAND], [...LAND], [], ['coral', 'plankton']];
function dimCss(ids) {
  if (!ids.length) return '';
  return `<style>${ids.map((i) => `svg [data-narr="${i}"]`).join(', ')} { filter: grayscale(0.8) contrast(0.65) brightness(1.06); opacity: 0.5; }</style>`;
}
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
/* portrait: the two chips on ONE compact row (the kit keeps 44 px tap height; text 14 px on screen) */
.sim-dom-root--portrait .tl-row { flex-wrap: nowrap; gap: 6px; padding: 6px 0 2px; }
.sim-dom-root--portrait .tl-chip { flex: 1 1 auto; min-width: 0; padding: 2px 8px; white-space: nowrap; overflow-wrap: normal;
  font-size: calc(var(--tl-text, 15px) * 0.94); }
`;
const f1 = (v) => (+v).toFixed(1);
// the chip row (s03 b0 only) sits under the stage: that beat's stage is shorter by ROW so the whole stays in HEIGHT
const ROW = 92;

export class OceanSinkScene extends SvgScene {
  static BEAT_STEP_MAP = S03;
  static BEAT_MAPS = { 2: S01, 3: S03, 0: SET, 1: SET, [Number.MAX_SAFE_INTEGER]: SET };
  static WIDTH = 580;
  static HEIGHT = 384;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 340;
  static CONTROLS = [];
  static ARIA_LABEL = 'A coast in section: a coal power station and a partly cleared forest on the land at the left, the sea cut away over two thirds of the picture with a coral reef and plankton. Carbon dioxide from burning rises into the air; forests and the sea take up part of it. A warmer sea takes up less, the carbon dioxide that dissolves makes the water more acidic and bleaches the coral, and what the sinks do not take stays in the air while solar panels grow.';

  tl = tapLight({ label: 'Sea temperature', chips: CHIPS, onChange: () => { this.clockReset?.(); this.play(RUN); this.repaint(); } });
  css() { return CSS; }
  stageHeight(st) {
    const base = st.portrait ? 340 : 360;
    // portrait s03 b0: stage + one compact chip row (about 70 px) stays under 1 x width, so the phone does not shrink it
    if (this._step?.() === 3) return st.portrait ? 236 : Math.min(base, 384 - ROW - 4);
    return base;
  }

  async setup() {
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter();
  }
  destroy() { this.tl.destroy(); super.destroy(); }
  enter() {
    if (!this.tl) return;
    const s = this._step();
    this.tl.set({ lit: null, disabled: s !== 3 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = s !== 3;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }
  _step() { return this.hostRole === 'setup' ? 2 : Math.min(5, this.stepIndex ?? 0); }
  _sea() { return this.tl?.has?.('cool') ? 'cool' : 'warm'; }

  /** Positions (st.W follows the host: about 544-590, portrait 340-380; st.H per step). */
  _lay(st) {
    const W = st.W, H = st.H, p = st.portrait, P = Math.round(H * (p ? 0.4 : 0.42)), shore = Math.round(W * (p ? 0.4 : 0.36));
    const surf = P + 4, floor = H - 16, sx = shore, span = W - sx;
    return { W, H, p, P, shore, surf, floor, sx, span,
      sun: p ? { x: 22, y: 22, r: 13 } : { x: 24, y: 24, r: 15 },
      // props scale with the land (the left third): station and forest fill it edge to edge
      station: { x: Math.round(shore * 0.31), s: +(shore / (p ? 430 : 440)).toFixed(3) },
      forest: { x: Math.round(shore * 0.65), w: Math.round(shore * 0.34), h: Math.round(shore * (p ? 0.42 : 0.4)) },
      airY: p ? [30, 76] : [34, 80],
      size: p ? 18 : 20 };
  }

  paint(st) {
    const W = st.W, H = st.H, step = this._step();
    if (step === 4) return { svg: this._reef(st) };
    const A = this._lay(st), p = A.p, P = A.P;
    this.A = A;
    const S = Cast.section({ x: -10, y: P, w: A.shore + 80, h: H - P + 14, id: 'osx', sea: false, mountain: 0, lake: false, trees: 1, groundwater: 0, seed: 5 });
    let svg = `<defs><clipPath id="osClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#osClip)">`
      + sky({ W, horizon: P + 6, sun: step === 1 || step === 2 ? A.sun : null, id: 'oss', stars: false }) + S.svg + this._seaBody(A);
    if (step !== 3) {
      svg += `<g data-narr="coral">${Cast.coral(A.sx + A.span * (p ? 0.34 : 0.28), A.floor + 2, p ? 0.68 : 0.86)}</g>`;
      svg += school(A.sx + A.span * (p ? 0.5 : 0.52), A.surf + (p ? 104 : 96), A.span * (p ? 0.46 : 0.42), p ? 56 : 60, p ? 4 : 5, 3, { r: [11, 15] });
    }
    // the coal power station and the forest patch, partly cleared with a fire on the stumps (step 5: solar panels instead)
    const at = {};
    svg += `<g data-narr="power">${Cast.powerStation(A.station.x, P + 2, A.station.s, { at, id: 'osps' })}</g>`;
    this.chimney = at.chimney;
    const fa = {};
    if (step !== 5) {
      svg += `<g data-narr="forest">${Cast.forest(A.forest.x, P + 2, A.forest.w, A.forest.h, { cleared: 0.3, at: fa, seed: 4 })}</g>`;
      const fx = fa.bare ? (fa.bare.x0 + fa.bare.x1) / 2 : A.forest.x + A.forest.w * 0.84;
      this.fireAt = { x: fx, y: P + 2 };
      svg += `<g data-narr="fire">${Cast.fire(fx, P + 3, p ? 0.2 : 0.26)}</g>`;
    }
    this.forestAt = fa;
    if (step === 3) svg += this._sodaInset(A);
    svg += dimCss(DIM[step]) + '</g>';
    return { svg };
  }

  /** The sea cut-away: a sloping coast from the shore down to a sandy floor, water lit at the top and dark below. */
  _seaBody(A) {
    const { W, H, shore, surf, floor } = A, x0 = shore - 4, xb = shore + (A.p ? 40 : 56);
    const coast = `C${f1(shore + 6)} ${f1(surf + 40)} ${f1(xb - 30)} ${f1(floor - 30)} ${f1(xb)} ${f1(floor)}`;
    let s = `<defs><linearGradient id="osW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="0.45" style="stop-color:color-mix(in oklab, ${COL.seaLit} 40%, ${COL.sea})"/><stop offset="1" style="stop-color:${shade(COL.sea, 72)}"/></linearGradient></defs>`;
    // the water body over the land cut, then the sandy coast slope along its edge (beach)
    s +=`<path data-narr="sea" d="M${f1(x0)} ${f1(surf)}H${f1(W)}V${f1(H)}H${f1(xb)}L${f1(xb)} ${f1(floor)}${'C' + f1(xb - 30) + ' ' + f1(floor - 30) + ' ' + f1(shore + 6) + ' ' + f1(surf + 40) + ' ' + f1(x0) + ' ' + f1(surf)}Z" style="fill:url(#osW)"/>`;
    s += `<path d="M${f1(x0)} ${f1(surf)}${coast}" style="fill:none;stroke:var(--sim-strata-1);stroke-width:9;stroke-linecap:round"/>`
      + `<path d="M${f1(x0 + 3)} ${f1(surf + 2)}${coast}" style="fill:none;stroke:${shade('var(--sim-strata-1)', 62)};stroke-width:2.5;opacity:0.8"/>`;
    // light shafts and a lit wavy surface
    let sh = '';
    for (let i = 0; i < 4; i++) { const x = shore + 50 + (W - shore - 40) * i / 4; sh += `M${f1(x)} ${f1(surf)}L${f1(x + 30)} ${f1(surf)}L${f1(x + 70)} ${f1(floor - 30)}L${f1(x + 36)} ${f1(floor - 30)}Z`; }
    s += `<path d="${sh}" style="fill:${glossOf(COL.seaLit, 40)};opacity:0.16"/>`;
    let wv = `M${f1(x0)} ${f1(surf)}`; for (let x = x0; x < W; x += 20) wv += `q5 -5 10 0t10 0`;
    s += `<path d="${wv}" style="fill:none;stroke:${glossOf(COL.seaLit, 30)};stroke-width:4;stroke-linecap:round"/>`
      + `<path d="M${f1(x0)} ${f1(surf + 6)}H${f1(W)}" style="stroke:${shade(COL.sea, 82)};stroke-width:1.4;opacity:0.4"/>`;
    // the sandy floor with a lit top, a shade rim and ripples
    const sand = 'var(--sim-strata-1)';
    s += `<path d="M${f1(xb - 8)} ${f1(floor + 2)}Q${f1((xb + W) * 0.5)} ${f1(floor - 8)} ${f1(W)} ${f1(floor - 2)}L${f1(W)} ${f1(H)}L${f1(xb - 8)} ${f1(H)}Z" style="fill:${sand};stroke:${shade(sand, 60)};stroke-width:2.5"/>`
      + `<path d="M${f1(xb + 30)} ${f1(floor + 6)}q12 -4 24 0M${f1(xb + (W - xb) * 0.55)} ${f1(floor + 7)}q12 -4 24 0" style="fill:none;stroke:${shade(sand, 72)};stroke-width:2;stroke-linecap:round"/>`;
    return s;
  }

  /** s03 b0 inset: a cold and a warm soda bottle on a rimmed panel over the land cut (the Sun and the sea stay clear). */
  _sodaInset(A) {
    const p = A.p, x = 6, w = A.shore - 12, y = A.P + 14, h = A.H - y - 8;
    this.inset = { x, y, w, h };
    const s = Math.min(1, (h - 46) / 134), gy = y + 8 + 130 * s + 4;
    const ca = {}, wa = {};
    let q = `<g data-narr="soda"><rect x="${f1(x)}" y="${f1(y + 4)}" width="${f1(w)}" height="${f1(h)}" rx="16" style="fill:${shade('var(--sim-bg-surface)', 70)}"/>`
      + `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="16" style="fill:var(--sim-bg-surface);stroke:${COL.ink};stroke-width:3;opacity:0.96"/>`;
    const xs = [x + w * (p ? 0.25 : 0.28), x + w * (p ? 0.75 : 0.72)];
    q += Cast.sodaBottle(xs[0], gy, s, { tone: 'cold', at: ca, id: 'osb1', narr: 'cold' });
    q += Cast.sodaBottle(xs[1], gy, s, { tone: 'warm', at: wa, id: 'osb2', narr: 'warm' });
    this.bottles = { cold: ca, warm: wa, xs, gy, s };
    return q + '</g>';
  }

  /** s03 b1: down at the reef, the stage is all water (the strip sits in the sky strip above the surface). */
  _reef(st) {
    const W = st.W, H = st.H, p = st.portrait, sy = p ? 168 : 150, fl = H - 26;
    this.R = { W, H, p, sy, fl };
    let s = `<defs><clipPath id="osrClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="osrW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="0.55" style="stop-color:color-mix(in oklab, ${COL.seaLit} 45%, ${COL.sea})"/><stop offset="1" style="stop-color:${COL.sea}"/></linearGradient></defs>`
      + `<g clip-path="url(#osrClip)">` + sky({ W, horizon: sy + 4, id: 'osrs', stars: false })
      + `<rect data-narr="sea" x="0" y="${sy}" width="${W}" height="${H - sy}" style="fill:url(#osrW)"/>`;
    let sh = '';
    for (let i = 0; i < 5; i++) { const x = W * (0.08 + i * 0.2); sh += `M${f1(x)} ${sy}L${f1(x + 34)} ${sy}L${f1(x + 80)} ${f1(fl - 40)}L${f1(x + 40)} ${f1(fl - 40)}Z`; }
    s += `<path d="${sh}" style="fill:${glossOf(COL.seaLit, 40)};opacity:0.18"/>`;
    let wv = `M0 ${sy}`; for (let x = 0; x <= W; x += 20) wv += `Q${x + 10} ${sy - 5} ${x + 20} ${sy}`;
    s += `<path d="${wv}" style="fill:none;stroke:${glossOf(COL.seaLit, 30)};stroke-width:4;stroke-linecap:round"/>`;
    const sand = 'var(--sim-strata-1)';
    s += `<path d="M0 ${fl}Q${W * 0.3} ${fl - 10} ${W * 0.6} ${fl - 2}T${W} ${fl - 4}L${W} ${H}L0 ${H}Z" style="fill:${sand};stroke:${shade(sand, 60)};stroke-width:2.5"/>`
      + `<path d="M${W * 0.1} ${fl + 10}q14 -4 28 0M${W * 0.5} ${fl + 12}q14 -4 28 0M${W * 0.8} ${fl + 9}q14 -4 28 0" style="fill:none;stroke:${shade(sand, 72)};stroke-width:2;stroke-linecap:round"/>`;
    // the acidity strip in the sky strip (left part; the pills drop in clear of its end tags), marker on the live layer
    const ax = p ? 14 : 18, aw = p ? W * 0.68 : W * 0.5;
    this.R.strip = { x: ax, y: p ? 64 : 62, w: aw };
    s += acidStrip(ax, this.R.strip.y, aw, { part: 'strip', id: 'osac', narr: 'acid' });
    s += '</g>';
    return s;
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const live = this.live;
    if (!st || !live) return;
    const step = this._step(), tt = live.skipping ? 99 : live.t, W = st.W;
    const ramp = (a, d) => easeOut((tt - a) / d);
    if (step === 4) { this._reefLive(live, tt, ramp); return; }
    const A = this.A;
    if (!A) return;
    const p = A.p, P = A.P, sz = A.size, ch = this.chimney, sx = A.sx, span = A.span;
    // the warm top layer creeping down from the surface (s01 b1, setup, warm sea, step 5)
    const warm = step === 1 ? ramp(0.3, 3) : step === 2 ? 1 : step === 3 && this._sea() === 'warm' ? ramp(0, 0.8) : step === 5 ? 1 : 0;
    if (warm > 0.01) this._warmLayer(live, A, warm);
    // CO2 pills resting in the air
    const air = live.shape('os:air', 'g');
    air.setAttribute('data-narr', 'air');
    let ap = '';
    if (step !== 3) this._airSlots(A, step).forEach(([x, y], i) => { const b = Math.sin(tt * 1.4 + i * 1.7) * 2.5; ap += pill('CO2', x, y + b, { size: 26 }); });
    live.attrs(live.shape('os:airp', 'g', { parent: air, html: ap }), {});
    if (step === 0) {
      // sources: chimney smoke with CO2 (straight up), the fire on the stumps (CO2 off towards the sea air)
      if (ch) { smoke(live, 'os:sm', ch.x, ch.y, { strength: 0.6, h: 48, dir: [0.1, -1], narr: 'smoke' }); co2Out(live, 'os:c1', ch.x + 2, ch.y - 6, { n: 1, h: Math.max(26, ch.y - 30), dir: [p ? -0.55 : 0.1, -1], narr: 'co2-out' }); }
      if (this.fireAt) co2Out(live, 'os:c2', this.fireAt.x, this.fireAt.y - (p ? 22 : 28), { n: 1, h: p ? 34 : 40, dir: [1, -0.5], narr: 'co2-out' });
      // sinks: one run straight down into the forest crowns, one down into the sea
      const ft = this._forestTop(A), fx = A.forest.x + (p ? 22 : 22);
      tokenRun(live, 'os:rf', [[fx, 24], [fx, (24 + ft.y) / 2], [fx, ft.y]], 'CO2', 1, { period: 4, focus: true, narr: 'sinks', W });
      const lx = sx + span * (p ? 0.74 : 0.36);
      tokenRun(live, 'os:rs', [[lx - 8, 28], [lx, (28 + A.surf) / 2], [lx + 6, A.surf + 40]], 'CO2', 2, { period: 5, focus: true, narr: 'sinks', W });
    }
    if (step === 1) {
      const lv = 0.3 + 0.45 * ramp(0.3, 3);
      live.attrs(live.shape('os:th', 'g', { html: Cast.thermometer(W - (p ? 26 : 32), A.surf - 30, p ? 116 : 130, Math.round(lv * 50) / 50) }), {});
    }
    if (step === 3) this._pillsIn(live, A, tt);
    if (step === 5) {
      if (ch) smoke(live, 'os:sm', ch.x, ch.y, { strength: 0.65, h: 50, dir: [-0.4, -1], narr: 'power' });
      // heat lines turning back down over the left part of the sea, under the pills
      const hx = p ? sx + 14 : sx + 60, hw = p ? 110 : 170;
      heatOut(live, 'os:hd', hx, p ? 110 : 100, hw, { h: p ? 36 : 46, dir: 'down', strength: 0.7, narr: 'heat' });
      const g = ramp(0.4, 1.2), F = A.forest, pw = F.w + 4, ph = p ? 34 : 44, px = F.x - 2, py = P - ph * 0.55;
      live.attrs(live.shape('os:pv', 'g', { html: Cast.panelRows(px, py, pw, ph, { rows: 2, cols: 3 }) }), { 'data-narr': 'solar', transform: `translate(${f1(px + pw / 2)} ${f1(P)}) scale(${f1(Math.max(0.01, g))}) translate(${f1(-(px + pw / 2))} ${f1(-P)})` });
    }
    // tags last (a key per beat keeps them above that beat's flows)
    let tg = '';
    if (step === 0) {
      tg += tag(A.forest.x + (p ? 102 : 104), 32, ['carbon', 'sink'], { size: 18, narr: 'sinks' });
      tg += tag(sx + (p ? 62 : 74), A.surf + 42, ['carbon', 'sink'], { size: p ? 18 : 20, narr: 'sinks' });
    } else if (step === 1) {
      tg += tag(sx + span * (p ? 0.45 : 0.6), A.surf - 40, ['sea', 'warming'], { size: sz, narr: 'warm' });
    } else if (step === 2) {
      tg += tag(sx + span * 0.5, A.surf + (p ? 96 : 104), ['Same in', 'future?'], { size: sz, narr: 'question' });
    } else if (step === 3) {
      const cool = this._sea() === 'cool';
      tg += tag(sx + span * 0.5, A.surf + (p ? 84 : 80), cool ? ['cool water:', 'takes up more'] : ['warm water:', 'takes up less'], { size: 20, narr: cool ? 'cool' : 'warm' });
      const b = this.bottles;
      if (b) {
        // s03 b0 renders smaller in the app (the chip row): 20 px keeps it at 12 px on screen at 390
        tg += tag(b.xs[0], b.gy + 20, 'cold', { size: 20, narr: 'soda' });
        tg += tag(b.xs[1], b.gy + 20, 'warm', { size: 20, narr: 'soda' });
      }
    } else if (step === 5) {
      tg += tag(W - (p ? 6 : 12), p ? 80 : 116, ['left in', 'the air'], { size: p ? 18 : 20, align: 'right', narr: 'left-in-air' });
      if (ramp(0.4, 1.2) > 0.5) tg += tag(p ? 58 : 132, p ? 84 : 80, ['solar', 'grows fast'], { size: 18, align: 'left', narr: 'solar' });
    }
    const te = live.shape(`os:tags${step}`, 'g', { html: tg });
    te.setAttribute('data-narr', 'tags');
    if (step === 3) {
      const b = this.bottles;
      if (b) {
        const box = (a) => (a && a.liquid ? { x: a.liquid.x, y: (a.neck ? a.neck.y : a.liquid.y) + 4, w: a.liquid.w, h: a.liquid.y + a.liquid.h - (a.neck ? a.neck.y : a.liquid.y) - 6 } : null);
        const cb = box(b.cold), wb = box(b.warm);
        if (cb) fizz(live, 'os:fz1', cb, { n: 3, r: 5.5, narr: 'soda' });
        if (wb) fizz(live, 'os:fz2', wb, { n: 10, r: 5.5, narr: 'soda' });
      }
    }
  }

  _forestTop(A) {
    const T = this.forestAt?.trees ?? [];
    const t0 = T.length ? T[Math.min(1, T.length - 1)] : { x: A.forest.x + 24, y: A.P, h: A.forest.h };
    return { x: t0.x, y: Math.max(40, (t0.y ?? A.P) - (t0.h ?? A.forest.h) * 0.85) };
  }

  /** Rest spots for pills in the air, over the sea only, in two rows, at least one pill width apart in a row. */
  _airSlots(A, step) {
    const W = A.W, p = A.p, [y0, y1] = A.airY, xa = A.sx + (p ? 44 : 50), xb = W - (p ? 44 : 50);
    if (step === 2 || step === 3) return [0, 1, 2, 3].map((i) => [xa + (xb - xa) * i / 3, i % 2 ? y1 : y0]);
    // portrait: two pills up top, one lower left of the 'left in the air' tag; rows 54 px apart, no interlock
    if (step === 5 && p) return [[A.sx + 44, 26], [A.sx + 144, 26], [A.sx + 82, 80]];
    if (step === 5) {
      const k = 4, out = [], ya = 28, yb = 70, a = A.sx + 70;
      for (let i = 0; i < k; i++) out.push([a + (xb - a) * i / (k - 1), ya]);
      for (let i = 0; i < k - 1; i++) out.push([a + (xb - a) * (i + 0.5) / (k - 1), yb]);
      return out;
    }
    if (step === 0) return p ? [] : [[W - 140, 36], [W - 58, 80]];
    return p ? [[xb, 34]] : [[W - 140, 36], [W - 64, 34]];
  }

  /** s03 b0: the 4 pills above the sea; the ones that go in drop through the surface and fade, then come round again. */
  _pillsIn(live, A, tt) {
    const sea = this._sea(), inSet = GO_IN[sea], slots = this._airSlots(A, 3), per = 3.6;
    const g = live.shape('os:in', 'g');
    g.setAttribute('data-narr', sea);
    let h = '';
    slots.forEach(([x, y], i) => {
      if (!inSet.includes(i)) { h += pill('CO2', x, y + Math.sin(tt * 1.4 + i * 1.7) * 2.5, { size: 26 }); return; }
      const u = live.skipping ? 0.62 : (((tt / per + i * 0.17) % 1) + 1) % 1;
      const d = clamp01((u - 0.1) / 0.55), yy = y + (A.surf + 30 - y) * easeOut(d);
      const a = u < 0.1 ? clamp01(u / 0.1) : u > 0.7 ? clamp01(1 - (u - 0.7) / 0.3) * 0.6 : yy > A.surf ? 1 - 0.4 * clamp01((yy - A.surf) / 30) : 1;
      // a faint ring where it sat, so the count of 4 stays readable
      h += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="26" ry="17" style="fill:none;stroke:${COL.ink};stroke-width:2;stroke-dasharray:5 6;opacity:0.35"/>`;
      h += pill('CO2', x, yy, { size: 26, alpha: a.toFixed(2) });
    });
    live.attrs(live.shape('os:inp', 'g', { parent: g, html: h }), {});
    keepRunning(live);
  }

  /** The warm top layer: an orange-red heat tint (theme heat token) fading down, its wavy front creeping down. */
  _warmLayer(live, A, k) {
    const sx = A.shore + 4, W = A.W, dep = (A.p ? 64 : 76) * k, y = A.surf + 2, t = live.t;
    let d = `M${f1(sx)} ${f1(y)}H${f1(W)}V${f1(y + dep)}`;
    for (let x = W; x >= sx; x -= 24) d += `Q${f1(x - 12)} ${f1(y + dep + 6 * Math.sin(t * 1.2 + x * 0.05))} ${f1(x - 24)} ${f1(y + dep)}`;
    const html = `<defs><linearGradient id="oswg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.heat};stop-opacity:0.62"/><stop offset="0.7" style="stop-color:${COL.heat};stop-opacity:0.36"/><stop offset="1" style="stop-color:${COL.heat};stop-opacity:0.12"/></linearGradient></defs>`
      + `<path d="${d}Z" style="fill:url(#oswg)"/><path d="M${f1(sx)} ${f1(y + 3)}H${f1(W)}" style="stroke:${glossOf(COL.heat, 40)};stroke-width:4;opacity:0.7"/>`;
    const g = live.shape('os:warm', 'g', { html });
    g.setAttribute('data-narr', 'warm');
    keepRunning(live);
  }

  _reefLive(live, tt, ramp) {
    const R = this.R;
    if (!R) return;
    const { W, p, sy, fl } = R, k = ramp(1, 4.5);
    const cx = p ? W * 0.3 : W * 0.28;
    live.attrs(live.shape('os:coral', 'g', { html: Cast.coral(cx, fl + 4, p ? 1.05 : 1.3, { bleach: Math.round(k * 0.85 * 20) / 20 }) }), { 'data-narr': 'coral' });
    const pk = live.shape('os:pk', 'g', { html: school(p ? W * 0.52 : W * 0.64, fl - (p ? 100 : 110), p ? W * 0.44 : W * 0.34, 70, p ? 4 : 6, 7, { r: [15, 20] }) });
    live.attrs(pk, { 'data-narr': 'plankton', style: `opacity:${f1(1 - 0.45 * k)}` });
    // CO2 pills drop in and dissolve (fade under the surface), right of the strip and its end tags
    const lanes = p ? [W * 0.9] : [W * 0.7, W * 0.9];
    const g = live.shape('os:dis', 'g');
    g.setAttribute('data-narr', 'acid');
    let h = '';
    lanes.forEach((x, j) => {
      for (let i = 0; i < 2; i++) {
        const u = live.skipping ? 0.3 + 0.4 * i : (((tt / 3.2 + i * 0.5 + j * 0.25) % 1) + 1) % 1;
        const y = sy - 40 + 120 * u, a = y < sy ? 1 : clamp01(1 - (y - sy) / 40);
        h += pill('CO2', x + Math.sin(tt + i) * 3, y, { size: 26, alpha: a.toFixed(2) });
      }
    });
    live.attrs(live.shape('os:disp', 'g', { parent: g, html: h }), {});
    const s = R.strip;
    live.attrs(live.shape('os:mark', 'g', { html: acidStrip(s.x, s.y, s.w, { part: 'pointer', level: 0.3 + 0.45 * k, id: 'osac', narr: 'acid' }) }), {});
    // portrait (340 stage): one line, between the 'less acidic' tag above and the coral top (fl - 112) below
    let tg = p ? tag(cx, fl - 126, 'coral reef', { size: 18, narr: 'coral' })
      : tag(cx + 82, fl - 92, ['coral', 'reef'], { size: 22, align: 'left', narr: 'coral' });
    tg += tag(p ? W * 0.74 : W * 0.74, fl - (p ? 124 : 134), 'plankton', { size: p ? 18 : 22, narr: 'plankton' });
    const te = live.shape('os:tags4', 'g', { html: tg });
    te.setAttribute('data-narr', 'tags');
    keepRunning(live);
  }
}

/** Keep the clock for the run (RUN s), like every EmlFlow recipe. */
function keepRunning(live) { if (!live.skipping && live.t < RUN) live.more(); }
