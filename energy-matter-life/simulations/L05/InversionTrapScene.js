// InversionTrapScene - one warm parcel of air (blk-l05-s06, 3 beats). Rebuilt on the cast (EmlFlow parcelRise, sky,
// cloud, rainFall; EmlCast plain). Made-up numbers (the slide says so, and a tag says "made up" once per frame):
// air at the ground 20 C, 6.5 C colder per km to 12 km (-58 C), then 1.3 C warmer per km (-55 C at 14 km, as in
// LayerTemperatureScene); the parcel starts at 32 C and cools about 7.3 C per km: -56 C at 12 km (still warmer than
// -58), -71 C at 14 km (cooler than -55), so it stops and spreads out sideways.
// Column: b0 shows 0-13.5 km, b1 zooms to 9.5-16 km (the stop is the subject), b2 shows 0-16 km.
// b0: the parcel waits at the ground (heat rising under it); "Let it rise" sends it up to 12 km, two tags beside it.
// b1: from 12 km it climbs to 14 km, is now cooler than the air around it, stops and spreads both ways (arrows).
// b2: the whole sky: cloud, rain and a storm all below 12 km, a warm lid at 12 km, calm stratosphere above.
import { SvgScene, fill, stroke, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, keep, tag, sky, cloud, parcelRise, heatOut, rainFall, clamp01 } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((idx) => [{ idx, dwellMs: null }]);
const f = (v) => (Math.round(v * 10) / 10).toString();
const DEG = '&#176;C';
const TOP = 16;
const around = (z) => (z <= 12 ? 20 - 6.5 * z : -58 + 1.3 * (z - 12));
const parcelT = (z) => (z <= 12 ? 32 - (88 / 12) * z : -56 - 7.5 * (z - 12));
const spring01 = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.cos(u * Math.PI * 1.5) * (1 - u) ** 1.5);
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);
const RISE = 4, CLIMB2 = 2.4;

