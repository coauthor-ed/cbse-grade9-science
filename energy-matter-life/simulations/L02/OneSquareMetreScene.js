// OneSquareMetreScene - blk-l02-s04, Example 13.1, 3 beats.
// b0 one square metre of courtyard tiles (sides marked 1 m) under a band of sunlight; Run one hour sweeps the
//    clock through 60 minutes while the counter climbs 1000 J every second and the tiles warm.
// b1 the same picture settled at one hour: 3600 s, 3600000 J = 3.6 x 10^6 J.
// b2 the same energy twice: 5 kg of ice melts in a pot and the water heats to 100 C and boils; an electricity
//    meter's disc turns and its counter rolls on by one unit. E = 1000 x 1 x seconds; no other number is shown.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, tag, COL, keep, sunBand, riseUp, clamp01 } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const RUN_S = 5;     // seconds of animation for one hour
const SAME_S = 9;    // ice to boiling, meter one unit
const r1 = (v) => Math.round(v * 10) / 10;
// a number with thin spaces between groups of three: 3 600 000
const grp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
const SIX = '3.6 \u00d7 10<tspan dy="-10" style="font-size:0.7em">6</tspan><tspan dy="10"> J</tspan>';

const CSS = Cast.CAST_CSS + `
.sq-btn { position: absolute; transform: translate(-50%, -50%); min-height: 56px; padding: 6px 24px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill); box-shadow: 0 calc(5px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.sq-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.sq-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.sq-btn[disabled] { cursor: default; opacity: 0.7; }
`;

