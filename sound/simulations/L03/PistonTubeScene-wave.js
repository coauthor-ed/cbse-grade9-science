// PistonTubeScene-wave.js - slide "The Particles Stay in Place" (blk-l03-s05, 3 beats). New 2026-11-03.
// The kit piston tube (piston at the LEFT) driven forward and back again and again; the air dots
// are a SimWave strip on the computed field s(d, t) = f(t - d / v), so C and R travel while every
// dot, the red one most of all, only vibrates about its own mean place.
// b0 C R C R travel, red particle with its range; b1 the same plus the direction of propagation;
// b2 the open end leads to an ear: a soft glow rides each compression (energy travels), the ear
// glows when a compression arrives, and the dots beside the ear only vibrate.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, drawFloor, alpha } from 'simulations/base/kit/SimLook.js';
import { figureFor, drawFigure, solveFigure } from 'simulations/base/kit/SimFigure.js';
import { pistonSource, waveField, drawParticleStrip, drawPropagationArrow } from 'simulations/base/kit/SimWave.js';
import { drawPistonTube } from 'simulations/base/kit/SimApparatus.js';
import { drawEar } from '../shared/SoundArt.js';

// What-if (thinking contract, blk-l03-s05 grid G3): params stroke (px, default 22) and period (s, default 2).
// outcome({ stroke, period }) -> { swing: stroke / 22, gap: period (s), stays: 'own' }. Levers stroke 33, period 1.5. applyWorldParams rebuilds
// the field from them: the piston, the red particle's range, the C / R spacing and the ear's rhythm all follow.
const A0 = 22, T0 = 2, V = 130;                  // default stroke, period (s), speed: wavelength 260 px, A = 0.085 wavelength (R readable)
const POS_MIN = 30;                              // the piston face's back-most place, px from the tube's left end (default 52 - 22)
const T_FILL = 30;                               // the tube is already full of waves on landing
const LONG = { x: 100, y: 262, len: 568, d: 170, rod: 46 };  // b0, b1
const SHORT = { ...LONG, len: 372 };                          // b2: room for the listener's head
const FLOOR = 478;
const EAR = { x: 604, y: LONG.y + 6, h: 74 };                 // ear centre; the head reaches about 1.1 h to its left
const AIR_END = 536;                                          // b2: open air from the tube mouth up to the face
const RED_X = LONG.x + 52 + 250;                              // the red particle's mean place on screen (every world)
const STRAIN_CAP = 0.8;                                       // largest squeeze between neighbours: below 1, dots never pass each other
const handAt = (tb, pos) => ({ x: tb.x + pos - 20 - tb.rod - 9, y: tb.y + 4 });   // = drawPistonTube().hand

/** The piston's to-and-fro for a stroke and period: always the kit's sine-eased pistonSource, so every world draws
 *  the same C R C R pattern. The peak squeeze between neighbours is 2 pi A / (T V); the levers (stroke 33, period
 *  1.5) keep it at or under STRAIN_CAP, and applyWorldParams clamps any other world to that cap, so dots never pass. */
function sourceFor(A, T) {
  return pistonSource({ from: -A, repeat: T, strokes: [{ at: 0, to: A, dur: T / 2 }, { at: T / 2, to: -A, dur: T / 2 }] });
}
const strainOf = (A, T) => (2 * Math.PI * A) / (T * V);

/** Everything the frame needs for one world. The piston's back-most place stays where it is by default, so a
 *  longer stroke reaches further into the tube; the red particle keeps its place on screen. */
function geomFor(stroke = A0, period = T0) {
  const A = stroke, T = period, pos0 = POS_MIN + A, face0 = LONG.x + pos0;
  return { A, T, pos0, face0, mark: RED_X - face0, dEar: AIR_END - 30 - face0,
    field: waveField({ v: V, origin: face0, source: sourceFor(A, T) }) };
}
const DEFAULT_G = geomFor();
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; };

export class PistonTubeWaveScene extends SimScene {
  static CONTINUOUS = true; // the piston keeps moving forward and back while the beat is on screen
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
  static ARIA_LABEL = 'A long glass tube of air with a piston at the left moving forward and back again and again. '
    + 'Compressions, C, and rarefactions, R, travel along the tube one after another, while the red particle only moves '
    + 'to and fro about its own place. An arrow shows the direction of propagation. Then the open end of the tube leads '
    + 'to an ear: a glow travels with each compression, the ear lights up as each one arrives, and the particles beside '
    + 'the ear only vibrate.';

