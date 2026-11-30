// BeamFootprintScene - one square metre of beam, drawn twice, over two pieces of the same ground.
//
// THREE MOUNTS, ONE FILE. `beatCount` is the only thing a scene can see, so it is the mount key,
// and it is read fresh on every draw (the count arrives after setup, so it is never cached):
//   4 -> blk-l03-s09, the closing hook of L03. NO place name, NO readout, NO energy tag, ever,
//        in any state, including the first frame and any state reached by dragging.
//   3 -> blk-l04-s03, the `poeRole: "explain"` verdict block. The only mount where the footprint
//        readout may print (stages 0-2), and the only one where the energy layer may (stage 2).
//   0 -> blk-l04-s02, the beat-less predict mount. Place names yes (its own prose names Chennai and
//        Leh); the readout layer is off and UNREACHABLE - no drag, no control and no state change
//        reaches it. Safe whether the block mounts beside the prompt or after the answer.
//   anything else -> fail-closed to the hook mount: no names, no readout, nothing to leak.
//
// The scene's one claim is geometric, so it is drawn and not asserted: ONE beam of cross-section
// 1 m x 1 m falls vertically, and where it meets ground tipped by `tilt` its end face lies along the
// slope, drawn 1/cos(tilt) metres long. Both beams are drawn by the same function from constants
// only - same width, same length, same alpha ramp, same end face - so "the two beams are the same
// beam" is a property of the code and not of a caption.
//
// House rules this file follows (briefs/reference/scene-rules.md):
//   - colours only from `c` (this.colors) and mix/alpha/lighten/darken of them, never a hex
//   - a run is credited to a token captured at launch; every run ends; nothing moves on its own
//   - busy() is true only while something the learner is doing is still moving
//   - nothing on the panel the lesson has not taught: no energy figure, no angle in degrees, no
//     latitude, no date, no surface material, and none of wind/breeze/monsoon/current/albedo/
//     insolation as on-screen text
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, alpha, mix, lighten, pill, leader,
  drawBackdrop, drawDepth, drawVignette, drawMeter,
} from 'simulations/base/kit/SimLook.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// -- the scale, and the one depth vector both patches share ------------------------------------
const PX_M = 34;                              // 1 m measured ALONG the ground
const M1_PX = 18;                             // 1 m of depth, foreshortened: the square's short side
const FACE_PX = 38;                           // the drawn depth of the ground's own surface ribbon
const DIRX = 0.86, DIRY = -0.51;              // one depth vector, for the square AND the strip
const BEAM_LEN = 150;                         // both beams the same drawn length
const BEAM_TOP = 78;                          // the drawn top of the light, above every beam
const MAX_FACTOR = 4;                         // the drawn strip saturates here (1/cos diverges)

// -- the ground -------------------------------------------------------------------------------
const BAND_Y = 320, BAND_CX = 240, BAND_K = 0.00016;  // the curve, far flatter than the real Earth
const gY = (x) => BAND_Y + BAND_K * (x - BAND_CX) ** 2;

const LEFT_X = 250;                           // the square patch's front-edge centre
const HINGE_X = 430;                          // where the tipped ground leaves the band
const PAD = 20;                               // bare ground below the strip, along the slope
const TAIL = 26;                              // bare ground above it

// -- the tilt ----------------------------------------------------------------------------------
const TILT_MAX = 90;
const TILT_DEF = 68;
const CELEBRATE_AT = 45;                      // where "the same metre lands stretched out" shows

// One entry per beat of blk-l03-s09 (4) and of blk-l04-s03 (3). The beat-less predict mount has
// no entry, so it falls back to BEAT_STEP_MAP's first step and rests on stage 0.
const MAP_L03 = [
  [{ idx: 0, dwellMs: null }],   // one beam, the square patch lit
  [{ idx: 1, dwellMs: null }],   // the second beam and the strip
  [{ idx: 2, dwellMs: null }],   // both beams over both patches; nothing new
  [{ idx: 3, dwellMs: null }],   // rests
];
const MAP_L04 = [
  [{ idx: 0, dwellMs: null }],   // named, with the footprint readout
  [{ idx: 1, dwellMs: null }],   // the tilt drag, the footprint following it
  [{ idx: 2, dwellMs: null }],   // the energy layer
];

