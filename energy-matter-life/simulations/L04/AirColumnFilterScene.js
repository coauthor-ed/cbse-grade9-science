// AirColumnFilterScene - the column of air as a filter, and one shield to drag down it.
//
// The stub's reading, which everything here follows: the shield marks HOW FAR the beam has
// travelled, so the drawing of a band above the shield already shows the beam as it is at that
// depth. Each of the three parts is taken out at its own FIXED height (LOSS, never derived from
// the drag), so a tick can never drift. Below a loss height the band is bright light; above it the
// band is a faint ghost - the part is not there any more, and the ground shows only what is still
// bright when it arrives.
//
// Discipline this file keeps:
//   - nothing is named that L04 has not taught: no layer, no kilometre, no gas, no ozone,
//     no share of the beam, no reading at the ground, and nothing that moves sideways;
//   - a band is identified by its NUMBER as well as its colour, never by colour alone;
//   - the air is a fixed mulberry32(7) field, so the column is the same pixels every frame.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, mix, lighten, pill, rr, mulberry32, inOutSine,
  drawBackdrop, drawFloor, drawSunbeam, drawReadout, drawVignette,
} from 'simulations/base/kit/SimLook.js';

// -- layout (design space, 680 x 520) ----------------------------------------------------------
const COL = { x: 140, w: 292, top: 92, ground: 440 };
const COL_H = COL.ground - COL.top;
const COL_CX = COL.x + COL.w / 2;
const BEAM_W = 184;                                  // narrower than the column: air both sides
const BEAM_X0 = COL_CX - BEAM_W / 2;
const STRIPE_W = BEAM_W / 3;
const CARD = { x: 450, w: 214, y: 306 };              // the ground tag, its base on the ground line
const TAG_Y = 66;                                     // part tags, above the column top
const SUN_Y = 26;
const GRAB = 22;                                      // pointer slack around the shield
const RIGHT_EDGE = 664;                               // right chip edge, inside the frame

// -- the model ---------------------------------------------------------------------------------
// Two of the three parts are taken out, at two fixed depths that are deliberately not a third
// apart. Part 3 is taken out by nothing in this column, so a band still reaches the ground - the
// slide's "the ground is only what comes out of the bottom of it" needs something to come out.
const LOSS = [0.18, 0.52, 1];                        // 1 = never taken out before the ground
const N_PARTS = 3;
// Two seams in the air, fixed and unnamed: the air up here does not look like the air down there.
// No altitude, no layer name, no count and no amount - L05 owns all of that.
const SEAMS = [
  { frac: 0.22, tag: 'air, high up' },
  { frac: 0.44, tag: 'air, down here' },
].map((s) => ({ tag: s.tag, y: COL.top + s.frac * COL_H }));
const RING_S = 0.55;
const GLIDE_S = 2.4;                                  // beat 2's one run: top to ground, then rest
const DOT_N = 96;

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const S_WHOLE = 0, S_STRIP = 1, S_SETTLED = 2;

// Drawn depth of part i's loss, or null when nothing takes that part out on the way down.
const lossY = (i) => (LOSS[i] >= 1 ? null : COL.top + LOSS[i] * COL_H);
const stripeX = (i) => BEAM_X0 + i * STRIPE_W;
const stripeCx = (i) => BEAM_X0 + (i + 0.5) * STRIPE_W;
const fracAt = (y) => Math.min(1, Math.max(0, (y - COL.top) / COL_H));

export class AirColumnFilterScene extends SimScene {
  static BEAT_STEP_MAP = MAP;
  static NOTE_STAGE = 0;
  static ARIA_LABEL = 'A tall column of air with the Sun beam crossing it from the top. Slide the shield down the column and watch which parts of the beam have already been taken out on the way.';
  static CONTROLS = [
    { type: 'slider', id: 'shield-height', label: 'Shield', min: 0, max: 100, step: 1, value: 0 },
  ];

  constructor(container, config) {
    super(container, config);
    this._frac = 0;
    this._drag = false;
    this._glide = null;
    this._rings = [];
    this._marks = [false, false, false];
    this._landed = false;
    const rnd = mulberry32(7);                        // one fixed field: no flicker, no drift
    this._air = [];
    for (let i = 0; i < DOT_N; i++) {
      this._air.push({
        x: COL.x + 12 + rnd() * (COL.w - 24),
        y: COL.top + 12 + rnd() * (COL_H - 24),
        r: 1.4 + rnd() * 1.1,
      });
    }
  }

  noteRows() {
    return [{ text: 'fixed band colours, named by number; the column is drawn far shallower than life' }];
  }

  // Every stage change starts from the whole beam at the top, so a cold mount at any beat is sound.
  enter(stage) {
    this._frac = 0;
    this._drag = false;
    this._glide = null;
    this._rings = [];
    this._marks = [false, false, false];
    this._landed = false;
    if (stage === S_SETTLED) this._glide = { t: 0, dur: GLIDE_S };
  }

