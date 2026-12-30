import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  COLOR_TOKEN_MAP, drawBackdrop, pill, font,
  alpha, darken, lighten, mix, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawCar } from 'simulations/base/kit/SimVehicles.js';

const W = 760;
const H = 356;
const TESTS = ['Ready', 'v vs 2v', '2m at v', '1-sec steps'];
const BEAT_STEP_MAP = TESTS.map((_, idx) => [{ idx, dwellMs: null }]);

const TOP_GY = 136;
const BOT_GY = 258;
const X0 = 92;
const PX_PER_M = 10.6; // 0..40 m -> 92..516, cleanly left of energy panel (starts at 588)
const CAR_L = 100;
const READY_S = 1.1;
const BRAKE_S = 1.4;

export class SpeedEnergyLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static BEAT_STEP_MAP = BEAT_STEP_MAP;
  static CONTROLS_IN_SIGHT = true;
  static ARIA_LABEL = 'Two road lanes comparing stopping distances and kinetic energy bars under identical brakes: car at speed v stops in 10 m (1 unit), car at twice speed 2v stops in 40 m (4 units), and doubled mass 2m at speed v stops in 20 m (2 units).';

  static CONTROLS = [
    {
      id: 'test',
      type: 'segmented',
      label: 'Braking test',
      options: TESTS,
      value: 'Ready',
    },
  ];

  static EPISODE_STATES = {
    'setup-cars': {
      beat: 0,
      params: { test: 'Ready' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Two identical cars side by side at the start line: top car at speed v and bottom car at twice the speed 2v. No stopping distances or energy values are shown yet.',
      },
    },
    'observe-brake': {
      beat: 0,
      params: { test: 'Ready' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'Two identical cars ready at the start line. Select v vs 2v (or tap the road) to brake both cars with identical steady brakes and compare stopping distances.',
      },
      observations: {
        test: {
          Ready: { en: 'Both cars approach the 0 m braking line at v and 2v.' },
          'v vs 2v': { en: 'Same brakes on both cars: the v car stops at 10 m (1 energy unit), while the 2v car slides all the way to 40 m (4 energy units).' },
          '2m at v': { en: 'Doubling mass at speed v (2m, v) stops at 20 m (2 energy units), twice as far as 1m at v.' },
          '1-sec steps': { en: 'Equal-second ghosts: the v car stops in 2 seconds (10 m); the 2v car needs 4 seconds (twice the time at twice the average speed = 40 m).' },
        },
      },
    },
    'brake-v-2v-locked': {
      beat: 1,
      params: { test: 'v vs 2v' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Braking test result: v car stopped at 10 m (1 unit) and 2v car stopped at 40 m (4 units) under identical brakes.',
      },
    },
    'coach-steps': {
      beat: 1,
      params: { test: 'v vs 2v' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'Compare the 10 m and 40 m stops. Choose 1-sec steps (or tap the road) to see where each car is after every second of braking.',
      },
      observations: {
        test: {
          Ready: { en: 'Cars lined up before braking.' },
          'v vs 2v': { en: 'The v car stopped in 10 m; the 2v car stopped in 40 m.' },
          '2m at v': { en: '2m at v stopped in 20 m (2 units).' },
          '1-sec steps': { en: '1-second steps show why: 2v starts twice as fast AND takes twice as many seconds to stop (4 s vs 2 s), covering 4 times the distance (40 m).' },
        },
      },
    },
    'steps-locked': {
      beat: 3,
      params: { test: '1-sec steps' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Equal-second brake marks: v car takes 2 seconds (10 m) while 2v car takes 4 seconds at double average speed (40 m).',
      },
    },
    'coach-mass': {
      beat: 1,
      params: { test: 'v vs 2v' },
      interactiveControls: ['test'],
      ariaLabel: {
        en: 'Select 2m at v (or tap the lower lane) to see how doubling mass at the same speed compares with doubling speed.',
      },
      observations: {
        test: {
          Ready: { en: 'Cars ready before braking.' },
          'v vs 2v': { en: 'Doubling speed at equal mass gave 40 m (4 units).' },
          '2m at v': { en: 'Doubling mass at speed v (two cars side by side) stops in 20 m (2 units) — twice the energy of 1m at v, not four times and not equal.' },
          '1-sec steps': { en: 'Equal-second steps for v vs 2v.' },
        },
      },
    },
    'mass-locked': {
      beat: 2,
      params: { test: '2m at v' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Comparison of 1m at v (10 m, 1 unit) against 2m at v (20 m, 2 units): doubling mass doubles kinetic energy.',
      },
    },
  };

  enter(stage) {
    const idx = Math.max(0, Math.min(TESTS.length - 1, Math.trunc(Number.isFinite(stage) ? stage : 0)));
    this._test = TESTS[idx] || 'Ready';
    this._motionT = (idx === 0 ? READY_S : BRAKE_S) + 0.1;
  }

  applyEpisodeStateCustom(stateId) {
    this._epState = stateId;
  }

  getControlValue(id) {
    return id === 'test' ? this._test : super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (id !== 'test' || !this._guard('test')) return;
    this._test = String(v);
    if (this._applyingEpisodeState) {
      this._motionT = (this._test === 'Ready' ? READY_S : BRAKE_S) + 0.1;
    } else {
      this._motionT = 0;
      this.animateFor?.(1500);
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (!p || !this._guard('test')) return;
    const stId = this._epState || '';
    let next = 'v vs 2v';
    if (stId === 'coach-steps') next = '1-sec steps';
    else if (stId === 'coach-mass') next = '2m at v';
    else if (stId === 'observe-brake') next = 'v vs 2v';
    else {
      const i = TESTS.indexOf(this._test);
      next = TESTS[(i + 1) % TESTS.length];
    }
    this._test = next;
    this._motionT = 0;
    this.recordObservation('test', next);
    this.animateFor?.(1500);
    this.requestUiUpdate?.();
  }

  update(d) {
    const end = this._test === 'Ready' ? READY_S : BRAKE_S;
    this._motionT = Math.min(end + 0.1, (this._motionT ?? 0) + d);
  }

  busy() {
    const end = this._test === 'Ready' ? READY_S : BRAKE_S;
    return (this._motionT ?? 0) < end;
  }

  draw(ctx, c) {
    const mode = this._test || 'Ready';
    drawBackdrop(ctx, c, 'sky');
    this._drawScenery(ctx, c);
    this._drawLane(ctx, c, TOP_GY);
    this._drawLane(ctx, c, BOT_GY);

    if (mode === 'Ready') {
      this._drawReady(ctx, c);
    } else {
      this._drawBraking(ctx, c, mode);
    }

    if (this._guard('test')) {
      pill(ctx, c, 'Tap road or select test below', W / 2, H - 18, { size: 16, bg: c.accent });
    }
  }

  _drawScenery(ctx, c) {
    const g = mix(c.good, c.bgSurface, 0.5);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, TOP_GY + 18, W, BOT_GY - TOP_GY - 24);
    ctx.fillRect(0, BOT_GY + 18, W, H - BOT_GY - 18);
    ctx.fillStyle = darken(g, 0.16);
    ctx.fillRect(0, TOP_GY + 18, W, 6);
    ctx.fillRect(0, BOT_GY + 18, W, 6);
    ctx.restore();
  }

  _drawLane(ctx, c, gy) {
    const tar = mix(c.label, c.bgSurface, 0.62);
    ctx.save();
    ctx.fillStyle = tar;
    ctx.fillRect(0, gy - 8, W, 30);
    ctx.fillStyle = lighten(tar, 0.14);
    ctx.fillRect(0, gy - 8, W, 4);
    ctx.fillStyle = darken(tar, 0.22);
    ctx.fillRect(0, gy + 16, W, 6);
    ctx.fillStyle = alpha(c.bgSurface, 0.9);
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(X0 - 3 + (i % 2) * 5, gy - 6 + i * 7, 5, 7);
    }
    ctx.restore();
  }

  _drawScale(ctx, c, showMax) {
    const sy = BOT_GY + 30;
    ctx.save();
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(X0, sy);
    ctx.lineTo(X0 + 40 * PX_PER_M, sy);
    ctx.stroke();
    ctx.font = font(c, 800, 17, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = c.label;
    for (let m = 0; m <= showMax; m += 10) {
      const px = X0 + m * PX_PER_M;
      ctx.beginPath();
      ctx.moveTo(px, sy - 6);
      ctx.lineTo(px, sy + 6);
      ctx.stroke();
      ctx.fillText(`${m} m`, px, sy + 8);
    }
    ctx.restore();
  }

  _drawReady(ctx, c) {
    const u = clamp01((this._motionT ?? 0) / READY_S);
    pill(ctx, c, 'Identical cars moving steadily', W / 2, 26, { bg: c.bgSurface, size: 21, display: true });
    const specs = [
      { gy: TOP_GY, speed: 1, tag: 'm, v = 10 m/s', tone: 1 },
      { gy: BOT_GY, speed: 2, tag: 'm, 2v = 20 m/s', tone: 2 },
    ];
    for (const s of specs) {
      const dist = 12 * s.speed * u;
      const x = X0 + dist * PX_PER_M;
      if (u > 0.45) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        drawCar(ctx, c, { x: X0, y: s.gy, length: CAR_L, tone: s.tone, roll: 0 });
        ctx.restore();
      }
      const car = drawCar(ctx, c, { x, y: s.gy, length: CAR_L, tone: s.tone, roll: dist });
      this._streaks(ctx, c, car.rear - 8, s.gy - 28, s.speed);
      pill(ctx, c, s.tag, x, car.anchors.roof.y - 20, { bg: s.tone === 1 ? c.s1 : c.s2, size: 19 });
    }
  }

  _drawBraking(ctx, c, mode) {
    const u = clamp01((this._motionT ?? 0) / BRAKE_S);
    const prog = 2 * u - u * u;
    const isMass = mode === '2m at v';
    const isSteps = mode === '1-sec steps';

    this._drawScale(ctx, c, 40);

    const topStop = 10;
    const botStop = isMass ? 20 : 40;
    const topUnits = 1;
    const botUnits = isMass ? 2 : 4;

    const header = isMass
      ? 'Doubling mass (2m at v) doubles stopping distance'
      : isSteps
        ? '2x speed takes 2x time = 4x stopping distance'
        : 'Same steady brakes: 2x speed slides 4x farther';
    pill(ctx, c, header, 294, 26, { bg: c.bgSurface, size: 18, display: true });

    this._drawBrakingLane(ctx, c, {
      gy: TOP_GY,
      stopM: topStop,
      prog,
      u,
      tone: 1,
      tag: 'm, v',
      ghostFracs: isSteps ? [0.75, 1.0] : [],
      doubleCar: false,
      timeLabel: isSteps ? '2 s' : '',
    });

    this._drawBrakingLane(ctx, c, {
      gy: BOT_GY,
      stopM: botStop,
      prog,
      u,
      tone: isMass ? 3 : 2,
      tag: isMass ? '2m, v' : 'm, 2v',
      ghostFracs: isSteps ? [0.4375, 0.75, 0.9375, 1.0] : [],
      doubleCar: isMass,
      timeLabel: isSteps ? '4 s' : '',
    });

    const barValTop = topUnits * Math.min(1, u * 1.15);
    const barValBot = botUnits * Math.min(1, u * 1.15);
    drawEnergyBars(ctx, c, {
      x: 590,
      y: 22,
      h: 132,
      barW: 46,
      gap: 22,
      max: 4,
      showValues: u > 0.75,
      size: 19,
      title: 'work (units)',
      bars: [
        { id: 'a', label: 'v', tone: 1 },
        { id: 'b', label: isMass ? '2m, v' : '2v', tone: isMass ? 3 : 2 },
      ],
      values: { a: barValTop, b: barValBot },
    });
  }

  _drawBrakingLane(ctx, c, cfg) {
    const { gy, stopM, prog, u, tone, tag, ghostFracs, doubleCar, timeLabel } = cfg;
    const dist = stopM * prog;
    const x = X0 + dist * PX_PER_M;

    ctx.save();
    ctx.strokeStyle = alpha(c.bad, 0.45);
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(X0, gy + 8);
    ctx.lineTo(x, gy + 8);
    ctx.stroke();
    ctx.restore();

    for (const f of ghostFracs) {
      if (prog < f - 0.02) continue;
      ctx.save();
      ctx.globalAlpha = 0.25;
      drawCar(ctx, c, { x: X0 + stopM * f * PX_PER_M, y: gy, length: CAR_L, tone, roll: stopM * f });
      ctx.restore();
    }

    if (doubleCar) {
      drawCar(ctx, c, { x: x + 14, y: gy - 12, length: CAR_L, tone, roll: dist });
    }
    const car = drawCar(ctx, c, { x: x - (doubleCar ? 6 : 0), y: gy, length: CAR_L, tone, roll: dist });

    if (u > 0.75) {
      const stopTxt = timeLabel ? `${tag}: ${stopM} m (${timeLabel})` : `${tag} stops: ${stopM} m`;
      pill(ctx, c, stopTxt, Math.min(x + 8, 492), car.anchors.roof.y - 20, { bg: c.gold, size: 18 });
    } else {
      pill(ctx, c, tag, x, car.anchors.roof.y - 20, { bg: tone === 1 ? c.s1 : tone === 3 ? c.s3 : c.s2, size: 18 });
    }
  }

  _streaks(ctx, c, x, y, k) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(c.s1, 0.55);
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const len = 16 + 14 * k - i * 4;
      ctx.beginPath();
      ctx.moveTo(x - len, y + i * 9);
      ctx.lineTo(x, y + i * 9);
      ctx.stroke();
    }
    ctx.restore();
  }
}
