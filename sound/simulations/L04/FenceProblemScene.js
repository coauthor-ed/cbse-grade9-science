/**
 * FenceProblemScene - q-l04-p01, ear on the rail (P-144 decision problem).
 * A friend d m away knocks once on a long metal rail; your ear is on the rail. In the rail the knock's note
 * has frequency f kHz and wavelength lambda m; sound travels at vAir m/s in air.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   fence (top)   ported from FenceScene: rail on posts, the friend knocking (KNOCK), you with your ear on the
 *                 rail (EAR); the rail pill, the distance bar, the air speed pill
 *   card (below)  s1: the working line and speed bars (rail yours, really, air)
 *                 s2/s3/end: the working lines and a time line from the knock (TL), ticks for each arrival
 * run.method plays THAT method (solid); the true run is outlined (dashed) beside it. A step never shows a
 * later step's answer: the time line is scaled to the arrivals solved so far, and the air arrival and the gap
 * appear only at s3. Times past the time line end (or before 0) are drawn as an off the scale arrow.
 * compare (what-if): a lever world is drawn as the scene's world, changed numbers in --sim-series-5-ink, the
 * given world only as dashed ticks; another option's claim is outlined in --sim-series-5-ink.
 * Structure after examples/decision-problem PathGardenScene (P-140).
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { pill, chipSize, alpha, mix, lighten, darken, clamp01, ellipse, font } from 'simulations/base/kit/SimLook.js';
import { drawSoundArcs } from 'simulations/base/kit/SimWave.js';
import { figureFor, drawFigure } from 'simulations/base/kit/SimFigure.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const NB = String.fromCharCode(160);
const TIMES = ' ' + String.fromCharCode(215) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const NU = String.fromCharCode(957), LAM = String.fromCharCode(955);
const MS = NB + 'm/s', SEC = NB + 's';

// fence, in the FenceScene coordinates (drawn scaled by K, shifted by DX, OY into the top band)
const W = 680, GROUND = 430, RAIL_Y = 304, RAIL_R = 8;
const POSTS = [-222, -98, 26, 150, 274, 398, 522, 654, 778, 902];
const KNOCK = { x: 125, y: RAIL_Y - RAIL_R };
const EAR = { x: 556, y: 297 };
const K = 0.7, DX = 146, OY = -110, FENCE_B = 214;
const X = (x) => (x + DX) * K;
const Y = (y) => OY + y * K;
// card and time line, scene units
const CARD = { x: 16, y: 218, w: 648, h: 326 };
// rows under the axis (phone px 26): end label, below pills, low brackets; all inside the card
const TL = { x0: 64, x1: 616, y: 400 };

const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'fl', s2: 'dOverV', s3: 'subtract', end: 'subtract' };
const RIGHTS = ['fl', 'dOverV', 'subtract'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// every time is shown to 2 decimals (the sheet's fmtNum), so outcome rounds to 2 and the gap is taken from the
// rounded times: the worked line air - rail = gap then reads exactly
const r2 = (x) => { const r = Math.round(x * 100) / 100; return Object.is(r, -0) ? 0 : r; };
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => { const r = Math.round(Number(x) * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
const idx = (s) => Math.max(0, STEPS.indexOf(s));

export class FenceProblemScene extends SimScene {
  static CONTINUOUS = false;
  static HEIGHT = 548;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A long metal rail on posts across a field. At the left a friend knocks the rail once; at the right you bend with your ear on the rail. A bar under the rail gives the distance between you, and a label in the sky gives the speed of sound in air. Below, a card shows the working of the chosen method. For the speed, bars compare the speed in the rail with the speed in air. For the times, a time line starts at the knock and marks when each knock reaches your ear; the gap between the two arrivals is a bracket under it. When a method is wrong, a dashed outline marked really shows the true value beside it. A what-if choice redraws everything with the changed numbers in the what-if colour.';

  static METHODS = {
    asWritten: { step: 's1' }, fl: { step: 's1' }, oneSpeed: { step: 's1' }, dt: { step: 's1' },
    vOverD: { step: 's2' }, flAgain: { step: 's2' }, dOverV: { step: 's2' },
    subtract: { step: 's3' }, speedDiff: { step: 's3' },
  };

  static PARAMS = { d: 850, f: 2.5, lambda: 2, vAir: 340, kHzHz: 1000 };

  static UNITS = {
    d: 'm', f: 'kHz', lambda: 'm', vAir: 'm/s', kHzHz: 'Hz', fHz: 'Hz', v: 'm/s', dv: 'm/s',
    tS: 's', tAir: 's', gap: 's', lag: 's',
  };

  static LABELS = {
    fHz: 'frequency in hertz', v: 'speed in the rail', tS: 'time through the rail', tAir: 'time through air',
    gap: 'gap between the two knocks', lag: 'air knock first by',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys; keys it does not touch copy
   * the truth); a dead end returns { dead }. from: { v } runs (b) from the learner's speed, { tS } runs (c) from
   * the learner's steel time (ECF). Throws when a given is not a positive number.
   */
  static outcome(params = {}) {
    const p = { ...FenceProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v) || !(v > 0)) throw new Error('fence problem outcome: param ' + k + ' must be a positive number');
      return v;
    };
    const d = n('d'), f = n('f'), lambda = n('lambda'), vAir = n('vAir'), kHzHz = n('kHzHz');
    if (method && !FenceProblemScene.METHODS[method]) throw new Error('fence problem outcome: unknown method ' + method);
    if (method === 'dt') return { dead: 'no time through the rail is known yet' };
    if (method === 'flAgain') return { dead: 'it gives a speed, and the step needs a time' };
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    const t = {};
    t.fHz = kHzHz * f;
    t.v = t.fHz * lambda;
    const fv = fin('v');
    if (fv != null && fv > 0) t.v = fv;
    t.dv = t.v - vAir;
    t.tS = r2(d / t.v);
    t.tAir = r2(d / vAir);
    const ft = fin('tS');
    if (ft != null) t.tS = r2(ft);
    t.gap = r2(t.tAir - t.tS);
    t.lag = r2(-t.gap);
    t.steelFirst = t.gap > 0 ? true : null;
    t.together = t.gap === 0 ? true : null;
    t.airFirst = t.gap < 0 ? true : null;

    const c = { ...t };
    if (method === 'asWritten') c.v = f * lambda;                    // kHz put in as it is
    else if (method === 'oneSpeed') c.v = vAir;                     // the speed in air used in the rail
    else if (method === 'vOverD') c.tS = r2(t.v / d);                // speed over distance
    else if (method === 'speedDiff') {                              // distance over the speed difference
      c.dv = t.v - vAir;
      c.gap = c.dv > 0 ? r2(d / c.dv) : null;
    }
    const out = {};
    for (const k of Object.keys(c)) out[k] = r9(c[k]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._fpView = buildView(null);
    this._fpT = this._fpView.dur;
    this._fpKey = null;
    this._fpSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._fpView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._fpT = play ? 0 : v.dur;
    this._fpKey = stateKey(state || {});
    this._fpSent = false;
    if (!play) this._fpSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._fpView && this._fpT < this._fpView.dur; }

  heroPoint() { return { x: X(EAR.x), y: Y(EAR.y) }; }

  update(d) {
    if (!this._fpView || this._fpT >= this._fpView.dur) return;
    this._fpT = Math.min(this._fpView.dur, this._fpT + d);
    if (this._fpT >= this._fpView.dur) this._fpSettle();
  }

  _fpSettle() {
    if (this._fpSent || this._fpKey == null) return;
    this._fpSent = true;
    emitState(this, this._fpKey);
  }

  // -- drawing ---------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._fpView;
    const u = v.dur > 0 ? Math.min(1, this._fpT / v.dur) : 1;
    const shownW = this._canvas?.clientWidth || 680;
    // scene px so the SHOWN text is >= 13 px
    const px = Math.min(26, Math.max(16, Math.ceil((13.5 * 680) / Math.max(200, shownW))));
    const SH = FenceProblemScene.HEIGHT;
    const g = ctx.createLinearGradient(0, 0, 0, SH);
    g.addColorStop(0, c.setSkyTop); g.addColorStop(0.5, c.setSkyLow); g.addColorStop(1, c.setSkyLow);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, SH);
    const run = runOf(v, u);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, FENCE_B); ctx.clip();
    ctx.translate(0, OY); ctx.scale(K, K); ctx.translate(DX, 0);
    this._fpFence(ctx, c, v, run, u);
    ctx.restore();
    this._fpFenceTags(ctx, c, v, px);
    this._fpCard(ctx, c, v, run, u, px);
  }

  /** The fence, ported from FenceScene: field, posts, the friend, you, the rail, the pulses. */
  _fpFence(ctx, c, v, run, u) {
    const far = mix(c.setGroundFar, c.s3, 0.3), near = mix(c.setGround, c.s3, 0.42);
    const gg = ctx.createLinearGradient(0, 330, 0, 520);
    gg.addColorStop(0, far); gg.addColorStop(1, near);
    ctx.fillStyle = gg; ctx.fillRect(-DX, 330, W + 2 * DX, 520 - 330);
    ctx.fillStyle = darken(mix(far, c.s3, 0.3), 0.25);
    ctx.beginPath(); ctx.moveTo(-DX, 334);
    for (let x = -DX; x <= W + DX; x += 12) ctx.lineTo(x, 326 - Math.abs(Math.sin(x * 0.05)) * 10 - Math.abs(Math.sin(x * 0.017)) * 12);
    ctx.lineTo(W + DX, 334); ctx.closePath(); ctx.fill();
    for (const x of POSTS) this._fpPost(ctx, c, x);
    const knocking = v.method && run.playing && u < 0.12;
    const hand = { x: 108, y: 274 };
    const fs = figureFor(this, { role: 'student', x: 52, y: GROUND, height: 250, facing: 1, i: 5, pose: { name: 'stand', lean: 8 },
      autoReach: false, hands: [hand, null], mood: 'smile' });
    this._fpGrass(ctx, c);
    this._fpRail(ctx, c);
    // steel pulses: the learner's solid, the true one a dashed ring
    if (run.steel != null) this._fpSteelPulse(ctx, c, run.steel, run.steelBad);
    if (run.steelTrue != null) this._fpRing(ctx, c, pulseX(run.steelTrue), RAIL_Y, 18, c.label);
    const glow = run.glow;
    if (glow > 0) {
      const rg = ctx.createRadialGradient(EAR.x, EAR.y, 4, EAR.x, EAR.y, 58);
      rg.addColorStop(0, alpha(c.warning, 0.7 * glow)); rg.addColorStop(1, alpha(c.warning, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(EAR.x, EAR.y, 58, 0, Math.PI * 2); ctx.fill();
    }
    const ys = figureFor(this, { role: 'student', x: 620, y: GROUND, height: 240, facing: -1, i: 2, pose: { name: 'stand', lean: 75, crouch: 0.45 },
      autoReach: false, mood: glow > 0 ? 'happy' : 'think' });
    drawFigure(ctx, c, ys);
    drawFigure(ctx, c, fs, fs.look, { between: () => {} });
    this._fpHammer(ctx, c, hand);
    if (knocking) {
      const k = 1 - u / 0.12;
      ctx.save(); ctx.strokeStyle = alpha(c.warning, k); ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const an = -Math.PI * (0.1 + i * 0.16); ctx.beginPath(); ctx.moveTo(KNOCK.x + Math.cos(an) * 14, KNOCK.y + Math.sin(an) * 14); ctx.lineTo(KNOCK.x + Math.cos(an) * (24 + 10 * k), KNOCK.y + Math.sin(an) * (24 + 10 * k)); ctx.stroke(); }
      ctx.restore();
    }
    // air pulses: the learner's (or the true one) as sound arcs; the true one dashed when they differ
    const dArr = Math.hypot(EAR.x - KNOCK.x, EAR.y - KNOCK.y) - 6;
    if (run.air != null && run.air > 0) {
      const rA = dArr * run.air;
      for (let k = 0; k < 3; k++) {
        const r = rA - k * 30;
        if (r < 22) continue;
        drawSoundArcs(ctx, c, { x: KNOCK.x, y: KNOCK.y - 6, dir: -0.02, spread: 0.55, single: true, radius: r, strength: (1 - k * 0.25) });
      }
    }
    if (run.airTrue != null && run.airTrue > 0) {
      const r = dArr * run.airTrue;
      if (r > 22) {
        ctx.save(); ctx.strokeStyle = c.label; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(KNOCK.x, KNOCK.y - 6, r, -0.02 - 0.3, -0.02 + 0.3); ctx.stroke();
        ctx.restore();
      }
    }
  }

  /** Given numbers on the fence: the rail label, the distance bar, the air speed. Changed ones in the what-if colour. */
  _fpFenceTags(ctx, c, v, px) {
    const P = v.P, bgOf = (k, base) => (v.changed[k] ? c.s5ink : base);
    pill(ctx, c, 'rail', X(330), Y(RAIL_Y), { size: px, display: true, bg: v.changed.lambda ? c.s5ink : lighten(steelCol(c), 0.25) });
    const y = FENCE_B - 4 - px * 0.7;
    const x1 = X(KNOCK.x), x2 = X(EAR.x);
    const text = fmt(P.d) + NB + 'm';
    ctx.save();
    ctx.font = font(c, 700, px, true);
    const tw = ctx.measureText(text).width / 2 + 16, mid = (x1 + x2) / 2;
    ctx.strokeStyle = c.label; ctx.fillStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y - 9); ctx.lineTo(x1, y + 9); ctx.moveTo(x2, y - 9); ctx.lineTo(x2, y + 9);
    ctx.moveTo(x1 + 4, y); ctx.lineTo(mid - tw, y); ctx.moveTo(mid + tw, y); ctx.lineTo(x2 - 4, y);
    ctx.stroke();
    ctx.restore();
    pill(ctx, c, text, mid, y, { size: px, display: true, bg: bgOf('d', c.raised) });
    pill(ctx, c, 'air ' + fmt(P.vAir) + MS, X(300), Y(196), { size: px, display: true, bg: bgOf('vAir', c.raised) });
  }

  /** The card: givens, the speed bars, or the time line, by the step drawn. */
  _fpCard(ctx, c, v, run, u, px) {
    ctx.save();
    ctx.fillStyle = alpha(c.bgSurface, 0.94); ctx.strokeStyle = alpha(c.stroke, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(CARD.x, CARD.y, CARD.w, CARD.h, 16); ctx.fill(); ctx.stroke();
    ctx.restore();
    const L1 = CARD.y + 32, L2 = CARD.y + 32 + px + 22;
    const step = v.draw ? (FenceProblemScene.METHODS[v.draw]?.step || 's3') : null;
    const lines = linesOf(v);
    const a = v.method ? clamp01((u - 0.05) / 0.25) : 1;
    lines.forEach((ln, i) => {
      if (!ln) return;
      const y = i === 0 ? L1 : L2;
      const bg = ln.bad ? c.bad : ln.changed ? c.s5ink : c.raised;
      pill(ctx, c, ln.text, CARD.x + 14, y, { size: px, display: true, bg, align: 'left', alpha: a });
    });
    if (!step) return;
    if (step === 's1') this._fpBars(ctx, c, v, u, px, lines.length > 1 && lines[1] ? L2 : L1);
    else if (v.draw !== 'dt') this._fpTimeLine(ctx, c, v, run, u, px);
  }

  /** s1: speed bars. Yours (solid), really (dashed, when wrong), air. */
  _fpBars(ctx, c, v, u, px, top) {
    if (v.draw === 'dt') return;
    const t = v.truth, cl = v.claim;
    const yours = Number(cl.v), truthV = Number(t.v), air = Number(v.P.vAir);
    const cmpV = v.cmp && v.cmp.method && v.cmp.t && Number.isFinite(Number(v.cmp.t.v)) ? Number(v.cmp.t.v) : null;
    const vMax = Math.max(yours, truthV, air, cmpV || 0) * 1.08;
    const bx0 = 150, bx1 = CARD.x + CARD.w - 16, span = bx1 - bx0;
    const bw = (val) => Math.max(2, (val / vMax) * span);
    const rowGap = Math.max(46, px + 26);
    let y = top + rowGap + 4;
    const grow = v.method ? clamp01(u / 0.8) : 1;
    const valuePill = (text, end, yy, o) => {
      const w = chipSize(ctx, c, text, px, true).w;
      if (end + 10 + w <= CARD.x + CARD.w - 6) pill(ctx, c, text, end + 10, yy, { size: px, display: true, align: 'left', ...o });
      else pill(ctx, c, text, end - 8, yy, { size: px, display: true, align: 'right', ...o });
    };
    const rowLabel = (text, yy) => pill(ctx, c, text, CARD.x + 12, yy, { size: px, display: true, align: 'left', bg: c.raised });
    // yours
    rowLabel('rail', y);
    const col = v.wrong ? c.bad : c.warning;
    ctx.fillStyle = col; ctx.fillRect(bx0, y - 11, bw(yours) * grow, 22);
    if (grow >= 1) valuePill(fmt(yours) + MS, bx0 + bw(yours), y, { bg: v.wrong ? c.bad : c.raised });
    // really
    if (v.wrong && grow >= 1) {
      y += rowGap;
      rowLabel('really', y);
      dashRect(ctx, c.label, bx0, y - 11, bw(truthV), 22);
      ghostPill(ctx, c, fmt(truthV) + MS, bx0 + bw(truthV) - 8, y, px, c.label, 'right');
    } else if (cmpV != null) {
      y += rowGap;
      ctx.save(); ctx.setLineDash([9, 5]); ctx.lineWidth = 3; ctx.strokeStyle = c.s5ink;
      ctx.strokeRect(bx0, y - 11, bw(cmpV), 22); ctx.restore();
      valuePill(fmt(cmpV) + MS, bx0 + bw(cmpV), y, { bg: c.s5ink });
    }
    // air
    y += rowGap;
    rowLabel('air', y);
    ctx.fillStyle = mix(c.labelMuted, c.s1, 0.3); ctx.fillRect(bx0, y - 11, bw(air), 22);
    valuePill(fmt(air) + MS, bx0 + bw(air), y, { bg: v.changed.vAir ? c.s5ink : c.raised });
  }

  /** s2 / s3 / end: the time line from the knock, scaled to the arrivals solved so far. */
  _fpTimeLine(ctx, c, v, run, u, px) {
    const tMax = run.tMax, tx = (s) => TL.x0 + (s / tMax) * (TL.x1 - TL.x0);
    const place = (s) => (s > tMax ? { x: TL.x1 + 14, off: 1 } : s < 0 ? { x: TL.x0 - 14, off: -1 } : { x: tx(s), off: 0 });
    ctx.save();
    ctx.strokeStyle = c.label; ctx.fillStyle = c.label; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(TL.x0, TL.y); ctx.lineTo(TL.x1 + 8, TL.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(TL.x1 + 18, TL.y); ctx.lineTo(TL.x1 + 6, TL.y - 6); ctx.lineTo(TL.x1 + 6, TL.y + 6); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2;
    for (let k = 0; k <= 10; k++) { const x = TL.x0 + (k / 10) * (TL.x1 - TL.x0), h = k % 5 ? 5 : 9; ctx.beginPath(); ctx.moveTo(x, TL.y - h); ctx.lineTo(x, TL.y + h); ctx.stroke(); }
    ctx.font = font(c, 700, px, true); ctx.textBaseline = 'middle';
    ctx.textAlign = 'right'; ctx.fillText('0', TL.x0 - 10, TL.y);
    ctx.textAlign = 'right'; ctx.fillText(fmt(tMax) + SEC, TL.x1 + 18, TL.y + px * 0.5 + 12);
    ctx.restore();
    if (v.method && run.playing) {
      const now = Math.min(tMax, run.tp);
      ctx.save(); ctx.strokeStyle = alpha(c.accent, 0.8); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(TL.x0, TL.y); ctx.lineTo(tx(now), TL.y); ctx.stroke();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(tx(now), TL.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const above = TL.y - px - 22, below = TL.y + px * 1.5 + 28, low = below + px + 26;
    const clampX = (x, w) => Math.max(CARD.x + 6 + w / 2, Math.min(CARD.x + CARD.w - 6 - w / 2, x));
    const tick = (s, col, dashed, text, y, bg) => {
      const at = place(s);
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = dashed ? 3 : 5; ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([6, 4]);
      if (at.off) {
        const x = at.x, dir = at.off;
        ctx.beginPath(); ctx.moveTo(x - dir * 12, TL.y - 14); ctx.lineTo(x, TL.y); ctx.lineTo(x - dir * 12, TL.y + 14); ctx.stroke();
      } else {
        if (!dashed) { ctx.fillStyle = alpha(col, 0.3); ctx.beginPath(); ctx.arc(at.x, TL.y, 14, 0, Math.PI * 2); ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(at.x, TL.y - 18); ctx.lineTo(at.x, TL.y + 14); ctx.stroke();
      }
      ctx.restore();
      if (!text) return;
      const label = at.off ? text + ', off the scale' : text;
      const w = chipSize(ctx, c, label, px, true).w;
      if (dashed) ghostPill(ctx, c, label, clampX(at.x, w), y, px, col === c.s5ink ? c.s5ink : c.label, 'center');
      else pill(ctx, c, label, clampX(at.x, w), y, { size: px, display: true, bg });
    };
    const bracket = (s1, s2, y, col, dashed, text, bg) => {
      const a = place(Math.min(s1, s2)).x, b = place(Math.max(s1, s2)).x;
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = dashed ? 3 : 4; ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(a, y - 12); ctx.lineTo(a, y); ctx.lineTo(b, y); ctx.lineTo(b, y - 12); ctx.stroke();
      ctx.restore();
      if (!text) return;
      const w = chipSize(ctx, c, text, px, true).w;
      if (dashed) ghostPill(ctx, c, text, clampX((a + b) / 2, w), y, px, col === c.s5ink ? c.s5ink : c.label, 'center');
      else if (b - a < w + 20) pill(ctx, c, text, Math.min(b + 10, CARD.x + CARD.w - 6 - w), y, { size: px, display: true, bg, align: 'left' });
      else pill(ctx, c, text, (a + b) / 2, y, { size: px, display: true, bg });
    };
    const t = v.truth, cl = v.claim;
    const chg = (k) => (v.ghost && Number(v.ghost.t[k]) !== Number(t[k]) ? c.s5ink : c.raised);
    const steelBg = lighten(steelCol(c), 0.25);
    // the given world, dashed, no numbers (what-if lever)
    if (v.ghost) {
      tick(v.ghost.t.tS, alpha(c.label, 0.7), true, '', 0);
      if (run.s3) tick(v.ghost.t.tAir, alpha(c.label, 0.7), true, '', 0);
    }
    const lit = (s) => !v.method || !run.playing || run.tp >= s;
    if (run.phase === 's2') {
      if (v.draw === 'flAgain') return;
      if (v.draw === 'vOverD') {
        if (lit(cl.tS) || run.tp >= tMax) tick(cl.tS, c.bad, false, 'yours ' + fmt(cl.tS) + SEC, above, c.bad);
        if (lit(t.tS)) tick(t.tS, c.label, true, 'really ' + fmt(t.tS) + SEC, below);
      } else if (lit(t.tS)) tick(t.tS, c.warning, false, 'rail ' + fmt(t.tS) + SEC, above, v.ghost ? chg('tS') : steelBg);
      if (v.cmp && v.cmp.method && v.cmp.step === 's2' && v.cmp.t && !v.cmp.t.dead) tick(v.cmp.t.tS, c.s5ink, true, fmt(v.cmp.t.tS) + SEC, below);
      return;
    }
    // s3 / end: the rail arrival (solved), then the air arrival and the gap
    tick(t.tS, c.warning, false, 'rail ' + fmt(t.tS) + SEC, above, v.ghost ? chg('tS') : steelBg);
    const tA = t.tAir;
    if (v.draw === 'speedDiff') {
      const mine = t.tS + Number(cl.gap);
      if (Number.isFinite(mine) && lit(mine)) {
        tick(mine, c.bad, false, '', 0);
        bracket(t.tS, mine, below, c.bad, false, 'your gap ' + fmt(cl.gap) + SEC, c.bad);
      }
      if (lit(tA)) {
        tick(tA, c.label, true, 'really: air ' + fmt(tA) + SEC, above);
        bracket(t.tS, tA, low, c.label, true, 'really ' + fmt(t.gap) + SEC);
      }
      return;
    }
    if (!lit(tA)) return;
    tick(tA, c.s1ink || c.label, false, 'air ' + fmt(tA) + SEC, above, v.ghost ? chg('tAir') : c.raised);
    const gapText = t.together ? 'gap 0' + SEC : t.airFirst ? 'air first by ' + fmt(t.lag) + SEC : 'gap ' + fmt(t.gap) + SEC;
    bracket(t.tS, tA, below, c.s3, false, gapText, v.ghost ? chg('gap') : c.raised);
    if (v.cmp && v.cmp.method === 'speedDiff' && v.cmp.t && Number.isFinite(Number(v.cmp.t.gap))) {
      bracket(t.tS, t.tS + Number(v.cmp.t.gap), low, c.s5ink, true, fmt(v.cmp.t.gap) + SEC);
    }
  }

  // -- fence parts (ported from FenceScene) ------------------------------------------------

  _fpPost(ctx, c, x) {
    const st = darken(steelCol(c), 0.08), top = RAIL_Y - 14, w = 12;
    ctx.save();
    ctx.fillStyle = alpha(c.bgDeep, 0.22); ellipse(ctx, x + 4, GROUND + 4, 14, 4, 0); ctx.fill();
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, lighten(st, 0.35)); g.addColorStop(0.4, st); g.addColorStop(1, darken(st, 0.35));
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, top, w, GROUND - top + 2);
    ctx.fillStyle = darken(st, 0.2); ctx.fillRect(x - w / 2 - 2, top - 4, w + 4, 6);
    ctx.restore();
  }

  _fpRail(ctx, c) {
    const st = steelCol(c);
    ctx.save();
    const g = ctx.createLinearGradient(0, RAIL_Y - RAIL_R, 0, RAIL_Y + RAIL_R);
    g.addColorStop(0, lighten(st, 0.3)); g.addColorStop(0.3, lighten(st, 0.55)); g.addColorStop(0.55, st); g.addColorStop(1, darken(st, 0.4));
    ctx.fillStyle = g; ctx.fillRect(-DX, RAIL_Y - RAIL_R, W + 2 * DX, RAIL_R * 2);
    ctx.fillStyle = alpha(c.bgDeep, 0.18); ctx.fillRect(-DX, RAIL_Y + RAIL_R, W + 2 * DX, 3);
    for (const x of POSTS) {
      ctx.fillStyle = darken(st, 0.15); ctx.fillRect(x - 9, RAIL_Y - RAIL_R - 2, 18, RAIL_R * 2 + 4);
      ctx.fillStyle = alpha(lighten(st, 0.6), 0.7); ctx.fillRect(x - 9, RAIL_Y - RAIL_R - 1, 18, 3);
    }
    ctx.restore();
  }

  _fpSteelPulse(ctx, c, frac, bad) {
    const x = pulseX(frac), col = bad ? c.bad : c.warning;
    ctx.save();
    ctx.beginPath(); ctx.rect(-DX, RAIL_Y - RAIL_R + 1, W + 2 * DX, RAIL_R * 2 - 2); ctx.clip();
    if (x > KNOCK.x) {
      const tg = ctx.createLinearGradient(KNOCK.x, 0, x, 0);
      tg.addColorStop(0, alpha(lighten(col, 0.2), 0.6)); tg.addColorStop(1, alpha(lighten(col, 0.3), 0.95));
      ctx.fillStyle = tg; ctx.fillRect(KNOCK.x, RAIL_Y - RAIL_R, x - KNOCK.x, RAIL_R * 2);
    }
    ctx.restore();
    ctx.save();
    const rg = ctx.createRadialGradient(x, RAIL_Y, 2, x, RAIL_Y, 26);
    rg.addColorStop(0, alpha(lighten(col, 0.5), 0.8)); rg.addColorStop(1, alpha(col, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, RAIL_Y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _fpRing(ctx, c, x, y, r, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  _fpHammer(ctx, c, hand) {
    const an = 0.95, L = 30;
    const hx = hand.x + Math.cos(an) * L * 0.3, hy = hand.y + Math.sin(an) * L * 0.3;
    const ex = hand.x + Math.cos(an) * L, ey = hand.y + Math.sin(an) * L;
    const wood = mix(c.s8, c.s2, 0.5), st = darken(steelCol(c), 0.1);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = darken(wood, 0.3); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hand.x - Math.cos(an) * 6, hand.y - Math.sin(an) * 6); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = wood; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.translate(ex, ey); ctx.rotate(an + Math.PI / 2);
    ctx.fillStyle = st; ctx.fillRect(-13, -6, 26, 12);
    ctx.fillStyle = lighten(st, 0.45); ctx.fillRect(-13, -6, 26, 3);
    ctx.fillStyle = darken(st, 0.3); ctx.fillRect(-13, 3, 26, 3);
    ctx.restore();
  }

  _fpGrass(ctx, c) {
    const gr = mix(c.s3, c.setGround, 0.35);
    ctx.save(); ctx.strokeStyle = darken(gr, 0.1); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = -DX + (i * 37) % (W + 2 * DX), y = GROUND + 2 + (i % 3) * 3, h = 8 + (i * 7) % 9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - h); ctx.moveTo(x + 2, y); ctx.lineTo(x + 5, y - h * 0.8); ctx.stroke();
    }
    ctx.restore();
  }
}

// -- helpers -------------------------------------------------------------------------------

function steelCol(c) { return mix(c.labelMuted, c.s7, 0.18); }
function pulseX(frac) { return KNOCK.x + (EAR.x - 34 - KNOCK.x) * clamp01(frac); }

function dashRect(ctx, col, x, y, w, h, lw = 2) {
  ctx.save(); ctx.setLineDash([6, 4]); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.strokeRect(x, y, w, h); ctx.restore();
}

/** A pill drawn as a dashed outline: the true value beside a wrong one, or another option in the what-if colour. */
function ghostPill(ctx, c, text, x, y, size, col, align) {
  const sz = chipSize(ctx, c, text, size, true);
  const w = sz.w, h = sz.h;
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  ctx.save();
  ctx.fillStyle = alpha(c.bgSurface, 0.92);
  ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(c, 800, size, true); ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x0 + w / 2, y + 1);
  ctx.restore();
  return { x0, w, h };
}

/** Round a time-line end up to 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(x) {
  if (!(x > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(x)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= x - 1e-12) return m * e;
  return 10 * e;
}

/** The working lines of the card for this frame: [{ text, bad, changed }] (index 0 top line, 1 second line). */
function linesOf(v) {
  const P = v.P, t = v.truth, cl = v.claim;
  const chg = (k) => !!(v.ghost && Number(v.ghost.t[k]) !== Number(t[k]));
  switch (v.draw) {
    case null: case undefined:
      return [{ text: 'In the rail: ' + NU + ' = ' + fmt(P.f) + NB + 'kHz, ' + LAM + ' = ' + fmt(P.lambda) + NB + 'm', changed: !!v.changed.lambda }];
    case 'fl':
      return [{ text: NU + ' = ' + fmt(P.f) + TIMES + fmt(P.kHzHz) + ' = ' + fmt(t.fHz) + NB + 'Hz', changed: chg('fHz') },
        { text: 'v = ' + fmt(t.fHz) + TIMES + fmt(P.lambda) + ' = ' + fmt(t.v) + MS, changed: chg('v') }];
    case 'asWritten':
      return [{ text: 'v = ' + fmt(P.f) + TIMES + fmt(P.lambda) + ' = ' + fmt(cl.v) + MS, bad: true }];
    case 'oneSpeed':
      return [{ text: 'v = ' + fmt(cl.v) + MS + ', the same as in air', bad: true }];
    case 'dt':
      return [{ text: 'In the rail: ' + NU + ' = ' + fmt(P.f) + NB + 'kHz, ' + LAM + ' = ' + fmt(P.lambda) + NB + 'm', changed: !!v.changed.lambda },
        { text: 'v = d' + DIV + 't, but t = ?', bad: true }];
    case 'dOverV':
      return [{ text: 'rail: v = ' + fmt(t.v) + MS, changed: chg('v') },
        { text: 't = ' + fmt(P.d) + DIV + fmt(t.v) + ' = ' + fmt(t.tS) + SEC, changed: chg('tS') }];
    case 'vOverD':
      return [{ text: 'rail: v = ' + fmt(t.v) + MS },
        { text: 't = ' + fmt(t.v) + DIV + fmt(P.d) + ' = ' + fmt(cl.tS) + SEC, bad: true }];
    case 'flAgain':
      return [{ text: 'rail: v = ' + fmt(t.v) + MS },
        { text: NU + TIMES + LAM + ' gives a speed again; t = ?', bad: true }];
    case 'speedDiff':
      return [{ text: fmt(t.v) + MINUS + fmt(P.vAir) + ' = ' + fmt(cl.dv) + MS, bad: true },
        { text: 't = ' + fmt(P.d) + DIV + fmt(cl.dv) + ' = ' + fmt(cl.gap) + SEC, bad: true }];
    case 'subtract': default: {
      const air = { text: 'air: t = ' + fmt(P.d) + DIV + fmt(P.vAir) + ' = ' + fmt(t.tAir) + SEC, changed: chg('tAir') };
      const gap = t.together ? 'both ' + fmt(t.tAir) + SEC + ': they arrive together'
        : t.airFirst ? 'the air knock comes first, by ' + fmt(t.lag) + SEC
          : 'gap = ' + fmt(t.tAir) + MINUS + fmt(t.tS) + ' = ' + fmt(t.gap) + SEC;
      return [air, { text: gap, changed: chg('gap') }];
    }
  }
}

/** What moves on the fence at progress u: pulse fractions, the ear glow, the time line end and the playhead. */
function runOf(v, u) {
  const t = v.truth, cl = v.claim;
  const phase = v.draw ? (FenceProblemScene.METHODS[v.draw]?.step || 's3') : null;
  const s3 = phase === 's3';
  const base = s3 ? Math.max(t.tAir, t.tS) : t.tS;
  const tMax = niceMax(base * 1.15);
  const playing = !!v.method && u < 1;
  const tp = (v.method ? u : 1) * tMax;
  const out = { phase, s3, tMax, tp, playing, steel: null, steelTrue: null, steelBad: false, air: null, airTrue: null, glow: 0 };
  const arrive = (at) => (tp >= at ? clamp01(1 - (tp - at) / (tMax * 0.5)) : 0);
  if (phase === 's2') {
    if (v.draw === 'flAgain') return out;
    const mine = v.draw === 'vOverD' ? cl.tS : t.tS;
    out.steel = clamp01(tp / mine);
    out.steelBad = v.draw === 'vOverD';
    if (v.draw === 'vOverD') out.steelTrue = clamp01(tp / t.tS);
    out.glow = v.method ? arrive(mine) : 0;
  } else if (s3) {
    out.steel = 1;
    if (v.draw === 'speedDiff') {
      const mine = t.tS + Number(cl.gap);
      out.air = Number.isFinite(mine) && mine > 0 ? clamp01(tp / mine) : 1;
      out.airTrue = clamp01(tp / t.tAir);
      out.glow = v.method && Number.isFinite(mine) ? arrive(mine) : 0;
    } else {
      out.air = clamp01(tp / t.tAir);
      out.glow = v.method ? arrive(t.tAir) : 0;
    }
  }
  return out;
}

function worldOf(params) {
  const P = { ...FenceProblemScene.PARAMS };
  if (isObj(params)) for (const k of Object.keys(params)) if (k !== 'method') P[k] = params[k];
  return P;
}
function safe(p) { try { return FenceProblemScene.outcome(p); } catch (e) { return null; } }

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth || truth.dead) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && FenceProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? FenceProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !RIGHTS.includes(method);

  let cmp = null, ghost = null;
  const changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && FenceProblemScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: FenceProblemScene.METHODS[cs.method].step };
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc && !tc.dead) {
      ghost = { P, t: truth };
      for (const k of Object.keys(Pc)) if (Pc[k] !== P[k]) changed[k] = true;
      P = Pc; truth = tc;
      cmp = { method: null, P: Pc, t: tc, step: cstep };
    }
  }
  let claim = truth;
  if (method) { const cl = safe({ ...P, method }); claim = cl && !cl.dead ? cl : truth; }
  const dead = method === 'dt' || method === 'flAgain';
  const dur = !method ? 0 : dead ? 0.8 : mstep === 's1' ? 1.6 : mstep === 's2' ? 2.6 : 3.2;
  return { P, truth, upTo, method, mstep, shown, solved, draw, claim, wrong, cmp, ghost, changed, dur };
}
