// MitosisLabScene - Interactive Socratic episode lab for cells L08 (Mitosis: copy first, then separate).
// Reuses DivideArt.js / PlantArt.js / CellWorld.js with real SvgScene play() + animate() motion:
// chromosome doubling (single -> X-shaped sister chromatids), spindle pull-apart to opposite poles,
// cytokinesis membrane pinch into 2 daughters, and animated repeated-mitosis rounds.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import { ease } from 'simulations/base/kit/SimAnim.js';
import { PLANT_COLOR_MAP, label, anim } from '../shared/PlantArt.js';
import { cwFrame, depthField, T, mx, n1 } from '../shared/CellWorld.js';
import { divCell, rod, setOf, arrow, badge, COL } from './DivideArt.js';

const SET = [
  { h: 0, c: 'a' },
  { h: 0, c: 'b' },
  { h: 1, c: 'a' },
  { h: 1, c: 'b' },
];
const HALF_L = [
  { h: 0, c: 'a', slot: 0 },
  { h: 1, c: 'b', slot: 3 },
];
const HALF_R = [
  { h: 0, c: 'b', slot: 1 },
  { h: 1, c: 'a', slot: 2 },
];

const STAGES = [
  'Parent cell (4)',
  'Split without copying',
  'Copy DNA first',
  'Divide into 2 cells',
];

const OBS_STAGE = {
  'Parent cell (4)': {
    en: 'Parent cell starts with 4 distinct chromosomes (2 long, 2 short).',
  },
  'Split without copying': {
    en: 'Splitting without copying gives each daughter only 2 chromosomes — half the instructions are missing.',
  },
  'Copy DNA first': {
    en: 'Each of the 4 chromosomes copies its DNA into a joined identical twin.',
  },
  'Divide into 2 cells': {
    en: 'The joined copies separate so both daughter cells receive the full set of 4 chromosomes.',
  },
};

const unit = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const mixN = (a, b, t) => a + (b - a) * t;
const seg = (u, a, b) => unit((u - a) / (b - a));
const inkOf = (col) => mx(col, 'strata-6', 58);

/** An X-shaped doubled chromosome whose twin smoothly separates from the original rod (p: 0 -> 1). */
function xChrom(x, y, h, col, p, o = {}) {
  const k = ease.outCubic(unit(p));
  const w = o.w ?? h * 0.24;
  const spread = w * 0.62 * k;
  const ang = 13 * k;
  const baseRot = o.rot ?? 0;
  let s = '';
  if (k > 0.02 && k < 0.96) {
    const glowR = h * 0.42 * (0.7 + 0.35 * Math.sin(k * Math.PI));
    const glowA = 0.28 * Math.sin(k * Math.PI);
    s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(glowR)}" style="fill:${mx('gold', 'elev-peak', 45)};opacity:${n1(glowA)}"/>`;
  }
  s += rod(x - spread, y, h, col, { w, rot: baseRot - ang, a: o.a });
  if (k > 0.02) {
    const twinA = o.a !== undefined ? o.a * Math.min(1, k * 1.4) : Math.min(1, k * 1.4);
    s += rod(x + spread, y, h, col, { w, rot: baseRot + ang, a: n1(twinA) });
    s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(w * 0.36 * Math.min(1, k * 1.25))}" style="fill:${inkOf(col)};stroke:${T('elev-peak')};stroke-width:1.2"/>`;
  }
  return s;
}

/** Dashed ghost silhouette for a missing chromosome slot in the failed-split view. */
function ghostRod(x, y, h, a = 0.72) {
  const w = h * 0.24;
  return `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(w / 2)}" style="fill:none;stroke:${mx('series-2', 'strata-6', 58)};stroke-width:1.8;stroke-dasharray:4 3;opacity:${n1(a)}"/>`;
}

