// TwoSurfacesScene - one beam, two patches, two readings that part company.
//
// blk-l02-s09, three beats. The slide's whole claim is that the beam did not change: same
// intensity, same second, same two square metres. So the panel is built to make that hard to
// deny - one trunk that forks into two beams of identical width and length onto mirror-image
// patches - and then lets the only asymmetry in the scene do the talking.
//
// That asymmetry is never scripted per surface. Each patch carries its own absorbed fraction as
// data and its column height is computed from that fraction on every repaint, so the road and the
// paving can be drawn with different textures and the readings still follow from the drawing.
//
// Nothing here is on the next lesson's list: no albedo, no reflection, no fraction printed, no
// verdict, no arrow between the columns, no degrees. The scene's job is to make the question
// unavoidable and then stop.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, mix, lighten, darken, font, pill, chipRow, rr, mulberry32,
  drawBackdrop, drawSunbeam, drawSpotlight, drawMotes, drawVignette, Burst,
} from 'simulations/base/kit/SimLook.js';
import { CLEAR_SKY_SURFACE_W } from './InsolationKit.js';

// -- the model's own numbers ---------------------------------------------------------------------
const INTENSITY_W = CLEAR_SKY_SURFACE_W;      // 1000 W per m2, the helper's, printed once on the beam
const AREA_M2 = 1;                            // one square metre each, the two patches' own figure
const FULL_S = 60;                            // the minute that runs and then stops
const RUN_WALL_S = 5.0;                       // Run carries 0 -> 60 s of scene time in five seconds
const CYCLE_S = FULL_S / RUN_WALL_S;          // scene seconds per wall second

// The two surfaces. `absorb` is the model's own: it drives the column and nothing else. It is
// deliberately not the real albedo of either material (the lesson has not named it) - it is
// chosen so the divergence the slide claims is unmistakable on an unlabelled tube.
const SURFACES = [
  { id: 'road', tag: 'dark road', absorb: 0.88, side: 'left' },
  { id: 'paving', tag: 'white paving', absorb: 0.28, side: 'right' },
];

// -- layout (design space 680 x 520) --------------------------------------------------------------
const TRUNK_TOP = 84, TRUNK_BOT = 176;        // the one beam, before it forks
const PATCH_Y = 300, PATCH_W = 196, PATCH_H = 92;
const PCX = { road: 202, paving: 478 };       // patch centres: mirror images about x = 340
const BEAM_HALF_BOT = 30;                     // the same half-width at the bottom of BOTH fork beams
const TAG_Y = 418;                            // one surface tag under each patch
const TUBE_TOP = 196, TUBE_H = 150, TUBE_W = 22;
const TUBE_BOT = TUBE_TOP + TUBE_H;
const TOP_CHIP_Y = 40, BOTTOM_CHIP_Y = 474;
const TICKS = 4;                               // unlabelled: the scale carries no numbers

// One entry per beat: [{ idx: <stage>, dwellMs: null }].
const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const S_READY = 0, S_RUN = 1, S_CLOSED = 2;

export class TwoSurfacesScene extends SimScene {
  static BEAT_STEP_MAP = MAP;
  static NOTE_STAGE = 0;                      // the note is one muted line along the bottom on every beat
  static ARIA_LABEL = 'One beam of sunlight at 1000 watts per square metre lands on two equal patches, a dark road and white paving. A thermometer stands in each. Pressing Run plays the same minute again and again; the road\u2019s column climbs and the paving\u2019s barely moves.';
  static CONTROLS = [
    { type: 'button', id: 'run', label: 'Run' },
  ];

  constructor(container, config) {
    super(container, config);
    this._sec = 0;
    this._run = null;
    this._pendingTwinkle = false;
    this._fx = new Burst();
  }

  noteRows() {
    return [{ text: 'a relative climb on an unlabelled scale, not a measured temperature' }];
  }

  enter(stage) {
    this._run = null;
    this._sec = 0;
    this._pendingTwinkle = false;
    this._fx.parts.length = 0; this._fx.rings.length = 0; this._fx.twinks.length = 0;
    // Beats 1 and 2 carry the minute themselves: a resumed learner may arrive on them having
    // never pressed Run, and both beats exist to show the two readings.
    if (stage === S_RUN || stage === S_CLOSED) this.after(0.35, () => this._launch());
  }

  /** Start the minute from 0 s. Credited to the stage that launched it. */
  _launch() {
    if (this._run) return;
    this._sec = 0;
    this._run = { stage: this.stage, t: 0 };
    this.animateFor(600);
  }

