// MixtureBenchScene - three beakers on a bench, a hand lens, and a laser you aim across them.
//
// Three mounts, told apart by the beat count (the only thing the scene sees):
//   3  blk-l01-s01, the hook. Look at each beaker through a lens: grains in B, none in C. The laser
//      and the clock arrive on the last beat, unlit, so the predict that follows stays open.
//   0  blk-l01-s02, the predict (role: setup). Beakers and an unlit pointer. Nothing to press.
//   4  blk-l01-s03, the answer. b0 aim the beam at each beaker. b1 the close-up: light is scattered
//      by particles, and some of it reaches your eye; dissolved salt has none big enough.
//      b2 the two words on the beakers. b3 milk looks uniform and the beam says it is not.
//
// `scatters` per beaker is the whole model: every drawn difference comes from it.
// The clock is only shown here: the settling test belongs to SettleFilterScene.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, blob, clamp01, darken, drawBackdrop, drawDepth, drawShadow, font, inkOn, lighten, luma, mix,
  mulberry32, outBack, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawIcon } from 'simulations/base/kit/SimIcons.js';
import {
  BENCH, BENCH3,
  beakerBox, benchLiquid, liquidLevel, liquidMid, scatterGrains,
  drawBenchBackdrop, drawBeaker, drawPaperLabel, drawLiquid, drawChalk, drawClock, drawBeam, drawPointer,
} from './MixtureBenchKit.js';

// Phone: the scene is under half size, so small text is raised to read at about 10 px.
const PHONE = !!globalThis.matchMedia?.('(max-width: 600px)').matches;
const fs = (px) => (PHONE ? Math.max(px, 25) : px);

const SIZE = { w: BENCH3.w, h: BENCH3.h };
const FRAC = BENCH3.frac;
const BEAKERS = [
  { key: 'A', cx: BENCH3.cx.A, scatters: false },
  { key: 'B', cx: BENCH3.cx.B, scatters: true },
  { key: 'C', cx: BENCH3.cx.C, scatters: true },
].map((b) => {
  const box = beakerBox(b.cx, SIZE);
  return { ...b, box, head: box.x + box.w + 10, wall: box.x - 22, midY: liquidMid(box, FRAC) };
});
const byKey = (k) => BEAKERS.find((b) => b.key === k) ?? BEAKERS[0];
const DEPTH = BEAKERS[0].box.floor - liquidLevel(BEAKERS[0].box, FRAC);

const GRAIN_N = 32;
const BEAM = { thin: 3, glow: 16, core: 4, patch: 18 };
const CLOCK = { x: 56, y: 104, r: 30 };
const LENS = { y: 262, r: 122 };
const ZOOM = { x: 340, y: 214, r: 162, beam: 186, eye: 426 };
const POP_S = 0.45;
const ZOOM_S = 1.25;

const S_LOOK = 0, S_LENS = 1, S_TOOLS = 2;
const S_SEE = 0, S_WHY = 1, S_WORDS = 2, S_MILK = 3;
const MAP_HOOK = [S_LOOK, S_LENS, S_TOOLS].map((i) => [{ idx: i, dwellMs: null }]);
const MAP_ANSWER = [S_SEE, S_WHY, S_WORDS, S_MILK].map((i) => [{ idx: i, dwellMs: null }]);

export class MixtureBenchScene extends SimScene {
  static BEAT_STEP_MAP = MAP_HOOK;
  static BEAT_MAPS = { 3: MAP_HOOK, 4: MAP_ANSWER };
  static CONTROLS_IN_SIGHT = true;
  static ARIA_LABEL =
    'Three labelled glass beakers stand on a bench: A clear, B cloudy with chalk grains, C evenly cloudy with milk. '
    + 'A hand lens shows grains in B and none in C. A red laser pointer sends its beam through one beaker at a time: '
    + 'the path shows in B and in C and not in A, because particles in B and C scatter the light.';
  static CONTROLS = [
    { type: 'segmented', id: 'look', label: 'Hand lens', value: 'off', options: [
      { value: 'off', label: 'Off' }, { value: 'A', label: 'A' }, { value: 'B', label: 'B' }, { value: 'C', label: 'C' }] },
    { type: 'segmented', id: 'aim', label: 'Aim the beam at', value: 'B', options: ['A', 'B', 'C'] },
  ];