/** Warning-styled count badge (used for the incomplete "2" daughters). */
function warnBadge(x, y, v, r = 17, a = 1) {
  return (
    `<g opacity="${n1(a)}">` +
    `<circle cx="${n1(x)}" cy="${n1(y + 2)}" r="${r}" style="fill:${mx('strata-5', 'strata-6', 70)}"/>` +
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" style="fill:${mx('series-2', 'elev-peak', 34)};stroke:${mx('series-2', 'strata-6', 68)};stroke-width:2.4"/>` +
    `<text x="${n1(x)}" y="${n1(y + r * 0.42)}" text-anchor="middle" style="font-family:var(--sim-font-display);font-size:${n1(Math.max(15, r * 1.3))}px;font-weight:700;fill:${T('strata-6')}">${v}</text>` +
    `</g>`
  );
}

/** Standard gold count badge with opacity support and guaranteed >=15px font. */
function countBadge(x, y, v, r = 17, a = 1) {
  return `<g opacity="${n1(a)}">${badge(x, y, v, Math.max(13, r))}</g>`;
}

/** Spindle pole centrosome dot + radiating fibers to an array of target [tx, ty] points. */
function spindlePole(px, py, targets, a) {
  if (a <= 0.01) return '';
  const fibCol = mx('gold', 'strata-6', 64);
  const poleCol = mx('gold', 'strata-6', 72);
  let s = `<g opacity="${n1(a)}">`;
  for (const [tx, ty] of targets) {
    const mx1 = mixN(px, tx, 0.45);
    const my1 = mixN(py, ty, 0.25);
    s += `<path d="M${n1(px)} ${n1(py)}Q${n1(mx1)} ${n1(my1)} ${n1(tx)} ${n1(ty)}" style="fill:none;stroke:${fibCol};stroke-width:1.6;stroke-dasharray:4 3;opacity:.78"/>`;
  }
  s += `<circle cx="${n1(px)}" cy="${n1(py)}" r="5" style="fill:${mx('gold', 'elev-peak', 40)};stroke:${poleCol};stroke-width:2"/>`;
  s += `</g>`;
  return s;
}

export class MitosisLabScene extends SvgScene {
  static WIDTH = 640;
  static HEIGHT = 338;
  static PORTRAIT_WIDTH = 350;
  static PORTRAIT_HEIGHT = 384;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static COLOR_MAP = PLANT_COLOR_MAP;
  static MIN_SCALE = 0.85;
  static ARIA_LABEL =
    'Interactive mitosis lab showing a parent cell with 4 chromosomes. Learners can test splitting without copying, copying DNA first, and separating copies into two identical daughter cells with 4 chromosomes each.';

  static CONTROLS = [
    {
      id: 'stage',
      type: 'segmented',
      label: 'Step',
      options: [
        { value: 'Parent cell (4)', label: 'Start (4)' },
        { value: 'Split without copying', label: 'Split first' },
        { value: 'Copy DNA first', label: 'Copy DNA' },
        { value: 'Divide into 2 cells', label: 'Divide (2)' },
      ],
      defaultValue: 'Parent cell (4)',
    },
  ];

  static EPISODE_STATES = {
    'setup-parent': {
      ariaLabel: 'One parent body cell with 4 chromosomes before mitosis begins.',
      interactiveControls: [],
      params: { stage: 'Parent cell (4)', view: 'single' },
    },
    'observe-stage': {
      ariaLabel:
        'Interactive mitosis lab. Test splitting without copying, copying DNA first, and dividing into two cells.',
      interactiveControls: ['stage'],
      params: { stage: 'Parent cell (4)', view: 'single' },
      observations: { stage: OBS_STAGE },
    },
    'coach-split-bad': {
      ariaLabel:
        'Splitting without copying leaves each daughter cell with only 2 chromosomes, missing half of the set.',
      interactiveControls: [],
      params: { stage: 'Split without copying', view: 'single' },
    },
    'coach-copy-separate': {
      ariaLabel:
        'Copying DNA first makes 4 doubled chromosomes; separating the copies gives two identical daughter cells with 4 chromosomes each.',
      interactiveControls: [],
      params: { stage: 'Divide into 2 cells', view: 'single' },
    },
    'summary-rounds': {
      ariaLabel:
        'Repeated mitosis: 1 cell divides into 2 cells, then 4 cells, and every cell still carries 4 chromosomes.',
      interactiveControls: [],
      params: { stage: 'Divide into 2 cells', view: 'rounds' },
    },
  };

