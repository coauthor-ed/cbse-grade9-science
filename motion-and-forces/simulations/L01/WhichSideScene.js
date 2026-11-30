/**
 * WhichSideScene - predict blk-l01-s7 (setup) and explain blk-l01-s8 (1 beat, what-if grid
 * g-l01-whichside).
 * Setup (hostRole 'setup' or beat MAX_SAFE_INTEGER): the track with O; the athlete stands
 *   30 m left of O; a bracket from O to her reads "30 m" with no sign. Nothing on screen
 *   writes her position. The setup always draws the book case.
 * Explain b0: her tag (her signed position) pops in; a dimmed copy of her appears the same
 *   distance from O on the other side, tagged with the other sign; a bracket between the
 *   two reads the gap. Same distance, other side, twice the distance apart.
 * Worlds (P-144): params x (m, where she stands on the ground; book -30), o (m, where O is
 *   on the ground; book 0), dir (+1: right of O is positive, -1: left of O is positive).
 *   Pure static outcome() gives pos = dir x (x - o) in m. The explain ruler labels every
 *   mark from O with its sign, the "+" arrow points along dir, and O, her, her twin and
 *   both tags come from the params; aria follows the world.
 * ASCII only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, clamp01, rr, darken, alpha, font, outBack, vectorArrow } from 'simulations/base/kit/SimLook.js';
import { trackSpec, drawStrobe } from 'simulations/base/kit/SimTrack.js';
import { drawFigure, figureLook } from 'simulations/base/kit/SimFigure.js';
import { LOOKS, drawRunTrack } from '../shared/MotionCast.js';

const TRACK_Y = 370, H = 150, TAG_Y = TRACK_Y - H - 34, BR_Y = TAG_Y - 62;
const LOOK = { ...LOOKS.athlete, hairStyle: 'bun' };       // she (the preset's short crop reads as a boy)
const BOOK = { x: -30, o: 0, dir: 1 };
// Fixed ground window (m) for the explain worlds: twins at -70 (oleft) and +130 (oright) fit;
// from -75 keeps a ruler label off ground -80, so the base slide never shows -80.
const GROUND = { from: -75, to: 135 };
const r1 = (n) => Math.round(n * 10) / 10;
const signed = (m) => (m > 0 ? '+' : m < 0 ? '-' : '') + Math.abs(m) + ' m';
const spoken = (m) => (m > 0 ? 'plus ' : m < 0 ? 'minus ' : '') + Math.abs(m) + ' metres';

/** A light tag with a coloured rim (never a dark pill); returns its box. */
function tagAt(ctx, c, text, x, y, col, size = 26) {
  ctx.save();
  ctx.font = font(c, 800, size, true);
  const w = ctx.measureText(text).width + 26, h = size * 1.3;
  x = Math.max(w / 2 + 8, Math.min(680 - w / 2 - 8, x));
  ctx.save(); ctx.translate(0, 3); rr(ctx, x - w / 2, y - h / 2, w, h, 10); ctx.fillStyle = darken(col, 0.35); ctx.fill(); ctx.restore();
  rr(ctx, x - w / 2, y - h / 2, w, h, 10); ctx.fillStyle = c.bgSurface; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
  return { x0: x - w / 2, y0: y - h / 2, w, h };
}

