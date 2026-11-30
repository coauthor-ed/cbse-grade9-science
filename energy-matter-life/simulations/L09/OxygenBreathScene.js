// OxygenBreathScene - blk-l09-s09, 2 beats (first slide of the oxygen lesson). A child at the edge of a town, a tree beside.
// Beat 0: the air as 100 cells, 21 of them O2 (about 21 per cent), the rest N2; O2 pills drift down to the child's mouth
// with each breath in and breath puffs go out. Beat 1: oxygen in other forms, three framed zooms: living things (a loaf
// and a leaf), the crust (a cut rock with rust-red oxide bands), the air (a CO2 molecule with its two O atoms ringed);
// the 100-cell strip dims. Every frame comes from the beat and the clock only.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, sky, tag, pill, formula, keep, tokenRun, puffs } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [0, 1].map((i) => [{ idx: i, dwellMs: null }]);
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const OX = 'var(--sim-oxygen)', NI = 'var(--sim-series-3)';
const RUST = Cast.mixc('var(--sim-flame)', Cast.T('strata-3'), 45);
// 21 of the 100 cells are O2 (seeded, spread through the strip)
const O2CELLS = new Set(Array.from({ length: 100 }, (_, i) => i).sort((a, b) => hs(a, 7) - hs(b, 7)).slice(0, 21));

