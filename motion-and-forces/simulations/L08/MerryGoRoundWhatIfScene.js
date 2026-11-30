/**
 * MerryGoRoundWhatIfScene - what-if grid g-l08-round on blk-l08-w01 (1 beat), after q-l08-s6.
 * MerryGoRoundScene 'round' beat with world params (P-144): R = how far the child's seat is from
 * the centre (m), T = the time for one round (s). Top view of the platform (fixed size, about 9 m
 * across the rim); the child's seat sits R m out, drawn to scale (SC px per m), with the radius
 * marked "R = .. m". The child goes once round in the stopwatch's T seconds (a 60 s dial; the hand
 * stops at T). The round plays in 0.375 x T real seconds, so the on-screen speed is d / T scaled the
 * same in every world (a shorter T looks faster, a smaller circle at the same speed looks as fast). The ribbon closes into the circle, then the board writes the working:
 * d = 2 x 3.14 x R and v = d / T, both to 2 decimal places, as the text rounds.
 * Pure static outcome() gives d (m) and v (m/s). Everything drawn comes from the params; aria
 * follows the world.
 */
import { MerryGoRoundScene } from './MerryGoRoundScene.js';
import { drawBackdrop, font, clamp01, alpha, darken, lighten, mix, rr } from 'simulations/base/kit/SimLook.js';
import { drawStopwatch } from 'simulations/base/kit/SimApparatus.js';
import { drawTag, drawSheet } from '../shared/MotionGraph.js';

const BOOK = { R: 4, T: 8 };
const OX = 200, OY = 292, PR = 182, SC = 19, TAU = Math.PI * 2, TH_A = -Math.PI / 2;
const LEAD = 0.4, RUN_PER_S = 0.375;   // on-screen run time = 0.375 x T, so a shorter T plays faster (book 3 s, quick 1.5 s)
const runFor = (T) => RUN_PER_S * Number(T || BOOK.T);
const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => String(r2(n));
const SAY = (n) => fmt(n).replace('.', ' point ');

