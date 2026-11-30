/**
 * MovablePulleyProblemScene - q-l18-p01 "Lifting a box with a movable pulley" (decision-problem@1).
 * A box of M kg hangs from a light movable pulley. One end of the string is tied to the ceiling; the
 * learner's hand pulls the other end up with a steady T N. It starts at rest; g = 9.8 N/kg; time t s.
 * The plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   centre       ceiling anchor, the left string segment, the pulley, the right segment, the hand.
 *   left         the rise ruler for s (numbers only once part (b) is reached).
 *   right        the hand bracket for the string pulled through the hand (only once part (c) is reached).
 *   readings     top right, only after the run settles, only what the shown step has reached.
 * Step leaks: the setup frame shows givens only (no tension arrows: two arrows would give part (a)).
 * Part (a) frames run only the first part of the time and draw no ruler numbers; part (b) frames
 * draw no hand bracket. A wrong method plays solid; the true run is drawn dashed beside it.
 * Every number drawn comes from outcome(); no controls in the canvas; never celebrates.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, rr, font } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';
import { drawTag } from '../shared/MotionGraph.js';
import { drawForce, drawBoxOn } from '../shared/ForceCast.js';
import { drawSurface } from '../shared/MotionCast.js';

const SQ = '\u00b2';
const G = 9.8;
const CEIL = 44, FLOOR = 492;
const PX = 250, PR = 26, LX = PX - PR, RX = PX + PR, P0 = 310, H0 = 200;
const HAND_TOP = 84, HROOM = H0 - HAND_TOP;      // the hand may rise this many px
const RULER_X = 120, BRACKET_X = 312;
const PART = 0.4;                                // part (a) frames run only this share of the time
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const boxHit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r3 = (x) => { const s = x < 0 ? -1 : 1; return s * Math.round(Math.abs(x) * 1000 + 1e-7) / 1000; };
const fmt = (x) => { const r = r3(Number(x)); return String(Object.is(r, -0) ? 0 : r); };
const num = (v) => (v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : null);

export class MovablePulleyProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A box hangs from a small pulley. One end of the string is tied to the ceiling; the string runs down, under the pulley and up to a hand that pulls it. A ruler on the left measures how high the box rises; a bracket on the right measures how far the hand pulls the string. When a method is tried, the solid box follows that method; if the method is wrong, dashed outlines show the true run.';

  static METHODS = {
    one: { step: 's1' }, noweight: { step: 's1' }, two: { step: 's1' },
    half: { step: 's2' }, steady: { step: 's2' },
    same: { step: 's3' }, double: { step: 's3' },
  };

  static PARAMS = { M: 10, T: 55, t: 2 };

  static UNITS = { W: 'N', a: 'm/s^2', s: 'm', L: 'm', net: 'N' };

  static LABELS = {
    W: 'weight of the box', a: 'acceleration', s: 'height the box rises',
    L: 'string through your hand', net: 'net force on the box', held: 'the box hangs still',
  };

  /**
   * Pure. No method: the true run. method: what that method claims (same keys). { dead } for a dead end.
   * from: { a } runs part (b) from the learner's acceleration, { s } runs part (c) from the learner's
   * height (ECF). Keys are rounded to 3 dp, later keys worked from the rounded earlier ones.
   * held: true when 2T equals W (the box hangs still), else null.
   */
  static outcome(params = {}, from0 = null) {
    const p = { ...MovablePulleyProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(from0) ? from0 : isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`movable pulley outcome: param ${k} is not a number`);
      return v;
    };
    const M = n('M'), T = n('T'), t = n('t');
    if (!(M > 0) || !(T >= 0) || !(t > 0)) throw new Error('movable pulley outcome: values out of range');
    if (method && !MovablePulleyProblemScene.METHODS[method]) throw new Error(`movable pulley outcome: unknown method ${method}`);
    if (method === 'steady') return { dead: 'not-steady' };

    const W = r3(M * G);
    // part (a)
    let net = r3(2 * T - W);
    if (method === 'one') net = r3(T - W);              // one string taken to hold the box
    if (method === 'noweight') net = r3(2 * T);         // the weight left out
    let a = r3(net / M);
    const held = Math.abs(2 * T - W) < 1e-9 ? true : null;
    const fa = num(from.a);
    if (fa != null) a = fa;
    // part (b)
    let s = r3(0.5 * a * t * t);
    const fs = num(from.s);
    if (fs != null) s = fs;
    // part (c)
    const L = method === 'same' ? s : r3(2 * s);        // same: the string taken to move as far as the box
    return { W, net, a, s, L, held };
  }

  constructor(container, config) {
    super(container, config);
    this._mpView = buildView(null);
    this._mpT = this._mpView.dur;
    this._mpKey = null;
    this._mpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._mpView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._mpT = play ? 0 : v.dur;
    this._mpKey = stateKey(state || {});
    this._mpSent = false;
    try { this._canvas?.setAttribute?.('aria-label', v.aria); } catch { /* no canvas yet */ }
    if (!play) this._mpSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._mpView && this._mpT < this._mpView.dur; }

  /** The box, for the plugin's celebrate ring. */
  heroPoint() {
    const v = this._mpView;
    if (!v) return null;
    const pos = posAt(v.main, v, this._mpTime());
    return { x: PX, y: pos.boxBottom - v.box.h / 2 };
  }

  update(d) {
    if (!this._mpView || this._mpT >= this._mpView.dur) return;
    this._mpT = Math.min(this._mpView.dur, this._mpT + d);
    if (this._mpT >= this._mpView.dur) this._mpSettle();
  }

  _mpSettle() {
    if (this._mpSent || this._mpKey == null) return;
    this._mpSent = true;
    emitState(this, this._mpKey);
  }

  _mpTime() {
    const v = this._mpView;
    return this._mpT >= v.dur ? v.T : Math.min(v.T, this._mpT * v.TS);
  }

  /** Text size: 20 px, raised when the canvas is shown narrow (a phone shows 680 px at about 360). */
  _mpPx() {
    const shown = this._canvas?.clientWidth || 680;
    return shown < 460 ? 26 : 20;
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._mpView;
    const done = this._mpT >= v.dur;
    const tn = this._mpTime();
    const size = this._mpPx();
    drawBackdrop(ctx, c, 'dots');
    this._mpRoom(ctx, c);
    const pos = posAt(v.main, v, tn);
    if (v.rulerOn) this._mpRuler(ctx, c, v, pos, size, done);
    const rows = done ? this._mpReadLayout(ctx, c, v, pos, size) : [];
    if (v.bracketOn) this._mpBracket(ctx, c, v, pos, size, done, rows);
    if (v.given) this._mpOutline(ctx, c, v.given, posAt(v.given, v, tn), v.handOn);
    if (v.ghost) this._mpOutline(ctx, c, v.ghost, posAt(v.ghost, v, tn), v.handOn);
    this._mpRig(ctx, c, v, pos, size);
    this._mpForces(ctx, c, v, pos, size);
    if (!v.shown) {
      drawTag(ctx, c, `g = 9.8 N/kg, time ${fmt(v.P.t)} s`, 24, CEIL + 30, { size, align: 'left', prefer: [[0, 0]] });
      drawTag(ctx, c, `your pull ${fmt(v.P.T)} N`, RX + 30, H0 - 6, { size, align: 'left', prefer: [[0, 0]] });
    }
    if (done) this._mpReadings(ctx, c, rows, size);
  }

  /** Ceiling with the tie point, and the floor. */
  _mpRoom(ctx, c) {
    drawSurface(ctx, c, 'tiles', 0, 680, FLOOR, { h: 28 });
    ctx.save();
    ctx.fillStyle = c.labelMuted;
    ctx.fillRect(0, 0, 680, CEIL - 6);
    ctx.fillStyle = c.label;
    ctx.fillRect(0, CEIL - 6, 680, 6);
    rr(ctx, LX - 14, CEIL, 28, 14, 4); ctx.fill();
    ctx.restore();
  }

  /** The rise ruler: from the box's start to where it is now. Numbers only once settled. */
  _mpRuler(ctx, c, v, pos, size, done) {
    const y0 = P0 + v.boxTopGap + v.box.h, y1 = pos.boxBottom;
    const col = v.cmp ? c.s5ink : c.annot;
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(RULER_X - 10, y0); ctx.lineTo(PX - v.box.w / 2 - 6, y0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(RULER_X, y0); ctx.lineTo(RULER_X, y1); ctx.stroke();
    for (const y of [y0, y1]) { ctx.beginPath(); ctx.moveTo(RULER_X - 8, y); ctx.lineTo(RULER_X + 8, y); ctx.stroke(); }
    ctx.restore();
    if (done && v.sText) drawTag(ctx, c, v.sText, RULER_X - 12, Math.max(CEIL + 150, (y0 + y1) / 2), { size, col, align: 'right', prefer: [[0, 0]] });
  }

  /** The hand bracket: from the hand's start to where it is now = string pulled through the hand. */
  _mpBracket(ctx, c, v, pos, size, done, rows = []) {
    const y0 = H0, y1 = pos.hand;
    const col = v.cmp ? c.s5ink : c.annot;
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(RX + 18, y0); ctx.lineTo(BRACKET_X + 10, y0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(BRACKET_X, y0); ctx.lineTo(BRACKET_X, y1); ctx.stroke();
    for (const y of [y0, y1]) { ctx.beginPath(); ctx.moveTo(BRACKET_X - 8, y); ctx.lineTo(BRACKET_X + 8, y); ctx.stroke(); }
    ctx.restore();
    if (!done || !v.LText) return;
    // beside the bracket, clear of the outer T tag and below the readings. At 390 wide a long what-if
    // stack can reach the bracket: then the tag is left out, since the reading "string through hand"
    // already gives the same number in the same colour (never draw one tag over another).
    const ly = Math.min(H0 - size, Math.max((y0 + y1) / 2, 24 + (v.read.length - 1) * (size + 16) + size + 18));
    ctx.save(); ctx.font = font(c, 800, size);
    const lb = { x: BRACKET_X + 14, y: ly - (size + 12) / 2, w: ctx.measureText(v.LText).width + 20, h: size + 12 };
    ctx.restore();
    if (rows.some((r) => boxHit(r.box, lb, 4))) return;
    drawTag(ctx, c, v.LText, BRACKET_X + 14, ly, { size, col, align: 'left', prefer: [[0, 0]] });
  }

  /** A run drawn as dashed outlines only (the true run beside a wrong method, or the given world). */
  _mpOutline(ctx, c, run, pos, handOn) {
    const b = run.box;
    ctx.save();
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.globalAlpha *= 0.85;
    ctx.beginPath(); ctx.arc(PX, pos.pulley, PR, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(PX - b.w / 2, pos.boxBottom - b.h, b.w, b.h);
    if (handOn) { rr(ctx, RX - 16, pos.hand - 22, 32, 26, 8); ctx.stroke(); }
    ctx.restore();
  }

  /** The string (two segments under the pulley), the pulley, the box on its hook, the hand. */
  _mpRig(ctx, c, v, pos, size) {
    const b = v.box;
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(LX, CEIL + 12); ctx.lineTo(LX, pos.pulley);
    ctx.arc(PX, pos.pulley, PR, Math.PI, 0, true);
    // parts (a) and (b) draw no hand: the string just runs up out of the room, so how far
    // the hand moves (part c) is not shown before part (c)
    ctx.lineTo(RX, v.handOn ? pos.hand - 40 : CEIL + 22);
    ctx.stroke();
    // hook from the pulley axle to the box
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(PX, pos.pulley); ctx.lineTo(PX, pos.boxBottom - b.h); ctx.stroke();
    // pulley wheel
    ctx.beginPath(); ctx.arc(PX, pos.pulley, PR - 4, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.label; ctx.stroke();
    ctx.beginPath(); ctx.arc(PX, pos.pulley, 5, 0, Math.PI * 2); ctx.fillStyle = c.labelMuted; ctx.fill();
    // the hand: a fist round the string (setup, part c and the end only)
    if (v.handOn) {
    rr(ctx, RX - 16, pos.hand - 22, 32, 26, 8);
    ctx.fillStyle = c.gold; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = c.label; ctx.stroke();
    ctx.lineWidth = 1.5;
    for (const dy of [-14, -8, -2]) { ctx.beginPath(); ctx.moveTo(RX - 12, pos.hand + dy); ctx.lineTo(RX + 4, pos.hand + dy); ctx.stroke(); }
    }
    ctx.restore();
    const k = drawBoxOn(ctx, c, { x: PX, y: pos.boxBottom, w: b.w, h: b.h, kind: 'block', tone: 's4' });
    drawTag(ctx, c, `${fmt(v.P.M)} kg`, k.centre.x, k.centre.y + 2, { size, prefer: [[0, 0]] });
    this._mpK = k;
  }

  /** Force arrows of the shown step, one scale per frame so equal forces get equal arrows. */
  _mpForces(ctx, c, v, pos, size) {
    const F = v.forces;
    if (!F.length) return;
    const big = Math.max(...F.map((f) => f.n));
    const scale = { pxPerN: Math.min(1.2, 96 / Math.max(big, 1e-6)) };
    const two = F.some((f) => f.on === 'left') && F.some((f) => f.on === 'right');
    for (const f of F) {
      const label = f.label ?? `${fmt(f.n)} N`;
      // labels on the outer sides of the two strings (side 1 = left of an upward arrow), so at
      // 390 wide the two tags never overprint each other or the other arrow
      if (f.on === 'left') drawForce(ctx, c, LX, pos.pulley, { newtons: f.n, scale, angle: -Math.PI / 2, label, size, fit: false, side: 1 });
      else if (f.on === 'right') drawForce(ctx, c, RX, pos.pulley, { newtons: f.n, scale, angle: -Math.PI / 2, label, size, fit: false, side: two ? -1 : 1 });
      else if (f.on === 'down') {
        const len = Math.min(FLOOR - this._mpK.centre.y - 8, f.n * scale.pxPerN);
        drawForce(ctx, c, PX + v.box.w / 2 + 14, this._mpK.centre.y, { length: len, angle: Math.PI / 2, label, size, fit: false, side: 1, alpha: f.ghost ? 0.3 : undefined });
      }
    }
  }

  /**
   * Where the readings go: a right-aligned column, top right. At 390 wide a long stack can reach the
   * hand (the box hangs still, so the hand stays at its start): a row that would cover the hand, and
   * every row after it, moves down to just below the hand.
   */
  _mpReadLayout(ctx, c, v, pos, size) {
    const h = size + 16, th = size + 12;
    const hand = v.handOn ? { x: RX - 16, y: pos.hand - 22, w: 32, h: 26 } : null;
    ctx.save(); ctx.font = font(c, 800, size);
    let y = 24;
    const rows = v.read.map((ln) => {
      const w = ctx.measureText(ln.text).width + 20;
      let box = { x: 670 - w, y: y - th / 2, w, h: th };
      if (hand && boxHit(box, hand, 6)) { y = hand.y + hand.h + 8 + th / 2; box = { x: 670 - w, y: y - th / 2, w, h: th }; }
      const row = { text: ln.text, col: ln.col, y, box };
      y += h;
      return row;
    });
    ctx.restore();
    return rows;
  }

  /** The readings, top right, once the run has settled. Only what the shown step has reached. */
  _mpReadings(ctx, c, rows, size) {
    rows.forEach((r) => drawTag(ctx, c, r.text, 670, r.y, { size, col: r.col ? c[r.col] : c.label, align: 'right', prefer: [[0, 0]] }));
  }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -----------------------------

const safe = (p, from) => { try { return MovablePulleyProblemScene.outcome(p, from); } catch { return null; } };
const isDead = (o) => isObj(o) && typeof o.dead === 'string';

function worldOf(params) {
  const P = { ...MovablePulleyProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val)) && Number(val) > 0) P[k] = Number(val);
  P.M = Math.min(P.M, 60); P.T = Math.min(P.T, 600); P.t = Math.min(P.t, 10);
  return P;
}

/** Box size grows with the cube root of the mass, so the mass lever is drawn. */
function boxOf(P) {
  const w = Math.min(84, Math.max(48, 64 * Math.cbrt(P.M / 10)));
  return { w, h: w * 0.8 };
}

/** A run: the box speeds up at a (m/s^2) for the run time; the hand moves k times as far. */
function runOf(P, a, k = 2) { return { P, a, k, box: boxOf(P) }; }

function posAt(run, v, t) {
  const rise = 0.5 * run.a * t * t;               // m, minus = down
  const top = HROOM / run.k;                      // px the box may rise before the hand meets the top
  const sink = FLOOR - 6 - (P0 + v.boxTopGap + run.box.h);
  const px = Math.max(-sink, Math.min(top, rise * v.sc));
  return { pulley: P0 - px, boxBottom: P0 + v.boxTopGap + run.box.h - px, hand: H0 - run.k * px };
}

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const cs = isObj(st.compare) ? st.compare : null;
  const from = isObj(st.run) && isObj(st.run.from) ? st.run.from : null;
  let method = isObj(st.run) && MovablePulleyProblemScene.METHODS[st.run.method] ? st.run.method : null;
  let cmp = false, gP = null;
  if (cs && MovablePulleyProblemScene.METHODS[cs.method]) { method = cs.method; cmp = true; }
  else if (cs && isObj(cs.params)) { gP = P; P = worldOf({ ...P, ...cs.params }); cmp = true; }
  const truth = safe(P) || safe(MovablePulleyProblemScene.PARAMS);
  const mstep = method ? MovablePulleyProblemScene.METHODS[method].step : null;
  let shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  if (gP && !shown) shown = 'end';
  const claim = method ? safe({ ...P, method }, mstep === 's1' ? null : from) : truth;
  const dead = isDead(claim) ? claim.dead : null;
  const tA = truth.a;
  const gt = gP ? safe(gP) : null;

  // runs: the method shown (solid) and the true run (dashed) when they differ
  let main = runOf(P, 0), ghost = null, given = null;
  if (shown && !dead) {
    const aRun = method === 'one' || method === 'noweight' ? claim.a : (num(from?.a) ?? tA);
    main = runOf(P, aRun, method === 'same' ? 1 : 2);
    const differs = Math.abs(main.a - tA) > 1e-9 || main.k !== 2;
    if (method && differs) ghost = runOf(P, tA, 2);
    if (gt) given = runOf(gP, gt.a, 2);
  }
  const full = shown === 's2' || shown === 's3' || shown === 'end';
  const T = !shown || dead ? 0 : full ? Math.max(P.t, gP ? gP.t : 0) : PART * P.t;
  const sMax = Math.max(Math.abs(truth.s), gt ? Math.abs(gt.s) : 0, 0.05);
  const sc = Math.min(40, (HROOM / 2) / sMax);

  // readings
  const read = [];
  const col = cmp ? 's5ink' : ghost ? 'gold' : null;
  const pre = cmp ? 'what if: ' : ghost ? 'your method: ' : '';
  const acc = (x) => `a = ${fmt(x)} m/s${SQ}`;
  let sText = null, LText = null;
  if (dead === 'not-steady') { read.push({ text: 's = v t needs one steady speed' }); read.push({ text: 'this box speeds up from rest' }); }
  else if (shown === 's1') {
    read.push({ text: `${pre}${acc(claim.a)}`, col });
    if (claim.a < 0) read.push({ text: 'minus: the box would sink', col });
    else if (claim.a > G) read.push({ text: `more than g = 9.8 m/s${SQ}`, col });
    if (ghost) read.push({ text: `really (dashed): ${acc(tA)}` });
    if (truth.held && !method) read.push({ text: 'the box hangs still' });
  } else if (shown === 's2') {
    read.push({ text: `${pre}rises ${fmt(claim.s)} m in ${fmt(P.t)} s`, col });
    sText = `${fmt(claim.s)} m`;
  } else if (shown === 's3') {
    const tL = r3(2 * claim.s);
    read.push({ text: `${pre}string through hand: ${fmt(claim.L)} m`, col });
    if (Math.abs(claim.L - tL) > 1e-9) read.push({ text: `really (dashed): ${fmt(tL)} m` });
    sText = `${fmt(claim.s)} m`; LText = `${fmt(claim.L)} m`;
  } else if (shown === 'end') {
    read.push({ text: `${pre}${acc(truth.a)}`, col });
    read.push({ text: `rises ${fmt(truth.s)} m`, col });
    read.push({ text: `string through hand: ${fmt(truth.L)} m`, col });
    if (truth.held) read.push({ text: 'the box hangs still', col });
    if (gt) read.push({ text: `your problem (dashed): ${fmt(gt.L)} m` });
    sText = `${fmt(truth.s)} m`; LText = `${fmt(truth.L)} m`;
  }

  // forces of the shown step (the setup frame draws none: two arrows would give part (a))
  const forces = [];
  if (shown && !dead) {
    const W = truth.W, Tn = P.T;
    if (method !== 'one') forces.push({ on: 'left', n: Tn, label: `T ${fmt(Tn)} N` });
    forces.push({ on: 'right', n: Tn, label: `T ${fmt(Tn)} N` });
    forces.push({ on: 'down', n: W, label: `W ${fmt(W)} N`, ghost: method === 'noweight' });
  }

  const rulerOn = full && !dead;
  const bracketOn = (shown === 's3' || shown === 'end') && !dead;
  const handOn = !shown || bracketOn;            // setup (at rest), part (c), end
  const dur = T > 0 ? (full ? 2.2 : 1.4) : 0;
  const TS = dur > 0 ? T / dur : 1;
  const words = (s) => s.replace(/m\/s\u00b2/g, 'metres per second squared').replace(/N\/kg/g, 'newtons per kilogram').replace(/ N\b/g, ' newtons').replace(/ m\b/g, ' metres').replace(/ s\b/g, ' seconds');
  const aria = `${MovablePulleyProblemScene.ARIA_LABEL} Now: a ${fmt(P.M)} kilogram box, a steady pull of ${fmt(P.T)} newtons, for ${fmt(P.t)} seconds.${read.length ? ' ' + words(read.map((r) => r.text).join('. ')) + '.' : ''}`;
  return { P, truth, upTo, method, shown, claim, dead, main, ghost, given, cmp, read, forces, sText, LText, rulerOn, bracketOn, handOn, sc, T, dur, TS, aria, box: boxOf(P), boxTopGap: PR + 28 };
}