const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
.ob-part { transition: opacity 0.4s ease; }
.ob-o { font-family: Fredoka, Nunito, sans-serif; font-weight: 600; }
`;

export class OxygenBreathScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 2: MAP, [Number.MAX_SAFE_INTEGER]: [[{ idx: 0, dwellMs: null }]] };
  static WIDTH = 580;
  static HEIGHT = 400;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 330; // the first slide leaves about 245 px of panel at 390: a short stage keeps text 12 px+
  static CONTROLS = [];
  static ARIA_LABEL = 'A child stands at the edge of a town beside a tree. Above, the air is shown as 100 small cells: 21 are oxygen, the rest nitrogen. Oxygen drifts down to the child with each breath. Then three close-ups show oxygen in other forms: in food and leaves (carbohydrates, proteins, fats), in rock as oxides and minerals, and in carbon dioxide in the air.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 330 : 400; }
  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }
  repaint() { super.repaint(); this.sprites?.paint((ctx, c) => this._life(ctx, c)); }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, gy = H - (p ? 52 : 60), TS = 18;
    const G = { W, H, p, gy, TS };
    // portrait: the child faces left, towards the strip the O2 comes from; the whole crown stays inside the stage
    G.kid = p ? { x: 262, h: 106, facing: -1 } : { x: 352, h: 112, facing: 1 };
    G.tree = p ? { x: 322, h: 112 } : { x: 498, h: 186 };
    G.strip = p ? { x: 16, y: 16, cols: 10, rows: 10, cw: 16.4, ch: 15.2 } : { x: 50, y: 18, cols: 20, rows: 5, cw: 24, ch: 19 };
    const s = G.strip; s.w = s.cols * s.cw; s.h = s.rows * s.ch;
    G.mouth = { x: G.kid.x + G.kid.facing * G.kid.h * 0.075, y: gy - G.kid.h * 0.83 };
    // three zoom frames (beat 1): a row in landscape, a column on the left in portrait
    G.frames = p
      ? [0, 1, 2].map((i) => ({ x: 12, y: 10 + i * 88, w: 128, h: 80 }))
      : [0, 1, 2].map((i) => { const fw = Math.min(160, (W - 40 - 32) / 3); return { x: (W - 3 * fw - 32) / 2 + i * (fw + 16), y: 16, w: fw, h: 112 }; });
    return G;
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, gy } = G, s0 = Math.min(1, Math.max(0, this.stepIndex));
    this.G = G;
    let s = `<defs><clipPath id="obClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#obClip)">`;
    s += sky({ W, horizon: gy + 8, id: 'obs' });
    // town edge behind (left), then the ground
    let town = '';
    const hx = p ? [22, 70, 112] : [34, 96, 156, 212];
    hx.forEach((x, i) => { town += i % 2 ? Cast.concreteHouse(x, gy + 4, p ? 0.42 : 0.52) : Cast.mudHouse(x, gy + 4, p ? 0.38 : 0.46); });
    s += `<g data-narr="town" style="opacity:0.85">${town}</g>`;
    s += Cast.section({ x: -8, y: gy, w: W + 16, h: 360, strataH: (H - gy) / 360, id: 'obsec', sea: false, mountain: 0, lake: false, trees: false, seed: 6 }).svg;
    for (let i = 0; i < (p ? 6 : 9); i++) s += Cast.grassClump(W * (0.04 + i * (p ? 0.17 : 0.11)) + (i % 3) * 6, gy + 3, 11 + (i % 4) * 3);
    s += Cast.tree(G.tree.x, gy + 4, G.tree.h, { kind: 'broadleaf', seed: 5 });
    s += `<g class="ob-part" data-narr="air" style="opacity:${s0 === 0 ? 1 : 0.22}">${this._strip(G, s0)}</g>`;
    if (s0 === 1) s += this._zooms(G);
    s += '</g>';
    return { svg: s };
  }

  _strip(G, s0) {
    const S = G.strip, TS = G.TS;
    let q = `<rect x="${f(S.x - 6)}" y="${f(S.y - 6)}" width="${f(S.w + 12)}" height="${f(S.h + 12)}" rx="12" style="fill:${Cast.mixc(COL.cloud, COL.skyLow, 70)};stroke:${shade(COL.cloud, 60)};stroke-width:2.5;opacity:0.9"/>`;
    for (let i = 0; i < 100; i++) {
      const cx = S.x + (i % S.cols) * S.cw, cy = S.y + Math.floor(i / S.cols) * S.ch, ox = O2CELLS.has(i), col = ox ? OX : Cast.mixc(NI, COL.cloud, 45);
      q += `<rect x="${f(cx + 1.5)}" y="${f(cy + 1.5)}" width="${f(S.cw - 3)}" height="${f(S.ch - 3)}" rx="${f(Math.min(S.cw, S.ch) * 0.32)}" style="fill:${col};stroke:${shade(col, ox ? 55 : 72)};stroke-width:${ox ? 1.8 : 1.2}"/>`;
      if (ox) q += `<rect x="${f(cx + 4)}" y="${f(cy + 3.5)}" width="${f(S.cw - 9)}" height="2.6" rx="1.3" style="fill:${glossOf(OX, 45)};opacity:0.85"/>`;
    }
    if (s0 !== 0) return q;
    // key: an O2 pill beside the words, under the strip (landscape) or to its right (portrait)
    if (G.p) {
      const x = S.x + S.w + 8;
      q += pill('O2', x + 32, S.y + 16, { size: 26 }) + tag(x, S.y + 82, ['about 21 in', 'every 100', 'parts of air'], { size: TS, align: 'left', tone: OX });
    } else {
      const y = S.y + S.h + 40;
      q += pill('O2', S.x + 30, y, { size: 26 }) + tag(S.x + 66, y, ['about 21 in every', '100 parts of air'], { size: TS, align: 'left', tone: OX });
    }
    return q;
  }

  _zooms(G) {
    const { p, TS } = G;
    // an O atom: a deeper blue disc with a near-white bold O (readable in both themes), gloss kept off the letter
    const OI = 'color-mix(in oklab, var(--sim-ice) 90%, white)', OD = shade(OX, 82);
    const mark = (x, y, r = 10) => `<g><circle cx="${f(x)}" cy="${f(y)}" r="${r}" style="fill:${OD};stroke:${shade(OX, 50)};stroke-width:2.2"/><circle cx="${f(x - r * 0.52)}" cy="${f(y - r * 0.55)}" r="${f(r * 0.2)}" style="fill:${glossOf(OX, 40)};opacity:0.8"/><text class="ob-o" x="${f(x)}" y="${f(y + r * 0.42)}" text-anchor="middle" style="font-size:${f(Math.max(19, r * 1.3))}px;font-weight:700;fill:${OI};stroke:${shade(OX, 45)};stroke-width:0.8;paint-order:stroke">O</text></g>`;
    const frame = (F, inner, narr) => {
      const bg = Cast.mixc(COL.cloud, COL.skyLow, 55);
      return `<g data-narr="${narr}"><rect x="${f(F.x)}" y="${f(F.y + 4)}" width="${F.w}" height="${F.h}" rx="14" style="fill:${shade(bg, 62)};opacity:0.55"/>`
        + `<rect x="${f(F.x)}" y="${f(F.y)}" width="${F.w}" height="${F.h}" rx="14" style="fill:${bg};stroke:${shade(bg, 55)};stroke-width:3"/>`
        + `<rect x="${f(F.x + 12)}" y="${f(F.y + 5)}" width="${f(F.w - 24)}" height="4" rx="2" style="fill:${glossOf(bg, 40)};opacity:0.8"/>${inner}</g>`;
    };
    const [A, B, C] = G.frames, k = A.h / 112;
    // living things: a loaf and a leaf
    const leafC = Cast.LAND.leaf ?? COL.land, lx = A.x + A.w * 0.72, ly = A.y + A.h * 0.55, lr = 34 * k;
    const leaf = `<path d="M${f(lx - lr)} ${f(ly + lr * 0.5)}Q${f(lx - lr * 0.6)} ${f(ly - lr * 0.9)} ${f(lx + lr * 0.8)} ${f(ly - lr * 0.8)}Q${f(lx + lr * 0.5)} ${f(ly + lr * 0.6)} ${f(lx - lr)} ${f(ly + lr * 0.5)}Z" style="fill:${leafC};stroke:${shade(leafC, 55)};stroke-width:2.4"/>`
      + `<path d="M${f(lx + lr * 0.8)} ${f(ly - lr * 0.8)}Q${f(lx + lr * 0.55)} ${f(ly + lr * 0.35)} ${f(lx - lr)} ${f(ly + lr * 0.5)}Z" style="fill:${shade(leafC, 80)}"/>`
      + `<path d="M${f(lx - lr * 1.1)} ${f(ly + lr * 0.6)}Q${f(lx)} ${f(ly - lr * 0.1)} ${f(lx + lr * 0.7)} ${f(ly - lr * 0.7)}" style="fill:none;stroke:${glossOf(leafC, 50)};stroke-width:2"/>`;
    const liv = Cast.loaf(A.x + A.w * 0.32, A.y + A.h * 0.8, 0.78 * k) + leaf + mark(A.x + A.w * 0.3, A.y + A.h * 0.5, 14) + mark(lx + lr * 0.1, ly - lr * 0.2, 14);
    // the crust: a cut rock block with rust-red oxide bands
    const bx = B.x + B.w * 0.18, bw = B.w * 0.64, by = B.y + B.h * 0.34, bh = B.h * 0.5, dp = 14 * k, stone = Cast.LAND.stone;
    let rock = `<path d="M${f(bx)} ${f(by)}L${f(bx + dp)} ${f(by - dp)}L${f(bx + bw + dp)} ${f(by - dp)}L${f(bx + bw)} ${f(by)}Z" style="fill:${glossOf(stone, 70)};stroke:${shade(stone, 50)};stroke-width:2.2"/>`
      + `<path d="M${f(bx + bw)} ${f(by)}L${f(bx + bw + dp)} ${f(by - dp)}L${f(bx + bw + dp)} ${f(by + bh - dp)}L${f(bx + bw)} ${f(by + bh)}Z" style="fill:${shade(stone, 68)};stroke:${shade(stone, 50)};stroke-width:2.2"/>`
      + `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" style="fill:${stone};stroke:${shade(stone, 50)};stroke-width:2.2"/>`;
    for (let j = 0; j < 3; j++) {
      const y0 = by + bh * (0.14 + j * 0.3), t = bh * 0.13, w2 = (u) => Math.sin(u * 7 + j * 2) * 2.2;
      let d = `M${f(bx)} ${f(y0 + w2(0))}`;
      for (let u = 0.1; u <= 1.001; u += 0.1) d += `L${f(bx + bw * u)} ${f(y0 + w2(u))}`;
      for (let u = 1; u >= -0.001; u -= 0.1) d += `L${f(bx + bw * u)} ${f(y0 + t + w2(u))}`;
      rock += `<path d="${d}Z" style="fill:${RUST};stroke:${shade(RUST, 60)};stroke-width:1.2"/>`;
      rock += `<path d="M${f(bx + bw)} ${f(y0)}L${f(bx + bw + dp)} ${f(y0 - dp)}L${f(bx + bw + dp)} ${f(y0 - dp + t)}L${f(bx + bw)} ${f(y0 + t)}Z" style="fill:${shade(RUST, 70)}"/>`;
    }
    rock += mark(bx + bw * 0.5, by + bh * 0.14 + bh * 0.3 + bh * 0.065, 14);
    // the air: a CO2 molecule, its two O atoms ringed, and its pill
    const mx = C.x + C.w / 2, my = C.y + C.h * 0.4, ar = 13 * Math.max(0.85, k), cC = Cast.mixc(COL.ink, COL.cloud, 55);
    let co2 = `<path d="M${f(mx - ar * 1.9)} ${f(my)}L${f(mx + ar * 1.9)} ${f(my)}" style="stroke:${shade(cC, 60)};stroke-width:5"/>`
      + `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(ar * 1.05)}" style="fill:${cC};stroke:${shade(cC, 55)};stroke-width:2"/>`;
    for (const sx of [-1, 1]) {
      const ox = mx + sx * ar * 1.95;
      co2 += `<circle cx="${f(ox)}" cy="${f(my)}" r="${f(ar)}" style="fill:${OX};stroke:${shade(OX, 55)};stroke-width:2"/><circle cx="${f(ox - ar * 0.35)}" cy="${f(my - ar * 0.4)}" r="${f(ar * 0.28)}" style="fill:${glossOf(OX, 40)}"/>`
        + `<circle cx="${f(ox)}" cy="${f(my)}" r="${f(ar * 1.42)}" style="fill:none;stroke:var(--sim-accent);stroke-width:2.6;stroke-dasharray:5 4"/>`;
    }
    co2 += pill('CO2', mx, C.y + C.h * 0.8, { size: 26 });
    let q = frame(A, liv, 'living') + frame(B, rock, 'crust') + frame(C, co2, 'co2');
    // tags beside each frame: under it in landscape, to its right in portrait
    const fm = formula('CO2', p ? 25 : TS), at = (F) => (p ? [F.x + F.w + 10, F.y + F.h / 2, 'left'] : [F.x + F.w / 2, F.y + F.h + 50, undefined]);
    const tg = (F, text, narr, o = {}) => { const [x, y, al] = at(F); q += `<g data-narr="${narr}">${tag(x, y, text, { size: TS, align: al, ...o })}</g>`; };
    tg(A, ['carbohydrates,', 'proteins, fats'], 'living');
    tg(B, p ? ['oxides and', 'minerals in rock'] : ['oxides and', 'minerals', 'in rock'], 'crust');
    tg(C, 'in ' + fm.html, 'co2', { w: TS * 0.6 * 3 + fm.w });
    return q;
  }

  _life(ctx, c) {
    const G = this.G;
    if (!G) return;
    const sk = Cast.person(ctx, c, { x: G.kid.x, y: G.gy + 4 }, 'child', { h: G.kid.h, facing: G.kid.facing });
    const hd = sk?.anchors?.head;
    if (hd) this._mouth = { x: hd.x + G.kid.facing * hd.r * 0.85, y: hd.y + hd.r * 0.42 };
    this.sprites.dim(false);
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const s0 = Math.min(1, Math.max(0, this.stepIndex)), m = this._mouth ?? G.mouth, S = G.strip;
    if (s0 === 0) {
      // O2 from the air down to the mouth (breath in), puffs out (breath out)
      // the O2 comes down in front of the face and its head stops just short of the mouth (never across the face);
      // the breath-out puffs leave lower down, away from that lane
      const k = G.kid.facing, end = [m.x + k * 13, m.y - 3];
      const P = G.p ? [[S.x + S.w * 0.62, S.y + S.h + 22], [m.x + k * 52, m.y - 26], end]
        : [[m.x + 52, S.y + S.h + 22], [m.x + 46, (S.y + S.h + 22 + m.y) / 2], end];
      tokenRun(L, 'in', P, 'O2', 2, { period: 3.6, focus: true, run: RUN, W: G.W, narr: 'breath' });
      puffs(L, 'out', m.x + k * 9, m.y + 6, { dir: [k, 0.55], d: G.p ? 50 : 72, m: 3, period: 3.6, s: 0.8, narr: 'breath', run: RUN });
    }
  }
}
