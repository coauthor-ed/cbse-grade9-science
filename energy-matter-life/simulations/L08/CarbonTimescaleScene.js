// CarbonTimescaleScene.js - blk-l08-s10, "Two Clocks, Still Running".
//
// The closing board of the carbon lesson, and the one scene in the chapter that must show two
// rates in a single frame: a FAST ring on the left whose dot laps it three times while a SLOW arc
// on the right creeps eight degrees, and behind both an unnumbered line whose head climbs the
// board. On beat 1 the SLOW marker steps back out of its buried mark along the arc, tagged
// `backwards`, while the fast ring carries on - the loop being run in reverse, with no verdict
// printed anywhere. On beat 2 both are left running and nothing at all is added.
//
// What this file deliberately does not print (see the stub): no sentence of the slide's prose, no
// fifth name, nothing attached to `nitrogen`, no ppm, no percentage, no year, and no axis on the
// line behind. That line is a schematic; the printed graph with its axes is KeelingCurveScene,
// a separate file on s07. `Run the clocks` is the only control.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  ZONES, alpha, mix, lighten, inkOn, pill, chipRow, leader,
  inOutSine, drawBackdrop,
} from 'simulations/base/kit/SimLook.js';

// --- the board, in design-space px. All internal; none of it is printed. -------------------
const BOARD = ZONES.heroWide;                     // 16,80 648x360

// The FAST ring: a full circle in the air, a dot going round it three times a run.
const FAST = { cx: 208, cy: 216, r: 98, deg: 135 };   // 3 laps in 8 s

// The SLOW arc: the same track drawn at the same size, but its lower stretch lies in a cutaway
// of ground instead of in the air, and the marker sits in that buried part until beat 1 steps it
// back out. The cutaway is local to this clock - the fast loop has nothing under it at all, which
// is the asymmetry the slide makes.
const SLOW = { cx: 468, cy: 254, r: 110, deg: 1.0 };   // 8 of 360 deg in the same 8 s
const CUT_HALF = 128;         // the cutaway's half width, a little wider than the clock
const SLOW_BURIED = 180;      // the marker's start: six o'clock, in the ground
const SLOW_AIR = 90;          // where the backwards step lands it: three o'clock
const GROUND_Y = 326;         // one ground line, below the fast ring and across the slow arc

// The stretch of the slow track that lies below the ground line, solved from the geometry so the
// dashed part and the ground can never drift apart.
const _buriedHalf = (Math.asin((GROUND_Y - SLOW.cy) / SLOW.r) * 180) / Math.PI;
// How much of the slow track is drawn as the arc. The FAST loop is a closed ring because it comes
// back round; the SLOW one is an open arc, because this slide's point is that it does not.
const ARC_SPAN = 200;

// The line behind: a fixed rising path the head runs, from the board's low left to its high right.
const LINE = { x0: 30, y0: 404, x1: 652, y1: 130, pow: 1.45 };
const LINE_LAP_S = 20;        // the head takes 20 s to cross the board
const TAIL_U = 0.34;          // the tail is a third of the path long
const HEAD_IN = 0.035;        // the head fades in over this much of the path (its own tail length)

// One entry per beat of blk-l08-s10, in the slide's own order.
const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const S_BACK = 1;

// The four cycle names, in the stub's own order, so `carbon` lands in the middle of the row.
const NAMES = [
  { text: 'water', on: false },
  { text: 'carbon', on: true },     // the only one with a leader, and it lands between the clocks
  { text: 'oxygen', on: false },
  { text: 'nitrogen', on: false },  // nothing at all is attached to this one
];

/** The point on a clock at `deg` clockwise from twelve. */
function at(c, deg, rad = c.r) {
  const a = (deg * Math.PI) / 180;
  return { x: c.cx + rad * Math.sin(a), y: c.cy - rad * Math.cos(a) };
}

/** A point on the rising line's path, `u` from 0 (low left) to 1 (high right). */
function lineAt(u) {
  const t = Math.max(0, Math.min(1, u));
  return { x: LINE.x0 + (LINE.x1 - LINE.x0) * t, y: LINE.y0 + (LINE.y1 - LINE.y0) * t ** LINE.pow };
}

/** The part of the slow clock's track that is in the air: all of it but the buried stretch. */
const ARC_FROM = 180 - ARC_SPAN / 2;     // the drawn arc, the top 200 degrees of the loop
const ARC_TO = 180 + ARC_SPAN / 2;
// the stretch of the arc that lies below the ground line, solved from the geometry so the dashed
// part and the ground can never drift apart
const BURIED_FROM = 180 - _buriedHalf;
const BURIED_TO = 180 + _buriedHalf;

