import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, drawBackdrop, drawFloor, drawShadow, drawVignette, pill, chipSize,
  mix, alpha, lighten, darken, rr, font, clamp, inOutSine,
} from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureFor, walkPhase } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

// PorterWorkProblemScene - q-l01-p01, the porter's work (P-144 decision problem, lesson 01).
// A railway porter lifts a bag from the platform floor onto his head (step 1), walks along the
// level platform with it (step 2), and lowers it onto a stall table (step 3). The decision-problem@1
// plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
//   the figure and bag  the job up to the current step; a run plays that step's piece of the job
//   force arrow         the learner's method's force (gold when a method is shown); the true force
//                       outlined beside it ("really") when the method's claim differs
//   ledger (top right)  the work on the bag for each piece of the job: yours / really, or
//                       problem / what if (series 5) when a what-if world is open
// Heights use one scale (the ruler on the left), the walk another (the metre ticks under the floor).
// Shape copied from simulations/L03/BrakeTestScene.js. No controls in the canvas; never celebrates.

const FLOOR_Y = 432;           // the platform floor line
const PXM = 112;               // px per metre of height
const WALK_PX = 3;             // px per metre of walk (a different scale: see the ticks)
const XS = 152;                // px where the porter starts
const TABLE_DX = 84;           // the table centre sits this far in front of where he stops
const TABLE_W = 92;
const RULER_X = 58;
const LEDGER = { x: 388, y: 8, w: 280 };
const SIZE = 21;
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const DONE = { start: 0, s1: 0, s2: 1, s3: 2, end: 3 };   // pieces of the job already solved at each place

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => Number.isFinite(v);
// up to 2 decimals, as the plugin fills {{}} slots: the scene's readings match the working's numbers
const fmt2 = (x) => String(Math.round(x * 100) / 100);
const r6 = (x) => Math.round(x * 1e6) / 1e6;

const STEP_OF = { mgh: 0, mass: 0, power: 0, carryd: 1, zero: 1, push: 1, plus: 2, ke: 2, minus: 2 };
const DEAD_TEXT = {
  'no-power': 'power and time: not given',
  'no-push': 'forward push: not given',
  'no-speed': 'speed of the bag: not given',
};