  constructor(...args) {
    super(...args);
    this._stage = 'Parent cell (4)';
    this._view = 'single';
  }

  async setup() {
    await super.setup();
    this._onReplayClick = (e) => {
      const btn = e.target?.closest?.('.ml-replay');
      if (!btn) return;
      e.stopPropagation();
      e.preventDefault();
      this._triggerAnim();
    };
    this._onReplayDown = (e) => {
      if (e.target?.closest?.('.ml-replay')) e.stopPropagation();
    };
    this.sv.wrap.addEventListener('click', this._onReplayClick);
    this.sv.wrap.addEventListener('pointerdown', this._onReplayDown, true);
  }

  destroy() {
    const w = this.sv?.wrap;
    if (w) {
      if (this._onReplayClick) w.removeEventListener('click', this._onReplayClick);
      if (this._onReplayDown) w.removeEventListener('pointerdown', this._onReplayDown, true);
    }
    super.destroy();
  }

  css() {
    return (
      '.svs { padding: 4px; } .sim-dom-root--portrait.svs { padding: 2px 0; } ' +
      '.ml-replay { position: absolute; left: 10px; top: 44px; pointer-events: auto; cursor: pointer; ' +
      'display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px; border-radius: 999px; font: 700 15px/1.15 var(--sim-font); ' +
      'background: color-mix(in oklab, var(--sim-elev-peak) 88%, var(--sim-strata-1)); ' +
      'color: var(--sim-strata-6); border: 1.5px solid color-mix(in oklab, var(--sim-strata-5) 55%, var(--sim-strata-6)); ' +
      'box-shadow: 0 2px 0 color-mix(in oklab, var(--sim-strata-5) 45%, transparent); } ' +
      '.ml-replay:hover { filter: brightness(1.04); } .ml-replay:active { transform: translateY(1px); }'
    );
  }

  stageHeight(st) {
    return st.portrait ? 380 : 330;
  }

  _guard(id) {
    return !Array.isArray(this._episodeInteractiveControls) || this._episodeInteractiveControls.includes(id);
  }

  _animDuration() {
    if (this._view === 'rounds') return 2.4;
    if (this._stage === 'Copy DNA first') return 2.0;
    if (this._stage === 'Divide into 2 cells') return 3.2;
    if (this._stage === 'Split without copying') return 2.6;
    return 0.55;
  }

  _triggerAnim() {
    this.play(this._animDuration());
  }

  enter() {
    this._triggerAnim();
  }

