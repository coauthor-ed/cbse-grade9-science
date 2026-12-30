// ConductionStatesLabScene.js — compact interactive Socratic episode lab for L10.
// Matches IonBenchKit.js / ConductionStatesScene.js art system inside 680x336.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, darken, drawBackdrop, drawBench, drawFloor, font, inkOn, lerp,
  mix, mulberry32, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawIon } from 'simulations/base/kit/SimAtom.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  RIG, along, button, chipInk, drawBurner, drawRig, hit, tag,
} from './IonBenchKit.js';

const SAMPLES = ['Solid salt', 'Sugar water', 'Salt water', 'Molten salt'];
const LEVER_S = 0.24;
const GLOW_S = 0.42;
const FLOW_S = 2.6;
const N_IONS = 10;
const ION_R = 14;

const WIRE_LEFT = [
  [RIG.rodL, RIG.rodTop],
  [RIG.rodL, RIG.low],
  [-214, RIG.low],
  [-214, RIG.rail],
  [-40, RIG.rail],
];
const WIRE_RIGHT = [
  [40, RIG.rail],
  [RIG.sw0, RIG.rail],
  [RIG.sw1, RIG.rail],
  [262, RIG.rail],
  [262, RIG.low],
  [RIG.rodR, RIG.low],
  [RIG.rodR, RIG.rodTop],
];

function pathLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return total;
}

const WIRE_LEFT_LEN = pathLength(WIRE_LEFT);
const WIRE_RIGHT_LEN = pathLength(WIRE_RIGHT);

const LOOSE = [];
{
  const rnd = mulberry32(19);
  for (let i = 0; i < N_IONS; i++) {
    LOOSE.push({
      pos: i % 2 === 0,
      u: (i + 0.5) / N_IONS + (rnd() - 0.5) * 0.04,
      row: ((i * 3) % N_IONS + 0.5) / N_IONS,
      ph: rnd() * Math.PI * 2,
    });
  }
}

const SUGARS = [];
{
  const rnd = mulberry32(31);
  for (let i = 0; i < 8; i++) {
    SUGARS.push({
      u: (i + 0.5) / 8 + (rnd() - 0.5) * 0.05,
      row: ((i * 5) % 8 + 0.5) / 8,
      ph: rnd() * Math.PI * 2,
    });
  }
}

