import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  COLOR_TOKEN_MAP, rr, drawBackdrop, drawFloor, drawShadow, pill,
  alpha, darken, mix, clamp01, inOutSine, lerp, vectorArrow,
} from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureFor, walkPhase } from 'simulations/base/kit/SimFigure.js';
import { drawWorkCounter, drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawCrate, displacementArrow } from 'simulations/base/kit/SimApparatus.js';

const W = 780;
const H = 330;
const FLOOR_Y = 270;
const FIG_H = 156;
const SCENARIOS = ['Ready', 'Wall', 'Crate', 'Ice puck', 'Carry'];
const BEAT_STEP_MAP = SCENARIOS.map((_, idx) => [{ idx, dwellMs: null }]);

const WALL_X = 500;
const WALL_R = 742;
const WALL_TOP = 74;
const BRICK_H = 24;
const BRICK_W = 68;
const PUSH_S = 0.8;
const ACTION_S = 1.3;

export class PushWallLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static BEAT_STEP_MAP = BEAT_STEP_MAP;
  static CONTROLS_IN_SIGHT = true;
  static ARIA_LABEL = 'Work discovery lab comparing pushing a brick wall, pushing a sliding crate across the floor, a puck gliding across smooth ice with no push, and carrying a box across a level room.';

  static CONTROLS = [
    {
      id: 'scenario',
      type: 'segmented',
      label: 'Test',
      options: SCENARIOS,
      value: 'Ready',
    },
    {
      id: 'duration',
      type: 'segmented',
      label: 'Push time',
      options: ['1 min', '10 min'],
      value: '1 min',
    },
  ];

  static EPISODE_STATES = {
    'setup-wall': {
      beat: 0,
      params: { scenario: 'Ready', duration: '1 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'A student places both palms against a brick wall, ready to push hard. No displacement or work result is shown yet.',
      },
    },
    'observe-wall-and-crate': {
      beat: 0,
      params: { scenario: 'Ready', duration: '1 min' },
      interactiveControls: ['scenario'],
      ariaLabel: {
        en: 'Lab bench ready at the brick wall. Choose Wall and Crate (or tap the apparatus) to test when force produces displacement and work.',
      },
      observations: {
        scenario: {
          Ready: { en: 'Standing ready at the brick wall before testing.' },
          Wall: { en: 'Wall: you push with F = 200 N and your muscles warm up, yet the wall moves 0 m, so work on the wall stays 0.' },
          Crate: { en: 'Crate: you push with F = 200 N and the crate slides 2 m forward along your push, so positive work is done on the crate.' },
          'Ice puck': { en: 'Ice puck: the puck slides 4 m across smooth ice with F = 0 N pushing it, so work stays 0.' },
          Carry: { en: 'Carry: upward support F = 50 N is at 90 degrees to the 3 m horizontal walk, so upward work stays 0.' },
        },
      },
    },
    'wall-locked': {
      beat: 1,
      params: { scenario: 'Wall', duration: '10 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Student pushing hard against the brick wall for 10 minutes: arm muscles glow warm, displacement is 0 m, and work on the wall is 0.',
      },
    },
    'crate-locked': {
      beat: 2,
      params: { scenario: 'Crate', duration: '1 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Student pushing a wooden crate 2 m across the floor with 200 N force: force and displacement point the same way, doing positive work.',
      },
    },
    'bench-overview': {
      beat: 2,
      params: { scenario: 'Crate', duration: '1 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Crate pushed 2 m along the force, showing force and displacement aligned to produce positive work.',
      },
    },
    'ice-locked': {
      beat: 3,
      params: { scenario: 'Ice puck', duration: '1 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Puck gliding 4 m across smooth ice with F = 0 N pushing it, showing zero work done.',
      },
    },
    'carry-locked': {
      beat: 4,
      params: { scenario: 'Carry', duration: '1 min' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Student carrying a box 3 m across a level floor while pushing straight up: upward force is at 90 degrees to sideways motion, so upward work is 0.',
      },
    },
    'coach-wall-motion': {
      beat: 1,
      params: { scenario: 'Wall', duration: '1 min' },
      interactiveControls: ['scenario'],
      ariaLabel: {
        en: 'Wall test shows 0 m displacement and 0 work. Select Crate (or tap the scene) to compare with a force that actually moves an object.',
      },
      observations: {
        scenario: {
          Ready: { en: 'Standing ready at the brick wall before pushing.' },
          Wall: { en: 'Wall: F = 200 N acts, arm muscles warm up, wall moves 0 m, so work on the wall is 0.' },
          Crate: { en: 'Crate: F = 200 N moves the crate 2 m forward, so work is done only when the object moves along the force.' },
          'Ice puck': { en: 'Ice puck: puck moves 4 m with F = 0 N, so work is 0.' },
          Carry: { en: 'Carry: upward 50 N force is perpendicular to the 3 m walk, so upward work is 0.' },
        },
      },
    },
    'coach-hold-wall-lab': {
      beat: 2,
      params: { scenario: 'Crate', duration: '1 min' },
      interactiveControls: ['scenario'],
      ariaLabel: {
        en: 'Crate test currently shows work done when moving. Switch to Wall (or tap the scene) to check whether pushing a motionless wall does work.',
      },
      observations: {
        scenario: {
          Ready: { en: 'Standing ready at the brick wall.' },
          Wall: { en: 'Wall: the wall stays pinned at the chalk mark (0 m moved), so scientific work on the wall is 0 despite tired arms.' },
          Crate: { en: 'Crate: crate slides 2 m along the 200 N push, doing work.' },
          'Ice puck': { en: 'Ice puck: puck moves 4 m with F = 0 N, doing 0 work.' },
          Carry: { en: 'Carry: upward force is at right angles to sideways motion, doing 0 work.' },
        },
      },
    },
    'coach-wall-time': {
      beat: 1,
      params: { scenario: 'Wall', duration: '1 min' },
      interactiveControls: ['duration'],
      ariaLabel: {
        en: 'Clock at 1 minute while pushing the wall. Switch Push time to 10 min (or tap the clock) to see whether waiting longer adds work on the wall.',
      },
      observations: {
        duration: {
          '1 min': { en: 'At 1 min: muscles feel light effort, wall displacement is 0 m, work on wall = 0.' },
          '10 min': { en: 'At 10 min: muscles burn much more internal body energy, yet the wall still moved 0 m, so work on the wall stays 0.' },
        },
      },
    },
    'coach-ice-puck': {
      beat: 2,
      params: { scenario: 'Crate', duration: '1 min' },
      interactiveControls: ['scenario'],
      ariaLabel: {
        en: 'Currently showing Crate. Switch to Ice puck (or tap the floor) to see whether gliding with zero push does work.',
      },
      observations: {
        scenario: {
          Ready: { en: 'Standing ready at the brick wall.' },
          Wall: { en: 'Wall: 0 m displacement gives 0 work.' },
          Crate: { en: 'Crate: 200 N push moves the crate 2 m, doing work.' },
          'Ice puck': { en: 'Ice puck: the puck glides 4 m smoothly with F = 0 N pushing it, so work is 0.' },
          Carry: { en: 'Carry: upward force perpendicular to horizontal motion gives 0 work.' },
        },
      },
    },
    'coach-carry-box': {
      beat: 2,
      params: { scenario: 'Crate', duration: '1 min' },
      interactiveControls: ['scenario'],
      ariaLabel: {
        en: 'Currently showing Crate. Switch to Carry (or tap the floor) to check upward force against sideways motion.',
      },
      observations: {
        scenario: {
          Ready: { en: 'Standing ready at the brick wall.' },
          Wall: { en: 'Wall: 0 m displacement gives 0 work.' },
          Crate: { en: 'Crate: force and motion align along the floor, doing work.' },
          'Ice puck': { en: 'Ice puck: motion with F = 0 N gives 0 work.' },
          Carry: { en: 'Carry: hands push straight up (50 N) while the box moves sideways (3 m) at 90 degrees, so upward work is 0.' },
        },
      },
    },
  };

  enter(stage) {
    const idx = Math.max(0, Math.min(SCENARIOS.length - 1, Math.trunc(Number.isFinite(stage) ? stage : 0)));
    this._scenario = SCENARIOS[idx] || 'Ready';
    this._duration = '1 min';
    this._motionT = (idx === 0 ? PUSH_S : ACTION_S) + 0.1;
  }

  applyEpisodeStateCustom(stateId) {
    this._epState = stateId;
  }

  isControlHidden(id) {
    if (this.hostRole === 'episode') return false;
    if (id === 'duration') return this._scenario !== 'Wall';
    return false;
  }

  getControlValue(id) {
    if (id === 'scenario') return this._scenario;
    if (id === 'duration') return this._duration;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'scenario') {
      this._scenario = String(v);
      if (this._applyingEpisodeState) {
        this._motionT = (this._scenario === 'Ready' ? PUSH_S : ACTION_S) + 0.1;
      } else {
        this._motionT = 0;
        this.animateFor?.(1350);
      }
    } else if (id === 'duration') {
      this._duration = String(v);
      if (this._applyingEpisodeState) {
        this._motionT = PUSH_S + 0.1;
      } else {
        this._motionT = 0;
        this.animateFor?.(1000);
      }
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (!p) return;
    if (this._guard('duration') && !this._guard('scenario')) {
      const next = this._duration === '1 min' ? '10 min' : '1 min';
      this._duration = next;
      this._motionT = 0;
      this.recordObservation('duration', next);
      this.animateFor?.(1000);
      this.requestUiUpdate?.();
      return;
    }
    if (!this._guard('scenario')) return;
    const stId = this._epState || '';
    let next = 'Wall';
    if (stId === 'coach-ice-puck') next = 'Ice puck';
    else if (stId === 'coach-carry-box') next = 'Carry';
    else if (stId === 'coach-wall-motion') next = 'Crate';
    else if (stId === 'coach-hold-wall-lab') next = 'Wall';
    else if (stId === 'observe-wall-and-crate') next = this._scenario === 'Wall' ? 'Crate' : 'Wall';
    else {
      const order = ['Wall', 'Crate', 'Ice puck', 'Carry'];
      const cur = order.indexOf(this._scenario);
      next = order[(cur + 1) % order.length];
    }
    this._scenario = next;
    this._motionT = 0;
    this.recordObservation('scenario', next);
    this.animateFor?.(1350);
    this.requestUiUpdate?.();
  }

  update(d) {
    const end = this._scenario === 'Ready' ? PUSH_S : ACTION_S;
    this._motionT = Math.min(end + 0.1, (this._motionT ?? 0) + d);
  }

  busy() {
    const end = this._scenario === 'Ready' ? PUSH_S : ACTION_S;
    return (this._motionT ?? 0) < end;
  }

  draw(ctx, c) {
    const sc = this._scenario || 'Ready';
    drawBackdrop(ctx, c, 'plain');
    drawFloor(ctx, c, FLOOR_Y, { seams: true });

    if (sc === 'Ready') {
      this._drawWallSetup(ctx, c, false);
    } else if (sc === 'Wall') {
      this._drawWallSetup(ctx, c, true);
    } else if (sc === 'Crate') {
      this._drawPushCrate(ctx, c);
    } else if (sc === 'Ice puck') {
      this._drawIcePuck(ctx, c);
    } else if (sc === 'Carry') {
      this._drawCarryBox(ctx, c);
    }

    if (this._guard('scenario')) {
      pill(ctx, c, 'Tap scene or choose a test below', W / 2, H - 18, { size: 16, bg: c.accent });
    } else if (this._guard('duration')) {
      pill(ctx, c, 'Tap clock or choose push time below', W / 2, H - 18, { size: 16, bg: c.accent });
    }
  }

  _drawWall(ctx, c) {
    const brick = c.s6;
    const mortar = mix(c.bgSurface, c.label, 0.18);
    const h = FLOOR_Y - WALL_TOP;
    ctx.save();
    drawShadow(ctx, c, (WALL_X + WALL_R) / 2, FLOOR_Y + 2, (WALL_R - WALL_X) * 0.56, 8, 0.8);
    rr(ctx, WALL_X, WALL_TOP, WALL_R - WALL_X, h, 3);
    ctx.fillStyle = mortar;
    ctx.fill();
    ctx.save();
    rr(ctx, WALL_X, WALL_TOP, WALL_R - WALL_X, h, 3);
    ctx.clip();
    let row = 0;
    for (let y = WALL_TOP; y < FLOOR_Y; y += BRICK_H, row++) {
      const off = row % 2 ? -BRICK_W / 2 : 0;
      for (let x = WALL_X + off; x < WALL_R; x += BRICK_W) {
        const k = ((row * 7 + Math.round((x - WALL_X) / BRICK_W) * 3) % 5) / 5;
        const col = mix(brick, darken(brick, 0.25), k * 0.5);
        const bx = x + 2;
        const by = y + 2;
        const bw = BRICK_W - 4;
        const bh = BRICK_H - 4;
        rr(ctx, bx, by, bw, bh, 3);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = alpha(darken(col, 0.22), 0.7);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = darken(brick, 0.45);
    ctx.lineWidth = 3;
    rr(ctx, WALL_X, WALL_TOP, WALL_R - WALL_X, h, 3);
    ctx.stroke();
    rr(ctx, WALL_X - 8, WALL_TOP - 12, WALL_R - WALL_X + 16, 14, 4);
    ctx.fillStyle = mix(c.stroke, c.bgSurface, 0.35);
    ctx.fill();
    ctx.strokeStyle = darken(c.stroke, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawClock(ctx, c, mins) {
    const cx = 114;
    const cy = 108;
    const r = 28;
    ctx.save();
    ctx.fillStyle = c.bgSurface;
    ctx.strokeStyle = darken(c.stroke, 0.3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = c.labelMuted;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5), 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const frac = mins === '10 min' ? 10 / 12 : 1 / 12;
    ctx.fillStyle = alpha(c.flame, mins === '10 min' ? 0.35 : 0.22);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r - 5, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    const ang = -Math.PI / 2 + frac * Math.PI * 2;
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * (r - 9), cy + Math.sin(ang) * (r - 9));
    ctx.stroke();
    ctx.restore();
    pill(ctx, c, mins, cx, cy + r + 20, { size: 19, bg: c.bgSurface });
  }

  _drawWallSetup(ctx, c, tested) {
    const u = tested ? inOutSine(clamp01((this._motionT ?? 0) / PUSH_S)) : 0;
    const feetX = WALL_X - 56;
    const hands = [
      { x: WALL_X - 2, y: FLOOR_Y - 96 },
      { x: WALL_X - 2, y: FLOOR_Y - 82 },
    ];
    this._drawWall(ctx, c);

    if (tested) {
      ctx.save();
      ctx.strokeStyle = c.label;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(WALL_X, WALL_TOP - 20);
      ctx.lineTo(WALL_X, FLOOR_Y + 14);
      ctx.stroke();
      ctx.restore();
    }

    drawShadow(ctx, c, feetX + 24, FLOOR_Y + 2, 52, 8);
    const spec = figureFor(this, {
      role: 'student',
      pose: { name: 'push', lean: 3 + u * 4 },
      x: feetX,
      y: FLOOR_Y,
      height: FIG_H,
      facing: 1,
      hands,
      mood: tested ? 'effort' : 'think',
    });
    const sk = drawFigure(ctx, c, spec, { ...spec.look, t: 0 });

    const fy = (hands[0].y + hands[1].y) / 2;
    const flen = tested ? 54 + 54 * u : 62;
    vectorArrow(ctx, c, WALL_X + 8, fy, { angle: 0, length: flen, col: c.accent, width: 7, head: 18 });
    pill(ctx, c, tested ? 'F = 200 N' : 'F', WALL_X + 8 + flen / 2, fy - 30, { bg: c.accent, size: 20 });

    if (!tested) {
      pill(ctx, c, 'Wall does not budge', W / 2, 32, { size: 22, bg: c.bgSurface, display: true });
      return;
    }

    const arm = sk.joints.arms[0];
    const s = arm.shoulder;
    const e = arm.elbow;
    const len = Math.hypot(e.x - s.x, e.y - s.y);
    const rings = this._duration === '10 min' ? 3 : 1;
    ctx.save();
    ctx.translate((s.x + e.x) / 2, (s.y + e.y) / 2);
    ctx.rotate(Math.atan2(e.y - s.y, e.x - s.x));
    for (let i = rings; i >= 1; i--) {
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.48 + i * 4, 8 + i * 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = alpha(c.flame, 0.16);
      ctx.fill();
    }
    ctx.restore();

    if (this._guard('duration') || this._duration === '10 min') {
      this._drawClock(ctx, c, this._duration);
    }

    pill(ctx, c, 'muscles warm (body energy)', sk.joints.arms[0].shoulder.x - 36, WALL_TOP + 10, { bg: c.flame, size: 18 });
    pill(ctx, c, 'moved: 0 m', WALL_X + 120, WALL_TOP - 30, { bg: c.s2, size: 19 });
    drawWorkCounter(ctx, c, { x: 184, y: 36, text: 'work on wall = 0', size: 22, tone: 's1' });
  }

  _drawPushCrate(ctx, c) {
    const u = inOutSine(clamp01((this._motionT ?? 0) / ACTION_S));
    const xStart = 296;
    const xEnd = 524;
    const cx = lerp(xStart, xEnd, u);
    const cw = 80;
    const ch = 68;

    if (u > 0.08) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = c.labelMuted;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      rr(ctx, xStart - cw / 2, FLOOR_Y - ch, cw, ch, 4);
      ctx.stroke();
      ctx.restore();
    }

    drawCrate(ctx, c, { x: cx, y: FLOOR_Y, w: cw, h: ch, kind: 'crate' });
    const hands = [
      { x: cx - cw / 2 + 2, y: FLOOR_Y - ch * 0.62 },
      { x: cx - cw / 2 + 2, y: FLOOR_Y - ch * 0.46 },
    ];
    const spec = figureFor(this, {
      role: 'student',
      pose: { name: 'push', lean: 6 },
      x: cx - cw / 2 - 58,
      y: FLOOR_Y,
      height: FIG_H,
      facing: 1,
      hands,
      mood: 'effort',
    });
    drawFigure(ctx, c, spec, { ...spec.look, t: 0 });

    vectorArrow(ctx, c, cx - cw / 2 - 48, FLOOR_Y - ch * 0.54, { angle: 0, length: 48, col: c.accent, width: 7, head: 16 });
    pill(ctx, c, 'F = 200 N', cx + 10, FLOOR_Y - ch - 20, { bg: c.accent, size: 20 });

    if (u > 0.15) {
      displacementArrow(ctx, c, xStart, FLOOR_Y - ch - 48, cx, FLOOR_Y - ch - 48, {
        label: `s = ${(2 * u).toFixed(1)} m`,
        side: -1,
        size: 19,
      });
    }

    drawEnergyBars(ctx, c, {
      x: 636,
      y: 20,
      h: 104,
      barW: 58,
      max: 1,
      showValues: false,
      size: 20,
      bars: [{ id: 'w', label: 'work', tone: 3 }],
      values: { w: u },
    });
    drawWorkCounter(ctx, c, { x: 186, y: 36, text: u > 0.85 ? 'work > 0 (done!)' : 'work building...', size: 22, tone: 'good' });
  }

  _drawIcePuck(ctx, c) {
    const u = clamp01((this._motionT ?? 0) / ACTION_S);
    const ice = { x0: 68, x1: 712, top: 164, bot: 282 };
    const iceCol = mix(c.water, c.bgSurface, 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ice.x0 + 36, ice.top);
    ctx.lineTo(ice.x1 - 36, ice.top);
    ctx.lineTo(ice.x1, ice.bot);
    ctx.lineTo(ice.x0, ice.bot);
    ctx.closePath();
    ctx.fillStyle = iceCol;
    ctx.fill();
    ctx.strokeStyle = darken(iceCol, 0.35);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    const px0 = 156;
    const px1 = 604;
    const px = lerp(px0, px1, u);
    const py = 216;
    const step = (px1 - px0) / 3;
    for (let gx = px0; gx < px - step * 0.45; gx += step) {
      this._drawPuck(ctx, c, gx, py, 0.24);
    }
    this._drawPuck(ctx, c, px, py, 1);

    displacementArrow(ctx, c, px0, ice.bot - 14, px, ice.bot - 14, {
      label: 's = 4 m (gliding)',
      side: -1,
      size: 19,
    });
    pill(ctx, c, 'F = 0 N (no push)', 390, 128, { bg: c.s2, size: 21 });
    drawWorkCounter(ctx, c, { x: 186, y: 36, text: 'work on puck = 0', size: 22, tone: 's1' });
  }

  _drawPuck(ctx, c, x, y, a) {
    const rx = 42;
    const ry = 13;
    const th = 14;
    const rub = mix(c.label, c.bgDeep, 0.25);
    ctx.save();
    ctx.globalAlpha *= a;
    if (a === 1) drawShadow(ctx, c, x, y + th + 3, rx + 4, 7);
    ctx.beginPath();
    ctx.ellipse(x, y + th, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(x - rx, y);
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = darken(rub, 0.25);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = rub;
    ctx.fill();
    ctx.restore();
  }

  _drawCarryBox(ctx, c) {
    const u = inOutSine(clamp01((this._motionT ?? 0) / ACTION_S));
    const fx = lerp(164, 434, u);
    const bw = 80;
    const bh = 54;
    const boxX = fx + 54;
    const boxBot = FLOOR_Y - 66;

    drawShadow(ctx, c, fx + 16, FLOOR_Y + 2, 46, 8);
    const walking = u > 0.02 && u < 0.98;
    const spec = figureFor(this, {
      role: 'student',
      x: fx,
      y: FLOOR_Y,
      height: FIG_H,
      facing: 1,
      pose: walking ? { name: 'walk', phase: walkPhase((434 - 164) * u, FIG_H, 'walk') } : 'carry',
      hands: [
        { x: boxX - bw * 0.35, y: boxBot - bh * 0.4 },
        { x: boxX - bw * 0.2, y: boxBot - bh * 0.5 },
      ],
      look: { hairStyle: 'braid', outfit: 'kurti', bottomStyle: 'trousers', top: c.s5 },
    });
    drawFigure(ctx, c, spec, { ...spec.look, t: 0 }, {
      between: () => drawCrate(ctx, c, { x: boxX, y: boxBot, w: bw, h: bh, kind: 'carton', held: true }),
    });

    const ox = boxX + bw / 2 + 6;
    const oy = boxBot - bh;
    ctx.save();
    ctx.fillStyle = alpha(c.gold, 0.35);
    ctx.fillRect(ox, oy - 18, 18, 18);
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 18);
    ctx.lineTo(ox + 18, oy - 18);
    ctx.lineTo(ox + 18, oy);
    ctx.stroke();
    ctx.restore();

    vectorArrow(ctx, c, ox, oy, { angle: -Math.PI / 2, length: 74, col: c.accent, width: 7, head: 16 });
    pill(ctx, c, 'F up (50 N)', ox + 64, oy - 64, { bg: c.accent, size: 19 });
    displacementArrow(ctx, c, ox, oy, ox + 124, oy, { label: 's sideways (3 m)', side: 1, size: 19 });

    drawWorkCounter(ctx, c, { x: 196, y: 36, text: 'upward work = 0', size: 22, tone: 's1' });
  }
}
