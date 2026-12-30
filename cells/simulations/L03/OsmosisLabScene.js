// OsmosisLabScene - compact companion simulation for cells L03 Socratic episode (Crossing the Membrane).
// Two-chamber glass tank divided by a selectively permeable membrane: small water dots cross pores both ways;
// larger solute hexagons cannot pass. Modes: Start equal (unspoiled initial state), Run osmosis, At balance, Swap solute.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { COLOR_TOKEN_MAP, mix, alpha, lighten, darken, pill, font, inkOn, mulberry32 } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';

const W = 680;
const H = 330;
const TANK = { x0: 54, x1: 626, top: 60, floor: 258 };
const MID = (TANK.x0 + TANK.x1) / 2;
const WATER_COUNT = 120;
const BASE_RATE = 36;
const KK = 2.6;
const STAGES = ['Start equal', 'Run osmosis', 'At balance', 'Swap solute'];

const crossRate = (w, s) => BASE_RATE * (w / (w + KK * s));
const eqRight = (sL, sR) => Math.round(WATER_COUNT * (sR / (sL + sR)));

export class OsmosisLabScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = true;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static CONTROLS_IN_SIGHT = true;
  static CONTROLS = [
    {
      id: 'stage',
      type: 'segmented',
      label: 'Tank mode',
      options: STAGES,
      value: 'Start equal',
    },
  ];
  static ARIA_LABEL = 'A glass tank divided by a selectively permeable membrane with water particles and larger solute hexagons. Water crosses both ways through tiny pores while solute stays on its own side.';

  static EPISODE_STATES = {
    setup: {
      params: { stage: 'Start equal' },
      interactiveControls: [],
      ariaLabel: 'Initial tank before opening the membrane: equal water levels, 4 solute on the left and 12 solute on the right.',
    },
    'observe-run': {
      params: { stage: 'Start equal' },
      interactiveControls: ['stage'],
      ariaLabel: 'Interactive osmosis tank starting at equal levels. Select Run osmosis or tap the tank to watch water cross.',
      observations: {
        stage: {
          'Start equal': 'Reset to equal levels with 4 solute on the left and 12 on the right.',
          'Run osmosis': 'Water crosses both ways with net flow to the right; right level rises while solute stays 4 left and 12 right.',
          'At balance': 'Levels stay steady with the right side higher while water still crosses equally both ways.',
          'Swap solute': 'With 12 solute on the left and 4 on the right, net water flows left and the left side rises.',
        },
      },
    },
    'coach-run': {
      params: { stage: 'Run osmosis' },
      interactiveControls: ['stage'],
      ariaLabel: 'Tank running osmosis: more water crosses from left to right, right level rises, solute stays 4 left and 12 right.',
      observations: {
        stage: {
          'Start equal': 'Reset to equal levels.',
          'Run osmosis': 'More water crosses left to right; solute stays 4 left and 12 right.',
          'At balance': 'Right side stays higher while water keeps crossing equally both ways.',
          'Swap solute': 'With more solute on the left, net water moves left and the left side rises.',
        },
      },
    },
    'observe-balance': {
      params: { stage: 'At balance' },
      interactiveControls: ['stage'],
      ariaLabel: 'Tank at dynamic balance: levels no longer change, right side is higher, and water crosses equally in both directions.',
      observations: {
        stage: {
          'Start equal': 'Reset to equal levels.',
          'Run osmosis': 'Net water flows from left to right.',
          'At balance': 'Water crosses equally both ways with zero net level change.',
          'Swap solute': 'With 12 solute on the left and 4 on the right, net water flows left.',
        },
      },
    },
    'coach-swap': {
      params: { stage: 'Swap solute' },
      interactiveControls: ['stage'],
      ariaLabel: 'Tank with solute swapped: 12 solute on the left and 4 on the right, so net water flows left and the left side rises.',
      observations: {
        stage: {
          'Start equal': 'Reset to equal levels.',
          'Run osmosis': 'More solute on the right draws net water to the right.',
          'At balance': 'Dynamic balance with equal crossings both ways.',
          'Swap solute': 'More solute on the left draws net water to the left.',
        },
      },
    },
    'summary-all': {
      params: { stage: 'At balance' },
      interactiveControls: [],
      ariaLabel: 'Summary view at dynamic balance: right side is higher, solute counts remain 4 left and 12 right, and water crosses equally both ways.',
    },
  };

  getControlValue(id) {
    if (id === 'stage') return this._stage;
    return undefined;
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'stage') {
      const next = STAGES.includes(String(v)) ? String(v) : 'Start equal';
      this._setStage(next);
      if (!this._applyingEpisodeState) this.recordObservation('stage', next);
    }
  }

  enter() {
    this._r = mulberry32(19);
    this._stage = 'Start equal';
    this._initParticles('Start equal');
    this._bindPointer();
  }

  _bindPointer() {
    if (this._boundClick || !this.canvas) return;
    this._boundClick = (ev) => {
      if (!this._guard('stage')) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * H;
      if (x < TANK.x0 || x > TANK.x1 || y < TANK.top - 10 || y > TANK.floor + 10) return;
      const idx = STAGES.indexOf(this._stage);
      const next = STAGES[(idx + 1) % STAGES.length];
      this._setStage(next);
      this.recordObservation('stage', next);
    };
    this.canvas.addEventListener('click', this._boundClick);
  }

  destroy() {
    if (this._boundClick && this.canvas) {
      this.canvas.removeEventListener('click', this._boundClick);
      this._boundClick = null;
    }
    super.destroy();
  }

  _countsFor(stage) {
    return stage === 'Swap solute' ? [12, 4] : [4, 12];
  }

  _initParticles(stage) {
    this._stage = stage;
    const [sL, sR] = this._countsFor(stage);
    this._sL = sL;
    this._sR = sR;
    const r = mulberry32(stage === 'Swap solute' ? 41 : 17);
    this._r = r;

    if (stage === 'Start equal') {
      this._nR = WATER_COUNT / 2;
      this._flow = [0, 0];
    } else if (stage === 'At balance') {
      this._nR = eqRight(sL, sR);
      this._flow = [12, 12];
    } else if (stage === 'Run osmosis') {
      this._nR = reducedMotion() ? eqRight(sL, sR) : 64;
      this._flow = [18, 9];
    } else {
      this._nR = reducedMotion() ? eqRight(sL, sR) : 56;
      this._flow = [9, 18];
    }

    this._acc = [0, 0];
    this._hold = 0;
    this._cnt = [0, 0];

    this._water = [];
    for (let i = 0; i < WATER_COUNT; i++) {
      this._water.push({
        side: i < this._nR ? 1 : 0,
        u: 0.06 + r() * 0.88,
        v: 0.08 + r() * 0.84,
        a: r() * Math.PI * 2,
        flash: 0,
      });
    }
    this._solute = [];
    for (let i = 0; i < sL; i++) {
      this._solute.push({ side: 0, u: 0.14 + r() * 0.72, v: 0.16 + r() * 0.68, a: r() * Math.PI * 2 });
    }
    for (let i = 0; i < sR; i++) {
      this._solute.push({ side: 1, u: 0.14 + r() * 0.72, v: 0.16 + r() * 0.68, a: r() * Math.PI * 2 });
    }
  }

  _setStage(stage) {
    this._initParticles(stage);
  }

  _levelY(side) {
    const n = side ? this._nR : WATER_COUNT - this._nR;
    const frac = Math.min(0.92, Math.max(0.22, n / 96));
    return TANK.floor - frac * (TANK.floor - TANK.top - 10);
  }

  _pos(p, padX = 14) {
    const x0 = p.side ? MID + padX : TANK.x0 + padX;
    const x1 = p.side ? TANK.x1 - padX : MID - padX;
    const y0 = this._levelY(p.side) + 10;
    const y1 = TANK.floor - 10;
    return [x0 + p.u * Math.max(10, x1 - x0), y0 + p.v * Math.max(8, y1 - y0)];
  }

  _cross(fromSide) {
    const pool = this._water.filter((w) => w.side === fromSide);
    if (!pool.length) return;
    const w = pool[Math.floor(this._r() * pool.length)];
    w.side = 1 - fromSide;
    w.flash = 0.45;
    w.u = fromSide ? 0.96 : 0.04;
    this._nR += fromSide ? -1 : 1;
    this._cnt[fromSide] += 1;
  }

  update(dt) {
    const d = Math.min(0.05, dt || 0.016);
    const active = this._stage !== 'Start equal';
    if (active) {
      const nR = this._nR;
      const nL = WATER_COUNT - nR;
      const targetR = eqRight(this._sL, this._sR);
      if (this._stage === 'At balance') {
        // Keep steady at dynamic equilibrium with equal crossings both ways
        const rEq = 12;
        this._acc[0] += rEq * d;
        this._acc[1] += rEq * d;
        while (this._acc[0] >= 1 && this._acc[1] >= 1) {
          this._acc[0] -= 1;
          this._acc[1] -= 1;
          this._cross(0);
          this._cross(1);
        }
        this._nR = targetR;
        this._flow = [12, 12];
      } else {
        const rl = crossRate(nL, this._sL);
        const rr = crossRate(nR, this._sR);
        this._acc[0] += rl * d;
        this._acc[1] += rr * d;
        while (this._acc[0] >= 1) {
          this._acc[0] -= 1;
          this._cross(0);
        }
        while (this._acc[1] >= 1) {
          this._acc[1] -= 1;
          this._cross(1);
        }
        this._hold += d;
        if (this._hold >= 0.85) {
          this._flow = [Math.max(4, Math.round(this._cnt[0] / this._hold)), Math.max(4, Math.round(this._cnt[1] / this._hold))];
          this._cnt = [0, 0];
          this._hold = 0;
        }
      }
    }

    const drift = (p, sp) => {
      p.a += (this._r() - 0.5) * 1.4;
      p.u += Math.cos(p.a) * sp * d;
      p.v += Math.sin(p.a) * sp * d;
      if (p.u < 0.03) { p.u = 0.03; p.a = Math.PI - p.a; }
      if (p.u > 0.97) { p.u = 0.97; p.a = Math.PI - p.a; }
      if (p.v < 0.04) { p.v = 0.04; p.a = -p.a; }
      if (p.v > 0.96) { p.v = 0.96; p.a = -p.a; }
      if (p.flash > 0) p.flash = Math.max(0, p.flash - d);
    };
    const waterSp = active ? 0.38 : 0.16;
    for (const w of this._water) drift(w, waterSp);
    for (const s of this._solute) drift(s, 0.1);
  }

  busy() {
    return false;
  }

  draw(ctx, c) {
    // Backdrop wall and lab bench
    const wall = ctx.createLinearGradient(0, 0, 0, 275);
    wall.addColorStop(0, mix(c.s5, c.bgSurface, 0.88));
    wall.addColorStop(1, mix(c.s5, c.bgSurface, 0.74));
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, H);

    const bench = ctx.createLinearGradient(0, 260, 0, H);
    bench.addColorStop(0, mix(c.s8, c.bgSurface, 0.45));
    bench.addColorStop(1, mix(c.s8, c.bgSurface, 0.25));
    ctx.fillStyle = bench;
    ctx.fillRect(0, 260, W, H - 260);

    // Subtle tank shadow on bench
    ctx.fillStyle = alpha(c.label, 0.14);
    ctx.beginPath();
    ctx.ellipse(W / 2, 263, 294, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Liquid volumes
    for (const side of [0, 1]) {
      const x0 = side ? MID + 2 : TANK.x0 + 2;
      const x1 = side ? TANK.x1 - 2 : MID - 2;
      const y = this._levelY(side);
      const g = ctx.createLinearGradient(0, y, 0, TANK.floor);
      g.addColorStop(0, alpha(mix(c.s7, c.bgSurface, 0.35), 0.78));
      g.addColorStop(1, alpha(mix(c.s1, c.label, 0.28), 0.84));
      ctx.fillStyle = g;
      ctx.fillRect(x0, y, x1 - x0, TANK.floor - y);

      ctx.strokeStyle = lighten(c.s7, 0.45);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0 + 2, y);
      ctx.lineTo(x1 - 2, y);
      ctx.stroke();
    }

    // Water dots
    for (const w of this._water) {
      const [x, y] = this._pos(w, 10);
      const r = w.flash > 0 ? 5.6 : 3.8;
      ctx.fillStyle = w.flash > 0 ? c.accent : c.s1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = alpha(lighten(c.s1, 0.72), 0.9);
      ctx.beginPath();
      ctx.arc(x - 1.2, y - 1.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Larger solute hexagons (too big for membrane pores)
    for (const s of this._solute) {
      const [x, y] = this._pos(s, 24);
      const r = 9.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, r);
      g.addColorStop(0, lighten(c.s2, 0.55));
      g.addColorStop(1, c.s2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = darken(c.s2, 0.38);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Membrane: two rows of lipid heads with narrow water pores
    for (let y = TANK.top + 4; y <= TANK.floor - 4; y += 11) {
      const isPore = y % 33 < 11;
      for (const dx of [-4.5, 4.5]) {
        ctx.fillStyle = isPore ? alpha(c.s7, 0.22) : c.s7;
        ctx.beginPath();
        ctx.arc(MID + dx, y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glass tank walls
    ctx.strokeStyle = mix(c.s5, c.label, 0.55);
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(TANK.x0, TANK.top - 8);
    ctx.lineTo(TANK.x0, TANK.floor + 2);
    ctx.lineTo(TANK.x1, TANK.floor + 2);
    ctx.lineTo(TANK.x1, TANK.top - 8);
    ctx.stroke();

    // Subtle glass reflection
    ctx.strokeStyle = alpha(lighten(c.s7, 0.8), 0.45);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(TANK.x0 + 9, TANK.top + 2);
    ctx.lineTo(TANK.x0 + 9, TANK.floor - 14);
    ctx.stroke();

    // Top solute count pills (always shown, non-spoiling)
    pill(ctx, c, `Left: ${this._sL} solute`, 188, 28, { size: 16, bg: c.bgSurface, display: true });
    pill(ctx, c, `Right: ${this._sR} solute`, 492, 28, { size: 16, bg: c.bgSurface, display: true });

    // Legend tags in top center
    ctx.save();
    ctx.font = font(c, 600, 15, false);
    ctx.fillStyle = inkOn(c, c.bgSurface);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Membrane', MID, 28);
    ctx.restore();

    // Bottom status bar (zero spoilers when Start equal!)
    if (this._stage === 'Start equal') {
      const cue = this._guard('stage')
        ? 'Tap the tank or select Run osmosis below'
        : 'Equal water levels at start (model counts)';
      pill(ctx, c, cue, W / 2, 296, { size: 15, bg: c.bgSurface, display: true });
    } else {
      const [fl, fr] = this._flow;
      const targetR = eqRight(this._sL, this._sR);
      const eq = this._stage === 'At balance' || Math.abs(this._nR - targetR) <= 1;
      const netText = eq
        ? 'Net flow: 0 (still crossing)'
        : this._nR < targetR
          ? 'Net flow: Left to Right'
          : 'Net flow: Right to Left';
      pill(ctx, c, `Crossing: ${fl} right, ${fr} left / sec`, 204, 296, { size: 15, bg: c.bgSurface });
      pill(ctx, c, netText, 514, 296, { size: 15, bg: c.accent, display: true });
    }
  }
}
