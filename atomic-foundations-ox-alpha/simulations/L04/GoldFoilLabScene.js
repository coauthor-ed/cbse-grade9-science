/**
 * GoldFoilLabScene - compact interactive companion simulation for L04 Socratic episode
 * "The Gold Foil Experiment: An Atom Is Mostly Empty" (`socratic-episode@1`).
 *
 * Compact 680x336 landscape canvas (H/W = 0.494) adopting sibling GoldFoilScene's live
 * flying alpha-particle volley, decaying ZnS screen flashes, and real-time drag-to-aim
 * inside-one-atom Coulomb scattering physics.
 *
 * Stages (0..7):
 *   0 setup          unlit chamber ready before firing; zero result spoilers
 *   1 observe-foil   interactive gold-foil chamber ('Real Foil' | 'Solid Balls' | 'Spread Charge' | 'Big Core')
 *   2 compare-locked locked 3-panel comparison: Solid Balls vs Spread Charge vs Real Foil
 *   3 coach-solid    interactive lab starting on Solid Balls; switch to Real Foil to compare
 *   4 coach-spread   inside-one-atom side-by-side (Spread Charge vs Tiny Nucleus) with live drag-to-aim physics
 *   5 coach-big-core interactive lab starting on Big Core; switch to Real Foil to compare
 *   6 transfer-thick unspoiled thicker-foil transfer setup (24,000 alpha particles)
 *   7 summary        settled nuclear-atom summary with live straight-through & rebound alpha motion
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  alpha, chipRow, clamp, clamp01, darken, drawVignette, font, inkOn, lerp, lighten, luma, mix, mulberry32, pill, rr,
} from 'simulations/base/kit/SimLook.js';
import { hash2, reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  drawBall, drawDepthField, drawElectron, drawFocus, drawNucleus, drawShell,
} from 'simulations/base/kit/SimAtom.js';

const TAU = Math.PI * 2;
const SPEED = 370;       // chamber alpha flight speed (px/s)
const FIRE_DT = 0.017;   // interval between particles in a 100-shot volley (~1.7s spawn + ~0.55s flight)
const FLASH_LIFE = 0.8;  // decaying ZnS flash duration (s)
const COMPARE_RUN_S = 1.1;

const STAGE_SETUP = 0;
const STAGE_OBSERVE = 1;
const STAGE_COMPARE = 2;
const STAGE_COACH_SOLID = 3;
const STAGE_COACH_SPREAD = 4;
const STAGE_COACH_BIG_CORE = 5;
const STAGE_TRANSFER = 6;
const STAGE_SUMMARY = 7;

const ONE = (idx) => [{ idx, dwellMs: null }];
const ALL_STAGES = [
  ONE(STAGE_SETUP),
  ONE(STAGE_OBSERVE),
  ONE(STAGE_COMPARE),
  ONE(STAGE_COACH_SOLID),
  ONE(STAGE_COACH_SPREAD),
  ONE(STAGE_COACH_BIG_CORE),
  ONE(STAGE_TRANSFER),
  ONE(STAGE_SUMMARY),
];

// Chamber geometry inside 680x336
const CH = {
  cx: 340,
  cy: 162,
  r: 118,
  srcX: 134,
  foilX: 340,
  beam: 32,
};

// Replay pill rect in chamber stages
const REPLAY_BTN = { x: 564, y: 274, w: 102, h: 32 };

// Inside-one-atom geometry (two side-by-side panels in 680x336)
const ATOM_CY = 166;
const ATOM_R = 82;
const ATOM_PANELS = [
  { cx: 184, spread: true, title: 'Spread Charge (Thomson)' },
  { cx: 500, spread: false, title: 'Tiny Nucleus (Rutherford)' },
];
const ATOM_START_DX = ATOM_R + 52;
const ATOM_V = 260;
const ATOM_CLOSEST = 18;
const ATOM_KQ = (ATOM_V * ATOM_V * ATOM_CLOSEST) / 2;
const ATOM_AIM_MAX = 72;
const MAX_TRACES = 4;

// Model scattering profiles (100 simulated alpha hits per volley; real rate 1 in 8000 exaggerated for visibility)
const MODEL_PROFILES = {
  'Real Foil': {
    title: 'Real gold foil',
    pass: 92,
    wide: 6,
    back: 2,
    seed: 101,
  },
  'Solid Balls': {
    title: 'If atoms were solid balls',
    pass: 4,
    wide: 16,
    back: 80,
    seed: 202,
  },
  'Spread Charge': {
    title: "Thomson's spread charge",
    pass: 100,
    wide: 0,
    back: 0,
    seed: 303,
  },
  'Big Core': {
    title: 'If the core filled half the atom',
    pass: 48,
    wide: 12,
    back: 40,
    seed: 404,
  },
};

// Aim offsets (px above atom centre) for the inside-one-atom coaching lab
const AIM_OFFSETS = {
  'Far Edge': 60,
  'Near Core': 24,
  'Head-On': 4,
};

function aimLabelForPx(px) {
  if (px <= 14) return 'Head-On';
  if (px <= 42) return 'Near Core';
  return 'Far Edge';
}

function buildHits(profile) {
  const rng = mulberry32(profile.seed);
  const hits = [];
  for (let i = 0; i < profile.pass; i++) {
    hits.push({ a: (rng() - 0.5) * 0.30, kind: 'pass', fy: (rng() * 2 - 1) * CH.beam });
  }
  for (let i = 0; i < profile.wide; i++) {
    const sign = rng() < 0.5 ? 1 : -1;
    hits.push({ a: sign * (0.55 + rng() * 1.15), kind: 'wide', fy: (rng() * 2 - 1) * CH.beam });
  }
  for (let i = 0; i < profile.back; i++) {
    const sign = rng() < 0.5 ? 1 : -1;
    hits.push({ a: sign * (2.2 + rng() * 0.65), kind: 'back', fy: (rng() * 2 - 1) * CH.beam });
  }
  // Deterministic Fisher-Yates shuffle so rebounds/wide deflections occur naturally across the volley
  for (let i = hits.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = hits[i];
    hits[i] = hits[j];
    hits[j] = tmp;
  }
  return hits;
}

const PRECOMPUTED_HITS = Object.fromEntries(
  Object.entries(MODEL_PROFILES).map(([k, v]) => [k, buildHits(v)]),
);

function traceAtomPath(cx, cy, R, aimY, spread) {
  const startX = cx - R - 46;
  const xMax = cx + R + 44;
  const yMin = cy - R - 34;
  const yMax = cy + R + 34;
  let x = startX;
  let y = cy - aimY;
  let vx = ATOM_V;
  let vy = 0;
  const pts = [[x, y]];
  for (let step = 0; step < 900; step++) {
    const dt = 0.002;
    const dx = x - cx;
    const dy = y - cy;
    const r = Math.max(4, Math.hypot(dx, dy));
    const f = spread && r < R ? (ATOM_KQ * r) / (R * R * R) : ATOM_KQ / (r * r);
    vx += ((f * dx) / r) * dt;
    vy += ((f * dy) / r) * dt;
    x += vx * dt;
    y += vy * dt;
    if (step % 4 === 0) pts.push([x, y]);
    if (x < startX - 10 || x > xMax || y < yMin || y > yMax) break;
  }
  return { pts, bounced: vx < 0 };
}

export class GoldFoilLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 336;
  static CONTINUOUS = false;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = ALL_STAGES;
  static BEAT_MAPS = { 8: ALL_STAGES };
  static ARIA_LABEL =
    'Interactive gold foil scattering lab comparing real gold foil, solid Dalton balls, spread-out Thomson charge, and a large core, plus an inside-one-atom drag-to-aim physics comparison.';

  static CONTROLS = [
    {
      id: 'model',
      type: 'segmented',
      label: 'Test',
      value: 'Spread Charge',
      options: ['Real Foil', 'Solid Balls', 'Spread Charge', 'Big Core'],
    },
    {
      id: 'aim',
      type: 'segmented',
      label: 'Aim shot',
      value: 'Far Edge',
      options: ['Far Edge', 'Near Core', 'Head-On'],
    },
  ];

  static EPISODE_STATES = {
    setup: {
      beat: STAGE_SETUP, count: 8,
      params: { model: 'Spread Charge', aim: 'Far Edge' },
      interactiveControls: [],
      ariaLabel: 'Gold foil apparatus ready to fire: lead alpha source on the left, thin gold foil in the middle, and an unlit detector screen ring.',
    },
    'observe-foil': {
      beat: STAGE_OBSERVE, count: 8,
      params: { model: 'Spread Charge', aim: 'Far Edge' },
      interactiveControls: ['model'],
      observations: {
        model: {
          'Real Foil': 'Fired at the real gold foil: 92 straight through, 6 wide aside, and 2 bounced sharply back.',
          'Solid Balls': 'Tested solid-ball atoms: 80 bounced back and the screen behind the foil stayed almost dark.',
          'Spread Charge': 'Tested Thomson spread charge: all 100 passed straight through with zero rebounds.',
          'Big Core': 'Tested a large half-atom core: 40 bounced back and only 48 passed straight through.',
        },
      },
      ariaLabel: 'Interactive gold foil chamber. Choose Real Foil, Solid Balls, Spread Charge, or Big Core to compare live alpha particle flashes on the detector screen.',
    },
    'compare-locked': {
      beat: STAGE_COMPARE, count: 8,
      params: { model: 'Real Foil', aim: 'Far Edge' },
      interactiveControls: [],
      ariaLabel: 'Side-by-side comparison of detector screen results for Solid Balls, Spread Charge, and Real Gold Foil.',
    },
    'coach-solid': {
      beat: STAGE_COACH_SOLID, count: 8,
      params: { model: 'Solid Balls', aim: 'Far Edge' },
      interactiveControls: ['model'],
      observations: {
        model: {
          'Real Foil': 'Switched to Real Foil: 92 alpha particles sailed straight through, proving atoms are not solid balls.',
          'Solid Balls': 'Viewing solid-ball atoms: almost every particle is blocked or bounced back.',
          'Spread Charge': 'Viewing spread-out charge: every particle passes straight through with zero rebounds.',
          'Big Core': 'Viewing a large half-atom core: nearly half bounce back.',
        },
      },
      ariaLabel: 'Coaching lab comparing Solid Balls against Real Foil. Switch to Real Foil to see most alpha particles pass straight through.',
    },
    'coach-spread': {
      beat: STAGE_COACH_SPREAD, count: 8,
      params: { model: 'Real Foil', aim: 'Far Edge' },
      interactiveControls: ['aim'],
      observations: {
        aim: {
          'Far Edge': 'Aimed near the outer edge: passes straight through in both models.',
          'Near Core': 'Aimed near the centre: turns noticeably past the tiny nucleus, barely nudged by spread charge.',
          'Head-On': 'Aimed head-on at the centre: passes straight through spread charge, but thrown straight back by the tiny nucleus.',
        },
      },
      ariaLabel: 'Inside-one-atom coaching lab comparing Spread Charge on the left against Tiny Nucleus on the right. Drag to aim or choose Head-On.',
    },
    'coach-big-core': {
      beat: STAGE_COACH_BIG_CORE, count: 8,
      params: { model: 'Big Core', aim: 'Far Edge' },
      interactiveControls: ['model'],
      observations: {
        model: {
          'Real Foil': 'Switched to Real Foil: only a tiny fraction bounce back, proving the nucleus is much smaller than the atom.',
          'Big Core': 'Viewing a large core: about half the alpha particles bounce back.',
          'Solid Balls': 'Viewing solid balls: almost all particles bounce back.',
          'Spread Charge': 'Viewing spread charge: zero particles bounce back.',
        },
      },
      ariaLabel: 'Coaching lab comparing a large half-atom core against the real gold foil. Switch to Real Foil to see how rare rebounds are.',
    },
    'transfer-thick': {
      beat: STAGE_TRANSFER, count: 8,
      params: { model: 'Real Foil', aim: 'Far Edge' },
      interactiveControls: [],
      ariaLabel: 'Transfer setup: 24,000 alpha particles aimed at the same thin gold foil where about 1 in 8,000 bounces sharply back.',
    },
    summary: {
      beat: STAGE_SUMMARY, count: 8,
      params: { model: 'Real Foil', aim: 'Head-On' },
      interactiveControls: [],
      ariaLabel: 'Summary of Rutherford nuclear atom: almost all empty space with a tiny dense positive nucleus at the centre.',
    },
  };

  constructor(container, config) {
    super(container, config);
    this._model = 'Spread Charge';
    this._aim = 'Far Edge';
    this._aimPx = AIM_OFFSETS['Far Edge'];
    this._compareT = COMPARE_RUN_S;
    this._summaryT = 0;
    this._dragging = false;
    this._foundRebound = false;
    this._resetVolley();
    this._resetAtomLab();
  }

  _isChamberActive(stage = this.stage) {
    return stage === STAGE_OBSERVE || stage === STAGE_COACH_SOLID || stage === STAGE_COACH_BIG_CORE;
  }

  _resetVolley() {
    this._queue = [];
    this._qIdx = 0;
    this._ps = [];
    this._hits = [];
    this._n = { pass: 0, wide: 0, back: 0 };
    this._fireT = 0;
    this._lastFlashT = -10;
  }

  _startVolley(modelName = this._model) {
    this._resetVolley();
    this._queue = PRECOMPUTED_HITS[modelName] || PRECOMPUTED_HITS['Spread Charge'];
    if (reducedMotion()) {
      for (const h of this._queue) {
        this._n[h.kind]++;
        this._hits.push({ a: h.a, kind: h.kind, t: -10 });
      }
      this._qIdx = this._queue.length;
      return;
    }
    // Spawn an immediate starter burst of 4 particles so the first frame already shows motion
    for (let i = 0; i < 4 && this._qIdx < this._queue.length; i++) {
      this._spawnParticle(i * 0.08);
    }
    this.animateFor?.(3200);
  }

  _spawnParticle(leadFrac = 0) {
    if (this._qIdx >= this._queue.length) return;
    const spec = this._queue[this._qIdx++];
    const ty = CH.cy + spec.fy;
    const y0 = CH.cy + spec.fy * 0.16;
    const x = lerp(CH.srcX, CH.foilX, leadFrac);
    const y = lerp(y0, ty, leadFrac);
    this._ps.push({
      x,
      y,
      y0,
      ty,
      vx: SPEED,
      vy: 0,
      crossed: false,
      spec,
      done: false,
    });
  }

  _stepParticle(p, dt) {
    if (!p.crossed) {
      p.x += SPEED * dt;
      const u = clamp01((p.x - CH.srcX) / (CH.foilX - CH.srcX));
      p.y = lerp(p.y0, p.ty, u);
      if (p.x >= CH.foilX) {
        p.crossed = true;
        p.x = CH.foilX;
        p.y = p.ty;
        const tx = CH.cx + Math.cos(p.spec.a) * (CH.r - 4);
        const ty = CH.cy + Math.sin(p.spec.a) * (CH.r - 4);
        const dx = tx - p.x;
        const dy = ty - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx = (dx / d) * SPEED;
        p.vy = (dy / d) * SPEED;
      }
      return;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.x - CH.cx, p.y - CH.cy) >= CH.r - 6) {
      p.done = true;
      this._n[p.spec.kind]++;
      this._hits.push({ a: p.spec.a, kind: p.spec.kind, t: this.clock });
      this._lastFlashT = this.clock;
    }
  }

  // ---- inside-one-atom physics (dual side-by-side) ----
  _resetAtomLab() {
    this._atomShots = [[], []]; // [spreadTraces, nucleusTraces]
    this._atomLive = [null, null];
  }

  _newAtomShot(panIdx, aimPx) {
    const pan = ATOM_PANELS[panIdx];
    const sx = pan.cx - ATOM_START_DX;
    const sy = ATOM_CY - aimPx;
    return {
      panIdx,
      cx: pan.cx,
      cy: ATOM_CY,
      spread: pan.spread,
      x: sx,
      y: sy,
      vx: ATOM_V,
      vy: 0,
      path: [[sx, sy]],
      on: true,
      bounced: false,
    };
  }

  _advAtomShot(s, dt) {
    let left = dt;
    while (left > 0) {
      const h = Math.min(left, 0.002);
      const dx = s.x - s.cx;
      const dy = s.y - s.cy;
      const r = Math.max(4, Math.hypot(dx, dy));
      const f = s.spread && r < ATOM_R
        ? (ATOM_KQ * r) / (ATOM_R * ATOM_R * ATOM_R)
        : ATOM_KQ / (r * r);
      s.vx += ((f * dx) / r) * h;
      s.vy += ((f * dy) / r) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      left -= h;
    }
    s.path.push([s.x, s.y]);
    const minX = s.cx - ATOM_START_DX - 8;
    const maxX = s.cx + ATOM_R + 50;
    const minY = s.cy - ATOM_R - 36;
    const maxY = s.cy + ATOM_R + 36;
    if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) {
      s.on = false;
      s.bounced = s.vx < 0;
    }
  }

  _finishAtomShot(s) {
    let guard = 0;
    while (s.on && guard++ < 1500) this._advAtomShot(s, 0.008);
    s.on = false;
    s.bounced = s.vx < 0;
  }

  _fireAtomPair(aimPx, quiet = false) {
    const s0 = this._newAtomShot(0, aimPx);
    const s1 = this._newAtomShot(1, aimPx);
    if (quiet || reducedMotion()) {
      this._finishAtomShot(s0);
      this._finishAtomShot(s1);
      this._storeAtomShot(0, s0, quiet);
      this._storeAtomShot(1, s1, quiet);
      this._atomLive = [null, null];
      return;
    }
    this._atomLive = [s0, s1];
    this.animateFor?.(2400);
  }

  _storeAtomShot(idx, s, quiet = false) {
    this._atomShots[idx].push(s);
    if (this._atomShots[idx].length > MAX_TRACES) this._atomShots[idx].shift();
    if (!quiet && idx === 1 && s.bounced && !this._foundRebound) {
      this._foundRebound = true;
      this.celebrate?.(ATOM_PANELS[1].cx, ATOM_CY, 18, { key: 'rebound' });
    }
  }

  enter(stage) {
    this._dragging = false;
    if (this._isChamberActive(stage)) {
      this._startVolley(this._model);
    } else if (stage === STAGE_COACH_SPREAD) {
      this._resetAtomLab();
      this._foundRebound = false;
      this._aimPx = AIM_OFFSETS[this._aim] ?? 60;
      this._fireAtomPair(this._aimPx, false);
    } else if (stage === STAGE_COMPARE) {
      this._compareT = reducedMotion() ? COMPARE_RUN_S : 0;
      if (!reducedMotion()) this.animateFor?.(1300);
    } else if (stage === STAGE_TRANSFER) {
      if (!reducedMotion()) this.animateFor?.(2600);
    } else if (stage === STAGE_SUMMARY) {
      this._summaryT = 0;
      if (!reducedMotion()) this.animateFor?.(2800);
    }
    this.requestUiUpdate?.();
  }

  isControlHidden(id) {
    const ic = this._episodeInteractiveControls;
    if (Array.isArray(ic)) return !ic.includes(id);
    if (this.stage === STAGE_COACH_SPREAD) return id !== 'aim';
    if (this._isChamberActive()) return id !== 'model';
    return true;
  }

  getControlValue(id) {
    if (id === 'model') return this._model;
    if (id === 'aim') return this._aim;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'model' && MODEL_PROFILES[String(v)]) {
      this._model = String(v);
      if (this._isChamberActive()) {
        this._startVolley(this._model);
      }
      if (!this._applyingEpisodeState) {
        this.recordObservation('model', this._model);
      }
      this.requestUiUpdate?.();
    } else if (id === 'aim' && AIM_OFFSETS[String(v)] !== undefined) {
      this._aim = String(v);
      this._aimPx = AIM_OFFSETS[this._aim];
      if (this.stage === STAGE_COACH_SPREAD) {
        this._fireAtomPair(this._aimPx, false);
      }
      if (!this._applyingEpisodeState) {
        this.recordObservation('aim', this._aim);
      }
      this.requestUiUpdate?.();
    }
  }

  _aimPxFromPointer(p) {
    return clamp(Math.round(ATOM_CY - p.y), -ATOM_AIM_MAX, ATOM_AIM_MAX);
  }

  pointerDown(p) {
    if (this.stage === STAGE_COACH_SPREAD) {
      if (!this._guard('aim')) return;
      this._dragging = true;
      this._aimPx = Math.abs(this._aimPxFromPointer(p));
      this._atomLive = [null, null];
      this.animateFor?.(400);
      return;
    }
    if (this._isChamberActive()) {
      // Replay button always works to re-fire the active model's volley
      if (
        p.x >= REPLAY_BTN.x - 4 && p.x <= REPLAY_BTN.x + REPLAY_BTN.w + 4
        && p.y >= REPLAY_BTN.y - 4 && p.y <= REPLAY_BTN.y + REPLAY_BTN.h + 4
      ) {
        this._startVolley(this._model);
        return;
      }
      if (!this._guard('model')) return;
      if (Math.abs(p.x - CH.foilX) < 120 && Math.abs(p.y - CH.cy) < 120) {
        if (this._model === 'Real Foil') {
          this._startVolley('Real Foil');
        } else {
          this.onControlChange('model', 'Real Foil');
        }
      }
    }
  }

  pointerMove(p) {
    if (!this._dragging || this.stage !== STAGE_COACH_SPREAD) return false;
    this._aimPx = Math.abs(this._aimPxFromPointer(p));
    this.animateFor?.(250);
    return true;
  }

  pointerUp() {
    if (!this._dragging || this.stage !== STAGE_COACH_SPREAD) return;
    this._dragging = false;
    const label = aimLabelForPx(this._aimPx);
    this._aim = label;
    this.recordObservation('aim', label);
    this._fireAtomPair(this._aimPx, false);
    this.requestUiUpdate?.();
  }

  busy() {
    if (this._isChamberActive()) {
      const flashActive = !reducedMotion() && (this.clock - this._lastFlashT) < FLASH_LIFE;
      return this._qIdx < this._queue.length || this._ps.length > 0 || flashActive;
    }
    if (this.stage === STAGE_COACH_SPREAD) {
      return this._dragging || Boolean(this._atomLive[0] || this._atomLive[1]);
    }
    if (this.stage === STAGE_COMPARE) {
      return this._compareT < COMPARE_RUN_S;
    }
    if (this.stage === STAGE_SUMMARY) {
      return !reducedMotion() && this._summaryT < 2.6;
    }
    return false;
  }

  update(dt) {
    if (this._isChamberActive()) {
      if (reducedMotion()) return;
      this._fireT += dt;
      while (this._fireT >= FIRE_DT && this._qIdx < this._queue.length) {
        this._fireT -= FIRE_DT;
        this._spawnParticle(0);
      }
      for (const p of this._ps) this._stepParticle(p, dt);
      this._ps = this._ps.filter((p) => !p.done);
      return;
    }

    if (this.stage === STAGE_COACH_SPREAD) {
      for (let i = 0; i < 2; i++) {
        const s = this._atomLive[i];
        if (s) {
          this._advAtomShot(s, dt);
          if (!s.on) {
            this._atomLive[i] = null;
            this._storeAtomShot(i, s, false);
          }
        }
      }
      return;
    }

    if (this.stage === STAGE_COMPARE && this._compareT < COMPARE_RUN_S) {
      this._compareT = Math.min(COMPARE_RUN_S, this._compareT + dt);
      return;
    }

    if (this.stage === STAGE_SUMMARY) {
      this._summaryT += dt;
    }
  }

  _pal(c, dark) {
    return {
      gold: mix(c.gold, c.s8, 0.2),
      alpha: mix(c.s6, c.s8, 0.25),
      zns: mix(c.s3, c.good, 0.4),
      lead: mix(c.waste, c.bgSurface, dark ? 0.35 : 0.2),
      chamber: dark ? darken(mix(c.bgDeep, c.s5, 0.15), 0.35) : mix(c.bgDeep, c.s5, 0.1),
    };
  }

  draw(ctx, c) {
    const dark = luma(c.bgDeep) < 0.5;
    const P = this._pal(c, dark);

    if (this.stage === STAGE_COMPARE) {
      this._drawCompare(ctx, c, P, dark);
      return;
    }
    if (this.stage === STAGE_COACH_SPREAD) {
      this._drawInsideAtomCompare(ctx, c, P, dark);
      return;
    }
    if (this.stage === STAGE_SUMMARY) {
      this._drawSummary(ctx, c, P, dark);
      return;
    }
    if (this.stage === STAGE_TRANSFER) {
      this._drawTransfer(ctx, c, P, dark);
      return;
    }
    this._drawChamberStage(ctx, c, P, dark);
  }

  _drawChamberBg(ctx, P, dark, cx, cy, r) {
    const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, 420);
    g.addColorStop(0, lighten(P.chamber, dark ? 0.08 : 0.04));
    g.addColorStop(1, darken(P.chamber, dark ? 0.4 : 0.1));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 680, 336);
    const base = dark ? lighten(P.chamber, 0.09) : darken(P.chamber, 0.04);
    ctx.beginPath();
    ctx.arc(cx, cy + 5, r + 16, 0, TAU);
    ctx.fillStyle = darken(base, 0.22);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 16, 0, TAU);
    ctx.fillStyle = base;
    ctx.fill();
  }

  _drawScreenRing(ctx, c, P, cx, cy, r, hits, showCount, liveFlash = false) {
    const gap = 0.34;
    const body = mix(P.zns, P.chamber, 0.55);
    ctx.lineCap = 'round';
    ctx.strokeStyle = darken(body, 0.3);
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI + gap, Math.PI - gap);
    ctx.stroke();
    ctx.strokeStyle = body;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI + gap, Math.PI - gap);
    ctx.stroke();
    ctx.lineCap = 'butt';

    const t = reducedMotion() ? 0 : this.clock;
    const lim = Math.min(hits.length, showCount);
    for (let i = 0; i < lim; i++) {
      const h = hits[i];
      const x = cx + Math.cos(h.a) * r;
      const y = cy + Math.sin(h.a) * r;
      if (liveFlash && !reducedMotion() && typeof h.t === 'number') {
        const f = Math.max(0, 1 - (t - h.t) / FLASH_LIFE);
        if (f > 0) {
          const flashCol = h.kind === 'back' ? c.s6 : h.kind === 'wide' ? c.s2 : lighten(P.zns, 0.65);
          const rad = h.kind === 'back' ? 22 : 16;
          const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
          g.addColorStop(0, alpha(lighten(flashCol, 0.6), 0.95 * f));
          g.addColorStop(1, alpha(flashCol, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, TAU);
          ctx.fill();
        }
      }
      ctx.fillStyle = h.kind === 'pass' ? lighten(P.zns, 0.45) : h.kind === 'wide' ? c.s2 : c.s6;
      ctx.beginPath();
      ctx.arc(x, y, h.kind === 'pass' ? 3 : 5, 0, TAU);
      ctx.fill();
    }
  }

  _drawSourceBox(ctx, c, P, sx, sy) {
    const x = sx - 44;
    const y = sy - 26;
    const w = 48;
    const h = 52;
    rr(ctx, x, y + 4, w, h, 8);
    ctx.fillStyle = darken(P.lead, 0.42);
    ctx.fill();
    rr(ctx, x, y, w, h, 8);
    ctx.fillStyle = P.lead;
    ctx.fill();
    rr(ctx, x + 5, y + 5, w - 18, 8, 4);
    ctx.fillStyle = lighten(P.lead, 0.28);
    ctx.fill();
    ctx.fillStyle = darken(P.lead, 0.6);
    ctx.fillRect(x + w - 8, sy - 4, 10, 8);
    drawBall(ctx, c, sx - 10, sy, 6, P.alpha, { focus: 0.6 });
  }

  _drawFoilStrip(ctx, P, fx, cy, halfH, w) {
    rr(ctx, fx - w / 2, cy - halfH + 3, w, halfH * 2, 4);
    ctx.fillStyle = darken(P.gold, 0.4);
    ctx.fill();
    rr(ctx, fx - w / 2, cy - halfH, w, halfH * 2, 4);
    ctx.fillStyle = P.gold;
    ctx.fill();
    rr(ctx, fx - w / 2 + 2, cy - halfH + 4, Math.max(2, w * 0.24), halfH * 2 - 8, 2);
    ctx.fillStyle = lighten(P.gold, 0.5);
    ctx.fill();
  }

  _drawFlyingParticles(ctx, c, P) {
    for (const p of this._ps) {
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const col = p.crossed && p.spec.kind === 'back' ? c.s6 : P.alpha;
      ctx.strokeStyle = alpha(col, 0.55);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - (p.vx / sp) * 15, p.y - (p.vy / sp) * 15);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      drawBall(ctx, c, p.x, p.y, 4.2, col);
    }
    ctx.lineCap = 'butt';
  }

  _drawChamberStage(ctx, c, P, dark) {
    const isSetup = this.stage === STAGE_SETUP;
    this._drawChamberBg(ctx, P, dark, CH.cx, CH.cy, CH.r);

    const profile = MODEL_PROFILES[this._model] || MODEL_PROFILES['Spread Charge'];
    const hits = isSetup ? [] : this._hits;

    this._drawScreenRing(ctx, c, P, CH.cx, CH.cy, CH.r, hits, hits.length, !isSetup);
    this._drawSourceBox(ctx, c, P, CH.srcX, CH.cy);

    // Beam cone from source to foil
    ctx.fillStyle = alpha(P.alpha, isSetup ? 0.14 : 0.18);
    ctx.beginPath();
    ctx.moveTo(CH.srcX, CH.cy - 3);
    ctx.lineTo(CH.foilX, CH.cy - CH.beam);
    ctx.lineTo(CH.foilX, CH.cy + CH.beam);
    ctx.lineTo(CH.srcX, CH.cy + 3);
    ctx.closePath();
    ctx.fill();

    this._drawFoilStrip(ctx, P, CH.foilX, CH.cy, 62, 10);

    // Live flying alpha particles (from GoldFoilScene engine)
    if (!isSetup) {
      this._drawFlyingParticles(ctx, c, P);
    }

    drawVignette(ctx, c, dark ? 0.55 : 0.28);

    if (isSetup) {
      pill(ctx, c, 'Lead source (+ alpha)', 124, 52, { bg: P.alpha, size: 15, display: true });
      pill(ctx, c, 'Thin gold foil', CH.foilX, 24, { bg: P.gold, size: 15, display: true });
      pill(ctx, c, 'Detector screen', 562, 52, { bg: lighten(P.zns, 0.1), size: 15, display: true });
      pill(ctx, c, 'Ready: predict where the flashes will land', 340, 314, { bg: c.raised, ink: c.label, size: 15, display: true });
      return;
    }

    // Header badge + exaggerated note
    pill(ctx, c, profile.title, 14, 22, { bg: c.raised, ink: c.label, size: 16, display: true, align: 'left' });
    pill(ctx, c, '100-shot volley (rebounds exaggerated)', 666, 22, { bg: c.raised, ink: c.labelMuted, size: 15, align: 'right' });

    // Count chips along bottom
    const { pass, wide, back } = this._n;
    chipRow(ctx, c, [
      { text: `Straight ${pass}`, bg: lighten(P.zns, 0.1) },
      { text: `Wide ${wide}`, bg: c.s2 },
      { text: `Back ${back}`, bg: c.s6 },
    ], 340, 312, { size: 16, display: true, align: 'center', gap: 10 });

    // Compact Replay volley button (bottom-right, clear of chips)
    const firing = this._qIdx < this._queue.length || this._ps.length > 0;
    const rBg = firing ? c.raised : c.accent;
    rr(ctx, REPLAY_BTN.x, REPLAY_BTN.y, REPLAY_BTN.w, REPLAY_BTN.h, 16);
    ctx.fillStyle = alpha(rBg, firing ? 0.65 : 0.95);
    ctx.fill();
    ctx.font = font(c, 700, 15, true);
    ctx.fillStyle = inkOn(c, rBg);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(firing ? 'Firing…' : '↺ Fire', REPLAY_BTN.x + REPLAY_BTN.w / 2, REPLAY_BTN.y + REPLAY_BTN.h / 2 + 1);

    if (this._guard('model') && this._model !== 'Real Foil') {
      pill(ctx, c, 'Tap foil or choose Real Foil', 14, 258, { bg: c.warning, size: 15, display: true, align: 'left' });
    }
  }

  _drawCompare(ctx, c, P, dark) {
    ctx.fillStyle = P.chamber;
    ctx.fillRect(0, 0, 680, 336);
    const prog = clamp01(this._compareT / COMPARE_RUN_S);
    const panels = [
      { key: 'Solid Balls', x: 114, badge: 'Solid Balls', sub: '80 back / 4 through' },
      { key: 'Spread Charge', x: 340, badge: 'Spread Charge', sub: '0 back / 100 through' },
      { key: 'Real Foil', x: 566, badge: 'Real Gold Foil', sub: '92 through / 2 back' },
    ];
    for (const p of panels) {
      const cardX = p.x - 102;
      rr(ctx, cardX, 14, 204, 308, 14);
      ctx.fillStyle = dark ? lighten(P.chamber, 0.08) : c.bgSurface;
      ctx.fill();
      ctx.strokeStyle = p.key === 'Real Foil' ? c.good : alpha(c.label, 0.22);
      ctx.lineWidth = p.key === 'Real Foil' ? 3 : 1.5;
      ctx.stroke();

      pill(ctx, c, p.badge, p.x, 38, {
        bg: p.key === 'Real Foil' ? c.good : c.raised,
        ink: p.key === 'Real Foil' ? inkOn(c, c.good) : c.label,
        size: 15,
        display: true,
      });

      const cy = 162;
      const r = 74;
      const hits = PRECOMPUTED_HITS[p.key];
      const vis = Math.round(hits.length * prog);
      this._drawScreenRing(ctx, c, P, p.x, cy, r, hits, vis, false);

      // Animated sample particle rays during reveal
      if (prog > 0.05 && prog < 0.99) {
        const sample = hits.slice(0, 12);
        for (const h of sample) {
          const tx = p.x + Math.cos(h.a) * (r - 6);
          const ty = cy + Math.sin(h.a) * (r - 6);
          const px = lerp(p.x, tx, prog);
          const py = lerp(cy, ty, prog);
          drawBall(ctx, c, px, py, 3, h.kind === 'back' ? c.s6 : P.alpha);
        }
      }

      this._drawFoilStrip(ctx, P, p.x, cy, 38, 7);

      // Incoming beam arrow
      ctx.strokeStyle = P.alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 92, cy);
      ctx.lineTo(p.x - 14, cy);
      ctx.stroke();

      pill(ctx, c, p.sub, p.x, 294, { bg: c.raised, ink: c.label, size: 15, display: true });
    }
  }

  _drawAtomTrace(ctx, path, col, width = 3.5) {
    if (!path || path.length < 2) return;
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < path.length; i++) {
      if (i === 0) ctx.moveTo(path[i][0], path[i][1]);
      else ctx.lineTo(path[i][0], path[i][1]);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  _drawInsideAtomCompare(ctx, c, P, dark) {
    drawDepthField(ctx, c, { x: 340, y: 168, seed: 19 });
    const aimPx = this._aimPx;

    for (let idx = 0; idx < ATOM_PANELS.length; idx++) {
      const pan = ATOM_PANELS[idx];
      const cy = ATOM_CY;
      const R = ATOM_R;
      rr(ctx, pan.cx - 154, 12, 308, 286, 14);
      ctx.fillStyle = alpha(dark ? c.bgSurface : c.bgDeep, 0.65);
      ctx.fill();
      ctx.strokeStyle = alpha(c.label, 0.22);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      pill(ctx, c, pan.title, pan.cx, 32, { bg: c.raised, ink: c.label, size: 15, display: true });

      if (pan.spread) {
        ctx.beginPath();
        ctx.arc(pan.cx, cy, R, 0, TAU);
        ctx.fillStyle = alpha(c.proton, dark ? 0.25 : 0.18);
        ctx.fill();
        ctx.strokeStyle = alpha(c.proton, 0.7);
        ctx.lineWidth = 3;
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = hash2(i, 3) * TAU;
          const r = R * Math.sqrt(0.12 + 0.7 * hash2(i, 4));
          const x = pan.cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          ctx.strokeStyle = alpha(c.proton, 0.85);
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x - 4, y);
          ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4);
          ctx.lineTo(x, y + 4);
          ctx.stroke();
        }
      } else {
        drawShell(ctx, c, pan.cx, cy, R - 2, { band: 0, line: 2.5, dim: 0.35 });
        drawFocus(ctx, c, pan.cx, cy, 12, 1);
        drawNucleus(ctx, c, pan.cx, cy, { p: 79, n: 118, r: 12, solid: true, label: '' });
      }

      for (let e = 0; e < 5; e++) {
        const a = hash2(e, 7) * TAU;
        const r = (pan.spread ? 26 : 50) + hash2(e, 9) * (pan.spread ? 48 : 26);
        drawElectron(ctx, c, pan.cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4.5);
      }

      // Past shot traces (fan of comparisons, from GoldFoilScene)
      for (const s of this._atomShots[idx]) {
        this._drawAtomTrace(ctx, s.path, alpha(s.bounced ? c.s6 : P.alpha, 0.45), 3);
      }

      // Live flying shot
      const live = this._atomLive[idx];
      if (live) {
        this._drawAtomTrace(ctx, live.path, alpha(live.vx < 0 ? c.s6 : P.alpha, 0.9), 4);
        drawBall(ctx, c, live.x, live.y, 7.5, live.vx < 0 ? c.s6 : P.alpha, { focus: 0.7 });
      }

      // Aim launcher + drag preview guide line
      const lx = pan.cx - ATOM_START_DX;
      const ly = cy - aimPx;
      if (this._dragging) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = alpha(P.alpha, 0.65);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx + 10, ly);
        ctx.lineTo(pan.cx + R + 32, ly);
        ctx.stroke();
        ctx.restore();
      }
      drawBall(ctx, c, lx, ly, 8.5, P.alpha, { dim: live ? 0.45 : 0, focus: this._dragging ? 0.9 : 0.5 });
      ctx.fillStyle = alpha(c.label, 0.65);
      ctx.beginPath();
      ctx.moveTo(lx + 12, ly - 5);
      ctx.lineTo(lx + 21, ly);
      ctx.lineTo(lx + 12, ly + 5);
      ctx.closePath();
      ctx.fill();

      const note = pan.spread
        ? 'Weak push: never bounces back'
        : aimPx <= 14
          ? 'Head-on hit: thrown straight back!'
          : 'Empty space around tiny core';
      pill(ctx, c, note, pan.cx, 276, {
        bg: !pan.spread && aimPx <= 14 ? c.good : c.raised,
        ink: !pan.spread && aimPx <= 14 ? inkOn(c, c.good) : c.label,
        size: 15,
        display: true,
      });
    }

    const hintTxt = this._dragging
      ? `Release to fire (${aimLabelForPx(aimPx)})`
      : this._guard('aim') && this._aim !== 'Head-On'
        ? 'Drag up/down to aim or choose Head-On'
        : 'Drag up/down anywhere to aim & fire';
    pill(ctx, c, hintTxt, 340, 318, {
      bg: this._aim === 'Head-On' && !this._dragging ? c.good : c.warning,
      size: 15,
      display: true,
    });
  }

  _drawTransfer(ctx, c, P, dark) {
    this._drawChamberBg(ctx, P, dark, CH.cx, CH.cy, CH.r);
    this._drawScreenRing(ctx, c, P, CH.cx, CH.cy, CH.r, [], 0, false);
    this._drawSourceBox(ctx, c, P, CH.srcX, CH.cy);
    ctx.fillStyle = alpha(P.alpha, 0.2);
    ctx.beginPath();
    ctx.moveTo(CH.srcX, CH.cy - 4);
    ctx.lineTo(CH.foilX, CH.cy - CH.beam);
    ctx.lineTo(CH.foilX, CH.cy + CH.beam);
    ctx.lineTo(CH.srcX, CH.cy + 4);
    ctx.closePath();
    ctx.fill();

    // Subtle incoming stream approaching the foil (zero spoiler of outcomes)
    const t = reducedMotion() ? 0.5 : this.clock;
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.85 + i / 6) % 1;
      const py = CH.cy + (hash2(i, 5) * 2 - 1) * CH.beam * u;
      const px = lerp(CH.srcX + 4, CH.foilX - 8, u);
      drawBall(ctx, c, px, py, 3.8, P.alpha);
    }

    this._drawFoilStrip(ctx, P, CH.foilX, CH.cy, 62, 10);
    drawVignette(ctx, c, dark ? 0.55 : 0.28);

    pill(ctx, c, '24,000 alpha particles fired', 148, 42, { bg: P.alpha, size: 15, display: true });
    pill(ctx, c, 'Same thin gold foil', CH.foilX, 24, { bg: P.gold, size: 15, display: true });
    pill(ctx, c, 'Rate: about 1 in 8,000 bounces back', 340, 310, { bg: c.raised, ink: c.label, size: 15, display: true });
  }

  _drawSummary(ctx, c, P, dark) {
    drawDepthField(ctx, c, { x: 340, y: 168, seed: 29 });
    const cx = 340;
    const cy = 160;
    const R = 104;
    drawShell(ctx, c, cx, cy, R, { band: 0, line: 3, dim: 0.4 });
    drawFocus(ctx, c, cx, cy, 14, 1);
    drawNucleus(ctx, c, cx, cy, { p: 79, n: 118, r: 14, solid: true, label: '' });

    for (let e = 0; e < 7; e++) {
      const a = hash2(e, 11) * TAU;
      const r = 56 + hash2(e, 13) * 40;
      drawElectron(ctx, c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5);
    }

    // Straight-through paths + 1 head-on rebound path with animated alpha beads
    const aims = [72, 42, -52, 4];
    const phase = reducedMotion() ? 0.85 : clamp01((this._summaryT % 2.4) / 2.2);
    for (let k = 0; k < aims.length; k++) {
      const ay = aims[k];
      const { pts } = traceAtomPath(cx, cy, R, ay, false);
      const isBack = ay === 4;
      ctx.strokeStyle = alpha(isBack ? c.s6 : lighten(P.zns, 0.35), 0.72);
      ctx.lineWidth = isBack ? 3.5 : 2.5;
      ctx.beginPath();
      pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
      ctx.stroke();

      const u = clamp01((phase + k * 0.14) % 1);
      const idx = Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)));
      const bead = pts[idx];
      drawBall(ctx, c, bead[0], bead[1], isBack ? 6.5 : 5, isBack ? c.s6 : P.alpha, { focus: isBack ? 0.7 : 0.4 });
    }

    pill(ctx, c, "Rutherford's Nuclear Atom", 340, 24, { bg: c.good, size: 16, display: true });
    chipRow(ctx, c, [
      { text: 'Mostly empty space (most pass straight)', bg: lighten(P.zns, 0.1) },
      { text: 'Tiny dense + nucleus (rare rebound)', bg: c.s6 },
    ], 340, 308, { size: 15, display: true, align: 'center', gap: 10 });
  }
}
