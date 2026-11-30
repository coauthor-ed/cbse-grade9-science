/**
 * AthleteRoundTripScene - predict blk-l02-s3 (setup) and explain blk-l02-s4 (1 beat, what-if grid
 * g-l02-roundtrip). Thin file over AthleteRunScene.
 * Setup (hostRole 'setup' or beat MAX_SAFE_INTEGER): she runs O to A (100 m) and back to O once,
 *   then rests at O facing back. Ruler shows only O and 100 m; no arrow, ribbon or answer.
 * b0 (explain): the same run; the ribbon traces her path out and back (200 m) while the dashed
 *   displacement arrow always joins O to where she is: it grows to 100 m at A, then shrinks as
 *   she returns and ends as a dot at O labelled "0 m". Ribbon label "200 m".
 * Worlds (P-144): params turn (m, where she turns, A = 100), end (m, where she stops on the
 *   last way back; end = turn means she never turns back) and laps (runs out to the turn
 *   and back laps times; the last lap ends at end). Pure static outcome() gives dist and
 *   disp in m. Each lap draws its own ribbon row, so two laps show two ribbons. Everything
 *   drawn comes from the params; aria follows the world.
 * ASCII only.
 */
import { AthleteRunScene } from './AthleteRunScene.js';
import { drawBackdrop, clamp01, popAt } from 'simulations/base/kit/SimLook.js';

const { GO, RIB_OUT, RIB_BACK } = AthleteRunScene.L;

const BOOK = { turn: 100, end: 0, laps: 1 };
const S_PER_M = 3.6 / 200;           // s of screen time per metre run (200 m in 3.6 s)
const r1 = (n) => Math.round(n * 10) / 10;

/** The legs of a run: [{ from, to }] in metres along the track. */
function legsOf(P) {
  const legs = [];
  for (let i = 0; i < P.laps; i++) {
    legs.push({ from: 0, to: P.turn });
    const back = i < P.laps - 1 ? 0 : P.end;
    if (back !== P.turn) legs.push({ from: P.turn, to: back });
  }
  return legs;
}

