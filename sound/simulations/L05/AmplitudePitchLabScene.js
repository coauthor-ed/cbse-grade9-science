/**
 * AmplitudePitchLabScene - companion simulation for L05 ("Two Bands: What Sets Pitch and Loudness?").
 * Compact landscape (680x320, H/W = 0.471) so canvas + single-row controls clear the 1280x720 footer.
 * Beat 0 (Two Bands lab):
 *   - bandTest: 'Ready' | 'Same pluck' | 'Thick, hard' | 'Thin, soft'
 * Beat 1 (Everyday Sounds transfer lab):
 *   - sound: 'Quiet room' | 'Thunder' | 'Mosquito' | 'Compare'
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, darken, drawBackdrop, drawBench, drawCard, drawVignette,
  font, inkOn, lighten, luma, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { drawDensityGraph, drawSoundArcs } from 'simulations/base/kit/SimWave.js';
import { drawStopwatch } from 'simulations/base/kit/SimApparatus.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { drawBolt, drawBoxAndBand, drawMosquito, drawStormCloud } from '../shared/SoundArt.js';

const TAU = Math.PI * 2;
const W = 680;
const H = 320;
const BENCH_Y = 216;
const BOX_W = 102;
const BOX_Y = 172;
const LEFT_X = 144;
const RIGHT_X = 524;
const RUN = 1.25;

const BAND_MODES = {
  'Ready': {
    run: false,
    left: { amp: 14, swingMm: 15, f: 3, bars: 2, tag: '' },
    right: { amp: 14, swingMm: 15, f: 1, bars: 2, tag: '' },
    centerTag: '15 mm each',
  },
  'Same pluck': {
    run: true,
    left: { amp: 14, swingMm: 15, f: 3, bars: 2, tag: '3× ticks · high pitch' },
    right: { amp: 14, swingMm: 15, f: 1, bars: 2, tag: '1× tick · low pitch' },
    centerTag: '15 vs 15 mm',
  },
  'Thick, hard': {
    run: true,
    left: { amp: 13, swingMm: 15, f: 3, bars: 2, tag: '3× ticks · medium' },
    right: { amp: 24, swingMm: 28, f: 1, bars: 4, tag: '1× tick · LOUD, low' },
    centerTag: '15 vs 28 mm',
  },
  'Thin, soft': {
    run: true,
    left: { amp: 6, swingMm: 6, f: 3, bars: 1, tag: '3× ticks · soft, high' },
    right: { amp: 18, swingMm: 20, f: 1, bars: 3, tag: '1× tick · louder, low' },
    centerTag: '6 vs 20 mm',
  },
};

const BAND_OBS = {
  'Ready': {
    en: 'Ready: thin band on the left and thick band on the right sit still on the bench, ready for the same pull.',
  },
  'Same pluck': {
    en: 'Same pluck: both bands swing 15 mm (equal loudness), yet in 1.00 s the thin band completes 3 swings while the thick band completes only 1 swing.',
  },
  'Thick, hard': {
    en: 'Thick, hard: plucking the thick band hard makes its swing 28 mm wide and fills 4 loudness bars, yet it still makes only 1 swing/s (low pitch).',
  },
  'Thin, soft': {
    en: 'Thin, soft: plucking the thin band softly shrinks its swing to 6 mm (1 loudness bar, soft), yet it still makes 3 swings/s (high pitch).',
  },
};

const SOUND_OBS = {
  'Quiet room': {
    en: 'Quiet room: storm cloud and mosquito stand beside an unplotted wave panel before testing.',
  },
  'Thunder': {
    en: 'Thunder (~50 Hz): tall density swings (4 loudness bars) with widely spaced waves (1 pitch bar, deep rumble).',
  },
  'Mosquito': {
    en: 'Mosquito (~600 Hz): tiny density swings (1 loudness bar, soft) with tightly packed waves (4 pitch bars, shrill whine).',
  },
  'Compare': {
    en: 'Compare: on the same graph scale, thunder is tall and wide (loud, low pitch) while a mosquito is short and packed (soft, high pitch).',
  },
};

export class AmplitudePitchLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static VISUAL_PROFILE = 'rich';
  static CONTINUOUS = true; // rubber bands and sound waves stay gently oscillating while active
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
  static BEAT_MAPS = {
    0: [[{ idx: 0, dwellMs: null }]],
    2: [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]],
  };
  static ARIA_LABEL =
    'Two cardboard boxes with a thin rubber band on the left and a thick rubber band on the right, plus a stopwatch and loudness bars. '
    + 'Plucking the thin band gives 3 swings per second (higher pitch) while the thick band gives 1 swing per second (lower pitch), '
    + 'and changing pluck strength changes swing size and loudness independently. '
    + 'The Sounds view compares thunder and a mosquito on a shared density-wave graph.';

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'bandTest',
      label: 'Pluck test',
      value: 'Ready',
      options: ['Ready', 'Same pluck', 'Thick, hard', 'Thin, soft'],
    },
    {
      type: 'segmented',
      id: 'sound',
      label: 'Sound',
      value: 'Quiet room',
      options: ['Quiet room', 'Thunder', 'Mosquito', 'Compare'],
    },
  ];

  static PARAMS = { bandTest: 'Ready', sound: 'Quiet room' };

  static EPISODE_STATES = {
    'setup-bands': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Ready' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Two cardboard boxes sit on a bench: a thin rubber band on the left and a thick rubber band on the right, both still before plucking.',
      },
    },
    'observe-bands': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Ready' },
      interactiveControls: ['bandTest'],
      ariaLabel: {
        en: 'Two boxes start at Ready. Select Same pluck, or test Thick, hard and Thin, soft to compare swing rate and loudness.',
      },
      observations: { bandTest: BAND_OBS },
    },
    'summary-same-pluck': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Same pluck' },
      interactiveControls: [],
      ariaLabel: {
        en: 'With the same 15 mm pluck, the thin band completes 3 swings in 1.00 s (tight arcs, higher pitch) while the thick band completes 1 swing (wide arcs, lower pitch).',
      },
    },
    'coach-hard-thick': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Thick, hard' },
      interactiveControls: ['bandTest'],
      ariaLabel: {
        en: 'With Thick, hard selected, the thick band swings 28 mm wide with full loudness bars yet stays at 1 swing per second.',
      },
      observations: { bandTest: BAND_OBS },
    },
    'coach-soft-thin': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Thin, soft' },
      interactiveControls: ['bandTest'],
      ariaLabel: {
        en: 'With Thin, soft selected, the thin band swings only 6 mm with 1 loudness bar yet keeps vibrating at 3 swings per second.',
      },
      observations: { bandTest: BAND_OBS },
    },
    'coach-same-pluck': {
      beat: 0,
      count: 2,
      params: { bandTest: 'Same pluck' },
      interactiveControls: ['bandTest'],
      ariaLabel: {
        en: 'With Same pluck selected, equal 15 mm pulls give equal loudness bars while the thin band vibrates 3 times faster than the thick band.',
      },
      observations: { bandTest: BAND_OBS },
    },
    'setup-sounds': {
      beat: 1,
      count: 2,
      params: { sound: 'Quiet room' },
      interactiveControls: [],
      ariaLabel: {
        en: 'A storm cloud and a mosquito stand beside an unplotted wave graph before comparing thunder and a mosquito.',
      },
    },
    'coach-sound-thunder': {
      beat: 1,
      count: 2,
      params: { sound: 'Thunder' },
      interactiveControls: ['sound'],
      ariaLabel: {
        en: 'Thunder wave: tall density swings (4 loudness bars) with widely spaced crests (1 pitch bar, ~50 Hz).',
      },
      observations: { sound: SOUND_OBS },
    },
    'coach-sound-mosquito': {
      beat: 1,
      count: 2,
      params: { sound: 'Mosquito' },
      interactiveControls: ['sound'],
      ariaLabel: {
        en: 'Mosquito wave: tiny density swings (1 loudness bar) with tightly packed crests (4 pitch bars, ~600 Hz).',
      },
      observations: { sound: SOUND_OBS },
    },
    'coach-sound-compare': {
      beat: 1,
      count: 2,
      params: { sound: 'Compare' },
      interactiveControls: ['sound'],
      ariaLabel: {
        en: 'Thunder and mosquito stacked on the same wave scale: thunder is tall and wide, mosquito is short and packed.',
      },
      observations: { sound: SOUND_OBS },
    },
    'summary-sounds': {
      beat: 1,
      count: 2,
      params: { sound: 'Compare' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Comparison summary: thunder is loud with low pitch (tall, wide waves), while a mosquito is soft with high pitch (short, packed waves).',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this.cur = 0;
    this._bandTest = 'Ready';
    this._sound = 'Quiet room';
    this._animT = 0;
    this._waveT = 0;
    this._leftHit = null;
    this._rightHit = null;
  }

  isControlHidden(id) {
    if (this.hostRole === 'episode') {
      return !Array.isArray(this._episodeInteractiveControls)
        || !this._episodeInteractiveControls.includes(id);
    }
    if (id === 'sound') return this.cur < 1;
    if (id === 'bandTest') return this.cur >= 1;
    return false;
  }

  getControlValue(id) {
    if (id === 'bandTest') return this._bandTest;
    if (id === 'sound') return this._sound;
    return super.getControlValue(id);
  }

  enter(stage) {
    const s = Math.max(0, Math.min(1, stage | 0));
    this.cur = s;
    this._animT = 0;
    this._waveT = 0;
    this._aria();
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'bandTest') {
      this._bandTest = String(v);
      const active = this._bandTest !== 'Ready';
      const settle = !active || this._applyingEpisodeState || reducedMotion();
      this._animT = settle && active ? RUN : 0;
      this._waveT = this._animT;
      if (!settle) this.animateFor?.(RUN * 1000);
    } else if (id === 'sound') {
      this._sound = String(v);
      const active = this._sound !== 'Quiet room';
      const settle = !active || this._applyingEpisodeState || reducedMotion();
      this._animT = settle && active ? RUN : 0;
      this._waveT = this._animT;
      if (!settle) this.animateFor?.(RUN * 1000);
    }
    this._aria();
    this.requestUiUpdate?.();
  }

  _aria() {
    const msg = this.cur >= 1
      ? SOUND_OBS[this._sound]?.en
      : BAND_OBS[this._bandTest]?.en;
    this._canvas?.setAttribute?.('aria-label', msg || AmplitudePitchLabScene.ARIA_LABEL);
  }

  update(d) {
    if (this._animT < RUN) this._animT = Math.min(RUN, this._animT + d);
    if (!reducedMotion()) this._waveT += d;
  }

  busy() {
    const active = this.cur >= 1 ? this._sound !== 'Quiet room' : this._bandTest !== 'Ready';
    return active && !reducedMotion() && this._animT < RUN;
  }

  pointerDown(p) {
    const still = reducedMotion();
    if (this.cur >= 1) {
      if (!this._guard('sound')) return;
      const order = ['Thunder', 'Mosquito', 'Compare'];
      const idx = order.indexOf(this._sound);
      const next = idx === -1 ? 'Thunder' : order[(idx + 1) % order.length];
      this._sound = next;
      this._animT = still ? RUN : 0;
      this._waveT = this._animT;
      this.recordObservation?.('sound', next);
      this._aria();
      this.requestUiUpdate?.();
      if (!still) this.animateFor?.(RUN * 1000);
      return;
    }
    if (!this._guard('bandTest')) return;
    const hitBox = (b) => b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    let next = this._bandTest;
    if (this._bandTest === 'Ready') {
      next = 'Same pluck';
    } else if (hitBox(this._rightHit)) {
      next = this._bandTest === 'Thick, hard' ? 'Same pluck' : 'Thick, hard';
    } else if (hitBox(this._leftHit)) {
      next = this._bandTest === 'Thin, soft' ? 'Same pluck' : 'Thin, soft';
    } else {
      const cycle = ['Same pluck', 'Thick, hard', 'Thin, soft'];
      const idx = cycle.indexOf(this._bandTest);
      next = idx === -1 ? 'Same pluck' : cycle[(idx + 1) % cycle.length];
    }
    this._bandTest = next;
    this._animT = still ? RUN : 0;
    this._waveT = this._animT;
    this.recordObservation?.('bandTest', next);
    this._aria();
    this.requestUiUpdate?.();
    if (!still) this.animateFor?.(RUN * 1000);
  }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'dots');
    if (this.cur >= 1) {
      this._drawSounds(ctx, c);
    } else {
      this._drawBands(ctx, c);
    }
    drawVignette(ctx, c, 0.55);
  }

  // ---- Beat 0: Two Rubber Bands Bench ----
  _drawBands(ctx, c) {
    const mode = BAND_MODES[this._bandTest] || BAND_MODES['Ready'];
    const run = mode.run;
    const t = run ? Math.min(this._animT, RUN) : 0;
    const oscT = run ? (reducedMotion() ? RUN : this._waveT) : 0;
    const T = Math.min(t, 1);

    drawBench(ctx, c, 18, W - 18, BENCH_Y, { h: 46 });

    const specs = [
      { x: LEFT_X, thick: false, name: 'thin band', cfg: mode.left, tone: c.s1 },
      { x: RIGHT_X, thick: true, name: 'thick band', cfg: mode.right, tone: c.s6 },
    ];

    for (const s of specs) {
      const { cfg } = s;
      const sustain = this._animT > 1 ? 0.84 : 1;
      const swing = run ? cfg.amp * sustain * Math.cos(TAU * cfg.f * oscT) : 0;
      const box = drawBoxAndBand(ctx, c, {
        x: s.x,
        y: BOX_Y,
        w: BOX_W,
        swing,
        tension: s.thick ? 0 : 1,
        bandAt: 0,
        ghost: run ? 0.62 : 0,
        amp: cfg.amp,
      });
      if (s.thick) this._drawThickBand(ctx, c, box.band);

      const boxRect = { x: s.x - BOX_W / 2 - 14, y: 74, w: BOX_W + 46, h: 162 };
      if (s.thick) this._rightHit = boxRect;
      else this._leftHit = boxRect;

      if (run) {
        drawSoundArcs(ctx, c, {
          x: s.x,
          y: 94,
          dir: -Math.PI / 2,
          spread: 0.76,
          n: cfg.f === 3 ? 4 : 2,
          wavelength: cfg.f === 3 ? 9 : 27,
          speed: 36,
          r0: 10,
          t: oscT,
          strength: 0.25 + 0.19 * cfg.bars,
          tone: s.thick ? 6 : 1,
        });
        const topBg = cfg.bars >= 4 ? c.warning : (s.thick ? c.s6 : c.s1);
        pill(ctx, c, cfg.tag, s.x, 22, { size: 16, bg: topBg, ink: inkOn(c, topBg) });
      }

      pill(ctx, c, s.name, s.x, 236, { size: 16, bg: c.raised, ink: inkOn(c, c.raised) });
      this._bandReadout(ctx, c, s.x, 274, cfg, run, T, s.tone);
    }

    drawStopwatch(ctx, c, {
      x: W / 2,
      y: 88,
      r: 30,
      seconds: T,
      dialSeconds: 1,
      size: 16,
      text: `${T.toFixed(2)} s`,
    });

    pill(ctx, c, 'slow-mo', W / 2, 22, { size: 15, bg: c.raised, ink: inkOn(c, c.raised) });
    if (!run) {
      pill(ctx, c, '?', W / 2, 190, { size: 20, bg: c.raised, ink: inkOn(c, c.raised) });
    }
    pill(ctx, c, mode.centerTag, W / 2, 236, { size: 15, bg: c.raised, ink: inkOn(c, c.raised) });

    if (this._guard('bandTest')) {
      pill(ctx, c, 'Tap a box or band to test next pluck', W / 2, H - 13, {
        size: 15,
        bg: c.raised,
        ink: inkOn(c, c.raised),
      });
    }
  }

  _drawThickBand(ctx, c, band) {
    if (!band) return;
    const { a, b, mid } = band;
    const bw = 10;
    const col = c.s6;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(2 * mid.x - (a.x + b.x) / 2, 2 * mid.y - (a.y + b.y) / 2, b.x, b.y);
    };
    ctx.save();
    ctx.lineCap = 'round';
    path();
    ctx.strokeStyle = darken(col, 0.45);
    ctx.lineWidth = bw + 2.6;
    ctx.stroke();
    path();
    ctx.strokeStyle = col;
    ctx.lineWidth = bw;
    ctx.stroke();
    ctx.translate(bw * 0.2, 0);
    path();
    ctx.strokeStyle = alpha(darken(col, 0.22), 0.8);
    ctx.lineWidth = bw * 0.4;
    ctx.stroke();
    ctx.translate(-bw * 0.42, 0);
    path();
    ctx.strokeStyle = alpha(lighten(col, 0.5), 0.85);
    ctx.lineWidth = bw * 0.24;
    ctx.stroke();
    ctx.restore();
  }

  _bandReadout(ctx, c, cx, y, cfg, run, T, tone) {
    const w = 248;
    const h = 30;
    const x = Math.max(12, Math.min(W - w - 12, cx - w / 2));
    const top = y - h / 2;
    ctx.save();
    rr(ctx, x, top, w, h, 8);
    ctx.fillStyle = alpha(c.raised, 0.94);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const swings = run ? Math.floor(cfg.f * T + 1e-6) : '?';
    ctx.font = font(c, 700, 15, true);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkOn(c, c.raised);
    const tickWord = swings === 1 ? 'tick' : 'ticks';
    ctx.fillText(run ? `${swings} ${tickWord} · ${cfg.swingMm} mm` : '? ticks · 15 mm', x + 12, y);

    const bx0 = x + w - 58;
    const litCount = run ? cfg.bars : 0;
    for (let i = 0; i < 4; i++) {
      const bx = bx0 + i * 12;
      const by = y - 7;
      rr(ctx, bx, by, 9, 14, 2.5);
      ctx.fillStyle = i < litCount
        ? (litCount >= 4 ? c.warning : tone)
        : alpha(c.stroke, 0.25);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- Beat 1: Everyday Sounds Transfer Lab ----
  _drawSounds(ctx, c) {
    const mode = this._sound;
    const t = mode !== 'Quiet room' ? (reducedMotion() ? RUN : this._waveT) : 0;
    const dark = luma(c.bgDeep) < 0.5;

    // Left visual card (x=18..224, y=16..288)
    drawCard(ctx, c, 18, 16, 206, 272, 1, { r: 12 });
    if (mode === 'Quiet room') {
      drawStormCloud(ctx, c, { x: 121, y: 112, w: 138, flash: 0, rain: 0, anvil: false });
      drawMosquito(ctx, c, { x: 121, y: 204, s: 1.05, flap: 0, ghost: false });
      pill(ctx, c, '?', 121, 152, { size: 22, bg: c.raised, ink: inkOn(c, c.raised) });
      pill(ctx, c, 'pick a sound', 121, 266, { size: 15, bg: c.raised, ink: inkOn(c, c.raised) });
    } else if (mode === 'Thunder') {
      drawStormCloud(ctx, c, { x: 121, y: 146, w: 158, flash: 0.9, rain: 0.55, t });
      drawBolt(ctx, c, { from: { x: 118, y: 146 }, to: { x: 138, y: 226 }, glow: 0.95, wd: 3.5 });
      pill(ctx, c, 'Thunder (~50 Hz)', 121, 266, { size: 15, bg: c.s1, ink: inkOn(c, c.s1) });
    } else if (mode === 'Mosquito') {
      drawMosquito(ctx, c, { x: 112, y: 138, s: 1.4, flap: t * 8, ghost: true });
      drawSoundArcs(ctx, c, {
        x: 142,
        y: 134,
        dir: 0,
        spread: 0.72,
        n: 3,
        wavelength: 12,
        speed: 36,
        t,
        r0: 14,
        strength: 0.42,
        tone: 6,
      });
      pill(ctx, c, 'Mosquito (~600 Hz)', 121, 266, { size: 15, bg: c.s6, ink: inkOn(c, c.s6) });
    } else {
      drawStormCloud(ctx, c, { x: 121, y: 102, w: 132, flash: 0.75, rain: 0.35, t });
      drawBolt(ctx, c, { from: { x: 118, y: 102 }, to: { x: 130, y: 134 }, glow: 0.8, wd: 3 });
      pill(ctx, c, 'Thunder', 121, 158, { size: 15, bg: c.s1, ink: inkOn(c, c.s1) });
      drawMosquito(ctx, c, { x: 114, y: 214, s: 1.05, flap: t * 8, ghost: true });
      pill(ctx, c, 'Mosquito', 121, 266, { size: 15, bg: c.s6, ink: inkOn(c, c.s6) });
    }

    // Right wave & meters card (x=238..662, y=16..288)
    drawCard(ctx, c, 238, 16, 424, 272, 1, { r: 12 });
    if (mode === 'Quiet room') {
      const gx = 266;
      const gy = 50;
      const gw = 372;
      const gh = 148;
      const bgField = {
        origin: gx,
        dir: 1,
        xAt: (d) => gx + d,
        rhoLin: () => 1,
        rhoRangeLin: [0.2, 1.8],
      };
      drawDensityGraph(ctx, c, {
        x: gx,
        y: gy,
        w: gw,
        h: gh,
        field: bgField,
        t: 0,
        linear: true,
        range: [0.2, 1.8],
        marks: false,
        cell: 12,
      });
      pill(ctx, c, 'Test Thunder, Mosquito, or Compare', 450, 238, {
        size: 15,
        bg: c.raised,
        ink: inkOn(c, c.raised),
      });
    } else if (mode === 'Thunder' || mode === 'Mosquito') {
      const isThunder = mode === 'Thunder';
      const gx = 266;
      const gy = 48;
      const gw = 372;
      const gh = 142;
      const cycles = isThunder ? 1.5 : 8.5;
      const amp = isThunder ? 0.68 : 0.16;
      const period = gw / cycles;
      const field = {
        origin: gx,
        dir: 1,
        xAt: (d) => gx + d,
        rhoLin: (d, tt) => 1 + amp * Math.sin(TAU * (d / period - 0.55 * tt)),
        rhoRangeLin: [0.2, 1.8],
      };
      drawDensityGraph(ctx, c, {
        x: gx,
        y: gy,
        w: gw,
        h: gh,
        field,
        t,
        linear: true,
        range: [0.2, 1.8],
        marks: false,
        tone: isThunder ? 1 : 6,
        cell: 12,
      });
      pill(ctx, c, isThunder ? 'Tall swing, wide waves' : 'Tiny swing, packed waves', 452, 32, {
        size: 15,
        bg: isThunder ? c.s1 : c.s6,
        ink: inkOn(c, isThunder ? c.s1 : c.s6),
      });
      this._soundMeter(ctx, c, 260, 222, 186, 'Loudness', isThunder ? 4 : 1, isThunder ? 'Very loud' : 'Soft', c.warning);
      this._soundMeter(ctx, c, 458, 222, 186, 'Pitch', isThunder ? 1 : 4, isThunder ? 'Low' : 'High', c.s6);
    } else {
      // Stacked Compare on the exact same vertical density scale!
      const rows = [
        { y: 48, cycles: 1.5, amp: 0.68, tone: 1, title: 'Thunder: loud (tall), low (wide)', bg: c.s1 },
        { y: 176, cycles: 8.5, amp: 0.16, tone: 6, title: 'Mosquito: soft (short), high (tight)', bg: c.s6 },
      ];
      for (const r of rows) {
        const gx = 266;
        const gw = 372;
        const gh = 84;
        const period = gw / r.cycles;
        const field = {
          origin: gx,
          dir: 1,
          xAt: (d) => gx + d,
          rhoLin: (d, tt) => 1 + r.amp * Math.sin(TAU * (d / period - 0.55 * tt)),
          rhoRangeLin: [0.2, 1.8],
        };
        drawDensityGraph(ctx, c, {
          x: gx,
          y: r.y,
          w: gw,
          h: gh,
          field,
          t,
          linear: true,
          range: [0.2, 1.8],
          marks: false,
          tone: r.tone,
          cell: 11,
        });
        pill(ctx, c, r.title, 452, r.y - 12, { size: 15, bg: r.bg, ink: inkOn(c, r.bg) });
      }
    }

    if (this._guard('sound')) {
      pill(ctx, c, 'Tap scene or wave graph to compare sounds', W / 2, H - 13, {
        size: 15,
        bg: dark ? c.raised : c.bgSurface,
        ink: inkOn(c, dark ? c.raised : c.bgSurface),
      });
    }
  }

  _soundMeter(ctx, c, x, y, w, label, bars, valueLabel, tone) {
    ctx.save();
    rr(ctx, x, y, w, 50, 8);
    ctx.fillStyle = alpha(c.raised, 0.9);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.5);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = font(c, 700, 15, true);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkOn(c, c.raised);
    ctx.fillText(label, x + 10, y + 15);

    for (let i = 0; i < 4; i++) {
      rr(ctx, x + 10 + i * 16, y + 27, 12, 14, 2.5);
      ctx.fillStyle = i < bars ? tone : alpha(c.stroke, 0.25);
      ctx.fill();
    }
    ctx.font = font(c, 700, 15, true);
    ctx.textAlign = 'right';
    ctx.fillStyle = inkOn(c, c.raised);
    ctx.fillText(valueLabel, x + w - 10, y + 34);
    ctx.restore();
  }
}
