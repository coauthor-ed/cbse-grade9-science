// ClumpLabScene - Interactive Socratic episode lab for tissues L01
// ("Why doesn't adding more identical cells solve every problem?").
// Reuses TissueArt.js / CellWorld.js / PlantArt.js with real SvgScene play() + animate() motion:
// live food delivery vs starvation in clumps, conflicting vs aligned muscle contractions,
// tight vs leaky outer cover, and nerve pulses travelling vs dead-ending.
import { SvgScene, chip } from 'simulations/base/kit/SimSvg.js';
import { ease } from 'simulations/base/kit/SimAnim.js';
import { PLANT_COLOR_MAP, anim } from '../shared/PlantArt.js';
import { cwFrame, depthField, T, mx, n1, rnd } from '../shared/CellWorld.js';
import {
  taDefs,
  amoeba,
  spindle,
  neuron,
  columnar,
  MUSC_D,
  NERVE,
  NERVE_D,
  LINE,
  LINE_D,
} from '../shared/TissueArt.js';

const W_ = T('elev-peak');
const INK = T('strata-6');
const OK_C = T('series-3');
const WARN_C = T('series-2');
const BAD_C = T('series-6');
const FOOD_C = T('chloro');
const GOLD_C = T('gold');

const SETUPS = ['One cell', 'Identical clump', 'Random mix', 'Grouped tissues'];

const OBS_SETUP = {
  'One cell': {
    en: 'One amoeba handles food, waste, and movement at its own surface, but only at single-cell scale.',
  },
  'Identical clump': {
    en: 'In a clump of identical cells, inner cells are starved of food, pulls cancel out, and outer cells stay amoeba-like.',
  },
  'Random mix': {
    en: 'Mixing unlike cells randomly leaves gaps in the outer cover, broken signals, and uncoordinated pulls.',
  },
  'Grouped tissues': {
    en: 'Grouping similar cells by job gives a tight protective cover, steady food uptake, strong pull, and fast signals.',
  },
};

const METRICS = {
  'One cell': [
    ['Cover', 0.45, WARN_C, '~'],
    ['Food', 0.58, OK_C, '~'],
    ['Pull', 0.22, WARN_C, '~'],
    ['Signal', 0.12, BAD_C, '×'],
  ],
  'Identical clump': [
    ['Cover', 0.2, BAD_C, '×'],
    ['Food', 0.14, BAD_C, '×'],
    ['Pull', 0.16, BAD_C, '×'],
    ['Signal', 0.1, BAD_C, '×'],
  ],
  'Random mix': [
    ['Cover', 0.24, BAD_C, '×'],
    ['Food', 0.28, WARN_C, '~'],
    ['Pull', 0.2, BAD_C, '×'],
    ['Signal', 0.18, BAD_C, '×'],
  ],
  'Grouped tissues': [
    ['Cover', 0.96, OK_C, '✓'],
    ['Food', 0.94, OK_C, '✓'],
    ['Pull', 0.96, OK_C, '✓'],
    ['Signal', 0.95, OK_C, '✓'],
  ],
};

const unit = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const mixN = (a, b, t) => a + (b - a) * t;
const seg = (u, a, b) => unit((u - a) / (b - a));

function arrow(x0, y0, x1, y1, col, w = 3, op = 1) {
  if (op <= 0.01) return '';
  const a = Math.atan2(y1 - y0, x1 - x0);
  const h = 3.5 + w * 2;
  return (
    `<g opacity="${n1(op)}">` +
    `<path d="M${n1(x0)} ${n1(y0)}L${n1(x1 - Math.cos(a) * h * 0.6)} ${n1(y1 - Math.sin(a) * h * 0.6)}" ` +
    `style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round"/>` +
    `<path d="M${n1(x1)} ${n1(y1)}L${n1(x1 - Math.cos(a - 0.45) * h)} ${n1(y1 - Math.sin(a - 0.45) * h)}` +
    `L${n1(x1 - Math.cos(a + 0.45) * h)} ${n1(y1 - Math.sin(a + 0.45) * h)}Z" style="fill:${col}"/>` +
    `</g>`
  );
}

function miniAmoeba(cx, cy, r, seed, dim = false) {
  const q = rnd(seed);
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rad = r * (0.84 + q() * 0.28);
    pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
  }
  let d = `M${n1((pts[7][0] + pts[0][0]) / 2)} ${n1((pts[7][1] + pts[0][1]) / 2)}`;
  for (let i = 0; i < 8; i++) {
    const nxt = pts[(i + 1) % 8];
    d += `Q${n1(pts[i][0])} ${n1(pts[i][1])} ${n1((pts[i][0] + nxt[0]) / 2)} ${n1((pts[i][1] + nxt[1]) / 2)}`;
  }
  d += 'Z';
  const bodyFill = dim ? mx('strata-3', W_, 52) : mx('series-1', W_, 46);
  const bodyStroke = dim ? mx('strata-4', INK, 55) : mx('series-1', INK, 55);
  const nucFill = dim ? mx('strata-4', INK, 45) : T('series-5');
  return (
    `<path d="${d}" style="fill:${bodyFill};stroke:${bodyStroke};stroke-width:1.6"/>` +
    `<circle cx="${n1(cx + r * 0.1)}" cy="${n1(cy - r * 0.05)}" r="${n1(r * 0.26)}" style="fill:${nucFill}"/>`
  );
}