const CSS = Cast.CAST_CSS + `
.it-row { display: flex; justify-content: center; gap: 14px; padding: 4px 0 10px; }
.it-chip { min-height: 52px; min-width: 150px; padding: 4px 20px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); background: var(--sim-accent);
  border: calc(3px * var(--look-rim, 1)) solid color-mix(in oklab, var(--sim-accent) 60%, black); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.it-chip:active { transform: translateY(3px); }
.it-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class InversionTrapScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 472;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 522;
  static CONTROLS = [];
  static ARIA_LABEL = 'A warm parcel of air rises from the ground and cools. Made-up numbers: it starts at 32 degrees Celsius while the air around is 20. At 12 kilometres it is minus 56 and the air around it minus 58, so it is still warmer and goes on rising. Above 12 kilometres the air around it gets warmer: at 14 kilometres the parcel is minus 71 and the air around it minus 55, so it stops and spreads out sideways. So clouds, rain and storms stay below 12 kilometres and the stratosphere is calm.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 420 : 370; }

  async setup() {
    this._risen = false;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-go]');
      if (!b || !this.root.contains(b) || this.stepIndex > 1) return;
      this._risen = true;
      this.clockReset?.(); this.play(RUN); this.repaint();
      if (!this._found) { this._found = true; this.after((this.stepIndex === 0 ? RISE : CLIMB2) + 0.8, () => this.celebrate()); }
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._risen = false; this.play(RUN); }
  busy() { return false; }

  _geo(st, s = this.stepIndex) {
    const P = st.portrait, W = st.W, H = st.H, gy = H - (P ? 54 : 56), top = 18, zTop = s === 0 ? 13.5 : TOP;
    // b1 zooms in on 9.5-16 km (no ground): the climb from 12 to 14 km and the stop fill the stage
    const yA = s === 1 ? (z) => H - (z - 9.5) * H / 6.5 : (z) => gy - (gy - top) * z / zTop;
    const px = Math.round(W * (s === 1 ? (P ? 0.5 : 0.3) : (P ? 0.22 : 0.36)));
    return { W, H, P, gy: s === 1 ? H + 40 : gy, yA, px, r: P ? 38 : 46, z: P ? 18 : 20, trav: P ? 22 : 30 };
  }

  // the air bubble of parcel() without its tag (the tags are placed by this scene); sx, sy stretch it when it spreads
  _bubble(r, wk, sx = 1, sy = 1) {
    const col = `color-mix(in oklab, ${COL.warm} ${Math.round(clamp01(wk) * 100)}%, ${COL.cool})`;
    return `<g transform="scale(${f(sx)} ${f(sy)})"><circle r="${f(r * 1.12)}" ${fill(col, 'opacity:0.14')}/>`
      + `<circle r="${r}" ${fill(`color-mix(in oklab, ${col} 30%, transparent)`, `stroke:${col};stroke-width:3;stroke-opacity:0.75`)}/>`
      + `<circle cy="${f(r * 0.2)}" r="${f(r * 0.72)}" ${fill(col, 'opacity:0.14')}/>`
      + `<path d="M${f(-r * 0.62)} ${f(-r * 0.3)}A${f(r * 0.7)} ${f(r * 0.7)} 0 0 1 ${f(-r * 0.1)} ${f(-r * 0.68)}" ${stroke(glossOf(col, 25), 5, 'opacity:0.85')}/></g>`;
  }

  paint(st) {
    const G = this._geo(st), { W, H, P, gy, yA } = G, s = this.stepIndex, y12 = yA(12);
    let svg = `<defs><clipPath id="it-clip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="it-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.warm};stop-opacity:0.04"/><stop offset="1" style="stop-color:${COL.warm};stop-opacity:0.26"/></linearGradient>`
      + `<linearGradient id="it-tro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.cool};stop-opacity:0.16"/><stop offset="1" style="stop-color:${COL.warm};stop-opacity:0.2"/></linearGradient></defs>`
      + `<g clip-path="url(#it-clip)">` + sky({ W, horizon: Math.min(H, gy + 4), id: 'its', stars: true });
    // the air around: warm near the ground, cold up at 12 km (troposphere tint)
    svg += `<rect x="0" y="${f(y12)}" width="${W}" height="${f(Math.max(0, Math.min(H, gy) - y12))}" style="fill:url(#it-tro)"/>`;
    // the stratosphere: air warmer with height, a calm tint, a warm lid along 12 km
    svg += `<g data-narr="stratosphere"><rect x="0" y="0" width="${W}" height="${f(y12)}" ${fill('color-mix(in oklab, var(--sim-series-5) 22%, transparent)')}/>`
      + `<rect x="0" y="0" width="${W}" height="${f(y12)}" style="fill:url(#it-lid);transform:scaleY(-1);transform-origin:0 ${f(y12 / 2)}px"/></g>`;
    if (s !== 1) svg += Cast.landscape({ kind: 'plain', x: -30, y: gy - 12, w: W + 60, h: H - gy + 14, id: 'itp', cols: 4 }).svg;
    if (s === 2) svg += this._weather(G);
    const lidW = s === 2 ? 9 : 4;
    svg += `<g data-narr="lid"><path d="M0 ${f(y12)}H${W}" ${stroke(shade(COL.rim, 60), lidW + 4, 'opacity:0.35')}/><path d="M0 ${f(y12)}H${W}" ${stroke(s === 2 ? glossOf(COL.warm, 25) : 'var(--sim-ice)', lidW, s === 2 ? '' : 'stroke-dasharray:12 9')}/></g>`;
    const kz = P ? 15 : 19;
    // the height, above the line at the right: clear of the parcel at the lid and of its tags
    svg += `<text x="${W - 10}" y="${f(y12 - 8)}" text-anchor="end" style="font:600 ${kz}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">12 km</text>`;
    if (s < 2) svg += tag(W - 8, H - 22, 'numbers made up', { size: P ? 15 : 18, align: 'right', alpha: 0.9 });
    return { svg: svg + '</g>', over: '', head: s < 2 ? `<div class="it-row"><button type="button" class="tap btn it-chip" data-go="1">${this._risen ? 'Again' : 'Let it rise'}</button></div>` : '' };
  }

  // b2: weather below the lid, calm above it
  _weather(G) {
    const { W, P, gy, yA } = G, y12 = yA(12), z = G.z;
    let s = `<g data-narr="weather">`;
    s += cloud(W * 0.2, yA(2.2), P ? 0.62 : 0.8);
    // the storm cloud: a tower whose top flattens under the lid
    // portrait: the same tall tower squeezed sideways so it reaches the lid and leaves room for the tag
    const tx = W * (P ? 0.8 : 0.62), ts = Math.min(1.25, (gy - y12) / 190);
    s += `<g transform="translate(${f(tx)} 0) scale(${P ? 0.7 : 1} 1) translate(${f(-tx)} 0)">` + cloud(tx, yA(2.6), ts, { kind: 'tower' }) + '</g>';
    const aw = (P ? 130 : 230), ay = y12 + 14;
    s += `<path d="M${f(tx - aw / 2)} ${f(ay + 18)}Q${f(tx - aw / 2 + 10)} ${f(ay)} ${f(tx - aw / 4)} ${f(ay + 2)}H${f(tx + aw / 4)}Q${f(tx + aw / 2 - 10)} ${f(ay)} ${f(tx + aw / 2)} ${f(ay + 18)}Q${f(tx)} ${f(ay + 30)} ${f(tx - aw / 2)} ${f(ay + 18)}Z" ${fill(COL.cloud, `stroke:${shade(COL.cloud, 70)};stroke-width:3`)}/>`
      + `<path d="M${f(tx - aw / 3)} ${f(ay + 6)}H${f(tx + aw / 3)}" ${stroke(glossOf(COL.cloud, 50), 4, 'opacity:0.8')}/>`;
    // lightning under the storm cloud
    const lx = tx + 6, ly = yA(2.2);
    s += `<path d="M${f(lx)} ${f(ly)}l-14 30h12l-10 30 28 -38h-13l11 -22z" ${fill('var(--sim-warning)', `stroke:${shade('var(--sim-warning)', 60)};stroke-width:2.5;stroke-linejoin:round`)}/>`;
    s += '</g>';
    s += `<g data-narr="calm">${tag(W * 0.5, yA(14.2), 'Stratosphere: calm', { size: z, tone: 'var(--sim-series-5)' })}</g>`;
    s += `<g data-narr="weather">${tag(10, yA(P ? 8.6 : 7.4), 'nearly all weather', { size: P ? 17 : z, align: 'left', tone: COL.cool })}</g>`;
    return s;
  }

  animate(st, t) {
    const G = this._geo(st), { W, P, gy, yA, px, r, z } = G, L = this.live, s = this.stepIndex;
    keep(L, { run: RUN });
    const tagAround = (zz, y) => {
      // below the parcel's own 24 px tag (height 36 + lip), with a clear gap
      const g = L.shape('ar', 'g', { html: tag(0, 0, `air around it ${Math.round(around(zz))} ${DEG}`, { size: z, align: 'left', tone: COL.cool }) });
      L.attrs(g, { 'data-narr': 'parcel', transform: `translate(${f(px + r + 10)} ${f(y + 30 + z * 0.74)})` });
    };
    const ptext = (zz) => `parcel ${Math.round(parcelT(zz))} ${DEG}`;
    const tone = (zz) => (parcelT(zz) > around(zz) ? 1 : 0.15);
    if (s === 0) {
      // at 12 km the parcel's top touches the lid: its tags sit under the 12 km line, never on it
      const yEnd = yA(12) + r + 6;
      if (!this._risen) {
        heatOut(L, 'ho', px - 40, gy - 2, 80, { strength: 0.7, h: 34, n: 3 });
        const bob = 3 * Math.sin(t * 2.2), y = yA(0) - r - 40 + bob;
        parcelRise(L, 'pr', [[px, y], [px, y - 0.01]], { r, temp: ptext(0), tone: 1, dur: 0.01 });
        tagAround(0, y);
      } else {
        const z0 = 0, z1 = 12, y0 = yA(0) - r - 40;
        parcelRise(L, 'pr', [[px, y0], [px, yEnd]], { r, dur: RISE, temp: (e) => ptext(z0 + (z1 - z0) * e), tone: (e) => tone(z0 + (z1 - z0) * e) });
        const e = ease(clamp01(t / RISE)), y = y0 + (yEnd - y0) * e;
        tagAround(z0 + (z1 - z0) * e, y);
      }
    } else if (s === 1) {
      // zoomed column: from 12 km (top at the lid) up to 14 km, then it stops and spreads both ways
      const H = st.H, y0 = yA(12) + r * 0.6, y1 = yA(14), e = ease(clamp01(t / CLIMB2)), y = y0 + (y1 - y0) * e, zz = 12 + 2 * e;
      const sg = clamp01((t - CLIMB2) / 0.5), sp = spring01(sg), tr = G.trav;
      const g = L.shape('b1', 'g');
      L.attrs(g, { 'data-narr': 'parcel' });
      L.attrs(L.shape('b1t', 'path', { parent: g }), { d: `M${f(px)} ${f(y0)}V${f(y + r)}`, style: `fill:none;stroke:${COL.cool};stroke-width:3;stroke-dasharray:3 10;stroke-linecap:round;opacity:0.55` });
      L.attrs(L.shape('b1p', 'g', { parent: g, html: this._bubble(r, tone(zz), 1 + 0.22 * sp, 1 - 0.12 * sp) }), { transform: `translate(${f(px)} ${f(y)})` });
      // two arrows each way, moving apart from the bubble
      const A = 'M0 -8H-22V-17L-42 0L-22 17V8H0Z', sty = (o) => `fill:${COL.cool};stroke:${shade(COL.cool, 60)};stroke-width:2.5;stroke-linejoin:round;opacity:${f(sg * o)}`;
      for (const [k, ph0] of [['a', 0], ['b', 0.5]]) {
        const ph = (t * 0.6 + ph0) % 1, o = Math.sin(Math.PI * ph) ** 0.5, d = r * (1 + 0.22 * sp) + 8 + tr * ph;
        L.attrs(L.shape(`spl${k}`, 'path', { parent: g }), { d: A, transform: `translate(${f(px - d)} ${f(y1)})`, style: sty(o) });
        L.attrs(L.shape(`spr${k}`, 'path', { parent: g }), { d: A, transform: `translate(${f(px + d)} ${f(y1)}) scale(-1 1)`, style: sty(o) });
      }
      // tags: fixed places, clear of the arrows and of each other; numbers follow the climb
      const reach = r * 1.22 + 8 + tr + 44;
      const pt = tag(0, 0, ptext(zz), { size: z, align: P ? undefined : 'left', tone: tone(zz) > 0.5 ? COL.warm : COL.cool });
      const at = tag(0, 0, `air around it ${Math.round(around(zz))} ${DEG}`, { size: z, align: P ? undefined : 'left', tone: COL.cool });
      const [tx, ty1, ty2] = P ? [px, y1 + r + 28, y1 + r + 28 + z * 1.48 + 12] : [px + reach + 12, y1 - z * 0.74 - 6, y1 + z * 0.74 + 8];
      L.attrs(L.shape('t1', 'g', { parent: g, html: pt }), { transform: `translate(${f(tx)} ${f(ty1)})` });
      L.attrs(L.shape('t2', 'g', { parent: g, html: at }), { transform: `translate(${f(tx)} ${f(ty2)})` });
      L.attrs(L.shape('t3', 'g', { parent: g, html: tag(0, 0, 'stops at 14 km', { size: z, tone: COL.cool }) }), { transform: `translate(${f(px)} ${f(y1 - r - 14 - z * 0.74)})`, style: `opacity:${f(sg)}` });
    } else if (s === 2) {
      rainFall(L, 'rain', { x: W * 0.2 - 50, y: yA(2.2) + 4, w: 100, h: gy - yA(2.2) - 10 }, { n: 10 });
      rainFall(L, 'rain2', { x: W * (P ? 0.8 : 0.62) - 60, y: yA(2.6) + 4, w: 120, h: gy - yA(2.6) - 10 }, { n: 12 });
      // warm air still rising inside the troposphere, stopping under the lid
      const ph = (t * 0.35) % 1, y = yA(1) + (yA(10.8) - yA(1)) * ph, g = L.shape('up', 'g');
      L.attrs(g, { 'data-narr': 'weather', style: `opacity:${P ? 0 : f(Math.sin(Math.PI * ph) ** 0.6)}` });
      L.attrs(L.shape('upa', 'path', { parent: g }), { d: 'M-9 40L9 40L9 18L18 18L0 0L-18 18L-9 18Z', transform: `translate(${f(W * (P ? 0.9 : 0.45))} ${f(y)})`, style: `fill:${COL.warm};stroke:${shade(COL.warm, 60)};stroke-width:2.5;stroke-linejoin:round` });
    }
  }
}
