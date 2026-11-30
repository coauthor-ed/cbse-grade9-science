/**
 * ConstantAccelScene - slide blk-l04-n04 "Constant acceleration" (1 beat).
 * A girl on a scooter starts from rest with a = 2 m/s2 for 4 s: she moves by x = t2 (m),
 * the speedometer needle and readout show v = 2t (m/s), and a step strip adds one row
 * per second: the bar for v at t = 0, 1, 2, 3, 4 s, each one the last plus one equal
 * "+2" piece. At rest: the full strip with four equal "+2" pieces.
 * Worlds (P-144, what-if grid on blk-l04-n04 and the L04 detours): params u (start velocity, m/s),
 *   v (end velocity, m/s) and t (time, s, a whole number). The pure static outcome() gives
 *   a = (v - u) / t (m/s2) and dir (1 along her velocity, -1 opposite, 0 none). draw() reads the same helper: the speedometer runs u to v, the strip has one row per
 *   second (over 4 s: one row every 2 s or more, each row still one piece per second), each the last plus one equal piece of a (a lost piece is drawn dashed), a dot on the road
 *   at each whole second, and the acceleration arrow under the scooter points forward, backward or
 *   is a dot with "a = 0". Default = book {u 0, v 8, t 4}.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, alpha, darken, lighten, font, rr, clamp01, outBack, inkOn } from 'simulations/base/kit/SimLook.js';
import { trackSpec, drawTrack, drawSpeedometer, drawStrobe, drawMotionArrow } from 'simulations/base/kit/SimTrack.js';
import { drawScooterGirl } from '../shared/MotionCast.js';

const BOOK = { u: 0, v: 8, t: 4 };
const LEN = 170;        // scooter length, px
const NOSE0 = 8;        // metres
const ROW0 = 266, ROW_Y1 = 492, BAR_X = 368;
const SUP2 = '²';
const fmt = (v) => { const r = Math.round(v * 100) / 100; return Number.isInteger(r) ? String(r) : String(r); };
const SAY = (v) => (v < 0 ? 'minus ' : '') + fmt(Math.abs(v)).replace('.', ' point ');

export class ConstantAccelScene extends SimScene {
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static CONTINUOUS = false;

  /** Pure: acceleration (m/s2) and its direction against the velocity. */
  static outcome({ u = 0, v = 8, t = 4 } = {}) {
    const U = Number(u), V = Number(v), T = Number(t);
    const a = Math.round(((V - U) / T) * 100) / 100;
    const dir = Math.sign(a), dist = U * T + 0.5 * (V - U) * T;
    return { a: a, dir: dir, dist: dist };   // explicit keys: the lint key regex skips every 2nd shorthand key
  }

  static WORLDS = {
    book: { label: { en: 'From rest to 8 m/s in 4 s' }, params: { u: 0, v: 8, t: 4 } },
    slowing: { label: { en: 'From 8 m/s down to 0 m/s in 4 s' }, params: { u: 8, v: 0, t: 4 } },
    steady: { label: { en: 'A steady 10 m/s for 4 s' }, params: { u: 10, v: 10, t: 4 } },
    longer: { label: { en: 'From rest to 8 m/s in 8 s' }, params: { u: 0, v: 8, t: 8 } },
  };

  /** Spoken description of one world. */
  static ariaFor(p = BOOK) {
    const P = { ...BOOK, ...p }, o = ConstantAccelScene.outcome(P), n = Math.round(P.t);
    const reads = [];
    for (let i = 0; i <= n; i++) reads.push(SAY(P.u + o.a * i));
    const start = P.u === 0 ? 'starts from rest' : 'starts at ' + SAY(P.u) + ' metres per second';
    const change = o.a === 0 ? 'Her velocity does not change, so every bar in the strip is the same length and the acceleration is zero.'
      : 'Each bar in the strip is the one before ' + (o.a > 0 ? 'plus' : 'minus') + ' an equal piece of ' + SAY(Math.abs(o.a)) + ' metres per second, so the acceleration is constant, ' + SAY(o.a) + ' metres per second squared, '
        + (o.a > 0 ? 'pointing along her velocity.' : 'pointing opposite to her velocity.');
    return 'A girl on a scooter ' + start + ' and rides for ' + n + ' seconds. The speedometer reads ' + reads.join(', ') + ' metres per second at the whole seconds from 0 to ' + n + '. ' + change;
  }
  static ARIA_LABEL = ConstantAccelScene.ariaFor(BOOK);

  constructor(container, config) { super(container, config); this.setParams(BOOK); }
  setParams(p) {
    this.params = { ...BOOK, ...this.params, ...p };
    this.params.t = Math.max(1, Math.round(this.params.t));
    this.out = ConstantAccelScene.outcome(this.params);
  }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = ConstantAccelScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }
  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k]))) p[k] = Number(rest[k]);
    this.setParams(p);
    this._k.age = 0;                                  // replay this beat in the new world
    this.syncAria();
    this.animateFor?.();
  }
  worldValues() { return { ...super.worldValues(), ...this.params, ...this.out }; }

  /** Screen seconds per second of motion: 1 s up to a 4 s ride, then the ride fits in 4 s. */
  secPer() { return 4 / Math.max(4, this.params?.t ?? 4); }
  run() { return (this.params?.t ?? 4) * this.secPer(); }
  busy() { return this.age < this.run() + 0.6; }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    const P = this.params ?? BOOK, o = this.out ?? ConstantAccelScene.outcome(BOOK), a = o.a, T = P.t;
    const tau = clamp01(this.age / this.run()) * T, vel = P.u + a * tau;
    const xAt = (s) => P.u * s + 0.5 * a * s * s;
    const spec = trackSpec({ from: 0.5, to: Math.max(26, NOSE0 + o.dist + 3), x0: 20, x1: 660, y: 196 });
    drawTrack(ctx, c, spec, { kind: 'road', every: 1000, origin: null, depth: 52 });

    // A dot on the road at her nose at each whole second reached.
    const marks = [];
    for (let i = 0; i <= T && i <= tau + 1e-6; i++) marks.push(NOSE0 + xAt(i));
    const tone = a < 0 ? 5 : 1, tink = c['s' + tone + 'ink'] ?? c.label;
    if (marks.length) {
      drawStrobe(ctx, c, spec, {
        at: marks, gaps: false, fade: 0.9, tone,
        draw: (cx, x) => {
          cx.beginPath(); cx.arc(x, spec.y + 4, 7, 0, Math.PI * 2); cx.fillStyle = c['s' + tone]; cx.fill();
          cx.lineWidth = 2.5; cx.strokeStyle = tink; cx.stroke();
        },
      });
    }

    const nose = NOSE0 + xAt(tau), sx = spec.toPx(nose) - LEN / 2;
    drawScooterGirl(ctx, c, { x: sx, y: spec.y, length: LEN, roll: xAt(tau) });
    // Acceleration arrow on the road under her: forward, backward, or a dot for zero.
    const ax = spec.toPx(nose) - LEN / 2, ay = spec.y + 30;
    drawMotionArrow(ctx, c, 'a', ax, ay, a === 0
      ? { length: 0, label: 'a = 0', side: 1 }
      : { length: 70, angle: a > 0 ? 0 : Math.PI, label: 'a', side: a > 0 ? 1 : -1 });

    const vmax = Math.max(10, Math.ceil(Math.max(P.u, P.v) / 2) * 2);
    drawSpeedometer(ctx, c, { x: 140, y: 362, r: 100, max: vmax, major: 2, minor: 1, value: vel, unit: 'm/s', digital: fmt(vel) + ' m/s' });

    // The step strip: one row per whole second reached (a ride over 4 s: one row every few
    // seconds, so the text stays large on a phone; each second still adds its own piece).
    const n = T, step = Math.max(1, Math.ceil(n / 4)), rows = Math.ceil(n / step), compact = step > 1;
    const bx = compact ? 300 : BAR_X, vtop = Math.max(P.u, P.v, 1);
    const rowH = rows > 0 ? Math.min(52, (ROW_Y1 - ROW0) / rows) : 52;
    const L = { rowH, barH: Math.min(36, rowH - 6), size: Math.max(16, Math.min(26, rowH * 0.5)),
      px: compact ? Math.min(36, 275 / vtop) : Math.min(26, 210 / vtop), bx, step };
    for (let r = 0; r <= rows; r++) {
      const sec = Math.min(n, r * step), age = this.age - sec * this.secPer();
      if (age < 0) break;
      this.stepRow(ctx, c, sec, ROW0 + r * rowH, clamp01(age / 0.45), P.u, a, L);
    }
  }

  /** One strip row at second i: the bar kept from the row before, plus (or minus) one piece of a per second since it. */
  stepRow(ctx, c, i, y, k, u, a, L) {
    const BX = L.bx, i0 = Math.max(0, i - L.step), m = i - i0;
    const vi = u + a * i, prev = u + a * i0, kk = outBack(k);
    ctx.save();
    ctx.globalAlpha = clamp01(k * 2.5);
    ctx.font = font(c, 800, L.size, true); ctx.textBaseline = 'middle';
    ctx.textAlign = 'right'; ctx.fillStyle = c.labelMuted ?? c.label;
    ctx.fillText(i + ' s', BX - 14, y);
    const keep = Math.min(vi, prev) * L.px;
    let end = BX + keep;
    if (keep > 0) this.piece(ctx, c, BX, y, keep, c.s1, L.barH);
    const sign = a > 0 ? '+' : a < 0 ? '-' : '+';
    const tag = sign + fmt(Math.abs(a)), w1 = Math.abs(a) * L.px, fits = w1 >= ctx.measureText(tag).width + 4;
    if (m > 0 && a > 0) {
      const add = w1 * Math.max(0, kk);
      for (let j = 0; j < m; j++) this.piece(ctx, c, BX + keep + j * add, y, add, c.s2, L.barH);
      end = BX + keep + m * add;
      if (k > 0.6 && fits) {
        ctx.textAlign = 'center'; ctx.fillStyle = inkOn(c, c.s2);
        for (let j = 0; j < m; j++) ctx.fillText(tag, BX + keep + (j + 0.5) * add, y + 1);
      }
    } else if (m > 0 && a < 0) {
      // The pieces she lost since the row before: dashed outlines where the last bar ended.
      const y0 = y - L.barH / 2;
      ctx.save(); ctx.globalAlpha *= clamp01(k * 1.5);
      ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.s5;
      for (let j = 0; j < m; j++) { rr(ctx, BX + keep + j * w1, y0, w1, L.barH, 6); ctx.fillStyle = alpha(c.s5, 0.12); ctx.fill(); ctx.stroke(); }
      ctx.restore();
      if (k > 0.6 && fits) {
        ctx.textAlign = 'center'; ctx.fillStyle = c.label;
        for (let j = 0; j < m; j++) ctx.fillText(tag, BX + keep + (j + 0.5) * w1, y + 1);
      }
      end = BX + keep + m * w1;
    }
    ctx.textAlign = 'left'; ctx.fillStyle = c.label;
    ctx.fillText(fmt(vi) + ' m/s', end + 12, y);
    if (m > 0 && a === 0 && keep > 60) {             // no change this second: "+0" inside the bar's end
      ctx.textAlign = 'right'; ctx.fillStyle = inkOn(c, c.s1);
      ctx.fillText('+0', BX + keep - 10, y + 1);
    }
    ctx.restore();
  }

  /** One piece of a velocity bar: a lit top, a shaded underside, a darker rim. */
  piece(ctx, c, x, y, w, col, h = 36) {
    if (w <= 0) return;
    const y0 = y - h / 2;
    rr(ctx, x, y0, w, h, 6); ctx.fillStyle = col; ctx.fill();
    ctx.save(); rr(ctx, x, y0, w, h, 6); ctx.clip();
    ctx.fillStyle = darken(col, 0.18); ctx.fillRect(x, y0 + h * 0.62, w, h);
    ctx.fillStyle = alpha(lighten(col, 0.5), 0.8); ctx.fillRect(x + 4, y0 + 3, Math.max(0, w - 8), 3);
    ctx.restore();
    rr(ctx, x, y0, w, h, 6); ctx.lineWidth = 2.5; ctx.strokeStyle = darken(col, 0.35); ctx.stroke();
  }
}
