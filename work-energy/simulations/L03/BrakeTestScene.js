import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, drawBackdrop, drawVignette, pill, chipSize,
  mix, alpha, lighten, darken, rr, font, clamp,
} from 'simulations/base/kit/SimLook.js';
import { drawEnergyBars } from 'simulations/base/kit/SimEnergy.js';
import { drawCar, drawBarrier } from 'simulations/base/kit/SimVehicles.js';
import { trackSpec, drawTrack } from 'simulations/base/kit/SimTrack.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

// BrakeTestScene - q-l03-p01, the wet-road brake test (P-134 decision problem).
// A car brakes hard from the start of a wet stretch, then on dry road, toward a closed
// level-crossing barrier. The decision-problem@1 plugin drives it by a plain state:
// applyState({ params, upTo, run, compare, play }).
//   near lane       the learner's chosen method (its own energy account), else the true run
//   far lane        the true run, outlined, with "really" pills, when the method's claim differs;
//                   or the what-if run, ringed in the what-if colour (series 5)
// The motion is the outcome: the speed at every metre comes from the same energy account
// as outcome(). Ride structure (fixed-step precomputed ride, posOf, the view time scale)
// adapted from simulations/L05/SkateProblemScene.js. No controls in the canvas; never celebrates.

const DT = 1 / 240;            // s of road time per ride sample (precomputed once per state)
const VMIN = 1.0;              // m/s, the slowest a ride is drawn (so a stop never stalls)
const T_MAX = 4.6;             // s, the longest a state plays (busy() ends well under 6 s)
const X0 = 116;                // px of the start of the wet stretch (0 m)
const X1 = 652;                // px of the far end of the drawn road
const ROAD_Y = 382;            // the road's centre line
const DEPTH = 76;
const ROAD_TOP = ROAD_Y - DEPTH / 2, ROAD_BOT = ROAD_Y + DEPTH / 2;
const FAR_Y = ROAD_Y - 16;     // ground line of the far-lane car (its body clears the near car's roof)
const NEAR_Y = ROAD_Y + 32;    // ground line of the near-lane car
const CAR_L = 84;
const ROW_FAR = 274, ROW_NEAR = 309;        // pill rows above the cars
const CHIP_ROWS = [462, 501];               // chip rows under the road (row 0 shares the metre numbers' line; row 1 clears a row-0 chip)
const CHIP = 18;                            // chip text size
const CARD_X = 470, CARD2_X = 274, CARD_Y = 12;
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const SIZE = 20;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// up to 2 decimals, as the plugin fills {{}} slots: the scene's readings match the working's numbers
const fmt2 = (x) => String(Math.round(x * 100) / 100);
const fin = (v) => Number.isFinite(v);

// Each method's own account of the road: K(x) in J, and where its heat goes (wet / dry).
// The right methods and the dead end play the truth.
const MODEL_OF = {
  energy: 'truth', wetleft: 'truth', partway: 'truth', vuat: 'truth',
  fovm: 'fovm', alldry: 'alldry', allwet: 'allwet', wetall: 'allwet', linear: 'linear',
};