function foodBit(x, y, r = 5.5, op = 1) {
  if (op <= 0.01) return '';
  return (
    `<g opacity="${n1(op)}">` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" style="fill:url(#cw-chl) ${FOOD_C};stroke:${mx('chloro', INK, 58)};stroke-width:1.4"/>` +
    `<circle cx="${n1(x - r * 0.28)}" cy="${n1(y - r * 0.28)}" r="${n1(r * 0.28)}" style="fill:${W_};opacity:.7"/>` +
    `</g>`
  );
}

function hazardDrop(x, y, r = 5, op = 1) {
  if (op <= 0.01) return '';
  return (
    `<g opacity="${n1(op)}">` +
    `<path d="M${n1(x)} ${n1(y - r * 1.35)}C${n1(x + r * 0.9)} ${n1(y - r * 0.1)} ${n1(x + r)} ${n1(y + r * 0.85)} ${n1(x)} ${n1(y + r)}` +
    `C${n1(x - r)} ${n1(y + r * 0.85)} ${n1(x - r * 0.9)} ${n1(y - r * 0.1)} ${n1(x)} ${n1(y - r * 1.35)}Z" ` +
    `style="fill:${BAD_C};stroke:${mx('series-6', INK, 58)};stroke-width:1.3"/>` +
    `</g>`
  );
}

function crossMark(x, y, r = 7, col = BAD_C, op = 1) {
  if (op <= 0.01) return '';
  return (
    `<g opacity="${n1(op)}">` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r + 3)}" style="fill:${W_};stroke:${col};stroke-width:2"/>` +
    `<path d="M${n1(x - r * 0.55)} ${n1(y - r * 0.55)}L${n1(x + r * 0.55)} ${n1(y + r * 0.55)}` +
    `M${n1(x + r * 0.55)} ${n1(y - r * 0.55)}L${n1(x - r * 0.55)} ${n1(y + r * 0.55)}" ` +
    `style="fill:none;stroke:${col};stroke-width:2.4;stroke-linecap:round"/>` +
    `</g>`
  );
}

function pulseSpark(x, y, r = 7, op = 1) {
  if (op <= 0.01) return '';
  return (
    `<g opacity="${n1(op)}">` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r * 1.8)}" style="fill:${GOLD_C};opacity:.32"/>` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" style="fill:${W_};stroke:${NERVE_D};stroke-width:2.2"/>` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r * 0.45)}" style="fill:${GOLD_C}"/>` +
    `</g>`
  );
}

/** Cubic Bezier point along neuron()'s exact axon curve from (x, y) to to[0..1] at scale s. */
function axonPoint(x, y, s, to, u) {
  const mx1 = x + (to[0] - x) * 0.33;
  const my1 = y + (to[1] - y) * 0.33 - 18 * s;
  const mx2 = x + (to[0] - x) * 0.66;
  const my2 = y + (to[1] - y) * 0.66 + 18 * s;
  const v = 1 - u;
  return [
    v * v * v * x + 3 * v * v * u * mx1 + 3 * v * u * u * mx2 + u * u * u * to[0],
    v * v * v * y + 3 * v * v * u * my1 + 3 * v * u * u * my2 + u * u * u * to[1],
  ];
}

function svgPill(x, y, text, tone = 'neutral', maxW = 300, op = 1) {
  if (op <= 0.01) return '';
  const w = Math.min(maxW, Math.max(76, text.length * 8.2 + 22));
  const h = 26;
  const fill =
    tone === 'bad'
      ? mx('series-6', W_, 24)
      : tone === 'warn'
        ? mx('series-2', W_, 26)
        : tone === 'good'
          ? mx('series-3', W_, 24)
          : mx('elev-peak', W_, 90);
  const stroke =
    tone === 'bad'
      ? mx('series-6', INK, 62)
      : tone === 'warn'
        ? mx('series-2', INK, 62)
        : tone === 'good'
          ? mx('series-3', INK, 62)
          : mx('strata-5', INK, 48);
  return (
    `<g opacity="${n1(op)}">` +
    `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${n1(w)}" height="${h}" rx="13" style="fill:${fill};stroke:${stroke};stroke-width:1.6"/>` +
    `<text x="${n1(x)}" y="${n1(y + 5.2)}" text-anchor="middle" style="font-family:var(--sim-font, sans-serif);font-size:15px;font-weight:700;fill:${INK}">${text}</text>` +
    `</g>`
  );
}

export class ClumpLabScene extends SvgScene {
  static WIDTH = 640;
  static HEIGHT = 370;
  static PORTRAIT_WIDTH = 350;
  static PORTRAIT_HEIGHT = 436;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static COLOR_MAP = PLANT_COLOR_MAP;
  static MIN_SCALE = 0.85;
  static ARIA_LABEL =
    'Interactive cell-body lab comparing one amoeba cell, a clump of identical cells, a random mix of cell types, and grouped tissues across outer protection, inner food delivery, coordinated pull, and signal transmission.';

  static CONTROLS = [
    {
      id: 'setup',
      type: 'segmented',
      label: 'Body',
      options: [
        { value: 'One cell', label: '1 cell' },
        { value: 'Identical clump', label: 'Clump' },
        { value: 'Random mix', label: 'Random mix' },
        { value: 'Grouped tissues', label: 'Tissues' },
      ],
      defaultValue: 'One cell',
    },
  ];

  static EPISODE_STATES = {
    'setup-puzzle': {
      ariaLabel:
        'A single amoeba cell beside an untested silhouette of 1,000 identical cells. No test results are shown yet.',
      interactiveControls: [],
      params: { setup: 'One cell', mode: 'setup' },
    },
    'observe-bodies': {
      ariaLabel:
        'Interactive body-plan lab. Switch between One cell, Identical clump, Random mix, and Grouped tissues to compare how each arrangement handles four body jobs.',
      interactiveControls: ['setup'],
      params: { setup: 'One cell', mode: 'test' },
      observations: { setup: OBS_SETUP },
    },
    'coach-clump-fail': {
      ariaLabel:
        'Clump of identical cells: inner cells are blocked from food, pulls cancel in random directions, and outer cells remain unspecialised.',
      interactiveControls: [],
      params: { setup: 'Identical clump', mode: 'test' },
    },
    'coach-mix-fail': {
      ariaLabel:
        'Random mix of unlike cells: gaps remain at the outer surface, muscle fibres pull without alignment, and nerves dead-end.',
      interactiveControls: [],
      params: { setup: 'Random mix', mode: 'test' },
    },
    'coach-outer-same': {
      ariaLabel:
        'Side-by-side comparison of an outer cell and an inner cell from the identical clump, showing both have the exact same amoeba structure.',
      interactiveControls: [],
      params: { setup: 'Identical clump', mode: 'outer-zoom' },
    },
    'summary-tissues': {
      ariaLabel:
        'Grouped tissues working together: tight covering layer, aligned muscle bundle, connected nerve chain, and columnar gut lining.',
      interactiveControls: [],
      params: { setup: 'Grouped tissues', mode: 'test' },
    },
  };

