// TwoSurfacesScene - blk-l03-s01, 2 beats. A dark asphalt road and a pale paved path side by side under one Sun,
// a thermometer standing on each. Thermometer levels are relative (no numbers): by mid-afternoon the road has gained
// about four times what the path has (a drawn comparison, not a measurement).
//   step 0 dawn: low Sun at the left, both thermometers equal, no heat given out yet
//   step 1 the day runs from dawn to 3 pm (Sun climbs its arc, the road's column climbs faster, heat lines rise more
//          from the road); then the Sun is the Time of day handle: drag it along its arc (6 am to 6 pm)
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, sky, sun, tag, keep, sunBand, heatOut, clamp01 } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
const REST = 0.75;     // t: 0 = 6 am, 0.5 = noon, 0.75 = 3 pm, 1 = 6 pm
const RUN_IN = 2.6;    // seconds from dawn to 3 pm on arrival
const RUN_S = 16;
const r1 = (v) => Math.round(v * 10) / 10;
const ease = (u) => { u = clamp01(u); return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; };
const clockOf = (t) => { const hr = Math.round(6 + t * 12); return hr === 12 ? 'noon' : hr < 12 ? `${hr} am` : `${hr - 12} pm`; };
// heat taken in so far: grows through the day, a little past noon is the most
const heatOf = (t) => clamp01(Math.sin(Math.min(t, 0.8) / 0.8 * Math.PI / 2));

