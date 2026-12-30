// GameteHalfLabScene — Socratic episode companion simulation for reproduction L03.
// Rebuilt with real SvgScene play() + animate() biological motion using CellArt & PlantArt:
// homologous chromosome pairs splitting into gametes, gametes fusing into a zygote,
// broken vs complete pair restoration, and animated generational growth vs stability bars.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import { ease } from 'simulations/base/kit/SimAnim.js';
import { PLANT_COLOR_MAP, svgPlantColour as pc, label, frame, anim } from '../shared/PlantArt.js';
import { cellBody, rod, pairTone } from '../shared/CellArt.js';
import { microField } from '../shared/Scapes.js';

const r1 = (v) => Math.round(v * 10) / 10;
const unit = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const mixN = (a, b, t) => a + (b - a) * t;
const seg = (u, a, b) => unit((u - a) / (b - a));

const DANGER = 'var(--sim-danger, var(--sim-series-2))';
const PAPER = 'var(--sim-elev-peak)';
const DANGER_BG = 'color-mix(in oklab, var(--sim-danger, var(--sim-series-2)) 18%, var(--sim-elev-peak))';
const ACCENT = 'var(--sim-accent)';
const ACCENT_BG = 'color-mix(in oklab, var(--sim-accent) 16%, var(--sim-elev-peak))';
const GOLD_GLOW = 'color-mix(in oklab, var(--sim-gold) 45%, var(--sim-elev-peak))';

const CSS = `
.svs { padding: 4px; }
.sim-dom-root--portrait.svs { padding: 2px 0; }
.gh-hit, .gh-replay { cursor: pointer; }
.gh-hit:focus-visible, .gh-replay:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 2px; }
`;

/** Compact count badge (always >= 15px font). */
function countPill(x, y, text, o = {}) {
  const warn = !!o.warn;
  const ok = !!o.ok;
  const fs = Math.max(15, o.size ?? 15);
  const w = o.w ?? Math.max(46, text.length * fs * 0.62 + 18);
  const h = o.h ?? 26;
  const fill = o.fill ?? (warn ? DANGER_BG : ok ? ACCENT_BG : PAPER);
  const stroke = o.stroke ?? (warn ? DANGER : ok ? ACCENT : pc('ink'));
  const ink = o.ink ?? pc('ink');
  const op = o.a !== undefined ? ` opacity="${r1(o.a)}"` : '';
  return `<g${op}>`
    + `<rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h / 2)}" style="fill:${fill};stroke:${stroke};stroke-width:2"/>`
    + `<text x="${r1(x)}" y="${r1(y + fs * 0.35)}" text-anchor="middle" style="font:700 ${fs}px var(--sim-font-display, var(--sim-font));fill:${ink}">${text}</text>`
    + `</g>`;
}

/** Interactive SVG pill button (always >= 15px font). */
function actionPill(x, y, w, h, text, o = {}) {
  const fs = Math.max(15, o.size ?? 15);
  const fill = o.fill ?? PAPER;
  const stroke = o.stroke ?? ACCENT;
  const ink = o.ink ?? pc('ink');
  const cls = o.cls ?? 'gh-hit';
  const attrs = o.dataMode
    ? ` class="${cls}" data-mode="${o.dataMode}" role="button" tabindex="0"`
    : ` class="${cls}" role="button" tabindex="0"`;
  return `<g${attrs}>`
    + `<rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(h / 2)}" style="fill:${fill};stroke:${stroke};stroke-width:2"/>`
    + `<text x="${r1(x)}" y="${r1(y + fs * 0.35)}" text-anchor="middle" style="font:700 ${fs}px var(--sim-font-display, var(--sim-font));fill:${ink}">${text}</text>`
    + `</g>`;
}

/** Straight or softly curved arrow between two points. */
function flowArrow(x0, y0, x1, y1, o = {}) {
  const op = o.a !== undefined ? o.a : 1;
  if (op <= 0.02) return '';
  const col = o.col ?? pc('ink');
  const dash = o.dashed ? 'stroke-dasharray:5 5;' : '';
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const hl = 8;
  const ax1 = x1 - hl * Math.cos(ang - 0.5), ay1 = y1 - hl * Math.sin(ang - 0.5);
  const ax2 = x1 - hl * Math.cos(ang + 0.5), ay2 = y1 - hl * Math.sin(ang + 0.5);
  return `<g opacity="${r1(op)}">`
    + `<path d="M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}" style="fill:none;stroke:${col};stroke-width:2.4;stroke-linecap:round;${dash}"/>`
    + `<path d="M${r1(ax1)} ${r1(ay1)}L${r1(x1)} ${r1(y1)}L${r1(ax2)} ${r1(ay2)}" style="fill:none;stroke:${col};stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"/>`
    + `</g>`;
}

/** Three homologous chromosome pairs (6 rods) inside a cell at (cx, cy). */
function threePairs(cx, cy, spread, rh, o = {}) {
  const op = o.a !== undefined ? o.a : 1;
  if (op <= 0.02) return '';
  const pairGap = o.pairGap ?? rh * 0.24;
  let s = `<g opacity="${r1(op)}">`;
  for (let i = 0; i < 3; i++) {
    const px = cx + (i - 1) * spread;
    s += rod(px - pairGap, cy, rh, pairTone(i, 0), { rot: -4, w: o.w });
    s += rod(px + pairGap, cy, rh, pairTone(i, 1), { rot: 4, w: o.w });
  }
  s += '</g>';
  return s;
}

/** Crowded chromosome bundle for 92 (12 rods) or 184 (24 rods) cells. */
function crowdedChroms(cx, cy, rx, ry, copiesPerPair, rh, a = 1) {
  if (a <= 0.02) return '';
  const total = 3 * copiesPerPair;
  let s = `<g opacity="${r1(a)}">`;
  for (let k = 0; k < total; k++) {
    const pair = k % 3;
    const side = Math.floor(k / 3) % 2;
    const row = copiesPerPair > 4 ? (k < total / 2 ? -0.34 : 0.34) : 0;
    const rowCount = copiesPerPair > 4 ? total / 2 : total;
    const idxInRow = copiesPerPair > 4 ? k % rowCount : k;
    const u = rowCount > 1 ? idxInRow / (rowCount - 1) - 0.5 : 0;
    const x = cx + u * rx * 1.32;
    const y = cy + row * ry * 0.92 + ((k % 2 ? 1 : -1) * 2.5);
    const rot = (u * 26) + (k % 2 ? 7 : -7);
    s += rod(x, y, rh, pairTone(pair, side), { rot, w: Math.max(4.4, rh * 0.23) });
  }
  s += '</g>';
  return s;
}