  static EPISODE_STATES = {
    predict: {
      beat: 0, count: 0,
      interactiveControls: [],
      ariaLabel: {
        en: 'Three labelled glass beakers on a bench: A clear liquid, B cloudy with white chalk grains, C evenly cloudy. An unlit red laser pointer stands beside them.',
      },
    },
    'observe-c': {
      beat: 0, count: 4,
      params: { aim: 'B' },
      interactiveControls: ['aim'],
      ariaLabel: {
        en: 'The red laser pointer is lit on beaker B, where a bright red path crosses the liquid. Aim the beam at beaker C to test it.',
      },
      observations: {
        aim: {
          A: { en: 'Aimed at A: the beam enters and exits, with no red path visible inside beaker A.' },
          B: { en: 'Aimed at B: a bright red path crosses beaker B, glinting off white chalk grains.' },
          C: { en: 'Aimed at C: a bright red path crosses beaker C too, even though the hand lens resolved no grains.' },
        },
      },
    },
    'observe-c-lit': {
      beat: 0, count: 4,
      params: { aim: 'C' },
      interactiveControls: [],
      ariaLabel: {
        en: 'The red laser pointer is locked on beaker C, showing a bright red path straight across the cloudy milk mixture.',
      },
    },
    'observe-bench': {
      beat: 0, count: 4,
      params: { aim: 'B' },
      interactiveControls: ['aim'],
      ariaLabel: {
        en: 'The red laser pointer is lit on beaker B. Aim the beam at A and C to compare all three mixtures from the side.',
      },
      observations: {
        aim: {
          A: { en: 'Aimed at A: light passes through to the far wall, with no red path visible inside beaker A.' },
          B: { en: 'Aimed at B: a bright red path crosses beaker B as chalk grains scatter the light.' },
          C: { en: 'Aimed at C: a bright red path crosses beaker C too, revealing suspended scattering particles.' },
        },
      },
    },
    'mechanism-c': {
      beat: 1, count: 4,
      params: { aim: 'C' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Close-up inside beaker C: the red beam meets suspended particles that scatter rays in all directions, sending light to your eye at the side.',
      },
    },
    'mechanism-a': {
      beat: 1, count: 4,
      params: { aim: 'A' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Close-up inside beaker A: dissolved salt particles are too small to scatter a visible path in this test, so the beam continues straight to the left wall and none turns to your eye.',
      },
    },
    'words-setup': {
      beat: 0, count: 4,
      params: { aim: 'C' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Bench view with the laser shining through C: A showed no path, while B and C both showed a bright red path.',
      },
    },
    'words-milk': {
      beat: 3, count: 4,
      params: { aim: 'C' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Labelled bench view: beaker A is marked homogeneous, while beakers B and C are both marked heterogeneous.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this._grains = scatterGrains(GRAIN_N, 7, { depth: DEPTH, rMin: 2.6, rMax: 4.6 });
    this._aim = 'B';
    this._look = 'off';
    this._seen = new Set();          // beakers looked at, and beakers the beam has crossed
    this._lit = new Set(['B']);          // the beam opens on B
    this._foundLook = false;
    this._foundBeam = false;
    this._zoomT = ZOOM_S;
    this._lensT = 1;
  }

  get _mount() {
    if (this.beatCount === 4) return 'answer';
    if (this.beatCount === 3) return 'hook';
    return 'setup';
  }

  isControlHidden(id) {
    if (id === 'look') return !(this._mount === 'hook' && this.stage === S_LENS);
    if (id === 'aim') return this._mount !== 'answer';
    return false;
  }

  getControlValue(id) {
    if (id === 'look') return this._look;
    if (id === 'aim') return this._aim;
    return super.getControlValue(id);
  }

  enter(stage) {
    this._look = 'off';
    this._aim = stage === S_MILK && this.beatCount === 4 ? 'C' : 'B';
    this._zoomT = stage === S_WHY ? 0 : ZOOM_S;
  }

  update(d) {
    if (this._zoomT < ZOOM_S) this._zoomT = Math.min(ZOOM_S, this._zoomT + d);
    if (this._lensT < POP_S) this._lensT = Math.min(POP_S, this._lensT + d);
  }

  busy() { return this._zoomT < ZOOM_S || this._lensT < POP_S; }

  // -- controls ---------------------------------------------------------------------------------
  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'look') this._setLook(String(v));
    if (id === 'aim') this._setAim(String(v));
    this.requestUiUpdate?.();
  }

