import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, drawBackdrop, drawVignette, pill, chipSize,
  mix, alpha, darken, rr, font, clamp,
} from 'simulations/base/kit/SimLook.js';
import { drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawCar } from 'simulations/base/kit/SimVehicles.js';
import { trackSpec, drawTrack } from 'simulations/base/kit/SimTrack.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

// CarPowerProblemScene - q-l06-p01, two cars, one job (P-144 decision problem).
// Two cars of the same mass start from rest on a level road and speed up to the same top speed;
// car A takes tA, car B takes tB. The decision-problem@1 plugin drives it by a plain state:
// applyState({ params, upTo, run, compare, play }).
//   s1  one second at top speed: how far each car goes in that second is its speed in m/s
//   s2  car A speeds up from rest: its bar shows the kinetic energy its engine has given it
//   s3  car B (and car A): each engine at its own power; the bars rise by that many joules each second
//   near lane       the learner's chosen method, else the true run
//   far lane        the true run, outlined, with "really" pills, when the method's claim differs;
//                   car A beside car B in the true race; or the what-if run, ringed (series 5)
// The motion is drawn at a steady power (K grows evenly with time), so the bar's rise each second is
// the power the text names. Ride structure adapted from simulations/L03/BrakeTestScene.js.
// No controls in the canvas; never celebrates.

const T_MAX = 4.4;             // s, the longest a state plays (busy() ends well under 6 s)
const T_MIN = 1.6;             // s, the shortest a run is drawn (the one-second run is slowed to this)
const X0 = 116;                // px of the start line (0 m)
const X1 = 652;                // px of the far end of the drawn road
const ROAD_X0 = 14;            // px of the near end of the drawn road (left of the start line)
const ROAD_Y = 382;
const DEPTH = 76;
const ROAD_TOP = ROAD_Y - DEPTH / 2, ROAD_BOT = ROAD_Y + DEPTH / 2;
const FAR_Y = ROAD_Y - 16;
const NEAR_Y = ROAD_Y + 32;
const CAR_L = 84;
const ROW_FAR = 274, ROW_NEAR = 309;
const CHIP_Y = 470;
const CHIP = 18;
const CARD_X = 470, CARD2_X = 274, CARD_Y = 12;
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const SIZE = 19;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const fmt2 = (x) => String(Math.round(x * 100) / 100);
const fin = (v) => Number.isFinite(v);

