// WaterJourneyScene - blk-l08-s01, 3 beats. One small cross-section of land and sea (cast section()).
// Beat 0: the non-living parts (air, water, soil, rock) and the living parts (a tree, a white goat, plankton)
//   in two tones, tags in two tidy columns beside the land; one CO2 pill leaves the goat, one O2 pill leaves the
//   tree, one water drop runs from the soil to the roots; two chips light one group.
// Beat 1: the land dims; water drops go round a closed loop (matter goes round) while a one-way stream comes in
//   from the Sun and leaves as heat to space (energy flows through). They never join.
// Beat 2: a well beside a wheat field on the ground; a slow drop loop refills the ground. Chip: take water out
//   faster, and the well runs dry.
// Rebuilt whole in fix round F9w4 (cleaner layout: tag columns, one pill per path, Sun hidden at night).
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, sky, sun, cloud, tag, school, tokenLoop, tokenRun, energyStream, clamp01 } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const TA = 5, TB = 3;
const tone = (n) => `var(--sim-series-${n})`;
const CH0 = [
  { id: 'abiotic', label: 'abiotic: non-living', targets: ['abiotic'], tone: TA },
  { id: 'biotic', label: 'biotic: living', targets: ['biotic'], tone: TB },
];
const CH2 = [{ id: 'pump', label: 'Take water out faster', targets: ['pump'], tone: 1 }];
const LAND_IDS = ['sea', 'soil', 'bedrock', 'groundwater', 'grass', 'seabed', 'mountain', 'snow', 'hills'];
const f1 = (v) => v.toFixed(1);