export class OneSquareMetreScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'One square metre of tiles in sunlight with a clock and an energy counter running for one hour, then the same energy as 5 kg of ice melted and boiled, and as one unit on an electricity meter.';
  static CONTROLS = [];
  static WIDTH = 520;
  static HEIGHT = 464;

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 600 : 440; }

  async setup() {
    this._go = false; this._ran = false;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="run"]');
      if (!b || !this.root.contains(b) || this._go || this.stepIndex !== 0) return;
      this._go = true;
      this.clockReset?.(); this.play(RUN_S + 0.3);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter(step) { this._go = false; this._ran = false; this.play(step === 2 ? SAME_S + 0.5 : 16); }
  busy() { return this._go; }

  // ------------------------------------------------------------ geometry
  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    if (p) return { hz: 176, sun: [50, 50], clock: [W - 66, 66, 44], cnt: [W - 8, 150], rate: [W / 2, 514],
      q: { fl: [34, 420], fr: [W - 84, 420], br: [W - 116, 280], bl: [74, 280] }, btn: [W / 2, 566] };
    return { hz: 150, sun: [56, 56], clock: [W - 70, 72, 50], cnt: [W - 14, 158], rate: [W - 14, 206],
      q: { fl: [70, 370], fr: [330, 370], br: [302, 252], bl: [102, 252] }, btn: [W - 112, 408] };
  }
  _u() { return this.stepIndex === 1 || this._ran ? 1 : this._go ? clamp01((this.live?.t ?? 0) / RUN_S) : 0; }

  paint(st) {
    return this.stepIndex === 2 ? this._same(st) : this._metre(st);
  }

  _metre(st) {
    const W = st.W, H = st.H, p = st.portrait, g = this._geo(st), q = g.q, fs = p ? 22 : 26;
    let s = sky({ W, horizon: g.hz + 24, sun: { x: g.sun[0], y: g.sun[1], r: p ? 26 : 30 }, id: 'sq' });
    s += Cast.pavedPath(0, g.hz, W, H - g.hz, { rows: p ? 6 : 5 });
    // the square metre: 4 x 4 clay tiles in perspective with grout lines and a darker rim
    const L = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const clay = Cast.LAND.clay, P = (pts) => `M${pts.map((v) => `${r1(v[0])} ${r1(v[1])}`).join('L')}Z`;
    let tiles = '';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const a = L(L(q.bl, q.fl, j / 4), L(q.br, q.fr, j / 4), i / 4), b = L(L(q.bl, q.fl, j / 4), L(q.br, q.fr, j / 4), (i + 1) / 4);
      const c = L(L(q.bl, q.fl, (j + 1) / 4), L(q.br, q.fr, (j + 1) / 4), (i + 1) / 4), d = L(L(q.bl, q.fl, (j + 1) / 4), L(q.br, q.fr, (j + 1) / 4), i / 4);
      const col = (i + j) % 2 ? clay : shade(clay, 92);
      tiles += `<path d="${P([a, b, c, d])}" style="fill:${col};stroke:${shade(clay, 60)};stroke-width:2"/>`
        + `<path d="M${r1(a[0] + 3)} ${r1(a[1] + 2)}L${r1(b[0] - 3)} ${r1(b[1] + 2)}" style="stroke:${glossOf(clay, 60)};stroke-width:2;opacity:0.8"/>`;
    }
    s += Cast.shadow((q.fl[0] + q.fr[0]) / 2, q.fl[1] + 4, q.fr[0] - q.fl[0]);
    s += `<g data-narr="metre">${tiles}<path d="${P([q.bl, q.br, q.fr, q.fl])}" style="fill:none;stroke:${shade(clay, 45)};stroke-width:4;stroke-linejoin:round"/></g>`;
    // 1 m marks: front edge and right edge, dimension lines with end ticks, tags beside them
    const fy = q.fl[1] + 18, ox = 20;
    s += `<g data-narr="sides"><path d="M${q.fl[0]} ${fy}H${q.fr[0]}M${q.fl[0]} ${fy - 8}v16M${q.fr[0]} ${fy - 8}v16" style="stroke:${COL.ink};stroke-width:3"/>`
      + `<path d="M${q.fr[0] + ox} ${q.fr[1]}L${q.br[0] + ox} ${q.br[1]}M${q.fr[0] + ox - 8} ${q.fr[1]}h16M${q.br[0] + ox - 8} ${q.br[1]}h16" style="stroke:${COL.ink};stroke-width:3"/>`
      + tag((q.fl[0] + q.fr[0]) / 2, fy + 28, '1 m', { size: fs })
      + (p ? tag(W - 6, (q.fr[1] + q.br[1]) / 2, '1 m', { size: fs, align: 'right' }) : tag((q.fr[0] + q.br[0]) / 2 + ox + 14, (q.fr[1] + q.br[1]) / 2, '1 m', { size: fs, align: 'left' })) + '</g>';
    // the wall clock: rim, face, hour ticks
    const [cx, cy, R] = g.clock, face = 'var(--sim-bg-surface)';
    s += `<g data-narr="clock">${Cast.shadow(cx + 4, cy + R + 6, R * 1.4)}<circle cx="${cx}" cy="${cy}" r="${R + 6}" style="fill:var(--sim-series-2);stroke:color-mix(in oklab, var(--sim-series-2) 55%, black);stroke-width:3"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${R}" style="fill:${face};stroke:${shade('var(--sim-bg-surface)', 70)};stroke-width:2"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), k = i % 3 ? 0.84 : 0.76; s += `<path d="M${r1(cx + c * R * k)} ${r1(cy + n * R * k)}L${r1(cx + c * R * 0.94)} ${r1(cy + n * R * 0.94)}" style="stroke:${COL.ink};stroke-width:${i % 3 ? 2 : 4};stroke-linecap:round"/>`; }
    s += '</g>';
    const rateTxt = this.stepIndex === 1 ? null : '1000 J every second';
    if (rateTxt) s += tag(g.rate[0], g.rate[1], rateTxt, { size: fs, align: p ? 'center' : 'right' });
    else s += tag(g.rate[0], g.rate[1], `= ${SIX}`, { size: fs + 2, align: p ? 'center' : 'right', w: 190 });
    let over = '';
    if (this.stepIndex === 0) over = `<button type="button" class="sq-btn" data-act="run" style="left:${g.btn[0]}px;top:${g.btn[1]}px"${this._go ? ' disabled' : ''}>${this._ran ? 'Run again' : 'Run one hour'}</button>`;
    return { svg: s, over };
  }

  // ------------------------------------------------------------ b2: the same energy twice
  _same(st) {
    const W = st.W, H = st.H, p = st.portrait, fs = p ? 22 : 26;
    const A = p ? { x: 0, y: 64, w: W, h: 270 } : { x: 0, y: 70, w: 280, h: 370 }, B = p ? { x: 0, y: 346, w: W, h: 254 } : { x: 280, y: 70, w: W - 280, h: 370 };
    this._A = A; this._B = B;
    let s = sky({ W, horizon: H, id: 'sq2', stars: false });
    s += `<rect x="0" y="${H - 40}" width="${W}" height="40" style="fill:${shade(Cast.LAND.concrete, 90)}"/>`;
    s += tag(W / 2, 32, SIX, { size: fs + 4, w: 150 });
    // left: the burner and pot base (static), contents drawn live
    const px = A.x + A.w * (p ? 0.42 : 0.42), base = A.y + A.h - (p ? 22 : 40), pw = p ? 150 : 170;
    this._pot = { x: px, base, w: pw, top: base - (p ? 92 : 126) };
    const steel = Cast.LAND.concrete, T = this._pot.top;
    s += `<g data-narr="pot"><ellipse cx="${px}" cy="${base + 14}" rx="${pw * 0.42}" ry="10" style="fill:${shade(steel, 40)}"/>`
      + `<path d="M${px - pw / 2} ${T}L${px - pw * 0.44} ${base}Q${px} ${base + 16} ${px + pw * 0.44} ${base}L${px + pw / 2} ${T}Z" style="fill:${steel};stroke:${shade(steel, 55)};stroke-width:3;stroke-linejoin:round"/>`
      + `<path d="M${px + pw * 0.18} ${T + 8}L${px + pw * 0.16} ${base - 4}L${px + pw * 0.42} ${base - 2}L${px + pw * 0.47} ${T + 8}Z" style="fill:${shade(steel, 80)}"/>`
      + `<path d="M${px - pw * 0.4} ${T + 10}L${px - pw * 0.36} ${base - 6}" style="stroke:${glossOf(steel, 50)};stroke-width:5;stroke-linecap:round"/>`
      + `<path d="M${px - pw / 2 - 26} ${T + 16}h26M${px + pw / 2} ${T + 16}h26" style="stroke:${shade(steel, 45)};stroke-width:8;stroke-linecap:round"/>`
      + `<ellipse cx="${px}" cy="${T}" rx="${pw / 2}" ry="${pw * 0.13}" style="fill:${shade(steel, 50)};stroke:${shade(steel, 40)};stroke-width:3"/></g>`;
    // right: the electricity meter on a wall board
    const mx = B.x + B.w / 2, my = B.y + (p ? 18 : 40), mw = p ? 190 : 176, mh = p ? 150 : 216, case_ = shade(Cast.LAND.concrete, 96);
    this._meter = { x: mx - mw / 2, y: my, w: mw, h: mh };
    s += `<g data-narr="meter">${Cast.shadow(mx + 6, my + mh + 6, mw * 1.05)}<rect x="${mx - mw / 2 - 10}" y="${my - 10}" width="${mw + 20}" height="${mh + 20}" rx="10" style="fill:${Cast.LAND.clay};stroke:${shade(Cast.LAND.clay, 55)};stroke-width:3"/>`
      + `<rect x="${mx - mw / 2}" y="${my}" width="${mw}" height="${mh}" rx="16" style="fill:${case_};stroke:${shade(case_, 55)};stroke-width:3"/>`
      + `<path d="M${mx - mw / 2 + 10} ${my + 8}h${mw - 20}" style="stroke:${glossOf(case_, 50)};stroke-width:4;stroke-linecap:round"/>`
      + `<rect x="${mx - mw / 2 + 16}" y="${my + mh * 0.5}" width="${mw - 32}" height="${mh * 0.32}" rx="10" style="fill:${shade(case_, 75)};stroke:${shade(case_, 55)};stroke-width:2"/></g>`;
    s += tag(mx, my + mh + (p ? 40 : 52), '1 unit', { size: fs });
    this._potTag = [A.x + 8, T - (p ? 86 : 124), fs];
    s += tag(px + pw / 2 + (p ? 44 : 50) + (p ? -2 : 0), T - (p ? 62 : 80), '100 \u00b0C', { size: fs, align: p ? 'right' : 'center' }).replace('<g', '<g id="sq-100" style="opacity:0"');
    return { svg: s };
  }

  // ------------------------------------------------------------ motion
  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st) return;
    const live = this.live, p = st.portrait, W = st.W, fs = p ? 22 : 26;
    t = Number.isFinite(t) ? t : live.t;
    if (this.stepIndex === 2) return this._sameLive(st, t);
    const g = this._geo(st), q = g.q, u = this._go ? clamp01(t / RUN_S) : this._u();
    const mid = [(q.fl[0] + q.fr[0] + q.bl[0] + q.br[0]) / 4, (q.fl[1] + q.bl[1]) / 2];
    sunBand(live, 'sun', [g.sun[0] + 20, g.sun[1] + 20], mid, { n: p ? 6 : 7, w: (q.fr[0] - q.fl[0]) * (p ? 0.6 : 0.5), glow: false, narr: { band: 'sunlight', absorbed: 'sunlight' } });
    // tiles warm with the energy taken in
    const warm = live.shape('warm', 'path');
    live.attrs(warm, { d: `M${q.bl[0]} ${q.bl[1]}L${q.br[0]} ${q.br[1]}L${q.fr[0]} ${q.fr[1]}L${q.fl[0]} ${q.fl[1]}Z`, style: `fill:${COL.heat};opacity:${r1(0.42 * u * 100) / 100}` });
    // clock: the elapsed wedge and the minute hand
    const [cx, cy, R] = g.clock, a = u * Math.PI * 2 - Math.PI / 2, wedge = live.shape('wedge', 'path'), hand = live.shape('hand', 'g');
    const big = u > 0.5 ? 1 : 0, ex = cx + Math.cos(a) * R * 0.9, ey = cy + Math.sin(a) * R * 0.9;
    live.attrs(wedge, { d: u >= 0.999 ? `M${cx - R * 0.9} ${cy}a${R * 0.9} ${R * 0.9} 0 1 0 ${R * 1.8} 0a${R * 0.9} ${R * 0.9} 0 1 0 ${-R * 1.8} 0Z` : u > 0 ? `M${cx} ${cy}L${cx} ${cy - R * 0.9}A${R * 0.9} ${R * 0.9} 0 ${big} 1 ${r1(ex)} ${r1(ey)}Z` : 'M0 0', style: `fill:${COL.sun};opacity:0.75` });
    hand.innerHTML = `<path d="M${cx} ${cy}L${r1(cx + Math.cos(a) * R * 0.8)} ${r1(cy + Math.sin(a) * R * 0.8)}" style="stroke:${COL.ink};stroke-width:5;stroke-linecap:round"/><circle cx="${cx}" cy="${cy}" r="6" style="fill:${COL.ink}"/>`;
    // seconds beside the clock, joules below it
    const secs = Math.round(3600 * u), sec = live.shape('secs', 'g'), cnt = live.shape('cnt', 'g');
    sec.innerHTML = p ? tag(cx - R - 14, cy, `${grp(secs)} s`, { size: fs, align: 'right' }) : tag(cx - R - 16, cy, `${grp(secs)} s`, { size: fs, align: 'right' });
    cnt.innerHTML = tag(g.cnt[0], g.cnt[1], `${grp(secs * 1000)} J`, { size: fs + 6, align: 'right', w: p ? 170 : 190 });
    if (this._go) {
      keep(live, { run: RUN_S + 0.2 });
      if (t >= RUN_S && !live.skipping) {
        this._go = false; this._ran = true;
        this.celebrate(g.clock[0], g.clock[1]);
        queueMicrotask(() => { this.repaint(); this.requestUiUpdate?.(); });
      }
    }
  }

  _sameLive(st, t) {
    const live = this.live, p = st.portrait, P = this._pot, M = this._meter;
    if (!P || !M) return;
    keep(live, { run: SAME_S + 0.2 });
    const u = clamp01(t / SAME_S), melt = clamp01(u / 0.36), heat = clamp01((u - 0.36) / 0.36), boil = clamp01((u - 0.72) / 0.1);
    // flame under the pot, flickering
    let fl = '';
    for (let i = 0; i < 7; i++) {
      const x = P.x - P.w * 0.34 + i * P.w * 0.113, h = 18 + 6 * Math.sin(t * 9 + i * 1.7);
      fl += `<path d="M${r1(x - 7)} ${P.base + 12}Q${r1(x - 4)} ${r1(P.base + 12 - h * 0.6)} ${r1(x)} ${r1(P.base + 12 - h)}Q${r1(x + 4)} ${r1(P.base + 12 - h * 0.6)} ${r1(x + 7)} ${P.base + 12}Z" style="fill:${COL.warm};stroke:${COL.heat};stroke-width:1.5"/>`;
    }
    const fg = live.shape('flame', 'g'); fg.innerHTML = fl; live.attrs(fg, { 'data-narr': 'pot' });
    // inside the pot: water rises as the ice melts, the block shrinks, then bubbles when it boils
    const T = P.top, rx = P.w / 2 - 8, ry = P.w * 0.11, wcol = COL.water, ice = 'var(--sim-ice)';
    let c = `<ellipse cx="${P.x}" cy="${T + 3}" rx="${r1(rx * (0.55 + 0.45 * melt))}" ry="${r1(ry * (0.55 + 0.45 * melt))}" style="fill:${wcol};opacity:${r1((0.25 + 0.75 * melt) * 100) / 100}"/>`;
    const k = Math.cbrt(Math.max(0, 1 - melt)), s = 64 * k;
    if (s > 2) {
      const x0 = P.x - s / 2, y0 = T + 6 - s, d = s * 0.32;
      c += `<path d="M${r1(x0)} ${r1(y0 + d)}h${r1(s)}v${r1(s)}h${r1(-s)}Z" style="fill:${shade(ice, 82)};stroke:${shade(ice, 55)};stroke-width:2.5;stroke-linejoin:round"/>`
        + `<path d="M${r1(x0)} ${r1(y0 + d)}l${r1(d)} ${r1(-d)}h${r1(s)}l${r1(-d)} ${r1(d)}Z" style="fill:${glossOf(ice, 70)};stroke:${shade(ice, 55)};stroke-width:2.5;stroke-linejoin:round"/>`
        + `<path d="M${r1(x0 + s)} ${r1(y0 + d)}l${r1(d)} ${r1(-d)}v${r1(s)}l${r1(-d)} ${r1(d)}Z" style="fill:${shade(ice, 68)};stroke:${shade(ice, 55)};stroke-width:2.5;stroke-linejoin:round"/>`;
    }
    if (boil > 0) for (let i = 0; i < 7; i++) {
      const bx = P.x + (i - 3) * rx * 0.26, by = T + 3 + ((i % 3) - 1) * ry * 0.4, br = (4 + 3 * Math.abs(Math.sin(t * 4 + i * 1.3))) * boil;
      c += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(br)}" style="fill:none;stroke:${glossOf(wcol, 40)};stroke-width:2.5"/>`;
    }
    const cg = live.shape('pot-in', 'g'); cg.innerHTML = c; live.attrs(cg, { 'data-narr': 'pot' });
    // the pot's tag names what is in it now: the ice, then the water heating, then the water boiling
    const [px0, py0, pfs] = this._potTag, pt = live.shape('pot-tag', 'g');
    pt.innerHTML = tag(px0, py0, melt < 1 ? '5 kg of ice' : boil < 0.5 ? 'water heating' : 'water boiling', { size: pfs, align: 'left' });
    if (boil > 0.5) riseUp(live, 'steam', P.x, T - 6, { w: P.w * 0.6, h: p ? 46 : 60, n: 3, run: SAME_S + 0.2 });
    // thermometer column rises from 0 C to 100 C while the water heats
    const tg = this.root.querySelector('#sq-100');
    const tl = live.shape('thermo', 'g');
    const tx0 = P.x + P.w / 2 + (p ? 44 : 50), ty0 = T - (p ? 40 : 56), thh = p ? 120 : 150;
    tl.innerHTML = Cast.thermometer(tx0, ty0, thh, heat, { narr: 'thermo' });
    if (tg) tg.style.opacity = heat >= 1 ? '1' : '0';
    // meter: the disc turns (a dark mark sweeping across the window) and the last digit rolls 0 -> 1
    const mx = M.x + M.w / 2, dw = M.w - 48, dy = M.y + M.h * 0.66, ang = t * 2.4;
    let m = `<ellipse cx="${mx}" cy="${r1(dy)}" rx="${r1(dw / 2)}" ry="9" style="fill:${glossOf(Cast.LAND.concrete, 70)};stroke:${shade(Cast.LAND.concrete, 50)};stroke-width:2"/>`;
    if (Math.sin(ang) > 0) m += `<rect x="${r1(mx + Math.cos(ang) * dw * 0.44 - 5)}" y="${r1(dy - 7)}" width="10" height="14" rx="2" style="fill:${COL.heat}"/>`;
    const wx = M.x + 22, wy = M.y + M.h * 0.14, ww = M.w - 44, wh = M.h * 0.24, cw = ww / 5, fsz = Math.round(wh * 0.62), roll = u;
    m += `<defs><clipPath id="sq-win"><rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(ww)}" height="${r1(wh)}" rx="6"/></clipPath></defs>`
      + `<rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(ww)}" height="${r1(wh)}" rx="6" style="fill:color-mix(in oklab, var(--sim-strata-6) 70%, black)"/><g clip-path="url(#sq-win)">`;
    for (let i = 0; i < 5; i++) {
      const x = wx + cw * (i + 0.5);
      if (i < 4) m += `<text x="${r1(x)}" y="${r1(wy + wh * 0.72)}" text-anchor="middle" style="font:700 ${fsz}px var(--sim-font-display);fill:var(--sim-ice)">0</text>`;
      else for (const [dg, off] of [['0', 0], ['1', 1]]) m += `<text x="${r1(x)}" y="${r1(wy + wh * 0.72 + (off - roll) * wh)}" text-anchor="middle" style="font:700 ${fsz}px var(--sim-font-display);fill:${COL.sun}">${dg}</text>`;
      if (i) m += `<path d="M${r1(wx + cw * i)} ${r1(wy)}v${r1(wh)}" style="stroke:${shade('var(--sim-bg-surface)', 40)};stroke-width:1.5"/>`;
    }
    m += '</g>';
    const mg = live.shape('meter', 'g'); mg.innerHTML = m; live.attrs(mg, { 'data-narr': 'meter' });
  }
}