export class CarPowerProblemScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A level road seen from the side, with a start line. Two cars of the same mass, marked A and B, wait on two lanes. A panel at the top left reads each car\'s time and speed. In the first step both cars run for one second at their top speed, and the distance each covers in that second is its speed in metres per second. In the later steps each car speeds up from rest, and cards at the top right show its kinetic energy as bars that rise by the same amount each second: that rise is the engine\'s power. When a method is tried, the near car follows that method; if the method is wrong, an outlined car marked really shows what truly happens. A what-if choice adds a ringed car with its own bar.';

  static METHODS = {
    kmh: { step: 's1' }, conv: { step: 's1' }, vdt: { step: 's1' },
    half: { step: 's2' }, nohalf: { step: 's2' }, fd: { step: 's2' },
    sametime: { step: 's3' }, morework: { step: 's3' }, wtb: { step: 's3' },
  };

  static PARAMS = { m: 1200, vk: 54, tA: 10, tB: 6 };

  static UNITS = { v: 'm/s', W: 'J', Wk: 'kJ', PA: 'W', PB: 'W', WB: 'J', vA: 'm/s', vB: 'm/s', tBrun: 's' };

  static LABELS = {
    v: 'top speed', W: 'work by car A\'s engine', Wk: 'work by car A\'s engine', PA: 'power of car A',
    PB: 'power of car B', WB: 'work by car B\'s engine', vA: 'speed car A ends at', vB: 'speed car B ends at',
    tBrun: 'time car B takes',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys). vdt, fd: { dead }.
   * from: { v } runs steps 2-3 from the learner's speed (ECF); from: { W } runs step 3 from the learner's work.
   * vk is the top speed in km/h (a given); v is it in m/s. W is the work by car A's engine (J), WB car B's.
   * PA, PB in W. tBrun: the time car B takes to reach its end speed at power PB. vA, vB: the speed each car ends
   * at with the work the method gives it. No key is ever null: every world here has a value for each.
   */
  static outcome(params = {}) {
    const p = { ...CarPowerProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`car power outcome: param ${k} is not a number`);
      return v;
    };
    const m = n('m'), vk = n('vk'), tA = n('tA'), tB = n('tB');
    if (!(m > 0) || !(vk > 0) || !(tA > 0) || !(tB > 0)) throw new Error('car power outcome: m, vk, tA and tB must be > 0');
    if (method && !CarPowerProblemScene.METHODS[method]) throw new Error(`car power outcome: unknown method ${method}`);
    if (method === 'vdt') return { dead: 'no-distance' };
    if (method === 'fd') return { dead: 'no-force' };
    const ecf = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Math.abs(Number(from[k])) : null);

    const hour = 3600, kmM = 1000, f36 = 3.6;
    const mPerHour = vk * kmM;
    // step 1: the top speed in m/s
    let v = mPerHour / hour;
    if (method === 'kmh') v = vk;
    if (ecf('v') != null) v = ecf('v');
    const v2 = v * v;
    // step 2: the work by car A's engine = the kinetic energy it gains from rest
    let W = 0.5 * m * v2;
    if (method === 'nohalf') W = m * v2;
    if (ecf('W') != null) W = ecf('W');
    const vA = Math.sqrt((2 * W) / m);
    const PA = W / tA;
    // step 3: car B, same mass, same top speed
    let WB = W;
    let PB = W / tB;
    if (method === 'sametime') PB = W / tA;
    if (method === 'morework') { WB = (W * tA) / tB; PB = WB / tB; }
    const tBrun = WB / PB;
    const vB = Math.sqrt((2 * WB) / m);
    return {
      hour, kmM, f36, mPerHour, v, v2, W, Wk: W / 1000, vA, PA, WB, WBk: WB / 1000, PB, tBrun, vB,
    };
  }

  constructor(container, config) {
    super(container, config);
    this._cpCancels = [];
    this._cpView = buildView(null);
    this._cpT = this._cpView.T;
    this._cpKey = null;
    this._cpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    for (const cancel of this._cpCancels) { try { cancel(); } catch { /* already gone */ } }
    this._cpCancels = [];
    const v = buildView(state);
    this._cpView = v;
    const play = !!state?.play && !reducedMotion() && v.T > 0;
    this._cpT = play ? 0 : v.T;
    this._cpKey = stateKey(state || {});
    this._cpSent = false;
    if (!play) this._cpSettle();
    this.animateFor?.(play ? v.T * 1000 + 600 : 400);
  }

  busy() { return !!this._cpView && this._cpT < this._cpView.T; }

  heroPoint() {
    const v = this._cpView;
    if (!v) return null;
    const at = posOf(v.near.ride, this._cpT, v.TS);
    return { x: v.S.toPx(at.x) - CAR_L / 2, y: NEAR_Y - 22 };
  }

  update(d) {
    if (!this._cpView || this._cpT >= this._cpView.T) return;
    this._cpT = Math.min(this._cpView.T, this._cpT + d);
    if (this._cpT >= this._cpView.T) this._cpSettle();
  }

  _cpSettle() {
    if (this._cpSent || this._cpKey == null) return;
    this._cpSent = true;
    emitState(this, this._cpKey);
  }

  // -- drawing -------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._cpView;
    const t = this._cpT;
    const settled = t >= v.T;
    const near = posOf(v.near.ride, t, v.TS);
    const far = v.far && !v.far.dead ? posOf(v.far.ride, t, v.TS) : null;
    drawBackdrop(ctx, c, 'dots', { setting: 'field' });
    this._cpLand(ctx, c);
    this._cpRoad(ctx, c, v, settled);
    if (far) this._cpCar(ctx, c, v, v.far, far, 'far');
    this._cpCar(ctx, c, v, v.near, near, 'near');
    drawVignette(ctx, c, 0.55);
    this._cpPills(ctx, c, v, near, far, settled);
    this._cpPanel(ctx, c, v, near, far);
    if (v.cards) this._cpCards(ctx, c, v, near, far);
    if (v.dead) this._cpDead(ctx, c, v.dead);
  }

  _cpLand(ctx, c) {
    const leaf = mix(c.s3, c.setGroundFar, 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, ROAD_TOP);
    for (let x = 0; x <= W; x += 24) ctx.quadraticCurveTo(x + 12, ROAD_TOP - 30 - 6 * Math.sin(x * 0.05), x + 24, ROAD_TOP - 22);
    ctx.lineTo(W, ROAD_TOP); ctx.closePath();
    ctx.fillStyle = mix(leaf, c.bgSurface, 0.35); ctx.fill();
    const grass = mix(c.setGround, c.s3, 0.3);
    ctx.fillStyle = grass;
    ctx.fillRect(0, ROAD_TOP - 10, W, H - ROAD_TOP + 10);
    ctx.fillStyle = darken(grass, 0.08);
    ctx.fillRect(0, ROAD_BOT + 6, W, H - ROAD_BOT - 6);
    ctx.restore();
  }

  _cpRoad(ctx, c, v, settled) {
    const S = v.S;
    drawTrack(ctx, c, S, { kind: 'road', depth: DEPTH, ticks: false });
    // the start line (step 1: where the one second of timing starts)
    const x0 = S.toPx(0);
    ctx.save();
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 ? c.raised : c.label;
      ctx.fillRect(x0 - 3, ROAD_TOP + 2 + i * ((DEPTH - 4) / 6), 6, (DEPTH - 4) / 6);
    }
    ctx.restore();
    // metre ticks along the near edge; numbers only in step 1, where the distance in one second is the reading
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.font = font(c, 700, 16, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = ROAD_BOT + 14;
    const every = S.to > 90 ? 20 : 10;
    const busy = settled ? v.chips : [];
    for (let mtr = 0; mtr <= S.to + 1e-9; mtr += every / 2) {
      const x = S.toPx(mtr), major = Math.abs(mtr % every) < 1e-9;
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, ty + (major ? 10 : 5)); ctx.stroke();
      if (v.metres && major && !busy.some((ch) => Math.abs(ch.x - x) < ch.w / 2 + 18)) {
        ctx.fillStyle = c.labelMuted;
        ctx.fillText(mtr === 0 ? '0 m' : String(mtr), x, CHIP_Y);
      }
    }
    ctx.restore();
    if (!settled) return;
    for (const ch of v.chips) {
      if (ch.dashed) {
        const { w, h } = chipSize(ctx, c, ch.text, CHIP, true);
        ctx.save();
        rr(ctx, ch.x - w / 2, CHIP_Y - h / 2, w, h, h / 2);
        ctx.fillStyle = c.raised; ctx.fill();
        ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = font(c, 800, CHIP, true); ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ch.text, ch.x, CHIP_Y + 1);
        ctx.restore();
      } else pill(ctx, c, ch.text, ch.x, CHIP_Y, { bg: ch.bg(c), size: CHIP, display: true });
      ctx.save();
      ctx.strokeStyle = alpha(c.label, 0.6); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ch.at, ROAD_BOT + 2); ctx.lineTo(ch.at, ROAD_BOT + 10); ctx.stroke();
      ctx.restore();
    }
  }

  // One car. lane 'near' | 'far'; car.kind: 'main' | 'ghost' | 'other' | 'cmp'
  _cpCar(ctx, c, v, car, at, lane) {
    const nose = v.S.toPx(at.x);
    const cx = nose - CAR_L / 2;
    const gy = lane === 'near' ? NEAR_Y : FAR_Y;
    const kind = car.kind;
    if (kind === 'ghost') {
      ctx.save();
      ctx.globalAlpha *= 0.32;
      drawCar(ctx, c, { x: cx, y: gy, length: CAR_L, tone: 'label', roll: at.x, label: car.name });
      ctx.restore();
      ctx.save();
      carPath(ctx, cx, gy, CAR_L);
      ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    } else {
      // each car keeps its own colour in every step: car A green, car B gold; the what-if car series 5
      const tone = kind === 'cmp' ? 5 : car.name === 'A' ? 3 : 'gold';
      drawCar(ctx, c, { x: cx, y: gy, length: CAR_L, tone, roll: at.x, label: car.name });
    }
    if (kind === 'cmp') {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, gy - 20, CAR_L * 0.62, 34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.restore();
    }
    // the speed arrow from the nose: its length is the speed
    const spd = at.v;
    if (spd > 0.15) {
      const L = Math.min(150, spd * 2.6);
      const y = gy - 26;
      ctx.save();
      ctx.strokeStyle = kind === 'ghost' ? alpha(c.label, 0.75) : kind === 'cmp' ? c.s5 : car.name === 'A' ? darken(c.s3, 0.15) : darken(c.gold, 0.25);
      ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 4; ctx.lineCap = 'round';
      if (kind === 'ghost') ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(nose + 4, y); ctx.lineTo(nose + 4 + L - 8, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(nose + 4 + L + 4, y); ctx.lineTo(nose + L - 8, y - 7); ctx.lineTo(nose + L - 8, y + 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // Pills over the cars, once settled: the step's reading for each car.
  _cpPills(ctx, c, v, near, far, settled) {
    if (!settled) return;
    const S = v.S;
    const put = (text, at, row, bg) => {
      const { w } = chipSize(ctx, c, text, SIZE, true);
      const right = clamp(S.toPx(at.x) + 6, w + 8, W - 8);
      pill(ctx, c, text, right - w / 2, row, { bg, size: SIZE, display: true });
    };
    const join = (a, b) => (a ? `${a}: ${b}` : b);
    const carBg = (car) => (car.name === 'A' ? mix(c.s3, c.raised, 0.35) : c.gold);
    if (!v.dead && v.near.read) put(join(v.near.who, v.near.read(near)), near, ROW_NEAR, carBg(v.near));
    if (far && v.far.read) {
      const bg = v.far.kind === 'cmp' ? c.s5 : v.far.kind === 'other' ? carBg(v.far) : c.label;
      put(join(v.far.who, v.far.read(far)), far, ROW_FAR, bg);
    } else if (v.far?.dead) {
      pill(ctx, c, 'what if: a dead end', 380, ROW_FAR, { bg: c.s5, size: SIZE, display: true });
    }
  }

  // The read-out panel: time and speed of each car, as it moves.
  _cpPanel(ctx, c, v, near, far) {
    const x = 12, y = CARD_Y, w = 250;
    const two = !!far;
    const h = 44 + 2 * 34 + 8;
    ctx.save();
    rr(ctx, x, y + 4, w, h, 14); ctx.fillStyle = darken(c.raised, 0.3); ctx.fill();
    rr(ctx, x, y, w, h, 14); ctx.fillStyle = c.raised; ctx.fill();
    ctx.strokeStyle = mix(c.raised, c.stroke, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textBaseline = 'middle';
    const colA = two ? x + 156 : x + 228, colB = x + 238;
    const farInk = v.far?.kind === 'cmp' ? c.s5ink : c.label;
    ctx.font = font(c, 800, 18, true);
    ctx.textAlign = 'right';
    ctx.fillStyle = c.label; ctx.fillText(v.near.head, colA, y + 24);
    if (two) { ctx.fillStyle = farInk; ctx.fillText(v.far.head, colB, y + 24); }
    const line = (label, i, a, b) => {
      const ly = y + 56 + i * 34;
      ctx.textAlign = 'left'; ctx.font = font(c, 700, 17, true); ctx.fillStyle = c.labelMuted;
      ctx.fillText(label, x + 14, ly);
      ctx.textAlign = 'right'; ctx.font = font(c, 800, 19, true); ctx.fillStyle = c.label;
      ctx.fillText(a, colA, ly);
      if (two) { ctx.fillStyle = farInk; ctx.fillText(b, colB, ly); }
    };
    line('time', 0, `${fmt2(near.t)} s`, far ? `${fmt2(far.t)} s` : '');
    line('speed', 1, `${fmt2(near.v)} m/s`, far ? `${fmt2(far.v)} m/s` : '');
    ctx.restore();
  }

  // The energy cards: each car's kinetic energy (kJ); it rises by the engine's power every second.
  _cpCards(ctx, c, v, near, far) {
    const one = v.cards.one, two = v.cards.two;
    const val = (bars, rides) => {
      const o = {};
      bars.forEach((b, i) => { o[b.id] = rides[i] / 1000; });
      return o;
    };
    const kOf = (who) => (who === 'near' ? near.K : who === 'far' && far ? far.K : 0);
    const max = v.cards.max / 1000 * 1.06;
    const bh = 92;
    drawEnergyBars(ctx, c, {
      x: CARD_X, y: CARD_Y, h: bh, barW: 36, gap: 24, max, showValues: true, size: SIZE, title: one.title,
      bars: one.bars, values: val(one.bars, one.bars.map((b) => kOf(b.who))),
    });
    if (!two) return;
    const r2 = drawEnergyBars(ctx, c, {
      x: CARD2_X, y: CARD_Y, h: bh, barW: 36, gap: 24, max, showValues: !!far, size: SIZE, title: two.title,
      bars: two.bars, values: val(two.bars, two.bars.map((b) => kOf(b.who))),
    });
    ctx.save();
    rr(ctx, r2.x0 - 4, r2.y0 - 4, r2.w + 8, r2.h + 8, 17);
    if (two.cmp) { ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5; }
    else { ctx.setLineDash([7, 5]); ctx.strokeStyle = c.label; ctx.lineWidth = 3; }
    ctx.stroke();
    ctx.restore();
  }

  // A dead end: a disc with a question mark and what is missing.
  _cpDead(ctx, c, dead) {
    const x = 132, y = 206, r = 34;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = mix(c.label, c.bgSurface, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c.raised; ctx.fill();
    ctx.font = font(c, 800, 30, true); ctx.fillStyle = c.warning; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 2);
    ctx.restore();
    const text = dead === 'no-distance' ? 'distance covered: not given' : 'engine force and distance: not given';
    pill(ctx, c, text, 200, 262, { bg: c.label, size: SIZE, display: true });
  }
}

function carPath(ctx, x, y, L) {
  const pts = [[-0.5, -0.1], [-0.5, -0.3], [-0.31, -0.33], [-0.22, -0.52], [0.07, -0.52], [0.24, -0.34], [0.48, -0.3], [0.5, -0.1]];
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * L, y + py * L) : ctx.moveTo(x + px * L, y + py * L)));
  ctx.closePath();
  for (const wx of [-0.31, 0.31]) { ctx.moveTo(x + wx * L + 0.105 * L, y - 0.105 * L); ctx.arc(x + wx * L, y - 0.105 * L, 0.105 * L, 0, Math.PI * 2); }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -------------------------

function worldOf(params) {
  const P = { ...CarPowerProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  P.m = clamp(P.m > 0 ? P.m : CarPowerProblemScene.PARAMS.m, 100, 5000);
  P.vk = clamp(P.vk > 0 ? P.vk : CarPowerProblemScene.PARAMS.vk, 5, 150);
  P.tA = clamp(P.tA > 0 ? P.tA : CarPowerProblemScene.PARAMS.tA, 1, 30);
  P.tB = clamp(P.tB > 0 ? P.tB : CarPowerProblemScene.PARAMS.tB, 1, 30);
  return P;
}

const safeOutcome = (p) => { try { return CarPowerProblemScene.outcome(p); } catch { return null; } };

// Rides (model time t in s): 'rest' stays at 0 m; 'cruise' runs at speed vs for one second;
// 'power' speeds up from rest at a steady power Pw (W) for T s, so K = Pw t and v = sqrt(2 K / m).
const rest = () => ({ kind: 'rest', T: 0 });
const cruise = (vs) => ({ kind: 'cruise', T: 1, vs });
const power = (Pw, T, m) => ({ kind: 'power', T, Pw, m });

function posOf(r, t, TS) {
  const tt = Math.min(r.T, Math.max(0, t * TS));
  if (r.kind === 'cruise') return { x: r.vs * tt, v: r.vs, K: 0, t: tt };
  if (r.kind === 'power') {
    const K = r.Pw * tt;
    const v = Math.sqrt((2 * K) / r.m);
    const x = (2 / 3) * Math.sqrt((2 * r.Pw) / r.m) * Math.pow(tt, 1.5);
    return { x, v, K, t: tt };
  }
  return { x: 0, v: 0, K: 0, t: 0 };
}

const endOf = (r) => posOf(r, r.T, 1);

/** Car rides in a world o (an outcome: truth or a claim). */
const rideA = (o, P) => power(o.PA, P.tA, P.m);
const rideB = (o, P) => power(o.PB, o.tBrun, P.m);

const kJ = (x) => `${fmt2(x / 1000)} kJ`;

/** The whole view for one state: worlds, rides, the road scale, chips and cards. */
function buildView(St) {
  const st = isObj(St) ? St : {};
  const P = worldOf(st.params);
  const truth = safeOutcome(P);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CarPowerProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const step = method ? CarPowerProblemScene.METHODS[method].step : null;
  const claim = method ? safeOutcome({ ...P, method }) : null;
  const dead = claim && typeof claim.dead === 'string' ? claim.dead : null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cm = cs && CarPowerProblemScene.METHODS[cs.method] ? cs.method : null;
  const cmClaim = cm ? safeOutcome({ ...P, method: cm }) : null;
  const Pc = !cm && cs && isObj(cs.params) ? worldOf({ ...P, ...cs.params }) : null;
  const cTruth = Pc ? safeOutcome(Pc) : null;
  // the stage this frame shows: a run's step, else the step reached
  const stage = method ? step : cm ? CarPowerProblemScene.METHODS[cm].step : upTo;

  const readS1 = (at) => `${fmt2(at.x)} m in 1 s`;
  const readS2 = (at) => `${kJ(at.K)} at ${fmt2(at.v)} m/s`;
  const readS3 = (o) => () => `${fmt2(o.PB)} W`;
  const readA3 = (o) => () => `${fmt2(o.PA)} W`;
  const car = (name, ride, kind, who, head, read) => ({ name, ride, kind, who, head, read });

  let near, far = null;
  const ghostOn = (a, b, k) => a && b && fin(a[k]) && fin(b[k]) && Math.abs(a[k] - b[k]) > 1e-6;
  if (method && dead) {
    near = car('A', rest(), 'main', '', 'car A', null);
  } else if (method && step === 's1') {
    const own = ghostOn(claim, truth, 'v');
    near = car('A', cruise(claim.v), 'main', own ? 'your method' : 'car A', own ? 'yours' : 'car A', readS1);
    if (own) far = car('A', cruise(truth.v), 'ghost', 'really', 'really', readS1);
  } else if (method && step === 's2') {
    const own = ghostOn(claim, truth, 'W');
    near = car('A', rideA(claim, P), 'main', own ? 'your method' : 'car A', own ? 'yours' : 'car A', readS2);
    if (own) far = car('A', rideA(truth, P), 'ghost', 'really', 'really', readS2);
  } else if (method && step === 's3') {
    const own = ghostOn(claim, truth, 'PB');
    near = car('B', rideB(claim, P), 'main', own ? 'your car B' : 'car B', own ? 'yours' : 'car B', readS3(claim));
    if (own) far = car('B', rideB(truth, P), 'ghost', 'really', 'really', readS3(truth));
    else far = car('A', rideA(truth, P), 'other', 'car A', 'car A', readA3(truth));
  } else if (stage === 'end') {
    near = car('B', rideB(truth, P), 'main', 'car B', 'car B', readS3(truth));
    far = car('A', rideA(truth, P), 'other', 'car A', 'car A', readA3(truth));
  } else if (stage === 's3') {
    // car A's run is solved (step 2); car B waits at the start
    near = car('B', rest(), 'main', '', 'car B', null);
    far = car('A', rideA(truth, P), 'other', 'car A', 'car A', (at) => `${kJ(at.K)} in ${fmt2(at.t)} s`);
  } else {
    near = car('A', rest(), 'main', '', 'car A', null);
    far = car('B', rest(), 'other', '', 'car B', null);
  }

  // the what-if run on the far lane: the same stage, in the what-if world (or another method's claim)
  if (cm) {
    if (cmClaim && typeof cmClaim.dead === 'string') far = { dead: cmClaim.dead };
    else {
      const sc = CarPowerProblemScene.METHODS[cm].step;
      const r = sc === 's1' ? cruise(cmClaim.v) : sc === 's2' ? rideA(cmClaim, P) : rideB(cmClaim, P);
      const rd = sc === 's1' ? readS1 : sc === 's2' ? readS2 : readS3(cmClaim);
      far = car(sc === 's3' ? 'B' : 'A', r, 'cmp', 'what if', 'what if', rd);
    }
  } else if (Pc && cTruth) {
    const sc = stage === 'end' ? 's3' : stage;
    // the given world's car for this stage on the near lane, when no method run set one
    if (!method) {
      if (sc === 's1') near = car('A', cruise(truth.v), 'main', 'your problem', 'problem', readS1);
      else if (sc === 's2') near = car('A', rideA(truth, P), 'main', 'your problem', 'problem', readS2);
      else near = car('B', rideB(truth, P), 'main', 'your problem', 'problem', readS3(truth));
    } else { near.who = 'your problem'; near.head = 'problem'; }
    if (sc === 's1') far = car('A', cruise(cTruth.v), 'cmp', 'what if', 'what if', readS1);
    else if (sc === 's2') far = car('A', rideA(cTruth, Pc), 'cmp', 'what if', 'what if', readS2);
    else if (sc === 's3') far = car('B', rideB(cTruth, Pc), 'cmp', 'what if', 'what if', readS3(cTruth));
    else far = null;
  }

  // the road scale: room for every car's end point
  const ends = [near.ride, far && !far.dead ? far.ride : null].filter(Boolean).map((r) => endOf(r).x);
  const span = clamp(Math.max(...ends, 0) + (stage === 's1' ? 10 : 16), 40, 190);
  // the road starts left of the start line, so a car waiting there sits on it
  const lead = (span * (X0 - ROAD_X0)) / (X1 - X0);
  const S = trackSpec({ from: -lead, to: span, x0: ROAD_X0, x1: X1, y: ROAD_Y });

  // step 1: chips under the road at the distance each car covers in the one second
  const chips = [];
  const metres = stage === 's1';
  if (stage === 's1' && !dead) {
    const put = (r, opts) => {
      const xm = endOf(r).x, at = S.toPx(xm), text = `${fmt2(xm)} m`;
      const w = text.length * CHIP * 0.6 + 30;
      let x = clamp(at, w / 2 + 6, W - w / 2 - 6);
      for (const ch of chips) if (Math.abs(ch.x - x) < (ch.w + w) / 2 + 8) x = ch.x + (x >= ch.x ? 1 : -1) * ((ch.w + w) / 2 + 8);
      chips.push({ text, x: clamp(x, w / 2 + 6, W - w / 2 - 6), at, w, ...opts });
    };
    if (far && !far.dead && far.kind === 'ghost') put(far.ride, { dashed: true });
    if (far && !far.dead && far.kind === 'cmp') put(far.ride, { bg: (c) => c.s5 });
    if (near.ride.kind === 'cruise') put(near.ride, { bg: (c) => c.gold });
  }

  // the energy cards (step 2 on): one bar per car in the near world; the really / what-if card beside it
  let cards = null;
  if (!dead && stage !== 's1' && stage !== 'start' && !(stage === 's2' && !method && !Pc && !cm)) {
    // a bar takes its car's colour: car A green, car B gold, really grey, what-if series 5
    const bar = (name, who, tone) => ({ id: `${who}${name}`, label: `car ${name}`, tone, who });
    const nb = near.ride.kind === 'power' || stage === 's3' ? [bar(near.name, 'near', near.name === 'A' ? 3 : 'gold')] : [];
    if (far && !far.dead && far.kind === 'other') nb.unshift(bar(far.name, 'far', 3));
    const title1 = far && far.kind === 'ghost' ? 'your method, kJ' : (Pc || cm) ? 'your problem, kJ' : 'energy, kJ';
    const one = { title: title1, bars: nb };
    let two = null;
    if (far && (far.dead || far.kind === 'ghost' || far.kind === 'cmp')) {
      two = { title: far.kind === 'ghost' ? 'really, kJ' : 'what if, kJ', bars: [bar(far.dead ? 'A' : far.name, 'far', far.kind === 'ghost' ? 'label' : 5)], cmp: far.kind !== 'ghost' };
    }
    const kmax = [near.ride, far && !far.dead ? far.ride : null].filter(Boolean).map((r) => endOf(r).K);
    cards = { one, two, max: Math.max(1, ...kmax) };
  }

  const longest = Math.max(near.ride.T, far && !far.dead ? far.ride.T : 0);
  const play = longest > 0 ? clamp(longest, T_MIN, T_MAX) : 0;
  const TS = play > 0 ? longest / play : 1;
  return { P, truth, upTo, step, stage, near, far, dead, claim, S, chips, metres, cards, TS, T: play };
}
