/**
 * MarbleRingLabScene - interactive companion simulation for L08 Socratic episode
 * "Lift the Ring" (`socratic-episode@1`).
 * Compact 680x340 landscape canvas (H/W = 0.500) matching MarbleRingScene & TangentVelocityScene art kit.
 *
 * Stages (0..7):
 *   0 predict           top view of smooth table + tape ring + marble spinning clockwise; zero path spoilers
 *   1 observe-lift      interactive ring release ('Ring on table' -> 'Ring lifted'); equal-time dots along tangent
 *   2 release-locked    live animated ring-lift replay with equal-spacing strobe dots and compact callout badges
 *   3 observe-curve     interactive coach comparing 'Curved' vs 'Actual' path (curved impetus refutation)
 *   4 observe-outward   interactive coach comparing 'Outward' vs 'Actual' path (90 deg radial refutation)
 *   5 observe-turning   animated velocity-direction explorer ('Top' -> 'Right' orbit -> 'Tail-to-tail' slide)
 *   6 transfer-stone    unspoiled setup: anticlockwise stone whirled on string at bottom (4 m/s), no path shown
 *   7 summary           live split visual replay: circular turning (accelerated) beside stone-snap tangent release
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, clamp01, darken, drawBackdrop, font, inOutSine, lighten, mix, pill, popAt, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawMotionArrow } from 'simulations/base/kit/SimTrack.js';
import { drawBall } from 'simulations/base/kit/SimApparatus.js';
import { figureLook } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';

const TAU = Math.PI * 2;
const TABLE = { x: 14, y: 10, w: 652, h: 300, edge: 20 };
const OX = 182, OY = 162, RIN = 84, RO = 110, MR = 12, RP = RIN - MR - 2;
const TH_R = -Math.PI / 4;
const DIR = { x: Math.cos(TH_R + Math.PI / 2), y: Math.sin(TH_R + Math.PI / 2) };
const RAD = { x: Math.cos(TH_R), y: Math.sin(TH_R) };
const PR = { x: OX + RP * Math.cos(TH_R), y: OY + RP * Math.sin(TH_R) };
const LINE = 172;
const RUN_S = 1.6;
const RELEASE_LEAD = 0.72;
const RELEASE_LINE = 1.15;
const SUMMARY_S = 2.2;
const HAND_TH = -Math.PI * 0.64;

const STAGE_PREDICT = 0;
const STAGE_OBSERVE = 1;
const STAGE_RELEASE_LOCKED = 2;
const STAGE_CURVE_COACH = 3;
const STAGE_OUTWARD_COACH = 4;
const STAGE_TURNING_COACH = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_PREDICT),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_RELEASE_LOCKED),
  ONE(STAGE_CURVE_COACH),
  ONE(STAGE_OUTWARD_COACH),
  ONE(STAGE_TURNING_COACH),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

const onCircle = (th, r = RP, cx = OX, cy = OY) => ({ x: cx + r * Math.cos(th), y: cy + r * Math.sin(th) });

export class MarbleRingLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 340;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Top view of a smooth wooden table with a tape ring and a glass marble spinning inside it. Lifting the ring removes the inward push so the marble travels straight along the tangent at constant speed.';

  static CONTROLS = [
    {
      id: 'ring',
      type: 'segmented',
      label: 'Tape ring',
      value: 'Ring on table',
      options: ['Ring on table', 'Ring lifted'],
    },
    {
      id: 'compare',
      type: 'segmented',
      label: 'Path',
      value: 'Curved',
      options: ['Curved', 'Outward', 'Actual'],
    },
    {
      id: 'point',
      type: 'segmented',
      label: 'Point',
      value: 'Top',
      options: ['Top', 'Right', 'Tail-to-tail'],
    },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: STAGE_PREDICT,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Top view of a smooth table with a tape ring on it. A glass marble spins clockwise inside the ring at a steady speed while two fingers rest on the rim. No release path is shown yet.',
      },
    },
    'observe-lift': {
      beat: STAGE_OBSERVE,
      count: 8,
      params: { ring: 'Ring on table' },
      interactiveControls: ['ring'],
      ariaLabel: {
        en: 'The marble runs steadily inside the tape ring on the table. Tap the ring or choose Ring lifted to lift the ring away and observe the marble path.',
      },
      observations: {
        ring: {
          'Ring on table': { en: 'Ring on table: the inner wall pushes the marble inward so it keeps turning round the circle.' },
          'Ring lifted': { en: 'Ring lifted: as soon as the ring leaves the table, the marble rolls off in a straight line along the tangent with equally spaced dots.' },
        },
      },
    },
    'release-locked': {
      beat: STAGE_RELEASE_LOCKED,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Lifted ring view: the old circle remains as a dashed arc while the marble travels straight along the tangent line with equally spaced strobe dots.',
      },
    },
    'observe-curve-coach': {
      beat: STAGE_CURVE_COACH,
      count: 8,
      params: { compare: 'Curved' },
      interactiveControls: ['compare'],
      ariaLabel: {
        en: 'Comparison lab testing Curved guess against Actual path after lifting the ring. Switch to Actual to compare the dots.',
      },
      observations: {
        compare: {
          Curved: { en: 'Curved guess expects the marble to keep bending round the old circle even after the wall is gone.' },
          Outward: { en: 'Outward guess points straight out from the centre, 90 degrees away from the forward tangent.' },
          Actual: { en: 'Actual path: with no ring touching it, nothing bends the marble — its equal-time dots form a straight line along the tangent.' },
        },
      },
    },
    'observe-outward-coach': {
      beat: STAGE_OUTWARD_COACH,
      count: 8,
      params: { compare: 'Outward' },
      interactiveControls: ['compare'],
      ariaLabel: {
        en: 'Comparison lab testing Outward guess along the radius against Actual tangent path. Switch to Actual to inspect the 90-degree angle.',
      },
      observations: {
        compare: {
          Curved: { en: 'Curved guess bends along the old circle rather than going straight.' },
          Outward: { en: 'Outward guess shoots straight away from the centre O — perpendicular to the marble motion!' },
          Actual: { en: 'Actual path: the marble leaves straight ahead along the tangent, 90 degrees from the outward radial line.' },
        },
      },
    },
    'observe-turning-coach': {
      beat: STAGE_TURNING_COACH,
      count: 8,
      params: { point: 'Top' },
      interactiveControls: ['point'],
      ariaLabel: {
        en: 'Velocity-direction explorer starting at Top (12 o clock). Check Right (3 o clock) and Tail-to-tail to compare two velocity arrows at equal speed.',
      },
      observations: {
        point: {
          Top: { en: "At Top (12 o'clock), velocity v points straight right along the top tangent." },
          Right: { en: "At Right (3 o'clock), speed is unchanged, yet velocity v now points straight down along the right tangent." },
          'Tail-to-tail': { en: 'Placed tail-to-tail, both v arrows have equal length (same speed) but point 90 degrees apart — velocity changed, so the motion is accelerated!' },
        },
      },
    },
    'transfer-stone': {
      beat: STAGE_TRANSFER,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Transfer scene: a stone on a string is whirled anticlockwise in a horizontal circle at a steady 4 m/s, approaching the bottom of the circle.',
      },
    },
    summary: {
      beat: STAGE_SUMMARY,
      count: 8,
      interactiveControls: [],
      ariaLabel: {
        en: 'Summary: in circular motion, direction changes every instant so the object accelerates; when released, it moves straight along the tangent.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._ring = 'Ring on table';
    this._compare = 'Curved';
    this._point = 'Top';
    this._hitRects = [];
    this._replayRect = null;
  }

  _stageDur(stage) {
    if (reducedMotion()) return 0;
    if (stage === STAGE_PREDICT) return 2.4;
    if (stage === STAGE_RELEASE_LOCKED) return RELEASE_LEAD + RELEASE_LINE + 0.25;
    if (stage === STAGE_SUMMARY) return SUMMARY_S;
    if (stage === STAGE_TURNING_COACH) return 1.85;
    return RUN_S;
  }

  enter(stage) {
    this._hitRects = [];
    this._replayRect = null;
    if (stage === STAGE_OBSERVE) this._ring = 'Ring on table';
    else if (stage === STAGE_CURVE_COACH) this._compare = 'Curved';
    else if (stage === STAGE_OUTWARD_COACH) this._compare = 'Outward';
    else if (stage === STAGE_TURNING_COACH) this._point = 'Top';
    const ms = this._stageDur(stage) * 1000;
    if (ms > 0) this.animateFor(ms + 300);
  }

  isControlHidden(id) {
    if (id === 'ring') return this.stage !== STAGE_OBSERVE;
    if (id === 'compare') return this.stage !== STAGE_CURVE_COACH && this.stage !== STAGE_OUTWARD_COACH;
    if (id === 'point') return this.stage !== STAGE_TURNING_COACH;
    return false;
  }

  getControlValue(id) {
    if (id === 'ring') return this._ring;
    if (id === 'compare') return this._compare;
    if (id === 'point') return this._point;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    const val = String(v ?? '');
    if (id === 'ring' && (val === 'Ring on table' || val === 'Ring lifted')) {
      this._ring = val;
      this._k.age = 0;
      if (val === 'Ring lifted') this.celebrate(PR.x, PR.y, 12, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'compare' && ['Curved', 'Outward', 'Actual'].includes(val)) {
      this._compare = val;
      this._k.age = 0;
      if (val === 'Actual') this.celebrate(PR.x + DIR.x * 110, PR.y + DIR.y * 110, 12, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : RUN_S * 1000 + 300);
    } else if (id === 'point' && ['Top', 'Right', 'Tail-to-tail'].includes(val)) {
      this._point = val;
      this._k.age = 0;
      if (val === 'Tail-to-tail') this.celebrate(490, 180, 12, { quiet: true });
      this.animateFor(reducedMotion() ? 100 : 1850 + 300);
    }
  }

  busy() {
    if (reducedMotion()) return false;
    return this.age < this._stageDur(this.stage) + 0.15;
  }

  _t(durSec) {
    if (reducedMotion()) return durSec;
    return this.age;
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
    if (this.stage === STAGE_OBSERVE && this._guard('ring')) {
      const dist = Math.hypot(p.x - OX, p.y - OY);
      if (dist <= RO + 30) {
        const nextVal = this._ring === 'Ring on table' ? 'Ring lifted' : 'Ring on table';
        this.onControlChange('ring', nextVal);
        this.recordObservation?.('ring', nextVal);
        this.requestUiUpdate?.();
      }
    }
  }

  draw(ctx, c) {
    this._hitRects = [];
    this._replayRect = null;
    drawBackdrop(ctx, c, 'dots');
    this._table(ctx, c);
    if (this.stage === STAGE_PREDICT) this._drawPredict(ctx, c);
    else if (this.stage === STAGE_OBSERVE) this._drawObserveLift(ctx, c);
    else if (this.stage === STAGE_RELEASE_LOCKED) this._drawReleaseLocked(ctx, c);
    else if (this.stage === STAGE_CURVE_COACH || this.stage === STAGE_OUTWARD_COACH) this._drawCompareCoach(ctx, c);
    else if (this.stage === STAGE_TURNING_COACH) this._drawTurningCoach(ctx, c);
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

  _table(ctx, c) {
    const T = TABLE;
    const wood = mix(c.s8, c.bgSurface, 0.74);
    const deep = darken(wood, 0.28);
    ctx.save();
    rr(ctx, T.x + 4, T.y + 8, T.w, T.h + T.edge, 20);
    ctx.fillStyle = alpha(darken(c.stroke, 0.3), 0.35);
    ctx.fill();
    rr(ctx, T.x, T.y, T.w, T.h + T.edge, 20);
    ctx.fillStyle = deep;
    ctx.fill();
    const g = ctx.createLinearGradient(T.x, T.y, T.x + T.w * 0.6, T.y + T.h);
    g.addColorStop(0, lighten(wood, 0.22));
    g.addColorStop(1, darken(wood, 0.06));
    rr(ctx, T.x, T.y, T.w, T.h, 20);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    rr(ctx, T.x, T.y, T.w, T.h, 20);
    ctx.clip();
    ctx.strokeStyle = alpha(darken(wood, 0.25), 0.2);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const y0 = T.y + 24 + i * 42;
      ctx.beginPath();
      for (let x = T.x; x <= T.x + T.w; x += 24) {
        const y = y0 + 5 * Math.sin(x / 90 + i * 1.6);
        if (x === T.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, T.x, T.y, T.w, T.h, 20);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = darken(wood, 0.45);
    ctx.stroke();
    ctx.restore();
  }

  _ringArt(ctx, c, k = 0) {
    if (k >= 1) return;
    const tape = mix(c.s3, c.bgSurface, 0.25);
    const sc = 1 + 0.1 * k;
    const fade = 1 - clamp01((k - 0.2) / 0.8);
    const sh = 5 + 24 * k;
    ctx.save();
    ctx.globalAlpha = fade * (1 - 0.5 * k);
    ctx.beginPath();
    ctx.arc(OX + sh * 0.6, OY + sh, RO * (1 + 0.06 * k) + 3 * k, 0, TAU);
    ctx.arc(OX + sh * 0.6, OY + sh, RIN * (1 + 0.06 * k) - 5 * k, 0, TAU, true);
    ctx.fillStyle = alpha(darken(c.stroke, 0.4), 0.3);
    ctx.fill('evenodd');
    ctx.globalAlpha = fade;
    ctx.translate(OX, OY);
    ctx.scale(sc, sc);
    const g = ctx.createRadialGradient(-40, -50, RIN * 0.6, 0, 0, RO);
    g.addColorStop(0, lighten(tape, 0.3));
    g.addColorStop(1, darken(tape, 0.12));
    ctx.beginPath();
    ctx.arc(0, 0, RO, 0, TAU);
    ctx.arc(0, 0, RIN, 0, TAU, true);
    ctx.fillStyle = g;
    ctx.fill('evenodd');
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = darken(tape, 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, RO, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, RIN, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  _handArt(ctx, c, k = 0) {
    if (k >= 1) return;
    const look = figureLook(c, { skin: 2, top: 1 });
    const fade = 1 - clamp01((k - 0.2) / 0.8);
    const sc = 1 + 0.1 * k;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(OX, OY);
    ctx.scale(sc, sc);
    ctx.translate((RO - 20) * Math.cos(HAND_TH), (RO - 20) * Math.sin(HAND_TH));
    ctx.rotate(HAND_TH);
    ctx.translate(20 * k, 0);
    ctx.lineCap = 'round';
    const seg = (x1, y1, x2, y2, w, col) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = darken(col, 0.42); ctx.lineWidth = w + 4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    };
    seg(140, 26, 220, 44, 52, look.top);
    seg(80, 14, 142, 26, 44, look.skin);
    seg(56, 12, 4, 14, 15, look.skin);
    seg(56, -4, 0, -6, 15, look.skin);
    seg(74, 34, 32, 46, 16, look.skin);
    ctx.beginPath();
    ctx.ellipse(76, 12, 36, 28, 0.12, 0, TAU);
    ctx.fillStyle = look.skin;
    ctx.fill();
    ctx.strokeStyle = darken(look.skin, 0.42);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  _marbleArt(ctx, c, x, y, r = MR) {
    const glass = mix(c.s1, c.bgSurface, 0.1);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 6, r * 1.05, r * 0.8, 0.4, 0, TAU);
    ctx.fillStyle = alpha(darken(c.stroke, 0.4), 0.35);
    ctx.fill();
    const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, r);
    g.addColorStop(0, lighten(glass, 0.65));
    g.addColorStop(0.6, glass);
    g.addColorStop(1, darken(glass, 0.35));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y + r * 0.3);
    ctx.quadraticCurveTo(x, y - r * 0.6, x + r * 0.5, y + r * 0.2);
    ctx.strokeStyle = alpha(c.s3, 0.85);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = darken(glass, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _trail(ctx, c, th, span = 1.05, cx = OX, cy = OY, r = RP) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a0 = th - span * ((i + 1) / 12);
      const a1 = th - span * (i / 12);
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.strokeStyle = alpha(lighten(c.s1, 0.3), 0.52 * (1 - i / 12));
      ctx.lineWidth = 2 * MR * (0.88 - 0.4 * (i / 12));
      ctx.stroke();
    }
    ctx.restore();
  }

  _strobeDot(ctx, c, x, y, r = 5.5) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = c.s1;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = darken(c.s1, 0.5);
    ctx.stroke();
    ctx.restore();
  }

  _groovePath(ctx, c, cx, cy, r, width = 20) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = alpha(darken(c.stroke, 0.2), 0.42);
    ctx.lineWidth = width + 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = lighten(c.raised, 0.18);
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = c.annot;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, TAU);
    ctx.fillStyle = c.labelMuted;
    ctx.fill();
    ctx.restore();
  }

  _drawPredict(ctx, c) {
    const p = clamp01(this._t(2.4) / 2.4);
    const th = TH_R - 0.6 + TAU * 1.45 * p;
    this._ringArt(ctx, c, 0);
    this._trail(ctx, c, th);
    const m = onCircle(th);
    this._marbleArt(ctx, c, m.x, m.y);
    this._handArt(ctx, c, 0);
    pill(ctx, c, 'Marble spins at steady speed', 490, 92, { variant: 'tint', tone: c.s1, size: 16 });
    pill(ctx, c, 'Ready to lift the ring', 490, 140, { variant: 'tint', tone: c.stroke, size: 16 });
  }

  _drawObserveLift(ctx, c) {
    const t = this._t(RUN_S);
    const p = clamp01(t / RUN_S);
    const lifted = this._ring === 'Ring lifted';
    if (!lifted) {
      const th = TH_R + TAU * p;
      this._ringArt(ctx, c, 0);
      this._trail(ctx, c, th);
      const m = onCircle(th);
      this._marbleArt(ctx, c, m.x, m.y);
      this._handArt(ctx, c, 0);
      if (this._guard('ring')) {
        pill(ctx, c, 'Tap ring or pick "Ring lifted"', 490, 96, { variant: 'tint', tone: c.accent, size: 15 });
      }
      return;
    }

    const lift = inOutSine(clamp01(t / 0.55));
    const sLine = p * LINE;
    // Dashed old circle + solid tangent path + equal-time strobe dots
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.arc(OX, OY, RP, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = c.s3;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PR.x - DIR.x * 46, PR.y - DIR.y * 46);
    ctx.lineTo(PR.x + DIR.x * (LINE + 18), PR.y + DIR.y * (LINE + 18));
    ctx.stroke();
    ctx.restore();

    // Release point highlight ring
    ctx.save();
    ctx.strokeStyle = c.annot;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(PR.x, PR.y, 12, 0, TAU);
    ctx.stroke();
    ctx.restore();

    for (let k = 3; k >= 1; k--) {
      const q = onCircle(TH_R - k * 0.36);
      this._strobeDot(ctx, c, q.x, q.y);
    }
    const nDots = Math.floor((sLine + 1) / 30);
    for (let k = 0; k <= nDots; k++) {
      this._strobeDot(ctx, c, PR.x + DIR.x * (k * 30), PR.y + DIR.y * (k * 30));
    }

    const mp = { x: PR.x + DIR.x * sLine, y: PR.y + DIR.y * sLine };
    this._marbleArt(ctx, c, mp.x, mp.y);
    drawMotionArrow(ctx, c, 'v', mp.x + DIR.x * 14, mp.y + DIR.y * 14, {
      length: 56, angle: Math.atan2(DIR.y, DIR.x), label: 'v', size: 17,
    });
    this._ringArt(ctx, c, lift);
    this._handArt(ctx, c, lift);

    pill(ctx, c, 'Tangent (straight line)', 502, 82, { variant: 'tint', tone: c.s3, size: 16 });
    pill(ctx, c, 'Equal gaps = steady speed', 502, 128, { variant: 'tint', tone: c.s1, size: 16 });
    this._drawReplayChip(ctx, c, 646, 282, 'right');
  }

  _drawReleaseLocked(ctx, c) {
    // Live animated replay of ring lifting and marble travelling straight along tangent
    const total = RELEASE_LEAD + RELEASE_LINE;
    const t = this._t(total);
    const out = t >= RELEASE_LEAD;
    const uCirc = clamp01(t / RELEASE_LEAD);
    const uLine = out ? clamp01((t - RELEASE_LEAD) / RELEASE_LINE) : 0;
    const lift = out ? inOutSine(clamp01((t - RELEASE_LEAD) / 0.52)) : 0;

    // Dashed old circle fades in as ring lifts
    const ghost = out ? clamp01((t - RELEASE_LEAD) / 0.4) : 0;
    if (ghost > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55 * ghost;
      ctx.strokeStyle = c.labelMuted;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 8]);
      ctx.beginPath();
      ctx.arc(OX, OY, RP, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Tangent line extends smoothly after release
    if (out) {
      const tk = inOutSine(clamp01((t - RELEASE_LEAD) / 0.45));
      ctx.save();
      ctx.strokeStyle = c.s3;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(PR.x - DIR.x * (40 * tk), PR.y - DIR.y * (40 * tk));
      ctx.lineTo(PR.x + DIR.x * ((LINE + 14) * tk), PR.y + DIR.y * ((LINE + 14) * tk));
      ctx.stroke();
      ctx.strokeStyle = c.annot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(PR.x, PR.y, 12, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Strobe dots: 3 on the circle right before release, then equal 30 px gaps along tangent
    const th = TH_R - 2.2 * (1 - uCirc);
    for (let k = 3; k >= 1; k--) {
      const thDot = TH_R - k * 0.36;
      if (out || th >= thDot) {
        const q = onCircle(thDot);
        this._strobeDot(ctx, c, q.x, q.y);
      }
    }
    const sLine = uLine * 150;
    if (out) {
      const nDots = Math.floor((sLine + 1) / 30);
      for (let k = 0; k <= nDots; k++) {
        this._strobeDot(ctx, c, PR.x + DIR.x * (k * 30), PR.y + DIR.y * (k * 30));
      }
    }

    // Marble + tangent velocity arrow
    const mp = out ? { x: PR.x + DIR.x * sLine, y: PR.y + DIR.y * sLine } : onCircle(th);
    const vAng = out ? Math.atan2(DIR.y, DIR.x) : th + Math.PI / 2;
    if (!out) this._trail(ctx, c, th, 0.85);
    this._marbleArt(ctx, c, mp.x, mp.y);
    drawMotionArrow(ctx, c, 'v', mp.x + Math.cos(vAng) * 14, mp.y + Math.sin(vAng) * 14, {
      length: 54, angle: vAng, label: 'v', size: 17,
    });

    this._ringArt(ctx, c, lift);
    this._handArt(ctx, c, lift);

    // Compact live callout pills instead of static text card
    if (!out) {
      pill(ctx, c, 'Wall pushes inward \u2192 turning', 502, 74, { variant: 'tint', tone: c.s1, size: 15 });
    } else {
      const pPop = popAt(t, RELEASE_LEAD + 0.05);
      pill(ctx, c, 'Ring lifted \u2192 no inward push', 502, 66, {
        variant: 'tint', tone: c.annot, size: 15, scale: pPop ? pPop.scale : 1,
      });
      pill(ctx, c, 'Straight along tangent', 502, 114, { variant: 'tint', tone: c.s3, size: 16 });
      pill(ctx, c, 'Equal dots = steady speed', 502, 162, { variant: 'tint', tone: c.s1, size: 15 });
    }
    this._drawReplayChip(ctx, c, 646, 282, 'right');
  }

  _drawCompareCoach(ctx, c) {
    const p = clamp01(this._t(RUN_S) / RUN_S);
    // Dashed ring
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.arc(OX, OY, RP, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Centre O marker
    ctx.save();
    ctx.beginPath();
    ctx.arc(OX, OY, 4.5, 0, TAU);
    ctx.fillStyle = c.label;
    ctx.fill();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('O', OX - 10, OY);
    ctx.restore();

    // Right-angle square between radius and tangent at PR (for Outward & Actual)
    const drawRightAngle = (al = 0.85) => {
      const sq = 14;
      ctx.save();
      ctx.globalAlpha = al;
      ctx.strokeStyle = c.annot;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(PR.x + RAD.x * sq, PR.y + RAD.y * sq);
      ctx.lineTo(PR.x + (RAD.x + DIR.x) * sq, PR.y + (RAD.y + DIR.y) * sq);
      ctx.lineTo(PR.x + DIR.x * sq, PR.y + DIR.y * sq);
      ctx.stroke();
      ctx.restore();
    };

    if (this._compare === 'Curved') {
      const th = TH_R + 1.8 * p;
      ctx.save();
      ctx.strokeStyle = c.bad;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(OX, OY, RP, TH_R, th);
      ctx.stroke();
      ctx.restore();
      const gm = onCircle(th);
      this._marbleArt(ctx, c, gm.x, gm.y);
      pill(ctx, c, 'Curved guess (no wall to push!)', 490, 78, { variant: 'tint', tone: c.bad, size: 16 });
    } else if (this._compare === 'Outward') {
      // Faint forward tangent reference so 90° discrepancy is obvious
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = c.s3;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(PR.x, PR.y);
      ctx.lineTo(PR.x + DIR.x * 78, PR.y + DIR.y * 78);
      ctx.stroke();
      ctx.restore();
      drawRightAngle(0.95);

      ctx.save();
      ctx.strokeStyle = c.bad;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(OX, OY);
      ctx.lineTo(PR.x + RAD.x * 92, PR.y + RAD.y * 92);
      ctx.stroke();
      ctx.restore();
      const om = { x: PR.x + RAD.x * (88 * p), y: PR.y + RAD.y * (88 * p) };
      this._marbleArt(ctx, c, om.x, om.y);
      pill(ctx, c, 'Outward guess (90\u00b0 off path!)', 490, 78, { variant: 'tint', tone: c.bad, size: 16 });
    } else {
      // Actual path + faded ghosts of wrong guesses + 90° angle
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = c.bad;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(OX, OY, RP, TH_R, TH_R + 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(OX, OY);
      ctx.lineTo(PR.x + RAD.x * 74, PR.y + RAD.y * 74);
      ctx.stroke();
      ctx.restore();
      drawRightAngle(0.8);

      ctx.save();
      ctx.strokeStyle = c.s3;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(PR.x, PR.y);
      ctx.lineTo(PR.x + DIR.x * LINE, PR.y + DIR.y * LINE);
      ctx.stroke();
      ctx.restore();
      const sLine = 150 * p;
      const nDots = Math.floor((sLine + 1) / 30);
      for (let k = 0; k <= nDots; k++) {
        this._strobeDot(ctx, c, PR.x + DIR.x * (k * 30), PR.y + DIR.y * (k * 30));
      }
      const mp = { x: PR.x + DIR.x * sLine, y: PR.y + DIR.y * sLine };
      this._marbleArt(ctx, c, mp.x, mp.y);
      drawMotionArrow(ctx, c, 'v', mp.x + DIR.x * 14, mp.y + DIR.y * 14, {
        length: 52, angle: Math.atan2(DIR.y, DIR.x), label: 'v', size: 16,
      });
      pill(ctx, c, 'Actual path: straight along tangent!', 490, 78, { variant: 'tint', tone: c.s3, size: 16 });
    }

    if (this._guard('compare')) {
      this._drawCanvasChips(ctx, c, 'compare', ['Curved', 'Outward', 'Actual'], this._compare, 404, 282);
    }
    this._drawReplayChip(ctx, c, 646, 282, 'right');
  }

  _drawTurningCoach(ctx, c) {
    const CX = 166, CY = 148, R = 82, V_LEN = 72;
    const t = this._t(1.85);
    this._groovePath(ctx, c, CX, CY, R, 18);

    const pTop = onCircle(-Math.PI / 2, R, CX, CY);
    const pRight = onCircle(0, R, CX, CY);

    const drawTangentGuide = (th, al = 0.65) => {
      const pt = onCircle(th, R, CX, CY);
      const dx = -Math.sin(th), dy = Math.cos(th);
      ctx.save();
      ctx.globalAlpha = al;
      ctx.strokeStyle = c.labelMuted;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x - dx * 56, pt.y - dy * 56);
      ctx.lineTo(pt.x + dx * 88, pt.y + dy * 88);
      ctx.stroke();
      ctx.restore();
    };

    if (this._point === 'Top') {
      // Smooth glide into 12 o'clock with tangent guide & v1 arrow
      const u = inOutSine(clamp01(t / 0.7));
      const th = -Math.PI / 2 - 0.65 * (1 - u);
      const pt = onCircle(th, R, CX, CY);
      drawTangentGuide(th, 0.5 + 0.35 * u);
      drawBall(ctx, c, { x: pt.x, y: pt.y, r: 12, tone: 6, shadowY: pt.y + 10 });
      drawMotionArrow(ctx, c, 'v', pt.x, pt.y, { length: V_LEN, angle: th + Math.PI / 2, label: 'v1 (right)', size: 15 });
      pill(ctx, c, "At Top (12 o'clock): moving right", 490, 108, { variant: 'tint', tone: c.s1, size: 16 });
      pill(ctx, c, 'Speed stays steady', 490, 154, { variant: 'tint', tone: c.stroke, size: 15 });
    } else if (this._point === 'Right') {
      // Animate marble orbiting smoothly from 12 o'clock -> 3 o'clock with rotating tangent arrow
      const u = inOutSine(clamp01(t / 1.05));
      const th = -Math.PI / 2 + (Math.PI / 2) * u;
      const pt = onCircle(th, R, CX, CY);

      // Ghost v1 left at 12 o'clock
      drawMotionArrow(ctx, c, 'v', pTop.x, pTop.y, { length: V_LEN, angle: 0, label: 'v1', alpha: 0.55, size: 15 });
      if (u > 0.5) {
        const pMid = onCircle(-Math.PI / 4, R, CX, CY);
        drawMotionArrow(ctx, c, 'v', pMid.x, pMid.y, { length: V_LEN, angle: Math.PI / 4, label: '', alpha: 0.3, size: 15 });
      }
      drawTangentGuide(th, 0.75);
      drawBall(ctx, c, { x: pt.x, y: pt.y, r: 12, tone: 6, shadowY: pt.y + 10 });
      drawMotionArrow(ctx, c, 'v', pt.x, pt.y, {
        length: V_LEN, angle: th + Math.PI / 2, label: u > 0.85 ? 'v2 (down)' : 'v', side: -1, size: 15,
      });
      pill(ctx, c, "At Right (3 o'clock): moving down", 490, 108, { variant: 'tint', tone: c.s1, size: 16 });
      pill(ctx, c, 'Same speed, turned 90\u00b0', 490, 154, { variant: 'tint', tone: c.annot, size: 15 });
    } else {
      // Tail-to-tail: animate v1 & v2 lifting off 12 & 3 o'clock and sliding tail-to-tail!
      const slide = inOutSine(clamp01((t - 0.12) / 0.8));
      const TAIL = { x: 426, y: 74 };

      // Faint original ghosts on the circle
      drawMotionArrow(ctx, c, 'v', pTop.x, pTop.y, { length: V_LEN, angle: 0, label: 'v1', alpha: 0.35, size: 15 });
      drawMotionArrow(ctx, c, 'v', pRight.x, pRight.y, { length: V_LEN, angle: Math.PI / 2, label: 'v2', side: -1, alpha: 0.35, size: 15 });
      drawBall(ctx, c, { x: pRight.x, y: pRight.y, r: 11, tone: 6, shadowY: pRight.y + 9 });

      // Sliding v1 & v2 (keep exact V_LEN length -> visually equal speed!)
      const lift = Math.sin(Math.PI * slide) * 10;
      const t1 = { x: pTop.x + (TAIL.x - pTop.x) * slide, y: pTop.y + (TAIL.y - pTop.y) * slide - lift };
      const t2 = { x: pRight.x + (TAIL.x - pRight.x) * slide, y: pRight.y + (TAIL.y - pRight.y) * slide - lift };
      drawMotionArrow(ctx, c, 'v', t1.x, t1.y, { length: V_LEN, angle: 0, label: 'v1 (right)', size: 15 });
      drawMotionArrow(ctx, c, 'v', t2.x, t2.y, { length: V_LEN, angle: Math.PI / 2, label: 'v2 (down)', side: -1, size: 15 });

      // Animated 90° angle arc after arrows land
      const arcK = clamp01((t - 0.95) / 0.4);
      if (arcK > 0) {
        ctx.save();
        ctx.strokeStyle = c.annot;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(TAIL.x, TAIL.y, 34, 0, (Math.PI / 2) * arcK);
        ctx.stroke();
        if (arcK > 0.7) {
          ctx.font = font(c, 900, 16, true);
          ctx.fillStyle = c.label;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('90\u00b0', TAIL.x + 34, TAIL.y + 34);
        }
        ctx.restore();
      }

      const pPop = popAt(t, 1.35);
      if (t >= 1.25 || reducedMotion()) {
        pill(ctx, c, 'Same length, direction turned 90\u00b0', 494, 192, {
          variant: 'tint', tone: c.s1, size: 15,
        });
        pill(ctx, c, 'Velocity changed \u2192 accelerated!', 494, 232, {
          bg: c.s2, size: 15, scale: pPop ? pPop.scale : 1,
        });
      }
    }

    if (this._guard('point')) {
      this._drawCanvasChips(ctx, c, 'point', ['Top', 'Right', 'Tail-to-tail'], this._point, 304, 282);
    }
    this._drawReplayChip(ctx, c, 646, 282, 'right');
  }

  _drawTransfer(ctx, c) {
    // Anticlockwise stone on string approaching bottom (6 o'clock -> moving right) — ZERO release path shown!
    const CX = 216, CY = 160, R = 100;
    const p = clamp01(this._t(RUN_S) / RUN_S);
    const th = Math.PI * 1.15 - (Math.PI * 0.65) * inOutSine(p); // anticlockwise toward bottom (pi/2)
    ctx.save();
    ctx.strokeStyle = alpha(c.labelMuted, 0.55);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // Anticlockwise guide arc + arrowhead
    const aStart = Math.PI * 0.78, aEnd = Math.PI * 0.44;
    ctx.strokeStyle = c.s1;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CX, CY, R + 18, aStart, aEnd, true);
    ctx.stroke();
    const ax = CX + (R + 18) * Math.cos(aEnd);
    const ay = CY + (R + 18) * Math.sin(aEnd);
    const headAng = aEnd - Math.PI / 2;
    ctx.fillStyle = c.s1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - 11 * Math.cos(headAng - 0.45), ay - 11 * Math.sin(headAng - 0.45));
    ctx.lineTo(ax - 11 * Math.cos(headAng + 0.45), ay - 11 * Math.sin(headAng + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const sp = onCircle(th, R, CX, CY);
    // Taut string from centre to stone
    ctx.save();
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 6.5, 0, TAU);
    ctx.fillStyle = c.s2;
    ctx.fill();
    ctx.restore();

    drawBall(ctx, c, { x: sp.x, y: sp.y, r: 13, tone: 4, shadowY: sp.y + 10 });
    pill(ctx, c, 'Anticlockwise · steady 4 m/s', 498, 96, { variant: 'tint', tone: c.s1, size: 16 });
    pill(ctx, c, 'String snaps at bottom!', 498, 146, { variant: 'tint', tone: c.annot, size: 16 });
  }

  _drawSummary(ctx, c) {
    // Live split visual replay (replaces 3 static text cards)
    const t = this._t(SUMMARY_S);
    const p = clamp01(t / SUMMARY_S);

    // Header + Replay
    pill(ctx, c, 'Uniform Circular Motion', 340, 30, { bg: c.accent, size: 16 });
    this._drawReplayChip(ctx, c, 646, 30, 'right');

    // Subtle vertical divider
    ctx.save();
    ctx.strokeStyle = alpha(c.labelMuted, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(340, 56);
    ctx.lineTo(340, 294);
    ctx.stroke();
    ctx.restore();

    // --- LEFT HALF: Turning at steady speed -> accelerated ---
    const lx = 114, ly = 156, lr = 58;
    this._groovePath(ctx, c, lx, ly, lr, 14);
    const lth = -Math.PI / 2 + TAU * 1.15 * p;
    const lp = onCircle(lth, lr, lx, ly);
    // Ghost v at top & right
    const lpTop = onCircle(-Math.PI / 2, lr, lx, ly);
    const lpRight = onCircle(0, lr, lx, ly);
    drawMotionArrow(ctx, c, 'v', lpTop.x, lpTop.y, { length: 46, angle: 0, label: '', alpha: 0.45, size: 15 });
    drawMotionArrow(ctx, c, 'v', lpRight.x, lpRight.y, { length: 46, angle: Math.PI / 2, label: '', alpha: 0.45, size: 15 });
    drawBall(ctx, c, { x: lp.x, y: lp.y, r: 10, tone: 6, shadowY: lp.y + 8 });
    drawMotionArrow(ctx, c, 'v', lp.x, lp.y, { length: 48, angle: lth + Math.PI / 2, label: 'v', size: 15 });

    // Mini tail-to-tail 90° angle inset
    const tx = 248, ty = 116;
    drawMotionArrow(ctx, c, 'v', tx, ty, { length: 44, angle: 0, label: '', size: 15 });
    drawMotionArrow(ctx, c, 'v', tx, ty, { length: 44, angle: Math.PI / 2, label: '', size: 15 });
    ctx.save();
    ctx.strokeStyle = c.annot;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty, 24, 0, Math.PI / 2);
    ctx.stroke();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('90\u00b0', tx + 24, ty + 26);
    ctx.restore();

    pill(ctx, c, 'Turning \u2192 accelerated', 176, 274, { bg: c.s2, size: 15 });

    // --- RIGHT HALF: Constraint removed -> straight along tangent (stone snap) ---
    const rx = 428, ry = 138, rr0 = 56;
    const snapP = 0.35;
    const snapped = p >= snapP;
    const uPre = clamp01(p / snapP);
    const uPost = snapped ? clamp01((p - snapP) / (1 - snapP)) : 0;

    // Dashed circle
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(rx, ry, rr0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Centre pin
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, TAU);
    ctx.fillStyle = c.s2;
    ctx.fill();
    ctx.restore();

    const rBot = { x: rx, y: ry + rr0 };
    if (!snapped) {
      const sth = Math.PI * 0.95 - (Math.PI * 0.45) * uPre;
      const sp = onCircle(sth, rr0, rx, ry);
      ctx.save();
      ctx.strokeStyle = c.label;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
      ctx.restore();
      drawBall(ctx, c, { x: sp.x, y: sp.y, r: 10, tone: 4, shadowY: sp.y + 8 });
      drawMotionArrow(ctx, c, 'v', sp.x, sp.y, { length: 44, angle: sth - Math.PI / 2, label: '', size: 15 });
    } else {
      // Snapped string stub
      ctx.save();
      ctx.strokeStyle = c.bad;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + 26);
      ctx.stroke();
      ctx.restore();

      // Solid tangent line right from bottom
      const runPx = 156;
      ctx.save();
      ctx.strokeStyle = c.s3;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rBot.x - 24, rBot.y);
      ctx.lineTo(rBot.x + runPx + 14, rBot.y);
      ctx.stroke();
      ctx.restore();

      const dist = uPost * runPx;
      const nDots = Math.floor((dist + 1) / 32);
      for (let k = 0; k <= nDots; k++) {
        this._strobeDot(ctx, c, rBot.x + k * 32, rBot.y, 4.5);
      }
      const sp = { x: rBot.x + dist, y: rBot.y };
      drawBall(ctx, c, { x: sp.x, y: sp.y, r: 10, tone: 4, shadowY: sp.y + 8 });
      drawMotionArrow(ctx, c, 'v', sp.x + 12, sp.y, { length: 44, angle: 0, label: 'v', size: 15 });
    }

    pill(ctx, c, 'Released \u2192 straight tangent', 504, 274, { bg: c.s3, size: 15 });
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
