/**
 * AreaWhatIfScene - what-if grid g-l06-area on blk-l06-w01 (1 beat), after q-l06-n01.
 * AreaUnderScene in 'whatif' mode: a car's velocity rises in a straight line from u to v in
 * time t. The line draws on, then the slope triangle (rise v - u, run t), then the area under
 * the line fills: a rectangle u x t (tone 1, only when u > 0) and a triangle 1/2 x t x (v - u)
 * (tone 2). The sheet works a = (v - u) / t and s = rectangle + triangle with this world's
 * numbers. Axes scale to the world.
 * Worlds (P-144): params u, v (m/s) and t (s). Pure static outcome() gives a (m/s2) and
 * s (m), rounded to 2 decimals as the text writes them. World 'detour' (0 to 8 m/s in 4 s)
 * serves detour slide blk-l06-d01; it never uses the q-l06-n01 numbers. Everything drawn comes from the params.
 */
import { AreaUnderScene } from './AreaUnderScene.js';
import { drawBackdrop, font, clamp01 } from 'simulations/base/kit/SimLook.js';
import { areaUnder } from 'simulations/base/kit/SimPlot.js';
import { graphFrame, drawGraphPaper, drawAxes, drawPoint, drawThrough, drawTag, drawSheet } from '../shared/MotionGraph.js';

const BOOK = { u: 0, v: 5, t: 5 };
const RECT = { x: 6, y: 12, w: 420, h: 500 };
const SHEET = { x: 440, y: 96, w: 234, h: 330 };
const X = '\u00d7', DIV = '\u00f7', HALF = '\u00bd', SQ = '\u00b2';
const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => String(r2(n));
const SAY = (n) => fmt(n).replace('-', 'minus ').replace('.', ' point ');

export class AreaWhatIfScene extends AreaUnderScene {
  static MODE = 'whatif';
  static CONTINUOUS = false;

  /** Pure: acceleration a = (v - u) / t in m/s2 and displacement s = (u + v) / 2 x t in m. */
  static outcome({ u = BOOK.u, v = BOOK.v, t = BOOK.t } = {}) {
    const U = Number(u), V = Number(v), T = Number(t);
    if (!(T > 0)) return { a: null, s: null };
    return { a: r2((V - U) / T), s: r2(((U + V) / 2) * T) };
  }

