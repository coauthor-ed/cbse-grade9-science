// PressureBeltScene - the first cycle, after Fig 13.9a (blk-l06-s04, 3 beats): one cross-section with the equator in
// the middle, 30 N at the left and 30 S at the right, as the book draws it. Cast farmland strip for the ground,
// EmlFlow sky, Sun, tower cloud, sunlight, heat and moving air.
//   b0 Rising at the equator: sunlight on the equator ground, heat rising, warm air moving up, Low on the ground.
//   b1 Sinking near 30: at height the air moves towards each side (warm turning cool), cool air sinks at 30, High.
//   b2 Back along the surface: both loops turn whole (loopCell), so each cycle closes.
// The height of the loops is stretched (the book draws them the same way).
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, cloud, tag, keep, sunBand, heatOut, airArrow, loopCell, pressureTag, COL } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [0, 1, 2].map((idx) => [{ idx, dwellMs: null }]);
const FOCUS = [
  ['sky', 'sun', 'sunlight', 'absorbed', 'heat', 'rising', 'low-eq', 'cloud', 'ground', 'lat'],
  ['sky', 'sun', 'top-flow', 'sinking', 'high', 'ground', 'lat'],
  ['sky', 'sun', 'cell', 'surface-flow', 'low-eq', 'high', 'ground', 'lat'],
];

