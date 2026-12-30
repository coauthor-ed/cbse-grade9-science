import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  COLOR_TOKEN_MAP, drawBackdrop, drawFloor, drawShadow, drawCard, pill,
  alpha, lighten, darken, mix, rr, clamp01, vectorArrow, inkOn,
} from 'simulations/base/kit/SimLook.js';
import { drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawBall, displacementArrow } from 'simulations/base/kit/SimApparatus.js';
import { figureFor, drawFigure } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';

const W = 760;
const H = 350;
const TESTS = ['Ready', 'Halfway down', 'At ground', 'With air drag'];
const BEAT_STEP_MAP = TESTS.map((_, idx) => [{ idx, dwellMs: null }]);

const GROUND_Y = 300;
const ROOF_Y = 136;
const BLD_X0 = 18;
const BLD_X1 = 148;
const BALL_X = 168;
const BALL_R = 14;
const TOP_B = 86;
const SPAN = GROUND_Y - TOP_B; // 214 px = 5 m
const SCALE_X = 228;
const FALL_S = {
  Ready: 0.4,
  'Halfway down': 0.85,
  'At ground': 1.15,
  'With air drag': 1.25,
};

const bottomAt = (frac) => GROUND_Y - SPAN * frac;

export class FreeFallLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static BEAT_STEP_MAP = BEAT_STEP_MAP;
  static CONTROLS_IN_SIGHT = true;
  static ARIA_LABEL = 'Free-fall energy lab with a 2 kg ball held at 5 m height (A), halfway mark at 2.5 m (B), and ground at 0 m (C). Test Halfway down, At ground, and With air drag to compare potential energy U, kinetic energy K, and air heat against the 100 J total line.';

  static CONTROLS = [
    {
      id: 'drop',
      type: 'segmented',
      label: 'Drop test',
      options: TESTS,
      value: 'Ready',
    },
  ];

  static EPISODE_STATES = {
    'setup-drop': {
      beat: 0,
      params: { drop: 'Ready' },
      interactiveControls: [],
      ariaLabel: {
        en: 'A 2 kg ball is held still at point A, 5 m above the ground (U = 100 J, K = 0 J). Points B (halfway down) and C (ground) are marked, with no midway energy outcomes revealed.',
      },
    },
    'observe-fall': {
      beat: 0,
      params: { drop: 'Ready' },
      interactiveControls: ['drop'],
      ariaLabel: {
        en: 'Ball held at A (5 m). Choose Halfway down and At ground below (or tap the shaft) to release the ball without air drag and track K, U, and K + U.',
      },
      observations: {
        drop: {
          Ready: { en: 'Ball held still at A (5 m high): U = 100 J, K = 0 J.' },
          'Halfway down': { en: 'Halfway down at B (2.5 m): U dropped to 50 J and K rose to 50 J, keeping K + U = 100 J.' },
          'At ground': { en: 'At ground C (0 m): U reached 0 J and K reached 100 J, keeping K + U = 100 J all the way down.' },
          'With air drag': { en: 'With air drag: K reaches only 75 J while 25 J warms the air as heat; K + U = 75 J, and total K + U + heat = 100 J.' },
        },
      },
    },
    'halfway-locked': {
      beat: 1,
      params: { drop: 'Halfway down' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Ball at point B halfway down (2.5 m): U = 50 J, K = 50 J, and total K + U = 100 J.',
      },
    },
    'ground-locked': {
      beat: 2,
      params: { drop: 'At ground' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Ball reaching ground C (0 m) with no air drag: U = 0 J, K = 100 J, total K + U = 100 J.',
      },
    },
    'coach-used-up': {
      beat: 1,
      params: { drop: 'Halfway down' },
      interactiveControls: ['drop'],
      ariaLabel: {
        en: 'Currently paused halfway down at 50 J + 50 J. Choose At ground (or tap the shaft) to see if any energy vanishes by the bottom.',
      },
      observations: {
        drop: {
          Ready: { en: 'Held at A: U = 100 J, K = 0 J.' },
          'Halfway down': { en: 'Halfway at B: U = 50 J, K = 50 J, sum = 100 J.' },
          'At ground': { en: 'At ground C: U = 0 J and K = 100 J — none of the 100 J got used up!' },
          'With air drag': { en: 'With air drag: K = 75 J and air heat = 25 J, sum = 100 J.' },
        },
      },
    },
    'coach-created': {
      beat: 0,
      params: { drop: 'Ready' },
      interactiveControls: ['drop'],
      ariaLabel: {
        en: 'Ball held at A with U = 100 J and K = 0 J. Choose Halfway down (or tap the shaft) to watch where kinetic energy comes from.',
      },
      observations: {
        drop: {
          Ready: { en: 'At A before drop: U = 100 J, K = 0 J.' },
          'Halfway down': { en: 'Halfway at B: U dropped by 50 J (100 to 50) at the exact time K gained 50 J (0 to 50) — K came from U, not from nothing.' },
          'At ground': { en: 'At ground C: all 100 J from U became 100 J of K.' },
          'With air drag': { en: 'With air drag: 75 J became K and 25 J became heat.' },
        },
      },
    },
    'coach-air-drag': {
      beat: 2,
      params: { drop: 'At ground' },
      interactiveControls: ['drop'],
      ariaLabel: {
        en: 'Currently showing ideal drop with no air (K + U = 100 J). Choose With air drag (or tap the shaft) to see whether K + U stays constant when air pushes back.',
      },
      observations: {
        drop: {
          Ready: { en: 'Held at A: U = 100 J, K = 0 J.' },
          'Halfway down': { en: 'Ideal drop halfway: K + U = 100 J.' },
          'At ground': { en: 'Ideal drop at ground: K + U = 100 J.' },
          'With air drag': { en: 'With air drag: air pushes upward, so K reaches only 75 J (K + U drops to 75 J) while 25 J turns into heat in the air.' },
        },
      },
    },
    'coach-friction-heat': {
      beat: 2,
      params: { drop: 'At ground' },
      interactiveControls: ['drop'],
      ariaLabel: {
        en: 'Ideal drop has zero heat. Choose With air drag (or tap the shaft) to check whether missing kinetic energy was destroyed or changed into heat.',
      },
      observations: {
        drop: {
          Ready: { en: 'Held at A: U = 100 J, K = 0 J.' },
          'Halfway down': { en: 'Ideal drop halfway: K = 50 J, U = 50 J.' },
          'At ground': { en: 'Ideal drop at ground: K = 100 J, U = 0 J.' },
          'With air drag': { en: 'With air drag: K = 75 J and Air heat = 25 J, so K + U + heat = 75 + 0 + 25 = 100 J — energy was transferred, not destroyed!' },
        },
      },
    },
    'air-drag-locked': {
      beat: 3,
      params: { drop: 'With air drag' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Fall with air drag at ground: U = 0 J, K = 75 J, Air heat = 25 J, total energy = 100 J.',
      },
    },
  };

  enter(stage) {
    const idx = Math.max(0, Math.min(TESTS.length - 1, Math.trunc(Number.isFinite(stage) ? stage : 0)));
    this._drop = TESTS[idx] || 'Ready';
    this._motionT = this._endTime(this._drop) + 0.1;
  }

  applyEpisodeStateCustom(stateId) {
    this._epState = stateId;
  }

  getControlValue(id) {
    return id === 'drop' ? this._drop : super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (id !== 'drop') return;
    if (!this._applyingEpisodeState && !this._guard('drop')) return;
    this._drop = String(v);
    if (this._applyingEpisodeState) {
      this._motionT = this._endTime(this._drop) + 0.1;
    } else {
      this._motionT = 0;
      this.animateFor?.(1350);
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (!p || !this._guard('drop')) return;
    const stId = this._epState || '';
    let next = 'Halfway down';
    if (stId === 'coach-air-drag' || stId === 'coach-friction-heat') {
      next = 'With air drag';
    } else if (stId === 'coach-used-up') {
      next = 'At ground';
    } else if (stId === 'coach-created') {
      next = 'Halfway down';
    } else if (stId === 'observe-fall') {
      next = this._drop === 'Halfway down' ? 'At ground' : 'Halfway down';
    } else {
      const i = TESTS.indexOf(this._drop);
      next = TESTS[(i + 1) % TESTS.length];
    }
    this._drop = next;
    this._motionT = 0;
    this.recordObservation('drop', next);
    this.animateFor?.(1350);
    this.requestUiUpdate?.();
  }

  _endTime(mode) {
    return FALL_S[mode] ?? 0.9;
  }

  update(d) {
    const end = this._endTime(this._drop || 'Ready');
    this._motionT = Math.min(end + 0.1, (this._motionT ?? 0) + d);
  }

  busy() {
    const end = this._endTime(this._drop || 'Ready');
    return (this._motionT ?? 0) < end;
  }

  _prog(mode) {
    if (mode === 'Ready') return 1;
    if (reducedMotion()) return 1;
    return clamp01((this._motionT ?? 0) / this._endTime(mode));
  }

  _heightFrac(mode, u) {
    if (mode === 'Ready') return 1;
    if (mode === 'Halfway down') return 1 - 0.5 * u * u;
    if (mode === 'With air drag') {
      const k = 2.0;
      const dragFrac = (k * u - (1 - Math.exp(-k * u))) / (k - (1 - Math.exp(-k)));
      return 1 - dragFrac;
    }
    return 1 - u * u;
  }

  draw(ctx, c) {
    const mode = this._drop || 'Ready';
    const u = this._prog(mode);
    const f = this._heightFrac(mode, u);
    const bottom = bottomAt(f);
    const by = bottom - BALL_R;
    const settled = mode === 'Ready' || u >= 0.99;

    drawBackdrop(ctx, c, 'sky', { t: 0 });
    drawFloor(ctx, c, GROUND_Y, { seams: true });
    this._building(ctx, c);

    const held = mode === 'Ready';
    const spec = figureFor(this, {
      role: 'student',
      pose: { name: 'stand', lean: 0 },
      x: 136,
      y: ROOF_Y,
      height: 98,
      facing: 1,
      autoReach: false,
      hands: held
        ? [{ x: BALL_X - BALL_R + 2, y: TOP_B - BALL_R - 2 }, { x: BALL_X - 8, y: TOP_B - 2 * BALL_R + 4 }]
        : null,
    });
    drawFigure(ctx, c, spec, { mood: 'smile' });

    this._scale(ctx, c, mode, f);

    if (mode !== 'Ready') {
      this._ghost(ctx, c, bottomAt(1) - BALL_R);
      if (mode === 'At ground' || mode === 'With air drag') {
        this._ghost(ctx, c, bottomAt(0.5) - BALL_R);
      }
      ctx.save();
      ctx.setLineDash([2, 8]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = alpha(c.label, 0.45);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(BALL_X, TOP_B - BALL_R);
      ctx.lineTo(BALL_X, by);
      ctx.stroke();
      ctx.restore();
    }

    displacementArrow(ctx, c, 344, GROUND_Y, 344, TOP_B, {
      label: 'h = 5 m', side: -1, size: 19, at: 0.78,
    });
    if (mode !== 'Ready') {
      displacementArrow(ctx, c, 282, GROUND_Y, 282, bottomAt(0.5), {
        label: '2.5 m', side: 1, size: 18, at: 0.42, alpha: 0.9,
      });
    }

    const shR = BALL_R * (0.55 + 0.45 * (1 - f));
    drawShadow(ctx, c, BALL_X, GROUND_Y + 2, shR, 4, f < 0.05 ? 0.95 : 0.45);
    this._ball(ctx, c, BALL_X, by);

    if (mode !== 'Ready' && f > 0.06) {
      vectorArrow(ctx, c, BALL_X, by + BALL_R + 3, {
        angle: Math.PI / 2, length: 34, col: c.bad, width: 4, head: 11,
      });
      pill(ctx, c, 'mg', BALL_X + 26, by + BALL_R + 22, { size: 19, bg: c.bad });
    }

    if (mode === 'With air drag' && f < 0.98) {
      vectorArrow(ctx, c, BALL_X, by - BALL_R - 4, {
        angle: -Math.PI / 2, length: 28, col: c.s8, width: 3.5, head: 10,
      });
      this._airRipples(ctx, c, BALL_X, by, f);
    }

    this._energyPanel(ctx, c, mode, f, settled);

    if (this._guard('drop')) {
      pill(ctx, c, 'Tap shaft or choose drop test below', W / 2, H - 18, { size: 16, bg: c.accent });
    }
  }

  _building(ctx, c) {
    const wall = mix(c.gold, c.flame, 0.35);
    const x0 = BLD_X0;
    const x1 = BLD_X1;
    const w = x1 - x0;
    ctx.save();
    ctx.fillStyle = darken(wall, 0.45);
    ctx.fillRect(x0 - 2, ROOF_Y - 2, w + 4, GROUND_Y - ROOF_Y + 2);
    ctx.fillStyle = wall;
    ctx.fillRect(x0, ROOF_Y, w, GROUND_Y - ROOF_Y);
    ctx.fillStyle = darken(wall, 0.16);
    ctx.fillRect(x0 + w * 0.7, ROOF_Y, w * 0.3, GROUND_Y - ROOF_Y);
    ctx.fillStyle = lighten(wall, 0.25);
    ctx.fillRect(x0, ROOF_Y, 6, GROUND_Y - ROOF_Y);
    ctx.strokeStyle = alpha(darken(wall, 0.4), 0.35);
    ctx.lineWidth = 2;
    for (let y = ROOF_Y + 18; y < GROUND_Y; y += 16) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
    for (let fl = 0; fl < 2; fl++) {
      for (let col = 0; col < 2; col++) {
        const wx = x0 + 16 + col * 54;
        const wy = ROOF_Y + 18 + fl * 56;
        ctx.fillStyle = darken(wall, 0.5);
        rr(ctx, wx - 2, wy - 2, 36, 36, 4);
        ctx.fill();
        ctx.fillStyle = mix(c.glass, c.bgDeep, 0.25);
        rr(ctx, wx, wy, 32, 32, 3);
        ctx.fill();
        ctx.fillStyle = darken(wall, 0.5);
        ctx.fillRect(wx + 14, wy, 4, 32);
        ctx.fillStyle = lighten(wall, 0.2);
        ctx.fillRect(wx - 4, wy + 34, 40, 4);
      }
    }
    ctx.fillStyle = darken(wall, 0.32);
    rr(ctx, x0 + 44, GROUND_Y - 38, 36, 38, 4);
    ctx.fill();
    ctx.fillStyle = darken(wall, 0.3);
    ctx.fillRect(x0 - 6, ROOF_Y - 10, w + 8, 12);
    ctx.fillStyle = lighten(wall, 0.32);
    ctx.fillRect(x0 - 6, ROOF_Y - 10, w + 8, 4);
    ctx.restore();
  }

  _scale(ctx, c, mode, f) {
    const x = SCALE_X;
    const top = TOP_B;
    const wood = mix(c.gold, c.bgDeep, 0.12);
    ctx.save();
    ctx.fillStyle = darken(wood, 0.4);
    ctx.fillRect(x - 7, top - 2, 14, GROUND_Y - top + 2);
    ctx.fillStyle = wood;
    ctx.fillRect(x - 5, top, 10, GROUND_Y - top);
    for (let i = 0; i <= 10; i++) {
      const y = GROUND_Y - (SPAN * i) / 10;
      ctx.fillStyle = alpha(c.bgDeep, i % 5 === 0 ? 0.9 : 0.55);
      ctx.fillRect(x - 5, y - 1, i % 5 === 0 ? 10 : 6, 2);
    }
    const lev = (y) => {
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = alpha(c.labelMuted, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(BALL_X + BALL_R + 4, y);
      ctx.lineTo(x - 8, y);
      ctx.stroke();
      ctx.restore();
    };
    lev(TOP_B);
    lev(bottomAt(0.5));
    const tag = (txt, y, on) => pill(ctx, c, txt, x + 24, y - 12, {
      size: 20, bg: on ? c.accent : c.bgSurface, ink: on ? inkOn(c, c.accent) : c.label,
    });
    tag('A', TOP_B, mode === 'Ready');
    tag('B', bottomAt(0.5), mode === 'Halfway down' && f <= 0.55);
    tag('C', GROUND_Y, (mode === 'At ground' || mode === 'With air drag') && f <= 0.05);
    ctx.restore();
  }

  _ghost(ctx, c, y) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = alpha(c.label, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BALL_X, y, BALL_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _ball(ctx, c, x, y) {
    const b = drawBall(ctx, c, { x, y, r: BALL_R, tone: 6 });
    ctx.save();
    ctx.strokeStyle = alpha(lighten(c.s6, 0.6), 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x - 5, b.y, BALL_R - 3, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  _airRipples(ctx, c, x, y, f) {
    const n = Math.max(1, Math.round(4 * (1 - f)));
    ctx.save();
    ctx.strokeStyle = alpha(c.s8, 0.75);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const ry = y - BALL_R - 14 - i * 26;
      if (ry < TOP_B) continue;
      ctx.beginPath();
      ctx.moveTo(x - 16, ry);
      ctx.quadraticCurveTo(x, ry - 7, x + 16, ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  _energyPanel(ctx, c, mode, f, settled) {
    if (mode === 'Ready') {
      drawCard(ctx, c, 396, 20, 342, 266, 1);
      pill(ctx, c, '2 kg ball held at A (5 m)', 567, 46, { bg: c.bgSurface, size: 18, display: true });
      drawEnergyBars(ctx, c, {
        x: 424,
        y: 72,
        h: 108,
        barW: 54,
        gap: 32,
        max: 100,
        total: 100,
        showValues: true,
        units: ' J',
        panel: false,
        size: 19,
        bars: [
          { id: 'K', label: 'K', tone: 1 },
          { id: 'U', label: 'U', tone: 3 },
          { id: 'heat', label: 'Heat', tone: 8 },
        ],
        values: { K: 0, U: 100, heat: 0 },
      });
      pill(ctx, c, 'Starting total = 100 J', 567, 264, { bg: c.s3, size: 17 });
      return;
    }

    const isDrag = mode === 'With air drag';
    const fallen = 1 - f;
    const uJ = Math.round(100 * f);
    const heatJ = isDrag ? Math.round(25 * fallen) : 0;
    const kJ = Math.max(0, Math.round(100 * fallen) - heatJ);

    const header = mode === 'Halfway down'
      ? 'Halfway down (h = 2.5 m)'
      : isDrag
        ? 'At ground with air drag'
        : 'At ground (no air drag)';
    pill(ctx, c, header, 567, 22, { bg: c.bgSurface, size: 18, display: true });

    drawEnergyBars(ctx, c, {
      x: 416,
      y: 44,
      h: 112,
      barW: 54,
      gap: 32,
      max: 100,
      total: 100,
      showValues: true,
      units: ' J',
      size: 19,
      bars: [
        { id: 'K', label: 'K', tone: 1 },
        { id: 'U', label: 'U', tone: 3 },
        { id: 'heat', label: 'Heat', tone: 8 },
      ],
      values: { K: kJ, U: uJ, heat: heatJ },
    });

    if (settled) {
      const sumTxt = isDrag
        ? 'K + U = 75 J  |  +25 J heat = 100 J'
        : `K + U = ${kJ} + ${uJ} = 100 J`;
      pill(ctx, c, sumTxt, 558, 272, {
        bg: isDrag ? c.warning : c.good,
        size: isDrag ? 15 : 17,
      });
    }
  }
}
