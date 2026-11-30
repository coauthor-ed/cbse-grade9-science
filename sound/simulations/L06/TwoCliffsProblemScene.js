/**
 * TwoCliffsProblemScene - q-l06-p01, two cliffs and one clap (P-144 decision problem).
 * You stand between two tall cliffs, on the line joining them, and clap once. The first echo comes t1 s after
 * the clap, the second dt s after the first. Sound travels at v m/s. Parts: (a) d1 nearer cliff, (b) d2 farther
 * cliff, (c) gapM cliff to cliff.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   valley (top)     two rock faces, the shouter between them at d1 : d2 to scale, chip lanes out and back
 *   brackets         d1 and d2 under the ground (row 1), cliff to cliff (row 2); "?" until that step is solved
 *   timeline         clap at 0, first echo at t1, the dt brace, the second echo; t2 only once it is worked
 *   column (bottom)  the working of the method being played, one pill per line ("really" pills outlined)
 * run.method plays THAT method (its chip solid); the true chip and bracket are drawn outlined beside it.
 * A step never shows a later step's answer. compare (what-if lever) redraws the whole valley in that world;
 * the given world is only a dashed outline. Structure after examples/decision-problem PathGardenScene (P-140).
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipSize, rr, font, alpha, inkOn, darken } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawRockFace, drawShouter, drawSoundChip, drawEarMarker, drawGroundLine, SOUND_SPEED } from './CliffEchoRig.js';

const CH = (n) => String.fromCharCode(n);
const TIMES = ' ' + CH(215) + ' ';
const MINUS = ' ' + CH(8722) + ' ';
const DIV = ' ' + CH(247) + ' ';
const NB = CH(160);                       // no-break space between a number and its unit
const D1 = 'd' + CH(8321), D2 = 'd' + CH(8322), T2 = 't' + CH(8322);
const ARROW = CH(8594);
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'half', s2: 'fromClap', s3: 'sum', end: 'sum' };
const RIGHTS = ['half', 'fromClap', 'sum'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r1 = (x) => Math.round(x * 10) / 10;
const r6 = (x) => Math.round(x * 1e6) / 1e6;
/** Pill number format: up to 2 decimals, trailing zeros dropped; a time keeps one decimal (1.0 s). */
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
const fmtS = (x) => { const r = Math.round(Number(x) * 100) / 100; return Number.isInteger(r) ? r.toFixed(1) : String(r); };
const M = (x) => fmt(x) + NB + 'm';
const S = (x) => fmtS(x) + NB + 's';

// valley geometry (scene units, 680 x 520 frame)
const XL = 70, XR = 610, GY = 168, ROCK_W = 54, ROCK_H = 130, LANE_OUT = 98, LANE_BACK = 122;
const ROW1 = 188, ROW2 = 240, TL_X0 = 40, TL_X1 = 640, TL_Y = 326;

