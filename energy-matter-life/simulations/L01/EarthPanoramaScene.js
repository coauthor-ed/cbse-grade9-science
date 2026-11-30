// EarthPanoramaScene - blk-l01-s08 (3 beats; an ask sits after beat 1). Beat 0: matter goes round: the
// valley from the cast, water drops on one closed loop (lake, up into the air, the cloud, snow on the peak,
// meltwater down the gully, back to the lake); Run sends them one lap and they come back to where they
// started. Beat 1: the Earth in space, India facing; a band of sunlight arrives from the Sun and the lit
// side warms. Beat 2: heat leaves the night side for space, one way; the arriving sunlight stays faint.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, cloud, loadGlobe, globe, CREDIT, COL, RUN, keep, grow, smooth, drop, sunBand, energyStream, riseUp, rainFall, heatToSpace } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const LAP = 9;           // seconds for one lap of the water
const r1 = (v) => Math.round(v * 10) / 10;
const N_DROPS = 7;
/** A snowflake centred on 0 0: six arms with side ticks, an ink rim under a white core. */
const FLAKE = (k) => {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), R = 14 * k, m = 8 * k, t = 5 * k;
    d += `M0 0L${r1(c * R)} ${r1(s * R)}`;
    for (const sg of [1, -1]) d += `M${r1(c * m)} ${r1(s * m)}L${r1(c * m + Math.cos(a + sg * 0.8) * t)} ${r1(s * m + Math.sin(a + sg * 0.8) * t)}`;
  }
  return `<path d="${d}" style="fill:none;stroke:${COL.ink};stroke-width:${r1(6 * k)};stroke-linecap:round"/>`
    + `<path d="${d}" style="fill:none;stroke:${COL.cloud};stroke-width:${r1(3 * k)};stroke-linecap:round"/>`;
};
const hash = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

const CSS = Cast.CAST_CSS + `
.ep-btn { position: absolute; transform: translate(-50%, -50%); min-height: 60px; padding: 6px 26px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 28px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill); box-shadow: 0 calc(5px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.ep-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.ep-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.ep-btn[disabled] { cursor: default; opacity: 0.7; }
.ep-credit { font: 600 16px var(--sim-font); fill: ${COL.cloud}; }
`;