  static WORLDS = {
    book: { label: { en: '0 to 5 m/s in 5 s' }, params: { u: 0, v: 5, t: 5 } },
    faster: { label: { en: 'reaches 10 m/s in 5 s' }, params: { u: 0, v: 10, t: 5 } },
    longer: { label: { en: 'same push for 10 s' }, params: { u: 0, v: 10, t: 10 } },
    rolling: { label: { en: 'starts at 2 m/s' }, params: { u: 2, v: 7, t: 5 } },
    detour: { label: { en: '0 to 8 m/s in 4 s' }, params: { u: 0, v: 8, t: 4 } },
  };

  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];

  static ariaFor(p = BOOK) {
    const P = { ...BOOK, ...p }, o = AreaWhatIfScene.outcome(P);
    const rect = P.u > 0 ? 'a rectangle ' + SAY(P.u) + ' metres per second times ' + SAY(P.t) + ' seconds, which is ' + SAY(P.u * P.t) + ' metres, and ' : '';
    return 'A velocity-time graph. The velocity rises in a straight line from ' + SAY(P.u) + ' metres per second at 0 seconds to ' + SAY(P.v) +
      ' metres per second at ' + SAY(P.t) + ' seconds. The slope is ' + SAY(P.v - P.u) + ' metres per second divided by ' + SAY(P.t) +
      ' seconds, which is ' + SAY(o.a) + ' metres per second squared. The area under the line is ' + rect + 'a triangle one half times ' +
      SAY(P.t) + ' seconds times ' + SAY(P.v - P.u) + ' metres per second, which is ' + SAY(0.5 * P.t * (P.v - P.u)) +
      ' metres. The displacement is ' + SAY(o.s) + ' metres.';
  }
  static ARIA_LABEL = AreaWhatIfScene.ariaFor(BOOK);

  constructor(container, config) {
    super(container, config);
    this.setParams(BOOK);
  }

  setParams(p) {
    this.params = { ...BOOK, ...this.params, ...p };
    const P = this.params;
    this.out = AreaWhatIfScene.outcome(P);
    const tMax = P.t <= 5 ? 6 : 12, tStep = tMax <= 6 ? 1 : 2;
    const vMax = Math.max(10, Math.ceil((P.v + 2) / 5) * 5);
    // Tall plot: 30 minor rows whatever vMax is, so the slope triangle has room for its tags.
    this.f = graphFrame(RECT, { x: { max: tMax, step: tStep, title: 'time (s)' }, y: { max: vMax, step: 5, minor: Math.round(150 / vMax), title: 'velocity (m/s)' } });
  }
  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k]))) p[k] = Number(rest[k]);
    this.setParams(p);
    this._k.age = 0;                       // replay the build in the new world
    this.syncAria();
    this.animateFor?.(4200);
  }
  worldValues() { return { ...super.worldValues(), ...this.params, ...this.out }; }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = AreaWhatIfScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }

  busy() { return this.age < 3.8; }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    const a = this.age, f = this.f, P = this.params, o = this.out;
    const p0 = [0, P.u], p1 = [P.t, P.v], rise = P.v - P.u;
    drawGraphPaper(ctx, c, f);
    drawAxes(ctx, c, f, 99);
    // 1 the area fills: rectangle first (when u > 0), then the triangle sweeps in.
    const r = clamp01((a - 1.6) / 0.5), tri = clamp01((a - (P.u > 0 ? 2.2 : 1.6)) / 0.6);
    const [x0, y0] = f.at(p0), [x1, y1] = f.at(p1);
    if (P.u > 0 && r > 0) areaUnder(ctx, c, f, [p0, [P.t * r, P.u]], { col: c.s1 });
    if (tri > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x0 - 2, f.plot.y, (x1 - x0) * tri + 4, y0 - f.plot.y + 1); ctx.clip();
      const sh = areaUnder(ctx, c, f, [p0, p1], { split: true, tones: [c.s1, c.s2] });
      this._tri = sh.tri.label; this._rect = sh.rect.label;
      ctx.restore();
    }
    // 2 the line, its two ends and the guides down to the axes.
    drawThrough(ctx, c, f, [p0, p1], clamp01(a / 0.6), { width: 6 });
    drawPoint(ctx, c, f, p0, a - 0.4);
    drawPoint(ctx, c, f, p1, a - 0.6);
    const g = clamp01((a - 0.7) / 0.3);
    let ub = null;
    if (g > 0) {
      ctx.save();
      ctx.globalAlpha = g; ctx.strokeStyle = c.annot; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1, f.base); ctx.moveTo(x1, y0); ctx.lineTo(x0, y0); ctx.stroke();
      ctx.restore();
      drawTag(ctx, c, fmt(P.v) + ' m/s', x1, y1 - 30, { col: c.label, alpha: g });
      // u sits inside the rectangle it is the height of, at its left end (off the line).
      if (P.u > 0) ub = drawTag(ctx, c, fmt(P.u) + ' m/s', x0 + 10, (y0 + f.base) / 2, { align: 'left', col: c.label, alpha: g });
    }
    // 3 the slope: rise and run, then the areas' values.
    const sl = clamp01((a - 1.0) / 0.4);
    let box = null;
    if (sl > 0) {
      // rise hugs the vertical side under the line: its top clears the line at its left edge.
      // Like run, it gives way to the area tags once the triangle fills (the sheet keeps both numbers).
      const txt = 'rise ' + fmt(rise) + ' m/s';
      ctx.save(); ctx.font = font(c, 800, 26); const w = ctx.measureText(txt).width + 20; ctx.restore();
      // run sits by the vertical side at the foot: inside the rectangle when u > 0, else on the
      // triangle's floor; rise stacks above it. Too shallow to fit: rise goes just above the line,
      // left of the end tag.
      const lineY = (x) => y0 - ((x - x0) / Math.max(1, x1 - x0)) * (y0 - y1);
      const runY = P.u > 0 ? (y0 + f.base) / 2 : y0 - 23, floor = P.u > 0 ? y0 - 2 : y0 - 46;
      const yl = lineY(x1 - 8 - w);
      let rx = x1 - 8, ry = Math.min(floor - 19, Math.max((y0 + y1) / 2, yl + 27));
      if (ry - 19 < yl + 6) { rx = x1 - 60; ry = lineY(rx) - 25; }
      box = drawTag(ctx, c, txt, rx, ry, { align: 'right', col: c.annot, alpha: sl * (1 - tri), prefer: [[0, 0]] });
      drawTag(ctx, c, 'run ' + fmt(P.t) + ' s', x1 - 8, runY, { align: 'right', col: c.annot, alpha: sl * (1 - tri), prefer: [[0, 0]] });
      if (tri >= 1) box = null;
    }
    const s1 = clamp01((a - 2.0) / 0.3), s2 = clamp01((a - (P.u > 0 ? 2.7 : 2.1)) / 0.3);
    let rb = null;
    if (P.u > 0 && s1 > 0 && this._rect) rb = drawTag(ctx, c, fmt(P.u * P.t) + ' m', this._rect.x + (x1 - x0) / 4, this._rect.y, { col: c.s1, alpha: s1, avoid: [ub] });
    if (s2 > 0 && this._tri) drawTag(ctx, c, fmt(0.5 * P.t * rise) + ' m', this._tri.x, this._tri.y + 6, { col: c.s2, alpha: s2, avoid: [box, rb].filter(Boolean), segs: [[x0, y0], [x1, y1]] });
    // 4 the sheet: a = rise / run, s = the areas added.
    const l1 = clamp01((a - 1.2) / 0.4), l2 = clamp01((a - 2.9) / 0.4);
    if (l1 <= 0) return;
    const S = SHEET, cx = S.x + S.w / 2;
    drawSheet(ctx, c, S, { alpha: l1 });
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = l1; ctx.font = font(c, 800, 24, true); ctx.fillStyle = c.label;
    ctx.fillText('a = ' + fmt(rise) + ' ' + DIV + ' ' + fmt(P.t), cx, S.y + 44);
    ctx.font = font(c, 900, 34, true); ctx.fillStyle = c.annot;
    ctx.fillText('= ' + fmt(o.a) + ' m/s' + SQ, cx, S.y + 92);
    if (l2 > 0) {
      ctx.globalAlpha = l2; ctx.font = font(c, 800, 24, true); ctx.fillStyle = c.label;
      const line = P.u > 0
        ? 's = ' + fmt(P.u * P.t) + ' + ' + fmt(0.5 * P.t * rise)
        : 's = ' + HALF + ' ' + X + ' ' + fmt(P.t) + ' ' + X + ' ' + fmt(rise);
      ctx.fillText(line, cx, S.y + 186);
      ctx.font = font(c, 900, 40, true); ctx.fillStyle = c.s2;
      ctx.fillText('= ' + fmt(o.s) + ' m', cx, S.y + 242);
    }
    ctx.restore();
  }
}
