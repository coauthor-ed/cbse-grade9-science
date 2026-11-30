// NitrogenLockScene - blk-l09-s01 (3 beats). A child beside a wheat clump on a field, soil cut away below, N2 pills
// drifting in the sky. b0: what nitrogen is for (protein, muscles, genes) and a bar of the air: N2 about 78 per cent.
// b1: N2 pills glance off a wheat leaf unchanged, and the child breathes N2 in and out unchanged; the roots stay still.
// b2: N2 sinks to the soil and turns into soluble compounds in the soil water, which the roots draw up; a moving ring
// round the picture names the whole movement the nitrogen cycle. Every frame comes from the beat alone.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { figureFor, drawFigure } from 'simulations/base/kit/SimFigure.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, tag, formula, pill, keep, tokenRun, COL } from '../shared/EmlFlow.js';

const RUN = 20;
const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const DIM = 0.32;
const N2C = 'var(--sim-series-3)';
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

const CSS = Cast.CAST_CSS + `
.nl-part { transition: opacity 0.4s ease; }
`;

export class NitrogenLockScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 364;
  static CONTROLS = [];
  static ARIA_LABEL = 'A child beside wheat on a field, with the soil cut away. Nitrogen gas makes up about 78 per cent of the air, but it glances off the leaves and is breathed out unchanged. Only after it changes into soluble compounds in the soil water do the roots draw it up.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 340 : 400; }

  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }
  repaint() { super.repaint(); this.sprites?.paint((ctx, c) => this._life(ctx, c)); }

  _geo(st) {
    // the ground sits low (soil about a quarter of the stage) so the child and the wheat fill it
    const W = st.W, H = st.H, p = st.portrait, gy = p ? 238 : 300, TS = p ? 18 : 20;
    return { W, H, p, gy, TS,
      kx: p ? 56 : 96, kh: p ? 150 : 196,
      wx: p ? 270 : 372, wh: p ? 140 : 196, rl: p ? 52 : 58,
      band: p ? { y0: gy + 16, y1: gy + 42 } : { y0: gy + 24, y1: gy + 52 } };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, gy, wx, wh, rl } = G, s0 = this.stepIndex;
    this.G = G;
    const part = (on, svg) => `<g class="nl-part" style="opacity:${on ? 1 : DIM}">${svg}</g>`;
    let s = `<defs><clipPath id="nlClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#nlClip)">`;
    s += sky({ W, horizon: gy + 6, id: 'nl' });
    s += Cast.soilBox(0, gy, W, H - gy, { id: 'nlsoil', roots: false });
    // soil water band (beat 2): soluble compounds dissolve here
    if (s0 === 2) {
      const { y0, y1 } = G.band, wv = (y) => `M0 ${y}` + Array.from({ length: 8 }, (_, i) => `Q${f(W * (i + 0.25) / 8)} ${y - 5} ${f(W * (i + 0.5) / 8)} ${y}T${f(W * (i + 1) / 8)} ${y}`).join('');
      s += `<path d="${wv(y0)}L${W} ${y1}L0 ${y1}Z" style="fill:${COL.water};opacity:0.4"/>`
        + `<path d="${wv(y0)}" style="fill:none;stroke:${glossOf(COL.water, 40)};stroke-width:3;opacity:0.8"/>`
        + `<path d="M0 ${y1}H${W}" style="stroke:${shade(COL.water, 70)};stroke-width:2;opacity:0.5"/>`;
    }
    for (let i = 0; i < (p ? 6 : 9); i++) s += Cast.grassClump(W * (0.04 + i * (p ? 0.17 : 0.115) + hs(i, 3) * 0.03), gy + 3, 14 + hs(i, 5) * 8);
    // wheat: the main clump with its roots, a smaller clump behind at the right
    let wr = '';
    for (let i = 0; i < 9; i++) {
      const a = -1.1 + i * 0.275, ex = wx + Math.sin(a) * rl * 0.8, ey = gy + rl * (0.7 + 0.3 * Math.cos(a));
      wr += `M${f(wx + (i - 4) * 2)} ${gy}Q${f(wx + Math.sin(a) * 14)} ${f(gy + 22)} ${f(ex)} ${f(ey)}`;
    }
    const rootC = Cast.mixc(Cast.LAND.sand, Cast.T('elev-peak'), 60);
    let wt = `<path d="${wr}" style="fill:none;stroke:${shade(rootC, 60)};stroke-width:5;stroke-linecap:round"/><path d="${wr}" style="fill:none;stroke:${rootC};stroke-width:2.6;stroke-linecap:round"/>`;
    for (const [dx, k] of [[-22, 0.92], [-11, 1.03], [0, 0.97], [11, 1.06], [22, 0.9]]) wt += Cast.wheat(wx + dx * wh / 150, gy + 1, wh * k, { ripe: 0.2 });
    s += part(true, wt);
    // b0: a bar of the air, 78 parts N2 in 100
    if (s0 === 0) {
      const x0 = 14, x1 = W - 14, y = 10, h = p ? 34 : 36, xm = x0 + (x1 - x0) * 0.78, fz = p ? 19 : 20, fm = formula('N2', fz + 3);
      const nTint = Cast.mixc(N2C, 'var(--sim-bg-surface)', 42), oTint = Cast.mixc(Cast.LAND.stone, 'var(--sim-bg-surface)', 45);
      s += `<g data-narr="air"><rect x="${x0}" y="${y + 4}" width="${x1 - x0}" height="${h}" rx="${h / 2}" style="fill:${shade(N2C, 60)}"/>`
        + `<path d="M${x0 + h / 2} ${y}H${f(xm)}V${y + h}H${x0 + h / 2}A${h / 2} ${h / 2} 0 0 1 ${x0 + h / 2} ${y}Z" style="fill:${nTint};stroke:${N2C};stroke-width:3"/>`
        + `<path d="M${f(xm)} ${y}H${x1 - h / 2}A${h / 2} ${h / 2} 0 0 1 ${x1 - h / 2} ${y + h}H${f(xm)}Z" style="fill:${oTint};stroke:${shade(Cast.LAND.stone, 70)};stroke-width:3"/>`
        + `<rect x="${x0 + h / 2}" y="${y + 5}" width="${f(xm - x0 - h)}" height="5" rx="2.5" style="fill:${glossOf(N2C, 30)};opacity:0.6"/>`
        + `<text x="${x0 + 18}" y="${f(y + h * 0.5 + fz * 0.36)}" style="font:700 ${fz}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${fm.html}<tspan dy="${f(-(fz + 3) * 0.3)}" style="font-size:${fz}px"> about 78 per cent</tspan></text>`
        + `<text x="${f((xm + x1) / 2)}" y="${f(y + h * 0.5 + fz * 0.34)}" text-anchor="middle" style="font:600 ${fz - 1}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">others</text></g>`;
    }
    s += this._tags(G, s0) + '</g>';
    return { svg: s };
  }

  _tags(G, s0) {
    const { W, p, gy, TS, kx, kh, wx, wh } = G, out = [];
    const tg = (x, y, text, align, o = {}) => out.push(tag(x, y, text, { size: TS, align, ...o }));
    // tags beside the child's body and beside the wheat ears (portrait: left of the ears), never on them
    if (s0 === 0) {
      if (p) {
        tg(kx + 32, gy - kh * 0.65, 'genes', 'left');
        tg(kx + 32, gy - kh * 0.28, 'muscles', 'left');
        tg(wx - 26, gy - wh * 0.9, 'protein', 'right');
      } else {
        tg(kx + 40, gy - kh * 0.7, ['genes in', 'every cell'], 'left');
        tg(kx + 40, gy - kh * 0.3, 'muscles', 'left');
        tg(wx + 54, gy - wh * 0.86, 'protein', 'left');
      }
    }
    if (s0 === 1) {
      tg(W / 2, 28, 'Rather non-reactive', 'center');
      tg(kx + (p ? 30 : 40), gy - kh * 0.4, ['Out again', 'unchanged'], 'left');
    }
    if (s0 === 2) {
      tg(W / 2, 30, 'The nitrogen cycle', 'center', { tone: 'var(--sim-accent)' });
      if (p) tg(W / 2, G.band.y1 + 32, ['Soluble compounds', 'in soil water'], 'center');
      else tg(20, G.band.y1 + 22, 'Soluble compounds in soil water', 'left');
    }
    return out.join('');
  }

  _life(ctx, c) {
    const G = this.G;
    if (!G) return;
    const spec = figureFor(c, { role: 'child', pose: 'stand', x: G.kx, y: G.gy + 4, height: G.kh, facing: 1, i: 3 });
    spec.autoReach = false;
    const sk = drawFigure(ctx, c, spec, spec.look);
    this._kidHead = sk?.anchors?.head ?? null;
    this.sprites.dim(this.stepIndex === 2 ? DIM : false);
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const s0 = this.stepIndex, t = L.t, { W, H, p, gy, kx, kh, wx, wh } = G;
    // N2 pills drift across the sky (all beats; in b2 they sink instead)
    const air = L.shape('air', 'g');
    L.attrs(air, { 'data-narr': 'air' });
    const nAir = s0 === 2 ? 0 : (p ? 3 : 5);
    for (let i = 0; i < nAir; i++) {
      const span = W - 84, u = ((i / nAir + t * 18 / span) % 1 + 1) % 1, x = 42 + u * span, edge = Math.min(1, u / 0.1, (1 - u) / 0.1);
      const y = (s0 === 0 ? (p ? 60 : 66) : (p ? 64 : 60)) + (i % 2) * (p ? 6 : 10) + Math.sin(t * 0.8 + i) * 3;
      L.attrs(L.shape(`a${i}`, 'g', { parent: air, html: pill('N2', 0, 0, { size: 26 }) }), { transform: `translate(${f(x)} ${f(y)})`, style: `opacity:${f(edge * (s0 === 1 ? 0.55 : 1))}` });
    }
    if (s0 === 1) {
      // an N2 pill drifts to a wheat leaf and glances off unchanged
      const A0 = [wx + (p ? 70 : 150), gy - wh * 0.72], C0 = [wx + wh * 0.22, gy - wh * 0.42], E0 = [wx + (p ? 70 : 150), gy - wh * 0.12];
      this._glance(L, 'leaf', A0, C0, E0, t, 3.4);
      // the glance spark stays lit at rest where the pill meets the leaf (it flares as a pill arrives)
      const u = ((t / 3.4) % 1 + 1) % 1, fl = Math.max(0, 1 - Math.abs(u - 0.5) / 0.1), rays = Array.from({ length: 6 }, (_, k) => {
        const a = -2.4 + k * 0.62, r0 = 12, r1 = 22 + 8 * fl;
        return `M${f(C0[0] + Math.cos(a) * r0)} ${f(C0[1] + Math.sin(a) * r0)}L${f(C0[0] + Math.cos(a) * r1)} ${f(C0[1] + Math.sin(a) * r1)}`;
      }).join('');
      L.attrs(L.shape('spark', 'path'), { d: rays, style: `fill:none;stroke:var(--sim-accent);stroke-width:4;stroke-linecap:round;opacity:${f(0.75 + 0.25 * fl)}` });
      // the child breathes N2 in and out unchanged
      const hd = this._kidHead ?? { x: kx + 4, y: gy - kh * 0.86, r: kh * 0.09 }, m = [hd.x + hd.r * 0.9, hd.y + hd.r * 0.4];
      this._glance(L, 'breath', [m[0] + (p ? 96 : 120), m[1] - 26], [m[0] + 24, m[1]], [m[0] + (p ? 96 : 120), m[1] + 30], t + 1.2, 4, true);
    }
    if (s0 === 2) {
      // N2 sinks into the soil, changes to soluble compounds in the soil water, the roots draw them up
      const xs = p ? [W * 0.16, W * 0.84] : [W * 0.12, W * 0.88], my = (G.band.y0 + G.band.y1) / 2;
      tokenRun(L, 'sink0', [[xs[0], 70], [xs[0] + 8, gy - 40], [xs[0], my - 4]], 'N2', 2, { period: 5, focus: true, run: RUN, W });
      tokenRun(L, 'sink1', [[xs[1], 80], [xs[1] - 8, gy - 30], [xs[1], my - 4]], 'N2', 2, { period: 5.6, delay: -2, focus: true, run: RUN, W });
      // one soluble pill on each side, half a trip apart, so they never meet at the roots
      tokenRun(L, 'band0', [[xs[0] + (p ? 40 : 44), my], [wx - 90, my + 2], [wx - 34, gy + 30], [wx - 14, gy - 34]], 'NH3', 1, { period: 5.4, delay: -0.6, focus: true, run: RUN, W });
      tokenRun(L, 'band1', [[xs[1] - (p ? 50 : 44), my], [wx + (p ? 30 : 90), my + 2], [wx + (p ? 24 : 34), gy + 30], [wx + 14, gy - 34]], 'NO3-', 1, { period: 5.4, delay: -3.3, focus: true, run: RUN, W });
      // the ring round the whole picture: dashes moving round it
      L.attrs(L.shape('ring', 'rect'), { x: 6, y: 6, width: W - 12, height: H - 12, rx: 44, style: `fill:none;stroke:var(--sim-accent);stroke-width:5;stroke-dasharray:18 14;stroke-dashoffset:${f(-t * 40)};opacity:0.6` });
    }
  }

  // one pill goes A -> C, a small grey spark at C, then C -> E, unchanged; it fades in and out at the ends
  _glance(L, key, A0, C0, E0, t, per, breath) {
    const u = ((t / per) % 1 + 1) % 1, k = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5, P0 = u < 0.5 ? A0 : C0, P1 = u < 0.5 ? C0 : E0;
    const x = P0[0] + (P1[0] - P0[0]) * k, y = P0[1] + (P1[1] - P0[1]) * k, al = u > 0.88 ? (1 - u) / 0.12 : u < 0.1 ? u / 0.1 : 1;
    L.attrs(L.shape(key, 'g', { html: pill('N2', 0, 0, { size: 26 }) }), { transform: `translate(${f(x)} ${f(y)})`, style: `opacity:${f(al)}` });
    const sp = breath ? 0 : Math.max(0, 1 - Math.abs(u - 0.5) / 0.08);
    L.attrs(L.shape(`${key}:sp`, 'circle'), { cx: f(C0[0] - 8), cy: f(C0[1]), r: f(4 + 9 * sp), style: `fill:none;stroke:${shade(Cast.LAND.stone, 80)};stroke-width:3;opacity:${f(sp * 0.9)}` });
  }
}