/** D29n: every data-narr group but ids goes grey and faint. */
function dimCss(ids) {
  const not = ids.map((i) => `:not([data-narr="${i}"])`).join('');
  const inLit = ids.map((i) => `:not([data-narr="${i}"] *)`).join('');
  return `<style>svg [data-narr]${not}${inLit} { filter: grayscale(0.85) contrast(0.6) brightness(1.08); opacity: 0.5; }</style>`;
}
const ring = (cx, cy, rx, ry, n) => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" style="fill:none;stroke:${tone(n)};stroke-width:3.5;stroke-dasharray:9 6;stroke-linecap:round"/>`;
const lead = (x0, y0, x1, y1, n) => `<path d="M${f1(x0)} ${f1(y0)}L${f1(x1)} ${f1(y1)}" style="stroke:${tone(n)};stroke-width:3;stroke-linecap:round"/><circle cx="${f1(x1)}" cy="${f1(y1)}" r="4.5" style="fill:${tone(n)}"/>`;
/** Day only: masked by --sim-set-sun (white by day, transparent by night), so the night sky shows no Sun. */
function dayOnly(svg, W, H, id) {
  const m = `<rect x="0" y="0" width="${W}" height="${H}" style="fill:var(--sim-set-sun)"/>`;
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${m}${m}${m}</mask><g mask="url(#${id})">${svg}</g>`;
}
/** A far green ridge behind the plain, so the white goat stands against land, not sky. */
function farRidge(x0, x1, y, hgt) {
  const w = x1 - x0, c = Cast.mixc(Cast.LAND.grass, Cast.LAND.pine, 55);
  const d = `M${f1(x0)} ${f1(y + 8)}C${f1(x0 + w * 0.12)} ${f1(y - hgt * 0.7)} ${f1(x0 + w * 0.3)} ${f1(y - hgt)} ${f1(x0 + w * 0.5)} ${f1(y - hgt * 0.82)}`
    + `C${f1(x0 + w * 0.68)} ${f1(y - hgt * 0.66)} ${f1(x0 + w * 0.82)} ${f1(y - hgt * 0.95)} ${f1(x1)} ${f1(y - hgt * 0.4)}L${f1(x1)} ${f1(y + 8)}Z`;
  const top = `M${f1(x0 + w * 0.05)} ${f1(y - hgt * 0.4)}C${f1(x0 + w * 0.16)} ${f1(y - hgt * 0.86)} ${f1(x0 + w * 0.3)} ${f1(y - hgt * 0.97)} ${f1(x0 + w * 0.46)} ${f1(y - hgt * 0.84)}`;
  return `<g data-narr="hills" class="ec-land"><path d="${d}" style="fill:${c};stroke:${Cast.mixc(c, Cast.LAND.dark, 60)};stroke-width:2.5;stroke-linejoin:round"/>`
    + `<path d="${top}" style="fill:none;stroke:${Cast.mixc(c, Cast.T('elev-peak'), 55)};stroke-width:3;stroke-linecap:round;opacity:0.8"/></g>`;
}

export class WaterJourneyScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A slice of land and sea. Air, water, soil and rock are the non-living parts; a tree, a goat and plankton are the living parts. Water goes round and round, while energy comes in from the Sun and leaves as heat. A well runs dry when water is taken out faster than rain refills the ground.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 412;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 392;

  tl = tapLight({ label: 'Parts of the Earth', chips: CH0, onChange: () => { this._t0 = null; this.play(RUN); this.repaint(); } });
  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 300 : 320; }

  async setup() {
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
    this.repaint();
  }
  destroy() { this.sprites?.remove(); this.tl.destroy(); super.destroy(); }
  enter() {
    if (!this.tl) return;
    const s = this.stepIndex;
    this.tl.set({ chips: s === 2 ? CH2 : CH0, lit: null, disabled: s === 1 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = s === 1;
    this._t0 = null;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }
  _pumped() { return this.stepIndex === 2 && this.tl?.has('pump'); }

  _lay(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex;
    const sz = p ? 20 : 22;
    if (step === 0) {
      // landscape: a tag column each side (air, goat, soil, rock left; tree, water right).
      // portrait: the left column only (air, goat, soil, rock); tree and water tags sit in the sky above their parts.
      const Lc = p ? 78 : 90, Rc = p ? 0 : 100, x0 = Lc, lw = p ? W - Lc + 12 : W - Lc - Rc;
      const y = p ? 184 : 200, h = p ? 140 : 190;
      const S = Cast.section({ x: x0, y, w: lw, h, strataH: (H - y) / h, id: 'wjx', sea: 'right', seaW: p ? 0.3 : 0.3,
        mountain: 0.62, snow: 0.6, lake: false, trees: 1, groundwater: 0.6, seed: 3 });
      const sx0 = Math.min(S.seaSurface.x0, S.seaSurface.x1), sx1 = Math.min(p ? W : W - Rc, Math.max(S.seaSurface.x0, S.seaSurface.x1));
      const gx = x0 + lw * (p ? 0.22 : 0.3), len = p ? 64 : 84, tx = x0 + lw * (p ? 0.53 : 0.6), th = p ? 86 : 108;
      return { W, H, p, step, sz, S, y, h, Lc, Rc, x0, lw, sun: p ? { x: 34, y: 36, r: 20 } : { x: 44, y: 42, r: 24 },
        gx, len, gyG: S.groundAt(gx), tx, th, gyT: S.groundAt(tx), sea: { x0: sx0, x1: sx1, y: S.seaSurface.y } };
    }
    const y = step === 2 ? (p ? 150 : 140) : (p ? 178 : 196), h = step === 2 ? (p ? 190 : 250) : (p ? 160 : 200);
    const S = Cast.section({ x: -10, y, w: W + 20, h, strataH: (H - y) / h, id: 'wjx', sea: 'right', seaW: 0.3,
      mountain: step === 2 ? (p ? 0.7 : 0.9) : 0.8, snow: 0.6, lake: false, trees: 1, groundwater: this._pumped() ? 0.12 : 0.6, seed: 3 });
    const sx0 = Math.min(S.seaSurface.x0, S.seaSurface.x1), sx1 = Math.max(S.seaSurface.x0, S.seaSurface.x1);
    const wx = W * (p ? 0.36 : 0.34), ws = p ? 0.8 : 0.86, fx = W * (p ? 0.56 : 0.5), fw = W * (p ? 0.18 : 0.18);
    return { W, H, p, step, sz, S, y, h, sun: p ? { x: 34, y: 36, r: 20 } : { x: 44, y: 42, r: 24 },
      wx, ws, gyW: S.groundAt(wx), fx, fw, gyF: S.groundAt(fx), sea: { x0: sx0, x1: Math.min(W, sx1), y: S.seaSurface.y } };
  }

  paint(st) {
    const A = this._lay(st), { W, H, p, step, S, sea, sz } = A;
    this.A = A;
    const sunSvg = sun(A.sun.x, A.sun.y, A.sun.r, { id: 'wjs', W });
    let svg = `<defs><clipPath id="wjClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#wjClip)">`
      + sky({ W, horizon: step === 0 ? H : A.y + 10, id: 'wjs' })
      // the Sun is the named source in beat 1 (shown in both themes); elsewhere it is day only
      + (step === 1 ? sunSvg : dayOnly(sunSvg, W, H, 'wjDay'));
    if (step === 0) {
      svg += farRidge(A.x0, A.x0 + A.lw * 0.62, A.y, p ? 54 : 70) + S.svg;
      svg += `<g data-narr="biotic">${Cast.tree(A.tx, A.gyT, A.th, { kind: 'broadleaf', seed: 2 })}</g>`;
      // plankton floats in open water near the deep end
      const sw = sea.x1 - sea.x0, sbw = Math.min(sw * 0.62, p ? 60 : 76), sbx = sea.x0 + (sw - sbw) * 0.9;
      const sbh = p ? 16 : 18, pY = Math.min(sea.y + 16 + sbh / 2, S.groundAt(sbx + sbw / 2) - sbh / 2 - 2);
      let bio = school(sbx, pY - sbh / 2, sbw, sbh, 3, 3, { r: p ? [7, 9] : [8, 10] });
      bio += ring(A.tx, A.gyT - A.th * 0.66, A.th * 0.44, A.th * 0.42, TB)
        + ring(A.gx, A.gyG - A.len * 0.38, A.len * 0.64, A.len * 0.5, TB)
        + ring(sbx + sbw / 2, pY, sbw * 0.62, sbh * 0.9, TB);
      const crownR = A.tx + A.th * 0.44, crownY = A.gyT - A.th * 0.66;
      // left column: air (no leader), goat, soil, rock, each at the height of its part
      const cx = 6, cr = A.Lc - 6, soilY = (A.y + S.soilTop) / 2 + 6, rockY = (S.bedrockY + H) / 2, goatY = A.gyG - A.len * (p ? 0.56 : 0.4);
      let abio = tag(cx, A.sun.y + A.sun.r + 34, 'air', { size: sz, tone: tone(TA), align: 'left' });
      abio += lead(cr, soilY, A.x0 + 14, soilY, TA) + tag(cx, soilY, 'soil', { size: sz, tone: tone(TA), align: 'left' });
      abio += lead(cr, rockY, A.x0 + 14, rockY, TA) + tag(cx, rockY, 'rock', { size: sz, tone: tone(TA), align: 'left' });
      bio += lead(cr, goatY, A.gx - A.len * 0.46, goatY, TB) + tag(cx, goatY, 'goat', { size: sz, tone: tone(TB), align: 'left' });
      if (!p) {
        // right column: tree at the crown, water at the sea
        const wy = sea.y + Math.max(14, (S.groundAt(sea.x1 - 6) - sea.y) * 0.6), rx = W - 6, rl = W - A.Rc + 6;
        bio += lead(rl, crownY, crownR + 4, crownY, TB) + tag(rx, crownY, 'tree', { size: sz, tone: tone(TB), align: 'right' });
        abio += lead(rl, wy, sea.x1 - 12, wy, TA) + tag(rx, wy, 'water', { size: sz, tone: tone(TA), align: 'right' });
      } else {
        // portrait: tree beside the crown top, water just above the sea surface at the right
        bio += tag(W - 6, A.gyT - A.th * 1.02, 'tree', { size: sz, tone: tone(TB), align: 'right' });
        abio += tag(W - 6, sea.y - 22, 'water', { size: sz, tone: tone(TA), align: 'right' });
      }
      svg += `<g data-narr="biotic">${bio}</g><g data-narr="abiotic">${abio}</g>`;
      if (this.tl.has('abiotic')) svg += dimCss(['sky', 'sun', 'abiotic', 'exchange', ...LAND_IDS]);
      else if (this.tl.has('biotic')) svg += dimCss(['biotic', 'plankton', 'tree', 'exchange']);
    } else if (step === 1) {
      svg += S.svg + `<g data-narr="tree">${Cast.tree(W * (p ? 0.5 : 0.52), S.groundAt(W * (p ? 0.5 : 0.52)), p ? 70 : 84, { kind: 'broadleaf', seed: 2 })}</g>`;
      const L = this._loopPts(A);
      svg += cloud(L.cx, L.cy, p ? 0.4 : 0.48, { narr: 'cloud' });
      svg += p ? tag(W - 6, 40, ['matter', 'goes round'], { size: sz, narr: 'matter', align: 'right' })
        : tag(L.x0 - 18, 70, ['matter', 'goes round'], { size: sz, narr: 'matter', align: 'right' });
      svg += p ? tag(112, 136, ['energy', 'flows', 'through'], { size: sz, narr: 'energy', align: 'left' })
        : tag(170, 156, ['energy', 'flows through'], { size: sz, narr: 'energy', align: 'left' });
      svg += dimCss(['sky', 'sun', 'cloud', 'matter', 'energy']);
    } else {
      svg += S.svg;
      // the wheat field stands on the ground itself: two rows of stalks following the surface
      let wh = '';
      for (let r = 0; r < 2; r++) for (let x = A.fx + (r ? 7 : 0); x < A.fx + A.fw; x += 14) wh += Cast.wheat(x, S.groundAt(x) + (r ? 4 : 1), (p ? 40 : 50) * (r ? 1 : 0.86), { ripe: 0.9 });
      svg += `<g data-narr="field">${wh}</g>`;
      if (!this._pumped()) svg += `<g data-narr="well">${Cast.wellHead(A.wx, A.gyW, A.ws, { level: 0.75, id: 'wjw' })}</g>`;
      if (!this._pumped()) svg += tag(A.wx - 44 * A.ws, A.gyW - (p ? 84 : 112) * A.ws, 'well', { size: sz, narr: 'well', align: 'right' });
      svg += p ? tag(W - 6, 32, ['the same water', 'goes round'], { size: sz, narr: 'matter', align: 'right' })
        : tag(W - 8, 34, ['the same water', 'goes round'], { size: sz, narr: 'matter', align: 'right' });
      svg += dimCss(['sky', 'sun', 'well', 'field', 'matter', 'groundwater', 'sea', 'pump', 'dry', 'wheat']);
    }
    svg += '</g>';
    return { svg };
  }

  /** Beat 1: the water loop sea -> cloud -> rain on land -> back to the sea, on the right half. */
  _loopPts(A) {
    const { p, S, sea } = A, g = (x) => S.groundAt(x);
    const sm = sea.x0 + (sea.x1 - sea.x0) * 0.45, lx = p ? 248 : 372, top = p ? 92 : 78, cx = (sm + lx) / 2;
    return { x0: lx, cx, cy: top + 26, pts: [[sm, sea.y + 8], [sm, top + 26], [cx, top], [lx, top + 26], [lx, g(lx) - 8], [sea.x0 + 4, sea.y + 6]] };
  }

  repaint() {
    super.repaint();
    const A = this.A;
    this.sprites?.paint((ctx, c) => {
      if (!A || A.step !== 0) return;
      Cast.goat(ctx, c, { x: A.gx, y: A.gyG }, 'white', { len: A.len, facing: -1, pose: 'stand' });
    });
    this.sprites?.dim(A && A.step === 0 && this.tl.has('abiotic') ? true : false);
  }

  animate(st, t) {
    const live = this.live, A = this.A;
    if (!live || !A) return;
    const { W, p, step, S, sea } = A, tt = live.t;
    if (step === 0) {
      // one pill per path, each path leading away from its living thing into the air
      // the goat faces left: its breath rises from the muzzle, up and away over the mountain
      const mx = A.gx - A.len * 0.5, my = A.gyG - A.len * 0.7;
      tokenRun(live, 'gb', (p ? [[mx + 8, my - 20], [mx + 14, my - 60], [mx + 20, 40]] : [[mx + 4, my - 20], [mx - 4, my - 64], [mx - 10, 48]]), 'CO2', 1, { period: 4.2, narr: 'exchange' });
      const ox = A.tx + A.th * 0.2, oy = A.gyT - A.th * 1.06;
      tokenRun(live, 'to', [[ox, oy], [ox + 16, oy - 34], [ox + 30, p ? 40 : 34]], 'O2', 1, { period: 3.8, narr: 'exchange' });
      tokenRun(live, 'wr', [[A.tx + A.th * 0.5, A.gyT + 26], [A.tx + A.th * 0.26, A.gyT + 18], [A.tx + 6, A.gyT + 4]], 'drop', 1, { period: 3.2, narr: 'exchange' });
    } else if (step === 1) {
      const s = A.sun, g = (x) => S.groundAt(x);
      if (p) energyStream(live, 'en', [[s.x + 8, s.y + 18], [56, g(56) - 2]], [[76, g(76) - 4], [88, 24]], { w: 24, narr: { in: 'energy', out: 'energy' } });
      else energyStream(live, 'en', [[s.x + 14, s.y + 22], [100, g(100) - 2]], [[128, g(128) - 4], [152, 28]], { w: 30, narr: { in: 'energy', out: 'energy' } });
      tokenLoop(live, 'wl', this._loopPts(A).pts, 'drop', 4, { period: 9, narr: 'matter', W });
    } else {
      const sm = sea.x0 + (sea.x1 - sea.x0) * 0.5, fx = A.fx + A.fw * 0.5, gw = S.groundYAt(fx) + 4;
      tokenLoop(live, 'rl', [[sm, sea.y + 10], [sm, p ? 110 : 96], [fx, p ? 102 : 82], [fx, A.gyF - 6], [fx, gw], [sea.x0 - 14, gw], [sea.x0 + 8, sea.y + 14]], 'drop', 4,
        { period: 16, narr: 'matter', W });
      if (this._pumped()) {
        if (this._t0 == null || tt < this._t0) this._t0 = tt;
        const u = clamp01((tt - this._t0) / 3), lv = 0.75 * (1 - u), at = {};
        live.attrs(live.shape('well', 'g', { html: `<g data-narr="well">${Cast.wellHead(A.wx, A.gyW, A.ws, { level: lv, id: 'wjl', at })}</g>` }), {});
        if (u < 1) tokenRun(live, 'pump', [[A.wx, at.water.y - 4], [A.wx, A.gyW - 40 * A.ws], [A.wx + 40 * A.ws + 10, A.gyW - 30 * A.ws], [A.fx + 10, A.gyF - 8]], 'drop', 2, { period: 1.2, narr: 'pump' });
        live.attrs(live.shape('dry', 'g', { html: tag(A.wx - 44 * A.ws, A.gyW - (p ? 84 : 112) * A.ws, u < 1 ? 'well' : (p ? ['dry', 'well'] : 'dry well'), { align: 'right', size: A.sz, narr: 'dry', tone: u < 1 ? undefined : 'var(--sim-bad)' }) }), {});
      }
    }
  }
}
