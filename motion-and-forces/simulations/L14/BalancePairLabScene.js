/**
 * BalancePairLabScene - interactive companion simulation for L14 Socratic episode
 * "Two Spring Balances: Who Pulls Harder?" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) extending SimScene in the exact
 * BalancePairScene art system (wall block, screw hook, two hooked spring balances,
 * live pointers, equal-and-opposite force arrows, fist, and SimFigure tug-of-war).
 *
 * Stages (0..7):
 *   0 predict               two hooked balances on table; scale windows covered by "?" cards; no spoilers
 *   1 observe-pull          interactive hand-pull lab ('0 N (slack)' | '2 N' | '4 N' | '6 N') + direct drag on fist
 *   2 pair-locked           animated 0->2->6 N pull settling at 6 N: both scales read 6 N, equal & opposite arrows
 *   3 observe-puller-coach  interactive coach refuting puller-exerts-bigger-force (start 0 N -> test 6 N) + drag
 *   4 observe-wall-coach    animated anchor-swap lab ('Wall hook' <-> 'Second hand') refuting fixed-anchor-pulls-harder
 *   5 observe-pair-coach    animated object-isolation lab ('Joined pair' | 'Only on A' | 'Only on B') refuting cancellation
 *   6 transfer-tug          fresh transfer: SimFigure adult & child holding stationary tug-of-war rope with P (?) & Q (8 N)
 *   7 summary               live animated visual showcase of Newton's third law (equal, opposite, two objects)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  alpha, clamp, clamp01, darken, drawBackdrop, font, inOutSine, lighten, mix, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureLook } from 'simulations/base/kit/SimFigure.js';
import { drawForce, drawSpringBalance } from '../shared/ForceCast.js';
import { drawTag } from '../shared/MotionGraph.js';

const RUN_S = 0.85;
const LOCK_S = 1.65;
const SWAP_S = 0.65;
const ISO_S = 0.55;
const ease = (a, t0, d) => inOutSine(clamp01((a - t0) / d));

const LEN = 138;
const BW = 84;
const ROD = 6;
const MAX = 10;
const SPAN = LEN - 62;
const AY = 204;
const WALL_X = 36;
const RING_A = WALL_X + 16;
const HOOK_GAP = 14;
const TABLE_Y = 314;
const PX_PER_N = 12;

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_LOCKED = 2;
const STAGE_PULLER_COACH = 3;
const STAGE_WALL_COACH = 4;
const STAGE_PAIR_COACH = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_LOCKED),
  ONE(STAGE_PULLER_COACH),
  ONE(STAGE_WALL_COACH),
  ONE(STAGE_PAIR_COACH),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

const PULL_VALS = {
  '0 N (slack)': 0,
  '2 N': 2,
  '4 N': 4,
  '6 N': 6,
};
const PULL_OPTS = ['0 N (slack)', '2 N', '4 N', '6 N'];

function nearestPullOption(val) {
  let best = '0 N (slack)';
  let bestD = Infinity;
  for (const k of PULL_OPTS) {
    const d = Math.abs(PULL_VALS[k] - val);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

/** Smooth 0 -> 2 -> 6 N animation curve (inspired by sibling BalancePairScene). */
function lockedReadingAt(a) {
  if (reducedMotion()) return 6;
  const pts = [0, 2, 6];
  const t0 = 0.12;
  const step = 0.68;
  for (let i = 0; i < 2; i++) {
    const t = t0 + i * step;
    if (a < t + step) return pts[i] + (pts[i + 1] - pts[i]) * ease(a, t, step);
  }
  return 6;
}

export class BalancePairLabScene extends SimScene {
  static MODE = 'lab';
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive spring-balance lab with balance A hooked on the left and balance B pulled by a hand on the right, showing equal readings and equal opposite forces acting on two different balances.';