  applyWorldParams(params) {
    if (params && 'view' in params) {
      this._view = String(params.view) === 'rounds' ? 'rounds' : 'single';
      this.repaint();
      this._triggerAnim();
    }
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'stage') {
      const next = STAGES.includes(String(v)) ? String(v) : 'Parent cell (4)';
      this._stage = next;
      if (!this._applyingEpisodeState) {
        this._view = 'single';
        this.recordObservation('stage', next);
      }
      this.repaint();
      this._triggerAnim();
    } else if (id === 'view') {
      this._view = String(v) === 'rounds' ? 'rounds' : 'single';
      this.repaint();
      this._triggerAnim();
    }
  }

  pointerDown() {
    if (!this._guard('stage')) return false;
    const idx = STAGES.indexOf(this._stage);
    const next = STAGES[(idx + 1) % STAGES.length];
    this._stage = next;
    this._view = 'single';
    this.recordObservation('stage', next);
    this.repaint();
    this._triggerAnim();
    return false;
  }

  _pill(x, y, text, tone = 'neutral', W = 640) {
    const w = Math.min(W - 18, Math.max(150, text.length * 8.1 + 26));
    const h = 28;
    const fill =
      tone === 'warn'
        ? mx('series-2', 'elev-peak', 28)
        : tone === 'good'
          ? mx('series-1', 'elev-peak', 26)
          : mx('strata-1', 'elev-peak', 70);
    const strokeCol =
      tone === 'warn'
        ? mx('series-2', 'strata-6', 65)
        : tone === 'good'
          ? mx('series-1', 'strata-6', 65)
          : mx('strata-5', 'strata-6', 45);
    return (
      `<g>` +
      `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${n1(w)}" height="${h}" rx="14" style="fill:${fill};stroke:${strokeCol};stroke-width:1.5"/>` +
      `<text x="${n1(x)}" y="${n1(y + 5.2)}" text-anchor="middle" style="font-family:var(--sim-font);font-size:15px;font-weight:700;fill:${T('strata-6')}">${text}</text>` +
      `</g>`
    );
  }

  _renderParent(st, u) {
    const { W, H, portrait: P } = st;
    const r = P ? 106 : 108;
    const cx = W / 2;
    const cy = P ? H * 0.49 : H * 0.53;
    const k = P ? 1.02 : 1.1;
    const gap = 30 * k;
    const settle = ease.outCubic(u);
    let s = divCell(cx, cy, r, { seed: 4 });
    SET.forEach((c, i) => {
      const px = cx + (i - 1.5) * gap;
      const dy = (1 - settle) * (i % 2 ? 7 : -7);
      const h = (c.h ? 34 : 54) * k;
      s += rod(px, cy + dy, h, COL[c.c]);
    });
    s += countBadge(cx + r * 0.80, cy - r * 0.74, 4, P ? 19 : 21, 0.4 + 0.6 * settle);
    if (this._guard('stage')) {
      s += this._pill(W / 2, H - 20, P ? 'Tap cell or choose a step' : 'Tap cell or choose a step below', 'neutral', W);
    }
    return s;
  }

  _renderCopy(st, u) {
    const { W, H, portrait: P } = st;
    const r = P ? 106 : 108;
    const cx = W / 2;
    const cy = P ? H * 0.49 : H * 0.53;
    const k = P ? 1.0 : 1.08;
    const gap = mixN(30, 38, ease.smooth(seg(u, 0.08, 0.75))) * k;
    let s = divCell(cx, cy, r, { seed: 4 });
    SET.forEach((c, i) => {
      const px = cx + (i - 1.5) * gap;
      const h = (c.h ? 34 : 54) * k;
      const p = seg(u, 0.08 + i * 0.08, 0.62 + i * 0.08);
      s += xChrom(px, cy, h, COL[c.c], p);
    });
    s += countBadge(cx + r * 0.80, cy - r * 0.74, 4, P ? 19 : 21);
    const pillText = u < 0.72
      ? (P ? 'Copying each chromosome...' : 'Copying DNA: each chromosome builds its twin...')
      : (P ? '4 doubled — each has a joined copy' : 'Each chromosome now has an identical joined copy');
    s += this._pill(W / 2, H - 20, pillText, u < 0.72 ? 'neutral' : 'good', W);
    return s;
  }

  _renderDivide(st, u) {
    const { W, H, portrait: P } = st;
    const cx = W / 2;
    const cy = P ? H * 0.49 : H * 0.52;
    const rParent = P ? 96 : 106;
    const rKid = P ? 65 : 82;
    const sepX = P ? 82 : 134;
    const xL = cx - sepX;
    const xR = cx + sepX;

    // Phase timing:
    // 0.00 -> 0.18: doubled X-chromosomes align at center, spindle poles & fibers appear
    // 0.18 -> 0.56: sister chromatids pull apart toward opposite poles
    // 0.56 -> 0.84: cytokinesis membrane pinches deeply and splits into 2 daughters
    // 0.84 -> 1.00: nuclear envelopes reform, badges pop in
    const alignP = ease.smooth(seg(u, 0.0, 0.18));
    const pullP = ease.inOutCubic(seg(u, 0.18, 0.56));
    const pinchP = ease.smooth(seg(u, 0.36, 0.76));
    const splitP = ease.smooth(seg(u, 0.72, 0.88));
    const settleP = ease.outCubic(seg(u, 0.80, 1.0));

    let s = '';

    // 1. Cell membrane(s): single elongating/pinching cell -> 2 separate daughter cells
    if (splitP < 0.99) {
      const cellR = mixN(rParent, P ? 106 : 128, ease.smooth(seg(u, 0.18, 0.74)));
      const aSingle = 1 - splitP;
      const showRing = u < 0.14;
      s += divCell(cx, cy, cellR, { seed: 4, pinch: pinchP, ring: showRing, a: n1(aSingle) });
      // Subtle contractile furrow highlight while pinching
      if (pinchP > 0.12 && splitP < 0.85) {
        const halfH = cellR * 0.94 * (1 - 0.72 * pinchP);
        const fA = 0.55 * Math.sin(unit((pinchP - 0.1) / 0.9) * Math.PI) * (1 - splitP);
        s += `<line x1="${n1(cx)}" y1="${n1(cy - halfH - 4)}" x2="${n1(cx)}" y2="${n1(cy + halfH + 4)}" style="stroke:${mx('gold', 'strata-6', 65)};stroke-width:2.4;stroke-dasharray:4 4;opacity:${n1(fA)}"/>`;
      }
    }
    if (splitP > 0.01) {
      const kSep = mixN(sepX * 0.84, sepX, settleP);
      const rNow = mixN(rKid * 0.92, rKid, settleP);
      const ringOn = splitP > 0.35;
      s += divCell(cx - kSep, cy, rNow, { seed: 6, ring: ringOn, a: n1(splitP) });
      s += divCell(cx + kSep, cy, rNow, { seed: 7, ring: ringOn, a: n1(splitP) });
    }

    // 2. Chromosomes: vertical metaphase stack -> pulling horizontally to left & right poles -> neat row in each daughter
    const kStart = P ? 0.64 : 0.78;
    const kEnd = P ? 0.58 : 0.72;
    const kNow = mixN(kStart, kEnd, ease.smooth(seg(u, 0.20, 0.82)));
    const rowGap = 29 * kEnd;
    const stackOffsets = P ? [-52, -14, 20, 48] : [-62, -16, 24, 58];

    const leftTargets = [];
    const rightTargets = [];
    const leftPts = [];
    const rightPts = [];

    SET.forEach((c, i) => {
      const stackY = cy + stackOffsets[i];
      const finalRowX_L = xL + (i - 1.5) * rowGap;
      const finalRowX_R = xR + (i - 1.5) * rowGap;

      // During pull (0.18 -> 0.56), chromatids move horizontally from center stack to left/right pole clusters
      const poleX_L = cx - sepX * 0.86;
      const poleX_R = cx + sepX * 0.86;
      const midLX = mixN(cx - 5, poleX_L, pullP);
      const midRX = mixN(cx + 5, poleX_R, pullP);

      // During cytokinesis settle (0.56 -> 0.88), chromosomes fan neatly into the 4-across nucleus row
      const fanP = ease.smooth(seg(u, 0.56, 0.88));
      const lx = mixN(midLX, finalRowX_L, fanP);
      const rx = mixN(midRX, finalRowX_R, fanP);
      const ly = mixN(stackY, cy, fanP);
      const ry = mixN(stackY, cy, fanP);

      leftTargets.push([midLX, stackY]);
      rightTargets.push([midRX, stackY]);
      leftPts.push({ c, x: lx, y: ly });
      rightPts.push({ c, x: rx, y: ry });
    });

    // 3. Spindle poles & fibers (appear during alignment + pull, fade as cytokinesis starts)
    const spindleA = alignP * (1 - ease.smooth(seg(u, 0.54, 0.70)));
    if (spindleA > 0.02) {
      const poleDist = mixN(rParent * 0.86, sepX * 1.15, ease.smooth(seg(u, 0.18, 0.60)));
      s += spindlePole(cx - poleDist, cy, leftTargets, spindleA);
      s += spindlePole(cx + poleDist, cy, rightTargets, spindleA);
    }

    // 4. Draw chromosomes
    const dragTilt = 14 * Math.sin(pullP * Math.PI);
    if (u < 0.20) {
      // Joined X-chromosomes aligning on the equator
      SET.forEach((c, i) => {
        const initX = cx + (i - 1.5) * (34 * kStart);
        const stackY = cy + stackOffsets[i];
        const px = mixN(initX, cx, alignP);
        const py = mixN(cy, stackY, alignP);
        const h = (c.h ? 34 : 54) * kStart;
        s += xChrom(px, py, h, COL[c.c], 1);
      });
    } else {
      leftPts.forEach(({ c, x, y }) => {
        const h = (c.h ? 34 : 54) * kNow;
        s += rod(x, y, h, COL[c.c], { rot: -dragTilt });
      });
      rightPts.forEach(({ c, x, y }) => {
        const h = (c.h ? 34 : 54) * kNow;
        s += rod(x, y, h, COL[c.c], { rot: dragTilt });
      });
    }

    // 5. Badges on both daughter cells once separated
    if (settleP > 0.05) {
      const br = P ? 16 : 18;
      s += countBadge(xL + rKid * 0.76, cy - rKid * 0.74, 4, br, settleP);
      s += countBadge(xR + rKid * 0.76, cy - rKid * 0.74, 4, br, settleP);
    }

    const pillText = u < 0.56
      ? (P ? 'Spindle pulls copies apart...' : 'Spindle fibers pull joined copies to opposite poles')
      : u < 0.84
        ? (P ? 'Membrane pinches into 2 cells...' : 'Membrane pinches inward (cytokinesis) into 2 cells')
        : (P ? '2 identical daughters: 4 each' : '2 identical daughters: full set of 4 chromosomes each');
    s += this._pill(W / 2, H - 20, pillText, u >= 0.84 ? 'good' : 'neutral', W);
    return s;
  }

  _renderSplitBad(st, u) {
    const { W, H, portrait: P } = st;
    const cx = W / 2;
    const cy = P ? H * 0.49 : H * 0.52;
    const rParent = P ? 96 : 106;
    const rKid = P ? 65 : 82;
    const sepX = P ? 82 : 134;
    const xL = cx - sepX;
    const xR = cx + sepX;

    const pullP = ease.inOutCubic(seg(u, 0.14, 0.56));
    const pinchP = ease.smooth(seg(u, 0.34, 0.74));
    const splitP = ease.smooth(seg(u, 0.70, 0.86));
    const settleP = ease.outCubic(seg(u, 0.78, 1.0));

    let s = '';

    // 1. Cell membrane pinching and splitting without prior copying
    if (splitP < 0.99) {
      const cellR = mixN(rParent, P ? 106 : 128, ease.smooth(seg(u, 0.14, 0.72)));
      s += divCell(cx, cy, cellR, { seed: 4, pinch: pinchP, ring: u < 0.12, a: n1(1 - splitP) });
    }
    if (splitP > 0.01) {
      const kSep = mixN(sepX * 0.84, sepX, settleP);
      const rNow = mixN(rKid * 0.92, rKid, settleP);
      s += divCell(cx - kSep, cy, rNow, { seed: 8, ring: splitP > 0.35, a: n1(splitP) });
      s += divCell(cx + kSep, cy, rNow, { seed: 9, ring: splitP > 0.35, a: n1(splitP) });
    }

    const kStart = P ? 0.90 : 1.0;
    const kEnd = P ? 0.62 : 0.74;
    const kNow = mixN(kStart, kEnd, ease.smooth(seg(u, 0.16, 0.80)));
    const rowGap = 29 * kEnd;
    const startGap = 30 * kStart;

    // 2. Dashed ghost slots appear in the daughter cells to make the 2 MISSING chromosomes obvious
    if (settleP > 0.05) {
      const missL = [1, 2];
      const missR = [0, 3];
      for (const idx of missL) {
        const gx = xL + (idx - 1.5) * rowGap;
        const gh = (SET[idx].h ? 34 : 54) * kEnd;
        s += ghostRod(gx, cy, gh, 0.75 * settleP);
      }
      for (const idx of missR) {
        const gx = xR + (idx - 1.5) * rowGap;
        const gh = (SET[idx].h ? 34 : 54) * kEnd;
        s += ghostRod(gx, cy, gh, 0.75 * settleP);
      }
    }

    // 3. Only 2 uncopied chromosomes go left and 2 go right
    const leftTargets = [];
    const rightTargets = [];
    const dragTilt = 11 * Math.sin(pullP * Math.PI);

    const drawMoved = (list, side) => {
      const targetCenter = side < 0 ? xL : xR;
      list.forEach((c) => {
        const startX = cx + (c.slot - 1.5) * startGap;
        const endX = targetCenter + (c.slot - 1.5) * rowGap;
        const px = mixN(startX, endX, pullP);
        const h = (c.h ? 34 : 54) * kNow;
        if (side < 0) leftTargets.push([px, cy]);
        else rightTargets.push([px, cy]);
        s += rod(px, cy, h, COL[c.c], { rot: side * dragTilt });
      });
    };

    // Draw spindle first, then rods over it
    const spindleA = ease.smooth(seg(u, 0.04, 0.18)) * (1 - ease.smooth(seg(u, 0.52, 0.68)));
    if (spindleA > 0.02) {
      const lT = HALF_L.map((c) => [mixN(cx + (c.slot - 1.5) * startGap, xL + (c.slot - 1.5) * rowGap, pullP), cy]);
      const rT = HALF_R.map((c) => [mixN(cx + (c.slot - 1.5) * startGap, xR + (c.slot - 1.5) * rowGap, pullP), cy]);
      const poleDist = mixN(rParent * 0.86, sepX * 1.15, ease.smooth(seg(u, 0.14, 0.58)));
      s += spindlePole(cx - poleDist, cy, lT, spindleA);
      s += spindlePole(cx + poleDist, cy, rT, spindleA);
    }
    drawMoved(HALF_L, -1);
    drawMoved(HALF_R, 1);

    // 4. Warning "2" badges
    if (settleP > 0.05) {
      const br = P ? 16 : 18;
      s += warnBadge(xL + rKid * 0.76, cy - rKid * 0.74, 2, br, settleP);
      s += warnBadge(xR + rKid * 0.76, cy - rKid * 0.74, 2, br, settleP);
    }

    const pillText = u < 0.76
      ? (P ? 'Splitting without copying DNA...' : 'Splitting without copying: only 4 rods to share')
      : (P ? 'Only 2 each — half is missing' : 'Only 2 chromosomes each — half the DNA is missing');
    s += this._pill(W / 2, H - 20, pillText, 'warn', W);
    return s;
  }

  _renderRounds(st, u) {
    const { W, H, portrait: P } = st;
    const levels = [1, 2, 4];
    const g1 = ease.outCubic(seg(u, 0.14, 0.52));
    const g2 = ease.outCubic(seg(u, 0.48, 0.90));
    const a1 = ease.smooth(seg(u, 0.08, 0.34));
    const a2 = ease.smooth(seg(u, 0.42, 0.68));
    let s = '';

    if (P) {
      const ys = [82, 182, 294];
      const rs = [34, 30, 26];
      const xPos = (n, i) => 46 + (W - 58) * ((i + 0.5) / n);

      // Arrows
      if (a1 > 0.02) {
        s += `<g opacity="${n1(a1)}">`;
        for (const d of [0, 1]) {
          s += arrow(xPos(1, 0), ys[0] + rs[0] + 4, xPos(2, d), ys[1] - rs[1] - 6, { w: 2.6, h: 6 });
        }
        s += `</g>`;
      }
      if (a2 > 0.02) {
        s += `<g opacity="${n1(a2)}">`;
        for (let i = 0; i < 2; i++) {
          for (const d of [0, 1]) {
            s += arrow(xPos(2, i), ys[1] + rs[1] + 4, xPos(4, i * 2 + d), ys[2] - rs[2] - 6, { w: 2.4, h: 6 });
          }
        }
        s += `</g>`;
      }

      levels.forEach((n, l) => {
        const prog = l === 0 ? 1 : l === 1 ? g1 : g2;
        if (prog <= 0.01) return;
        for (let i = 0; i < n; i++) {
          const tx = xPos(n, i);
          const ty = ys[l];
          const px = l === 0 ? tx : mixN(xPos(n / 2, i >> 1), tx, prog);
          const py = l === 0 ? ty : mixN(ys[l - 1], ty, prog);
          const r = rs[l];
          s += `<g opacity="${n1(Math.min(1, prog * 1.4))}">${divCell(px, py, r, { seed: 3 + i, ring: false })}${setOf(SET, px, py, r / 56, { gap: 26 })}</g>`;
          s += countBadge(px + r * 0.78, py - r * 0.72, 4, 13, prog);
        }
        s += `<g opacity="${n1(prog)}">${label(20, ys[l] + 5, `${n}`, { size: 17, display: true })}</g>`;
      });
    } else {
      const xs = [W * 0.14, W * 0.46, W * 0.80];
      const rs = [48, 42, 32];
      const yPos = (n, i) => 52 + (H - 86) * ((i + 0.5) / n);

      if (a1 > 0.02) {
        s += `<g opacity="${n1(a1)}">`;
        for (const d of [0, 1]) {
          s += arrow(xs[0] + rs[0] + 8, yPos(1, 0), xs[1] - rs[1] - 10, yPos(2, d), { w: 3, h: 7 });
        }
        s += `</g>`;
      }
      if (a2 > 0.02) {
        s += `<g opacity="${n1(a2)}">`;
        for (let i = 0; i < 2; i++) {
          for (const d of [0, 1]) {
            s += arrow(xs[1] + rs[1] + 8, yPos(2, i), xs[2] - rs[2] - 10, yPos(4, i * 2 + d), { w: 2.8, h: 7 });
          }
        }
        s += `</g>`;
      }

      levels.forEach((n, l) => {
        const prog = l === 0 ? 1 : l === 1 ? g1 : g2;
        if (prog <= 0.01) return;
        for (let i = 0; i < n; i++) {
          const tx = xs[l];
          const ty = yPos(n, i);
          const px = l === 0 ? tx : mixN(xs[l - 1], tx, prog);
          const py = l === 0 ? ty : mixN(yPos(n / 2, i >> 1), ty, prog);
          const r = rs[l];
          s += `<g opacity="${n1(Math.min(1, prog * 1.4))}">${divCell(px, py, r, { seed: 3 + i, ring: false })}${setOf(SET, px, py, r / 58, { gap: 28 })}</g>`;
          s += countBadge(px + r * 0.78, py - r * 0.74, 4, l === 2 ? 13 : 15, prog);
        }
        s += `<g opacity="${n1(prog)}">${label(xs[l], H - 14, `${n} ${n === 1 ? 'cell' : 'cells'}`, { size: 16, display: true })}</g>`;
      });
    }
    return s;
  }

  _stageMarkup(st, t) {
    const len = this._animDuration();
    const u = len > 0 ? unit(t / len) : 1;
    if (this._view === 'rounds') return this._renderRounds(st, u);
    if (this._stage === 'Copy DNA first') return this._renderCopy(st, u);
    if (this._stage === 'Divide into 2 cells') return this._renderDivide(st, u);
    if (this._stage === 'Split without copying') return this._renderSplitBad(st, u);
    return this._renderParent(st, u);
  }

  animate(st, t = 0) {
    anim(this, 'stage', this._stageMarkup(st, t));
  }

  paint(st) {
    const W = st.W;
    const H = st.H;
    const P = st.portrait;
    let s = depthField(W, H, { tone: 'green', seed: 51 });
    const title = (t) => label(W / 2, P ? 24 : 26, t, { size: P ? 17 : 20, display: true });

    let heading = 'Parent body cell: 4 chromosomes';
    if (this._view === 'rounds') {
      heading = 'Repeated mitosis: every cell keeps 4';
    } else if (this._stage === 'Copy DNA first') {
      heading = 'Step 1: Copy DNA first (4 doubled)';
    } else if (this._stage === 'Split without copying') {
      heading = 'Split without copying: incomplete sets!';
    } else if (this._stage === 'Divide into 2 cells') {
      heading = 'Step 2: Copies separate — 4 and 4';
    }

    s += title(heading);
    s += `<g data-anim="stage">${this._stageMarkup(st, this.clock ?? 0)}</g>`;

    const showReplay = this._view === 'rounds' || this._stage !== 'Parent cell (4)';
    const replayIcon =
      '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="display:block;flex:none">' +
      '<path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    const over = showReplay
      ? `<button type="button" class="ml-replay" aria-label="Replay animation">${replayIcon}<span>Replay</span></button>`
      : '';

    return { svg: cwFrame(st, 'ml', s), over };
  }
}
