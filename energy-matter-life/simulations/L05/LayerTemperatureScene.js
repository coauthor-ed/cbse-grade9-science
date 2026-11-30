// LayerTemperatureScene - temperature against height (blk-l05-s05, 3 beats). Rebuilt on the cast: the layer column
// (EmlFlow layerColumn, cut at about 55 km) is the height axis, a mountain with a hill town beside it. The temperature
// line is drawn inside the column, colder to the left, warmer to the right.
// b0: a reading point climbs the troposphere and falls 6.5 C per km (20 C at the ground, -58 C at 12 km). Above 12 km
//     nothing is drawn until the learner presses Falls or Rises; then the real line draws (it rises).
// b1: UV rays end in the ozone band, the band warms, the line turns at 12 km and rises through the stratosphere.
// b2: warm air lying on cold air at 12 km: a sharp boundary, up and down arrows stop at it.
// Predict setup (hostRole 'setup'): b0 without any answer.
import { SvgScene, fill, stroke, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, keep, tag, layerColumn, uvRays, sky, clamp01, spring } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((idx) => [{ idx, dwellMs: null }]);
const f = (v) => (Math.round(v * 10) / 10).toString();
const DEG = '&#176;C';
const LINE = 'var(--sim-series-1)';
// 20 C at the ground, 6.5 C colder per km to 12 km (-58 C), then warmer with height (no number above 12 km).
const tempAt = (km) => (km <= 12 ? 20 - 6.5 * km : -58 + 1.3 * (km - 12));
const CLIMB = 4;