export class BrakeTestScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A level road seen from the side, with metre marks. The first part of the road is wet and shiny; after it the road is dry. Further on, a striped barrier stands at a closed railway level crossing. A car brakes from the start of the wet stretch toward the barrier. A panel at the top left reads the car\'s distance and speed. Cards at the top right show its energy as bars: kinetic energy K, heat made on the wet road and heat made on the dry road, with a dashed line for the energy it started with. When a method is tried, the near car follows that method, and so do its bars where the method keeps an energy account; if the method is wrong, an outlined car on the far lane and a second card marked really show what truly happens. A what-if choice adds a ringed car on the far lane with its own card.';

  static METHODS = {
    energy: { step: 's1' }, fovm: { step: 's1' }, vuat: { step: 's1' },
    alldry: { step: 's2' }, allwet: { step: 's2' }, wetleft: { step: 's2' },
    partway: { step: 's3' }, wetall: { step: 's3' }, linear: { step: 's3' },
  };

  static PARAMS = { m: 1000, u: 20, Fw: 3000, Fd: 4000, Lw: 24, xb: 48 };

  static UNITS = {
    K0: 'kJ', heatWet: 'kJ', Kwet: 'kJ', vWet: 'm/s', dryLen: 'm', stopAt: 'm', dryToBar: 'm',
    heatDryBar: 'kJ', heatBar: 'kJ', Kbar: 'kJ', vBar: 'm/s',
  };

  static LABELS = {
    K0: 'energy at the start', heatWet: 'heat on the wet road', Kwet: 'K after the wet road',
    vWet: 'speed leaving the wet road', dryLen: 'dry road needed', stopAt: 'stopping distance',
    dryToBar: 'dry road before the barrier', heatDryBar: 'heat on the dry road', heatBar: 'heat by the barrier',
    Kbar: 'K at the barrier', vBar: 'speed at the barrier',
  };

  /**
   * Pure. No method: the true world. method: what that method claims (same keys). vuat: { dead }.
   * from: { vWet } runs steps 2-3 from the learner's speed (ECF); from: { stopAt } feeds the linear method.
   * Energies in kJ (K0, Kwet, ...) and J (K0J, KwetJ, ...). Flags (noGrip, stopsOnWet, barrierOnWet, stopsShort)
   * are true or null, never false or 0. vWet is null where the car never leaves the wet stretch (stopsOnWet);
   * vBar is 0 where it stops before the barrier (stopsShort); other keys there are null.
   */
  static outcome(params = {}) {
    const p = { ...BrakeTestScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error(`brake outcome: param ${k} is not a number`);
      return v;
    };
    const m = n('m'), u = n('u'), Fw = n('Fw'), Fd = n('Fd'), Lw = n('Lw'), xb = n('xb');
    if (!(m > 0) || !(Fd > 0)) throw new Error('brake outcome: m and Fd must be > 0');
    if (u < 0 || Fw < 0 || Lw < 0 || xb <= 0) throw new Error('brake outcome: speeds, forces and lengths must be >= 0');
    if (method && !BrakeTestScene.METHODS[method]) throw new Error(`brake outcome: unknown method ${method}`);
    if (method === 'vuat') return { dead: 'no-time' };
    const kJ = (J) => (J == null ? null : J / 1000);
    const vOf = (J) => Math.sqrt((2 * Math.max(0, J)) / m);
    const ecf = (k) => (from[k] !== null && from[k] !== '' && Number.isFinite(Number(from[k])) ? Math.abs(Number(from[k])) : null);

    const K0J = 0.5 * m * u * u;
    const wetTakeJ = Fw * Lw;
    const noGrip = Fw === 0 ? true : null;

    // step 1: the wet stretch
    let stopsOnWet = Fw > 0 && K0J <= wetTakeJ;
    let KwetJ = stopsOnWet ? null : K0J - wetTakeJ;
    let heatWetJ = stopsOnWet ? K0J : wetTakeJ;
    let vWet = stopsOnWet ? null : vOf(KwetJ);
    let dv = Fw / m;
    if (method === 'fovm') {
      // the force taken as a drop in speed: v = u - F/m
      vWet = Math.max(0, u - dv);
      KwetJ = 0.5 * m * vWet * vWet;
      heatWetJ = K0J - KwetJ;
      stopsOnWet = false;
    }
    const fromV = ecf('vWet');
    if (fromV != null) {
      vWet = fromV;
      KwetJ = 0.5 * m * fromV * fromV;
      heatWetJ = Math.max(0, K0J - KwetJ);
      stopsOnWet = false;
    }
    // it never leaves the wet stretch: no speed there, so vWet stays null (the stopsOnWet flag says why)
    const v2Wet = vWet == null ? null : vWet * vWet;

    // step 2: where it stops
    let dryLen = stopsOnWet ? null : KwetJ / Fd;
    let stopAt = stopsOnWet ? K0J / Fw : Lw + dryLen;
    const trueStop = stopAt;
    if (method === 'alldry') { stopAt = K0J / Fd; dryLen = null; }
    if (method === 'allwet') { stopAt = Fw > 0 ? K0J / Fw : null; dryLen = null; }

    // step 3: the barrier
    const barrierOnWet = xb <= Lw;
    let dryToBar = barrierOnWet ? null : xb - Lw;
    let heatDryBarJ = null, heatBarJ, KbarJ;
    if (barrierOnWet) {
      heatBarJ = Fw * xb;
      KbarJ = K0J - heatBarJ;
    } else if (stopsOnWet) {
      heatBarJ = K0J; KbarJ = 0;
    } else {
      heatDryBarJ = Fd * dryToBar;
      heatBarJ = heatWetJ + heatDryBarJ;
      KbarJ = KwetJ - heatDryBarJ;
    }
    let fracBar = null, left = null, ahead = null, uAhead = null;
    if (method === 'wetall') {
      // the wet force taken over the whole way to the barrier
      heatBarJ = Fw * xb; KbarJ = K0J - heatBarJ; heatDryBarJ = null;
    }
    if (method === 'linear') {
      // speed taken as falling evenly with distance over the stopping distance
      const S = ecf('stopAt') ?? trueStop;
      stopAt = S;
      if (S > xb) {
        fracBar = xb / S; left = 1 - fracBar; ahead = S - xb; uAhead = u * ahead;
        const vb = u * left;
        KbarJ = 0.5 * m * vb * vb;
      } else KbarJ = 0;
      heatBarJ = K0J - KbarJ; heatDryBarJ = null;
    }
    let stopsShort = !(KbarJ > 1e-9);
    if (stopsShort) { KbarJ = null; heatDryBarJ = null; heatBarJ = null; }
    const vBar = KbarJ == null ? 0 : vOf(KbarJ);   // stops short: no speed at the barrier (the stopsShort flag says why)
    const v2Bar = vBar * vBar;
    const gap = stopAt == null ? null : trueStop - stopAt;

    return {
      K0: kJ(K0J), K0J, wetTake: kJ(wetTakeJ), wetTakeJ, heatWet: kJ(heatWetJ),
      Kwet: kJ(KwetJ), KwetJ, v2Wet, vWet, dv,
      dryLen, stopAt, gap, dryToBar,
      heatDryBar: kJ(heatDryBarJ), heatDryBarJ, heatBar: kJ(heatBarJ), heatBarJ,
      Kbar: kJ(KbarJ), KbarJ, v2Bar, vBar, fracBar, left, ahead, uAhead,
      noGrip, stopsOnWet: stopsOnWet ? true : null, barrierOnWet: barrierOnWet ? true : null, stopsShort: stopsShort ? true : null,
    };
  }

  constructor(container, config) {
    super(container, config);
    this._btCancels = [];
    this._btView = buildView(null);
    this._btT = this._btView.T;
    this._btKey = null;
    this._btSent = true;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    for (const cancel of this._btCancels) { try { cancel(); } catch { /* already gone */ } }
    this._btCancels = [];
    const v = buildView(state);
    this._btView = v;
    const play = !!state?.play && !reducedMotion() && v.T > 0;
    this._btT = play ? 0 : v.T;
    this._btKey = stateKey(state || {});
    this._btSent = false;
    if (!play) this._btSettle();
    this.animateFor?.(play ? v.T * 1000 + 600 : 400);
  }

  busy() { return !!this._btView && this._btT < this._btView.T; }

  /** The near car's body centre in scene units, for the plugin's celebrate(x, y). */
  heroPoint() {
    const v = this._btView;
    if (!v) return null;
    const at = posOf(v.near, this._btT, v.TS);
    return { x: v.S.toPx(at.x) - CAR_L / 2, y: NEAR_Y - 22 };
  }

  update(d) {
    if (!this._btView || this._btT >= this._btView.T) return;
    this._btT = Math.min(this._btView.T, this._btT + d);
    if (this._btT >= this._btView.T) this._btSettle();
  }

  _btSettle() {
    if (this._btSent || this._btKey == null) return;
    this._btSent = true;
    emitState(this, this._btKey);
  }

  // -- drawing -------------------------------------------------------------------------

  draw(ctx, c) {
    const v = this._btView;
    const t = this._btT;
    const settled = t >= v.T;
    const near = posOf(v.near, t, v.TS);
    const far = v.far && !v.far.dead ? posOf(v.far, t, v.TS) : null;
    drawBackdrop(ctx, c, 'dots', { setting: 'field' });
    this._btLand(ctx, c);
    this._btRoad(ctx, c, v, near, far);
    if (far) this._btCar(ctx, c, v, far, v.farKind);
    this._btCar(ctx, c, v, near, 'main');
    drawVignette(ctx, c, 0.55);
    this._btTrails(ctx, c, v, settled);
    this._btChips(ctx, c, v, settled);
    this._btPills(ctx, c, v, near, far, settled);
    this._btPanel(ctx, c, v, near, far);
    this._btCards(ctx, c, v, near, far);
    if (v.dead) this._btDead(ctx, c);
  }

  // The far fields: a hedge line and the grass verge, quiet behind the road.
  _btLand(ctx, c) {
    const leaf = mix(c.s3, c.setGroundFar, 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, ROAD_TOP);
    for (let x = 0; x <= W; x += 24) ctx.quadraticCurveTo(x + 12, ROAD_TOP - 30 - 6 * Math.sin(x * 0.05), x + 24, ROAD_TOP - 22);
    ctx.lineTo(W, ROAD_TOP); ctx.closePath();
    ctx.fillStyle = mix(leaf, c.bgSurface, 0.35); ctx.fill();
    const grass = mix(c.setGround, c.s3, 0.3);
    ctx.fillStyle = grass;
    ctx.fillRect(0, ROAD_TOP - 10, W, H - ROAD_TOP + 10);
    ctx.fillStyle = darken(grass, 0.08);
    ctx.fillRect(0, ROAD_BOT + 6, W, H - ROAD_BOT - 6);
    ctx.restore();
  }

  _btRoad(ctx, c, v, near, far) {
    const S = v.S;
    drawTrack(ctx, c, S, { kind: 'road', depth: DEPTH, ticks: false });
    // the wet stretch: a shiny band on each lane, as long as that lane's world makes it
    const band = (Lw, y0, y1, crossedTo) => {
      const xa = S.toPx(0), xe = S.toPx(Math.min(Lw, S.to));
      if (xe <= xa + 1) return;
      ctx.save();
      rr(ctx, xa, y0, xe - xa, y1 - y0, 4);
      ctx.fillStyle = alpha(mix(c.water, c.bgSurface, 0.2), 0.55); ctx.fill();
      ctx.clip();
      ctx.fillStyle = alpha(lighten(c.water, 0.55), 0.55);
      for (let x = xa + 10, i = 0; x < xe; x += 34, i++) {
        ctx.beginPath(); ctx.ellipse(x + (i % 2) * 9, y0 + (y1 - y0) * (0.35 + 0.3 * (i % 3) / 2), 11, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      }
      // where a car has already crossed it, the wet road is warm: heat made there
      const xc = Math.min(xe, crossedTo);
      if (xc > xa + 1) { ctx.fillStyle = alpha(c.s8, 0.12); ctx.fillRect(xa, y0, xc - xa, y1 - y0); }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = alpha(darken(c.water, 0.2), 0.8); ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(xe, y0 + 2); ctx.lineTo(xe, y1 - 2); ctx.stroke();
      ctx.restore();
    };
    const farLw = v.cmpWorld ? v.cmpWorld.P.Lw : v.P.Lw;
    band(farLw, ROAD_TOP + 2, ROAD_Y - 1, far ? S.toPx(far.x) : 0);
    band(v.P.Lw, ROAD_Y + 1, ROAD_BOT - 2, S.toPx(near.x));
    // the level crossing: a stop line, the rails just past it, and the striped barrier
    const xb = S.toPx(v.P.xb);
    ctx.save();
    // step 2 lifts the barrier: it is drawn faint, so the cars run on past it to their stop points
    if (v.liftBar) ctx.globalAlpha *= 0.28;
    rr(ctx, xb - 1, ROAD_TOP + 2, 7, DEPTH - 4, 2);
    ctx.fillStyle = alpha(c.bad, 0.85); ctx.fill();
    for (const dx of [16, 30]) {
      ctx.fillStyle = mix(c.label, c.bgDeep, 0.45);
      ctx.fillRect(xb + dx, ROAD_TOP - 4, 4, DEPTH + 8);
      ctx.fillStyle = alpha(lighten(c.label, 0.3), 0.5);
      ctx.fillRect(xb + dx, ROAD_TOP - 4, 1.5, DEPTH + 8);
    }
    drawBarrier(ctx, c, { x: xb + 22, y: ROAD_TOP + 4, w: 44, h: 60 });
    ctx.restore();
    // metre ticks along the near edge; numbers every 10 m where no chip sits
    ctx.save();
    ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.font = font(c, 700, 16, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = ROAD_BOT + 14;
    const busy = v.chips.filter((ch) => ch.row === 0).map((ch) => ch);
    for (let mtr = 0; mtr <= S.to + 1e-9; mtr += 5) {
      const x = S.toPx(mtr), major = mtr % 10 === 0;
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, ty + (major ? 10 : 5)); ctx.stroke();
      if (major && !busy.some((ch) => Math.abs(ch.x - x) < ch.w / 2 + 18)) {
        ctx.fillStyle = c.labelMuted;
        ctx.fillText(mtr === 0 ? '0 m' : String(mtr), x, CHIP_ROWS[0]);
      }
    }
    ctx.restore();
  }

  // One car at a ride position. kind: 'main' | 'ghost' | 'cmp'
  _btCar(ctx, c, v, at, kind) {
    const S = v.S;
    const nose = S.toPx(at.x);
    const cx = nose - CAR_L / 2;
    const gy = kind === 'main' ? NEAR_Y : FAR_Y;
    const P = kind === 'cmp' && v.cmpWorld ? v.cmpWorld.P : v.P;
    const model = kind === 'main' ? v.near.model : v.far.model;
    const spd = speedAt(model, at.x, P.m);
    if (kind === 'ghost') {
      ctx.save();
      ctx.globalAlpha *= 0.32;
      drawCar(ctx, c, { x: cx, y: gy, length: CAR_L, tone: 'label', roll: at.x });
      ctx.restore();
      ctx.save();
      carPath(ctx, cx, gy, CAR_L);
      ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    } else {
      drawCar(ctx, c, { x: cx, y: gy, length: CAR_L, tone: kind === 'cmp' ? 5 : 'gold', roll: at.x });
    }
    if (kind === 'cmp') {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, gy - 20, CAR_L * 0.62, 34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.restore();
    }
    // the speed arrow from the nose: its length is the speed
    if (spd > 0.15 && at.t < at.T) {
      const L = spd * 2.6;
      const y = gy - 26;
      ctx.save();
      ctx.strokeStyle = kind === 'ghost' ? alpha(c.label, 0.75) : kind === 'cmp' ? c.s5 : c.s1;
      ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 4; ctx.lineCap = 'round';
      if (kind === 'ghost') ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(nose + 4, y); ctx.lineTo(nose + 4 + L - 8, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(nose + 4 + L + 4, y); ctx.lineTo(nose + L - 8, y - 7); ctx.lineTo(nose + L - 8, y + 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // Past the barrier: where a run's brakes alone would have stopped it, as a dashed trail.
  _btTrails(ctx, c, v, settled) {
    if (!settled) return;
    for (const tr of v.trails) {
      const xa = v.S.toPx(tr.from), xe = v.S.toPx(tr.to);
      const y = tr.lane === 'near' ? NEAR_Y - 6 : FAR_Y - 6;
      ctx.save();
      ctx.setLineDash([5, 6]); ctx.lineCap = 'round';
      ctx.strokeStyle = tr.col(c); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(xa + 8, y); ctx.lineTo(xe, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(xe, y - 12); ctx.lineTo(xe, y + 6); ctx.stroke();
      ctx.restore();
    }
  }

  // Chips under the road: where the wet road ends, the barrier, and each stop point.
  _btChips(ctx, c, v, settled) {
    for (const ch of v.chips) {
      if (ch.settledOnly && !settled) continue;
      const bg = ch.bg(c);
      if (ch.dashed) {
        const { w, h } = chipSize(ctx, c, ch.text, CHIP, true);
        ctx.save();
        rr(ctx, ch.x - w / 2, ch.y - h / 2, w, h, h / 2);
        ctx.fillStyle = c.raised; ctx.fill();
        ctx.setLineDash([6, 4]); ctx.strokeStyle = c.label; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = font(c, 800, CHIP, true); ctx.fillStyle = c.label; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ch.text, ch.x, ch.y + 1);
        ctx.restore();
      } else pill(ctx, c, ch.text, ch.x, ch.y, { bg, size: CHIP, display: true });
      // a short leader up to the road edge
      ctx.save();
      ctx.strokeStyle = alpha(c.label, 0.6); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ch.at, ROAD_BOT + 2); ctx.lineTo(ch.at, ROAD_BOT + 10); ctx.stroke();
      ctx.restore();
    }
  }

  // Pills over the cars: "your method" / "really" / "what if", with the reading once settled.
  _btPills(ctx, c, v, near, far, settled) {
    const S = v.S;
    const put = (text, at, row, bg, ink) => {
      const { w } = chipSize(ctx, c, text, SIZE, true);
      const right = clamp(S.toPx(at.x) - 2, w + 8, W - 8);
      pill(ctx, c, text, right - w / 2, row, { bg, ink, size: SIZE, display: true });
    };
    const stopStep = v.step === 's2';
    const read = (ride, at, P) => {
      if (!settled) return '';
      if (v.liftBar && !ride.stopped) return ride.model.stopX == null ? 'does not stop' : `would stop at ${fmt2(ride.model.stopX)} m`;
      if (ride.hit && stopStep) return ride.model.stopX == null ? 'does not stop' : `would stop at ${fmt2(ride.model.stopX)} m`;
      if (ride.hit) return `${fmt2(speedAt(ride.model, at.x, P.m))} m/s at the barrier`;
      if (ride.stopped) return `stops at ${fmt2(ride.end)} m`;
      return `${fmt2(speedAt(ride.model, at.x, P.m))} m/s`;
    };
    const join = (a, b) => (b ? `${a}: ${b}` : a);
    const mainName = v.far && v.farKind === 'ghost' ? 'your method' : v.cmpWorld ? 'your problem' : '';
    // beside a ghost car both pill rows step up 8 px, so the "your method" pill clears the ghost's roof
    const lift = v.far && v.farKind === 'ghost' ? 8 : 0;
    if (!v.dead) {
      const r = read(v.near, near, v.P);
      const label = mainName ? join(mainName, r) : r;
      if (label) put(label, near, ROW_NEAR - lift, c.gold);
    }
    if (far) {
      if (v.farKind === 'ghost') put(join('really', read(v.far, far, v.P)), far, ROW_FAR - lift, c.label);
      else put(join('what if', read(v.far, far, v.cmpWorld.P)), far, ROW_FAR, c.s5);
    } else if (v.far?.dead) {
      pill(ctx, c, 'what if: a dead end', 380, ROW_FAR, { bg: c.s5, size: SIZE, display: true });
    }
  }

  // The read-out panel: distance and speed of each car, as it moves.
  _btPanel(ctx, c, v, near, far) {
    const x = 12, y = CARD_Y, w = 250;
    const two = !!far;
    const rows = 2;
    const h = 44 + rows * 34 + 8;
    ctx.save();
    rr(ctx, x, y + 4, w, h, 14); ctx.fillStyle = darken(c.raised, 0.3); ctx.fill();
    rr(ctx, x, y, w, h, 14); ctx.fillStyle = c.raised; ctx.fill();
    ctx.strokeStyle = mix(c.raised, c.stroke, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textBaseline = 'middle';
    const colA = two ? x + 146 : x + 200, colB = x + 238;
    ctx.font = font(c, 800, 18, true);
    ctx.textAlign = 'right';
    const mainHead = v.farKind === 'ghost' ? 'yours' : v.cmpWorld ? 'problem' : 'car';
    ctx.fillStyle = c.label; ctx.fillText(mainHead, colA, y + 24);
    if (two) { ctx.fillStyle = v.farKind === 'cmp' ? c.s5ink : c.label; ctx.fillText(v.farKind === 'cmp' ? 'what if' : 'really', colB, y + 24); }
    const nP = v.P, fP = v.cmpWorld ? v.cmpWorld.P : v.P;
    const line = (label, i, a, b) => {
      const ly = y + 56 + i * 34;
      ctx.textAlign = 'left'; ctx.font = font(c, 700, 17, true); ctx.fillStyle = c.labelMuted;
      ctx.fillText(label, x + 14, ly);
      ctx.textAlign = 'right'; ctx.font = font(c, 800, 19, true); ctx.fillStyle = c.label;
      ctx.fillText(a, colA, ly);
      if (two) { ctx.fillStyle = v.farKind === 'cmp' ? c.s5ink : c.label; ctx.fillText(b, colB, ly); }
    };
    const dist = (at) => `${fmt2(at.x)} m`;
    const sp = (ride, at, P) => `${fmt2(speedAt(ride.model, at.x, P.m))} m/s`;
    line('distance', 0, dist(near), far ? dist(far) : '');
    // a step-2 trap names only its stop distance: its own speed reading has no working on the sheet
    line('speed', 1, v.hideSpeed ? '' : sp(v.near, near, nP), far ? sp(v.far, far, fP) : '');
    ctx.restore();
  }

  // The energy cards: K, heat made on the wet road, heat made on the dry road (kJ), dashed start line.
  _btCards(ctx, c, v, near, far) {
    const bars = [
      { id: 'K', label: 'K', tone: 1 }, { id: 'hw', label: 'wet heat', tone: 8 }, { id: 'hd', label: 'dry heat', tone: 2 },
    ];
    const acc = (ride, at) => ride.model.acc(at.x);
    const a = acc(v.near, near);
    const b = far ? acc(v.far, far) : null;
    const K0n = v.near.model.K0, K0f = far ? v.far.model.K0 : 0;
    const max = Math.max(K0n, K0f, 1) / 1000 * 1.04;
    const two = !!far || !!v.far?.dead;
    const bh = 92;
    // a trap whose sheet has no energy account at the barrier (step-2 traps, linear) shows no method card
    if (!v.hideAcc) drawEnergyBars(ctx, c, {
      x: CARD_X, y: CARD_Y, h: bh, barW: 36, gap: 14, max, total: K0n / 1000, showValues: true, size: SIZE,
      title: v.farKind === 'ghost' ? 'your method, kJ' : v.cmpWorld ? 'your problem, kJ' : 'energy, kJ',
      bars, values: { K: a.K / 1000, hw: a.hw / 1000, hd: a.hd / 1000 },
    });
    if (!two) return;
    const isCmp = v.farKind === 'cmp' || !!v.far?.dead;
    const r2 = drawEnergyBars(ctx, c, {
      x: CARD2_X, y: CARD_Y, h: bh, barW: 36, gap: 14, max, total: (b ? K0f : K0n) / 1000, showValues: !!b, size: SIZE,
      title: isCmp ? 'what if, kJ' : 'really, kJ', bars,
      values: b ? { K: b.K / 1000, hw: b.hw / 1000, hd: b.hd / 1000 } : { K: 0, hw: 0, hd: 0 },
    });
    ctx.save();
    rr(ctx, r2.x0 - 4, r2.y0 - 4, r2.w + 8, r2.h + 8, 17);
    if (isCmp) { ctx.strokeStyle = c.s5; ctx.lineWidth = 3.5; }
    else { ctx.setLineDash([7, 5]); ctx.strokeStyle = c.label; ctx.lineWidth = 3; }
    ctx.stroke();
    ctx.restore();
  }

  // The dead end (v = u + at): a stopwatch with no reading.
  _btDead(ctx, c) {
    const x = 132, y = 196, r = 34;
    ctx.save();
    ctx.fillStyle = mix(c.label, c.bgSurface, 0.4);
    rr(ctx, x - 7, y - r - 14, 14, 12, 3); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = mix(c.label, c.bgSurface, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c.raised; ctx.fill();
    ctx.strokeStyle = c.label; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); ctx.lineTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9)); ctx.stroke();
    }
    ctx.font = font(c, 800, 30, true); ctx.fillStyle = c.warning; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 2);
    ctx.restore();
    pill(ctx, c, 'time on the wet road: not given', 190, 254, { bg: c.label, size: SIZE, display: true });
  }
}

