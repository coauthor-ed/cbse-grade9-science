/**
 * CartesianPlaneBench.js — Illustrated 4-Quadrant Coordinate & Algebra Drafting Workbench (SimScene + SimLook).
 *
 * Built for W=680 x H=520 using CoAuthor's real SimScene + SimLook conventions:
 *   - Warm drafting-grid board with crisp axes, glossy jewel-like draggable points,
 *     glowing dashed projection guides, and an interactive right-hand insight card.
 *   - Dedicated bottom control tray gated by `this._workbenchReadOnly`.
 *   - Six interactive scenario modes:
 *       1. 'ordered-pair'  -> Draggable P(x, y) + mirror ghost Q(y, x) across y = x + Swap button
 *       2. 'axis-points'   -> X-axis (a, 0) vs Y-axis (0, b) slider + axis toggle
 *       3. 'two-var-locus' -> Live linear equation 2x + y = 6 with draggable solution beads + check card
 *       4. 'parallel-line' -> Toggle x = k (vertical) vs y = k (horizontal) + live k slider
 *       5. 'binomial-area' -> Tactile (a + b)^2 tile square split into a^2, 2ab, b^2 + cut slider
 *       6. 'poly-zero'     -> Glowing line p(x) = 2x - 6 with draggable x bead + burst at (3, 0)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, rr, drawBackdrop, drawShadow, pill, alpha, darken, lighten, mix,
  clamp, clamp01, lerp, font, inkOn, Burst,
} from 'simulations/base/kit/SimLook.js';
import { emitObservation } from 'simulations/base/SceneWorlds.js';

const BENCH_Y = 404;
const BOARD_X = 16;
const BOARD_Y = 64;
const BOARD_W = 412;
const BOARD_H = 356; // y = 64..420
const CARD_X = 438;
const CARD_Y = 64;
const CARD_W = W - CARD_X - 16; // 226
const CARD_H = 356;
const TRAY_Y = 428;

const MINUS = '\u2212';
const SUP2 = '\u00b2';
const NEQ = '\u2260';

// Warm drafting palette
const TEAL = '#0f766e';
const TEAL_BRIGHT = '#14b8a6';
const AMBER = '#d97706';
const AMBER_BRIGHT = '#f59e0b';
const CORAL = '#e11d48';
const COBALT = '#2563eb';
const EMERALD = '#059669';
const PARCHMENT = '#faf5ea';
const PARCHMENT_EDGE = '#d9ccb2';

const ACTIONS = ['grid-ready', 'plot-locus', 'sweep-halfplane'];

const PRESET_DATA = {
  explore: {
    label: 'explore',
    title: 'Coordinate Plane: Ordered Pairs P(x, y)',
    params: { locusAction: 'grid-ready', scenarioMode: 'ordered-pair', px: 3, py: -2, gridMax: 6 },
  },
  compare: {
    label: 'compare',
    title: 'Linear Equation Locus: 2x + y = 6',
    params: { locusAction: 'plot-locus', scenarioMode: 'two-var-locus', eqA: 2, eqB: 1, eqC: 6, eqText: '2x + y = 6', gridMax: 6, px: 2, py: 2 },
  },
  'ordered-pair': {
    label: 'ordered-pair',
    title: 'Ordered Pairs: P(x, y) vs Mirror Q(y, x)',
    params: { locusAction: 'grid-ready', scenarioMode: 'ordered-pair', px: 3, py: -2, gridMax: 6 },
  },
  'axis-points': {
    label: 'axis-points',
    title: 'Axis Points: (a, 0) on X-Axis vs (0, b) on Y-Axis',
    params: { locusAction: 'grid-ready', scenarioMode: 'axis-points', axisKind: 'x', axisVal: 4, gridMax: 6 },
  },
  'two-var-locus': {
    label: 'two-var-locus',
    title: 'Two-Variable Locus: 2x + y = 6',
    params: { locusAction: 'grid-ready', scenarioMode: 'two-var-locus', eqA: 2, eqB: 1, eqC: 6, eqText: '2x + y = 6', gridMax: 6, px: 2, py: 2 },
  },
  'parallel-line': {
    label: 'parallel-line',
    title: 'Parallel Rails: x = k vs y = k',
    params: { locusAction: 'grid-ready', scenarioMode: 'parallel-line', lineKind: 'vertical', kLine: 3, gridMax: 6 },
  },
  'binomial-area': {
    label: 'binomial-area',
    title: 'Binomial Area Model: (a + b)' + SUP2,
    params: { locusAction: 'grid-ready', scenarioMode: 'binomial-area', aVal: 5, bVal: 2, varA: 'a', varB: 'b' },
  },
  'poly-zero': {
    label: 'poly-zero',
    title: 'Polynomial Zero: p(x) = 2x - 6',
    params: { locusAction: 'grid-ready', scenarioMode: 'poly-zero', polyA: 2, polyB: -6, eqText: 'p(x) = 2x - 6', px: 1, gridMax: 6 },
  },
};

function fmtNum(v) {
  if (!Number.isFinite(v)) return '0';
  const r = Math.round(v * 100) / 100;
  if (Object.is(r, -0) || Math.abs(r) < 1e-9) return '0';
  return r < 0 ? `${MINUS}${Math.abs(r)}` : String(r);
}

function fmtPair(x, y) {
  return `(${fmtNum(x)}, ${fmtNum(y)})`;
}

function quadrantInfo(x, y) {
  if (Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6) return { label: 'Origin O(0, 0)', short: 'Origin' };
  if (Math.abs(y) < 1e-6) return { label: 'On X-axis (y = 0)', short: 'X-axis' };
  if (Math.abs(x) < 1e-6) return { label: 'On Y-axis (x = 0)', short: 'Y-axis' };
  if (x > 0 && y > 0) return { label: 'Quadrant I (+, +)', short: 'Quad I' };
  if (x < 0 && y > 0) return { label: `Quadrant II (${MINUS}, +)`, short: 'Quad II' };
  if (x < 0 && y < 0) return { label: `Quadrant III (${MINUS}, ${MINUS})`, short: 'Quad III' };
  return { label: `Quadrant IV (+, ${MINUS})`, short: 'Quad IV' };
}

function normalizeMode(raw, presetId) {
  const m = String(raw || presetId || 'ordered-pair');
  if (m === 'linear-locus') return 'two-var-locus';
  if (m === 'axis-line') return 'parallel-line';
  if (['ordered-pair', 'axis-points', 'two-var-locus', 'parallel-line', 'binomial-area', 'poly-zero'].includes(m)) {
    return m;
  }
  if (presetId === 'compare') return 'two-var-locus';
  return 'ordered-pair';
}

function drawJewelPoint(ctx, c, x, y, col, { r = 9.5, ghost = false, pulse = 0, label = '', labelDx = 0, labelDy = -20 } = {}) {
  ctx.save();
  // Soft outer glow
  ctx.beginPath();
  ctx.arc(x, y, r + 5 + pulse * 3, 0, Math.PI * 2);
  ctx.fillStyle = alpha(col, ghost ? 0.14 : 0.24 + pulse * 0.1);
  ctx.fill();

  if (ghost) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = alpha(col, 0.25);
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Contact lip
    ctx.beginPath();
    ctx.arc(x, y + 2, r, 0, Math.PI * 2);
    ctx.fillStyle = darken(col, 0.36);
    ctx.fill();

    // Jewel body
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    // Lower shade crescent
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = darken(col, 0.22);
    ctx.fillRect(x - r - 2, y + r * 0.25, r * 2 + 4, r);
    ctx.restore();

    // Gloss highlight bean
    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y - r * 0.3, r * 0.32, r * 0.18, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = alpha('#ffffff', 0.85);
    ctx.fill();

    // Crisp white rim
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  if (label) {
    const lx = clamp(x + labelDx, BOARD_X + 46, BOARD_X + BOARD_W - 46);
    const ly = clamp(y + labelDy, BOARD_Y + 20, BOARD_Y + BOARD_H - 20);
    pill(ctx, c, label, lx, ly, {
      bg: ghost ? alpha(c.bgSurface, 0.94) : col,
      ink: ghost ? darken(col, 0.15) : '#ffffff',
      size: 11.5,
    });
  }
  ctx.restore();
}

export class CartesianPlaneBench extends SimScene {
  static WORKBENCH_PRESETS = PRESET_DATA;
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static DRAGGABLE = true;
  static ARIA_LABEL = 'Interactive Cartesian coordinate plane and binomial area drafting workbench with draggable points, projection guides, linear equations, parallel rails, and polynomial zero explorer.';
  static CONTROLS = [
    {
      type: 'segmented',
      id: 'locusAction',
      label: 'Plane Mode',
      value: 'grid-ready',
      options: [
        { value: 'grid-ready', label: 'Setup Grid' },
        { value: 'plot-locus', label: 'Plot & Inspect' },
        { value: 'sweep-halfplane', label: 'Highlight' },
      ],
    },
  ];

  enter() {
    this._s = {
      scenarioMode: 'ordered-pair',
      locusAction: 'grid-ready',
      scenarioTitle: null,
      hideSpoilers: false,
      gridMax: 6,
      // ordered-pair
      px: 3,
      py: -2,
      showMirror: true,
      swapAnim: null, // { fromX, fromY, toX, toY, t }
      // axis-points
      axisKind: 'x', // 'x' -> (a, 0), 'y' -> (0, b)
      axisVal: 4,
      // two-var-locus
      eqA: 2,
      eqB: 1,
      eqC: 6,
      eqText: '2x + y = 6',
      locusX: 2,
      // parallel-line
      lineKind: 'vertical', // 'vertical' (x=k) | 'horizontal' (y=k)
      kLine: 3,
      // binomial-area
      varA: 'a',
      varB: 'b',
      aVal: 5,
      bVal: 2,
      highlight2ab: true,
      // poly-zero
      polyA: 2,
      polyB: -6,
      polyText: 'p(x) = 2x - 6',
      polyX: 1,
      celebratedZero: false,
      // animation
      t: 0,
    };
    this._burst = new Burst();
    this._hitZones = [];
    this._dragging = null;
    this._plane = null;
    this._areaBox = null;
    this.animateFor(3000);
  }

  getControlValue(id) {
    if (id === 'locusAction') return this._s?.locusAction ?? 'grid-ready';
    return undefined;
  }

  setInteractiveControls(list) {
    this._interactiveControls = Array.isArray(list) ? list.map(String) : null;
    this.animateFor(400);
    this.requestUiUpdate?.();
  }

  applyPreset(presetId, preset) {
    if (!this._s) this.enter();
    const base = PRESET_DATA[presetId]?.params || {};
    const p = { ...base, ...(preset?.params || {}) };
    const mode = normalizeMode(p.scenarioMode, presetId);
    const s = this._s;

    s.scenarioMode = mode;
    s.locusAction = ACTIONS.includes(p.locusAction) ? p.locusAction : 'grid-ready';
    s.scenarioTitle = p.scenarioTitle || PRESET_DATA[presetId]?.title || null;
    s.hideSpoilers = Boolean((p.hideObsText || p.hideSpoilers) && !p.showReplay);
    s.gridMax = clamp(Number(p.gridMax ?? 6) || 6, 4, 8);
    s.swapAnim = null;
    s.celebratedZero = false;
    this._burst = new Burst();

    if (mode === 'ordered-pair') {
      s.px = clamp(Number(p.px ?? 3), -s.gridMax + 1, s.gridMax - 1);
      s.py = clamp(Number(p.py ?? -2), -s.gridMax + 1, s.gridMax - 1);
      s.showMirror = true;
    } else if (mode === 'axis-points') {
      if (p.axisKind === 'y' || (p.px === 0 && typeof p.py === 'number' && p.py !== 0)) {
        s.axisKind = 'y';
        s.axisVal = clamp(Number(p.axisVal ?? p.py ?? 4), -s.gridMax + 1, s.gridMax - 1);
      } else {
        s.axisKind = 'x';
        s.axisVal = clamp(Number(p.axisVal ?? p.px ?? 4), -s.gridMax + 1, s.gridMax - 1);
      }
    } else if (mode === 'two-var-locus') {
      s.eqA = Number(p.eqA ?? 2);
      s.eqB = Number(p.eqB ?? 1);
      s.eqC = Number(p.eqC ?? 6);
      s.eqText = p.eqText || `${s.eqA === 1 ? '' : s.eqA}x + ${s.eqB === 1 ? '' : s.eqB}y = ${s.eqC}`;
      s.locusX = clamp(Number(p.px ?? 2), -s.gridMax + 1, s.gridMax - 1);
    } else if (mode === 'parallel-line') {
      s.lineKind = p.lineKind === 'horizontal' ? 'horizontal' : 'vertical';
      s.kLine = clamp(Number(p.kLine ?? 3), -s.gridMax + 1, s.gridMax - 1);
    } else if (mode === 'binomial-area') {
      s.varA = String(p.varA || 'a');
      s.varB = String(p.varB || 'b');
      s.aVal = clamp(Number(p.aVal ?? 5), 1, 6);
      s.bVal = clamp(Number(p.bVal ?? 2), 1, 6);
      s.highlight2ab = s.locusAction !== 'grid-ready';
    } else if (mode === 'poly-zero') {
      s.polyA = Number(p.polyA ?? 2) || 2;
      s.polyB = Number(p.polyB ?? -6);
      s.polyText = p.eqText || `p(x) = ${s.polyA}x ${s.polyB < 0 ? MINUS : '+'} ${Math.abs(s.polyB)}`;
      s.polyX = clamp(Number(p.px ?? 1), -2, 6);
    }
    this.animateFor(4500);
    this.requestUiUpdate?.();
  }

  onControlChange(id, value) {
    if (!this._s) this.enter();
    if (id !== 'locusAction' || !ACTIONS.includes(value)) return;
    const s = this._s;
    s.locusAction = value;
    if (s.scenarioMode === 'ordered-pair') {
      s.showMirror = true;
      if (value === 'sweep-halfplane') this._startSwap();
    } else if (s.scenarioMode === 'axis-points') {
      if (value === 'sweep-halfplane') s.axisKind = s.axisKind === 'x' ? 'y' : 'x';
    } else if (s.scenarioMode === 'binomial-area') {
      s.highlight2ab = value !== 'grid-ready';
    } else if (s.scenarioMode === 'poly-zero') {
      if (value === 'sweep-halfplane') {
        s.polyX = -s.polyB / s.polyA;
        this._celebrateZero();
      }
    }
    this.animateFor(5000);
    if (!this._applyingEpisodeState) {
      emitObservation(this, { control: 'locusAction', value, source: 'learner' });
    }
  }

  _startSwap() {
    const s = this._s;
    if (Math.abs(s.px - s.py) < 1e-6) return;
    s.swapAnim = { fromX: s.px, fromY: s.py, toX: s.py, toY: s.px, t: 0 };
    this.animateFor(3000);
  }

  _celebrateZero() {
    const s = this._s;
    const rootX = -s.polyB / s.polyA;
    if (this._plane) {
      const pt = this._plane.toPx(rootX, 0);
      this._burst.fire(pt.x, pt.y, [EMERALD, TEAL_BRIGHT, AMBER_BRIGHT], 20);
      this._burst.ring(pt.x, pt.y, EMERALD, 64);
    }
    s.celebratedZero = true;
    this.animateFor(3500);
  }

  update(dt) {
    if (!this._s) return;
    const s = this._s;
    s.t += dt;
    this._burst.update(dt);
    if (s.swapAnim) {
      s.swapAnim.t = Math.min(1, s.swapAnim.t + dt * 2.8);
      const u = 1 - Math.pow(1 - s.swapAnim.t, 3);
      s.px = lerp(s.swapAnim.fromX, s.swapAnim.toX, u);
      s.py = lerp(s.swapAnim.fromY, s.swapAnim.toY, u);
      if (s.swapAnim.t >= 1) {
        s.px = s.swapAnim.toX;
        s.py = s.swapAnim.toY;
        s.swapAnim = null;
        if (this._plane) {
          const pPx = this._plane.toPx(s.px, s.py);
          this._burst.fire(pPx.x, pPx.y, [TEAL_BRIGHT, AMBER_BRIGHT, COBALT], 14);
          this._burst.ring(pPx.x, pPx.y, TEAL_BRIGHT, 46);
        }
      }
    }
  }

  busy() {
    if (!this._s) return false;
    return Boolean(this._s.swapAnim || this._burst.alive || this._dragging || this._s.t < 2.2);
  }

  _emitLearner(val = 'plot-locus') {
    this._s.locusAction = val;
    if (!this._applyingEpisodeState) {
      emitObservation(this, { control: 'locusAction', value: val, source: 'learner' });
    }
  }

  pointerDown(pt) {
    if (this._workbenchReadOnly || !this._s) return;
    for (let i = this._hitZones.length - 1; i >= 0; i--) {
      const z = this._hitZones[i];
      if (pt.x >= z.x && pt.x <= z.x + z.w && pt.y >= z.y && pt.y <= z.y + z.h) {
        if (z.kind === 'slider') {
          this._dragging = z;
          this._applySlider(z, pt.x);
          this.animateFor(5000);
          return;
        }
        if (z.kind === 'button') {
          z.onClick();
          this.animateFor(5000);
          this.requestUiUpdate?.();
          return;
        }
      }
    }

    // Direct canvas interaction on the drafting board
    const s = this._s;
    if (s.scenarioMode === 'binomial-area' && this._areaBox) {
      const b = this._areaBox;
      if (pt.x >= b.x - 16 && pt.x <= b.x + b.w + 16 && pt.y >= b.y - 24 && pt.y <= b.y + b.h + 16) {
        this._dragging = { kind: 'area-cut' };
        this._updateAreaCut(pt.x);
        this.animateFor(4000);
        return;
      }
    }

    if (this._plane && pt.x >= BOARD_X && pt.x <= BOARD_X + BOARD_W && pt.y >= BOARD_Y && pt.y <= BOARD_Y + BOARD_H) {
      this._dragging = { kind: 'plane' };
      this._applyPlaneDrag(pt);
      this.animateFor(4000);
    }
  }

  pointerMove(pt) {
    if (!this._dragging || this._workbenchReadOnly) return;
    if (this._dragging.kind === 'slider') {
      this._applySlider(this._dragging, pt.x);
    } else if (this._dragging.kind === 'area-cut') {
      this._updateAreaCut(pt.x);
    } else if (this._dragging.kind === 'plane') {
      this._applyPlaneDrag(pt);
    }
    this.animateFor(4000);
  }

  pointerUp() {
    this._dragging = null;
  }

  _updateAreaCut(px) {
    const b = this._areaBox;
    const s = this._s;
    if (!b) return;
    const total = Math.max(3, s.aVal + s.bVal);
    const frac = clamp((px - b.x) / b.w, 1 / total, (total - 1) / total);
    const nextA = clamp(Math.round(frac * total), 1, total - 1);
    if (nextA !== s.aVal) {
      s.aVal = nextA;
      s.bVal = total - nextA;
      this._emitLearner('plot-locus');
    }
  }

  _applyPlaneDrag(pt) {
    const s = this._s;
    const pl = this._plane;
    if (!pl) return;
    const g = pl.fromPx(pt.x, pt.y);
    const M = s.gridMax;
    if (s.scenarioMode === 'ordered-pair') {
      s.swapAnim = null;
      s.px = clamp(Math.round(g.x * 2) / 2, -M + 0.5, M - 0.5);
      s.py = clamp(Math.round(g.y * 2) / 2, -M + 0.5, M - 0.5);
      this._emitLearner('plot-locus');
    } else if (s.scenarioMode === 'axis-points') {
      const v = s.axisKind === 'x' ? g.x : g.y;
      s.axisVal = clamp(Math.round(v), -M + 1, M - 1);
      this._emitLearner('plot-locus');
    } else if (s.scenarioMode === 'two-var-locus') {
      const snapX = clamp(Math.round(g.x * 2) / 2, -M + 1, M - 1);
      const yVal = (s.eqC - s.eqA * snapX) / (s.eqB || 1);
      if (yVal >= -M && yVal <= M) {
        s.locusX = snapX;
        this._emitLearner('plot-locus');
      }
    } else if (s.scenarioMode === 'parallel-line') {
      const raw = s.lineKind === 'vertical' ? g.x : g.y;
      s.kLine = clamp(Math.round(raw), -M + 1, M - 1);
      this._emitLearner('plot-locus');
    } else if (s.scenarioMode === 'poly-zero') {
      const snapX = clamp(Math.round(g.x * 2) / 2, -2, 6);
      const rootX = -s.polyB / s.polyA;
      const wasZero = Math.abs(s.polyX - rootX) < 0.05;
      s.polyX = snapX;
      if (Math.abs(s.polyX - rootX) < 0.05 && !wasZero) {
        this._celebrateZero();
        this._emitLearner('sweep-halfplane');
      } else {
        this._emitLearner('plot-locus');
      }
    }
  }

  _applySlider(z, px) {
    const u = clamp01((px - z.x) / Math.max(1, z.w));
    const s = this._s;
    const M = s.gridMax;
    if (z.id === 'axisVal') {
      s.axisVal = Math.round(lerp(-M + 1, M - 1, u));
      this._emitLearner('plot-locus');
    } else if (z.id === 'locusX') {
      const minX = Math.max(-M + 1, Math.ceil((s.eqC - s.eqB * M) / Math.max(0.5, Math.abs(s.eqA))));
      const maxX = Math.min(M - 1, Math.floor((s.eqC + s.eqB * M) / Math.max(0.5, Math.abs(s.eqA))));
      const lo = Math.min(minX, maxX), hi = Math.max(minX, maxX);
      s.locusX = Math.round(lerp(lo, hi, u) * 2) / 2;
      this._emitLearner('plot-locus');
    } else if (z.id === 'kLine') {
      s.kLine = Math.round(lerp(-M + 1, M - 1, u));
      this._emitLearner('plot-locus');
    } else if (z.id === 'binomCut') {
      const total = Math.max(3, s.aVal + s.bVal);
      const nextA = clamp(Math.round(lerp(1, total - 1, u)), 1, total - 1);
      s.aVal = nextA;
      s.bVal = total - nextA;
      this._emitLearner('plot-locus');
    } else if (z.id === 'polyX') {
      const nextX = Math.round(lerp(-1, 5.5, u) * 2) / 2;
      const rootX = -s.polyB / s.polyA;
      const wasZero = Math.abs(s.polyX - rootX) < 0.05;
      s.polyX = nextX;
      if (Math.abs(s.polyX - rootX) < 0.05 && !wasZero) {
        this._celebrateZero();
        this._emitLearner('sweep-halfplane');
      } else {
        this._emitLearner('plot-locus');
      }
    }
  }

  // -------------------------------------------------------------------------
  // Shared Chrome, Drafting Board, Insight Card, Bottom Tray
  // -------------------------------------------------------------------------

  _drawShell(ctx, c, title, subtitle) {
    drawBackdrop(ctx, c, 'lab');

    // Top banner
    ctx.save();
    rr(ctx, 16, 10, W - 32, 46, 12);
    ctx.fillStyle = alpha(mix(c.bgSurface, PARCHMENT, 0.35), 0.94);
    ctx.fill();
    ctx.strokeStyle = alpha(mix(c.stroke, PARCHMENT_EDGE, 0.5), 0.72);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 28, 15);
    if (subtitle) {
      ctx.font = font(c, 600, 11.5);
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(subtitle, 28, 35);
    }
    ctx.restore();

    // Left warm drafting board
    ctx.save();
    rr(ctx, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 14);
    ctx.fillStyle = mix(c.bgSurface, PARCHMENT, 0.55);
    ctx.fill();
    ctx.strokeStyle = alpha(mix(c.stroke, AMBER, 0.35), 0.75);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Right insight card
    ctx.save();
    rr(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 14);
    ctx.fillStyle = alpha(c.bgSurface, 0.96);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Dedicated bottom control tray
    if (!this._workbenchReadOnly) {
      ctx.save();
      rr(ctx, 16, TRAY_Y, W - 32, H - TRAY_Y - 12, 12);
      ctx.fillStyle = alpha(c.raised, 0.76);
      ctx.fill();
      ctx.strokeStyle = alpha(c.stroke, 0.55);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawCoordinateGrid(ctx, c, { showQuadrants = true, highlightAxis = null } = {}) {
    const M = this._s.gridMax;
    const pad = 28;
    const gx0 = BOARD_X + pad;
    const gy0 = BOARD_Y + pad;
    const gw = BOARD_W - pad * 2;
    const gh = BOARD_H - pad * 2;
    const cx = gx0 + gw / 2;
    const cy = gy0 + gh / 2;
    const sx = gw / (2 * M);
    const sy = gh / (2 * M);

    const toPx = (x, y) => ({ x: cx + x * sx, y: cy - y * sy });
    const fromPx = (px, py) => ({ x: (px - cx) / sx, y: (cy - py) / sy });
    this._plane = { toPx, fromPx, cx, cy, sx, sy, M, gx0, gy0, gw, gh };

    ctx.save();
    rr(ctx, BOARD_X + 2, BOARD_Y + 2, BOARD_W - 4, BOARD_H - 4, 12);
    ctx.clip();

    // Gridlines
    for (let i = -M; i <= M; i++) {
      const px = cx + i * sx;
      const py = cy - i * sy;
      ctx.strokeStyle = i === 0 ? 'transparent' : alpha(mix(c.stroke, AMBER, 0.2), 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, gy0);
      ctx.lineTo(px, gy0 + gh);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx0, py);
      ctx.lineTo(gx0 + gw, py);
      ctx.stroke();
    }

    // Optional Quadrant numerals
    if (showQuadrants) {
      ctx.font = font(c, 800, 20, true);
      ctx.fillStyle = alpha(c.labelMuted, 0.22);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('I', cx + gw * 0.28, cy - gh * 0.28);
      ctx.fillText('II', cx - gw * 0.28, cy - gh * 0.28);
      ctx.fillText('III', cx - gw * 0.28, cy + gh * 0.28);
      ctx.fillText('IV', cx + gw * 0.28, cy + gh * 0.28);
    }

    // Highlighted axis glow
    if (highlightAxis === 'x') {
      ctx.strokeStyle = alpha(TEAL_BRIGHT, 0.32);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(gx0 - 6, cy);
      ctx.lineTo(gx0 + gw + 6, cy);
      ctx.stroke();
    } else if (highlightAxis === 'y') {
      ctx.strokeStyle = alpha(AMBER_BRIGHT, 0.32);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx, gy0 - 6);
      ctx.lineTo(cx, gy0 + gh + 6);
      ctx.stroke();
    }

    // Crisp X and Y axes
    const xAxisCol = highlightAxis === 'x' ? TEAL : c.label;
    const yAxisCol = highlightAxis === 'y' ? AMBER : c.label;

    ctx.strokeStyle = xAxisCol;
    ctx.lineWidth = highlightAxis === 'x' ? 3 : 2.2;
    ctx.beginPath();
    ctx.moveTo(gx0 - 6, cy);
    ctx.lineTo(gx0 + gw + 8, cy);
    ctx.stroke();

    ctx.strokeStyle = yAxisCol;
    ctx.lineWidth = highlightAxis === 'y' ? 3 : 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, gy0 + gh + 6);
    ctx.lineTo(cx, gy0 - 8);
    ctx.stroke();

    // Axis arrowheads
    const drawArrow = (x, y, dx, dy, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * 8 - dy * 4.5, y - dy * 8 + dx * 4.5);
      ctx.lineTo(x - dx * 8 + dy * 4.5, y - dy * 8 - dx * 4.5);
      ctx.closePath();
      ctx.fill();
    };
    drawArrow(gx0 + gw + 10, cy, 1, 0, xAxisCol);
    drawArrow(gx0 - 8, cy, -1, 0, xAxisCol);
    drawArrow(cx, gy0 - 10, 0, -1, yAxisCol);
    drawArrow(cx, gy0 + gh + 8, 0, 1, yAxisCol);

    // Axis ticks & numbers
    const step = M <= 6 ? 1 : 2;
    ctx.font = font(c, 700, 10.5);
    ctx.fillStyle = c.labelMuted;
    for (let i = -M; i <= M; i += step) {
      if (i === 0) continue;
      const px = cx + i * sx;
      const py = cy - i * sy;
      ctx.strokeStyle = alpha(c.label, 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, cy - 3.5);
      ctx.lineTo(px, cy + 3.5);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      if (i % 2 === 0 || M <= 5) ctx.fillText(fmtNum(i), px, cy + 6);

      ctx.beginPath();
      ctx.moveTo(cx - 3.5, py);
      ctx.lineTo(cx + 3.5, py);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      if (i % 2 === 0 || M <= 5) ctx.fillText(fmtNum(i), cx - 6, py);
    }

    // Axis names
    ctx.font = font(c, 800, 13, true);
    ctx.fillStyle = xAxisCol;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('x', gx0 + gw + 8, cy - 8);

    ctx.fillStyle = yAxisCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y', cx + 8, gy0 - 8);

    ctx.restore();
    return this._plane;
  }

  _drawProjectionGuides(ctx, pl, x, y, col) {
    const p = pl.toPx(x, y);
    const pxAxis = pl.toPx(x, 0);
    const pyAxis = pl.toPx(0, y);
    ctx.save();
    ctx.strokeStyle = alpha(col, 0.58);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(pxAxis.x, pxAxis.y);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(pyAxis.x, pyAxis.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing foot dots on axes
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(pxAxis.x, pxAxis.y, 3.6, 0, Math.PI * 2);
    ctx.arc(pyAxis.x, pyAxis.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawButton(ctx, c, x, y, w, h, label, active, onClick, accentCol = TEAL) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'button', x, y, w, h, onClick });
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

    ctx.font = font(c, 800, 12.2);
    ctx.fillStyle = active ? '#ffffff' : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  _drawSlider(ctx, c, id, x, y, w, u, label, valueText, accentCol = TEAL) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'slider', id, x, y: y - 14, w, h: 36 });
    ctx.save();
    ctx.font = font(c, 800, 11.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, y - 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = darken(accentCol, 0.1);
    ctx.fillText(valueText, x + w, y - 7);

    rr(ctx, x, y, w, 10, 5);
    ctx.fillStyle = alpha(c.stroke, 0.42);
    ctx.fill();
    rr(ctx, x, y, Math.max(10, w * clamp01(u)), 10, 5);
    ctx.fillStyle = accentCol;
    ctx.fill();

    const kx = x + w * clamp01(u);
    ctx.beginPath();
    ctx.arc(kx, y + 5, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = accentCol;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  _drawCardTitle(ctx, c, kicker, heading, col = TEAL) {
    ctx.save();
    ctx.font = font(c, 800, 10.5);
    ctx.fillStyle = col;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(kicker.toUpperCase(), CARD_X + 16, CARD_Y + 14);

    ctx.font = font(c, 800, 15.5, true);
    ctx.fillStyle = c.label;
    ctx.fillText(heading, CARD_X + 16, CARD_Y + 30);

    ctx.strokeStyle = alpha(c.stroke, 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(CARD_X + 14, CARD_Y + 54);
    ctx.lineTo(CARD_X + CARD_W - 14, CARD_Y + 54);
    ctx.stroke();
    ctx.restore();
  }

  _drawCardBox(ctx, c, y, h, accentCol, lines) {
    ctx.save();
    rr(ctx, CARD_X + 14, y, CARD_W - 28, h, 10);
    ctx.fillStyle = alpha(accentCol, 0.11);
    ctx.fill();
    ctx.strokeStyle = alpha(accentCol, 0.45);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    let cy = y + 12;
    for (const ln of lines) {
      ctx.font = font(c, ln.weight || 700, ln.size || 12, Boolean(ln.display));
      ctx.fillStyle = ln.col || c.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(ln.text, CARD_X + 24, cy);
      cy += (ln.gap || 18);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Main Draw Dispatch
  // -------------------------------------------------------------------------

  draw(ctx, c) {
    if (!this._s) this.enter();
    this._hitZones = [];
    this._plane = null;
    this._areaBox = null;

    switch (this._s.scenarioMode) {
      case 'axis-points':
        this._drawAxisPoints(ctx, c);
        break;
      case 'two-var-locus':
        this._drawTwoVarLocus(ctx, c);
        break;
      case 'parallel-line':
        this._drawParallelLine(ctx, c);
        break;
      case 'binomial-area':
        this._drawBinomialArea(ctx, c);
        break;
      case 'poly-zero':
        this._drawPolyZero(ctx, c);
        break;
      case 'ordered-pair':
      default:
        this._drawOrderedPair(ctx, c);
        break;
    }

    this._burst.draw(ctx);
  }

  // -------------------------------------------------------------------------
  // 1. Ordered Pair: P(x, y) vs Mirror Q(y, x) across y = x
  // -------------------------------------------------------------------------

  _drawOrderedPair(ctx, c) {
    const s = this._s;
    this._drawShell(
      ctx, c,
      s.scenarioTitle || 'Ordered Pairs: Why (x, y) Order Matters',
      this._workbenchReadOnly
        ? 'Compare P(x, y) with its reflection Q(y, x) across the diagonal y = x.'
        : 'Drag P(x, y) on the grid or swap coordinates to see why (x, y) and (y, x) land in different spots.'
    );

    const pl = this._drawCoordinateGrid(ctx, c, { showQuadrants: true });
    const M = s.gridMax;

    // Diagonal mirror y = x
    if (s.showMirror) {
      const d1 = pl.toPx(-M + 0.4, -M + 0.4);
      const d2 = pl.toPx(M - 0.4, M - 0.4);
      ctx.save();
      ctx.strokeStyle = alpha(AMBER, 0.55);
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(d1.x, d1.y);
      ctx.lineTo(d2.x, d2.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = font(c, 700, 11.5);
      ctx.fillStyle = AMBER;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('mirror y = x', d2.x - 4, d2.y + 18);
      ctx.restore();
    }

    const pPx = pl.toPx(s.px, s.py);
    const qPx = pl.toPx(s.py, s.px);
    const same = Math.abs(s.px - s.py) < 0.05;

    // Reflection connector between P and Q
    if (s.showMirror && !same) {
      ctx.save();
      ctx.strokeStyle = alpha(CORAL, 0.35);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pPx.x, pPx.y);
      ctx.lineTo(qPx.x, qPx.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Dashed projection guides for P
    this._drawProjectionGuides(ctx, pl, s.px, s.py, TEAL_BRIGHT);

    // Mirror ghost Q(y, x)
    if (s.showMirror && !same) {
      drawJewelPoint(ctx, c, qPx.x, qPx.y, CORAL, {
        r: 8.5,
        ghost: true,
        label: `Q${fmtPair(s.py, s.px)}`,
        labelDy: s.px >= 0 ? -22 : 22,
      });
    }

    // Active draggable jewel P(x, y)
    const pulse = 0.5 + 0.5 * Math.sin(s.t * 3.5);
    drawJewelPoint(ctx, c, pPx.x, pPx.y, TEAL, {
      r: 9.5,
      pulse,
      label: `P${fmtPair(s.px, s.py)}`,
      labelDy: s.py >= 0 ? -22 : 22,
    });

    // Right-hand Insight Card
    const qP = quadrantInfo(s.px, s.py);
    const qQ = quadrantInfo(s.py, s.px);
    this._drawCardTitle(ctx, c, 'Coordinate Insight', 'Order Matters!', TEAL);

    this._drawCardBox(ctx, c, CARD_Y + 68, 78, TEAL, [
      { text: `Active Point  P${fmtPair(s.px, s.py)}`, size: 13.5, weight: 800, col: TEAL, gap: 20 },
      { text: `x = ${fmtNum(s.px)} (horizontal),  y = ${fmtNum(s.py)}`, size: 11.2, weight: 600, col: c.labelMuted, gap: 18 },
      { text: qP.label, size: 11.8, weight: 800, col: c.label, gap: 18 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 158, 78, CORAL, [
      { text: `Swapped Ghost  Q${fmtPair(s.py, s.px)}`, size: 13.5, weight: 800, col: CORAL, gap: 20 },
      { text: `x = ${fmtNum(s.py)} (horizontal),  y = ${fmtNum(s.px)}`, size: 11.2, weight: 600, col: c.labelMuted, gap: 18 },
      { text: qQ.label, size: 11.8, weight: 800, col: c.label, gap: 18 },
    ]);

    const verdictBg = same ? EMERALD : AMBER;
    this._drawCardBox(ctx, c, CARD_Y + 248, 92, verdictBg, [
      { text: same ? 'Special Case: x = y' : `P ${NEQ} Q (Different Points!)`, size: 12.8, weight: 800, col: verdictBg, gap: 20 },
      { text: same ? 'Only on the mirror line y = x' : 'First number = horizontal (x)', size: 11.2, weight: 600, col: c.label, gap: 17 },
      { text: same ? 'does swapping keep P fixed.' : 'Second number = vertical (y)', size: 11.2, weight: 600, col: c.label, gap: 17 },
      { text: same ? 'Try dragging off y = x!' : 'Swapping reflects across y = x.', size: 11, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    // Bottom tray controls
    this._drawButton(
      ctx, c, 28, TRAY_Y + 18, 232, 40,
      'Swap (x, y) <-> (y, x)',
      Boolean(s.swapAnim),
      () => {
        this._startSwap();
        this._emitLearner('sweep-halfplane');
      },
      TEAL
    );
    this._drawButton(
      ctx, c, 274, TRAY_Y + 18, 186, 40,
      s.showMirror ? 'Mirror y = x: ON' : 'Mirror y = x: OFF',
      s.showMirror,
      () => {
        s.showMirror = !s.showMirror;
        this._emitLearner('plot-locus');
      },
      AMBER
    );
    this._drawButton(
      ctx, c, 474, TRAY_Y + 18, 178, 40,
      'Reset to (3, -2)',
      false,
      () => {
        s.swapAnim = null;
        s.px = 3;
        s.py = -2;
        this._emitLearner('grid-ready');
      },
      COBALT
    );
  }

  // -------------------------------------------------------------------------
  // 2. Axis Points: (a, 0) on X-axis vs (0, b) on Y-axis
  // -------------------------------------------------------------------------

  _drawAxisPoints(ctx, c) {
    const s = this._s;
    const isX = s.axisKind === 'x';
    const val = s.axisVal;
    const ax = isX ? val : 0;
    const ay = isX ? 0 : val;
    const gx = isX ? 0 : val;
    const gy = isX ? val : 0;

    this._drawShell(
      ctx, c,
      s.scenarioTitle || 'Axis Points: (a, 0) on X-Axis vs (0, b) on Y-Axis',
      this._workbenchReadOnly
        ? 'Notice which coordinate is zero on each axis.'
        : 'Slide the point and toggle X-axis vs Y-axis so you never confuse (4, 0) with (0, 4)!'
    );

    const pl = this._drawCoordinateGrid(ctx, c, { showQuadrants: true, highlightAxis: s.axisKind });

    // Ghost swapped point on the other axis
    if (val !== 0) {
      const gPx = pl.toPx(gx, gy);
      drawJewelPoint(ctx, c, gPx.x, gPx.y, isX ? AMBER : TEAL, {
        r: 8.5,
        ghost: true,
        label: fmtPair(gx, gy),
        labelDx: isX ? 34 : 0,
        labelDy: isX ? 0 : -22,
      });
    }

    // Active axis point
    const aPx = pl.toPx(ax, ay);
    const activeCol = isX ? TEAL : AMBER;
    drawJewelPoint(ctx, c, aPx.x, aPx.y, activeCol, {
      r: 10,
      pulse: 0.5 + 0.5 * Math.sin(s.t * 3.8),
      label: `P${fmtPair(ax, ay)}`,
      labelDx: isX ? 0 : 38,
      labelDy: isX ? -24 : 0,
    });

    // Right-hand Insight Card
    this._drawCardTitle(ctx, c, 'Axis Rule', isX ? 'On the X-Axis' : 'On the Y-Axis', activeCol);

    this._drawCardBox(ctx, c, CARD_Y + 68, 86, activeCol, [
      { text: `Active Point: ${fmtPair(ax, ay)}`, size: 14, weight: 800, col: activeCol, gap: 22 },
      { text: isX ? 'y-coordinate is ALWAYS 0' : 'x-coordinate is ALWAYS 0', size: 12, weight: 800, col: c.label, gap: 19 },
      { text: isX ? 'Moves left/right only (no height)' : 'Moves up/down only (no shift)', size: 11.2, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 168, 76, isX ? AMBER : TEAL, [
      { text: `Compare Ghost: ${fmtPair(gx, gy)}`, size: 13, weight: 800, col: isX ? AMBER : TEAL, gap: 20 },
      { text: isX ? 'That ghost lies on the Y-axis!' : 'That ghost lies on the X-axis!', size: 11.4, weight: 700, col: c.label, gap: 17 },
      { text: val === 0 ? 'At (0, 0) both axes meet.' : `${fmtPair(ax, ay)} ${NEQ} ${fmtPair(gx, gy)}`, size: 11.4, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 258, 82, COBALT, [
      { text: 'Quick Memory Trick', size: 12.2, weight: 800, col: COBALT, gap: 19 },
      { text: 'X-axis -> (a, 0)  [y = 0]', size: 11.6, weight: 700, col: c.label, gap: 17 },
      { text: 'Y-axis -> (0, b)  [x = 0]', size: 11.6, weight: 700, col: c.label, gap: 17 },
    ]);

    // Bottom control tray
    const M = s.gridMax;
    const u = (val - (-M + 1)) / Math.max(1, 2 * (M - 1));
    this._drawSlider(
      ctx, c, 'axisVal', 28, TRAY_Y + 38, 330, u,
      isX ? 'Slide a along X-axis (a, 0)' : 'Slide b along Y-axis (0, b)',
      fmtPair(ax, ay),
      activeCol
    );
    this._drawButton(
      ctx, c, 382, TRAY_Y + 18, 130, 40,
      'X-Axis (a, 0)',
      isX,
      () => {
        s.axisKind = 'x';
        this._emitLearner('plot-locus');
      },
      TEAL
    );
    this._drawButton(
      ctx, c, 522, TRAY_Y + 18, 130, 40,
      'Y-Axis (0, b)',
      !isX,
      () => {
        s.axisKind = 'y';
        this._emitLearner('sweep-halfplane');
      },
      AMBER
    );
  }

  // -------------------------------------------------------------------------
  // 3. Two-Variable Linear Locus: 2x + y = 6
  // -------------------------------------------------------------------------

  _drawTwoVarLocus(ctx, c) {
    const s = this._s;
    const { eqA, eqB, eqC, eqText } = s;
    const M = s.gridMax;
    const px = s.locusX;
    const py = Math.round(((eqC - eqA * px) / (eqB || 1)) * 100) / 100;

    this._drawShell(
      ctx, c,
      s.scenarioTitle || `Linear Equation Locus: ${eqText}`,
      this._workbenchReadOnly
        ? 'Every bead on the glowing line satisfies the equation.'
        : 'Drag the glowing bead along the line to see infinitely many (x, y) solutions!'
    );

    const pl = this._drawCoordinateGrid(ctx, c, { showQuadrants: false });

    // Glowing line clipped to board
    ctx.save();
    rr(ctx, BOARD_X + 2, BOARD_Y + 2, BOARD_W - 4, BOARD_H - 4, 12);
    ctx.clip();

    const p1 = pl.toPx(-M, (eqC - eqA * (-M)) / (eqB || 1));
    const p2 = pl.toPx(M, (eqC - eqA * M) / (eqB || 1));

    ctx.strokeStyle = alpha(TEAL_BRIGHT, 0.25);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // Solution beads along integer x values
    const beads = [];
    for (let xi = -M; xi <= M; xi++) {
      const yi = (eqC - eqA * xi) / (eqB || 1);
      if (yi >= -M && yi <= M && Math.abs(yi - Math.round(yi)) < 1e-6) {
        beads.push({ x: xi, y: Math.round(yi) });
        if (Math.hypot(xi - px, yi - py) > 0.35) {
          const bp = pl.toPx(xi, yi);
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = AMBER_BRIGHT;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Projection guides + active draggable bead
    this._drawProjectionGuides(ctx, pl, px, py, TEAL_BRIGHT);
    const curPx = pl.toPx(px, py);
    drawJewelPoint(ctx, c, curPx.x, curPx.y, TEAL, {
      r: 9.5,
      pulse: 0.5 + 0.5 * Math.sin(s.t * 3.5),
      label: fmtPair(px, py),
      labelDx: 34,
      labelDy: -22,
    });

    // Right-hand Insight Card
    this._drawCardTitle(ctx, c, 'Live Equation Check', eqText, TEAL);

    const lhs = Math.round((eqA * px + eqB * py) * 100) / 100;
    const checkLine = `${eqA}(${fmtNum(px)}) + ${eqB === 1 ? '' : eqB + '('}${fmtNum(py)}${eqB === 1 ? '' : ')'} = ${fmtNum(lhs)}`;
    this._drawCardBox(ctx, c, CARD_Y + 68, 92, EMERALD, [
      { text: `Test Bead: ${fmtPair(px, py)}`, size: 13.5, weight: 800, col: TEAL, gap: 22 },
      { text: checkLine, size: 13.2, weight: 800, col: c.label, gap: 22 },
      { text: 'LHS = RHS  (Valid Solution!)', size: 11.8, weight: 800, col: EMERALD, gap: 16 },
    ]);

    // Mini solution table
    const sampleRows = beads.slice(0, 4).map((b) => ({
      text: `x = ${fmtNum(b.x)},  y = ${fmtNum(b.y)}   ->  ${fmtPair(b.x, b.y)}`,
      size: 11.2,
      weight: Math.abs(b.x - px) < 0.05 ? 800 : 600,
      col: Math.abs(b.x - px) < 0.05 ? TEAL : c.label,
      gap: 17,
    }));
    this._drawCardBox(ctx, c, CARD_Y + 172, 100, AMBER, [
      { text: 'Integer Solution Beads', size: 12, weight: 800, col: AMBER, gap: 19 },
      ...sampleRows,
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 284, 58, COBALT, [
      { text: 'Infinitely Many Solutions', size: 11.8, weight: 800, col: COBALT, gap: 17 },
      { text: 'Every point on the line works!', size: 11, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    // Bottom tray
    const minX = Math.max(-M + 1, Math.ceil((eqC - eqB * M) / Math.max(0.5, Math.abs(eqA))));
    const maxX = Math.min(M - 1, Math.floor((eqC + eqB * M) / Math.max(0.5, Math.abs(eqA))));
    const lo = Math.min(minX, maxX), hi = Math.max(minX, maxX);
    const u = (px - lo) / Math.max(1, hi - lo);
    this._drawSlider(
      ctx, c, 'locusX', 28, TRAY_Y + 38, 430, u,
      'Slide x along the line to trace solutions',
      fmtPair(px, py),
      TEAL
    );
    this._drawButton(
      ctx, c, 480, TRAY_Y + 18, 172, 40,
      'Jump to Intercept',
      Math.abs(py) < 0.05,
      () => {
        s.locusX = eqC / (eqA || 1);
        const pt = pl.toPx(s.locusX, 0);
        this._burst.fire(pt.x, pt.y, [TEAL_BRIGHT, AMBER_BRIGHT], 14);
        this._emitLearner('sweep-halfplane');
      },
      AMBER
    );
  }

  // -------------------------------------------------------------------------
  // 4. Parallel Line: x = k (vertical) vs y = k (horizontal)
  // -------------------------------------------------------------------------

  _drawParallelLine(ctx, c) {
    const s = this._s;
    const isVert = s.lineKind === 'vertical';
    const k = s.kLine;
    const M = s.gridMax;
    const eqStr = isVert ? `x = ${fmtNum(k)}` : `y = ${fmtNum(k)}`;
    const activeCol = isVert ? TEAL : AMBER;

    this._drawShell(
      ctx, c,
      s.scenarioTitle || `Parallel Rail: ${eqStr}`,
      this._workbenchReadOnly
        ? 'See which axis stays parallel when one variable is fixed.'
        : 'Toggle x = k vs y = k and drag the k slider to slide the glowing rail!'
    );

    const pl = this._drawCoordinateGrid(ctx, c, {
      showQuadrants: false,
      highlightAxis: isVert ? 'y' : 'x',
    });

    // Glowing rail
    ctx.save();
    rr(ctx, BOARD_X + 2, BOARD_Y + 2, BOARD_W - 4, BOARD_H - 4, 12);
    ctx.clip();
    const p1 = isVert ? pl.toPx(k, -M) : pl.toPx(-M, k);
    const p2 = isVert ? pl.toPx(k, M) : pl.toPx(M, k);

    ctx.strokeStyle = alpha(activeCol, 0.25);
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = activeCol;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();

    // 3 collinear sample beads
    const samples = [-3, 0, 3];
    for (const v of samples) {
      const bx = isVert ? k : v;
      const by = isVert ? v : k;
      const bp = pl.toPx(bx, by);
      drawJewelPoint(ctx, c, bp.x, bp.y, activeCol, {
        r: v === 0 ? 9 : 6.5,
        pulse: v === 0 ? 0.5 + 0.5 * Math.sin(s.t * 3.5) : 0,
        label: fmtPair(bx, by),
        labelDx: isVert ? (k > 2 ? -42 : 42) : 0,
        labelDy: isVert ? 0 : (k > 2 ? 22 : -22),
      });
    }

    // Right-hand Insight Card
    this._drawCardTitle(ctx, c, '2D Linear Rail', eqStr, activeCol);

    this._drawCardBox(ctx, c, CARD_Y + 68, 92, activeCol, [
      { text: isVert ? `x + 0y = ${fmtNum(k)}` : `0x + y = ${fmtNum(k)}`, size: 14, weight: 800, col: activeCol, gap: 22 },
      { text: isVert ? 'Vertical Line' : 'Horizontal Line', size: 13, weight: 800, col: c.label, gap: 19 },
      { text: isVert ? 'Parallel to the Y-axis!' : 'Parallel to the X-axis!', size: 12, weight: 800, col: EMERALD, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 172, 92, COBALT, [
      { text: 'Collinear Sample Points', size: 12, weight: 800, col: COBALT, gap: 19 },
      ...samples.map((v) => ({
        text: isVert ? `(${fmtNum(k)}, ${fmtNum(v)})  ->  x stays ${fmtNum(k)}` : `(${fmtNum(v)}, ${fmtNum(k)})  ->  y stays ${fmtNum(k)}`,
        size: 11.4,
        weight: 600,
        col: c.label,
        gap: 17,
      })),
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 276, 66, AMBER, [
      { text: 'Key Takeaway', size: 11.8, weight: 800, col: AMBER, gap: 18 },
      { text: isVert ? 'x is fixed; y can be any value.' : 'y is fixed; x can be any value.', size: 11.2, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    // Bottom tray
    const u = (k - (-M + 1)) / Math.max(1, 2 * (M - 1));
    this._drawSlider(ctx, c, 'kLine', 28, TRAY_Y + 38, 330, u, `Slide constant k (${eqStr})`, `k = ${fmtNum(k)}`, activeCol);
    this._drawButton(
      ctx, c, 382, TRAY_Y + 18, 130, 40,
      'x = k (Vertical)',
      isVert,
      () => {
        s.lineKind = 'vertical';
        this._emitLearner('plot-locus');
      },
      TEAL
    );
    this._drawButton(
      ctx, c, 522, TRAY_Y + 18, 130, 40,
      'y = k (Horiz.)',
      !isVert,
      () => {
        s.lineKind = 'horizontal';
        this._emitLearner('sweep-halfplane');
      },
      AMBER
    );
  }

  // -------------------------------------------------------------------------
  // 5. Binomial Area Model: (a + b)^2 = a^2 + 2ab + b^2
  // -------------------------------------------------------------------------

  _drawBinomialArea(ctx, c) {
    const s = this._s;
    const { varA, varB, aVal, bVal, highlight2ab } = s;
    const total = aVal + bVal;
    const a2 = aVal * aVal;
    const ab = aVal * bVal;
    const b2 = bVal * bVal;
    const full = total * total;

    this._drawShell(
      ctx, c,
      s.scenarioTitle || `Binomial Area: (${varA} + ${varB})${SUP2} = ${varA}${SUP2} + 2${varA}${varB} + ${varB}${SUP2}`,
      this._workbenchReadOnly
        ? 'Count all four tactile tiles inside the (a + b) square.'
        : 'Drag the cut slider to resize a and b — watch why the two amber ab tiles never disappear!'
    );

    // Tactile square on left drafting board
    const sqSize = 264;
    const sx = BOARD_X + Math.round((BOARD_W - sqSize) / 2) + 8;
    const sy = BOARD_Y + 56;
    this._areaBox = { x: sx, y: sy, w: sqSize, h: sqSize };

    const wA = Math.round((aVal / total) * sqSize);
    const wB = sqSize - wA;
    const pulse = highlight2ab ? 0.5 + 0.5 * Math.sin(s.t * 4.5) : 0;

    drawShadow(ctx, c, sx + sqSize / 2, sy + sqSize + 10, sqSize * 0.48, 7);

    const drawTile = (x, y, w, h, fillCol, title, sub, glow = false) => {
      ctx.save();
      if (glow) {
        rr(ctx, x - 3, y - 3, w + 6, h + 6, 9);
        ctx.fillStyle = alpha(AMBER_BRIGHT, 0.25 + pulse * 0.2);
        ctx.fill();
      }
      rr(ctx, x + 2, y + 2, w - 4, h - 4, 7);
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Tactile bottom bevel
      ctx.save();
      rr(ctx, x + 2, y + 2, w - 4, h - 4, 7);
      ctx.clip();
      ctx.fillStyle = darken(fillCol, 0.16);
      ctx.fillRect(x, y + h - 10, w, 10);
      // Gloss sheen top
      ctx.fillStyle = alpha('#ffffff', 0.22);
      ctx.fillRect(x + 6, y + 5, w - 12, 6);
      ctx.restore();

      rr(ctx, x + 2, y + 2, w - 4, h - 4, 7);
      ctx.strokeStyle = glow ? darken(AMBER, 0.25) : darken(fillCol, 0.28);
      ctx.lineWidth = glow ? 2.8 : 2;
      ctx.stroke();

      if (w >= 38 && h >= 34) {
        ctx.font = font(c, 800, w >= 72 ? 17 : 13.5, true);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, x + w / 2, y + h / 2 - (sub && h >= 54 ? 9 : 0));
        if (sub && h >= 54) {
          ctx.font = font(c, 700, 12);
          ctx.fillStyle = alpha('#ffffff', 0.9);
          ctx.fillText(sub, x + w / 2, y + h / 2 + 11);
        }
      }
      ctx.restore();
    };

    // 4 Tiles: a^2 (teal), ab (amber), ab (amber), b^2 (coral)
    drawTile(sx, sy, wA, wA, TEAL_BRIGHT, `${varA}${SUP2}`, `= ${a2}`);
    drawTile(sx + wA, sy, wB, wA, AMBER_BRIGHT, `${varA}${varB}`, `= ${ab}`, highlight2ab);
    drawTile(sx, sy + wA, wA, wB, AMBER_BRIGHT, `${varA}${varB}`, `= ${ab}`, highlight2ab);
    drawTile(sx + wA, sy + wA, wB, wB, CORAL, `${varB}${SUP2}`, `= ${b2}`);

    // Dimension labels on top & left
    ctx.save();
    ctx.font = font(c, 800, 13);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = TEAL;
    ctx.fillText(`${varA} = ${aVal}`, sx + wA / 2, sy - 10);
    ctx.fillStyle = CORAL;
    ctx.fillText(`${varB} = ${bVal}`, sx + wA + wB / 2, sy - 10);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAL;
    ctx.fillText(`${varA}`, sx - 12, sy + wA / 2);
    ctx.fillStyle = CORAL;
    ctx.fillText(`${varB}`, sx - 12, sy + wA + wB / 2);

    // Cut handle line
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx + wA, sy - 6);
    ctx.lineTo(sx + wA, sy + sqSize + 4);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!this._workbenchReadOnly) {
      ctx.beginPath();
      ctx.arc(sx + wA, sy, 9, 0, Math.PI * 2);
      ctx.fillStyle = COBALT;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.restore();

    // Right-hand Insight Card
    this._drawCardTitle(ctx, c, 'Tile Area Proof', `(${varA} + ${varB})${SUP2} = ${full}`, TEAL);

    this._drawCardBox(ctx, c, CARD_Y + 68, 108, TEAL, [
      { text: `${varA}${SUP2} (Teal square) = ${a2}`, size: 12, weight: 800, col: TEAL, gap: 20 },
      { text: `2${varA}${varB} (2 Amber tiles) = ${2 * ab}`, size: 12, weight: 800, col: AMBER, gap: 20 },
      { text: `${varB}${SUP2} (Coral square) = ${b2}`, size: 12, weight: 800, col: CORAL, gap: 22 },
      { text: `Total = ${a2} + ${2 * ab} + ${b2} = ${full}`, size: 12.6, weight: 800, col: c.label, gap: 18 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 188, 92, CORAL, [
      { text: `Common Trap: ${varA}${SUP2} + ${varB}${SUP2}`, size: 12.2, weight: 800, col: CORAL, gap: 20 },
      { text: `${a2} + ${b2} = ${a2 + b2}  ${NEQ}  ${full}`, size: 13.5, weight: 800, col: c.label, gap: 22 },
      { text: `Missing the 2${varA}${varB} = ${2 * ab} tiles!`, size: 11.6, weight: 800, col: AMBER, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 292, 50, EMERALD, [
      { text: `(${varA}+${varB})${SUP2} = ${varA}${SUP2} + 2${varA}${varB} + ${varB}${SUP2}`, size: 12.4, weight: 800, col: EMERALD, gap: 16 },
    ]);

    // Bottom tray
    const u = (aVal - 1) / Math.max(1, total - 2);
    this._drawSlider(ctx, c, 'binomCut', 28, TRAY_Y + 38, 380, u, `Slide Cut (${varA} + ${varB} = ${total})`, `${varA} = ${aVal}, ${varB} = ${bVal}`, TEAL);
    this._drawButton(
      ctx, c, 434, TRAY_Y + 18, 218, 40,
      highlight2ab ? 'Missing 2ab Glow: ON' : 'Highlight Missing 2ab',
      highlight2ab,
      () => {
        s.highlight2ab = !s.highlight2ab;
        if (s.highlight2ab) {
          this._burst.fire(sx + wA + wB / 2, sy + wA / 2, [AMBER_BRIGHT, TEAL_BRIGHT], 14);
        }
        this._emitLearner(s.highlight2ab ? 'sweep-halfplane' : 'plot-locus');
      },
      AMBER
    );
  }

  // -------------------------------------------------------------------------
  // 6. Polynomial Zero: p(x) = 2x - 6
  // -------------------------------------------------------------------------

  _drawPolyZero(ctx, c) {
    const s = this._s;
    const { polyA, polyB, polyText } = s;
    const M = s.gridMax;
    const px = s.polyX;
    const py = Math.round((polyA * px + polyB) * 100) / 100;
    const rootX = -polyB / polyA;
    const isZero = Math.abs(py) < 0.05;

    this._drawShell(
      ctx, c,
      s.scenarioTitle || `Polynomial Zero Explorer: ${polyText}`,
      this._workbenchReadOnly
        ? 'Compare the y-intercept p(0) against the zero where p(x) = 0.'
        : 'Slide the x bead along the glowing line until p(x) hits 0 on the X-axis!'
    );

    const pl = this._drawCoordinateGrid(ctx, c, { showQuadrants: false, highlightAxis: isZero ? 'x' : null });

    // Glowing polynomial line
    ctx.save();
    rr(ctx, BOARD_X + 2, BOARD_Y + 2, BOARD_W - 4, BOARD_H - 4, 12);
    ctx.clip();
    const p1 = pl.toPx(-M, polyA * (-M) + polyB);
    const p2 = pl.toPx(M, polyA * M + polyB);

    ctx.strokeStyle = alpha(COBALT, 0.22);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = COBALT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();

    // Y-intercept (constant term) at (0, polyB)
    if (Math.abs(polyB) <= M) {
      const yInt = pl.toPx(0, polyB);
      drawJewelPoint(ctx, c, yInt.x, yInt.y, AMBER, {
        r: 7.5,
        label: `p(0)=${fmtNum(polyB)}`,
        labelDx: 48,
        labelDy: -6,
      });
    }

    // Target X-intercept (Zero) marker
    if (Math.abs(rootX) <= M) {
      const rPx = pl.toPx(rootX, 0);
      drawJewelPoint(ctx, c, rPx.x, rPx.y, EMERALD, {
        r: isZero ? 10.5 : 8,
        ghost: !isZero,
        pulse: isZero ? 0.6 + 0.4 * Math.sin(s.t * 5) : 0,
        label: isZero ? `ZERO (${fmtNum(rootX)}, 0)!` : `(${fmtNum(rootX)}, 0)`,
        labelDx: 0,
        labelDy: -24,
      });
    }

    // Active sliding bead P(x, p(x))
    const clampedY = clamp(py, -M, M);
    if (!isZero) {
      this._drawProjectionGuides(ctx, pl, px, clampedY, COBALT);
      const curPx = pl.toPx(px, clampedY);
      drawJewelPoint(ctx, c, curPx.x, curPx.y, COBALT, {
        r: 9.5,
        pulse: 0.5 + 0.5 * Math.sin(s.t * 3.5),
        label: fmtPair(px, py),
        labelDx: -42,
        labelDy: -18,
      });
    }

    // Right-hand Insight Card
    this._drawCardTitle(ctx, c, 'Polynomial Value', polyText, isZero ? EMERALD : COBALT);

    const evalCol = isZero ? EMERALD : COBALT;
    const signStr = polyB < 0 ? `${MINUS} ${Math.abs(polyB)}` : `+ ${polyB}`;
    this._drawCardBox(ctx, c, CARD_Y + 68, 92, evalCol, [
      { text: `x = ${fmtNum(px)}`, size: 13.5, weight: 800, col: evalCol, gap: 20 },
      { text: `p(${fmtNum(px)}) = ${polyA}(${fmtNum(px)}) ${signStr} = ${fmtNum(py)}`, size: 12.2, weight: 800, col: c.label, gap: 22 },
      { text: isZero ? 'ZERO FOUND! p(x) = 0' : 'Not zero yet — slide toward 0', size: 11.6, weight: 800, col: isZero ? EMERALD : c.labelMuted, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 172, 76, AMBER, [
      { text: `Constant Term: p(0) = ${fmtNum(polyB)}`, size: 12.2, weight: 800, col: AMBER, gap: 20 },
      { text: `Y-intercept is (0, ${fmtNum(polyB)})`, size: 11.4, weight: 600, col: c.label, gap: 17 },
      { text: 'This is NOT the zero of p(x)!', size: 11, weight: 700, col: CORAL, gap: 16 },
    ]);

    this._drawCardBox(ctx, c, CARD_Y + 260, 82, EMERALD, [
      { text: `Zero of p(x): x = ${fmtNum(rootX)}`, size: 12.4, weight: 800, col: EMERALD, gap: 19 },
      { text: `X-intercept is (${fmtNum(rootX)}, 0)`, size: 11.4, weight: 600, col: c.label, gap: 17 },
      { text: 'Zero = input x where output is 0.', size: 11, weight: 600, col: c.labelMuted, gap: 16 },
    ]);

    // Bottom tray
    const u = (px - (-1)) / 6.5;
    this._drawSlider(ctx, c, 'polyX', 28, TRAY_Y + 38, 430, u, 'Slide x bead along p(x)', `x = ${fmtNum(px)}, p(x) = ${fmtNum(py)}`, evalCol);
    this._drawButton(
      ctx, c, 480, TRAY_Y + 18, 172, 40,
      isZero ? 'At Zero (3, 0)!' : 'Slide to Zero',
      isZero,
      () => {
        s.polyX = rootX;
        this._celebrateZero();
        this._emitLearner('sweep-halfplane');
      },
      EMERALD
    );
  }
}

export default CartesianPlaneBench;
