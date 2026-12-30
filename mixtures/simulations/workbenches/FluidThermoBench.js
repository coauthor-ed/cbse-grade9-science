/**
 * FluidThermoBench.js — Illustrated interactive Phase-Change, Latent Heat & Evaporation Lab (SimScene + SimChemLab).
 *
 * Designed for W=680 × H=520 using CoAuthor's real illustrated kit helpers (SimScene, SimLook, SimChemLab):
 *   1. 'phase-plateau'       -> Live Bunsen-burner beaker + synchronized heating curve (-10°C to 120°C)
 *                               + animated molecular inset (ice lattice -> sliding liquid -> fast steam).
 *   2. 'steam-latent-heat'   -> Side-by-side 100°C boiling water beaker vs 100°C steam chamber on a lab bench,
 *                               both with live thermometers at 100°C + true 420:2260 energy-released bar card.
 *   3. 'evaporation-surface' -> Lab bench comparing a narrow tall glass vs a wide shallow saucer with live
 *                               evaporative cooling thermometer, rising vapour, and fan breeze toggle.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, rr, drawBackdrop, drawFloor, drawShadow, pill, alpha, darken, lighten, mix,
  clamp, clamp01, lerp, font, inkOn, Burst,
} from 'simulations/base/kit/SimLook.js';
import {
  drawBurner, drawWireGauzeTripod, drawThermometer,
} from 'simulations/base/kit/SimChemLab.js';
import { emitObservation } from 'simulations/base/SceneWorlds.js';

const BENCH_Y = 404;

function tempAtHeat(q) {
  if (q <= 12) return -10 + (q / 12) * 10;
  if (q <= 28) return 0;
  if (q <= 56) return ((q - 28) / 28) * 100;
  if (q <= 84) return 100;
  return 100 + ((q - 84) / 16) * 20;
}

function phaseAtHeat(q) {
  if (q < 12) return { id: 'ice', label: 'Solid Ice', bondNote: 'Heat speeds up crystal vibrations' };
  if (q <= 28) return { id: 'melting', label: 'Melting (0°C)', bondNote: 'Heat breaks solid bonds — T stays 0°C' };
  if (q < 56) return { id: 'water', label: 'Liquid Water', bondNote: 'Heat raises temperature & kinetic energy' };
  if (q <= 84) return { id: 'boiling', label: 'Boiling (100°C)', bondNote: 'Latent heat breaks bonds — T stays 100°C' };
  return { id: 'steam', label: 'Steam (>100°C)', bondNote: 'All liquid is vapour — T rises again' };
}

function drawGlassBeaker(ctx, c, x, y, w, h, {
  fillFrac = 0.55,
  liquidCol = '#38bdf8',
  t = 0,
  iceFrac = 0,
  boilIntensity = 0,
  steamIntensity = 0,
  label = '',
} = {}) {
  ctx.save();
  drawShadow(ctx, c, x + w / 2, y + h + 2, w * 0.48, 5);

  const liqH = Math.max(0, (h - 10) * clamp01(fillFrac));
  const liqY = y + h - 4 - liqH;

  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = alpha(c.bgSurface, 0.62);
  ctx.fill();

  if (liqH > 2) {
    ctx.save();
    rr(ctx, x + 3, y + 2, w - 6, h - 5, 6);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(x + 3, liqY);
    const amp = 1.6 + boilIntensity * 2.6;
    for (let px = 0; px <= w - 6; px += 7) {
      const wy = liqY + Math.sin(t * (3.2 + boilIntensity * 5) + px * 0.14) * amp;
      ctx.lineTo(x + 3 + px, wy);
    }
    ctx.lineTo(x + w - 3, y + h);
    ctx.lineTo(x + 3, y + h);
    ctx.closePath();
    ctx.fillStyle = alpha(liquidCol, 0.82);
    ctx.fill();

    ctx.strokeStyle = lighten(liquidCol, 0.42);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 6, liqY + 1);
    ctx.lineTo(x + w - 6, liqY + 1);
    ctx.stroke();

    if (iceFrac > 0.02) {
      const nCubes = Math.max(1, Math.round(iceFrac * 4));
      for (let i = 0; i < nCubes; i++) {
        const cw = 18 * (0.65 + 0.35 * iceFrac);
        const cx = x + 10 + ((i * 21) % Math.max(16, w - 32));
        const cy = liqY + 3 + Math.sin(t * 2.1 + i * 1.7) * 2.2;
        ctx.save();
        ctx.translate(cx + cw / 2, cy + cw / 2);
        ctx.rotate(Math.sin(t * 1.4 + i) * 0.14 + (i % 2 ? 0.12 : -0.1));
        rr(ctx, -cw / 2, -cw / 2, cw, cw, 4);
        ctx.fillStyle = '#e0f2fe';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-cw * 0.28, -cw * 0.28);
        ctx.lineTo(cw * 0.2, -cw * 0.28);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (boilIntensity > 0.05) {
      const count = Math.round(4 + boilIntensity * 12);
      for (let i = 0; i < count; i++) {
        const phase = (t * (0.9 + (i % 4) * 0.28) + i * 0.37) % 1;
        const bx = x + 10 + ((i * 19 + Math.sin(t * 4 + i) * 3) % Math.max(12, w - 20));
        const by = y + h - 8 - phase * Math.max(8, liqH - 6);
        const br = 2.0 + (i % 3) * 1.5 * boilIntensity;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = alpha('#ffffff', 0.55);
        ctx.fill();
        ctx.strokeStyle = alpha('#ffffff', 0.9);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  if (steamIntensity > 0.05) {
    const nPuffs = Math.round(4 + steamIntensity * 8);
    for (let i = 0; i < nPuffs; i++) {
      const ph = (t * (0.55 + (i % 3) * 0.18) + i * 0.23) % 1;
      const sx = x + w * 0.2 + ((i * 25) % Math.max(10, w * 0.6)) + Math.sin(ph * 5 + i) * 8;
      const sy = y - 6 - ph * (44 + steamIntensity * 30);
      const sr = (6 + ph * 12) * (0.7 + 0.4 * steamIntensity);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = alpha(mix(c.bgSurface, '#ffffff', 0.85), (1 - ph) * 0.62 * steamIntensity);
      ctx.fill();
    }
  }

  rr(ctx, x, y, w, h, 8);
  ctx.strokeStyle = darken(c.stroke, 0.2);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  rr(ctx, x - 4, y - 3, w + 8, 7, 3.5);
  ctx.fillStyle = alpha(c.bgSurface, 0.95);
  ctx.fill();
  ctx.strokeStyle = darken(c.stroke, 0.2);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = alpha(c.labelMuted, 0.55);
  ctx.lineWidth = 1.4;
  for (let k = 1; k <= 4; k++) {
    const ty = y + h - 10 - k * ((h - 22) / 4);
    ctx.beginPath();
    ctx.moveTo(x + 8, ty);
    ctx.lineTo(x + (k % 2 === 0 ? 18 : 13), ty);
    ctx.stroke();
  }

  ctx.strokeStyle = alpha('#ffffff', 0.68);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w - 11, y + 14);
  ctx.lineTo(x + w - 11, y + h - 14);
  ctx.stroke();

  if (label) {
    pill(ctx, c, label, x + w / 2, y + h + 16, {
      bg: alpha(c.bgSurface, 0.94),
      ink: c.label,
      size: 11.5,
    });
  }
  ctx.restore();
}

function drawMolecularInset(ctx, c, x, y, w, h, { phaseId = 'water', t = 0, title = 'Molecules' } = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = alpha(c.bgSurface, 0.95);
  ctx.fill();
  ctx.strokeStyle = c.stroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = font(10.5, 800);
  ctx.fillStyle = c.labelMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title.toUpperCase(), x + 10, y + 8);

  const innerX = x + 8, innerY = y + 24, innerW = w - 16, innerH = h - 32;
  ctx.save();
  rr(ctx, innerX, innerY, innerW, innerH, 8);
  ctx.fillStyle = alpha(c.raised, 0.55);
  ctx.fill();
  ctx.clip();

  const cols = 4, rows = 3;
  const speed = phaseId === 'ice' ? 0.5 : phaseId === 'melting' ? 1.4 : phaseId === 'water' ? 2.4 : phaseId === 'boiling' ? 4.2 : 6.4;
  const colDot = phaseId === 'ice' ? '#38bdf8' : phaseId === 'melting' ? '#0ea5e9' : phaseId === 'water' ? '#0284c7' : '#f97316';

  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const idx = r * cols + k;
      let mx, my;
      if (phaseId === 'ice') {
        mx = innerX + 18 + k * ((innerW - 36) / (cols - 1)) + Math.sin(t * 9 + idx * 1.3) * 1.5;
        my = innerY + 13 + r * ((innerH - 26) / (rows - 1)) + Math.cos(t * 8 + idx * 1.7) * 1.5;
      } else if (phaseId === 'melting') {
        const loosen = (idx % 3 === 0) ? 6.5 : 2.2;
        mx = innerX + 18 + k * ((innerW - 36) / (cols - 1)) + Math.sin(t * 4.5 + idx * 2.1) * loosen;
        my = innerY + 13 + r * ((innerH - 26) / (rows - 1)) + Math.cos(t * 4.1 + idx * 1.9) * loosen;
      } else if (phaseId === 'water') {
        mx = innerX + 16 + ((k * 31 + Math.sin(t * speed + idx * 1.9) * 13 + innerW) % (innerW - 32));
        my = innerY + innerH * 0.36 + r * 13 + Math.cos(t * speed * 0.9 + idx * 2.3) * 6;
      } else {
        const px = (idx * 0.29 + t * speed * 0.14 * (idx % 2 ? 1 : -1)) % 1;
        const py = (idx * 0.41 + t * speed * 0.17 * (idx % 3 ? -1 : 1)) % 1;
        const fx = px < 0 ? px + 1 : px;
        const fy = py < 0 ? py + 1 : py;
        const triX = fx < 0.5 ? fx * 2 : (1 - fx) * 2;
        const triY = fy < 0.5 ? fy * 2 : (1 - fy) * 2;
        mx = innerX + 10 + triX * (innerW - 20);
        my = innerY + 10 + triY * (innerH - 20);
      }

      ctx.beginPath();
      ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = colDot;
      ctx.fill();
      ctx.strokeStyle = darken(colDot, 0.28);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(mx - 1.6, my - 1.6, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();
}

export class FluidThermoBench extends SimScene {
  static WORKBENCH_PRESETS = {"explore": {"label": "explore"}, "compare": {"label": "compare"}, "phase-plateau": {"label": "phase-plateau"}, "steam-latent-heat": {"label": "steam-latent-heat"}, "evaporation-surface": {"label": "evaporation-surface"}};
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static DRAGGABLE = true;
  static ARIA_LABEL = 'Interactive thermal physics lab bench with Bunsen burners, glass beakers, mercury thermometers, and molecular view exploring phase-change plateaus, latent heat of steam, and evaporation cooling.';
  static CONTROLS = [
    {
      type: 'segmented',
      id: 'processMode',
      label: 'Experiment',
      value: 'equilibrium',
      options: [
        { value: 'equilibrium', label: 'Baseline' },
        { value: 'isothermal-vs-adiabatic', label: 'Add Heat / Test' },
        { value: 'buoyancy-or-bernoulli', label: 'Phase Change' },
      ],
    },
  ];

  enter() {
    this._s = {
      scenarioMode: 'phase-plateau',
      thermoAction: 'equilibrate',
      heatQ: 42,
      playingHeat: false,
      steamMassKg: 1.0,
      condensed: false,
      condenseT: 0,
      breezeOn: false,
      wideSaucer: false,
      t: 0,
      burst: null,
      celebratedPlateau: false,
    };
    this._hitZones = [];
    this._dragging = null;
    this.animateFor(4000);
  }

  getControlValue(id) {
    if (id === 'processMode' || id === 'thermoAction') return this._s?.thermoAction ?? 'equilibrium';
    return undefined;
  }

  applyPreset(presetId, preset) {
    if (!this._s) this.enter();
    const p = preset?.params || {};
    const mode = p.scenarioMode || (
      presetId === 'steam-latent-heat' ? 'steam-latent-heat'
        : presetId === 'evaporation-surface' ? 'evaporation-surface'
          : 'phase-plateau'
    );
    this._s.scenarioMode = mode;
    this._s.thermoAction = p.thermoAction || 'equilibrate';
    this._s.heatQ = typeof p.heatQ === 'number' ? p.heatQ : (mode === 'phase-plateau' ? 42 : 70);
    this._s.playingHeat = false;
    this._s.steamMassKg = typeof p.steamFrac === 'number'
      ? Math.round(clamp(p.steamFrac, 0.5, 1.5) * 10) / 10
      : 1.0;
    this._s.condensed = this._s.thermoAction === 'phase-transition';
    this._s.condenseT = this._s.condensed ? 1 : 0;
    this._s.breezeOn = Boolean(p.breezeOn || this._s.thermoAction === 'phase-transition');
    this._s.wideSaucer = Boolean(p.wideSaucer || this._s.thermoAction !== 'equilibrate');
    this._s.celebratedPlateau = false;
    this._s.burst = null;
    this.animateFor(6000);
  }

  onControlChange(id, value) {
    if (!this._s) this.enter();
    if (id === 'processMode' || id === 'thermoAction') {
      this._s.thermoAction = value;
      if (this._s.scenarioMode === 'phase-plateau') {
        if (value === 'equilibrium' || value === 'equilibrate') {
          this._s.heatQ = 18;
          this._s.playingHeat = false;
        } else if (value === 'isothermal-vs-adiabatic' || value === 'heat-or-compress') {
          this._s.heatQ = 44;
          this._s.playingHeat = true;
        } else if (value === 'buoyancy-or-bernoulli' || value === 'phase-transition') {
          this._s.heatQ = 72;
          this._s.playingHeat = false;
          this._triggerCelebration(510, 145);
        }
      } else if (this._s.scenarioMode === 'steam-latent-heat') {
        if (value === 'equilibrium' || value === 'equilibrate') {
          this._s.condensed = false;
          this._s.condenseT = 0;
        } else {
          this._s.condensed = true;
          this._s.condenseT = 0.01;
          this._triggerCelebration(340, 240);
        }
      } else if (this._s.scenarioMode === 'evaporation-surface') {
        if (value === 'equilibrium' || value === 'equilibrate') {
          this._s.wideSaucer = false;
          this._s.breezeOn = false;
        } else if (value === 'isothermal-vs-adiabatic' || value === 'heat-or-compress') {
          this._s.wideSaucer = true;
          this._s.breezeOn = false;
        } else {
          this._s.wideSaucer = true;
          this._s.breezeOn = true;
          this._triggerCelebration(410, 240);
        }
      }
      this.animateFor(8000);
      if (!this._applyingEpisodeState) {
        emitObservation(this, { control: 'processMode', value, source: 'learner' });
      }
    }
  }

  _triggerCelebration(x, y) {
    try {
      this._s.burst = new Burst(x, y, { n: 18 });
    } catch {
      this._s.burst = null;
    }
  }

  update(dt) {
    if (!this._s) return;
    this._s.t += dt;
    if (this._s.burst) {
      this._s.burst.update(dt);
      if (this._s.burst.done) this._s.burst = null;
    }
    if (this._s.scenarioMode === 'phase-plateau' && this._s.playingHeat) {
      this._s.heatQ = Math.min(96, this._s.heatQ + dt * 10);
      if (this._s.heatQ >= 62 && !this._s.celebratedPlateau) {
        this._s.celebratedPlateau = true;
        this._triggerCelebration(510, 145);
      }
      if (this._s.heatQ >= 96) this._s.playingHeat = false;
    }
    if (this._s.scenarioMode === 'steam-latent-heat' && this._s.condensed && this._s.condenseT < 1) {
      this._s.condenseT = Math.min(1, this._s.condenseT + dt * 1.15);
    }
  }

  busy() {
    if (!this._s) return false;
    return Boolean(
      this._s.playingHeat
      || this._s.burst
      || (this._s.condensed && this._s.condenseT < 1)
      || this._s.t < 4
    );
  }

  pointerDown(pt) {
    if (this._workbenchReadOnly || !this._s) return;
    for (const z of this._hitZones) {
      if (pt.x >= z.x && pt.x <= z.x + z.w && pt.y >= z.y && pt.y <= z.y + z.h) {
        if (z.kind === 'slider') {
          this._dragging = z;
          this._applySlider(z, pt.x);
          this.animateFor(6000);
          return;
        }
        if (z.kind === 'button') {
          z.onClick();
          this.animateFor(7000);
          this.requestUiUpdate?.();
          return;
        }
      }
    }
  }

  pointerMove(pt) {
    if (!this._dragging || this._workbenchReadOnly) return;
    this._applySlider(this._dragging, pt.x);
    this.animateFor(4000);
  }

  pointerUp() {
    this._dragging = null;
  }

  _applySlider(z, px) {
    const u = clamp01((px - z.x) / Math.max(1, z.w));
    if (z.id === 'heatQ') {
      this._s.playingHeat = false;
      this._s.heatQ = Math.round(u * 100);
      const act = this._s.heatQ >= 56 && this._s.heatQ <= 84 ? 'phase-transition' : 'heat-or-compress';
      this._s.thermoAction = act;
      if (act === 'phase-transition' && !this._s.celebratedPlateau) {
        this._s.celebratedPlateau = true;
        this._triggerCelebration(510, 145);
      }
      emitObservation(this, { control: 'processMode', value: 'isothermal-vs-adiabatic', source: 'learner' });
    } else if (z.id === 'steamMass') {
      this._s.steamMassKg = Math.round((0.5 + u * 1.0) * 10) / 10;
      emitObservation(this, { control: 'processMode', value: 'isothermal-vs-adiabatic', source: 'learner' });
    }
  }

  _drawButton(ctx, c, x, y, w, h, label, active, onClick) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'button', x, y, w, h, onClick });
    const bg = active ? c.accent : c.bgSurface;
    ctx.save();
    rr(ctx, x, y + 3, w, h, 10);
    ctx.fillStyle = active ? darken(c.accent, 0.28) : darken(c.stroke, 0.14);
    ctx.fill();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = active ? darken(c.accent, 0.2) : c.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = font(12.5, 800);
    ctx.fillStyle = active ? '#ffffff' : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  _drawSlider(ctx, c, id, x, y, w, u, label, valueText) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'slider', id, x, y: y - 14, w, h: 36 });
    ctx.save();
    ctx.font = font(11.5, 800);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, y - 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = darken(c.accent, 0.12);
    ctx.fillText(valueText, x + w, y - 8);

    rr(ctx, x, y, w, 10, 5);
    ctx.fillStyle = alpha(c.stroke, 0.45);
    ctx.fill();
    rr(ctx, x, y, Math.max(10, w * u), 10, 5);
    ctx.fillStyle = c.accent;
    ctx.fill();

    const kx = x + w * u;
    ctx.beginPath();
    ctx.arc(kx, y + 5, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  _drawLabBackdrop(ctx, c, title, subtitle) {
    drawBackdrop(ctx, c, 'lab');
    drawFloor(ctx, c, BENCH_Y, { seams: true });

    // Clean top title pill bar
    ctx.save();
    rr(ctx, 16, 10, W - 32, 46, 12);
    ctx.fillStyle = alpha(c.bgSurface, 0.9);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.5);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = font(15.5, 900);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 28, 16);
    if (subtitle) {
      ctx.font = font(11.5, 600);
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(subtitle, 28, 36);
    }
    ctx.restore();
  }

  draw(ctx, c) {
    if (!this._s) this.enter();
    this._hitZones = [];
    const mode = this._s.scenarioMode;
    if (mode === 'steam-latent-heat') {
      this._drawSteamLatentHeat(ctx, c);
    } else if (mode === 'evaporation-surface') {
      this._drawEvaporationSurface(ctx, c);
    } else {
      this._drawPhasePlateau(ctx, c);
    }
    if (this._s.burst) this._s.burst.draw(ctx, c);
  }

  _drawPhasePlateau(ctx, c) {
    const s = this._s;
    const q = s.heatQ;
    const temp = tempAtHeat(q);
    const phase = phaseAtHeat(q);
    const onPlateau = phase.id === 'melting' || phase.id === 'boiling';

    this._drawLabBackdrop(
      ctx, c,
      'Heating Curve & Latent Heat Lab',
      'Watch the thermometer stall flat at 0°C and 100°C while burner heat breaks molecular bonds.'
    );

    // LEFT APPARATUS: Tripod + Bunsen Burner + Glass Beaker + Mercury Thermometer
    const bx = 112;
    drawWireGauzeTripod(ctx, c, bx, BENCH_Y - 76, 106, { h: 76 });
    drawBurner(ctx, c, bx, BENCH_Y, {
      flame: s.playingHeat ? 0.95 : 0.65,
      airHole: 'open',
      t: s.t,
      h: 64,
    });

    const iceFrac = q < 12 ? 1 : q <= 28 ? 1 - (q - 12) / 16 : 0;
    const fillFrac = q > 84 ? 0.14 : q > 56 ? lerp(0.62, 0.18, (q - 56) / 28) : 0.62;
    const boilIntensity = q >= 56 && q <= 84 ? 1.0 : q > 84 ? 0.35 : 0;
    const steamIntensity = q > 56 ? clamp01((q - 54) / 26) : 0;

    drawGlassBeaker(ctx, c, bx - 48, BENCH_Y - 180, 96, 102, {
      fillFrac,
      liquidCol: temp >= 95 ? '#f97316' : temp > 30 ? '#0ea5e9' : '#38bdf8',
      t: s.t,
      iceFrac,
      boilIntensity,
      steamIntensity,
    });

    drawThermometer(ctx, c, bx + 68, BENCH_Y - 210, 162, {
      tempC: temp,
      minC: -10,
      maxC: 120,
      tone: onPlateau ? c.warning : temp >= 100 ? c.bad : c.accent,
      w: 13,
      showPill: true,
      pillSide: 'right',
    });

    // Molecular zoom inset (top-left)
    drawMolecularInset(ctx, c, 20, 68, 174, 102, {
      phaseId: phase.id,
      t: s.t,
      title: `Molecules: ${phase.id}`,
    });

    // RIGHT PANEL: Synchronized Heating Curve Card (x=256..664, width=408)
    const gx = 256, gy = 68, gw = 408, gh = 296;
    rr(ctx, gx, gy, gw, gh, 14);
    ctx.fillStyle = alpha(c.bgSurface, 0.96);
    ctx.fill();
    ctx.strokeStyle = onPlateau ? c.warning : c.stroke;
    ctx.lineWidth = onPlateau ? 2.6 : 2;
    ctx.stroke();

    const px = gx + 50, py = gy + 36, pw = gw - 66, ph = gh - 92;
    const mapX = (qv) => px + (qv / 100) * pw;
    const mapY = (tv) => py + ph - ((tv + 10) / 130) * ph;

    // Plateau highlight bands
    ctx.fillStyle = alpha(c.warning, 0.16);
    ctx.fillRect(mapX(12), py, mapX(28) - mapX(12), ph);
    ctx.fillRect(mapX(56), py, mapX(84) - mapX(56), ph);

    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.lineWidth = 1;
    for (const tv of [0, 50, 100, 120]) {
      const ty = mapY(tv);
      ctx.beginPath();
      ctx.moveTo(px, ty);
      ctx.lineTo(px + pw, ty);
      ctx.stroke();
      ctx.font = font(10.5, 700);
      ctx.fillStyle = c.labelMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${tv}°C`, px - 7, ty);
    }

    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py + ph);
    ctx.lineTo(px + pw, py + ph);
    ctx.stroke();

    ctx.font = font(11, 700);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Heat Energy Supplied →', px + pw / 2, py + ph + 8);

    const pts = [[0, -10], [12, 0], [28, 0], [56, 100], [84, 100], [100, 120]];
    ctx.strokeStyle = alpha(c.stroke, 0.8);
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([qv, tv], i) => (i === 0 ? ctx.moveTo(mapX(qv), mapY(tv)) : ctx.lineTo(mapX(qv), mapY(tv))));
    ctx.stroke();

    ctx.strokeStyle = onPlateau ? c.warning : c.accent;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(-10));
    for (let step = 1; step <= Math.max(1, Math.round(q)); step++) {
      ctx.lineTo(mapX(step), mapY(tempAtHeat(step)));
    }
    ctx.stroke();

    pill(ctx, c, 'Melt 0°C', mapX(20), mapY(0) - 22, {
      bg: phase.id === 'melting' ? c.warning : c.raised,
      ink: phase.id === 'melting' ? inkOn(c.warning) : c.label,
      size: 11,
    });
    pill(ctx, c, 'Boil 100°C (Latent Heat)', mapX(70), mapY(100) - 22, {
      bg: phase.id === 'boiling' ? c.warning : c.raised,
      ink: phase.id === 'boiling' ? inkOn(c.warning) : c.label,
      size: 11,
    });

    const cx = mapX(q), cy = mapY(temp);
    ctx.beginPath();
    ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = onPlateau ? c.warning : c.accent;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    pill(ctx, c, `${phase.label} · ${phase.bondNote}`, gx + gw / 2, gy + gh - 20, {
      bg: onPlateau ? alpha(c.warning, 0.24) : alpha(c.accent, 0.16),
      ink: c.label,
      size: 11,
    });

    // Dedicated bottom control tray (below bench, y=444..496)
    this._drawSlider(ctx, c, 'heatQ', 28, 466, 444, q / 100, 'Heat Supplied (drag to explore)', `${Math.round(temp)}°C · ${phase.id}`);
    this._drawButton(
      ctx, c, 496, 448, 160, 38,
      s.playingHeat ? 'Pause Burner' : 'Heat Beaker',
      s.playingHeat,
      () => {
        if (!s.playingHeat && s.heatQ >= 94) s.heatQ = 6;
        s.playingHeat = !s.playingHeat;
        emitObservation(this, { control: 'processMode', value: 'isothermal-vs-adiabatic', source: 'learner' });
      }
    );
  }

  _drawSteamLatentHeat(ctx, c) {
    const s = this._s;
    const m = s.steamMassKg;
    const waterKJ = Math.round(420 * m);
    const latentKJ = Math.round(2260 * m);
    const totalSteamKJ = waterKJ + latentKJ;
    const ct = s.condensed ? s.condenseT : 0;

    this._drawLabBackdrop(
      ctx, c,
      '100°C Water vs 100°C Steam: Extra Latent Heat',
      'Both thermometers read 100°C — condense the steam to release its hidden +2260 kJ/kg latent heat!'
    );

    // LEFT BEAKER: 100°C Liquid Water
    const lx = 112;
    drawGlassBeaker(ctx, c, lx - 46, BENCH_Y - 144, 92, 122, {
      fillFrac: 0.72,
      liquidCol: '#0ea5e9',
      t: s.t,
      boilIntensity: 0.55,
      steamIntensity: 0.15,
      label: '100°C Water',
    });
    drawThermometer(ctx, c, lx + 62, BENCH_Y - 190, 146, {
      tempC: 100,
      minC: 0,
      maxC: 110,
      tone: c.accent,
      w: 11,
      showPill: false,
    });
    pill(ctx, c, '100°C', lx + 62, BENCH_Y - 208, { bg: c.accent, ink: inkOn(c.accent), size: 11 });

    // MIDDLE CHAMBER: 100°C Steam Vapour
    const rx = 342;
    drawGlassBeaker(ctx, c, rx - 46, BENCH_Y - 144, 92, 122, {
      fillFrac: 0.14 + ct * 0.52,
      liquidCol: '#f97316',
      t: s.t,
      boilIntensity: 0.25 + (1 - ct) * 0.4,
      steamIntensity: Math.max(0.2, 1.0 - ct * 0.65),
      label: ct > 0.5 ? 'Condensed Steam' : '100°C Steam',
    });
    drawThermometer(ctx, c, rx + 62, BENCH_Y - 190, 146, {
      tempC: 100,
      minC: 0,
      maxC: 110,
      tone: c.bad,
      w: 11,
      showPill: false,
    });
    pill(ctx, c, '100°C', rx + 62, BENCH_Y - 208, { bg: c.bad, ink: '#ffffff', size: 11 });

    if (ct > 0.05) {
      pill(ctx, c, `Condensing! +${Math.round(latentKJ * ct)} kJ released`, 236, 94, {
        bg: c.bad,
        ink: '#ffffff',
        size: 12,
      });
    } else {
      pill(ctx, c, 'Same 100°C · Steam holds +2260 kJ/kg latent heat', 236, 94, {
        bg: alpha(c.warning, 0.28),
        ink: c.label,
        size: 11.5,
      });
    }

    // Animated fiery energy orbs flying from condensing steam chamber -> Steam Calorimeter
    if (ct > 0.04) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const u = (s.t * 1.45 + i * 0.17) % 1;
        const px = lerp(rx + 44, 442, u);
        const py = lerp(BENCH_Y - 96, 268, u) - Math.sin(u * Math.PI) * 32;
        const rOrb = 5.5 * (1 - u * 0.28);
        ctx.beginPath();
        ctx.arc(px, py, rOrb + 3, 0, Math.PI * 2);
        ctx.fillStyle = alpha('#fb923c', (1 - u) * 0.35);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, rOrb, 0, Math.PI * 2);
        ctx.fillStyle = alpha('#f97316', (1 - u) * 0.95);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 1.5, py - 1.5, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = alpha('#ffffff', (1 - u) * 0.9);
        ctx.fill();
      }
      ctx.restore();
    }

    // Helper: draw a chunky illustrated ice cube (either intact or melting into a puddle)
    const drawMiniIceCube = (ix, iy, sz, meltFrac, tintCol) => {
      ctx.save();
      // Melt puddle underneath
      if (meltFrac > 0.05) {
        ctx.beginPath();
        ctx.ellipse(ix + sz / 2, iy + sz + 1, sz * (0.45 + 0.35 * meltFrac), 3.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = alpha(tintCol, 0.55);
        ctx.fill();
      }
      const curH = Math.max(4, sz * (1 - 0.65 * meltFrac));
      const curY = iy + (sz - curH);
      rr(ctx, ix, curY, sz, curH, 3.5);
      ctx.fillStyle = mix('#e0f2fe', tintCol, 0.25 * meltFrac);
      ctx.fill();
      ctx.strokeStyle = darken(tintCol, 0.15);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Glossy top-left highlight arc
      if (curH > 6) {
        ctx.strokeStyle = alpha('#ffffff', 0.9);
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ix + 3, curY + 3);
        ctx.lineTo(ix + sz - 4, curY + 3);
        ctx.stroke();
      }
      ctx.restore();
    };

    // RIGHT PANEL: Physical Ice-Melt Calorimeter Comparison (x=438..668, w=230, h=322)
    const cx = 438, cy = 66, cw = 230, ch = 322;
    rr(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = alpha(c.bgSurface, 0.98);
    ctx.fill();
    ctx.strokeStyle = ct > 0.2 ? c.bad : c.stroke;
    ctx.lineWidth = ct > 0.2 ? 2.5 : 2;
    ctx.stroke();

    // Header banner inside calorimeter panel
    rr(ctx, cx + 8, cy + 8, cw - 16, 46, 11);
    ctx.fillStyle = ct > 0.2 ? alpha(c.bad, 0.14) : alpha(c.warning, 0.16);
    ctx.fill();
    ctx.font = font(11.5, 900);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`Ice-Melt Calorimeter (${m.toFixed(1)} kg)`, cx + cw / 2, cy + 13);
    pill(ctx, c, '6.4× MORE HEAT', cx + cw / 2, cy + 40, {
      bg: ct > 0.2 ? c.bad : '#ea580c',
      ink: '#ffffff',
      size: 10.5,
    });

    // --- TIER 1: 100°C Water Calorimeter Tray (cool sky-blue) ---
    const t1Y = cy + 64, t1H = 98;
    rr(ctx, cx + 10, t1Y, cw - 20, t1H, 12);
    ctx.fillStyle = alpha('#38bdf8', 0.11);
    ctx.fill();
    ctx.strokeStyle = alpha('#0284c7', 0.45);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = font(11, 900);
    ctx.fillStyle = '#0369a1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('100°C Water', cx + 20, t1Y + 8);
    ctx.textAlign = 'right';
    ctx.fillText(`${waterKJ} kJ`, cx + cw - 20, t1Y + 8);

    // Mini heat plate + 1 melting ice cube
    rr(ctx, cx + 20, t1Y + 54, cw - 40, 8, 4);
    ctx.fillStyle = '#7dd3fc';
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawMiniIceCube(cx + 28, t1Y + 34, 18, 0.35 + ct * 0.25, '#38bdf8');

    ctx.font = font(10, 700);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Melts ~1 unit of ice', cx + 56, t1Y + 42);

    // Proportional energy pill bar (1 unit out of 6.4)
    const barX = cx + 20, barW = cw - 40, barH = 16;
    rr(ctx, barX, t1Y + 72, barW, barH, 8);
    ctx.fillStyle = alpha(c.stroke, 0.2);
    ctx.fill();
    const wBarW = Math.max(24, barW * (waterKJ / totalSteamKJ));
    rr(ctx, barX, t1Y + 72, wBarW, barH, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = font(9.5, 800);
    ctx.fillStyle = '#0369a1';
    ctx.textAlign = 'left';
    ctx.fillText('Cooling only', barX + wBarW + 7, t1Y + 80);

    // --- TIER 2: 100°C Steam Calorimeter Tray (fiery amber-coral) ---
    const t2Y = cy + 172, t2H = 140;
    rr(ctx, cx + 10, t2Y, cw - 20, t2H, 12);
    ctx.fillStyle = ct > 0.2 ? alpha('#f97316', 0.16) : alpha('#fb923c', 0.11);
    ctx.fill();
    ctx.strokeStyle = ct > 0.2 ? '#ea580c' : alpha('#ea580c', 0.55);
    ctx.lineWidth = ct > 0.2 ? 2.2 : 1.6;
    ctx.stroke();

    ctx.font = font(11, 900);
    ctx.fillStyle = '#c2410c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('100°C Steam', cx + 20, t2Y + 8);
    ctx.textAlign = 'right';
    ctx.fillText(`${totalSteamKJ} kJ`, cx + cw - 20, t2Y + 8);

    // Rising heat-shimmer waves above hot plate when condensed
    if (ct > 0.08) {
      ctx.save();
      ctx.strokeStyle = alpha('#ef4444', 0.45 * ct);
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const hx = cx + 32 + i * 40;
        const hy = t2Y + 46;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(hx + Math.sin(s.t * 6 + i) * 4, hy - 10, hx, hy - 18);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Glowing hot plate + 6 melting ice cubes (1 blue cooling + 5 fiery latent!)
    rr(ctx, cx + 20, t2Y + 56, cw - 40, 8, 4);
    ctx.fillStyle = ct > 0.2 ? '#ef4444' : '#fb923c';
    ctx.fill();
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const meltAmt = 0.25 + ct * 0.65;
    drawMiniIceCube(cx + 24, t2Y + 36, 18, 0.35 + ct * 0.3, '#38bdf8');
    for (let k = 0; k < 5; k++) {
      drawMiniIceCube(cx + 50 + k * 28, t2Y + 36, 18, meltAmt, '#f97316');
    }

    ctx.font = font(10, 800);
    ctx.fillStyle = '#9a3412';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Melts 6.4× as much ice!', cx + cw / 2, t2Y + 69);

    // Full-width stacked energy gauge: [blue cooling] + [huge orange latent heat]
    const gY = t2Y + 88, gH = 22;
    rr(ctx, barX, gY, barW, gH, 9);
    ctx.fillStyle = alpha(c.stroke, 0.2);
    ctx.fill();

    // Blue cooling slice
    rr(ctx, barX, gY, wBarW, gH, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Orange latent heat slice (animates outward on Condense)
    const latFrac = (latentKJ / totalSteamKJ) * (0.45 + 0.55 * Math.max(ct, 0.72));
    const latBarW = Math.max(40, (barW - wBarW) * (latFrac / (latentKJ / totalSteamKJ)));
    rr(ctx, barX + wBarW - 2, gY, latBarW + 2, gH, 9);
    ctx.fillStyle = ct > 0.2 ? '#f97316' : '#fb923c';
    ctx.fill();
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Flat glossy highlight stripe on orange bar
    ctx.strokeStyle = alpha('#ffffff', 0.55);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(barX + wBarW + 6, gY + 5);
    ctx.lineTo(barX + wBarW + latBarW - 8, gY + 5);
    ctx.stroke();

    ctx.font = font(10, 900);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${latentKJ} kJ latent`, barX + wBarW + latBarW / 2, gY + gH / 2 + 1);

    // Crisp breakdown caption
    ctx.font = font(9.5, 700);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${waterKJ} kJ cooling + ${latentKJ} kJ condensing`, cx + cw / 2, t2Y + 117);

    // Dedicated bottom control tray (below bench, y=444..496)
    this._drawSlider(ctx, c, 'steamMass', 28, 466, 320, (m - 0.5) / 1.0, 'Sample Mass (scales total kJ)', `${m.toFixed(1)} kg`);
    this._drawButton(
      ctx, c, 376, 448, 280, 38,
      s.condensed ? 'Reset Steam Chamber' : 'Condense Steam onto Cold Plate',
      s.condensed,
      () => {
        s.condensed = !s.condensed;
        s.condenseT = s.condensed ? 0.01 : 0;
        if (s.condensed) this._triggerCelebration(rx, BENCH_Y - 120);
        emitObservation(this, { control: 'processMode', value: s.condensed ? 'isothermal-vs-adiabatic' : 'equilibrium', source: 'learner' });
      }
    );
  }

  _drawEvaporationSurface(ctx, c) {
    const s = this._s;
    const rate = (s.wideSaucer ? 2.4 : 1.0) * (s.breezeOn ? 1.8 : 1.0);
    const coolDrop = Math.round(rate * 3.2);

    this._drawLabBackdrop(
      ctx, c,
      'Evaporation & Surface Cooling Lab',
      'Fastest surface molecules escape — wider surface area and breeze speed up evaporation & cooling!'
    );

    if (s.breezeOn) {
      ctx.save();
      ctx.strokeStyle = alpha('#0ea5e9', 0.5);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const wy = 112 + i * 44;
        const wx = ((s.t * 170 + i * 190) % (W + 140)) - 120;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 86, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawGlassBeaker(ctx, c, 94, BENCH_Y - 166, 72, 144, {
      fillFrac: 0.78,
      liquidCol: '#38bdf8',
      t: s.t,
      steamIntensity: 0.25,
      label: 'Narrow Glass',
    });

    const wide = s.wideSaucer;
    drawGlassBeaker(ctx, c, wide ? 268 : 344, wide ? BENCH_Y - 84 : BENCH_Y - 166, wide ? 228 : 72, wide ? 62 : 144, {
      fillFrac: wide ? 0.64 : 0.78,
      liquidCol: '#0ea5e9',
      t: s.t,
      steamIntensity: clamp01(0.32 * rate),
      label: wide ? 'Wide Shallow Saucer' : 'Identical Narrow Glass',
    });

    drawThermometer(ctx, c, 560, BENCH_Y - 196, 156, {
      tempC: 30 - coolDrop,
      minC: 10,
      maxC: 45,
      tone: c.accent,
      w: 13,
      showPill: true,
      pillSide: 'right',
    });

    pill(ctx, c, `Evaporation Rate: ${rate.toFixed(1)}× · Remaining water cools by −${coolDrop}°C`, W / 2, 86, {
      bg: rate > 2 ? c.good : alpha(c.accent, 0.22),
      ink: rate > 2 ? inkOn(c.good) : c.label,
      size: 12.5,
    });

    // Dedicated bottom control tray (below bench, y=448)
    this._drawButton(
      ctx, c, 64, 448, 250, 38,
      s.wideSaucer ? 'Wide Saucer Active' : 'Pour into Wide Saucer',
      s.wideSaucer,
      () => {
        s.wideSaucer = !s.wideSaucer;
        if (s.wideSaucer) this._triggerCelebration(380, 290);
        emitObservation(this, { control: 'processMode', value: s.wideSaucer ? 'isothermal-vs-adiabatic' : 'equilibrium', source: 'learner' });
      }
    );
    this._drawButton(
      ctx, c, 366, 448, 250, 38,
      s.breezeOn ? 'Fan Breeze ON' : 'Turn On Fan Breeze',
      s.breezeOn,
      () => {
        s.breezeOn = !s.breezeOn;
        if (s.breezeOn) this._triggerCelebration(380, 200);
        emitObservation(this, { control: 'processMode', value: 'isothermal-vs-adiabatic', source: 'learner' });
      }
    );
  }
}

export default FluidThermoBench;
