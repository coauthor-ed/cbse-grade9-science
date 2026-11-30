/**
 * EvaporationSaltScene - blk-l08-s02 (predict, `role: "setup"`, beat-less mount).
 *
 * A close-up of one sea surface, seen from just above the waterline: sunlight on
 * the surface, a haze of vapour above it, and salt ions dotted through the water
 * below. The one control is `Heat`, and it changes how many water molecules lift
 * off per second - nothing else, and nothing that touches the salt.
 *
 * THE POINT OF THE SCENE IS WHAT IT REFUSES TO DRAW. The slide asks whether rain
 * that falls from evaporated sea water is salty, and the correct answer is `a`.
 * So the scene may show water leaving and salt staying below the line, and it may
 * do nothing else: no arrow carrying salt up, no `fresh` / `salty` label, no
 * verdict panel, and above all no pile or deposit of salt left behind, because a
 * drawn deposit IS the answer. The two `?` tags are the scene's whole
 * contribution to the slide's question, and no control can clear either of them.
 *
 * House rules (briefs/reference/scene-rules.md):
 *   - SimScene: CONTINUOUS = false, one dial, a 1 s pulse per dial change covered
 *     by animateFor(), busy() true only while that pulse runs, and every molecule
 *     a pulse spawns is gone before it ends, so the scene always comes to rest
 *   - colours only from `c` and mix/alpha/lighten/darken of them, never a hex
 *   - labels only; nothing names the vapour `fresh` or the sea `salty`
 *   - nothing the lesson has not taught: no cloud, no rain, no condensation, no
 *     cycle, no land, no salinity figure, no ions named
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  ZONES, alpha, mix, lighten, darken, font, luma, rr, pill, mulberry32, inOutSine,
  drawBackdrop, drawSunbeam, drawSpotlight, drawVignette,
} from 'simulations/base/kit/SimLook.js';

/** The one hero: a wide close-up of the surface, air above it and sea below. */
const HERO = ZONES.heroWide;
const INSET = 14;                       // keep the sea off the frame edge
const LINE_Y = 306;                     // the waterline, design space
const AIR = { x: HERO.x + INSET, y: HERO.y + 10, w: HERO.w - INSET * 2, h: LINE_Y - (HERO.y + 10) };
const SEA = { x: HERO.x + INSET, y: LINE_Y, w: HERO.w - INSET * 2, h: HERO.y + HERO.h - LINE_Y - 8 };
/** The rim of the close-up: the air and the sea inside one window. */
const FRAME = { x: AIR.x - 6, y: AIR.y - 6, w: AIR.w + 12, h: (SEA.y + SEA.h) - (AIR.y - 6) };

/** The sun is fixed light: it lands on one patch of surface and never moves. */
const SUN = { bx: 118, by: 268, r: 122, topX0: 66, topX1: 208 };

/** The three dial positions, and what each one shows. No numbers come from the slide. */
const RATE = { weak: 3, strong: 7, stronger: 11 };       // molecules lifting off, per second
const DENSITY = { weak: 0.34, strong: 0.66, stronger: 1 };  // where the haze pool has filled to
const LEVELS = ['weak', 'strong', 'stronger'];
const MOLE_S = 1.25;                      // one size for every molecule, above and below the line

/** One dial change = one pulse: a stream, a thickening haze, then rest. */
const PULSE_S = 1.0;
const SPAWN_WINDOW = 0.6;               // the stream is released over the first 60% of the pulse
const MOLE_LIFE = 0.42;                 // ... and every molecule is gone inside it
const MOLE_RISE = 168;                  // px a molecule climbs in its own life
const HAZE_POOL = 6;                    // a fixed stack of vapour layers; it can never hold more
const HAZE_GAP = 30;

// ---------------------------------------------------------------- fixed scenery
// Seeded once, so every mount draws the same sea. Nothing here is ever moved,
// faded, counted or re-drawn at another heat setting.
const IONS = (() => {
  const rnd = mulberry32(7);
  const out = [];
  for (let i = 0; i < 30; i++) {
    out.push({
      x: SEA.x + 10 + rnd() * (SEA.w - 20),
      y: LINE_Y + 22 + rnd() * (SEA.h - 30),
      s: 0.8 + rnd() * 0.5,
    });
  }
  return out;
})();

