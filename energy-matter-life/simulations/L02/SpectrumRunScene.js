// SpectrumRunScene - blk-l02-s02b (3 beats, below the text). The book's spectrum strip (Fig 13.2): seven bands
// in book order and one travelling wave, short on the gamma side and long on the radio side.
// Beat 0: high frequency goes with short wavelength; gamma rays and X-rays are harmful.
// Beat 1: UV, visible and IR stay lit, about 99 per cent of the Sun's energy.
// Beat 2: press a band: its wave drops through a small column of air (upper atmosphere, ozone layer, a cloud,
// ground with a plant) and stops where the slide says. Visible is chosen at rest.
// At 390 the strip stands upright so every band name stays large.
import { SvgScene, glossOf, shade } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, cloud, wave, heatOut, keep, grow, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const BANDS = [
  { id: 'gamma', l: ['Gamma', 'rays'], tone: 7, lam: 7, stop: 'high', say: 'stopped high up' },
  { id: 'x', l: ['X-rays'], tone: 8, lam: 9, stop: 'high', say: 'stopped high up' },
  { id: 'uv', l: ['UV'], tone: 6, lam: 12, stop: 'ozone', say: 'taken in by ozone' },
  { id: 'vis', l: ['Visible'], tone: 3, lam: 17, stop: 'leaf', say: 'leaves use it' },
  { id: 'ir', l: ['IR'], tone: 4, lam: 24, stop: 'ground', say: 'ground warms' },
  { id: 'micro', l: ['Micro-', 'waves'], tone: 2, lam: 38, stop: 'pass', say: 'too little energy' },
  { id: 'radio', l: ['Radio', 'waves'], tone: 1, lam: 56, stop: 'pass', say: 'too little energy' },
];
const LIT = [null, ['uv', 'vis', 'ir']];
const tn = (n) => `var(--sim-series-${n})`;
const f = (v) => (Math.round(v * 10) / 10).toString();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = Cast.CAST_CSS + `
.sr-band { position: absolute; padding: 0; margin: 0; background: transparent; border: 0; border-radius: 14px; cursor: pointer;
  pointer-events: auto; touch-action: manipulation; }
.sr-band:focus-visible { outline: 4px solid var(--sim-accent); outline-offset: 2px; }
.sr-word { position: absolute; transform: translateY(-50%); pointer-events: none; font: 700 21px/1.15 var(--sim-font-display, var(--sim-font));
  color: var(--sim-label); background: color-mix(in oklab, var(--sim-bg-surface) 86%, transparent); padding: 2px 10px; border-radius: 12px; }
.sr-word--r { transform: translate(-100%, -50%); text-align: right; }
.sr-big { position: absolute; transform: translate(-50%, 0); pointer-events: none; text-align: center; font: 600 21px/1.2 var(--sim-font); color: var(--sim-label); }
.sr-big b { display: block; margin-bottom: 4px; font: 700 30px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); }
.sr-big--l { transform: none; text-align: left; }
.sr-ends { position: absolute; line-height: 1.3; transform: translateY(-50%); pointer-events: none; font: 600 21px/1.2 var(--sim-font); color: var(--sim-label); }
.sr-ends b { font-family: var(--sim-font-display, var(--sim-font)); font-weight: 700; }
.sr-ends--r { transform: translate(-100%, -50%); text-align: right; }
`;

