/**
 * FruitEarthLabScene - interactive companion simulation for L15 Socratic episode
 * "The Fruit and the Earth: Equal Pulls, Different Effects" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) extending SimScene in the
 * NonContactPairsScene art system with real u^2 constant-acceleration physics,
 * equal-time strobe dots, visual force/acceleration bar gauges, and SimFigure
 * ice skaters recoiling apart at 1:4.
 *
 * Stages (0..7):
 *   0 predict                   mango below leafy branch above Earth; no force or accel spoilers
 *   1 observe-mass              interactive partner-mass lab ('0.2 kg' | '2 kg' | '20 kg' | 'Earth')
 *   2 pair-locked               locked Earth-and-fruit u^2 drop with equal 2 N pulls and visual gauges
 *   3 observe-equal-pull-coach  interactive lab refuting bigger-object-bigger-force (start '0.2 kg' -> test 'Earth')
 *   4 observe-mutual-pull-coach interactive sensor lab ('Both pulls' | 'On mango' | 'On Earth')
 *   5 observe-mass-accel-coach  interactive mass-ratio lab ('0.2 kg' | '2 kg' | '20 kg')
 *   6 transfer-skaters          fresh transfer: 80 kg adult and 20 kg child SimFigure skaters recoiling 1:4 on smooth ice
 *   7 summary                   synchronized split visual synthesis of mango-Earth and skaters
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  alpha, clamp01, darken, drawBackdrop, font, inkOn, inOutSine, lighten, mix, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureLook } from 'simulations/base/kit/SimFigure.js';
import { drawForce } from '../shared/ForceCast.js';
import { drawSheet, drawTag } from '../shared/MotionGraph.js';

const TAU = Math.PI * 2;
const RUN_S = 1.05;
const SKATER_RUN_S = 1.35;
const ease = (a, t0, d) => inOutSine(clamp01((a - t0) / d));

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_LOCKED = 2;
const STAGE_EQUAL_PULL_COACH = 3;
const STAGE_MUTUAL_PULL_COACH = 4;
const STAGE_MASS_ACCEL_COACH = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_LOCKED),
  ONE(STAGE_EQUAL_PULL_COACH),
  ONE(STAGE_MUTUAL_PULL_COACH),
  ONE(STAGE_MASS_ACCEL_COACH),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

// Constant 2 N pull => mango (0.2 kg) ALWAYS accelerates at 10 m/s^2 (same 72 px fall).
// Partner acceleration scales strictly inversely with mass: 10, 1, 0.1, ~0 m/s^2.
const MANGO_FALL_PX = 72;
const PARTNER_SPECS = {
  '0.2 kg': {
    massLabel: '0.2 kg',
    accelLabel: '10 m/s²',
    accelRatio: 1.0,
    partnerShift: 72,
    kind: 'block',
    radius: 18,
  },
  '2 kg': {
    massLabel: '2 kg',
    accelLabel: '1 m/s²',
    accelRatio: 0.1,
    partnerShift: 8,
    kind: 'block',
    radius: 25,
  },
  '20 kg': {
    massLabel: '20 kg',
    accelLabel: '0.1 m/s²',
    accelRatio: 0.02,
    partnerShift: 1.5,
    kind: 'block',
    radius: 32,
  },
  'Earth': {
    massLabel: 'Earth',
    accelLabel: '~ 0',
    accelRatio: 0,
    partnerShift: 0,
    kind: 'earth',
    radius: 0,
  },
};

const ALL_PARTNERS = ['0.2 kg', '2 kg', '20 kg', 'Earth'];
const COACH_PARTNERS = ['0.2 kg', '2 kg', '20 kg'];
const INSPECT_OPTS = ['Both pulls', 'On mango', 'On Earth'];
const STROBE_FRACS = [0.25, 0.5, 0.75, 1.0];

const woodOf = (c) => mix(darken(c.gold, 0.32), c.flame, 0.12);

function drawBranch(ctx, c, x0, x1, y) {
  const wood = woodOf(c);
  const leaf = mix(c.good, c.s3, 0.35);
  const len = x1 - x0;
  const P = (u) => ({ x: x0 + u * len, y: y + 10 * u * u });
  ctx.save();
  ctx.lineCap = 'round';
  for (const [w, col] of [[12, darken(wood, 0.35)], [9, wood]]) {
    ctx.beginPath();
    ctx.moveTo(x0 - 12, y - 4);
    ctx.quadraticCurveTo(x0 + len * 0.5, y - 2, x1, y + 10);
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  const leaves = [[0.14, -1, 0.72], [0.34, 1, 0.78], [0.56, -1, 0.76], [0.78, 1, 0.72]];
  for (const [u, s, k] of leaves) {
    const p = P(u);
    const ang = s * 0.72 - 0.25;
    const L = 38 * k;
    const W = 12 * k;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang + (s < 0 ? -Math.PI / 2 : Math.PI / 2) * 0.55);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(L * 0.5, -W, L, 0);
    ctx.quadraticCurveTo(L * 0.5, W, 0, 0);
    ctx.fillStyle = s < 0 ? lighten(leaf, 0.12) : darken(leaf, 0.08);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = darken(leaf, 0.4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  return P(0.62);
}

function drawMango(ctx, c, x, y, r) {
  const col = mix(c.s2, c.s8, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.28);
  const path = () => {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.8, r, 0, 0, TAU);
  };
  ctx.save();
  ctx.translate(2, 4);
  path();
  ctx.fillStyle = alpha(darken(col, 0.6), 0.22);
  ctx.fill();
  ctx.restore();
  path();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(r * 0.45, r * 0.35, r * 0.8, r, 0, 0, TAU);
  ctx.fillStyle = alpha(darken(col, 0.25), 0.52);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, -r * 0.85, r * 0.7, r * 0.45, 0, 0, TAU);
  ctx.fillStyle = alpha(mix(col, c.good, 0.55), 0.75);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.3, r * 0.16, r * 0.3, 0.3, 0, TAU);
  ctx.fillStyle = alpha(lighten(col, 0.75), 0.75);
  ctx.fill();
  path();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = darken(col, 0.4);
  ctx.stroke();
  ctx.restore();
}

function drawEarthArc(ctx, c, x0, x1, top, bottom) {
  const w = x1 - x0;
  const R = Math.max(w * 1.25, 320);
  const cx = (x0 + x1) / 2;
  const cy = top + R;
  const sea = mix(c.s1, c.s7, 0.35);
  const land = mix(c.good, c.s3, 0.35);
  const disc = () => {
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top - 16, w, bottom - top + 16);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx, cy, R + 10, 0, TAU);
  ctx.fillStyle = alpha(lighten(sea, 0.55), 0.28);
  ctx.fill();
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, lighten(sea, 0.18));
  g.addColorStop(1, darken(sea, 0.3));
  disc();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  disc();
  ctx.clip();
  for (const [u, dy, rw, rh, rot] of [[0.22, 24, 0.18, 16, -0.06], [0.74, 34, 0.16, 14, 0.08]]) {
    ctx.beginPath();
    ctx.ellipse(x0 + u * w, top + dy, rw * w, rh, rot, 0, TAU);
    ctx.fillStyle = land;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = darken(land, 0.35);
    ctx.stroke();
  }
  ctx.restore();
  disc();
  ctx.strokeStyle = darken(sea, 0.45);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  return (x) => cy - Math.sqrt(Math.max(0, R * R - (x - cx) * (x - cx)));
}

function drawPartnerBody(ctx, c, cx, cy, r, massLabel) {
  const tone = mix(c.s1, c.s7, 0.3);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.26, 0, TAU);
  ctx.fillStyle = alpha(lighten(tone, 0.7), 0.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = darken(tone, 0.45);
  ctx.stroke();
  ctx.font = font(c, 800, 15, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkOn(c, tone);
  ctx.fillText(massLabel.split(' ')[0], cx, cy);
  ctx.restore();
}

/** Equal-time strobe dots along a vertical u^2 trajectory from y0 to y0 + shift. */
function drawVerticalStrobe(ctx, c, x, y0, shift, f, tone) {
  if (Math.abs(shift) < 1) return;
  ctx.save();
  // Origin dot
  ctx.beginPath();
  ctx.arc(x, y0, 3.2, 0, TAU);
  ctx.fillStyle = alpha(tone, 0.42);
  ctx.fill();
  for (const tf of STROBE_FRACS) {
    if (f < tf - 0.01) continue;
    const py = y0 + shift * tf * tf;
    ctx.beginPath();
    ctx.arc(x, py, 3.6, 0, TAU);
    ctx.fillStyle = alpha(tone, 0.32 + 0.45 * tf);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = darken(tone, 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

/** Equal-time strobe dots along a horizontal u^2 trajectory on ice. */
function drawHorizontalStrobe(ctx, c, x0, y, shift, f, tone) {
  if (Math.abs(shift) < 1) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x0, y, 3.2, 0, TAU);
  ctx.fillStyle = alpha(tone, 0.45);
  ctx.fill();
  for (const tf of STROBE_FRACS) {
    if (f < tf - 0.01) continue;
    const px = x0 + shift * tf * tf;
    ctx.beginPath();
    ctx.arc(px, y, 4, 0, TAU);
    ctx.fillStyle = alpha(tone, 0.35 + 0.5 * tf);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = darken(tone, 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

/** Compact horizontal bar gauge row (label + value on top, proportional filled bar below). */
function drawMeterBar(ctx, c, x, y, w, ratio, tone, label, valText, opt = {}) {
  const dimmed = opt.dimmed ? 0.35 : 1;
  ctx.save();
  ctx.globalAlpha *= dimmed;
  ctx.textBaseline = 'middle';
  ctx.font = font(c, 800, 15, true);
  ctx.textAlign = 'left';
  ctx.fillStyle = opt.ink ?? c.label;
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = c.label;
  ctx.fillText(valText, x + w, y);

  const by = y + 12;
  const bh = 12;
  rr(ctx, x, by, w, bh, 6);
  ctx.fillStyle = mix(c.bgSurface, c.stroke, 0.28);
  ctx.fill();
  ctx.strokeStyle = alpha(c.stroke, 0.45);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const fillW = ratio > 0 ? Math.max(4, w * clamp01(ratio)) : 2;
  rr(ctx, x, by, fillW, bh, 6);
  ctx.fillStyle = ratio > 0 ? tone : alpha(tone, 0.45);
  ctx.fill();
  ctx.restore();
}

/** Draw subtle skate blades under a SimFigure's feet. */
function drawSkateBlades(ctx, c, x, floorY, scale, tone) {
  ctx.save();
  ctx.strokeStyle = darken(tone, 0.4);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 16 * scale, floorY + 1);
  ctx.lineTo(x + 18 * scale, floorY + 1);
  ctx.stroke();
  ctx.strokeStyle = alpha(lighten(c.s1, 0.6), 0.75);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 14 * scale, floorY + 3);
  ctx.lineTo(x + 16 * scale, floorY + 3);
  ctx.stroke();
  ctx.restore();
}

export class FruitEarthLabScene extends SimScene {
  static MODE = 'lab';
  static IRIS = false;
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive fruit and Earth gravity lab comparing equal 2 N mutual pulls across partner masses from 0.2 kg to the Earth, showing how larger mass shrinks acceleration.';

  static CONTROLS = [
    {
      id: 'partner',
      type: 'segmented',
      label: 'Partner',
      value: '0.2 kg',
      options: ALL_PARTNERS,
    },
    {
      id: 'inspect',
      type: 'segmented',
      label: 'Sensor',
      value: 'Both pulls',
      options: INSPECT_OPTS,
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'A mango hangs from a leafy branch above the curved surface of the Earth, with question marks where the forces and motions will be tested.',
      },
    },
    'observe-mass': {
      beat: STAGE_OBSERVE,
      count: 8,
      params: { partner: '0.2 kg' },
      interactiveControls: ['partner'],
      ariaLabel: {
        en: 'Partner-mass gravity lab starting at 0.2 kg. Test 2 kg, 20 kg, and Earth to compare both forces and both accelerations.',
      },
      observations: {
        partner: {
          '0.2 kg': { en: 'With a 0.2 kg partner, both objects feel 2 N and both accelerate equally at 10 m/s².' },
          '2 kg': { en: 'With a 2 kg partner, both still feel 2 N, but the mango accelerates at 10 m/s² while the 10x heavier partner gets only 1 m/s².' },
          '20 kg': { en: 'With a 20 kg partner, both still feel 2 N, yet the 100x heavier partner gets just 0.1 m/s² and barely budges.' },
          'Earth': { en: 'With the Earth, both still feel an equal 2 N pull — the mango falls at 10 m/s² while Earth’s huge mass makes its acceleration too tiny to see.' },
        },
      },
    },
    'pair-locked': {
      beat: STAGE_LOCKED,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Locked fruit-and-Earth view showing equal 2 N pulls on both objects: the light mango accelerates at 10 m/s² downward while the massive Earth has an unnoticeable upward acceleration.',
      },
    },
    'observe-equal-pull-coach': {
      beat: STAGE_EQUAL_PULL_COACH,
      count: 8,
      params: { partner: '0.2 kg' },
      interactiveControls: ['partner'],
      ariaLabel: {
        en: 'Force-meter check starting at 0.2 kg. Switch to Earth to see whether a heavier partner ever makes the two pulls unequal.',
      },
      observations: {
        partner: {
          '0.2 kg': { en: 'At 0.2 kg, pull on mango is 2 N and pull on partner is 2 N — difference is 0 N.' },
          '2 kg': { en: 'At 2 kg, pull on mango is still 2 N and pull on partner is still 2 N — difference is 0 N.' },
          '20 kg': { en: 'At 20 kg, pull on mango is still 2 N and pull on partner is still 2 N — difference is 0 N.' },
          'Earth': { en: 'Even for the huge Earth, pull on mango is 2 N and pull on Earth is 2 N — heavier mass never makes the force bigger.' },
        },
      },
    },
    'observe-mutual-pull-coach': {
      beat: STAGE_MUTUAL_PULL_COACH,
      count: 8,
      params: { inspect: 'Both pulls' },
      interactiveControls: ['inspect'],
      ariaLabel: {
        en: 'Force-sensor isolation view of the mango and Earth starting on Both pulls. Switch to On Earth to inspect the 2 N upward pull exerted by the fruit.',
      },
      observations: {
        inspect: {
          'Both pulls': { en: 'Both sensors read 2 N: Earth pulls the mango down with 2 N, and the mango pulls the Earth up with 2 N.' },
          'On mango': { en: 'Sensor on the mango reads 2 N downward from the Earth, giving the light 0.2 kg mango a visible 10 m/s² acceleration.' },
          'On Earth': { en: 'Sensor on the Earth reads 2 N upward from the mango — the fruit really pulls on the Earth, even though Earth’s huge mass hides the motion!' },
        },
      },
    },
    'observe-mass-accel-coach': {
      beat: STAGE_MASS_ACCEL_COACH,
      count: 8,
      params: { partner: '0.2 kg' },
      interactiveControls: ['partner'],
      ariaLabel: {
        en: 'Mass-and-acceleration lab starting at 0.2 kg. Switch to 20 kg to see how the same 2 N force produces very different accelerations.',
      },
      observations: {
        partner: {
          '0.2 kg': { en: 'Equal 0.2 kg masses under 2 N each get the same 10 m/s² acceleration.' },
          '2 kg': { en: 'A 2 kg partner under the same 2 N gets 1 m/s² — 10 times smaller than the mango’s 10 m/s².' },
          '20 kg': { en: 'A 20 kg partner under the same 2 N gets only 0.1 m/s² while the mango still gets 10 m/s² — equal force does not mean equal acceleration!' },
          'Earth': { en: 'With the Earth under the same 2 N, the mango gets 10 m/s² while Earth’s acceleration is too tiny to notice.' },
        },
      },
    },
    'transfer-skaters': {
      beat: STAGE_TRANSFER,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: an 80 kg adult skater on the left and a 20 kg child skater on the right push off each other on smooth ice with a 40 N force and recoil apart at a 1 to 4 ratio.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary: interacting objects always feel equal and opposite forces, while each object’s acceleration depends on its own mass, shown side by side for mango-Earth and two ice skaters.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._partner = '0.2 kg';
    this._inspect = 'Both pulls';
    this._hitRects = [];
    this._replayRect = null;
  }

  _stageDur(stage) {
    return (stage === STAGE_TRANSFER || stage === STAGE_SUMMARY) ? SKATER_RUN_S : RUN_S;
  }

  enter(stage) {
    this._hitRects = [];
    this._replayRect = null;
    this._partner = '0.2 kg';
    this._inspect = 'Both pulls';
    if (stage === STAGE_PREDICT || reducedMotion()) {
      this._k.age = this._stageDur(stage);
    } else {
      this._k.age = 0;
    }
  }

  isControlHidden(id) {
    if (id === 'partner') {
      return this.stage !== STAGE_OBSERVE && this.stage !== STAGE_EQUAL_PULL_COACH && this.stage !== STAGE_MASS_ACCEL_COACH;
    }
    if (id === 'inspect') {
      return this.stage !== STAGE_MUTUAL_PULL_COACH;
    }
    return false;
  }

  getControlValue(id) {
    if (id === 'partner') return this._partner;
    if (id === 'inspect') return this._inspect;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'partner' && Object.prototype.hasOwnProperty.call(PARTNER_SPECS, val)) {
      this._partner = val;
      this._k.age = (this._applyingEpisodeState || reducedMotion()) ? RUN_S : 0;
      if (!this._applyingEpisodeState && (val === 'Earth' || val === '20 kg')) {
        this.celebrate(250, 175, 10, { quiet: true });
      }
      if (!this._applyingEpisodeState && !reducedMotion()) this.animateFor(RUN_S * 1000 + 180);
    } else if (id === 'inspect' && INSPECT_OPTS.includes(val)) {
      this._inspect = val;
      this._k.age = (this._applyingEpisodeState || reducedMotion()) ? RUN_S : 0;
      if (!this._applyingEpisodeState && val === 'On Earth') {
        this.celebrate(220, 232, 10, { quiet: true });
      }
      if (!this._applyingEpisodeState && !reducedMotion()) this.animateFor(850);
    }
  }

  busy() {
    if (reducedMotion() || this.stage === STAGE_PREDICT) return false;
    return this.age < this._stageDur(this.stage) + 0.1;
  }

  pointerDown(p) {
    if (this._replayRect) {
      const r = this._replayRect;
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        if (!reducedMotion()) {
          this._k.age = 0;
          this.animateFor(this._stageDur(this.stage) * 1000 + 180);
        }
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
    else if (this.stage === STAGE_OBSERVE) this._drawMassLab(ctx, c, null, ALL_PARTNERS);
    else if (this.stage === STAGE_LOCKED) this._drawLocked(ctx, c);
    else if (this.stage === STAGE_EQUAL_PULL_COACH) this._drawMassLab(ctx, c, 'Test Earth', ALL_PARTNERS);
    else if (this.stage === STAGE_MUTUAL_PULL_COACH) this._drawMutualCoach(ctx, c);
    else if (this.stage === STAGE_MASS_ACCEL_COACH) this._drawMassLab(ctx, c, 'Test 20 kg', COACH_PARTNERS);
    else if (this.stage === STAGE_TRANSFER) this._drawTransfer(ctx, c);
    else this._drawSummary(ctx, c);
  }

  _drawReplayButton(ctx, c, x, y) {
    const box = pill(ctx, c, 'Replay', x, y, {
      align: 'right',
      variant: 'outline',
      bg: c.bgSurface,
      tone: c.stroke,
      size: 15,
    });
    this._replayRect = { x: box.x0, y: box.y0, w: box.w, h: box.h };
  }

  _drawPredict(ctx, c) {
    drawSheet(ctx, c, { x: 14, y: 12, w: 652, h: 316 }, { r: 14 });
    const surf = drawEarthArc(ctx, c, 16, 664, 246, 326);
    const stem = drawBranch(ctx, c, 20, 380, 62);
    const fx = stem.x;
    const fy = stem.y + 44;

    ctx.save();
    ctx.strokeStyle = darken(woodOf(c), 0.25);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(stem.x, stem.y);
    ctx.lineTo(fx, fy - 22);
    ctx.stroke();

    // Dashed drop-path preview (no spoiler arrows)
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = alpha(c.labelMuted, 0.5);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 26);
    ctx.lineTo(fx, surf(fx) - 8);
    ctx.stroke();
    ctx.restore();

    drawMango(ctx, c, fx, fy, 22);

    pill(ctx, c, 'Mango drops toward Earth — why does only the fruit seem to move?', 340, 32, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    drawTag(ctx, c, 'Mango (0.2 kg)', fx + 92, fy, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Forces & motion: ?', fx + 150, (fy + surf(fx)) / 2, { size: 16, col: c.labelMuted, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Earth (huge mass)', 510, 286, { size: 16, col: c.s1ink, prefer: [[0, 0]] });
  }

  _drawMassLab(ctx, c, coachHint, chipOpts) {
    const spec = PARTNER_SPECS[this._partner] || PARTNER_SPECS['0.2 kg'];
    const f = reducedMotion() ? 1 : clamp01(this.age / RUN_S);
    const d = f * f; // real constant-acceleration displacement: x = 1/2 a t^2

    // Top interactive controls + Replay
    if (this._guard('partner')) {
      this._drawCanvasChips(ctx, c, 'partner', chipOpts, this._partner, 276, 23);
    }
    this._drawReplayButton(ctx, c, 664, 23);

    // Main left physics apparatus (~68% of width)
    const stageR = { x: 14, y: 48, w: 454, h: 280 };
    drawSheet(ctx, c, stageR, { r: 14 });

    const cx = stageR.x + 226;
    const mangoStartY = stageR.y + 38;
    const mangoY = mangoStartY + MANGO_FALL_PX * d;

    // Mango start dashed marker
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = alpha(c.s2ink ?? c.labelMuted, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 56, mangoStartY);
    ctx.lineTo(cx + 56, mangoStartY);
    ctx.stroke();
    ctx.restore();

    // Mango u^2 strobe dots
    drawVerticalStrobe(ctx, c, cx - 28, mangoStartY, MANGO_FALL_PX, f, c.s2);

    if (spec.kind === 'earth') {
      const surf = drawEarthArc(ctx, c, stageR.x + 2, stageR.x + stageR.w - 2, stageR.y + 212, stageR.y + stageR.h - 2);
      const ey = surf(cx) + 4;
      drawMango(ctx, c, cx, mangoY, 19);
      drawForce(ctx, c, cx + 22, mangoY + 6, { length: 48, angle: Math.PI / 2, label: '', fit: false });
      drawForce(ctx, c, cx - 32, ey, { length: 48, angle: -Math.PI / 2, label: '', fit: false });
      drawTag(ctx, c, '2 N down', cx + 80, mangoY + 30, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
      drawTag(ctx, c, '2 N up', cx - 82, ey - 28, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
      drawTag(ctx, c, 'Mango (0.2 kg)', stageR.x + 76, mangoStartY, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
      drawTag(ctx, c, 'Earth', cx + 112, stageR.y + 248, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    } else {
      const partnerStartY = stageR.y + 230;
      const partnerY = partnerStartY - spec.partnerShift * d;

      // Partner start dashed marker
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = alpha(c.s1ink ?? c.labelMuted, 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 56, partnerStartY);
      ctx.lineTo(cx + 56, partnerStartY);
      ctx.stroke();
      ctx.restore();

      // Partner u^2 strobe dots
      drawVerticalStrobe(ctx, c, cx + 32, partnerStartY, -spec.partnerShift, f, c.s1);

      drawMango(ctx, c, cx, mangoY, 18);
      drawPartnerBody(ctx, c, cx, partnerY, spec.radius, spec.massLabel);
      drawForce(ctx, c, cx + 26, mangoY + 6, { length: 44, angle: Math.PI / 2, label: '', fit: false });
      drawForce(ctx, c, cx - 26, partnerY - 6, { length: 44, angle: -Math.PI / 2, label: '', fit: false });
      drawTag(ctx, c, '2 N', cx + 60, mangoY + 28, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
      drawTag(ctx, c, '2 N', cx - 60, partnerY - 28, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
      drawTag(ctx, c, 'Mango (0.2 kg)', stageR.x + 76, mangoStartY, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
      drawTag(ctx, c, `Partner (${spec.massLabel})`, stageR.x + 82, partnerStartY, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    }

    if (coachHint) {
      pill(ctx, c, coachHint, stageR.x + stageR.w - 12, stageR.y + 24, {
        align: 'right', variant: 'tint', tone: c.accent, size: 15,
      });
    }

    // Compact right visual gauge strip (no prose walls!)
    const meterR = { x: 478, y: 48, w: 188, h: 280 };
    drawSheet(ctx, c, meterR, { r: 14 });
    const mx = meterR.x + 14;
    const mw = meterR.w - 28;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = font(c, 900, 15, true);
    ctx.fillStyle = c.label;
    ctx.fillText('Forces (equal)', mx, meterR.y + 24);
    ctx.restore();

    drawMeterBar(ctx, c, mx, meterR.y + 52, mw, 1.0, c.s2, 'Mango', '2 N \u2193', { ink: c.s2ink });
    drawMeterBar(ctx, c, mx, meterR.y + 92, mw, 1.0, c.s1, spec.kind === 'earth' ? 'Earth' : 'Partner', '2 N \u2191', { ink: c.s1ink });

    // Divider
    ctx.save();
    ctx.strokeStyle = alpha(c.stroke, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx, meterR.y + 136);
    ctx.lineTo(mx + mw, meterR.y + 136);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = font(c, 900, 15, true);
    ctx.fillStyle = c.label;
    ctx.fillText('Accel (a = F/m)', mx, meterR.y + 160);
    ctx.restore();

    drawMeterBar(ctx, c, mx, meterR.y + 188, mw, 1.0, c.s2, 'Mango', '10 m/s\u00B2', { ink: c.s2ink });
    drawMeterBar(ctx, c, mx, meterR.y + 230, mw, spec.accelRatio, c.s1, spec.kind === 'earth' ? 'Earth' : 'Partner', spec.accelLabel, { ink: c.s1ink });
  }

  _drawLocked(ctx, c) {
    const f = reducedMotion() ? 1 : clamp01(this.age / RUN_S);
    const d = f * f;

    drawSheet(ctx, c, { x: 14, y: 12, w: 652, h: 316 }, { r: 14 });
    const surf = drawEarthArc(ctx, c, 16, 664, 244, 326);
    const stem = drawBranch(ctx, c, 18, 286, 56);
    const fx = stem.x + 28;
    const y0 = stem.y + 30;
    const fy = y0 + MANGO_FALL_PX * d;

    // Broken stem stub
    ctx.save();
    ctx.strokeStyle = darken(woodOf(c), 0.25);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(stem.x, stem.y);
    ctx.lineTo(stem.x + 8, stem.y + 10);
    ctx.stroke();
    ctx.restore();

    drawVerticalStrobe(ctx, c, fx - 26, y0, MANGO_FALL_PX, f, c.s2);
    drawMango(ctx, c, fx, fy, 20);

    const ey = surf(fx - 34) + 4;
    drawForce(ctx, c, fx + 20, fy + 8, { length: 52, angle: Math.PI / 2, label: '', fit: false });
    drawForce(ctx, c, fx - 34, ey, { length: 52, angle: -Math.PI / 2, label: '', fit: false });
    drawTag(ctx, c, '2 N down', fx + 82, fy + 34, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
    drawTag(ctx, c, '2 N up', fx - 88, ey - 28, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Earth', fx - 120, 290, { size: 15, col: c.s1ink, prefer: [[0, 0]] });

    pill(ctx, c, 'Equal 2 N pulls — mass sets acceleration', 228, 32, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayButton(ctx, c, 654, 32);

    // Compact right visual gauges (forces equal, accelerations vastly different)
    const card = { x: 432, y: 58, w: 220, h: 178 };
    drawSheet(ctx, c, card, { r: 12 });
    const gx = card.x + 14;
    const gw = card.w - 28;
    drawMeterBar(ctx, c, gx, card.y + 22, gw, 1.0, c.s2, 'Force (mango)', '2 N', { ink: c.s2ink });
    drawMeterBar(ctx, c, gx, card.y + 62, gw, 1.0, c.s1, 'Force (Earth)', '2 N', { ink: c.s1ink });
    drawMeterBar(ctx, c, gx, card.y + 108, gw, 1.0, c.s2, 'Accel (mango)', '10 m/s\u00B2', { ink: c.s2ink });
    drawMeterBar(ctx, c, gx, card.y + 148, gw, 0, c.s1, 'Accel (Earth)', '~ 0', { ink: c.s1ink });
  }

  _drawMutualCoach(ctx, c) {
    const f = reducedMotion() ? 1 : clamp01(this.age / 0.75);
    const pulse = ease(this.age, 0, 0.45);
    const showMango = this._inspect !== 'On Earth';
    const showEarth = this._inspect !== 'On mango';

    if (this._guard('inspect')) {
      this._drawCanvasChips(ctx, c, 'inspect', INSPECT_OPTS, this._inspect, 290, 23);
    }
    this._drawReplayButton(ctx, c, 664, 23);

    drawSheet(ctx, c, { x: 14, y: 48, w: 652, h: 280 }, { r: 14 });
    ctx.save();
    ctx.globalAlpha = showEarth ? 1 : 0.35;
    const surf = drawEarthArc(ctx, c, 16, 664, 248, 326);
    ctx.restore();

    const fx = 216;
    const y0 = 96;
    const fy = y0 + 28 * f * f;
    ctx.save();
    ctx.globalAlpha = showMango ? 1 : 0.35;
    drawMango(ctx, c, fx, fy, 21);
    ctx.restore();

    const ey = surf(fx - 34) + 4;
    if (showMango) {
      drawForce(ctx, c, fx + 18, fy + 10, { length: 52 * (0.4 + 0.6 * pulse), angle: Math.PI / 2, label: '', fit: false });
      drawTag(ctx, c, 'Earth pulls mango: 2 N', fx + 114, fy + 38, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
    }
    if (showEarth) {
      // Glowing sensor ring on Earth surface when inspecting On Earth
      if (this._inspect === 'On Earth') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(fx - 34, ey, 14 + 8 * pulse, 0, TAU);
        ctx.strokeStyle = alpha(c.s1, 0.75 * (1 - 0.3 * pulse));
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      drawForce(ctx, c, fx - 34, ey, { length: 52 * (0.4 + 0.6 * pulse), angle: -Math.PI / 2, label: '', fit: false });
      drawTag(ctx, c, 'Mango pulls Earth: 2 N', fx - 110, ey - 32, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    }

    // Right visual dual force-sensor gauge card (replaces old prose block)
    const card = { x: 424, y: 68, w: 224, h: 162 };
    drawSheet(ctx, c, card, { r: 12 });
    const gx = card.x + 14;
    const gw = card.w - 28;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = font(c, 900, 15, true);
    ctx.fillStyle = c.label;
    ctx.fillText('Live Force Sensors', gx, card.y + 24);
    ctx.restore();

    drawMeterBar(ctx, c, gx, card.y + 58, gw, 1.0, c.s2, 'On mango', '2 N \u2193', { ink: c.s2ink, dimmed: !showMango });
    drawMeterBar(ctx, c, gx, card.y + 104, gw, 1.0, c.s1, 'On Earth', '2 N \u2191', { ink: c.s1ink, dimmed: !showEarth });

    pill(ctx, c, this._inspect === 'On Earth' ? 'Earth feels 2 N up!' : 'Tap On Earth', card.x + card.w / 2, card.y + 142, {
      variant: 'tint', tone: this._inspect === 'On Earth' ? c.good : c.accent, size: 15,
    });
  }

  _drawTransfer(ctx, c) {
    const t = reducedMotion() ? 1 : clamp01(this.age / SKATER_RUN_S);
    const pushPhase = t < 0.25;
    const u = clamp01((t - 0.25) / 0.75);
    const d = u * u; // constant-acceleration recoil

    drawSheet(ctx, c, { x: 14, y: 12, w: 652, h: 316 }, { r: 14 });

    // Smooth ice rink floor
    const iceY = 262;
    const iceCol = mix(c.bgSurface, c.s1, 0.14);
    ctx.save();
    ctx.fillStyle = iceCol;
    ctx.fillRect(16, iceY, 648, 64);
    // Subtle ice sheen streaks
    ctx.strokeStyle = alpha(lighten(c.s1, 0.55), 0.35);
    ctx.lineWidth = 2;
    for (const [sx, sy, len] of [[60, 276, 84], [240, 286, 110], [450, 274, 96], [540, 294, 70]]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy);
      ctx.stroke();
    }
    ctx.strokeStyle = alpha(c.s1, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, iceY);
    ctx.lineTo(664, iceY);
    ctx.stroke();

    // Dashed push-off centre line
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = alpha(c.labelMuted, 0.5);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(340, 74);
    ctx.lineTo(340, iceY + 14);
    ctx.stroke();
    ctx.restore();

    // Exact 1 : 4 recoil displacements (80 kg adult vs 20 kg child)
    const adultStartX = 296;
    const childStartX = 380;
    const adultShift = -44;
    const childShift = 176; // 4 x 44 = 176 px!
    const adultX = adultStartX + adultShift * d;
    const childX = childStartX + childShift * d;

    // Equal-time strobe dots on the ice surface
    drawHorizontalStrobe(ctx, c, adultStartX, iceY + 10, adultShift, u, c.s1);
    drawHorizontalStrobe(ctx, c, childStartX, iceY + 10, childShift, u, c.s2);

    // SimFigure Adult (80 kg, left, facing right) and Child (20 kg, right, facing left)
    const adultLook = figureLook(c, {
      skin: 2, hair: 0, hairStyle: 'short', top: 's1', bottom: 's1', shoeStyle: 'sneaker',
      mood: pushPhase ? 'effort' : 'smile',
    });
    const childLook = figureLook(c, {
      skin: 1, hair: 1, hairStyle: 'bob', top: 's2', bottom: 's2', shoeStyle: 'sneaker',
      mood: pushPhase ? 'effort' : 'happy',
    });

    const adultPose = pushPhase
      ? { name: 'push', effort: 0.85 }
      : { name: 'relax', lean: -0.06 };
    const childPose = pushPhase
      ? { name: 'push', effort: 0.85 }
      : { name: 'relax', lean: -0.1 };

    drawSkateBlades(ctx, c, adultX, iceY, 1.0, c.s1);
    drawSkateBlades(ctx, c, childX, iceY, 0.78, c.s2);

    drawFigure(ctx, c, {
      x: adultX, y: iceY, height: 122, facing: 1, build: 'adult', pose: adultPose,
      hands: pushPhase ? [{ x: 336, y: iceY - 68 }, { x: 336, y: iceY - 64 }] : null,
    }, adultLook);

    drawFigure(ctx, c, {
      x: childX, y: iceY, height: 86, facing: -1, build: 'kid', pose: childPose,
      hands: pushPhase ? [{ x: 344, y: iceY - 56 }, { x: 344, y: iceY - 52 }] : null,
    }, childLook);

    // Equal 40 N push arrows (attached near each skater, always equal length!)
    const arrowAlpha = pushPhase ? 1 : 0.82;
    drawForce(ctx, c, adultX - 8, iceY - 76, { length: 54, angle: Math.PI, label: '', alpha: arrowAlpha, fit: false });
    drawForce(ctx, c, childX + 8, iceY - 58, { length: 54, angle: 0, label: '', alpha: arrowAlpha, fit: false });
    drawTag(ctx, c, '40 N', adultX - 42, iceY - 98, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, '40 N', childX + 42, iceY - 80, { size: 15, col: c.s2ink, prefer: [[0, 0]] });

    // Mass labels above heads
    drawTag(ctx, c, 'Adult (80 kg)', adultX, iceY - 138, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Child (20 kg)', childX, iceY - 106, { size: 15, col: c.s2ink, prefer: [[0, 0]] });

    pill(ctx, c, 'Smooth ice: 40 N push-off between 80 kg adult and 20 kg child', 266, 32, {
      variant: 'tint', tone: c.accent, size: 15,
    });
    this._drawReplayButton(ctx, c, 654, 32);

    drawTag(ctx, c, 'Equal-time strobe dots on frictionless ice', 340, 298, { size: 15, col: c.labelMuted, prefer: [[0, 0]] });
  }

  _drawSummary(ctx, c) {
    const t = reducedMotion() ? 1 : clamp01(this.age / SKATER_RUN_S);
    const f = clamp01(t / 0.85);
    const d = f * f;

    // Header + Replay
    pill(ctx, c, 'Equal Forces, Mass Sets Acceleration', 260, 24, {
      variant: 'tint', tone: c.accent, size: 16,
    });
    this._drawReplayButton(ctx, c, 664, 24);

    // LEFT PANEL: Mango + Earth live drop
    const leftR = { x: 14, y: 48, w: 318, h: 280 };
    drawSheet(ctx, c, leftR, { r: 14 });
    const surf = drawEarthArc(ctx, c, leftR.x + 2, leftR.x + leftR.w - 2, leftR.y + 208, leftR.y + leftR.h - 2);
    const fx = leftR.x + 104;
    const y0 = leftR.y + 60;
    const fy = y0 + 50 * d;

    drawVerticalStrobe(ctx, c, fx + 24, y0, 50, f, c.s2);
    drawMango(ctx, c, fx, fy, 17);
    const ey = surf(fx - 18) + 4;
    drawForce(ctx, c, fx + 14, fy + 6, { length: 42, angle: Math.PI / 2, label: '', fit: false });
    drawForce(ctx, c, fx - 18, ey, { length: 42, angle: -Math.PI / 2, label: '', fit: false });
    drawTag(ctx, c, '2 N \u2193', fx - 48, fy + 20, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
    drawTag(ctx, c, '2 N \u2191', fx - 62, ey - 24, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, 'Earth', leftR.x + 240, leftR.y + 248, { size: 15, col: c.s1ink, prefer: [[0, 0]] });

    // Mini accel comparison on top-right of left panel
    drawMeterBar(ctx, c, leftR.x + 178, leftR.y + 62, 126, 1.0, c.s2, 'Mango', '10 m/s\u00B2', { ink: c.s2ink });
    drawMeterBar(ctx, c, leftR.x + 178, leftR.y + 108, 126, 0, c.s1, 'Earth', '~ 0', { ink: c.s1ink });
    drawTag(ctx, c, 'Mango & Earth (2 N = 2 N)', leftR.x + leftR.w / 2, leftR.y + 22, { size: 15, col: c.label, prefer: [[0, 0]] });

    // RIGHT PANEL: Adult & Child Skaters 1:4 recoil
    const rightR = { x: 348, y: 48, w: 318, h: 280 };
    drawSheet(ctx, c, rightR, { r: 14 });
    const iceY = rightR.y + 214;
    ctx.save();
    ctx.fillStyle = mix(c.bgSurface, c.s1, 0.14);
    ctx.fillRect(rightR.x + 2, iceY, rightR.w - 4, rightR.h - 216);
    ctx.strokeStyle = alpha(c.s1, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rightR.x + 2, iceY);
    ctx.lineTo(rightR.x + rightR.w - 2, iceY);
    ctx.stroke();

    const midX = rightR.x + 132;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = alpha(c.labelMuted, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(midX, rightR.y + 54);
    ctx.lineTo(midX, iceY + 12);
    ctx.stroke();
    ctx.restore();

    const u = clamp01((t - 0.14) / 0.86);
    const sd = u * u;
    const ax0 = midX - 28;
    const cx0 = midX + 26;
    const ax = ax0 - 28 * sd;
    const cx = cx0 + 112 * sd; // exact 1 : 4 ratio

    drawHorizontalStrobe(ctx, c, ax0, iceY + 10, -28, u, c.s1);
    drawHorizontalStrobe(ctx, c, cx0, iceY + 10, 112, u, c.s2);

    const adultLook = figureLook(c, { skin: 2, hair: 0, hairStyle: 'short', top: 's1', bottom: 's1', mood: 'smile' });
    const childLook = figureLook(c, { skin: 1, hair: 1, hairStyle: 'bob', top: 's2', bottom: 's2', mood: 'happy' });
    drawFigure(ctx, c, { x: ax, y: iceY, height: 96, facing: 1, build: 'adult', pose: u < 0.05 ? 'push' : 'relax' }, adultLook);
    drawFigure(ctx, c, { x: cx, y: iceY, height: 68, facing: -1, build: 'kid', pose: u < 0.05 ? 'push' : 'relax' }, childLook);

    drawForce(ctx, c, ax - 4, iceY - 56, { length: 36, angle: Math.PI, label: '', fit: false });
    drawForce(ctx, c, cx + 4, iceY - 42, { length: 36, angle: 0, label: '', fit: false });

    drawTag(ctx, c, 'Skaters (40 N = 40 N)', rightR.x + rightR.w / 2, rightR.y + 22, { size: 15, col: c.label, prefer: [[0, 0]] });
    drawTag(ctx, c, '80 kg: 1x', rightR.x + 76, iceY + 38, { size: 15, col: c.s1ink, prefer: [[0, 0]] });
    drawTag(ctx, c, '20 kg: 4x accel', rightR.x + 226, iceY + 38, { size: 15, col: c.s2ink, prefer: [[0, 0]] });
  }

  _drawCanvasChips(ctx, c, controlId, options, activeVal, cx, y) {
    const gap = 6;
    const sz = 15;
    const items = options.map((val) => {
      ctx.save();
      ctx.font = font(c, 800, sz, false);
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
        size: sz,
      });
      this._hitRects.push({ control: controlId, value: it.val, x: box.x0, y: box.y0, w: box.w, h: box.h });
      x += it.w + gap;
    }
  }
}