/** A few water molecules still in the water, the same shape as the ones that leave. */
const BELOW = (() => {
  const rnd = mulberry32(21);
  return Array.from({ length: 5 }, () => ({
    x: SEA.x + 30 + rnd() * (SEA.w - 60),
    y: LINE_Y + 26 + rnd() * (SEA.h - 44),
    rot: (rnd() - 0.5) * 1.6,
  }));
})();

/**
 * The haze pool: eight shallow layers of vapour stacked just above the water,
 * filled from the surface upward. Layers, not blobs, because the learner has to
 * SEE it saturate and stop - and because a countable stack of soft lenses reads
 * as haze where a scatter of round smudges reads as dirt on the lens.
 */
const HAZE = (() => {
  const rnd = mulberry32(33);
  return Array.from({ length: HAZE_POOL }, (_, i) => ({
    y: LINE_Y - 20 - i * (HAZE_GAP),
    rx: AIR.w * (0.44 + rnd() * 0.14),
    ry: 14 + rnd() * 5,
    cx: AIR.x + AIR.w * (0.34 + rnd() * 0.32),
    a: 0.8 + rnd() * 0.4,
  }));
})();

/** At rest, the molecules a level leaves hanging above the surface. One set per level. */
const LIFTED = Object.fromEntries(LEVELS.map((lv, k) => {
  const rnd = mulberry32(101 + k);
  return [lv, Array.from({ length: RATE[lv] }, (_, i) => {
    const t = (i + 0.35 + rnd() * 0.4) / RATE[lv];
    return {
      x: AIR.x + 16 + rnd() * (AIR.w - 32),
      y: LINE_Y - 16 - t * t * (AIR.h * 0.62) - rnd() * 18,
      rot: (rnd() - 0.5) * 1.8,
      s: 0.85 + rnd() * 0.3,
    };
  })];
}));

/** The two honest tags. No control in this file reaches them. */
const TAG_WATER = { x: 96, y: 388 };
const TAG_AIR = { x: 500, y: 206 };
/** The two part names, each beside the thing it names. */
const CHIP_SALT = { x: 96, y: 344 };
const CHIP_HAZE = { x: 566, y: 128 };

