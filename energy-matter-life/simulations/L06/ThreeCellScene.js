// ThreeCellScene - the three cells of each hemisphere, after Fig 13.9b (blk-l06-s05, 3 beats).
// An EmlFlow globe seen from the equator (the limb is the profile), real land, lat lines 0, 30, 60, tinted
// pressure bands; the cast globeCells loops turn on a thin band outside the right limb; words sit to the left.
//   step 0 "Not all of it returns": the 0-30 cell dimmed, the 30-60 cell lit (moves poleward, rises at 60): sub-polar lows
//   step 1 "Sinking at the poles": the 60-90 cell lit (data-narr polar), the others dimmed: polar highs
//   step 2 "The whole pattern": all cells, Low 0 / High 30 / Low 60 / High 90 both sides, "same north and south"
// No heights: the book gives none here.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, tag, sky, globe, loadGlobe, globeCells, beltTags } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const D = Math.PI / 180;
const leader = (x0, y0, x1, y1, col) => `<path d="M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}" style="fill:none;stroke:${col};stroke-width:3;stroke-linecap:round"/>`
  + `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="5" style="fill:${col}"/>`;

export class ThreeCellScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_HEIGHT = 408;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static CONTROLS = [];
  static ARIA_LABEL = 'The Earth seen from the side, with three loops of moving air in each hemisphere. Air rises at 0 and 60 degrees, where pressure is low, and sinks at 30 and 90 degrees, where pressure is high. The pattern is the same north and south of the equator.';

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 374 : 400; }

  async setup() {
    this.geo = null;
    await super.setup();
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN); }
  busy() { return false; }

  _lay(st) {
    const W = st.W, H = st.H, P = st.portrait;
    return P ? { W, H, P, cx: 172, cy: 196, r: 106, fs: 22 } : { W, H, P, cx: 354, cy: 200, r: 134, fs: 24 };
  }

  paint(st) {
    const g = this._lay(st), { W, H, P, cx, cy, r, fs } = g, step = this.stepIndex;
    const lit = (on) => (on ? 0.46 : 0.14);
    const bands = [
      { lat0: -7, lat1: 7, tone: 'Low', alpha: lit(step === 2), narr: 'band-0' },
      { lat0: 23, lat1: 37, tone: 'High', alpha: lit(step === 2), narr: 'band-30' }, { lat0: -37, lat1: -23, tone: 'High', alpha: lit(step === 2), narr: 'band-30' },
      { lat0: 53, lat1: 67, tone: 'Low', alpha: lit(step !== 1), narr: 'low60' }, { lat0: -67, lat1: -53, tone: 'Low', alpha: lit(step !== 1), narr: 'low60' },
      { lat0: 80, lat1: 90, tone: 'High', alpha: lit(step >= 1), narr: 'polar' }, { lat0: -90, lat1: -80, tone: 'High', alpha: lit(step >= 1), narr: 'polar' },
    ];
    this.G = globe(this.geo, { cx, cy, r, lon: 20, lat: 0, roll: 0, sun: [40, 0], night: 0.3, lats: [0, 30, -30, 60, -60], lons: [-20, 20, 60], bands, id: 'tc' });
    // day sky behind the globe in the light theme, night sky with stars in the dark theme (EmlFlow sky)
    let s = `<defs><clipPath id="tc-clip"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs><g clip-path="url(#tc-clip)">${sky({ W, horizon: H, id: 'tc' })}</g>`;
    s += this.G.svg;
    const hi = COL.cool, lo = COL.warm, ink = (c) => `color-mix(in oklab, ${c} 55%, var(--sim-label))`;
    const limb = (la) => [cx - r * Math.cos(la * D), cy - r * Math.sin(la * D)];
    if (step === 0) {
      // the sub-polar low pressure belts, two-line words beside the 60 N and 60 S limb
      for (const h of [1, -1]) {
        const [x0, y0] = limb(60 * h);
        if (P) {
          // tag above / below the globe on the left; the leader meets the limb from outside (never over the face)
          const ty = h > 0 ? 34 : H - 34;
          s += `<g data-narr="low60">${leader(62, ty + h * 32, x0 - 5, y0 - h * 8, lo)}${tag(14, ty, ['sub-polar', 'low'], { size: fs, tone: lo, ink: ink(lo), align: 'left' })}</g>`;
        } else {
          s += `<g data-narr="low60">${leader(x0 - 56, y0 - h * 22, x0 - 4, y0 - h * 4, lo)}${tag(x0 - 60, y0 - h * 30, ['sub-polar', 'low'], { size: fs, tone: lo, ink: ink(lo), align: 'right' })}</g>`;
        }
      }
    } else if (step === 1) {
      // the polar high pressure belts beside the two poles
      for (const h of [1, -1]) {
        const py = cy - h * r;
        if (P) {
          const ty = h > 0 ? 26 : H - 26;
          s += `<g data-narr="polar">${leader(118, ty + h * 18, cx - 6, py - h * 6, hi)}${tag(14, ty, 'polar high', { size: fs, tone: hi, ink: ink(hi), align: 'left' })}</g>`;
        } else {
          const ty = py - h * 4;
          s += `<g data-narr="polar">${leader(cx - 70, ty, cx - 6, py - h * 4, hi)}${tag(cx - 74, ty, 'polar high', { size: fs, tone: hi, ink: ink(hi), align: 'right' })}</g>`;
        }
      }
    } else {
      s += `<g data-narr="belts">${beltTags(this.G, { hemi: 'both', side: 'left', size: fs, lead: P ? 20 : 26 })}</g>`;
      s += P ? tag(W - 12, H - 30, ['same north', 'and south'], { size: fs, align: 'right' })
        : tag(14, 40, ['same north', 'and south'], { size: fs, align: 'left' });
    }
    return { svg: s, floor: H };
  }

  animate(st, t) {
    const G = this.G, L = this.live, step = this.stepIndex, k = st.portrait ? 0.8 : 1;
    if (!G || !L) return;
    if (step === 0) {
      // the named cell drawn big (deep loop band, big arrows); the old cell small and dimmed
      globeCells(L, 'c0', G, { hemi: 'both', cells: [0], focus: 1, size: 0.85 * k, narr: 'cells-old' });
      globeCells(L, 'c1', G, { hemi: 'both', cells: [1], size: 2.1 * k, gap: 64, narr: 'cell2' });
    } else if (step === 1) {
      globeCells(L, 'c0', G, { hemi: 'both', cells: [0, 1], focus: 2, size: 0.85 * k, narr: 'cells-old' });
      // size 1.25 at 1280 keeps a gap between the polar loop and the stage top
      globeCells(L, 'c2', G, { hemi: 'both', cells: [2], size: (st.portrait ? 1.5 : 1.12) * k, gap: 56, narr: 'polar' });
    } else {
      globeCells(L, 'call', G, { hemi: 'both', size: k, narr: 'cells' });
    }
  }
}
