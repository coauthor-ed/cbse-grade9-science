import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, drawBackdrop, drawVignette, pill, chipSize,
  mix, alpha, darken, rr, font, clamp,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

// RampProblemScene - q-l07-p01, drum up a ramp (P-144 decision problem).
// A smooth ramp of length L rises to a platform of height h; a drum of mass m waits at its foot.
// The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
//   s1  the drum is lifted straight up beside the platform, as high as the method's work would raise it
//       (rise = work / weight); the true lift stops level with the platform
//   s2  the drum is held still half way up the ramp; the push arrow along the ramp is as long as the
//       method's effort, beside the weight arrow
//   s3  the push moves the drum up the ramp as far as the method's work takes it (energy gained = work);
//       the panel reads the push, the distance along the ramp, the work and the height gained
//   solid drum     the learner's chosen method, else the true world (gold); a what-if world is series 5
//   dashed drum    the true run, outlined, "really", when the method's claim differs; the given world
//                  under a what-if
// Ride structure adapted from simulations/L08/CrowbarProblemScene.js. No controls; never celebrates.

const T_PLAY = 2.2;            // s a step run plays (busy() ends well under 6 s)
const GY = 482;                // ground line
const FOOT_X = 54;             // the foot of the ramp
const RUN_MAX = 400;           // px, the longest ramp run drawn
const H_MAX = 170;             // px, the highest platform drawn
const TOP_LIMIT = 250;         // px, the highest a drum centre is drawn
const PLAT_W = 70;
const LIFT_GAP = 44;
const DR = 22;                 // drum radius, px
const PANEL_Y = 10;
const ROW_H = 36;
const SIZE = 19;
const STEPS = ['start', 's1', 's2', 's3', 'end'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => Math.round(x * 1e9) / 1e9;
const fmt = (x) => String(Math.round(x * 1000) / 1000);
const fin = (v) => Number.isFinite(v);

export class RampProblemScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  // Canvas text at least 12 px as shown (kit opt-in): on a 390 phone the 680-wide scene draws about 21 design px.
  static SHOWN_FONT_FLOOR = 12;
  static ARIA_LABEL = 'A smooth ramp seen from the side. It rises from the ground on the left to a flat platform on the right. A drum waits at the foot of the ramp. A panel at the top lists the readings for each step. In the first step the drum is lifted straight up beside the platform, as high as the chosen work would raise it. In the second step the drum is held still half way up the ramp, with an arrow along the ramp for the push and an arrow down for its weight. In the third step the push moves the drum up the ramp, as far as the chosen work takes it, and the panel shows the push, the distance along the ramp, the work and the height gained. When a method is wrong, a dashed drum marked really shows what truly happens. A what-if choice redraws the ramp and drum with the new numbers beside a dashed outline of the problem.';

  static METHODS = {
    pt: { step: 's1' }, mgh: { step: 's1' }, mgl: { step: 's1' },
    inv: { step: 's2' }, lever: { step: 's2' }, ma: { step: 's2' },
    eh: { step: 's3' }, el: { step: 's3' }, ropes: { step: 's3' },
  };

  static PARAMS = { m: 80, L: 4.8, h: 1.2, g: 10 };

  static UNITS = {
    g: 'N/kg', mg: 'N', W: 'J', hRise: 'm', MA: '', E: 'N', Wp: 'J', dRamp: 'm', hUp: 'm',
  };

  static LABELS = {
    g: 'pull of gravity on each kilogram', mg: 'weight of the drum', W: 'work needed to raise the drum',
    hRise: 'height that work raises the drum', MA: 'mechanical advantage', E: 'push along the ramp',
    Wp: 'work done by the push', dRamp: 'distance the drum moves along the ramp', hUp: 'height the drum rises',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys). pt, lever, ropes: { dead }.
   * from: { E } runs step 3 from the learner's push (ECF). m = mass (kg), L = ramp length (m), h = platform
   * height (m), g = 10 N/kg. mg = weight (N). W = work needed to raise the drum (J); hRise = W / mg, the height
   * that much work raises it. MA = the mechanical advantage the method uses; E = mg / MA, the push along the
   * ramp (N). Wp = work done by the push (J); the drum gains that energy, so it rises hUp = Wp / mg and moves
   * dRamp = hUp x L / h along the ramp. No key is ever null.
   */
  static outcome(params = {}) {
    const p = { ...RampProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`ramp outcome: param ${k} is not a number`);
      return v;
    };
    const m = n('m'), L = n('L'), h = n('h'), g = n('g');
    if (!(m > 0) || !(L > 0) || !(h > 0) || !(g > 0)) throw new Error('ramp outcome: m, L, h and g must be > 0');
    if (!(L > h)) throw new Error('ramp outcome: the ramp must be longer than the platform is high');
    if (method && !RampProblemScene.METHODS[method]) throw new Error(`ramp outcome: unknown method ${method}`);
    if (method === 'pt') return { dead: 'no-time' };
    if (method === 'lever') return { dead: 'no-arms' };
    if (method === 'ropes') return { dead: 'no-ropes' };
    const ecf = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Math.abs(Number(from[k])) : null);

    const mg = r9(m * g);
    // step 1: the work needed to raise the drum onto the platform
    let W = r9(mg * h);
    if (method === 'mgl') W = r9(mg * L);
    const hRise = r9(W / mg);
    // step 2: the push along the ramp
    let MA = r9(L / h);
    if (method === 'inv') MA = r9(h / L);
    let E = r9(mg / MA);
    if (ecf('E') != null) E = ecf('E');
    // step 3: the work done by the push, and how far that work takes the drum
    let Wp = r9(E * L);
    if (method === 'eh') Wp = r9(E * h);
    const hUp = r9(Wp / mg);
    const dRamp = r9((hUp * L) / h);
    return { g, mg, W, hRise, MA, E, Wp, hUp, dRamp };
  }

  constructor(container, config) {
    super(container, config);
    this._rpView = buildView(null);
    this._rpT = this._rpView.T;
    this._rpKey = null;
    this._rpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._rpView = v;
    const play = !!state?.play && !reducedMotion() && v.T > 0;
    this._rpT = play ? 0 : v.T;
    this._rpKey = stateKey(state || {});
    this._rpSent = false;
    if (!play) this._rpSettle();
    this.animateFor?.(play ? v.T * 1000 + 600 : 400);
  }

  busy() { return !!this._rpView && this._rpT < this._rpView.T; }

  heroPoint() {
    const v = this._rpView;
    if (!v) return null;
    const d = drumAt(v, v.solid, this._rpProgress());
    return { x: d.x, y: d.y - DR - 10 };
  }

  update(d) {
    if (!this._rpView || this._rpT >= this._rpView.T) return;
    this._rpT = Math.min(this._rpView.T, this._rpT + d);
    if (this._rpT >= this._rpView.T) this._rpSettle();
  }

  _rpSettle() {
    if (this._rpSent || this._rpKey == null) return;
    this._rpSent = true;
    emitState(this, this._rpKey);
  }

  _rpProgress() {
    const v = this._rpView;
    if (!v || !(v.T > 0)) return 1;
    const k = clamp(this._rpT / v.T, 0, 1);
    return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  }

  // -- drawing -------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._rpView;
    const k = this._rpProgress();
    const settled = this._rpT >= v.T;
    drawBackdrop(ctx, c, 'dots', { setting: 'field' });
    this._rpGround(ctx, c);
    const out = v.outline && !v.outline.dead ? v.outline : null;
    if (out && out.P !== v.solid.P) this._rpRamp(ctx, c, out, true);
    this._rpRamp(ctx, c, v.solid, false);
    if (!v.dead) this._rpDims(ctx, c, v.solid);
    if (out) this._rpDrum(ctx, c, v, out, k, true);
    this._rpDrum(ctx, c, v, v.solid, k, false);
    drawVignette(ctx, c, 0.55);
    if (!v.dead && settled) this._rpPills(ctx, c, v, k);
    this._rpPanel(ctx, c, v, settled);
    if (v.dead) this._rpDead(ctx, c, v.dead);
    else if (v.outline?.dead) pill(ctx, c, 'what if: a dead end', 340, 268, { bg: c.s5, size: SIZE, display: true });
  }

  _rpGround(ctx, c) {
    const grass = mix(c.setGround, c.s3, 0.3);
    ctx.save();
    ctx.fillStyle = grass;
    ctx.fillRect(0, GY, W, H - GY);
    ctx.fillStyle = darken(grass, 0.12);
    ctx.fillRect(0, GY, W, 4);
    ctx.restore();
  }

  // The ramp (a wedge) and the platform it leads to. outline: the given world under a what-if, dashed.
  _rpRamp(ctx, c, wd, outline) {
    const g = wd.g;
    ctx.save();
    ctx.lineJoin = 'round';
    const wedge = () => {
      ctx.beginPath();
      ctx.moveTo(g.fx, GY); ctx.lineTo(g.tx, g.ty); ctx.lineTo(g.tx, GY); ctx.closePath();
    };
    const plat = () => { ctx.beginPath(); ctx.rect(g.tx, g.ty, PLAT_W, GY - g.ty); };
    if (outline) {
      ctx.setLineDash([7, 5]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5;
      wedge(); ctx.stroke(); plat(); ctx.stroke();
      ctx.restore();
      return;
    }
    const cmp = wd.tone === 'cmp';
    const wood = cmp ? mix(c.s5, c.raised, 0.6) : mix(c.stroke, c.raised, 0.45);
    wedge(); ctx.fillStyle = wood; ctx.fill();
    ctx.strokeStyle = cmp ? c.s5 : mix(c.stroke, c.label, 0.3); ctx.lineWidth = 3; ctx.stroke();
    plat(); ctx.fillStyle = darken(wood, 0.18); ctx.fill(); ctx.stroke();
    // the smooth top face of the ramp
    ctx.beginPath(); ctx.moveTo(g.fx, GY); ctx.lineTo(g.tx, g.ty); ctx.lineTo(g.tx + PLAT_W, g.ty);
    ctx.strokeStyle = cmp ? c.s5 : c.label; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }

  // The given lengths, on the drawn world: L along the ramp face, h beside the platform.
  _rpDims(ctx, c, wd) {
    const g = wd.g, P = wd.P;
    const ink = wd.tone === 'cmp' ? c.s5ink : c.label;
    ctx.save();
    ctx.font = font(c, 800, 18, true); ctx.fillStyle = ink; ctx.textBaseline = 'middle';
    // L: under the ramp face, along it
    const mx = (g.fx + g.tx) / 2, my = (GY + g.ty) / 2;
    ctx.translate(mx + g.sin * 16, my + g.cos * 16);
    ctx.rotate(-g.ang);
    ctx.textAlign = 'center';
    ctx.fillText(`L = ${fmt(P.L)} m`, 0, 0);
    ctx.restore();
    // h: a bracket on the platform's right face
    ctx.save();
    const bx = g.tx + PLAT_W + 10;
    ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, g.ty); ctx.lineTo(bx, GY); ctx.moveTo(bx - 6, g.ty); ctx.lineTo(bx + 6, g.ty);
    ctx.moveTo(bx - 6, GY); ctx.lineTo(bx + 6, GY); ctx.stroke();
    ctx.font = font(c, 800, 18, true); ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    ctx.fillText(`h = ${fmt(P.h)} m`, g.tx + PLAT_W - 8, g.ty + Math.min(28, (GY - g.ty) / 2));
    ctx.restore();
  }

  _rpDrum(ctx, c, v, wd, k, ghost) {
    const d = drumAt(v, wd, k);
    const g = wd.g;
    // the lift rope and guide in step 1
    if (wd.mode === 'lift') {
      ctx.save();
      ctx.setLineDash([5, 6]); ctx.strokeStyle = alpha(c.label, ghost ? 0.5 : 0.7); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.x, TOP_LIMIT - DR - 12); ctx.lineTo(d.x, d.y - DR); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    if (ghost) {
      ctx.beginPath(); ctx.arc(d.x, d.y, DR, 0, Math.PI * 2);
      ctx.fillStyle = alpha(c.label, 0.16); ctx.fill();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke();
    } else {
      const body = wd.tone === 'cmp' ? c.s5 : c.gold;
      ctx.beginPath(); ctx.arc(d.x, d.y, DR, 0, Math.PI * 2);
      ctx.fillStyle = body; ctx.fill();
      ctx.strokeStyle = darken(body, 0.35); ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(d.x, d.y, DR * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = darken(body, 0.25); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fillStyle = darken(body, 0.4); ctx.fill();
    }
    ctx.restore();
    // capped lift: the drum would go higher than drawn
    if (d.capped) {
      ctx.save();
      ctx.strokeStyle = ghost ? c.label : c.gold; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 4; ctx.lineCap = 'round';
      const y0 = d.y - DR - 6;
      ctx.beginPath(); ctx.moveTo(d.x, y0); ctx.lineTo(d.x, y0 - 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(d.x, y0 - 30); ctx.lineTo(d.x - 8, y0 - 16); ctx.lineTo(d.x + 8, y0 - 16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // the arrows of step 2 (held still) and step 3 (the push behind the drum)
    if (wd.showE) {
      const len = clamp(wd.o.E * v.pxN, 16, 190);
      const off = ghost ? 46 : 0;
      const nx = -g.sin * off, ny = -g.cos * off;
      const hx = d.x - g.cos * (DR + 4) + nx, hy = d.y + g.sin * (DR + 4) + ny;
      const tx = hx - g.cos * len, ty = hy + g.sin * len;
      arrow(ctx, tx, ty, hx, hy, ghost ? c.label : wd.tone === 'cmp' ? c.s5 : darken(c.gold, 0.2), ghost);
      wd._push = { x: (tx + hx) / 2 + nx * 0.2, y: (ty + hy) / 2, capped: wd.o.E * v.pxN > 190 };
    }
    if (wd.showWeight && !ghost) {
      const len = wd.o.mg * v.pxN;
      arrow(ctx, d.x, d.y, d.x, d.y + len, wd.tone === 'cmp' ? c.s5ink : c.s1, false);
      wd._weight = { x: d.x, y: d.y + len };
    }
    wd._drum = d;
  }

  // Pills: the reading for each drawn drum, once settled.
  _rpPills(ctx, c, v) {
    const put = (text, x, y, bg) => {
      const { w } = chipSize(ctx, c, text, SIZE, true);
      pill(ctx, c, text, clamp(x, w / 2 + 8, W - w / 2 - 8), y, { bg, size: SIZE, display: true });
    };
    const s = v.solid, o = v.outline && !v.outline.dead ? v.outline : null;
    const sBg = s.tone === 'cmp' ? c.s5 : c.gold;
    if (v.stage === 's1' && s.mode === 'lift') {
      put(`${s.who}: up ${fmt(s.o.hRise)} m`, s._drum.x - 60, Math.max(TOP_LIMIT - 40, s._drum.y - DR - 50), sBg);
      if (o) put(`${o.who}: up ${fmt(o.o.hRise)} m`, o._drum.x - 74, o._drum.y, c.label);
    } else if (v.stage === 's2' && s.showE) {
      if (s._push) put(`${s.who}: ${fmt(s.o.E)} N`, s._push.x - 20, s._push.y + 34, sBg);
      if (o && o._push) put(`${o.who}: ${fmt(o.o.E)} N`, o._push.x - 30, o._push.y - 30, c.label);
      if (s._weight) put(`weight ${fmt(s.o.mg)} N`, s._weight.x + 70, s._weight.y - 10, c.s1);
    } else if (v.stage === 's3' && v.run) {
      put(`${s.who}: up ${fmt(s.o.hUp)} m`, s._drum.x - 10, s._drum.y - DR - 34, sBg);
      if (o) put(`${o.who}: up ${fmt(o.o.hUp)} m`, o._drum.x - 40, o._drum.y - DR - 34, c.label);
    }
  }

  _rpPanel(ctx, c, v, settled) {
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
    const colA = two ? x + w - 176 : x + w - 18, colB = x + w - 18;
    const solidInk = v.solid.tone === 'cmp' ? c.s5ink : c.label;
    ctx.font = font(c, 800, 18, true);
    ctx.textAlign = 'right';
    ctx.fillStyle = solidInk; ctx.fillText(v.solidHead, colA, y + 22);
    if (two) { ctx.fillStyle = c.labelMuted; ctx.fillText(v.outlineHead, colB, y + 22); }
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
  _rpDead(ctx, c, dead) {
    const x = 340, y = 250, r = 32;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = mix(c.label, c.bgSurface, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c.raised; ctx.fill();
    ctx.font = font(c, 800, 30, true); ctx.fillStyle = c.warning; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 2);
    ctx.restore();
    const text = dead === 'no-time' ? 'power and time: not given'
      : dead === 'no-arms' ? 'fulcrum and arms: none on a ramp' : 'ropes: none on a ramp';
    pill(ctx, c, text, x, y + 58, { bg: c.label, size: SIZE, display: true });
  }
}

function arrow(ctx, x0, y0, x1, y1, color, dashed) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * 10, y1 - Math.sin(a) * 10); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a) * 16 - Math.sin(a) * 8, y1 - Math.sin(a) * 16 + Math.cos(a) * 8);
  ctx.lineTo(x1 - Math.cos(a) * 16 + Math.sin(a) * 8, y1 - Math.sin(a) * 16 - Math.cos(a) * 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// -- geometry (pure) -------------------------------------------------------------------

function geomOf(P, sc) {
  const sin = P.h / P.L;
  const run = Math.sqrt(P.L * P.L - P.h * P.h);
  const cos = run / P.L;
  const tx = FOOT_X + run * sc, ty = GY - P.h * sc;
  return { sc, sin, cos, ang: Math.asin(sin), fx: FOOT_X, tx, ty, liftX: tx + PLAT_W + LIFT_GAP + DR };
}

/** Where a world's drum sits at progress k (0..1 of the step's run). */
function drumAt(v, wd, k) {
  const g = wd.g;
  if (wd.mode === 'lift') {
    const want = GY - DR - wd.o.hRise * g.sc * k;
    const y = Math.max(TOP_LIMIT, want);
    return { x: g.liftX, y, capped: want < TOP_LIMIT - 0.5 };
  }
  const u = clamp(wd.u0 + (wd.u1 - wd.u0) * k, 0, wd.P.L);
  const bx = g.fx + u * g.cos * g.sc, by = GY - u * g.sin * g.sc;
  return { x: bx - g.sin * DR, y: by - g.cos * DR, capped: false };
}

// -- the state -> view model (pure: no DOM, no clock, no random) -------------------------

function worldOf(params) {
  const P = { ...RampProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  P.m = clamp(P.m > 0 ? P.m : RampProblemScene.PARAMS.m, 5, 2000);
  P.h = clamp(P.h > 0 ? P.h : RampProblemScene.PARAMS.h, 0.1, 10);
  P.L = clamp(P.L > P.h ? P.L : Math.max(RampProblemScene.PARAMS.L, P.h * 2), P.h * 1.05, 40);
  P.g = 10;
  return P;
}

const safeOutcome = (p) => { try { return RampProblemScene.outcome(p); } catch { return null; } };

const N = (x) => `${fmt(x)} N`;
const J = (x) => `${fmt(x)} J`;
const M = (x) => `${fmt(x)} m`;

/** The whole view for one state: the solid world, the outlined one, the panel rows, the play time. */
function buildView(St) {
  const st = isObj(St) ? St : {};
  const P = worldOf(st.params);
  const truth = safeOutcome(P);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && RampProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const step = method ? RampProblemScene.METHODS[method].step : null;
  const from = isObj(st.run) && isObj(st.run.from) ? st.run.from : undefined;
  const claim = method ? safeOutcome({ ...P, method, from }) : null;
  const dead = claim && typeof claim.dead === 'string' ? claim.dead : null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cm = cs && RampProblemScene.METHODS[cs.method] ? cs.method : null;
  const cmClaim = cm ? safeOutcome({ ...P, method: cm }) : null;
  const Pc = !cm && cs && isObj(cs.params) ? worldOf({ ...P, ...cs.params }) : null;
  const cTruth = Pc ? safeOutcome(Pc) : null;
  const stage = method ? step : cm ? RampProblemScene.METHODS[cm].step : upTo;
  const active = !!(method || cm || (Pc && cTruth));

  // where each world's drum is, by stage; 'idle' frames show only what earlier steps solved
  const place = (o, Pw) => {
    const base = { mode: 'ramp', u0: 0, u1: 0, showE: false, showWeight: false };
    if (stage === 's1') return active ? { ...base, mode: 'lift' } : base;
    if (stage === 's2') return { ...base, u0: Pw.L / 2, u1: Pw.L / 2, showE: active, showWeight: active };
    if (stage === 's3') return active ? { ...base, u1: o.dRamp, showE: true } : { ...base, showE: true };
    if (stage === 'end') return { ...base, u0: active ? 0 : Pw.L, u1: Pw.L, showE: true };
    return base;
  };
  const world = (o, Pw, tone, who) => ({ o, P: Pw, tone, who, ...place(o, Pw) });

  let solid = world(truth, P, 'main', 'drum');
  let outline = null;
  let solidHead = 'drum', outlineHead = '';
  const differs = (a, b, k) => a && b && fin(a[k]) && fin(b[k]) && Math.abs(a[k] - b[k]) > 1e-9;
  const keyOf = { s1: 'W', s2: 'E', s3: 'Wp' };

  if (method && dead) {
    solid = { ...world(truth, P, 'main', 'drum'), mode: 'ramp', u0: 0, u1: 0, showE: false, showWeight: false };
  } else if (method) {
    solid = world(claim, P, 'main', 'drum');
    if (differs(claim, truth, keyOf[step])) {
      outline = world(truth, P, 'ghost', 'really');
      solid.who = 'yours'; solidHead = 'yours'; outlineHead = 'really';
    }
  } else if (cm) {
    if (cmClaim && typeof cmClaim.dead === 'string') outline = { dead: cmClaim.dead };
    else {
      solid = world(cmClaim, P, 'cmp', 'what if');
      outline = world(truth, P, 'ghost', 'problem');
      solidHead = 'what if'; outlineHead = 'problem';
    }
  } else if (Pc && cTruth) {
    solid = world(cTruth, Pc, 'cmp', 'what if');
    outline = world(truth, P, 'ghost', 'problem');
    solidHead = 'what if'; outlineHead = 'problem';
  }

  // one length scale and one force scale for every drawn world
  const ws = [solid, outline].filter((w) => w && !w.dead && w.o);
  const sc = Math.min(...ws.map((w) => Math.min(RUN_MAX / Math.sqrt(w.P.L * w.P.L - w.P.h * w.P.h), H_MAX / w.P.h)));
  for (const w of ws) w.g = geomOf(w.P, sc);
  if (!solid.g) solid.g = geomOf(P, sc);
  const pxN = 80 / Math.max(...ws.map((w) => w.o.mg), 1);

  // panel rows: [label, solid value, outline value]
  const so = solid.o, oo = outline && !outline.dead ? outline.o : null;
  const SP = solid.P, OP = outline && !outline.dead ? outline.P : null;
  const row = (label, fa, live) => ({ label, a: so ? fa(so, SP) : '', b: oo ? fa(oo, OP) : '', live: !!live });
  let rows = [];
  if (dead) rows = [];
  else if (stage === 'start' || (stage === 's1' && !active)) {
    rows = [
      row('mass of the drum', (o, p) => `${fmt(p.m)} kg`, true),
      row('ramp length', (o, p) => M(p.L), true),
      row('platform height', (o, p) => M(p.h), true),
    ];
  } else if (stage === 's1') {
    rows = [
      row('weight', (o) => N(o.mg), true),
      row('work', (o) => J(o.W)),
      row('height that work lifts it', (o) => M(o.hRise)),
    ];
  } else if (stage === 's2') {
    rows = active ? [
      row('weight', (o) => N(o.mg), true),
      row('mechanical advantage', (o) => fmt(o.MA)),
      row('push along the ramp', (o) => N(o.E)),
    ] : [
      row('weight', (o) => N(o.mg), true),
      row('work to raise it', (o) => J(o.W), true),
    ];
  } else if (stage === 's3') {
    rows = active ? [
      row('push along the ramp', (o) => N(o.E), true),
      row('work done by the push', (o) => J(o.Wp)),
      row('distance up the ramp', (o) => M(o.dRamp)),
      row('height it rises', (o) => M(o.hUp)),
    ] : [
      row('push along the ramp', (o) => N(o.E), true),
    ];
  } else if (stage === 'end') {
    rows = [
      row('work to raise it', (o) => J(o.W)),
      row('push along the ramp', (o) => N(o.E)),
      row('work done by the push', (o) => J(o.Wp)),
    ];
  }
  const T = !dead && (active || stage === 'end') ? T_PLAY : 0;
  return { P, truth, upTo, stage, step, run: !!method, dead, solid, outline, solidHead, outlineHead, rows, pxN, T };
}