// The car body's outline (the same rounded polygon drawCar fills), for the outlined "really" car.
function carPath(ctx, x, y, L) {
  const pts = [[-0.5, -0.1], [-0.5, -0.3], [-0.31, -0.33], [-0.22, -0.52], [0.07, -0.52], [0.24, -0.34], [0.48, -0.3], [0.5, -0.1]];
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * L, y + py * L) : ctx.moveTo(x + px * L, y + py * L)));
  ctx.closePath();
  for (const wx of [-0.31, 0.31]) { ctx.moveTo(x + wx * L + 0.105 * L, y - 0.105 * L); ctx.arc(x + wx * L, y - 0.105 * L, 0.105 * L, 0, Math.PI * 2); }
}

// -- the state -> view model (pure: no DOM, no clock, no random) -------------------------

function worldOf(params) {
  const P = { ...BrakeTestScene.PARAMS };
  if (isObj(params)) for (const [k, val] of Object.entries(params)) if (k in P && Number.isFinite(Number(val))) P[k] = Number(val);
  if (!(P.m > 0)) P.m = BrakeTestScene.PARAMS.m;
  if (!(P.Fd > 0)) P.Fd = BrakeTestScene.PARAMS.Fd;
  P.u = clamp(P.u, 0, 40);
  P.Fw = clamp(P.Fw, 0, 40000);
  P.Lw = clamp(P.Lw, 0, 100);
  P.xb = clamp(P.xb, 5, 110);
  return P;
}