export class WhichSideScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  // The predict setup mount sends beat and count Number.MAX_SAFE_INTEGER: map it to stage 1 (setup).
  static BEAT_MAPS = { [Number.MAX_SAFE_INTEGER]: [[{ idx: 1, dwellMs: null }]] };

  /** Pure: pos = dir x (x - o), in m. */
  static outcome({ x = BOOK.x, o = BOOK.o, dir = BOOK.dir } = {}) {
    const X = Number(x), O = Number(o), D = Number(dir) < 0 ? -1 : 1;
    if (!Number.isFinite(X) || !Number.isFinite(O)) return { pos: null };
    return { pos: r1(D * (X - O)) };
  }

  static WORLDS = {
    book: { label: { en: '30 m left of O, right positive' }, params: { x: -30, o: 0, dir: 1 } },
    oleft: { label: { en: 'O moves 50 m to the left' }, params: { x: -30, o: -50, dir: 1 } },
    flip: { label: { en: 'left of O is positive' }, params: { x: -30, o: 0, dir: -1 } },
    oright: { label: { en: 'O moves 50 m to the right' }, params: { x: -30, o: 50, dir: 1 } },
  };

  static ariaFor(p = BOOK) {
    const P = { ...BOOK, ...p }, pos = WhichSideScene.outcome(P).pos, d = Math.abs(P.x - P.o);
    const side = P.x < P.o ? 'left' : 'right';
    const moved = P.o !== 0 ? 'O has been moved ' + Math.abs(P.o) + ' metres to the ' + (P.o < 0 ? 'left' : 'right') + ' of where it was, and the old place is marked old O. She has not moved. ' : '';
    return 'A straight track with O and metre marks counted from O. The ' + (P.dir < 0 ? 'left' : 'right') + ' of O is the positive side. ' + moved
      + 'The athlete stands ' + d + ' metres to the ' + side + ' of O. In the explanation her position is written ' + spoken(pos)
      + ', a faded copy of her the same distance away on the other side is ' + spoken(-pos) + ', and the two places are ' + (2 * d) + ' metres apart.';
  }
  static SETUP_ARIA = 'A straight track with O and metre marks counted from O. The right of O is the positive side. '
    + 'The athlete stands 30 metres to the left of O.';
  static ARIA_LABEL = WhichSideScene.SETUP_ARIA;

  constructor(container, config) { super(container, config); this.cur = 0; this.setParams(BOOK); }
  enter(stage) { this.cur = stage; }
  isSetup() { return this.hostRole === 'setup' || this.cur === 1 || this.cur === Number.MAX_SAFE_INTEGER; }
  busy() { return this.age < (this.isSetup() ? 1.0 : 2.2); }

  setParams(p) {
    this.params = { ...BOOK, ...this.params, ...p };
    this.params.dir = this.params.dir < 0 ? -1 : 1;
    this.out = WhichSideScene.outcome(this.params);
  }
  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k]))) p[k] = Number(rest[k]);
    this.setParams(p);
    this._k.age = 0;                       // replay the explain build in the new world
    this.syncAria();
    this.animateFor?.(2600);
  }
  worldValues() { return { ...super.worldValues?.(), ...this.params, ...this.out }; }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = this.isSetup() ? WhichSideScene.SETUP_ARIA : WhichSideScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }

  athlete(ctx, c, x) {
    return drawFigure(ctx, c, { x, y: TRACK_Y, height: H, build: 'teen', facing: 1, pose: 'stand' }, figureLook(c, LOOK));
  }

  // Setup ruler: ticks on both sides, labels only at O and right of it (20..100 m) and the
  // "+" cue; the left side stays unlabelled so nothing on screen answers the prompt.
  setupRuler(ctx, c, spec) {
    const r = drawRunTrack(ctx, c, spec, { ticks: false });
    const tickY = r.bottom + 10, labelY = tickY + 12 + 26 * 0.6;
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.font = font(c, 800, 26, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const say = (t, x, y, col) => { ctx.lineWidth = 6; ctx.strokeStyle = c.bgSurface; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
    for (let m = -40; m <= 100; m += 10) {
      const x = spec.toPx(m), major = m >= 0 && m % 20 === 0;
      ctx.strokeStyle = c.label; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, tickY); ctx.lineTo(x, tickY + (major ? 12 : 7)); ctx.stroke();
      if (major) say(m === 0 ? 'O' : m === 100 ? '100 m' : String(m), x, labelY, m === 0 ? c.annot : c.label);
    }
    const ox = spec.toPx(0), ay = labelY + 26 * 1.15;
    vectorArrow(ctx, c, ox + 30, ay, { length: 160, col: c.s1ink, width: 4, head: 13 });
    say('+', ox + 16, ay, c.s1ink);
    ctx.restore();
  }

  // Explain ruler: marks every 10 m counted from O (wherever O is), signed labels every
  // 40 m (positive on the dir side), and the "+" arrow along dir.
  worldRuler(ctx, c, spec) {
    const P = this.params;
    const r = drawRunTrack(ctx, c, spec, { ticks: false });
    const tickY = r.bottom + 10, labelY = tickY + 12 + 26 * 0.6;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.font = font(c, 800, 26, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const say = (t, x, y, col) => { ctx.lineWidth = 6; ctx.strokeStyle = c.bgSurface; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
    const k0 = Math.ceil((spec.from - P.o) / 10), k1 = Math.floor((spec.to - P.o) / 10);
    for (let k = k0; k <= k1; k++) {
      const g = P.o + k * 10, x = spec.toPx(g), rel = P.dir * k * 10, major = rel % 40 === 0;
      ctx.strokeStyle = c.label; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, tickY); ctx.lineTo(x, tickY + (major ? 12 : 7)); ctx.stroke();
      if (major) say(rel === 0 ? 'O' : (rel > 0 ? '+' : '-') + Math.abs(rel), x, labelY, rel === 0 ? c.annot : c.label);
    }
    const ox = spec.toPx(P.o), ay = labelY + 26 * 1.15;
    vectorArrow(ctx, c, ox + P.dir * 30, ay, { length: 160, angle: P.dir < 0 ? Math.PI : 0, col: c.s1ink, width: 4, head: 13 });
    say('+', ox + P.dir * 16, ay, c.s1ink);
    ctx.restore();
  }

  drops(ctx, c, xs, y1) {
    ctx.save(); ctx.strokeStyle = alpha(c.label, 0.4); ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    for (const x of xs) { ctx.beginPath(); ctx.moveTo(x, BR_Y + 14); ctx.lineTo(x, y1); ctx.stroke(); }
    ctx.restore();
  }

  oMark(ctx, c, x) {
    ctx.save(); ctx.fillStyle = c.annot; rr(ctx, x - 3, TRACK_Y - 25, 6, 50, 3); ctx.fill(); ctx.restore();
  }

  // Where O stood in the book world: a faded bar and the words "old O" above the track.
  oldOMark(ctx, c, x) {
    ctx.save();
    ctx.globalAlpha = 0.45; ctx.fillStyle = c.annot; rr(ctx, x - 3, TRACK_Y - 25, 6, 50, 3); ctx.fill();
    ctx.globalAlpha = 0.8; ctx.font = font(c, 800, 26, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = c.bgSurface;
    ctx.strokeText('old O', x, TRACK_Y - 46); ctx.fillStyle = c.annot; ctx.fillText('old O', x, TRACK_Y - 46);
    ctx.restore();
  }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    if (this.isSetup()) {
      const spec = trackSpec({ from: -40, to: 100, x0: 60, x1: 620, y: TRACK_Y });
      this.setupRuler(ctx, c, spec);
      const ox = spec.toPx(0), her = spec.toPx(-30);
      this.oMark(ctx, c, ox);
      this.athlete(ctx, c, her);
      const k = clamp01((this.age - 0.3) / 0.5);
      ctx.save(); ctx.globalAlpha = k;
      this.drops(ctx, c, [ox], TRACK_Y - 28);
      drawStrobe(ctx, c, spec, { at: [-30, 0], gaps: true, gapLabels: ['30 m'], bracketY: BR_Y, tone: 'label' });
      ctx.restore();
      return;
    }
    // Explain: the sign, the other side, the gap between (all from the params).
    // One ground window for every world (P-144 fix2): she keeps her pixel, O slides along it,
    // and a faded "old O" stays at ground 0 when O has moved.
    const P = this.params, pos = this.out.pos ?? 0, tw = 2 * P.o - P.x;
    const spec = trackSpec({ from: GROUND.from, to: GROUND.to, x0: 40, x1: 640, y: TRACK_Y });
    this.worldRuler(ctx, c, spec);
    if (P.o !== 0) this.oldOMark(ctx, c, spec.toPx(0));
    this.oMark(ctx, c, spec.toPx(P.o));
    const herX = spec.toPx(P.x), twinX = spec.toPx(tw);
    const g = clamp01((this.age - 0.8) / 0.5);
    if (g > 0 && pos !== 0) {
      ctx.save(); ctx.globalAlpha = 0.3 * g; this.athlete(ctx, c, twinX); ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.6 * g; tagAt(ctx, c, signed(-pos), twinX, TAG_Y, pos < 0 ? c.s1 : c.s5); ctx.restore();
    }
    this.athlete(ctx, c, herX);
    const p = clamp01((this.age - 0.2) / 0.4);
    if (p > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, p * 2); tagAt(ctx, c, signed(pos), herX, TAG_Y + 10 * (1 - outBack(p)), pos < 0 ? c.s5 : c.s1); ctx.restore(); }
    const b = clamp01((this.age - 1.4) / 0.5);
    if (b > 0 && pos !== 0) {
      ctx.save(); ctx.globalAlpha = b;
      drawStrobe(ctx, c, spec, { at: [Math.min(P.x, tw), Math.max(P.x, tw)], gaps: true, gapLabels: [Math.abs(2 * pos) + ' m'], bracketY: BR_Y, tone: 'label' });
      ctx.restore();
    }
  }
}