  static PARAMS = { stroke: A0, period: T0 };
  static WORLDS = {
    start: { label: { en: 'Push and pull as at the start' }, params: { stroke: A0, period: T0 } },
    farther: { label: { en: 'Push and pull one and a half times as far' }, params: { stroke: 1.5 * A0, period: T0 } },
    oftener: { label: { en: 'Push and pull more often: once every 1.5 s' }, params: { stroke: A0, period: 1.5 } },
  };
  /** Pure: the grid's truth. swing = times the start swing (22 px); gap = s from one compression to the next at
   *  the ear (= the period: one push and one pull send one compression); stays = the red particle's place. */
  static outcome({ stroke = A0, period = T0 } = {}) {
    const r2 = (x) => Math.round(x * 100) / 100;
    return { swing: r2(stroke / A0), gap: r2(period), stays: 'own' };
  }

  constructor(container, config) {
    super(container, config);
    this.waveProbe = null;
    this.g = DEFAULT_G;
  }

  /** A what-if world: rebuild the field from the stroke and the period; missing keys keep their current value. */
  applyWorldParams(p = {}) {
    let stroke = num(p.stroke, 6, 33) ?? this.g.A;
    const period = num(p.period, 1, 4) ?? this.g.T;
    if (strainOf(stroke, period) > STRAIN_CAP + 1e-9) stroke = Math.floor((STRAIN_CAP * period * V) / (2 * Math.PI));
    this.g = stroke === A0 && period === T0 ? DEFAULT_G : geomFor(stroke, period);
    this._canvas?.setAttribute?.('aria-label', this.ariaFor());
    this.repaint?.();
  }
  worldValues() {
    return { ...super.worldValues(), stroke: this.g.A, period: this.g.T, ...PistonTubeWaveScene.outcome({ stroke: this.g.A, period: this.g.T }) };
  }
  /** The accessible name for the world on screen: it names the change, the picture shows the rest. */
  ariaFor() {
    const g = this.g;
    if (g.A === A0 && g.T === T0) return PistonTubeWaveScene.ARIA_LABEL;
    const how = [g.A !== A0 ? `${g.A / A0 === 1.5 ? 'one and a half times as far' : `${+(g.A / A0).toFixed(2)} times as far`} each way` : '',
      g.T !== T0 ? `once every ${+g.T.toFixed(2)} s instead of every ${T0} s` : ''].filter(Boolean).join(' and ');
    return `The same tube of air, with the piston now pushed and pulled ${how}. Compressions and rarefactions still `
      + 'travel along the tube one after another to the ear. The red particle has a bracket showing how far it moves '
      + `to and fro about its own place, and the ear lights up each time a compression arrives, once every ${+g.T.toFixed(2)} s.`;
  }
  stripFor(x2) { const g = this.g, x = g.face0 - g.A - 6; return { x, y: LONG.y - LONG.d / 2, w: x2 - x, h: LONG.d }; }

