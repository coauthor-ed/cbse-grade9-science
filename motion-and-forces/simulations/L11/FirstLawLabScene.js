/**
 * FirstLawLabScene - interactive companion simulation for L11 Socratic episode
 * "No Net Force: What Keeps It Moving?" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) extending GalileoScene in the exact L11 art system.
 *
 * Stages (0..7):
 *   0 predict           wooden block slides right at 4 m/s on ideal frictionless floor (1 s then freezes); no dots/spoilers
 *   1 observe-floors    interactive floor switcher ('Rough floor' | 'Ice' | 'Zero friction') with synced mini v-t graph & strobe dots
 *   2 firstlaw-locked   animated two-row view: at rest stays at rest (v = 0) & moving keeps steady velocity (v = 4 m/s)
 *   3 observe-impetus   interactive coach refuting force-needed-to-keep-moving (0 N push; switch to Zero friction)
 *   4 observe-speedup   interactive push lab ('0 N (none)' | '+10 N (fwd)' | '-10 N (back)') with synced mini v-t graph
 *   5 observe-vertical  interactive vertical-balance lab ('Weight only' falling imbalance vs 'Weight + Floor' level glide)
 *   6 transfer-puck     unspoiled transfer: 10 N puck gliding at 6 m/s on frictionless air table (10 N up vs 10 N down)
 *   7 summary           animated visual showcase of Newton's first law, balanced vertical support, and flat v-t graph
 */
import { GalileoScene } from './GalileoScene.js';
import {
  alpha, clamp01, darken, drawBackdrop, font, inOutSine, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { drawMotionArrow } from '../shared/MotionCast.js';
import { drawTag } from '../shared/MotionGraph.js';
import { drawBoxOn, drawForce, drawNet } from '../shared/ForceCast.js';
import { CartLabScene } from '../L12/CartLabScene.js';

const HAND = CartLabScene.prototype;
const RUN_S = 1.6;
const PREDICT_S = 1.25;
const ease = (a, t0, d) => inOutSine(clamp01((a - t0) / d));
const NET0 = [{ newtons: 1, dir: 1 }, { newtons: 1, dir: -1 }];

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_LOCKED = 2;
const STAGE_IMPETUS_COACH = 3;
const STAGE_SPEEDUP_COACH = 4;
const STAGE_VERTICAL_COACH = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_LOCKED),
  ONE(STAGE_IMPETUS_COACH),
  ONE(STAGE_SPEEDUP_COACH),
  ONE(STAGE_VERTICAL_COACH),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

const FLOOR_ORDER = ['Rough floor', 'Ice', 'Zero friction'];
const FLOORS = {
  'Rough floor': {
    kind: 'rough', friction: 12, xEnd: 244, stopFrac: 0.62, arrowLen: 82, tone: 6,
  },
  Ice: {
    kind: 'ice', friction: 3, xEnd: 430, stopFrac: 0.90, arrowLen: 34, tone: 4,
  },
  'Zero friction': {
    kind: 'ideal', friction: 0, xEnd: 572, stopFrac: 1.0, arrowLen: 0, tone: 1,
  },
};

const PUSH_ORDER = ['0 N (none)', '+10 N (fwd)', '-10 N (back)'];
const PUSHES = {
  '0 N (none)': {
    f: 0, v1: 4, xEnd: 540, label: 'Steady 4 m/s (a = 0)', tone: 1,
  },
  '+10 N (fwd)': {
    f: 10, v1: 8, xEnd: 584, label: 'Speeds up: 4 → 8 m/s', tone: 2,
  },
  '-10 N (back)': {
    f: -10, v1: 0, xEnd: 340, label: 'Slows down: 4 → 0 m/s', tone: 6,
  },
};

