// BreadFromAirScene - blk-l09-s06, 3 beats. One farm world on a plain ground strip (no strata section).
// Beat 0: the factory is the hero: one N2 pill comes in from the air to its sheds, one NH3 pill goes out to the
//   fertiliser sacks (Haber-Bosch, early 1900s; ammonia, as the bacteria make).
// Beat 1: fertiliser goes to a wheat field, grain goes to a loaf and to a family; a body outline is more than
//   half filled (nitrogen atoms from this process); India's Green Revolution.
// Beat 2: the cost: factory smoke and 1 to 2 lit cells of 100 (global energy); a green-scummed pond and cracked
//   soil (overuse harms soil and water); a moong plant with root nodules (legumes: no factory).
// Rebuilt whole in fix round F9w4 (factory hero, one pill per path, ground strip instead of a section backdrop).
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import { figureFor, drawFigure } from 'simulations/base/kit/SimFigure.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, tag, tokenRun, smoke, track } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const DIM = 'opacity:0.3;filter:grayscale(0.8)';

/** Positions per orientation, x on a 380 (portrait) / 580 frame, then scaled to the real width W.
 *  fx/fs = factory centre and scale per beat; null = not drawn. */
function lay(W, p) {
  const D = p ? 380 : 580;
  return scaleX(W / D, p ? layP(D) : layL(D));
}
function layP(W) {
  return {
    gy: 370, sz: 20, fx: [91, null, 65], fs: [0.74, 0, 0.5], sacks: [[262, 316], [30]], ss: 0.6,
    n2: [[60, 66], [66, 170], [72, 290]], nh3: [[186, 336], [222, 292], [262, 300]],
    haber: [W - 8, 40, 'right'], ammonia: [W - 8, 142, 'right'],
    field: [56, 152, 56], loaf: [194, 0.5], adult: [248, 104], child: [284, 66], body: [338, 96, 30],
    fert: [[38, 300], [62, 262], [104, 300]], india: [12, 200, 'left'], bodyTag: [W - 8, 96, 'right'], bodySize: 18,
    grid: [182, 20, 7], energy: [W - 8, 140, 'right'], panels: [[130, 182, 116, 74], [252, 182, 116, 74]],
    harm: [254, 286, 'center'], harmSize: 18, moong: [334, 50], moongTag: [290, 336, 'right'],
  };
}
function layL(W) {
  return {
    gy: 330, sz: 22, fx: [139, null, 91], fs: [1.15, 0, 0.72], sacks: [[332, 392], [48, 104]], ss: 0.8,
    n2: [[70, 30], [80, 120], [92, 222]], nh3: [[284, 286], [318, 236], [362, 250]],
    haber: [W - 8, 72, 'right'], ammonia: [W - 8, 170, 'right'], fieldDim: [430, 140, 60],
    field: [148, 156, 70], loaf: [346, 0.62], adult: [414, 122], child: [454, 80], body: [526, 112, 42],
    fert: [[112, 252], [150, 204], [218, 246]], india: [204, 150, 'center'], bodyTag: [W - 8, 70, 'right'], bodySize: 20,
    grid: [200, 22, 7], energy: [312, 64, 'left'], panels: [[184, 124, 160, 72], [356, 124, 160, 72]],
    harm: [290, 234, 'center'], harmSize: 20, moong: [534, 56], moongTag: [492, 298, 'right'],
  };
}

/** Scale every x (and width) of a layout by k. */
function scaleX(k, A) {
  const X = (v) => Math.round(v * k);
  for (const key of ['haber', 'ammonia', 'loaf', 'adult', 'child', 'body', 'india', 'bodyTag', 'grid', 'energy', 'harm', 'moong', 'moongTag']) A[key] = [X(A[key][0]), ...A[key].slice(1)];
  for (const key of ['field', 'fieldDim']) if (A[key]) A[key] = [X(A[key][0]), A[key][1] * k, A[key][2]];
  for (const key of ['n2', 'nh3', 'fert']) A[key] = A[key].map(([x, y]) => [X(x), y]);
  A.fx = A.fx.map((v) => (v == null ? v : X(v)));
  A.sacks = A.sacks.map((r) => r.map(X));
  A.panels = A.panels.map((q) => [X(q[0]), q[1], q[2] * k, q[3]]);
  return A;
}
/** A plain body outline, filled from the feet up to share k. */
function bodyFill(x, gy, h, w, k, id) {
  const hr = h * 0.12, top = gy - h, neck = top + hr * 2.1;
  const d = `M${x - w * 0.5} ${gy}L${x - w * 0.42} ${neck + h * 0.42}L${x - w * 0.62} ${neck + h * 0.38}L${x - w * 0.5} ${neck + 4}Q${x} ${neck - 6} ${x + w * 0.5} ${neck + 4}L${x + w * 0.62} ${neck + h * 0.38}L${x + w * 0.42} ${neck + h * 0.42}L${x + w * 0.5} ${gy}Z`;
  const shape = `<path d="${d}"/><circle cx="${x}" cy="${top + hr}" r="${hr}"/>`;
  const fy = gy - h * k;
  return `<g data-narr="body"><defs><clipPath id="${id}"><path d="${d}"/><circle cx="${x}" cy="${top + hr}" r="${hr}"/></clipPath></defs>`
    + `<g style="fill:var(--sim-bg-deep);opacity:0.55">${shape}</g>`
    + `<rect x="${x - w}" y="${fy.toFixed(1)}" width="${w * 2}" height="${(h * k + 2).toFixed(1)}" clip-path="url(#${id})" style="fill:var(--sim-series-1)"/>`
    + `<path d="M${x - w * 0.66} ${fy.toFixed(1)}H${x + w * 0.66}" style="stroke:var(--sim-label);stroke-width:2.5;stroke-dasharray:5 4"/>`
    + `<g style="fill:none;stroke:var(--sim-label);stroke-width:3;stroke-linejoin:round">${shape}</g></g>`;
}
/** Two rows of wheat stalks standing on the ground line gy. */
function wheatRows(x, gy, w, h) {
  let s = '';
  for (let r = 0; r < 2; r++) for (let xx = x + (r ? 7 : 0); xx < x + w; xx += 14) s += Cast.wheat(xx, gy + (r ? 3 : 0), h * (r ? 1 : 0.86), { ripe: 1 });
  return s;
}