// ---------------------------------------------------------------------- drawing
/** A water molecule: one oxygen with two hydrogens at about 104 degrees, small. */
function waterMolecule(ctx, c, x, y, a, rot = 0, s = 1) {
  const d = 5.6 * s;
  const bend = 0.912;                                   // half of the 104.5 degree angle
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= a;
  for (const side of [-1, 1]) {
    ctx.fillStyle = lighten(mix(c.water, c.label, 0.55), 0.25);
    ctx.beginPath();
    ctx.arc(side * Math.sin(bend) * d, -Math.cos(bend) * d, 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = mix(c.water, c.label, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, 3.1 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A salt ion: a small square with a hollow core - a shape no water molecule has. */
function saltIon(ctx, c, x, y, a, s = 1) {
  const r = 3.4 * s;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.globalAlpha *= a;
  ctx.strokeStyle = c.s3;
  ctx.lineWidth = 2;
  rr(ctx, -r, -r, r * 2, r * 2, 1.2);
  ctx.stroke();
  ctx.fillStyle = lighten(c.s3, 0.3);
  ctx.beginPath();
  ctx.arc(0, 0, 1.1 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One layer of vapour: three overlapping soft lenses, so it needs no gradient. */
function hazeLayer(ctx, col, p, a) {
  ctx.save();
  ctx.fillStyle = col;
  for (let k = -1; k <= 1; k++) {
    ctx.globalAlpha = a * (0.06 + 0.04 * (1 - Math.abs(k)));
    ctx.beginPath();
    ctx.ellipse(p.cx + k * p.rx * 0.62, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The `?` tag: an opaque disc with a ring, so it reads over water and over haze. */
function questionTag(ctx, c, x, y, r = 12) {
  ctx.save();
  ctx.fillStyle = darken(c.bgSurface, 0.12);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha(c.label, 0.75);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = c.label;
  ctx.font = font(c, 800, r * 1.35);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', x, y + r * 0.06);
  ctx.restore();
}

// ------------------------------------------------------------------------ scene
export class EvaporationSaltScene extends SimScene {
  /** A beat-less `setup` mount: the host enters stage 0 and never calls onBeatChange. */
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static NOTE_STAGE = 0;
  static ARIA_LABEL = 'A close-up of a sea surface: water molecules lift off into a vapour haze while dissolved salt ions stay mixed in the water below. A Heat control makes more molecules leave; nothing else changes.';
  static CONTROLS = [
    {
      type: 'segmented', id: 'heat', label: 'Heat', value: 'weak',
      options: LEVELS.map((v) => ({ value: v, label: v })),
    },
  ];

  constructor(container, config) {
    super(container, config);
    this._heat = 'weak';                 // the level the learner has set
    this._shown = 'weak';                // the level whose resting molecules are on screen
    this._density = DENSITY.weak;        // how full the haze pool is
    this._mix = 1;                       // cross-fade weight, _shown -> _heat
    this._pulse = null;                  // { t, from, to, spawned } while a dial change runs
    this._stream = [];                   // molecules in flight, all born inside the pulse
  }

  noteRows() {
    return [{ text: 'A close-up of one interface: the ? tags mark what is left open.' }];
  }

  enter(stage) {
    this._pulse = null;                  // a stage change drops the pulse, never strands it
    this._stream = [];
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id !== 'heat') return;
    const lv = String(v);
    if (!DENSITY[lv] || lv === this._heat) return;
    this._heat = lv;
    this._pulse = { t: 0, from: this._density, to: DENSITY[lv], spawned: 0, seed: 1 + LEVELS.indexOf(lv) * 7 };
    this._stream = [];
    this.animateFor(PULSE_S * 1000);
    this.requestUiUpdate?.();
  }

  getControlValue(id) { return id === 'heat' ? this._heat : super.getControlValue(id); }

  update(d) {
    const p = this._pulse;
    if (!p) return;
    p.t += d;
    const u = Math.min(1, p.t / PULSE_S);
    const e = inOutSine(u);
    this._density = p.from + (p.to - p.from) * e;
    this._mix = e;

    // The stream is released over the first part of the pulse only.
    const release = Math.min(p.t, SPAWN_WINDOW);
    const rnd = mulberry32(p.seed);
    while (p.spawned < RATE[this._heat] * release) {
      this._stream.push({
        t0: p.spawned / RATE[this._heat],
        x: AIR.x + 10 + rnd() * (AIR.w - 20),
        rot: (rnd() - 0.5) * 1.8,
        s: 0.85 + rnd() * 0.3,
        w: rnd() * Math.PI * 2,
      });
      p.spawned++;
    }
    if (u >= 1) {                        // the pulse owns every molecule it spawned
      this._pulse = null;
      this._stream = [];
      this._shown = this._heat;
      this._mix = 1;
      this._density = DENSITY[this._heat];
    }
  }

  busy() { return !!this._pulse; }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');

    // --- the frame of the close-up: a soft rim so the view reads as one window
    ctx.fillStyle = alpha(c.bgSurface, 0.5);
    rr(ctx, FRAME.x, FRAME.y, FRAME.w, FRAME.h, 16);
    ctx.fill();

    // --- the sea, below the line
    const sea = ctx.createLinearGradient(0, LINE_Y, 0, LINE_Y + SEA.h);
    sea.addColorStop(0, mix(c.bgDeep, c.water, 0.62));
    sea.addColorStop(0.55, mix(c.bgDeep, c.water, 0.44));
    sea.addColorStop(1, darken(mix(c.bgDeep, c.water, 0.4), 0.3));
    ctx.save();
    rr(ctx, SEA.x, SEA.y, SEA.w, SEA.h, [0, 0, 12, 12]);
    ctx.fillStyle = sea;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = alpha(lighten(c.water, 0.45), 0.16);       // two slow current streaks
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const cy of [LINE_Y + 34, LINE_Y + 62, LINE_Y + 92]) {
      ctx.beginPath();
      ctx.moveTo(SEA.x + 20, cy);
      ctx.bezierCurveTo(SEA.x + SEA.w * 0.3, cy - 7, SEA.x + SEA.w * 0.6, cy + 7, SEA.x + SEA.w - 20, cy);
      ctx.stroke();
    }
    ctx.restore();

    // --- sunlight on the surface (light, so it earns a beam and a pool).
    // Both are strengths tuned per theme: amber at full strength is a cream slab on white.
    const light = luma(c.bgDeep) > 0.5;
    drawSunbeam(ctx, c, SUN.topX0, SUN.topX1, SUN.bx, SUN.by, FRAME.y, LINE_Y + 6, light ? 1.15 : 2);
    drawSpotlight(ctx, c, (SUN.bx + SUN.by) / 2, LINE_Y + 4, SUN.r * 0.72, light ? 0.9 : 1.3);

    // --- the surface itself: a lit lip and a couple of glints on the lit patch
    ctx.fillStyle = alpha(lighten(c.water, 0.4), 0.55);
    ctx.fillRect(SEA.x, LINE_Y - 3, SEA.w, 6);
    ctx.strokeStyle = alpha(lighten(c.water, 0.65), 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SEA.x, LINE_Y);
    ctx.lineTo(SEA.x + SEA.w, LINE_Y);
    ctx.stroke();
    ctx.strokeStyle = alpha(c.gold, 0.85);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const gx of [SUN.bx + 12, SUN.bx + 58, SUN.by - 26, SUN.by + 34]) {
      ctx.beginPath();
      ctx.moveTo(gx, LINE_Y - 1.5);
      ctx.lineTo(gx + 16, LINE_Y - 1.5);
      ctx.stroke();
    }

    // --- dissolved salt, and water molecules still in the water. Neither moves.
    for (const io of IONS) saltIon(ctx, c, io.x, io.y, 0.62, io.s);
    for (const m of BELOW) waterMolecule(ctx, c, m.x, m.y, 0.72, m.rot, MOLE_S);

    // --- the vapour haze: a fixed pool, filled to `density` and no further
    const filled = this._density * HAZE_POOL;
    const vapour = mix(c.water, c.label, 0.7);
    ctx.save();
    ctx.beginPath();
    ctx.rect(AIR.x, AIR.y - 6, AIR.w, AIR.h + 6);
    ctx.clip();
    HAZE.forEach((p, i) => {
      const a = Math.min(1, Math.max(0, filled - i));
      if (a > 0) hazeLayer(ctx, vapour, p, a * p.a * (light ? 1.8 : 1));   // vapour reads fainter on white
    });
    ctx.restore();

    // --- molecules above the line: the resting set cross-fades with the stream
    this._drawRest(ctx, c, this._shown, 1 - this._mix);
    this._drawRest(ctx, c, this._heat, this._mix);
    for (const m of this._stream) {
      const age = (this._pulse ? this._pulse.t : PULSE_S) - m.t0;
      const a = Math.min(1, age / 0.08) * Math.min(1, (MOLE_LIFE - age) / 0.16);
      if (a <= 0) continue;
      waterMolecule(ctx, c, m.x, LINE_Y - MOLE_RISE * (age / MOLE_LIFE), a, m.rot, MOLE_S * m.s);
    }

    // --- the two ? tags, and the two part names beside them
    questionTag(ctx, c, TAG_WATER.x, TAG_WATER.y);
    questionTag(ctx, c, TAG_AIR.x, TAG_AIR.y);
    pill(ctx, c, 'salt ions', CHIP_SALT.x, CHIP_SALT.y, { size: 14, bg: mix(c.s3, c.bgDeep, 0.45) });
    pill(ctx, c, 'vapour haze', CHIP_HAZE.x, CHIP_HAZE.y, { size: 14, bg: mix(c.water, c.bgDeep, 0.5) });

    drawVignette(ctx, c, 0.6);
  }

  /** The molecules already lifted at rest, one seeded set per heat level. */
  _drawRest(ctx, c, level, a) {
    if (a <= 0.02) return;
    for (const m of LIFTED[level]) waterMolecule(ctx, c, m.x, m.y, 0.75 * a, m.rot, MOLE_S * m.s);
  }
}