  _setLook(k) {
    this._look = k;
    this._lensT = 0;
    if (k === 'off') return;
    this._seen.add(k);
    if (!this._foundLook && this._seen.has('B') && this._seen.has('C') && k === 'C') {
      this._foundLook = true;
      this.celebrate(byKey('C').cx, LENS.y, 22, { key: 'no-grains', lookAt: true });
    }
  }

  _setAim(k) {
    this._aim = k;
    this._zoomT = this.stage === S_WHY ? 0 : ZOOM_S;
    this._lit.add(k);
    if (!this._foundBeam && this._lit.size === 3 && this.stage === S_SEE) {
      this._foundBeam = true;
      this.celebrate(byKey('C').cx, byKey('C').midY, 22, { key: 'c-shows-beam', lookAt: true });
    }
  }

  pointerDown(p) {
    const b = BEAKERS.find((x) => p.x > x.box.x - 8 && p.x < x.box.x + x.box.w + 8 && p.y > x.box.y && p.y < BENCH.y);
    if (!b) return;
    if (!this.isControlHidden('look') && this._guard('look')) {
      this._setLook(this._look === b.key ? 'off' : b.key);
      this.recordObservation?.('look', this._look);
    } else if (!this.isControlHidden('aim') && this._guard('aim')) {
      this._setAim(b.key);
      this.recordObservation?.('aim', b.key);
    } else {
      return;
    }
    this.requestUiUpdate?.();
    this.animateFor(400);
  }