const safeOutcome = (p) => { try { return BrakeTestScene.outcome(p); } catch { return null; } };

/** A method's account of the road: K(x) and the heat split (J), from the same rules as outcome(). */
function modelOf(P, method) {
  const kind = MODEL_OF[method] || 'truth';
  const { m, u, Fw, Fd, Lw } = P;
  const K0 = 0.5 * m * u * u;
  const kOfV = (v) => 0.5 * m * v * v;
  let acc;
  if (kind === 'fovm') {
    const vw = Math.max(0, u - Fw / m), Kw = kOfV(vw);
    acc = (x) => {
      if (x <= Lw) { const v = Lw > 0 ? u - (Fw / m) * (x / Lw) : vw; const K = kOfV(Math.max(0, v)); return { K, hw: K0 - K, hd: 0 }; }
      const hd = Math.min(Kw, Fd * (x - Lw));
      return { K: Kw - Fd * (x - Lw), hw: K0 - Kw, hd };
    };
  } else if (kind === 'alldry') {
    acc = (x) => ({ K: K0 - Fd * x, hw: 0, hd: Math.min(K0, Fd * x) });
  } else if (kind === 'allwet') {
    acc = (x) => ({ K: K0 - Fw * x, hw: Math.min(K0, Fw * x), hd: 0 });
  } else if (kind === 'linear') {
    const truth = safeOutcome(P);
    const Sd = truth && fin(truth.stopAt) ? truth.stopAt : 1;
    const Kx = (x) => (x >= Sd ? 0 : kOfV(u * (1 - x / Sd)));
    acc = (x) => { const kw = Kx(Math.min(x, Lw)); const K = Kx(x); return { K: x >= Sd ? -1 : K, hw: K0 - kw, hd: kw - Math.max(0, K) }; };
  } else {
    acc = (x) => {
      const hw = Fw * Math.min(x, Lw), hd = Fd * Math.max(0, x - Lw);
      const K = K0 - hw - hd;
      return { K, hw: Math.min(K0, hw), hd: Math.max(0, Math.min(K0 - Math.min(K0, hw), hd)) };
    };
  }
  // where this account's brakes alone would stop the car (no barrier), or null: it never stops
  let stopX = null;
  if (acc(0).K <= 0) stopX = 0;
  else {
    for (let x = 0.5; x <= 400; x += 0.5) {
      if (acc(x).K <= 0) {
        let lo = x - 0.5, hi = x;
        for (let i = 0; i < 40; i += 1) { const mid = (lo + hi) / 2; if (acc(mid).K > 0) lo = mid; else hi = mid; }
        stopX = hi; break;
      }
    }
  }
  const clampAcc = (x) => { const a = acc(x); return { K: Math.max(0, a.K), hw: Math.max(0, a.hw), hd: Math.max(0, a.hd), rawK: a.K }; };
  return { kind, K0, stopX, acc: clampAcc, K: (x) => acc(x).K };
}

