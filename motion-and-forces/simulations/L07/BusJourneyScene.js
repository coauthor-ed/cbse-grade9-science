/**
 * BusJourneyScene - q-l07-p01, the school bus between two stops (P-135 decision problem).
 * The bus starts from rest at stop A, speeds up evenly for t1 s to vk km/h, runs at that speed
 * for t2 s, then brakes evenly and stops at stop B in t3 s. The decision-problem@1 plugin drives
 * it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   road (top)    two lanes over one metre scale; stop A at 0 m, stop B at the true distance
 *                 (shown only once part (b) is in play, so step 1 never leaks it)
 *   graph (below) the v-t graph builds as the bus moves (MotionGraph board)
 *   speedometer   right column, km/h, with the trip clock under it
 * run.method plays THAT method: its own v-t line and its own bus (or average bus). The true run is
 * drawn outlined beside it (dashed line, dashed bus) with "really" pills when the two differ.
 * compare (what-if) adds a ringed bus on lane 2 and a line in --sim-series-5-ink.
 * Every number drawn comes from outcome(); no controls in the canvas; never celebrates.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipSize, rr, darken, alpha, mix, font } from 'simulations/base/kit/SimLook.js';
import { drawBus } from 'simulations/base/kit/SimVehicles.js';
import { trackSpec, drawTrack, drawSpeedometer, drawScale } from 'simulations/base/kit/SimTrack.js';
import { areaUnder } from 'simulations/base/kit/SimPlot.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { graphFrame, drawGraphPaper, drawAxes, drawThrough, drawTag } from '../shared/MotionGraph.js';

const SQ = '\u00b2';
const BUS_L = 96;                     // px, the bus drawn (not to the road scale: an icon of the bus)
const G = [86, 132];                  // lane ground y (wheels): lane 1 the trip, lane 2 average bus / what-if
const ROAD_X0 = 120, ROAD_X1 = 650;   // px of 0 m and of the scale's end
const SCALE_Y = 164;   // lanes sit low enough that a top-row pill (26 px on a phone) clears every bus roof and stop sign
const GRAPH = { x: 6, y: 210, w: 524, h: 306 };   // starts under the scale numbers (SCALE_Y + 40)
const DIAL = { x: 604, y: 270, r: 58 };
const T_MIN = 1.4, T_MAX = 4.4, PACE = 0.09;   // screen seconds per real second, clamped
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const lastOf = (pts) => pts[pts.length - 1][0];
/** The plugin's number format: up to 2 decimals, trailing zeros dropped. */
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };

export class BusJourneyScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A straight two-lane road seen from the side, with bus stop A on the left and a metre scale under the road. A school bus waits at stop A. Below the road is a velocity-time graph that draws itself as the bus moves, and on the right a speedometer in kilometres per hour with a trip clock. When a method is tried, the solid bus and the solid line follow that method; if the method is wrong, a dashed bus and a dashed line marked really show the true trip. Stop B appears once the distance is in question. For the average speed, a second bus on the near lane runs at one steady speed for the whole trip time. A what-if choice adds a ringed bus and a line in the what-if colour.';

  static METHODS = {
    nounits: { step: 's1' }, convert: { step: 's1' }, vsq: { step: 's1' },
    endavg: { step: 's2' }, topspeed: { step: 's2' }, area: { step: 's2' },
    totaltime: { step: 's3' }, meanlegs: { step: 's3' }, wrongtime: { step: 's3' },
  };

  static PARAMS = { vk: 72, t1: 10, t2: 30, t3: 10, u: 0, conv: 3.6 };

  static UNITS = {
    v: 'm/s', legAvg: 'm/s', avg: 'm/s', vKmh: 'km/h', avgKmh: 'km/h', a: 'm/s^2', aBrake: 'm/s^2',
    s1: 'm', s2: 'm', s3: 'm', total: 'm', T: 's',
  };

  static LABELS = {
    v: 'top speed', vKmh: 'top speed', a: 'acceleration', aBrake: 'braking', legAvg: 'average while speeding up',
    s1: 'speeding-up distance', s2: 'steady-run distance', s3: 'braking distance', total: 'distance A to B',
    T: 'trip time', avg: 'average speed', avgKmh: 'average speed', steady: 'has a steady run', nLegs: 'parts of the trip',
  };

  /**
   * Pure. No method: the true trip. method: what that method claims (same keys, its own world).
   * { dead } for a dead end. from: { a } or { total } runs the later parts from the learner's value (ECF).
   */
  static outcome(params = {}) {
    const p = { ...BusJourneyScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`bus outcome: param ${k} is not a number`);
      return v;
    };
    const vk = n('vk'), t1 = n('t1'), t2 = n('t2'), t3 = n('t3'), u = n('u'), conv = n('conv');
    if (!(vk > 0) || !(t1 > 0) || !(t3 > 0) || t2 < 0 || !(conv > 0) || u < 0) throw new Error('bus outcome: speeds and times out of range');
    if (method && !BusJourneyScene.METHODS[method]) throw new Error(`bus outcome: unknown method ${method}`);
    if (method === 'vsq') return { dead: 'no-distance' };
    if (method === 'wrongtime' && !(t2 > 0)) return { dead: 'no-steady-run' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    // part (a): the top speed in m/s and the acceleration
    let v = method === 'nounits' ? vk : vk / conv;          // nounits: the km/h number taken as m/s
    const fa = fin('a');
    if (fa != null) v = u + fa * t1;
    const a = (v - u) / t1;
    const aBrake = v / t3;
    const vKmh = v * conv;
    const legAvg = (u + v) / 2;

    // part (b): the distance, leg by leg (each method in its own world, so its legs add to its total)
    const T = t1 + t2 + t3;
    let s1 = legAvg * t1, s2 = v * t2, s3 = (v / 2) * t3;
    if (method === 'endavg') { s1 = legAvg * t1; s2 = legAvg * t2; s3 = legAvg * t3; }   // one average for the whole trip
    if (method === 'topspeed') { s1 = v * t1; s2 = v * t2; s3 = v * t3; }                // the top speed all the way
    let total = s1 + s2 + s3;
    const ft = fin('total');
    if (ft != null) total = ft;

    // part (c): the average speed
    const steady = t2 > 0;
    const nLegs = steady ? 3 : 2;
    let avg = total / T;
    if (method === 'meanlegs') avg = (steady ? legAvg + v + legAvg : legAvg + legAvg) / nLegs;
    if (method === 'wrongtime') avg = total / t2;
    const avgKmh = avg * conv;
    return { v, vKmh, a, aBrake, legAvg, s1, s2, s3, total, T, avg, avgKmh, steady, nLegs };
  }

  constructor(container, config) {
    super(container, config);
    this._bjView = buildView(null);
    this._bjT = this._bjView.dur;
    this._bjKey = null;
    this._bjSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._bjView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._bjT = play ? 0 : v.dur;
    this._bjKey = stateKey(state || {});
    this._bjSent = false;
    if (!play) this._bjSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._bjView && this._bjT < this._bjView.dur; }

  /** The trip bus (lane 1) in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const v = this._bjView;
    if (!v) return null;
    const t = this._bjT * v.TS;
    const x = v.road.toPx(posAt(v.main.pts, t));
    return { x: x - BUS_L / 2, y: G[0] - 16 };
  }

  update(d) {
    if (!this._bjView || this._bjT >= this._bjView.dur) return;
    this._bjT = Math.min(this._bjView.dur, this._bjT + d);
    if (this._bjT >= this._bjView.dur) this._bjSettle();
  }

  _bjSettle() {
    if (this._bjSent || this._bjKey == null) return;
    this._bjSent = true;
    emitState(this, this._bjKey);
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._bjView;
    const t = this._bjT * v.TS;            // real trip seconds now
    const done = this._bjT >= v.dur;
    drawBackdrop(ctx, c, 'dots');
    this._bjRoad(ctx, c, v);
    this._bjBuses(ctx, c, v, t, done);
    this._bjStops(ctx, c, v);
    this._bjPills(ctx, c, v, t, done);
    this._bjGraph(ctx, c, v, t, done);
    this._bjDial(ctx, c, v, t, done);
  }

  /** Two kit road lanes and the metre scale (0 m at stop A). */
  _bjRoad(ctx, c, v) {
    const R = v.road;
    G.forEach((g, i) => {
      ctx.save();
      if (i === 1 && !v.lane2) ctx.globalAlpha = 0.55;
      drawTrack(ctx, c, trackSpec({ from: -R.from0, to: R.D, x0: 16, x1: 664, y: g + 4 }), { kind: 'road', ticks: false, depth: 44 });
      ctx.restore();
    });
    drawScale(ctx, c, { vertical: false, at: SCALE_Y, p0: ROAD_X0, p1: ROAD_X1, from: 0, to: R.D, every: R.every, side: 1, size: 20, origin: null });
  }

  /** Bus stop signs: A always, B (the true distance) once part (b) is in play; the what-if B in its colour on lane 2. */
  _bjStops(ctx, c, v) {
    const R = v.road;
    this._bjSign(ctx, c, R.toPx(0), G[0], 'A', c.label);
    if (v.showB) this._bjSign(ctx, c, R.toPx(v.truth.total), G[0], 'B', c.label);
    if (v.cmp && v.cmp.showB) this._bjSign(ctx, c, R.toPx(v.cmp.truth.total), G[1], 'B', c.s5ink);
  }

  /** A stop post at x on the far kerb of the lane, its plate just ahead of a bus that stops there. */
  _bjSign(ctx, c, x, g, letter, col) {
    const top = g - 32;
    ctx.save();
    ctx.strokeStyle = col === c.label ? darken(c.stroke, 0.3) : col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, top + 4); ctx.lineTo(x, g - 18); ctx.stroke();
    rr(ctx, x + 2, top, 26, 24, 7); ctx.fillStyle = col === c.label ? c.raised : mix(c.bgSurface, col, 0.25); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
    ctx.fillStyle = col; ctx.font = font(c, 900, 20, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + 15, top + 13);
    ctx.restore();
  }

  /** Nose x (px) of every bus in the frame at trip time t. */
  _bjAt(v, t) {
    const R = v.road;
    const out = { main: R.toPx(posAt(v.main.pts, t)) };
    if (v.ghost) out.ghost = R.toPx(posAt(v.ghost.pts, t));
    if (v.avg) {
      const at = (sp) => R.toPx(sp * Math.min(t, v.truth.T));
      out.avg = at(v.avg.speed);
      if (v.avg.ghost != null) out.avgGhost = at(v.avg.ghost);
    }
    if (v.cmp) out.cmp = v.cmp.avgV != null ? R.toPx(v.cmp.avgV * Math.min(t, v.cmp.Tend)) : R.toPx(posAt(v.cmp.pts, t));
    return out;
  }

  _bjBuses(ctx, c, v, t) {
    const X = this._bjAt(v, t);
    // lane 2 first (it sits behind lane 1's bus body)
    if (v.cmp) this._bjBus(ctx, c, X.cmp, G[1], { tone: 5, ring: c.s5ink });
    if (v.avg && !v.cmp) {
      if (X.avgGhost != null) this._bjGhost(ctx, c, X.avgGhost, G[1]);
      this._bjBus(ctx, c, X.avg, G[1], { tone: 2 });
    }
    if (v.ghost) this._bjGhost(ctx, c, X.ghost, G[0]);
    this._bjBus(ctx, c, X.main, G[0], { tone: 'gold' });
    if (v.dead) this._bjDead(ctx, c, v);
  }

  /** The pills: lane 1's in the top row, lane 2's share it (kept off lane 1's buses); packed so none overlap or leave the canvas. */
  _bjPills(ctx, c, v, t, done) {
    const X = this._bjAt(v, t);
    const top = [];
    if (v.ghost && done) {
      top.push({ text: 'your method', x: X.main - BUS_L / 2, bg: c.gold });
      top.push({ text: 'really', x: X.ghost - BUS_L / 2, bg: c.label });
    }
    if (v.dead) top.push({ text: 'no distance is given', x: 360, bg: c.label });
    // lane 2's pills share the top row (only step 3 and a what-if use lane 2, and then lane 1 has none); lane2 pills
    // must not sit over lane 1's buses, so those buses are blocks for them
    if (v.cmp) top.push({ text: 'what if', x: X.cmp - BUS_L / 2, bg: c.s5ink, lane2: true });
    if (v.avg && done && !v.cmp) {
      const mine = `${X.avgGhost != null ? 'your method: ' : 'average bus: '}${fmt(v.avg.speed)} m/s`;
      top.push({ text: mine, x: X.avg - BUS_L / 2, bg: c.s2, lane2: true });
      if (X.avgGhost != null) top.push({ text: `really: ${fmt(v.avg.ghost)} m/s`, x: X.avgGhost - BUS_L / 2, bg: c.label, lane2: true });
    }
    const blocks = [[X.main - BUS_L - 6, X.main + 6]];
    if (X.ghost != null) blocks.push([X.ghost - BUS_L - 6, X.ghost + 6]);
    this._bjRow(ctx, c, top, blocks);
  }

  /** Pill type size: the kit 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _bjPillPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  /** Lay pills out on one row: in x order, no overlaps, inside 8..672 px; a lane2 pill also keeps off the blocks. */
  _bjRow(ctx, c, items, blocks = []) {
    if (!items.length) return;
    const size = this._bjPillPx();
    // kit chip size (the pill's own box); the row hugs the top edge so it clears the bus roofs (top at G[0] - 36)
    const list = items.map((it) => ({ ...it, w: chipSize(ctx, c, it.text, size).w })).sort((p, q) => p.x - q.x);
    const y = chipSize(ctx, c, 'M', size).h / 2 + 1;
    // place in x order; when the blocks leave no room (a phone's big pills), lay out again without them: the row
    // sits above every bus roof, so a lane2 pill over a lane 1 bus never covers it
    const lay = (bl) => {
      const hitAt = (it, l) => it.lane2 && bl.find(([b0, b1]) => l < b1 && l + it.w > b0);
      let right = 8;
      for (const it of list) {
        let l = Math.max(it.x - it.w / 2, right), b, n = 0;
        while ((b = hitAt(it, l)) && n++ < 4) l = b[1];
        it.l = l; right = l + it.w + 8;
      }
      if (right - 8 > 672) {
        let lim = 672;
        for (let i = list.length - 1; i >= 0; i--) {
          const it = list[i];
          let l = Math.min(it.l, lim - it.w), b, n = 0;
          while ((b = hitAt(it, l)) && n++ < 4) l = b[0] - it.w;
          it.l = l; lim = l - 8;
        }
      }
      return list.every((it, i) => it.l >= 8 - 1e-6 && it.l + it.w <= 672 + 1e-6 && (i === 0 || it.l >= list[i - 1].l + list[i - 1].w + 4));
    };
    if (!lay(blocks)) lay([]);
    for (const it of list) pill(ctx, c, it.text, Math.max(8, it.l) + it.w / 2, y, { bg: it.bg, size });
  }

  /** The kit bus with its nose at x on ground y; ring: the what-if ring colour. */
  _bjBus(ctx, c, x, y, o = {}) {
    drawBus(ctx, c, { x: x - BUS_L / 2, y, length: BUS_L, roll: x / 8, tone: o.tone ?? 'gold' });
    if (o.ring) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x - BUS_L / 2, y - 16, BUS_L * 0.62, 28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = o.ring; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  }

  /** The true run's bus: an outline only (dashed body and wheels), in the label ink. */
  _bjGhost(ctx, c, x, y) {
    const L = BUS_L, x0 = x - L, h = 0.34 * L;
    ctx.save();
    ctx.setLineDash([6, 4]); ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    rr(ctx, x0, y - h - 4, L, h, 9);
    ctx.fillStyle = alpha(mix(c.bgSurface, c.label, 0.12), 0.55); ctx.fill(); ctx.stroke();
    for (const wx of [x0 + L * 0.2, x0 + L * 0.77]) { ctx.beginPath(); ctx.arc(wx, y - 4, L * 0.062, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }

  /** vsq: the speeding-up part's distance is not given; a bracket "s = ?" on the road. */
  _bjDead(ctx, c, v) {
    const x0 = v.road.toPx(0), x1 = Math.min(ROAD_X1 - 20, x0 + 220);
    ctx.save();
    ctx.strokeStyle = c.warning; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.setLineDash([8, 6]);
    const y = G[1] - 8;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x0, y - 8); ctx.lineTo(x0, y + 8); ctx.moveTo(x1, y - 8); ctx.lineTo(x1, y + 8); ctx.stroke();
    ctx.restore();
    pill(ctx, c, 's = ?', (x0 + x1) / 2, y, { bg: c.warning, size: 20 });
  }

  _bjGraph(ctx, c, v, t, done) {
    const f = v.f;
    drawGraphPaper(ctx, c, f);
    drawAxes(ctx, c, f, 99);
    const cut = (pts) => cutAt(pts, t);
    const avoid = [];
    // the true run outlined (dashed) behind the method's line
    if (v.ghost) this._bjDashed(ctx, c, f, v.ghost.pts, c.label);
    // areas: the right method (and solved frames) colour each leg; a wrong distance method shades its own area
    if (v.areas) {
      const tones = [c.s1, c.s2, c.s4];
      legsOf(v.main.pts).forEach((leg, i) => { const p = cut(leg); if (p.length > 1 && p[p.length - 1][0] > p[0][0] + 1e-6) areaUnder(ctx, c, f, p, { col: tones[i % 3] }); });
    } else if (v.shade) {
      const p = cut(v.main.pts);
      if (p.length > 1) areaUnder(ctx, c, f, p, { col: c.gold, alpha: 0.28 });
    }
    // the what-if run
    if (v.cmp && v.cmp.pts.length > 1) {
      if (v.cmp.avgV == null) drawThrough(ctx, c, f, cut(v.cmp.pts), 1, { col: c.s5ink, width: 5, head: !done });
      else this._bjAvgLine(ctx, c, f, v.cmp.avgV, v.cmp.Tend, c.s5ink, false, t);
    }
    // the method's line (or the solved trip)
    const main = cut(v.main.pts);
    if (main.length > 1) drawThrough(ctx, c, f, main, 1, { col: v.ghost ? c.gold : c.s1, width: 6, head: !done });
    // the average lines (step 3 and the end frame)
    if (v.avg) {
      if (v.avg.ghost != null) this._bjAvgLine(ctx, c, f, v.avg.ghost, v.truth.T, c.label, true, t);
      this._bjAvgLine(ctx, c, f, v.avg.speed, v.truth.T, c.s2, false, t);
    }
    if (v.cmp && v.cmp.avgLine != null) this._bjAvgLine(ctx, c, f, v.cmp.avgLine, v.cmp.truth.T, c.s5ink, true, t);
    // a sweep line at the trip clock while it plays
    if (!done) {
      ctx.save();
      ctx.strokeStyle = alpha(c.annot, 0.8); ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
      const px = f.px(Math.min(t, f.opt.X.max));
      ctx.beginPath(); ctx.moveTo(px, f.base); ctx.lineTo(px, f.plot.y); ctx.stroke();
      ctx.restore();
    }
    if (done) this._bjGraphTags(ctx, c, v, f, avoid);
  }

  _bjDashed(ctx, c, f, pts, col) {
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.setLineDash([9, 6]); ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((d, i) => { const [x, y] = f.at(d); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.restore();
  }

  /** A steady speed for the whole trip time: a flat line and its rectangle outline (area = distance). */
  _bjAvgLine(ctx, c, f, sp, T, col, dashed, t) {
    const T1 = Math.min(T, t);
    if (!(T1 > 0)) return;
    const [x0, y0] = f.at([0, sp]), [x1] = f.at([T1, sp]);
    ctx.save();
    ctx.strokeStyle = col; ctx.lineCap = 'round';
    ctx.lineWidth = 2; ctx.setLineDash([3, 5]);
    ctx.strokeRect(x0, y0, x1 - x0, f.base - y0);
    ctx.lineWidth = dashed ? 3.5 : 5; ctx.setLineDash(dashed ? [9, 6] : []);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
    ctx.restore();
  }

  /** A tag for every number the step's text names, placed clear of each other. */
  _bjGraphTags(ctx, c, v, f, avoid) {
    avoid.push({ x: f.plot.x, y: f.plot.y - 44, w: 210, h: 34 });   // the axis title
    avoid.push({ x: f.plot.x - 10, y: f.plot.y + f.plot.h, w: f.plot.w + 20, h: 34 });   // the time numbers
    avoid.push({ x: f.plot.x + f.plot.w / 2 - 80, y: f.plot.y + f.plot.h + 34, w: 160, h: 40 });   // the time title
    const tag = (text, d, o = {}) => { const [x, y] = f.at(d); const b = drawTag(ctx, c, text, x + (o.dx ?? 0), y + (o.dy ?? 0), { col: o.col ?? c.label, size: 20, avoid, align: o.align }); avoid.push(b); return b; };
    const T = v.truth, M = v.claim || T;
    const kind = v.kind;
    if (kind === 'accel') {
      // the slope triangle of the speeding-up line: run t1, rise v, a = rise / run
      const t1 = v.P.t1, top = M.v, u = v.P.u;
      ctx.save();
      ctx.strokeStyle = v.ghost ? c.gold : c.s1; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
      const [ax, ay] = f.at([t1, u]), [bx, by] = f.at([t1, top]);
      ctx.beginPath(); ctx.moveTo(f.px(0), ay); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.restore();
      const col = v.ghost ? darken(c.gold, 0.25) : c.s1;
      tag(`${fmt(top)} m/s${v.ghost ? '?' : ''}`, [t1, top], { dx: 12, align: 'left', col });
      tag(`a = ${fmt(M.a)} m/s${SQ}${v.ghost ? '?' : ''}`, [t1 * 0.6, u + (top - u) * 0.25], { dx: 14, align: 'left', col });
      if (v.ghost) tag(`really: ${fmt(T.v)} m/s, a = ${fmt(T.a)} m/s${SQ}`, [t1, T.v], { dx: 12, align: 'left' });
    } else if (kind === 'dist') {
      if (v.areas) {
        const legs = legsOf(v.main.pts), vals = [T.s1, T.s2, T.s3].filter((_, i) => i !== 1 || T.steady);
        legs.forEach((leg, i) => {
          const a = leg[0], b = leg[leg.length - 1];
          const mid = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) * (leg.length && a[1] !== b[1] ? 0.33 : 0.5)];
          tag(`${fmt(vals[i])} m`, mid, { col: c.label });
        });
        tag(`total ${fmt(T.total)} m`, [T.T * 0.5, T.v], { dy: -34 });
      } else {
        const sp = v.main.pts[0][1];
        // P-137: a slower flat line (endavg) crosses the rising true line near the axis, so its pill sits a third of
        // the way along, between the two lines; a top-speed line keeps it at the axis, above the rising line
        const low = sp < T.v - 1e-9;
        tag(`${fmt(sp)} m/s`, [low ? T.T * 0.3 : 0, sp], { dx: low ? 0 : 14, dy: -24, align: 'left', col: darken(c.gold, 0.25) });
        tag(`your method: ${fmt(M.total)} m`, [T.T * 0.5, sp * 0.5], { col: darken(c.gold, 0.3) });
        tag(`really: ${fmt(T.total)} m`, [T.T * 0.5, T.v], { dy: -30 });
      }
    } else if (kind === 'avg' && v.avg) {
      const sp = v.avg.speed;
      const col = darken(c.s2, 0.25);
      if (v.avg.ghost != null) {
        const up = sp > v.avg.ghost;
        tag(`your method: ${fmt(sp)} m/s`, [T.T * 0.5, sp], { dy: up ? -24 : 24, col });
        tag(`really: ${fmt(v.avg.ghost)} m/s`, [T.T * (v.method === 'wrongtime' ? 0.3 : 0.5), v.avg.ghost], { dy: up ? 24 : -24 });
        if (v.method === 'wrongtime') {
          // "steady run" sits just right of the "really" tag, on the same row, inside the plot (never on the axis title)
          const r = avoid[avoid.length - 1];
          const b = drawTag(ctx, c, `steady run: ${fmt(v.P.t2)} s`, r.x + r.w + 10, r.y + r.h / 2, { col: c.label, size: 20, avoid, align: 'left', prefer: [[0, 0], [0, -r.h - 6], [0, r.h + 6]] });
          avoid.push(b);
        }
      } else if (!v.cmp) {
        tag(`${fmt(sp)} m/s = ${fmt(T.avgKmh)} km/h`, [T.T * 0.5, sp], { dy: 26, col });
      }
      // P-137: with a what-if trip drawn, its lines can run through the middle of the plot, so the pill takes the
      // first place where its box crosses no line (trips, leg edges, averages) and no y-axis number
      if (v.method !== 'wrongtime') {
        const txt = `${fmt(T.total)} m in ${fmt(T.T)} s`, vy = Math.min(sp, v.avg.ghost ?? sp) * 0.35;
        let box = null;
        if (v.cmp) {
          const w = this._bjTagW(ctx, c, txt), h = 32, cands = [];
          for (const k of [1, 0.6, 1.5, 0.3, 2]) for (const fx of [0.5, 0.6, 0.4, 0.7, 0.3, 0.65, 0.55, 0.45, 0.35, 0.75, 0.25, 0.8, 0.2]) {
            const [cx, cy] = f.at([T.T * fx, vy * k]); cands.push([cx - w / 2, cy - h / 2]);
          }
          box = this._bjFree(v, w, h, cands, avoid);
        }
        if (box) avoid.push(drawTag(ctx, c, txt, box.x, box.y + box.h / 2, { col: c.label, size: 20, avoid, align: 'left', prefer: [[0, 0]] }));
        else tag(txt, [T.T * 0.5, vy]);
      }
    }
    if (v.cmp && v.cmp.label) {
      const C = v.cmp;
      // anchor: the end of a flat line, else the last top corner of the what-if trip
      const top = C.pts.filter((q) => q[1] > 0).pop() || C.pts[C.pts.length - 1];
      const d = C.avgV != null ? [C.Tend, C.avgV] : top;
      const align = d[0] > f.opt.X.max * 0.6 ? 'right' : 'left';
      // P-137: the pill keeps off every line and the y-axis numbers: the old spots first, then along its row and above
      const w = this._bjTagW(ctx, c, C.label), h = 32;
      const [ax, ay] = f.at(d), x0 = ax + 10 + (align === 'right' ? -w : 0), y0 = ay - 26 - h / 2;
      const cands = [[0, 0], [0, -h - 6], [0, h + 6], [w / 2 + 12, 0], [-w / 2 - 12, 0], [0, -2 * h - 10], [0, 2 * h + 10]].map(([dx, dy]) => [x0 + dx, y0 + dy]);
      // then the nearest spot on a fine grid over the whole sheet (the strip above the plot included)
      const grid = [];
      for (let k = -30; k <= 30; k++) for (let j = -40; j <= 40; j++) grid.push([x0 + k * 16, y0 + j * 6]);
      grid.sort((A, B) => Math.hypot(A[0] - x0, (A[1] - y0) * 1.5) - Math.hypot(B[0] - x0, (B[1] - y0) * 1.5));
      cands.push(...grid);
      const box = this._bjFree(v, w, h, cands, avoid);
      if (box) avoid.push(drawTag(ctx, c, C.label, box.x, box.y + box.h / 2, { col: c.s5ink, size: 20, avoid, align: 'left', prefer: [[0, 0]] }));
      else tag(C.label, d, { dx: 10, dy: -26, align, col: c.s5ink });
    }
  }

  /** P-137: a size-20 tag's width (drawTag's own measure). */
  _bjTagW(ctx, c, text) {
    ctx.save(); ctx.font = font(c, 800, 20); const w = ctx.measureText(text).width + 20; ctx.restore();
    return w;
  }

  /** P-137: every line drawn on the graph at rest, as px segments (trips, leg edges, average lines and their ends). */
  _bjSegs(v, f) {
    const segs = [];
    const poly = (pts, edges) => {
      for (let i = 1; i < pts.length; i++) segs.push([f.at(pts[i - 1]), f.at(pts[i])]);
      if (edges) pts.forEach((q) => segs.push([f.at([q[0], 0]), f.at(q)]));
    };
    const flat = (sp, T) => { segs.push([f.at([0, sp]), f.at([T, sp])]); segs.push([f.at([T, 0]), f.at([T, sp])]); };
    poly(v.main.pts, true);
    if (v.ghost) poly(v.ghost.pts, false);
    if (v.avg) { flat(v.avg.speed, v.truth.T); if (v.avg.ghost != null) flat(v.avg.ghost, v.truth.T); }
    const C = v.cmp;
    if (C) {
      if (C.avgV != null) flat(C.avgV, C.Tend); else poly(C.pts, true);
      if (C.avgLine != null) flat(C.avgLine, C.truth.T);
    }
    return segs;
  }

  /** P-137: the candidate box (top-left px) inside the graph sheet, clear of the avoid boxes and the y-axis numbers,
   *  that the lines cross least (5 px gap): the first fully clear one, else the one with the fewest line points;
   *  null when every candidate leaves the sheet or hits a box. */
  _bjFree(v, w, h, cands, avoid) {
    // the search runs once per view and box set (draw runs every frame)
    const key = JSON.stringify([w, h, cands[0], avoid.map((a) => a && [a.x, a.y, a.w, a.h].map(Math.round))]);
    const memo = (v._bjFreeMemo ??= new Map());
    if (memo.has(key)) return memo.get(key);
    const r = this._bjFreeSearch(v.f, w, h, cands, avoid, this._bjSegs(v, v.f));
    memo.set(key, r);
    return r;
  }

  _bjFreeSearch(f, w, h, cands, avoid, segs) {
    const p = f.plot, S = f.sheet, gap = 5;
    const yNums = { x: S.x, y: p.y - 16, w: p.x - S.x + 2, h: p.h + 32 };
    const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const cost = (b) => {
      let n = 0;
      for (const [a, q] of segs) {
        const m = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 2));
        for (let k = 0; k <= m; k++) {
          const x = a[0] + ((q[0] - a[0]) * k) / m, y = a[1] + ((q[1] - a[1]) * k) / m;
          if (x > b.x - gap && x < b.x + b.w + gap && y > b.y - gap && y < b.y + b.h + gap) n++;
        }
      }
      return n;
    };
    let best = null, bestN = Infinity;
    for (const [x, y] of cands) {
      const b = { x, y, w, h };
      if (x < S.x + 8 || x + w > S.x + S.w - 8 || y < S.y + 6 || y + h > f.base) continue;
      if (over(b, yNums) || avoid.some((a) => a && over(a, b))) continue;
      const n = cost(b);
      if (n === 0) return b;
      if (n < bestN) { best = b; bestN = n; }
    }
    return best;
  }

  _bjDial(ctx, c, v, t, done) {
    // the speed of the trip bus (lane 1) in km/h, and the trip clock
    const sp = speedAt(v.main.pts, t);
    const kmh = sp * v.P.conv;
    drawSpeedometer(ctx, c, { x: DIAL.x, y: DIAL.y, r: DIAL.r, max: 120, major: 60, minor: 20, value: Math.min(120, kmh), unit: '', size: 20, tone: 6 });
    const peg = kmh > 120 + 1e-6;
    if (peg && (done || t > 0)) pill(ctx, c, `${fmt(kmh)} km/h?`, DIAL.x, DIAL.y + DIAL.r + 26, { bg: c.warning, size: 20 });
    else drawTag(ctx, c, `${fmt(kmh)} km/h`, DIAL.x, DIAL.y + DIAL.r + 26, { size: 20 });
    if (done && v.kind === 'accel' && !v.ghost) drawTag(ctx, c, `= ${fmt(sp)} m/s`, DIAL.x, DIAL.y + DIAL.r + 64, { size: 20, col: c.s1 });
    else drawTag(ctx, c, `t = ${fmt(Math.round(t * 10) / 10)} s`, DIAL.x, DIAL.y + DIAL.r + 64, { size: 20 });
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

function worldOf(params) {
  const P = { ...BusJourneyScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  const D = BusJourneyScene.PARAMS;
  if (!(P.vk > 0)) P.vk = D.vk;
  if (!(P.t1 > 0)) P.t1 = D.t1;
  if (!(P.t3 > 0)) P.t3 = D.t3;
  if (!(P.conv > 0)) P.conv = D.conv;
  P.t2 = Math.max(0, P.t2); P.u = Math.max(0, P.u);
  P.vk = Math.min(P.vk, 150); P.t1 = Math.min(P.t1, 60); P.t2 = Math.min(P.t2, 120); P.t3 = Math.min(P.t3, 60);
  return P;
}

const safe = (p) => { try { return BusJourneyScene.outcome(p); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

/** The true v-t corners of a trip: [[0,u],[t1,v],[t1+t2,v],[T,0]] (the steady corner drops at t2 = 0). */
function tripPts(P, v) {
  const out = [[0, P.u], [P.t1, v]];
  if (P.t2 > 0) out.push([P.t1 + P.t2, v]);
  out.push([P.t1 + P.t2 + P.t3, 0]);
  return out;
}
/** The legs of a corner list, each [[t,v],[t,v]]. */
function legsOf(pts) { const out = []; for (let i = 1; i < pts.length; i++) out.push([pts[i - 1], pts[i]]); return out; }
/** The corner list up to time t (the line so far). */
function cutAt(pts, t) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ta, va] = pts[i - 1], [tb, vb] = pts[i];
    if (t >= tb) { out.push(pts[i]); continue; }
    if (t > ta) out.push([t, va + ((vb - va) * (t - ta)) / (tb - ta)]);
    break;
  }
  return out;
}
/** Distance at time t: the area under the corner list up to t. */
function posAt(pts, t) {
  const p = cutAt(pts, t);
  let s = 0;
  for (let i = 1; i < p.length; i++) s += ((p[i][0] - p[i - 1][0]) * (p[i][1] + p[i - 1][1])) / 2;
  return s;
}
function speedAt(pts, t) { const p = cutAt(pts, t); return t <= 0 ? pts[0][1] : p[p.length - 1][1]; }

function nice(max, steps, room = 1) {
  for (const s of steps) if (max / s <= 5) return { step: s, max: Math.max(s, Math.ceil((max * room) / s - 1e-9) * s) };
  const s = steps[steps.length - 1];
  return { step: s, max: Math.ceil((max * room) / s) * s };
}

/** One trip view (main or what-if) for a step: the corner list the bus follows. */
function tripFor(P, truth, method, step) {
  const claim = method ? safe({ ...P, method }) : truth;
  if (!claim || isDead(claim)) return { pts: [[0, P.u], [0, P.u]], claim, dead: claim ? claim.dead : 'none' };
  if (step === 's1') return { pts: [[0, P.u], [P.t1, claim.v]], claim };
  if (method === 'endavg') return { pts: [[0, claim.legAvg], [truth.T, claim.legAvg]], claim };
  if (method === 'topspeed') return { pts: [[0, claim.v], [truth.T, claim.v]], claim };
  return { pts: tripPts(P, truth.v), claim };
}

/** The whole view for one state. */
function buildView(S) {
  const st = isObj(S) ? S : {};
  const P = worldOf(st.params);
  const truth = safe(P) || safe(BusJourneyScene.PARAMS);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && BusJourneyScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? BusJourneyScene.METHODS[method].step : null;
  // the step this frame shows: the method's step, else the steps solved so far
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  let main, ghost = null, claim = null, dead = null, avg = null, areas = false, shade = false, kind = null;
  if (!shown) {
    main = { pts: [[0, P.u], [0, P.u]] };
  } else if (shown === 's1') {
    const r = tripFor(P, truth, method, 's1');
    main = r; claim = method ? r.claim : null; dead = r.dead || null; kind = dead ? null : 'accel';
    if (method && !dead && Math.abs(r.claim.v - truth.v) > 1e-9) ghost = tripFor(P, truth, null, 's1');
  } else if (shown === 's2') {
    const r = tripFor(P, truth, method, 's2');
    main = r; claim = method ? r.claim : null; kind = 'dist';
    if (method && Math.abs(r.claim.total - truth.total) > 1e-9) { ghost = { pts: tripPts(P, truth.v) }; shade = true; } else areas = true;
  } else {
    // s3 and the end frame: the true trip on lane 1, the average bus on lane 2
    main = { pts: tripPts(P, truth.v) }; kind = 'avg'; areas = shown === 'end' || !method;
    const cl = method ? safe({ ...P, method }) : truth;
    claim = method ? cl : null;
    if (isDead(cl)) dead = cl.dead;
    else avg = { speed: cl.avg, ghost: method && Math.abs(cl.avg - truth.avg) > 1e-9 ? truth.avg : null };
  }
  const showB = shown === 's2' || shown === 's3' || shown === 'end';

  // what-if: a world (lever) or another option's method, ringed on lane 2 in the what-if colour
  let cmp = null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && BusJourneyScene.METHODS[cs.method]) {
    const cm = cs.method, s2 = BusJourneyScene.METHODS[cm].step;
    const cl = safe({ ...P, method: cm });
    if (cl && !isDead(cl)) {
      if (s2 === 's3') cmp = { pts: [[0, cl.avg], [truth.T, cl.avg]], avgV: cl.avg, Tend: truth.T, truth, label: `what if: ${fmt(cl.avg)} m/s` };
      else { const r = tripFor(P, truth, cm, s2); cmp = { pts: r.pts, truth, label: s2 === 's1' ? `what if: ${fmt(cl.v)} m/s` : `what if: ${fmt(cl.total)} m` }; }
    }
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc) {
      const s1only = cstep === 's1';
      cmp = { pts: s1only ? [[0, Pc.u], [Pc.t1, tc.v]] : tripPts(Pc, tc.v), truth: tc, P: Pc, showB: !s1only, avgLine: cstep === 's3' || cstep === 'end' ? tc.avg : null };
      cmp.label = s1only ? `what if: ${fmt(Pc.vk)} km/h = ${fmt(tc.v)} m/s, a = ${fmt(tc.a)} m/s${SQ}` : (cstep === 's2' ? `what if: ${fmt(tc.total)} m` : `what if: ${fmt(tc.total)} m, ${fmt(tc.avg)} m/s`);
    }
  }

  // time: the longest run in the frame (trip seconds), shown in T_MIN..T_MAX screen seconds
  const lastT = (pts) => pts[pts.length - 1][0];
  let Tlong = Math.max(lastT(main.pts), ghost ? lastT(ghost.pts) : 0, avg ? truth.T : 0, cmp ? lastT(cmp.pts) : 0);
  if (dead) Tlong = 0;
  const dur = Tlong > 0 ? Math.min(T_MAX, Math.max(T_MIN, Tlong * PACE)) : 0;
  const TS = dur > 0 ? Tlong / dur : 1;

  // road: fits B, every bus's end and the what-if B
  const ends = [posAt(main.pts, 1e9), ghost ? posAt(ghost.pts, 1e9) : 0, showB ? truth.total : 0, avg ? avg.speed * truth.T : 0, avg && avg.ghost != null ? avg.ghost * truth.T : 0];
  if (cmp) ends.push(cmp.avgV != null ? cmp.avgV * cmp.Tend : posAt(cmp.pts, 1e9), cmp.showB ? cmp.truth.total : 0);
  const Dneed = Math.max(200, ...ends);
  const every = Dneed <= 500 ? 100 : Dneed <= 1200 ? 200 : 500;
  const D = Math.ceil((Dneed * 1.02) / every - 1e-9) * every;
  const scale = (ROAD_X1 - ROAD_X0) / D;
  const road = { D, every, from0: (ROAD_X0 - 16) / scale, toPx: (m) => ROAD_X0 + m * scale };

  // graph: fits the trip time and every speed drawn
  const vs = [truth.v, ...main.pts.map((q) => q[1]), ...(ghost ? ghost.pts.map((q) => q[1]) : []), ...(cmp ? cmp.pts.map((q) => q[1]) : []), avg ? avg.speed : 0];
  const X = nice(Math.max(truth.T, cmp ? lastT(cmp.pts) : 0), [5, 10, 20, 50], 1);
  const Y = nice(Math.max(...vs), [2, 5, 10, 20, 25, 50], 1.08);
  const f = graphFrame(GRAPH, { x: { max: X.max, step: X.step, minor: 5, title: 'time (s)' }, y: { max: Y.max, step: Y.step, minor: 2, title: 'velocity (m/s)' }, size: 20 });

  return { P, truth, upTo, method, main, ghost, claim, dead, avg, areas, shade, kind, showB, cmp, lane2: !!(avg || cmp), road, f, dur, TS };
}
