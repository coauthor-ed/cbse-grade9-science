import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, drawBackdrop, drawVignette, pill, chipSize,
  mix, alpha, darken, rr, font, clamp,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

// CrowbarProblemScene - q-l08-p01, crowbar under a rock (P-144 decision problem).
// A class I lever: a straight bar on a stone fulcrum, the rock on the short end, the hand on the long end.
// The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
//   s1  the arms: a bracket over the bar for the effort arm the method names (the load arm is given, under the bar)
//   s2  the effort: an arrow at the hand end, as long as the effort; the bar tips when the two turning
//       effects (effort x effort arm, load x load arm) are not equal, and stays level when they are
//   s3  the push: the hand end goes down by the method's distance and the bar turns; the rock end rises
//       by the rigid-bar amount; the panel reads the work in by the hand and the work done on the rock
//   solid bar      the learner's chosen method, else the true world (gold); a what-if world is series 5
//   dashed bar     the true run, outlined, "really", when the method's claim differs; the given world
//                  under a what-if
// Up-and-down moves in step 3 are drawn larger than the bar's length scale; a note says how many times.
// Ride structure adapted from simulations/L06/CarPowerProblemScene.js. No controls; never celebrates.

const T_PLAY = 2.2;            // s a step run plays (busy() ends well under 6 s)
const BAR_X0 = 70, BAR_X1 = 590;
const BAR_Y = 370;
const GROUND_Y = 460;
const ROW_YOURS = 288, ROW_REALLY = 250;
const ROW_BELOW = 394;
const PANEL_Y = 10;
const ROW_H = 36;
const SIZE = 19;
const MAX_TIP = 0.1;           // rad, the tip drawn when the two turning effects differ
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => Math.round(x * 1e9) / 1e9;
const fmt = (x) => String(Math.round(x * 10000) / 10000);
const fin = (v) => Number.isFinite(v);

