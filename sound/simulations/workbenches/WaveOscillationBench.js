/**
 * WaveOscillationBench.js — Illustrated interactive Sound & Wave Physics Lab (SimScene + SimLook + SimApparatus).
 *
 * Designed for W=680 x H=520 using CoAuthor's real illustrated kit helpers:
 *   1. 'longitudinal-medium' (default for 'explore' & 'compare'):
 *      Warm lab bench with illustrated Glass Bell Jar (drawBellJar) + vibrating electric bell + live
 *      animated longitudinal compression/rarefaction air-particle strip. Interactive "Pump Out Air (Vacuum)"
 *      toggle visibly evacuates the air molecules so sound waves vanish while the clapper keeps vibrating!
 *   2. 'pitch-loudness':
 *      Illustrated Speaker (drawSpeaker) + Live Oscilloscope lab bench with TWO independent interactive
 *      sliders: Frequency (Pitch: 200-800 Hz) and Amplitude (Loudness: Soft-Loud), showing how Pitch
 *      changes wavelength while Loudness changes wave height — with speed in air constant at 344 m/s!
 *   3. 'echo-distance':
 *      Illustrated outdoor sunlit meadow + tall reddish-brown cliff wall with a clapping student
 *      (drawFigure), animated expanding sound-wave arcs bouncing off the cliff, live Stopwatch
 *      (drawStopwatch), and Wall Distance Slider (6 m to 30 m) that sparks green "Distinct Echo! (t >= 0.10 s)"
 *      once the wall passes 17.2 m!
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, rr, drawBackdrop, drawFloor, drawShadow, pill, alpha, darken, lighten, mix,
  clamp, clamp01, lerp, font, inkOn, Burst,
} from 'simulations/base/kit/SimLook.js';
import {
  drawBellJar, drawSpeaker, drawStopwatch,
} from 'simulations/base/kit/SimApparatus.js';
import { drawFigure, figureFor } from 'simulations/base/kit/SimFigure.js';
import { emitObservation } from 'simulations/base/SceneWorlds.js';

const BENCH_Y = 404;
const SPEED_AIR = 344;
const WAVE_ACTIONS = ['single-pulse', 'propagate-wave', 'superpose-modes'];

const PRESET_DATA = {
  explore: {
    label: 'explore',
    title: 'Sound & Vacuum Lab: Bell Jar & Air-Particle Wave',
    controlId: 'waveAction',
    params: { waveAction: 'propagate-wave', scenarioMode: 'longitudinal-medium', vacuumOn: false },
    interactiveControls: ['waveAction'],
    ariaLabel: { en: 'Bell jar vacuum experiment and longitudinal air-particle wave strip' },
  },
  compare: {
    label: 'compare',
    title: 'Sound & Vacuum Lab: Air vs Vacuum',
    controlId: 'waveAction',
    params: { waveAction: 'superpose-modes', scenarioMode: 'longitudinal-medium', vacuumOn: true },
    interactiveControls: ['waveAction'],
    ariaLabel: { en: 'Bell jar evacuated to vacuum showing clapper vibrating in silence' },
  },
  'longitudinal-medium': {
    label: 'longitudinal-medium',
    title: 'Sound Needs a Medium: Bell Jar Vacuum & Longitudinal Wave',
    controlId: 'waveAction',
    params: { waveAction: 'propagate-wave', scenarioMode: 'longitudinal-medium', vacuumOn: false },
    interactiveControls: ['waveAction'],
    ariaLabel: { en: 'Interactive bell jar vacuum pump and longitudinal compression-rarefaction strip' },
  },
  'pitch-loudness': {
    label: 'pitch-loudness',
    title: 'Pitch (Frequency) vs Loudness (Amplitude) Oscilloscope Lab',
    controlId: 'waveAction',
    params: { waveAction: 'propagate-wave', scenarioMode: 'pitch-loudness', freqHz: 400, ampLevel: 3 },
    interactiveControls: ['waveAction'],
    ariaLabel: { en: 'Speaker and live oscilloscope with independent frequency and amplitude sliders' },
  },
  'echo-distance': {
    label: 'echo-distance',
    title: 'Echo Distance Lab: Cliff Reflection & 0.10 s Threshold',
    controlId: 'waveAction',
    params: { waveAction: 'single-pulse', scenarioMode: 'echo-distance', wallDist: 10 },
    interactiveControls: ['waveAction'],
    ariaLabel: { en: 'Outdoor meadow with clapping student, cliff wall, sound arcs, and echo stopwatch' },
  },
};

export class WaveOscillationBench extends SimScene {
  static WORKBENCH_PRESETS = PRESET_DATA;
  static EPISODE_STATES = PRESET_DATA;
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static DRAGGABLE = true;
  static ARIA_LABEL = 'Interactive sound wave lab with bell jar vacuum experiment, speaker oscilloscope for pitch vs loudness, and outdoor cliff echo distance explorer.';
  static CONTROLS = [
    {
      type: 'segmented',
      id: 'waveAction',
      label: 'Wave Mode',
      value: 'propagate-wave',
      options: [
        { value: 'single-pulse', label: 'Single Pulse' },
        { value: 'propagate-wave', label: 'Propagate' },
        { value: 'superpose-modes', label: 'Test / Echo' },
      ],
    },
  ];

  enter() {
    this._s = {
      scenarioMode: 'longitudinal-medium',
      waveAction: 'propagate-wave',
      scenarioTitle: null,
      // longitudinal-medium state
      vacuumOn: false,
      airFrac: 1.0,
      // pitch-loudness state
      freqHz: 400,
      ampLevel: 3.0,
      // echo-distance state
      wallDist: 10,
      clapT: 0,
      wasEcho: false,
      t: 0,
      burst: null,
    };
    this._hitZones = [];
    this._dragging = null;
    this.animateFor(8000);
  }

  getControlValue(id) {
    if (id === 'waveAction') return this._s?.waveAction ?? 'propagate-wave';
    return undefined;
  }

  applyPreset(presetId, preset) {
    if (!this._s) this.enter();
    const id = presetId && PRESET_DATA[presetId] ? presetId : 'explore';
    const base = PRESET_DATA[id].params || {};
    const p = { ...base, ...(preset?.params || {}) };

    const mode = p.scenarioMode || (
      id === 'pitch-loudness' ? 'pitch-loudness'
        : id === 'echo-distance' ? 'echo-distance'
          : 'longitudinal-medium'
    );
    this._s.scenarioMode = mode;

    const act = p.revealAction || p.waveAction || base.waveAction || 'propagate-wave';
    this._s.waveAction = WAVE_ACTIONS.includes(String(act)) ? String(act) : 'propagate-wave';
    this._s.scenarioTitle = p.scenarioTitle ? String(p.scenarioTitle) : null;

    this._s.vacuumOn = Boolean(p.vacuumOn);
    this._s.airFrac = this._s.vacuumOn ? 0.0 : 1.0;

    this._s.freqHz = typeof p.freqHz === 'number' ? clamp(p.freqHz, 200, 800) : 400;
    this._s.ampLevel = typeof p.ampLevel === 'number' ? clamp(p.ampLevel, 1, 5) : 3.0;

    this._s.wallDist = typeof p.wallDist === 'number' ? clamp(p.wallDist, 6, 30) : (mode === 'echo-distance' ? 10 : 20);
    this._s.wasEcho = this._s.wallDist >= 17.2;
    this._s.clapT = 0;
    this._s.burst = null;
    this._dragging = null;
    this.animateFor(8000);
    this.requestUiUpdate?.();
  }

  onControlChange(id, value) {
    if (!this._s) this.enter();
    if (id !== 'waveAction' || !WAVE_ACTIONS.includes(String(value))) return;
    this._s.waveAction = String(value);

    if (this._s.scenarioMode === 'longitudinal-medium') {
      if (value === 'superpose-modes') {
        this._s.vacuumOn = true;
      } else {
        this._s.vacuumOn = false;
      }
    } else if (this._s.scenarioMode === 'echo-distance') {
      this._s.clapT = 0;
      if (value === 'superpose-modes' && this._s.wallDist < 18) {
        this._s.wallDist = 20;
        this._s.wasEcho = true;
        this._fireBurst(340, 220, '#10b981');
      }
    }
    this.animateFor(8000);
    if (!this._applyingEpisodeState) {
      try {
        emitObservation(this, { control: 'waveAction', value: String(value), source: 'learner' });
      } catch {}
    }
    this.requestUiUpdate?.();
  }

  _fireBurst(x, y, col) {
    try {
      const b = new Burst();
      b.ring(x, y, col, 56, 0.55, 4);
      b.twinkle(x, y, [col, '#f59e0b'], 7, 40);
      this._s.burst = b;
    } catch {
      this._s.burst = null;
    }
  }

  update(dt) {
    if (!this._s) return;
    this._s.t += dt;
    if (this._s.burst) {
      this._s.burst.update(dt);
      if (!this._s.burst.alive) this._s.burst = null;
    }

    // Smoothly pump air out or let air in
    const targetAir = this._s.vacuumOn ? 0 : 1;
    if (Math.abs(this._s.airFrac - targetAir) > 0.005) {
      const step = dt * 1.15;
      if (this._s.airFrac > targetAir) this._s.airFrac = Math.max(targetAir, this._s.airFrac - step);
      else this._s.airFrac = Math.min(targetAir, this._s.airFrac + step);
    }

    // Echo clap cycle
    if (this._s.scenarioMode === 'echo-distance') {
      this._s.clapT += dt * 0.55;
      if (this._s.clapT > 1.25) this._s.clapT = 0;
    }
  }

  busy() {
    if (!this._s) return false;
    const targetAir = this._s.vacuumOn ? 0 : 1;
    return Boolean(
      this._dragging
      || this._s.burst
      || Math.abs(this._s.airFrac - targetAir) > 0.01
      || this._s.t < 8
    );
  }

  pointerDown(pt) {
    if (this._workbenchReadOnly || !this._s) return;
    for (let i = this._hitZones.length - 1; i >= 0; i--) {
      const z = this._hitZones[i];
      if (pt.x >= z.x && pt.x <= z.x + z.w && pt.y >= z.y && pt.y <= z.y + z.h) {
        if (z.kind === 'slider') {
          this._dragging = z;
          this._applySlider(z, pt.x);
          this.animateFor(8000);
          return;
        }
        if (z.kind === 'button') {
          z.onClick();
          this.animateFor(8000);
          this.requestUiUpdate?.();
          return;
        }
      }
    }
  }

  pointerMove(pt) {
    if (!this._dragging || this._workbenchReadOnly || !this._s) return;
    if (this._dragging.kind === 'slider') {
      this._applySlider(this._dragging, pt.x);
    }
    this.animateFor(5000);
  }

  pointerUp() {
    this._dragging = null;
  }

  _applySlider(z, px) {
    const u = clamp01((px - z.x) / Math.max(1, z.w));
    if (z.id === 'airFrac') {
      this._s.airFrac = Math.round(u * 20) / 20;
      this._s.vacuumOn = this._s.airFrac < 0.15;
      try { emitObservation(this, { control: 'waveAction', value: this._s.vacuumOn ? 'superpose-modes' : 'propagate-wave', source: 'learner' }); } catch {}
    } else if (z.id === 'freqHz') {
      this._s.freqHz = Math.round((200 + u * 600) / 10) * 10;
      try { emitObservation(this, { control: 'waveAction', value: 'propagate-wave', source: 'learner' }); } catch {}
    } else if (z.id === 'ampLevel') {
      this._s.ampLevel = Math.round((1 + u * 4) * 10) / 10;
      try { emitObservation(this, { control: 'waveAction', value: 'propagate-wave', source: 'learner' }); } catch {}
    } else if (z.id === 'wallDist') {
      this._s.wallDist = Math.round((6 + u * 24) * 2) / 2;
      this._s.clapT = 0;
      const nowEcho = this._s.wallDist >= 17.2;
      if (nowEcho && !this._s.wasEcho) {
        this._fireBurst(340, 210, '#10b981');
      }
      this._s.wasEcho = nowEcho;
      try { emitObservation(this, { control: 'waveAction', value: nowEcho ? 'superpose-modes' : 'single-pulse', source: 'learner' }); } catch {}
    }
  }

  _drawButton(ctx, c, x, y, w, h, label, active, onClick, tone = null) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'button', x, y, w, h, onClick });
    const accentCol = tone || c.accent;
    const bg = active ? accentCol : c.bgSurface;
    ctx.save();
    rr(ctx, x, y + 3, w, h, 10);
    ctx.fillStyle = active ? darken(accentCol, 0.28) : darken(c.stroke, 0.14);
    ctx.fill();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = active ? darken(accentCol, 0.2) : c.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = font(c, 800, 12.5);
    ctx.fillStyle = active ? '#ffffff' : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  _drawSlider(ctx, c, id, x, y, w, u, label, valueText, accent = null, tickFrac = null) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'slider', id, x, y: y - 14, w, h: 38 });
    const col = accent || c.accent;
    ctx.save();
    ctx.font = font(c, 800, 11.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, y - 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = darken(col, 0.12);
    ctx.fillText(valueText, x + w, y - 7);

    rr(ctx, x, y, w, 10, 5);
    ctx.fillStyle = alpha(c.stroke, 0.45);
    ctx.fill();
    rr(ctx, x, y, Math.max(10, w * u), 10, 5);
    ctx.fillStyle = col;
    ctx.fill();

    if (tickFrac != null) {
      const tx = x + w * tickFrac;
      ctx.strokeStyle = c.good;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tx, y - 4);
      ctx.lineTo(tx, y + 14);
      ctx.stroke();
      ctx.font = font(c, 800, 9.5);
      ctx.fillStyle = darken(c.good, 0.15);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('17.2 m', tx, y + 15);
    }

    const kx = x + w * u;
    ctx.beginPath();
    ctx.arc(kx, y + 5, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  _drawHeader(ctx, c, title, subtitle) {
    ctx.save();
    rr(ctx, 16, 10, W - 32, 46, 12);
    ctx.fillStyle = alpha(c.bgSurface, 0.94);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = font(c, 900, 15.5, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 28, 16);
    ctx.font = font(c, 600, 11.5);
    ctx.fillStyle = c.labelMuted;
    ctx.fillText(subtitle, 28, 36);
    ctx.restore();
  }

  draw(ctx, c) {
    if (!this._s) this.enter();
    this._hitZones = [];
    const mode = this._s.scenarioMode;

    if (mode === 'pitch-loudness') {
      this._drawPitchLoudness(ctx, c);
    } else if (mode === 'echo-distance') {
      this._drawEchoDistance(ctx, c);
    } else {
      this._drawLongitudinalMedium(ctx, c);
    }

    if (this._s.burst) this._s.burst.draw(ctx);
  }

  /** Scenario 1: Glass Bell Jar Vacuum Pump + Live Longitudinal Air-Particle Strip */
  _drawLongitudinalMedium(ctx, c) {
    const s = this._s;
    const air = clamp01(s.airFrac);
    const isVacuum = air < 0.08;

    drawBackdrop(ctx, c, 'lab');
    drawFloor(ctx, c, BENCH_Y, { seams: true });
    this._drawHeader(
      ctx, c,
      s.scenarioTitle || 'Sound Needs a Medium: Bell Jar Vacuum & Longitudinal Wave',
      'Pump out the air! The bell clapper keeps vibrating, yet sound waves vanish without air molecules.'
    );

    // LEFT APPARATUS: Illustrated Glass Bell Jar on Lab Bench (x=140, y=BENCH_Y)
    const pumpAnim = Math.abs(air - (s.vacuumOn ? 0 : 1)) > 0.02 ? (s.t * 2.2) % 1 : 0;
    const jar = drawBellJar(ctx, c, {
      x: 132,
      y: BENCH_Y,
      w: 162,
      h: 196,
      standH: 48,
      hammer: (s.t * 3.8) % 1,
      ring: 0.9,
      pump: pumpAnim,
      pumpSide: 1,
      pumpGap: 52,
    });

    // Animated air molecules inside the bell jar dome (thinning out as air -> 0)
    const nMols = Math.round(air * 26);
    ctx.save();
    for (let i = 0; i < nMols; i++) {
      const ang = i * 2.399 + s.t * 0.6;
      const rad = 18 + ((i * 17) % 52);
      const mx = jar.bell.x + Math.cos(ang) * rad * 1.05;
      const my = jar.bell.y + 18 + Math.sin(ang * 1.3) * rad * 0.72;
      if (jar.interior.contains(mx, my)) {
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = alpha(c.accent, 0.72 * air);
        ctx.fill();
      }
    }

    // Radiating sound arcs outside the bell jar (fade out completely in vacuum!)
    if (air > 0.06) {
      for (let k = 0; k < 3; k++) {
        const ph = (s.t * 1.4 + k / 3) % 1;
        const r = 82 + ph * 46;
        ctx.strokeStyle = alpha(c.accent, (1 - ph) * 0.8 * air);
        ctx.lineWidth = 3 * air;
        ctx.beginPath();
        ctx.arc(jar.bell.x, jar.bell.y, r, -0.55, 0.55);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(jar.bell.x, jar.bell.y, r, Math.PI - 0.55, Math.PI + 0.55);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Sound status pill above the bell jar
    pill(
      ctx, c,
      isVacuum ? 'SILENCE! Clapper vibrates, no air!' : `AUDIBLE RING (${Math.round(air * 100)}% Air)`,
      152, 92,
      {
        bg: isVacuum ? c.bad : c.good,
        ink: '#ffffff',
        size: 11.5,
      }
    );

    // RIGHT PANEL: Live Longitudinal Air-Particle Strip & Compression/Rarefaction Card
    const px = 316, py = 68, pw = 348, ph = 316;
    ctx.save();
    rr(ctx, px, py, pw, ph, 14);
    ctx.fillStyle = alpha(c.bgSurface, 0.96);
    ctx.fill();
    ctx.strokeStyle = isVacuum ? c.bad : c.stroke;
    ctx.lineWidth = isVacuum ? 2.4 : 2;
    ctx.stroke();

    ctx.font = font(c, 900, 12.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Longitudinal Air-Particle Strip', px + 14, py + 12);

    // Tube cutout for particles
    const tx = px + 14, ty = py + 38, tw = pw - 28, th = 112;
    rr(ctx, tx, ty, tw, th, 10);
    ctx.fillStyle = alpha(c.raised, 0.65);
    ctx.fill();
    ctx.strokeStyle = c.stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Vibrating diaphragm on left end of tube
    const vibX = Math.sin(s.t * 8.5) * 6;
    rr(ctx, tx + 6 + vibX, ty + 8, 8, th - 16, 4);
    ctx.fillStyle = c.warning;
    ctx.fill();

    // Particle grid with longitudinal wave displacement
    const cols = 18, rows = 4;
    const kWave = (Math.PI * 2 * 2.2) / (tw - 34);
    const omega = 5.4;
    const ampPx = 11 * air;
    const taggedCol = 9;
    const eqTagX = tx + 24 + (taggedCol / (cols - 1)) * (tw - 38);

    // Equilibrium dashed line for tagged particle
    ctx.strokeStyle = alpha(c.bad, 0.55);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(eqTagX, ty + 6);
    ctx.lineTo(eqTagX, ty + th - 6);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw compression bands when air > 0.1
    if (air > 0.1) {
      for (let i = 0; i < 64; i++) {
        const u = i / 64;
        const bx = tx + 20 + u * (tw - 26);
        const dens = -Math.cos(kWave * (bx - tx - 20) - omega * s.t);
        if (dens > 0.15) {
          ctx.fillStyle = alpha(c.accent, dens * 0.18 * air);
          ctx.fillRect(bx, ty + 2, (tw - 26) / 64 + 1, th - 4);
        }
      }
    }

    // Air particles (count scales with air density)
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const idx = r * cols + col;
        const isTagged = r === 1 && col === taggedCol;
        if (!isTagged && ((idx * 7) % 10) / 10 >= air) continue;
        if (isTagged && air < 0.04) continue;

        const eqX = tx + 24 + (col / (cols - 1)) * (tw - 38);
        const eqY = ty + 20 + (r / (rows - 1)) * (th - 40);
        const disp = Math.sin(kWave * (eqX - tx - 20) - omega * s.t) * ampPx;
        const dx = eqX + disp;

        ctx.beginPath();
        ctx.arc(dx, eqY, isTagged ? 6.2 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = isTagged ? c.bad : c.accent;
        ctx.fill();
        if (isTagged) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    }

    if (isVacuum) {
      pill(ctx, c, 'VACUUM: No particles to collide!', tx + tw / 2, ty + th / 2, {
        bg: alpha(c.bad, 0.92),
        ink: '#ffffff',
        size: 12,
      });
    } else {
      // C / R labels
      ctx.font = font(c, 800, 10.5);
      ctx.fillStyle = darken(c.accent, 0.2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('Compressions (C) & Rarefactions (R) travel right ->', tx + tw / 2, ty + th + 6);
    }

    // Synchronized Pressure / Density Wave graph underneath
    const wy = py + 178, wh = 82;
    rr(ctx, tx, wy, tw, wh, 10);
    ctx.fillStyle = alpha(c.raised, 0.45);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const midY = wy + wh / 2;
    ctx.strokeStyle = alpha(c.labelMuted, 0.4);
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(tx + 8, midY); ctx.lineTo(tx + tw - 8, midY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = isVacuum ? c.bad : c.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const wx = tx + 10 + u * (tw - 20);
      const val = -Math.cos(kWave * (wx - tx - 10) - omega * s.t) * (wh * 0.34 * air);
      if (i === 0) ctx.moveTo(wx, midY + val);
      else ctx.lineTo(wx, midY + val);
    }
    ctx.stroke();

    ctx.font = font(c, 700, 10.5);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Air Pressure Wave:', tx + 10, wy + 6);

    // Takeaway footer pill
    pill(
      ctx, c,
      isVacuum
        ? 'No medium -> zero wave energy transmitted!'
        : 'Red particle oscillates in place; wave carries energy!',
      px + pw / 2, py + ph - 22,
      {
        bg: isVacuum ? alpha(c.bad, 0.16) : alpha(c.good, 0.18),
        ink: c.label,
        size: 10.8,
      }
    );
    ctx.restore();

    // DEDICATED BOTTOM CONTROL TRAY (below BENCH_Y=404)
    this._drawSlider(ctx, c, 'airFrac', 28, 466, 336, air, 'Air Inside Bell Jar', isVacuum ? '0% (Vacuum)' : `${Math.round(air * 100)}% Air`);
    this._drawButton(
      ctx, c, 392, 446, 264, 38,
      s.vacuumOn ? 'Let Air Back In' : 'Pump Out Air (Vacuum)',
      s.vacuumOn,
      () => {
        s.vacuumOn = !s.vacuumOn;
        if (s.vacuumOn) this._fireBurst(132, 230, c.bad);
        else this._fireBurst(132, 230, c.good);
        try {
          emitObservation(this, { control: 'waveAction', value: s.vacuumOn ? 'superpose-modes' : 'propagate-wave', source: 'learner' });
        } catch {}
      },
      s.vacuumOn ? c.bad : c.accent
    );
  }

  /** Scenario 2: Illustrated Speaker + Live Oscilloscope with Independent Pitch & Loudness Sliders */
  _drawPitchLoudness(ctx, c) {
    const s = this._s;
    const { freqHz, ampLevel } = s;
    const lambdaM = SPEED_AIR / freqHz;
    const pitchWord = freqHz < 350 ? 'Low Pitch' : freqHz > 580 ? 'High Pitch' : 'Mid Pitch';
    const loudWord = ampLevel < 2.2 ? 'Soft' : ampLevel > 3.7 ? 'Loud' : 'Medium';

    drawBackdrop(ctx, c, 'lab');
    drawFloor(ctx, c, BENCH_Y, { seams: true });
    this._drawHeader(
      ctx, c,
      s.scenarioTitle || 'Pitch (Frequency) vs Loudness (Amplitude) Lab',
      'Frequency sets wave spacing (Pitch); Amplitude sets wave height (Loudness) — Speed stays 344 m/s!'
    );

    // LEFT APPARATUS: Illustrated Speaker on Lab Bench
    const coneVib = Math.sin(s.t * (freqHz / 42)) * (ampLevel / 5);
    const spk = drawSpeaker(ctx, c, {
      x: 92,
      y: BENCH_Y - 122,
      r: 44,
      cone: coneVib,
      facing: 1,
    });

    // Animated expanding sound wave arcs from speaker cone
    ctx.save();
    const arcCount = Math.max(3, Math.round(freqHz / 130));
    for (let i = 0; i < arcCount; i++) {
      const ph = (s.t * 1.15 + i / arcCount) % 1;
      const rad = 28 + ph * 86;
      ctx.strokeStyle = alpha(c.accent, (1 - ph) * (0.35 + ampLevel * 0.13));
      ctx.lineWidth = 1.6 + ampLevel * 0.75;
      ctx.beginPath();
      ctx.arc(spk.cone.x + 12, spk.cone.y, rad, -0.58, 0.58);
      ctx.stroke();
    }
    ctx.restore();

    pill(ctx, c, `v = ${SPEED_AIR} m/s (Constant!)`, 112, 92, {
      bg: c.good,
      ink: '#ffffff',
      size: 11.5,
    });

    // RIGHT APPARATUS: Live Illustrated Oscilloscope (x=230..662, y=68..388)
    const ox = 230, oy = 68, ow = 432, oh = 320;
    ctx.save();
    // Chunky lab instrument casing
    rr(ctx, ox, oy + 4, ow, oh, 18);
    ctx.fillStyle = darken(c.stroke, 0.25);
    ctx.fill();
    rr(ctx, ox, oy, ow, oh, 18);
    ctx.fillStyle = mix(c.bgSurface, '#1e293b', 0.1);
    ctx.fill();
    ctx.strokeStyle = c.stroke;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Top instrument header strip
    ctx.font = font(c, 900, 12.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('OSCILLOSCOPE', ox + 14, oy + 22);

    pill(ctx, c, `${pitchWord} (${freqHz} Hz)`, ox + ow - 186, oy + 22, {
      bg: c.accent,
      ink: '#ffffff',
      size: 10,
    });
    pill(ctx, c, `${loudWord} (A=${ampLevel.toFixed(1)})`, ox + ow - 12, oy + 22, {
      align: 'right',
      bg: c.warning,
      ink: inkOn(c, c.warning),
      size: 10,
    });

    // Dark CRT screen bezel
    const sx = ox + 16, sy = oy + 42, sw = ow - 32, sh = 198;
    rr(ctx, sx, sy, sw, sh, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Scope gridlines
    ctx.strokeStyle = alpha('#38bdf8', 0.18);
    ctx.lineWidth = 1;
    for (let gx = sx + 40; gx < sx + sw; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, sy + 6); ctx.lineTo(gx, sy + sh - 6); ctx.stroke();
    }
    for (let gy = sy + 33; gy < sy + sh; gy += 33) {
      ctx.beginPath(); ctx.moveTo(sx + 6, gy); ctx.lineTo(sx + sw - 6, gy); ctx.stroke();
    }
    // Center equilibrium line
    const midY = sy + sh / 2;
    ctx.strokeStyle = alpha('#94a3b8', 0.45);
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(sx + 8, midY); ctx.lineTo(sx + sw - 8, midY); ctx.stroke();
    ctx.setLineDash([]);

    // Glowing live sine wave trace
    const cycles = (freqHz / 200) * 1.5; // 200 Hz -> 1.5 cycles, 800 Hz -> 6 cycles
    const ampPx = (ampLevel / 5) * 74;
    const phase = s.t * 4.5;

    ctx.save();
    rr(ctx, sx + 4, sy + 4, sw - 8, sh - 8, 9);
    ctx.clip();

    // Soft outer glow
    ctx.strokeStyle = alpha('#38bdf8', 0.32);
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const u = i / 180;
      const wx = sx + 10 + u * (sw - 20);
      const wy = midY - Math.sin(u * Math.PI * 2 * cycles - phase) * ampPx;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // Crisp bright trace
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const u = i / 180;
      const wx = sx + 10 + u * (sw - 20);
      const wy = midY - Math.sin(u * Math.PI * 2 * cycles - phase) * ampPx;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.restore();

    // Wavelength bracket (crest-to-crest) on top of scope
    const lamPx = (sw - 20) / cycles;
    const brX0 = sx + 22, brX1 = Math.min(sx + sw - 22, brX0 + lamPx);
    const brY = sy + 18;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(brX0, brY + 5); ctx.lineTo(brX0, brY);
    ctx.lineTo(brX1, brY); ctx.lineTo(brX1, brY + 5);
    ctx.stroke();
    ctx.font = font(c, 800, 10.5);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`Wavelength = ${lambdaM.toFixed(2)} m`, (brX0 + brX1) / 2, brY + 4);

    // Amplitude vertical arrow on right side of scope
    const ampX = sx + sw - 26;
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ampX, midY);
    ctx.lineTo(ampX, midY - ampPx);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ampX - 4, midY - ampPx + 6);
    ctx.lineTo(ampX, midY - ampPx);
    ctx.lineTo(ampX + 4, midY - ampPx + 6);
    ctx.stroke();
    ctx.font = font(c, 800, 10);
    ctx.fillStyle = '#fb923c';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('Amp', ampX - 6, midY - ampPx / 2);

    // Bottom readout strip inside oscilloscope casing
    const ry = sy + sh + 14;
    rr(ctx, sx, ry, sw, 52, 10);
    ctx.fillStyle = alpha(c.bgSurface, 0.92);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = font(c, 800, 11.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`v = f x wavelength = ${freqHz} Hz x ${lambdaM.toFixed(2)} m = ${SPEED_AIR} m/s`, sx + sw / 2, ry + 8);
    ctx.font = font(c, 600, 10.5);
    ctx.fillStyle = c.labelMuted;
    ctx.fillText('Higher Pitch = closer crests  |  Louder Sound = taller crests  |  Same Speed!', sx + sw / 2, ry + 29);
    ctx.restore();

    // DEDICATED BOTTOM CONTROL TRAY: TWO independent interactive sliders
    this._drawSlider(
      ctx, c, 'freqHz', 28, 466, 296, (freqHz - 200) / 600,
      'Frequency (Pitch: 200-800 Hz)', `${freqHz} Hz`, c.accent
    );
    this._drawSlider(
      ctx, c, 'ampLevel', 356, 466, 296, (ampLevel - 1) / 4,
      'Amplitude (Loudness: Soft-Loud)', `${loudWord} (${ampLevel.toFixed(1)})`, c.warning
    );
  }

  /** Scenario 3: Sunlit Meadow + Tall Reddish-Brown Cliff Wall + Clapping Student + Echo Stopwatch */
  _drawEchoDistance(ctx, c) {
    const s = this._s;
    const d = clamp(s.wallDist, 6, 30);
    const roundTripM = 2 * d;
    const echoTime = roundTripM / SPEED_AIR;
    const isEcho = echoTime >= 0.1;

    // Outdoor sunlit meadow backdrop above BENCH_Y
    drawBackdrop(ctx, c, 'lab');
    drawFloor(ctx, c, BENCH_Y, { seams: true });

    const sx = 16, sy = 64, sw = W - 32, sh = 328;
    const groundY = sy + sh - 58;

    ctx.save();
    rr(ctx, sx, sy, sw, sh, 16);
    ctx.clip();

    // Sunlit sky gradient
    const sky = ctx.createLinearGradient(sx, sy, sx, groundY);
    sky.addColorStop(0, '#bae6fd');
    sky.addColorStop(0.65, '#e0f2fe');
    sky.addColorStop(1, '#fef9c3');
    ctx.fillStyle = sky;
    ctx.fillRect(sx, sy, sw, sh);

    // Warm sun
    ctx.beginPath();
    ctx.arc(sx + 62, sy + 44, 28, 0, Math.PI * 2);
    ctx.fillStyle = alpha('#fde047', 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + 62, sy + 44, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    // Soft clouds
    ctx.fillStyle = alpha('#ffffff', 0.88);
    for (const [cx, cy, sc] of [[186, sy + 42, 1.0], [362, sy + 32, 0.85]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 13 * sc, 0, Math.PI * 2);
      ctx.arc(cx + 15 * sc, cy - 5 * sc, 15 * sc, 0, Math.PI * 2);
      ctx.arc(cx + 30 * sc, cy, 12 * sc, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant rolling meadow hills
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.moveTo(sx, groundY);
    ctx.quadraticCurveTo(sx + 160, groundY - 56, sx + 340, groundY - 14);
    ctx.quadraticCurveTo(sx + 500, groundY - 48, sx + sw, groundY - 10);
    ctx.lineTo(sx + sw, groundY + 10);
    ctx.lineTo(sx, groundY + 10);
    ctx.closePath();
    ctx.fill();

    // Sunlit foreground meadow grass
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(sx, groundY, sw, sh - (groundY - sy));
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(sx, groundY, sw, 6);

    // Tall reddish-brown cliff wall mapped to wallDist [6..30 m]
    const cliffX = lerp(224, 526, (d - 6) / 24);
    const cliffW = sx + sw - cliffX + 10;
    const cliffTop = sy + 44;

    drawShadow(ctx, c, cliffX + 20, groundY + 3, 46, 7, 0.45);
    // Main cliff body
    rr(ctx, cliffX, cliffTop, cliffW, groundY - cliffTop + 8, 10);
    ctx.fillStyle = '#9a3412';
    ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Reddish-brown rock strata bands
    ctx.fillStyle = '#b45309';
    ctx.fillRect(cliffX + 6, cliffTop + 34, cliffW - 10, 22);
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(cliffX + 6, cliffTop + 86, cliffW - 10, 28);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(cliffX + 6, cliffTop + 144, cliffW - 10, 20);

    // Grassy cap on top of cliff
    rr(ctx, cliffX - 4, cliffTop - 6, cliffW + 6, 16, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Clapping student on left
    const stuX = 96;
    const fg = figureFor(this, {
      role: 'student',
      x: stuX,
      y: groundY + 2,
      height: 112,
      facing: 1,
      pose: { name: 'stand' },
    });
    drawFigure(ctx, c, fg, fg.look);

    // Animated expanding sound-wave arcs bouncing off the cliff
    const originX = stuX + 24, originY = groundY - 72;
    const span = cliffX - originX;
    const prog = clamp01(s.clapT); // 0..0.5 outgoing, 0.5..1.0 reflected

    ctx.save();
    if (prog < 0.52) {
      const u = clamp01(prog / 0.5);
      for (let k = 0; k < 3; k++) {
        const uk = clamp01(u - k * 0.12);
        if (uk <= 0.02) continue;
        const r = uk * span;
        ctx.strokeStyle = alpha('#0284c7', (1 - uk * 0.4) * 0.9);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(originX, originY, r, -0.42, 0.42);
        ctx.stroke();
      }
    } else {
      const u = clamp01((prog - 0.5) / 0.5);
      for (let k = 0; k < 3; k++) {
        const uk = clamp01(u - k * 0.12);
        if (uk <= 0.02) continue;
        const r = uk * span;
        ctx.strokeStyle = alpha(isEcho ? '#16a34a' : '#ea580c', (1 - uk * 0.35) * 0.95);
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(cliffX, originY, r, Math.PI - 0.42, Math.PI + 0.42);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Distance dimension line along meadow
    const dimY = groundY + 22;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(originX, dimY);
    ctx.lineTo(cliffX, dimY);
    ctx.moveTo(originX, dimY - 6); ctx.lineTo(originX, dimY + 6);
    ctx.moveTo(cliffX, dimY - 6); ctx.lineTo(cliffX, dimY + 6);
    ctx.stroke();

    pill(ctx, c, `d = ${d.toFixed(1)} m  (Round-trip 2d = ${roundTripM.toFixed(1)} m)`, (originX + cliffX) / 2, 106, {
      bg: alpha(c.bgSurface, 0.95),
      ink: c.label,
      size: 11,
    });

    ctx.restore();

    // Crisp outer scene border
    rr(ctx, sx, sy, sw, sh, 16);
    ctx.strokeStyle = isEcho ? c.good : c.stroke;
    ctx.lineWidth = isEcho ? 2.6 : 2;
    ctx.stroke();

    this._drawHeader(
      ctx, c,
      s.scenarioTitle || 'Echo Distance Lab: Cliff Reflection & 0.10 s Threshold',
      'Human ears need >= 0.10 s between clap and echo -> cliff must be at least 17.2 m away in air!'
    );

    // Live Stopwatch top-right
    drawStopwatch(ctx, c, {
      x: 598,
      y: 136,
      r: 36,
      seconds: Math.min(0.2, echoTime),
      dialSeconds: 0.2,
      text: `${echoTime.toFixed(3)} s`,
      readout: 'below',
      size: 14,
    });

    // Bold verdict banner pill at bottom of meadow
    pill(
      ctx, c,
      isEcho
        ? `Distinct Echo! (t = ${echoTime.toFixed(3)} s >= 0.10 s)`
        : `No Distinct Echo - Merges with Clap (t = ${echoTime.toFixed(3)} s < 0.10 s)`,
      W / 2, 372,
      {
        bg: isEcho ? c.good : c.bad,
        ink: '#ffffff',
        size: 12.5,
      }
    );

    // DEDICATED BOTTOM CONTROL TRAY (below BENCH_Y=404)
    this._drawSlider(
      ctx, c, 'wallDist', 28, 460, 434, (d - 6) / 24,
      'Wall Distance d (6 m to 30 m)', `${d.toFixed(1)} m (t = ${echoTime.toFixed(3)} s)`,
      isEcho ? c.good : c.accent,
      (17.2 - 6) / 24
    );
    this._drawButton(
      ctx, c, 488, 444, 168, 38,
      'Clap Again',
      false,
      () => {
        s.clapT = 0;
        if (isEcho) this._fireBurst(340, 210, c.good);
        try {
          emitObservation(this, { control: 'waveAction', value: isEcho ? 'superpose-modes' : 'single-pulse', source: 'learner' });
        } catch {}
      },
      c.accent
    );
  }
}

export default WaveOscillationBench;
