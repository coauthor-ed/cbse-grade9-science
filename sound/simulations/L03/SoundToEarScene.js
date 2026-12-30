/**
 * SoundToEarScene - companion room lab for L03 ("What Actually Reaches Your Ear?").
 * Compact landscape (680x320, H/W = 0.471) so canvas + single-row controls clear the 1280x720 footer:
 *   - 'Ready': un-spoiled still air dots + vibrating tuning fork + listening student + '?'
 *   - 'Red air': travelling crowded/spread air bands with marked red particle rocking in place
 *   - 'Candle': lit candle flame in front of fork flickering symmetrically both ways (no wind)
 *   - 'Weigh fork': digital scale under vibrating fork holding a steady 420.0 g reading (no bits leave)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, clamp01, darken, drawBench, drawFloor, drawShadow, font, inkOn, lighten, mix, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawRings, drawParticleStrip, sineSource, waveField } from 'simulations/base/kit/SimWave.js';
import { drawTuningFork } from 'simulations/base/kit/SimApparatus.js';
import { figureFor, drawFigure } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';

const TAU = Math.PI * 2;
const W = 680;
const H = 320;
const FLOOR = 272;
const TABLE = { x0: 28, x1: 204, y: 208 };
const FORK = { x: 112, h: 122 };
const LISTENER = { x: 590, h: 196 };
const AIR = { x: 8, y: 18, w: 664, h: FLOOR - 32 };
const STRIP = { x: 162, y: 92, w: 356, h: 70 };
const CANDLE = { x: 248, y: FLOOR };
const SCALE = { x: 58, y: 180, w: 108, h: 28 };
const RUN = 2.1;

const WAVE_SRC = sineSource({ wavelength: 104, swing: 0.36, freq: 1.45 });
const ROOM_FIELD = waveField({ v: 180, origin: STRIP.x, dir: 1, source: WAVE_SRC });

const TEST_OBS = {
  'Ready': { en: 'Room at rest: the tuning fork stands beside evenly spread still air between fork and listener.' },
  'Red air': { en: 'Red air: pulses pass across the room to the ear while the marked red air particle only rocks back and forth around its own spot.' },
  'Candle': { en: 'Candle: sound reaches the listener, yet the candle flame flickers symmetrically back and forth rather than blowing across the room.' },
  'Weigh fork': { en: 'Weigh fork: the digital scale reads 420.0 g before and after ringing—nothing breaks off the tuning fork as sound travels.' },
};

export class SoundToEarScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = true; // tuning fork, wave pulses, and candle flame stay gently in motion while active
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static ARIA_LABEL =
    'A room with a vibrating tuning fork on a bench at the left and a listener at the right. '
    + 'Use Room test to inspect the still setup, track a marked red air particle rocking in place, test a candle flame, or weigh the vibrating fork on a scale.';

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'test',
      label: 'Room test',
      value: 'Ready',
      options: ['Ready', 'Red air', 'Candle', 'Weigh fork'],
    },
  ];

  static PARAMS = { test: 'Ready' };

  static EPISODE_STATES = {
    'setup-room': {
      beat: 0,
      count: 1,
      params: { test: 'Ready' },
      interactiveControls: [],
      ariaLabel: {
        en: 'A tuning fork vibrates gently on a table on the left and a student listens on the right, with evenly spread still air dots and a question mark between them.',
      },
    },
    'observe-room': {
      beat: 0,
      count: 1,
      params: { test: 'Ready' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'Room test starts on Ready. Choose Red air, Candle, or Weigh fork to test what travels to the listener.',
      },
      observations: { test: TEST_OBS },
    },
    'summary-red-air': {
      beat: 0,
      count: 1,
      params: { test: 'Red air' },
      interactiveControls: [],
      ariaLabel: {
        en: 'The red air particle rocks back and forth inside its bracket while crowded and spread bands pass forward to the listener’s ear.',
      },
    },
    'coach-candle': {
      beat: 0,
      count: 1,
      params: { test: 'Candle' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'A lit candle sits in front of the vibrating fork. Its flame flickers equally back and forth in place with no steady wind blowing toward the listener.',
      },
      observations: { test: TEST_OBS },
    },
    'coach-weigh': {
      beat: 0,
      count: 1,
      params: { test: 'Weigh fork' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'The vibrating tuning fork sits on a digital bench scale whose reading stays steady at 420.0 grams while sound reaches the listener.',
      },
      observations: { test: TEST_OBS },
    },
    'summary-candle': {
      beat: 0,
      count: 1,
      params: { test: 'Candle' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Candle test summary: sound reaches the ear, and the upright, symmetrical flame flicker rules out a steady wind crossing the room.',
      },
    },
    'summary-weigh': {
      beat: 0,
      count: 1,
      params: { test: 'Weigh fork' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Scale test summary: at 420.0 grams before and after ringing, zero source matter travels to the ear.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._test = 'Ready';
    this._animT = 0;
    this._waveT = 0;
  }

  isControlHidden(id) {
    if (this.hostRole === 'episode') {
      return !Array.isArray(this._episodeInteractiveControls)
        || !this._episodeInteractiveControls.includes(id);
    }
    return false;
  }

  getControlValue(id) {
    if (id === 'test') return this._test;
    return super.getControlValue(id);
  }

  enter() {
    if (this.hostRole !== 'episode') {
      this._test = 'Ready';
    }
    this._animT = 0;
    this._waveT = 0;
    this._aria();
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'test') {
      this._test = String(v);
      const active = this._test !== 'Ready';
      const settle = !active || this._applyingEpisodeState || reducedMotion();
      this._animT = settle && active ? RUN : 0;
      this._waveT = this._animT;
      if (!settle) this.animateFor?.(RUN * 1000);
    }
    this._aria();
    this.requestUiUpdate?.();
  }

  _aria() {
    this._canvas?.setAttribute?.('aria-label', TEST_OBS[this._test]?.en || SoundToEarScene.ARIA_LABEL);
  }

  update(d) {
    if (this._animT < RUN) this._animT = Math.min(RUN, this._animT + d);
    if (!reducedMotion()) this._waveT += d;
  }

  busy() {
    return this._test !== 'Ready' && !reducedMotion() && this._animT < RUN;
  }

  pointerDown(p) {
    if (!this._guard('test')) return;
    let next = this._test;
    if (this._test === 'Ready') {
      next = p.x < 185 ? 'Weigh fork' : 'Red air';
    } else if (p.x < 185) {
      next = this._test === 'Weigh fork' ? 'Red air' : 'Weigh fork';
    } else if (p.x < 305) {
      next = this._test === 'Candle' ? 'Red air' : 'Candle';
    } else {
      const order = ['Red air', 'Candle', 'Weigh fork'];
      next = order[(order.indexOf(this._test) + 1) % order.length];
    }
    this._test = next;
    const still = reducedMotion();
    this._animT = still ? RUN : 0;
    this._waveT = this._animT;
    this.recordObservation?.('test', next);
    this._aria();
    this.requestUiUpdate?.();
    if (!still) this.animateFor?.(RUN * 1000);
  }

  _room(ctx, c) {
    const wall = mix(c.bgSurface, c.s8, 0.1);
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
    g.addColorStop(0, lighten(wall, 0.08));
    g.addColorStop(1, darken(wall, 0.05));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR);
    ctx.fillStyle = darken(wall, 0.06);
    ctx.fillRect(0, 184, W, FLOOR - 184);
    ctx.fillStyle = alpha(lighten(wall, 0.5), 0.7);
    ctx.fillRect(0, 180, W, 4);
    ctx.fillStyle = alpha(darken(wall, 0.3), 0.5);
    ctx.fillRect(0, 184, W, 2);
    ctx.strokeStyle = alpha(darken(wall, 0.25), 0.35);
    ctx.lineWidth = 2;
    for (let x = 14; x < W; x += 132) {
      rr(ctx, x, 198, 112, FLOOR - 212, 6);
      ctx.stroke();
    }
    drawFloor(ctx, c, FLOOR, {});
  }

  _drawScale(ctx, c) {
    const { x, y, w, h } = SCALE;
    const metal = mix(c.labelMuted, c.bgSurface, 0.25);
    ctx.save();
    rr(ctx, x + 8, y - 5, w - 16, 6, 3);
    ctx.fillStyle = lighten(metal, 0.2);
    ctx.fill();
    rr(ctx, x, y, w, h, 7);
    ctx.fillStyle = darken(metal, 0.18);
    ctx.fill();
    ctx.strokeStyle = darken(metal, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();
    rr(ctx, x + 10, y + 5, w - 20, h - 10, 4);
    ctx.fillStyle = c.bgDeep;
    ctx.fill();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.good;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('420.0 g', x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  _drawCandle(ctx, c, tw) {
    const x = CANDLE.x;
    const base = CANDLE.y;
    const standTop = 210;
    const waxTop = 166;
    const metal = mix(c.gold, c.labelMuted, 0.35);
    const wax = lighten(c.s8, 0.55);
    drawShadow(ctx, c, x, base + 2, 20, 5, 0.7);
    ctx.save();
    rr(ctx, x - 16, base - 9, 32, 9, 4);
    ctx.fillStyle = darken(metal, 0.25);
    ctx.fill();
    rr(ctx, x - 4.5, standTop, 9, base - 9 - standTop, 3);
    ctx.fillStyle = metal;
    ctx.fill();
    rr(ctx, x - 13, standTop - 5, 26, 7, 3);
    ctx.fillStyle = darken(metal, 0.15);
    ctx.fill();
    rr(ctx, x - 9, waxTop, 18, standTop - 5 - waxTop, 4);
    ctx.fillStyle = wax;
    ctx.fill();
    ctx.strokeStyle = darken(wax, 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = darken(c.labelMuted, 0.5);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, waxTop);
    ctx.lineTo(x, waxTop - 6);
    ctx.stroke();

    const sway = 4.5 * Math.sin(TAU * 2.2 * tw);
    const drawFlameAt = (dx, op) => {
      ctx.save();
      ctx.globalAlpha *= op;
      ctx.beginPath();
      ctx.moveTo(x, waxTop - 6);
      ctx.quadraticCurveTo(x - 9 + dx * 0.5, waxTop - 16, x + dx, waxTop - 30);
      ctx.quadraticCurveTo(x + 9 + dx * 0.5, waxTop - 16, x, waxTop - 6);
      ctx.closePath();
      ctx.fillStyle = c.flame;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, waxTop - 8);
      ctx.quadraticCurveTo(x - 4 + dx * 0.35, waxTop - 15, x + dx * 0.65, waxTop - 22);
      ctx.quadraticCurveTo(x + 4 + dx * 0.35, waxTop - 15, x, waxTop - 8);
      ctx.closePath();
      ctx.fillStyle = lighten(c.warning, 0.55);
      ctx.fill();
      ctx.restore();
    };
    drawFlameAt(-5.5, 0.25);
    drawFlameAt(5.5, 0.25);
    drawFlameAt(sway, 1);
    ctx.restore();
  }

  draw(ctx, c) {
    const mode = this._test;
    const active = mode !== 'Ready';
    const tw = active ? (reducedMotion() ? RUN : this._waveT) : Math.min(this._animT, RUN);
    const reached = active && ROOM_FIELD.front(tw) >= STRIP.w - 28;

    this._room(ctx, c);

    ctx.save();
    ctx.globalAlpha *= active ? 0.26 : 0.72;
    drawRings(ctx, c, {
      cx: 340,
      cy: 140,
      field: null,
      t: 0,
      spacing: 16,
      r: 2.3,
      seed: 23,
      source: false,
      mask: AIR,
      maskFade: 16,
    });
    ctx.restore();

    drawBench(ctx, c, TABLE.x0, TABLE.x1, TABLE.y, { h: FLOOR - TABLE.y });

    if (mode === 'Weigh fork') {
      this._drawScale(ctx, c);
      const vib = 0.62 + 0.25 * (1 - clamp01(this._animT / RUN));
      drawTuningFork(ctx, c, { x: FORK.x, y: SCALE.y - 4, h: FORK.h - 10, vib, t: tw, freq: 6, shadowY: SCALE.y - 2 });
    } else {
      const vib = active ? (0.62 + 0.28 * (1 - clamp01(this._animT / RUN))) : 0.45;
      drawTuningFork(ctx, c, { x: FORK.x, y: TABLE.y - 2, h: FORK.h, vib, t: tw, freq: 6, shadowY: TABLE.y });
    }

    if (active) {
      drawParticleStrip(ctx, c, {
        ...STRIP,
        field: ROOM_FIELD,
        t: tw,
        tube: false,
        spacing: 13,
        r: 3.1,
        densityShade: mode === 'Red air',
        tags: false,
        mark: mode === 'Red air' ? 162 : null,
        bracket: mode === 'Red air',
      });
    }

    if (mode === 'Candle') {
      this._drawCandle(ctx, c, tw);
    }

    drawShadow(ctx, c, LISTENER.x, FLOOR, 40, 7, 0.8);
    const spec = figureFor(this, {
      role: 'student',
      pose: 'relax',
      x: LISTENER.x,
      y: FLOOR,
      facing: -1,
      height: LISTENER.h,
      i: 2,
      mood: reached ? 'glad' : 'think',
      look: { t: tw },
    });
    drawFigure(ctx, c, spec, null, { noShadow: true });

    if (reached) {
      const ex = LISTENER.x - 8;
      const ey = FLOOR - LISTENER.h * 0.78;
      ctx.save();
      ctx.strokeStyle = alpha(c.warning, 0.85);
      ctx.lineWidth = 2.5;
      for (const r of [12, 19]) {
        ctx.beginPath();
        ctx.arc(ex, ey, r, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (mode === 'Ready') {
      pill(ctx, c, '?', 358, 128, { size: 30, bg: c.raised, ink: inkOn(c, c.raised) });
    } else if (mode === 'Red air') {
      pill(ctx, c, 'red air particle rocks in place', 342, 46, { size: 17, bg: c.raised, ink: inkOn(c, c.raised) });
      pill(ctx, c, 'push passes forward to ear', 342, 206, { size: 16, bg: c.accent, ink: inkOn(c, c.accent) });
    } else if (mode === 'Candle') {
      pill(ctx, c, 'flame flickers both ways — no wind', 356, 46, { size: 17, bg: c.warning, ink: inkOn(c, c.warning) });
    } else if (mode === 'Weigh fork') {
      pill(ctx, c, 'scale stays 420.0 g — 0.0 g lost', 350, 46, { size: 17, bg: c.good, ink: inkOn(c, c.good) });
    }

    if (this._guard('test')) {
      pill(ctx, c, 'Tap fork, candle, or air to run next test', W / 2, H - 13, { size: 15, bg: c.raised, ink: inkOn(c, c.raised) });
    }
  }
}