export class MerryGoRoundWhatIfScene extends MerryGoRoundScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static BEAT_MAPS = {};

  /** Pure: d = 2 x 3.14 x R (m), v = d / T (m/s), each to 2 decimal places. */
  static outcome({ R = BOOK.R, T = BOOK.T } = {}) {
    const d = r2(2 * 3.14 * Number(R));
    const v = r2(d / Number(T));
    return { d: d, v: v };
  }

  static WORLDS = {
    book: { label: { en: 'seat 4 m out, 8 s a round' }, params: { R: 4, T: 8 } },
    far: { label: { en: 'seat 8 m out' }, params: { R: 8, T: 8 } },
    quick: { label: { en: 'one round in 4 s' }, params: { R: 4, T: 4 } },
    both: { label: { en: 'seat 2 m out, 4 s a round' }, params: { R: 2, T: 4 } },
  };

  static ariaFor(p = BOOK) {
    if (p === true || p === false) p = BOOK;
    const P = { ...BOOK, ...p }, o = MerryGoRoundWhatIfScene.outcome(P);
    return 'Top view of a merry-go-round. A child sits on a seat ' + SAY(P.R) + ' metres from the centre and goes once round in '
      + SAY(P.T) + ' seconds, timed on a stopwatch. The distance for one round is 2 times 3 point 1 4 times ' + SAY(P.R) + ', which is '
      + SAY(o.d) + ' metres. The average speed is ' + SAY(o.d) + ' metres divided by ' + SAY(P.T) + ' seconds, which is ' + SAY(o.v) + ' metres per second.';
  }
  static ARIA_LABEL = MerryGoRoundWhatIfScene.ariaFor(BOOK);

  constructor(container, config) {
    super(container, config);
    this.params = { ...BOOK };
  }

  enter() { this.cur = 1; }

  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k])) && Number(rest[k]) > 0) p[k] = Number(rest[k]);
    this.params = { ...BOOK, ...this.params, ...p };
    this._k.age = 0;                       // replay the round in the new world
    this.syncAria();
    this.animateFor?.(Math.ceil((LEAD + runFor(this.params.T) + 2.4) * 1000));
  }
  worldValues() { return { ...super.worldValues?.(), ...this.params, ...MerryGoRoundWhatIfScene.outcome(this.params) }; }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = MerryGoRoundWhatIfScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }

  busy() { return this.age < LEAD + runFor(this.params.T) + 2.2; }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    this.whatIfRound(ctx, c);
  }

  /** The platform turned by rot: deck, rim band, spokes, the one seat at rp px, centre post. */
  deck(ctx, c, rot, rp) {
    const deck = mix(c.bgSurface, c.s7, 0.35), band = [c.s3, c.s6];
    ctx.save();
    ctx.beginPath(); ctx.ellipse(OX + 6, OY + 10, PR + 4, PR + 4, 0, 0, TAU); ctx.fillStyle = alpha(darken(c.stroke, 0.3), 0.35); ctx.fill();
    const g = ctx.createRadialGradient(OX - 60, OY - 70, 20, OX, OY, PR);
    g.addColorStop(0, lighten(deck, 0.35)); g.addColorStop(1, darken(deck, 0.12));
    ctx.beginPath(); ctx.arc(OX, OY, PR, 0, TAU); ctx.fillStyle = g; ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a0 = rot + (i * TAU) / 12, a1 = a0 + TAU / 12;
      ctx.beginPath(); ctx.arc(OX, OY, PR, a0, a1); ctx.arc(OX, OY, PR - 14, a1, a0, true); ctx.closePath();
      ctx.fillStyle = band[i % 2]; ctx.fill();
    }
    ctx.strokeStyle = alpha(darken(deck, 0.3), 0.6); ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * TAU) / 6 + TAU / 12;
      ctx.beginPath(); ctx.moveTo(OX + 18 * Math.cos(a), OY + 18 * Math.sin(a)); ctx.lineTo(OX + (PR - 14) * Math.cos(a), OY + (PR - 14) * Math.sin(a)); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(OX, OY, PR, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = darken(c.s3, 0.45); ctx.stroke();
    // the child's seat
    const a = rot + TH_A, sx = OX + rp * Math.cos(a), sy = OY + rp * Math.sin(a), k = Math.min(1, 0.55 + rp / 330);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.scale(k, k);
    rr(ctx, -20, -26, 40, 52, 9); ctx.fillStyle = c.gold; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = darken(c.gold, 0.45); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(OX, OY, 15, 0, TAU); ctx.fillStyle = darken(c.s8, 0.05); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = darken(c.s8, 0.45); ctx.stroke();
    ctx.restore();
  }

  whatIfRound(ctx, c) {
    const P = this.params, Rm = Number(P.R), T = Number(P.T), o = MerryGoRoundWhatIfScene.outcome(P);
    const rp = Math.min(PR - 22, Rm * SC), a = this.age, RUN = runFor(T), u = clamp01((a - LEAD) / RUN), th = TH_A + TAU * u;
    this.deck(ctx, c, th - TH_A, rp);
    // the radius, to scale, with its length in metres (to the left, so it never covers the child at the top)
    ctx.save();
    ctx.strokeStyle = c.annot; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(OX - 15, OY); ctx.lineTo(OX - rp, OY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(OX - rp, OY, 4, 0, TAU); ctx.fillStyle = c.annot; ctx.fill();
    ctx.restore();
    // a short radius has no room for the tag inside the ring: it sits just below the ring, with a leader
    if (rp >= 130) drawTag(ctx, c, 'R = ' + fmt(Rm) + ' m', OX - rp / 2 - 8, OY + 30, { col: c.annot });
    else {
      const ty = OY + rp + 30;
      ctx.save(); ctx.strokeStyle = c.annot; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(OX - rp / 2, OY + 4); ctx.lineTo(OX - rp / 2, ty - 19); ctx.stroke();
      ctx.restore();
      drawTag(ctx, c, 'R = ' + fmt(Rm) + ' m', OX - rp / 2, ty, { col: c.annot, prefer: [[0, 0]] });
    }
    // the distance ribbon round the seat's circle
    if (u > 0.001) {
      const col = c.s5;
      ctx.save(); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(OX, OY, rp, TH_A, TH_A + TAU * u); ctx.strokeStyle = darken(col, 0.35); ctx.lineWidth = 14; ctx.stroke();
      ctx.beginPath(); ctx.arc(OX, OY, rp, TH_A, TH_A + TAU * u); ctx.strokeStyle = col; ctx.lineWidth = 9; ctx.stroke();
      ctx.restore();
    }
    // the child on the seat, smaller near the centre so the figure never covers the post
    const s = Math.min(66, 24 + rp * 0.3), px = OX + rp * Math.cos(th), py = OY + rp * Math.sin(th);
    ctx.save(); ctx.translate(px, py); ctx.rotate(th + Math.PI / 2);
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.5, 0, 0, TAU); const lk = this.look(c); ctx.fillStyle = lk.top; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = darken(lk.top, 0.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 0.04, 0, s * 0.24, 0, TAU); ctx.fillStyle = lk.skin; ctx.fill();
    ctx.beginPath(); ctx.arc(-s * 0.03, 0, s * 0.22, 0, TAU); ctx.fillStyle = lk.hair; ctx.fill();
    ctx.restore();
    // stopwatch: a seconds dial (60 ticks = 60 s), the hand stops at T seconds when the round ends
    const secs = T * u;
    drawStopwatch(ctx, c, { x: 560, y: 96, r: 50, seconds: secs, dialSeconds: 60, text: u >= 1 ? fmt(T) + ' s' : String(Math.floor(secs)) + ' s', readout: 'below' });
    const s1 = clamp01((a - LEAD - RUN - 0.2) / 0.4), s2 = clamp01((a - LEAD - RUN - 0.9) / 0.4);
    if (s1 <= 0) return;
    const B = { x: 400, y: 200, w: 272, h: 262 }, cx = B.x + B.w / 2;
    drawSheet(ctx, c, B, { alpha: s1 });
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = s1; ctx.font = font(c, 800, 26, true); ctx.fillStyle = c.label;
    ctx.fillText('one round', cx, B.y + 30);
    ctx.font = font(c, 800, 26, true); ctx.fillStyle = darken(c.s5, 0.2);
    ctx.fillText('d = 2 × 3.14 × ' + fmt(Rm), cx, B.y + 70);
    ctx.font = font(c, 900, 30, true);
    ctx.fillText('= ' + fmt(o.d) + ' m', cx, B.y + 106);
    if (s2 > 0) {
      ctx.globalAlpha = s2; ctx.font = font(c, 800, 26, true); ctx.fillStyle = c.label;
      ctx.fillText('average speed', cx, B.y + 152);
      ctx.fillStyle = c.s4; ctx.font = font(c, 800, 26, true);
      ctx.fillText('v = ' + fmt(o.d) + ' ÷ ' + fmt(T), cx, B.y + 190);
      ctx.font = font(c, 900, 30, true);
      ctx.fillText('= ' + fmt(o.v) + ' m/s', cx, B.y + 228);
    }
    ctx.restore();
  }
}