export class EarthPanoramaScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Water going round a mountain valley and coming back, then the Earth with sunlight arriving and heat leaving for space.';
  static CONTROLS = [];

  // 580 wide: the host's column under the text is about 591 px at 1280, so the scene keeps its size
  static WIDTH = 580;
  static HEIGHT = 460;

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 540 : 436; }

  async setup() {
    this._go = false; this._found = false;
    try { this.g = await loadGlobe(); } catch (_) { this.g = null; }
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="run"]');
      if (!b || !this.root.contains(b) || this._go || this.stepIndex !== 0) return;
      this._go = true;
      this.clockReset?.(); this.play(LAP + 0.3);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter(step) { this._go = false; if (step) this.play(RUN); }
  busy() { return this._go; }

  // ------------------------------------------------------------ beat 0: the valley loop
  _box(st) {
    const W = st.W, H = st.H, p = st.portrait, y = p ? H * 0.3 : H * 0.27;
    return { kind: 'valley', x: p ? -W * 0.2 : -W * 0.02, y, w: p ? W * 1.45 : W * 1.04, h: H - y, id: 'epv', seed: 2 };
  }
  /** The loop the water takes, in the order it goes: up from the lake into the cloud, out of the cloud
   *  falling to the peak as snow, down the gully as meltwater, back into the lake. keys: where each step starts. */
  _route(st) {
    const L = this.L, lk = L.lake, [pl] = L.peaks, g = L.gullies[0], cl = this._cloud;
    const P = [[lk.x + lk.rx * 0.4, lk.y - lk.ry * 0.3], [cl.x + 34, cl.y + 10], [cl.x + 30, cl.y - 18], [cl.x - 30, cl.y - 18],
      [cl.x - 40, cl.y + 6], [pl[0] + 2, pl[1] + 12], ...g.slice(0, -1), [g[g.length - 1][0], g[g.length - 1][1]], [lk.x - lk.rx * 0.3, lk.y - lk.ry * 0.05]];
    const S = smooth(P, true, 10), cum = [0];
    for (let i = 1; i <= S.length; i++) { const a = S[i - 1], b = S[i % S.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const Ltot = cum[S.length], fr = (k) => cum[k * 10] / Ltot;
    // 0 rise, 1 in the cloud, 2 snow falling and lying on the peak, 3 meltwater down the gully and on to the lake
    const keys = [0, fr(1), fr(4), fr(6) + 0.02];
    const at = (u) => {
      const s0 = (((u % 1) + 1) % 1) * Ltot;
      let i = 1;
      while (i < S.length && cum[i] < s0) i++;
      const a = S[i - 1], b = S[i % S.length], q = (s0 - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
    };
    const d = S.map((q, i) => `${i ? 'L' : 'M'}${r1(q[0])} ${r1(q[1])}`).join('') + 'Z';
    return { P, d, keys, at, mid: (k) => at((keys[k] + (keys[k + 1] ?? 1)) / 2) };
  }
  _valley(st) {
    const W = st.W, H = st.H, p = st.portrait, b = this._box(st);
    const L = Cast.landscape({ ...b, snow: 0.8, lake: 0.8, grass: 1 });
    this.L = L;
    const [pl] = L.peaks, g = L.gullies[0];
    this._cloud = { x: Math.min(W - 100, pl[0] + (p ? 96 : 130)), y: Math.max(66, pl[1] - (p ? 40 : 46)) };
    const R = this._route(st);
    this._R = R;
    const gd = Cast.smooth(g);
    let svg = `<defs><clipPath id="epClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#epClip)">`
      + sky({ W, horizon: b.y + b.h * 0.62, id: 'eps' }) + L.svg
      // the gully the meltwater runs in: a shaded groove with water in it
      + `<g data-narr="gully"><path d="${gd}" style="fill:none;stroke:${Cast.LAND.rockShade};stroke-width:13;stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path d="${gd}" style="fill:none;stroke:${COL.water};stroke-width:6;stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path d="${gd}" style="fill:none;stroke:${COL.seaLit};stroke-width:2;stroke-linecap:round;stroke-dasharray:6 14;opacity:0.9"/></g>`
      + `<path data-narr="loop" d="${R.d}" style="fill:none;stroke:${COL.water};stroke-width:10;stroke-linejoin:round;opacity:0.22"/>`
      + `<path d="${R.d}" style="fill:none;stroke:${COL.water};stroke-width:3;stroke-dasharray:8 10;stroke-linejoin:round;opacity:0.6"/>`
      + cloud(this._cloud.x, this._cloud.y, p ? 0.66 : 0.8, { kind: 'cumulus' }) + '</g>';
    // step tags beside the path, on the side away from the loop
    const [rx, ry] = R.mid(0), [fx, fy] = R.at(R.keys[2] + (R.keys[3] - R.keys[2]) * 0.4), [mx, my] = R.at(R.keys[3] + 0.06);
    // a tag goes on its preferred side of the path, or the other side when it would leave the stage
    const tw = (t) => t.length * 14 + 36;
    const side = (x, y, t, pref) => {
      const left = pref === 'left' ? x - 24 - tw(t) > 6 : x + 24 + tw(t) > W - 6;
      return Cast.tagBeside(left ? x - 24 : x + 24, y, t, left ? 'left' : 'right', { gap: 0 });
    };
    let over = side(rx, ry, 'rises', 'right') + side(fx, fy - 6, 'falls as snow', 'left') + side(mx, my, 'melts', 'left');
    over += `<button type="button" class="ep-btn" data-act="run"${this._go ? ' disabled' : ''} style="left:${W - (p ? 66 : 84)}px;top:${p ? 38 : 42}px">Run</button>`;
    return { svg, over };
  }

  // ------------------------------------------------------------ beats 1, 2: the Earth in space
  _space(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const S = p ? { x: 58, y: 70, r: 38 } : { x: 62, y: 104, r: 44 };
    const G = p ? { cx: W * 0.55, cy: H * 0.6, r: Math.min(W * 0.4, 152) } : { cx: W - 184, cy: H * 0.53, r: 160 };
    this._S = S; this._G = G;
    let stars = '';
    for (let i = 0; i < 40; i++) stars += `<circle cx="${r1(hash(i) * W)}" cy="${r1(hash(i + 70) * H)}" r="${r1(1 + hash(i + 9) * 1.8)}" style="fill:${COL.cloud};opacity:${r1(0.35 + hash(i + 3) * 0.5)}"/>`;
    const E = globe(this.g, { cx: G.cx, cy: G.cy, r: G.r, lon: 78, lat: 12, sun: [20, 6], india: true, id: 'epg' });
    const svg = `<defs><clipPath id="epClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<clipPath id="epGlobe"><circle cx="${G.cx}" cy="${G.cy}" r="${G.r}"/></clipPath>`
      + `<radialGradient id="epWarm"><stop offset="0" style="stop-color:${COL.warm};stop-opacity:0.5"/><stop offset="0.55" style="stop-color:${COL.ray};stop-opacity:0.3"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`
      + `<g clip-path="url(#epClip)">${sky({ W, horizon: 0, id: 'eps', stars: false })}<rect width="${W}" height="${H}" style="fill:${COL.night}"/>${stars}`
      + `<g data-narr="sun">${sun(S.x, S.y, S.r, { id: 'eps', W })}</g>${E.svg}`
      + `<text class="ep-credit" x="${W - 12}" y="${H - 12}" text-anchor="end">${CREDIT}</text>${this.stepIndex === 1 ? this._leadSvg(G, p) : ''}</g>`;
    let over = '';
    if (this.stepIndex === 1) {
      // the warmed limb, with a short leader out to its tag
      const a = p ? [G.cx - G.r * 0.72, G.cy + G.r * 0.69] : [G.cx - G.r * 0.8, G.cy + G.r * 0.6];
      const e = p ? [a[0], a[1] + 34] : [a[0] - 34, a[1] + 38];
      over += Cast.tagBeside(e[0], e[1], 'warmed side', p ? 'below' : 'left', { gap: 2, tone: 'accent' });
      over += Cast.tagBeside(p ? S.x + S.r + 6 : S.x, p ? S.y : S.y - S.r - 8, 'sunlight', p ? 'right' : 'above', { gap: 6 });
    } else {
      // beside the heat lines, never on them: phone above where the upper line leaves, landscape under the lower one
      over += p ? Cast.tagBeside(W - 12, 40, 'heat to space', 'left', { gap: 0, tone: 'accent' })
        : Cast.tagBeside(G.cx + G.r * 0.55, G.cy - G.r - 30, 'heat to space', 'left', { gap: 0, tone: 'accent' });
    }
    return { svg, over };
  }

  _leadSvg(G, p) {
    const a = p ? [G.cx - G.r * 0.72, G.cy + G.r * 0.69] : [G.cx - G.r * 0.8, G.cy + G.r * 0.6];
    const e = p ? [a[0], a[1] + 34] : [a[0] - 34, a[1] + 38];
    return `<g data-narr="warm"><path d="M${r1(a[0])} ${r1(a[1])}L${r1(e[0])} ${r1(e[1])}" style="fill:none;stroke:${COL.warm};stroke-width:4;stroke-linecap:round"/>`
      + `<circle cx="${r1(a[0])}" cy="${r1(a[1])}" r="6" style="fill:${COL.warm};stroke:${COL.cloud};stroke-width:2"/></g>`;
  }

  paint(st) {
    return this.stepIndex === 0 ? this._valley(st) : this._space(st);
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st) return;
    const live = this.live, W = st.W, H = st.H, p = st.portrait;
    t = Number.isFinite(t) ? t : live.t;
    if (this.stepIndex === 0) {
      if (!this.L || !this._cloud || !this._R) return;
      const go = this._go, lk = this.L.lake, cl = this._cloud, R = this._R, [pl] = this.L.peaks, k = p ? 1 : 1.15;
      // the drops sit spread round the loop at rest; Run sends them one lap and they come back to the same places
      const u0 = go ? Math.min(t, LAP) / LAP : 0;
      for (let i = 0; i < N_DROPS; i++) {
        const u = (((i / N_DROPS + u0) % 1) + 1) % 1, [x, y] = R.at(u);
        const step = u < R.keys[1] ? 0 : u < R.keys[2] ? 1 : u < R.keys[3] ? 2 : 3;
        const g = live.shape(`tok${i}`, 'g');
        if (!g.dataset.k) {
          g.innerHTML = `<g class="d">${drop(0, 0, k)}</g><g class="f">${FLAKE(k)}</g>`
            + (i === 0 ? `<circle r="${r1(22 * k)}" style="fill:none;stroke:${COL.ink};stroke-width:3;stroke-dasharray:6 5"/>` : '');
          g.dataset.k = '1';
        }
        live.attrs(g, { transform: `translate(${r1(x)} ${r1(y)})`, 'data-narr': 'loop', style: `opacity:${step === 1 ? 0.45 : 1}` });
        const [dEl, fEl] = g.children ?? [];
        if (dEl?.style && fEl?.style) { dEl.style.display = step === 2 ? 'none' : ''; fEl.style.display = step === 2 ? '' : 'none'; }
      }
      if (go) {
        keep(live, { run: LAP });
        riseUp(live, 'vap', lk.x + lk.rx * 0.4, lk.y - lk.ry, { w: 80, h: 80, n: 3, run: LAP });
        rainFall(live, 'snow', { x: pl[0] - 10, y: cl.y + 4, w: Math.max(40, cl.x - pl[0] - 20), h: Math.max(30, pl[1] - cl.y + 10) }, { snow: true, n: 6, speed: 50, run: LAP });
        if (t >= LAP && !live.skipping) {
          this._go = false;
          if (!this._found) { this._found = true; this.celebrate(lk.x, lk.y); }
          queueMicrotask(() => { this.repaint(); this.requestUiUpdate?.(); });
        }
      }
      return;
    }
    const S = this._S, G = this._G;
    if (!S || !G) return;
    const from = [S.x + S.r * 0.75, S.y + S.r * 0.4], to = [G.cx - G.r * 0.5, G.cy - G.r * (p ? 0.12 : 0.05)];
    if (this.stepIndex === 1) {
      sunBand(live, 'sun', from, to, { n: p ? 6 : 8, w: p ? 90 : 120, speed: 110, glow: false, narr: { band: 'sunlight', absorbed: 'absorbed', reflected: 'reflected' } });
      // the lit side warms: a warm glow on the day side, growing in once the rays arrive
      const u = grow(t, 0.9, 1.4), pulse = 1 + 0.06 * Math.sin(t * 2.2);
      const c = live.shape('warm', 'circle');
      live.attrs(c, { cx: r1(to[0]), cy: r1(to[1]), r: r1(G.r * 0.78), 'clip-path': 'url(#epGlobe)', 'data-narr': 'warm', style: `fill:url(#epWarm);opacity:${(Math.min(1, u) * 0.9 * pulse).toFixed(3)}` });
      keep(live);
      return;
    }
    // beat 2: one way: faint sunlight in, orange heat out of the night side to space
    const out = p
      ? [[G.cx + G.r * 0.55, G.cy - G.r * 0.55], [G.cx + G.r * 0.95, G.cy - G.r * 1.0], [W - 10, G.cy - G.r * 1.5]]
      : [[G.cx + G.r * 0.62, G.cy - G.r * 0.3], [G.cx + G.r * 0.95, G.cy - G.r * 0.8], [W - 10, 30]];
    const out2 = p
      ? [[G.cx + G.r * 0.6, G.cy + G.r * 0.35], [G.cx + G.r * 1.05, G.cy + G.r * 0.5], [W - 10, G.cy + G.r * 0.55]]
      : [[G.cx + G.r * 0.66, G.cy + G.r * 0.3], [G.cx + G.r * 1.0, G.cy + G.r * 0.45], [W - 10, G.cy + G.r * 0.5]];
    energyStream(live, 'flow', [from, to], out, { w: p ? 40 : 50, narr: { in: 'sunlight', out: 'heat-out' } });
    live.css(live.shape('flow:in', 'g'), { opacity: '0.35' });
    heatToSpace(live, 'heat2', out2, { narr: 'heat-out' });
    keep(live);
  }
}
