/**
 * BusBrakeProblemScene - q-l04-p01, the braking bus (P-144 decision problem).
 * A bus slows evenly from u km/h to v km/h in t s, then keeps braking the same way for t3 s more.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   gauges (top left)   the speedometer (km/h) of the bus on lane 1 and a stopwatch of the run
 *   arrows (top right)  the direction of motion and the acceleration arrow, shown from part (b) on
 *   road (middle)       lane 1 the bus the method plays, lane 2 the true bus as a dashed outline
 *   speed bars (bottom) the speed in m/s at each whole second; part (a) shows only the two readings
 * run.method plays THAT method: (a) its two speeds in m/s as bars, the true speeds dashed; (b) its bus
 * runs the first t s with the claimed acceleration, its arrow forward or backward; (c) its bus runs the
 * t3 s more from the second reading with the claimed change. The true run is drawn outlined beside it.
 * compare.params (what-if) redraws everything in that world, the given world as dashed outlines,
 * the what-if numbers in --sim-series-5-ink. Every number drawn comes from outcome(); no controls.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipSize, rr, darken, alpha, mix, font } from 'simulations/base/kit/SimLook.js';
import { drawBus } from 'simulations/base/kit/SimVehicles.js';
import { trackSpec, drawTrack, drawScale, drawSpeedometer, drawMotionArrow } from 'simulations/base/kit/SimTrack.js';
import { drawStopwatch } from 'simulations/base/kit/SimApparatus.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawTag } from '../shared/MotionGraph.js';

const SQ = String.fromCharCode(178);
const BUS_L = 112;                    // px, the bus drawn (an icon, not to the road scale)
const G = [232, 290];                 // lane ground y: lane 1 the method's bus, lane 2 the true / given bus
const ROAD_X0 = 120, ROAD_X1 = 610;   // px of the scale's two ends (bus centre at the start, at the farthest end)
const SCALE_Y = 324;
const BX0 = 150, BX1 = 650;           // speed bars: column centres span
const BASE_Y = 470, BAR_TOP = 410;    // bar baseline and the tallest bar's top
const AX = 500, AX0 = AX;             // arrow panel: arrow tail x
const A_PX = 34;                      // px per m/s2 of the acceleration arrow
const T_MIN = 1.6, T_MAX = 4.4, PACE = 0.42;   // screen seconds per run second, clamped
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** The plugin's number format: up to 2 decimals, trailing zeros dropped. */
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };

export class BusBrakeProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A bus on a straight two-lane road seen from the side, with a metre scale under the road. Above, a speedometer in km/h and a stopwatch. Under the road, a bar for the speed of the bus in m/s at each whole second. When a method is tried, the bus and the bars follow that method; if the method is wrong, a dashed bus and dashed bars marked really show the true run. From the acceleration step on, an arrow panel shows the direction the bus moves and the direction of its acceleration. A what-if choice redraws the run in the what-if colour, with the given run dashed.';

  static METHODS = {
    noconvert: { step: 's1' }, convert: { step: 's1' },
    bigminus: { step: 's2' }, distonly: { step: 's2' }, vminusu: { step: 's2' },
    uat: { step: 's3' }, addsize: { step: 's3' }, distlater: { step: 's3' },
  };

  static PARAMS = { u: 72, v: 36, t: 5, t3: 3, thousand: 1000, hour: 3600 };

  static UNITS = {
    u1: 'm/s', v1: 'm/s', uShown: 'km/h', dv: 'm/s', a: 'm/s^2', aSize: 'm/s^2', vRaw: 'm/s', dv3: 'm/s', v3: 'm/s', tStop: 's',
  };

  static LABELS = {
    u1: 'speed at the start', v1: 'speed after the first braking', uShown: 'that speed in km/h', dv: 'change in velocity',
    a: 'acceleration', aSize: 'size of the acceleration', vRaw: 'speed if it kept falling', dv3: 'change in speed in those seconds', v3: 'speed at the end', tStop: 'time to stop',
  };

  /**
   * Pure. No method: the true run. method: what that method claims (same keys, its own world).
   * { dead } for a dead end. from: { u1, a } runs the later parts from the learner's values (ECF):
   * a learner start speed scales both speeds alike (one conversion used for both readings).
   */
  static outcome(params = {}) {
    const p = { ...BusBrakeProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const val = Number(p[k]);
      if (!Number.isFinite(val)) throw new Error(`bus brake outcome: param ${k} is not a number`);
      return val;
    };
    const u = n('u'), v = n('v'), t = n('t'), t3 = n('t3'), K = n('thousand'), H = n('hour');
    if (!(u > 0) || !(v >= 0) || !(t > 0) || !(t3 >= 0) || !(K > 0) || !(H > 0)) throw new Error('bus brake outcome: speeds and times must be positive');
    if (method && !BusBrakeProblemScene.METHODS[method]) throw new Error(`bus brake outcome: unknown method ${method}`);
    if (method === 'distonly') return { dead: 'no-distance' };
    if (method === 'distlater') return { dead: 'no-distance-later' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    // part (a): the two speeds in m/s
    let u1 = (u * K) / H, v1 = (v * K) / H;
    if (method === 'noconvert') { u1 = u; v1 = v; }
    const fu = fin('u1');
    if (fu != null && fu > 0 && u1 > 0) { const k = fu / u1; u1 = fu; v1 *= k; }
    const uShown = (u1 * H) / K;

    // part (b): the acceleration
    let dv = v1 - u1;
    if (method === 'bigminus') dv = Math.abs(v1 - u1);
    let a = dv / t;
    const fa = fin('a');
    if (fa != null) a = fa;
    const aSize = Math.abs(a);

    // part (c): the speed t3 s after the second reading (the brakes hold a stopped bus)
    const dv3 = a * t3;
    const vRaw = v1 + dv3;
    const stopped = vRaw < -1e-9 ? true : null;
    const tStop = a < 0 ? v1 / aSize : null;
    let v3 = Math.max(0, vRaw);
    if (method === 'addsize') v3 = v1 + aSize * t3;
    return { u1, v1, uShown, dv, a, aSize, dv3, vRaw, stopped, tStop, v3 };
  }

  constructor(container, config) {
    super(container, config);
    this._bbView = buildView(null);
    this._bbT = this._bbView.dur;
    this._bbKey = null;
    this._bbSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const vw = buildView(state);
    this._bbView = vw;
    const play = !!state?.play && !reducedMotion() && vw.dur > 0;
    this._bbT = play ? 0 : vw.dur;
    this._bbKey = stateKey(state || {});
    this._bbSent = false;
    if (!play) this._bbSettle();
    this.animateFor?.(play ? vw.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._bbView && this._bbT < this._bbView.dur; }

  /** The lane-1 bus in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const vw = this._bbView;
    if (!vw) return null;
    return { x: vw.road.toPx(posAt(vw.bus1, this._simT(vw))), y: G[0] - 30 };
  }

  update(dt) {
    if (!this._bbView || this._bbT >= this._bbView.dur) return;
    this._bbT = Math.min(this._bbView.dur, this._bbT + dt);
    if (this._bbT >= this._bbView.dur) this._bbSettle();
  }

  _bbSettle() {
    if (this._bbSent || this._bbKey == null) return;
    this._bbSent = true;
    emitState(this, this._bbKey);
  }

  /** Run seconds now (from the frame's first shown second). */
  _simT(vw) { return vw.t0 + (vw.dur > 0 ? this._bbT * vw.TS : vw.t1 - vw.t0); }

  /** Type size: the kit 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _bbPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  /** The stopwatch's right edge (its case and side button) at this type size. */
  _bbWR() { return this._bbPx() > 20 ? 284 : 306; }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const vw = this._bbView;
    const now = this._simT(vw);
    const done = this._bbT >= vw.dur;
    drawBackdrop(ctx, c, 'dots');
    this._bbGauges(ctx, c, vw, now);
    this._bbArrows(ctx, c, vw);
    this._bbRoad(ctx, c, vw, now);
    this._bbBars(ctx, c, vw, now, done);
  }

  _bbGauges(ctx, c, vw, now) {
    const sp = Math.max(0, speedAt(vw.gaugeRun || vw.bus1, now));
    const kmh = (sp * vw.P.hour) / vw.P.thousand;
    drawSpeedometer(ctx, c, { x: 92, y: 96, r: 74, max: vw.dial, major: vw.dial > 120 ? 40 : 20, minor: 10, value: kmh });
    const shown = Math.max(0, now);
    const narrow = this._bbPx() > 20;   // phone: smaller watch, so the larger arrow tags clear it
    drawStopwatch(ctx, c, { x: narrow ? 236 : 252, y: 108, r: narrow ? 44 : 50, seconds: shown, text: fmt(Math.round(shown * 10) / 10) + ' s', readout: 'inside', size: 20 });
  }

  /** The arrow panel: motion always forward; the acceleration arrow only where its step is in play or solved. */
  _bbArrows(ctx, c, vw) {
    const size = this._bbPx();
    ctx.save();
    ctx.font = font(c, 800, size); ctx.fillStyle = c.label; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('motion', AX - 70, 40);
    ctx.restore();
    drawMotionArrow(ctx, c, 'v', AX - 50, 40, { length: 110, label: '', size });
    if (vw.dead) {
      pill(ctx, c, vw.dead, AX + 20, 104, { bg: c.warning, size });
      return;
    }
    if (!vw.arrow) return;
    const A = vw.arrow;
    ctx.save();
    ctx.font = font(c, 800, size); ctx.fillStyle = A.ink === 'wi' ? c.s5ink : c.label; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    // the 'a' name sits left of the method's tag when that tag is on the left (a forward arrow)
    const tw = ctx.measureText(A.text).width + 20;
    if (!(A.a > 0) || AX - 14 - tw - 10 > this._bbWR() + 16) ctx.fillText('a', A.a > 0 ? AX - 14 - tw - 10 : AX - 70, 96);
    ctx.restore();
    this._bbAArrow(ctx, c, A.a, 96, A.text, false, A.ink === 'wi' ? c.s5ink : null);
    if (A.ghost != null) this._bbAArrow(ctx, c, A.ghost, 140, A.ghostText, true, null);
  }

  _bbAArrow(ctx, c, a, y, text, dashed, ink) {
    const size = this._bbPx();
    ctx.save(); ctx.font = font(c, 800, size); const tw = ctx.measureText(text).width + 20; ctx.restore();
    // a forward arrow's tag sits left of its tail; on a phone it would run into the stopwatch, so the tail moves right
    const AX = a > 0 ? Math.max(AX0, this._bbWR() + 8 + tw + 14) : AX0;
    const len = Math.min(150, Math.max(26, Math.abs(a) * A_PX));
    const s = a < 0 ? -1 : 1;
    if (!dashed) {
      if (Math.abs(a) < 1e-9) drawMotionArrow(ctx, c, 'a', AX, y, { magnitude: 0, label: '', size });
      else drawMotionArrow(ctx, c, 'a', AX, y, { length: len, angle: a < 0 ? Math.PI : 0, label: '', size });
    } else {
      ctx.save();
      ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(AX, y); ctx.lineTo(AX + s * (len - 12), y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(AX + s * len, y); ctx.lineTo(AX + s * (len - 14), y - 8); ctx.lineTo(AX + s * (len - 14), y + 8); ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    // the label on the side away from the head, kept on the canvas
    ctx.save(); ctx.font = font(c, 800, size); const w = ctx.measureText(text).width + 20; ctx.restore();
    const x = s > 0 ? Math.max(8, AX - 14 - w) : Math.min(672 - w, AX + 14);
    drawTag(ctx, c, text, x, y, { size, col: ink || c.label, align: 'left', prefer: [[0, 0]] });
  }

  _bbRoad(ctx, c, vw, now) {
    const R = vw.road;
    G.forEach((g, i) => {
      ctx.save();
      if (i === 1 && !vw.bus2) ctx.globalAlpha = 0.55;
      drawTrack(ctx, c, trackSpec({ from: R.fromPx(16), to: R.fromPx(664), x0: 16, x1: 664, y: g + 4 }), { kind: 'road', ticks: false, depth: 40, origin: null, every: 1e6 });
      ctx.restore();
    });
    drawScale(ctx, c, { vertical: false, at: SCALE_Y, p0: ROAD_X0, p1: ROAD_X1, from: R.lo, to: R.hi, every: R.every, side: 1, size: this._bbPx(), unit: 'm' });
    if (vw.bus2) this._bbGhost(ctx, c, R.toPx(posAt(vw.bus2, now)), G[1], vw.bus2.tag);
    const x1 = R.toPx(posAt(vw.bus1, now));
    drawBus(ctx, c, { x: x1, y: G[0], length: BUS_L, roll: x1 / 6, tone: 6 });
    if (vw.given) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x1, G[0] - 22, BUS_L * 0.62, 30, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.s5ink; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  }

  /** The true (or given) bus: an outline only, dashed, in the label ink, with its tag inside. */
  _bbGhost(ctx, c, x, g, tag) {
    const L = BUS_L, x0 = x - L / 2, h = 0.36 * L;
    const size = this._bbPx();
    ctx.save();
    ctx.setLineDash([6, 4]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    rr(ctx, x0, g - h - 8, L, h, 10);
    ctx.fillStyle = alpha(mix(c.bgSurface, c.label, 0.12), 0.55); ctx.fill(); ctx.stroke();
    for (const wx of [x0 + L * 0.2, x0 + L * 0.77]) { ctx.beginPath(); ctx.arc(wx, g - 8, L * 0.07, 0, Math.PI * 2); ctx.stroke(); }
    ctx.setLineDash([]);
    if (tag) {
      ctx.font = font(c, 800, Math.min(size, 22)); ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tag, x, g - h / 2 - 8);
    }
    ctx.restore();
  }

  /** Speed bars: one column per whole second; the method's run solid, the true / given run dashed behind. */
  _bbBars(ctx, c, vw, now, done) {
    const size = this._bbPx(), B = vw.bars;
    ctx.save();
    ctx.font = font(c, 800, size); ctx.fillStyle = c.label; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // two lines left of the first bar, clear of the distance scale's labels and its start pin
    ctx.fillText('speed', 16, BASE_Y - 62);
    ctx.fillText('in m/s', 16, BASE_Y - 62 + size + 4);
    ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(BX0 - 30, BASE_Y); ctx.lineTo(BX1 + 22, BASE_Y); ctx.stroke();
    ctx.restore();
    if (vw.dead) return;
    if (!B.cols.length) return;
    const n = B.cols.length;
    const gap = n > 1 ? (BX1 - BX0) / (B.cols[n - 1] - B.cols[0] || 1) : 0;
    const xOf = (k) => (n > 1 ? BX0 + (k - B.cols[0]) * gap : (BX0 + BX1) / 2);
    const bw = Math.max(10, Math.min(46, n > 1 ? gap * 0.62 : 46));
    const hOf = (s) => (Math.max(0, s) / B.max) * (BASE_Y - BAR_TOP);
    const tags = [], ghosts = [];
    for (const k of B.cols) {
      if (k > now + 1e-6 && !done) continue;
      const x = xOf(k);
      const s1 = speedAt(vw.bus1, k), h1 = hOf(s1);
      const col = k <= vw.P.t + 1e-9 ? c.s1 : c.s4;
      ctx.save();
      rr(ctx, x - bw / 2, BASE_Y - h1, bw, Math.max(2, h1), 6);
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = darken(col, 0.3); ctx.stroke();
      ctx.restore();
      if (vw.bus2 && B.ghost) ghosts.push({ x, k });
      if (B.labelled.some((q) => Math.abs(q - k) < 1e-9)) tags.push({ k, x, s1, h1 });
    }
    // the real (or given) bars: a dashed outline drawn OVER the solid ones, so a solid bar that
    // stands above or below it shows plainly
    for (const g of ghosts) {
      const h2 = hOf(speedAt(vw.bus2, g.k));
      ctx.save();
      rr(ctx, g.x - bw / 2 - 3, BASE_Y - h2, bw + 6, Math.max(2, h2), 6);
      ctx.lineWidth = 6; ctx.strokeStyle = c.bgSurface; ctx.stroke();
      rr(ctx, g.x - bw / 2 - 3, BASE_Y - h2, bw + 6, Math.max(2, h2), 6);
      ctx.setLineDash([7, 5]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.stroke();
      ctx.restore();
    }
    // values above the labelled bars, seconds under the axis; a real value that differs gets its
    // own tag beside it (only at readings the problem gives, so a step never shows its own answer)
    const ink = vw.given ? c.s5ink : c.label;
    for (const tg of tags) {
      let top = BASE_Y - tg.h1, gs = null;
      if (vw.bus2 && B.ghost) {
        gs = speedAt(vw.bus2, tg.k);
        top = Math.min(top, BASE_Y - hOf(gs));
      }
      const y1 = Math.max(size / 2 + 4, top - size / 2 - 10);
      drawTag(ctx, c, fmt(Math.max(0, tg.s1)), tg.x, y1, { size, col: ink, prefer: [[0, 0]] });
      if (gs != null && tg.k <= vw.P.t + 1e-9 && Math.abs(Math.max(0, gs) - Math.max(0, tg.s1)) > 1e-9) {
        // beside the value tag, on the side away from the canvas edge, clear of the distance scale above
        const gt = `${vw.bus2.tag === 'given' ? 'given' : 'really'} ${fmt(Math.max(0, gs))}`;
        ctx.save(); ctx.font = font(c, 800, size);
        const yw = ctx.measureText(fmt(Math.max(0, tg.s1))).width + 20, gw = ctx.measureText(gt).width + 20;
        ctx.restore();
        const right = tg.k <= B.cols[0] + 1e-9;
        let gx = right ? tg.x + yw / 2 + 8 + gw / 2 : tg.x - yw / 2 - 8 - gw / 2;
        gx = Math.max(gw / 2 + 8, Math.min(672 - gw / 2, gx));
        drawTag(ctx, c, gt, gx, y1, { size, col: c.label, prefer: [[0, 0]] });
      }
      ctx.save();
      ctx.font = font(c, 800, size); ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(fmt(tg.k) + ' s', Math.min(672 - 30, tg.x), BASE_Y + 8);
      ctx.restore();
    }
    if (vw.bus2 && B.ghost && done && B.ghostNote) {
      const w = chipSize(ctx, c, B.ghostNote, size).w;
      // in the sky between the stopwatch and the arrow panel, clear of the scale labels and the bar values
      pill(ctx, c, B.ghostNote, Math.max(330 + w / 2, 420 - w / 2), 174, { bg: c.label, size });
    }
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

function worldOf(params) {
  const D = BusBrakeProblemScene.PARAMS;
  const P = { ...D };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  if (!(P.u > 0)) P.u = D.u;
  if (!(P.v >= 0) || P.v >= P.u) P.v = Math.min(D.v, P.u / 2);
  if (!(P.t > 0)) P.t = D.t;
  if (!(P.t3 >= 0)) P.t3 = D.t3;
  P.u = Math.min(P.u, 200); P.t = Math.min(P.t, 20); P.t3 = Math.min(P.t3, 20);
  if (!(P.thousand > 0)) P.thousand = D.thousand;
  if (!(P.hour > 0)) P.hour = D.hour;
  return P;
}

const safe = (p) => { try { return BusBrakeProblemScene.outcome(p); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

/**
 * A run: speed u0 at 0 s; acceleration a1 until tA, then a2; hold: a speed that reaches 0 stays 0 (brakes).
 * Shown from 0 s to tEnd (later times hold the end).
 */
function mkRun(u0, a1, tA, a2, hold, tEnd) { return { u0, a1, tA, a2, hold, tEnd }; }

function speedAt(r, tq) {
  const tt = Math.min(Math.max(0, tq), r.tEnd);
  let s;
  if (tt <= r.tA) s = r.u0 + r.a1 * tt;
  else s = r.u0 + r.a1 * r.tA + r.a2 * (tt - r.tA);
  return r.hold ? Math.max(0, s) : s;
}

/** Distance from the start (m) at time tq: each phase integrated, a held bus stays where it stopped. */
function posAt(r, tq) {
  const tt = Math.min(Math.max(0, tq), r.tEnd);
  const seg = (s0, a, dt) => {
    if (r.hold && a < 0 && s0 + a * dt < 0) { const ts = s0 / -a; return s0 * ts + 0.5 * a * ts * ts; }
    return s0 * dt + 0.5 * a * dt * dt;
  };
  const p1 = Math.min(tt, r.tA);
  let x = seg(r.u0, r.a1, p1);
  if (tt > r.tA) {
    const sA = r.hold ? Math.max(0, r.u0 + r.a1 * r.tA) : r.u0 + r.a1 * r.tA;
    x += seg(sA, r.a2, tt - r.tA);
  }
  return x;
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
  const truth = safe(P) || safe(BusBrakeProblemScene.PARAMS);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && BusBrakeProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? BusBrakeProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const t = P.t, tAll = P.t + P.t3;
  const trueRun = (o, tEnd) => mkRun(o.u1, o.a, t, o.a, true, tEnd);
  const SPEC = (a) => `a = ${fmt(a)} m/s${SQ}`;
  let bus1 = trueRun(truth, 0), bus2 = null, gaugeRun = null, arrow = null, dead = null;
  let t0 = 0, t1 = 0, cols = [], labelled = [], ghostNote = null;
  const whole = (a, b) => { const out = []; for (let k = Math.ceil(a - 1e-9); k <= b + 1e-9; k++) out.push(k); if (out[out.length - 1] < b - 1e-9) out.push(b); return out; };

  if (shown === 's1') {
    const cl = method ? safe({ ...P, method }) : truth;
    t0 = 0; t1 = t;
    // part (a) changes no motion: the real bus runs; the bars are the method's two speeds in m/s
    gaugeRun = trueRun(truth, t);
    bus1 = mkRun(cl.u1, (cl.v1 - cl.u1) / t, t, 0, true, t);
    cols = [0, t]; labelled = [0, t];
    if (method === 'noconvert') { bus2 = mkRun(truth.u1, (truth.v1 - truth.u1) / t, t, 0, true, t); bus2.tag = 'really'; ghostNote = 'dashed: really'; }
  } else if (shown === 's2') {
    t0 = 0; t1 = t;
    const cl = method ? safe({ ...P, method }) : truth;
    if (isDead(cl)) { dead = 'distance = ?'; bus1 = trueRun(truth, 0); t1 = 0; }
    else {
      bus1 = mkRun(truth.u1, cl.a, t, cl.a, true, t);
      cols = whole(0, t); labelled = [0, t];
      const wrong = Math.abs(cl.a - truth.a) > 1e-9;
      arrow = { a: cl.a, text: `${wrong ? 'yours: ' : ''}${SPEC(cl.a)}` };
      if (wrong) {
        bus2 = trueRun(truth, t); bus2.tag = 'really'; ghostNote = 'dashed: really';
        arrow.ghost = truth.a; arrow.ghostText = `really: ${SPEC(truth.a)}`;
      }
    }
  } else if (shown === 's3') {
    t0 = t; t1 = tAll;
    const cl = method ? safe({ ...P, method }) : truth;
    if (isDead(cl)) { dead = 'distance = ?'; bus1 = trueRun(truth, t); t1 = t; cols = whole(0, t); labelled = [0, t]; }
    else {
      const wrong = Math.abs(cl.v3 - truth.v3) > 1e-9;
      const a2 = method === 'addsize' ? truth.aSize : truth.a;
      bus1 = mkRun(truth.u1, truth.a, t, a2, method !== 'addsize', tAll);
      cols = whole(0, tAll); labelled = [0, t, tAll];
      arrow = { a: a2, text: `${wrong ? 'yours: ' : ''}${SPEC(a2)}` };
      if (wrong) {
        bus2 = trueRun(truth, tAll); bus2.tag = 'really'; ghostNote = 'dashed: really';
        arrow.ghost = truth.a; arrow.ghostText = `really: ${SPEC(truth.a)}`;
      }
    }
  } else if (shown === 'end') {
    t0 = 0; t1 = tAll;
    bus1 = trueRun(truth, tAll);
    cols = whole(0, tAll); labelled = [0, t, tAll];
    arrow = { a: truth.a, text: `${given ? 'what if: ' : ''}${SPEC(truth.a)}`, ink: given ? 'wi' : null };
  }
  if (given && !dead && shown) {
    // the given world: its true run as the dashed outline (it replaces a wrong method's ghost)
    const gt = given.truth;
    bus2 = mkRun(gt.u1, gt.a, given.P.t, gt.a, true, bus1.tEnd > t + 1e-9 ? given.P.t + given.P.t3 : Math.min(bus1.tEnd, given.P.t));
    bus2.tag = 'given'; ghostNote = 'dashed: given';
    if (arrow) { arrow.ink = 'wi'; arrow.ghost = gt.a; arrow.ghostText = `given: ${SPEC(gt.a)}`; }
    for (const q of [0, given.P.t, bus2.tEnd]) if (!cols.some((k) => Math.abs(k - q) < 1e-9) && q <= Math.max(...cols, 0) + 1e-9) cols.push(q);
    cols.sort((p, q) => p - q);
  }

  // time: the frame's run seconds shown in T_MIN..T_MAX screen seconds
  const span = Math.max(0, t1 - t0);
  const dur = span > 0 ? Math.min(T_MAX, Math.max(T_MIN, span * PACE)) : 0;
  const TS = dur > 0 ? span / dur : 1;

  // road: fits the start and both buses' farthest points
  const ends = [0, posAt(bus1, 1e9)];
  if (bus2) ends.push(posAt(bus2, 1e9));
  const hi0 = Math.max(10, ...ends);
  const every = niceStep(hi0, [5, 10, 20, 25, 50, 100], 6);
  const hi = Math.ceil(hi0 / every - 1e-9) * every;
  const scale = (ROAD_X1 - ROAD_X0) / hi;
  const road = { lo: 0, hi, every, toPx: (m) => ROAD_X0 + m * scale, fromPx: (px) => (px - ROAD_X0) / scale };

  // bars: one scale for every bar drawn
  let top = 1;
  for (const k of cols) { top = Math.max(top, speedAt(bus1, k)); if (bus2) top = Math.max(top, speedAt(bus2, k)); }
  const bars = { cols, labelled, max: top * 1.08, ghost: !!bus2 };
  bars.ghostNote = ghostNote;

  // the dial: the larger of the readings the lane-1 bus reaches, in km/h
  let peak = P.u;
  for (const k of cols) peak = Math.max(peak, (speedAt(gaugeRun || bus1, k) * P.hour) / P.thousand);
  const dial = peak <= 80 ? 80 : peak <= 120 ? 120 : 160;

  return { P, truth, given, upTo, method, bus1, bus2, gaugeRun, arrow, dead, road, bars, dial, t0, t1, dur, TS };
}