/** A patch area as the panel prints it: whole numbers plain (`1 m2`), otherwise one decimal. */
const m2 = (v) => `${Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1)} m\u00b2`;

/** The drawn length of the strip on the tipped ground: 1 m / cos(tilt), saturating. */
function stripLen(cos) { return Math.min(PX_M / Math.max(0.05, cos), MAX_FACTOR * PX_M); }

/**
 * The share one square metre of the strip gets, as a fraction of one square metre of the square.
 * Above the saturation tilt 1/cos is bigger than the panel can draw, so the drawn strip stops
 * growing and this stops shrinking with it: the bar and the printed area then agree, which is
 * what the verdict beat compares. 1/MAX_FACTOR is the floor the drawn geometry can support.
 */
function perMetreShare(cos) { return Math.max(cos, 1 / MAX_FACTOR); }

/** Everything about the tipped ground, from the tilt alone. Same inputs, same pixels, every frame. */
function slab(tilt) {
  const a = (tilt * Math.PI) / 180;
  const ux = Math.cos(a), uy = -Math.sin(a);        // up the slope, to the right
  const hx = HINGE_X, hy = gY(HINGE_X);
  const len = stripLen(Math.cos(a));
  const ax = hx + PAD * ux, ay = hy + PAD * uy;
  const bx = ax + len * ux, by = ay + len * uy;
  const ex = bx + TAIL * ux, ey = by + TAIL * uy;
  return {
    a, ux, uy, len, ax, ay, bx, by, ex, ey,
    cx: (ax + bx) / 2, cy: (ay + by) / 2,          // where the beam's axis meets the slope
    factor: len / PX_M,                            // drawn area of the strip, in square metres
  };
}

/** The ground's surface ribbon as four corners: the front line from x0 to x1, then back by depth. */
function ribbon(x0, y0, x1, y1, depth = FACE_PX) {
  return [[x0, y0], [x1, y1],
    [x1 + DIRX * depth, y1 + DIRY * depth], [x0 + DIRX * depth, y0 + DIRY * depth]];
}