export class TwoCliffsProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A side view of a valley between two tall rock cliffs. A person stands on the ground between them, nearer the left cliff, drawn to scale. Brackets under the ground mark the distance to the nearer cliff, the distance to the farther cliff and the distance from cliff to cliff; each shows a question mark until that part is found. Below, a time line shows the clap at zero, the first echo and the time to the second echo. When a method is tried, a sound chip travels as that method says and its working appears line by line at the bottom; when the method is wrong, a dashed outline marked really shows what truly happens. A what-if choice redraws the valley with the new times, the first valley as a dashed outline.';

  static METHODS = {
    half: { step: 's1' }, noHalf: { step: 's1' }, fl: { step: 's1' },
    fromFirst: { step: 's2' }, fromClap: { step: 's2' }, noHalf2: { step: 's2' },
    totalTime: { step: 's3' }, difference: { step: 's3' }, sum: { step: 's3' },
  };

  static PARAMS = { t1: 1.5, dt: 1.0, v: SOUND_SPEED };

  static UNITS = {
    t1: 's', dt: 's', t2: 's', tSum: 's', tUsed: 's', v: 'm/s',
    path1: 'm', path2: 'm', d1: 'm', d2: 'm', gapM: 'm',
  };

  static LABELS = {
    d1: 'nearer cliff', d2: 'farther cliff', gapM: 'cliff to cliff', t2: 'second echo after the clap',
  };

  /**
   * Pure. No method: the true valley. method: what that method claims (same keys; keys it does not touch copy
   * the truth). fl is a dead end ({ dead }). from: { d1 } / { d2 } runs cliff to cliff from the learner's value
   * (ECF). Distances round to 0.1 m. same is true when both echoes come together (dt = 0), else null.
   */
  static outcome(params = {}) {
    const p = { ...TwoCliffsProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('two cliffs outcome: param ' + k + ' is not a number');
      return v;
    };
    const t1 = n('t1'), dt = n('dt'), v = n('v');
    if (!(t1 > 0) || !(dt >= 0) || !(v > 0)) throw new Error('two cliffs outcome: t1 and v must be positive, dt not negative');
    if (method && !TwoCliffsProblemScene.METHODS[method]) throw new Error('two cliffs outcome: unknown method ' + method);
    if (method === 'fl') return { dead: 'no-frequency' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    const t = { t1, dt, v };
    t.t2 = r6(t1 + dt);
    t.tSum = r6(t1 + t.t2);
    t.tUsed = t.t2;
    t.path1 = r1(v * t1);
    t.path2 = r1(v * t.t2);
    t.d1 = r1(t.path1 / 2);
    t.d2 = r1(t.path2 / 2);
    const fd1 = fin('d1'), fd2 = fin('d2');
    if (fd1 != null) t.d1 = fd1;
    if (fd2 != null) t.d2 = fd2;
    t.gapM = r1(t.d1 + t.d2);
    t.same = dt === 0 ? true : null;

    const c = { ...t };
    if (method === 'noHalf') c.d1 = r1(v * t1);                                        // the round trip as one way
    else if (method === 'fromFirst') { c.tUsed = dt; c.path2 = r1(v * dt); c.d2 = r1(c.path2 / 2); }  // timed from the first echo
    else if (method === 'noHalf2') c.d2 = r1(v * t.t2);                                // the round trip as one way
    else if (method === 'totalTime') c.gapM = r1(v * t.tSum);                          // both trips, end to end
    else if (method === 'difference') c.gapM = r1(t.d2 - t.d1);                        // as if both on one side
    return c;
  }

  constructor(container, config) {
    super(container, config);
    this._tcView = buildView(null);
    this._tcT = this._tcView.dur;
    this._tcKey = null;
    this._tcSent = true;
    this._tcLay = null;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._tcView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._tcT = play ? 0 : v.dur;
    this._tcKey = stateKey(state || {});
    this._tcSent = false;
    if (!play) this._tcSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._tcView && this._tcT < this._tcView.dur; }

  /** The shouter's head, in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const l = this._tcLay;
    return l ? { x: l.xS, y: GY - 60 } : { x: 260, y: 110 };
  }

  update(d) {
    if (!this._tcView || this._tcT >= this._tcView.dur) return;
    this._tcT = Math.min(this._tcView.dur, this._tcT + d);
    if (this._tcT >= this._tcView.dur) this._tcSettle();
  }

  _tcSettle() {
    if (this._tcSent || this._tcKey == null) return;
    this._tcSent = true;
    emitState(this, this._tcKey);
  }

  // -- layout ----------------------------------------------------------------------------

  _tcLayout(v) {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const need = Math.ceil((13.5 * 680) / Math.max(200, shownW));
    const px = narrow ? Math.min(30, Math.max(24, need)) : Math.min(22, Math.max(16, need));
    // scale: the wider of this world and the ghost (given) world fills the valley
    const span = Math.max(v.truth.gapM, v.ghost ? v.ghost.t.gapM : 0);
    const k = (XR - XL) / Math.max(1, span);
    const xS = XL + v.truth.d1 * k;
    const xR = XL + v.truth.gapM * k;
    const tMax = Math.max(v.truth.t2, v.ghost ? v.ghost.t.t2 : 0, v.truth.t1 * 1.4, 0.5) * 1.12;
    const tx = (s) => TL_X0 + ((TL_X1 - TL_X0) * s) / tMax;
    // narrow: the column may step its type down to minPx (12.2 px on screen) so every worked row fits
    const minPx = narrow ? Math.min(px, Math.ceil((12.2 * 680) / Math.max(200, shownW) * 2) / 2) : px;
    return { narrow, px, lab: narrow ? px - 1 : px, k, xS, xR, tx, col: { x: 16, w: 648, y0: 384, lim: narrow ? 518 : 514, minPx } };
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._tcView;
    const u = v.dur > 0 ? Math.min(1, this._tcT / v.dur) : 1;
    const done = u >= 1;
    const Ly = this._tcLayout(v);
    this._tcLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._tcValley(ctx, c, v, Ly);
    if (v.ghost) this._tcGhost(ctx, c, v, Ly);
    this._tcSpeed(ctx, c, v, Ly);
    this._tcChips(ctx, c, v, Ly, u);
    this._tcBrackets(ctx, c, v, Ly, u, done);
    this._tcTimeline(ctx, c, v, Ly, u);
    this._tcColumn(ctx, c, v, Ly, u);
  }

  /** Ground, the two rock faces (the left one mirrored so its face looks right), the shouter, the speed pill. */
  _tcValley(ctx, c, v, Ly) {
    drawGroundLine(ctx, c, 0, 680, GY);
    ctx.save(); ctx.translate(XL, 0); ctx.scale(-1, 1);
    drawRockFace(ctx, c, ROCK_W / 2, GY, { w: ROCK_W, h: ROCK_H });
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 680, GY + 20); ctx.clip();
    drawRockFace(ctx, c, Ly.xR + ROCK_W / 2, GY, { w: ROCK_W, h: ROCK_H });
    ctx.restore();
    const sh = drawShouter(ctx, c, Ly.xS, GY, { height: 66, facing: 1 });
    Ly.ear = sh.ear; Ly.mouth = sh.mouth;
    const lit = v.earLit;
    drawEarMarker(ctx, c, sh.ear.x, sh.ear.y, { lit });
  }

  /** The speed pill, drawn after the ghost so a dashed given-world face never crosses it. */
  _tcSpeed(ctx, c, v, Ly) {
    const vt = 'sound ' + fmt(v.P.v) + NB + 'm/s';
    pill(ctx, c, vt, 680 - 8 - chipSize(ctx, c, vt, Ly.lab).w, 22, { bg: v.changed.v ? c.s5ink : c.s1, size: Ly.lab, align: 'left' });
  }

  /** What-if lever world: the given valley's far face and shouter as dashed outlines, no numbers. */
  _tcGhost(ctx, c, v, Ly) {
    const g = v.ghost.t, xr = XL + g.gapM * Ly.k, xs = XL + g.d1 * Ly.k;
    ctx.save(); ctx.setLineDash([7, 5]); ctx.lineWidth = 2; ctx.strokeStyle = alpha(c.label, 0.8);
    ctx.strokeRect(xr, GY - ROCK_H, ROCK_W, ROCK_H);
    ctx.beginPath(); ctx.moveTo(xs, GY - 70); ctx.lineTo(xs, GY); ctx.stroke();
    ctx.restore();
  }

  /** The chips of a run: the method's chip solid, the true chip outlined when they differ. */
  _tcChips(ctx, c, v, Ly, u) {
    const run = v.chipRun;
    if (!run) return;
    const tau = run.tEnd * u;                 // seconds of sound travel shown so far
    const k = Ly.k, xS = Ly.xS, vs = v.P.v;
    // position of a chip that leaves at the clap, travels dir (-1 left, +1 right), turns at dist (null: never)
    const posAt = (dir, dist, tt) => {
      const s = vs * tt;
      if (dist == null || s <= dist) return { x: xS + dir * s * k, y: LANE_OUT, back: false };
      return { x: xS + dir * (2 * dist - s) * k, y: LANE_BACK, back: true };
    };
    const drawChip = (q, solid, col) => {
      if (q.x < -30 || q.x > 710) return;
      if (solid) drawSoundChip(ctx, c, q.x, q.y, { k: 0.8, col });
      else { rr(ctx, q.x - 16, q.y - 10, 32, 20, 10); ctx.save(); ctx.setLineDash([5, 3]); ctx.lineWidth = 2; ctx.strokeStyle = c.label; ctx.stroke(); ctx.restore(); }
    };
    const trail = (dir, dist, tt, col) => {
      // the path so far, a thin line along the lanes
      const s = vs * tt;
      ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = alpha(col, 0.6); ctx.lineCap = 'round';
      ctx.beginPath();
      const outEnd = dist == null ? s : Math.min(s, dist);
      ctx.moveTo(xS, LANE_OUT); ctx.lineTo(xS + dir * outEnd * k, LANE_OUT);
      if (dist != null && s > dist) {
        ctx.lineTo(xS + dir * dist * k, LANE_BACK);
        ctx.lineTo(xS + dir * (2 * dist - Math.min(s, 2 * dist)) * k, LANE_BACK);
      }
      ctx.stroke(); ctx.restore();
    };
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 680, GY); ctx.clip();
    for (const ch of run.chips) {
      const tt = Math.min(tau, ch.tStop);
      if (ch.solid) trail(ch.dir, ch.turn, tt, ch.col(c));
      drawChip(posAt(ch.dir, ch.turn, tt), ch.solid, ch.col(c));
    }
    // a claimed turning point that is not a cliff: a dashed bad face
    if (run.fakeFace != null && u > 0.3) {
      const xf = xS + run.fakeFace * k;
      ctx.save(); ctx.setLineDash([6, 4]); ctx.lineWidth = 3; ctx.strokeStyle = c.bad;
      ctx.beginPath(); ctx.moveTo(xf, GY - ROCK_H + 10); ctx.lineTo(xf, GY); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }

  /** Distance brackets: row 1 d1 | d2, row 2 cliff to cliff. A value shows only once solved or played. */
  _tcBrackets(ctx, c, v, Ly, u, done) {
    const { truth: t, claim: cl } = v, k = Ly.k, xS = Ly.xS;
    const h = chipSize(ctx, c, 'M', Ly.lab).h;
    const pills = [];
    const bracket = (x0, x1, y, col, dashed) => {
      ctx.save(); ctx.lineWidth = dashed ? 2 : 3; ctx.strokeStyle = col;
      if (dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(x0, y - 6); ctx.lineTo(x0, y + 6); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.moveTo(x1, y - 6); ctx.lineTo(x1, y + 6); ctx.stroke();
      ctx.restore();
    };
    const arrowOff = (x, y, dir, col) => {
      ctx.save(); ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - dir * 12, y - 8); ctx.lineTo(x - dir * 12, y + 8); ctx.closePath(); ctx.fill(); ctx.restore();
    };
    const clampX = (x) => Math.max(6, Math.min(674, x));
    const ms = v.mstep, playing = !!v.method;
    // row 1, near cliff
    const s1shown = v.solved >= 1 && !(playing && ms === 's1');
    if (playing && ms === 's1' && v.method !== 'fl') {
      const a = Math.max(0, (u - 0.55) / 0.45);
      if (a > 0) {
        const xEnd = xS - cl.d1 * k * a;
        bracket(clampX(xEnd), xS, ROW1, v.wrong ? c.bad : c.s2, false);
        if (xEnd < 6) arrowOff(6, ROW1, -1, c.bad);
        if (done) pills.push({ t: D1 + ' = ' + M(cl.d1) + (xEnd < 6 ? ', ' + ARROW + ' past the cliff' : ''), x: (clampX(xEnd) + xS) / 2, row: 1, bg: v.wrong ? c.bad : c.s2 });
        if (done && v.wrong) bracket(XL, xS, ROW1 + 12, c.label, true);
      }
    } else {
      bracket(XL, xS, ROW1, s1shown ? c.s2 : alpha(c.label, 0.45), !s1shown);
      pills.push({ t: D1 + ' = ' + (s1shown ? M(t.d1) : '?'), x: (XL + xS) / 2, row: 1, bg: s1shown ? c.s2 : c.raised });
    }
    // row 1, far cliff
    const s2shown = v.solved >= 2 && !(playing && ms !== 's3');
    if (playing && ms === 's2') {
      const a = Math.max(0, (u - 0.7) / 0.3);
      if (a > 0) {
        const xEnd = xS + cl.d2 * k * a;
        bracket(xS, clampX(xEnd), ROW1, v.wrong ? c.bad : c.s4, false);
        if (xEnd > 674) arrowOff(674, ROW1, 1, c.bad);
        if (done) pills.push({ t: D2 + ' = ' + M(cl.d2) + (xEnd > 674 ? ', past the cliff ' + ARROW : ''), x: (xS + clampX(xEnd)) / 2, row: 1, bg: v.wrong ? c.bad : c.s4 });
        if (done && v.wrong) bracket(xS, Ly.xR, ROW1 + 12, c.label, true);
      }
    } else if (!(playing && ms === 's1')) {
      bracket(xS, Ly.xR, ROW1, s2shown ? c.s4 : alpha(c.label, 0.45), !s2shown);
      pills.push({ t: D2 + ' = ' + (s2shown ? M(t.d2) : '?'), x: (xS + Ly.xR) / 2, row: 1, bg: s2shown ? c.s4 : c.raised });
    }
    // row 2, cliff to cliff
    const s3shown = v.solved >= 3 && !playing;
    if (playing && ms === 's3') {
      const a = Math.min(1, u / 0.8);
      if (v.method === 'difference') {
        // the near distance folded over to the far side, as if both cliffs were on one side
        const xf = xS + t.d1 * k;
        ctx.save(); ctx.setLineDash([6, 4]); ctx.lineWidth = 3; ctx.strokeStyle = c.bad;
        ctx.beginPath(); ctx.moveTo(xf, GY - ROCK_H + 10); ctx.lineTo(xf, GY); ctx.stroke(); ctx.restore();
        bracket(xS, xf, ROW2 - 8, alpha(c.s2, 0.8), false);
        const x1 = xf + (Ly.xR - xf) * a;
        bracket(xf, x1, ROW2, c.bad, false);
        if (done) pills.push({ t: D2 + MINUS + D1 + ' = ' + M(cl.gapM), x: (xf + Ly.xR) / 2, row: 2, bg: c.bad });
      } else if (v.method === 'totalTime') {
        // both trips laid end to end: near out, near back, far out, far back
        const segs = [t.d1, t.d1, t.d2, t.d2], cols = [c.s2, c.s2, c.s4, c.s4];
        let x = XL;
        const total = cl.gapM * k * a;
        segs.forEach((s, i) => {
          const w0 = Math.min(s * k, Math.max(0, XL + total - x));
          if (w0 <= 0) return;
          const x1 = Math.min(674, x + w0);
          if (x < 674) { ctx.fillStyle = alpha(cols[i], 0.75); ctx.fillRect(x, ROW2 - 7, x1 - x, 14); ctx.lineWidth = 1.5; ctx.strokeStyle = darken(cols[i], 0.3); ctx.strokeRect(x, ROW2 - 7, x1 - x, 14); }
          x += s * k;
        });
        if (XL + total > 674) arrowOff(674, ROW2, 1, c.bad);
        if (done) pills.push({ t: fmt(v.P.v) + TIMES + fmtS(cl.tSum) + ' = ' + M(cl.gapM) + ' ' + ARROW, x: 400, row: 2, bg: c.bad });
      } else {
        const x1 = XL + t.gapM * k * a;
        ctx.fillStyle = alpha(c.s2, 0.75); ctx.fillRect(XL, ROW2 - 7, Math.min(x1, xS) - XL, 14);
        if (x1 > xS) { ctx.fillStyle = alpha(c.s4, 0.75); ctx.fillRect(xS, ROW2 - 7, x1 - xS, 14); }
        bracket(XL, x1, ROW2, c.s3, false);
        if (done) pills.push({ t: D1 + ' + ' + D2 + ' = ' + M(t.gapM), x: (XL + Ly.xR) / 2, row: 2, bg: c.s3 });
      }
      if (done && v.wrong) bracket(XL, Ly.xR, ROW2 + 16, c.label, true);
    } else if (!playing) {
      bracket(XL, Ly.xR, ROW2, s3shown ? c.s3 : alpha(c.label, 0.45), !s3shown);
      pills.push({ t: 'cliff to cliff = ' + (s3shown ? M(t.gapM) : '?'), x: (XL + Ly.xR) / 2, row: 2, bg: s3shown ? c.s3 : c.raised });
    }
    // place the pills: centred under their bracket, pushed apart on one row, inside the frame
    for (const row of [1, 2]) {
      const list = pills.filter((p) => p.row === row).map((p) => ({ ...p, w: chipSize(ctx, c, p.t, Ly.lab).w }));
      list.sort((a, b) => a.x - b.x);
      let end = 4;
      for (const p of list) { p.l = Math.max(end + 8, p.x - p.w / 2); end = p.l + p.w; }
      const over = end - 676;
      if (over > 0) for (const p of list) p.l = Math.max(4, p.l - over);
      const y = (row === 1 ? ROW1 : ROW2) + 12 + h / 2 + (row === 2 ? 8 : 0);
      for (const p of list) pill(ctx, c, p.t, p.l, y, { bg: p.bg, size: Ly.lab, align: 'left' });
      if (row === 2) Ly.row2 = list.map((p) => ({ l: p.l, r: p.l + p.w, top: y - h / 2, bot: y + h / 2 }));
    }
  }

  /** The time line: clap, first echo, the dt brace, second echo (its time from the clap only once worked). */
  _tcTimeline(ctx, c, v, Ly, u) {
    const { truth: t, P } = v, tx = Ly.tx, lab = Ly.lab;
    const h = chipSize(ctx, c, 'M', lab).h;
    ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    ctx.beginPath(); ctx.moveTo(TL_X0, TL_Y); ctx.lineTo(TL_X1, TL_Y); ctx.stroke();
    const tick = (x, col) => { ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, TL_Y - 9); ctx.lineTo(x, TL_Y + 9); ctx.stroke(); };
    const x0 = tx(0), x1 = tx(t.t1), x2 = tx(t.t2);
    tick(x0, c.label); tick(x1, c.s2); tick(x2, c.s4);
    // the dt brace above the line
    const by = TL_Y - 16;
    ctx.lineWidth = 2.5; ctx.strokeStyle = v.changed.dt ? c.s5ink : c.s1ink;
    ctx.beginPath(); ctx.moveTo(x1, by + 5); ctx.lineTo(x1, by); ctx.lineTo(x2, by); ctx.lineTo(x2, by + 5); ctx.stroke();
    const below = [];
    below.push({ t: 'clap 0 s', x: x0, bg: c.raised });
    below.push({ t: (t.same ? 'both echoes ' : '1st echo ') + S(t.t1), x: x1, bg: v.changed.t1 ? c.s5ink : c.s1 });
    const t2known = (v.solved >= 2 && !(v.method && v.mstep === 's1')) || v.method === 'fromClap' || v.method === 'noHalf2';
    if (t2known && !t.same) below.push({ t: T2 + ' = ' + S(t.t2) + ' after the clap', x: x2, bg: c.s4 });
    // the run's time cursor
    if (v.chipRun) {
      const tc = v.chipRun.tEnd * u;
      ctx.beginPath(); ctx.arc(tx(tc), TL_Y, 7, 0, Math.PI * 2); ctx.fillStyle = c.accent; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = darken(c.accent, 0.35); ctx.stroke();
      if (v.method === 'fromFirst') {
        // the time this method uses, laid from the clap
        ctx.save(); ctx.lineWidth = 6; ctx.strokeStyle = alpha(c.bad, 0.7); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, TL_Y); ctx.lineTo(tx(P.dt * Math.min(1, u * 1.5)), TL_Y); ctx.stroke(); ctx.restore();
      }
    }
    // pills: brace pill above, tick pills below, pushed apart
    if (!t.same) {
      const bt = '+' + S(P.dt), bw = chipSize(ctx, c, bt, lab).w;
      const byc = by - h / 2 - 4, clampL = (l) => Math.max(4, Math.min(676 - bw, l));
      // a wide cliff-to-cliff pill (phone) can sit over the brace: slide the brace pill sideways past it
      const hits = (l) => (Ly.row2 || []).some((q) => l < q.r + 6 && l + bw > q.l - 6 && byc - h / 2 < q.bot && byc + h / 2 > q.top);
      const want = clampL((x1 + x2) / 2 - bw / 2);
      let bl = want;
      if (hits(want)) {
        const cand = [];
        for (const q of Ly.row2) cand.push(q.r + 8, q.l - 8 - bw);
        const ok = cand.filter((l) => l >= 4 && l <= 676 - bw && !hits(l)).sort((m, n) => Math.abs(m - want) - Math.abs(n - want));
        if (ok.length) bl = ok[0];
      }
      pill(ctx, c, bt, bl, byc, { bg: v.changed.dt ? c.s5ink : c.s1, size: lab, align: 'left' });
    }
    const list = below.map((p) => ({ ...p, w: chipSize(ctx, c, p.t, lab).w }));
    let end = -1e9;
    for (const p of list) { p.l = Math.max(4, end + 8, p.x - p.w / 2); end = p.l + p.w; }
    const over = end - 676;
    if (over > 0) { let lim = 676; for (let i = list.length - 1; i >= 0; i--) { list[i].l = Math.min(list[i].l, lim - list[i].w); lim = list[i].l - 8; } }
    for (const p of list) pill(ctx, c, p.t, Math.max(4, p.l), TL_Y + 14 + h / 2, { bg: p.bg, size: lab, align: 'left' });
  }

  /** The working column: one pill per line, wrapped; lowest prio dropped first when full. */
  _tcColumn(ctx, c, v, Ly, u) {
    let items = pillsFor(v, false);
    if (!items.length) return;
    const { x, w: cw, lim, y0, minPx } = Ly.col;
    const gap = 6;
    let size, pad, lineH;
    const measure = (sz) => {
      size = sz; pad = chipSize(ctx, c, '', size); lineH = size + 5;
      ctx.save(); ctx.font = font(c, 800, size);
      for (const it of items) { it.lines = wrap(ctx, it.t, cw - pad.w); it.h = (it.lines.length - 1) * lineH + pad.h; }
      ctx.restore();
    };
    // wide: as before. narrow: every row plus its lip inside the frame; step the type down (to minPx) before any drop
    const total = Ly.narrow
      ? (list) => list.reduce((s, it) => s + it.h, 0) + (list.length - 1) * gap + 5
      : (list) => list.reduce((s, it) => s + it.h + gap, 0);
    measure(Ly.px);
    // too tall: first the joined form of the working (fewer rows, same lines), then (narrow) smaller type
    if (total(items) > lim - y0) { items = pillsFor(v, true); measure(Ly.px); }
    if (Ly.narrow) for (let sz = Ly.px - 0.5; sz >= minPx && total(items) > lim - y0; sz -= 0.5) measure(sz);
    while (items.length > 1 && total(items) > lim - y0) {
      const low = Math.min(...items.map((it) => it.prio));
      let i = -1;
      for (let j = items.length - 1; j >= 0; j--) if (items[j].prio === low) { i = j; break; }
      items = items.filter((_, j) => j !== i);
    }
    let y = y0;
    const n = items.length, playing = v.dur > 0 && u < 1;
    items.forEach((it, i) => {
      const a = playing ? Math.max(0, Math.min(1, (u - (0.3 + (0.6 * i) / n)) / 0.1)) : 1;
      if (a > 0) drawBox(ctx, c, it, x, y, size, lineH, pad, a);
      y += it.h + gap;
    });
  }
}