  // One place moves the shield: the slider, the drag and the glide all come through here, and a
  // loss is recorded the first time the shield passes it.
  _set(f) {
    const nf = Math.min(1, Math.max(0, f));
    this._frac = nf;                                  // set first: the ground tag redraws this frame
    for (let i = 0; i < N_PARTS; i++) {
      const ly = lossY(i);
      if (ly != null && !this._marks[i] && nf > LOSS[i]) {
        this._marks[i] = true;
        this._rings.push({ x: stripeCx(i), y: ly, t: 0 });
      }
    }
    if (!this._landed && nf >= 0.999 && this._marks.filter(Boolean).length >= 2) {
      this._landed = true;
      this.celebrate(COL_CX, COL.ground - 10, 20);
    }
  }

  _moveTo(y) { this._set(fracAt(y)); }

  update(d) {
    const g = this._glide;
    if (g) {
      g.t += d;
      const u = Math.min(1, g.t / g.dur);
      this._set(inOutSine(u));
      if (u >= 1) this._glide = null;
    }
    if (this._rings.length) {
      for (const r of this._rings) r.t += d;
      this._rings = this._rings.filter((r) => r.t < RING_S);
    }
  }

  busy() { return !!this._glide || this._drag || this._rings.length > 0; }

  // What the ground gets: the parts still bright when the beam has crossed the whole column.
  _arrives(i) { return !this._marks[i]; }

  draw(ctx, c) {
    const parts = [c.s1, c.s2, c.s3];
    drawBackdrop(ctx, c, 'dots');

    // the column of air: a soft panel and a fixed field of dots
    rr(ctx, COL.x, COL.top, COL.w, COL_H, 12);
    ctx.fillStyle = mix(c.bgSurface, c.raised, 0.45);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.95);
    ctx.lineWidth = 2;
    ctx.stroke();
    // The air is not one thing all the way up: two tints split at two fixed seams, with two
    // position tags beside them. Dot SIZE and COUNT per stretch are identical, so this cannot read
    // as an amount - the slide's "it is not the same all the way up" and nothing more (L05 names it).
    // Tints are mixes of the label colour, never the s-series the three parts wear: an air tint must
// never be mistaken for "this is part 2".
    const AIR_TINTS = [mix(c.label, c.water, 0.45), c.label, mix(c.label, c.waste, 0.4)];
    const tint = (y) => (y < SEAMS[0].y ? AIR_TINTS[0] : y < SEAMS[1].y ? AIR_TINTS[1] : AIR_TINTS[2]);
    for (const d of this._air) {
      ctx.fillStyle = alpha(tint(d.y), 0.5);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // No line at a seam: a drawn boundary would read as a loss height, and the tint IS the seam.
    for (const seam of SEAMS) {
      pill(ctx, c, seam.tag, COL.x + COL.w + 14, seam.y, { bg: c.raised, size: 13, align: 'left' });
    }

    // the beam: bright below a loss height, a ghost above it
    for (let i = 0; i < N_PARTS; i++) {
      const x = stripeX(i) + 2, w = STRIPE_W - 4;
      const y0 = this._marks[i] ? lossY(i) : COL.top;   // nothing at all is taken out above the top
      if (this._marks[i]) this._ghost(ctx, c, parts[i], x, COL.top, w, y0 - COL.top);
      if (y0 < COL.ground) {
        drawSunbeam(ctx, c, x, x + w, x, x + w, y0, COL.ground, 0.55);
        const g = ctx.createLinearGradient(0, y0, 0, COL.ground);
        g.addColorStop(0, alpha(lighten(parts[i], 0.24), 0.66));
        g.addColorStop(1, alpha(parts[i], 0.26));
        ctx.fillStyle = g;
        ctx.fillRect(x, y0, w, COL.ground - y0);
        ctx.fillStyle = alpha(lighten(parts[i], 0.32), 0.55);      // a lit edge on the cut, so the cut reads
        ctx.fillRect(x, y0, w, 2);
      }
    }

    // one tick per loss, at the height where that part went out
    for (let i = 0; i < N_PARTS; i++) {
      if (!this._marks[i]) continue;
      const y = lossY(i);
      ctx.save();
      ctx.strokeStyle = alpha(parts[i], 0.75);
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(COL.x, y);
      ctx.lineTo(COL.x + COL.w, y);
      ctx.stroke();
      ctx.restore();
      pill(ctx, c, `part ${i + 1} lost`, COL.x - 12, y, { bg: mix(parts[i], c.bgDeep, 0.25), size: 13, align: 'right' });
    }

    // the ground, and what lands on it once the beam has crossed
    drawFloor(ctx, c, COL.ground);
    if (this._frac >= 0.999) {
      for (let i = 0; i < N_PARTS; i++) {
        if (!this._arrives(i)) continue;
        rr(ctx, stripeX(i) + 6, COL.ground - 3, STRIPE_W - 12, 6, 3);
        ctx.fillStyle = alpha(lighten(parts[i], 0.25), 0.95);
        ctx.fill();
      }
    }
    pill(ctx, c, 'ground', COL.x - 12, COL.ground + 24, { bg: c.raised, size: 13, align: 'right' });

    this._shield(ctx, c);
    this._tags(ctx, c, parts);

    drawReadout(ctx, c, CARD.x, CARD.y, CARD.w, [
      { label: 'part 1', value: this._arrives(0) ? 'through' : 'out', col: this._arrives(0) ? c.s1 : c.labelMuted, badge: this._arrives(0) ? 'check' : 'cross' },
      { label: 'part 2', value: this._arrives(1) ? 'through' : 'out', col: this._arrives(1) ? c.s2 : c.labelMuted, badge: this._arrives(1) ? 'check' : 'cross' },
      { label: 'part 3', value: this._arrives(2) ? 'through' : 'out', col: this._arrives(2) ? c.s3 : c.labelMuted, badge: this._arrives(2) ? 'check' : 'cross' },
    ], { title: 'what lands', accent: c.accent, rowH: 28 });

    // the loss rings, and the hint that only shows while the shield is still at the top
    for (const r of this._rings) {
      const u = r.t / RING_S;
      ctx.strokeStyle = alpha(lighten(c.label, 0.2), 0.7 * (1 - u));
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + u * 40, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this._frac < 0.02 && this.stage !== S_SETTLED) {
      const s = 1 + 0.035 * Math.sin(this.clock * 3.2);
      pill(ctx, c, 'drag the shield down', RIGHT_EDGE, TAG_Y, { bg: c.accent, size: 14, align: 'right', scale: s });
    }
    drawVignette(ctx, c, 0.5);
  }