  constructor(opts) {
    super(opts);
    this._setup = 'One cell';
    this._mode = 'test';
  }

  async setup() {
    await super.setup();
    this._onReplayClick = (e) => {
      const btn = e.target?.closest?.('.cl-replay');
      if (!btn) return;
      e.stopPropagation();
      e.preventDefault();
      this._triggerAnim();
    };
    this._onReplayDown = (e) => {
      if (e.target?.closest?.('.cl-replay')) e.stopPropagation();
    };
    this.root.addEventListener('click', this._onReplayClick);
    this.root.addEventListener('pointerdown', this._onReplayDown, true);
  }

  destroy() {
    if (this.root) {
      if (this._onReplayClick) this.root.removeEventListener('click', this._onReplayClick);
      if (this._onReplayDown) this.root.removeEventListener('pointerdown', this._onReplayDown, true);
    }
    super.destroy();
  }

  stageHeight(st) {
    return st.portrait ? 382 : 316;
  }

  css() {
    return (
      '.svs { padding: 2px 4px; } .sim-dom-root--portrait.svs { padding: 2px 0; } ' +
      '.cl-head-title { font: 700 16px/1.2 var(--sim-font, sans-serif); color: var(--sim-label); } ' +
      '.cl-replay { margin-left: auto; pointer-events: auto; cursor: pointer; ' +
      'display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font: 700 15px/1.15 var(--sim-font, sans-serif); ' +
      'background: color-mix(in oklab, var(--sim-elev-peak) 90%, var(--sim-strata-1)); ' +
      'color: var(--sim-strata-6); border: 1.5px solid color-mix(in oklab, var(--sim-strata-5) 55%, var(--sim-strata-6)); ' +
      'box-shadow: 0 2px 0 color-mix(in oklab, var(--sim-strata-5) 45%, transparent); } ' +
      '.cl-replay:hover { filter: brightness(1.04); } .cl-replay:active { transform: translateY(1px); }'
    );
  }

  _guard(id) {
    return !Array.isArray(this._episodeInteractiveControls) || this._episodeInteractiveControls.includes(id);
  }

  _animDuration() {
    if (this._mode === 'setup') return 1.5;
    if (this._mode === 'outer-zoom') return 1.8;
    return 3.2;
  }

  _triggerAnim() {
    this.play(this._animDuration());
  }

  enter() {
    this._triggerAnim();
  }