/** The working lines for a view: { t, k: colour role, prio (lowest dropped first) }. */
function pillsFor(v, join = false) {
  const { P, truth: t, claim: c, draw } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });
  const vv = fmt(P.v);
  if (v.cmp && v.cmp.method) {
    const cm = v.cmp, tc = cm.t, key = { s1: 'd1', s2: 'd2', s3: 'gapM' }[cm.step] || 'gapM';
    if (!tc.dead) add('what if: ' + M(tc[key]), 'cmp', 9);
  }
  switch (draw) {
    case 'half':
      add('out and back: ' + vv + TIMES + fmtS(P.t1) + ' = ' + M(t.path1), 's1');
      add('2' + D1 + ' = ' + M(t.path1), 's2');
      add(D1 + ' = ' + fmt(t.path1) + DIV + '2 = ' + M(t.d1), 's2', 3);
      break;
    case 'noHalf':
      add(vv + TIMES + fmtS(P.t1) + ' = ' + M(c.d1) + ', taken as ' + D1, 'bad');
      add('in ' + S(P.t1) + ' the sound went to the cliff and came back', 'bad');
      add('really ' + D1 + ' = ' + fmt(t.path1) + DIV + '2 = ' + M(t.d1), 'really', 1);
      break;
    case 'fl':
      add('no frequency or wavelength is given', 'bad');
      add('a wavelength is not a distance to a cliff', 'bad');
      break;
    case 'fromClap':
      add(T2 + ' = ' + fmtS(P.t1) + ' + ' + fmtS(P.dt) + ' = ' + S(t.t2) + ' after the clap', 's1');
      add('out and back: ' + vv + TIMES + fmtS(t.t2) + ' = ' + M(t.path2), 's1');
      add(D2 + ' = ' + fmt(t.path2) + DIV + '2 = ' + M(t.d2), 's4', 3);
      if (t.same) add('the echoes arrive together: the cliffs are equally far', 's4', 3);
      break;
    case 'fromFirst':
      // join: the first two lines in one row, so the "really" row still fits the frame
      if (join) add('trip time taken as ' + S(P.dt) + ': ' + vv + TIMES + fmtS(P.dt) + DIV + '2 = ' + M(c.d2), 'bad');
      else {
        add('trip time taken as ' + S(P.dt), 'bad');
        add(vv + TIMES + fmtS(P.dt) + DIV + '2 = ' + M(c.d2), 'bad');
      }
      if (P.dt < P.t1) add('a cliff ' + M(c.d2) + ' away would echo at ' + S(P.dt) + ', before the 1st echo', 'bad');
      add('really ' + T2 + ' = ' + S(t.t2) + ' from the clap, ' + D2 + ' = ' + M(t.d2), 'really', 1);
      break;
    case 'noHalf2':
      add(T2 + ' = ' + fmtS(P.t1) + ' + ' + fmtS(P.dt) + ' = ' + S(t.t2), 's1');
      add(vv + TIMES + fmtS(t.t2) + ' = ' + M(c.d2) + ', taken as ' + D2, 'bad');
      add('really ' + D2 + ' = ' + fmt(t.path2) + DIV + '2 = ' + M(t.d2), 'really', 1);
      break;
    case 'sum':
      add('you stand between the cliffs: the distances add', 's1');
      add(D1 + ' + ' + D2 + ' = ' + fmt(t.d1) + ' + ' + fmt(t.d2) + ' = ' + M(t.gapM), 's3', 3);
      break;
    case 'difference':
      add(D2 + MINUS + D1 + ' = ' + fmt(t.d2) + MINUS + fmt(t.d1) + ' = ' + M(c.gapM), 'bad');
      add('that is how much farther one cliff is, not the gap', 'bad');
      add('really ' + fmt(t.d1) + ' + ' + fmt(t.d2) + ' = ' + M(t.gapM), 'really', 1);
      break;
    case 'totalTime':
      add(fmtS(P.t1) + ' + ' + fmtS(t.t2) + ' = ' + S(c.tSum) + ', ' + vv + TIMES + fmtS(c.tSum) + ' = ' + M(c.gapM), 'bad');
      add('each echo time is out and back: every metre counted twice', 'bad');
      add('really ' + fmt(c.gapM) + DIV + '2 = ' + M(t.gapM), 'really', 1);
      break;
    default: break;
  }
  return out;
}

