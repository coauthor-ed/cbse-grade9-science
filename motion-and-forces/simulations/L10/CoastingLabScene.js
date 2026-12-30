/**
 * CoastingLabScene - interactive companion simulation for L10 Socratic episode
 * "Stop Pedalling: What Slows the Bicycle?" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) using the course's SimProps/SimFigure/ForceCast art kit.
 *
 * Stages (0..7):
 *   0 predict          girl riding level tarmac road stops pedalling (feet freeze); zero friction/outcome spoilers
 *   1 observe-coast    interactive surface switcher ('Rough road' | 'Tarmac' | 'Wet ice') with Push = 0 N & strobe dots
 *   2 coast-locked     animated two-lane comparison: Rough road (short stop) vs Wet ice (long coast)
 *   3 observe-coast-c  interactive coach refuting force-needed-to-keep-moving (Push = 0 N, switch to Wet ice)
 *   4 observe-fric-c   interactive coach refuting no-friction-while-coasting (start on Wet ice, switch to Rough road)
 *   5 observe-balance  interactive pedal push lab ('Off (0 N)' | 'Equal (40 N)' | 'Extra (70 N)') against 40 N friction
 *   6 transfer-crate   unspoiled transfer: sliding trolley (4 m/s) with 35 N push vs 35 N friction
 *   7 summary          animated visual showcase of coasting friction, surface smoothness, and balanced steady speed
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, clamp01, darken, drawBackdrop, font, pill,
} from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureLook } from 'simulations/base/kit/SimFigure.js';
import { bicycleRig, drawBicycle } from 'simulations/base/kit/SimProps.js';
import { drawStrobe, drawTrack, trackSpec } from 'simulations/base/kit/SimTrack.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { drawMotionArrow, drawSurface, LOOKS } from '../shared/MotionCast.js';
import { drawTag } from '../shared/MotionGraph.js';
import { drawBoxOn, drawForce, drawPusher } from '../shared/ForceCast.js';

const RUN_S = 1.6;
const PREDICT_S = 1.6;
const GIRL = {
  ...LOOKS.girl, outfit: 'kurti', top: 's6', bottom: 'denim', hairStyle: 'braid', shoeStyle: 'sandal',
};

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_COMPARE_LOCKED = 2;
const STAGE_COAST_COACH = 3;
const STAGE_FRICTION_COACH = 4;
const STAGE_BALANCE = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_COMPARE_LOCKED),
  ONE(STAGE_COAST_COACH),
  ONE(STAGE_FRICTION_COACH),
  ONE(STAGE_BALANCE),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

const SURFACE_ORDER = ['Rough road', 'Tarmac', 'Wet ice'];
const SURFACES = {
  'Rough road': {
    kind: 'rough', friction: 80, dist: 9, xStop: 236, stopFrac: 0.56, arrowLen: 108, tone: 6,
  },
  Tarmac: {
    kind: 'road', friction: 40, dist: 18, xStop: 368, stopFrac: 0.82, arrowLen: 68, tone: 1,
  },
  'Wet ice': {
    kind: 'ice', friction: 20, dist: 36, xStop: 564, stopFrac: 1.0, arrowLen: 36, tone: 4,
  },
};

const PEDAL_ORDER = ['Off (0 N)', 'Equal (40 N)', 'Extra (70 N)'];
const PEDALS = {
  'Off (0 N)': {
    push: 0, net: -40, u: 6, v1: 0, dist: 18, arrowPush: 0, desc: 'Slows & stops', tone: 6,
  },
  'Equal (40 N)': {
    push: 40, net: 0, u: 6, v1: 6, dist: 30, arrowPush: 68, desc: 'Steady 6 m/s', tone: 3,
  },
  'Extra (70 N)': {
    push: 70, net: 30, u: 6, v1: 10, dist: 42, arrowPush: 112, desc: 'Speeds up', tone: 2,
  },
};

const fmt = (n) => {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

export class CoastingLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive road lab testing what happens when a cyclist stops pedalling across rough road, tarmac, and wet ice, and how forward pedal push compares with road friction.';

  static CONTROLS = [
    {
      id: 'surface',
      type: 'segmented',
      label: 'Road surface',
      value: 'Tarmac',
      options: ['Rough road', 'Tarmac', 'Wet ice'],
    },
    {
      id: 'pedal',
      type: 'segmented',
      label: 'Pedal push',
      value: 'Off (0 N)',
      options: ['Off (0 N)', 'Equal (40 N)', 'Extra (70 N)'],
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'A girl rides a bicycle along a level tarmac road at 6 m/s and then stops pedalling, holding her feet still. No slowing or friction arrows are shown yet.',
      },
    },
    'observe-coast': {
      beat: STAGE_OBSERVE,
      count: 8,
      params: { surface: 'Tarmac' },
      interactiveControls: ['surface'],
      ariaLabel: {
        en: 'Coasting lab starting on Tarmac with zero pedalling. Switch to Rough road and Wet ice to compare the backward friction arrow, strobe dots, and stopping distance.',
      },
      observations: {
        surface: {
          'Rough road': { en: 'Rough road exerts large 80 N backward friction, crowding the dots quickly and stopping the bicycle in 9 m.' },
          Tarmac: { en: 'Tarmac exerts 40 N backward friction against the tyres, slowing the coasting bicycle to a stop in 18 m.' },
          'Wet ice': { en: 'Wet ice exerts only 20 N backward friction; even with 0 N pedal push, the bicycle coasts 36 m before slowing.' },
        },
      },
    },
    'coast-locked': {
      beat: STAGE_COMPARE_LOCKED,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Side-by-side coasting comparison with zero pedalling: on Rough road large backward friction stops the bicycle in 9 m, while on Wet ice tiny friction lets it coast 36 m.',
      },
    },
    'observe-coast-coach': {
      beat: STAGE_COAST_COACH,
      count: 8,
      params: { surface: 'Tarmac' },
      interactiveControls: ['surface'],
      ariaLabel: {
        en: 'Zero-push coasting test starting on Tarmac. Switch to Wet ice to see that with 0 N forward push, reducing friction alone lets the bicycle roll much farther.',
      },
      observations: {
        surface: {
          'Rough road': { en: 'Rough road stops the coasting bike in 9 m because backward friction is 80 N.' },
          Tarmac: { en: 'Tarmac slows the coasting bike over 18 m with 40 N backward friction.' },
          'Wet ice': { en: 'On Wet ice, pedal push is still 0 N, yet lowering friction to 20 N lets the bike glide 36 m without any push!' },
        },
      },
    },
    'observe-friction-coach': {
      beat: STAGE_FRICTION_COACH,
      count: 8,
      params: { surface: 'Wet ice' },
      interactiveControls: ['surface'],
      ariaLabel: {
        en: 'Road-friction detector starting on Wet ice. Switch to Rough road to watch the backward friction arrow grow at the tyres even when her feet stay still.',
      },
      observations: {
        surface: {
          'Rough road': { en: 'Rough road pulls backward with 80 N of friction against the tyres even with no pedalling, stopping the bike in 9 m.' },
          Tarmac: { en: 'Tarmac pulls backward with 40 N of friction against the motion, stopping the bike in 18 m.' },
          'Wet ice': { en: 'Wet ice has very small 20 N friction, so the bike loses speed much more slowly.' },
        },
      },
    },
    'observe-balance': {
      beat: STAGE_BALANCE,
      count: 8,
      params: { pedal: 'Off (0 N)' },
      interactiveControls: ['pedal'],
      ariaLabel: {
        en: 'Pedal-push vs 40 N friction lab on tarmac, starting with Off (0 N). Test Equal (40 N) and Extra (70 N) to compare net force and strobe dot spacing.',
      },
      observations: {
        pedal: {
          'Off (0 N)': { en: 'Off (0 N): only 40 N friction acts backward, giving 40 N net backward force so the bicycle slows and stops.' },
          'Equal (40 N)': { en: 'Equal (40 N): 40 N forward push balances 40 N friction (net force = 0), keeping steady 6 m/s with equal strobe gaps.' },
          'Extra (70 N)': { en: 'Extra (70 N): 70 N forward beats 40 N friction (net force = 30 N forward), making the bicycle speed up from 6 to 10 m/s.' },
        },
      },
    },
    'transfer-crate': {
      beat: STAGE_TRANSFER,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: a workshop trolley slides right at 4 m/s across a concrete floor while a worker pushes forward with 35 N against 35 N of floor friction.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary: coasting objects slow due to backward friction, smoother surfaces reduce friction for a longer coast, and push equal to friction maintains steady velocity.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._surface = 'Tarmac';
    this._pedal = 'Off (0 N)';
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
    this._surface = stage === STAGE_FRICTION_COACH ? 'Wet ice' : 'Tarmac';
    this._pedal = 'Off (0 N)';
    const ms = this._stageDur(stage) * 1000;
    if (ms > 0) this.animateFor(ms + 300);
  }

  isControlHidden(id) {
    if (id === 'surface') {
      return this.stage !== STAGE_OBSERVE && this.stage !== STAGE_COAST_COACH && this.stage !== STAGE_FRICTION_COACH;
    }
    if (id === 'pedal') return this.stage !== STAGE_BALANCE;
    return false;
  }

  getControlValue(id) {
    if (id === 'surface') return this._surface;
    if (id === 'pedal') return this._pedal;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'surface' && SURFACES[val]) {
      this._surface = val;
      this._k.age = 0;
      if (val === 'Wet ice' || val === 'Rough road') {
        this.celebrate(460, 120, 10, { quiet: true });
      }
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'pedal' && PEDALS[val]) {
      this._pedal = val;
      this._k.age = 0;
      if (val !== 'Off (0 N)') {
        this.celebrate(460, 120, 10, { quiet: true });
      }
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
    else if (this.stage === STAGE_OBSERVE) this._drawSurfaceLab(ctx, c, null);
    else if (this.stage === STAGE_COMPARE_LOCKED) this._drawCompare(ctx, c);
    else if (this.stage === STAGE_COAST_COACH) this._drawSurfaceLab(ctx, c, 'Push = 0 N — try Wet ice');
    else if (this.stage === STAGE_FRICTION_COACH) this._drawSurfaceLab(ctx, c, 'Try Rough road to see friction grow');
    else if (this.stage === STAGE_BALANCE) this._drawBalanceLab(ctx, c);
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

  _drawBike(ctx, c, x, groundY, h, wheelDist, crankDist, k = 1) {
    const rw = bicycleRig({ x, y: groundY, forHeight: h, facing: 1, dist: wheelDist, build: 'teen' });
    const rc = bicycleRig({ x, y: groundY, forHeight: h, facing: 1, dist: crankDist, build: 'teen' });
    const bike = { ...rw, crank: rc.crank, pedals: rc.pedals, rider: rc.rider };
    ctx.save();
    ctx.globalAlpha *= k;
    drawFigure(
      ctx, c, { ...bike.rider, pose: 'cycle' }, figureLook(c, GIRL),
      {
        behind: () => drawBicycle(ctx, c, bike, { part: 'back' }),
        between: () => drawBicycle(ctx, c, bike, { part: 'front' }),
      },
    );
    ctx.restore();
    return bike;
  }

  _drawFloorStrip(ctx, c, kind, x0, x1, y, h, scrollPx = 0) {
    if (kind === 'road') {
      const spec = trackSpec({ from: 0, to: 18, x0, x1, y });
      drawTrack(ctx, c, spec, { kind: 'road', ticks: false, scroll: scrollPx / 30, depth: h, origin: null, every: 1e6 });
      return spec;
    }
    drawSurface(ctx, c, kind, x0, x1, y, { h, seed: kind.length * 19 });
    return trackSpec({ from: 0, to: 40, x0, x1, y });
  }

  _drawPredict(ctx, c) {
    const t = reducedMotion() ? PREDICT_S : Math.min(this.age, PREDICT_S);
    const pedalEnd = 0.72;
    const dist = 120 * t;
    const crankDist = 120 * Math.min(t, pedalEnd);
    const off = dist % 46;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, 680, 340); ctx.clip();
    ctx.translate(-off, 0);
    drawTrack(ctx, c, trackSpec({ from: 0, to: 20, x0: -60, x1: 760, y: 274 }), {
      kind: 'road', ticks: false, depth: 44, origin: null, every: 1e6,
    });
    ctx.restore();

    this._drawBike(ctx, c, 286, 274, 158, dist, crankDist);
    drawMotionArrow(ctx, c, 'v', 230, 86, { length: 120, label: 'v = 6 m/s', side: 1, size: 17 });
    const stoppedPedal = t >= pedalEnd;
    pill(
      ctx, c,
      stoppedPedal ? 'Feet stop pedalling — what happens next?' : 'Pedalling steadily at 6 m/s...',
      340, 34,
      { variant: 'tint', tone: stoppedPedal ? c.accent : c.s1, size: 15 },
    );
  }

  _drawSurfaceLab(ctx, c, coachHint) {
    const cfg = SURFACES[this._surface] || SURFACES.Tarmac;
    const p = this._progress(RUN_S);
    const moveT = clamp01(p / cfg.stopFrac);
    const isIce = this._surface === 'Wet ice';
    const x0 = 104;
    const prog = 2 * moveT - moveT * moveT;
    const xNow = x0 + (cfg.xStop - x0) * prog;
    const vNow = 6 * (1 - moveT);
    const distNow = cfg.dist * prog;

    // Compact top badges (no heavy drawSheet wall)
    pill(ctx, c, 'Push: 0 N (coasting)', 20, 24, {
      align: 'left', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15,
    });
    pill(ctx, c, `Friction: ${cfg.friction} N back`, 212, 24, {
      align: 'left', variant: 'tint', tone: c['s' + cfg.tone], size: 15,
    });
    pill(ctx, c, `${fmt(distNow)} m`, 562, 24, {
      align: 'right', bg: c['s' + cfg.tone], size: 15,
    });
    this._drawReplayChip(ctx, c, 660, 24, 'right');

    // Interactive surface chips on row 2 + optional coach hint
    if (this._guard('surface')) {
      this._drawCanvasChips(ctx, c, 'surface', SURFACE_ORDER, this._surface, coachHint ? 174 : 340, 68);
      if (coachHint) {
        pill(ctx, c, coachHint, 660, 68, { align: 'right', variant: 'tint', tone: c.accent, size: 15 });
      }
    } else if (coachHint) {
      pill(ctx, c, coachHint, 340, 68, { variant: 'tint', tone: c.accent, size: 15 });
    }

    const groundY = 248;
    this._drawFloorStrip(ctx, c, cfg.kind, 24, 656, groundY, 28, 0);

    // Direct road-tap hit zone cycles road surface
    if (this._guard('surface')) {
      const nextSurf = SURFACE_ORDER[(SURFACE_ORDER.indexOf(this._surface) + 1) % SURFACE_ORDER.length];
      this._hitRects.push({ control: 'surface', value: nextSurf, x: 24, y: groundY - 4, w: 632, h: 36 });
    }

    // Equal-time strobe dots
    const pts = [];
    const nDots = isIce ? 5 : 4;
    for (let i = 0; i <= nDots; i++) {
      const u = i / nDots;
      if (u <= moveT + 1e-6) {
        const pu = 2 * u - u * u;
        pts.push(x0 + (cfg.xStop - x0) * pu);
      }
    }
    const dotSpec = trackSpec({ from: 0, to: 680, x0: 0, x1: 680, y: groundY });
    if (pts.length) {
      drawStrobe(ctx, c, dotSpec, {
        at: pts, marks: 'dots', gaps: pts.length > 1, bracketY: groundY + 66, gapLabels: pts.map(() => ''), markTone: cfg.tone,
      });
    }
    if (moveT >= 0.99) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = c.annot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cfg.xStop, groundY - 90);
      ctx.lineTo(cfg.xStop, groundY + 32);
      ctx.stroke();
      ctx.restore();
    }

    const bike = this._drawBike(ctx, c, xNow, groundY, 114, xNow - x0, 0);
    const rear = bike.wheels?.[0] ?? { x: xNow - 40 };
    const kf = vNow > 0.2 ? 1 : 0;
    if (kf > 0) {
      drawForce(ctx, c, rear.x, groundY - 3, { length: cfg.arrowLen, angle: Math.PI, label: '', fit: false, alpha: kf });
      drawTag(ctx, c, `friction ${cfg.friction} N`, Math.max(92, rear.x - cfg.arrowLen * 0.55), groundY + 42, {
        size: 16, col: c.s3ink ?? darken(c.s3, 0.35), alpha: kf, prefer: [[0, 0]],
      });
    }
    drawMotionArrow(ctx, c, 'v', xNow - 32, groundY - 126, {
      length: vNow > 0.2 ? Math.max(22, (vNow / 6) * 86) : 0,
      label: vNow > 0.2 ? `v = ${fmt(vNow)} m/s` : 'v = 0',
      side: 1,
      size: 15,
    });
  }

  _drawCompare(ctx, c) {
    const p = this._progress(RUN_S);
    const x0 = 96;
    const rows = [
      {
        title: 'Rough road · 80 N friction',
        badge: 'Stops in 9 m',
        kind: 'rough',
        y: 132,
        xEnd: 236,
        stopFrac: 0.56,
        arrow: 84,
        tone: 6,
      },
      {
        title: 'Wet ice · 20 N friction',
        badge: 'Coasts 36 m',
        kind: 'ice',
        y: 286,
        xEnd: 564,
        stopFrac: 1.0,
        arrow: 30,
        tone: 4,
      },
    ];
    for (const r of rows) {
      const moveT = clamp01(p / r.stopFrac);
      const prog = 2 * moveT - moveT * moveT;
      const xNow = x0 + (r.xEnd - x0) * prog;
      const vNow = 6 * (1 - moveT);

      this._drawFloorStrip(ctx, c, r.kind, 24, 656, r.y, 28, 0);

      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const u = i / 4;
        if (u <= moveT + 1e-6) {
          const pu = 2 * u - u * u;
          pts.push(x0 + (r.xEnd - x0) * pu);
        }
      }
      const spec = trackSpec({ from: 0, to: 680, x0: 0, x1: 680, y: r.y });
      if (pts.length) {
        drawStrobe(ctx, c, spec, { at: pts, marks: 'dots', markTone: r.tone });
      }
      if (moveT >= 0.99) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = c.annot;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r.xEnd, r.y - 72);
        ctx.lineTo(r.xEnd, r.y + 28);
        ctx.stroke();
        ctx.restore();
      }

      const bike = this._drawBike(ctx, c, xNow, r.y, 96, xNow - x0, 0);
      const rear = bike.wheels?.[0] ?? { x: xNow - 34 };
      const kf = vNow > 0.25 ? 1 : 0.45;
      drawForce(ctx, c, rear.x, r.y - 2, { length: r.arrow, angle: Math.PI, label: '', fit: false, alpha: kf });
      drawTag(ctx, c, 'friction', Math.max(76, rear.x - r.arrow * 0.5), r.y + 28, {
        size: 15, col: c.s3ink ?? darken(c.s3, 0.3), alpha: kf, prefer: [[0, 0]],
      });
      pill(ctx, c, r.title, 26, r.y - 104, { align: 'left', variant: 'tint', tone: c['s' + r.tone], size: 15 });
      pill(ctx, c, r.badge, 540, r.y - 104, { align: 'right', bg: c['s' + r.tone], size: 15 });
    }
    pill(ctx, c, 'Push = 0 N', 656, 28, { align: 'right', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15 });
    this._drawReplayChip(ctx, c, 656, 182, 'right');
  }

  _drawBalanceLab(ctx, c) {
    const cfg = PEDALS[this._pedal] || PEDALS['Off (0 N)'];
    const p = this._progress(RUN_S);
    const x0 = 110;
    let prog = p;
    let vNow = cfg.u;
    if (this._pedal === 'Off (0 N)') {
      prog = 2 * p - p * p;
      vNow = 6 * (1 - p);
    } else if (this._pedal === 'Extra (70 N)') {
      prog = 0.68 * p + 0.32 * p * p;
      vNow = cfg.u + (cfg.v1 - cfg.u) * p;
    }
    const xEnd = this._pedal === 'Off (0 N)' ? 372 : this._pedal === 'Equal (40 N)' ? 512 : 566;
    const xNow = x0 + (xEnd - x0) * prog;
    const crankDist = this._pedal === 'Off (0 N)' ? 0 : (xNow - x0);

    // Compact top badges (no heavy drawSheet wall)
    pill(ctx, c, `Push ${cfg.push} N vs Friction 40 N`, 20, 24, {
      align: 'left', variant: 'outline', bg: c.bgSurface, tone: c.stroke, size: 15,
    });
    const netText = cfg.net === 0
      ? 'Net = 0 N (steady)'
      : `Net = ${Math.abs(cfg.net)} N ${cfg.net > 0 ? 'fwd' : 'back'}`;
    pill(ctx, c, netText, 562, 24, {
      align: 'right', bg: c['s' + cfg.tone], size: 15,
    });
    this._drawReplayChip(ctx, c, 660, 24, 'right');

    // Interactive pedal chips on row 2 (all >= 15px!)
    if (this._guard('pedal')) {
      this._drawCanvasChips(ctx, c, 'pedal', PEDAL_ORDER, this._pedal, 232, 68, 15);
    }
    pill(ctx, c, cfg.desc, 660, 68, {
      align: 'right', variant: 'tint', tone: c['s' + cfg.tone], size: 15,
    });

    const groundY = 248;
    this._drawFloorStrip(ctx, c, 'road', 24, 656, groundY, 28, 0);

    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) {
        const pu = this._pedal === 'Off (0 N)' ? (2 * u - u * u) : this._pedal === 'Extra (70 N)' ? (0.68 * u + 0.32 * u * u) : u;
        pts.push(x0 + (xEnd - x0) * pu);
      }
    }
    const spec = trackSpec({ from: 0, to: 680, x0: 0, x1: 680, y: groundY });
    if (pts.length) {
      drawStrobe(ctx, c, spec, {
        at: pts, marks: 'dots', gaps: pts.length > 1, bracketY: groundY + 66, gapLabels: pts.map(() => ''), markTone: cfg.tone,
      });
    }

    const bike = this._drawBike(ctx, c, xNow, groundY, 114, xNow - x0, crankDist);
    // Direct tap on bicycle/pedals or road cycles pedal push
    if (this._guard('pedal')) {
      const nextPedal = PEDAL_ORDER[(PEDAL_ORDER.indexOf(this._pedal) + 1) % PEDAL_ORDER.length];
      this._hitRects.push({ control: 'pedal', value: nextPedal, x: xNow - 56, y: groundY - 114, w: 112, h: 116 });
      this._hitRects.push({ control: 'pedal', value: nextPedal, x: 24, y: groundY - 4, w: 632, h: 36 });
    }

    const rear = bike.wheels?.[0] ?? { x: xNow - 40 };
    const kf = vNow > 0.2 ? 1 : 0;
    if (kf > 0) {
      drawForce(ctx, c, rear.x, groundY - 3, { length: 68, angle: Math.PI, label: '', fit: false, alpha: kf });
      drawTag(ctx, c, 'friction 40 N', Math.max(88, rear.x - 42), groundY + 42, {
        size: 15, col: c.s3ink ?? darken(c.s3, 0.35), alpha: kf, prefer: [[0, 0]],
      });
    }
    if (cfg.arrowPush > 0) {
      drawForce(ctx, c, xNow + 18, groundY - 50, {
        length: cfg.arrowPush, angle: 0, label: `push ${cfg.push} N`, fit: false, at: 0.6, size: 16,
      });
    }
    drawMotionArrow(ctx, c, 'v', xNow - 32, groundY - 126, {
      length: vNow > 0.2 ? Math.max(22, (vNow / 10) * 116) : 0,
      label: vNow > 0.2 ? `v = ${fmt(vNow)} m/s` : 'v = 0',
      side: 1,
      size: 15,
    });
  }

  _drawTransfer(ctx, c) {
    const p = this._progress(RUN_S);
    const groundY = 266;
    const x = 280 + 130 * p;
    const box = drawBoxOn(ctx, c, { x, y: groundY, w: 120, h: 102, surface: 'tiles', x0: 24, x1: 656, surfaceH: 32 });
    drawPusher(ctx, c, { at: { x: box.back.x + 2, y: box.top.y + 30 }, y: groundY, height: 186, effort: 0.5, facing: 1 });
    drawForce(ctx, c, box.centre.x, box.top.y + 24, { length: 92, angle: 0, label: 'push 35 N', fit: false, at: 0.62, size: 16 });
    drawForce(ctx, c, box.bottom.x, box.bottom.y - 2, { length: 92, angle: Math.PI, label: '', fit: false });
    drawTag(ctx, c, 'friction 35 N', box.bottom.x - 54, groundY + 34, { size: 16, col: c.s3ink ?? darken(c.s3, 0.3), prefer: [[0, 0]] });
    drawMotionArrow(ctx, c, 'v', box.centre.x - 30, box.top.y - 26, { length: 88, label: 'sliding at 4 m/s', side: 1, size: 16 });
    pill(ctx, c, 'Push = 35 N  |  Friction = 35 N  — what happens?', 340, 34, { variant: 'tint', tone: c.accent, size: 15 });
  }

  _drawSummary(ctx, c) {
    // Animated dual-lane visual summary:
    // Top lane: Coasting (Push = 0 N) — Rough road stops early (9 m) vs Wet ice coasts far (36 m)
    // Bottom lane: Balanced push (40 N = 40 N) — Net = 0 N keeps steady 6 m/s with equal strobe gaps
    const p = this._progress(RUN_S);
    const x0 = 96;

    // --- Top lane: Coasting (Push = 0 N) ---
    const y1 = 124;
    this._drawFloorStrip(ctx, c, 'ice', 24, 656, y1, 24, 0);

    // Ghost stop marker for rough road at 9 m
    const roughT = clamp01(p / 0.56);
    const roughX = x0 + (226 - x0) * (2 * roughT - roughT * roughT);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = alpha(c.s6, 0.8);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(226, y1 - 66);
    ctx.lineTo(226, y1 + 24);
    ctx.stroke();
    ctx.restore();
    if (roughT >= 0.9) {
      drawTag(ctx, c, 'Rough: 9 m', 226, y1 + 26, { size: 15, col: c.s6ink ?? darken(c.s6, 0.3), prefer: [[0, 0]] });
    }
    this._drawBike(ctx, c, roughX, y1, 84, roughX - x0, 0, 0.28);

    // Wet ice bike gliding far to 36 m
    const iceProg = 2 * p - p * p;
    const iceX = x0 + (554 - x0) * iceProg;
    const icePts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) icePts.push(x0 + (554 - x0) * (2 * u - u * u));
    }
    const spec1 = trackSpec({ from: 0, to: 680, x0: 0, x1: 680, y: y1 });
    if (icePts.length) drawStrobe(ctx, c, spec1, { at: icePts, marks: 'dots', markTone: 4 });
    const iceBike = this._drawBike(ctx, c, iceX, y1, 90, iceX - x0, 0);
    const iceRear = iceBike.wheels?.[0] ?? { x: iceX - 34 };
    drawForce(ctx, c, iceRear.x, y1 - 2, { length: 30, angle: Math.PI, label: '', fit: false, alpha: 0.85 });
    drawTag(ctx, c, 'Wet ice: 36 m', Math.max(360, Math.min(586, iceX)), y1 + 26, {
      size: 15, col: c.s4ink ?? darken(c.s4, 0.3), prefer: [[0, 0]],
    });

    pill(ctx, c, 'Push = 0 N · Less friction → longer coast', 26, 24, {
      align: 'left', variant: 'tint', tone: c.s4, size: 15,
    });
    this._drawReplayChip(ctx, c, 656, 24, 'right');

    // --- Bottom lane: Balanced push (40 N = 40 N -> steady 6 m/s) ---
    const y2 = 290;
    this._drawFloorStrip(ctx, c, 'road', 24, 656, y2, 24, 0);
    const balX = x0 + (508 - x0) * p;
    const balPts = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      if (u <= p + 1e-6) balPts.push(x0 + (508 - x0) * u);
    }
    const spec2 = trackSpec({ from: 0, to: 680, x0: 0, x1: 680, y: y2 });
    if (balPts.length) drawStrobe(ctx, c, spec2, { at: balPts, marks: 'dots', markTone: 3 });

    const balBike = this._drawBike(ctx, c, balX, y2, 90, balX - x0, balX - x0);
    const balRear = balBike.wheels?.[0] ?? { x: balX - 34 };
    drawForce(ctx, c, balRear.x, y2 - 2, { length: 62, angle: Math.PI, label: '', fit: false });
    drawTag(ctx, c, '40 N back', Math.max(76, balRear.x - 36), y2 + 26, { size: 15, col: c.s3ink ?? darken(c.s3, 0.3), prefer: [[0, 0]] });
    drawForce(ctx, c, balX + 16, y2 - 40, { length: 62, angle: 0, label: '40 N push', fit: false, at: 0.62, size: 15 });

    pill(ctx, c, 'Push = Friction (40 N = 40 N)', 26, 188, {
      align: 'left', variant: 'tint', tone: c.s3, size: 15,
    });
    pill(ctx, c, 'Net = 0 N · Steady 6 m/s', 656, 188, {
      align: 'right', bg: c.s3, size: 15,
    });
  }

  _drawCanvasChips(ctx, c, controlId, options, activeVal, cx, y, size = 15) {
    const gap = 8;
    const padX = 20;
    const items = options.map((val) => {
      ctx.save();
      ctx.font = font(c, 800, size, false);
      const w = ctx.measureText(val).width + padX;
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
        size,
      });
      this._hitRects.push({ control: controlId, value: it.val, x: box.x0, y: box.y0, w: box.w, h: box.h });
      x += it.w + gap;
    }
  }
}
