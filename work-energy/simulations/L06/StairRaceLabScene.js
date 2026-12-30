import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  COLOR_TOKEN_MAP, drawBackdrop, drawFloor, drawCard, pill,
  alpha, darken, mix, rr, clamp01, inkOn,
} from 'simulations/base/kit/SimLook.js';
import { drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawFigure, figureFor, walkPhase } from 'simulations/base/kit/SimFigure.js';
import { drawStairs } from 'simulations/base/kit/SimApparatus.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';

const W = 760;
const H = 350;
const TESTS = ['Ready', 'Run vs walk', 'Check height', 'Work per sec'];
const BEAT_STEP_MAP = TESTS.map((_, idx) => [{ idx, dwellMs: null }]);

const MASS = 50;
const G = 10;
const HM = 3;
const WORK_J = MASS * G * HM; // 1500 J
const T_RUN = 10;
const T_WALK = 50;
const P_RUN = WORK_J / T_RUN;   // 150 J/s
const P_WALK = WORK_J / T_WALK; // 30 J/s

const GROUND_Y = 276;
const N = 7;
const RISE = 23;
const RUN = 18;
const TOP_Y = GROUND_Y - N * RISE; // 115 (161 px = 3 m)
const FIG_H = 84;
const MID_X = 252;
const TOP_STAND = 12;

const FLIGHTS = [
  { id: 'run', label: 'Run (10 s)', x: 52, dir: 1, secs: T_RUN, start: 26, tone: 's2', lean: 0.16 },
  { id: 'walk', label: 'Walk (50 s)', x: 452, dir: -1, secs: T_WALK, start: 478, tone: 's4', lean: 0.02 },
];

const RACE_REAL = 1.35; // settles cleanly inside 1.4s episodeSimHost budget

