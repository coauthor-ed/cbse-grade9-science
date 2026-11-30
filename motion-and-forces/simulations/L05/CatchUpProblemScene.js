/**
 * CatchUpProblemScene - q-l05-p01, two cyclists on one position-time graph (P-144 decision problem).
 * A's straight line passes (t1, a1) and (t2, a2); B's passes (t1, b1) and (t2, b2). Same road, same way.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   road (top)     two lanes, rider A (series 1) and rider B (series 2), a metre scale, a clock pill
 *   graph (below)  position-time axes scaled to the world; A's line in series 1, B's in series 2
 * run.method plays THAT method: (a) slope triangle between A's points, or a ray from O to one point;
 * (b) A's line traced back to the start (the clock runs back), or a line x = v t from O; (c) both lines
 * from the start to the catch, or to the claimed time with the riders still apart. When a method is
 * wrong, the true line is drawn dashed beside it. A step never draws a later step's answer: (a) shows
 * only the part of A's line between its two points, (b) never draws B before its first point.
 * compare.params (what-if) redraws everything in that world; the given world's two lines are dashed
 * outlines, the what-if numbers in --sim-series-5-ink. Every number drawn comes from outcome().
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, alpha, font } from 'simulations/base/kit/SimLook.js';
import { trackSpec, drawTrack, drawScale } from 'simulations/base/kit/SimTrack.js';
import { slopeTriangle } from 'simulations/base/kit/SimPlot.js';
import { bicycleRig, drawBicycle } from 'simulations/base/kit/SimProps.js';
import { drawFigure, figureLook } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { graphFrame, drawGraphPaper, drawAxes, drawPoint, drawTag, DIM } from '../shared/MotionGraph.js';

const G = [52, 104];                  // lane ground y: lane 1 rider A, lane 2 rider B
const RX0 = 64, RX1 = 556;            // road px of 0 m and of the axis top
const SCALE_Y = 118;
const GRAPH = { x: 14, y: 164, w: 652, h: 352 };
const RIDER_H = 44;                   // px, the rider's height (an icon, not to the road scale)
const T_MIN = 1.6, T_MAX = 4.4, PACE = 0.5;
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const LOOK_A = { skin: 1, hair: 0, outfit: 'tee', top: 's1', bottom: 'denim', shoeStyle: 'sneaker' };
const LOOK_B = { skin: 2, hair: 1, outfit: 'tee', top: 's2', bottom: 'denim', shoeStyle: 'sandal' };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** The plugin's number format: up to 2 decimals, trailing zeros dropped. */
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
const fin = (v) => v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v));