/** Draw one working box: the kit pill for one line, else a wrapped box with the same lip; "really" outlined. */
function drawBox(ctx, c, it, x, y, size, lineH, pad, a) {
  const bg = { s1: c.s1, s2: c.s2, s3: c.s3, s4: c.s4, bad: c.bad, cmp: c.s5ink, really: c.bgSurface }[it.k] || c.raised;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.font = font(c, 800, size);
  const tw = Math.max(...it.lines.map((l) => ctx.measureText(l).width));
  const bw = tw + pad.w, bh = it.h;
  if (it.k !== 'really' && it.lines.length === 1) {
    pill(ctx, c, it.lines[0], x, y + bh / 2, { bg, size, align: 'left' });
    ctx.restore();
    return;
  }
  if (it.k === 'really') {
    rr(ctx, x, y, bw, bh, 12); ctx.fillStyle = bg; ctx.fill();
    ctx.setLineDash([7, 4]); ctx.lineWidth = 2; ctx.strokeStyle = c.label; ctx.stroke(); ctx.setLineDash([]);
  } else {
    rr(ctx, x, y + 4.5, bw, bh, 12); ctx.fillStyle = darken(bg, 0.38); ctx.fill();
    rr(ctx, x, y, bw, bh, 12); ctx.fillStyle = bg; ctx.fill();
  }
  ctx.fillStyle = it.k === 'really' ? c.label : inkOn(c, bg);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  it.lines.forEach((l, i) => ctx.fillText(l, x + pad.w / 2, y + pad.h / 2 + i * lineH + 1));
  ctx.restore();
}