export class CrowbarProblemScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  // Canvas text at least 12 px as shown (kit opt-in): on a 390 phone the 680-wide scene draws about 23 design px.
  static SHOWN_FONT_FLOOR = 12;
  static ARIA_LABEL = 'A crowbar seen from the side. A straight bar rests on a small stone that acts as the fulcrum, near its left end. A rock sits on the short left end, and a hand pushes down on the long right end. A panel at the top lists the readings for each step. In the first step a bracket over the bar marks the effort arm the chosen method measures, and a bracket under the bar marks the load arm. In the second step an arrow at the hand end shows the effort, and the bar tips if the two turning effects are not equal. In the third step the hand end goes down and the bar turns, lifting the rock; the panel shows the work put in by the hand and the work done on the rock. When a method is wrong, a dashed bar marked really shows what truly happens. A what-if choice redraws the crowbar with its new numbers beside a dashed outline of the problem.';

  static METHODS = {
    whole: { step: 's1' }, fulc: { step: 's1' }, ropes: { step: 's1' },
    workd: { step: 's2' }, ma: { step: 's2' }, mainv: { step: 's2' },
    same: { step: 's3' }, inv: { step: 's3' }, work: { step: 's3' },
  };

  static PARAMS = { bar: 1.2, a: 0.2, load: 600, rise: 2 };

  static UNITS = {
    arm: 'm', MA: '', E: 'N', Ek: 'kN', turnE: '', turnL: '', ratio: '', riseM: 'm',
    hand: 'cm', handM: 'm', Win: 'J', Wout: 'J', rockUp: 'cm', rockUpM: 'm',
  };

  static LABELS = {
    arm: 'effort arm', MA: 'mechanical advantage', E: 'effort', Ek: 'effort', turnE: 'effort times effort arm',
    turnL: 'load times load arm', ratio: 'load arm over effort arm', riseM: 'rise of the rock',
    hand: 'distance the hand end moves', handM: 'distance the hand end moves', Win: 'work put in by the hand',
    Wout: 'work done on the rock', rockUp: 'height the rock rises', rockUpM: 'height the rock rises',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys). ropes, workd: { dead }.
   * from: { arm } runs steps 2-3 from the learner's effort arm (ECF); from: { E } runs step 3 from the learner's effort.
   * bar = length of the bar (m), a = fulcrum to the rock end, the load arm (m), load = the rock's push on the bar (N),
   * rise = how far the rock must rise (cm). arm = effort arm (m), MA = arm / a, E = load / MA (N).
   * hand = how far the hand end moves (cm). The bar is rigid: the rock end rises rockUp = hand x a / (bar - a).
   * Win = E x hand (J), Wout = load x rockUp (J), both with the distances in m. No key is ever null.
   */
  static outcome(params = {}) {
    const p = { ...CrowbarProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`crowbar outcome: param ${k} is not a number`);
      return v;
    };
    const bar = n('bar'), a = n('a'), load = n('load'), rise = n('rise');
    if (!(bar > 0) || !(a > 0) || !(load > 0) || !(rise > 0)) throw new Error('crowbar outcome: bar, a, load and rise must be > 0');
    if (!(a < bar / 2)) throw new Error('crowbar outcome: the fulcrum must sit nearer the rock end (a < bar / 2)');
    if (method && !CrowbarProblemScene.METHODS[method]) throw new Error(`crowbar outcome: unknown method ${method}`);
    if (method === 'ropes') return { dead: 'no-ropes' };
    if (method === 'workd') return { dead: 'no-work' };
    const ecf = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) && Number(from[k]) !== 0
      ? Math.abs(Number(from[k])) : null);

    const realArm = r9(bar - a);
    // step 1: the effort arm
    let arm = realArm;
    if (method === 'whole') arm = bar;
    if (ecf('arm') != null) arm = ecf('arm');
    // step 2: the effort that balances the rock
    let MA = r9(arm / a);
    if (method === 'mainv') MA = r9(a / arm);
    let E = r9(load / MA);
    if (ecf('E') != null) E = ecf('E');
    const turnE = r9(E * arm), turnL = r9(load * a);
    // step 3: how far the hand end moves
    const riseM = r9(rise / 100);
    const Wneed = r9(load * riseM);
    const ratio = r9(a / arm);
    let hand = r9((Wneed / E) * 100);
    if (method === 'same') hand = rise;
    if (method === 'inv') hand = r9(rise * ratio);
    const handM = r9(hand / 100);
    const rockUp = r9((hand * a) / realArm);
    const rockUpM = r9(rockUp / 100);
    const Win = r9(E * handM);
    const Wout = r9(load * rockUpM);
    return {
      cmPerM: 100, arm, MA, E, Ek: r9(E / 1000), turnE, turnL, riseM, Wneed, ratio, hand, handM, rockUp, rockUpM, Win, Wout,
    };
  }

  constructor(container, config) {
    super(container, config);
    this._cbView = buildView(null);
    this._cbT = this._cbView.T;
    this._cbKey = null;
    this._cbSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._cbView = v;
    const play = !!state?.play && !reducedMotion() && v.T > 0;
    this._cbT = play ? 0 : v.T;
    this._cbKey = stateKey(state || {});
    this._cbSent = false;
    if (!play) this._cbSettle();
    this.animateFor?.(play ? v.T * 1000 + 600 : 400);
  }

  busy() { return !!this._cbView && this._cbT < this._cbView.T; }

  heroPoint() {
    const v = this._cbView;
    if (!v) return null;
    const g = geomOf(v, v.solid, this._cbProgress());
    return { x: g.hx, y: g.hy - 30 };
  }

  update(d) {
    if (!this._cbView || this._cbT >= this._cbView.T) return;
    this._cbT = Math.min(this._cbView.T, this._cbT + d);
    if (this._cbT >= this._cbView.T) this._cbSettle();
  }

  _cbSettle() {
    if (this._cbSent || this._cbKey == null) return;
    this._cbSent = true;
    emitState(this, this._cbKey);
  }

  _cbProgress() {
    const v = this._cbView;
    if (!v || !(v.T > 0)) return 1;
    const k = clamp(this._cbT / v.T, 0, 1);
    return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  }

  // -- drawing -------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._cbView;
    const k = this._cbProgress();
    const settled = this._cbT >= v.T;
    drawBackdrop(ctx, c, 'dots', { setting: 'field' });
    this._cbGround(ctx, c);
    if (v.outline && !v.outline.dead) this._cbRig(ctx, c, v, v.outline, k, 'outline');
    this._cbRig(ctx, c, v, v.solid, k, 'solid');
    drawVignette(ctx, c, 0.55);
    if (!v.dead) this._cbMarks(ctx, c, v, settled);
    this._cbPanel(ctx, c, v, settled);
    if (v.dead) this._cbDead(ctx, c, v.dead);
    else if (v.outline?.dead) pill(ctx, c, 'what if: a dead end', 330, ROW_REALLY, { bg: c.s5, size: SIZE, display: true });
    if (v.X > 1 && (v.stage === 's3' || v.stage === 'end') && !v.dead) {
      ctx.save();
      ctx.font = font(c, 700, 16, true); ctx.fillStyle = c.labelMuted;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`up and down moves drawn ${v.X} times larger`, 14, H - 22);
      ctx.restore();
    }
  }

  _cbGround(ctx, c) {
    const grass = mix(c.setGround, c.s3, 0.3);
    ctx.save();
    ctx.fillStyle = grass;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = darken(grass, 0.1);
    ctx.fillRect(0, GROUND_Y, W, 5);
    ctx.restore();
  }

  // One crowbar world: fulcrum stone, bar, rock, hand, effort arrow. mode 'solid' | 'outline'
  _cbRig(ctx, c, v, wd, k, mode) {
    const g = geomOf(v, wd, k);
    const dashed = mode === 'outline';
    const tone = wd.tone === 'cmp' ? c.s5 : c.gold;
    const ink = dashed ? c.label : darken(tone, 0.35);
    // the fulcrum stone
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.fx, g.fy); ctx.lineTo(g.fx - 36, GROUND_Y); ctx.lineTo(g.fx + 36, GROUND_Y); ctx.closePath();
    if (dashed) { ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke(); }
    else { ctx.fillStyle = mix(c.stroke, c.raised, 0.45); ctx.fill(); ctx.strokeStyle = darken(c.stroke, 0.1); ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.restore();
    // the rock on the short end
    const rw = 58 + 26 * Math.sqrt(wd.P.load / 600), rh = rw * 0.72;
    const rx = g.lx + 6 + Math.cos(g.th) * (rw / 2 - 6), ry = g.ly - Math.sin(g.th) * (rw / 2) - 7;
    ctx.save();
    ctx.translate(rx, ry); ctx.rotate(-g.th);
    ctx.beginPath();
    ctx.moveTo(-rw / 2, 0);
    ctx.quadraticCurveTo(-rw / 2 - 4, -rh * 0.7, -rw * 0.15, -rh);
    ctx.quadraticCurveTo(rw * 0.35, -rh - 6, rw / 2, -rh * 0.45);
    ctx.quadraticCurveTo(rw / 2 + 5, -rh * 0.1, rw / 2 - 4, 0);
    ctx.closePath();
    if (dashed) { ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke(); }
    else {
      ctx.fillStyle = mix(c.stroke, c.bgSurface, 0.25); ctx.fill();
      ctx.strokeStyle = darken(c.stroke, 0.2); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.font = font(c, 800, 17, true); ctx.fillStyle = c.raised; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${fmt(wd.P.load)} N`, 0, -rh * 0.48);
    }
    ctx.restore();
    // the bar
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(g.lx, g.ly); ctx.lineTo(g.hx, g.hy);
    if (dashed) { ctx.setLineDash([8, 6]); ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.stroke(); }
    else {
      ctx.strokeStyle = darken(c.stroke, 0.25); ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = wd.tone === 'cmp' ? mix(c.s5, c.raised, 0.25) : mix(c.stroke, c.raised, 0.55); ctx.lineWidth = 7; ctx.stroke();
    }
    ctx.restore();
    // the hand on the long end
    if (!dashed) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(g.hx + 2, g.hy - 15, 15, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = mix(c.gold, c.raised, 0.4); ctx.fill();
      ctx.strokeStyle = darken(c.gold, 0.4); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }
    // the effort arrow (steps 2 and 3): pushing down on the hand end, as long as the effort
    if (wd.showE) {
      const len = clamp((wd.o.E / wd.P.load) * 150, 26, 140);
      const ax = g.hx + (dashed ? 42 : 20), tip = g.hy - 4;
      ctx.save();
      ctx.strokeStyle = dashed ? c.label : ink; ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(ax, tip - len); ctx.lineTo(ax, tip - 10); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(ax, tip); ctx.lineTo(ax - 7, tip - 13); ctx.lineTo(ax + 7, tip - 13); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // Brackets for the arms (steps 1-2) and the start line of each end (step 3).
  _cbMarks(ctx, c, v, settled) {
    const st = v.stage;
    const S = v.solid;
    const bracket = (x0, x1, y, text, o = {}) => {
      ctx.save();
      ctx.strokeStyle = o.col ?? c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
      if (o.dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(x0, y - 8); ctx.lineTo(x0, y); ctx.lineTo(x1, y); ctx.lineTo(x1, y - 8); ctx.stroke();
      ctx.restore();
      if (text) {
        const { w } = chipSize(ctx, c, text, SIZE, true);
        const cx = clamp((x0 + x1) / 2, w / 2 + 8, W - w / 2 - 8);
        pill(ctx, c, text, cx, y + (o.below ? 22 : 0), { bg: o.bg ?? c.raised, size: SIZE, display: true });
      }
    };
    const gS = geomOf(v, S, 1);
    if (st === 'start' || st === 's1' || st === 's2') {
      // the load arm, a given: under the bar, rock end to fulcrum
      bracket(gS.x0, gS.fx, ROW_BELOW, `${fmt(S.P.a)} m`, { below: true });
    }
    if (st === 'start' || (st === 's1' && !v.run)) {
      bracket(gS.x0, gS.x1, ROW_YOURS, `bar ${fmt(S.P.bar)} m`);
      return;
    }
    if (st === 's1' && v.run) {
      if (!settled) return;
      const armPx = (S.o.arm / S.P.bar) * (gS.x1 - gS.x0);
      bracket(Math.max(8, gS.x1 - armPx), gS.x1, ROW_YOURS, `${v.solidWho}: ${fmt(S.o.arm)} m`, { col: darken(c.gold, 0.3), bg: c.gold });
      if (v.outline && !v.outline.dead) {
        const O = v.outline, gO = geomOf(v, O, 1);
        const oPx = (O.o.arm / O.P.bar) * (gO.x1 - gO.x0);
        bracket(gO.x1 - oPx, gO.x1, ROW_REALLY, `${v.outlineWho}: ${fmt(O.o.arm)} m`, { dashed: true });
      }
      return;
    }
    if (st === 's2') {
      bracket(gS.fx, gS.x1, ROW_YOURS, `${fmt(S.o.arm)} m`);
    }
  }

  // The read-out panel: one row per reading of this step, one column per drawn world.
  _cbPanel(ctx, c, v, settled) {
    const rows = v.rows;
    if (!rows.length) return;
    const x = 12, y = PANEL_Y, w = W - 24;
    const two = !!v.outline && !v.outline.dead;
    const h = 40 + rows.length * ROW_H + 6;
    ctx.save();
    rr(ctx, x, y + 4, w, h, 14); ctx.fillStyle = darken(c.raised, 0.3); ctx.fill();
    rr(ctx, x, y, w, h, 14); ctx.fillStyle = c.raised; ctx.fill();
    ctx.strokeStyle = mix(c.raised, c.stroke, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textBaseline = 'middle';
    const colA = two ? x + w - 196 : x + w - 18, colB = x + w - 18;
    const solidInk = v.solid.tone === 'cmp' ? c.s5ink : c.label;
    ctx.font = font(c, 800, 18, true);
    ctx.textAlign = 'right';
    ctx.fillStyle = solidInk; ctx.fillText(v.solidHead, colA, y + 22);
    if (two) { ctx.fillStyle = v.outline.tone === 'cmp' ? c.s5ink : c.labelMuted; ctx.fillText(v.outlineHead, colB, y + 22); }
    rows.forEach((r, i) => {
      const ly = y + 54 + i * ROW_H;
      ctx.textAlign = 'left'; ctx.font = font(c, 700, 17, true); ctx.fillStyle = c.labelMuted;
      ctx.fillText(r.label, x + 14, ly);
      ctx.textAlign = 'right'; ctx.font = font(c, 800, 19, true);
      const show = settled || r.live;
      ctx.fillStyle = solidInk;
      ctx.fillText(show ? r.a : '', colA, ly);
      if (two) { ctx.fillStyle = c.label; ctx.fillText(show ? r.b : '', colB, ly); }
    });
    ctx.restore();
  }

  // A dead end: a disc with a question mark and what is missing.
  _cbDead(ctx, c, dead) {
    const x = 330, y = 250, r = 32;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = mix(c.label, c.bgSurface, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c.raised; ctx.fill();
    ctx.font = font(c, 800, 30, true); ctx.fillStyle = c.warning; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 2);
    ctx.restore();
    const text = dead === 'no-ropes' ? 'ropes: none on a crowbar' : 'work and hand distance: not given';
    pill(ctx, c, text, 330, 306, { bg: c.label, size: SIZE, display: true });
  }
}

// -- geometry (pure) -------------------------------------------------------------------

/** Where a world's bar sits at progress k (0..1 of the step's run). */
function geomOf(v, wd, k) {
  const P = wd.P;
  const x0 = BAR_X0, x1 = BAR_X1;
  const pxM = (x1 - x0) / P.bar;
  const fx = x0 + P.a * pxM, fy = BAR_Y;
  let th = 0;            // rad, + = hand end down
  if (wd.tilt === 'tip') th = wd.tipSign * MAX_TIP * k;
  else if (wd.tilt === 'push') {
    const drop = (wd.o.hand / 100) * pxM * v.X;
    th = Math.atan2(drop, (P.bar - P.a) * pxM) * k;
  }
  const L = fx - x0, R = x1 - fx;
  return {
    x0, x1, fx, fy, th,
    lx: fx - Math.cos(th) * L, ly: fy - Math.sin(th) * L,
    hx: fx + Math.cos(th) * R, hy: fy + Math.sin(th) * R,
  };
}

// -- the state -> view model (pure: no DOM, no clock, no random) -------------------------

function worldOf(params) {
  const P = { ...CrowbarProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  P.bar = clamp(P.bar > 0 ? P.bar : CrowbarProblemScene.PARAMS.bar, 0.5, 3);
  P.a = clamp(P.a > 0 ? P.a : CrowbarProblemScene.PARAMS.a, 0.05, P.bar * 0.45);
  P.load = clamp(P.load > 0 ? P.load : CrowbarProblemScene.PARAMS.load, 50, 5000);
  P.rise = clamp(P.rise > 0 ? P.rise : CrowbarProblemScene.PARAMS.rise, 0.5, 10);
  return P;
}

const safeOutcome = (p) => { try { return CrowbarProblemScene.outcome(p); } catch { return null; } };

const N = (x) => `${fmt(x)} N`;
const J = (x) => `${fmt(x)} J`;
const CM = (x) => `${fmt(x)} cm`;
const M = (x) => `${fmt(x)} m`;

/** The whole view for one state: the solid world, the outlined one, the panel rows, the play time. */
function buildView(St) {
  const st = isObj(St) ? St : {};
  const P = worldOf(st.params);
  const truth = safeOutcome(P);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CrowbarProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const step = method ? CrowbarProblemScene.METHODS[method].step : null;
  const from = isObj(st.run) && isObj(st.run.from) ? st.run.from : undefined;
  const claim = method ? safeOutcome({ ...P, method, from }) : null;
  const dead = claim && typeof claim.dead === 'string' ? claim.dead : null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cm = cs && CrowbarProblemScene.METHODS[cs.method] ? cs.method : null;
  const cmClaim = cm ? safeOutcome({ ...P, method: cm }) : null;
  const Pc = !cm && cs && isObj(cs.params) ? worldOf({ ...P, ...cs.params }) : null;
  const cTruth = Pc ? safeOutcome(Pc) : null;
  const stage = method ? step : cm ? CrowbarProblemScene.METHODS[cm].step : upTo;

  const tiltOf = (o, Pw) => {
    if (stage === 's2') {
      const d = o.turnE - o.turnL;
      return Math.abs(d) > 1e-6 * Math.max(1, Pw.load) ? { tilt: 'tip', tipSign: d > 0 ? 1 : -1 } : { tilt: 'level', tipSign: 0 };
    }
    if (stage === 's3' || stage === 'end') return { tilt: 'push', tipSign: 0 };
    return { tilt: 'level', tipSign: 0 };
  };
  const world = (o, Pw, tone) => ({ o, P: Pw, tone, showE: stage === 's2' || stage === 's3' || stage === 'end', ...tiltOf(o, Pw) });

  let solid = world(truth, P, 'main');
  let outline = null;
  let solidHead = 'crowbar', outlineHead = '', solidWho = 'effort arm', outlineWho = 'really';
  const differs = (a, b, k) => a && b && fin(a[k]) && fin(b[k]) && Math.abs(a[k] - b[k]) > 1e-9;
  const keyOf = { s1: 'arm', s2: 'E', s3: 'hand' };

  if (method && dead) {
    solid = { ...world(truth, P, 'main'), showE: false, tilt: 'level' };
  } else if (method) {
    solid = world(claim, P, 'main');
    if (differs(claim, truth, keyOf[step])) {
      outline = world(truth, P, 'ghost');
      solidHead = 'yours'; outlineHead = 'really'; solidWho = 'your effort arm';
    }
  } else if (cm) {
    if (cmClaim && typeof cmClaim.dead === 'string') outline = { dead: cmClaim.dead };
    else {
      solid = world(cmClaim, P, 'cmp');
      outline = world(truth, P, 'ghost');
      solidHead = 'what if'; outlineHead = 'problem'; solidWho = 'what if'; outlineWho = 'problem';
    }
  } else if (Pc && cTruth) {
    solid = world(cTruth, Pc, 'cmp');
    outline = world(truth, P, 'ghost');
    solidHead = 'what if'; outlineHead = 'problem'; solidWho = 'what if'; outlineWho = 'problem';
  }

  // step 3 heights: one exaggeration for every drawn world, so the hand end drops at most about 90 px
  const drops = [solid, outline].filter((w) => w && !w.dead && w.o).map((w) => (w.o.hand / 100) * ((BAR_X1 - BAR_X0) / w.P.bar));
  const maxDrop = Math.max(1e-6, ...drops);
  const X = clamp(Math.floor(90 / maxDrop), 1, 4);

  // panel rows: [label, solid value, outline value]
  const so = solid.o, oo = outline && !outline.dead ? outline.o : null;
  const SP = solid.P, OP = outline && !outline.dead ? outline.P : null;
  const row = (label, fa, fb, live) => ({ label, a: so ? fa(so, SP) : '', b: oo ? fb(oo, OP) : '', live: !!live });
  let rows = [];
  if (dead) rows = [];
  else if (stage === 'start' || stage === 's1') {
    rows = [
      row('bar', (o, p) => M(p.bar), (o, p) => M(p.bar), true),
      row('load arm', (o, p) => M(p.a), (o, p) => M(p.a), true),
    ];
    if (method || cm || Pc) rows.push(row('effort arm', (o) => M(o.arm), (o) => M(o.arm)));
  } else if (stage === 's2') {
    rows = [
      row('effort arm', (o) => M(o.arm), (o) => M(o.arm), true),
      row('effort', (o) => N(o.E), (o) => N(o.E)),
      row('effort \u00d7 effort arm', (o) => fmt(o.turnE), (o) => fmt(o.turnE)),
      row('load \u00d7 load arm', (o) => fmt(o.turnL), (o) => fmt(o.turnL), true),
    ];
    if (!method && !cm && !Pc) rows = rows.filter((r) => r.label !== 'effort' && r.label !== 'effort \u00d7 effort arm');
  } else if (stage === 's3' || stage === 'end') {
    rows = [
      row('hand end moves down', (o) => CM(o.hand), (o) => CM(o.hand)),
      row('rock rises', (o) => CM(o.rockUp), (o) => CM(o.rockUp)),
      row('work in by the hand', (o) => J(o.Win), (o) => J(o.Win)),
      row('work done on the rock', (o) => J(o.Wout), (o) => J(o.Wout)),
    ];
    if (stage === 's3' && !method && !cm && !Pc) rows = [row('effort', (o) => N(o.E), (o) => N(o.E), true)];
  }
  if (!method && !cm && !Pc && (stage === 's3' || stage === 's2')) { solid.tilt = 'level'; if (stage === 's2') solid.showE = false; }

  const moving = !dead && (method || cm || Pc || stage === 'end');
  const T = moving ? T_PLAY : 0;
  const run = !!method;
  return { P, truth, upTo, stage, step, run, dead, solid, outline, solidHead, outlineHead, solidWho, outlineWho, rows, X, T };
}