export class BreadFromAirScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 444;
  static CONTROLS = [];
  static ARIA_LABEL = 'A factory takes nitrogen from the air and makes ammonia for fertiliser sacks. The fertiliser grows wheat, the wheat becomes bread for a family, and more than half the nitrogen atoms in the body come from this process. The factory uses about 1 to 2 per cent of global energy, overused fertiliser harms soil and water, and legumes add nitrogen with no factory.';
  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 420 : 380; }
  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); this.play(RUN); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, b = this.stepIndex, A = lay(W, p), gy = A.gy, sz = A.sz;
    this.A = { ...A, W, H, p, b };
    const at = {};
    let s = `<defs><clipPath id="bfClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#bfClip)">`
      + sky({ W, horizon: gy + 4, id: 'bfs' })
      // a plain ground strip: grassy lit top edge, soil darker with depth (the farm stands on it)
      + `<g data-narr="ground">${Cast.soilBox(-10, gy, W + 20, H - gy + 12, { id: 'bfg', roots: false, r: 0 })}</g>`;
    if (A.fx[b] != null) s += `<g data-narr="factory">${Cast.factory(A.fx[b], gy, A.fs[b], { at })}</g>`;
    this.A.chimney = at.chimney;
    if (b === 0) {
      if (A.fieldDim) s += `<g data-narr="field" style="${DIM}">${wheatRows(A.fieldDim[0], gy, A.fieldDim[1], A.fieldDim[2])}</g>`;
      s += `<g data-narr="ammonia">${A.sacks[0].map((x) => Cast.sack(x, gy, A.ss)).join('')}</g>`;
      s += tag(A.haber[0], A.haber[1], ['Haber-Bosch process', 'early 1900s'], { size: sz, narr: 'factory', align: A.haber[2] });
      s += tag(A.ammonia[0], A.ammonia[1], ['ammonia, as the', 'bacteria make'], { size: sz, narr: 'ammonia', align: A.ammonia[2] });
    }
    if (b === 1) {
      s += `<g data-narr="field">${A.sacks[1].map((x) => Cast.sack(x, gy, A.ss)).join('')}${wheatRows(A.field[0], gy, A.field[1], A.field[2])}</g>`;
      s += `<g data-narr="food">${Cast.loaf(A.loaf[0], gy - 2, A.loaf[1])}</g>`;
      s += bodyFill(A.body[0], gy - 2, A.body[1], A.body[2], 0.56, 'bfBody');
      s += tag(A.india[0], A.india[1], ["India's Green", 'Revolution'], { size: sz, narr: 'field', align: A.india[2] });
      s += tag(A.bodyTag[0], A.bodyTag[1], ['more than half of the', 'nitrogen atoms', 'in the body'], { size: A.bodySize, narr: 'body', align: A.bodyTag[2] });
    }
    if (b === 2) {
      // 100 cells, 2 lit: the share of the world's energy, on a rimmed board with a lip
      const [gx, gy0, c] = A.grid, g = 2;
      const bw = c * 10 + g * 9 + 16, bh = c * 10 + g * 9 + 12, bx = gx - 8, by = gy0 - 6;
      let gr = `<rect x="${bx}" y="${by + 4}" width="${bw}" height="${bh}" rx="11" style="fill:var(--sim-stroke);opacity:0.45"/>`
        + `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="11" style="fill:${COL.cloud};stroke:var(--sim-stroke);stroke-width:3"/>`
        + `<rect x="${gx - 3}" y="${gy0 - 2}" width="${bw - 10}" height="${bh - 8}" rx="6" style="fill:var(--sim-bg-deep);opacity:0.35"/>`
        + `<path d="M${bx + 10} ${by + 3.5}H${bx + bw - 10}" style="stroke:var(--sim-bg-surface);stroke-width:2.5;stroke-linecap:round;opacity:0.9"/>`;
      for (let i = 0; i < 100; i++) {
        const on = i < 2;
        gr += `<rect x="${gx + (i % 10) * (c + g)}" y="${gy0 + Math.floor(i / 10) * (c + g)}" width="${c}" height="${c}" rx="2" style="fill:${on ? 'var(--sim-flame)' : 'var(--sim-bg-deep)'};stroke:var(--sim-stroke);stroke-width:${on ? 1.6 : 0.8}"/>`;
      }
      s += `<g data-narr="energy">${gr}</g>`;
      s += tag(A.energy[0], A.energy[1], ['1 to 2 per cent', 'of global energy'], { size: sz, narr: 'energy', align: A.energy[2] });
      const [pa, pb] = A.panels;
      s += `<g data-narr="harm"><g>${Cast.algaeBloom(pa[0], pa[1], pa[2], pa[3], { id: 'bfa' })}</g><g>${Cast.dryField(pb[0], pb[1], pb[2], pb[3], { id: 'bfd' })}</g>`
        + `<rect x="${pa[0]}" y="${pa[1]}" width="${pa[2]}" height="${pa[3]}" rx="10" style="fill:none;stroke:var(--sim-stroke);stroke-width:3"/>`
        + `<rect x="${pb[0]}" y="${pb[1]}" width="${pb[2]}" height="${pb[3]}" rx="10" style="fill:none;stroke:var(--sim-stroke);stroke-width:3"/></g>`;
      s += tag(A.harm[0], A.harm[1], ['too much fertiliser', 'harms soil and water'], { size: A.harmSize, narr: 'harm', align: A.harm[2] });
      s += `<g data-narr="legume">${Cast.moong(A.moong[0], gy, A.moong[1], { nodules: 5, nodSize: 1.3 })}</g>`;
      s += tag(A.moongTag[0], A.moongTag[1], ['legumes:', 'no factory'], { size: A.harmSize, narr: 'legume', align: A.moongTag[2] });
    }
    s += '</g>';
    return { svg: s };
  }

  repaint() {
    super.repaint();
    const A = this.A;
    this.sprites?.paint((ctx, c) => {
      if (!A || A.b !== 1) return;
      const fig = (role, x, h, i, fc) => { const sp = figureFor(c, { role, pose: 'stand', x, y: A.gy, height: h, facing: fc, i }); sp.autoReach = false; drawFigure(ctx, c, sp, sp.look); };
      fig('adult', A.adult[0], A.adult[1], 3, -1);
      fig('child', A.child[0], A.child[1], 4, -1);
    });
  }

  animate(st, t) {
    const live = this.live, A = this.A;
    if (!live || !A) return;
    const gy = A.gy, W = A.W;
    if (A.b === 0) {
      // two clear paths, one pill each: N2 in from the air to the sheds, NH3 out to the sacks
      tokenRun(live, 'n2', A.n2, 'N2', 1, { period: 4.4, narr: 'factory', W });
      tokenRun(live, 'nh3', A.nh3, 'NH3', 1, { period: 3.2, narr: 'ammonia', W });
    } else if (A.b === 1) {
      tokenRun(live, 'fert', A.fert, 'NH3', 1, { period: 3.4, narr: 'field', W });
      // grain: field -> loaf -> family
      const f = A.field, lf = A.loaf;
      const pts = [[f[0] + f[1] * 0.85, gy - f[2] - 2], [lf[0] - 14, gy - 64], [lf[0], gy - 44 * lf[1] - 6], [lf[0] + 18, gy - 64], [A.adult[0] - 14, gy - A.adult[1] * 0.62]];
      const tr = track(pts), g = live.shape('gr:g', 'g'), n = 4, per = 4;
      g.setAttribute('data-narr', 'food');
      for (let i = 0; i < n; i++) {
        const u = ((live.t / per + i / n) % 1), a = tr.at(u * tr.L), op = Math.min(1, u * 8, (1 - u) * 8);
        live.attrs(live.shape(`gr:${i}`, 'ellipse', { parent: g }), { cx: a.x.toFixed(1), cy: a.y.toFixed(1), rx: 7, ry: 4.5, transform: `rotate(${(a.a * 180 / Math.PI).toFixed(0)} ${a.x.toFixed(1)} ${a.y.toFixed(1)})`, style: `fill:var(--sim-gold);stroke:var(--sim-label);stroke-width:1.6;opacity:${op.toFixed(2)}` });
      }
      live.more();
    } else if (A.chimney) {
      smoke(live, 'sm', A.chimney.x, A.chimney.y, { h: A.p ? 120 : 110, dir: [-0.15, -1], strength: 0.55, narr: 'energy' });
    }
  }
}