export class AthleteRoundTripScene extends AthleteRunScene {
  static MODE = 'roundtrip';
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];

  /** Pure: dist = (laps - 1) x 2 x turn + turn + (turn - end), disp = end (both in m). */
  static outcome({ turn = BOOK.turn, end = BOOK.end, laps = BOOK.laps } = {}) {
    const T = Number(turn), E = Number(end), L = Math.round(Number(laps));
    if (!(T > 0) || !(L >= 1) || !(E >= 0 && E <= T)) return { dist: null, disp: null };
    return { dist: r1((L - 1) * 2 * T + T + (T - E)), disp: r1(E) };
  }

  static WORLDS = {
    book: { label: { en: 'to A and back to O' }, params: { turn: 100, end: 0, laps: 1 } },
    stop70: { label: { en: 'stops at 70 m' }, params: { turn: 100, end: 70, laps: 1 } },
    toA: { label: { en: 'runs only to A' }, params: { turn: 100, end: 100, laps: 1 } },
    twice: { label: { en: 'to A and back twice' }, params: { turn: 100, end: 0, laps: 2 } },
  };

  static ariaFor(p = BOOK) {
    const P = { ...BOOK, ...p }, o = AthleteRoundTripScene.outcome(P);
    const run = P.end === P.turn ? 'runs from O to A, ' + P.turn + ' metres away, and stops there.'
      : (P.laps > 1 ? 'runs from O to A, ' + P.turn + ' metres away, and back to O, ' + P.laps + ' times, and stops at ' + (P.end === 0 ? 'O.' : P.end + ' metres.')
        : 'runs from O to A, ' + P.turn + ' metres away, and back to ' + (P.end === 0 ? 'O.' : P.end + ' metres from O.'));
    return 'The athlete ' + run + ' The ribbon traces her whole path: ' + o.dist + ' metres. The displacement arrow joins O to where she stops: ' + o.disp + ' metres.';
  }
  /** Setup (predict) view: the run only; no ribbon, arrow, distance or displacement. */
  static SETUP_ARIA = 'An athlete runs on a straight track from O to A, 100 metres away. Then she turns and runs back along the same track and stops at O.';
  static ARIA_LABEL = AthleteRoundTripScene.SETUP_ARIA;

  constructor(container, config) {
    super(container, config);
    this.setParams(BOOK);
  }

  setParams(p) {
    this.params = { ...BOOK, ...this.params, ...p };
    this.params.laps = Math.max(1, Math.round(this.params.laps));
    this.out = AthleteRoundTripScene.outcome(this.params);
    this.legs = legsOf(this.params);
    this.total = this.legs.reduce((s, g) => s + Math.abs(g.to - g.from), 0);
  }
  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k]))) p[k] = Number(rest[k]);
    this.setParams(p);
    this._k.age = 0;                       // replay the run in the new world
    this.syncAria();
    this.animateFor?.((GO + this.total * S_PER_M + 1) * 1000);
  }
  worldValues() { return { ...super.worldValues?.(), ...this.params, ...this.out }; }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = this.isSetup() ? AthleteRoundTripScene.SETUP_ARIA : AthleteRoundTripScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }

  runS() { return this.total * S_PER_M; }
  busy() { return this.age < GO + this.runS() + 0.9; }

  /** { m, facing } after d metres of the run. */
  at(d) {
    let left = d, last = this.legs[this.legs.length - 1];
    for (const g of this.legs) {
      const len = Math.abs(g.to - g.from), dir = Math.sign(g.to - g.from) || 1;
      if (left <= len) return { m: g.from + dir * left, facing: dir };
      left -= len;
    }
    return { m: last.to, facing: Math.sign(last.to - last.from) || 1 };
  }

  /** Ribbon rows: one lap keeps the base rows; two or more laps stack thinner rows. */
  rows() {
    const n = this.params.laps;
    if (n <= 1) return [{ out: RIB_OUT, back: RIB_BACK, w: 18 }];
    const top = 52, bot = 126, gap = (bot - top) / (2 * n - 1);
    const out = [];
    for (let i = 0; i < n; i++) out.push({ out: bot - 2 * i * gap, back: bot - (2 * i + 1) * gap, w: 12 });
    return out;
  }

  /** One lap's ribbon: out lane O->turn, the half turn, back lane turn->back; dd metres traced. */
  lapRibbon(ctx, c, row, back, dd) {
    if (dd <= 0) return;
    const spec = this.spec(), T = this.params.turn, xT = spec.toPx(T), r = (row.out - row.back) / 2, col = c.s7;
    const path = (g) => {
      g.beginPath();
      g.moveTo(spec.toPx(0), row.out);
      g.lineTo(spec.toPx(Math.min(dd, T)), row.out);
      if (dd > T && back < T) {
        g.arc(xT, row.back + r, r, Math.PI / 2, -Math.PI / 2, true);
        g.lineTo(spec.toPx(Math.max(back, T - (dd - T))), row.back);
      }
    };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(ctx); ctx.strokeStyle = c.s7ink; ctx.globalAlpha *= 0.55; ctx.lineWidth = row.w + 4; ctx.stroke();
    ctx.globalAlpha = 1;
    path(ctx); ctx.strokeStyle = col; ctx.lineWidth = row.w; ctx.stroke();
    ctx.restore();
  }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    const setup = this.isSetup(), P = this.params, o = this.out;
    const tEnd = GO + this.runS();
    const d = clamp01((this.age - GO) / Math.max(0.01, this.runS())) * this.total, done = d >= this.total - 1e-6;
    const moving = this.age > GO && !done;
    const pos = this.at(d);
    this.drawTrack(ctx, c, { letters: ['A'], every: setup ? 100 : 10 });
    if (!setup) {
      const rows = this.rows();
      if (P.laps <= 1 && !(P.end < P.turn)) {
        this.drawRibbon(ctx, c, { end: P.turn, d: Math.min(d, P.turn) });
      } else if (P.laps <= 1) {
        this.drawRibbon(ctx, c, { end: P.end, d });
      } else {
        for (let i = 0; i < P.laps; i++) {
          const back = i < P.laps - 1 ? 0 : P.end;
          this.lapRibbon(ctx, c, rows[i], back, d - i * 2 * P.turn);
        }
      }
      const labY = P.laps <= 1 ? RIB_BACK - 34 : 26;
      this.ribbonLabel(ctx, c, o.dist + ' m', 340, P.end >= P.turn ? RIB_OUT - 40 : labY, popAt(this.age, tEnd), { size: 30 });
      this.sArrow(ctx, c, pos.m, done ? o.disp + ' m' : Math.round(pos.m) + ' m', { size: done && o.disp === 0 ? 32 : 28 });
    }
    this.drawAthlete(ctx, c, pos.m, { facing: pos.facing, dist: d, moving });
  }
}
