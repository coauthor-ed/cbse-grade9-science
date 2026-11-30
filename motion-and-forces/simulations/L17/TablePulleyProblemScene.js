/**
 * TablePulleyProblemScene - q-l17-p01 "Table and hanging block" (decision-problem@1).
 * A block of m1 kg on a smooth table is tied by a string over a light smooth pulley at the table edge
 * to a block of m2 kg hanging h m above the floor. Let go; g = 9.8 N/kg.
 * The plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   table (left)  the table block, the string to the edge pulley.
 *   right         the hanging block over the floor; a bracket shows the drop h.
 *   readings      top right, only after the run settles, only what the shown step has reached.
 * Step leaks: the setup frame shows givens only (no arrows, no numbers found); part (a) and part (b)
 * frames run only the first part of the drop, so the speed at the floor is never shown before part (c).
 * Part (a) frames draw no tension. A wrong method plays solid; the true run is drawn dashed beside it.
 * Every number drawn comes from outcome(); no controls in the canvas; never celebrates.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, rr, alpha } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawTag } from '../shared/MotionGraph.js';
import { drawForce, drawBoxOn } from '../shared/ForceCast.js';
import { drawSurface } from '../shared/MotionCast.js';

const SQ = '\u00b2';
const G = 9.8;
const TABLE_Y = 210, TABLE_X0 = 16, TABLE_X1 = 430, FLOOR = 470;
const PX = 456, PR = 16, PY = TABLE_Y - 18, STR_Y = PY - PR, HANG_X = PX + PR;
const M1_RIGHT0 = 230, DROP = 176, BRACKET_X = 560;
const PART = 0.4;                                  // parts (a) and (b) run only this share of the true drop
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r2 = (x) => Math.round(x * 100) / 100;
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };

export class TablePulleyProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A smooth table seen from the side. A wooden block rests on the table. A string runs from it to a small pulley at the right edge of the table and down to a second block that hangs above the floor. A bracket on the right shows how high the hanging block is above the floor. When a method is tried, the solid blocks follow that method; if the method is wrong, dashed outlines show the true run.';

  static METHODS = {
    free: { step: 's1' }, sys: { step: 's1' }, onemass: { step: 's1' },
    table: { step: 's2' }, weight: { step: 's2' }, vert: { step: 's2' },
    uat: { step: 's3' }, ffall: { step: 's3' }, v2as: { step: 's3' },
  };

  static PARAMS = { m1: 5, m2: 2, h: 0.35 };

  static UNITS = { a: 'm/s^2', T: 'N', v: 'm/s', drive: 'N', mtot: 'kg', vsq: 'm^2/s^2', net2: 'N' };

  static LABELS = {
    a: 'acceleration', T: 'tension', v: 'speed at the floor', drive: 'weight of the hanging block',
    mtot: 'total mass', vsq: 'speed squared', net2: 'net force on the hanging block',
  };

  /**
   * Pure. No method: the true run. method: what that method claims (same keys). { dead } for a dead end.
   * from: { a } runs parts (b) and (c) from the learner's acceleration (ECF). Each key is rounded to
   * 2 dp, and later keys are worked from the rounded earlier ones, as the text does.
   */
  static outcome(params = {}, from0 = null) {
    const p = { ...TablePulleyProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(from0) ? from0 : isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`table pulley outcome: param ${k} is not a number`);
      return v;
    };
    const m1 = n('m1'), m2 = n('m2'), h = n('h');
    if (!(m1 > 0) || !(m2 > 0) || !(h > 0)) throw new Error('table pulley outcome: values out of range');
    if (method && !TablePulleyProblemScene.METHODS[method]) throw new Error(`table pulley outcome: unknown method ${method}`);
    if (method === 'vert') return { dead: 'sideways' };
    if (method === 'uat') return { dead: 'no-time' };
    const fa = from.a !== null && from.a !== '' && from.a !== undefined && Number.isFinite(Number(from.a)) ? Number(from.a) : null;

    const drive = r2(m2 * G), mtot = r2(m1 + m2);
    // part (a)
    let a = r2(drive / mtot);
    if (method === 'free') a = G;                        // the hanging block taken to fall freely
    if (method === 'onemass') a = r2(drive / m1);        // the pull taken to move the table block only
    if (fa != null) a = fa;
    // part (b)
    let T = r2(m1 * a);
    if (method === 'weight') T = drive;                  // tension taken as the hanging weight
    const net2 = r2(drive - T);
    // part (c)
    const aV = method === 'ffall' ? G : a;               // ffall: the drop taken as a free fall
    const vsq = r2(2 * aV * h);
    const v = r2(Math.sqrt(Math.max(0, vsq)));
    return { a, T, v, drive, mtot, vsq, net2 };
  }

  constructor(container, config) {
    super(container, config);
    this._tpView = buildView(null);
    this._tpT = this._tpView.dur;
    this._tpKey = null;
    this._tpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._tpView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._tpT = play ? 0 : v.dur;
    this._tpKey = stateKey(state || {});
    this._tpSent = false;
    try { this._canvas?.setAttribute?.('aria-label', v.aria); } catch { /* no canvas yet */ }
    if (!play) this._tpSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._tpView && this._tpT < this._tpView.dur; }

  /** The hanging block, for the plugin's celebrate ring. */
  heroPoint() {
    const v = this._tpView;
    if (!v) return null;
    const pos = posAt(v.main, v, this._tpTime());
    return { x: HANG_X, y: pos.m2Bottom - v.box2.h / 2 };
  }

  update(d) {
    if (!this._tpView || this._tpT >= this._tpView.dur) return;
    this._tpT = Math.min(this._tpView.dur, this._tpT + d);
    if (this._tpT >= this._tpView.dur) this._tpSettle();
  }

  _tpSettle() {
    if (this._tpSent || this._tpKey == null) return;
    this._tpSent = true;
    emitState(this, this._tpKey);
  }

  _tpTime() {
    const v = this._tpView;
    return this._tpT >= v.dur ? v.T : Math.min(v.T, this._tpT * v.TS);
  }

  /** Text size: 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _tpPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._tpView;
    const done = this._tpT >= v.dur;
    const tn = this._tpTime();
    const size = this._tpPx();
    drawBackdrop(ctx, c, 'dots');
    this._tpRoom(ctx, c);
    this._tpBracket(ctx, c, v, size);
    if (v.given) this._tpOutline(ctx, c, v.given, v, posAt(v.given, v, tn));
    if (v.ghost) this._tpOutline(ctx, c, v.ghost, v, posAt(v.ghost, v, tn));
    const pos = posAt(v.main, v, tn);
    this._tpBlocks(ctx, c, v, pos, size);
    this._tpForces(ctx, c, v, pos, size);
    if (!v.shown) drawTag(ctx, c, 'smooth table, g = 9.8 N/kg', 24, 30, { size, align: 'left', prefer: [[0, 0]] });
    if (done) this._tpReadings(ctx, c, v, size);
  }

  /** The table (smooth top, legs), the edge pulley on its bracket, the floor. */
  _tpRoom(ctx, c) {
    drawSurface(ctx, c, 'tiles', 0, 680, FLOOR, { h: 32 });
    ctx.save();
    ctx.fillStyle = c.labelMuted;
    for (const lx of [TABLE_X0 + 30, TABLE_X1 - 44]) { rr(ctx, lx, TABLE_Y + 20, 14, FLOOR - TABLE_Y - 20, 4); ctx.fill(); }
    ctx.restore();
    drawSurface(ctx, c, 'marble', TABLE_X0, TABLE_X1, TABLE_Y, { h: 28 });
    ctx.save();
    ctx.strokeStyle = c.labelMuted; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(TABLE_X1 - 6, TABLE_Y + 8); ctx.lineTo(PX, PY); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX, PY, PR, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.stroke();
    ctx.beginPath(); ctx.arc(PX, PY, 4, 0, Math.PI * 2); ctx.fillStyle = c.labelMuted; ctx.fill();
    ctx.restore();
  }

  /** The drop h: a bracket from the hanging block's start to the floor, in the shown world. */
  _tpBracket(ctx, c, v, size) {
    const top = FLOOR - v.P.h * v.sc;
    const col = v.cmp ? c.s5ink : c.annot;
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(HANG_X + v.box2.w / 2 + 6, top); ctx.lineTo(BRACKET_X + 12, top); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(BRACKET_X, top); ctx.lineTo(BRACKET_X, FLOOR); ctx.stroke();
    for (const y of [top, FLOOR]) { ctx.beginPath(); ctx.moveTo(BRACKET_X - 8, y); ctx.lineTo(BRACKET_X + 8, y); ctx.stroke(); }
    ctx.restore();
    drawTag(ctx, c, `${fmt(v.P.h)} m`, BRACKET_X + 14, Math.min(FLOOR - 22, (top + FLOOR) / 2), { size, col, align: 'left', prefer: [[0, 0]] });
  }

  /** A run drawn as dashed outlines only (the true run beside a wrong method, or the given world). */
  _tpOutline(ctx, c, run, v, pos) {
    const b1 = run.box1 ?? v.box1, b2 = run.box2 ?? v.box2;
    ctx.save();
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.globalAlpha *= 0.85;
    ctx.strokeRect(pos.m1Right - b1.w, TABLE_Y - b1.h, b1.w, b1.h);
    ctx.strokeRect(HANG_X - b2.w / 2, pos.m2Bottom - b2.h, b2.w, b2.h);
    ctx.restore();
  }

  /** The string and the two blocks of the run shown. A slack string sags when the method lets go of it. */
  _tpBlocks(ctx, c, v, pos, size) {
    const b1 = v.box1, b2 = v.box2;
    const m2Top = pos.m2Bottom - b2.h;
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    if (v.main.slack) {
      const midX = (pos.m1Right + PX) / 2;
      ctx.moveTo(pos.m1Right, STR_Y);
      ctx.quadraticCurveTo(midX, STR_Y + 26, PX, STR_Y);
      ctx.arc(PX, PY, PR, -Math.PI / 2, 0);
      ctx.bezierCurveTo(HANG_X + 22, PY + (m2Top - PY) * 0.4, HANG_X - 22, PY + (m2Top - PY) * 0.7, HANG_X, m2Top);
    } else {
      ctx.moveTo(pos.m1Right, STR_Y); ctx.lineTo(PX, STR_Y);
      ctx.arc(PX, PY, PR, -Math.PI / 2, 0);
      ctx.lineTo(HANG_X, m2Top);
    }
    ctx.stroke();
    ctx.restore();
    const k1 = drawBoxOn(ctx, c, { x: pos.m1Right - b1.w / 2, y: TABLE_Y, w: b1.w, h: b1.h, kind: 'block' });
    const k2 = drawBoxOn(ctx, c, { x: HANG_X, y: pos.m2Bottom, w: b2.w, h: b2.h, kind: 'block', tone: 's4', alpha: v.main.ghost2 ? 0.3 : 1 });
    // A T arrow from the front face puts its label over the block: then the mass tag sits left of the block.
    const tLeft = v.forces.some((f) => f.on === 'm1right');
    if (tLeft) drawTag(ctx, c, `${fmt(v.P.m1)} kg`, k1.back.x - 10, k1.centre.y + 2, { size, align: 'right', prefer: [[0, 0]] });
    else drawTag(ctx, c, `${fmt(v.P.m1)} kg`, k1.centre.x, k1.centre.y + 2, { size, prefer: [[0, 0]] });
    drawTag(ctx, c, `${fmt(v.P.m2)} kg`, HANG_X - b2.w / 2 - 12, k2.centre.y, { size, align: 'right', prefer: [[0, 0]], alpha: v.main.ghost2 ? 0.7 : 1 });
    this._tpK = { k1, k2 };
  }

  /** Force arrows of the shown step, one scale per frame so equal forces get equal arrows. */
  _tpForces(ctx, c, v, pos, size) {
    const F = v.forces;
    if (!F.length) return;
    const { k1, k2 } = this._tpK;
    const big = Math.max(...F.map((f) => f.n));
    const scale = { pxPerN: Math.min(3, 96 / Math.max(big, 1e-6)) };
    const room = FLOOR - pos.m2Bottom - 6;
    for (const f of F) {
      const label = f.label ?? `${fmt(f.n)} N`;
      if (f.on === 'm2down') {
        if (room < 26) continue;
        // Weight label left of the arrow, clear of the drop tag; beside the tip when 'net force 0' sits left of the block.
        drawForce(ctx, c, HANG_X, pos.m2Bottom, { length: Math.min(room, f.n * scale.pxPerN), angle: Math.PI / 2, label, size, fit: false, side: -1, at: v.net0 ? 0.92 : 0.55 });
      } else if (f.on === 'm2up') {
        drawForce(ctx, c, HANG_X + 2, pos.m2Bottom - v.box2.h, { newtons: f.n, scale, angle: -Math.PI / 2, label, size, fit: false, side: 1 });
      } else if (f.on === 'm1right') {
        drawForce(ctx, c, k1.front.x, STR_Y + 14, { newtons: f.n, scale, angle: 0, label, size, fit: false });
      } else if (f.on === 'm1down') {
        drawForce(ctx, c, k1.centre.x - 14, TABLE_Y, { newtons: f.n, scale, angle: Math.PI / 2, label, size, fit: false, side: -1 });
      } else if (f.on === 'm1up') {
        drawForce(ctx, c, k1.centre.x - 14, k1.top.y, { newtons: f.n, scale, angle: -Math.PI / 2, label, size, fit: false, side: -1 });
      }
    }
    if (v.net0) drawTag(ctx, c, 'net force 0', HANG_X - v.box2.w / 2 - 12, k2.centre.y + size + 16, { size, col: c.gold, align: 'right', prefer: [[0, 0]] });
  }

  /** The readings, top right, once the run has settled. Only what the shown step has reached. */
  _tpReadings(ctx, c, v, size) {
    const h = size + 16;
    v.read.forEach((ln, i) => drawTag(ctx, c, ln.text, 670, 24 + i * h, { size, col: ln.col ? c[ln.col] : c.label, align: 'right', prefer: [[0, 0]] }));
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

const safe = (p, from) => { try { return TablePulleyProblemScene.outcome(p, from); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

function worldOf(params) {
  const P = { ...TablePulleyProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val)) && Number(val) > 0) P[k] = Number(val);
  P.m1 = Math.min(P.m1, 40); P.m2 = Math.min(P.m2, 40); P.h = Math.min(P.h, 10);
  return P;
}

/** Block sizes grow with the cube root of the mass, so a mass lever is drawn. */
function boxes(P) {
  const w1 = Math.min(112, Math.max(52, 60 * Math.cbrt(P.m1 / 2)));
  const w2 = Math.min(84, Math.max(40, 50 * Math.cbrt(P.m2 / 2)));
  return { box1: { w: w1, h: Math.max(40, w1 * 0.72) }, box2: { w: w2, h: w2 } };
}

/** A run: the table block moves d1, the hanging block drops d2 (each capped at the drop h). */
function runOf(P, a1, a2, o = {}) {
  return { P, a1, a2, slack: !!o.slack, ghost2: !!o.ghost2, ...boxes(P) };
}
const fallTime = (h, a) => (a > 0 ? Math.sqrt((2 * h) / a) : 0);

function posAt(run, v, t) {
  const h = run.P.h;
  const d1 = Math.min(h, 0.5 * run.a1 * t * t), d2 = Math.min(h, 0.5 * run.a2 * t * t);
  return { m1Right: M1_RIGHT0 + d1 * v.sc, m2Bottom: FLOOR - (h - d2) * v.sc };
}

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const cs = isObj(st.compare) ? st.compare : null;
  const from = isObj(st.run) && isObj(st.run.from) ? st.run.from : null;
  let method = isObj(st.run) && TablePulleyProblemScene.METHODS[st.run.method] ? st.run.method : null;
  let cmp = false, gP = null;
  if (cs && TablePulleyProblemScene.METHODS[cs.method]) { method = cs.method; cmp = true; }
  else if (cs && isObj(cs.params)) { gP = P; P = worldOf({ ...P, ...cs.params }); cmp = true; }
  const truth = safe(P) || safe(TablePulleyProblemScene.PARAMS);
  const mstep = method ? TablePulleyProblemScene.METHODS[method].step : null;
  let shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  if (gP && !shown) shown = 'end';
  const claim = method ? safe({ ...P, method }, mstep === 's1' ? null : from) : truth;
  const dead = isDead(claim) ? claim.dead : null;
  const tA = truth.a;

  // runs: the method shown (solid) and the true run (dashed) when they differ
  let main = runOf(P, 0, 0), ghost = null, given = null;
  if (shown && !dead) {
    if (method === 'free' || method === 'ffall') main = runOf(P, 0, G, { slack: true });
    else if (method === 'onemass') main = runOf(P, claim.a, claim.a, { ghost2: true });
    else if (method === 'weight') main = runOf(P, 0, 0);
    else main = runOf(P, claim.a, claim.a);
    const differs = Math.abs(main.a1 - tA) > 1e-9 || Math.abs(main.a2 - tA) > 1e-9;
    if (method && differs) ghost = runOf(P, tA, tA);
    if (gP) { const gt = safe(gP); if (gt) given = runOf(gP, gt.a, gt.a); }
  } else if (dead) main = runOf(P, 0, 0);
  const full = shown === 's3' || shown === 'end';
  const T = !shown || dead ? 0
    : full ? Math.max(fallTime(P.h, tA), fallTime(P.h, main.a2), given ? fallTime(gP.h, given.a2) : 0)
    : fallTime(P.h * PART, tA);
  const sc = DROP / Math.max(P.h, gP ? gP.h : 0);

  // readings
  const read = [];
  const col = cmp ? 's5ink' : ghost ? 'gold' : null;
  const pre = cmp ? 'what if: ' : ghost ? 'your method: ' : '';
  const acc = (x) => `a = ${fmt(x)} m/s${SQ}`;
  if (dead === 'sideways') { read.push({ text: 'weight acts down, T acts sideways' }); read.push({ text: 'so they cannot balance' }); }
  else if (dead === 'no-time') { read.push({ text: 'no time is known yet' }); read.push({ text: 'v = u + at needs t' }); }
  else if (shown === 's1') {
    read.push({ text: `${pre}${acc(claim.a)}`, col });
    if (ghost) read.push({ text: `really (dashed): ${acc(tA)}` });
  } else if (shown === 's2') {
    const tT = safe(P, from)?.T ?? truth.T;
    read.push({ text: `${pre}T = ${fmt(claim.T)} N`, col });
    if (method === 'weight') read.push({ text: 'then the hanging block cannot speed up', col });
    if (ghost || (method && Math.abs(claim.T - tT) > 1e-9)) read.push({ text: `really (dashed): T = ${fmt(tT)} N` });
  } else if (shown === 's3') {
    const tv = safe(P, from)?.v ?? truth.v;
    read.push({ text: `${pre}at the floor: ${fmt(claim.v)} m/s`, col });
    if (ghost || Math.abs(claim.v - tv) > 1e-9) read.push({ text: `really (dashed): ${fmt(tv)} m/s` });
  } else if (shown === 'end') {
    read.push({ text: `${pre}${acc(truth.a)}, T = ${fmt(truth.T)} N`, col });
    read.push({ text: `at the floor: ${fmt(truth.v)} m/s`, col });
    if (gP) { const gt = safe(gP); if (gt) read.push({ text: `your problem (dashed): ${fmt(gt.v)} m/s` }); }
  }

  // forces of the shown step (part (a) frames never draw a tension)
  const forces = [];
  let net0 = false;
  if (dead === 'sideways') {
    forces.push({ on: 'm1down', n: r2(P.m1 * G), label: `weight ${fmt(r2(P.m1 * G))} N` });
    forces.push({ on: 'm1right', n: truth.T, label: 'T' });
  } else if (shown === 's1') {
    if (method === 'onemass') forces.push({ on: 'm1right', n: claim.drive, label: `${fmt(claim.drive)} N` });
    else forces.push({ on: 'm2down', n: truth.drive, label: `weight ${fmt(truth.drive)} N` });
  } else if (shown === 's2') {
    forces.push({ on: 'm1right', n: claim.T, label: `T ${fmt(claim.T)} N` });
    forces.push({ on: 'm2up', n: claim.T, label: `T ${fmt(claim.T)} N` });
    forces.push({ on: 'm2down', n: claim.drive, label: `${fmt(claim.drive)} N` });
    net0 = method === 'weight';
  } else if (shown === 'end') {
    forces.push({ on: 'm1right', n: truth.T, label: `T ${fmt(truth.T)} N` });
    forces.push({ on: 'm2up', n: truth.T, label: `T ${fmt(truth.T)} N` });
  }

  const dur = T > 0 ? (full ? 2.2 : 1.4) : 0;
  const TS = dur > 0 ? T / dur : 1;
  const words = (s) => s.replace(/m\/s\u00b2/g, 'metres per second squared').replace(/m\/s/g, 'metres per second').replace(/ N\b/g, ' newtons').replace(/ m\b/g, ' metres');
  const aria = `${TablePulleyProblemScene.ARIA_LABEL} Now: a ${fmt(P.m1)} kilogram block on the table, a ${fmt(P.m2)} kilogram block hanging ${fmt(P.h)} metres above the floor.${read.length ? ' ' + words(read.map((r) => r.text).join('. ')) + '.' : ''}`;
  return { P, truth, upTo, method, shown, claim, dead, main, ghost, given, cmp, read, forces, net0, sc, T, dur, TS, aria, ...boxes(P) };
}