  update(d) {
    this._fx.update(d);
    const r = this._run;
    if (!r) return;
    r.t += d;
    this._sec = Math.min(FULL_S, r.t * CYCLE_S);
    if (r.t >= RUN_WALL_S) {
      this._run = null;
      this._sec = FULL_S;
      // The minute is over. Nothing marks either column: naming the difference is the next
      // lesson's job. The twinkle is fired from draw(), where the theme colours are in hand.
      if (r.stage === this.stage) this._pendingTwinkle = true;
    }
  }

  busy() { return !!this._run; }

  // -- drawing ----------------------------------------------------------------------------------
  draw(ctx, c) {
    if (this._pendingTwinkle) {
      this._pendingTwinkle = false;
      this._fx.twinkle(340, TRUNK_TOP + 14, [c.gold, c.warning], 7, 46);
    }
    drawBackdrop(ctx, c, 'dots');
    this._drawBeam(ctx, c);
    for (const s of SURFACES) this._drawPatch(ctx, c, s);
    for (const s of SURFACES) this._drawThermometer(ctx, c, s);
    for (const s of SURFACES) this._drawTag(ctx, c, s);
    this._drawChips(ctx, c);
    drawVignette(ctx, c, 0.7);
    this._fx.draw(ctx);
  }

  /** The beam: one trunk, then two beams of identical width, length and strength onto mirror
   *  patches. Nothing in this method can tell the left patch from the right one. */
  _drawBeam(ctx, c) {
    drawSunbeam(ctx, c, 340 - 34, 340 + 34, 340 - 24, 340 + 24, TRUNK_TOP, TRUNK_BOT, 1.7);
    const hitY = PATCH_Y - 2;
    for (const s of SURFACES) {
      const x = PCX[s.id];
      drawSunbeam(ctx, c, 340 - 18, 340 + 18, x - BEAM_HALF_BOT, x + BEAM_HALF_BOT, TRUNK_BOT - 14, hitY, 1.7);
      drawSpotlight(ctx, c, x, hitY, 78, 1.1);
    }
    ctx.fillStyle = alpha(lighten(c.warning, 0.5), 0.5);
    for (const s of SURFACES) {
      ctx.beginPath();
      ctx.ellipse(PCX[s.id], hitY + 5, 44, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this._run) drawMotes(ctx, c, this.clock, { x: 300, y: TRUNK_TOP, w: 80, h: hitY - TRUNK_TOP }, { n: 12 });
  }

  /** One flat one-square-metre patch, seen straight on: no perspective, so the two cannot read as
   *  tilted towards the beam differently. Same rect code for both; only the texture differs. */
  _drawPatch(ctx, c, s) {
    const x = PCX[s.id] - PATCH_W / 2;
    ctx.fillStyle = s.id === 'road' ? darken(mix(c.bgDeep, c.stroke, 0.4), 0.68) : lighten(mix(c.bgSurface, c.label, 0.5), 0.62);
    ctx.beginPath();
    rr(ctx, x, PATCH_Y, PATCH_W, PATCH_H, 8);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    rr(ctx, x, PATCH_Y, PATCH_W, PATCH_H, 8);
    ctx.clip();
    if (s.id === 'road') this._roadTexture(ctx, c, x);
    else this._pavingTexture(ctx, c, x);
    ctx.restore();
    ctx.strokeStyle = alpha(c.label, 0.28);
    ctx.lineWidth = 2;
    ctx.beginPath();
    rr(ctx, x, PATCH_Y, PATCH_W, PATCH_H, 8);
    ctx.stroke();
    // the patch's own figure, off the surface, identical on both
    ctx.fillStyle = alpha(c.labelMuted, 0.95);
    ctx.font = font(c, 700, 13);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${AREA_M2} m\u00b2`, x + PATCH_W + 8, PATCH_Y + 9);
  }

  _roadTexture(ctx, c, x) {
    const rnd = mulberry32(7);
    for (let i = 0; i < 220; i++) {
      const px = x + rnd() * PATCH_W, py = PATCH_Y + rnd() * PATCH_H;
      ctx.fillStyle = alpha(rnd() > 0.5 ? c.label : c.bgDeep, 0.06 + rnd() * 0.08);
      ctx.beginPath();
      ctx.arc(px, py, 0.8 + rnd() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = alpha(lighten(c.label, 0.5), 0.5);          // a lane line: it says "road"
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 20]);
    ctx.beginPath();
    ctx.moveTo(x + 34, PATCH_Y + PATCH_H / 2);
    ctx.lineTo(x + PATCH_W - 34, PATCH_Y + PATCH_H / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  _pavingTexture(ctx, c, x) {
    const rnd = mulberry32(11);
    ctx.strokeStyle = alpha(c.bgDeep, 0.16);                       // slab joints
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const jx = x + (PATCH_W / 4) * i;
      ctx.beginPath();
      ctx.moveTo(jx, PATCH_Y); ctx.lineTo(jx, PATCH_Y + PATCH_H); ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const jy = PATCH_Y + (PATCH_H / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x, jy); ctx.lineTo(x + PATCH_W, jy); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {                                 // a little grain, so it is not a blank slab
      ctx.fillStyle = alpha(c.bgDeep, 0.05 + rnd() * 0.06);
      ctx.beginPath();
      ctx.arc(x + rnd() * PATCH_W, PATCH_Y + rnd() * PATCH_H, 0.8 + rnd() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The readout, not a control: it cannot be dragged and never changes what it shows except
   *  from its own patch's absorbed fraction. Both are drawn by this one code path. */
  _drawThermometer(ctx, c, s) {
    const x = PCX[s.id] - TUBE_W / 2;
    const frac = s.absorb * (this._sec / FULL_S);                 // the whole model, every repaint
    const tubeFill = mix(c.bgDeep, c.label, 0.16);                // the empty tube
    const columnCol = c.accent;                // one colour for both columns
    ctx.fillStyle = tubeFill;
    ctx.beginPath();
    rr(ctx, x, TUBE_TOP, TUBE_W, TUBE_H + 12, TUBE_W / 2);
    ctx.fill();
    if (frac > 0.002) {
      const h = frac * TUBE_H;
      ctx.fillStyle = columnCol;
      ctx.beginPath();
      rr(ctx, x + 3, TUBE_BOT - h, TUBE_W - 6, h, (TUBE_W - 6) / 2);
      ctx.fill();
    }
    ctx.beginPath();                                               // the bulb, standing in the patch
    ctx.arc(PCX[s.id], TUBE_BOT + 12, 16, 0, Math.PI * 2);
    ctx.fillStyle = frac > 0.002 ? columnCol : tubeFill;
    ctx.fill();
    ctx.strokeStyle = alpha(c.glass, 0.9);                        // glass outline and highlight
    ctx.lineWidth = 2;
    ctx.beginPath();
    rr(ctx, x, TUBE_TOP, TUBE_W, TUBE_H + 12, TUBE_W / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PCX[s.id], TUBE_BOT + 12, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = alpha(c.label, 0.16);                       // unlabelled ticks: a scale, not a figure
    for (let i = 1; i <= TICKS; i++) {
      const ty = TUBE_TOP + (TUBE_H / (TICKS + 1)) * i;
      ctx.beginPath();
      ctx.moveTo(PCX[s.id] + TUBE_W / 2 + 3, ty);
      ctx.lineTo(PCX[s.id] + TUBE_W / 2 + (i % 2 ? 7 : 12), ty);
      ctx.stroke();
    }
  }

  /** The tag under the patch names the surface and nothing else. */
  _drawTag(ctx, c, s) {
    pill(ctx, c, s.tag, PCX[s.id], TAG_Y, {
      size: 15, bg: s.id === 'road' ? mix(c.stroke, c.bgDeep, 0.45) : lighten(c.bgSurface, 0.25),
    });
  }

  /** The beam's figure once, at the top; the clock once, at the bottom. */
  _drawChips(ctx, c) {
    pill(ctx, c, `${INTENSITY_W} W per m\u00b2`, 340, TOP_CHIP_Y, { size: 16, bg: c.warning });
    const secs = `${Math.round(this._sec)} s`;
    if (this.stage === S_READY && this._sec === 0 && !this._run) {
      const k = 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(this.clock * 2.6));
      ctx.save();
      ctx.globalAlpha = k;
      chipRow(ctx, c, [{ text: secs, bg: c.accent }, { text: 'press Run', bg: c.good }], 340, BOTTOM_CHIP_Y, { align: 'center' });
      ctx.restore();
    } else {
      pill(ctx, c, secs, 340, BOTTOM_CHIP_Y, { size: 16, bg: c.accent });
    }
  }

  // -- input ------------------------------------------------------------------------------------
  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'run') this._launch();
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    const onBeam = p.x > 250 && p.x < 430 && p.y > TRUNK_TOP - 8 && p.y < PATCH_Y;
    const onPatch = SURFACES.some((s) => Math.abs(p.x - PCX[s.id]) <= PATCH_W / 2 && p.y >= PATCH_Y - 6 && p.y <= PATCH_Y + PATCH_H);
    if (!onBeam && !onPatch) return false;
    this._launch();
    return true;
  }
}