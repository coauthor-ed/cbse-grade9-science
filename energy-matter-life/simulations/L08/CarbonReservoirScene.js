// CarbonReservoirScene - blk-l08-s08, 3 beats. A drawn picture panel above a square of 100 cells (the number).
// Beat 0: a tree and a white goat; 49 of 100 cells (carbon in the dry weight of living things).
// Beat 1: a sea cut-away with plankton and shells; 71 of 100 cells (global carbon in the oceans).
// Beat 2: a sky strip with a few CO2 pills; 1 of 100 cells (global carbon in the air); rock store not counted.
// Layout: the picture is the hero (the top panel, about half the stage); below it a small 100-cell square and ONE
// number tag beside it.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, cloud, tag, school, tokenRun, co2Out } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const BEATS = [
  { n: 49, tone: 'var(--sim-series-3)', narr: 'living', big: ['about 49 per cent', 'of dry weight', '(water removed)'] },
  { n: 71, tone: 'var(--sim-sea-deep)', narr: 'ocean', big: ['about 71 per cent', 'of global carbon'] },
  { n: 1, tone: 'var(--sim-flame)', narr: 'air', big: ['about 1 per cent', 'of global carbon', '(rock not counted)'] },
];

export class CarbonReservoirScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 376;
  static CONTROLS = [];
  static ARIA_LABEL = 'A picture above a square of one hundred cells. Living things: about 49 of 100 parts of their dry weight is carbon. The oceans hold about 71 of 100 parts of global carbon. The air holds about 1 of 100 parts.';
  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 352 : 380; }
  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); this.play(RUN); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }

  _lay(W, p) {
    const P = { x: 8, y: 8, w: W - 16, h: p ? 212 : 232 };
    const cell = p ? 11 : 12, side = cell * 10;
    const G = { x: p ? 18 : 28, y: P.y + P.h + 16 };
    return { P, cell, side, G, sz: p ? 18 : 24 };
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, b = this.stepIndex, B = BEATS[b], L = this._lay(W, p), { P, G, cell, side, sz } = L;
    this.L = { ...L, W, p, b };
    let s = `<defs><clipPath id="crP"><rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" rx="14"/></clipPath></defs>`;
    let pic = '';
    if (b === 0) {
      // the tree and the goat fill the panel (the hero): tree about 0.8 of its height, goat long
      const gy = P.y + P.h - 34;
      pic = sky({ W, horizon: gy + 6, id: 'crs' })
        + Cast.section({ x: P.x - 10, y: gy, w: P.w + 20, h: 60, id: 'crx', sea: false, mountain: 0, lake: false, trees: 1, groundwater: 0, seed: 2 }).svg
        + Cast.tree(P.x + P.w * (p ? 0.74 : 0.7), gy, P.h - 30, { kind: 'broadleaf', seed: 3 });
      this.L.goat = { x: P.x + P.w * (p ? 0.3 : 0.32), y: gy + 2, len: p ? 118 : 140 };
    } else if (b === 1) {
      pic = sky({ W, horizon: P.y + 40, id: 'crs' }) + Cast.landscape({ kind: 'sea', cut: true, x: P.x, y: P.y + 30, w: P.w, h: P.h - 30, id: 'crsea' }).svg
        + school(P.x + 20, P.y + 64, P.w - 40, P.h - 84, p ? 7 : 10, 4, { r: [13, 18] });
    } else {
      pic = sky({ W, horizon: P.y + P.h - 26, id: 'crs' }) + cloud(P.x + P.w * 0.2, P.y + 64, p ? 0.5 : 0.6) + cloud(P.x + P.w * 0.8, P.y + 54, p ? 0.42 : 0.5)
        + Cast.section({ x: P.x - 10, y: P.y + P.h - 26, w: P.w + 20, h: 40, id: 'crx2', sea: false, mountain: 0, lake: false, trees: 1, groundwater: 0, seed: 6 }).svg;
    }
    s += `<g data-narr="${B.narr}"><g clip-path="url(#crP)">${pic}</g><rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:3"/></g>`;
    // the 100 cells, filled from the bottom row up
    let g = `<rect x="${G.x - 6}" y="${G.y - 6}" width="${side + 12}" height="${side + 12}" rx="10" style="fill:var(--sim-bg-deep);stroke:var(--sim-stroke);stroke-width:2.5"/>`;
    for (let i = 0; i < 100; i++) {
      const c = i % 10, r = 9 - Math.floor(i / 10), on = i < B.n;
      g += `<rect x="${(G.x + c * cell + 1.5).toFixed(1)}" y="${(G.y + r * cell + 1.5).toFixed(1)}" width="${cell - 3}" height="${cell - 3}" rx="3" style="fill:${on ? B.tone : COL.cloud};stroke:var(--sim-stroke);stroke-width:${on ? 1.6 : 1}"/>`;
    }
    s += `<g data-narr="${B.narr}">${g}</g>`;
    // one number tag beside the square
    s += tag(G.x + side + (p ? 16 : 26), G.y + side / 2, B.big, { size: sz, narr: B.narr, align: 'left', tone: B.tone });
    return { svg: s };
  }

  repaint() {
    super.repaint();
    const L = this.L;
    this.sprites?.paint((ctx, c) => { if (L && L.b === 0 && L.goat) Cast.goat(ctx, c, { x: L.goat.x, y: L.goat.y }, 'white', { len: L.goat.len, facing: 1, pose: 'graze' }); });
  }

  animate() {
    const live = this.live, L = this.L;
    if (!live || !L) return;
    const P = L.P, W = L.W;
    if (L.b === 0) {
      // breath CO2 from the goat's head, rising and fading well inside the panel
      const hx = L.goat.x + L.goat.len * 0.56, hy = L.goat.y - L.goat.len * 0.42 - 34;
      co2Out(live, 'br', hx, hy, { n: 1, h: Math.min(70, hy - P.y - 34), dir: [0.3, -1], narr: 'living' });
    } else if (L.b === 1) {
      // one CO2 pill at a time from the air down into the water, whole inside the panel
      tokenRun(live, 'in', [[P.x + P.w * 0.42, P.y + 26], [P.x + P.w * 0.5, P.y + 56], [P.x + P.w * 0.56, P.y + 128]], 'CO2', 1, { period: 4, narr: 'ocean', W });
    } else {
      tokenRun(live, 'air', [[P.x + 50, P.y + 120], [P.x + P.w * 0.5, P.y + 104], [P.x + P.w - 50, P.y + 120]], 'CO2', 2, { period: 9, narr: 'air', W });
    }
  }
}