  applyWorldParams(rest) {
    if (rest && rest.mode) {
      this._mode = String(rest.mode);
      this.repaint();
      this._triggerAnim();
    }
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'setup' && SETUPS.includes(v)) {
      this._setup = v;
      if (!this._applyingEpisodeState) {
        this._mode = 'test';
        this.recordObservation('setup', v);
      }
      this.repaint();
      this._triggerAnim();
    } else if (id === 'mode') {
      this._mode = String(v || 'test');
      this.repaint();
      this._triggerAnim();
    }
  }

  pointerDown() {
    if (!this._guard('setup')) return false;
    const idx = SETUPS.indexOf(this._setup);
    const next = SETUPS[(idx + 1) % SETUPS.length];
    this.onControlChange('setup', next);
    return false;
  }

  animate(st, t = 0) {
    anim(this, 'live', this._liveMarkup(st, t));
  }

  _liveMarkup(st, t) {
    const W = st.W;
    const H = st.H;
    const P = st.portrait;
    const len = this._animDuration();
    const u = len > 0 ? unit(t / len) : 1;

    if (this._mode === 'setup') return this._animSetup(W, H, P, u);
    if (this._mode === 'outer-zoom') return this._animOuterZoom(W, H, P, u);
    return this._animTest(W, H, P, u);
  }

  paint(st) {
    const W = st.W;
    const H = st.H;
    const P = st.portrait;
    let base = '';
    let over = '';
    let headLabel = 'Body-plan lab';

    if (this._mode === 'setup') {
      base = depthField(W, H, { tone: 'blue', seed: 9 });
      headLabel = '1 cell vs 1,000 identical cells';
      const lx = P ? W * 0.27 : W * 0.24;
      const rx = P ? W * 0.72 : W * 0.73;
      over =
        chip('1 amoeba cell', lx, H - 22, { tone: 'plain' }) +
        chip('1,000 identical cells?', rx, H - 22, { tone: 'accent' });
    } else if (this._mode === 'outer-zoom') {
      base = depthField(W, H, { tone: 'blue', seed: 11 });
      headLabel = 'Outer cell vs inner cell';
      over = chip('Same amoeba structure in both spots', P ? W * 0.5 : W * 0.72, P ? H - 18 : 26, { tone: 'plain' });
    } else {
      base = this._paintTestBase(W, H, P);
      headLabel = this._setup;
    }

    const showReplay = this._mode !== 'setup';
    const replayIcon =
      '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="display:block;flex:none">' +
      '<path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    const headHtml = showReplay
      ? `<span class="cl-head-title">${headLabel}</span><button type="button" class="cl-replay" aria-label="Replay live test">${replayIcon}<span>Replay</span></button>`
      : `<span class="cl-head-title">${headLabel}</span>`;

    const live = `<g data-anim="live">${this._liveMarkup(st, this.clock ?? 0)}</g>`;
    return {
      svg: cwFrame(st, 'cl', `<defs>${taDefs()}</defs>${base}${live}`),
      over,
      head: headHtml,
    };
  }

  _animSetup(W, H, P, u) {
    const k = ease.outCubic(u);
    const cy = H * 0.46;
    const lx = P ? W * 0.27 : W * 0.24;
    const rx = P ? W * 0.72 : W * 0.73;
    const r1 = P ? 44 : 56;
    const bob = Math.sin(u * Math.PI * 2) * 3;
    let s = amoeba(lx, cy + bob * 0.5, r1, { seed: 7, lit: false, food: [lx + r1 * 1.3 - k * 8, cy + 4] });
    const aStart = lx + r1 * 1.5;
    const aEnd = rx - (P ? 64 : 88);
    s += arrow(aStart, cy, mixN(aStart, aEnd, k), cy, mx('strata-5', INK, 60), 4, 0.35 + 0.65 * k);
    const cr = P ? 56 : 74;
    s += `<circle cx="${n1(rx)}" cy="${n1(cy)}" r="${n1(cr)}" style="fill:${mx('series-1', W_, 26)};stroke:${mx('strata-5', INK, 60)};stroke-width:2.6;stroke-dasharray:8 6"/>`;
    const ring = [
      [0, 0],
      [0.46, 0],
      [-0.46, 0],
      [0, 0.46],
      [0, -0.46],
      [0.34, 0.34],
      [-0.34, 0.34],
      [0.34, -0.34],
      [-0.34, -0.34],
    ];
    for (let i = 0; i < ring.length; i++) {
      const [dx, dy] = ring[i];
      const sc = 0.7 + 0.3 * k;
      s += miniAmoeba(rx + dx * cr * sc, cy + dy * cr * sc, P ? 13 : 16, 20 + i, false);
    }
    s += `<circle cx="${n1(rx)}" cy="${n1(cy)}" r="${P ? 18 : 22}" style="fill:${W_};stroke:${INK};stroke-width:2.4"/>`;
    s += `<text x="${n1(rx)}" y="${n1(cy + 7.5)}" text-anchor="middle" style="fill:${INK};font:800 ${P ? 20 : 24}px var(--sim-font, sans-serif)">?</text>`;
    return s;
  }

  _animOuterZoom(W, H, P, u) {
    const cx = P ? W * 0.5 : W * 0.25;
    const cy = P ? H * 0.27 : H * 0.52;
    const cr = P ? 52 : 70;
    const coords = [
      [0, 0, true],
      [0.32, 0.2, true],
      [-0.28, -0.22, true],
      [0.72, 0, false],
      [-0.72, 0, false],
      [0, 0.72, false],
      [0, -0.72, false],
      [0.52, 0.52, false],
      [-0.52, 0.52, false],
      [0.52, -0.52, false],
      [-0.52, -0.52, false],
    ];
    let s = '';
    for (let i = 0; i < coords.length; i++) {
      const [dx, dy, inner] = coords[i];
      s += miniAmoeba(cx + dx * cr, cy + dy * cr, P ? 14 : 17, 30 + i, inner);
    }
    const ox = cx + 0.72 * cr;
    const oy = cy;
    const ix = cx;
    const iy = cy;
    const ringPulse = 1 + 0.12 * Math.sin(u * Math.PI * 3);
    s += `<circle cx="${n1(ox)}" cy="${n1(oy)}" r="${n1((P ? 16 : 20) * ringPulse)}" style="fill:none;stroke:${WARN_C};stroke-width:3"/>`;
    s += `<circle cx="${n1(ix)}" cy="${n1(iy)}" r="${n1((P ? 16 : 20) * ringPulse)}" style="fill:none;stroke:${BAD_C};stroke-width:3"/>`;

    const zK = ease.outCubic(seg(u, 0.15, 0.72));
    const eqK = ease.outCubic(seg(u, 0.62, 0.92));
    const zR = P ? 44 : 56;
    const z1x = P ? W * 0.26 : W * 0.58;
    const z2x = P ? W * 0.74 : W * 0.86;
    const zy = P ? H * 0.68 : H * 0.54;

    // Leader lines from clump cells to zoom lenses
    s += `<path d="M${n1(ox + 16)} ${n1(oy)}L${n1(z1x - zR * 0.85)} ${n1(zy - (P ? zR * 0.6 : 0))}" style="fill:none;stroke:${WARN_C};stroke-width:2.2;stroke-dasharray:5 4;opacity:${n1(0.4 + 0.5 * zK)}"/>`;
    s += `<path d="M${n1(ix)} ${n1(iy + 18)}Q${n1(mixN(ix, z2x, 0.45))} ${n1(P ? zy - 56 : H - 24)} ${n1(z2x - (P ? 0 : zR * 0.6))} ${n1(zy + (P ? -zR : zR * 0.65))}" style="fill:none;stroke:${BAD_C};stroke-width:2.2;stroke-dasharray:5 4;opacity:${n1(0.4 + 0.5 * zK)}"/>`;

    for (const [zx, col, lbl] of [
      [z1x, WARN_C, 'Outer cell'],
      [z2x, BAD_C, 'Inner cell'],
    ]) {
      const rNow = Math.max(8, zR * (0.45 + 0.55 * zK));
      s += `<circle cx="${n1(zx)}" cy="${n1(zy)}" r="${n1(rNow)}" style="fill:${mx('elev-peak', W_, 90)};stroke:${col};stroke-width:3"/>`;
      s += `<g opacity="${n1(unit(zK * 1.2))}">${amoeba(zx, zy, rNow * 0.54, { seed: 7, lit: false })}</g>`;
      s += `<text x="${n1(zx)}" y="${n1(zy + zR + 22)}" text-anchor="middle" style="fill:${INK};font:700 15px var(--sim-font, sans-serif)">${lbl}</text>`;
    }
    s += `<g opacity="${n1(eqK)}">`;
    s += `<circle cx="${n1((z1x + z2x) / 2)}" cy="${n1(zy)}" r="16" style="fill:${W_};stroke:${INK};stroke-width:2"/>`;
    s += `<text x="${n1((z1x + z2x) / 2)}" y="${n1(zy + 6)}" text-anchor="middle" style="fill:${INK};font:800 22px var(--sim-font, sans-serif)">=</text>`;
    s += `</g>`;
    return s;
  }

  _stageBox(W, H, P) {
    const pad = 8;
    const barH = P ? 66 : 48;
    const sx = pad;
    const sy = pad;
    const sw = W - pad * 2;
    const sh = H - pad * 2 - barH - 6;
    return { sx, sy, sw, sh, barY: sy + sh + 6, barH };
  }

  _paintTestBase(W, H, P) {
    const { sx, sy, sw, sh } = this._stageBox(W, H, P);
    let s = `<rect width="${W}" height="${H}" style="fill:${mx('elev-low', W_, 74)}"/>`;
    s += `<clipPath id="cl-stage"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="12"/></clipPath>`;
    s += `<g clip-path="url(#cl-stage)"><g transform="translate(${sx} ${sy})">`;
    if (this._setup === 'One cell' || this._setup === 'Identical clump') {
      s += depthField(sw, sh, { tone: 'blue', seed: this._setup === 'One cell' ? 4 : 5 });
    } else if (this._setup === 'Random mix') {
      s += `<rect width="${sw}" height="${sh}" style="fill:${mx('membrane', W_, 24)}"/>`;
      // Subtle outside water band at top
      s += `<rect width="${sw}" height="24" style="fill:${mx('sea-shallow', W_, 28)}"/>`;
    } else {
      s += `<rect width="${sw}" height="${sh}" style="fill:${mx('membrane', W_, 20)}"/>`;
      s += `<rect width="${sw}" height="22" style="fill:${mx('sea-shallow', W_, 28)}"/>`;
    }
    s += `</g></g>`;
    s += `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="12" style="fill:none;stroke:${mx('strata-4', INK, 55)};stroke-width:2"/>`;
    return s;
  }

  _animTest(W, H, P, u) {
    const { sx, sy, sw, sh, barY, barH } = this._stageBox(W, H, P);
    let inner = '';
    if (this._setup === 'One cell') inner = this._animOneCell(sw, sh, P, u);
    else if (this._setup === 'Identical clump') inner = this._animClump(sw, sh, P, u);
    else if (this._setup === 'Random mix') inner = this._animRandomMix(sw, sh, P, u);
    else inner = this._animGrouped(sw, sh, P, u);

    let s = `<g clip-path="url(#cl-stage)"><g transform="translate(${sx} ${sy})">${inner}</g></g>`;
    s += this._paintJobBar(sx, barY, sw, barH, P, u);
    return s;
  }

  _animOneCell(w, h, P, u) {
    const k = ease.outCubic(seg(u, 0.05, 0.78));
    const shiftX = Math.sin(seg(u, 0.2, 0.9) * Math.PI) * 10;
    const cx = w * 0.46 + shiftX;
    const cy = h * 0.48;
    const r = Math.min(w, h) * (P ? 0.24 : 0.27);
    let g = '';

    // Single-cell scale halo
    g += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r * 1.48)}" style="fill:none;stroke:${mx('series-1', INK, 45)};stroke-width:1.8;stroke-dasharray:6 5;opacity:.45"/>`;
    g += amoeba(cx, cy, r, { seed: 7, lit: true, food: [cx + r * 1.32 - k * 14, cy + 2] });

    // Food particles drifting directly to the cell surface from both sides
    const foods = [
      [w * 0.14, cy - 26, cx - r * 0.95, cy - 16],
      [w * 0.18, cy + 32, cx - r * 0.9, cy + 20],
      [w * 0.84, cy - 18, cx + r * 1.05, cy - 8],
    ];
    for (let i = 0; i < foods.length; i++) {
      const [x0, y0, x1, y1] = foods[i];
      const fk = ease.outCubic(seg(u, 0.08 + i * 0.1, 0.68 + i * 0.08));
      const fx = mixN(x0, x1, fk);
      const fy = mixN(y0, y1, fk);
      g += arrow(x0, y0, mixN(x0, x1, Math.min(0.82, fk)), mixN(y0, y1, Math.min(0.82, fk)), OK_C, 2.6, 0.45 + 0.45 * fk);
      g += foodBit(fx, fy, 6, 1 - Math.max(0, fk - 0.88) * 3);
    }

    // Small single-cell step arrow
    const moveK = ease.outCubic(seg(u, 0.35, 0.88));
    g += arrow(cx + r * 1.15, cy + r * 0.65, cx + r * 1.15 + 34 * moveK, cy + r * 0.65, WARN_C, 3, moveK);

    g += svgPill(w * 0.5, h - 18, P ? 'All jobs on 1 tiny surface' : 'Food reaches surface directly — but only at 1-cell scale', 'neutral', w - 20, 0.95);
    return g;
  }

  _animClump(w, h, P, u) {
    const cx = w * 0.5;
    const cy = h * 0.47;
    const cr = Math.min(w, h) * (P ? 0.34 : 0.37);
    const outerPts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      outerPts.push([cx + Math.cos(a) * cr * 0.78, cy + Math.sin(a) * cr * 0.78]);
    }
    const innerPts = [
      [cx - cr * 0.24, cy - cr * 0.18],
      [cx + cr * 0.24, cy - cr * 0.18],
      [cx - cr * 0.22, cy + cr * 0.22],
      [cx + cr * 0.22, cy + cr * 0.22],
    ];

    const starveK = ease.outCubic(seg(u, 0.38, 0.88));
    const pullOsc = Math.sin(u * Math.PI * 6) * (1 - seg(u, 0.82, 1) * 0.55);
    let g = '';

    // Outer amoebas twitching in conflicting directions
    for (let i = 0; i < outerPts.length; i++) {
      const [bx, by] = outerPts[i];
      const pullA = (i * 2.15) % (Math.PI * 2);
      const jitter = 2.6 * pullOsc;
      const x = bx + Math.cos(pullA) * jitter;
      const y = by + Math.sin(pullA) * jitter;
      g += miniAmoeba(x, y, P ? 16 : 19, 40 + i, false);
      const aLen = (P ? 17 : 22) * (0.55 + 0.45 * ease.outCubic(seg(u, 0.22, 0.75)));
      g += arrow(x, y, x + Math.cos(pullA) * aLen, y + Math.sin(pullA) * aLen, WARN_C, 2.4, 0.9);
    }

    // Inner amoebas starved (dimmed + dashed warning halo)
    for (let i = 0; i < innerPts.length; i++) {
      const [x, y] = innerPts[i];
      g += miniAmoeba(x, y, P ? 15 : 18, 60 + i, true);
    }
    g += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(cr * 0.48)}" style="fill:none;stroke:${BAD_C};stroke-width:2.4;stroke-dasharray:6 4;opacity:${n1(0.35 + 0.65 * starveK)}"/>`;

    // Live food particles streaming in from left & right, hitting the outer rim and stopping
    const foodTracks = [
      [18, cy - 28, cx - cr - 10, cy - 22],
      [18, cy + 4, cx - cr - 10, cy + 4],
      [18, cy + 34, cx - cr - 10, cy + 26],
      [w - 18, cy - 16, cx + cr + 10, cy - 12],
      [w - 18, cy + 22, cx + cr + 10, cy + 18],
    ];
    for (let i = 0; i < foodTracks.length; i++) {
      const [x0, y0, x1, y1] = foodTracks[i];
      const raw = seg(u, 0.05 + (i % 3) * 0.08, 0.55 + (i % 3) * 0.08);
      const bounce = raw > 0.78 ? (raw - 0.78) * 14 : 0;
      const dir = x1 > x0 ? 1 : -1;
      const fx = mixN(x0, x1, ease.outCubic(Math.min(1, raw * 1.25))) - dir * bounce;
      const fy = mixN(y0, y1, ease.outCubic(Math.min(1, raw * 1.25)));
      g += foodBit(fx, fy, 5.5, 0.95);
      if (raw > 0.62) {
        g += `<path d="M${n1(x1 + dir * 4)} ${n1(y1 - 8)}L${n1(x1 + dir * 4)} ${n1(y1 + 8)}" style="stroke:${BAD_C};stroke-width:3;stroke-linecap:round;opacity:${n1(starveK)}"/>`;
      }
    }

    // Crisp visual callout badges
    if (!P) {
      g += svgPill(86, 30, 'Food blocked', 'bad', 132, starveK);
      g += svgPill(cx, cy, 'Starved', 'bad', 94, starveK);
      g += svgPill(w - 96, 30, 'Pulls cancel', 'warn', 128, starveK);
    } else {
      g += svgPill(cx, cy, 'Inner starved', 'bad', 126, starveK);
      g += svgPill(74, 24, 'Blocked', 'bad', 94, starveK);
    }
    g += svgPill(cx, h - 18, P ? 'Inner cells starved; pulls cancel' : 'Food cannot reach inner cells; opposing pulls cancel out', 'neutral', w - 18, 0.96);
    return g;
  }

  _animRandomMix(w, h, P, u) {
    let g = '';
    const covY = 20;
    const covH = 20;
    const cov = (x, y, cw = 52) =>
      `<rect x="${n1(x)}" y="${n1(y)}" width="${cw}" height="${covH}" rx="6" style="fill:${LINE};stroke:${LINE_D};stroke-width:1.6"/>` +
      `<ellipse cx="${n1(x + cw / 2)}" cy="${n1(y + covH / 2)}" rx="9" ry="4" style="fill:${T('series-5')}"/>`;

    // Scattered covering cells with wide open gaps at top
    const covXs = P ? [14, 140, 252] : [22, 232, 464];
    for (const x of covXs) g += cov(x, covY, P ? 56 : 74);

    // Live Test 1: Hazard droplets leaking straight through the open gaps
    const gapXs = P ? [104, 224] : [162, 386];
    const leakK = ease.outCubic(seg(u, 0.06, 0.72));
    for (let i = 0; i < gapXs.length; i++) {
      const gx = gapXs[i];
      const yEnd = P ? 78 : 82;
      const dy = mixN(6, yEnd, leakK);
      g += arrow(gx, 6, gx, Math.max(18, dy - 10), BAD_C, 2.6, 0.35 + 0.65 * leakK);
      g += hazardDrop(gx, dy, 5.5, 0.95);
    }

    // Live Test 2: Misaligned muscle spindles contracting out of phase in conflicting directions
    const muscK = Math.sin(u * Math.PI * 5) * (1 - seg(u, 0.85, 1) * 0.5);
    const spList = P
      ? [
          [78, 122, 74, -34, 1],
          [222, 114, 74, 44, -1],
          [146, 186, 74, 16, 1],
        ]
      : [
          [116, 120, 92, -32, 1],
          [322, 108, 92, 42, -1],
          [232, 186, 92, 14, 1],
        ];
    for (const [mx0, my0, len, deg, dir] of spList) {
      const squeeze = 1 - 0.14 * Math.max(0, muscK * dir);
      g += spindle(mx0, my0, len * squeeze, 14 * (2 - squeeze), deg, { lit: false });
      const rad = (deg * Math.PI) / 180;
      g += arrow(
        mx0 - Math.cos(rad) * 16,
        my0 - Math.sin(rad) * 16,
        mx0 + Math.cos(rad) * 20,
        my0 + Math.sin(rad) * 20,
        WARN_C,
        2.4,
        0.9
      );
    }

    // Live Test 3: Disconnected neurons — pulse travels neuron 1 then fizzles at dead end!
    const n1x = P ? 56 : 74;
    const n1y = P ? 216 : 194;
    const n1To = P ? [146, 206] : [188, 182];
    const n2x = P ? 248 : 420;
    const n2y = P ? 196 : 162;
    const n2To = P ? [304, 164] : [530, 128];
    g += neuron(n1x, n1y, P ? 0.52 : 0.62, { seed: 3, to: n1To, lit: false, myelin: false });
    g += neuron(n2x, n2y, P ? 0.52 : 0.62, { seed: 8, to: n2To, lit: false, myelin: false });

    const pulseU = ease.inOutCubic(seg(u, 0.12, 0.68));
    const fizzleK = ease.outCubic(seg(u, 0.65, 0.92));
    const [px, py] = axonPoint(n1x, n1y, P ? 0.52 : 0.62, n1To, pulseU);
    if (pulseU > 0.02 && fizzleK < 0.95) {
      g += pulseSpark(px, py, 6.5, 1 - fizzleK * 0.7);
    }
    g += crossMark(n1To[0] + 6, n1To[1], 7, BAD_C, fizzleK);

    // Isolated columnar cells + food drifting past unabsorbed
    const gx0 = P ? 256 : 514;
    const gy0 = P ? 212 : 178;
    g += columnar(gx0, gy0, P ? 56 : 72, 40, 2, { lit: false, seed: 5 });
    const fDrift = ease.outCubic(seg(u, 0.1, 0.85));
    g += foodBit(mixN(gx0 - 30, gx0 + 50, fDrift), gy0 + 48, 5, 0.9);

    // Compact visual tags
    const tagOp = ease.outCubic(seg(u, 0.45, 0.85));
    if (!P) {
      g += svgPill(162, 58, 'Leak!', 'bad', 80, tagOp);
      g += svgPill(230, 152, 'Dead end', 'bad', 100, fizzleK);
      g += svgPill(390, 108, 'Unaligned', 'warn', 106, tagOp);
    } else {
      g += svgPill(104, 62, 'Leak!', 'bad', 74, tagOp);
      g += svgPill(164, 232, 'Dead end', 'bad', 94, fizzleK);
    }

    g += svgPill(w * 0.5, h - 17, P ? 'Gaps, broken signals, weak pulls' : 'Scattered cells leave surface gaps, broken signals, and weak pulls', 'neutral', w - 16, 0.96);
    return g;
  }

  _animGrouped(w, h, P, u) {
    let g = '';
    const yC = 22;
    const hC = P ? 26 : 26;
    const yM = yC + hC + 6;
    const hM = P ? 62 : 54;
    const yN = yM + hM + 6;
    const hN = P ? 60 : 52;
    const yG = yN + hN + 6;
    const hG = Math.max(42, h - yG - 32);

    // 1. Tight covering layer + Live Test: hazard droplets bounce harmlessly off!
    const cw = P ? 54 : 62;
    for (let xx = 4; xx < w - 8; xx += cw) {
      g +=
        `<rect x="${n1(xx)}" y="${yC}" width="${n1(Math.min(cw - 2, w - 4 - xx))}" height="${hC}" rx="6" style="fill:${LINE};stroke:${LINE_D};stroke-width:1.6"/>` +
        `<ellipse cx="${n1(xx + Math.min(cw - 2, w - 4 - xx) / 2)}" cy="${n1(yC + hC * 0.54)}" rx="10" ry="4" style="fill:${T('series-5')}"/>`;
    }
    const dropK = seg(u, 0.05, 0.65);
    const bounceY = dropK < 0.5 ? mixN(4, yC - 5, (dropK * 2) * (dropK * 2)) : mixN(yC - 5, 7, ease.outCubic((dropK - 0.5) * 2));
    const dropXs = P ? [w * 0.28, w * 0.66] : [w * 0.22, w * 0.52, w * 0.78];
    for (let i = 0; i < dropXs.length; i++) {
      const dx = dropXs[i] + (dropK > 0.5 ? (i % 2 ? 14 : -14) * (dropK - 0.5) * 2 : 0);
      g += hazardDrop(dx, bounceY, 4.8, 0.95);
    }

    // 2. Aligned muscle bundle + Live Test: synchronized contraction + aligned pull arrows!
    g += `<rect x="4" y="${yM}" width="${w - 8}" height="${hM}" rx="6" style="fill:${mx(MUSC_D, W_, 78)}"/>`;
    const contractWave = Math.sin(seg(u, 0.15, 0.9) * Math.PI * 2);
    const contract = 0.5 + 0.5 * contractWave;
    const spScaleX = 1 - 0.13 * contract;
    const spScaleY = 1 + 0.16 * contract;
    const shiftPull = -8 * contract;
    for (let r = 0; r < 2; r++) {
      for (let xx = 44 + (r % 2) * 34; xx < w - 26; xx += 90) {
        g += spindle(xx + shiftPull, yM + 15 + r * (hM * 0.44), 84 * spScaleX, 13 * spScaleY, 0, { lit: true });
      }
    }
    const pullOp = 0.55 + 0.45 * ease.outCubic(seg(u, 0, 0.55));
    g += arrow(w * 0.22, yM + hM * 0.5, w * 0.42, yM + hM * 0.5, OK_C, 3.6, pullOp);
    g += arrow(w * 0.56, yM + hM * 0.5, w * 0.78, yM + hM * 0.5, OK_C, 3.6, pullOp);

    // 3. Connected nerve chain + Live Test: glowing impulse races across both neurons!
    g += `<rect x="4" y="${yN}" width="${w - 8}" height="${hN}" rx="6" style="fill:${mx(NERVE, W_, 78)}"/>`;
    const nk = P ? 0.46 : 0.54;
    const n1x = P ? 36 : 54;
    const n1y = yN + hN * 0.52;
    const n1To = [w * 0.47, yN + hN * 0.52];
    const n2x = w * 0.56;
    const n2y = yN + hN * 0.52;
    const n2To = [w - 22, yN + hN * 0.52];
    g += neuron(n1x, n1y, nk, { seed: 3, to: n1To, lit: true, myelin: false });
    g += neuron(n2x, n2y, nk, { seed: 8, to: n2To, lit: true, myelin: false });

    // Glowing impulse travelling left -> synapse -> right
    const sigU = ease.inOutCubic(seg(u, 0.02, 0.92));
    if (sigU < 0.48) {
      const [px, py] = axonPoint(n1x, n1y, nk, n1To, sigU / 0.48);
      g += pulseSpark(px, py, 7, 1);
    } else if (sigU < 0.56) {
      const sxp = mixN(n1To[0], n2x, (sigU - 0.48) / 0.08);
      g += pulseSpark(sxp, n1y, 8, 1);
    } else {
      const [px, py] = axonPoint(n2x, n2y, nk, n2To, (sigU - 0.56) / 0.44);
      g += pulseSpark(px, py, 7, 1);
    }
    // Completed fast-signal arrows
    g += arrow(w * 0.16, yN + hN * 0.24, w * 0.39, yN + hN * 0.24, NERVE_D, 2.8, 0.55 + 0.45 * ease.outCubic(seg(u, 0.1, 0.48)));
    g += arrow(w * 0.65, yN + hN * 0.24, w * 0.89, yN + hN * 0.24, NERVE_D, 2.8, 0.55 + 0.45 * ease.outCubic(seg(u, 0.45, 0.85)));

    // 4. Gut lining: columnar cells absorbing green food particles from below!
    g += columnar(6, yG, w - 12, hG, P ? 7 : 12, { lit: true, seed: 5 });
    const foodU = ease.outCubic(seg(u, 0.12, 0.86));
    const fCount = P ? 4 : 6;
    for (let i = 0; i < fCount; i++) {
      const fx = 34 + (i / (fCount - 1)) * (w - 68);
      const fy = mixN(yG + hG + 12, yG + hG * 0.42, foodU);
      g += foodBit(fx, fy, 4.8, 0.9);
    }

    // Crisp right-edge role badges in landscape (compact, zero overlap)
    if (!P) {
      const bOp = 0.65 + 0.35 * ease.outCubic(seg(u, 0.1, 0.65));
      g += svgPill(w - 76, yM + hM * 0.5, 'Aligned pull', 'good', 122, bOp);
      g += svgPill(w - 76, yN + hN * 0.5, 'Fast signal', 'good', 118, bOp);
    }

    g += svgPill(w * 0.5, h - 14, P ? 'Tight cover, aligned pull, fast signal' : 'Each group of similar cells does one job well', 'good', w - 16, 0.96);
    return g;
  }

  _paintJobBar(x, y, w, h, P, u) {
    const rows = METRICS[this._setup] || METRICS['One cell'];
    const fillK = 0.42 + 0.58 * ease.outCubic(seg(u, 0, 0.72));
    let s = `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="10" style="fill:${W_};stroke:${mx('strata-4', INK, 45)};stroke-width:1.5"/>`;

    if (P) {
      const cw = (w - 16) / 2;
      const rh = (h - 10) / 2;
      rows.forEach(([name, frac, col, mark], i) => {
        const rx = x + 8 + (i % 2) * (cw + 2);
        const ry = y + 4 + Math.floor(i / 2) * rh;
        const barW = cw - 12;
        s += `<text x="${n1(rx)}" y="${n1(ry + 14)}" style="fill:${INK};font:700 15px var(--sim-font, sans-serif)">${name}</text>`;
        s += `<text x="${n1(rx + barW)}" y="${n1(ry + 14)}" text-anchor="end" style="fill:${col};font:800 15px var(--sim-font, sans-serif)">${mark}</text>`;
        s += `<rect x="${n1(rx)}" y="${n1(ry + 19)}" width="${n1(barW)}" height="7" rx="3.5" style="fill:${mx('strata-2', W_, 55)}"/>`;
        s += `<rect x="${n1(rx)}" y="${n1(ry + 19)}" width="${n1(barW * frac * fillK)}" height="7" rx="3.5" style="fill:${col}"/>`;
      });
      return s;
    }

    const cw = (w - 24) / 4;
    rows.forEach(([name, frac, col, mark], i) => {
      const rx = x + 10 + i * (cw + 2);
      const barW = cw - 14;
      s += `<text x="${n1(rx)}" y="${n1(y + 20)}" style="fill:${INK};font:700 15px var(--sim-font, sans-serif)">${name}</text>`;
      s += `<text x="${n1(rx + barW)}" y="${n1(y + 20)}" text-anchor="end" style="fill:${col};font:800 15px var(--sim-font, sans-serif)">${mark}</text>`;
      s += `<rect x="${n1(rx)}" y="${n1(y + 28)}" width="${n1(barW)}" height="9" rx="4.5" style="fill:${mx('strata-2', W_, 55)}"/>`;
      s += `<rect x="${n1(rx)}" y="${n1(y + 28)}" width="${n1(barW * frac * fillK)}" height="9" rx="4.5" style="fill:${col}"/>`;
    });
    return s;
  }
}