export class PorterWorkProblemScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  // Canvas text at least 13 px as shown: on a 390 phone the 680-wide scene draws about 25 design px (kit opt-in).
  static SHOWN_FONT_FLOOR = 13;
  static ARIA_LABEL = 'A railway platform seen from the side. A porter stands beside a bag on the floor; further along stands a stall table. A ruler on the left marks heights in metres, and ticks under the floor mark the walk in metres. Each step plays one piece of the job: lifting the bag onto his head, walking along the level platform, and lowering the bag onto the table. An arrow from the bag shows the porter\'s force on it, and a dashed arrow shows how the bag moves. A panel at the top right lists the work done on the bag for each piece of the job. When a method is tried, the panel and a gold arrow follow that method; if it is wrong, an outlined arrow and a column marked really show what truly happens. A what-if choice redraws the job with its new numbers, ringed, beside a dashed outline of the problem.';

  static METHODS = {
    mass: { step: 's1' }, mgh: { step: 's1' }, power: { step: 's1' },
    carryd: { step: 's2' }, zero: { step: 's2' }, push: { step: 's2' },
    plus: { step: 's3' }, ke: { step: 's3' }, minus: { step: 's3' },
  };

  static PARAMS = { m: 20, h1: 1.5, d: 40, ht: 1.0, g: 10 };

  static UNITS = { F: 'N', W1: 'J', sUp: 'm', W2: 'J', drop: 'm', W3: 'J', total: 'J' };

  static LABELS = {
    F: 'force that holds the bag up', W1: 'work while lifting', sUp: 'movement along the force on the walk',
    W2: 'work on the walk', drop: 'distance lowered', W3: 'work while lowering', total: 'total work on the bag',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys). power, push, ke: { dead }.
   * from: { W1 } or { W2 } puts the learner's earlier answer into the later parts (ECF).
   * Flags noWalk (d = 0) and onFloor (table top at the floor) are true or null, never false.
   * Zero is a value here: W2 = 0 J and a total of 0 J are answers, not "no value".
   */
  static outcome(params = {}) {
    const p = { ...PorterWorkProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`porter outcome: param ${k} is not a number`);
      return v;
    };
    const m = n('m'), h1 = n('h1'), d = n('d'), ht = n('ht'), g = n('g');
    if (!(m > 0) || !(g > 0) || !(h1 > 0)) throw new Error('porter outcome: m, g and h1 must be > 0');
    if (d < 0 || ht < 0 || ht > h1) throw new Error('porter outcome: need d >= 0 and 0 <= ht <= h1');
    if (method && !PorterWorkProblemScene.METHODS[method]) throw new Error(`porter outcome: unknown method ${method}`);
    if (method === 'power') return { dead: 'no-power' };
    if (method === 'push') return { dead: 'no-push' };
    if (method === 'ke') return { dead: 'no-speed' };
    const ecf = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    let F = r6(m * g);                 // the steady upward force: the bag's weight
    const sUp = 0;                     // on the level walk the bag moves neither up nor down
    let W1 = r6(F * h1);
    let W2 = r6(F * sUp);
    const drop = r6(h1 - ht);
    let W3 = r6(-F * drop);            // force up, bag moves down: negative work
    const Fw = F;
    if (method === 'mass') { F = m; W1 = r6(m * h1); }          // the mass taken as the force
    if (method === 'carryd') W2 = r6(Fw * d);                    // the weight taken over the walk
    if (method === 'plus') W3 = r6(Fw * drop);                   // the lowering counted like the lift
    const fW1 = ecf('W1'), fW2 = ecf('W2');
    if (fW1 != null) W1 = fW1;
    if (fW2 != null) W2 = fW2;
    const total = r6(W1 + W2 + W3);
    return {
      F, weight: Fw, W1, sUp, W2, drop, W3, total,
      noWalk: d === 0 ? true : null, onFloor: ht === 0 ? true : null,
    };
  }

  constructor(container, config) {
    super(container, config);
    this._pwCancels = [];
    this._pwView = buildView(null);
    this._pwT = this._pwView.T;
    this._pwKey = null;
    this._pwSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    for (const cancel of this._pwCancels) { try { cancel(); } catch { /* already gone */ } }
    this._pwCancels = [];
    const v = buildView(state);
    this._pwView = v;
    const play = !!state?.play && !reducedMotion() && v.T > 0;
    this._pwT = play ? 0 : v.T;
    this._pwKey = stateKey(state || {});
    this._pwSent = false;
    if (!play) this._pwSettle();
    this.animateFor?.(play ? v.T * 1000 + 600 : 400);
  }

  busy() { return !!this._pwView && this._pwT < this._pwView.T; }

  /** The bag's centre in scene units, for the plugin's celebrate(x, y). */
  heroPoint() {
    const v = this._pwView;
    if (!v) return null;
    const at = jobAt(v.D, this._pwJ());
    return { x: at.bagCx, y: FLOOR_Y - at.bagBot * PXM - bagSize(v.D.m).h / 2 };
  }

  update(d) {
    if (!this._pwView || this._pwT >= this._pwView.T) return;
    this._pwT = Math.min(this._pwView.T, this._pwT + d);
    if (this._pwT >= this._pwView.T) this._pwSettle();
  }

  _pwSettle() {
    if (this._pwSent || this._pwKey == null) return;
    this._pwSent = true;
    emitState(this, this._pwKey);
  }

  /** Job progress now: 0 at the start, 1 bag on the head, 2 at the stall, 3 bag on the table. */
  _pwJ() {
    const v = this._pwView;
    if (!(v.T > 0)) return v.J1;
    const f = clamp(this._pwT / v.T, 0, 1);
    return v.J0 + (v.J1 - v.J0) * f;
  }

  // -- drawing -------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._pwView;
    const J = this._pwJ();
    const settled = this._pwT >= v.T;
    // chip size: this._pwFs, or the shown-size floor on a narrow canvas (so chip boxes fit the raised text)
    this._pwFs = Math.max(SIZE, Number(this._shownFloor?.px) || 0);
    this._pwLB = ledgerBox(ctx, c, v, this._pwFs);
    drawBackdrop(ctx, c, 'plain');
    this._pwPlatform(ctx, c);
    drawFloor(ctx, c, FLOOR_Y, { seams: true });
    this._pwRulers(ctx, c, v);
    if (v.cmp) this._pwOutline(ctx, c, v, J);
    this._pwTable(ctx, c, v.D, v.cmp ? 'cmp' : 'main');
    const at = jobAt(v.D, J);
    this._pwPorter(ctx, c, v, at, J);
    drawVignette(ctx, c, 0.45);
    this._pwMoves(ctx, c, v, at, J);
    if (v.cmp) this._pwOutlinePill(ctx, c, v);
    this._pwForces(ctx, c, v, at, J, settled);
    if (v.dead) this._pwDead(ctx, c, v, at);
    this._pwLedger(ctx, c, v, J, settled);
  }

  // The back of the platform: a wall with a skirting line and one pillar.
  _pwPlatform(ctx, c) {
    const wall = mix(c.bgSurface, c.s4, 0.12);
    ctx.save();
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, FLOOR_Y);
    ctx.fillStyle = alpha(lighten(wall, 0.4), 0.5);
    ctx.fillRect(0, 0, W, 54);
    ctx.fillStyle = darken(wall, 0.16);
    ctx.fillRect(0, FLOOR_Y - 14, W, 14);
    // a pillar near the right edge
    const px = 612;
    ctx.fillStyle = mix(wall, c.label, 0.12);
    ctx.fillRect(px, 206, 30, FLOOR_Y - 220);
    ctx.fillStyle = alpha(lighten(wall, 0.5), 0.7);
    ctx.fillRect(px, 206, 5, FLOOR_Y - 220);
    ctx.restore();
  }

  _pwRulers(ctx, c, v) {
    ctx.save();
    // heights: 0 to 2 m, one tick every 0.5 m
    const top = FLOOR_Y - 2 * PXM;
    ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(RULER_X, FLOOR_Y); ctx.lineTo(RULER_X, top); ctx.stroke();
    ctx.font = font(c, 700, 19, true); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i += 1) {
      const y = FLOOR_Y - i * 0.5 * PXM;
      ctx.beginPath(); ctx.moveTo(RULER_X, y); ctx.lineTo(RULER_X + (i % 2 ? 7 : 12), y); ctx.stroke();
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(i === 4 ? '2 m' : fmt2(i * 0.5), RULER_X - 6, y);
    }
    // the walk: one tick every 10 m from where he starts, numbers at 0 and at the stall
    const dMax = Math.max(v.D.d, v.cmp ? v.P.d : 0, 10);
    const ty = FLOOR_Y + 22;
    ctx.strokeStyle = alpha(c.label, 0.8); ctx.lineWidth = 2;
    for (let mtr = 0; mtr <= dMax + 1e-9; mtr += 10) {
      const x = XS + mtr * WALK_PX;
      ctx.beginPath(); ctx.moveTo(x, ty - 6); ctx.lineTo(x, ty + 6); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(XS, ty); ctx.lineTo(XS + dMax * WALK_PX, ty); ctx.stroke();
    ctx.restore();
  }

  // The given world, dashed, under an open what-if: its table and where its bag would be.
  _pwOutline(ctx, c, v, J) {
    const P = v.P;
    const tx = tableX(P), top = FLOOR_Y - P.ht * PXM;
    ctx.save();
    ctx.setLineDash([6, 5]); ctx.strokeStyle = alpha(c.label, 0.7); ctx.lineWidth = 2.5;
    ctx.strokeRect(tx - TABLE_W / 2, top, TABLE_W, Math.max(6, FLOOR_Y - top));
    const at = jobAt(P, J);
    const b = bagSize(P.m);
    const y1 = FLOOR_Y - at.bagBot * PXM;
    rr(ctx, at.bagCx - b.w / 2, y1 - b.h, b.w, b.h, 10); ctx.stroke();
    ctx.restore();
  }

  // Its name pill, drawn after the porter so he never hides it.
  _pwOutlinePill(ctx, c, v) {
    const P = v.P;
    const tx = tableX(P), top = FLOOR_Y - P.ht * PXM;
    // When the what-if table is as tall as the problem's, its bag sits where the pill would go:
    // put the pill inside the dashed table outline instead, so the what-if bag and its mass stay visible.
    const ph = chipSize(ctx, c, 'problem', this._pwFs, true).h;
    const inside = v.D && v.D.ht >= P.ht - 1e-9 && FLOOR_Y - top >= ph + 8;
    const cy = inside ? (top + FLOOR_Y) / 2 : Math.min(top - 18, FLOOR_Y - 40);
    pill(ctx, c, 'problem', tx, cy, { bg: c.raised, ink: c.label, size: this._pwFs, display: true });
  }

  _pwTable(ctx, c, D, kind) {
    const tx = tableX(D), top = FLOOR_Y - D.ht * PXM;
    const wood = mix(c.gold, c.flame, 0.35);
    ctx.save();
    if (D.ht <= 0.01) {
      // the table top at the floor: a flat mat
      rr(ctx, tx - TABLE_W / 2, FLOOR_Y - 8, TABLE_W, 8, 3); ctx.fillStyle = darken(wood, 0.1); ctx.fill();
    } else {
      ctx.fillStyle = darken(wood, 0.25);
      for (const dx of [-TABLE_W / 2 + 8, TABLE_W / 2 - 14]) ctx.fillRect(tx + dx, top + 8, 6, FLOOR_Y - top - 8);
      rr(ctx, tx - TABLE_W / 2, top, TABLE_W, 10, 3); ctx.fillStyle = wood; ctx.fill();
      ctx.fillStyle = alpha(lighten(wood, 0.4), 0.8); ctx.fillRect(tx - TABLE_W / 2 + 3, top + 1.5, TABLE_W - 6, 2);
    }
    if (kind === 'cmp') {
      ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5;
      rr(ctx, tx - TABLE_W / 2 - 6, top - 6, TABLE_W + 12, Math.max(18, FLOOR_Y - top + 6), 10); ctx.stroke();
    }
    ctx.restore();
  }

  _pwPorter(ctx, c, v, at, J) {
    const D = v.D;
    const b = bagSize(D.m);
    const by1 = FLOOR_Y - at.bagBot * PXM, by0 = by1 - b.h;
    const holding = J > 0.001 && (J < 2.999 || v.holdEnd);
    const walking = J > 1.001 && J < 1.999;
    const high = at.bagBot * PXM > D.h1 * PXM * 0.62;
    const hands = holding
      ? [{ x: at.bagCx - b.w / 2 + 6, y: by0 + b.h * (high ? 0.62 : 0.5) }, { x: at.bagCx + b.w / 2 - 6, y: by0 + b.h * (high ? 0.55 : 0.42) }]
      : null;
    let pose = 'stand';
    if (walking) pose = { name: 'walk', phase: walkPhase((at.px - XS) * 4, D.h1 * PXM, 'walk') };
    else if (holding) pose = high ? 'reach-up' : 'carry';
    drawShadow(ctx, c, at.px, FLOOR_Y + 2, 40, 8);
    const spec = figureFor(this, {
      role: 'worker', x: at.px, y: FLOOR_Y, height: D.h1 * PXM, facing: 1, pose, hands,
      look: { hairStyle: 'short', top: c.s8 },
    });
    drawFigure(ctx, c, spec, { ...spec.look, t: this.clock }, { between: () => this._pwBag(ctx, c, at.bagCx, by0, b, D.m, v.cmp) });
  }

  _pwBag(ctx, c, cx, y0, b, m, ringed) {
    const jute = mix(c.gold, c.bgSurface, 0.25);
    ctx.save();
    rr(ctx, cx - b.w / 2, y0, b.w, b.h, 10); ctx.fillStyle = jute; ctx.fill();
    ctx.strokeStyle = darken(jute, 0.32); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = alpha(darken(jute, 0.3), 0.6); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - b.w / 2 + 8, y0 + 8); ctx.lineTo(cx + b.w / 2 - 8, y0 + 8); ctx.stroke();
    ctx.font = font(c, 800, 18, true); ctx.fillStyle = darken(jute, 0.6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${fmt2(m)} kg`, cx, y0 + b.h / 2 + 3);
    if (ringed) {
      ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5;
      rr(ctx, cx - b.w / 2 - 6, y0 - 6, b.w + 12, b.h + 12, 14); ctx.stroke();
    }
    ctx.restore();
  }

  // How the bag moves in the piece of the job being shown: a dashed arrow and its distance.
  _pwMoves(ctx, c, v, at, J) {
    const D = v.D;
    const seg = v.seg;
    if (seg == null) return;
    const col = v.cmp ? c.s5 : c.s2;
    const ink = v.cmp ? c.s5ink : c.label;
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const head = (x, y, dx, dy) => {
      const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * 13 - uy * 7, y - uy * 13 + ux * 7); ctx.lineTo(x - ux * 13 + uy * 7, y - uy * 13 - ux * 7); ctx.closePath(); ctx.fill();
    };
    if (seg === 0) {
      // in front of the porter, right of the bag on his head, so its pill never covers the bag's label
      const x = XS + 66, y0 = FLOOR_Y, y1 = FLOOR_Y - at.bagBot * PXM;
      if (y0 - y1 > 14) {
        ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(x, y0 - 2); ctx.lineTo(x, y1 + 12); ctx.stroke(); head(x, y1, 0, -1);
      }
      ctx.restore();
      if (J >= 0.999) pill(ctx, c, `${fmt2(D.h1)} m up`, x + 12, y1 + 8, { bg: c.raised, ink, size: this._pwFs, display: true, align: 'left' });
      return;
    }
    if (seg === 1) {
      const y = FLOOR_Y + 42, x1 = at.px;
      if (x1 - XS > 16) {
        ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(XS, y); ctx.lineTo(x1 - 12, y); ctx.stroke(); head(x1, y, 1, 0);
      }
      ctx.restore();
      if (J >= 1.999) pill(ctx, c, `walk ${fmt2(D.d)} m, level`, clamp((XS + x1) / 2, 120, W - 120), y + 24, { bg: c.raised, ink, size: this._pwFs, display: true });
      return;
    }
    const x = tableX(D) + TABLE_W / 2 + 18;
    const y0 = FLOOR_Y - D.h1 * PXM, y1 = FLOOR_Y - at.bagBot * PXM;
    if (y1 - y0 > 14) {
      ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1 - 12); ctx.stroke(); head(x, y1, 0, 1);
    }
    ctx.strokeStyle = alpha(c.label, 0.5); ctx.lineWidth = 2; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(x - 12, y0); ctx.lineTo(x + 12, y0); ctx.stroke();
    ctx.restore();
    if (J >= 2.999) {
      const text = `${fmt2(D.h1 - D.ht)} m down`;
      const { w } = chipSize(ctx, c, text, this._pwFs, true);
      pill(ctx, c, text, Math.min(W - w / 2 - 8, x + w / 2 - 10), y1 + 26, { bg: c.raised, ink, size: this._pwFs, display: true });
    }
  }

  // The porter's force on the bag: the method's (gold) and, when it differs, the true one outlined.
  _pwForces(ctx, c, v, at, J, settled) {
    const holding = J > 0.001 && (J < 2.999 || v.holdEnd);
    if (!holding || v.dead) return;
    const b = bagSize(v.D.m);
    const topY = FLOOR_Y - at.bagBot * PXM - b.h;
    const len = (F) => clamp(F * 0.36, 10, 118);
    const arrow = (x, y, dir, L, col, dashed) => {
      const dx = dir === 'fwd' ? 1 : 0, dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const x2 = x + dx * L, y2 = y + dy * L;
      ctx.save();
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2 - dx * 12, y2 - dy * 12); ctx.stroke();
      ctx.setLineDash([]);
      if (dashed) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - dx * 15 - dy * 8, y2 - dy * 15 + dx * 8); ctx.lineTo(x2 - dx * 15 + dy * 8, y2 - dy * 15 - dx * 8); ctx.closePath(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - dx * 15 - dy * 8, y2 - dy * 15 + dx * 8); ctx.lineTo(x2 - dx * 15 + dy * 8, y2 - dy * 15 - dx * 8); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      return { x2, y2 };
    };
    const LB = this._pwLB;
    // Place a pill centred at (x, y) inside the frame and clear of the ledger in the top right:
    // first slide it left of the ledger, and only if that does not fit move it below the ledger.
    const put = (text, x, y, bg, ink) => {
      const { w, h } = chipSize(ctx, c, text, this._pwFs, true);
      let cx = clamp(x, w / 2 + 8, W - w / 2 - 8), cy = clamp(y, h / 2 + 6, H - h / 2 - 6);
      if (cx + w / 2 > LB.x - 6 && cy - h / 2 < LB.y + LB.h + 6) {
        const lx = LB.x - 6 - w / 2, dy = LB.y + LB.h + 8 + h / 2;
        // a small overlap at the ledger's bottom edge: nudge down, so the pill stays beside its arrow
        if (dy - cy <= h / 2) cy = dy;
        else if (lx - w / 2 >= 8) cx = lx;
        else cy = Math.max(cy, LB.y + LB.h + 8 + h / 2);
      }
      pill(ctx, c, text, cx, cy, { bg, ink, size: this._pwFs, display: true });
      return { y0: cy - h / 2, h };
    };
    const ph = chipSize(ctx, c, 'N', this._pwFs, true).h;
    const D = v.D, cl = v.claim;
    const weight = v.truthD ? v.truthD.weight : D.m * D.g;
    if (v.ghost && cl) {
      const mF = v.method === 'mass' ? cl.F : weight;
      const dir = v.method === 'carryd' ? 'fwd' : v.method === 'plus' ? 'down' : 'up';
      const ox = at.bagCx - 14, oy = dir === 'down' ? topY + b.h + 6 : topY - 4;
      const g1 = arrow(at.bagCx + 14, topY - 4, 'up', len(weight), c.label, true);
      const g2 = dir === 'fwd' ? arrow(at.bagCx + b.w / 2 + 6, topY + b.h / 2, 'fwd', len(mF), c.gold, false) : arrow(ox, oy, dir, len(mF), c.gold, false);
      if (!settled) return;
      const yours = v.method === 'mass' ? `yours: F = ${fmt2(mF)} N` : v.method === 'carryd' ? `yours: ${fmt2(mF)} N forward` : `yours: ${fmt2(mF)} N down`;
      // "really" sits just above the outlined arrow's tip; an upward "yours" stacks above it
      const wy = chipSize(ctx, c, yours, this._pwFs, true).w;
      const r = put(`really: ${fmt2(weight)} N up`, g1.x2, g1.y2 - ph / 2 - 8, c.raised, c.label);
      if (dir === 'fwd') put(yours, g2.x2 + 8 + wy / 2, g2.y2, c.gold);
      else if (dir === 'down') put(yours, at.bagCx + b.w / 2 + 10 + wy / 2, g2.y2 - 10, c.gold);
      else put(yours, g1.x2, r.y0 - 6 - ph / 2, c.gold);
      return;
    }
    const col = v.cmp ? c.s5 : c.accent;
    const a = arrow(at.bagCx, topY - 4, 'up', len(weight), col, false);
    const fText = `F = ${fmt2(weight)} N`;
    put(fText, a.x2 + 10 + chipSize(ctx, c, fText, this._pwFs, true).w / 2, a.y2 + 8, col);
  }

  // A dead end: a dial with no reading and what is missing.
  _pwDead(ctx, c, v, at) {
    const x = at.px + 150, y = 196, r = 30;
    ctx.save();
    ctx.fillStyle = mix(c.label, c.bgSurface, 0.4);
    rr(ctx, x - 7, y - r - 14, 14, 12, 3); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = mix(c.label, c.bgSurface, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c.raised; ctx.fill();
    ctx.font = font(c, 800, 30, true); ctx.fillStyle = c.warning; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 2);
    ctx.restore();
    const text = DEAD_TEXT[v.dead] || 'not given';
    const { w, h } = chipSize(ctx, c, text, this._pwFs, true);
    // keep the pill off the bag when the bag is up on his head
    const b = bagSize(v.D.m), bTop = FLOOR_Y - at.bagBot * PXM - b.h, py = y + 56;
    let cx = x;
    if (py + h / 2 > bTop && py - h / 2 < bTop + b.h) cx = Math.max(cx, at.bagCx + b.w / 2 + 10 + w / 2);
    pill(ctx, c, text, clamp(cx, w / 2 + 8, W - w / 2 - 8), py, { bg: c.label, size: this._pwFs, display: true });
  }

  // The work ledger: the work on the bag for each piece of the job (J). Geometry: ledgerBox().
  _pwLedger(ctx, c, v, J, settled) {
    const L = this._pwLB;
    const { x, y, w, h, two } = L;
    const rows = LEDGER_ROWS;
    ctx.save();
    rr(ctx, x, y + 4, w, h, 14); ctx.fillStyle = darken(c.raised, 0.3); ctx.fill();
    rr(ctx, x, y, w, h, 14); ctx.fillStyle = c.raised; ctx.fill();
    ctx.strokeStyle = mix(c.raised, c.stroke, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = font(c, 800, L.fsT, true); ctx.textAlign = 'left'; ctx.fillStyle = c.label;
    ctx.fillText('work on bag', x + 12, L.titleY);
    ctx.textAlign = 'right';
    if (two) {
      ctx.fillStyle = c.label; ctx.fillText(v.headA, L.colA, L.headY);
      ctx.fillStyle = v.cmp ? c.s5ink : c.label; ctx.fillText(v.headB, L.colB, L.headY);
    }
    const cell = (col, i, sh) => {
      if (!col || !sh) return '';
      const val = col[rows[i].key];
      if (col.dead && rows[i].i === v.seg) return '?';
      if (col.dead && rows[i].key === 'total') return '';
      if (!fin(val)) return '';
      // the piece being played counts up as it plays
      const k = rows[i].i === v.seg && !settled ? clamp(J - v.J0, 0, 1) : 1;
      return `${fmt2(val * k)} J`;
    };
    rows.forEach((row, i) => {
      const ly = L.row0 + i * L.pitch;
      const shown = row.key === 'total' ? v.shownTo >= 3 && settled : row.i < v.shownTo;
      if (row.key === 'total') {
        ctx.strokeStyle = alpha(c.label, 0.35); ctx.lineWidth = 2;
        const ry = ly - L.pitch / 2;
        ctx.beginPath(); ctx.moveTo(x + 12, ry); ctx.lineTo(x + w - 12, ry); ctx.stroke();
      }
      ctx.textAlign = 'left'; ctx.font = font(c, 700, L.fsL, true); ctx.fillStyle = c.labelMuted;
      ctx.fillText(row.label, x + 14, ly);
      ctx.textAlign = 'right'; ctx.font = font(c, 800, L.fsV, true);
      ctx.fillStyle = c.label; ctx.fillText(cell(v.colA, i, shown), L.colA, ly);
      if (two) { ctx.fillStyle = v.cmp ? c.s5ink : c.label; ctx.fillText(cell(v.colB, i, shown), L.colB, ly); }
    });
    ctx.restore();
  }
}

const LEDGER_ROWS = [
  { label: 'lift', key: 'W1', i: 0 }, { label: 'walk', key: 'W2', i: 1 },
  { label: 'lower', key: 'W3', i: 2 }, { label: 'total', key: 'total', i: 3 },
];

/**
 * The ledger's box and text lines. fs = the chip size now (SIZE, or the shown-size floor on a phone).
 * At design width the fixed layout (LEDGER); on a narrow canvas the box is sized from its measured text,
 * at the raised font, with tighter lines so it stays above the bag on the porter's head (y about 222).
 */
function ledgerBox(ctx, c, v, fs) {
  const two = !!v.colB;
  if (!(fs > SIZE + 1)) {
    const { x, y, w } = LEDGER;
    const hdr = two ? 26 : 0;   // the column heads get their own line under the title
    return {
      x, y, w, h: 48 + hdr + 4 * 34 + 8, two, fsT: 20, fsL: 20, fsV: 22,
      titleY: y + 24, headY: y + 24 + hdr, row0: y + 60 + hdr, pitch: 34,
      colA: two ? x + 172 : x + w - 14, colB: x + w - 14,
    };
  }
  const fsT = fs, fsL = fs, fsV = fs;
  const measure = (wt, size, texts) => {
    ctx.save(); ctx.font = font(c, wt, size, true);
    const m = Math.max(0, ...texts.map((t) => ctx.measureText(String(t)).width));
    ctx.restore();
    return m;
  };
  const vals = (col) => (col ? LEDGER_ROWS.map((r) => (fin(col[r.key]) ? `${fmt2(col[r.key])} J` : '')) : []);
  const labW = measure(700, fsL, LEDGER_ROWS.map((r) => r.label));
  const aW = Math.max(measure(800, fsV, ['-000 J', ...vals(v.colA)]), two ? measure(800, fsT, [v.headA]) : 0);
  const bW = two ? Math.max(measure(800, fsV, ['-000 J', ...vals(v.colB)]), measure(800, fsT, [v.headB])) : 0;
  const gap = 16;
  const w = Math.ceil(Math.max(12 + measure(800, fsT, ['work on bag']) + 12, 14 + labW + gap + aW + (two ? gap + bW : 0) + 14));
  const x = W - 8 - w, y = 8;
  const titleY = y + 10 + fs / 2;
  const headY = titleY + (two ? fs + 6 : 0);
  const pitch = Math.round(fs + 8);
  const row0 = headY + fs + 9;
  const h = Math.ceil(row0 + 3 * pitch + fs / 2 + 10 - y);
  const colB = x + w - 14;
  return { x, y, w, h, two, fsT, fsL, fsV, titleY, headY, row0, pitch, colA: two ? colB - bW - gap : colB, colB };
}

// -- the state -> view model (pure: no DOM, no clock, no random) -------------------------

// wide enough for its "NN kg" label at the shown-size floor (about 25 design px on a phone)
const bagSize = (m) => ({ w: clamp(62 + m * 0.8, 70, 94), h: clamp(30 + m * 0.4, 34, 46) });
const tableX = (P) => XS + P.d * WALK_PX + TABLE_DX;

/** Where the porter and the bag are at job progress J (0..3), in world P. */
function jobAt(P, J) {
  const XE = XS + P.d * WALK_PX;
  if (J <= 1) {
    const e = inOutSine(clamp(J, 0, 1));
    return { px: XS, bagCx: XS + 44 * (1 - e) + 4 * e, bagBot: P.h1 * e };
  }
  if (J <= 2) {
    const e = J - 1;
    const px = XS + (XE - XS) * e;
    return { px, bagCx: px + 4, bagBot: P.h1 };
  }
  const e = inOutSine(clamp(J - 2, 0, 1));
  return { px: XE, bagCx: XE + 4 + (tableX(P) - XE - 4) * e, bagBot: P.h1 - (P.h1 - P.ht) * e };
}

function worldOf(params) {
  const P = { ...PorterWorkProblemScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  if (!(P.m > 0)) P.m = PorterWorkProblemScene.PARAMS.m;
  if (!(P.g > 0)) P.g = PorterWorkProblemScene.PARAMS.g;
  P.h1 = clamp(P.h1, 0.5, 1.9);
  P.d = clamp(P.d, 0, 80);
  P.ht = clamp(P.ht, 0, P.h1);
  return P;
}

const safeOutcome = (p) => { try { return PorterWorkProblemScene.outcome(p); } catch { return null; } };

/** Seconds a piece of the job plays: lift, walk (longer for a longer walk), lower. */
function segDur(seg, P) {
  if (seg === 0) return 1.8;
  if (seg === 1) return P.d > 0 ? 0.8 + 2.6 * Math.min(P.d, 80) / 80 : 0.6;
  return 1.6;
}

/** The whole view for one state. */
function buildView(St) {
  const st = isObj(St) ? St : {};
  const P = worldOf(st.params);
  const truth = safeOutcome(P);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && PorterWorkProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const claim = method ? safeOutcome({ ...P, method }) : null;
  const dead = claim && typeof claim.dead === 'string' ? claim.dead : null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cm = cs && PorterWorkProblemScene.METHODS[cs.method] ? cs.method : null;
  const cmClaim = cm ? safeOutcome({ ...P, method: cm }) : null;
  const Pc = !cm && cs && isObj(cs.params) ? worldOf({ ...P, ...cs.params }) : null;
  const truthC = Pc ? safeOutcome(Pc) : null;

  // which piece of the job plays: a method's own step, else the last solved piece (replayed)
  let seg = null, J0 = 0, J1 = 0;
  if (method) {
    seg = STEP_OF[method];
    J0 = seg; J1 = dead ? seg : seg + 1;
  } else if (DONE[upTo] > 0) {
    seg = DONE[upTo] - 1; J0 = seg; J1 = seg + 1;
  }
  const D = Pc || P;
  const T = J1 > J0 ? segDur(seg, D) : 0;
  const shownTo = method ? (dead ? seg + 1 : J1) : DONE[upTo];

  const ghost = !!(method && !dead && claim && truth && ['W1', 'W2', 'W3', 'total'].some((k) => Math.abs(claim[k] - truth[k]) > 1e-9));
  let colA = method ? (dead ? { ...truth, dead } : claim) : truth;
  let colB = null, headA = '', headB = '';
  if (ghost) { colB = truth; headA = 'yours'; headB = 'really'; }
  if (Pc) { colB = truthC; headA = 'problem'; headB = 'what if'; }
  if (cm) { colB = cmClaim && typeof cmClaim.dead === 'string' ? { ...truth, dead: cmClaim.dead } : cmClaim; headA = 'yours'; headB = 'other'; }
  return {
    P, D, truth, truthD: Pc ? truthC : truth, upTo, method, claim, dead, ghost, cmp: !!Pc, cm,
    seg, J0, J1, T, shownTo, holdEnd: !!method, colA, colB, headA, headB,
  };
}
