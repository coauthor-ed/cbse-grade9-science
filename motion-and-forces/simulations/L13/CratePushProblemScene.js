/**
 * CratePushProblemScene - q-l13-p01 "Asha's crate" (decision-problem@1).
 * A crate at rest on a level floor; Asha pushes it with a steady force P for t s; friction is at most f
 * (and is f once it slides). The plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   floor (top)   Asha and the crate; equal-time dots each second under the floor (row 1: the method shown,
 *                 row 2: the true run when the method differs). The metre ruler with numbers appears only for
 *                 part (c) and the end frame, so steps 1 and 2 never show the distance.
 *   panel (below) a fixed free-body crate: push, friction, and the net force arrow.
 *   stopwatch     top left; readings top right.
 * Step 1 runs only 1 s (so the speed at t s is not shown); step 2 runs t s with no ruler numbers.
 * Every number drawn comes from outcome(); no controls in the canvas; never celebrates.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop } from 'simulations/base/kit/SimLook.js';
import { figureLook } from 'simulations/base/kit/SimFigure.js';
import { drawStopwatch } from 'simulations/base/kit/SimApparatus.js';
import { trackSpec, drawStrobe, drawScale } from 'simulations/base/kit/SimTrack.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawTag } from '../shared/MotionGraph.js';
import { drawForce, drawNet, drawBoxOn, drawPusher } from '../shared/ForceCast.js';

const SQ = '\u00b2';
const FLOOR = 262, BW = 100, BH = 84, PH = 150;
const X0 = 170, FRONT0 = X0 + BW / 2, FLOOR_X1 = 660;   // crate centre at the start; 0 m at its front face
const ROW1 = FLOOR + 48, ROW2 = FLOOR + 74, RULER_Y = FLOOR + 96;
const PANEL_Y = 404, PB = { x: 330, y: 492, w: 76, h: 60 }, PXN = 0.8, NET_X = 516, NET_Y = 446;
const D_MIN = 1.6, D_MAX = 3.6, PACE = 0.6;          // screen seconds: clamped run length
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };

export class CratePushProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A level tiled floor seen from the side. Asha stands behind a wooden crate and pushes it to the right. A stopwatch sits at the top left. Under the floor, a row of dots marks where the front of the crate is at each second. Below that, a box shows the forces on the crate: the push to the right, friction to the left, and the net force arrow. When a method is tried, the solid crate and the first row of dots follow that method; if the method is wrong, a dashed crate and a second row of dots show the true run. A metre ruler with numbers appears only when the distance is asked.';

  static METHODS = {
    pushonly: { step: 's1' }, vt: { step: 's1' }, net: { step: 's1' },
    uat: { step: 's2' }, st: { step: 's2' },
    vtime: { step: 's3' }, half: { step: 's3' },
  };

  static PARAMS = { P: 100, f: 60, m: 40, t: 4, u: 0 };

  static UNITS = { net: 'N', fr: 'N', a: 'm/s^2', v: 'm/s', s: 'm', vmean: 'm/s', tsq: 's^2' };

  static LABELS = {
    net: 'net force', fr: 'friction', a: 'acceleration', v: 'speed at the end', s: 'distance',
    vmean: 'average speed', tsq: 'time squared', stays: 'stays at rest',
  };

  /**
   * Pure. No method: the true run. method: what that method claims (same keys, its own world).
   * { dead } for a dead end. from: { a } or { v } runs the later parts from the learner's value (ECF).
   * stays is true when the push is not more than the largest friction, else null (zero counts as present).
   */
  static outcome(params = {}, from0 = null) {
    const p = { ...CratePushProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(from0) ? from0 : isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`crate outcome: param ${k} is not a number`);
      return v;
    };
    const P = n('P'), f = n('f'), m = n('m'), t = n('t'), u = n('u');
    if (P < 0 || f < 0 || !(m > 0) || !(t > 0) || u !== 0) throw new Error('crate outcome: values out of range');
    if (method && !CratePushProblemScene.METHODS[method]) throw new Error(`crate outcome: unknown method ${method}`);
    if (method === 'vt') return { dead: 'no-speed' };
    if (method === 'st') return { dead: 'no-distance' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    // part (a): the net force and the acceleration
    let fr = Math.min(P, f), stays = P <= f ? true : null;
    if (method === 'pushonly') { fr = 0; stays = null; }          // friction left out: the push taken as the net force
    const net = P - fr;
    let a = net / m;
    const fa = fin('a');
    if (fa != null) a = fa;

    // part (b): the speed at t s
    let v = u + a * t;
    const fv = fin('v');
    if (fv != null) v = fv;

    // part (c): the distance
    const vmean = (u + v) / 2, tsq = t * t;
    const s = method === 'vtime' ? v * t : vmean * t;               // vtime: the end speed used for the whole time
    return { net: r6(net), fr: r6(fr), a: r6(a), v: r6(v), s: r6(s), vmean: r6(vmean), tsq: r6(tsq), stays };
  }

  constructor(container, config) {
    super(container, config);
    this._cpView = buildView(null);
    this._cpT = this._cpView.dur;
    this._cpKey = null;
    this._cpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._cpView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._cpT = play ? 0 : v.dur;
    this._cpKey = stateKey(state || {});
    this._cpSent = false;
    try { this._canvas?.setAttribute?.('aria-label', v.aria); } catch { /* no canvas yet */ }
    if (!play) this._cpSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._cpView && this._cpT < this._cpView.dur; }

  /** The crate on the floor in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const v = this._cpView;
    if (!v) return null;
    const s = v.main.sAt(Math.min(v.T, this._cpT * v.TS));
    return { x: v.toPx(s) - BW / 2, y: FLOOR - BH - 10 };
  }

  update(d) {
    if (!this._cpView || this._cpT >= this._cpView.dur) return;
    this._cpT = Math.min(this._cpView.dur, this._cpT + d);
    if (this._cpT >= this._cpView.dur) this._cpSettle();
  }

  _cpSettle() {
    if (this._cpSent || this._cpKey == null) return;
    this._cpSent = true;
    emitState(this, this._cpKey);
  }

  /** Text size: 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _cpPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._cpView;
    const done = this._cpT >= v.dur;
    const tn = done ? v.T : Math.min(v.T, this._cpT * v.TS);   // real seconds now
    const size = this._cpPx();
    drawBackdrop(ctx, c, 'dots');
    if (v.ruler) drawScale(ctx, c, { vertical: false, at: RULER_Y, p0: FRONT0, p1: v.toPx(v.D), from: 0, to: v.D, every: v.every, minor: v.every / 2, origin: null, side: 1, size });
    this._cpRows(ctx, c, v, tn, size);
    this._cpFloor(ctx, c, v, tn, size);
    this._cpPanel(ctx, c, v, size);
    const dial = v.T > 1 ? (v.T <= 5 ? 5 : 10) : 5;
    drawStopwatch(ctx, c, { x: 56, y: 62, r: 40, seconds: tn, dialSeconds: dial, size, text: `${fmt(Math.round(tn * 10) / 10)} s` });
    if (done) this._cpReadings(ctx, c, v, size);
  }

  /** Equal-time dots, one per second, for the method shown (row 1) and the true run (row 2). */
  _cpRows(ctx, c, v, tn, size) {
    const spec = trackSpec({ from: 0, to: v.D, x0: FRONT0, x1: v.toPx(v.D), y: ROW1 });
    const dots = (run) => run.times.filter((ti) => ti <= tn + 1e-6).map((ti) => run.sAt(ti));
    if (v.T > 0) {
      const at = dots(v.main);
      if (at.length) drawStrobe(ctx, c, spec, { at, marks: 'dots', markTone: v.cmp ? 's5ink' : v.ghost ? 'gold' : 'annot' });
      if (v.ghost) {
        const at2 = dots(v.ghost);
        if (at2.length) drawStrobe(ctx, c, { ...spec, y: ROW2 }, { at: at2, marks: 'dots', markTone: 'label' });
      }
    }
    if (v.ghost) {
      drawTag(ctx, c, v.cmp ? 'what if' : 'your method', 8, ROW1, { size: size - 4, col: v.cmp ? c.s5ink : c.gold, align: 'left', prefer: [[0, 0]] });
      drawTag(ctx, c, v.cmp ? 'your problem' : 'really', 8, ROW2 + 4, { size: size - 4, align: 'left', prefer: [[0, 0]] });
    }
  }

  /** The floor, the true crate outlined (dashed) when it differs, and Asha pushing the crate of the method shown. */
  _cpFloor(ctx, c, v, tn, size) {
    const sx = v.toPx(v.main.sAt(tn)) - FRONT0;
    if (v.ghost) {
      const gx = X0 + v.toPx(v.ghost.sAt(tn)) - FRONT0;
      ctx.save();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = c.label;
      ctx.strokeRect(gx - BW / 2, FLOOR - BH, BW, BH);
      ctx.restore();
    }
    const box = drawBoxOn(ctx, c, { x: X0 + sx, y: FLOOR, w: BW, h: BH, kind: 'crate', surface: 'tiles', x0: 0, x1: 680, surfaceH: 32 });
    if (v.ghost && tn > 0) {   // redraw the dashed outline over the solid crate where they overlap
      const gx = X0 + v.toPx(v.ghost.sAt(tn)) - FRONT0;
      ctx.save(); ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.globalAlpha *= 0.85;
      ctx.strokeRect(gx - BW / 2, FLOOR - BH, BW, BH); ctx.restore();
    }
    const effort = v.T > 0 ? 0.8 : 0.6;
    drawPusher(ctx, c, { at: { x: box.back.x + 2, y: FLOOR - 0.6 * PH }, y: FLOOR, height: PH, effort, facing: 1, x: box.back.x - 56 - 7 * effort,
      look: figureLook(c, { skin: 2, hairStyle: 'buns', hair: 0, top: 's6', bottom: 's6', bottomStyle: 'shorts', shoeStyle: 'sneaker', mood: 'effort' }) });
    drawTag(ctx, c, `${fmt(v.P.m)} kg`, box.centre.x, box.centre.y + 4, { size, prefer: [[0, 0]] });
    if (!v.shown) drawTag(ctx, c, 'Asha', box.back.x - 70, FLOOR - PH - 16, { size, prefer: [[0, 0]] });
  }

  /** The fixed free-body panel: push right, friction left, the net force arrow on the right. */
  _cpPanel(ctx, c, v, size) {
    ctx.save();
    ctx.strokeStyle = c.annot; ctx.globalAlpha *= 0.35; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, PANEL_Y); ctx.lineTo(664, PANEL_Y); ctx.stroke();
    ctx.restore();
    const F = v.forces;
    const box = drawBoxOn(ctx, c, { x: PB.x, y: PB.y, w: PB.w, h: PB.h, kind: 'crate' });
    drawForce(ctx, c, box.front.x, box.centre.y, { newtons: F.P, scale: PXN, label: `push ${fmt(F.P)} N`, size, fit: false });
    if (F.fr == null) {
      drawTag(ctx, c, `friction: at most ${fmt(F.f)} N`, box.back.x - 10, PB.y - 14, { size, col: c.s3, align: 'right', prefer: [[0, 0]] });
      return;
    }
    const ka = F.ghostFr ? 0.28 : 1;
    if (F.fr > 0 || F.ghostFr) {
      const fl = F.ghostFr ? F.f : F.fr;
      drawForce(ctx, c, box.bottom.x, box.bottom.y - 2, { newtons: fl, scale: PXN, angle: Math.PI, label: '', alpha: ka, size, fit: false });
      drawTag(ctx, c, F.ghostFr ? 'friction left out' : `friction ${fmt(F.fr)} N`, box.back.x - 10, PB.y - 14, { size, col: c.s3, alpha: F.ghostFr ? 0.8 : 1, align: 'right', prefer: [[0, 0]] });
    }
    drawNet(ctx, c, NET_X, NET_Y, [{ newtons: F.net, dir: 1 }], { scale: PXN, label: F.net > 1e-9 ? `net ${fmt(F.net)} N` : 'net force = 0', size, side: 1, fit: false });
  }

  /** The readings, top right, once the run has settled. Only what this step has reached. */
  _cpReadings(ctx, c, v, size) {
    const lines = v.read;
    const h = size + 18;
    lines.forEach((ln, i) => drawTag(ctx, c, ln.text, 670, 26 + i * h, { size, col: ln.col ? c[ln.col] : c.label, align: 'right', prefer: [[0, 0]] }));
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

const safe = (p) => { try { return CratePushProblemScene.outcome(p); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

function worldOf(params) {
  const P = { ...CratePushProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  const D = CratePushProblemScene.PARAMS;
  if (!(P.m > 0)) P.m = D.m;
  if (!(P.t > 0)) P.t = D.t;
  P.P = Math.min(Math.max(0, P.P), 400); P.f = Math.min(Math.max(0, P.f), 400); P.t = Math.min(P.t, 20); P.u = 0;
  return P;
}

/** A run: distance at time t from its own acceleration (or steady speed), dots each second up to T. */
function runOf(o, T, steady = null) {
  const times = [];
  for (let i = 0; i <= T + 1e-9; i++) times.push(i);
  if (times[times.length - 1] < T - 1e-9) times.push(T);
  const sAt = steady != null ? (t) => steady * Math.min(t, T) : (t) => 0.5 * o.a * Math.min(t, T) ** 2;
  return { claim: o, times, sAt };
}
const still = () => ({ claim: null, times: [0], sAt: () => 0 });

function niceEvery(Dneed) {
  for (const e of [0.25, 0.5, 1, 2, 4, 5, 10, 20]) if (Dneed / e <= 8) return e;
  return 50;
}

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const cs = isObj(st.compare) ? st.compare : null;
  let method = isObj(st.run) && CratePushProblemScene.METHODS[st.run.method] ? st.run.method : null;
  let cmp = false, given = null;
  if (cs && CratePushProblemScene.METHODS[cs.method]) { method = cs.method; cmp = true; }
  else if (cs && isObj(cs.params)) { given = P; P = worldOf({ ...P, ...cs.params }); cmp = true; }
  const truth = safe(P) || safe(CratePushProblemScene.PARAMS);
  const mstep = method ? CratePushProblemScene.METHODS[method].step : null;
  let shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  if (given && !shown) shown = 'end';
  const claim = method ? safe({ ...P, method }) : truth;
  const dead = isDead(claim) ? claim.dead : null;
  const T = !shown || dead ? 0 : shown === 's1' ? Math.min(1, P.t) : P.t;

  let main = still(), ghost = null;
  const read = [];
  const gt = given ? safe(given) : null;
  const sq = (x) => `${fmt(x)} m/s${SQ}`;
  if (shown && !dead) {
    main = method === 'vtime' ? runOf(claim, T, claim.v) : runOf(claim, T);
    if (given) {
      if (gt) ghost = runOf(gt, given.t);
    } else if (method && Math.abs(main.sAt(T) - runOf(truth, T).sAt(T)) > 1e-9) ghost = runOf(truth, T);
  }
  const col = cmp ? 's5ink' : ghost ? 'gold' : null;
  const pre = cmp ? 'what if: ' : ghost ? 'your method: ' : '';
  const stays = (o) => o && o.stays === true;
  if (dead) read.push({ text: dead === 'no-speed' ? 'no speed is known yet' : 'no distance is known yet' });
  else if (shown === 's1') {
    read.push({ text: stays(claim) ? `${pre}stays at rest` : `${pre}after ${fmt(T)} s: ${fmt(claim.a * T)} m/s`, col });
    if (gt) { const Tg = Math.min(1, given.t); read.push({ text: stays(gt) ? 'your problem: stays at rest' : `your problem: ${fmt(gt.a * Tg)} m/s after ${fmt(Tg)} s` }); }
    else if (ghost) read.push({ text: stays(truth) ? 'really: stays at rest' : `really: ${fmt(truth.a * T)} m/s after ${fmt(T)} s` });
  } else if (shown === 's2') {
    read.push({ text: stays(claim) ? `${pre}stays at rest` : `${pre}after ${fmt(T)} s: ${fmt(claim.v)} m/s`, col });
    if (gt) read.push({ text: stays(gt) ? 'your problem: stays at rest' : `your problem: ${fmt(gt.v)} m/s after ${fmt(given.t)} s` });
  } else if (shown === 's3') {
    read.push({ text: `${pre}distance ${fmt(claim.s)} m`, col });
    if (gt) read.push({ text: `your problem: ${fmt(gt.s)} m` });
    else if (ghost) read.push({ text: `really: ${fmt(truth.s)} m` });
  } else if (shown === 'end') {
    read.push({ text: stays(truth) ? `${pre}net force 0: stays at rest` : `${pre}a = ${sq(truth.a)}`, col });
    if (!stays(truth)) read.push({ text: `v = ${fmt(truth.v)} m/s, s = ${fmt(truth.s)} m`, col });
    if (gt) read.push({ text: `your problem: ${fmt(gt.s)} m` });
  }

  // floor scale: fits every crate's end (each run's own end)
  const ends = [main.sAt(T), ghost ? ghost.sAt(1e9) : 0];
  const Dneed = Math.max(shown === 's1' ? 2 : 4, ...ends) * 1.08;
  const every = niceEvery(Dneed);
  const D = Math.ceil(Dneed / every - 1e-9) * every;
  const sc = (FLOOR_X1 - FRONT0) / D;
  const toPx = (m) => FRONT0 + m * sc;
  const ruler = shown === 's3' || shown === 'end';

  // the panel: setup shows the push and "friction at most f"; pushonly ghosts friction; else the true forces
  let forces;
  if (!shown) forces = { P: P.P, f: P.f, fr: null, net: null };
  else if (method === 'pushonly') forces = { P: P.P, f: P.f, fr: 0, net: P.P, ghostFr: true };
  else forces = { P: P.P, f: P.f, fr: truth.fr, net: truth.net };

  const dur = T > 0 ? Math.min(D_MAX, Math.max(D_MIN, T * PACE)) : 0;
  const TS = dur > 0 ? T / dur : 1;
  const aria = `${CratePushProblemScene.ARIA_LABEL} Now: a ${fmt(P.m)} kilogram crate, push ${fmt(P.P)} newtons, friction at most ${fmt(P.f)} newtons, ${fmt(P.t)} seconds.${read.length ? ' ' + read.map((r) => r.text).join('. ').replace(/m\/s\u00b2/g, 'metres per second squared').replace(/m\/s/g, 'metres per second') + '.' : ''}`;
  return { P, truth, upTo, method, shown, claim, dead, main, ghost, cmp, read, D, every, toPx, ruler, forces, T, dur, TS, aria };
}