/** Generational vertical bar chart (Parents / Child / Grandchild) inside a clean panel. */
function genBarChart(x, y, w, h, bars, title) {
  let s = `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="14" style="fill:${PAPER};fill-opacity:0.9;stroke:${pc('ink')};stroke-width:1.8"/>`;
  s += label(x + w / 2, y + 22, title, { size: 15, display: true });
  const baseY = y + h - 30;
  const maxBarH = h - 78;
  const colW = (w - 24) / bars.length;
  // Subtle baseline
  s += `<line x1="${r1(x + 12)}" y1="${r1(baseY)}" x2="${r1(x + w - 12)}" y2="${r1(baseY)}" style="stroke:${pc('ink')};stroke-width:1.5;opacity:0.45"/>`;
  bars.forEach((b, i) => {
    const cx = x + 12 + (i + 0.5) * colW;
    const bw = Math.min(34, colW * 0.62);
    const bh = Math.max(4, (b.val / b.max) * maxBarH * unit(b.p));
    const topY = baseY - bh;
    const col = b.warn ? DANGER : ACCENT;
    if (b.p > 0.02) {
      s += `<rect x="${r1(cx - bw / 2)}" y="${r1(topY)}" width="${r1(bw)}" height="${r1(bh)}" rx="6" style="fill:${col};stroke:${pc('ink')};stroke-width:1.5;opacity:${r1(0.25 + 0.75 * unit(b.p))}"/>`;
      const shown = Math.round(b.val * ease.outCubic(unit(b.p)));
      s += label(cx, topY - 7, String(shown), { size: 15, display: true });
    }
    s += label(cx, baseY + 19, b.tag, { size: 15 });
  });
  return s;
}

export class GameteHalfLabScene extends SvgScene {
  static WIDTH = 640;
  static HEIGHT = 338;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static PORTRAIT_WIDTH = 350;
  static PORTRAIT_HEIGHT = 394;
  static COLOR_MAP = PLANT_COLOR_MAP;
  static MIN_SCALE = 0.85;
  static ARIA_LABEL = 'Interactive chromosome lab comparing passing all 46 chromosomes, passing one chromosome from each pair (23), and passing a random 23 chromosomes across generations.';

  static CONTROLS = [
    {
      id: 'mode',
      type: 'segmented',
      label: 'Each parent passes',
      options: [
        { value: 'Parents (46)', label: 'Parents' },
        { value: 'Full 46', label: 'Full 46' },
        { value: '1 per pair (23)', label: '1 per pair' },
        { value: 'Random 23', label: 'Random 23' },
      ],
      value: 'Parents (46)',
    },
  ];

  static EPISODE_STATES = {
    'setup-parents': {
      params: { view: 'setup', mode: 'Parents (46)' },
      interactiveControls: [],
      ariaLabel: 'Two human parent body cells with 46 chromosomes each above empty child and grandchild cells.',
    },
    'observe-generations': {
      params: { view: 'lab', mode: 'Parents (46)' },
      interactiveControls: ['mode'],
      ariaLabel: 'Interactive lab: choose Full 46 or 1 per pair (23) to see what happens to chromosome counts in the child and grandchild.',
      observations: {
        mode: {
          'Parents (46)': { en: 'Starting view: two parent cells with 46 chromosomes each.' },
          'Full 46': { en: 'Passing all 46 gives 92 in the child and 184 in the grandchild — the number doubles every generation.' },
          '1 per pair (23)': { en: 'Passing 1 from each pair (23) gives 23 + 23 = 46 in the child and 46 in the grandchild — steady every generation.' },
          'Random 23': { en: 'Passing a random 23 gives 46 total, but some pairs get extra copies while other pairs are missing.' },
        },
      },
    },
    'compare-full-vs-half': {
      params: { view: 'compare', mode: 'Full 46' },
      interactiveControls: [],
      ariaLabel: 'Side-by-side comparison: Full 46 doubles from 46 to 92 to 184, while 1 per pair (23) keeps every generation steady at 46.',
    },
    'observe-pair-rule': {
      params: { view: 'lab', mode: '1 per pair (23)' },
      interactiveControls: [],
      ariaLabel: 'Two gametes each carrying one chromosome from every pair join so the child restores all complete pairs (46 chromosomes).',
    },
    'lab-random-23': {
      params: { view: 'lab', mode: '1 per pair (23)' },
      interactiveControls: ['mode'],
      ariaLabel: 'Interactive pair-check lab: switch to Random 23 to see what happens when a gamete carries 23 random chromosomes instead of one from each pair.',
      observations: {
        mode: {
          'Parents (46)': { en: 'Starting view: two parent cells with 46 chromosomes each.' },
          'Full 46': { en: 'Passing all 46 doubles the chromosome count to 92 in the child and 184 in the grandchild.' },
          '1 per pair (23)': { en: 'One chromosome from each pair restores every pair cleanly in the child.' },
          'Random 23': { en: 'With Random 23, the total is 46, but Pair 1 and Pair 2 have extra copies while Pair 3 is completely missing.' },
        },
      },
    },
    'summary-halving': {
      params: { view: 'compare', mode: '1 per pair (23)' },
      interactiveControls: [],
      ariaLabel: 'Summary comparison showing why gametes must carry half the body-cell count, with one chromosome from every pair.',
    },
  };