const CSS = Cast.CAST_CSS + `
.lt-row { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 4px 0 10px; flex-wrap: wrap; }
.lt-chip { min-height: 52px; min-width: 120px; padding: 4px 18px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.lt-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.lt-chip:active { transform: translateY(3px); }
.lt-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class LayerTemperatureScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 472;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 542;
  static CONTROLS = [];
  static ARIA_LABEL = 'A mountain with a hill town beside a column of air from the ground to 50 kilometres. The temperature falls by about 6.5 degrees Celsius for each kilometre, from 20 degrees at the ground to about minus 58 at 12 kilometres. Above that, in the stratosphere, ozone absorbs UV rays and the temperature rises with height, so warmer air lies on top of colder air at 12 kilometres.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 440 : 370; }

  async setup() {
    this._guess = null; this._shownAt = null;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-guess]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 0 || this.hostRole === 'setup') return;
      this._guess = b.dataset.guess; this._shownAt = this.clock;
      this.play(RUN); this.repaint();
      if (!this._found) { this._found = true; this.after(1.8, () => this.celebrate()); }
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._guess = null; this._shownAt = null; this.play(RUN); }
  busy() { return false; }

  _geo(st) {
    const W = st.W, H = st.H, P = st.portrait, y0 = H - (P ? 42 : 44), top = P ? 22 : 26;
    const U = (y0 - top) / 0.76, h = Math.max(U + 14, U / 0.95), cx0 = P ? 104 : 178, cw = W - cx0 - (P ? 52 : 70);
    const C = { x: cx0, y: y0 - U, w: cw, h };
    return { W, H, P, y0, C, size: P ? 16 : 20, ks: P ? 15 : 20, mtn: { x: P ? 50 : 86, w: P ? 116 : 190 } };
  }

  paint(st) {
    const W = st.W, H = st.H, P = st.portrait, s = this.stepIndex, G = this._geo(st);
    const C = layerColumn({ ...G.C, id: 'ltc', labels: false, things: false, ozone: true, dim: s === 0 ? ['stratosphere', 'upper', 'ozone'] : s === 1 ? ['troposphere', 'upper'] : ['upper', 'ozone'] });
    this.C = C; this.G = G;
    const yA = C.yAt, y0 = yA(0), y12 = yA(12), b = C.box, z = G.size;
    const xT = (T) => b.x + 18 + (b.w - 36) * (T + 70) / 100;
    this.xT = xT;
    let svg = `<defs><clipPath id="lt-clip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#lt-clip)">`
      + sky({ W, horizon: H, id: 'lts', stars: true });
    // the mountain with a town on the plain and a hill town at 2 km
    const M = G.mtn, mh = y0 - yA(8.8);
    svg += Cast.everest(M.x, y0 + 2, M.w, mh, { id: 'lt-ev', snow: 0.7 });
    svg += `<g class="ec-land"><rect x="0" y="${f(y0)}" width="${W}" height="${f(H - y0)}" ${fill(COL.land)}/><rect x="0" y="${f(y0 + 10)}" width="${W}" height="${f(H - y0)}" ${fill(shade(COL.land, 78))}/><path d="M0 ${f(y0 + 1.5)}H${W}" ${stroke(glossOf(COL.land, 45), 3)}/></g>`;
    const hk = 2, hx = M.x + M.w / 2 - (M.w / 2 - M.w * 0.04) * (hk / 8.8) - (P ? 16 : 26), hy = yA(hk);
    this.town = { hx, hy };
    svg += `<g data-narr="town"><ellipse cx="${f(hx)}" cy="${f(hy + 3)}" rx="${P ? 22 : 34}" ry="7" ${fill(Cast.LAND?.grass ?? COL.land)}/>`
      + Cast.mudHouse(hx - (P ? 8 : 12), hy + 3, P ? 0.2 : 0.28) + Cast.concreteHouse(hx + (P ? 9 : 14), hy + 3, P ? 0.16 : 0.22) + '</g>';
    svg += Cast.mudHouse(P ? 14 : 22, y0 + 3, P ? 0.2 : 0.28) + Cast.concreteHouse(P ? 34 : 52, y0 + 3, P ? 0.16 : 0.22);
    svg += C.svg;
    // km on the right of the column
    const kx = b.x + b.w + 8, km = (yy, t) => `<text x="${f(kx)}" y="${f(yy + G.ks * 0.34)}" style="font:600 ${G.ks}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${t}</text>`;
    svg += `<g data-narr="km">${km(y0, '0 km')}${km(y12, '12 km')}${km(yA(50), '50 km')}</g>`;
    // colder / warmer under the column
    svg += tag(b.x + 4, H - 18, '&#8592; colder', { size: P ? 15 : 18, align: 'left', tone: COL.cool })
      + tag(b.x + b.w - 4, H - 18, 'warmer &#8594;', { size: P ? 15 : 18, align: 'right', tone: COL.warm });
    if (s === 2) svg += this._layers(W, P, C, G);
    return { svg: svg + '</g>', over: '', head: s === 0 && this.hostRole !== 'setup' ? this._chips() : '' };
  }

  _chips() {
    const b = (id, label) => `<button type="button" class="tap btn lt-chip" data-guess="${id}" aria-pressed="${this._guess === id}">${label}</button>`;
    return `<div class="lt-row">${b('fall', 'Falls')}${b('rise', 'Rises')}</div>`;
  }

  // b2: warm air above, cold air below, the boundary at 12 km.
  _layers(W, P, C, G) {
    const b = C.box, y12 = C.yAt(12), y50 = C.yAt(50), y0 = C.yAt(0);
    let s = `<g data-narr="boundary"><rect x="${f(b.x)}" y="${f(y50)}" width="${f(b.w)}" height="${f(y12 - y50)}" ${fill(COL.warm, 'opacity:0.2')}/>`
      + `<rect x="${f(b.x)}" y="${f(y12)}" width="${f(b.w)}" height="${f(y0 - y12)}" ${fill(COL.cool, 'opacity:0.16')}/>`
      + `<path d="M${f(b.x)} ${f(y12)}H${f(b.x + b.w)}" ${stroke(shade(COL.rim, 60), 9, 'opacity:0.5')}/><path d="M${f(b.x)} ${f(y12)}H${f(b.x + b.w)}" ${stroke(glossOf(COL.warm, 30), 5)}/>`;
    s += tag(b.x + b.w * 0.5, C.yAt(44), 'warmer air on top', { size: G.size, tone: COL.warm })
      + tag(b.x + b.w * 0.5, C.yAt(4), 'colder air below', { size: G.size, tone: COL.cool });
    return s + '</g>';
  }

  // ------------------------------------------------------------ motion
  animate(st, t) {
    const L = this.live, s = this.stepIndex, C = this.C, xT = this.xT, G = this._geo(st);
    if (!C || !xT) return;
    keep(L, { run: RUN });
    const yA = C.yAt, z = G.size, P = G.P;
    const path = (a, b) => { let d = ''; for (let k = a; k <= b + 1e-6; k += 0.5) d += `${d ? 'L' : 'M'}${f(xT(tempAt(k)))} ${f(yA(k))}`; return d; };
    const lineEl = (key, d, narr, op = 1) => {
      const g = L.shape(key, 'g'); L.attrs(g, { 'data-narr': narr, style: `opacity:${op}` });
      L.attrs(L.shape(`${key}:r`, 'path', { parent: g }), { d, style: `fill:none;stroke:${shade(LINE, 55)};stroke-width:9;stroke-linecap:round;stroke-linejoin:round` });
      L.attrs(L.shape(`${key}:c`, 'path', { parent: g }), { d, style: `fill:none;stroke:${glossOf(LINE, 20)};stroke-width:5;stroke-linecap:round;stroke-linejoin:round` });
    };
    const dot = (key, km, text, narr, side) => {
      const x = xT(tempAt(km)), y = yA(km), g = L.shape(key, 'g');
      const w = String(text).replace(/&#\d+;/g, 'x').length * z * 0.56 + 22, sd = side ?? (x - C.box.x > C.box.w * 0.5 ? -1 : 1);
      L.attrs(g, { 'data-narr': narr });
      L.attrs(L.shape(`${key}:c`, 'circle', { parent: g }), { cx: f(x), cy: f(y), r: 11, style: `fill:${glossOf(LINE, 35)};stroke:${shade(LINE, 55)};stroke-width:3` });
      L.attrs(L.shape(`${key}:t`, 'g', { parent: g, html: tag(0, 0, text, { size: z, align: sd > 0 ? 'left' : 'right', tone: LINE }) }), { transform: `translate(${f(x + sd * 18)} ${f(y + (km > 10.5 ? 20 : 0))})` });
    };
    if (s === 0) {
      const u = clamp01(t / CLIMB), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, k = 12 * e;
      lineEl('trop', path(0, Math.max(0.01, k)), 'lapse');
      const T = Math.round(tempAt(k));
      dot('pt', k, `${T} ${DEG}`, 'lapse');
      const g6 = L.shape('rate', 'g', { html: tag(0, 0, `6.5 ${DEG} per km`, { size: P ? 15 : 20, align: 'left', tone: LINE }) });
      L.attrs(g6, { 'data-narr': 'lapse', transform: `translate(${f(C.box.x + 8)} ${f(yA(P ? 1.2 : 1.6))})`, style: `opacity:${f(clamp01((k - 4) / 1.2))}` });
      // the hill town reads its own temperature when the point passes 2 km
      const tw = L.shape('town', 'g', { html: tag(0, 0, `7 ${DEG}`, { size: z, align: 'right', tone: LINE }) });
      // at the town's own level (2 km), just left of its houses
      L.attrs(tw, { 'data-narr': 'lapse', transform: `translate(${f(this.town.hx - (P ? 22 : 34))} ${f(this.town.hy - (P ? 9 : 12))})`, style: `opacity:${f(clamp01((k - 2) / 0.6))}` });
      if (this.hostRole !== 'setup' && !this._guess) {
        const q = L.shape('ask', 'g', { html: tag(0, 0, 'And above 12 km?', { size: z }) });
        L.attrs(q, { transform: `translate(${f(C.box.x + C.box.w / 2)} ${f(yA(26))})`, style: `opacity:${f(clamp01((t - CLIMB) / 0.5))}` });
      } else if (this._guess) {
        const d0 = this._shownAt ?? 0, g = clamp01((t - d0 - 0.3) / 1.4);
        lineEl('strat', path(12, 12 + 38 * Math.max(0.02, g)), 'rise', g > 0 ? 1 : 0);
        const msg = this._guess === 'rise' ? 'Yes: it rises' : 'It rises';
        const r = L.shape('res', 'g', { html: tag(0, 0, msg, { size: z, tone: COL.warm }) });
        L.attrs(r, { 'data-narr': 'rise', transform: `translate(${f(xT(tempAt(34)) - 14)} ${f(yA(38))})`, style: `opacity:${f(clamp01((t - d0 - 1.4) / 0.5))}` });
        L.attrs(L.shape('ask', 'g'), { style: 'opacity:0' });
      }
    } else if (s === 1) {
      lineEl('trop', path(0, 12), 'lapse', 0.55);
      const b = C.box, oz = (C.ozoneY0 + C.ozoneY1) / 2;
      uvRays(L, 'uv', [b.x + b.w * 0.7, 6], [b.x + b.w * 0.45, yA(0)], { stopY: oz, pass: 0, n: 5, w: b.w * 0.36, band: { y0: C.ozoneY0, y1: C.ozoneY1 }, narr: { rays: 'ozone', band: 'ozone' } });
      const g = clamp01((t - 1.3) / 1.4);
      lineEl('strat', path(12, 12 + 38 * Math.max(0.02, g)), 'rise', g > 0 ? 1 : 0);
      const tg = L.shape('oz', 'g', { html: tag(0, 0, P ? 'ozone' : 'ozone layer', { size: z, align: 'right', tone: 'var(--sim-series-5)' }) + tag(0, -z * 2.2, 'UV rays', { size: z, align: 'right', tone: 'var(--sim-series-5)' }) });
      L.attrs(tg, { 'data-narr': 'ozone', transform: `translate(${f(b.x - 8)} ${f(oz)})`, style: `opacity:${f(clamp01((t - 0.9) / 0.5))}` });
      const rt = L.shape('rt', 'g', { html: tag(0, 0, 'warmer up here', { size: P ? 15 : 18, align: 'right', tone: COL.warm }) });
      // beside the turn of the line, never on the 12 km line or its label: landscape outside the column on the left
      // (under the ozone tags); portrait in the gap between the ozone band and the 12 km line
      const rtx = P ? b.x + b.w - 6 : b.x - 8, rty = P ? (C.ozoneY1 + yA(12)) / 2 - 1 : yA(12) - 4;
      L.attrs(rt, { 'data-narr': 'rise', transform: `translate(${f(rtx)} ${f(rty)})`, style: `opacity:${f(clamp01((t - 2.6) / 0.5))}` });
    } else if (s === 2) {
      // air moving up from below and down from above, both stopping at 12 km
      const b = C.box, y12 = yA(12), gA = L.shape('arr', 'g');
      L.attrs(gA, { 'data-narr': 'boundary' });
      [[0.2, 1, COL.warm], [0.78, 1, COL.warm], [0.4, -1, COL.cool], [0.6, -1, COL.cool]].forEach(([fx, dir, col], i) => {
        // dir 1: up from below; -1: down from above. Each moves to the line, stops, fades, repeats.
        const ph = ((t * 0.45 + i * 0.27) % 1), m = spring(Math.min(1, ph / 0.55)), x = b.x + b.w * fx;
        const from = dir > 0 ? y12 + 50 : y12 - 50, to = dir > 0 ? y12 + 8 : y12 - 8, yy = from + (to - from) * m;
        const op = ph < 0.8 ? 1 : 1 - (ph - 0.8) / 0.2, A = dir > 0 ? 'M-9 40L9 40L9 18L18 18L0 0L-18 18L-9 18Z' : 'M-9 -40L9 -40L9 -18L18 -18L0 0L-18 -18L-9 -18Z';
        L.attrs(L.shape(`a${i}`, 'path', { parent: gA }), { d: A, transform: `translate(${f(x)} ${f(yy)})`,
          style: `fill:${col};stroke:${shade(col, 60)};stroke-width:2.5;stroke-linejoin:round;opacity:${f(op)}` });
      });
    }
  }
}