export class StairRaceLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static BEAT_STEP_MAP = BEAT_STEP_MAP;
  static CONTROLS_IN_SIGHT = true;
  static ARIA_LABEL = 'Two identical 3 m flights of stairs climbed by the same 50 kg student and school bag: left run takes 10 s and right walk takes 50 s. Compare total work done (1500 J) and work per second (150 J/s vs 30 J/s).';

  static CONTROLS = [
    {
      id: 'climb',
      type: 'segmented',
      label: 'Climb test',
      options: TESTS,
      value: 'Ready',
    },
  ];

  static EPISODE_STATES = {
    'setup-stairs': {
      beat: 0,
      params: { climb: 'Ready' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Same 50 kg student and school bag standing at the foot of two identical 3 m staircases: left side runs up in 10 s, right side walks up in 50 s. No work or rate values are revealed yet.',
      },
    },
    'observe-climbs': {
      beat: 0,
      params: { climb: 'Ready' },
      interactiveControls: ['climb'],
      ariaLabel: {
        en: 'Student ready at the foot of both 3 m flights. Choose Run vs walk below (or tap the stairs) to race both climbs and measure total work.',
      },
      observations: {
        climb: {
          Ready: { en: 'Both climbs ready at ground level: 50 kg load, 3 m height, 10 s run vs 50 s walk.' },
          'Run vs walk': { en: 'The 10 s run finishes much sooner than the 50 s walk, yet both reach the 3 m top and both work bars stop at the exact same 1500 J!' },
          'Check height': { en: 'Work against gravity is mgh = 50 × 10 × 3 = 1500 J — time does not change total work.' },
          'Work per sec': { en: 'Dividing 1500 J by time gives 150 J/s for the 10 s run vs 30 J/s for the 50 s walk (5× rate).' },
        },
      },
    },
    'race-locked': {
      beat: 1,
      params: { climb: 'Run vs walk' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Both climbs finished at the 3 m top: 10 s run and 50 s walk both show equal work of 1500 J.',
      },
    },
    'coach-height': {
      beat: 1,
      params: { climb: 'Run vs walk' },
      interactiveControls: ['climb'],
      ariaLabel: {
        en: 'Both climbs show 1500 J. Choose Check height (or tap the stairs) to inspect why speed and time leave mgh unchanged.',
      },
      observations: {
        climb: {
          Ready: { en: 'Climbs ready at the foot of the stairs.' },
          'Run vs walk': { en: 'Both climbs did 1500 J of work.' },
          'Check height': { en: 'Checked height: both lift 50 kg by 3 m, so Work = mgh = 1500 J has no time in it.' },
          'Work per sec': { en: 'Run gives 150 J/s vs walk 30 J/s.' },
        },
      },
    },
    'coach-walk-repeat': {
      beat: 0,
      params: { climb: 'Ready' },
      interactiveControls: ['climb'],
      ariaLabel: {
        en: 'Ready at bottom of both stairs. Choose Run vs walk (or tap the stairs) and watch both work bars at the finish.',
      },
      observations: {
        climb: {
          Ready: { en: 'Climbs ready at bottom.' },
          'Run vs walk': { en: 'Taking 50 s instead of 10 s did not push the Walk work bar past 1500 J — both stopped together at 1500 J!' },
          'Check height': { en: 'Both lift 50 kg by 3 m (1500 J).' },
          'Work per sec': { en: 'Run gives 150 J/s vs walk 30 J/s.' },
        },
      },
    },
    'observe-rate': {
      beat: 1,
      params: { climb: 'Run vs walk' },
      interactiveControls: ['climb'],
      ariaLabel: {
        en: 'Both climbs did 1500 J in different times (10 s vs 50 s). Choose Work per sec (or tap the stairs) to compare how fast each does that work.',
      },
      observations: {
        climb: {
          Ready: { en: 'Ready at bottom.' },
          'Run vs walk': { en: 'Both climbs did 1500 J in 10 s vs 50 s.' },
          'Check height': { en: 'Both lifted 50 kg up 3 m for 1500 J.' },
          'Work per sec': { en: 'Work per second is 1500 ÷ 10 = 150 J/s for the run vs 1500 ÷ 50 = 30 J/s for the walk — five times the rate!' },
        },
      },
    },
    'coach-rate': {
      beat: 2,
      params: { climb: 'Check height' },
      interactiveControls: ['climb'],
      ariaLabel: {
        en: 'Currently showing equal 1500 J work. Choose Work per sec (or tap the stairs) to compare work per second between the 10 s and 50 s climbs.',
      },
      observations: {
        climb: {
          Ready: { en: 'Ready at bottom.' },
          'Run vs walk': { en: 'Both did 1500 J.' },
          'Check height': { en: 'Both gained mgh = 1500 J.' },
          'Work per sec': { en: 'Equal work (1500 J) does NOT mean equal power: 150 J/s for 10 s is 5× the 30 J/s rate of 50 s!' },
        },
      },
    },
    'rate-locked': {
      beat: 3,
      params: { climb: 'Work per sec' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Comparison of work per second: 10 s run does 150 J/s while 50 s walk does 30 J/s — 5 times the power for the same 1500 J work.',
      },
    },
  };

  enter(stage) {
    const idx = Math.max(0, Math.min(TESTS.length - 1, Math.trunc(Number.isFinite(stage) ? stage : 0)));
    this._climb = TESTS[idx] || 'Ready';
    this._motionT = (this._climb === 'Run vs walk' ? RACE_REAL : 0.6) + 0.1;
  }

  applyEpisodeStateCustom(stateId) {
    this._epState = stateId;
  }

  getControlValue(id) {
    return id === 'climb' ? this._climb : super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (id !== 'climb') return;
    if (!this._applyingEpisodeState && !this._guard('climb')) return;
    this._climb = String(v);
    if (this._applyingEpisodeState) {
      this._motionT = (this._climb === 'Run vs walk' ? RACE_REAL : 0.6) + 0.1;
    } else {
      this._motionT = 0;
      this.animateFor?.(this._climb === 'Run vs walk' ? 1450 : 750);
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (!p || !this._guard('climb')) return;
    const stId = this._epState || '';
    let next = 'Run vs walk';
    if (stId === 'observe-rate' || stId === 'coach-rate') {
      next = 'Work per sec';
    } else if (stId === 'coach-height') {
      next = 'Check height';
    } else if (stId === 'observe-climbs' || stId === 'coach-walk-repeat') {
      next = 'Run vs walk';
    } else {
      const i = TESTS.indexOf(this._climb);
      next = TESTS[(i + 1) % TESTS.length];
    }
    this._climb = next;
    this._motionT = 0;
    this.recordObservation('climb', next);
    this.animateFor?.(next === 'Run vs walk' ? 1450 : 750);
    this.requestUiUpdate?.();
  }

  update(d) {
    const end = this._climb === 'Run vs walk' ? RACE_REAL : 0.6;
    this._motionT = Math.min(end + 0.1, (this._motionT ?? 0) + d);
  }

  busy() {
    const end = this._climb === 'Run vs walk' ? RACE_REAL : 0.6;
    return (this._motionT ?? 0) < end;
  }

  _progress(f) {
    const mode = this._climb || 'Ready';
    if (mode === 'Ready') return 0;
    if (mode !== 'Run vs walk' || reducedMotion()) return 1;
    const u = clamp01((this._motionT ?? 0) / RACE_REAL);
    const climbSec = u * T_WALK;
    return clamp01(climbSec / f.secs);
  }

  _secsShown(f) {
    const mode = this._climb || 'Ready';
    if (mode === 'Ready') return f.secs;
    if (mode !== 'Run vs walk' || reducedMotion()) return f.secs;
    const u = clamp01((this._motionT ?? 0) / RACE_REAL);
    return Math.min(f.secs, Math.round(u * T_WALK));
  }

  draw(ctx, c) {
    const mode = this._climb || 'Ready';
    drawBackdrop(ctx, c, 'plain');
    this._wall(ctx, c);
    drawFloor(ctx, c, GROUND_Y, { seams: true });

    const stairs = FLIGHTS.map((f) => drawStairs(ctx, c, {
      x: f.x, y: GROUND_Y, n: N, rise: RISE, run: RUN, dir: f.dir, rail: true,
    }));

    this._bracket(ctx, c);
    FLIGHTS.forEach((f, i) => this._climber(ctx, c, f, stairs[i]));
    FLIGHTS.forEach((f) => this._flightLabels(ctx, c, f, mode));
    this._rightPanel(ctx, c, mode);

    if (this._guard('climb')) {
      pill(ctx, c, 'Tap stairs or choose climb test below', W / 2, H - 16, { size: 16, bg: c.accent });
    }
  }

  _wall(ctx, c) {
    const wallCol = mix(c.bgSurface, c.label, 0.05);
    ctx.save();
    ctx.fillStyle = wallCol;
    ctx.fillRect(0, 0, W, GROUND_Y);
    ctx.fillStyle = mix(c.bgSurface, c.s6, 0.12);
    ctx.fillRect(0, GROUND_Y - 76, W, 76);
    ctx.fillStyle = darken(wallCol, 0.12);
    ctx.fillRect(0, GROUND_Y - 78, W, 3);
    for (const wx of [102, 344]) {
      const wy = 48;
      const ww = 54;
      const wh = 62;
      rr(ctx, wx - 4, wy - 4, ww + 8, wh + 8, 6);
      ctx.fillStyle = darken(wallCol, 0.14);
      ctx.fill();
      rr(ctx, wx, wy, ww, wh, 4);
      ctx.fillStyle = mix(c.s1, c.bgSurface, 0.62);
      ctx.fill();
      ctx.fillStyle = darken(wallCol, 0.2);
      ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
    }
    ctx.restore();
  }

  _climber(ctx, c, f, st) {
    const u = this._progress(f);
    const dist = Math.abs(f.x + f.dir * (N * RUN + TOP_STAND) - f.start);
    const x = f.start + f.dir * u * dist;
    const y = st.ground(x);
    const moving = u > 0.005 && u < 0.995;
    const pose = moving
      ? { name: 'climb', phase: walkPhase(u * dist, FIG_H, 'climb'), lean: f.lean }
      : 'stand';
    const spec = figureFor(this, {
      role: 'student',
      pose,
      x,
      y,
      height: FIG_H,
      facing: f.dir,
      i: 2,
      mood: moving && f.id === 'run' ? 'effort' : 'smile',
    });
    drawFigure(ctx, c, spec, spec.look, {
      behind: (cx, sk) => this._backpack(cx, c, sk),
      between: (cx, sk) => this._strap(cx, c, sk),
    });
  }

  _backpack(ctx, c, sk) {
    const fr = sk.joints.fr;
    const Hh = sk.height;
    const P = (u, v) => fr.at(u * Hh, v * Hh);
    const col = c.s6;
    const side = darken(col, 0.22);
    const rim = darken(col, 0.42);
    const q = [P(0.215, -0.06), P(0.215, -0.15), P(0.06, -0.155), P(0.055, -0.055)];
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(q[0].x, q[0].y);
    for (let k = 1; k < q.length; k++) ctx.lineTo(q[k].x, q[k].y);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rim;
    ctx.stroke();
    ctx.beginPath();
    const p1 = P(0.215, -0.06);
    const p2 = P(0.215, -0.15);
    const p3 = P(0.15, -0.155);
    const p4 = P(0.15, -0.06);
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fillStyle = side;
    ctx.fill();
    ctx.restore();
  }

  _strap(ctx, c, sk) {
    const fr = sk.joints.fr;
    const Hh = sk.height;
    const P = (u, v) => fr.at(u * Hh, v * Hh);
    const s0 = P(0.225, -0.04);
    const s1 = P(0.2, 0.05);
    const s2 = P(0.09, 0.03);
    const s3 = P(0.07, -0.05);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = darken(c.s6, 0.42);
    ctx.lineWidth = Math.max(2.5, Hh * 0.04);
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.bezierCurveTo(s1.x, s1.y, s2.x, s2.y, s3.x, s3.y);
    ctx.stroke();
    ctx.restore();
  }

  _bracket(ctx, c) {
    const x = MID_X;
    ctx.save();
    ctx.strokeStyle = alpha(c.gold, 0.85);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(FLIGHTS[0].x + N * RUN + 14, TOP_Y);
    ctx.lineTo(FLIGHTS[1].x - N * RUN - 14, TOP_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x, TOP_Y);
    ctx.moveTo(x - 8, GROUND_Y);
    ctx.lineTo(x + 8, GROUND_Y);
    ctx.moveTo(x - 8, TOP_Y);
    ctx.lineTo(x + 8, TOP_Y);
    ctx.stroke();
    ctx.restore();
    pill(ctx, c, '3 m', x, (GROUND_Y + TOP_Y) / 2 + 12, { bg: c.gold, size: 22 });
  }

  _flightLabels(ctx, c, f, mode) {
    const cx = f.x + f.dir * (N * RUN) / 2;
    const secs = this._secsShown(f);
    const done = mode !== 'Run vs walk' || this._progress(f) >= 0.99;
    pill(ctx, c, f.id === 'run' ? 'Run' : 'Walk', cx, GROUND_Y + 20, { bg: c[f.tone], size: 20 });
    const tx = f.x + f.dir * 12;
    const ty = 22;
    pill(ctx, c, `${secs} s`, tx, ty, {
      bg: mode === 'Ready' ? c.bgSurface : done ? c[f.tone] : c.bgSurface,
      ink: mode === 'Ready' || !done ? c.label : inkOn(c, c[f.tone]),
      size: 21,
    });
  }

  _rightPanel(ctx, c, mode) {
    if (mode === 'Ready') {
      drawCard(ctx, c, 492, 18, 250, 256, 1);
      pill(ctx, c, 'Same load & stairs', 617, 46, { bg: c.bgSurface, size: 18, display: true });
      pill(ctx, c, 'Mass: 50 kg  |  Height: 3 m', 617, 108, { bg: c.bgSurface, size: 16 });
      pill(ctx, c, 'Run: 10 s  |  Walk: 50 s', 617, 160, { bg: c.bgSurface, size: 16 });
      pill(ctx, c, 'Ready to climb', 617, 232, { bg: c.s1, size: 17 });
      return;
    }

    if (mode === 'Work per sec') {
      pill(ctx, c, 'Work per second (rate)', 617, 22, { bg: c.bgSurface, size: 18, display: true });
      const u = clamp01((this._motionT ?? 0) / 0.55);
      drawEnergyBars(ctx, c, {
        x: 504,
        y: 44,
        h: 112,
        barW: 62,
        gap: 42,
        max: 150,
        showValues: true,
        units: ' J/s',
        size: 19,
        bars: [
          { id: 'run', label: 'Run', tone: 2 },
          { id: 'walk', label: 'Walk', tone: 4 },
        ],
        values: { run: Math.round(P_RUN * u), walk: Math.round(P_WALK * u) },
      });
      pill(ctx, c, 'Same 1500 J \u2192 5\u00d7 rate!', 617, 266, { bg: c.good, size: 17 });
      return;
    }

    const wRun = Math.round(WORK_J * this._progress(FLIGHTS[0]));
    const wWalk = Math.round(WORK_J * this._progress(FLIGHTS[1]));
    const isHeight = mode === 'Check height';
    pill(ctx, c, isHeight ? 'Work = mgh (no time!)' : 'Work done (J)', 617, 22, { bg: c.bgSurface, size: 18, display: true });
    drawEnergyBars(ctx, c, {
      x: 504,
      y: 44,
      h: 112,
      barW: 62,
      gap: 42,
      max: 1500,
      total: 1500,
      showValues: true,
      units: ' J',
      size: 19,
      bars: [
        { id: 'run', label: 'Run', tone: 2 },
        { id: 'walk', label: 'Walk', tone: 4 },
      ],
      values: { run: wRun, walk: wWalk },
    });

    const settled = mode === 'Check height' || this._progress(FLIGHTS[1]) >= 0.99;
    if (settled) {
      pill(ctx, c, isHeight ? '50 × 10 × 3 = 1500 J each' : 'Both do 1500 J work!', 617, 266, {
        bg: c.good, size: 17,
      });
    }
  }
}