  static CONTROLS = [
    {
      id: 'pull',
      type: 'segmented',
      label: 'Hand pull',
      value: '0 N (slack)',
      options: ['0 N (slack)', '2 N', '4 N', '6 N'],
    },
    {
      id: 'anchor',
      type: 'segmented',
      label: 'Left end',
      value: 'Wall hook',
      options: ['Wall hook', 'Second hand'],
    },
    {
      id: 'focus',
      type: 'segmented',
      label: 'Inspect',
      value: 'Joined pair',
      options: ['Joined pair', 'Only on A', 'Only on B'],
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Two identical spring balances A and B lie hooked together on a table. Balance A is hooked to a wall and your hand holds balance B. Both scale windows are covered by question-mark cards.',
      },
    },
    'observe-pull': {
      beat: STAGE_OBSERVE,
      count: 8,
      params: { pull: '0 N (slack)' },
      interactiveControls: ['pull'],
      ariaLabel: {
        en: 'Spring-balance pull lab starting at 0 N (slack). Drag the hand or choose 2 N, 4 N, or 6 N to pull balance B and compare both scale pointers and force arrows.',
      },
      observations: {
        pull: {
          '0 N (slack)': { en: 'With 0 N pull, both springs are relaxed and both balances read 0 N.' },
          '2 N': { en: 'At 2 N pull, balance A reads 2 N and balance B reads 2 N — both pointers match with 0 N difference.' },
          '4 N': { en: 'At 4 N pull, balance A reads 4 N and balance B reads 4 N — both stretch equally.' },
          '6 N': { en: 'At 6 N pull, balance A reads 6 N and balance B reads 6 N — B pulls A right with 6 N while A pulls B left with 6 N.' },
        },
      },
    },
    'pair-locked': {
      beat: STAGE_LOCKED,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Locked 6 N comparison: both balance A and balance B read 6 N, with equal and opposite 6 N arrows acting on two different balances.',
      },
    },
    'observe-puller-coach': {
      beat: STAGE_PULLER_COACH,
      count: 8,
      params: { pull: '0 N (slack)' },
      interactiveControls: ['pull'],
      ariaLabel: {
        en: 'Puller comparison lab starting at 0 N (slack). Pull to 6 N to check whether the hand-pulled balance B reads any more than wall-hooked balance A.',
      },
      observations: {
        pull: {
          '0 N (slack)': { en: 'At 0 N (slack), neither balance pulls on the other.' },
          '2 N': { en: 'At 2 N, balance B reads 2 N and balance A also reads 2 N — difference is 0 N.' },
          '4 N': { en: 'At 4 N, balance B reads 4 N and balance A also reads 4 N — difference is 0 N.' },
          '6 N': { en: 'At 6 N, the hand-pulled balance B reads 6 N and the wall-hooked balance A reads 6 N — the active puller does not exert a larger force.' },
        },
      },
    },
    'observe-wall-coach': {
      beat: STAGE_WALL_COACH,
      count: 8,
      params: { anchor: 'Wall hook' },
      interactiveControls: ['anchor'],
      ariaLabel: {
        en: 'Left-anchor test at 6 N pull starting on Wall hook. Switch to Second hand to compare readings when a second hand replaces the wall.',
      },
      observations: {
        anchor: {
          'Wall hook': { en: 'With the rigid wall holding A while your hand pulls B with 6 N, both A and B read 6 N.' },
          'Second hand': { en: 'Replacing the wall with a second hand holding 6 N gives the exact same 6 N on A and 6 N on B — the wall never pulls harder.' },
        },
      },
    },
    'observe-pair-coach': {
      beat: STAGE_PAIR_COACH,
      count: 8,
      params: { focus: 'Joined pair' },
      interactiveControls: ['focus'],
      ariaLabel: {
        en: 'Object-isolation view at 6 N starting on Joined pair. Switch to Only on A or Only on B to see that each force acts on a different balance.',
      },
      observations: {
        focus: {
          'Joined pair': { en: 'At the joined hooks, B pulls A right (6 N) and A pulls B left (6 N) — one force on each balance.' },
          'Only on A': { en: 'Isolating balance A shows only one hook force on A: B pulls A right with 6 N. The left-pointing force acts on B, not A!' },
          'Only on B': { en: 'Isolating balance B shows only one hook force on B: A pulls B left with 6 N. The right-pointing force acts on A, not B!' },
        },
      },
    },
    'transfer-tug': {
      beat: STAGE_TRANSFER,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: a heavy adult on the left and a lighter child on the right hold a stationary tug-of-war rope with scales P and Q hooked in the middle. Scale Q reads 8 N; scale P is covered by a question mark.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary of Newton third law: interacting objects exert forces that are equal in size, opposite in direction, and act on two different objects so they never cancel.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._pull = '0 N (slack)';
    this._pullFrom = 0;
    this._pullTarget = 0;
    this._anchor = 'Wall hook';
    this._anchorFrom = 0;
    this._anchorTarget = 0;
    this._focus = 'Joined pair';
    this._focusPrev = 'Joined pair';
    this._dragging = false;
    this._dragVal = 0;
    this._dragStartX = 0;
    this._dragStartVal = 0;
    this._fistHit = null;
    this._replayRect = null;
    this._hitRects = [];
  }

  enter(stage) {
    this._hitRects = [];
    this._replayRect = null;
    this._fistHit = null;
    this._dragging = false;
    this._pull = '0 N (slack)';
    this._pullFrom = 0;
    this._pullTarget = 0;
    this._anchor = 'Wall hook';
    this._anchorFrom = 0;
    this._anchorTarget = 0;
    this._focus = 'Joined pair';
    this._focusPrev = 'Joined pair';

    if (reducedMotion()) {
      this._k.age = LOCK_S + 0.2;
      return;
    }
    if (stage === STAGE_PREDICT) {
      this._k.age = RUN_S;
    } else if (stage === STAGE_LOCKED || stage === STAGE_SUMMARY) {
      this._k.age = 0;
      this.animateFor?.(LOCK_S * 1000 + 250);
    } else if (stage === STAGE_TRANSFER) {
      this._k.age = 0;
      this.animateFor?.(1100);
    }
  }

  isControlHidden(id) {
    if (id === 'pull') return this.stage !== STAGE_OBSERVE && this.stage !== STAGE_PULLER_COACH;
    if (id === 'anchor') return this.stage !== STAGE_WALL_COACH;
    if (id === 'focus') return this.stage !== STAGE_PAIR_COACH;
    return false;
  }

  getControlValue(id) {
    if (id === 'pull') return this._pull;
    if (id === 'anchor') return this._anchor;
    if (id === 'focus') return this._focus;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'pull' && Object.prototype.hasOwnProperty.call(PULL_VALS, val)) {
      this._dragging = false;
      this._pullFrom = this._currentPull();
      this._pull = val;
      this._pullTarget = PULL_VALS[val];
      this._k.age = this._applyingEpisodeState || reducedMotion() ? RUN_S : 0;
      if (!this._applyingEpisodeState && this._pullTarget >= 6) {
        this.celebrate(340, 145, 10, { quiet: true });
      }
      if (!this._applyingEpisodeState && !reducedMotion()) this.animateFor?.(RUN_S * 1000 + 200);
    } else if (id === 'anchor' && (val === 'Wall hook' || val === 'Second hand')) {
      const next = val === 'Second hand' ? 1 : 0;
      this._anchorFrom = this._currentAnchor();
      this._anchor = val;
      this._anchorTarget = next;
      this._k.age = this._applyingEpisodeState || reducedMotion() ? SWAP_S : 0;
      if (!this._applyingEpisodeState && val === 'Second hand') {
        this.celebrate(300, 145, 10, { quiet: true });
      }
      if (!this._applyingEpisodeState && !reducedMotion()) this.animateFor?.(SWAP_S * 1000 + 200);
    } else if (id === 'focus' && (val === 'Joined pair' || val === 'Only on A' || val === 'Only on B')) {
      this._focusPrev = this._focus;
      this._focus = val;
      this._k.age = this._applyingEpisodeState || reducedMotion() ? ISO_S : 0;
      if (!this._applyingEpisodeState && val !== 'Joined pair') {
        this.celebrate(320, 145, 10, { quiet: true });
      }
      if (!this._applyingEpisodeState && !reducedMotion()) this.animateFor?.(ISO_S * 1000 + 200);
    }
  }

  _currentPull() {
    if (this._dragging) return this._dragVal;
    if (reducedMotion()) return this._pullTarget;
    const t = ease(this.age, 0, RUN_S);
    return this._pullFrom + (this._pullTarget - this._pullFrom) * t;
  }

  _currentAnchor() {
    if (reducedMotion()) return this._anchorTarget;
    const t = ease(this.age, 0, SWAP_S);
    return this._anchorFrom + (this._anchorTarget - this._anchorFrom) * t;
  }

  _focusAlphas() {
    const targetFor = (f) => ({
      a: f === 'Only on B' ? 0.24 : 1,
      b: f === 'Only on A' ? 0.24 : 1,
      arrA: f === 'Only on B' ? 0 : 1,
      arrB: f === 'Only on A' ? 0 : 1,
      glowA: f === 'Only on A' ? 1 : 0,
      glowB: f === 'Only on B' ? 1 : 0,
    });
    const cur = targetFor(this._focus);
    if (reducedMotion()) return cur;
    const prev = targetFor(this._focusPrev);
    const u = ease(this.age, 0, ISO_S);
    return {
      a: prev.a + (cur.a - prev.a) * u,
      b: prev.b + (cur.b - prev.b) * u,
      arrA: prev.arrA + (cur.arrA - prev.arrA) * u,
      arrB: prev.arrB + (cur.arrB - prev.arrB) * u,
      glowA: prev.glowA + (cur.glowA - prev.glowA) * u,
      glowB: prev.glowB + (cur.glowB - prev.glowB) * u,
    };
  }

  busy() {
    if (reducedMotion()) return false;
    if (this._dragging) return true;
    if (this.stage === STAGE_LOCKED || this.stage === STAGE_SUMMARY) return this.age < LOCK_S + 0.1;
    if (this.stage === STAGE_TRANSFER) return this.age < 0.95;
    if (this.stage === STAGE_WALL_COACH) return this.age < SWAP_S + 0.1;
    if (this.stage === STAGE_PAIR_COACH) return this.age < ISO_S + 0.1;
    return this.age < RUN_S + 0.1;
  }

  _triggerReplay() {
    this._k.age = 0;
    const durMs = (this.stage === STAGE_LOCKED || this.stage === STAGE_SUMMARY) ? LOCK_S * 1000 + 250 : 1100;
    this.animateFor?.(durMs);
  }

  pointerDown(p) {
    if (this._replayRect) {
      const r = this._replayRect;
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        this._triggerReplay();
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
    if (this._fistHit && this._guard('pull')) {
      const f = this._fistHit;
      if (p.x >= f.x && p.x <= f.x + f.w && p.y >= f.y && p.y <= f.y + f.h) {
        this._dragging = true;
        this._dragStartX = p.x;
        this._dragStartVal = this._currentPull();
        this._dragVal = this._dragStartVal;
        this.animateFor?.(150);
      }
    }
  }

  pointerMove(p) {
    if (!this._dragging) return;
    // 1 N stretches both springs by 2 * SPAN / MAX (~15.2 px)
    const pxPerN = (2 * SPAN) / MAX;
    const dx = p.x - this._dragStartX;
    this._dragVal = clamp(this._dragStartVal + dx / pxPerN, 0, 6);
    this.animateFor?.(150);
  }

  pointerUp() {
    if (!this._dragging) return;
    const val = this._dragVal;
    this._dragging = false;
    const snapped = nearestPullOption(val);
    this._pullFrom = val;
    this._pull = snapped;
    this._pullTarget = PULL_VALS[snapped];
    this._k.age = reducedMotion() ? RUN_S : 0;
    if (this._pullTarget >= 6) {
      this.celebrate(340, 145, 10, { quiet: true });
    }
    this.recordObservation?.('pull', snapped);
    this.requestUiUpdate?.();
    if (!reducedMotion()) this.animateFor?.(RUN_S * 1000 + 150);
  }

  draw(ctx, c) {
    this._hitRects = [];
    this._replayRect = null;
    this._fistHit = null;
    drawBackdrop(ctx, c, 'dots');
    if (this.stage === STAGE_PREDICT) this._drawPredict(ctx, c);
    else if (this.stage === STAGE_OBSERVE) this._drawPullLab(ctx, c, null);
    else if (this.stage === STAGE_LOCKED) this._drawLocked(ctx, c);
    else if (this.stage === STAGE_PULLER_COACH) this._drawPullLab(ctx, c, 'Test 6 N: compare B against A');
    else if (this.stage === STAGE_WALL_COACH) this._drawWallCoach(ctx, c);
    else if (this.stage === STAGE_PAIR_COACH) this._drawPairCoach(ctx, c);
    else if (this.stage === STAGE_TRANSFER) this._drawTransfer(ctx, c);
    else this._drawSummary(ctx, c);
  }

  _drawReplayButton(ctx, c, x = 666, y = 26) {
    const box = pill(ctx, c, 'Replay', x, y, {
      align: 'right',
      variant: 'outline',
      bg: c.bgSurface,
      tone: c.stroke,
      size: 15,
    });
    this._replayRect = { x: box.x0, y: box.y0, w: box.w, h: box.h };
  }

  _drawTable(ctx, c) {
    const wood = mix(c.bgSurface, c.gold, 0.24);
    ctx.save();
    ctx.fillStyle = wood;
    ctx.fillRect(-10, TABLE_Y, 700, 340 - TABLE_Y + 6);
    ctx.fillStyle = darken(wood, 0.14);
    ctx.fillRect(-10, TABLE_Y + 12, 700, 340 - TABLE_Y);
    ctx.strokeStyle = darken(wood, 0.42);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, TABLE_Y);
    ctx.lineTo(690, TABLE_Y);
    ctx.stroke();
    ctx.restore();
  }

  _drawWall(ctx, c, dx = 0) {
    const plaster = mix(c.bgSurface, c.label, 0.16);
    const y0 = 122;
    const h = TABLE_Y - y0;
    ctx.save();
    ctx.translate(dx, 0);
    rr(ctx, -10, y0, WALL_X + 10, h, 5);
    ctx.fillStyle = plaster;
    ctx.fill();
    ctx.save();
    rr(ctx, -10, y0, WALL_X + 10, h, 5);
    ctx.clip();
    ctx.fillStyle = darken(plaster, 0.12);
    ctx.fillRect(WALL_X - 11, y0, 11, h);
    ctx.strokeStyle = alpha(darken(plaster, 0.3), 0.45);
    ctx.lineWidth = 1.4;
    for (let y = y0 + 20, i = 0; y < TABLE_Y; y += 20, i++) {
      ctx.beginPath();
      ctx.moveTo(-10, y);
      ctx.lineTo(WALL_X, y);
      ctx.stroke();
      const bx = i % 2 ? 10 : 22;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx, y + 20);
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, -10, y0, WALL_X + 10, h, 5);
    ctx.strokeStyle = darken(plaster, 0.42);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const metal = mix(c.bgSurface, c.label, 0.45);
    rr(ctx, WALL_X - 4, AY - 14, 9, 28, 3);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = darken(metal, 0.35);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.lineCap = 'round';
    for (const [col, w] of [[darken(metal, 0.35), 6], [metal, 3.5]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(WALL_X + 4, AY);
      ctx.lineTo(RING_A + 3, AY);
      ctx.arc(RING_A + 3, AY - 7, 7, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawFist(ctx, c, x, y, dir = 1, sleeveTone = null, active = false) {
    const skin = figureLook(c, { skin: 2 }).skin;
    const sleeve = sleeveTone || c.s4;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    if (active) {
      rr(ctx, -12, -28, 60, 56, 20);
      ctx.fillStyle = alpha(c.accent, 0.16);
      ctx.fill();
      ctx.strokeStyle = alpha(c.accent, 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    rr(ctx, 32, -24, 220, 48, 14);
    ctx.fillStyle = sleeve;
    ctx.fill();
    ctx.strokeStyle = darken(sleeve, 0.4);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = alpha(lighten(sleeve, 0.45), 0.55);
    ctx.fillRect(40, -19, 180, 4);

    const body = () => rr(ctx, -6, -22, 46, 44, 16);
    body();
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    ctx.fillStyle = darken(skin, 0.13);
    ctx.fillRect(-10, 6, 60, 30);
    ctx.restore();
    body();
    ctx.strokeStyle = darken(skin, 0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = alpha(darken(skin, 0.4), 0.55);
    ctx.lineWidth = 1.6;
    for (const dy of [-8, 2, 12]) {
      ctx.beginPath();
      ctx.moveTo(-4, dy);
      ctx.lineTo(10, dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRim(ctx, c, x0, dir, col, glow = 0) {
    const x = dir > 0 ? x0 : x0 - LEN;
    const y = AY - BW / 2;
    ctx.save();
    if (glow > 0.02) {
      rr(ctx, x - 8, y - 8, LEN + 16, BW + 16, 18);
      ctx.fillStyle = alpha(col, 0.16 * glow);
      ctx.fill();
    }
    rr(ctx, x - 3, y - 3, LEN + 6, BW + 6, 13);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5 + 1.8 * glow;
    ctx.stroke();
    ctx.restore();
  }

  _drawCover(ctx, c, x, y, label = '?', len = LEN, bw = BW) {
    const w = len - 4;
    const h = bw + 4;
    const paper = mix(c.bgSurface, c.gold, 0.14);
    ctx.save();
    rr(ctx, x - w / 2, y - h / 2, w, h, 11);
    ctx.fillStyle = paper;
    ctx.fill();
    rr(ctx, x - w / 2, y - h / 2, w, h, 11);
    ctx.strokeStyle = darken(paper, 0.4);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
    drawTag(ctx, c, label, x, y, { size: 28, prefer: [[0, 0]] });
  }

  _pairLayout(rd, leftX = RING_A, len = LEN) {
    const span = len - 62;
    const s = clamp01(rd / MAX) * span;
    const hookA = leftX + 26 + len + ROD + s + 12;
    const hookB = hookA + HOOK_GAP;
    const ringB = hookB + 26 + len + ROD + s + 12;
    const midA = leftX + 26 + len / 2;
    const midB = ringB - 26 - len / 2;
    const jx = (hookA + hookB) / 2;
    return { leftX, hookA, hookB, ringB, midA, midB, jx };
  }

  _drawPair(ctx, c, rd, opts = {}) {
    const {
      leftBlend = 0, // 0 = wall, 1 = second hand
      leftX = RING_A,
      coverA = false,
      coverB = false,
      labelA = 'A',
      labelB = 'B',
      showReadings = true,
      showArrows = true,
      dimA = 1,
      dimB = 1,
      arrAlphaA = 1,
      arrAlphaB = 1,
      glowA = 0,
      glowB = 0,
      dragHint = false,
      readingAOverride = null,
      readingBOverride = null,
      ay = AY,
    } = opts;

    const L = this._pairLayout(rd, leftX);
    this._drawTable(ctx, c);

    // Wall <-> Second hand animated anchor
    if (leftBlend < 0.99) {
      ctx.save();
      ctx.globalAlpha = dimA * (1 - leftBlend);
      this._drawWall(ctx, c, -leftBlend * 62);
      ctx.restore();
    }
    if (leftBlend > 0.01) {
      ctx.save();
      ctx.globalAlpha = dimA * leftBlend;
      this._drawFist(ctx, c, L.leftX - 4 - (1 - leftBlend) * 58, ay, -1, c.s3);
      ctx.restore();
    }

    // Balance A
    ctx.save();
    ctx.globalAlpha = dimA;
    drawSpringBalance(ctx, c, {
      x: L.leftX, y: ay, angle: 0, reading: rd, max: MAX, every: 5, minor: 1, len: LEN, w: BW, rod: ROD, size: 17, showUnit: false,
    });
    this._drawRim(ctx, c, L.leftX + 26, 1, c.s1, glowA);
    ctx.restore();

    // Balance B + Fist
    ctx.save();
    ctx.globalAlpha = dimB;
    drawSpringBalance(ctx, c, {
      x: L.ringB, y: ay, angle: Math.PI, reading: rd, max: MAX, every: 5, minor: 1, len: LEN, w: BW, rod: ROD, size: 17, showUnit: false,
    });
    this._drawRim(ctx, c, L.ringB - 26, -1, c.s2, glowB);
    this._drawFist(ctx, c, L.ringB + 4, ay, 1, c.s4, this._dragging);
    ctx.restore();

    if (dragHint) {
      this._fistHit = { x: L.ringB - 14, y: ay - 36, w: 96, h: 72 };
      if (!this._dragging && rd < 0.4) {
        drawTag(ctx, c, 'Drag →', L.ringB + 44, ay - 46, { size: 15, col: c.accent, prefer: [[0, 0]] });
      }
    }

    const top = ay - BW / 2;
    const bot = ay + BW / 2;
    drawTag(ctx, c, labelA, L.leftX + 44, top - 18, { size: 17, col: c.s1ink, alpha: dimA, prefer: [[0, 0]] });
    drawTag(ctx, c, labelB, L.ringB - 44, top - 18, { size: 17, col: c.s2ink, alpha: dimB, prefer: [[0, 0]] });

    if (coverA) this._drawCover(ctx, c, L.midA, ay);
    if (coverB) this._drawCover(ctx, c, L.midB, ay);

    if (showReadings) {
      const txtA = readingAOverride ?? `${Math.round(rd)} N`;
      const txtB = readingBOverride ?? `${Math.round(rd)} N`;
      if (!coverA) drawTag(ctx, c, txtA, L.midA, bot + 22, { size: 19, col: c.s1ink, alpha: dimA, prefer: [[0, 0]] });
      if (!coverB) drawTag(ctx, c, txtB, L.midB, bot + 22, { size: 19, col: c.s2ink, alpha: dimB, prefer: [[0, 0]] });
    }

    if (showArrows && rd >= 0.5) {
      const fLen = Math.max(26, rd * PX_PER_N);
      const yA = ay - 20;
      const yB = ay + 20;
      if (arrAlphaA > 0.02) {
        drawForce(ctx, c, L.hookA - 2, yA, { length: fLen, angle: 0, label: '', alpha: arrAlphaA, fit: false });
        drawTag(ctx, c, `B pulls A (${Math.round(rd)} N)`, L.jx + 16, top - 38, {
          size: 15, col: c.s1ink, alpha: arrAlphaA, prefer: [[0, 0]],
        });
      }
      if (arrAlphaB > 0.02) {
        drawForce(ctx, c, L.hookB + 2, yB, { length: fLen, angle: Math.PI, label: '', alpha: arrAlphaB, fit: false });
        drawTag(ctx, c, `A pulls B (${Math.round(rd)} N)`, L.jx - 16, bot + 44, {
          size: 15, col: c.s2ink, alpha: arrAlphaB, prefer: [[0, 0]],
        });
      }
    }
    return L;
  }

  _drawPredict(ctx, c) {
    this._drawPair(ctx, c, 0, {
      coverA: true,
      coverB: true,
      showReadings: false,
      showArrows: false,
    });
    pill(ctx, c, 'A hooked to wall  |  Hand pulls B — what do A and B read?', 340, 32, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    drawTag(ctx, c, 'Wall hook', 74, 114, { size: 15, col: c.labelMuted, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Your hand pulls right', 536, 146, { size: 15, col: c.labelMuted, prefer: [[0, 0]] });
  }

  _drawPullLab(ctx, c, coachHint) {
    const rd = this._currentPull();
    const rdInt = Math.round(rd);
    this._drawPair(ctx, c, rd, {
      showReadings: true,
      showArrows: true,
      dragHint: this._guard('pull'),
    });

    // Compact readout badges (no heavy sheet wall)
    pill(ctx, c, `A: ${rdInt} N`, 14, 24, { align: 'left', variant: 'tint', tone: c.s1, size: 15 });
    pill(ctx, c, `B: ${rdInt} N`, 96, 24, { align: 'left', variant: 'tint', tone: c.s2, size: 15 });
    pill(ctx, c, 'Diff: 0 N', 178, 24, { align: 'left', variant: 'tint', tone: c.s3, size: 15 });

    if (coachHint) {
      pill(ctx, c, coachHint, 476, 24, { variant: 'tint', tone: c.accent, size: 15 });
    }
    if (this._guard('pull')) {
      this._drawCanvasChips(ctx, c, 'pull', PULL_OPTS, this._pull, 476, coachHint ? 62 : 34);
    }
  }

  _drawLocked(ctx, c) {
    const rd = lockedReadingAt(this.age);
    this._drawPair(ctx, c, rd, {
      showReadings: true,
      showArrows: true,
      glowA: rd >= 5.5 ? 0.85 : 0,
      glowB: rd >= 5.5 ? 0.85 : 0,
    });
    pill(ctx, c, 'Equal & opposite (6 N = 6 N) — acting on two different balances', 298, 28, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayButton(ctx, c, 666, 28);
  }

  _drawWallCoach(ctx, c) {
    const u = this._currentAnchor();
    const leftX = RING_A + (78 - RING_A) * u;
    const isHand = this._anchor === 'Second hand';
    this._drawPair(ctx, c, 6, {
      leftBlend: u,
      leftX,
      showReadings: true,
      showArrows: true,
    });

    pill(ctx, c, `Left: ${this._anchor}`, 14, 24, { align: 'left', variant: 'tint', tone: c.s3, size: 15 });
    pill(ctx, c, 'A = 6 N   |   B = 6 N', 14, 60, { align: 'left', variant: 'tint', tone: c.s1, size: 15 });
    if (isHand && u > 0.7) {
      drawTag(ctx, c, 'Same 6 N — wall never pulls extra!', 328, 92, { size: 15, col: c.s3ink, prefer: [[0, 0]] });
    }

    if (this._guard('anchor')) {
      this._drawCanvasChips(ctx, c, 'anchor', ['Wall hook', 'Second hand'], this._anchor, 504, 34);
    }
  }

  _drawPairCoach(ctx, c) {
    const fa = this._focusAlphas();
    this._drawPair(ctx, c, 6, {
      showReadings: true,
      showArrows: true,
      dimA: fa.a,
      dimB: fa.b,
      arrAlphaA: fa.arrA,
      arrAlphaB: fa.arrB,
      glowA: fa.glowA,
      glowB: fa.glowB,
    });

    const msg = this._focus === 'Only on A'
      ? 'Only 1 hook force on A (6 N →) — cannot cancel!'
      : this._focus === 'Only on B'
        ? 'Only 1 hook force on B (← 6 N) — cannot cancel!'
        : 'Two 6 N forces at the hooks — inspect A or B alone';
    const tone = this._focus === 'Only on A' ? c.s1 : this._focus === 'Only on B' ? c.s2 : c.accent;
    pill(ctx, c, msg, 14, 24, { align: 'left', variant: 'tint', tone, size: 15 });

    if (this._guard('focus')) {
      this._drawCanvasChips(ctx, c, 'focus', ['Joined pair', 'Only on A', 'Only on B'], this._focus, 504, 62);
    }
  }

  _drawTransfer(ctx, c) {
    const u = reducedMotion() ? 1 : ease(this.age, 0.05, 0.75);
    const rd = 8 * u;
    const floorY = TABLE_Y;
    const ropeY = 210;

    // Ground strip
    this._drawTable(ctx, c);

    // Compact balances in the middle between the adult and child
    const tLen = 104;
    const tBw = 68;
    const span = tLen - 50;
    const s = clamp01(rd / MAX) * span;
    const halfSpan = HOOK_GAP / 2 + 12 + s + ROD + tLen + 26;
    const cx = 340;
    const ringP = cx - halfSpan;
    const ringQ = cx + halfSpan;
    const midP = ringP + 26 + tLen / 2;
    const midQ = ringQ - 26 - tLen / 2;

    // Rope segments connecting hands to rings
    const adultHandX = 112;
    const childHandX = 568;
    ctx.save();
    ctx.strokeStyle = darken(mix(c.bgSurface, c.gold, 0.55), 0.35);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(adultHandX, ropeY);
    ctx.lineTo(ringP + 4, ropeY);
    ctx.moveTo(ringQ - 4, ropeY);
    ctx.lineTo(childHandX, ropeY);
    ctx.stroke();
    ctx.restore();

    // Adult (left, taller & heavier) and Child (right, smaller & lighter) using SimFigure
    const adultLook = figureLook(c, { top: c.s1, bottom: darken(c.s1, 0.25), skin: 2, hairStyle: 'short' });
    const childLook = figureLook(c, { top: c.s2, bottom: darken(c.s2, 0.22), skin: 1, hairStyle: 'bun' });
    drawFigure(ctx, c, {
      x: 72,
      y: floorY,
      height: 162,
      facing: 1,
      build: 'adult',
      pose: { name: 'pull', lean: -0.14 * u },
      hands: [{ x: adultHandX, y: ropeY }, { x: adultHandX - 10, y: ropeY + 2 }],
    }, adultLook);
    drawFigure(ctx, c, {
      x: 608,
      y: floorY,
      height: 112,
      facing: -1,
      build: 'kid',
      pose: { name: 'pull', lean: -0.14 * u },
      hands: [{ x: childHandX, y: ropeY }, { x: childHandX + 10, y: ropeY + 2 }],
    }, childLook);

    // Hooked spring balances P and Q
    drawSpringBalance(ctx, c, {
      x: ringP, y: ropeY, angle: 0, reading: rd, max: MAX, every: 5, minor: 1, len: tLen, w: tBw, rod: ROD, size: 15, showUnit: false,
    });
    drawSpringBalance(ctx, c, {
      x: ringQ, y: ropeY, angle: Math.PI, reading: rd, max: MAX, every: 5, minor: 1, len: tLen, w: tBw, rod: ROD, size: 15, showUnit: false,
    });
    // Rims around P and Q
    ctx.save();
    rr(ctx, ringP + 23, ropeY - tBw / 2 - 3, tLen + 6, tBw + 6, 12);
    ctx.strokeStyle = c.s1;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    rr(ctx, ringQ - 26 - tLen - 3, ropeY - tBw / 2 - 3, tLen + 6, tBw + 6, 12);
    ctx.strokeStyle = c.s2;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    // Cover P with "?" card; show Q's live reading settling at 8 N
    this._drawCover(ctx, c, midP, ropeY, '?', tLen, tBw);
    drawTag(ctx, c, 'P', midP, ropeY - tBw / 2 - 18, { size: 16, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Q', midQ, ropeY - tBw / 2 - 18, { size: 16, col: c.s2ink, prefer: [[0, 0]] });
    drawTag(ctx, c, `${Math.round(rd)} N`, midQ, ropeY + tBw / 2 + 22, { size: 19, col: c.s2ink, prefer: [[0, 0]] });

    drawTag(ctx, c, 'Heavy adult', 76, 114, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Light child', 604, 166, { size: 15, col: c.s2ink, prefer: [[0, 0]] });

    pill(ctx, c, 'Stationary tug-of-war: Q reads 8 N — what does P read?', 296, 28, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayButton(ctx, c, 666, 28);
  }

  _drawSummary(ctx, c) {
    // Live animated visual showcase instead of a 3-card text wall
    const rd = lockedReadingAt(this.age);
    const settled = reducedMotion() ? 1 : ease(this.age, 1.15, 0.45);
    this._drawPair(ctx, c, rd, {
      showReadings: true,
      showArrows: true,
      glowA: settled,
      glowB: settled,
      ay: 168,
    });

    pill(ctx, c, "Newton's Third Law — Equal, Opposite, Two Objects", 292, 26, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayButton(ctx, c, 666, 26);

    // Compact visual takeaway pills anchored along the table edge
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * settled;
    pill(ctx, c, 'Equal (6 N = 6 N)', 118, 302, { variant: 'tint', tone: c.s1, size: 15 });
    pill(ctx, c, 'Opposite: → and ←', 332, 302, { variant: 'tint', tone: c.s2, size: 15 });
    pill(ctx, c, 'Two objects: never cancel', 554, 302, { variant: 'tint', tone: c.s3, size: 15 });
    ctx.restore();
  }

  _drawCanvasChips(ctx, c, controlId, options, activeVal, cx, y) {
    const gap = 6;
    const items = options.map((val) => {
      ctx.save();
      ctx.font = font(c, 800, 15, false);
      const w = ctx.measureText(val).width + 18;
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