  // The part above a loss: same width, no light, dashed edges - present in the drawing, gone from the beam.
  _ghost(ctx, c, col, x, y, w, h) {
    if (h <= 1) return;
    ctx.fillStyle = alpha(col, 0.13);
    ctx.fillRect(x, y, w, h);
    ctx.save();                                   // a hatched empty slot: outlined, never filled with light
    ctx.strokeStyle = alpha(col, 0.55);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = alpha(col, 0.22);
    ctx.lineWidth = 2;
    for (let d = -h; d < w; d += 11) {
      ctx.beginPath();
      ctx.moveTo(x + d, y);
      ctx.lineTo(x + d + h, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // The one control: a bar across the column with a grip, at the shield's depth.
  _shield(ctx, c) {
    const y = COL.top + this._frac * COL_H;
    rr(ctx, COL.x - 10, y - 7, COL.w + 20, 14, 7);
    ctx.fillStyle = mix(c.raised, c.label, 0.28);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = alpha(c.label, 0.35);
    ctx.fillRect(COL.x - 4, y - 1.5, COL.w + 8, 3);
    ctx.beginPath();
    ctx.arc(COL_CX, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = mix(c.accent, c.raised, 0.35);
    ctx.fill();
    ctx.strokeStyle = alpha(c.label, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = alpha(c.bgDeep, 0.8);
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(COL_CX - 4, y + 4 * s);
      ctx.lineTo(COL_CX, y + s);
      ctx.lineTo(COL_CX + 4, y + 4 * s);
      ctx.stroke();
    }
  }

  _tags(ctx, c, parts) {
    pill(ctx, c, "the Sun's beam", COL_CX, SUN_Y, { bg: c.gold, size: 15 });
    pill(ctx, c, 'top of the air', COL.x - 12, TAG_Y, { bg: c.raised, size: 13, align: 'right' });
    for (let i = 0; i < N_PARTS; i++) {
      pill(ctx, c, `${i + 1}`, stripeCx(i), TAG_Y, { bg: parts[i], size: 14 });
    }
  }

  // Host controls. `v` is a STRING for a slider.
  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'shield-height') {
      this._glide = null;
      this._set(Number(v) / 100);
    }
    this.requestUiUpdate?.();
  }

  // The shield is grabbed anywhere on the column, so a phone can slide it too.
  pointerDown(p) {
    const y = COL.top + this._frac * COL_H;
    const near = Math.abs(p.y - y) <= GRAB;
    const inColumn = p.x >= COL.x - 24 && p.x <= COL.x + COL.w + 24 && p.y >= COL.top - 16 && p.y <= COL.ground + 10;
    if (!near && !inColumn) return;
    this._drag = true;
    this._glide = null;
    this._moveTo(p.y);
    this.animateFor(400);
  }

  pointerMove(p) {
    if (!this._drag) return false;
    this._moveTo(p.y);
    this.animateFor(400);
    return true;
  }

  pointerUp() { this._drag = false; }

  getControlValue(id) { return id === 'shield-height' ? Math.round(this._frac * 100) : super.getControlValue(id); }
}