export class CarbonTimescaleScene extends SimScene {
  static BEAT_STEP_MAP = MAP;
  static NOTE_STAGE = 0;                    // one muted line at the foot, on every beat
  static CONTINUOUS = true;                 // the two clocks and the climbing line are the slide's last image: the picture never completes
  static ARIA_LABEL = 'Two clocks side by side on one board, with a line climbing behind them. '
    + 'The fast clock on the left is a ring whose marked dot goes round it several times; the slow '
    + 'clock on the right is an arc whose dot barely moves along it. On the second beat the slow '
    + 'clock\'s dot steps back out of the ground along the arc, in the opposite direction to the '
    + 'one the loop runs, while the fast clock carries on. Four names sit across the top: water, '
    + 'carbon, oxygen and nitrogen. Nothing on the board carries a number.';
  static CONTROLS = [
    { type: 'button', id: 'run', label: 'Run the clocks' },
  ];

  constructor(container, config) {
    super(container, config);
    this._fast = 0;            // degrees travelled round the FAST ring
    this._slow = SLOW_BURIED;  // the SLOW marker's angle, which only ever decreases (backwards)
    this._u = 0;               // the line head's position along its path, 0..1
    this._going = false;       // have the clocks been started
    this._step = null;         // { t, from } while the backwards step eases
    this._stepped = false;     // has the backwards step already played
    this._reversed = false;    // has the marker been put back out of the ground, and stayed out
  }

  noteRows() {
    return [{ text: 'the line behind the clocks has no axis, no numbers and no dates on purpose' }];
  }

  enter(stage) {
    this._step = null;
    this._stepped = false;
    // Beat 0 is the state the whole slide describes and it must be watchable at once, so the
    // clocks are already ticking there. Beats 1 and 2 are the same running board.
    this._going = true;
    if (stage === S_BACK) this.after(0.6, () => this._stepBack());
    this.requestUiUpdate?.();
  }

  // -- the run --------------------------------------------------------------------------------

  /** The one control. Replays the whole board from its start. */
  _start() {
    this._going = true;
    this._step = null;
    this._reversed = false;
    this._stepped = this.stage !== S_BACK;
    this._fast = 0;
    this._slow = SLOW_BURIED;
    this._u = 0;
    if (this.stage === S_BACK) this.after(0.6, () => this._stepBack());
    this.animateFor?.(1200);
    this.requestUiUpdate?.();
  }

  /** The marker steps back along the arc, out of the buried part and into the air. */
  _stepBack() {
    if (this._stepped) return;
    this._stepped = true;
    this._step = { t: 0, from: this._slow };
    this.animateFor?.(3400);
  }

  get _backwards() { return this._reversed; }

  update(d) {
    if (!this._going) return;
    this._fast = (this._fast + FAST.deg * d) % 360;
    this._u = (this._u + d / LINE_LAP_S) % 1;
    const s = this._step;
    if (s) {
      s.t += d;
      const g = Math.min(1, s.t / 2.6);
      this._slow = s.from - (s.from - SLOW_AIR) * inOutSine(g);
      if (g >= 1) { this._slow = SLOW_AIR; this._step = null; this._reversed = true; }
    } else if (this._reversed) {
      // The loop's own way round, once the marker is out of the ground: 1 deg/s, which in any
      // seconds a learner watches is barely a mark, and held at the far end of the drawn arc so
      // the marker never walks off the track. Before that the slow loop is not running forwards at
      // all - the beat-1 step is the only thing that moves it, and a marker that climbed out of the
      // ground by itself over a long idle would spoil the step this slide is about.
      this._slow = Math.min(ARC_TO - 3, this._slow + SLOW.deg * d);
    }
  }

  busy() { return !!this._step; }