export class TwoSurfacesScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 454;
  static PORTRAIT_HEIGHT = 584;
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A dark road and a pale path lie under the same Sun. At dawn both thermometers read the same. As the Sun climbs, the road thermometer climbs far higher and heat rises from the road. Drag the Sun to change the time of day.';
  static CONTROLS = [];

  css() { return Cast.CAST_CSS + '.sv-stage { touch-action: pan-y; }'; }
  stageHeight(st) { return st.portrait ? 560 : 430; }

  async setup() { this._t = 0; this._set = false; await super.setup(); }
  enter(step) { this._set = false; this._t = step === 1 ? REST : 0; this.play(RUN_S); }
  busy() { return false; }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const hz = p ? 236 : 196, gy = hz + (p ? 52 : 44);
    return { W, H, p, hz, gy, fs: p ? 20 : 26, arc: { x0: W * 0.13, x1: W * 0.87, yLow: hz - (p ? 26 : 22), yTop: p ? 74 : 62 }, sr: p ? 24 : 30 };
  }
  _sunAt(g, t) {
    const a = g.arc, x = a.x0 + (a.x1 - a.x0) * t, y = a.yLow - Math.sin(t * Math.PI) * (a.yLow - a.yTop);
    return [x, y];
  }
  _now() {
    if (this.stepIndex !== 1) return 0;
    if (this._set) return this._t;
    return REST * ease((this.live?.t ?? RUN_IN) / RUN_IN);
  }

  // drag the Sun along its arc (step 1 only)
  pointerDown(pt) {
    if (this.stepIndex !== 1 || !this._g) return false;
    const g = this._g, [sx, sy] = this._sunAt(g, this._now());
    const near = Math.hypot(pt.x - sx, pt.y - sy) < g.sr + 34 || (pt.y < g.hz && pt.y > g.arc.yTop - 40);
    if (!near) return false;
    this._move(pt);
    return true;
  }
  pointerMove(pt) { this._move(pt); return false; }
  pointerUp() {}
  _move(pt) {
    const a = this._g.arc;
    this._set = true;
    this._t = clamp01((pt.x - a.x0) / (a.x1 - a.x0));
    this.wake?.();
  }

  paint(st) {
    const g = this._geo(st), W = g.W, H = g.H, mid = W / 2;
    this._g = g;
    let s = sky({ W, horizon: g.gy + 4, id: 'ts' });
    // far land: a low green rise with a tree line and two houses, so the strips sit in a real place
    const far = Cast.LAND.grass, farD = shade(far, 82);
    s += `<path d="M0 ${g.hz + 6}Q${W * 0.3} ${g.hz - 14} ${W * 0.62} ${g.hz}T${W} ${g.hz - 4}V${g.gy + 4}H0Z" style="fill:${glossOf(far, 88)};stroke:${farD};stroke-width:2"/>`;
    s += `<path d="M0 ${g.hz + 22}Q${W * 0.5} ${g.hz + 12} ${W} ${g.hz + 20}V${g.gy + 4}H0Z" style="fill:${far}"/>`;
    s += `<g class="ec-land">${Cast.tree(W * 0.3, g.hz + 8, g.p ? 52 : 62, { seed: 2 })}${Cast.tree(W * 0.38, g.hz + 10, g.p ? 40 : 48, { seed: 5 })}`
      + `${Cast.mudHouse(W * 0.6, g.hz + 12, g.p ? 0.36 : 0.42)}${Cast.tree(W * 0.86, g.hz + 8, g.p ? 56 : 66, { seed: 7, kind: 'broadleaf' })}</g>`;
    // the dashed path of the Sun across the sky (the handle runs on it in step 1)
    if (this.stepIndex === 1) {
      let d = '';
      for (let i = 0; i <= 24; i++) { const [x, y] = this._sunAt(g, i / 24); d += `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`; }
      s += `<path d="${d}" style="fill:none;stroke:${COL.rayRim};stroke-width:3;stroke-dasharray:4 10;stroke-linecap:round;opacity:0.6"/>`;
    }
    // the two surfaces, side by side, same far edge and depth
    s += `<g data-narr="road">${this._road(g, mid)}</g>`;
    s += `<g data-narr="path">${Cast.pavedPath(mid, g.gy, mid, H - g.gy, { rows: g.p ? 5 : 4 })}</g>`;
    s += `<path d="M${mid} ${g.gy}V${H}" style="stroke:${shade(Cast.LAND.concrete, 60)};stroke-width:3"/>`;
    // names beside each thermometer, low on each strip
    s += `<g data-narr="road">${tag(W * 0.25, H - (g.p ? 30 : 36), 'Dark road', { size: g.fs })}</g>`;
    s += `<g data-narr="path">${tag(W * 0.75, H - (g.p ? 30 : 36), 'Pale path', { size: g.fs })}</g>`;
    return { svg: s, floor: H };
  }

  // the cast road() with its lane running from the far edge towards the viewer, stopping above the name tag
  _road(g, mid) {
    return Cast.road(0, g.gy, mid, g.H - g.gy, { lane: 'along', laneStop: g.p ? 50 : 56 });
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const g = this._g;
    if (!st || !g) return;
    const live = this.live, W = g.W, mid = W / 2, now = this._now(), h = heatOf(now), step = this.stepIndex;
    keep(live, { run: RUN_S });
    const [sx, sy] = this._sunAt(g, now);
    // sunlight on each surface: the pale path sends more back (3 of 6), the road only 1 of 6
    const day = clamp01(Math.sin(now * Math.PI) * 1.4 + 0.25);
    const roadAt = [W * 0.25, g.gy + (g.H - g.gy) * 0.42], pathAt = [W * 0.75, g.gy + (g.H - g.gy) * 0.42];
    // each band covers the same stretch of ground (half a strip): its width across the rays is that stretch times
    // the sine of the Sun's height, so a low Sun cannot throw rays off the stage
    const foot = mid * 0.42, bwOf = (at) => foot * Math.abs(at[1] - sy) / Math.hypot(at[0] - sx, at[1] - sy);
    sunBand(live, 'sr', [sx, sy], roadAt, { n: 6, w: bwOf(roadAt), reflect: 0.17, surfaceY: roadAt[1], reflectLen: 50, narr: { band: 'road', reflected: 'road', absorbed: 'road' }, glow: false, run: RUN_S });
    sunBand(live, 'sp', [sx, sy], pathAt, { n: 6, w: bwOf(pathAt), reflect: 0.5, surfaceY: pathAt[1], reflectLen: 50, narr: { band: 'path', reflected: 'path', absorbed: 'path' }, glow: false, run: RUN_S });
    // the road warms in colour with the heat it has taken in (the path hardly changes)
    const inset = mid * 0.04, warm = live.shape('warm', 'path');
    live.attrs(warm, { d: `M${r1(inset)} ${g.gy}H${r1(mid - inset)}L${mid} ${g.H}H0Z`, 'data-narr': 'road', style: `fill:${COL.heat};opacity:${r1(0.3 * h * 100) / 100}` });
    for (const k of ['sr', 'sp']) live.attrs(live.shape(`${k}:in`, 'g'), { style: `opacity:${r1(day * 100) / 100}` });
    // heat given out: rising wavy lines, strong from the road, faint from the path
    if (step === 1 && h > 0.05) {
      heatOut(live, 'hr', mid * 0.3, roadAt[1] + 30, mid * 0.56, { strength: h, n: 4, h: g.p ? 130 : 150, narr: 'road', run: RUN_S });
      heatOut(live, 'hp', mid + mid * 0.2, pathAt[1] + 30, mid * 0.5, { strength: h * 0.22, n: 2, h: g.p ? 70 : 80, narr: 'path', run: RUN_S });
    } else { live.shape('hr:g', 'g').innerHTML = ''; live.shape('hp:g', 'g').innerHTML = ''; }
    // the Sun (the handle) with a grip ring in step 1
    const sg = live.shape('sun', 'g');
    sg.innerHTML = sun(r1(sx), r1(sy), g.sr, { id: 'ts', W, rays: false });
    live.attrs(sg, { 'data-narr': 'sun' });
    // thermometers: equal at dawn; the road gains about four times what the path gains
    const th = g.p ? 130 : 128, base = 0.16;
    const lr = base + 0.72 * h, lp = base + 0.18 * h;
    // each thermometer stands near the outer edge of its surface, so the asphalt and the slabs show beside it
    const edge = Math.max(g.p ? 30 : 40, mid * 0.15);
    const tr = live.shape('thr', 'g'); tr.innerHTML = Cast.thermometer(edge, g.gy + 14, th, lr); live.attrs(tr, { 'data-narr': 'road' });
    const tp = live.shape('thp', 'g'); tp.innerHTML = Cast.thermometer(W - edge, g.gy + 14, th, lp); live.attrs(tp, { 'data-narr': 'path' });
    // the Time of day reading, top left, beside nothing it could cover
    const tg = live.shape('clock', 'g');
    tg.innerHTML = tag(12, g.p ? 28 : 32, `Time of day: ${clockOf(now)}`, { size: g.fs, align: 'left' });
  }
}