function poly(ctx, pts, close = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

export class BeamFootprintScene extends SimScene {
  static BEAT_STEP_MAP = MAP_L03;
  static BEAT_MAPS = { 4: MAP_L03, 3: MAP_L04 };
  static CONTINUOUS = false;
  static NOTE_STAGE = 0;
  static ARIA_LABEL =
    'One square metre of beam falls on each of two patches of the same bare ground on a gently '
    + 'curved surface. The left patch lies flat and takes the beam square on. A slider, or a drag '
    + 'on the ground, tips the right-hand ground away, and the same beam lands stretched into a '
    + 'longer and longer strip along the slope.';
  static CONTROLS = [
    { type: 'slider', id: 'tilt', label: 'Tilt of the ground', min: 0, max: TILT_MAX, step: 1, value: TILT_DEF },
  ];

  constructor(container, config) {
    super(container, config);
    this._tiltTo = TILT_DEF;                 // where the learner has put it
    this._tilt = TILT_DEF;                   // where the ground is, eased toward that
    this._drag = null;                       // { x0, tilt0 } while a pointer is down
    this._won = false;                       // the concept found, once per mount
  }

  noteRows() {
    return [{ text: 'the curve is drawn far flatter than Earth: a teaching exaggeration' }];
  }

  // -- what this mount is allowed to print -----------------------------------------------------
  /** 'hook' | 'verdict' | 'predict'. Anything the scene does not recognise fails closed to 'hook'. */
  get _mount() {
    if (this.beatCount === 3) return 'verdict';
    if (this.beatCount === 0) return 'predict';
    return 'hook';
  }

  /**
   * Place names, on the two L04 mounts only.
   *
   * The beat-less predict mount keeps `beatCount === 0` for ever, so 0 is how it is recognised.
   * But the count also reads 0 for the ONE frame SimScene paints inside `setup()`, before the
   * host's first `onBeatChange` - so on the hook mount a bare `count !== 4` test would flash
   * `Chennai` and `Leh` on the slide that must carry no place name at all. `age` disambiguates:
   * it restarts on every beat change, and only a mount that never receives one keeps counting.
   * So names wait 0.25 s, by which time a beated mount has already reported 3 or 4.
   */
  get _names() {
    if (this._mount === 'verdict') return true;
    return this.beatCount === 0 && this.age > 0.25;
  }
  /** The footprint readout: blk-l04-s03 alone, from its first beat. */
  get _readout() { return this._mount === 'verdict' && this.stage >= 0; }
  /** The per-square-metre comparison: blk-l04-s03's last beat alone. */
  get _energy() { return this._mount === 'verdict' && this.stage >= 2; }
  /** The second beam has not arrived on the hook mount's opening beat. */
  get _second() { return this._mount !== 'hook' || this.stage >= 1; }

  get _cos() { return Math.cos((this._tilt * Math.PI) / 180); }

  /** The two patches' areas in square metres, the only figures this file ever prints. */
  get _areas() {
    const sl = slab(this._tilt);
    return { square: 1, strip: sl.factor };
  }

  /** One square metre of each patch's ground, as a share of Chennai's. Never a percentage. */
  get _shares() {
    const { square, strip } = this._areas;
    return { square: 1, strip: perMetreShare(1 / strip) };
  }

  // -- state ------------------------------------------------------------------------------------
  enter(stage) {
    if (stage === 0) {
      this._tiltTo = TILT_DEF;
      this._tilt = TILT_DEF;
      this._won = false;
    }
  }

  getControlValue(id) { return id === 'tilt' ? Math.round(this._tiltTo) : super.getControlValue(id); }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'tilt') this._setTilt(Number(v));
    this.requestUiUpdate?.();
  }

  _setTilt(v) {
    this._tiltTo = clamp(Number.isFinite(v) ? v : TILT_DEF, 0, TILT_MAX);
    this.animateFor(400);
    if (!this._won && this._tiltTo >= CELEBRATE_AT && this._mount !== 'predict') {
      this._won = true;
      this.celebrate(slab(this._tilt).cx, slab(this._tilt).cy, 22);
    }
  }

  update(d) {
    if (this._drag || Math.abs(this._tilt - this._tiltTo) < 0.05) { this._tilt = this._tiltTo; return; }
    this._tilt += (this._tiltTo - this._tilt) * Math.min(1, d * 12);
  }

  busy() { return !!this._drag || Math.abs(this._tilt - this._tiltTo) > 0.05; }

  // -- the input: a drag on the ground, or the slider --------------------------------------------
  pointerDown(p) {
    if (p.y < gY(p.x) - 40) return;             // only the ground is the handle
    this._drag = { x0: p.x, tilt0: this._tiltTo };
    this.animateFor(400);
  }

  pointerMove(p) {
    if (!this._drag) return false;
    const dx = p.x - this._drag.x0;
    this._setTilt(this._drag.tilt0 + (dx / 260) * TILT_MAX);
    return true;
  }

  pointerUp() { this._drag = null; }

  // -- the drawing ------------------------------------------------------------------------------
  draw(ctx, c, t) {
    const sl = slab(this._tilt);
    drawBackdrop(ctx, c, 'dots');
    drawDepth(ctx, c, { n: 3, k: 0.7, t });

    this._ground(ctx, c);
    this._slab(ctx, c, sl);
    this._patches(ctx, c, sl);
    this._beams(ctx, c, sl);

    drawVignette(ctx, c, 0.8);
    this._labels(ctx, c, sl, t);
  }

  /** The ground: the lit air above it, the bare material below, and the surface ribbon. */
  _ground(ctx, c) {
    // The air the beam crosses: a soft top-lit wash, literal light, so the sky is not a flat field.
    // The air the beam crosses: a soft top-lit wash, literal light, so the sky is not a flat field.
// Two stops, so the middle of the frame carries the falloff rather than one flat tint.
    const g = ctx.createLinearGradient(0, 56, 0, 344);
    g.addColorStop(0, alpha(c.warning, 0.24));
    g.addColorStop(0.55, alpha(c.warning, 0.10));
    g.addColorStop(1, alpha(c.warning, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 56, W, 288);

    // Distant ground beyond the two patches, so the band is a curve on a surface and not a slab
    // floating in a void: the same bare ground, a shade back, following the same curve.
    for (const [x0, x1, lift, k] of [[16, LEFT_X - 96, 26, 0.16], [HINGE_X + 120, W - 14, 30, 0.13]]) {
      poly(ctx, ribbon(x0, gY(x0) - lift, x1, gY(x1) - lift, 20));
      ctx.fillStyle = mix(c.bgDeep, c.stroke, k);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(14, gY(14));
    for (let x = 14; x <= W - 14; x += 8) ctx.lineTo(x, gY(x));
    ctx.lineTo(W - 14, H);
    ctx.lineTo(14, H);
    ctx.closePath();
    ctx.fillStyle = mix(c.bgDeep, c.stroke, 0.30);
    ctx.fill();

    poly(ctx, ribbon(14, gY(14), W - 14, gY(W - 14)));
    ctx.fillStyle = mix(c.bgDeep, c.stroke, 0.56);
    ctx.fill();

    ctx.beginPath();                             // the lit lip along the curve itself
    ctx.moveTo(14, gY(14));
    for (let x = 14; x <= W - 14; x += 8) ctx.lineTo(x, gY(x));
    ctx.strokeStyle = alpha(c.label, 0.30);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** The tipped ground: bare ground only, no material, no surface with an albedo. */
  _slab(ctx, c, sl) {
    ctx.beginPath();
    ctx.moveTo(HINGE_X, gY(HINGE_X));
    ctx.lineTo(sl.ex, sl.ey);
    ctx.lineTo(sl.ex, gY(sl.ex));
    ctx.closePath();
    ctx.fillStyle = mix(c.bgDeep, c.stroke, 0.30);
    ctx.fill();

    poly(ctx, ribbon(HINGE_X, gY(HINGE_X), sl.ex, sl.ey));
    ctx.fillStyle = mix(c.bgDeep, c.stroke, 0.56);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(HINGE_X, gY(HINGE_X));
    ctx.lineTo(sl.ex, sl.ey);
    ctx.strokeStyle = alpha(c.label, 0.30);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /**
   * The beam. Constants only, no state, no stage: both beams are the same pixels at every tilt.
   */
  _beam(ctx, c, cx, footY) {
    const top = Math.min(footY - BEAM_LEN, BEAM_TOP);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - PX_M / 2, footY);
    ctx.lineTo(cx - PX_M / 2, top + PX_M / 2);
    ctx.arc(cx, top + PX_M / 2, PX_M / 2, Math.PI, 0);
    ctx.lineTo(cx + PX_M / 2, footY);
    ctx.closePath();
    ctx.fillStyle = alpha(c.gold, 0.30);
    ctx.fill();

    ctx.beginPath();                            // the bright core: parallel sides, end to end
    ctx.moveTo(cx - 4, footY - 6);
    ctx.lineTo(cx - 4, top + PX_M / 2);
    ctx.arc(cx, top + PX_M / 2, 4, Math.PI, 0);
    ctx.lineTo(cx + 4, footY - 6);
    ctx.closePath();
    ctx.fillStyle = alpha(c.gold, 0.55);
    ctx.fill();

    ctx.beginPath();                            // the two edges, so the width is unmistakable
    ctx.moveTo(cx - PX_M / 2, top + PX_M / 2);
    ctx.lineTo(cx - PX_M / 2, footY);
    ctx.moveTo(cx + PX_M / 2, top + PX_M / 2);
    ctx.lineTo(cx + PX_M / 2, footY);
    ctx.strokeStyle = alpha(c.gold, 0.95);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  /** Both beams at once: same routine, same constants, so the pair is the comparison. */
  _beams(ctx, c, sl) {
    this._beam(ctx, c, LEFT_X, gY(LEFT_X));
    if (this._second) this._beam(ctx, c, sl.cx, sl.cy);
  }

  /**
   * The two footprints, drawn by ONE routine from the same two vectors - the claim is that the
   * strip is the square, not that the strip is bigger. `A..B` is the front edge of the end face.
   */
  _patches(ctx, c, sl) {
    this._footprint(ctx, c, LEFT_X - PX_M / 2, gY(LEFT_X), LEFT_X + PX_M / 2, gY(LEFT_X));
    if (this._second) this._footprint(ctx, c, sl.ax, sl.ay, sl.bx, sl.by);
  }

  _footprint(ctx, c, ax, ay, bx, by) {
    const dx = DIRX * M1_PX, dy = DIRY * M1_PX;
    poly(ctx, [[ax, ay], [bx, by], [bx + dx, by + dy], [ax + dx, ay + dy]]);
    ctx.fillStyle = alpha(c.warning, 0.85);
    ctx.fill();
    ctx.strokeStyle = lighten(c.warning, 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // -- the labels -------------------------------------------------------------------------------
  _labels(ctx, c, sl, t) {
    // LEFT stack: always beside the left beam, never across it. The only text on the hook mount
    // is the `1 m x 1 m` end face - the beam's own definition, allowed on every mount.
    const lx = LEFT_X - PX_M / 2 - 18;
    const ly = gY(LEFT_X);
    const area = this._areas;
    const first = ly - 34;
    pill(ctx, c, '1 m \u00d7 1 m', lx, first, { bg: c.raised, ink: c.label, align: 'right' });
    let y = first - 38;
    if (this._readout) {
      pill(ctx, c, m2(area.square), lx, y, { bg: c.raised, ink: c.label, align: 'right' });
      y -= 38;
    }
    if (this._names) pill(ctx, c, 'Chennai', lx, y, { bg: c.s1, align: 'right' });
    leader(ctx, lx + 8, first - 4, lx + 18, ly - 6, c.label, 0.45, t);

    // RIGHT stack: out to the right of the slab's uphill end, so it never sits over the strip or
    // the beam. Its top is clamped, because a steeply tipped slab climbs toward the frame's top.
    const rx = sl.ex + 22;
    let q = Math.max(sl.ey - 26, 132);
    pill(ctx, c, '1 m \u00d7 1 m', rx, q, { bg: c.raised, ink: c.label, align: 'left' });
    q += 38;
    if (this._readout) {
      pill(ctx, c, m2(sl.factor), rx, q, { bg: c.raised, ink: c.label, align: 'left' });
      q += 38;
    }
    // `1 m x 1 m` above says the two end faces are the same square metre; the number below is the
    // ground that square metre comes to rest on, and it is the only place either is printed.
    if (this._names) pill(ctx, c, 'Leh', rx, q, { bg: c.s1, align: 'left' });
    leader(ctx, rx - 8, q - 34, sl.ex + 2, sl.ey + 4, c.label, 0.45, t);

    // ENERGY layer (the verdict mount's last beat only): the same energy, spread over more ground.
    // Two bars of identical length and identical ends, so the only thing compared is the fill -
    // Chennai's whole bar against Leh's share of it. The words, no figure and no percentage.
    if (!this._energy) return;
    const ey = 442;
    const share = this._shares;
    for (const [mx, v, words] of [
      [LEFT_X, share.square, 'more energy on each m\u00b2'],
      [sl.ex + 74, share.strip, 'less energy on each m\u00b2'],
    ]) {
      drawMeter(ctx, c, mx - 92, ey - 42, 184, 14, v, { col: c.gold });
      pill(ctx, c, words, mx, ey, { bg: c.gold });
    }
  }
}