export class ConductionStatesLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 336;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'sample',
      label: 'Test sample',
      options: [
        { value: 'Solid salt', label: 'Solid salt' },
        { value: 'Sugar water', label: 'Sugar water' },
        { value: 'Salt water', label: 'Salt water' },
        { value: 'Molten salt', label: 'Molten salt' },
      ],
    },
  ];

  static EPISODE_STATES = {
    setup: {
      ariaLabel: 'Bulb test circuit with molten salt at 801 degrees Celsius over a burner, switch still open so the bulb outcome is not yet shown.',
      interactiveControls: [],
      params: { sample: 'Molten salt', closed: false, view: 'single', showCarriers: false },
    },
    'observe-test': {
      ariaLabel: 'Interactive bulb test lab. Switch between Solid salt, Sugar water, Salt water, and Molten salt to observe ion motion and whether the bulb glows.',
      interactiveControls: ['sample'],
      params: { sample: 'Solid salt', closed: true, view: 'single', showCarriers: false },
      observations: {
        sample: {
          'Solid salt': { en: 'Tested Solid salt: ions stay locked in the crystal and the bulb stays dark.' },
          'Sugar water': { en: 'Tested Sugar water: neutral sugar molecules carry no charge and the bulb stays dark.' },
          'Salt water': { en: 'Tested Salt water: free sodium and chloride ions move to opposite rods and the bulb glows.' },
          'Molten salt': { en: 'Tested Molten salt: with no water, free sodium and chloride ions move to opposite rods and the bulb glows.' },
        },
      },
    },
    'coach-molten': {
      ariaLabel: 'Molten salt at 801 degrees Celsius with no water: free sodium and chloride ions move to opposite electrodes and the bulb glows brightly.',
      interactiveControls: [],
      params: { sample: 'Molten salt', closed: true, view: 'single', showCarriers: false },
    },
    'coach-sugar': {
      ariaLabel: 'Sugar dissolved in water: neutral sugar molecules drift with no charged ions, so the bulb stays dark.',
      interactiveControls: [],
      params: { sample: 'Sugar water', closed: true, view: 'single', showCarriers: false },
    },
    'coach-solid': {
      ariaLabel: 'Dry solid salt crystal: sodium and chloride ions are present but locked in place, so the bulb stays dark.',
      interactiveControls: [],
      params: { sample: 'Solid salt', closed: true, view: 'single', showCarriers: false },
    },
    'coach-carriers': {
      ariaLabel: 'Salt water conducting: sodium ions move toward the negative rod and chloride ions toward the positive rod while electrons stay inside the metal wires.',
      interactiveControls: [],
      params: { sample: 'Salt water', closed: true, view: 'single', showCarriers: true },
    },
    'summary-all': {
      ariaLabel: 'Side-by-side comparison of three salt states: solid salt has locked ions and stays dark; salt in water and molten salt have free ions and light the bulb.',
      interactiveControls: [],
      params: { sample: 'Molten salt', closed: true, view: 'row', showCarriers: false },
    },
  };

  static ARIA_LABEL = 'Interactive bulb conductivity lab comparing solid salt, sugar water, salt water, and molten salt.';

  constructor(container, config) {
    super(container, config);
    this._sample = 'Solid salt';
    this._closed = false;
    this._view = 'single';
    this._showCarriers = false;
    this._lever = 0;
    this._glow = 0;
    this._flow = 0;
    this._runAt = -99;
    this._settled = true;
    this._replayBox = null;
  }

  _isLit(sample = this._sample) {
    return this._closed && (sample === 'Salt water' || sample === 'Molten salt');
  }

  _startRun(resetSwitch = true) {
    if (reducedMotion()) {
      this._lever = this._closed ? 1 : 0;
      this._glow = this._isLit() ? 1 : 0;
      this._flow = this._isLit() || this._view === 'row' ? 0.55 : 0;
      this._settled = true;
      return;
    }
    if (resetSwitch && this._view !== 'row') {
      this._lever = 0;
      this._glow = 0;
    } else {
      this._lever = this._closed ? 1 : 0;
      this._glow = this._isLit() ? 1 : 0;
    }
    this._flow = 0;
    this._runAt = this.age;
    this._settled = false;
    this.animateFor?.(Math.round((FLOW_S + 0.25) * 1000));
  }

  getControlValue(id) {
    if (id === 'sample') return this._sample;
    return undefined;
  }

  applyWorldParams(p) {
    if (!p || typeof p !== 'object') return;
    if (typeof p.sample === 'string' && SAMPLES.includes(p.sample)) {
      this._sample = p.sample;
    }
    if (typeof p.closed === 'boolean') {
      this._closed = p.closed;
    }
    if (typeof p.view === 'string') {
      this._view = p.view;
    }
    if (typeof p.showCarriers === 'boolean') {
      this._showCarriers = p.showCarriers;
    }
    if (this._closed || this._view === 'row') {
      this._startRun(this._view !== 'row');
    } else {
      this._lever = 0;
      this._glow = 0;
      this._flow = 0;
      this._settled = true;
    }
    this.requestUiUpdate?.();
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'sample') {
      this._sample = SAMPLES.includes(v) ? v : 'Solid salt';
      if (!this._applyingEpisodeState) {
        this._closed = true;
        this._view = 'single';
        this._showCarriers = false;
        this._startRun(true);
        this.recordObservation('sample', this._sample);
      }
    } else if (id === 'closed') {
      this._closed = Boolean(v);
    } else if (id === 'view') {
      this._view = String(v || 'single');
    } else if (id === 'showCarriers') {
      this._showCarriers = Boolean(v);
    }
    if (this._applyingEpisodeState) {
      if (this._closed || this._view === 'row') {
        this._startRun(this._view !== 'row');
      } else {
        this._lever = 0;
        this._glow = 0;
        this._flow = 0;
        this._settled = true;
      }
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (!p) return;
    if (this._replayBox && hit([this._replayBox], p, 6)) {
      this._startRun(this._view !== 'row');
      return;
    }
    if (!this._guard('sample')) return;
    if (p.y < 8 || p.y > 328) return;
    const idx = SAMPLES.indexOf(this._sample);
    const next = SAMPLES[(idx + 1) % SAMPLES.length];
    this.onControlChange('sample', next);
  }

  update(d) {
    const lt = this._closed ? 1 : 0;
    this._lever += Math.sign(lt - this._lever) * Math.min(Math.abs(lt - this._lever), d / LEVER_S);
    const gt = this._isLit() && this._lever > 0.85 ? 1 : 0;
    this._glow += Math.sign(gt - this._glow) * Math.min(Math.abs(gt - this._glow), d / GLOW_S);

    if (!this._settled && !reducedMotion()) {
      const elapsed = this.age - this._runAt;
      if (elapsed < FLOW_S) {
        this._flow = Math.max(0, elapsed / FLOW_S);
      } else {
        this._flow = 1;
        if (Math.abs(this._lever - lt) < 1e-3 && Math.abs(this._glow - gt) < 1e-3) {
          this._settled = true;
        }
      }
    } else if (reducedMotion()) {
      if (Math.abs(this._lever - lt) < 1e-3 && Math.abs(this._glow - gt) < 1e-3) {
        this._settled = true;
      }
    }
  }

  busy() {
    const lt = this._closed ? 1 : 0;
    const gt = this._isLit() ? 1 : 0;
    if (Math.abs(this._lever - lt) > 1e-3 || Math.abs(this._glow - gt) > 1e-3) return true;
    return !this._settled && !reducedMotion();
  }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');
    this._replayBox = null;

    if (this._view === 'row') {
      drawFloor(ctx, c, 232);
      this._drawRow(ctx, c);
      this._replayBox = button(ctx, c, 'Replay', 576, 6, 90, 28, { size: 15, bg: c.raised });
      return;
    }

    const isMolten = this._sample === 'Molten salt';
    const benchY = isMolten ? 302 : 292;
    drawFloor(ctx, c, benchY + 26);
    drawBench(ctx, c, 36, 644, benchY, { h: 24 });

    const rigX = 340;
    const rigScale = isMolten ? 0.60 : 0.68;
    const rigY = isMolten ? benchY - 56 : benchY;

    if (isMolten) {
      const flameK = reducedMotion() ? 0.85 : 0.82 + 0.07 * Math.sin(this._flow * Math.PI * 10);
      this._drawStand(ctx, c, rigX, benchY, 56, flameK);
    }

    drawRig(ctx, c, rigX, rigY, rigScale, {
      ...this._sampleLook(c, this._sample),
      lever: this._lever,
      glow: this._glow,
      signs: this._closed && (this._sample === 'Salt water' || isMolten),
    });

    // Animated electron beads along metal wires when conducting
    if (this._isLit() && this._glow > 0.25) {
      this._drawWireElectrons(ctx, c, rigX, rigY, rigScale);
    }

    // Left sample chip + crisp >= 15px sub-note
    const sampleTitle = isMolten ? 'Molten salt (801 \u00b0C)' : this._sample;
    tag(ctx, c, sampleTitle, 118, 250, { bg: c.raised, size: 17 });

    const subNote = !this._closed
      ? 'no water \u00b7 switch open'
      : this._sample === 'Solid salt'
        ? 'ions locked in crystal'
        : this._sample === 'Sugar water'
          ? 'neutral molecules (0)'
          : this._sample === 'Salt water'
            ? 'Na\u207a & Cl\u207b free in water'
            : 'no water \u00b7 ions free';
    tag(ctx, c, subNote, 118, 286, { bg: c.bgSurface, ink: c.label, size: 15 });

    // Right status chip
    if (!this._closed) {
      tag(ctx, c, 'Bulb: ?', 566, 84, { bg: c.warning, ink: chipInk(c, c.warning), size: 19 });
    } else {
      const lit = this._isLit();
      tag(ctx, c, lit ? 'Bulb glows' : 'Bulb stays dark', 572, 108, {
        bg: lit ? c.good : c.bad,
        ink: chipInk(c, lit ? c.good : c.bad),
        size: 18,
      });
    }

    // Carrier callouts on dedicated coaching state
    if (this._showCarriers && this._sample === 'Salt water' && this._closed) {
      tag(ctx, c, 'wires: e\u207b electrons', 568, 152, { bg: c.warning, ink: chipInk(c, c.warning), size: 15 });
      tag(ctx, c, 'liquid: Na\u207a & Cl\u207b ions', 568, 190, { bg: c.accent, ink: chipInk(c, c.accent), size: 15 });
    }

    // Replay button on active test/coaching states (never on unspoiled setup)
    if (this._closed) {
      this._replayBox = button(ctx, c, 'Replay', 576, 6, 90, 28, { size: 15, bg: c.raised });
    }

    // Interactive hint pill (ONLY when interactive!)
    if (this._guard('sample')) {
      tag(ctx, c, 'Tap rig or pick a sample', 340, 316, {
        bg: c.raised,
        ink: c.label,
        size: 15,
      });
    }
  }

  _drawWireElectrons(ctx, c, rigX, rigY, scale) {
    const phase = reducedMotion() ? 0.35 : this._flow * 2.2;
    const emphasize = this._showCarriers;
    const dotR = emphasize ? 7.5 : 5.2;
    const dotCol = c.warning;
    const rimCol = darken(dotCol, 0.4);

    ctx.save();
    ctx.translate(rigX, rigY);
    ctx.scale(scale, scale);

    const drawStream = (pts, totalLen, count, reverse) => {
      for (let i = 0; i < count; i++) {
        const u = ((i / count + (reverse ? -phase : phase)) % 1 + 1) % 1;
        const pt = along(pts, u * totalLen);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = rimCol;
        ctx.stroke();
        if (emphasize) {
          ctx.fillStyle = inkOn(c, dotCol);
          ctx.font = font(c, 800, 11, true);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('e\u207b', pt.x, pt.y + 0.5);
        }
      }
    };

    // Electrons flow out of the negative terminal (left side of cell) toward left rod,
    // and return from the right (+) rod back to the right side of cell.
    drawStream(WIRE_LEFT, WIRE_LEFT_LEN, 6, true);
    drawStream(WIRE_RIGHT, WIRE_RIGHT_LEN, 6, true);
    ctx.restore();
  }

  _drawStand(ctx, c, x, y, lift, flameK = 0.85) {
    drawBurner(ctx, c, x, y, flameK);
    const metal = mix(c.waste, c.label, 0.22);
    ctx.save();
    ctx.fillStyle = metal;
    rr(ctx, x - 78, y - lift - 3, 156, 8, 4);
    ctx.fill();
    ctx.strokeStyle = darken(metal, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.strokeStyle = metal;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + s * 66, y - lift + 3);
      ctx.lineTo(x + s * 78, y - 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  _sampleLook(c, sample, forceClosed = this._closed) {
    if (sample === 'Solid salt') {
      return {
        level: 0,
        contents: (cx, sy, g) => this._drawFixedIons(cx, c, g, forceClosed),
      };
    }
    if (sample === 'Sugar water') {
      return {
        level: 0.74,
        fill: c.water,
        opacity: 0.42,
        contents: (cx, sy, g) => this._drawSugarMolecules(cx, c, sy, g),
      };
    }
    if (sample === 'Salt water') {
      return {
        level: 0.74,
        fill: c.water,
        opacity: 0.45,
        contents: (cx, sy, g) => this._drawFreeIons(cx, c, sy, g, forceClosed),
      };
    }
    // Molten salt
    return {
      level: 0.70,
      shape: 'tumbler',
      fill: mix(c.flame, c.warning, 0.32),
      opacity: 0.58,
      contents: (cx, sy, g) => this._drawFreeIons(cx, c, sy, g, forceClosed),
    };
  }

  _drawFixedIons(ctx, c, g, closed) {
    // Tiny bounded thermal jitter when switch closes, proving ions are stuck in lattice
    const vib = closed && !this._settled && !reducedMotion()
      ? Math.sin(this._flow * Math.PI * 14) * 1.4
      : 0;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 6; i++) {
        const dx = ((i + j) % 2 === 0 ? vib : -vib);
        drawIon(ctx, c, -90 + i * 36 + dx, g.floor - 22 - j * 36, {
          charge: (i + j) % 2 === 0 ? 1 : -1,
          r: ION_R,
        });
      }
    }
  }

  _drawFreeIons(ctx, c, sy, g, moving) {
    const y0 = sy + 22;
    const y1 = g.floor - 20;
    const left = -94;
    const right = 94;
    const f = moving ? this._flow : 0;

    // Subtle directional drift guide arrows inside the liquid when conducting
    if (moving && (this._glow > 0.25 || this._view === 'row')) {
      ctx.save();
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const ay1 = lerp(y0, y1, 0.28);
      const ay2 = lerp(y0, y1, 0.74);
      // Na+ drifts left toward (-) rod
      ctx.strokeStyle = alpha(c.s1, 0.55);
      ctx.beginPath();
      ctx.moveTo(28, ay1);
      ctx.lineTo(-28, ay1);
      ctx.moveTo(-18, ay1 - 8);
      ctx.lineTo(-28, ay1);
      ctx.lineTo(-18, ay1 + 8);
      ctx.stroke();
      // Cl- drifts right toward (+) rod
      ctx.strokeStyle = alpha(c.s3, 0.55);
      ctx.beginPath();
      ctx.moveTo(-28, ay2);
      ctx.lineTo(28, ay2);
      ctx.moveTo(18, ay2 - 8);
      ctx.lineTo(28, ay2);
      ctx.lineTo(18, ay2 + 8);
      ctx.stroke();
      ctx.restore();
    }

    for (const q of LOOSE) {
      const u = ((q.u + f * 1.15 * (q.pos ? -1 : 1)) % 1 + 1) % 1;
      const x = lerp(left, right, u);
      const y = lerp(y0, y1, q.row) + Math.sin(u * 8 + q.ph) * 4;
      drawIon(ctx, c, x, y, { charge: q.pos ? 1 : -1, r: ION_R });
    }
  }

  _drawSugarMolecules(ctx, c, sy, g) {
    const y0 = sy + 24;
    const y1 = g.floor - 22;
    const left = -90;
    const right = 90;
    const fill = mix(c.s4, c.bgSurface, 0.25);
    const rim = darken(c.s4, 0.28);
    const ink = inkOn(c, fill);
    const drift = reducedMotion() ? 0 : this._flow * Math.PI * 2.5;
    ctx.save();
    ctx.font = font(c, 700, 15, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of SUGARS) {
      // Gentle aimless thermal bobbing — no net pull to either electrode
      const x = lerp(left, right, s.u) + Math.cos(drift + s.ph) * 5;
      const y = lerp(y0, y1, s.row) + Math.sin(drift * 1.2 + s.ph) * 4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 - Math.PI / 6;
        const px = x + Math.cos(a) * 14;
        const py = y + Math.sin(a) * 14;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = rim;
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillText('0', x, y + 1);
    }
    ctx.restore();
  }

  _drawRow(ctx, c) {
    const bench = 204;
    const sc = 0.42;
    drawBench(ctx, c, 14, 666, bench, { h: 20 });
    const cols = [
      { x: 118, sample: 'Solid salt', title: 'Solid salt', state: 'ions locked \u00b7 dark', lit: false },
      { x: 340, sample: 'Salt water', title: 'Salt in water', state: 'ions free \u00b7 glows', lit: true },
      { x: 562, sample: 'Molten salt', title: 'Molten salt', state: 'ions free \u00b7 glows', lit: true },
    ];
    cols.forEach((col) => {
      drawRig(ctx, c, col.x, bench, sc, {
        ...this._sampleLook(c, col.sample, true),
        lever: 1,
        glow: col.lit ? 1 : 0,
      });
      tag(ctx, c, col.title, col.x, 250, { size: 17, bg: c.raised, ink: c.label });
      tag(ctx, c, col.state, col.x, 294, {
        size: 16,
        bg: col.lit ? c.good : c.bad,
        ink: chipInk(c, col.lit ? c.good : c.bad),
      });
    });
  }
}