  // -- drawing ----------------------------------------------------------------------------------
  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');
    drawDepth(ctx, c);
    drawBenchBackdrop(ctx, c, { wallRect: { x: 12, y: 112, w: 656, h: 280 } });
    const answer = this._mount === 'answer';
    const lit = answer && this.stage !== S_WHY;
    for (const b of BEAKERS) this._beaker(ctx, c, b, lit && b.key === this._aim);
    if (answer || this._mount === 'setup' || this.stage === S_TOOLS) this._laser(ctx, c, lit);
    if (this._mount === 'hook' && this.stage === S_TOOLS) this._clock(ctx, c);
    if (answer && this.stage >= S_WORDS) this._tags(ctx, c);
    if (this._mount === 'hook' && this._look !== 'off' && this.stage === S_LENS) this._lens(ctx, c);
    if (answer && this.stage === S_WHY) this._zoom(ctx, c);
  }

  // Focus parts (canvasFocus.js), design px, for the frame just drawn.
  // b1 (S_SEE, the answer): the three beakers with their paper labels (glass y 152..392,
  // label at y 416, 31 high). b2 (S_WHY): the close-up - the beam (its leading edge from
  // this._zoomT, the field enter() already resets), the particles it meets, and the eye.
  narrParts() {
    if (this._mount === 'answer' && this.stage === S_WHY) {
      const u = clamp01(this._zoomT / ZOOM_S);
      const front = ZOOM.x + ZOOM.r - (ZOOM.r * 2 + 20) * clamp01(u / 0.45);
      return {
        'beam': [front - 12, ZOOM.beam - 22, (ZOOM.x + ZOOM.r + 12) - (front - 12), 44],
        'particles': [200, 152, 280, 88],
        'eye': [268, 412, 144, 96],
      };
    }
    return {
      'beaker-a': [31, 140, 174, 304],
      'beaker-b': [241, 140, 174, 304],
      'beaker-c': [451, 140, 174, 304],
      'beam': null,
      'particles': null,
      'eye': null,
    };
  }

  _beaker(ctx, c, b, lit) {
    const look = benchLiquid(c, b.key);
    drawBeaker(ctx, c, b.box, {});
    drawLiquid(ctx, c, b.box, { frac: FRAC, fill: look.fill, alphaMix: look.mix });
    if (b.key === 'B') {
      drawChalk(ctx, c, b.box, this._grains, { depth: DEPTH });
    }
    drawPaperLabel(ctx, c, b.key, b.cx, BENCH.y + 24, undefined, fs(22));
    if (!lit) return;
    drawBeam(ctx, c, b.box, {
      headX: b.head, wallX: b.wall, insideColor: c.bad, inside: b.scatters, y: b.midY, ...BEAM,
    });
    if (b.key === 'B') this._glints(ctx, c, b);
  }

  /** Grains the beam passes through flash brighter: each one is throwing light sideways. */
  _glints(ctx, c, b) {
    const top = b.box.floor - DEPTH;
    for (const g of this._grains) {
      const y = top + g.gy * DEPTH;
      if (Math.abs(y - b.midY) > 9) continue;
      const x = b.box.x + 6 + g.gx * b.box.iw;
      ctx.fillStyle = alpha(lighten(c.bad, 0.55), 0.95);
      ctx.beginPath(); ctx.arc(x, b.midY, g.r + 1, 0, Math.PI * 2); ctx.fill();
    }
  }

  /** The pointer on its stand. It arrives with a spring on the hook's last beat. */
  _laser(ctx, c, lit) {
    const b = byKey(this._mount === 'answer' ? this._aim : 'B');
    const k = this._mount === 'hook' ? outBack(clamp01(this.age / POP_S)) : 1;
    ctx.save();
    ctx.translate(b.head + 22, BENCH.y);
    ctx.scale(k, k);
    ctx.translate(-(b.head + 22), -BENCH.y);
    drawPointer(ctx, c, b.head + 22, BENCH.y, { lit, headX: b.head - 2, headY: b.midY });
    ctx.restore();
  }

  _clock(ctx, c) {
    const k = outBack(clamp01((this.age - 0.15) / POP_S));
    ctx.save();
    ctx.translate(CLOCK.x, CLOCK.y);
    ctx.scale(k, k);
    ctx.translate(-CLOCK.x, -CLOCK.y);
    drawClock(ctx, c, CLOCK.x, CLOCK.y, CLOCK.r, 0, { ticks: 10 });
    ctx.restore();
  }

  /** The two words, one on each beaker. Milk waits for its own beat. */
  _tags(ctx, c) {
    const milk = this.stage === S_MILK;
    const tag = (b, text, bg) => pill(ctx, c, text, b.cx, b.box.y - 26, { bg, size: fs(18) });
    tag(BEAKERS[0], 'homogeneous', c.s1);
    tag(BEAKERS[1], 'heterogeneous', c.s5);
    tag(BEAKERS[2], milk ? 'heterogeneous' : 'looks uniform?', milk ? c.s5 : c.raised);
  }

  /** The hand lens: a big round view of what is in the liquid. */
  _lens(ctx, c) {
    const b = byKey(this._look);
    const k = outBack(clamp01(this._lensT / POP_S));
    const x = Math.max(LENS.r + 16, Math.min(680 - LENS.r - 40, b.cx));
    const y = LENS.y, r = LENS.r * k;
    if (r < 2) return;
    const look = benchLiquid(c, b.key);
    drawShadow(ctx, c, x + 8, y + r + 8, r * 0.8, 9);
    ctx.lineCap = 'round';                                // the handle, down to the right
    ctx.strokeStyle = darken(c.gold, 0.32);
    ctx.lineWidth = 22 * k;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.74, y + r * 0.74);
    ctx.lineTo(x + r * 1.1, y + r * 1.02);
    ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = mix(c.bgSurface, look.fill, b.key === 'A' ? 0.45 : 0.86);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (b.key === 'B') this._lensGrains(ctx, c, x, y, r);
    if (b.key === 'C') {                                  // even cloud, and nothing else to see
      ctx.fillStyle = alpha(lighten(c.glass, 0.9), 0.5);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.fillStyle = alpha(lighten(c.glass, 0.9), 0.5);    // the curve of the glass, top left
    ctx.beginPath();
    ctx.ellipse(x - r * 0.42, y - r * 0.52, r * 0.3, r * 0.14, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = darken(c.gold, 0.18);
    ctx.lineWidth = 11 * k;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = alpha(lighten(c.gold, 0.4), 0.8);
    ctx.lineWidth = 3 * k;
    ctx.beginPath(); ctx.arc(x, y, r + 2, Math.PI * 0.95, Math.PI * 1.6); ctx.stroke();
    if (k > 0.9) {
      pill(ctx, c, { A: 'clear liquid', B: 'white grains', C: 'no grains: only cloudy' }[b.key], x, y - r - 24, { bg: c.accent, size: fs(18) });
    }
  }

  _lensGrains(ctx, c, x, y, r) {
    const rnd = mulberry32(21);
    for (let i = 0; i < 17; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.92;
      const gx = x + Math.cos(a) * d, gy = y + Math.sin(a) * d;
      const s = (10 + rnd() * 13) * (r / LENS.r), ph = rnd() * 6;
      ctx.fillStyle = darken(c.glass, 0.26);
      blob(ctx, gx + 2, gy + 2.5, s, s * 0.84, 7, 0.2, ph); ctx.fill();
      ctx.fillStyle = lighten(c.glass, 0.9);
      blob(ctx, gx, gy, s, s * 0.84, 7, 0.2, ph); ctx.fill();
      ctx.fillStyle = alpha(darken(c.glass, 0.08), 0.5);
      ctx.beginPath(); ctx.ellipse(gx + s * 0.25, gy + s * 0.28, s * 0.42, s * 0.26, 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  /**
   * Polished optical close-up: laser enters from right -> passes straight left ->
   * suspended particles in B/C scatter luminous rays down into your eye at the side;
   * dissolved salt in A scatters nothing sideways, so your eye sees no path.
   */
  _zoom(ctx, c) {
    const b = byKey(this._aim);
    const { x, y, r, beam, eye } = ZOOM;
    const u = clamp01(this._zoomT / ZOOM_S);
    const beamU = clamp01(u / 0.48);
    const rayU = clamp01((u - 0.34) / 0.56);

    // Dim the lab bench backdrop so the optical ray diagram commands full focus
    ctx.fillStyle = alpha(c.bgDeep, 0.82);
    ctx.fillRect(0, 0, 680, 520);

    // Always use a deep dark optical-chamber interior (in both light & dark themes) so red light & droplets read crisply
    const baseDark = luma(c.bgDeep) < luma(c.ink) ? c.bgDeep : c.ink;
    const darkChamber = darken(mix(baseDark, c.water, 0.22), 0.28);
    const look = benchLiquid(c, b.key);
    const chamberFill = b.key === 'A' ? darkChamber : mix(darkChamber, look.fill, 0.12);

    // --- 1. Right-side mini laser emitter + incoming beam into the lens ---
    const emitterX = x + r + 52;
    this._zoomEmitter(ctx, c, emitterX, beam);
    const inStart = emitterX - 18;
    const beamLeftEdge = x - r - 108;
    const front = inStart - (inStart - beamLeftEdge) * beamU;
    // Incoming segment outside right rim
    if (front < inStart) {
      this._zoomBeam(ctx, c, Math.max(front, x + r - 4), inStart, beam, false);
    }

    // --- 2. Left-side straight-through exiting beam ("passes right by") ---
    const exitRight = x - r + 4;
    if (front < exitRight) {
      const exitTip = Math.max(front, beamLeftEdge + 18);
      this._zoomBeam(ctx, c, exitTip, exitRight, beam, false);
      if (beamU > 0.82) {
        this._arrowHead(ctx, exitTip - 2, beam, Math.PI, 9, lighten(c.bad, 0.35));
      }
    }

    // --- 3. Circular optical viewport (clipped interior) ---
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();

    // Radial vignette inside the optical chamber
    const rad = ctx.createRadialGradient(x, beam, 18, x, y, r);
    rad.addColorStop(0, lighten(chamberFill, 0.08));
    rad.addColorStop(1, darken(chamberFill, 0.25));
    ctx.fillStyle = rad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Beam crossing inside the viewport (right to left) with animated direction chevrons
    const insideLeft = Math.max(front, x - r - 4);
    const insideRight = Math.min(inStart, x + r + 4);
    if (insideLeft < insideRight) {
      this._zoomBeam(ctx, c, insideLeft, insideRight, beam, true);
    }

    // Particles & local scattering inside viewport
    const parts = this._zoomParts(b);
    for (const p of parts) {
      if (!p.hit) this._particle(ctx, c, b, p, false);
    }
    for (const p of parts) {
      if (p.hit) {
        const hitYet = front < p.x;
        if (hitYet) {
          const pRayU = clamp01((rayU - p.delay) / 0.72);
          this._scatterBurst(ctx, c, p, pRayU);
        }
        this._particle(ctx, c, b, p, hitYet);
      }
    }

    // Quiet hint inside the empty lower space of Beaker A (with clean dark pill backdrop so specks never clutter text)
    if (!b.scatters && rayU > 0.45) {
      ctx.save();
      ctx.globalAlpha = clamp01((rayU - 0.45) / 0.4);
      const ty = y + 66;
      const hintSz = PHONE ? 19 : 14;
      ctx.font = font(c, 600, hintSz);
      const tw = ctx.measureText('no light turns sideways').width;
      rr(ctx, x - tw / 2 - 14, ty - 14, tw + 28, 28, 14);
      ctx.fillStyle = alpha(darken(chamberFill, 0.35), 0.88);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = alpha(lighten(c.glass, 0.8), 0.92);
      ctx.fillText('no light turns sideways', x, ty);
      ctx.restore();
    }
    ctx.restore();

    // --- 4. Viewport bezel ring + glass sheen ---
    ctx.save();
    ctx.strokeStyle = alpha(c.bgDeep, 0.55);
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = lighten(c.glass, 0.3);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = alpha(lighten(c.glass, 0.85), 0.65);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r - 4, Math.PI * 1.12, Math.PI * 1.48); ctx.stroke();
    ctx.restore();

    // --- 5. Scattered rays converging cleanly OUT of the lens straight into your eye (B & C) ---
    if (b.scatters && rayU > 0) {
      const hitParts = parts.filter((p) => p.hit);
      for (const p of hitParts) {
        if (front >= p.x) continue;
        const pRayU = clamp01((rayU - p.delay) / 0.72);
        this._eyeRay(ctx, c, p, pRayU, x, eye - 18);
      }
    }

    // --- 6. Observer's eye cleanly OUTSIDE below the lens (side view) ---
    const eyeLit = b.scatters && rayU > 0.75;
    if (eyeLit) {
      const glowA = clamp01((rayU - 0.75) / 0.25);
      const eg = ctx.createRadialGradient(x, eye, 4, x, eye, 42);
      eg.addColorStop(0, alpha(lighten(c.bad, 0.35), 0.48 * glowA));
      eg.addColorStop(1, alpha(c.bad, 0));
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(x, eye, 42, 0, Math.PI * 2); ctx.fill();
    }
    // Subtle pill backdrop behind eye so it stands cleanly on both light & dark themes
    ctx.save();
    rr(ctx, x - 34, eye - 24, 68, 46, 18);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.strokeStyle = eyeLit ? lighten(c.bad, 0.25) : alpha(c.border, 0.8);
    ctx.lineWidth = eyeLit ? 2.5 : 1.5;
    ctx.stroke();
    ctx.restore();
    drawIcon(ctx, c, 'eye', x, eye - 1, 26, { tone: eyeLit ? c.bad : c.s1 });
    pill(ctx, c, 'your eye (side view)', x, 474, { bg: c.raised, size: PHONE ? 19 : 15 });

    // --- 7. Clean contextual labels (zero overlap on desktop & 390px phone) ---
    const labelSz = PHONE ? 19 : 15;
    const tagMap = PHONE
      ? { A: 'inside A', B: 'inside B', C: 'inside C' }
      : { A: 'inside A · salt water', B: 'inside B · chalk', C: 'inside C · milk' };
    pill(ctx, c, tagMap[b.key] || `inside ${b.key}`, PHONE ? 82 : 108, 28, { bg: c.raised, size: labelSz });

    // Right emitter label & left straight-through label
    pill(ctx, c, 'laser', emitterX + 6, beam + 34, { bg: c.raised, size: PHONE ? 18 : 13 });
    if (beamU > 0.82) {
      pill(ctx, c, 'straight on', 88, beam + 34, { bg: c.raised, size: PHONE ? 18 : 13 });
    }

    // Top outcome badge once the ray story completes
    if (u >= 0.85) {
      const outcomeText = b.scatters
        ? (PHONE ? 'scattered to your eye' : 'particles scatter light to your eye')
        : (PHONE ? 'none reaches your eye' : 'passes straight on — none reaches your eye');
      pill(ctx, c, outcomeText, PHONE ? 426 : (x + 86), 28, { bg: b.scatters ? c.accent : c.raised, size: labelSz });
    }
  }

  _zoomEmitter(ctx, c, x, y) {
    ctx.save();
    rr(ctx, x - 12, y - 13, 56, 26, 7);
    ctx.fillStyle = darken(c.steel, 0.15);
    ctx.fill();
    ctx.strokeStyle = lighten(c.steel, 0.25);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Nozzle tip on left pointing into lens
    rr(ctx, x - 20, y - 7, 10, 14, 3);
    ctx.fillStyle = c.bad;
    ctx.fill();
    // Tiny indicator LED on body
    ctx.fillStyle = lighten(c.bad, 0.45);
    ctx.beginPath(); ctx.arc(x + 24, y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _zoomBeam(ctx, c, from, to, y, withChevrons) {
    if (from >= to) return;
    ctx.save();
    // Soft outer glow
    ctx.fillStyle = alpha(c.bad, 0.26);
    ctx.fillRect(from, y - 13, to - from, 26);
    // Mid glow
    ctx.fillStyle = alpha(lighten(c.bad, 0.15), 0.55);
    ctx.fillRect(from, y - 6.5, to - from, 13);
    // Bright laser core
    ctx.fillStyle = lighten(c.bad, 0.58);
    ctx.fillRect(from, y - 2.5, to - from, 5);
    // Crisp right-to-left direction chevrons so beam direction is immediately legible
    if (withChevrons) {
      ctx.strokeStyle = alpha(lighten(c.bad, 0.82), 0.9);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let cx = to - 28; cx > from + 20; cx -= 58) {
        ctx.beginPath();
        ctx.moveTo(cx + 6, y - 5);
        ctx.lineTo(cx, y);
        ctx.lineTo(cx + 6, y + 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _arrowHead(ctx, tipX, tipY, angle, size, col) {
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(angle);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, -size * 0.55);
    ctx.lineTo(-size * 0.72, 0);
    ctx.lineTo(-size, size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Fixed positions, so the view is the same every time. Dissolved salt is drawn far smaller. */
  _zoomParts(b) {
    const rnd = mulberry32(b.key.charCodeAt(0));
    const { x, y, r, beam } = ZOOM;
    const out = [];
    if (b.key === 'A') {
      for (let i = 0; i < 85; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.92;
        out.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: 2, hit: false, ph: 0, delay: 0 });
      }
      return out;
    }
    const big = b.key === 'B';
    const n = big ? 3 : 4;
    // Right-to-left ordered hit particles so scatter ripples cleanly as the beam hits each one
    for (let i = 0; i < n; i++) {
      const frac = (i + 0.5) / n;
      const px = x + r * 0.68 - frac * (r * 1.36);
      out.push({
        x: px,
        y: beam + (i % 2 === 0 ? -3 : 4),
        s: big ? 20 : 12,
        hit: true,
        ph: rnd() * 6,
        delay: i * 0.08,
      });
    }
    // Background suspended droplets outside the beam (kept clear of the beam & downward ray cone)
    const bgCoords = [
      [-110, -72], [-32, -88], [56, -78], [116, -54],
      [-122, 48], [-98, 96], [108, 62], [124, 24],
    ];
    for (const [dx, dy] of bgCoords) {
      out.push({ x: x + dx, y: y + dy, s: big ? 13 + rnd() * 5 : 7.5 + rnd() * 3.5, hit: false, ph: rnd() * 6, delay: 0 });
    }
    return out;
  }

  _particle(ctx, c, b, p, lit) {
    if (b.key === 'A') {
      ctx.fillStyle = alpha(lighten(c.glass, 0.5), 0.45);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
      return;
    }
    ctx.save();
    if (lit) {
      // Soft red scatter halo right around the illuminated droplet/grain
      const g = ctx.createRadialGradient(p.x, p.y, p.s * 0.4, p.x, p.y, p.s * 2.4);
      g.addColorStop(0, alpha(lighten(c.bad, 0.45), 0.72));
      g.addColorStop(1, alpha(c.bad, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = lit ? lighten(c.glass, 0.92) : alpha(lighten(c.glass, 0.75), 0.34);
    if (b.key === 'B') blob(ctx, p.x, p.y, p.s, p.s * 0.84, 7, 0.2, p.ph);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); }
    ctx.fill();
    if (lit) {
      ctx.strokeStyle = alpha(lighten(c.bad, 0.55), 0.85);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = alpha(darken(c.glass, 0.12), 0.35);
      ctx.beginPath(); ctx.ellipse(p.x + p.s * 0.2, p.y + p.s * 0.24, p.s * 0.42, p.s * 0.24, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** Delicate short omnidirectional scatter ticks around each hit particle (no spaghetti clutter). */
  _scatterBurst(ctx, c, p, u) {
    if (u <= 0) return;
    const inner = p.s + 4;
    const outer = inner + 22 * u;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(lighten(c.bad, 0.42), 0.48 * u);
    ctx.lineWidth = 2;
    const angles = [-2.55, -1.9, -1.25, -0.6, 0.45, 2.65];
    for (const a of angles) {
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner);
      ctx.lineTo(p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Crisp luminous ray with arrowhead travelling from a hit particle straight down into your eye. */
  _eyeRay(ctx, c, p, u, eyeX, eyeY) {
    if (u <= 0) return;
    const dx = eyeX - p.x;
    const dy = eyeY - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len, uy = dy / len;
    const startX = p.x + ux * (p.s + 3);
    const startY = p.y + uy * (p.s + 3);
    const endX = startX + (eyeX - startX) * u;
    const endY = startY + (eyeY - startY) * u;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.lineCap = 'round';
    // Soft outer glow
    ctx.strokeStyle = alpha(c.bad, 0.28);
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(endX, endY); ctx.stroke();
    // Crisp bright ray core
    ctx.strokeStyle = lighten(c.bad, 0.48);
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(endX, endY); ctx.stroke();
    // Mid-ray directional arrowhead + arrival arrowhead near eye
    if (u > 0.45) {
      const midX = startX + (eyeX - startX) * 0.46;
      const midY = startY + (eyeY - startY) * 0.46;
      this._arrowHead(ctx, midX, midY, ang, 9, lighten(c.bad, 0.62));
    }
    if (u > 0.88) {
      this._arrowHead(ctx, endX, endY, ang, 10, lighten(c.bad, 0.65));
    }
    ctx.restore();
  }
}
