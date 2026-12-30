/**
 * BellJarScene - companion simulation for L02 ("The Bell in the Airless Jar").
 * Compact landscape (680x320, H/W = 0.471) so canvas + single-row controls clear the 1280x720 footer.
 * Interactive tests for both the bell jar and spacewalk:
 *   - jar: 'Full air' | 'Pump out' | 'Hit harder' | 'Metal rod' | 'Air in'
 *   - astronauts: 'Apart' | 'Touch helmets' | 'Suit radios'
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, mix, lighten, darken, luma, mulberry32, ellipse, pill, rr, clamp01, drawVignette, inkOn,
} from 'simulations/base/kit/SimLook.js';
import { drawRings, drawSoundArcs } from 'simulations/base/kit/SimWave.js';
import { drawBellJar } from 'simulations/base/kit/SimApparatus.js';
import { drawAstronaut, drawStationArm } from '../shared/SoundArt.js';

const TAU = Math.PI * 2;
const W = 680;
const H = 320;
const BENCH = { y: 270, front: 286, apron: 298 };
const JAR = { x: 266, w: 210, h: 174, standH: 36 };
const STRIKES = 2;
const PUMP_RATE = 0.9;
const LAYERS = 9;
const S0 = 14;
const RANK = [0, 5, 3, 7, 1, 8, 4, 2, 6];
const GAUGE = { x: 592, y: 112, w: 28, h: 132 };

const num = (v, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
};
const smooth = (u) => {
  const k = clamp01(u);
  return k * k * (3 - 2 * k);
};
const expo = (a, b, u, k = 3.2) => {
  const q = clamp01(u);
  return b + (a - b) * (Math.exp(-k * q) - Math.exp(-k)) / (1 - Math.exp(-k));
};

const STARS = (() => {
  const r = mulberry32(4409);
  const out = [];
  for (let i = 0; i < 95; i++) {
    out.push({ x: r() * W, y: r() * 255, s: 0.6 + r() * 1.6, p: r() * TAU });
  }
  return out;
})();

const JAR_OBS = {
  'Full air': { en: 'Full air: the hammer strikes inside, air dots fill the jar, and sound arcs spread outside.' },
  'Pump out': { en: 'Pump out: almost no air dots remain and zero sound arcs leave the jar, though the hammer keeps striking.' },
  'Hit harder': { en: 'Hit harder with air pumped out: larger strike sparks appear on the bell, yet zero sound still crosses the empty gap.' },
  'Metal rod': { en: 'Metal rod connected to the lid: even with air pumped out, vibration runs up the solid rod and faint sound arcs leave into the room.' },
  'Air in': { en: 'Air in: air dots refill the bell jar and strong sound arcs spread outside again.' },
};

const SPACE_OBS = {
  'Apart': { en: 'Apart: empty space lies between the astronauts’ helmets, with no sound arcs crossing the gap.' },
  'Touch helmets': { en: 'Touch helmets: vibration passes through the solid helmet-to-helmet contact without needing air.' },
  'Suit radios': { en: 'Suit radios: the chest units exchange radio waves across empty space while the space between helmets remains a vacuum.' },
};

export class BellJarScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static VISUAL_PROFILE = 'rich';
  static CONTINUOUS = true; // hammer keeps striking and spacewalk radios take turns
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
  static BEAT_MAPS = {
    0: [[{ idx: 0, dwellMs: null }]],
    2: [[{ idx: 0, dwellMs: null }], [{ idx: 2, dwellMs: null }]],
    3: [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]],
  };
  static ARIA_LABEL =
    'A glass bell jar on a lab bench with an electric bell ringing inside and a vacuum pump on the right. '
    + 'Pumping the air out removes air dots and stops sound outside even when struck harder, unless a metal rod touches the lid or air returns. '
    + 'At the space station, two astronauts communicate when their helmets touch or via suit radios, never across an empty gap.';

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'jar',
      label: 'Bell jar',
      value: 'Full air',
      options: ['Full air', 'Pump out', 'Hit harder', 'Metal rod', 'Air in'],
    },
    {
      type: 'segmented',
      id: 'astronauts',
      label: 'Spacewalk',
      value: 'Apart',
      options: ['Apart', 'Touch helmets', 'Suit radios'],
    },
  ];

  static PARAMS = { jar: 'Full air', astronauts: 'Apart', air: 1, rod: 0, hard: 0 };
  static WORLDS = {
    full: { label: { en: 'The jar full of air' }, params: { jar: 'Full air', air: 1, rod: 0, hard: 0 } },
    rod: { label: { en: 'Bell on a metal rod, air pumped out' }, params: { jar: 'Metal rod', air: 0.05, rod: 1, hard: 0 } },
    hard: { label: { en: 'Air pumped out, hammer striking harder' }, params: { jar: 'Hit harder', air: 0.05, rod: 0, hard: 1 } },
  };

  static outcome({ air = 1, rod = 0 } = {}) {
    const a = Number(air);
    return {
      heard: a >= 0.95 ? 'full' : (Number(rod) >= 0.5 || a >= 0.2) ? 'fainter' : 'none',
      strikes: 'yes',
    };
  }

  static EPISODE_STATES = {
    'setup-jar': {
      beat: 0,
      count: 3,
      params: { jar: 'Full air' },
      interactiveControls: [],
      ariaLabel: {
        en: 'An electric bell rings inside a sealed glass jar filled with air dots on a lab bench, connected to a vacuum pump. No air has been pumped out yet.',
      },
    },
    'observe-pump': {
      beat: 0,
      count: 3,
      params: { jar: 'Full air' },
      interactiveControls: ['jar'],
      ariaLabel: {
        en: 'The sealed glass jar starts with Full air and the bell ringing inside. Select Pump out, or try Hit harder, Metal rod, and Air in.',
      },
      observations: { jar: JAR_OBS },
    },
    'summary-empty': {
      beat: 1,
      count: 3,
      params: { jar: 'Pump out' },
      interactiveControls: [],
      ariaLabel: {
        en: 'With almost all air pumped out of the jar, the hammer still hits the brass bell inside, yet zero sound arcs leave the jar.',
      },
    },
    'coach-air-back': {
      beat: 1,
      count: 3,
      params: { jar: 'Pump out' },
      interactiveControls: ['jar'],
      ariaLabel: {
        en: 'The bell jar is nearly empty of air and silent outside. Switch to Air in to check whether letting particles return restores the sound.',
      },
      observations: { jar: JAR_OBS },
    },
    'coach-strike-harder': {
      beat: 1,
      count: 3,
      params: { jar: 'Hit harder' },
      interactiveControls: ['jar'],
      ariaLabel: {
        en: 'In the pumped-out jar, the hammer strikes much harder with bright contact sparks, yet zero sound arcs still cross outside.',
      },
      observations: { jar: JAR_OBS },
    },
    'coach-metal-rod': {
      beat: 1,
      count: 3,
      params: { jar: 'Metal rod' },
      interactiveControls: ['jar'],
      ariaLabel: {
        en: 'Even with almost all air pumped out, a solid metal rod touching the vibrating bell conducts faint sound arcs out through the lid.',
      },
      observations: { jar: JAR_OBS },
    },
    'setup-spacewalk': {
      beat: 2,
      count: 3,
      params: { astronauts: 'Apart' },
      interactiveControls: [],
      ariaLabel: {
        en: 'Two astronauts float apart outside a space station with empty space between their helmets.',
      },
    },
    'coach-spacewalk-gap': {
      beat: 2,
      count: 3,
      params: { astronauts: 'Apart' },
      interactiveControls: ['astronauts'],
      ariaLabel: {
        en: 'Compare Apart, Touch helmets, and Suit radios to see when vibrations can cross between astronauts in space.',
      },
      observations: { astronauts: SPACE_OBS },
    },
    'summary-spacewalk': {
      beat: 2,
      count: 3,
      params: { astronauts: 'Touch helmets' },
      interactiveControls: [],
      ariaLabel: {
        en: 'With helmets pressed together in empty space, vibrations travel directly from one solid helmet into the other.',
      },
    },
  };

  constructor(container, config) {
    super(container, config);
    this.cur = 0;
    this._jarPoly = null;
    this._jar = 'Full air';
    this._astronauts = 'Apart';
    this._airFrom = 1;
    this._airTarget = 1;
    this._airElapsed = 1;
    this._valveTimer = 0;
    this._held = null;
    this._pumpBox = null;
    this._jarBox = null;
    this._rodBox = null;
  }

  isControlHidden(id) {
    if (this.hostRole === 'episode') {
      return !Array.isArray(this._episodeInteractiveControls)
        || !this._episodeInteractiveControls.includes(id);
    }
    if (id === 'astronauts') return this.cur < 2;
    if (id === 'jar') return this.cur >= 2;
    return false;
  }

  getControlValue(id) {
    if (id === 'jar') return this._jar;
    if (id === 'astronauts') return this._astronauts;
    return super.getControlValue(id);
  }

  enter(stage) {
    const s = Math.max(0, Math.min(2, stage | 0));
    if (s !== this.cur && this._held !== null) {
      this._held = null;
      this._aria();
    }
    this.cur = s;
    if (this.hostRole !== 'episode') {
      this._held = null;
      this._setJarMode(s === 1 ? 'Pump out' : 'Full air', false);
      this._astronauts = 'Apart';
    }
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'jar') {
      this._held = null;
      this._setJarMode(String(v), !this._applyingEpisodeState);
    } else if (id === 'astronauts') {
      this._astronauts = String(v);
    }
    this._aria();
    this.requestUiUpdate?.();
  }

  _setJarMode(mode, animate = true) {
    const targetAir = (mode === 'Full air' || mode === 'Air in') ? 1 : 0.05;
    const prevAir = this._currentAir();
    this._jar = mode;
    this._airFrom = animate ? prevAir : targetAir;
    this._airTarget = targetAir;
    this._airElapsed = animate ? 0 : 1;
    this._valveTimer = (animate && mode === 'Air in') ? 1.3 : 0;
  }

  _currentAir() {
    if (this._held !== null) return this._held.air;
    const dur = 0.95;
    if (this._airElapsed >= dur) return this._airTarget;
    return expo(this._airFrom, this._airTarget, this._airElapsed / dur, 2.8);
  }

  applyWorldParams(p = {}) {
    const h = { ...BellJarScene.PARAMS, ...(this._held || {}) };
    for (const k of ['air', 'rod', 'hard']) {
      const v = num(p[k], 0, 1);
      if (v !== null) h[k] = v;
    }
    this._held = h;
    if (h.rod >= 0.5) this._jar = 'Metal rod';
    else if (h.hard >= 0.5) this._jar = 'Hit harder';
    else if (h.air <= 0.15) this._jar = 'Pump out';
    else this._jar = 'Full air';
    this._aria();
    this.repaint?.();
  }

  worldValues() {
    const h = this._held ?? {
      air: this._currentAir(),
      rod: this._jar === 'Metal rod' ? 1 : 0,
      hard: this._jar === 'Hit harder' ? 1 : 0,
    };
    return {
      ...super.worldValues(),
      jar: this._jar,
      astronauts: this._astronauts,
      air: h.air,
      rod: h.rod,
      hard: h.hard,
      ...BellJarScene.outcome(h),
    };
  }

  _aria() {
    this._canvas?.setAttribute?.('aria-label', this.ariaFor());
  }

  ariaFor() {
    if (this.cur >= 2 && this._held === null) {
      return SPACE_OBS[this._astronauts]?.en || BellJarScene.ARIA_LABEL;
    }
    if (this._held !== null) {
      const a = this._held.air;
      const how = a >= 0.95 ? 'full of air' : a >= 0.3 ? 'half full of air' : 'with almost all of its air pumped out';
      const rod = this._held.rod >= 0.5 ? ' A metal rod touches the lid.' : '';
      const hard = this._held.hard >= 0.5 ? ' The hammer strikes harder.' : '';
      return `The bell jar on the bench, ${how}.${rod}${hard}`;
    }
    return JAR_OBS[this._jar]?.en || BellJarScene.ARIA_LABEL;
  }

  update(d) {
    this._airElapsed = Math.min(2, this._airElapsed + d);
    if (this._valveTimer > 0) this._valveTimer = Math.max(0, this._valveTimer - d);
  }

  busy() {
    return true;
  }

  pointerDown(p) {
    if (this.cur >= 2 && this._held === null) {
      if (!this._guard('astronauts')) return;
      const order = ['Apart', 'Touch helmets', 'Suit radios'];
      const next = order[(order.indexOf(this._astronauts) + 1) % order.length];
      this._astronauts = next;
      this.recordObservation?.('astronauts', next);
      this.requestUiUpdate?.();
      this.animateFor?.(450);
      return;
    }
    if (!this._guard('jar')) return;
    let next = this._jar;
    const hit = (box) => box && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
    if (hit(this._pumpBox)) {
      next = (this._jar === 'Full air' || this._jar === 'Air in') ? 'Pump out' : 'Air in';
    } else if (hit(this._rodBox) && (this._jar === 'Pump out' || this._jar === 'Hit harder' || this._jar === 'Metal rod')) {
      next = this._jar === 'Metal rod' ? 'Pump out' : 'Metal rod';
    } else if (hit(this._jarBox)) {
      const cycle = ['Pump out', 'Hit harder', 'Metal rod', 'Air in'];
      const idx = cycle.indexOf(this._jar);
      next = idx === -1 ? 'Pump out' : cycle[(idx + 1) % cycle.length];
    } else {
      return;
    }
    this._held = null;
    this._setJarMode(next, true);
    this.recordObservation?.('jar', next);
    this._aria();
    this.requestUiUpdate?.();
    this.animateFor?.(950);
  }

  draw(ctx, c) {
    const t = this.age;
    const held = this._held;
    if (this.cur === 2 && held === null) {
      this._space(ctx, c, t);
      return;
    }
    const dark = luma(c.bgDeep) < 0.5;
    const air = this._currentAir();
    const pumping = held === null && this._airElapsed < 0.95 && this._airTarget < 0.5;
    const pumpVal = pumping ? this._airElapsed * PUMP_RATE * 2.2 : 0;
    const rodOn = held !== null ? held.rod >= 0.5 : this._jar === 'Metal rod';
    const hardOn = held !== null ? held.hard >= 0.5 : this._jar === 'Hit harder';
    const setupLock = this.hostRole === 'episode' && (this._episodeInteractiveControls?.length ?? 0) === 0 && this.cur === 0;

    this._room(ctx, c, dark);
    this._bench(ctx, c, dark);
    const j = drawBellJar(ctx, c, {
      x: JAR.x,
      y: BENCH.y,
      w: JAR.w,
      h: JAR.h,
      standH: JAR.standH,
      hammer: t * STRIKES,
      ring: 1,
      pump: pumpVal,
      pumpGap: 84,
    });
    this._jarBox = { x: JAR.x - JAR.w / 2 - 10, y: BENCH.y - JAR.standH - JAR.h - 8, w: JAR.w + 20, h: JAR.h + 12 };
    this._rodBox = { x: JAR.x - 38, y: BENCH.y - JAR.standH - JAR.h - 38, w: 76, h: 42 };
    this._pumpBox = j.pump ? { x: j.pump.x - 52, y: j.pump.y - 165, w: 104, h: 170 } : null;

    this._air(ctx, c, j, air);
    if (rodOn) this._rod(ctx, c, j, t);
    this._strikeMarks(ctx, c, j.strike, t, hardOn);

    if (hardOn) {
      pill(ctx, c, 'struck much harder', 102, 42, { size: 17, bg: c.warning, ink: inkOn(c, c.warning) });
    } else if (!setupLock && air <= 0.12 && !rodOn) {
      pill(ctx, c, 'no sound outside', 102, 42, { size: 17, bg: c.raised, ink: inkOn(c, c.raised) });
    }

    const k = clamp01((air - 0.12) / 0.88);
    if (k > 0.01) {
      const g = j.bell;
      const r0 = JAR.w / 2 + 16;
      drawSoundArcs(ctx, c, { x: g.x, y: g.y, dir: Math.PI + 0.12, spread: 0.82, n: 3, wavelength: 26, t, r0, strength: k });
      drawSoundArcs(ctx, c, { x: g.x, y: g.y, dir: -0.55, spread: 0.68, n: 3, wavelength: 26, t: t + 0.3, r0, strength: k });
    }
    if (rodOn) {
      drawSoundArcs(ctx, c, { x: JAR.x, y: BENCH.y - JAR.standH - JAR.h - 20, dir: -Math.PI / 2, spread: 0.85, n: 3, wavelength: 22, t, r0: 18, strength: 0.38 });
    }

    this._gauge(ctx, c, air);

    if (this._valveTimer > 0 && j.outlet) {
      const o = j.outlet;
      ctx.save();
      ctx.globalAlpha = clamp01(this._valveTimer / 0.4);
      pill(ctx, c, 'air in', o.x - 6, o.y + 34, { size: 17, bg: c.accent, ink: inkOn(c, c.accent) });
      ctx.restore();
    }

    if (this._guard('jar')) {
      pill(ctx, c, 'Tap pump or bell jar to test', W / 2, H - 11, { size: 14, bg: c.raised, ink: inkOn(c, c.raised) });
    }
    drawVignette(ctx, c, 0.7);
  }

  _strikeMarks(ctx, c, S, t, hard = false) {
    if (!S) return;
    const u = (t * STRIKES) % 1;
    const dur = hard ? 0.24 : 0.16;
    const hit = u < dur ? 1 - u / dur : 0;
    const K = hard ? 1.6 : 1;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(c.label, hard ? 0.75 : 0.55);
    ctx.lineWidth = hard ? 4 : 2.5;
    for (const r of (hard ? [16, 24, 32, 40] : [16, 24])) {
      ctx.beginPath();
      ctx.arc(S.x, S.y, r, 0.25, 1.05);
      ctx.stroke();
    }
    if (hit > 0) {
      const g = ctx.createRadialGradient(S.x, S.y, 1, S.x, S.y, 20 * K);
      g.addColorStop(0, alpha(lighten(c.warning, 0.4), 0.95 * hit));
      g.addColorStop(1, alpha(c.warning, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(S.x, S.y, 20 * K, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = alpha(c.warning, hit);
      ctx.lineWidth = hard ? 4 : 2.5;
      for (const a of (hard ? [-1.2, -0.75, -0.3, 0.15, 0.6] : [-0.9, -0.3, 0.3])) {
        ctx.beginPath();
        ctx.moveTo(S.x + 9 * Math.cos(a), S.y + 9 * Math.sin(a));
        ctx.lineTo(S.x + 19 * K * Math.cos(a), S.y + 19 * K * Math.sin(a));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _rod(ctx, c, j, t) {
    const G = j.bell;
    const gr = JAR.w / 2 * 0.42;
    const a = { x: JAR.x, y: BENCH.y - JAR.standH - JAR.h - 4 };
    const b = { x: G.x, y: G.y - gr * 0.92 - 4 };
    const metal = mix(c.labelMuted, c.bgSurface, 0.25);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = darken(metal, 0.55);
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = lighten(metal, 0.3);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const u = (t * STRIKES) % 1;
    const q = smooth(u / 0.5);
    if (u < 0.5) {
      const px = b.x + (a.x - b.x) * q;
      const py = b.y + (a.y - b.y) * q;
      ctx.strokeStyle = alpha(c.warning, 1 - 0.5 * q);
      ctx.lineWidth = 3;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(px + s * 6, py);
        ctx.lineTo(px + s * 12, py);
        ctx.stroke();
      }
    }
    ctx.restore();
    pill(ctx, c, 'metal rod', a.x + 14, a.y + 38, { size: 17, align: 'left', bg: c.raised, ink: inkOn(c, c.raised) });
  }

  _room(ctx, c, dark) {
    const wall = mix(c.bgDeep, c.s5, dark ? 0.12 : 0.06);
    const wallLow = mix(c.bgDeep, c.s1, dark ? 0.1 : 0.05);
    const g = ctx.createLinearGradient(0, 0, 0, BENCH.y);
    g.addColorStop(0, darken(wall, dark ? 0.2 : 0.04));
    g.addColorStop(1, mix(wall, wallLow, 0.6));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, BENCH.y);
    const L = ctx.createRadialGradient(110, 0, 10, 110, 0, 480);
    L.addColorStop(0, alpha(lighten(c.gold, 0.5), dark ? 0.14 : 0.22));
    L.addColorStop(1, alpha(c.gold, 0));
    ctx.fillStyle = L;
    ctx.fillRect(0, 0, W, BENCH.y);
    ctx.strokeStyle = alpha(darken(wall, 0.5), dark ? 0.35 : 0.12);
    ctx.lineWidth = 1;
    for (let x = 60; x < W; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, BENCH.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 198);
    ctx.lineTo(W, 198);
    ctx.stroke();
    const far = (k) => mix(wall, c.label, (dark ? 0.12 : 0.17) * k);
    ctx.fillStyle = far(1.3);
    rr(ctx, 474, 44, 196, 6, 3);
    ctx.fill();
    for (const [x, kind] of [[498, 'flask'], [534, 'beaker'], [568, 'bottle'], [604, 'flask'], [644, 'beaker']]) {
      ctx.fillStyle = far(1);
      ctx.beginPath();
      if (kind === 'flask') {
        ctx.moveTo(x - 3.5, 16);
        ctx.lineTo(x + 3.5, 16);
        ctx.lineTo(x + 3.5, 26);
        ctx.lineTo(x + 12, 44);
        ctx.lineTo(x - 12, 44);
        ctx.lineTo(x - 3.5, 26);
      } else if (kind === 'beaker') {
        ctx.rect(x - 9, 24, 18, 20);
      } else {
        ctx.rect(x - 5.5, 22, 11, 22);
        ctx.rect(x - 2.5, 16, 5, 6);
      }
      ctx.fill();
      ctx.fillStyle = alpha(lighten(far(1), 0.4), 0.5);
      ctx.fillRect(x - 4, 28, 2, 12);
    }
  }

  _bench(ctx, c, dark) {
    const wall = mix(c.bgDeep, c.s5, dark ? 0.12 : 0.06);
    const wood = mix(c.s8, c.waste, dark ? 0.45 : 0.3);
    ctx.fillStyle = darken(wall, dark ? 0.45 : 0.12);
    ctx.fillRect(0, BENCH.apron, W, H - BENCH.apron);
    const g = ctx.createLinearGradient(0, BENCH.y, W, BENCH.front);
    g.addColorStop(0, lighten(wood, dark ? 0.12 : 0.28));
    g.addColorStop(1, darken(wood, dark ? 0.2 : 0.06));
    ctx.fillStyle = g;
    ctx.fillRect(0, BENCH.y - 5, W, BENCH.front - BENCH.y + 5);
    ctx.strokeStyle = alpha(darken(wood, 0.4), 0.22);
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const y = BENCH.y - 2 + i * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 40) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i * 1.7) * 1.1);
      }
      ctx.stroke();
    }
    ctx.fillStyle = alpha(lighten(wood, 0.6), 0.5);
    ctx.fillRect(0, BENCH.y - 5, W, 1.5);
    ctx.fillStyle = darken(wood, 0.3);
    ctx.fillRect(0, BENCH.front, W, BENCH.apron - BENCH.front);
    ctx.fillStyle = alpha(lighten(wood, 0.3), 0.6);
    ctx.fillRect(0, BENCH.front, W, 2);
  }

  _air(ctx, c, j, air) {
    const poly = this._poly(j.interior);
    const S = S0 * 3;
    for (let i = 0; i < LAYERS; i++) {
      const a = clamp01(air * LAYERS - RANK[i]);
      if (a <= 0.01) continue;
      const ox = (i % 3) * S0;
      const oy = Math.floor(i / 3) * S0;
      ctx.save();
      ctx.globalAlpha = 0.85 * a;
      drawRings(ctx, c, {
        cx: j.interior.x + ox,
        cy: j.interior.y + oy,
        field: null,
        t: 0,
        spacing: S,
        r: 2.9,
        seed: 21 + i,
        source: false,
        mask: poly,
        maskFade: 14,
      });
      ctx.restore();
    }
  }

  _poly(I) {
    const key = [I.x, I.y, I.w, I.h].join(',');
    if (this._jarPoly && this._jarPoly.key === key) return this._jarPoly.pts;
    const L = [];
    const R = [];
    for (let y = I.y + 2; y <= I.y + I.h - 2; y += 6) {
      let x0 = null;
      let x1 = null;
      for (let x = I.x; x <= I.x + I.w; x += 2) {
        if (I.contains(x, y)) {
          if (x0 === null) x0 = x;
          x1 = x;
        }
      }
      if (x0 !== null) {
        L.push({ x: x0, y });
        R.push({ x: x1, y });
      }
    }
    const pts = L.concat(R.reverse());
    this._jarPoly = { key, pts };
    return pts;
  }

  _gauge(ctx, c, air) {
    const { x, y, w, h } = GAUGE;
    pill(ctx, c, 'air in jar', x + w / 2 - 10, y - 26, { size: 17, bg: c.raised, ink: inkOn(c, c.raised) });
    ctx.save();
    rr(ctx, x, y, w, h, w / 2);
    ctx.fillStyle = alpha(c.bgSurface, 0.85);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = darken(c.stroke, 0.1);
    ctx.stroke();
    rr(ctx, x, y, w, h, w / 2);
    ctx.clip();
    const fh = h * air;
    const col = c.s1;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, lighten(col, 0.3));
    g.addColorStop(0.55, col);
    g.addColorStop(1, darken(col, 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x, y + h - fh, w, fh);
    ctx.fillStyle = alpha(lighten(col, 0.7), 0.7);
    ctx.fillRect(x + 5, y + h - fh + 4, 4, Math.max(0, fh - 10));
    ctx.restore();
  }

  _space(ctx, c, t) {
    const top = darken(c.water, 0.9);
    const low = darken(mix(c.water, c.s4, 0.2), 0.7);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const starCol = lighten(c.water, 0.92);
    for (const s of STARS) {
      ctx.fillStyle = alpha(starCol, 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(s.p + t * 1.2)));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.s, 0, TAU);
      ctx.fill();
    }
    this._earth(ctx, c, t);
    drawStationArm(ctx, c, { x: 10, y: 18, len: 660, at: 0.78, lift: 0.3 });
    const mode = this._astronauts;
    const bob = (ph) => 1.8 * Math.sin(Math.min(t, 6) * 0.8 + ph);
    const TURN = 2.6;
    const turn = Math.floor(t / TURN) % 2;
    const u = (t % TURN) / TURN;
    const on = smooth(u / 0.12) * (1 - smooth((u - 0.88) / 0.12));

    let a1;
    let a2;
    if (mode === 'Touch helmets') {
      a2 = drawAstronaut(ctx, c, { x: 306, y: 146 + bob(1.5), s: 0.68, dir: 1, pose: 'reach', radio: false });
      a1 = drawAstronaut(ctx, c, { x: 352, y: 146 + bob(0), s: 0.68, dir: -1, pose: 'work', tool: 'wrench', radio: false });
      const hx = (a1.helmet.x + a2.helmet.x) / 2;
      drawSoundArcs(ctx, c, { x: a2.helmet.x, y: a2.helmet.y, dir: 0, spread: 0.75, n: 3, wavelength: 16, t, r0: 11, strength: 0.95 });
      pill(ctx, c, 'touching helmets carry sound', hx, 232, { size: 17, bg: c.good, ink: inkOn(c, c.good) });
    } else {
      const radioOn = mode === 'Suit radios';
      a2 = drawAstronaut(ctx, c, {
        x: 192,
        y: 158 + bob(1.9),
        s: 0.68,
        dir: 1,
        pose: 'float',
        radio: radioOn,
        radioLit: radioOn && turn === 1 ? on : 0,
      });
      a1 = drawAstronaut(ctx, c, {
        x: 472,
        y: 136 + bob(0),
        s: 0.68,
        dir: -1,
        pose: 'work',
        tool: 'wrench',
        radio: radioOn,
        radioLit: radioOn && turn === 0 ? on : 0,
      });
      const hx = (a1.helmet.x + a2.helmet.x) / 2;
      pill(ctx, c, 'no medium', hx, 192, { size: 17, bg: c.raised, ink: inkOn(c, c.raised) });
      if (radioOn) {
        const from = turn === 0 ? a1.chest : a2.chest;
        const to = turn === 0 ? a2.chest : a1.chest;
        this._radioLink(ctx, c, from, to, u, on);
        const mx = (a1.chest.x + a2.chest.x) / 2;
        pill(ctx, c, 'radio devices', mx, 228, { size: 17, bg: c.accent, ink: inkOn(c, c.accent) });
      }
    }

    if (this._guard('astronauts')) {
      pill(ctx, c, 'Tap spacewalk scene to switch mode', W / 2, H - 11, { size: 14, bg: c.raised, ink: inkOn(c, c.raised) });
    }
    return { a1, a2 };
  }

  _radioLink(ctx, c, a, b, u, on) {
    const front = smooth(u / 0.45);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L;
    const ny = dx / L;
    const col = lighten(c.accent, 0.5);
    ctx.save();
    ctx.globalAlpha = on;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -u * 55;
    ctx.beginPath();
    const n = 56;
    for (let i = 0; i <= n * front; i++) {
      const s = i / n;
      const w = 5 * Math.sin(s * L / 14);
      const x = a.x + dx * s + nx * w;
      const y = a.y + dy * s + ny * w;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const tip = { x: a.x + dx * front, y: a.y + dy * front };
    ctx.fillStyle = lighten(c.accent, 0.6);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 4, 0, TAU);
    ctx.fill();
    if (front > 0.98) {
      const k = 0.5 + 0.5 * Math.sin(u * 40);
      ctx.fillStyle = alpha(lighten(c.accent, 0.5), 0.35 + 0.35 * k);
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _earth(ctx, c, t) {
    const cx = 320;
    const cy = 1082;
    const R = 820;
    const ag = ctx.createRadialGradient(cx, cy, R - 6, cx, cy, R + 36);
    ag.addColorStop(0, alpha(lighten(c.water, 0.55), 0.8));
    ag.addColorStop(0.35, alpha(lighten(c.water, 0.35), 0.3));
    ag.addColorStop(1, alpha(c.water, 0));
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 36, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    const sea = darken(c.water, 0.15);
    const eg = ctx.createRadialGradient(cx - 200, cy - R + 50, 30, cx, cy, R);
    eg.addColorStop(0, lighten(sea, 0.24));
    eg.addColorStop(0.5, sea);
    eg.addColorStop(1, darken(sea, 0.5));
    ctx.fillStyle = eg;
    ctx.fillRect(0, 250, W, H - 250);
    const land = mix(c.setGround, c.good, 0.35);
    for (const [x, y, rx, ry, rot] of [[95, 306, 98, 18, -0.1], [340, 286, 108, 16, 0.06], [600, 302, 114, 22, -0.04]]) {
      ellipse(ctx, x, y, rx, ry, rot);
      ctx.fillStyle = alpha(darken(land, 0.1), 0.85);
      ctx.fill();
      ellipse(ctx, x - rx * 0.2, y - ry * 0.25, rx * 0.6, ry * 0.5, rot);
      ctx.fillStyle = alpha(lighten(land, 0.15), 0.6);
      ctx.fill();
    }
    const cloud = lighten(c.water, 0.94);
    for (let i = 0; i < 7; i++) {
      const x = ((i * 112 + t * 2.5) % 840) - 80;
      const y = 278 + ((i * 29) % 44);
      ellipse(ctx, x, y, 56 + (i % 3) * 18, 5 + (i % 2) * 3, -0.04);
      ctx.fillStyle = alpha(cloud, 0.5);
      ctx.fill();
    }
    const sh = ctx.createLinearGradient(260, 260, W, H);
    sh.addColorStop(0, alpha(darken(sea, 0.8), 0));
    sh.addColorStop(1, alpha(darken(sea, 0.8), 0.55));
    ctx.fillStyle = sh;
    ctx.fillRect(0, 250, W, H - 250);
    ctx.restore();
    ctx.strokeStyle = alpha(lighten(c.water, 0.75), 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI * 1.3, Math.PI * 1.85);
    ctx.stroke();
  }
}