export class CatchUpProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'Two cyclists, A and B, on a straight road seen from the side, with a metre scale and a clock. Below, a position-time graph: time in seconds across, position in metres up. A has two given points on its straight line and B has two. When a method is tried, the graph and the riders follow that method; if the method is wrong, a dashed line shows the true line. A what-if choice redraws both lines in the what-if world, with the given lines dashed.';

  static METHODS = {
    onepoint: { step: 's1' }, slope: { step: 's1' }, needstart: { step: 's1' },
    back: { step: 's2' }, fromO: { step: 's2' }, subtime: { step: 's2' },
    addspeeds: { step: 's3' }, nomeet: { step: 's3' }, equate: { step: 's3' },
  };

  static PARAMS = { t1: 2, t2: 5, a1: 40, a2: 70, b1: 30, b2: 75, zero: 0, vB: 15, x0: 20 };

  static UNITS = {
    a1: 'm', a2: 'm', b1: 'm', b2: 'm', dt: 's', riseA: 'm', vA: 'm/s', backA: 'm', xA0: 'm', atT1: 'm',
    vB: 'm/s', xB0: 'm', gap: 'm', close: 'm/s', sumV: 'm/s', tc: 's', xc: 'm', xAc: 'm', xBc: 'm',
  };

  static LABELS = {
    a1: "A's first position", a2: "A's second position", b1: "B's first position", b2: "B's second position",
    dt: 'change in time', riseA: "change in A's position", vA: "A's velocity", backA: 'distance A rides before the first point',
    xA0: "A's position at the start", atT1: 'the line at the first time', vB: "B's velocity", xB0: "B's position at the start",
    gap: 'gap at the start', close: 'gap closed each second', sumV: 'speeds added', tc: 'catch time', xc: 'catch position',
    xAc: "A's position then", xBc: "B's position then",
  };

  /**
   * Pure. No method: the truth. method: what that method claims (same keys), or { dead }.
   * Levers: vB redraws B's line at that velocity through B's own start; x0 moves A's line (same
   * velocity) to start there. At the item both match the points, so nothing moves.
   */
  static outcome(params = {}) {
    const p = { ...CatchUpProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const n = (k) => {
      const val = Number(p[k]);
      if (!Number.isFinite(val)) throw new Error('catch-up outcome: param ' + k + ' is not a number');
      return val;
    };
    const t1 = n('t1'), t2 = n('t2');
    let a1 = n('a1'), a2 = n('a2'), b1 = n('b1'), b2 = n('b2');
    if (!(t1 > 0) || !(t2 > t1)) throw new Error('catch-up outcome: times must be 0 < t1 < t2');
    if (method && !CatchUpProblemScene.METHODS[method]) throw new Error('catch-up outcome: unknown method ' + method);
    if (method === 'needstart') return { dead: 'no-start-time' };
    if (method === 'subtime') return { dead: 'time-from-position' };
    if (method === 'nomeet') return { dead: 'no-shared-point' };
    const dt = t2 - t1;
    const vA = (a2 - a1) / dt;
    let xA0 = a1 - vA * t1;
    if (fin(p.x0) && Math.abs(Number(p.x0) - xA0) > 1e-9) { const s = Number(p.x0) - xA0; a1 += s; a2 += s; xA0 = Number(p.x0); }
    let vB = (b2 - b1) / dt;
    const xB0 = b1 - vB * t1;
    if (fin(p.vB) && Math.abs(Number(p.vB) - vB) > 1e-9) { vB = Number(p.vB); b1 = xB0 + vB * t1; b2 = xB0 + vB * t2; }
    const riseA = a2 - a1, backA = vA * t1, gap = xA0 - xB0, close = vB - vA, sumV = vA + vB;
    const same = Math.abs(close) < 1e-9 ? true : null;
    const tc = close > 1e-9 && gap >= 0 ? gap / close : null;
    const xc = tc != null ? xA0 + vA * tc : null;
    const out = { a1, a2, b1, b2, dt, riseA, vA, backA, xA0, atT1: a1, vB, xB0, gap, close, sumV, same, tc, xc, xAc: xc, xBc: xc };
    if (method === 'onepoint') { out.vA = a2 / t2; out.atT1 = out.vA * t1; }
    if (method === 'fromO') { out.xA0 = 0; out.atT1 = vA * t1; }
    if (method === 'addspeeds') {
      const tw = gap / sumV;
      out.tc = tw; out.xAc = xA0 + vA * tw; out.xBc = xB0 + vB * tw; out.xc = null;
    }
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._cuView = buildView(null);
    this._cuT = this._cuView.dur;
    this._cuKey = null;
    this._cuSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const vw = buildView(state);
    this._cuView = vw;
    const play = !!state?.play && !reducedMotion() && vw.dur > 0;
    this._cuT = play ? 0 : vw.dur;
    this._cuKey = stateKey(state || {});
    this._cuSent = false;
    if (!play) this._cuSettle();
    this.animateFor?.(play ? vw.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._cuView && this._cuT < this._cuView.dur; }

  /** Rider A on the road, for the plugin's celebrate ring. */
  heroPoint() {
    const vw = this._cuView;
    if (!vw) return null;
    const r = vw.riders[0];
    const x = r ? vw.road.toPx(r.fn(this._now(vw))) : RX0;
    return { x, y: G[0] - 26 };
  }

  update(dt) {
    if (!this._cuView || this._cuT >= this._cuView.dur) return;
    this._cuT = Math.min(this._cuView.dur, this._cuT + dt);
    if (this._cuT >= this._cuView.dur) this._cuSettle();
  }

  _cuSettle() {
    if (this._cuSent || this._cuKey == null) return;
    this._cuSent = true;
    emitState(this, this._cuKey);
  }

  /** Run seconds now: from tA to tB over dur (tB < tA runs the clock back). */
  _now(vw) { return vw.dur > 0 ? vw.tA + (vw.tB - vw.tA) * Math.min(1, this._cuT / vw.dur) : vw.tB; }

  /** Type size: 20 px, 26 when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _cuPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const vw = this._cuView;
    const now = this._now(vw);
    const done = this._cuT >= vw.dur;
    drawBackdrop(ctx, c, 'dots');
    this._cuRoad(ctx, c, vw, now);
    this._cuGraph(ctx, c, vw, now, done);
  }

  _cuRoad(ctx, c, vw, now) {
    const R = vw.road, size = this._cuPx();
    G.forEach((g, i) => {
      ctx.save();
      if (!vw.riders.some((r) => r.lane === i)) ctx.globalAlpha = 0.5;
      drawTrack(ctx, c, trackSpec({ from: R.fromPx(16), to: R.fromPx(664), x0: 16, x1: 664, y: g + 4 }), { kind: 'road', ticks: false, depth: 22, origin: null, every: 1e6 });
      ctx.restore();
      // lane letter on a tag card (bare series ink on the grey road is too faint)
      drawTag(ctx, c, i ? 'B' : 'A', 30, g - 16, { size, col: i ? (c.s2ink ?? c.s2) : (c.s1ink ?? c.s1), prefer: [[0, 0]] });
    });
    drawScale(ctx, c, { vertical: false, at: SCALE_Y, p0: RX0, p1: RX1, from: 0, to: R.hi, every: R.every, side: 1, size: Math.min(size, 22), unit: 'm' });
    for (const r of vw.riders) {
      if (r.from != null && now < r.from - 1e-9) continue;
      const pos = r.fn(now), x = R.toPx(pos);
      if (r.ghost) this._cuGhost(ctx, c, x, G[r.lane], r.tag);
      else this._cuRider(ctx, c, x, G[r.lane], r.lane, x - RX0);
    }
    // the clock, right of the road's far end
    const tt = Math.max(0, now);
    drawTag(ctx, c, 't = ' + fmt(Math.round(tt * 10) / 10) + ' s', 616, (G[0] + G[1]) / 2 - 4, { size, col: c.label, prefer: [[0, 0]] });
  }

  _cuRider(ctx, c, x, g, lane, dist) {
    const bike = bicycleRig({ x, y: g, forHeight: RIDER_H, facing: 1, dist, build: 'teen', tone: lane ? 2 : 1 });
    drawFigure(ctx, c, { ...bike.rider, pose: 'cycle' }, figureLook(c, lane ? LOOK_B : LOOK_A),
      { behind: () => drawBicycle(ctx, c, bike, { part: 'back' }), between: () => drawBicycle(ctx, c, bike, { part: 'front' }) });
  }

  /** The true rider: an outline only, dashed, in the label ink, with its tag above. */
  _cuGhost(ctx, c, x, g, tag) {
    const r = 0.19 * RIDER_H;
    ctx.save();
    ctx.setLineDash([5, 4]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    ctx.fillStyle = alpha(c.bgSurface, 0.5);
    for (const wx of [x - 0.31 * RIDER_H, x + 0.31 * RIDER_H]) { ctx.beginPath(); ctx.arc(wx, g - r, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 0.31 * RIDER_H, g - r); ctx.lineTo(x, g - r - 4); ctx.lineTo(x + 0.31 * RIDER_H, g - r);
    ctx.moveTo(x - 2, g - r - 4); ctx.lineTo(x - 6, g - RIDER_H * 0.62); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 2, g - RIDER_H * 0.82, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (tag) drawTag(ctx, c, tag, x + 0.31 * RIDER_H + 8, g - RIDER_H * 0.55, { size: Math.min(this._cuPx(), 22), col: c.label, align: 'left', prefer: [[0, 0]] });
  }

  _cuGraph(ctx, c, vw, now, done) {
    const f = vw.f, size = this._cuPx();
    drawGraphPaper(ctx, c, f);
    drawAxes(ctx, c, f, 99);
    const p = f.plot;
    // lines, clipped to the plot
    ctx.save();
    ctx.beginPath(); ctx.rect(p.x - 3, p.y - 3, p.w + 6, p.h + 6); ctx.clip();
    for (const L of vw.lines) {
      let lo = L.from, hi = L.to;
      if (L.grow === 'fwd') hi = Math.min(L.to, Math.max(L.from, now));
      else if (L.grow === 'back') lo = Math.max(L.from, Math.min(L.to, now));
      if (hi - lo < 1e-6) continue;
      const [x0, y0] = f.at([lo, L.fn(lo)]), [x1, y1] = f.at([hi, L.fn(hi)]);
      ctx.save();
      ctx.globalAlpha = L.alpha ?? 1;
      ctx.lineCap = 'round';
      if (L.dashed) { ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; }
      else { ctx.lineWidth = 5; ctx.strokeStyle = L.col(c); }
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    for (const d of vw.points) {
      if (d.when === 'done' && !done) continue;
      if (d.hollow) {
        const [x, y] = f.at([d.t, d.x]);
        ctx.save();
        ctx.lineWidth = 3; ctx.strokeStyle = d.dashed ? c.label : d.col(c);
        if (d.dashed) ctx.setLineDash([5, 4]);
        ctx.fillStyle = c.bgSurface;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else drawPoint(ctx, c, f, [d.t, d.x], 9, { col: d.col(c), alpha: d.alpha ?? 1 });
    }
    if (!done) return;
    for (const T of vw.tris) {
      slopeTriangle(ctx, c, f, T.A, T.B, { letters: false, col: c.annot, size, run: T.run, rise: T.rise });
    }
    for (const B of vw.marks) {
      // a vertical marker at one time, from the axis to the higher position
      const [x, y0] = f.at([B.t, 0]), [, y1] = f.at([B.t, B.top]);
      ctx.save();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.annot;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      ctx.restore();
    }
    let avoid = [];
    for (const T of vw.tags) {
      const [x, y] = T.px ? T.px : f.at(T.at);
      const col = T.ink === 'wi' ? c.s5ink : T.ink === 'a' ? (c.s1ink ?? c.s1) : T.ink === 'b' ? (c.s2ink ?? c.s2) : T.ink === 'annot' ? c.annot : c.label;
      // avoidPts: this tag must also keep off the drawn points (the what-if 'given' tag)
      const ptBoxes = T.avoidPts ? vw.points.map((d) => { const [px, py] = f.at([d.t, d.x]); return { x: px - 11, y: py - 11, w: 22, h: 22 }; }) : [];
      const box = drawTag(ctx, c, T.text, x + (T.dx ?? 0), y + (T.dy ?? 0), { size, col, align: T.align ?? 'center', avoid: avoid.concat(ptBoxes), prefer: T.prefer });
      if (box) avoid = avoid.concat([box]);
    }
    if (vw.dead) pill(ctx, c, vw.dead, p.x + p.w / 2, p.y + p.h * 0.35, { bg: c.warning, size });
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

function worldOf(params) {
  const D = CatchUpProblemScene.PARAMS;
  const P = { ...D };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && fin(val)) P[k] = Number(val);
  if (!(P.t1 > 0) || !(P.t2 > P.t1)) { P.t1 = D.t1; P.t2 = D.t2; }
  P.t2 = Math.min(P.t2, 30);
  return P;
}

const safe = (p) => { try { return CatchUpProblemScene.outcome(p); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';
const lineFn = (x0, v) => (t) => x0 + v * t;
const SA = (c) => c.s1, SB = (c) => c.s2;

function niceUp(v, steps, most) {
  for (const s of steps) if (v / s <= most) return { step: s, max: Math.max(s, Math.ceil(v / s - 1e-9) * s) };
  const s = steps[steps.length - 1];
  return { step: s, max: Math.ceil(v / s - 1e-9) * s };
}

/** The time a world's full run is shown to: a second past the catch (and past t2), or a while on. */
function runEnd(T, P) { return T.tc != null ? Math.max(T.tc, P.t2) + 1 : P.t2 + 3; }

/** The whole view for one state. */
function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let given = null;
  const cs = isObj(st.compare) ? st.compare : null;
  if (cs && isObj(cs.params)) {
    const tg = safe(P);
    if (tg) given = { P, truth: tg };
    P = worldOf({ ...P, ...cs.params });
  }
  const T = safe(P) || safe(CatchUpProblemScene.PARAMS);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CatchUpProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? CatchUpProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const wi = !!given;
  const ink = wi ? 'wi' : null;

  // axes: fit every world on screen (the what-if world and the given world)
  const worlds = [[T, P]];
  if (given) worlds.push([given.truth, given.P]);
  let tEnd = 0, xTop = 10;
  for (const [W, Q] of worlds) {
    const te = runEnd(W, Q);
    tEnd = Math.max(tEnd, te);
  }
  const X = niceUp(tEnd, [1, 2, 5], 10);
  for (const [W, Q] of worlds) {
    xTop = Math.max(xTop, W.xA0 + W.vA * X.max, W.xB0 + W.vB * X.max, (W.a2 / Q.t2) * X.max, W.b2, W.a2);
  }
  const Y = niceUp(xTop, [20, 40, 50, 100], 4);
  const f = graphFrame(GRAPH, { x: { max: X.max, step: X.step, title: 'time (s)' }, y: { max: Y.max, step: Y.step, title: 'position (m)' } });
  const scale = (RX1 - RX0) / Y.max;
  const road = { hi: Y.max, every: Y.step, toPx: (m) => RX0 + m * scale, fromPx: (px) => (px - RX0) / scale };

  const A = lineFn(T.xA0, T.vA), B = lineFn(T.xB0, T.vB);
  const lines = [], points = [], tris = [], marks = [], tags = [], riders = [];
  let dead = null, tA = 0, tB = 0;
  const givenPts = (dimB) => {
    points.push({ t: P.t1, x: T.a1, col: SA }, { t: P.t2, x: T.a2, col: SA });
    points.push({ t: P.t1, x: T.b1, col: SB, alpha: dimB ? DIM : 1 }, { t: P.t2, x: T.b2, col: SB, alpha: dimB ? DIM : 1 });
  };
  const segA = (o = {}) => lines.push({ fn: A, from: P.t1, to: P.t2, col: SA, ...o });
  const segB = (o = {}) => lines.push({ fn: B, from: P.t1, to: P.t2, col: SB, ...o });

  if (shown === null) {
    // setup / answer form: the four given points only (no line segments: drawn lines would cross on
    // screen and give part (c) away before step 3); riders at t1
    givenPts(false);
    tA = tB = P.t1;
    riders.push({ lane: 0, fn: A }, { lane: 1, fn: B });
    tags.push({ text: 'A', at: [P.t2, T.a2], dx: 16, align: 'left', ink: 'a', prefer: [[0, 22], [0, 46]] });
    tags.push({ text: 'B', at: [P.t2, T.b2], dx: 16, align: 'left', ink: 'b', prefer: [[0, -22], [0, -46]] });
  } else if (shown === 's1') {
    // B: its two points only (a drawn B segment would cross A's and show the catch before step 3)
    givenPts(true);
    const cl = method ? safe({ ...P, method }) : T;
    if (isDead(cl)) { dead = 'set-off time = ?'; segA(); tA = tB = P.t1; riders.push({ lane: 0, fn: A }); }
    else if (method === 'onepoint') {
      // your line: a ray from O through the second point; the true part of A's line dashed
      const Y1 = lineFn(0, cl.vA);
      lines.push({ fn: Y1, from: 0, to: P.t2, col: SA, grow: 'fwd' });
      segA({ dashed: true });
      tA = 0; tB = P.t2;
      riders.push({ lane: 0, fn: Y1 }, { lane: 0, fn: A, ghost: true, tag: 'really', from: P.t1 });
      points.push({ t: P.t1, x: cl.atT1, col: SA, hollow: true, when: 'done' });
      tags.push({ text: fmt(cl.atT1) + ' m', at: [P.t1, cl.atT1], dy: 30, ink: 'a', prefer: [[0, 0], [30, 0]] });
      tags.push({ text: fmt(T.a1) + ' m', at: [P.t1, T.a1], dy: -30, ink: 'a', prefer: [[0, 0], [-30, 0]] });
      tags.push({ text: 'yours', at: [P.t2, T.a2], dx: 18, align: 'left', ink: 'a', prefer: [[0, 0], [0, 30], [0, -30]] });
    } else {
      // the slope between the two points (also the settled frame after part (a))
      segA({ grow: 'fwd' });
      tA = P.t1; tB = P.t2;
      riders.push({ lane: 0, fn: A });
      tris.push({ A: [P.t1, T.a1], B: [P.t2, T.a2], run: fmt(T.dt) + ' s', rise: fmt(T.riseA) + ' m' });
      tags.push({ text: 'A: ' + fmt(T.vA) + ' m/s', at: [P.t2, T.a2], dx: 18, align: 'left', ink: ink || 'a', prefer: [[0, -28], [0, 0], [0, 30]] });
    }
  } else if (shown === 's2') {
    givenPts(true);
    const cl = method ? safe({ ...P, method }) : T;
    if (isDead(cl)) { dead = 'metres - seconds = ?'; segA(); tA = tB = P.t1; riders.push({ lane: 0, fn: A }); }
    else if (method === 'fromO') {
      const Y2 = lineFn(0, T.vA);
      lines.push({ fn: Y2, from: 0, to: P.t2, col: SA, grow: 'fwd' });
      lines.push({ fn: A, from: 0, to: P.t2, dashed: true });
      tA = 0; tB = P.t2;
      riders.push({ lane: 0, fn: Y2 }, { lane: 0, fn: A, ghost: true, tag: 'really' });
      points.push({ t: P.t1, x: cl.atT1, col: SA, hollow: true, when: 'done' });
      points.push({ t: 0, x: T.xA0, col: SA, hollow: true, dashed: true, when: 'done' });
      tags.push({ text: fmt(cl.atT1) + ' m', at: [P.t1, cl.atT1], dy: 30, ink: 'a', prefer: [[0, 0], [30, 0]] });
      tags.push({ text: fmt(T.a1) + ' m', at: [P.t1, T.a1], dy: -30, ink: 'a', prefer: [[0, 0], [-30, 0]] });
      tags.push({ text: 'yours', at: [P.t2, T.vA * P.t2], dx: 18, align: 'left', ink: 'a', prefer: [[0, 0], [0, 30], [0, -30]] });
      tags.push({ text: 'really: ' + fmt(T.xA0) + ' m', at: [0, T.xA0], dx: 16, dy: -26, align: 'left', ink: null, prefer: [[0, 0], [0, -26]] });
    } else {
      // back along A's line from the first point to the start: the clock runs back
      segA();
      lines.push({ fn: A, from: 0, to: P.t1, col: SA, grow: 'back' });
      tA = P.t1; tB = 0;
      riders.push({ lane: 0, fn: A });
      tris.push({ A: [0, T.xA0], B: [P.t1, T.a1], run: fmt(P.t1) + ' s', rise: fmt(T.backA) + ' m' });
      points.push({ t: 0, x: T.xA0, col: SA, when: 'done' });
      tags.push({ text: 'start: ' + fmt(T.xA0) + ' m', at: [0, T.xA0], dx: 16, dy: -74, align: 'left', ink: ink || 'a', prefer: [[0, 0], [0, -26], [0, 44]] });  // high: lower, it hid the triangle's rise label
    }
  } else if (shown === 's3' || shown === 'end') {
    givenPts(false);
    const cl = method ? safe({ ...P, method }) : T;
    const tFull = runEnd(T, P);
    if (isDead(cl)) {
      dead = 'no shared point?';
      segA(); segB(); tA = tB = P.t1;
      riders.push({ lane: 0, fn: A }, { lane: 1, fn: B });
    } else if (method === 'addspeeds') {
      const tw = cl.tc;
      lines.push({ fn: A, from: 0, to: tw, col: SA, grow: 'fwd' }, { fn: B, from: 0, to: tw, col: SB, grow: 'fwd' });
      lines.push({ fn: A, from: tw, to: tFull, dashed: true }, { fn: B, from: tw, to: tFull, dashed: true });
      tA = 0; tB = tw;
      riders.push({ lane: 0, fn: A }, { lane: 1, fn: B });
      marks.push({ t: tw, top: Math.max(cl.xAc, cl.xBc) });
      tags.push({ text: fmt(cl.xAc) + ' m', at: [tw, cl.xAc], dx: 6, dy: -34, align: 'left', ink: 'a', prefer: [[0, 0], [0, -20]] });  // above: left of it is the position axis
      tags.push({ text: fmt(cl.xBc) + ' m', at: [tw, cl.xBc], dx: 14, align: 'left', ink: 'b', prefer: [[0, 14], [0, 0]] });
      tags.push({ text: 'yours: ' + fmt(tw) + ' s', at: [tw, Math.max(cl.xAc, cl.xBc)], dy: -72, dx: 6, align: 'left', ink: 'annot', prefer: [[0, 0], [0, -24]] });  // stacked above the A tag, clear of B's tag
      if (T.tc != null) {
        points.push({ t: T.tc, x: T.xc, col: SA, hollow: true, dashed: true, when: 'done' });
        tags.push({ text: 'really: ' + fmt(T.tc) + ' s', at: [T.tc, T.xc], dx: 16, dy: 26, align: 'left', prefer: [[0, 0], [0, 30], [-60, 30]] });
      }
    } else {
      // set both positions equal: the two lines from the start to the catch (or on, when they never meet)
      const tw = T.tc != null ? T.tc : tFull;
      lines.push({ fn: A, from: 0, to: tw, col: SA, grow: 'fwd' }, { fn: B, from: 0, to: tw, col: SB, grow: 'fwd' });
      if (shown === 'end' && T.tc != null) lines.push({ fn: A, from: tw, to: tFull, col: SA, grow: 'fwd' }, { fn: B, from: tw, to: tFull, col: SB, grow: 'fwd' });
      tA = 0; tB = shown === 'end' ? tFull : tw;
      riders.push({ lane: 0, fn: A }, { lane: 1, fn: B });
      if (T.tc != null) {
        marks.push({ t: T.tc, top: T.xc });
        points.push({ t: T.tc, x: T.xc, col: SA, when: 'done' });
        const early = T.tc < X.max * 0.34;  // near the position axis: put the tag right of the point
        tags.push({ text: fmt(T.tc) + ' s, ' + fmt(T.xc) + ' m', at: [T.tc, T.xc], dx: early ? 16 : -16, dy: -24, align: early ? 'left' : 'right', ink: ink || null, prefer: [[0, 0], [0, -26], [32, 46]] });
      } else {
        tags.push({ text: 'gap stays ' + fmt(T.gap) + ' m', at: [tw, (A(tw) + B(tw)) / 2], dx: -16, align: 'right', ink: ink || null, prefer: [[0, 0]] });
      }
    }
  }

  // what-if: the given world's two lines as dashed outlines (A and B), over the same span
  if (given && shown) {
    const g = given.truth, gA = lineFn(g.xA0, g.vA), gB = lineFn(g.xB0, g.vB), gEnd = runEnd(g, given.P);
    const span = shown === 's1' ? [given.P.t1, given.P.t2] : [0, Math.min(X.max, gEnd)];
    lines.unshift({ fn: gA, from: span[0], to: span[1], dashed: true, alpha: 0.7 });
    if (shown === 's3' || shown === 'end') lines.unshift({ fn: gB, from: span[0], to: span[1], dashed: true, alpha: 0.7 });
    tags.push({ text: 'given', at: [span[1], gA(span[1])], dx: -10, dy: 26, align: 'right', avoidPts: true, prefer: [[0, 0], [0, -52], [0, -80], [0, -108]] });
    for (const t of tags) if (t.text.startsWith('A:') || t.text.startsWith('start:') || /s, /.test(t.text) || t.text.startsWith('gap stays')) t.ink = 'wi';
  }

  // time: the frame's run seconds shown in T_MIN..T_MAX screen seconds
  const span = Math.abs(tB - tA);
  const dur = span > 0 ? Math.min(T_MAX, Math.max(T_MIN, span * PACE)) : 0;

  return { P, T, given, upTo, method, shown, f, road, lines, points, tris, marks, tags, riders, dead, tA, tB, dur };
}