export class SpectrumRunScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'The electromagnetic spectrum from gamma rays to radio waves, with one wave that is short on the gamma side and long on the radio side, and how far each band comes down through the air.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 460;

  css() { return CSS; }
  stageHeight(st) { return this.stepIndex === 2 ? (st.portrait ? 440 : 430) : (st.portrait ? 540 : 330); }

  async setup() {
    this._pick = 'vis';
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-band]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 2) return;
      this._pick = b.dataset.band;
      this.clockReset?.(); this.play(16);
      this.repaint();
      this.root.querySelector(`[data-band="${this._pick}"]`)?.focus?.({ preventScroll: true });
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._pick = 'vis'; this._T = null; this._C = null; this.sv?.measure?.(); this.play(16); }
  busy() { return false; }

  /** Tile boxes: a row across (landscape) or a column down the left (portrait). */
  _tiles(st, step) {
    const W = st.W, p = st.portrait, n = BANDS.length;
    if (p) {
      const x = 8, w = step === 2 ? 150 : 162, y0 = step === 2 ? 10 : 70, h = step === 2 ? 54 : 52, g = 6;
      return BANDS.map((b, i) => ({ b, i, x, y: y0 + i * (h + g), w, h }));
    }
    const m = 6, bw = (W - 2 * m) / n, y = step === 2 ? 6 : 92, h = step === 2 ? 66 : 76;
    return BANDS.map((b, i) => ({ b, i, x: m + i * bw + 2, y, w: bw - 4, h }));
  }

  _tileSvg(T, on, strong, size) {
    const c = tn(T.b.tone), lines = T.b.l, lh = size * 1.2, y0 = T.y + T.h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.36;
    return `<g style="opacity:${on ? 1 : 0.3}">`
      + `<rect x="${f(T.x)}" y="${f(T.y + 4)}" width="${f(T.w)}" height="${f(T.h)}" rx="12" style="fill:${shade(c, 70)}"/>`
      + `<rect x="${f(T.x)}" y="${f(T.y)}" width="${f(T.w)}" height="${f(T.h)}" rx="12" style="fill:color-mix(in oklab, ${c} ${strong ? 46 : 28}%, var(--sim-bg-surface));stroke:${shade(c, 80)};stroke-width:${strong ? 4.5 : 2.5}"/>`
      + `<rect x="${f(T.x + 8)}" y="${f(T.y + 5)}" width="${f(T.w - 16)}" height="5" rx="2.5" style="fill:${glossOf(c, 60)};opacity:0.7"/>`
      + lines.map((t, k) => `<text x="${f(T.x + T.w / 2)}" y="${f(y0 + k * lh)}" text-anchor="middle" style="font:700 ${size}px var(--sim-font-display, var(--sim-font));fill:var(--sim-label)">${esc(t)}</text>`).join('')
      + '</g>';
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, tiles = this._tiles(st, step);
    this._T = tiles;
    if (step < 2) this._C = null;
    const lit = step === 2 ? [this._pick] : LIT[step];
    const size = p ? 22 : 21;
    let svg = '', over = '';
    if (step < 2) {
      svg += tiles.map((T) => this._tileSvg(T, !lit || lit.includes(T.b.id), !!lit && lit.includes(T.b.id), size)).join('');
      if (step === 0) {
        if (p) {
          over += `<div class="sr-ends" style="left:10px;top:34px"><b>higher frequency</b><br>shorter wavelength</div>`;
          over += `<div class="sr-ends" style="left:10px;top:${H - 34}px"><b>lower frequency</b><br>longer wavelength</div>`;
          const T0 = tiles[0], T1 = tiles[1];
          svg += `<path d="M${T0.x + T0.w + 50} ${T0.y + 6}h10V${T1.y + T1.h - 6}h-10" style="fill:none;stroke:${tn(7)};stroke-width:5;stroke-linecap:round;stroke-linejoin:round"/>`;
          over += Cast.tagBeside(T0.x + T0.w + 62, (T0.y + T1.y + T1.h) / 2, 'harmful', 'right', { gap: 6, tone: 7 });
        } else {
          over += `<div class="sr-ends" style="left:12px;top:42px"><b>higher frequency</b><br>shorter wavelength</div>`;
          over += `<div class="sr-ends sr-ends--r" style="left:${W - 12}px;top:42px"><b>lower frequency</b><br>longer wavelength</div>`;
          const T0 = tiles[0], T1 = tiles[1], y = T0.y + T0.h + 74;
          svg += `<path d="M${T0.x + 6} ${y - 8}v8H${T1.x + T1.w - 6}v-8" style="fill:none;stroke:${tn(7)};stroke-width:5;stroke-linecap:round;stroke-linejoin:round"/>`;
          over += Cast.tagBeside((T0.x + T1.x + T1.w) / 2, y + 4, 'harmful', 'below', { gap: 2, tone: 7 });
        }
      } else {
        const a = tiles[2], b = tiles[4];
        if (p) over += `<div class="sr-big sr-big--l" style="left:${a.x + a.w + 72}px;top:${a.y + 4}px"><b>about 99</b>per cent of<br>the Sun's<br>energy</div>`;
        else over += `<div class="sr-big" style="left:${(a.x + b.x + b.w) / 2}px;top:${a.y + a.h + 86}px"><b>about 99 per cent</b>of the Sun's energy</div>`;
      }
      return { svg, over };
    }
    // beat 2: a small column of air under the strip
    const C = this._col(st);
    this._C = C;
    svg += `<defs><clipPath id="srClip"><rect x="${C.x0}" y="${C.top}" width="${C.x1 - C.x0}" height="${H - C.top}" rx="16"/></clipPath></defs>`
      + `<g clip-path="url(#srClip)"><g transform="translate(${C.x0} ${C.top})">${sky({ W: C.x1 - C.x0, horizon: C.gy - C.top + 8, id: 'srs' })}</g>`
      + `<g data-narr="upper"><path d="M${C.x0} ${C.high}H${C.x1}" style="fill:none;stroke:var(--sim-bg-surface);stroke-width:6;opacity:0.5"/><path d="M${C.x0} ${C.high}H${C.x1}" style="fill:none;stroke:var(--sim-accent);stroke-width:3;stroke-dasharray:12 9;stroke-linecap:round"/></g>`
      + `<g data-narr="ozone"><rect x="${C.x0}" y="${C.oz}" width="${C.x1 - C.x0}" height="${C.ozH}" style="fill:color-mix(in oklab, ${tn(6)} 30%, transparent)"/>`
      + `<path d="M${C.x0} ${C.oz}H${C.x1}M${C.x0} ${C.oz + C.ozH}H${C.x1}" style="fill:none;stroke:color-mix(in oklab, ${tn(6)} 70%, var(--sim-label));stroke-width:2.5"/></g>`
      + cloud(C.cloud.x, C.cloud.y, C.cloud.s)
      + Cast.soilBox(C.x0 - 10, C.gy, C.x1 - C.x0 + 20, H - C.gy + 10, { id: 'srsoil', roots: false })
      + Cast.tree(C.plant, C.gy + 4, C.treeH, { kind: 'broadleaf', seed: 4 })
      + Cast.grassClump(C.plant + (p ? -70 : 96), C.gy + 2, 22) + (p ? '' : Cast.grassClump(C.plant - 120, C.gy + 2, 26) + Cast.grassClump(C.x1 - 60, C.gy + 2, 24)) + '</g>';
    svg += tiles.map((T) => this._tileSvg(T, T.b.id === this._pick, T.b.id === this._pick, p ? 21 : 20)).join('');
    // the layer names, on the side away from the dropping wave
    const i = BANDS.findIndex((b) => b.id === this._pick), left = p || i >= 4;
    const lx = left ? C.x0 + 8 : C.x1 - 8, cls = left ? 'sr-word' : 'sr-word sr-word--r';
    over += `<div class="${cls}" style="left:${lx}px;top:${C.high - 22}px">${p ? 'upper<br>atmosphere' : 'upper atmosphere'}</div>`;
    over += `<div class="${cls}" style="left:${lx}px;top:${C.oz + C.ozH / 2}px">ozone layer</div>`;
    for (const T of tiles) over += `<button type="button" class="sr-band tap btn" data-band="${T.b.id}" aria-pressed="${T.b.id === this._pick}" aria-label="${esc(T.b.l.join(' ').replace('- ', ''))}" style="left:${f(T.x)}px;top:${f(T.y)}px;width:${f(T.w)}px;height:${f(T.h + 4)}px"></button>`;
    const b = BANDS[i], S = this._stop(st, b);
    const side = S.x > C.x1 - 170 ? 'left' : 'right';
    if (p) over += Cast.tagBeside((C.x0 + C.x1) / 2, C.gy + 8, b.say, 'below', { gap: 4, tone: b.tone });
    else if (b.stop === 'leaf') over += Cast.tagBeside(S.x + C.treeH * 0.47 + 6, S.y, b.say, 'right', { gap: 4, tone: b.tone });
    // the ground: under the warm patch, in the soil (no room beside it between the tree and the right edge)
    else if (b.stop === 'ground') over += Cast.tagBeside(S.x, C.gy + 6, b.say, 'below', { gap: 2, tone: b.tone });
    else over += Cast.tagBeside(S.x + (side === 'left' ? -14 : 14), S.y - 24, b.say, side, { gap: 4, tone: b.tone });
    return { svg, over };
  }

  /** The air column for beat 2. */
  _col(st) {
    const W = st.W, H = st.H, p = st.portrait;
    if (p) {
      const x0 = 172, x1 = W - 6, top = 10, gy = H - 72;
      return { x0, x1, top, gy, high: top + 72, oz: top + 128, ozH: 28, cloud: { x: x0 + 48, y: top + 214, s: 0.42 }, plant: x0 + 126, treeH: 116, rayX: x0 + 166 };
    }
    // a big tree fills the lower half: its crown is where Visible stops
    const x0 = 6, x1 = W - 6, top = 82, gy = H - 46;
    return { x0, x1, top, gy, high: top + 46, oz: top + 92, ozH: 26, cloud: { x: 112, y: top + 176, s: 0.62 }, plant: 262, treeH: 158 };
  }
  /** Where a band's wave comes down and where it stops. */
  _stop(st, b) {
    const C = this._C ?? this._col(st), p = st.portrait, i = BANDS.indexOf(b), T = this._T[i];
    let x = p ? C.rayX : T.x + T.w / 2;
    if (b.stop === 'leaf') x = C.plant + (p ? 0 : 2);
    else if (p && b.stop === 'ground') x = C.rayX - 30;
    const y = b.stop === 'high' ? C.high : b.stop === 'ozone' ? C.oz + C.ozH / 2 : b.stop === 'leaf' ? C.gy - C.treeH * 0.78 : C.gy;
    return { x, y, top: p ? C.top : T.y + T.h + 6 };
  }

  animate(st) {
    st = st && st.W ? st : this.sv;
    const L = this.live;
    if (!st || !L || !this._T || (this.stepIndex === 2) !== !!this._C) return;
    keep(L, { run: 16 });
    const t = L.t, W = st.W, H = st.H, p = st.portrait, step = this.stepIndex;
    if (step < 2) {
      // the one travelling wave beside the strip, short on the gamma side and long on the radio side
      const T = this._T, a = T[0], z = T[T.length - 1];
      if (p) wave(L, 'em', a.x + a.w + 26, a.y + 4, z.y + z.h - a.y - 8, { vertical: true, l0: 7, l1: 70, amp: 15, width: 4.5, grad: [tn(7), tn(1)] });
      else wave(L, 'em', a.x + 6, a.y + a.h + 34, z.x + z.w - a.x - 12, { l0: 7, l1: 84, amp: 17, width: 4.5, grad: [tn(7), tn(1)] });
      if (step === 1) {
        const A = T[2], B = T[4], g = grow(t, 0.3, 0.7);
        const d = p ? `M${A.x + A.w + 44} ${f(A.y + 6)}h12V${f(A.y + 6 + (B.y + B.h - A.y - 12) * g)}h-12`
          : `M${A.x + 6} ${A.y + A.h + 60}v12H${f(A.x + 6 + (B.x + B.w - A.x - 12) * g)}v-12`;
        L.attrs(L.shape('bracket', 'path'), { d, style: 'fill:none;stroke:var(--sim-accent);stroke-width:5.5;stroke-linecap:round;stroke-linejoin:round' });
      }
      return;
    }
    const C = this._C, b = BANDS.find((x) => x.id === this._pick), S = this._stop(st, b), g = grow(t, 0.1, 1.1), len = (S.y - S.top) * Math.min(1, g);
    const faint = b.stop === 'pass';
    if (p) {
      // a leader from the chosen band across to the column
      const T = this._T[BANDS.indexOf(b)];
      L.attrs(L.shape('lead', 'path'), { d: `M${T.x + T.w + 4} ${f(T.y + T.h / 2)}H${f(S.x - 16)}`, style: `fill:none;stroke:${tn(b.tone)};stroke-width:4;stroke-dasharray:2 9;stroke-linecap:round;opacity:0.9` });
    }
    if (len > 4) wave(L, 'drop', S.x, S.top, len, { vertical: true, l0: b.lam, l1: b.lam, amp: faint ? 8 : 11, width: faint ? 3 : 5, col: tn(b.tone), axis: false, freq: 1.1 });
    const done = g > 0.98, pulse = 0.75 + 0.25 * Math.sin(t * 4);
    if (!done) return;
    if (b.stop === 'high') {
      L.attrs(L.shape('fizz', 'ellipse'), { cx: f(S.x), cy: f(S.y), rx: f(22 * pulse), ry: f(9 * pulse), style: `fill:${tn(b.tone)};opacity:0.45` });
    } else if (b.stop === 'ozone') {
      L.attrs(L.shape('oz', 'ellipse'), { cx: f(S.x), cy: f(S.y), rx: f(70 * pulse), ry: f(C.ozH * 0.55), style: `fill:${tn(6)};opacity:${f(0.45 * pulse)}` });
    } else if (b.stop === 'leaf') {
      // the crown glows: a warm light over the leaves and a bright ring round the crown
      const cy = S.y + C.treeH * 0.04, rr = C.treeH * 0.4;
      L.attrs(L.shape('leaf', 'ellipse'), { cx: f(S.x), cy: f(cy), rx: f(rr * 1.08), ry: f(rr * 0.92), style: `fill:${COL.rayGlow};opacity:${f(0.5 * pulse)}` });
      // light sparkles twinkling on the leaves (fixed spots, phase from the clock)
      const sp = L.shape('leafSp', 'g');
      [[-0.55, -0.35], [0.4, -0.5], [0.62, 0.15], [-0.2, 0.42], [0.05, -0.05], [-0.7, 0.2]].forEach(([u, v], k) => {
        const a = 0.5 + 0.5 * Math.sin(t * 3 + k * 1.7), r = 5 + 4 * a, x = S.x + u * rr, y = cy + v * rr;
        L.attrs(L.shape(`ls${k}`, 'path', { parent: sp }), { d: `M${f(x)} ${f(y - r * 1.6)}Q${f(x)} ${f(y)} ${f(x + r * 1.6)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + r * 1.6)}Q${f(x)} ${f(y)} ${f(x - r * 1.6)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - r * 1.6)}Z`, style: `fill:${COL.rayGlow};stroke:${glossOf(COL.ray, 30)};stroke-width:1.5;opacity:${f(0.6 + 0.4 * a)}` });
      });
    } else if (b.stop === 'ground') {
      L.attrs(L.shape('warm', 'ellipse'), { cx: f(S.x), cy: f(C.gy + 4), rx: 34, ry: 9, style: `fill:${COL.heat};opacity:${f(0.55 * pulse)}` });
      heatOut(L, 'ir', S.x - 34, C.gy - 2, 68, { h: p ? 80 : 90, strength: 0.8, n: 3, delay: 0.1 });
    }
    void W; void H;
  }
}