  /** Scene time in seconds (one method, so a probe can pin a frame). */
  t() { return this.age; }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');
    drawFloor(ctx, c, FLOOR);
    const st = Math.max(0, Math.min(2, this.stage)), t = this.t() + T_FILL;
    const tube = st === 2 ? SHORT : LONG;
    const x2 = st === 2 ? AIR_END : tube.x + tube.len - 10;
    const g = this.g, FIELD = g.field;
    const strip = this.stripFor(x2);
    const pos = g.pos0 + FIELD.source(t);
    this.nfPos = pos;   // Focus: the piston face's place this frame (it travels)
    this.student(ctx, c, handAt(tube, pos), () => drawPistonTube(ctx, c, { ...tube, pos }));
    if (st === 2) this.energy(ctx, c, t, strip);
    const inTube = st === 2 ? this.stripFor(tube.x + tube.len - 4) : strip;
    const s = drawParticleStrip(ctx, c, { ...inTube, field: FIELD, t, tube: false, spacing: 15, r: 4.4,
      densityShade: true, mark: g.mark, bracket: true, tags: true });
    if (st === 2) {
      // Past the tube mouth the air goes on to the ear: same dots and field, no shading box, a faded open end;
      // the head is drawn over its far edge.
      const ox = tube.x + tube.len + 6;
      const o2 = drawParticleStrip(ctx, c, { x: ox, y: strip.y, w: AIR_END - ox, h: strip.h, field: FIELD, t, tube: false, spacing: 15, r: 4.4,
        seed: 3, clip: false, fadeEnd: 36 });
      this.minGapOut = o2.minGap;
      this.listener(ctx, c, this.listen(t), this.t());
    }
    if (st === 1) drawPropagationArrow(ctx, c, { x: 170, y: 400, len: 440, label: 'direction of propagation', side: 'below' });
    this.waveProbe = { t, stroke: g.A, period: g.T, minGap: s.minGap, marked: s.marked && { x: +s.marked.x.toFixed(1), mean: s.marked.mean, amp: s.marked.amp },
      regions: s.regions.map((g) => ({ kind: g.kind, x: +g.x.toFixed(1), tagged: !!g.tagged })) };
  }

  // Focus parts (canvasFocus.js), design px, for the frame just drawn. The piston travels and the
  // marked (red) particle swings in place, so their windows follow this frame's saved place; the
  // C and R regions travel, so each window rides the region the probe found this frame.
  narrParts() {
    const st = Math.max(0, Math.min(2, this.stage));
    const tube = st === 2 ? SHORT : LONG;
    const stripY = tube.y - tube.d / 2, stripH = tube.d;
    const face = tube.x + (this.nfPos ?? this.g.pos0);                 // the piston face this frame
    const reg = (kind) => {
      const g = (this.waveProbe?.regions || []).find((r) => r.kind === kind && r.x > tube.x + 20 && r.x < tube.x + tube.len - 20);
      return g ? [g.x - 58, stripY - 62, 116, stripH + 72] : null;
    };
    const m = this.waveProbe?.marked;
    const red = m ? [m.mean - m.amp - 14, stripY - 10, 2 * m.amp + 28, stripH + 20 + 26] : null;
    return {
      'piston': [6, 104, face + 24, FLOOR - 96],   // the piston with you on its handle: the whole figure
      'compression': reg('C'),
      'rarefaction': reg('R'),
      'red-particle': red,                          // the marked particle's whole swing range and its bracket
    };
  }

  /** You at the left end, hands on the piston handle (the kit's hand point: hx - 9, y + 4). */
  student(ctx, c, h, tubeDraw) {
    const you = figureFor(this, { role: 'student', i: 0, x: 52, y: FLOOR, height: 360, facing: 1,
      pose: { name: 'stand' }, hands: [{ x: h.x, y: h.y - 14 }, { x: h.x - 2, y: h.y + 16 }] });
    // The tube is painted between the torso and the near arm: the handle crosses in front of the body, the hand grips it.
    drawFigure(ctx, c, you, you.look, { between: tubeDraw });
  }

  /** A friend standing at the open end, side view facing the tube, sized and placed so the ear is at EAR;
   *  a soft glow at the ear rises as each compression arrives. */
  listener(ctx, c, listen, age) {
    const base = { role: 'child', i: 2, x: EAR.x, y: FLOOR, facing: -1, pose: 'relax' };
    const p = solveFigure(figureFor(this, { ...base, height: 100 })).anchors.head;
    const k = (FLOOR - EAR.y) / (FLOOR - (p.y + p.r * 0.12));         // px per unit of the 100 px probe
    const spec = figureFor(this, { ...base, height: 100 * k });
    const h = solveFigure(spec).anchors.head;
    spec.x = EAR.x - (h.x - EAR.x + h.r * 0.22);
    const sk = drawFigure(ctx, c, spec, { ...spec.look, t: age });
    const hd = sk.anchors.head, ex = hd.x + hd.r * 0.22, ey = hd.y + hd.r * 0.12, R = hd.r * 1.15;
    ctx.save();
    const gr = ctx.createRadialGradient(ex, ey, 2, ex, ey, R);
    gr.addColorStop(0, alpha(c.s5, 0.8 * listen)); gr.addColorStop(1, alpha(c.s5, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ex, ey, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /** The ear's glow: full as each compression reaches the air beside it, easing to a low glow until the next
   *  (waves keep arriving, so the ear is never quite still). Pure in t: C peaks where the forward stroke is fastest. */
  listen(t) {
    const { dEar, T } = this.g;
    const since = (((t - dEar / V - T / 4) % T) + T) % T;
    return 0.3 + 0.7 * Math.exp(-since / 0.55);
  }

  /** A soft glow on each compression: it travels with the wave while the dots stay. */
  energy(ctx, c, t, strip) {
    const regs = this.g.field.regions(t, 0, strip.x + strip.w - this.g.face0).filter((g) => g.kind === 'C');
    const cy = strip.y + strip.h / 2;
    ctx.save();
    for (const g of regs) {
      const gr = ctx.createRadialGradient(g.x, cy, 4, g.x, cy, 92);
      gr.addColorStop(0, alpha(c.s5, 0.5)); gr.addColorStop(1, alpha(c.s5, 0));
      ctx.fillStyle = gr; ctx.fillRect(g.x - 92, strip.y - 4, 184, strip.h + 8);
    }
    ctx.restore();
  }
}