  constructor(...args) {
    super(...args);
    this._view = 'setup';
    this._mode = 'Parents (46)';
    this._animDur = 2.6;
  }

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 390 : 330; }

  _guard(id) {
    if (Array.isArray(this._episodeInteractiveControls)) {
      return this._episodeInteractiveControls.includes(id);
    }
    return true;
  }

  getControlValue(id) {
    if (id === 'mode') return this._mode;
    return undefined;
  }

  _durationForState() {
    if (this._view === 'compare') return 3.0;
    if (this._view === 'setup' || this._mode === 'Parents (46)') return 1.4;
    if (this._mode === 'Full 46') return 3.2;
    if (this._mode === 'Random 23') return 3.0;
    return 3.4; // 1 per pair (23)
  }

  _triggerAnim() {
    this._animDur = this._durationForState();
    this.play(this._animDur);
  }

  applyWorldParams(p = {}) {
    if (p.view != null) this._view = String(p.view);
    if (p.mode != null) this._mode = String(p.mode);
    this.repaint();
    this._triggerAnim();
  }

  onControlChange(id, value) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'view') {
      this._view = String(value);
      this.repaint();
      this._triggerAnim();
      return;
    }
    if (id === 'mode') {
      this._mode = String(value);
      if (!this._applyingEpisodeState) {
        this.recordObservation?.('mode', this._mode);
      }
      this.repaint();
      this._triggerAnim();
    }
  }

  async setup() {
    this._view = 'setup';
    this._mode = 'Parents (46)';
    await super.setup();
    this._onClick = (e) => {
      const replay = e.target.closest?.('.gh-replay');
      if (replay && this.root.contains(replay)) {
        e.stopPropagation();
        e.preventDefault();
        this._triggerAnim();
        return;
      }
      const hit = e.target.closest?.('[data-mode]');
      if (!hit || !this.root.contains(hit)) return;
      if (!this._guard('mode')) return;
      const next = hit.dataset.mode;
      if (!next) return;
      this._mode = next;
      this.repaint();
      this._triggerAnim();
      this.recordObservation?.('mode', this._mode);
    };
    this._onKeyDown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target.closest?.('.gh-replay, [data-mode]');
      if (!target || !this.root.contains(target)) return;
      e.preventDefault();
      target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    };
    this.root.addEventListener('click', this._onClick);
    this.root.addEventListener('keydown', this._onKeyDown);
    this._triggerAnim();
  }

  destroy() {
    this.root?.removeEventListener('click', this._onClick);
    this.root?.removeEventListener('keydown', this._onKeyDown);
    super.destroy();
  }

  _replayBtn(W, P) {
    const bw = 90, bh = 26;
    const bx = W - bw / 2 - 12;
    const by = P ? 22 : 22;
    const ix = bx - 28, iy = by;
    const icon = `<path d="M${r1(ix + 4)} ${r1(iy - 3)}A5 5 0 1 0 ${r1(ix + 4.5)} ${r1(iy + 2)}" style="fill:none;stroke:${pc('ink')};stroke-width:2;stroke-linecap:round"/>`
      + `<path d="M${r1(ix + 1)} ${r1(iy - 6)}L${r1(ix + 5)} ${r1(iy - 3)}L${r1(ix + 1.5)} ${r1(iy)}" style="fill:none;stroke:${pc('ink')};stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/>`;
    return `<g class="gh-replay" role="button" tabindex="0">`
      + `<rect x="${r1(bx - bw / 2)}" y="${r1(by - bh / 2)}" width="${r1(bw)}" height="${r1(bh)}" rx="${r1(bh / 2)}" style="fill:${PAPER};stroke:${pc('ink')};stroke-width:2"/>`
      + icon
      + `<text x="${r1(bx + 10)}" y="${r1(by + 5.2)}" text-anchor="middle" style="font:700 15px var(--sim-font-display, var(--sim-font));fill:${pc('ink')}">Replay</text>`
      + `</g>`;
  }

  // ── 1. SETUP: Two Parent Body Cells (3 pairs shown for 23 pairs) ──────────
  _renderSetup(W, H, P, u, interactive) {
    const pop = ease.outCubic(seg(u, 0.0, 0.55));
    const pulse = 0.72 + 0.28 * Math.sin(u * Math.PI * 2);
    let s = '';

    const rx = P ? 62 : 76, ry = P ? 44 : 46;
    const y1 = P ? 96 : 86;
    const p1x = P ? W * 0.26 : W * 0.28;
    const p2x = P ? W * 0.74 : W * 0.72;
    const rh = P ? 32 : 36;
    const sp = P ? 30 : 38;

    s += label(W / 2, 26, 'Each parent body cell has 23 pairs (46)', { size: P ? 15 : 17, display: true });

    [p1x, p2x].forEach((px, idx) => {
      s += cellBody(px, y1, rx, ry, { nr: ry * 0.8, seed: 4 + idx * 5 });
      s += threePairs(px, y1, sp, rh * (0.75 + 0.25 * pop), { a: unit(pop * 1.2) });
      s += countPill(px, y1 + ry + 18, 'Parent: 46', { w: 102, size: 15 });
    });
    s += label(W / 2, y1 + 8, '+', { size: 24, display: true });

    const y2 = P ? 224 : 186;
    const y3 = P ? 314 : 262;
    const rc = P ? 28 : 26;
    s += flowArrow(p1x + 26, y1 + ry + 32, W / 2 - 22, y2 - rc - 5, { dashed: true, a: 0.85 });
    s += flowArrow(p2x - 26, y1 + ry + 32, W / 2 + 22, y2 - rc - 5, { dashed: true, a: 0.85 });

    s += `<circle cx="${r1(W / 2)}" cy="${r1(y2)}" r="${rc}" style="fill:${PAPER};fill-opacity:0.86;stroke:${pc('ink')};stroke-width:2.5;stroke-dasharray:6 5;opacity:${r1(pulse)}"/>`;
    s += label(W / 2, y2 + 9, '?', { size: 24, display: true });
    s += label(W / 2 + rc + 44, y2 + 6, 'Child', { size: 16, display: true });

    s += flowArrow(W / 2, y2 + rc + 5, W / 2, y3 - rc - 5, { dashed: true, a: 0.85 });
    s += `<circle cx="${r1(W / 2)}" cy="${r1(y3)}" r="${rc}" style="fill:${PAPER};fill-opacity:0.86;stroke:${pc('ink')};stroke-width:2.5;stroke-dasharray:6 5;opacity:${r1(pulse)}"/>`;
    s += label(W / 2, y3 + 9, '?', { size: 24, display: true });
    s += label(W / 2 + rc + 64, y3 + 6, 'Grandchild', { size: 16, display: true });

    if (interactive) {
      const py = H - 22;
      const bw = P ? 148 : 162;
      s += actionPill(W / 2 - bw / 2 - 8, py, bw, 28, 'Test: Full 46', { dataMode: 'Full 46', size: 15 });
      s += actionPill(W / 2 + bw / 2 + 8, py, bw, 28, 'Test: 1 per pair', { dataMode: '1 per pair (23)', size: 15 });
    }
    return s;
  }

  // ── 2. FULL 46: Animated Fusion & Runaway Doubling (46 → 92 → 184) ────────
  _renderFull46(W, H, P, u) {
    const fuse1 = ease.inOutCubic(seg(u, 0.06, 0.38));
    const childPop = ease.outCubic(seg(u, 0.34, 0.50));
    const fuse2 = ease.inOutCubic(seg(u, 0.50, 0.80));
    const grandPop = ease.outCubic(seg(u, 0.76, 0.94));

    let s = '';
    if (P) {
      s += label(126, 26, 'Full 46 passed', { size: 16, display: true });
      const y1 = 72, y2 = 162, y3 = 250;
      const p1x = mixN(96, 152, fuse1 * 0.32);
      const p2x = mixN(254, 198, fuse1 * 0.32);
      s += cellBody(p1x, y1, 46, 30, { nr: 23, seed: 2 }) + threePairs(p1x, y1, 18, 22, { pairGap: 5 });
      s += cellBody(p2x, y1, 46, 30, { nr: 23, seed: 9 }) + threePairs(p2x, y1, 18, 22, { pairGap: 5 });
      s += label(W / 2, y1 + 6, '+', { size: 22, display: true });
      s += countPill(44, y1, '46', { w: 46 });
      s += countPill(W - 44, y1, '46', { w: 46 });

      s += flowArrow(W / 2, y1 + 34, W / 2, y2 - 38, { a: seg(u, 0.22, 0.38) });
      if (childPop > 0.02) {
        const crx = 62 * (0.75 + 0.25 * childPop), cry = 32 * (0.75 + 0.25 * childPop);
        s += cellBody(W / 2, y2, crx, cry, { nr: cry * 0.82, seed: 11 });
        s += `<ellipse cx="${r1(W / 2)}" cy="${r1(y2)}" rx="${r1(crx + 3)}" ry="${r1(cry + 3)}" style="fill:none;stroke:${DANGER};stroke-width:2.6;stroke-dasharray:6 4"/>`;
        s += crowdedChroms(W / 2, y2, crx * 0.85, cry * 0.8, 4, 20, childPop);
        s += countPill(W / 2 + crx + 36, y2, '92', { warn: true, w: 52, a: childPop });
        s += label(W / 2 - crx - 38, y2 + 5, 'Child', { size: 15, display: true });
      }

      s += flowArrow(W / 2, y2 + 36, W / 2, y3 - 40, { a: seg(u, 0.62, 0.78) });
      if (grandPop > 0.02) {
        const grx = 76 * (0.75 + 0.25 * grandPop), gry = 36 * (0.75 + 0.25 * grandPop);
        s += cellBody(W / 2, y3, grx, gry, { nr: gry * 0.85, seed: 19 });
        s += `<ellipse cx="${r1(W / 2)}" cy="${r1(y3)}" rx="${r1(grx + 3)}" ry="${r1(gry + 3)}" style="fill:none;stroke:${DANGER};stroke-width:3;stroke-dasharray:6 4"/>`;
        s += crowdedChroms(W / 2, y3, grx * 0.88, gry * 0.82, 8, 16, grandPop);
        s += countPill(W / 2 + grx + 36, y3, '184', { warn: true, w: 58, a: grandPop });
      }

      // Bottom horizontal growth summary strip
      s += `<rect x="14" y="302" width="${W - 28}" height="74" rx="12" style="fill:${PAPER};fill-opacity:0.9;stroke:${DANGER};stroke-width:2"/>`;
      s += label(W / 2, 326, '46 \u2192 92 \u2192 184 (doubles!)', { size: 16, display: true });
      const bwMax = W - 110;
      const drawRow = (ry, tag, val, p, warn) => {
        const bw = Math.max(10, (val / 184) * bwMax * unit(p));
        s += label(56, ry + 5, tag, { size: 15, anchor: 'end' });
        s += `<rect x="64" y="${r1(ry - 7)}" width="${r1(bw)}" height="12" rx="6" style="fill:${warn ? DANGER : ACCENT};opacity:${r1(0.3 + 0.7 * unit(p))}"/>`;
      };
      drawRow(344, 'P', 46, 1, false);
      drawRow(356, 'C', 92, seg(u, 0.34, 0.56), true);
      drawRow(368, 'G', 184, seg(u, 0.74, 0.96), true);
    } else {
      s += label(212, 26, 'Full 46 passed: chromosomes crowd & double', { size: 16, display: true });

      const cx = 205;
      const y1 = 76, y2 = 166, y3 = 266;
      const p1x = mixN(118, 162, fuse1 * 0.35);
      const p2x = mixN(292, 248, fuse1 * 0.35);

      // Row 1: Two Parents (46 + 46)
      s += cellBody(p1x, y1, 56, 34, { nr: 26, seed: 2 }) + threePairs(p1x, y1, 24, 24, { pairGap: 6 });
      s += cellBody(p2x, y1, 56, 34, { nr: 26, seed: 8 }) + threePairs(p2x, y1, 24, 24, { pairGap: 6 });
      s += label(cx, y1 + 7, '+', { size: 22, display: true });
      s += countPill(38, y1, '46', { w: 48 });
      s += countPill(372, y1, '46', { w: 48 });

      // Arrow to Child (92)
      s += flowArrow(cx, y1 + 38, cx, y2 - 42, { a: seg(u, 0.22, 0.38) });

      // Row 2: Child (92) + partner hint
      if (childPop > 0.02) {
        const crx = 78 * (0.78 + 0.22 * childPop), cry = 36 * (0.78 + 0.22 * childPop);
        s += cellBody(cx, y2, crx, cry, { nr: cry * 0.84, seed: 13 });
        s += `<ellipse cx="${r1(cx)}" cy="${r1(y2)}" rx="${r1(crx + 3)}" ry="${r1(cry + 3)}" style="fill:none;stroke:${DANGER};stroke-width:2.6;stroke-dasharray:6 4"/>`;
        s += crowdedChroms(cx, y2, crx * 0.86, cry * 0.8, 4, 22, childPop);
        s += label(66, y2 + 5, 'Child', { size: 15, display: true });
        s += countPill(344, y2, '92 (+92)', { warn: true, w: 94, a: childPop });
      }

      // Arrow to Grandchild (184)
      s += flowArrow(cx, y2 + 40, cx, y3 - 46, { a: seg(u, 0.56, 0.76) });

      // Row 3: Grandchild (184)
      if (grandPop > 0.02) {
        const grx = 96 * (0.78 + 0.22 * grandPop), gry = 42 * (0.78 + 0.22 * grandPop);
        s += cellBody(cx, y3, grx, gry, { nr: gry * 0.86, seed: 21 });
        s += `<ellipse cx="${r1(cx)}" cy="${r1(y3)}" rx="${r1(grx + 3)}" ry="${r1(gry + 3)}" style="fill:none;stroke:${DANGER};stroke-width:3;stroke-dasharray:6 4"/>`;
        s += crowdedChroms(cx, y3, grx * 0.88, gry * 0.84, 8, 18, grandPop);
        s += label(56, y3 + 5, 'Grandchild', { size: 15, display: true });
        s += countPill(354, y3, '184!', { warn: true, w: 66, a: grandPop });
      }

      // Right Panel: Live Generational Growth Bar Chart
      s += genBarChart(418, 46, 206, 268, [
        { tag: 'Par', val: 46, max: 184, p: 1, warn: false },
        { tag: 'Ch', val: 92, max: 184, p: seg(u, 0.34, 0.56), warn: true },
        { tag: 'Gr', val: 184, max: 184, p: seg(u, 0.74, 0.96), warn: true },
      ], 'Count doubles (\u00d72)');
    }
    return s;
  }

  // ── 3. 1 PER PAIR (23): Pairs Split → Gametes Fuse → Zygote Restored ──────
  _renderOnePerPair(W, H, P, u, interactive) {
    // Phase 1: 0..0.40 Parent cells pinch & split pairs into Gametes (23)
    // Phase 2: 0.42..0.78 Gametes glide inward & fuse into Zygote (46)
    // Phase 3: 0.76..1.00 Restored pairs glow + steady bar chart fills
    const split = ease.inOutCubic(seg(u, 0.04, 0.38));
    const fuse = ease.inOutCubic(seg(u, 0.44, 0.76));
    const zygPop = ease.outCubic(seg(u, 0.70, 0.90));
    const mix = [[0, 1, 0], [1, 0, 1]];

    let s = '';
    if (P) {
      s += label(122, 26, '1 per pair (23)', { size: 16, display: true });

      const yTop = 88;
      const g1x = mixN(90, 146, fuse * 0.42);
      const g2x = mixN(260, 204, fuse * 0.42);
      const gy = mixN(yTop, 178, fuse * 0.65);
      const gr = 42;
      const rh = 30;

      // Two gametes (splitting from parents then gliding inward)
      [g1x, g2x].forEach((gx, k) => {
        const gOp = 1 - seg(u, 0.68, 0.80);
        if (gOp > 0.02) {
          s += `<g opacity="${r1(gOp)}">`;
          s += cellBody(gx, gy, gr * 1.12, gr * 0.92, { nr: gr * 0.72, pinch: (1 - split) * 0.55, seed: 3 + k * 7 });
          for (let i = 0; i < 3; i++) {
            const rx = gx + (i - 1) * 24;
            s += rod(rx, gy, rh, pairTone(i, mix[k][i]), { rot: i === 1 ? 0 : (i ? 6 : -6) });
            // The other member of the pair fades out as the parent splits
            const otherOp = 1 - split;
            if (otherOp > 0.04) {
              const dir = k === 0 ? -1 : 1;
              s += `<g opacity="${r1(otherOp * 0.75)}">${rod(rx + dir * (6 + split * 24), gy - split * 12, rh * 0.88, pairTone(i, 1 - mix[k][i]), { rot: dir * 10 })}</g>`;
            }
          }
          s += countPill(gx, gy + gr + 16, 'Gamete: 23', { ok: true, w: 106, size: 15 });
          s += '</g>';
        }
      });

      if (fuse < 0.72) {
        s += `<g opacity="${r1(1 - seg(u, 0.58, 0.74))}">${label(W / 2, gy + 8, '+', { size: 24, display: true })}</g>`;
      }

      // Zygote at center
      const yc = 216;
      const zrx = 128, zry = 48;
      if (zygPop > 0.02) {
        const glowA = Math.sin(seg(u, 0.68, 0.96) * Math.PI) * 0.45;
        if (glowA > 0.02) {
          s += `<ellipse cx="${r1(W / 2)}" cy="${r1(yc)}" rx="${r1(zrx + 14)}" ry="${r1(zry + 12)}" style="fill:${GOLD_GLOW};opacity:${r1(glowA)}"/>`;
        }
        s += `<g opacity="${r1(zygPop)}">`;
        s += cellBody(W / 2, yc, zrx, zry, { nr: zry * 0.84, seed: 15 });
        for (let i = 0; i < 3; i++) {
          const px = W / 2 + (i - 1) * 72;
          const snap = mixN(26, 9, ease.outCubic(seg(u, 0.70, 0.94)));
          s += rod(px - snap, yc, 34, pairTone(i, 0), { rot: -4 });
          s += rod(px + snap, yc, 34, pairTone(i, 1), { rot: 4 });
        }
        s += countPill(W / 2, yc + zry + 18, 'Child: 23 + 23 = 46', { ok: true, w: 176, size: 15 });
        s += '</g>';
      }

      // Bottom steady strip
      s += `<rect x="14" y="302" width="${W - 28}" height="74" rx="12" style="fill:${PAPER};fill-opacity:0.9;stroke:${ACCENT};stroke-width:2"/>`;
      s += label(W / 2, 326, '46 \u2192 46 \u2192 46 (steady!)', { size: 16, display: true });
      const steadyP = seg(u, 0.74, 0.98);
      for (let i = 0; i < 3; i++) {
        const bx = 64 + i * 94;
        const bw = 72 * (i === 0 ? 1 : steadyP);
        s += `<rect x="${r1(bx)}" y="340" width="${r1(Math.max(8, bw))}" height="12" rx="6" style="fill:${ACCENT};opacity:${r1(i === 0 ? 1 : 0.3 + 0.7 * steadyP)}"/>`;
        s += label(bx + 36, 368, ['Par 46', 'Ch 46', 'Gr 46'][i], { size: 15 });
      }
      if (interactive) {
        s += actionPill(W / 2, 26, 138, 26, 'Try: Random 23', { dataMode: 'Random 23', size: 15 });
      }
    } else {
      // Landscape (640x330): Left biological stage (x: 12..408) + Right stability bar chart (x: 418..624)
      s += label(210, 26, 'Pairs split into gametes (23), then fuse (46)', { size: 16, display: true });

      const yTop = 94;
      const g1x = mixN(108, 178, fuse * 0.55);
      const g2x = mixN(312, 242, fuse * 0.55);
      const gy = mixN(yTop, 212, fuse * 0.78);
      const gr = 46;
      const rh = 34;

      // Two gametes splitting & gliding down to fuse
      const gOp = 1 - seg(u, 0.68, 0.80);
      if (gOp > 0.02) {
        [g1x, g2x].forEach((gx, k) => {
          s += `<g opacity="${r1(gOp)}">`;
          s += cellBody(gx, gy, gr * 1.15, gr * 0.88, { nr: gr * 0.72, pinch: (1 - split) * 0.55, seed: 3 + k * 7 });
          for (let i = 0; i < 3; i++) {
            const rx = gx + (i - 1) * 26;
            s += rod(rx, gy, rh, pairTone(i, mix[k][i]), { rot: i === 1 ? 0 : (i ? 7 : -7) });
            const otherOp = 1 - split;
            if (otherOp > 0.04) {
              const dir = k === 0 ? -1 : 1;
              s += `<g opacity="${r1(otherOp * 0.75)}">${rod(rx + dir * (7 + split * 26), gy - split * 14, rh * 0.88, pairTone(i, 1 - mix[k][i]), { rot: dir * 10 })}</g>`;
            }
          }
          s += countPill(gx, gy + gr + 12, 'Gamete: 23', { ok: true, w: 106, size: 15 });
          s += '</g>';
        });
      }

      // Faint settled gametes at top once fused so learner still sees 23 + 23 -> 46
      const topGhost = seg(u, 0.76, 0.92);
      if (topGhost > 0.02) {
        [108, 312].forEach((gx, k) => {
          s += `<g opacity="${r1(topGhost * 0.9)}">`;
          s += cellBody(gx, yTop, 46, 36, { nr: 28, seed: 3 + k * 7 });
          for (let i = 0; i < 3; i++) {
            s += rod(gx + (i - 1) * 24, yTop, 28, pairTone(i, mix[k][i]), { rot: i === 1 ? 0 : (i ? 6 : -6) });
          }
          s += countPill(gx, yTop + 44, '23', { ok: true, w: 48, size: 15 });
          s += '</g>';
        });
        s += label(210, yTop + 8, '+', { size: 22, display: true });
        s += flowArrow(134, yTop + 56, 178, 172, { a: topGhost * 0.8 });
        s += flowArrow(286, yTop + 56, 242, 172, { a: topGhost * 0.8 });
      } else if (fuse < 0.72) {
        s += `<g opacity="${r1(1 - seg(u, 0.56, 0.72))}">${label(210, gy + 8, '+', { size: 24, display: true })}</g>`;
      }

      // Child zygote with restored pairs
      const zcx = 210, zcy = 230, zrx = 148, zry = 48;
      if (zygPop > 0.02) {
        const glowA = Math.sin(seg(u, 0.68, 0.96) * Math.PI) * 0.45;
        if (glowA > 0.02) {
          s += `<ellipse cx="${r1(zcx)}" cy="${r1(zcy)}" rx="${r1(zrx + 14)}" ry="${r1(zry + 12)}" style="fill:${GOLD_GLOW};opacity:${r1(glowA)}"/>`;
        }
        s += `<g opacity="${r1(zygPop)}">`;
        s += cellBody(zcx, zcy, zrx, zry, { nr: zry * 0.84, seed: 15 });
        for (let i = 0; i < 3; i++) {
          const px = zcx + (i - 1) * 82;
          const snap = mixN(28, 10, ease.outCubic(seg(u, 0.70, 0.94)));
          s += rod(px - snap, zcy, 36, pairTone(i, 0), { rot: -4 });
          s += rod(px + snap, zcy, 36, pairTone(i, 1), { rot: 4 });
        }
        s += countPill(zcx, zcy + zry + 22, 'Child: 23 + 23 = 46 (all pairs!)', { ok: true, w: 254, size: 15 });
        s += '</g>';
      }

      // Right Panel: Steady Generational Bar Chart (same scale as Full 46!)
      s += genBarChart(418, 46, 206, interactive ? 228 : 268, [
        { tag: 'Par', val: 46, max: 184, p: 1, warn: false },
        { tag: 'Ch', val: 46, max: 184, p: seg(u, 0.70, 0.90), warn: false },
        { tag: 'Gr', val: 46, max: 184, p: seg(u, 0.82, 0.98), warn: false },
      ], 'Steady every gen!');

      if (interactive) {
        s += actionPill(521, 298, 168, 28, 'Try: Random 23', { dataMode: 'Random 23', size: 15 });
      }
    }
    return s;
  }

  // ── 4. RANDOM 23: Total = 46, Yet Pairs Break (Extras & Missing) ──────────
  _renderRandom23(W, H, P, u) {
    const fuse = ease.inOutCubic(seg(u, 0.14, 0.56));
    const zygPop = ease.outCubic(seg(u, 0.50, 0.72));
    const warnPop = ease.outCubic(seg(u, 0.68, 0.92));

    let s = '';
    const yTop = P ? 96 : 86;
    const g1x = P ? W * 0.27 : W * 0.28;
    const g2x = P ? W * 0.73 : W * 0.72;
    const rr = P ? 44 : 46;
    const rh = P ? 32 : 36;

    s += label(P ? 124 : W / 2 - 44, 26, P ? 'Random 23: broken' : 'Random 23: total is 46, yet pairs break!', { size: P ? 16 : 17, display: true });

    // Gamete 1: two Pair 0, one Pair 1, zero Pair 2
    const m1x = mixN(g1x, W / 2 - 40, fuse * 0.25);
    const m2x = mixN(g2x, W / 2 + 40, fuse * 0.25);
    s += cellBody(m1x, yTop, rr * 1.14, rr * 0.86, { nr: rr * 0.72, seed: 5 });
    s += rod(m1x - rr * 0.52, yTop, rh, pairTone(0, 0), { rot: -6 });
    s += rod(m1x - rr * 0.10, yTop, rh, pairTone(0, 1), { rot: 2 });
    s += rod(m1x + rr * 0.44, yTop, rh, pairTone(1, 0), { rot: 6 });
    s += countPill(m1x, yTop + rr + 8, 'Random 23', { w: 102, size: 15 });

    // Gamete 2: one Pair 0, two Pair 1, zero Pair 2
    s += cellBody(m2x, yTop, rr * 1.14, rr * 0.86, { nr: rr * 0.72, seed: 12 });
    s += rod(m2x - rr * 0.50, yTop, rh, pairTone(0, 0), { rot: -6 });
    s += rod(m2x + rr * 0.06, yTop, rh, pairTone(1, 0), { rot: 0 });
    s += rod(m2x + rr * 0.50, yTop, rh, pairTone(1, 1), { rot: 6 });
    s += countPill(m2x, yTop + rr + 8, 'Random 23', { w: 102, size: 15 });

    s += label(W / 2, yTop + 8, '+', { size: 24, display: true });

    const yc = P ? 254 : 226;
    const rx = P ? 148 : 204, ry = P ? 56 : 52;
    s += flowArrow(m1x + 20, yTop + rr + 24, W / 2 - 48, yc - ry - 5, { a: seg(u, 0.26, 0.50) });
    s += flowArrow(m2x - 20, yTop + rr + 24, W / 2 + 48, yc - ry - 5, { a: seg(u, 0.26, 0.50) });

    if (zygPop > 0.02) {
      s += `<g opacity="${r1(zygPop)}">`;
      s += cellBody(W / 2, yc, rx, ry, { nr: ry * 0.84, seed: 17 });
      s += `<ellipse cx="${r1(W / 2)}" cy="${r1(yc)}" rx="${r1(rx + 3)}" ry="${r1(ry + 3)}" style="fill:none;stroke:${DANGER};stroke-width:3;stroke-dasharray:6 4"/>`;

      const pGap = P ? 84 : 118;
      // Pair 1: 3 copies (extra!)
      const x0 = W / 2 - pGap;
      s += rod(x0 - 15, yc - 6, rh * 0.84, pairTone(0, 0), { rot: -5 });
      s += rod(x0, yc - 6, rh * 0.84, pairTone(0, 1), { rot: 0 });
      s += rod(x0 + 15, yc - 6, rh * 0.84, pairTone(0, 0), { rot: 5 });

      // Pair 2: 3 copies (extra!)
      const x1 = W / 2;
      s += rod(x1 - 15, yc - 6, rh * 0.84, pairTone(1, 0), { rot: -5 });
      s += rod(x1, yc - 6, rh * 0.84, pairTone(1, 1), { rot: 0 });
      s += rod(x1 + 15, yc - 6, rh * 0.84, pairTone(1, 0), { rot: 5 });

      // Pair 3: 0 copies (missing!)
      const x2 = W / 2 + pGap;
      s += `<rect x="${r1(x2 - 22)}" y="${r1(yc - 24)}" width="44" height="34" rx="8" style="fill:${PAPER};fill-opacity:0.82;stroke:${DANGER};stroke-width:2.5;stroke-dasharray:5 4"/>`;
      s += label(x2, yc - 1, '0', { size: 20, display: true });

      if (warnPop > 0.02) {
        s += `<g opacity="${r1(warnPop)}">`;
        s += countPill(x0, yc + 32, '3 copies', { warn: true, w: 76, h: 24, size: 15 });
        s += countPill(x1, yc + 32, '3 copies', { warn: true, w: 76, h: 24, size: 15 });
        s += countPill(x2, yc + 32, 'Missing!', { warn: true, w: 78, h: 24, size: 15 });
        s += '</g>';
      }
      s += '</g>';
    }

    s += label(W / 2, H - 14, P ? 'Total = 46, but pairs are broken!' : 'Total is 46, yet Pair 1 & 2 have extras and Pair 3 is missing!', { size: 15, display: true });
    return s;
  }

  // ── 5. COMPARE: Live Full 46 Growth vs 1-per-Pair Stability ───────────────
  _renderCompare(W, H, P, u) {
    const p1 = ease.outCubic(seg(u, 0.05, 0.45));
    const p2 = ease.outCubic(seg(u, 0.42, 0.86));
    let s = '';

    if (P) {
      s += label(120, 26, 'Full 46 vs 1 per pair', { size: 16, display: true });

      // Top card: Full 46 doubles
      s += `<rect x="12" y="44" width="${W - 24}" height="162" rx="14" style="fill:${PAPER};fill-opacity:0.9;stroke:${DANGER};stroke-width:2.2"/>`;
      s += label(W / 2, 68, 'Full 46 \u2192 doubles every gen!', { size: 16, display: true });
      // Three growing cells + bars
      const xs = [66, 170, 276];
      const vals = [46, 92, 184];
      const ps = [1, p1, p2];
      xs.forEach((cx, i) => {
        const k = ps[i];
        if (k > 0.02) {
          const r = 20 + i * 6;
          s += `<g opacity="${r1(k)}">`;
          s += cellBody(cx, 118, r * 1.15, r * 0.9, { nr: r * 0.72, seed: 2 + i * 6 });
          if (i === 0) s += threePairs(cx, 118, 12, 16, { pairGap: 3 });
          else s += crowdedChroms(cx, 118, r * 0.9, r * 0.7, i === 1 ? 4 : 8, i === 1 ? 14 : 11, k);
          if (i > 0) s += `<ellipse cx="${r1(cx)}" cy="${r1(118)}" rx="${r1(r * 1.15 + 2)}" ry="${r1(r * 0.9 + 2)}" style="fill:none;stroke:${DANGER};stroke-width:2.2;stroke-dasharray:5 3"/>`;
          s += countPill(cx, 168, String(vals[i]), { warn: i > 0, w: 54, h: 24, size: 15 });
          s += '</g>';
        }
        if (i < 2) s += flowArrow(cx + 32, 118, xs[i + 1] - 32, 118, { a: ps[i + 1] });
      });
      s += label(W / 2, 198, 'Parents \u2192 Child \u2192 Grandchild', { size: 15 });

      // Bottom card: 1 per pair stays steady
      s += `<rect x="12" y="216" width="${W - 24}" height="162" rx="14" style="fill:${PAPER};fill-opacity:0.9;stroke:${ACCENT};stroke-width:2.2"/>`;
      s += label(W / 2, 240, '1 per pair (23) \u2192 stays 46!', { size: 16, display: true });
      // Two 23 gametes -> 46 zygote
      s += cellBody(66, 294, 30, 24, { nr: 19, seed: 3 });
      for (let i = 0; i < 3; i++) s += rod(66 + (i - 1) * 14, 294, 18, pairTone(i, i % 2), { w: 4.5 });
      s += label(108, 300, '+', { size: 20, display: true });
      s += cellBody(150, 294, 30, 24, { nr: 19, seed: 9 });
      for (let i = 0; i < 3; i++) s += rod(150 + (i - 1) * 14, 294, 18, pairTone(i, (i + 1) % 2), { w: 4.5 });
      s += flowArrow(184, 294, 214, 294, { a: p1 });
      if (p1 > 0.02) {
        s += `<g opacity="${r1(p1)}">`;
        s += cellBody(268, 294, 48, 28, { nr: 23, seed: 15 });
        s += threePairs(268, 294, 24, 20, { pairGap: 5 });
        s += countPill(268, 342, '46 steady', { ok: true, w: 94, h: 24, size: 15 });
        s += '</g>';
      }
      s += countPill(66, 342, '23', { ok: true, w: 46, h: 24, size: 15 });
      s += countPill(150, 342, '23', { ok: true, w: 46, h: 24, size: 15 });
      s += label(W / 2, 370, '23 + 23 = 46 every generation', { size: 15 });
    } else {
      // Landscape: Two side-by-side live visual panels with chromosomes + animated bar gauges
      const mid = W / 2;
      const cardY = 42, cardH = H - 54;

      // Left Panel: Full 46 -> 92 -> 184
      s += `<rect x="12" y="${cardY}" width="${mid - 18}" height="${cardH}" rx="16" style="fill:${PAPER};fill-opacity:0.9;stroke:${DANGER};stroke-width:2.4"/>`;
      s += label(mid / 2 + 2, 68, 'Full 46 passed \u2192 doubles!', { size: 16, display: true });

      const lx = [72, 162, 254];
      const lVals = [46, 92, 184];
      const lPs = [1, p1, p2];
      lx.forEach((cx, i) => {
        const k = lPs[i];
        const r = 20 + i * 6;
        if (k > 0.02) {
          s += `<g opacity="${r1(k)}">`;
          s += cellBody(cx, 128, r * 1.12, r * 0.9, { nr: r * 0.72, seed: 2 + i * 6 });
          if (i === 0) s += threePairs(cx, 128, 12, 16, { pairGap: 3 });
          else s += crowdedChroms(cx, 128, r * 0.88, r * 0.72, i === 1 ? 4 : 8, i === 1 ? 14 : 11, k);
          if (i > 0) s += `<ellipse cx="${r1(cx)}" cy="${r1(128)}" rx="${r1(r * 1.12 + 2)}" ry="${r1(r * 0.9 + 2)}" style="fill:none;stroke:${DANGER};stroke-width:2.4;stroke-dasharray:5 3"/>`;
          s += '</g>';
        }
        if (i < 2) s += flowArrow(cx + 28, 128, lx[i + 1] - 32, 128, { a: lPs[i + 1] });
      });

      // Mini vertical growth bars inside left panel
      const baseY = 282, maxBH = 84;
      s += `<line x1="34" y1="${baseY}" x2="${mid - 26}" y2="${baseY}" style="stroke:${pc('ink')};stroke-width:1.4;opacity:0.4"/>`;
      lx.forEach((cx, i) => {
        const k = lPs[i];
        const bh = Math.max(6, (lVals[i] / 184) * maxBH * k);
        if (k > 0.02) {
          s += `<rect x="${r1(cx - 18)}" y="${r1(baseY - bh)}" width="36" height="${r1(bh)}" rx="6" style="fill:${i === 0 ? ACCENT : DANGER};stroke:${pc('ink')};stroke-width:1.4;opacity:${r1(0.3 + 0.7 * k)}"/>`;
          s += label(cx, baseY - bh - 6, String(Math.round(lVals[i] * k)), { size: 15, display: true });
        }
        s += label(cx, baseY + 20, ['Par', 'Ch', 'Gr'][i], { size: 15 });
      });

      // Right Panel: 1 per pair (23) -> 46 steady
      const rx0 = mid + 6;
      const rcx = rx0 + (mid - 18) / 2;
      s += `<rect x="${r1(rx0)}" y="${cardY}" width="${mid - 18}" height="${cardH}" rx="16" style="fill:${PAPER};fill-opacity:0.9;stroke:${ACCENT};stroke-width:2.4"/>`;
      s += label(rcx, 68, '1 per pair (23) \u2192 steady 46!', { size: 16, display: true });

      // Animated gamete pair -> zygote at top of right card
      const g1x = mixN(rx0 + 50, rx0 + 74, p1 * 0.25);
      const g2x = mixN(rx0 + 128, rx0 + 104, p1 * 0.25);
      s += cellBody(g1x, 128, 28, 22, { nr: 17, seed: 4 });
      for (let i = 0; i < 3; i++) s += rod(g1x + (i - 1) * 13, 128, 17, pairTone(i, i % 2), { w: 4.2 });
      s += label((g1x + g2x) / 2, 134, '+', { size: 18, display: true });
      s += cellBody(g2x, 128, 28, 22, { nr: 17, seed: 10 });
      for (let i = 0; i < 3; i++) s += rod(g2x + (i - 1) * 13, 128, 17, pairTone(i, (i + 1) % 2), { w: 4.2 });
      s += flowArrow(rx0 + 162, 128, rx0 + 190, 128, { a: p1 });
      if (p1 > 0.02) {
        s += `<g opacity="${r1(p1)}">`;
        s += cellBody(rx0 + 244, 128, 46, 26, { nr: 21, seed: 16 });
        s += threePairs(rx0 + 244, 128, 23, 19, { pairGap: 5 });
        s += '</g>';
      }

      // Matching vertical stability bars (same scale: 46 / 184)
      const rxs = [rx0 + 60, rx0 + 152, rx0 + 244];
      s += `<line x1="${r1(rx0 + 22)}" y1="${baseY}" x2="${r1(W - 24)}" y2="${baseY}" style="stroke:${pc('ink')};stroke-width:1.4;opacity:0.4"/>`;
      rxs.forEach((cx, i) => {
        const k = i === 0 ? 1 : (i === 1 ? p1 : p2);
        const bh = Math.max(6, (46 / 184) * maxBH * k);
        if (k > 0.02) {
          s += `<rect x="${r1(cx - 18)}" y="${r1(baseY - bh)}" width="36" height="${r1(bh)}" rx="6" style="fill:${ACCENT};stroke:${pc('ink')};stroke-width:1.4;opacity:${r1(0.3 + 0.7 * k)}"/>`;
          s += label(cx, baseY - bh - 6, String(Math.round(46 * k)), { size: 15, display: true });
        }
        s += label(cx, baseY + 20, ['Par', 'Ch', 'Gr'][i], { size: 15 });
      });

      s += label(mid / 2 + 2, 26, 'Comparison across generations', { size: 16, display: true });
    }
    return s;
  }

  _buildDynamic(st, u) {
    const W = st.W, H = st.H, P = st.portrait;
    const interactive = this._guard('mode');

    if (this._view === 'compare') {
      return this._renderCompare(W, H, P, u) + this._replayBtn(W, P);
    }
    if (this._view === 'setup' || this._mode === 'Parents (46)') {
      return this._renderSetup(W, H, P, u, this._view === 'lab' && interactive);
    }
    if (this._mode === 'Full 46') {
      return this._renderFull46(W, H, P, u) + this._replayBtn(W, P);
    }
    if (this._mode === 'Random 23') {
      return this._renderRandom23(W, H, P, u) + this._replayBtn(W, P);
    }
    return this._renderOnePerPair(W, H, P, u, this._view === 'lab' && interactive) + this._replayBtn(W, P);
  }

  animate(st, t) {
    const durSec = Math.max(0.1, this._animDur || 2.6);
    const u = unit(t / durSec);
    anim(this, 'dyn', this._buildDynamic(st, u));
  }

  paint(st) {
    const W = st.W, H = st.H;
    let s = microField(W, H, { tone: 'green', seed: 7 });
    s += `<g data-anim="dyn">${this._buildDynamic(st, 1)}</g>`;
    return { svg: frame(st, 'ghl', s) };
  }
}