function speedAt(model, x, m) {
  return Math.sqrt((2 * Math.max(0, model.K(x))) / m);
}

/** Integrate one ride on a fixed step from 0 m toward x1 (m): until it stops, reaches x1 or hits the barrier. */
function ride(model, P, x1, xb) {
  const xs = [0];
  let x = 0, t = 0, stopped = false;
  const end = Math.min(x1, xb);
  if (end > 0.01 && model.K(0) > 0) {
    while (x < end - 1e-6 && t < 40) {
      const v = Math.max(VMIN, speedAt(model, x, P.m));
      let xn = Math.min(end, x + v * DT);
      if (model.K(xn) <= 0) {
        let lo = x, hi = xn;
        for (let i = 0; i < 30; i += 1) { const mid = (lo + hi) / 2; if (model.K(mid) > 0) lo = mid; else hi = mid; }
        xn = lo; stopped = true;
      }
      x = xn; t += DT; xs.push(x);
      if (stopped) break;
    }
  }
  if (!stopped && model.K(x) <= 1e-6) stopped = true;
  const hit = !stopped && x >= xb - 1e-6;
  return { xs, T: (xs.length - 1) * DT, end: x, stopped, hit, model };
}

function posOf(r, t, TS) {
  const rt = Math.min(r.T, t * TS);
  const f = rt / DT;
  const i = Math.min(r.xs.length - 1, Math.floor(f));
  const j = Math.min(r.xs.length - 1, i + 1);
  const x = r.xs[i] + (r.xs[j] - r.xs[i]) * (f - i);
  return { x: rt >= r.T ? r.end : x, t: rt, T: r.T };
}

