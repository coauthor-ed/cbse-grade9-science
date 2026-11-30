/**
 * SchoolRunProblemScene - q-l03-p01, the school run (P-144 decision problem).
 * Abdul drives d km to school at v1 km/h and comes back on the same road at v2 km/h.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   road (top)      two lanes over one km scale; home at 0 km, school at d km
 *   ribbons (mid)   the distance as two arrows (going, coming back), shown from part (b) on;
 *                   the displacement (start to finish) shown only where its step is in play
 *   time bars       one bar per leg on an hours axis, the trip clock sweeping over them
 * run.method plays THAT method: (a) its car on lane 1 with its own leg times, the true trip a dashed
 * car on lane 2 and a dashed bar row; (b) an "average car" on lane 2 that runs one steady speed for the
 * whole trip time along the same out-and-back road; (c) a "velocity car" that runs one way at the
 * claimed average velocity. compare.params (what-if) redraws everything in that world, the given school
 * and the given bars as dashed outlines, the what-if numbers in --sim-series-5-ink.
 * Every number drawn comes from outcome(); no controls in the canvas; never celebrates.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipSize, rr, darken, alpha, mix, font } from 'simulations/base/kit/SimLook.js';
import { drawCar } from 'simulations/base/kit/SimVehicles.js';
import { trackSpec, drawTrack, drawScale } from 'simulations/base/kit/SimTrack.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawTag } from '../shared/MotionGraph.js';

const CAR_L = 80;                     // px, the car drawn (an icon, not to the road scale)
const G = [126, 172];                 // lane ground y: lane 1 the trip, lane 2 the average / velocity / true car
const ROAD_X0 = 70, ROAD_X1 = 640;    // px of the scale's two ends
const SCALE_Y = 206;
const RIB = [262, 284];               // distance arrows: going, coming back
const DIST_Y = 320, DISP_Y = 360;     // tag rows: distance, displacement
const TX0 = 170, TX1 = 640;           // the hours axis
const ROWS = [404, 448], AXIS_Y = 478, BAR_H = 26;
const T_MIN = 1.6, T_MAX = 4.4, PACE = 2.4;   // screen seconds per trip hour, clamped
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** The plugin's number format: up to 2 decimals, trailing zeros dropped. */
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };

export class SchoolRunProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A straight two-lane road seen from the side, with home on the left, a school further along and a kilometre scale under the road. A car waits at home. Under the road, two arrows show the distance driven, going and coming back, and below them a bar for each leg of the trip on a scale of hours, with a clock line sweeping across while the car moves. When a method is tried, the car and the bars follow that method; if the method is wrong, a dashed car and dashed bars marked really show the true trip. For the average speed, a second car on the near lane runs one steady speed for the whole trip time along the same road and back. For the average velocity, that car runs one way only. A what-if choice redraws the trip in the what-if colour, with the given school and bars dashed.';

  static METHODS = {
    meanspeed: { step: 's1' }, legs: { step: 's1' }, avgspeed: { step: 's1' },
    meanavg: { step: 's2' }, dispavg: { step: 's2' }, disttime: { step: 's2' },
    disptime: { step: 's3' }, speedvel: { step: 's3' },
  };

  static PARAMS = { d: 12, v1: 20, v2: 30 };

  static UNITS = {
    t1: 'h', t2: 'h', T: 'h', tMin: 'min', dist: 'km', disp: 'km', mean: 'km/h', avg: 'km/h', vel: 'km/h',
  };

  static LABELS = {
    t1: 'time going', t2: 'time coming back', T: 'total time', tMin: 'total time', dist: 'distance driven',
    disp: 'displacement', mean: 'mean of the two speeds', avg: 'average speed', vel: 'average velocity',
  };

  /**
   * Pure. No method: the true trip. method: what that method claims (same keys, its own world).
   * { dead } for a dead end. from: { T } runs the later parts from the learner's value (ECF).
   */
  static outcome(params = {}) {
    const p = { ...SchoolRunProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`school run outcome: param ${k} is not a number`);
      return v;
    };
    const d = n('d'), v1 = n('v1'), v2 = n('v2');
    if (!(d > 0) || !(v1 > 0) || !(v2 > 0)) throw new Error('school run outcome: distance and speeds must be positive');
    if (method && !SchoolRunProblemScene.METHODS[method]) throw new Error(`school run outcome: unknown method ${method}`);
    if (method === 'avgspeed') return { dead: 'no-average-speed' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    // part (a): the time of each leg and the total
    const mean = (v1 + v2) / 2;
    let t1 = d / v1, t2 = d / v2;
    if (method === 'meanspeed') { t1 = d / mean; t2 = d / mean; }    // the mean speed both ways
    let T = t1 + t2;
    const fT = fin('T');
    if (fT != null && fT > 0) T = fT;
    const tMin = T * 60;

    // part (b): the average speed; (c): the average velocity
    const dist = 2 * d, disp = 0;
    let avg = dist / T;
    if (method === 'meanavg') avg = mean;
    if (method === 'dispavg') avg = disp / T;
    let vel = disp / T;
    if (method === 'speedvel') vel = avg;
    return { t1, t2, T, tMin, dist, disp, mean, avg, vel };
  }

  constructor(container, config) {
    super(container, config);
    this._srView = buildView(null);
    this._srT = this._srView.dur;
    this._srKey = null;
    this._srSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._srView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._srT = play ? 0 : v.dur;
    this._srKey = stateKey(state || {});
    this._srSent = false;
    if (!play) this._srSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._srView && this._srT < this._srView.dur; }

  /** The trip car (lane 1) in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const v = this._srView;
    if (!v) return null;
    const x = v.road.toPx(tripPos(v.car1.sp, v.P.d, this._srT * v.TS));
    return { x, y: G[0] - 20 };
  }

  update(dt) {
    if (!this._srView || this._srT >= this._srView.dur) return;
    this._srT = Math.min(this._srView.dur, this._srT + dt);
    if (this._srT >= this._srView.dur) this._srSettle();
  }

  _srSettle() {
    if (this._srSent || this._srKey == null) return;
    this._srSent = true;
    emitState(this, this._srKey);
  }

  /** Type size: the kit 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _srPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._srView;
    const t = this._srT * v.TS;            // trip hours now
    const done = this._srT >= v.dur;
    drawBackdrop(ctx, c, 'dots');
    this._srRoad(ctx, c, v);
    this._srSigns(ctx, c, v);
    this._srCars(ctx, c, v, t);
    this._srPills(ctx, c, v, t, done);
    this._srRibbons(ctx, c, v, t, done);
    this._srBars(ctx, c, v, t, done);
  }

  _srRoad(ctx, c, v) {
    const R = v.road;
    G.forEach((g, i) => {
      ctx.save();
      if (i === 1 && !v.lane2) ctx.globalAlpha = 0.55;
      drawTrack(ctx, c, trackSpec({ from: R.fromPx(16), to: R.fromPx(664), x0: 16, x1: 664, y: g + 4 }), { kind: 'road', ticks: false, depth: 40 });
      ctx.restore();
    });
    drawScale(ctx, c, { vertical: false, at: SCALE_Y, p0: ROAD_X0, p1: ROAD_X1, from: R.lo, to: R.hi, every: R.every, side: 1, size: this._srPx(), unit: 'km' });
  }

  /** Home and the school: a post on the far kerb with a plate above the cars; the given school dashed in a what-if. */
  _srSigns(ctx, c, v) {
    const R = v.road;
    this._srSign(ctx, c, R.toPx(0), 'home', c.label, false);
    if (v.given && Math.abs(v.given.P.d - v.P.d) > 1e-9) this._srSign(ctx, c, R.toPx(v.given.P.d), 'given', c.label, true);
    this._srSign(ctx, c, R.toPx(v.P.d), 'school', v.given ? c.s5ink : c.label, false);
  }

  _srSign(ctx, c, x, text, col, dashed) {
    const size = this._srPx(), g = G[0];
    ctx.save();
    ctx.font = font(c, 900, size, true);
    const w = ctx.measureText(text).width + 18, h = size + 10;
    const bottom = g - 0.52 * CAR_L - 6, top = bottom - h;
    const l = Math.min(672 - w, Math.max(8, x - w / 2));
    ctx.strokeStyle = col === c.label ? darken(c.stroke, 0.3) : col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x, g - 4); ctx.stroke();
    rr(ctx, l, top, w, h, 7);
    ctx.fillStyle = dashed ? alpha(c.bgSurface, 0.6) : col === c.label ? c.raised : mix(c.bgSurface, col, 0.25); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, l + w / 2, top + h / 2 + 1);
    ctx.restore();
  }

  /** Centre x (px) and facing of every car in the frame at trip time t (hours). */
  _srAt(v, t) {
    const R = v.road, d = v.P.d, out = {};
    out.car1 = { x: R.toPx(tripPos(v.car1.sp, d, t)), back: tripBack(v.car1.sp, d, t) };
    if (v.car2) out.car2 = laneTwo(v.car2, d, t, R);
    if (v.ghost2) out.ghost2 = v.ghost2.kind === 'trip'
      ? { x: R.toPx(tripPos(v.ghost2.sp, d, t)), back: tripBack(v.ghost2.sp, d, t) }
      : laneTwo(v.ghost2, d, t, R);
    return out;
  }

  _srCars(ctx, c, v, t) {
    const X = this._srAt(v, t);
    if (v.ghost2) this._srGhost(ctx, c, X.ghost2.x, G[1], X.ghost2.back);
    if (v.car2) this._srCar(ctx, c, X.car2.x, G[1], X.car2.back, v.car2.tone, v.given ? c.s5ink : null);
    this._srCar(ctx, c, X.car1.x, G[0], X.car1.back, 'gold', v.given ? c.s5ink : null);
  }

  _srCar(ctx, c, x, g, back, tone, ring) {
    drawCar(ctx, c, { x, y: g, length: CAR_L, flip: !!back, roll: x / 10, tone });
    if (ring) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, g - 20, CAR_L * 0.64, 28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  }

  /** The true run's car: an outline only (dashed body and wheels), in the label ink. */
  _srGhost(ctx, c, x, g) {
    const L = CAR_L, x0 = x - L / 2, h = 0.4 * L;
    ctx.save();
    ctx.setLineDash([6, 4]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    rr(ctx, x0, g - h - 6, L, h, 10);
    ctx.fillStyle = alpha(mix(c.bgSurface, c.label, 0.12), 0.55); ctx.fill(); ctx.stroke();
    for (const wx of [x0 + L * 0.19, x0 + L * 0.81]) { ctx.beginPath(); ctx.arc(wx, g - 8, L * 0.1, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }

  /** The top row: lane 2's car and its true outline, packed so none overlap or leave the canvas. */
  _srPills(ctx, c, v, t, done) {
    if (!done) return;
    const X = this._srAt(v, t);
    const items = [];
    if (v.car2 && v.car2.pill) items.push({ text: v.car2.pill, x: X.car2.x, bg: v.given ? c.s5ink : v.car2.kind === 'vel' ? c.s3 ?? c.s2 : c.s2 });
    if (v.ghost2 && v.ghost2.pill) items.push({ text: v.ghost2.pill, x: X.ghost2.x, bg: c.label });
    this._srRow(ctx, c, items);
  }

  _srRow(ctx, c, items) {
    if (!items.length) return;
    const size = this._srPx();
    const list = items.map((it) => ({ ...it, w: chipSize(ctx, c, it.text, size).w })).sort((p, q) => p.x - q.x);
    const y = chipSize(ctx, c, 'M', size).h / 2 + 1;
    let right = 8;
    for (const it of list) { it.l = Math.max(it.x - it.w / 2, right); right = it.l + it.w + 8; }
    let lim = 672;
    for (let i = list.length - 1; i >= 0; i--) { const it = list[i]; it.l = Math.min(it.l, lim - it.w); lim = it.l - 8; }
    for (const it of list) pill(ctx, c, it.text, Math.max(8, it.l) + it.w / 2, y, { bg: it.bg, size });
  }

  /** Distance: the going and coming-back arrows grow with the car; the tags once it is home. */
  _srRibbons(ctx, c, v, t, done) {
    const R = v.road, d = v.P.d, size = this._srPx();
    const col = v.given ? c.s5ink : c.label;
    if (v.showDist) {
      const sp = v.car1.sp, ta = d / sp[0];
      const out = Math.min(d, sp[0] * Math.min(t, ta));
      const back = t > ta ? Math.min(d, sp[1] * (t - ta)) : 0;
      if (out > 0) this._srArrow(ctx, c, R.toPx(0), R.toPx(out), RIB[0], c.s1, out >= d - 1e-9);
      if (back > 0) this._srArrow(ctx, c, R.toPx(d), R.toPx(d - back), RIB[1], c.s4, back >= d - 1e-9);
      if (done) drawTag(ctx, c, `distance = ${fmt(d)} + ${fmt(d)} = ${fmt(v.truth.dist)} km`, 16, DIST_Y, { size, col, align: 'left' });
    }
    if (v.showDisp && done) {
      const x = R.toPx(tripPos(v.car1.sp, d, 1e9));
      ctx.save();
      ctx.beginPath(); ctx.arc(x, DISP_Y, 9, 0, Math.PI * 2);
      ctx.fillStyle = c.s4; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = darken(c.s4, 0.35); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.font = font(c, 800, size); const w = ctx.measureText('displacement = 0 km').width + 20; ctx.restore();
      let lx = Math.min(672 - w, x + 18);
      if (lx < x + 10) lx = Math.max(8, x - 18 - w);
      drawTag(ctx, c, `displacement = ${fmt(v.truth.disp)} km`, lx, DISP_Y, { size, col, align: 'left' });
    }
  }

  _srArrow(ctx, c, x0, x1, y, col, head) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    if (head) {
      const s = Math.sign(x1 - x0) || 1;
      ctx.beginPath(); ctx.moveTo(x1 + s * 10, y); ctx.lineTo(x1 - s * 8, y - 10); ctx.lineTo(x1 - s * 8, y + 10); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /** The time bars: one row for the car played, one for the true trip (or the given trip), on an hours axis. */
  _srBars(ctx, c, v, t, done) {
    const size = this._srPx(), B = v.bars;
    const tx = (h) => TX0 + (h / B.max) * (TX1 - TX0);
    // the axis
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(TX0, AXIS_Y); ctx.lineTo(TX1, AXIS_Y); ctx.stroke();
    ctx.fillStyle = c.label; ctx.font = font(c, 800, size); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let h = 0; h <= B.max + 1e-9; h += B.step) {
      const x = tx(h);
      ctx.beginPath(); ctx.moveTo(x, AXIS_Y - 6); ctx.lineTo(x, AXIS_Y + 6); ctx.stroke();
      const last = h + B.step > B.max + 1e-9;
      ctx.fillText(fmt(h) + (last ? ' h' : ''), last ? Math.min(x, 672 - ctx.measureText(fmt(h) + ' h').width / 2) : x, AXIS_Y + 10);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('time', TX0 - 14, AXIS_Y + 10 + size / 2);
    ctx.restore();
    if (v.dead) {
      pill(ctx, c, 'average speed = ?', (TX0 + TX1) / 2, (ROWS[0] + ROWS[1]) / 2, { bg: c.warning, size });
      return;
    }
    B.rows.forEach((row, i) => this._srBarRow(ctx, c, row, ROWS[i], tx, t, done, size));
    if (!done && B.rows.length) {
      ctx.save();
      ctx.strokeStyle = alpha(c.annot, 0.8); ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
      const px = tx(Math.min(t, B.max));
      ctx.beginPath(); ctx.moveTo(px, ROWS[0] - 24); ctx.lineTo(px, AXIS_Y); ctx.stroke();
      ctx.restore();
    }
  }

  _srBarRow(ctx, c, row, y, tx, t, done, size) {
    const ink = row.col === 'wi' ? c.s5ink : c.label;
    // the row's name, right-aligned before the axis start
    ctx.save();
    ctx.font = font(c, 800, size); ctx.fillStyle = ink; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(row.name, TX0 - 14, y);
    ctx.restore();
    const legs = [[0, row.t[0], c.s1], [row.t[0], row.t[0] + row.t[1], c.s4]];
    for (const [a, b, col] of legs) {
      const e = Math.min(b, t);
      if (e <= a) continue;
      const x0 = tx(a), x1 = tx(e);
      ctx.save();
      rr(ctx, x0, y - BAR_H / 2, Math.max(2, x1 - x0), BAR_H, 6);
      if (row.dashed) { ctx.setLineDash([7, 5]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.fillStyle = alpha(mix(c.bgSurface, col, 0.3), 0.6); ctx.fill(); ctx.stroke(); }
      else { ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = darken(col, 0.3); ctx.stroke(); }
      ctx.restore();
    }
    if (!done) return;
    // leg times on their bars (when the bar is wide enough), the total after the bar
    ctx.save(); ctx.font = font(c, 800, size);
    legs.forEach(([a, b]) => {
      const txt = `${fmt(b - a)} h`, w = ctx.measureText(txt).width + 20;
      if (tx(b) - tx(a) >= w + 6) drawTag(ctx, c, txt, (tx(a) + tx(b)) / 2, y, { size, col: ink });
    });
    const tot = `total ${fmt(row.t[0] + row.t[1])} h`, tw = ctx.measureText(tot).width + 20;
    ctx.restore();
    const end = tx(row.t[0] + row.t[1]);
    if (end + 10 + tw <= 674) drawTag(ctx, c, tot, end + 10, y, { size, col: ink, align: 'left' });
    else drawTag(ctx, c, tot, end - 6, y - BAR_H - 4, { size, col: ink, align: 'right' });
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

function worldOf(params) {
  const P = { ...SchoolRunProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  const D = SchoolRunProblemScene.PARAMS;
  for (const k of ['d', 'v1', 'v2']) if (!(P[k] > 0)) P[k] = D[k];
  P.d = Math.min(P.d, 200); P.v1 = Math.min(Math.max(P.v1, 1), 150); P.v2 = Math.min(Math.max(P.v2, 1), 150);
  return P;
}

const safe = (p) => { try { return SchoolRunProblemScene.outcome(p); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

/** Position (km from home) of a car that drives d out at sp[0] and back at sp[1], at time t (h). */
function tripPos(sp, d, t) {
  if (!(sp[0] > 0) || !(sp[1] > 0)) return 0;
  const ta = d / sp[0];
  if (t <= ta) return sp[0] * Math.max(0, t);
  return Math.max(0, d - sp[1] * (t - ta));
}
function tripBack(sp, d, t) { return sp[0] > 0 && t > d / sp[0]; }
function tripTime(sp, d) { return sp[0] > 0 && sp[1] > 0 ? d / sp[0] + d / sp[1] : 0; }

/** Lane 2: an average car (one steady speed, out to the school and back along the same road, for T h)
 *  or a velocity car (one steady velocity, one way, for T h). */
function laneTwo(car, d, t, R) {
  const s = car.sp * Math.min(Math.max(0, t), car.T);
  if (car.kind === 'vel') return { x: R.toPx(s), back: false };
  return { x: R.toPx(s <= d ? s : d - (s - d)), back: s > d };
}
function laneTwoEnd(car, d) {
  const s = car.sp * car.T;
  return car.kind === 'vel' ? s : (s <= d ? s : d - (s - d));
}

function niceStep(span, steps, most) {
  for (const s of steps) if (span / s <= most) return s;
  return steps[steps.length - 1];
}

/** The whole view for one state. */
function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let given = null;
  const cs = isObj(st.compare) ? st.compare : null;
  if (cs && isObj(cs.params)) {
    const Pw = worldOf({ ...P, ...cs.params });
    const tg = safe(P);
    if (tg) given = { P, truth: tg };
    P = Pw;
  }
  const truth = safe(P) || safe(SchoolRunProblemScene.PARAMS);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && SchoolRunProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? SchoolRunProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const real = [P.v1, P.v2];
  const wiCol = given ? 'wi' : null;
  let car1 = { sp: real, still: true }, car2 = null, ghost2 = null, dead = null;
  let showDist = false, showDisp = false;
  const rows = [];
  const tripRow = (name) => ({ name, t: [truth.t1, truth.t2], col: wiCol });

  if (shown === 's1') {
    const cl = method ? safe({ ...P, method }) : truth;
    if (isDead(cl)) { dead = cl.dead; car1 = { sp: real, still: true }; }
    else if (method === 'meanspeed') {
      car1 = { sp: [cl.mean, cl.mean] };
      ghost2 = { kind: 'trip', sp: real };
      rows.push({ name: 'your car', t: [cl.t1, cl.t2] }, { name: 'really', t: [truth.t1, truth.t2], dashed: true });
    } else {
      car1 = { sp: real };
      rows.push(tripRow('the trip'));
    }
  } else if (shown === 's2') {
    car1 = { sp: real }; showDist = true;
    rows.push(tripRow('the trip'));
    const cl = method ? safe({ ...P, method }) : truth;
    const sp = cl && !isDead(cl) ? cl.avg : truth.avg;
    const wrong = method && Math.abs(sp - truth.avg) > 1e-9;
    car2 = { kind: 'avg', sp, T: truth.T, tone: 2, pill: `${wrong ? 'your average car' : 'average car'}: ${fmt(sp)} km/h` };
    if (wrong) ghost2 = { kind: 'avg', sp: truth.avg, T: truth.T, pill: `really: ${fmt(truth.avg)} km/h` };
    showDisp = method === 'dispavg';
  } else if (shown === 's3') {
    car1 = { sp: real }; showDist = true; showDisp = true;
    rows.push(tripRow('the trip'));
    const cl = safe({ ...P, method });
    const sp = cl && !isDead(cl) ? cl.vel : truth.vel;
    const wrong = Math.abs(sp - truth.vel) > 1e-9;
    car2 = { kind: 'vel', sp, T: truth.T, tone: 3, pill: `${wrong ? 'your velocity car' : 'velocity car'}: ${fmt(sp)} km/h` };
    if (wrong) ghost2 = { kind: 'vel', sp: truth.vel, T: truth.T, pill: `really: ${fmt(truth.vel)} km/h` };
  } else if (shown === 'end') {
    car1 = { sp: real }; showDist = true; showDisp = true;
    rows.push(tripRow(given ? 'what if' : 'the trip'));
    car2 = { kind: 'avg', sp: truth.avg, T: truth.T, tone: 2, pill: `${given ? 'what if: ' : ''}average car: ${fmt(truth.avg)} km/h` };
  }
  if (given && rows.length < 2) {
    if (rows.length) rows[0].name = 'what if';
    rows.push({ name: 'given', t: [given.truth.t1, given.truth.t2], dashed: true });
  }

  // time: the longest run in the frame (trip hours), shown in T_MIN..T_MAX screen seconds
  let Tlong = car1.still ? 0 : tripTime(car1.sp, P.d);
  if (ghost2) Tlong = Math.max(Tlong, ghost2.kind === 'trip' ? tripTime(ghost2.sp, P.d) : ghost2.T);
  if (car2) Tlong = Math.max(Tlong, car2.T);
  if (dead) Tlong = 0;
  const dur = Tlong > 0 ? Math.min(T_MAX, Math.max(T_MIN, Tlong * PACE)) : 0;
  const TS = dur > 0 ? Tlong / dur : 1;

  // road: fits home, the school, the given school and every lane-2 car's end
  const ends = [0, P.d];
  if (given) ends.push(given.P.d);
  if (car2) ends.push(laneTwoEnd(car2, P.d));
  if (ghost2 && ghost2.kind !== 'trip') ends.push(laneTwoEnd(ghost2, P.d));
  const lo0 = Math.min(...ends), hi0 = Math.max(...ends);
  const every = niceStep(hi0 - lo0, [1, 2, 5, 10, 20, 50], 6);
  const lo = Math.floor(lo0 / every - 1e-9) * every, hi = Math.max(lo + every, Math.ceil(hi0 / every - 1e-9) * every);
  const scale = (ROAD_X1 - ROAD_X0) / (hi - lo);
  const road = { lo, hi, every, toPx: (km) => ROAD_X0 + (km - lo) * scale, fromPx: (px) => lo + (px - ROAD_X0) / scale };

  // the hours axis: room after the longest bar for its total
  const longest = Math.max(0.25, ...rows.map((r) => r.t[0] + r.t[1]));
  const step = niceStep(longest * 1.35, [0.25, 0.5, 1, 2], 6);
  const bars = { rows, step, max: Math.ceil((longest * 1.35) / step - 1e-9) * step };

  return { P, truth, given, upTo, method, car1, car2, ghost2, dead, showDist, showDisp, road, bars, lane2: !!(car2 || ghost2), dur, TS };
}