export class PressureBeltScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 420;
  static PORTRAIT_WIDTH = 340;
  static PORTRAIT_HEIGHT = 396;
  static CONTROLS = [];
  static ARIA_LABEL = 'A section of the Earth from 30 degrees north, through the equator, to 30 degrees south. Strong sunlight heats the equator and warm air rises there: low pressure. At height the air moves towards the poles, cools and sinks near 30 degrees: high pressure. Then it flows back to the equator along the surface, closing the loop.';

  css() { return Cast.CAST_CSS + '.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }'; }
  stageHeight(st) { return st.portrait ? 372 : 396; }
  enter() { this.play(RUN); }
  busy() { return false; }

  _geo(st) {
    // b0: the Sun overhead at the equator (Fig 13.9a), rays straight down; b1/b2 are about the air only (no Sun),
    // so the loops fill the stage from just under the top tag to the ground
    const W = st.W, H = st.H, p = st.portrait, cx = W / 2, GY = H - (p ? 100 : 118), b0 = this.stepIndex === 0;
    return { W, H, p, cx, GY, top: b0 ? (p ? 92 : 86) : (p ? 84 : 76), xL: p ? 34 : 40, xR: W - (p ? 34 : 40), gap: p ? 34 : 40, fy: GY - (p && this.stepIndex === 2 ? 40 : 14),
      sun: b0 ? { x: cx, y: p ? 36 : 42, r: p ? 22 : 28 } : null };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, cx, GY } = G, step = this.stepIndex;
    this.G = G;
    let s = `<defs><clipPath id="pbClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#pbClip)">`;
    s += sky({ W, horizon: GY + 6, id: 'pb', stars: false }) + (G.sun ? sun(G.sun.x, G.sun.y, G.sun.r, { id: 'pb', W }) : '');
    // the surface: sea across the section, land (farmland) at each end, as the book's strip of sea and land
    const sea = Cast.landscape({ kind: 'sea', x: -12, y: GY - 6, w: W + 24, h: H - GY + 8, id: 'pbs', seed: 5 }).svg;
    const land = (id, x0, w0) => `<clipPath id="${id}c"><rect x="${x0}" y="${GY - 8}" width="${w0}" height="${H - GY + 10}"/></clipPath><g clip-path="url(#${id}c)">${Cast.landscape({ kind: 'plain', x: x0 - 12, y: GY - 6, w: w0 + 24, h: H - GY + 8, id, seed: 5, cols: 2 }).svg}</g>`;
    s += `<g data-narr="ground">${sea}${land('pbl', -4, W * 0.24)}${land('pbr', W * 0.76, W * 0.24 + 4)}</g>`;
    // clouds sit on top of the rising air, between the two up-going streams (not on b0: the rays come straight down there)
    if (step >= 1) s += cloud(cx, G.top + (p ? 96 : 104), p ? 0.5 : 0.62, { kind: 'tower' });
    // b0: a tower cloud builds on top of the rising air, on the right stream, beside the sunlight band
    else s += cloud(cx + G.gap + (p ? 10 : 14), G.top + (p ? 72 : 88), p ? 0.4 : 0.54, { kind: 'tower' });
    s += '</g>';
    const z = p ? 20 : 22;
    s += `<g data-narr="lat">${tag(G.xL + (p ? 14 : 18), H - 15, '30&#176; N', { size: z })}${tag(cx, H - 15, '0&#176;', { size: z })}${tag(G.xR - (p ? 14 : 18), H - 15, '30&#176; S', { size: z })}</g>`;
    if (!(p && step === 0)) s += pressureTag(cx, GY + (p ? 66 : 86), 'Low', { size: p ? 24 : 32, narr: 'low-eq' });
    if (step >= 1) s += pressureTag(G.xL + (p ? 14 : 24), GY + (p ? 66 : 86), 'High', { size: p ? 22 : 32 }) + pressureTag(G.xR - (p ? 14 : 24), GY + (p ? 66 : 86), 'High', { size: p ? 22 : 32 });
    // the beat's words, beside what they name
    const t = p ? 21 : 24;
    // b0: in portrait the belt's name sits on the ground at the equator (the sky there is the Sun's rays)
    if (step === 0) s += p ? tag(cx, GY + 36, ['equatorial low', 'pressure belt'], { size: 18, tone: COL.warm, narr: 'low-eq' })
      : tag(W - 112, G.top + 128, ['equatorial low', 'pressure belt'], { size: 22, tone: COL.warm, narr: 'rising' });
    // b1: above the right top flow, where the air cools, clear of the arrows
    // (landscape: inside the right loop, beside the sinking arrow, half-way down, clear of every arrowhead)
    if (step === 1) s += tag(p ? W - 96 : (cx + G.gap + G.xR) / 2 - 1, p ? 38 : (G.top + G.fy) / 2 + 6, ['cools, becomes', 'denser, sinks'], { size: p ? 18 : 17, w: p ? undefined : 118, tone: COL.cool, narr: 'sinking' });
    // b2: just under the surface legs, on the shore line above the pressure words (inside a loop the moving arrows
    // would cross it); the cycle above the right loop
    // (portrait: the loops end higher on b2, so the words sit on the shore under the surface legs, above the pills)
    if (step === 2) s += (p ? tag(cx, GY - 4, 'back along the surface', { size: 17, tone: COL.cool, narr: 'surface-flow' })
      : tag(Math.max(150, (G.xL + cx - G.gap) / 2), GY + 17, 'back along the surface', { size: 20, tone: COL.cool, narr: 'surface-flow' }))
      + (p ? tag(W - 108, 38, ['one circulation', 'cycle'], { size: 19, narr: 'cell' }) : tag(Math.min(W - 160, (cx + G.gap + G.xR) / 2), 34, 'one circulation cycle', { size: 22, narr: 'cell' }));
    s += Cast.focusCss(FOCUS[Math.max(0, Math.min(2, step))], 0.3);
    return { svg: s, over: '' };
  }

  animate() {
    const L = this.live, G = this.G;
    if (!L || !G) return;
    keep(L, { run: RUN });
    const { cx, GY, top, xL, xR, gap, fy, p } = G, step = this.stepIndex, k = step === 0 ? (p ? 0.8 : 1) : step === 1 ? (p ? 1 : 1.3) : (p ? 0.9 : 1.2);
    if (step === 0) {
      sunBand(L, 'sb', [G.sun.x, G.sun.y + G.sun.r * 0.8], [cx, GY + 2], { n: 5, w: p ? 36 : 44, glow: 0.6 });
      heatOut(L, 'heat', cx - (p ? 22 : 28), GY, p ? 44 : 56, { strength: 0.55, h: p ? 70 : 90, n: 3 });
    }
    if (step <= 1) [-1, 1].forEach((sd) => {
      const x = cx + sd * gap;
      airArrow(L, `up${sd}`, [[x, fy], [x, top + 8]], 'warm', { size: k, speed: 46, gap: 90, narr: 'rising' });
    });
    if (step === 1) [-1, 1].forEach((sd) => {
      const x0 = cx + sd * gap, x1 = sd < 0 ? xL : xR, xm = (x0 + x1) / 2;
      airArrow(L, `topw${sd}`, [[x0 + sd * 10, top], [xm, top]], 'warm', { size: k, speed: 46, gap: 90, narr: 'top-flow' });
      airArrow(L, `topc${sd}`, [[xm, top], [x1, top]], 'cool', { size: k, speed: 46, gap: 90, narr: 'top-flow' });
      airArrow(L, `down${sd}`, [[x1, top + 10], [x1, fy]], 'cool', { size: k, speed: 46, gap: 90, narr: 'sinking' });
    });
    if (step === 2) {
      loopCell(L, 'cellL', { x: xL, y: top, w: cx - gap - xL, h: fy - top }, { dir: -1, size: k, speed: 46, narr: 'cell' });
      loopCell(L, 'cellR', { x: cx + gap, y: top, w: xR - cx - gap, h: fy - top }, { dir: 1, size: k, speed: 46, narr: 'cell' });
    }
  }
}