/** Greedy word wrap to maxW at the current ctx font. */
function wrap(ctx, text, maxW) {
  const words = String(text).replace(/(\d) (m|s|m\/s)\b/g, '$1' + NB + '$2').split(' ');
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const tryL = cur ? cur + ' ' + wd : wd;
    if (cur && ctx.measureText(tryL).width > maxW) { lines.push(cur); cur = wd; } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

// -- pure helpers ----------------------------------------------------------------------------

function worldOf(params) {
  const P = { ...TwoCliffsProblemScene.PARAMS };
  if (isObj(params)) for (const k of Object.keys(TwoCliffsProblemScene.PARAMS)) if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
  return P;
}
function safe(p) { try { return TwoCliffsProblemScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

/** The chip run for a drawing: which chips leave at the clap, where each turns, when the run ends. */
function chipRunOf(draw, t, cl) {
  const near = (col) => (cc) => (col === 'bad' ? cc.bad : col === 'truth' ? cc.label : cc.s2);
  const far = (col) => (cc) => (col === 'bad' ? cc.bad : col === 'truth' ? cc.label : cc.s4);
  switch (draw) {
    case 'half':
      return { tEnd: t.t1, chips: [{ dir: -1, turn: t.d1, tStop: t.t1, solid: true, col: near() }] };
    case 'noHalf':
      // the method's chip goes one way for the whole time; the true chip turns at the cliff and is home at t1
      return { tEnd: t.t1, chips: [
        { dir: -1, turn: null, tStop: t.t1, solid: true, col: near('bad') },
        { dir: -1, turn: t.d1, tStop: t.t1, solid: false, col: near('truth') }] };
    case 'fromClap':
      return { tEnd: t.t2, chips: [
        { dir: -1, turn: t.d1, tStop: t.t1, solid: true, col: near() },
        { dir: 1, turn: t.d2, tStop: t.t2, solid: true, col: far() }] };
    case 'fromFirst':
      // the method's echo turns at a cliff that is not there and is home at dt; the true one is home at t2
      return { tEnd: t.t2, fakeFace: cl.d2, chips: [
        { dir: -1, turn: t.d1, tStop: t.t1, solid: true, col: near() },
        { dir: 1, turn: cl.d2, tStop: cl.tUsed, solid: true, col: far('bad') },
        { dir: 1, turn: t.d2, tStop: t.t2, solid: false, col: far('truth') }] };
    case 'noHalf2':
      return { tEnd: t.t2, chips: [
        { dir: -1, turn: t.d1, tStop: t.t1, solid: true, col: near() },
        { dir: 1, turn: null, tStop: t.t2, solid: true, col: far('bad') },
        { dir: 1, turn: t.d2, tStop: t.t2, solid: false, col: far('truth') }] };
    default: return null;
  }
}

/** The whole view for one state (layout-free; draw() lays it out for the screen). */
function buildView(Sx) {
  const st = isObj(Sx) ? Sx : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && TwoCliffsProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? TwoCliffsProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !RIGHTS.includes(method);

  // what-if: a lever world IS the drawn world; the given world only a dashed ghost. Another option: a summary.
  let cmp = null, ghost = null;
  const changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  if (cs && TwoCliffsProblemScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: TwoCliffsProblemScene.METHODS[cs.method].step };
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc) {
      ghost = { P, t: truth };
      for (const k of Object.keys(Pc)) if (Pc[k] !== P[k]) changed[k] = true;
      P = Pc; truth = tc;
      cmp = { method: null, P: Pc, t: tc, step: shown || 's1' };
    }
  }
  let claim = method ? safe({ ...P, method }) || truth : truth;
  if (claim && claim.dead) claim = truth;
  const chipRun = method ? chipRunOf(method, truth, claim) : null;
  const dur = method ? (chipRun ? 2.6 : 1.4) : 0;
  const earLit = method ? false : (solved >= 1 ? true : false);
  return { P, truth, upTo, method, mstep, shown, solved, draw, claim, wrong, cmp, ghost, changed, dur, chipRun, earLit };
}