  // -- input ----------------------------------------------------------------------------------

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'run') this._start();
  }

  /** The one control's affordance on a phone: tap either clock face. */
  pointerDown(p) {
    const onFast = Math.hypot(p.x - FAST.cx, p.y - FAST.cy) < FAST.r + 14;
    const onSlow = Math.hypot(p.x - SLOW.cx, p.y - SLOW.cy) < SLOW.r + 14;
    if (!onFast && !onSlow) return;
    this._start();
    this.animateFor?.(800);
  }

  // -- drawing --------------------------------------------------------------------------------

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');
    this._line(ctx, c);
    // Both clock faces go down first, so the ground paints over the part of the slow one that is
    // under it: nothing of the fast loop is ever buried, and nothing of the slow loop's face shows
    // through the soil.
    this._face(ctx, c, FAST, c.accent);
    this._face(ctx, c, SLOW, c.gold);
    this._ground(ctx, c);
    this._fastClock(ctx, c);
    this._slowClock(ctx, c);
    this._names(ctx, c);
  }

  /** The unnumbered line behind both clocks: a head climbing a fixed path, with a fading tail. */
  _line(ctx, c) {
    // The whole path, faint and unnumbered: this is the line the stub puts behind the clocks.
    ctx.strokeStyle = alpha(mix(c.accent, c.label, 0.5), 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const p = lineAt(i / 60);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    const tail = Math.max(0, this._u - TAIL_U);
    // The tail is drawn as a run of short chords so it can fade along its length rather than
    // being a flat stroke that starts and stops.
    const n = 26;
    for (let i = 0; i < n; i++) {
      const u0 = tail + ((this._u - tail) * i) / n;
      const u1 = tail + ((this._u - tail) * (i + 1)) / n;
      const a = lineAt(u0);
      const b = lineAt(u1);
      const k = 0.26 + 0.6 * ((i + 1) / n) ** 1.4;
      ctx.strokeStyle = alpha(mix(c.accent, c.label, 0.4), k);
      ctx.lineWidth = 2.5 + 4 * ((i + 1) / n);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    const h = lineAt(this._u);
    // The head fades in over the first few percent of the path, which is exactly its own tail
    // length, so the hand-off off the top of the board is invisible.
    const fade = Math.min(1, this._u / HEAD_IN);
    if (fade > 0) {
      ctx.fillStyle = alpha(mix(c.accent, c.label, 0.35), fade);
      ctx.beginPath();
      ctx.arc(h.x, h.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * The cutaway of ground under the SLOW clock only, with the buried stretch of its track drawn
   * through it. The FAST ring stands in open air with nothing beneath it.
   */
  _ground(ctx, c) {
    const x0 = SLOW.cx - CUT_HALF;
    const x1 = BOARD.x + BOARD.w;          // the ground runs off the right edge, not into a box
    const y1 = BOARD.y + BOARD.h;
    const soil = mix(c.bgSurface, c.bgDeep, 0.34);
    const g = ctx.createLinearGradient(0, GROUND_Y, 0, y1);
    g.addColorStop(0, soil);
    g.addColorStop(1, mix(soil, c.bgDeep, 0.7));
    ctx.fillStyle = g;
    ctx.fillRect(x0, GROUND_Y, x1 - x0, y1 - GROUND_Y);
    // faint seams, so the ground is a solid and not a rectangle
    ctx.strokeStyle = alpha(c.label, 0.07);
    ctx.lineWidth = 2;
    for (let y = GROUND_Y + 18; y < y1; y += 18) {
      ctx.beginPath();
      ctx.moveTo(x0, y + 0.5);
      ctx.lineTo(x1, y + 0.5);
      ctx.stroke();
    }
    // the lit lip along the cut, so the ground reads as a surface and not as a rectangle
    ctx.fillStyle = alpha(lighten(c.water, 0.35), 0.55);
    ctx.fillRect(x0, GROUND_Y, x1 - x0, 2.5);
    // the cut itself, one vertical face, with the ground thinning into it
    const cg = ctx.createLinearGradient(x0, 0, x0 + 54, 0);
    cg.addColorStop(0, alpha(c.bgDeep, 0.55));
    cg.addColorStop(1, alpha(c.bgDeep, 0));
    ctx.fillStyle = cg;
    ctx.fillRect(x0, GROUND_Y, 54, y1 - GROUND_Y);
    this._arc(ctx, SLOW, BURIED_FROM, BURIED_TO, alpha(c.gold, 0.45), 5, [6, 8]);
  }

  _arc(ctx, c, from, to, col, w, dash) {
    const a = at(c, from);
    const b = at(c, to);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, c.r, (from - 90) * Math.PI / 180, (to - 90) * Math.PI / 180, false);
    ctx.stroke();
    ctx.restore();
    return { a, b };
  }

  /** The face behind a clock's track: a faint disc, so the hero is two clock faces and not two
   *  bare rings with plain backdrop inside them. */
  _face(ctx, c, clock, col) {
    ctx.save();
    ctx.fillStyle = alpha(col, 0.07);
    ctx.beginPath();
    ctx.arc(clock.cx, clock.cy, clock.r - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(c.label, 0.1);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  /** The FAST ring: a full circle, three dots on it, a comet trail on the leading dot. */
  _fastClock(ctx, c) {
    this._arc(ctx, FAST, 0, 360, alpha(c.accent, 0.34), 6);
    // the lap already done, as a lit trail behind the head
    const back = Math.max(0, this._fast - 62);
    this._arc(ctx, FAST, back, this._fast, alpha(c.accent, 0.5), 6);
    // three dots, evenly trailing the head: several carbon bits, so a lap reads as a return
    for (let i = 0; i < 3; i++) {
      const p = at(FAST, this._fast - i * 15);
      const rr = 6.5 - i * 1.4;
      ctx.fillStyle = alpha(i === 0 ? c.accent : mix(c.accent, c.bgDeep, 0.35), 1 - i * 0.28);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
      if (i === 0) {
        ctx.strokeStyle = alpha(c.bgDeep, 0.55);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    this._namePill(ctx, c, 'FAST', FAST.cx, FAST.cy - FAST.r - 30, c.accent);
  }

  /** The SLOW arc: only the part above the ground, one marker on it, and the way it is going. */
  _slowClock(ctx, c) {
    this._arc(ctx, SLOW, ARC_FROM, BURIED_FROM, alpha(c.gold, 0.34), 6);
    this._arc(ctx, SLOW, BURIED_TO, ARC_TO, alpha(c.gold, 0.34), 6);
    // the stretch of the loop the marker has covered so far, lit: forwards as it creeps, and
    // forwards again along the way it came back
    const lo = Math.min(this._slow, SLOW_BURIED);
    const hi = Math.max(this._slow, SLOW_BURIED);
    if (hi - lo > 1) this._arc(ctx, SLOW, lo, hi, alpha(c.gold, 0.55), 6);
    const p = at(SLOW, this._slow);
    ctx.fillStyle = c.gold;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(c.bgDeep, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    this._namePill(ctx, c, 'SLOW', SLOW.cx, SLOW.cy - SLOW.r - 30, c.gold);
    if (this._backwards) this._backTag(ctx, c, p);
  }

  /**
   * The `backwards` tag: a bare pill above the clock, and a short arrow on the track pointing the
   * way the marker is going. The pill does not travel - the marker keeps creeping for the rest of
   * the scene - and nothing here says whether that is good or bad.
   */
  _backTag(ctx, c, p) {
    // A bare tag out to the right of the clock, on a leader to the marker, and an arrowhead
    // riding the track at the marker. The tag does not travel - the marker keeps creeping for the
    // rest of the scene - and nothing here says whether that direction is good or bad.
    const x = SLOW.cx + SLOW.r + 6;
    const y = SLOW.cy - SLOW.r - 6;
    pill(ctx, c, 'backwards', x, y, { size: 14, bg: c.raised, ink: c.label, display: true });
    leader(ctx, x - 44, y + 12, p.x + 2, p.y - 10, alpha(c.gold, 0.5));
    const d = at(SLOW, this._slow - 10);
    const q = at(SLOW, this._slow - 21);
    const ang = Math.atan2(d.y - q.y, d.x - q.x);
    ctx.save();
    ctx.fillStyle = c.gold;
    ctx.translate(d.x, d.y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** A clock's own name, above the clock it names. */
  _namePill(ctx, c, text, x, y, col) {
    pill(ctx, c, text, x, y, { size: 14, bg: col, ink: inkOn(col, c.bgDeep), display: true });
  }

  /**
   * The four cycle names, one row, in the stub's order. `carbon` is the only one with a leader,
   * and the leader lands in the empty gap between the two clocks so it names both of them. The
   * other three are bare: no cycle, no diagram, and nothing at all for nitrogen.
   */
  _names(ctx, c) {
    const boxes = chipRow(ctx, c, NAMES.map((n) => ({ text: n.text, bg: c.raised, ink: c.label })),
      BOARD.x + BOARD.w / 2, ZONES.top.y + 26, { align: 'center', size: 15, gap: 12 });
    // `carbon` is the second chip, and the only one with anything attached to it. Its leader
    // lands in the gap between the two clocks, so it names both of them and nothing else.
    const cb = boxes[1];
    leader(ctx, cb.x0 + cb.w / 2, cb.y0 + cb.h + 4, (FAST.cx + SLOW.cx) / 2, 158, alpha(c.accent, 0.55));
  }
}
