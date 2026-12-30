/**
 * BusSteadyLabScene - interactive companion simulation for L04 Socratic episode
 * "Fast and Steady vs Accelerating" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) matching the course's SimVehicles/SimTrack art kit.
 *
 * Stages (0..6):
 *   0 predict          steady 54 km/h (15 m/s) bus on scrolling highway; zero acceleration spoilers
 *   1 observe-cruise   interactive vehicle switcher ('Steady Bus' | 'Scooter' | 'Faster Bus') with live speed bars + road strobe
 *   2 compare-locked   animated dual-lane comparison: Steady Bus (a = 0) vs Slow Scooter (a = +2 m/s²)
 *   3 observe-fast     interactive coach comparing Faster Bus (72 km/h steady) vs Scooter (0 -> 36 km/h)
 *   4 observe-model    interactive rule tester ('Steady 15' | 'If a = 15' | 'Parked 0') with live dial, bars, and road run
 *   5 transfer-metro   unspoiled transfer setup: steady 90 km/h bus beside metro train 0 -> 54 km/h in 5 s
 *   6 summary          animated dual-lane visual showcase of a = (v - u) / t (steady 90 km/h vs accelerating metro)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  clamp01, darken, drawBackdrop, font, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import {
  drawMotionArrow, drawSpeedometer, drawStrobe, drawTrack, trackSpec,
} from 'simulations/base/kit/SimTrack.js';
import { drawBus } from 'simulations/base/kit/SimVehicles.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { drawScooterGirl } from '../shared/MotionCast.js';

const SUP2 = '\u00b2';
const DASH = 46;
const RUN_S = 1.8;
const SCROLL_S = 4.2;

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_COMPARE = 2;
const STAGE_FAST_COACH = 3;
const STAGE_MODEL_COACH = 4;
const STAGE_TRANSFER = 5;
const STAGE_SUMMARY = 6;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_COMPARE),
  ONE(STAGE_FAST_COACH),
  ONE(STAGE_MODEL_COACH),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

const VEHICLES = {
  'Steady Bus': {
    kind: 'bus', u: 15, v: 15, t: 4, kmh0: 54, kmh1: 54, a: 0, tone: 6, label: '54 km/h steady',
  },
  Scooter: {
    kind: 'scooter', u: 0, v: 10, t: 5, kmh0: 0, kmh1: 36, a: 2, tone: 4, label: '0 \u2192 36 km/h in 5 s',
  },
  'Faster Bus': {
    kind: 'bus', u: 20, v: 20, t: 4, kmh0: 72, kmh1: 72, a: 0, tone: 1, label: '72 km/h steady',
  },
};

const MODELS = {
  'Steady 15': {
    title: 'Steady 15 m/s',
    bars: [15, 15, 15, 15],
    deltaLabel: '+0/s',
    u: 15,
    a: 0,
    dialMs: 15,
    verdict: `Change = 0 \u2192 a = 0 m/s${SUP2}`,
    tone: 1,
  },
  'If a = 15': {
    title: 'If a = 15 m/s' + SUP2,
    bars: [15, 30, 45, 60],
    deltaLabel: '+15/s',
    u: 15,
    a: 15,
    dialMs: 60,
    verdict: 'Speed jumps 15 \u2192 30 \u2192 45 \u2192 60!',
    tone: 6,
  },
  'Parked 0': {
    title: 'Parked 0 m/s',
    bars: [0, 0, 0, 0],
    deltaLabel: '+0/s',
    u: 0,
    a: 0,
    dialMs: 0,
    verdict: `Change = 0 \u2192 a = 0 m/s${SUP2}`,
    tone: 3,
  },
};

const fmt = (v) => {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : String(r);
};

export class BusSteadyLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 7: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive highway lab comparing steady fast buses at 54 km/h and 72 km/h with zero acceleration against a slower scooter speeding up from 0 to 36 km/h in 5 s at 2 m/s squared.';

  static CONTROLS = [
    {
      id: 'vehicle',
      type: 'segmented',
      label: 'Vehicle',
      value: 'Steady Bus',
      options: ['Steady Bus', 'Scooter', 'Faster Bus'],
    },
    {
      id: 'model',
      type: 'segmented',
      label: 'Rule',
      value: 'Steady 15',
      options: ['Steady 15', 'If a = 15', 'Parked 0'],
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 7,
      interactiveControls: [],
      ariaLabel: {
        en: 'A bus drives along a straight highway with its speedometer needle steady at 54 km/h (15 m/s) and a constant velocity arrow. Nothing about acceleration is shown yet.',
      },
    },
    'observe-cruise': {
      beat: STAGE_OBSERVE,
      count: 7,
      params: { vehicle: 'Steady Bus' },
      interactiveControls: ['vehicle'],
      ariaLabel: {
        en: 'Highway test bench starting on Steady Bus at 54 km/h (15 m/s) with equal 15 m strobe dots and zero change each second. Switch to Scooter and Faster Bus to compare.',
      },
      observations: {
        vehicle: {
          'Steady Bus': { en: 'Steady Bus stays at 54 km/h (15 m/s) with equal 15 m gaps each second and a = 0 m/s².' },
          Scooter: { en: 'Scooter is slower than the bus (0 to 36 km/h = 10 m/s in 5 s), yet its speed climbs +2 m/s every second: a = +2 m/s².' },
          'Faster Bus': { en: 'Faster Bus goes even faster at 72 km/h (20 m/s), yet its speedometer stays flat (+0 each second) so a = 0 m/s².' },
        },
      },
    },
    'compare-locked': {
      beat: STAGE_COMPARE,
      count: 7,
      interactiveControls: [],
      ariaLabel: {
        en: 'Side-by-side comparison: Steady Bus at 54 km/h has zero velocity change (a = 0), while the slower scooter climbing from 0 to 36 km/h in 5 s has a = +2 m/s².',
      },
    },
    'observe-fast-coach': {
      beat: STAGE_FAST_COACH,
      count: 7,
      params: { vehicle: 'Steady Bus' },
      interactiveControls: ['vehicle'],
      ariaLabel: {
        en: 'Comparison lab for high steady speed versus speeding up. Switch between Faster Bus (72 km/h steady) and Scooter (0 to 36 km/h in 5 s) to check which actually accelerates.',
      },
      observations: {
        vehicle: {
          'Steady Bus': { en: 'Steady Bus (54 km/h): speedometer never moves, +0 each second, so a = 0 m/s².' },
          Scooter: { en: 'Scooter (0 to 36 km/h in 5 s): always slower than both buses, yet gains +2 m/s each second so a = +2 m/s².' },
          'Faster Bus': { en: 'Faster Bus (72 km/h): high speed gives wider equal 20 m gaps, NOT changing velocity, so a = 0 m/s².' },
        },
      },
    },
    'observe-model-coach': {
      beat: STAGE_MODEL_COACH,
      count: 7,
      params: { model: 'Steady 15' },
      interactiveControls: ['model'],
      ariaLabel: {
        en: 'Interactive velocity-change checker starting on Steady 15. Switch to If a = 15 or Parked 0 to compare how the speedometer changes each second.',
      },
      observations: {
        model: {
          'Steady 15': { en: 'Steady 15: each second stays 15 m/s (+0 change), so a = 0 m/s².' },
          'If a = 15': { en: 'If a were 15 m/s², the bus would gain 15 m/s every second: 15 \u2192 30 \u2192 45 \u2192 60 m/s, not stay at 15 m/s!' },
          'Parked 0': { en: 'Parked 0 and Steady 15 both keep the same velocity each second (+0 change), so both have a = 0 m/s².' },
        },
      },
    },
    'transfer-metro': {
      beat: STAGE_TRANSFER,
      count: 7,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: a highway bus cruises at a steady 90 km/h while a metro train starts from rest (0 km/h) and reaches 54 km/h in 5 s.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 7,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary: steady 54 km/h and steady 90 km/h both have a = 0 m/s², while the metro train gaining 15 m/s in 5 s has a = 3 m/s².',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._vehicle = 'Steady Bus';
    this._model = 'Steady 15';
    this._hitRects = [];
    this._replayRect = null;
  }

  _stageDur(stage) {
    if (reducedMotion()) return 0;
    return stage === STAGE_PREDICT ? SCROLL_S : RUN_S;
  }

  enter(stage) {
    this._hitRects = [];
    this._replayRect = null;
    if (stage === STAGE_OBSERVE || stage === STAGE_FAST_COACH) {
      this._vehicle = 'Steady Bus';
    } else if (stage === STAGE_MODEL_COACH) {
      this._model = 'Steady 15';
    }
    const ms = this._stageDur(stage) * 1000;
    if (ms > 0) this.animateFor(ms + 300);
  }

  isControlHidden(id) {
    if (id === 'vehicle') return this.stage !== STAGE_OBSERVE && this.stage !== STAGE_FAST_COACH;
    if (id === 'model') return this.stage !== STAGE_MODEL_COACH;
    return false;
  }

  getControlValue(id) {
    if (id === 'vehicle') return this._vehicle;
    if (id === 'model') return this._model;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'vehicle' && VEHICLES[val]) {
      this._vehicle = val;
      this._k.age = 0;
      if (val === 'Scooter' || val === 'Faster Bus') {
        this.celebrate(510, 120, 12, { quiet: true });
      }
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'model' && MODELS[val]) {
      this._model = val;
      this._k.age = 0;
      this.celebrate(340, 120, 12, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    }
  }

  busy() {
    if (reducedMotion()) return false;
    return this.age < this._stageDur(this.stage) + 0.15;
  }

  _progress(durSec = RUN_S) {
    if (reducedMotion()) return 1;
    return clamp01(this.age / durSec);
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
    else if (this.stage === STAGE_OBSERVE) this._drawLab(ctx, c, false);
    else if (this.stage === STAGE_COMPARE) this._drawCompare(ctx, c);
    else if (this.stage === STAGE_FAST_COACH) this._drawLab(ctx, c, true);
    else if (this.stage === STAGE_MODEL_COACH) this._drawModelCoach(ctx, c);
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

  _drawPredict(ctx, c) {
    const kmh = 54, vMs = 15;
    drawSpeedometer(ctx, c, {
      x: 118, y: 94, r: 74, max: 80, major: 20, minor: 5, value: kmh, digital: '15 m/s',
    });
    const elapsed = reducedMotion() ? 1.2 : Math.min(this.age, SCROLL_S);
    const m = vMs * elapsed;
    const off = (m * (276 / 12)) % DASH;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, 680, 340); ctx.clip();
    ctx.translate(-off, 0);
    drawTrack(ctx, c, trackSpec({ from: 1, to: 2, x0: -60, x1: 760, y: 294 }), {
      kind: 'road', depth: 42, origin: null, every: 1e6,
    });
    ctx.restore();
    const bus = drawBus(ctx, c, { x: 406, y: 294, length: 276, roll: m, tone: 6 });
    drawMotionArrow(ctx, c, 'v', bus.x0 + 54, bus.y0 - 20, { length: 160, label: 'v = 54 km/h (15 m/s)' });
    pill(ctx, c, 'Speedometer stays at 54 km/h', 460, 62, { variant: 'tint', tone: c.s1, size: 16 });
  }

  /**
   * Compact open-canvas vertical speed bars (inspired by BusBrakeProblemScene._bbBars),
   * replacing heavy drawSheet text tables with a visual flat-vs-staircase profile.
   */
  _drawSpeedBars(ctx, c, { x0, x1, baseY, maxH, maxVal, times, values, gains, tone, gainTone, tau }) {
    const n = times.length;
    const span = n > 1 ? (x1 - x0) / (n - 1) : 0;
    const bw = Math.min(44, Math.max(22, span * 0.54));

    ctx.save();
    // Baseline axis
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 - bw * 0.7, baseY);
    ctx.lineTo(x1 + bw * 0.7, baseY);
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const s = times[i];
      const reveal = tau == null ? 1 : clamp01((tau - s + 0.4) / 0.45);
      if (reveal <= 0 && i > 0) continue;
      const cx = n > 1 ? x0 + i * span : (x0 + x1) / 2;
      const val = values[i];
      const gain = gains ? gains[i] : 0;
      const hTotal = (Math.max(0, val) / maxVal) * maxH * (i === 0 ? 1 : reveal);
      const hGain = gain > 0 ? (gain / maxVal) * maxH * (i === 0 ? 1 : reveal) : 0;
      const hBase = Math.max(0, hTotal - hGain);

      ctx.globalAlpha = i === 0 ? 1 : reveal;
      if (hBase > 1) {
        rr(ctx, cx - bw / 2, baseY - hBase, bw, hBase, 5);
        ctx.fillStyle = tone;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = darken(tone, 0.32);
        ctx.stroke();
      } else if (val === 0) {
        rr(ctx, cx - bw / 2, baseY - 4, bw, 4, 2);
        ctx.fillStyle = tone;
        ctx.fill();
      }
      if (hGain > 1) {
        rr(ctx, cx - bw / 2, baseY - hTotal, bw, hGain, 5);
        ctx.fillStyle = gainTone;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = darken(gainTone, 0.32);
        ctx.stroke();
      }

      // Value above bar
      ctx.font = font(c, 800, 15, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = gain > 0 ? (gainTone === c.bad ? c.bad : c.s2ink) : c.label;
      ctx.fillText(fmt(val), cx, baseY - Math.max(4, hTotal) - 4);

      // Time label under baseline
      ctx.textBaseline = 'top';
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(`${s} s`, cx, baseY + 6);
    }
    ctx.restore();
  }

  _drawLab(ctx, c, isFastCoach) {
    const cfg = VEHICLES[this._vehicle] || VEHICLES['Steady Bus'];
    const p = this._progress(RUN_S);
    const tau = p * cfg.t;
    const vNow = cfg.u + cfg.a * tau;
    const xAt = (s) => cfg.u * s + 0.5 * cfg.a * s * s;

    // Top-left speedometer
    drawSpeedometer(ctx, c, {
      x: 92, y: 78, r: 62, max: 80, major: 20, minor: 5, value: vNow * 3.6, digital: fmt(vNow) + ' m/s',
    });

    // Top-right open speed-bar chart (no drawSheet wall)
    const times = [];
    const values = [];
    const gains = [];
    for (let s = 0; s <= cfg.t; s++) {
      times.push(s);
      values.push(cfg.u + cfg.a * s);
      gains.push(s > 0 ? cfg.a : 0);
    }

    const headerText = isFastCoach
      ? `${this._vehicle} · ${cfg.a === 0 ? '+0 m/s each s' : '+2 m/s each s'}`
      : `${this._vehicle} · ${cfg.label}`;
    pill(ctx, c, headerText, 190, 22, {
      align: 'left', variant: 'tint', tone: cfg.a === 0 ? c.s1 : c.s2, size: 15,
    });
    pill(ctx, c, cfg.a === 0 ? `a = 0 m/s${SUP2}` : `a = +2 m/s${SUP2}`, 656, 22, {
      align: 'right', bg: cfg.a === 0 ? c.s1 : c.s2, size: 15,
    });

    // Y-axis label "m/s"
    ctx.save();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('m/s', 190, 62);
    ctx.restore();

    this._drawSpeedBars(ctx, c, {
      x0: 256,
      x1: 626,
      baseY: 128,
      maxH: 64,
      maxVal: 22,
      times,
      values,
      gains,
      tone: c.s1,
      gainTone: c.s2,
      tau,
    });

    // Interactive vehicle chips + Replay button
    if (this._guard('vehicle')) {
      this._drawCanvasChips(ctx, c, 'vehicle', ['Steady Bus', 'Scooter', 'Faster Bus'], this._vehicle, 338, 174);
    }
    this._drawReplayChip(ctx, c, 656, 174, 'right');

    // Road strip with equal-time strobe dots
    const maxDist = Math.max(36, xAt(cfg.t) + 32);
    const spec = trackSpec({ from: 0, to: maxDist, x0: 26, x1: 654, y: 292 });
    drawTrack(ctx, c, spec, { kind: 'road', depth: 36, origin: null, every: 1e6 });

    const nose0 = 6;
    const dropped = [];
    for (let k = 0; k <= cfg.t; k++) {
      if (k <= tau + 1e-6) dropped.push(nose0 + xAt(k));
    }
    const gaps = dropped.slice(1).map((m, i) => fmt(m - dropped[i]) + ' m');
    drawStrobe(ctx, c, spec, {
      at: dropped,
      fade: 0.9,
      gaps: dropped.length > 1,
      gapLabels: gaps,
      bracketY: 320,
      tone: cfg.a === 0 ? 4 : 2,
      size: 15,
      draw: (g, x, y) => {
        g.beginPath();
        g.arc(x, y + 4, 5, 0, Math.PI * 2);
        g.fillStyle = cfg.a === 0 ? c.s4 : c.s2;
        g.fill();
        g.strokeStyle = c.label;
        g.lineWidth = 2;
        g.stroke();
      },
    });

    const nosePx = spec.toPx(nose0 + xAt(tau));
    const vLen = Math.max(24, Math.min(96, vNow * 4.8));
    if (cfg.kind === 'scooter') {
      const sc = drawScooterGirl(ctx, c, { x: nosePx - 44, y: spec.y, length: 88, roll: xAt(tau) });
      const topY = Math.min(sc.scooter.y0, sc.sk?.y0 ?? sc.scooter.y0);
      drawMotionArrow(ctx, c, 'v', Math.min(545, sc.scooter.front + 6), spec.y - 34, {
        length: vLen, label: `v = ${fmt(vNow)} m/s`, size: 15,
      });
      drawMotionArrow(ctx, c, 'a', Math.min(540, sc.scooter.x0 + 14), topY - 12, {
        length: 78, angle: 0, label: `a = +2 m/s${SUP2}`, size: 15,
      });
    } else {
      const bus = drawBus(ctx, c, { x: nosePx - 76, y: spec.y, length: 152, roll: xAt(tau), tone: cfg.tone });
      drawMotionArrow(ctx, c, 'v', Math.min(545, bus.front + 6), spec.y - 28, {
        length: vLen, label: `v = ${fmt(vNow)} m/s`, size: 15,
      });
      drawMotionArrow(ctx, c, 'a', bus.x0 + 76, bus.y0 - 14, {
        magnitude: 0, label: `a = 0 m/s${SUP2}`, size: 15,
      });
    }
  }

  _drawCompare(ctx, c) {
    // Animated dual-lane comparison: Steady Bus (top) vs Slow Scooter (bottom)
    const p = this._progress(RUN_S);
    const rows = [
      { title: 'Steady Bus · 54 km/h (15 m/s)', y: 112, u: 15, a: 0, t: 4, kind: 'bus', tone: 6, badge: `a = 0 m/s${SUP2}`, titleY: 26 },
      { title: 'Slow Scooter · 0 \u2192 36 km/h in 5 s', y: 274, u: 0, a: 2, t: 5, kind: 'scooter', tone: 4, badge: `a = +2 m/s${SUP2}`, titleY: 180 },
    ];
    for (const r of rows) {
      const tau = p * r.t;
      const xAt = (s) => r.u * s + 0.5 * r.a * s * s;
      const vNow = r.u + r.a * tau;
      const spec = trackSpec({ from: 0, to: 72, x0: 28, x1: 652, y: r.y });
      drawTrack(ctx, c, spec, { kind: 'road', depth: 36, origin: null, every: 1e6 });

      const pts = [];
      for (let k = 0; k <= r.t; k++) {
        if (k <= tau + 1e-6) pts.push(6 + xAt(k));
      }
      const gaps = pts.slice(1).map((m, i) => fmt(m - pts[i]) + ' m');
      drawStrobe(ctx, c, spec, {
        at: pts,
        fade: 0.9,
        gaps: pts.length > 1,
        gapLabels: gaps,
        bracketY: r.y + 30,
        tone: r.a === 0 ? 1 : 2,
        size: 15,
        draw: (g, x, y) => {
          g.beginPath(); g.arc(x, y + 4, 5, 0, Math.PI * 2); g.fillStyle = r.a === 0 ? c.s1 : c.s2; g.fill();
          g.strokeStyle = c.label; g.lineWidth = 1.8; g.stroke();
        },
      });

      const nosePx = spec.toPx(6 + xAt(tau));
      const vLen = Math.max(22, Math.min(82, vNow * 4.5));
      if (r.kind === 'bus') {
        const bus = drawBus(ctx, c, { x: nosePx - 74, y: r.y, length: 148, roll: xAt(tau), tone: r.tone });
        drawMotionArrow(ctx, c, 'v', Math.min(560, bus.front + 6), r.y - 26, { length: vLen, label: '15 m/s', size: 15 });
      } else {
        const sc = drawScooterGirl(ctx, c, { x: nosePx - 44, y: r.y, length: 88, roll: xAt(tau) });
        drawMotionArrow(ctx, c, 'v', Math.min(560, sc.scooter.front + 6), r.y - 32, {
          length: vLen, label: `${fmt(vNow)} m/s`, size: 15,
        });
      }
      pill(ctx, c, r.title, 28, r.titleY, { align: 'left', variant: 'tint', tone: r.a === 0 ? c.s1 : c.s2, size: 15 });
      pill(ctx, c, r.badge, 650, r.titleY, { align: 'right', bg: r.a === 0 ? c.s1 : c.s2, size: 15 });
    }
    this._drawReplayChip(ctx, c, 514, 180, 'right');
  }

  _drawModelCoach(ctx, c) {
    const m = MODELS[this._model] || MODELS['Steady 15'];
    const p = this._progress(RUN_S);
    const tau = p * 3;
    const dialVal = m.u + m.a * tau;

    // Top-left speedometer (m/s)
    drawSpeedometer(ctx, c, {
      x: 96, y: 84, r: 64, max: 60, unit: 'm/s', major: 15, minor: 5,
      value: dialVal,
      digital: `${Math.round(dialVal)} m/s`,
    });

    // Top-right open vertical bar chart (0..3 s)
    pill(ctx, c, m.title, 196, 22, {
      align: 'left', variant: 'tint', tone: m.a === 15 ? c.bad : c['s' + m.tone], size: 15,
    });
    pill(ctx, c, m.deltaLabel, 654, 22, {
      align: 'right', bg: m.a === 15 ? c.bad : c.s3, size: 15,
    });

    this._drawSpeedBars(ctx, c, {
      x0: 256,
      x1: 590,
      baseY: 132,
      maxH: 70,
      maxVal: 62,
      times: [0, 1, 2, 3],
      values: m.bars,
      gains: [0, m.a, m.a, m.a],
      tone: m.a === 15 ? c.s1 : c['s' + m.tone],
      gainTone: c.bad,
      tau,
    });

    // Middle live mini-road showing what this rule actually does to the bus!
    const roadY = 236;
    const maxDist = m.a === 15 ? 128 : 66;
    const spec = trackSpec({ from: 0, to: maxDist, x0: 28, x1: 652, y: roadY });
    drawTrack(ctx, c, spec, { kind: 'road', depth: 30, origin: null, every: 1e6 });

    const xAt = (s) => m.u * s + 0.5 * m.a * s * s;
    const nose0 = 12;
    const dropped = [];
    for (let k = 0; k <= 3; k++) {
      if (k <= tau + 1e-6) dropped.push(nose0 + xAt(k));
    }
    if (m.u > 0 || m.a > 0) {
      drawStrobe(ctx, c, spec, {
        at: dropped,
        fade: 0.9,
        gaps: false,
        tone: m.a === 15 ? 2 : 1,
        draw: (g, x, y) => {
          g.beginPath(); g.arc(x, y + 4, 4.5, 0, Math.PI * 2);
          g.fillStyle = m.a === 15 ? c.bad : c.s1; g.fill();
        },
      });
    }
    const nosePx = spec.toPx(nose0 + xAt(tau));
    const bus = drawBus(ctx, c, { x: nosePx - 58, y: roadY, length: 116, roll: xAt(tau), tone: m.a === 15 ? 2 : 6 });
    const vLen = m.u === 0 && m.a === 0 ? 0 : Math.max(24, Math.min(110, dialVal * 1.9));
    if (vLen > 0) {
      drawMotionArrow(ctx, c, 'v', Math.min(545, bus.front + 6), roadY - 22, {
        length: vLen, label: `${Math.round(dialVal)} m/s`, size: 15,
      });
    } else {
      drawMotionArrow(ctx, c, 'a', bus.x0 + 58, bus.y0 - 12, { magnitude: 0, label: '0 m/s (parked)', size: 15 });
    }

    // Bottom interactive chips + compact verdict pill
    if (this._guard('model')) {
      this._drawCanvasChips(ctx, c, 'model', ['Steady 15', 'If a = 15', 'Parked 0'], this._model, 198, 298);
    }
    pill(ctx, c, m.verdict, 654, 298, {
      align: 'right', variant: 'tint', tone: m.a === 15 ? c.bad : c.s3, size: 15,
    });
  }

  _drawTransfer(ctx, c) {
    // Top lane: steady 90 km/h bus. Bottom lane: metro train 0 -> 54 km/h in 5 s (NO answer spoiled!)
    const p = this._progress(RUN_S);
    const tau = p * 5;

    // Lane 1: Highway Bus (steady 90 km/h)
    const spec1 = trackSpec({ from: 0, to: 150, x0: 32, x1: 648, y: 122 });
    drawTrack(ctx, c, spec1, { kind: 'road', depth: 36, origin: null, every: 1e6 });
    const pts1 = [];
    for (let k = 0; k <= 5; k++) if (k <= tau + 1e-6) pts1.push(14 + 25 * k);
    drawStrobe(ctx, c, spec1, {
      at: pts1,
      fade: 0.85,
      gaps: false,
      draw: (g, x, y) => {
        g.beginPath(); g.arc(x, y + 4, 4.5, 0, Math.PI * 2); g.fillStyle = c.s1; g.fill();
      },
    });
    const bx = spec1.toPx(14 + 25 * tau);
    const bus1 = drawBus(ctx, c, { x: bx - 84, y: 122, length: 168, roll: 25 * tau, tone: 1 });
    drawMotionArrow(ctx, c, 'v', Math.min(500, bus1.x0 + 36), bus1.y0 - 16, {
      length: 124, label: 'steady 90 km/h', size: 15,
    });
    pill(ctx, c, 'Highway Bus (steady 90 km/h)', 32, 24, { align: 'left', variant: 'tint', tone: c.s1, size: 15 });

    // Lane 2: Metro Train (0 -> 54 km/h in 5 s)
    const spec2 = trackSpec({ from: 0, to: 60, x0: 32, x1: 648, y: 288 });
    drawTrack(ctx, c, spec2, { kind: 'road', depth: 36, origin: null, every: 1e6 });
    const pts2 = [];
    for (let k = 0; k <= 5; k++) if (k <= tau + 1e-6) pts2.push(10 + 1.5 * k * k);
    drawStrobe(ctx, c, spec2, {
      at: pts2,
      fade: 0.85,
      gaps: false,
      draw: (g, x, y) => {
        g.beginPath(); g.arc(x, y + 4, 4.5, 0, Math.PI * 2); g.fillStyle = c.s3; g.fill();
      },
    });
    const mx = spec2.toPx(10 + 1.5 * tau * tau);
    const metro = drawBus(ctx, c, { x: mx - 88, y: 288, length: 176, roll: 1.5 * tau * tau, tone: 3, label: 'METRO' });
    drawMotionArrow(ctx, c, 'v', Math.min(480, metro.x0 + 36), metro.y0 - 16, {
      length: 26 + 96 * p, label: '0 \u2192 54 km/h in 5 s', size: 15,
    });
    pill(ctx, c, 'Metro Train (0 \u2192 54 km/h in 5 s)', 32, 180, { align: 'left', variant: 'tint', tone: c.s3, size: 15 });
    pill(ctx, c, 'a = ? m/s' + SUP2, 648, 180, { align: 'right', bg: c.warning, size: 16 });
  }

  _drawSummary(ctx, c) {
    // Animated dual-lane visual showcase (replaces 3 static text cards)
    const p = this._progress(RUN_S);
    const tau = p * 5;

    // Formula header + Replay chip
    pill(ctx, c, 'a = (v \u2212 u) / t', 32, 22, { align: 'left', bg: c.accent, size: 16 });
    pill(ctx, c, 'Steady speed \u2192 0 change', 350, 22, { variant: 'tint', tone: c.s1, size: 15 });
    this._drawReplayChip(ctx, c, 650, 22, 'right');

    // Lane 1: Steady Highway Bus (90 km/h = 25 m/s, equal gaps, a = 0)
    const y1 = 136;
    const spec1 = trackSpec({ from: 0, to: 154, x0: 28, x1: 652, y: y1 });
    drawTrack(ctx, c, spec1, { kind: 'road', depth: 32, origin: null, every: 1e6 });
    const pts1 = [];
    for (let k = 0; k <= 5; k++) if (k <= tau + 1e-6) pts1.push(14 + 25 * k);
    drawStrobe(ctx, c, spec1, {
      at: pts1,
      fade: 0.9,
      gaps: pts1.length > 1,
      gapLabels: pts1.slice(1).map(() => '25 m'),
      bracketY: y1 + 26,
      tone: 1,
      size: 15,
      draw: (g, x, y) => {
        g.beginPath(); g.arc(x, y + 4, 4.5, 0, Math.PI * 2); g.fillStyle = c.s1; g.fill();
        g.strokeStyle = c.label; g.lineWidth = 1.6; g.stroke();
      },
    });
    const b1x = spec1.toPx(14 + 25 * tau);
    const bus1 = drawBus(ctx, c, { x: b1x - 72, y: y1, length: 144, roll: 25 * tau, tone: 1 });
    drawMotionArrow(ctx, c, 'a', Math.min(572, bus1.front + 30), y1 - 24, { magnitude: 0, label: 'a = 0', size: 15 });

    pill(ctx, c, 'Steady 54 or 90 km/h (+0/s)', 28, 60, { align: 'left', variant: 'tint', tone: c.s1, size: 15 });
    pill(ctx, c, `a = 0 m/s${SUP2}`, 652, 60, { align: 'right', bg: c.s1, size: 15 });

    // Lane 2: Metro Train (0 -> 54 km/h = 15 m/s in 5 s, widening gaps, a = +3 m/s²)
    const y2 = 286;
    const spec2 = trackSpec({ from: 0, to: 60, x0: 28, x1: 652, y: y2 });
    drawTrack(ctx, c, spec2, { kind: 'road', depth: 32, origin: null, every: 1e6 });
    const pts2 = [];
    for (let k = 0; k <= 5; k++) if (k <= tau + 1e-6) pts2.push(10 + 1.5 * k * k);
    const gaps2 = pts2.slice(1).map((m, i) => fmt(m - pts2[i]) + ' m');
    drawStrobe(ctx, c, spec2, {
      at: pts2,
      fade: 0.9,
      gaps: pts2.length > 1,
      gapLabels: gaps2,
      bracketY: y2 + 26,
      tone: 3,
      size: 15,
      draw: (g, x, y) => {
        g.beginPath(); g.arc(x, y + 4, 4.5, 0, Math.PI * 2); g.fillStyle = c.s3; g.fill();
        g.strokeStyle = c.label; g.lineWidth = 1.6; g.stroke();
      },
    });
    const m2x = spec2.toPx(10 + 1.5 * tau * tau);
    const metro = drawBus(ctx, c, { x: m2x - 76, y: y2, length: 152, roll: 1.5 * tau * tau, tone: 3, label: 'METRO' });
    drawMotionArrow(ctx, c, 'a', Math.min(542, metro.front + 10), y2 - 24, {
      length: 76, angle: 0, label: `a = +3 m/s${SUP2}`, size: 15,
    });

    pill(ctx, c, 'Metro: 0 \u2192 15 m/s in 5 s', 28, 204, { align: 'left', variant: 'tint', tone: c.s3, size: 15 });
    pill(ctx, c, `(15 \u2212 0) / 5 = 3 m/s${SUP2}`, 652, 204, { align: 'right', bg: c.s3, size: 15 });
  }

  _drawCanvasChips(ctx, c, controlId, options, activeVal, cx, y) {
    const gap = 8;
    const items = options.map((val) => {
      ctx.save();
      ctx.font = font(c, 800, 15, false);
      const w = ctx.measureText(val).width + 24;
      ctx.restore();
      return { val, w, h: 32 };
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