const fmt = (n) => {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

export class FirstLawLabScene extends GalileoScene {
  static MODE = 'lab';
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive physics floor lab comparing how a sliding wooden block moves across rough floor, ice, and zero friction, how sideways net force changes velocity, and how floor push balances weight.';

  static CONTROLS = [
    {
      id: 'floor',
      type: 'segmented',
      label: 'Floor',
      value: 'Rough floor',
      options: ['Rough floor', 'Ice', 'Zero friction'],
    },
    {
      id: 'push',
      type: 'segmented',
      label: 'Sideways push',
      value: '+10 N (fwd)',
      options: ['0 N (none)', '+10 N (fwd)', '-10 N (back)'],
    },
    {
      id: 'vertical',
      type: 'segmented',
      label: 'Vertical forces',
      value: 'Weight only',
      options: ['Weight only', 'Weight + Floor'],
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'A wooden block slides right at 4 m/s across an imagined frictionless level floor with nothing pushing or pulling it sideways. No strobe dots or outcomes are shown yet.',
      },
    },
    'observe-floors': {
      beat: STAGE_OBSERVE,
      count: 8,
      params: { floor: 'Rough floor' },
      interactiveControls: ['floor'],
      ariaLabel: {
        en: 'Floor-friction lab starting on Rough floor with 0 N sideways push. Switch to Ice and Zero friction to compare the strobe dots, mini v-t graph, and velocity.',
      },
      observations: {
        floor: {
          'Rough floor': { en: 'Rough floor pushes back with 12 N friction; dots crowd together and the block stops quickly.' },
          Ice: { en: 'Ice pushes back with only 3 N friction, so the block glides much farther before slowing down.' },
          'Zero friction': { en: 'Zero friction leaves 0 N horizontal force: strobe dots stay equally spaced and the block keeps gliding at steady 4 m/s.' },
        },
      },
    },
    'firstlaw-locked': {
      beat: STAGE_LOCKED,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Two zero-net-force cases: a block at rest stays at rest (v = 0), and a sliding block keeps moving straight at constant 4 m/s with equally spaced strobe dots.',
      },
    },
    'observe-impetus-coach': {
      beat: STAGE_IMPETUS_COACH,
      count: 8,
      params: { floor: 'Rough floor' },
      interactiveControls: ['floor'],
      ariaLabel: {
        en: 'No-push test starting on Rough floor. Switch to Zero friction to confirm that with 0 N sideways push, removing friction stops the slowdown.',
      },
      observations: {
        floor: {
          'Rough floor': { en: 'Rough floor slows the block only because 12 N friction opposes it.' },
          Ice: { en: 'Ice has smaller 3 N friction, so the block keeps moving much longer with zero push.' },
          'Zero friction': { en: 'Zero friction: with 0 N sideways push and 0 N friction, the block never slows down and keeps steady 4 m/s.' },
        },
      },
    },
    'observe-speedup-coach': {
      beat: STAGE_SPEEDUP_COACH,
      count: 8,
      params: { push: '+10 N (fwd)' },
      interactiveControls: ['push'],
      ariaLabel: {
        en: 'Horizontal force test on a frictionless floor starting with +10 N forward push. Switch to 0 N (none) to see what happens when no force pushes it.',
      },
      observations: {
        push: {
          '0 N (none)': { en: '0 N (none): with zero net force, strobe dots stay equally spaced and speed remains fixed at 4 m/s (never speeds up!).' },
          '+10 N (fwd)': { en: '+10 N (fwd): a forward push creates a forward net force, widening dot gaps as speed climbs from 4 to 8 m/s.' },
          '-10 N (back)': { en: '-10 N (back): a backward push creates a backward net force, crowding dots as speed drops from 4 to 0 m/s.' },
        },
      },
    },
    'observe-vertical-coach': {
      beat: STAGE_VERTICAL_COACH,
      count: 8,
      params: { vertical: 'Weight only' },
      interactiveControls: ['vertical'],
      ariaLabel: {
        en: 'Vertical force balance on the sliding block, starting with Weight only (20 N down). Switch to Weight + Floor to inspect the upward floor support.',
      },
      observations: {
        vertical: {
          'Weight only': { en: 'Weight (20 N) pulls straight down toward Earth — if nothing balanced it, the block would fall through the floor!' },
          'Weight + Floor': { en: 'The floor pushes straight up with 20 N normal force, cancelling 20 N weight so vertical net force = 0 N.' },
        },
      },
    },
    'transfer-puck': {
      beat: STAGE_TRANSFER,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: a 10 N puck glides right at 6 m/s on a frictionless air table, with 10 N upward air push balancing 10 N weight and zero horizontal push.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary of Newton first law: zero net force keeps rest at rest and motion at steady velocity; vertical weight and normal force balance to zero.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._floorKind = 'Rough floor';
    this._push = '+10 N (fwd)';
    this._vertical = 'Weight only';
    this._hitRects = [];
    this._replayRect = null;
  }

  _stageDur(stage) {
    if (reducedMotion()) return 0;
    return stage === STAGE_PREDICT ? PREDICT_S : RUN_S;
  }

  _progress(durSec = RUN_S) {
    if (reducedMotion()) return 1;
    return clamp01(this.age / durSec);
  }

  enter(stage) {
    this._hitRects = [];
    this._replayRect = null;
    this._floorKind = 'Rough floor';
    this._push = '+10 N (fwd)';
    this._vertical = 'Weight only';
    const ms = this._stageDur(stage) * 1000;
    if (ms > 0) this.animateFor(ms + 300);
  }

  isControlHidden(id) {
    if (id === 'floor') return this.stage !== STAGE_OBSERVE && this.stage !== STAGE_IMPETUS_COACH;
    if (id === 'push') return this.stage !== STAGE_SPEEDUP_COACH;
    if (id === 'vertical') return this.stage !== STAGE_VERTICAL_COACH;
    return false;
  }

  getControlValue(id) {
    if (id === 'floor') return this._floorKind;
    if (id === 'push') return this._push;
    if (id === 'vertical') return this._vertical;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'floor' && FLOORS[val]) {
      this._floorKind = val;
      this._k.age = 0;
      if (val !== 'Rough floor') this.celebrate(460, 120, 10, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'push' && PUSHES[val]) {
      this._push = val;
      this._k.age = 0;
      if (val === '0 N (none)') this.celebrate(460, 120, 10, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'vertical' && (val === 'Weight only' || val === 'Weight + Floor')) {
      this._vertical = val;
      this._k.age = 0;
      if (val === 'Weight + Floor') this.celebrate(340, 150, 10, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    }
  }

  busy() {
    if (reducedMotion()) return false;
    return this.age < this._stageDur(this.stage) + 0.15;
  }

  pointerDown(p) {
    if (this._replayRect) {
      const r = this._replayRect;
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        this._k.age = 0;
        this.animateFor(reducedMotion() ? 100 : this._stageDur(this.stage) * 1000 + 300);
        return;
      }
    }
    for (const h of this._hitRects) {
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        if (!this._guard(h.control)) return;
        this.onControlChange(h.control, h.value);
        this.recordObservation?.(h.control, h.value);
        this.requestUiUpdate?.();
        return;
      }
    }
  }

  draw(ctx, c) {
    this._hitRects = [];
    this._replayRect = null;
    drawBackdrop(ctx, c, 'dots');
    if (this.stage === STAGE_PREDICT) this._drawPredict(ctx, c);
    else if (this.stage === STAGE_OBSERVE) this._drawFloorsLab(ctx, c, null);
    else if (this.stage === STAGE_LOCKED) this._drawLocked(ctx, c);
    else if (this.stage === STAGE_IMPETUS_COACH) this._drawFloorsLab(ctx, c, 'Push = 0 N — try Zero friction');
    else if (this.stage === STAGE_SPEEDUP_COACH) this._drawSpeedupLab(ctx, c);
    else if (this.stage === STAGE_VERTICAL_COACH) this._drawVerticalLab(ctx, c);
    else if (this.stage === STAGE_TRANSFER) this._drawTransfer(ctx, c);
    else this._drawSummary(ctx, c);
  }

  _drawReplayChip(ctx, c, x, y, align = 'right') {
    const box = pill(ctx, c, 'Replay', x, y, {
      align,
      variant: 'outline',
      bg: c.bgSurface,
      tone: c.stroke,
      size: 15,
    });
    this._replayRect = { x: box.x0, y: box.y0, w: box.w, h: box.h };
  }

  _block(ctx, c, x, y, w = 114, h = 70, o = {}) {
    return drawBoxOn(ctx, c, { x, y, w, h, kind: 'block', alpha: o.alpha });
  }

  _handAt(ctx, c, x, y, fromLeft, k) {
    if (k <= 0) return;
    const s = fromLeft ? -1 : 1;
    HAND.hand.call(HAND, ctx, c, {
      x: x + s * 2, y, len: 52, view: 'back', dir: -Math.PI / 2, palm: -s, arm: { x: x + s * 180, y: y + 54 }, alpha: k,
    });
  }

  /**
   * Compact synced velocity-time (v-t) graph inspired by FirstLawScene's graphs mode.
   * vFn(u) returns velocity in [0..vMax] for progress u in [0..1].
   */
  _drawMiniVT(ctx, c, { x, y, w, h, vMax, vRef = 4, p, vFn, tone, label }) {
    ctx.save();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = c.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    const gx0 = x + 34;
    const gx1 = x + w - 14;
    const gy0 = y + 22;
    const gy1 = y + h - 22;
    const px = (u) => gx0 + (gx1 - gx0) * clamp01(u);
    const py = (v) => gy1 - (gy1 - gy0) * clamp01(v / vMax);

    // Subtle horizontal reference line at vRef (4 m/s)
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = alpha(c.labelMuted, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx0, py(vRef));
    ctx.lineTo(gx1, py(vRef));
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx0, gy0 - 4);
    ctx.lineTo(gx0, gy1);
    ctx.lineTo(gx1 + 4, gy1);
    ctx.stroke();

    // Axis labels (>= 15px)
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('v', gx0 - 8, gy0 + 2);
    ctx.fillText('0', gx0 - 8, gy1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('t', gx1 - 2, gy1 + 4);

    if (label) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = tone;
      ctx.fillText(label, gx1, y + 12);
    }

    // Traced v-t curve up to progress p
    const steps = 24;
    const uEnd = clamp01(p);
    ctx.strokeStyle = tone;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * uEnd;
      const sx = px(u);
      const sy = py(vFn(u));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Live head dot
    const hx = px(uEnd);
    const hy = py(vFn(uEnd));
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fillStyle = tone;
    ctx.fill();
    ctx.strokeStyle = c.bgSurface;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawPredict(ctx, c) {
    const fl = 236;
    const t = reducedMotion() ? 1 : clamp01((this.age - 0.15) / 1.0);
    const x = 190 + 160 * t;
    this.idealFloor(ctx, c, -12, 720, fl, 34);
    const b = this._block(ctx, c, x, fl, 150, 92);
    drawMotionArrow(ctx, c, 'v', x - 56, b.top.y - 28, { length: 112, label: 'v = 4 m/s', side: 1, size: 17 });
    drawNet(ctx, c, 340, fl + 68, NET0, { label: 'net force = 0', side: 1, size: 15 });
    pill(ctx, c, 'Friction = 0  |  No sideways push — what happens?', 340, 38, { variant: 'tint', tone: c.accent, size: 15 });
  }

  _drawFloorsLab(ctx, c, coachHint) {
    const cfg = FLOORS[this._floorKind] || FLOORS['Rough floor'];
    const p = this._progress(RUN_S);
    const moveT = clamp01(p / cfg.stopFrac);
    const isZero = this._floorKind === 'Zero friction';
    const x0 = 104;
    const prog = isZero ? moveT : (2 * moveT - moveT * moveT);
    const xNow = x0 + (cfg.xEnd - x0) * prog;
    const vNow = isZero ? 4 : 4 * (1 - moveT);
    const toneCol = c['s' + cfg.tone];

    // Top-left: synced mini v-t graph (replaces heavy drawSheet text card)
    this._drawMiniVT(ctx, c, {
      x: 16,
      y: 10,
      w: 224,
      h: 108,
      vMax: 5,
      vRef: 4,
      p,
      vFn: (u) => (isZero ? 4 : 4 * (1 - clamp01(u / cfg.stopFrac))),
      tone: toneCol,
      label: isZero ? 'v = 4 steady' : `v: ${fmt(vNow)} m/s`,
    });

    // Top-right: compact badges + Replay + interactive floor chips
    pill(ctx, c, 'Push = 0 N', 256, 24, {
      align: 'left', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15,
    });
    pill(ctx, c, isZero ? 'Friction: 0 N' : `Friction: ${cfg.friction} N`, 374, 24, {
      align: 'left', variant: 'tint', tone: toneCol, size: 15,
    });
    this._drawReplayChip(ctx, c, 664, 24, 'right');

    if (this._guard('floor')) {
      this._drawCanvasChips(ctx, c, 'floor', FLOOR_ORDER, this._floorKind, 460, 68);
    }
    if (coachHint) {
      pill(ctx, c, coachHint, 460, 108, { variant: 'tint', tone: c.accent, size: 15 });
    }

    const fl = 258;
    this.floor(ctx, c, cfg.kind, 24, isZero ? 720 : 656, fl, 30, { seed: 14 });

    // Direct floor-tap cycles floor surface
    if (this._guard('floor')) {
      const nextFloor = FLOOR_ORDER[(FLOOR_ORDER.indexOf(this._floorKind) + 1) % FLOOR_ORDER.length];
      this._hitRects.push({ control: 'floor', value: nextFloor, x: 24, y: fl - 4, w: 632, h: 36 });
    }

    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= moveT + 1e-6) {
        const pu = isZero ? u : (2 * u - u * u);
        pts.push(x0 + (cfg.xEnd - x0) * pu);
      }
    }
    if (pts.length) {
      this.dots(ctx, c, pts, fl, isZero ? { by: fl + 48 } : {});
    }
    if (!isZero && moveT >= 0.99) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = c.annot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cfg.xEnd, fl - 88);
      ctx.lineTo(cfg.xEnd, fl + 34);
      ctx.stroke();
      ctx.restore();
    }

    const b = this._block(ctx, c, xNow, fl, 110, 68);
    if (!isZero) {
      const kf = 1 - ease(moveT, 0.92, 0.08);
      if (kf > 0.04) {
        drawForce(ctx, c, b.bottom.x, fl - 2, { length: cfg.arrowLen, angle: Math.PI, label: '', fit: false, alpha: kf });
        drawTag(ctx, c, `friction ${cfg.friction} N`, Math.max(92, b.bottom.x - cfg.arrowLen * 0.5), fl + 34, {
          size: 15, col: c.s3ink ?? darken(c.s3, 0.3), alpha: kf, prefer: [[0, 0]],
        });
      }
    } else {
      drawMotionArrow(ctx, c, 'a', 82, fl + 48, { length: 0, label: 'a = 0', side: 1, size: 15 });
    }
    drawMotionArrow(ctx, c, 'v', xNow - 32, b.top.y - 24, {
      length: vNow > 0.2 ? Math.max(22, (vNow / 4) * 74) : 0,
      label: vNow > 0.2 ? `v = ${fmt(vNow)} m/s` : 'v = 0',
      side: 1,
      size: 15,
    });
  }

  _drawLocked(ctx, c) {
    const p = this._progress(RUN_S);
    // Top row: at rest
    const f1 = 126;
    this.idealFloor(ctx, c, 24, 656, f1, 24);
    const b1 = this._block(ctx, c, 260, f1, 96, 56);
    drawMotionArrow(ctx, c, 'v', 260, b1.top.y - 20, { length: 0, label: 'v = 0', side: 1, size: 15 });
    pill(ctx, c, 'At rest: stays at rest', 26, 26, { align: 'left', variant: 'tint', tone: c.s1, size: 15 });
    drawNet(ctx, c, 480, f1 - 28, NET0, { label: 'net force = 0', side: 1, size: 16 });
    this._drawReplayChip(ctx, c, 656, 26, 'right');

    // Bottom row: moving at constant velocity
    const f2 = 278;
    const x0 = 110;
    const x = x0 + 360 * p;
    this.idealFloor(ctx, c, 24, 720, f2, 24);
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) pts.push(x0 + 360 * u);
    }
    if (pts.length) this.dots(ctx, c, pts, f2, { by: f2 + 38 });
    const b2 = this._block(ctx, c, x, f2, 96, 56);
    drawMotionArrow(ctx, c, 'v', x - 34, b2.top.y - 20, { length: 74, label: 'v = 4 m/s', side: 1, size: 15 });
    pill(ctx, c, 'Moving: keeps same velocity', 26, 178, { align: 'left', variant: 'tint', tone: c.accent, size: 15 });
    drawNet(ctx, c, 480, f2 - 64, NET0, { label: 'net force = 0', side: 1, size: 16 });
  }

  _drawSpeedupLab(ctx, c) {
    const cfg = PUSHES[this._push] || PUSHES['+10 N (fwd)'];
    const p = this._progress(RUN_S);
    const x0 = 134;
    let prog = p;
    let vNow = 4;
    if (this._push === '+10 N (fwd)') {
      prog = 0.62 * p + 0.38 * p * p;
      vNow = 4 + 4 * p;
    } else if (this._push === '-10 N (back)') {
      prog = 2 * p - p * p;
      vNow = 4 * (1 - p);
    }
    const xNow = x0 + (cfg.xEnd - x0) * prog;
    const toneCol = c['s' + cfg.tone];

    // Top-left: synced mini v-t graph (vMax = 9 m/s so 4 -> 8 climbs cleanly)
    this._drawMiniVT(ctx, c, {
      x: 16,
      y: 10,
      w: 224,
      h: 108,
      vMax: 9,
      vRef: 4,
      p,
      vFn: (u) => (this._push === '+10 N (fwd)' ? 4 + 4 * u : this._push === '-10 N (back)' ? 4 * (1 - u) : 4),
      tone: toneCol,
      label: this._push === '0 N (none)' ? 'flat (a = 0)' : `v: ${fmt(vNow)} m/s`,
    });

    // Top-right: compact badges + Replay + interactive push chips
    pill(ctx, c, 'Friction = 0 N', 256, 24, {
      align: 'left', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15,
    });
    pill(ctx, c, cfg.label, 566, 24, {
      align: 'right', variant: 'tint', tone: toneCol, size: 15,
    });
    this._drawReplayChip(ctx, c, 664, 24, 'right');

    if (this._guard('push')) {
      this._drawCanvasChips(ctx, c, 'push', PUSH_ORDER, this._push, 460, 68);
    }

    const fl = 258;
    this.idealFloor(ctx, c, 24, 720, fl, 30);

    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) {
        const pu = this._push === '+10 N (fwd)' ? (0.62 * u + 0.38 * u * u) : this._push === '-10 N (back)' ? (2 * u - u * u) : u;
        pts.push(x0 + (cfg.xEnd - x0) * pu);
      }
    }
    if (pts.length) this.dots(ctx, c, pts, fl, { by: fl + 48 });

    const b = this._block(ctx, c, xNow, fl, 108, 66);
    if (this._push === '+10 N (fwd)') {
      this._handAt(ctx, c, b.back.x, fl - 26, true, 1);
      drawForce(ctx, c, b.front.x, fl - 33, { length: 76, angle: 0, label: '+10 N', fit: false, at: 0.6, size: 15 });
    } else if (this._push === '-10 N (back)') {
      this._handAt(ctx, c, b.front.x, fl - 26, false, 1);
      drawForce(ctx, c, b.back.x, fl - 33, { length: 76, angle: Math.PI, label: '-10 N', fit: false, at: 0.6, size: 15 });
    } else {
      drawNet(ctx, c, 82, fl + 48, NET0, { label: 'net force = 0', side: 1, size: 15 });
    }

    drawMotionArrow(ctx, c, 'v', xNow - 32, b.top.y - 24, {
      length: vNow > 0.2 ? Math.max(22, (vNow / 8) * 96) : 0,
      label: vNow > 0.2 ? `v = ${fmt(vNow)} m/s` : 'v = 0',
      side: 1,
      size: 15,
    });
  }

  _drawVerticalLab(ctx, c) {
    const both = this._vertical === 'Weight + Floor';
    const p = this._progress(RUN_S);
    const fl = 216;
    const xNow = 220 + 180 * p;
    const fallDrop = both ? 0 : 68 * p * p;
    const blockY = fl + fallDrop;

    // Compact top badges (no heavy drawSheet wall)
    pill(ctx, c, 'Weight: 20 N down', 20, 24, {
      align: 'left', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15,
    });
    pill(ctx, c, both ? 'Floor: 20 N up · Net = 0 N' : 'No floor push → falls!', 562, 24, {
      align: 'right', bg: both ? c.s3 : c.bad, size: 15,
    });
    this._drawReplayChip(ctx, c, 660, 24, 'right');

    if (this._guard('vertical')) {
      this._drawCanvasChips(ctx, c, 'vertical', ['Weight only', 'Weight + Floor'], this._vertical, 340, 68);
    }

    // Floor: solid ideal floor when balanced; dashed ghost floor when Weight only (showing fall-through!)
    if (both) {
      this.idealFloor(ctx, c, 24, 720, fl, 28);
    } else {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = alpha(c.bad, 0.55);
      ctx.lineWidth = 2.5;
      rr(ctx, 24, fl, 632, 26, 6);
      ctx.stroke();
      ctx.restore();
      drawTag(ctx, c, 'without floor support', 114, fl + 42, {
        size: 15, col: c.bad, prefer: [[0, 0]],
      });
    }

    // Parabolic drop strobe ghosts in Weight-only mode
    if (!both) {
      for (let i = 0; i < 3; i++) {
        const u = i / 3;
        if (u < p - 0.08) {
          this._block(ctx, c, 220 + 180 * u, fl + 68 * u * u, 110, 66, { alpha: 0.18 + 0.08 * i });
        }
      }
    }

    const b = this._block(ctx, c, xNow, blockY, 110, 66);
    // Direct tap on block toggles vertical support
    if (this._guard('vertical')) {
      const nextV = both ? 'Weight only' : 'Weight + Floor';
      this._hitRects.push({ control: 'vertical', value: nextV, x: b.box.x, y: b.box.y, w: b.box.w, h: b.box.h });
    }

    drawMotionArrow(ctx, c, 'v', xNow + b.box.w / 2 + 10, b.centre.y, {
      length: 76,
      angle: both ? 0 : Math.atan2(136 * p, 180),
      label: both ? 'v = 4 m/s level' : 'curves down!',
      side: 1,
      size: 15,
    });
    drawForce(ctx, c, b.centre.x - 16, b.centre.y, {
      length: 62, angle: Math.PI / 2, label: 'weight 20 N', fit: false, at: 0.72, size: 15,
    });
    if (both) {
      const kUp = reducedMotion() ? 1 : ease(this.age, 0.05, 0.35);
      drawForce(ctx, c, b.bottom.x + 16, b.bottom.y - 2, {
        length: 62 * kUp, angle: -Math.PI / 2, label: 'floor 20 N', fit: false, at: 0.78, size: 15, alpha: kUp,
      });
      drawNet(ctx, c, 94, fl + 56, NET0, { label: 'vertical net = 0', side: 1, size: 15, alpha: kUp });
    }
  }

  _drawTransfer(ctx, c) {
    const fl = 236;
    const p = this._progress(RUN_S);
    const x = 180 + 180 * p;
    this.idealFloor(ctx, c, 24, 720, fl, 30);
    const b = drawBoxOn(ctx, c, { x, y: fl, w: 108, h: 42, kind: 'block', tone: 1 });
    drawMotionArrow(ctx, c, 'v', b.front.x + 10, b.centre.y, { length: 88, label: '6 m/s', side: 1, size: 16 });
    drawForce(ctx, c, b.centre.x - 12, b.centre.y, { length: 58, angle: Math.PI / 2, label: 'weight 10 N', fit: false, at: 0.76, size: 15 });
    drawForce(ctx, c, b.bottom.x + 12, b.bottom.y - 2, { length: 58, angle: -Math.PI / 2, label: 'air push 10 N', fit: false, at: 0.78, size: 15 });
    pill(ctx, c, 'Friction = 0 N  |  Sideways push = 0 N  — 5 s later?', 340, 36, { variant: 'tint', tone: c.accent, size: 15 });
  }

  _drawSummary(ctx, c) {
    // Animated visual summary of Newton's First Law (replaces 3-card text wall):
    // Top-left: At rest (v = 0, balanced 20 N up/down, net = 0)
    // Top-right: Synced flat v-t graph (v = 4 m/s steady, a = 0)
    // Bottom lane: Moving block gliding at steady 4 m/s with equal strobe gaps & balanced vertical forces
    const p = this._progress(RUN_S);

    // Header badges + Replay
    pill(ctx, c, "Newton's First Law · Net force = 0 N", 20, 22, {
      align: 'left', variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayChip(ctx, c, 660, 22, 'right');

    // Top-left: At rest with balanced vertical forces
    const f1 = 126;
    this.idealFloor(ctx, c, 20, 412, f1, 18);
    const b1 = this._block(ctx, c, 134, f1, 84, 48);
    drawForce(ctx, c, b1.centre.x - 12, b1.centre.y, { length: 38, angle: Math.PI / 2, label: '', fit: false });
    drawForce(ctx, c, b1.bottom.x + 12, b1.bottom.y - 2, { length: 38, angle: -Math.PI / 2, label: '', fit: false });
    drawTag(ctx, c, '20 N ↓ = 20 N ↑', 296, 108, { size: 15, col: c.s3ink ?? darken(c.s3, 0.3), prefer: [[0, 0]] });
    pill(ctx, c, 'At rest → stays at rest (v = 0)', 296, 80, {
      variant: 'tint', tone: c.s1, size: 15,
    });

    // Top-right: Synced flat v-t graph
    this._drawMiniVT(ctx, c, {
      x: 432,
      y: 48,
      w: 228,
      h: 104,
      vMax: 5,
      vRef: 4,
      p,
      vFn: () => 4,
      tone: c.s3,
      label: 'flat v = 4 m/s',
    });

    // Bottom lane: Gliding at constant velocity with equal strobe dots + balanced vertical arrows
    const f2 = 286;
    const x0 = 96;
    const x = x0 + 440 * p;
    this.idealFloor(ctx, c, 20, 720, f2, 20);
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) pts.push(x0 + 440 * u);
    }
    if (pts.length) this.dots(ctx, c, pts, f2, { by: f2 + 32 });
    const b2 = this._block(ctx, c, x, f2, 88, 48);
    drawForce(ctx, c, b2.centre.x - 12, b2.centre.y, { length: 38, angle: Math.PI / 2, label: '', fit: false, alpha: 0.8 });
    drawForce(ctx, c, b2.bottom.x + 12, b2.bottom.y - 2, { length: 38, angle: -Math.PI / 2, label: '', fit: false, alpha: 0.8 });
    drawMotionArrow(ctx, c, 'v', x - 34, b2.top.y - 16, { length: 74, label: 'v = 4 m/s', side: 1, size: 15 });

    pill(ctx, c, 'Moving → steady velocity (equal dots, a = 0)', 20, 174, {
      align: 'left', variant: 'tint', tone: c.s3, size: 15,
    });
    drawNet(ctx, c, 540, 184, NET0, { label: 'net = 0', side: 1, size: 15 });
  }

  _drawCanvasChips(ctx, c, controlId, options, activeVal, cx, y) {
    const gap = 8;
    const items = options.map((val) => {
      ctx.save();
      ctx.font = font(c, 800, 15, false);
      const w = ctx.measureText(val).width + 20;
      ctx.restore();
      return { val, w };
    });
    const totalW = items.reduce((s, x) => s + x.w, 0) + gap * (items.length - 1);
    let x = cx - totalW / 2;
    for (const it of items) {
      const on = it.val === activeVal;
      const box = pill(ctx, c, it.val, x, y, {
        align: 'left',
        variant: on ? 'solid' : 'outline',
        bg: on ? c.accent : c.bgSurface,
        tone: on ? c.accent : c.stroke,
        size: 15,
      });
      this._hitRects.push({ control: controlId, value: it.val, x: box.x0, y: box.y0, w: box.w, h: box.h });
      x += it.w + gap;
    }
  }
}