const near0 = (a, b) => (a == null && b == null) || (fin(a) && fin(b) && Math.abs(a - b) < 1e-6);
function differs(a, b) {
  if (!a || !b) return false;
  return ['vWet', 'stopAt', 'vBar', 'heatWet', 'heatBar'].some((k) => !near0(a[k], b[k]));
}

// Where a step's run ends (m): s1 the end of the wet road; s2, s3 and the end the barrier (or the stop).
const segEnd = (step, P) => (step === 's1' ? P.Lw : Infinity);

/** Every order of 0..n-1 (n is at most 5 here). */
function perms(n) {
  const out = [];
  const go = (pre, rest) => {
    if (!rest.length) { out.push(pre); return; }
    rest.forEach((r, i) => go([...pre, r], [...rest.slice(0, i), ...rest.slice(i + 1)]));
  };
  go([], [...Array(n).keys()]);
  return out;
}

/** The whole view for one state: worlds, rides, the road scale, chips and trails. */
function buildView(St) {
  const st = isObj(St) ? St : {};
  const P = worldOf(st.params);
  const truth = safeOutcome(P);
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && BrakeTestScene.METHODS[st.run.method] ? st.run.method : null;
  const tModel = modelOf(P, null);
  const step = method ? BrakeTestScene.METHODS[method].step : null;
  const claim = method ? safeOutcome({ ...P, method }) : null;
  const dead = claim && typeof claim.dead === 'string' ? claim.dead : null;
  const cs = isObj(st.compare) ? st.compare : null;
  const cm = cs && BrakeTestScene.METHODS[cs.method] ? cs.method : null;
  const cmClaim = cm ? safeOutcome({ ...P, method: cm }) : null;
  const Pc = !cm && cs && isObj(cs.params) ? worldOf({ ...P, ...cs.params }) : null;
  const cmpWorld = cm ? { P, truth } : Pc ? { P: Pc, truth: safeOutcome(Pc) } : null;
  // Step 2 asks where the car would stop if the barrier were not there: the barrier is lifted and every
  // run goes on to its own stop point, so no barrier reading (part c) shows before step 3.
  const liftBar = (method ? step : cm ? BrakeTestScene.METHODS[cm].step : upTo) === 's2';

  // the road scale: room for the barrier and every stop point named on screen
  const stops = [];
  const showStops = (method && step !== 's1') || upTo === 'end' || upTo === 's3';
  if (showStops && truth && fin(truth.stopAt)) stops.push(truth.stopAt);
  if (method && claim && !dead && step === 's2' && fin(claim.stopAt)) stops.push(claim.stopAt);
  if (liftBar && cmClaim && fin(cmClaim.stopAt)) stops.push(cmClaim.stopAt);
  if (Pc && cmpWorld.truth && fin(cmpWorld.truth.stopAt)) stops.push(cmpWorld.truth.stopAt);
  if (Pc && Pc.Lw !== P.Lw) stops.push(Pc.Lw);
  const span = clamp(Math.max(P.xb + 10, ...stops.map((s) => s + 6)), 50, 130);
  const S = trackSpec({ from: 0, to: span, x0: X0, x1: X1, y: ROAD_Y });

  // the rides; with the barrier lifted a run that never stops leaves the drawn road at its end
  const reach = (x1) => (liftBar ? Math.min(x1, span) : x1);
  const barOf = (Pw) => (liftBar ? Infinity : Pw.xb);
  let near, far = null, farKind = null;
  if (method) {
    if (dead) near = ride(tModel, P, 0, P.xb);
    else {
      near = ride(modelOf(P, method), P, reach(segEnd(step, P)), barOf(P));
      if (differs(claim, truth)) { far = ride(tModel, P, reach(segEnd(step, P)), barOf(P)); farKind = 'ghost'; }
    }
  } else if (upTo === 'end' || upTo === 's3') {
    near = ride(tModel, P, reach(Infinity), barOf(P));
  } else if (upTo === 's2') {
    near = ride(tModel, P, reach(P.Lw), barOf(P));
  } else {
    near = ride(tModel, P, 0, P.xb);
  }

  // the what-if run on the far lane
  if (cm) {
    if (cmClaim && typeof cmClaim.dead === 'string') far = { dead: cmClaim.dead };
    else far = ride(modelOf(P, cm), P, reach(segEnd(BrakeTestScene.METHODS[cm].step, P)), barOf(P));
    farKind = 'cmp';
  } else if (Pc) {
    const s = method ? step : upTo;
    far = ride(modelOf(Pc, null), Pc, reach(s === 's1' ? Pc.Lw : Infinity), barOf(Pc));
    farKind = 'cmp';
  }

  // chips under the road: where the wet road ends, the barrier, then each stop point (short: the pills say whose)
  const chips = [];
  // A what-if wet end adds a fifth, long chip to a crowded stretch. There the chips are sized nearer their
  // drawn width, queued, and laid out in the order that keeps every chip closest to its own mark.
  const wiWet = !!(Pc && Pc.Lw !== P.Lw && Pc.Lw > 0 && Pc.Lw < span);
  const queue = [];
  const put1 = (into, req, text) => {
    const { m, rows, opts } = req;
    const at = S.toPx(m);
    const w = text.length * CHIP * (wiWet ? 0.47 : 0.6) + 30;
    const lo = w / 2 + 6, hi = W - w / 2 - 6;
    const free = (row, x) => !into.some((ch) => ch.row === row && Math.abs(ch.x - x) < (ch.w + w) / 2 + 8);
    const x0 = clamp(at, lo, hi);
    for (let d = 0; d <= 240; d += 6) {
      for (const r of rows) for (const x of d ? [x0 + d, x0 - d] : [x0]) {
        if (x >= lo && x <= hi && free(r, x)) { into.push({ text, x, y: CHIP_ROWS[r], row: r, w, at, ...opts }); return d; }
      }
    }
    into.push({ text, x: x0, y: CHIP_ROWS[rows[0]], row: rows[0], w, at, ...opts });
    return 1e6;
  };
  const place = (text, m, rows, opts = {}) => {
    if (wiWet) queue.push({ texts: [text], m, rows, opts });
    else put1(chips, { m, rows, opts }, text);
  };
  if (P.Lw > 0 && P.Lw < span) place(`wet to ${fmt2(P.Lw)} m`, P.Lw, [0, 1], { bg: (c) => mix(c.water, c.raised, 0.55) });
  place(liftBar ? `barrier lifted, ${fmt2(P.xb)} m` : `barrier ${fmt2(P.xb)} m`, P.xb, [0, 1], { bg: (c) => mix(c.bad, c.raised, 0.6) });
  const trails = [];
  const ghost = farKind === 'ghost';
  if (showStops && truth && fin(truth.stopAt)) {
    place(`${fmt2(truth.stopAt)} m`, truth.stopAt, [1, 0], ghost ? { bg: (c) => c.raised, dashed: true, settledOnly: true } : { bg: (c) => c.gold, settledOnly: true });
    if (truth.stopAt > P.xb && !liftBar) trails.push({ from: P.xb, to: truth.stopAt, lane: ghost ? 'far' : 'near', col: (c) => (ghost ? alpha(c.label, 0.75) : darken(c.gold, 0.2)) });
    if (ghost && step === 's2' && claim && fin(claim.stopAt)) {
      place(`${fmt2(claim.stopAt)} m`, claim.stopAt, [1, 0], { bg: (c) => c.gold, settledOnly: true });
      if (claim.stopAt > P.xb && !liftBar) trails.push({ from: P.xb, to: claim.stopAt, lane: 'near', col: (c) => darken(c.gold, 0.2) });
    }
  }
  if (farKind === 'cmp' && Pc && cmpWorld.truth && fin(cmpWorld.truth.stopAt) && showStops) {
    const ts = cmpWorld.truth.stopAt;
    place(`${fmt2(ts)} m`, ts, [1, 0], { bg: (c) => c.s5, settledOnly: true });
    if (ts > cmpWorld.P.xb && !liftBar) trails.push({ from: cmpWorld.P.xb, to: ts, lane: 'far', col: (c) => c.s5 });
  }

  // the what-if lane's own wet end, when the lever changed it; shortened to "wet to X m" (in the
  // what-if colour) only where the full chip would sit far from its mark
  if (wiWet) {
    queue.push({ texts: [`what if: wet to ${fmt2(Pc.Lw)} m`, `wet to ${fmt2(Pc.Lw)} m`], m: Pc.Lw, rows: [0, 1], opts: { bg: (c) => c.s5 } });
    let best = null;
    for (const ti of [0, 1]) {
      for (const order of perms(queue.length)) {
        const into = [];
        let worst = 0, sum = 0;
        for (const i of order) { const q = queue[i]; const d = put1(into, q, q.texts[Math.min(ti, q.texts.length - 1)]); worst = Math.max(worst, d); sum += d; }
        if (!best || worst < best.worst || (worst === best.worst && sum < best.sum)) best = { worst, sum, into };
      }
      if (best.worst <= 48) break;
    }
    chips.push(...best.into);
  }

  const longest = Math.max(near.T, far && !far.dead ? far.T : 0);
  const TS = Math.max(1, longest / T_MAX);
  const hideAcc = ghost && (step === 's2' || method === 'linear');
  const hideSpeed = ghost && step === 's2';
  return { P, truth, upTo, step, near, far, farKind, cmpWorld, dead, claim, S, chips, trails, TS, T: longest / TS, hideAcc, hideSpeed, liftBar };
}
