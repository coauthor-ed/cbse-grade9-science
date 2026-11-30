// OzoneShieldScene - UV and the ozone layer (blk-l05-s07, 4 beats; blk-l05-d01 detour, 1 beat = b0).
// b0: pale violet UV rays from the Sun end inside the ozone band (it glows warm), a thin share reaches the ground.
// b1: Thick / Thin / Very thin chips: the band thins and more rays pass; a refrigerator and an aerosol can (CFCs)
// at the ground, the Montreal Protocol tag. b2: a walker in cap and sunglasses, a water purifier and a tube light,
// one tag beside each. b3: a Himalayan peak with a climber near the top (a label only, no likeness of anyone).
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, tag, keep, uvRays, puffs, COL } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [0, 1, 2, 3].map((idx) => [{ idx, dwellMs: null }]);
const ONE = [[{ idx: 0, dwellMs: null }]];
const THICK = { thick: 56, thin: 28, vthin: 10 };
const PASS = { thick: 1, thin: 3, vthin: 5 };
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const tw = (text, size) => text.replace(/&#\d+;/g, 'x').length * size * 0.6 + 22;
// a two-line word plate in the same style as EmlFlow tag(): (x, y) = left edge, vertical centre
const tag2 = (x, y, lines, o = {}) => {
  const size = o.size ?? 24, lh = Math.round(size * 1.16), w = Math.max(...lines.map((l) => tw(l, size))), h = lines.length * lh + Math.round(size * 0.5), col = o.tone ?? COL.rim, Y = y - h / 2;
  let s = `<g${o.narr ? ` data-narr="${o.narr}"` : ''}><rect x="${f(x)}" y="${f(Y + 3)}" width="${f(w)}" height="${h}" rx="${Math.round(size * 0.7)}" style="fill:${shade(col, 70)}"/>`
    + `<rect x="${f(x)}" y="${f(Y)}" width="${f(w)}" height="${h}" rx="${Math.round(size * 0.7)}" style="fill:color-mix(in oklab, var(--sim-bg-surface) 94%, transparent);stroke:${col};stroke-width:2.5"/>`;
  lines.forEach((l, i) => { s += `<text x="${f(x + w / 2)}" y="${f(Y + size * 0.25 + lh * (i + 0.5) + size * 0.36)}" text-anchor="middle" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${l}</text>`; });
  return s + '</g>';
};
const BODY = Cast.mixc('var(--sim-ice)', Cast.LAND.stone, 78);
const CAN = 'var(--sim-series-1)';
const POST = Cast.mixc(Cast.LAND.stone, 'var(--sim-strata-3)', 60);

const CSS = Cast.CAST_CSS + `
.oz-row { display: flex; justify-content: center; gap: 12px; padding: 4px 0 10px; flex-wrap: wrap; }
.oz-chip { min-height: 52px; min-width: 104px; padding: 4px 16px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.oz-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.oz-chip:active { transform: translateY(3px); }
.oz-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.sim-dom-root--portrait .oz-chip { min-width: 0; padding: 4px 12px; font-size: 20px; }
`;

export class OzoneShieldScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 4: MAP, 1: ONE };
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 512;
  static CONTROLS = [];
  static ARIA_LABEL = 'Ultraviolet rays come down from the Sun. Most end inside the ozone layer and warm it; only a little reaches the ground. A thinner layer lets more through. Refrigerators and aerosols gave out CFCs; the Montreal Protocol cut them and the layer is recovering. A climber near the top of a Himalayan peak measured ozone in 1934.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 410 : this.stepIndex === 1 ? 302 : 380; }

  async setup() {
    this._s = 'thick';
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-oz]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 1) return;
      if (b.dataset.oz === this._s) return;
      this._s = b.dataset.oz;
      if (this._s !== 'thick' && !this._found) { this._found = true; this.after(0.6, () => this.celebrate?.()); }
      this.clockReset?.(); this.play(RUN);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); this.sprites?.remove(); super.destroy(); }
  enter(step) { this._s = step === 1 ? 'thin' : 'thick'; this._found = false; this.play(RUN); }
  busy() { return false; }

  repaint() {
    super.repaint();
    this.sprites?.paint((ctx, c) => this._life(ctx, c));
  }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, GY = H - (p ? 92 : 84);
    const th = THICK[step === 1 ? this._s : 'thick'] * (step === 3 || (step === 2 && !p) ? 0.66 : step === 1 && !p ? 0.8 : 1);
    const bandY = step === 3 ? (p ? 54 : 58) : (step === 2 || step === 1) && !p ? 104 : (p ? 124 : 136);
    const sunAt = (step === 2 || step === 1) && !p ? { x: 52, y: 40, r: 26 } : { x: p ? 64 : 62, y: p ? 48 : 54, r: p ? 26 : 32 };
    return { W, H, p, step, GY, th, bandY, y0: bandY - th / 2, y1: bandY + th / 2, sun: sunAt, ts: p ? 20 : 24 };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, step, GY } = G;
    this.G = G;
    let s = `<defs><clipPath id="ozClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="ozGround" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${glossOf(Cast.LAND.grass, 82)}"/><stop offset="0.35" style="stop-color:${Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 60)}"/><stop offset="1" style="stop-color:${shade(Cast.LAND.soil, 80)}"/></linearGradient>`
      + `<linearGradient id="ozBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-series-5);stop-opacity:0"/><stop offset="0.3" style="stop-color:var(--sim-series-5);stop-opacity:0.55"/><stop offset="0.7" style="stop-color:var(--sim-series-5);stop-opacity:0.55"/><stop offset="1" style="stop-color:var(--sim-series-5);stop-opacity:0"/></linearGradient></defs>`
      + `<g clip-path="url(#ozClip)">`;
    s += sky({ W, horizon: GY + 10, id: 'oz' });
    if (step !== 3) s += sun(G.sun.x, G.sun.y, G.sun.r, { id: 'oz', W });
    if (step === 3) s += this._peak(G);
    else s += `<g style="opacity:${step === 2 ? 0.75 : 1}">${Cast.landscape({ kind: 'slope', x: -40, y: GY - (p ? 104 : 96), w: W + 80, h: p ? 140 : 128, id: 'ozh', seed: 4 }).svg}</g>`;
    s += this._ground(G);
    s += this._band(G);
    if (step === 1) s += this._cfc(G);
    if (step === 2) s += this._uses(G);
    s += '</g>';
    return { svg: s + this._tags(G), head: step === 1 ? this._chips() : '' };
  }

  _chips() {
    const b = (id, label) => `<button type="button" class="tap btn oz-chip" data-oz="${id}" aria-pressed="${this._s === id}">${label}</button>`;
    return `<div class="oz-row">${b('thick', 'Thick')}${b('thin', 'Thin')}${b('vthin', 'Very thin')}</div>`;
  }

  // the ozone band: a soft violet strip with three faint wavy lines, thicker or thinner
  _band(G) {
    const { W, y0, y1, step } = G, h = y1 - y0;
    let s = `<g data-narr="ozone" style="opacity:${step === 2 ? 0.55 : 1}"><rect x="0" y="${f(y0 - 8)}" width="${W}" height="${f(h + 16)}" style="fill:url(#ozBand)"/>`;
    s += `<rect x="0" y="${f(y0 + h * 0.2)}" width="${W}" height="${f(h * 0.6)}" style="fill:var(--sim-series-5);opacity:0.22"/>`;
    for (let k = 0; k < 3; k++) {
      const yy = y0 + h * (0.25 + k * 0.25), a = Math.max(2, h * 0.08);
      let d = `M0 ${f(yy)}`;
      for (let j = 1; j <= 10; j++) d += `Q${f((j - 0.5) * W / 10)} ${f(yy + (j % 2 ? -a : a))} ${f(j * W / 10)} ${f(yy)}`;
      s += `<path d="${d}" style="fill:none;stroke:${glossOf('var(--sim-series-5)', 45)};stroke-width:2;opacity:0.6"/>`;
    }
    return s + '</g>';
  }

  // the ground: a grassy terrace lit at the left, a few stones and grass clumps
  _ground(G) {
    const { W, H, GY } = G, L = Cast.LAND;
    const top = `M-4 ${GY + 6}Q${f(W * 0.3)} ${GY - 4} ${f(W * 0.6)} ${GY + 2}T${W + 4} ${GY}`;
    let s = `<g class="ec-land" data-narr="ground"><path d="${top}L${W + 4} ${H + 4}L-4 ${H + 4}Z" style="fill:url(#ozGround);stroke:${shade(L.grass, 60)};stroke-width:2.5"/>`;
    s += `<path d="${top}" style="fill:none;stroke:${glossOf(L.grass, 70)};stroke-width:9;stroke-linecap:round"/>`;
    for (let i = 0; i < 6; i++) {
      const x = W * (0.05 + hs(i, 11) * 0.9), y = GY + 30 + hs(i, 13) * (H - GY - 40), r = 3 + hs(i, 17) * 4;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.4)}" ry="${f(r)}" style="fill:${L.stone};stroke:${shade(L.stone, 60)};stroke-width:1.5"/>`;
    }
    for (let i = 0; i < 6; i++) s += Cast.grassClump(W * (0.04 + i * 0.18 + hs(i, 3) * 0.05), GY + 8 + hs(i, 4) * 4, 14 + hs(i, 6) * 8);
    return s + '</g>';
  }

  // b1: a refrigerator and an aerosol can at the ground, where CFCs came from
  _cfc(G) {
    const { p, GY } = G, k = p ? 0.8 : 0.82, x = p ? 44 : 54, gy = GY + 16, w = 56 * k, h = 100 * k, x0 = x - w / 2, y0 = gy - h, d = 12 * k;
    let s = Cast.shadow(x + 26 * k, gy, w * 2.4);
    s += `<path d="M${f(x0 + w)} ${f(gy)}L${f(x0 + w + d)} ${f(gy - d * 0.6)}L${f(x0 + w + d)} ${f(y0 - d * 0.6)}L${f(x0 + w)} ${f(y0)}Z" style="fill:${shade(BODY, 70)};stroke:${shade(BODY, 55)};stroke-width:2"/>`;
    s += `<path d="M${f(x0)} ${f(y0)}L${f(x0 + d)} ${f(y0 - d * 0.6)}H${f(x0 + w + d)}L${f(x0 + w)} ${f(y0)}Z" style="fill:${glossOf(BODY, 70)};stroke:${shade(BODY, 55)};stroke-width:2"/>`;
    s += `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" rx="${f(6 * k)}" style="fill:${BODY};stroke:${shade(BODY, 55)};stroke-width:2.5"/>`;
    s += `<rect x="${f(x0 + w * 0.74)}" y="${f(y0 + 3)}" width="${f(w * 0.22)}" height="${f(h - 6)}" rx="3" style="fill:${shade(BODY, 88)}"/>`;
    s += `<path d="M${f(x0 + 5)} ${f(y0 + 6)}V${f(gy - 6)}" style="stroke:${glossOf(BODY, 40)};stroke-width:3;stroke-linecap:round"/>`;
    s += `<path d="M${f(x0 + 2)} ${f(y0 + h * 0.36)}H${f(x0 + w - 2)}" style="stroke:${shade(BODY, 55)};stroke-width:2.5"/>`;
    s += `<rect x="${f(x0 + w * 0.12)}" y="${f(y0 + h * 0.14)}" width="${f(5 * k)}" height="${f(h * 0.14)}" rx="2" style="fill:${shade(BODY, 50)}"/>`;
    s += `<rect x="${f(x0 + w * 0.12)}" y="${f(y0 + h * 0.44)}" width="${f(5 * k)}" height="${f(h * 0.2)}" rx="2" style="fill:${shade(BODY, 50)}"/>`;
    // the aerosol can
    const cx = x + w * 0.5 + 34 * k, cw = 24 * k, ch = 52 * k, cy0 = gy - ch;
    s += `<rect x="${f(cx - cw / 2)}" y="${f(cy0)}" width="${f(cw)}" height="${f(ch)}" rx="${f(5 * k)}" style="fill:${CAN};stroke:${shade(CAN, 55)};stroke-width:2.2"/>`;
    s += `<rect x="${f(cx + cw * 0.12)}" y="${f(cy0 + 3)}" width="${f(cw * 0.3)}" height="${f(ch - 6)}" rx="3" style="fill:${shade(CAN, 82)}"/>`;
    s += `<path d="M${f(cx - cw * 0.26)} ${f(cy0 + 6)}V${f(gy - 6)}" style="stroke:${glossOf(CAN, 45)};stroke-width:3;stroke-linecap:round"/>`;
    s += `<rect x="${f(cx - cw / 2)}" y="${f(cy0 + ch * 0.3)}" width="${f(cw)}" height="${f(ch * 0.28)}" style="fill:${glossOf(BODY, 60)};opacity:0.85"/>`;
    s += `<path d="M${f(cx - cw / 2)} ${f(cy0 + 2)}Q${f(cx)} ${f(cy0 - 12 * k)} ${f(cx + cw / 2)} ${f(cy0 + 2)}Z" style="fill:${shade(BODY, 85)};stroke:${shade(BODY, 50)};stroke-width:2"/>`;
    s += `<rect x="${f(cx - 4 * k)}" y="${f(cy0 - 15 * k)}" width="${f(9 * k)}" height="${f(8 * k)}" rx="2" style="fill:${BODY};stroke:${shade(BODY, 50)};stroke-width:1.8"/>`;
    G.nozzle = [cx + 5 * k, cy0 - 12 * k];
    G.cfcTop = { x: (x0 + cx + cw / 2) / 2, y: y0 - d, right: cx + cw / 2 + 12, mid: gy - ch * 0.6 };
    return `<g class="ec-land" data-narr="cfc">${s}</g>`;
  }

  // b2: a water purifier (with its violet UV lamp lit) and a street lamp with a tube light
  _uses(G) {
    const { W, p, GY } = G, k = p ? 0.82 : 1;
    const px = p ? 300 : 445, gy = GY + 14, w = 50 * k, h = 76 * k, x0 = px - w / 2, y0 = gy - h;
    let s = Cast.shadow(px, gy, w * 1.6);
    // the water tank on top: a clear bottle with water, a lit side and a cap
    const tw0 = w * 0.74, th0 = h * 0.5, tx = px - tw0 / 2, ty0 = y0 - th0 + 4;
    s += `<rect x="${f(tx)}" y="${f(ty0)}" width="${f(tw0)}" height="${f(th0)}" rx="${f(10 * k)}" style="fill:${glossOf(COL.water, 55)};stroke:${shade(COL.water, 55)};stroke-width:2.2"/>`;
    s += `<rect x="${f(tx + 3)}" y="${f(ty0 + th0 * 0.3)}" width="${f(tw0 - 6)}" height="${f(th0 * 0.66)}" rx="${f(8 * k)}" style="fill:${COL.water};opacity:0.85"/>`;
    s += `<path d="M${f(tx + 7 * k)} ${f(ty0 + 8)}V${f(ty0 + th0 - 8)}" style="stroke:${glossOf(COL.water, 25)};stroke-width:3;stroke-linecap:round"/>`;
    s += `<rect x="${f(px - 9 * k)}" y="${f(ty0 - 8 * k)}" width="${f(18 * k)}" height="${f(10 * k)}" rx="3" style="fill:${shade(COL.water, 70)};stroke:${shade(COL.water, 50)};stroke-width:1.8"/>`;
    s += `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" rx="${f(8 * k)}" style="fill:${BODY};stroke:${shade(BODY, 55)};stroke-width:2.5"/>`;
    // a drop falling from the tap into the glass
    const dx = px + 10 * k, dy = y0 + h * 0.62 + 12 * k;
    s += `<path d="M${f(dx)} ${f(dy - 6 * k)}Q${f(dx + 4.5 * k)} ${f(dy)} ${f(dx)} ${f(dy + 3 * k)}Q${f(dx - 4.5 * k)} ${f(dy)} ${f(dx)} ${f(dy - 6 * k)}Z" style="fill:${COL.water};stroke:${shade(COL.water, 55)};stroke-width:1.4"/>`;
    s += `<rect x="${f(x0 + w * 0.72)}" y="${f(y0 + 3)}" width="${f(w * 0.24)}" height="${f(h - 6)}" rx="3" style="fill:${shade(BODY, 88)}"/>`;
    s += `<rect x="${f(x0 + w * 0.16)}" y="${f(y0 + h * 0.14)}" width="${f(w * 0.5)}" height="${f(h * 0.4)}" rx="4" style="fill:${COL.water};stroke:${shade(COL.water, 60)};stroke-width:2"/>`;
    s += `<rect x="${f(x0 + w * 0.2)}" y="${f(y0 + h * 0.18)}" width="${f(w * 0.12)}" height="${f(h * 0.3)}" rx="2" style="fill:${glossOf(COL.water, 40)}"/>`;
    s += `<circle cx="${f(x0 + w * 0.8)}" cy="${f(y0 + h * 0.2)}" r="${f(5 * k)}" style="fill:var(--sim-series-5);stroke:${shade('var(--sim-series-5)', 55)};stroke-width:1.5"/>`;
    s += `<path d="M${f(px - 2)} ${f(y0 + h * 0.62)}h${f(12 * k)}v${f(8 * k)}" style="fill:none;stroke:${shade(BODY, 45)};stroke-width:${f(5 * k)};stroke-linecap:round;stroke-linejoin:round"/>`;
    s += `<path d="M${f(px + 2 * k)} ${f(y0 + h * 0.8)}h${f(16 * k)}l${f(-2 * k)} ${f(14 * k)}h${f(-12 * k)}Z" style="fill:${glossOf(COL.water, 55)};stroke:${shade(COL.water, 55)};stroke-width:1.8"/>`;
    // the street lamp: post at the right edge, arm to the left, the tube under it
    const lx = W - (p ? 16 : 14), top = GY - 150, arm = p ? 64 : 74, ty = top + 14;
    let l = Cast.shadow(lx, gy, 30);
    l += `<rect x="${f(lx - 5)}" y="${f(top)}" width="10" height="${f(gy - top)}" rx="4" style="fill:${POST};stroke:${shade(POST, 55)};stroke-width:2"/>`;
    l += `<path d="M${f(lx - 3)} ${f(top + 6)}V${f(gy - 4)}" style="stroke:${glossOf(POST, 45)};stroke-width:2.5"/>`;
    l += `<path d="M${f(lx)} ${f(top + 4)}Q${f(lx - 10)} ${f(top - 8)} ${f(lx - arm)} ${f(top - 2)}" style="fill:none;stroke:${POST};stroke-width:7;stroke-linecap:round"/>`;
    l += `<ellipse cx="${f(lx - arm * 0.55)}" cy="${f(ty)}" rx="${f(arm * 0.62)}" ry="16" style="fill:${COL.sunLit};opacity:0.35"/>`;
    l += `<rect x="${f(lx - arm - 8)}" y="${f(ty - 7)}" width="${f(arm + 2)}" height="12" rx="6" style="fill:${glossOf('var(--sim-ice)', 40)};stroke:${shade(POST, 60)};stroke-width:2"/>`;
    l += `<rect x="${f(lx - arm - 10)}" y="${f(ty - 8)}" width="8" height="14" rx="2" style="fill:${POST}"/><rect x="${f(lx - 12)}" y="${f(ty - 8)}" width="8" height="14" rx="2" style="fill:${POST}"/>`;
    G.tube = { x: lx - arm - 8, y: ty };
    G.purifier = { x: px, y: gy };
    return `<g class="ec-land" data-narr="purifier">${s}</g><g class="ec-land" data-narr="lights">${l}</g>`;
  }

  // b3: a Himalayan peak, the climber near the top on the lit face
  _peak(G) {
    const { W, p, GY } = G, gy = GY + 40, tipY = p ? 130 : 112;
    const x = p ? 222 : 330, w = p ? 290 : 420, h = gy - tipY;
    let s = Cast.landscape({ kind: 'slope', x: -40, y: GY - (p ? 70 : 64), w: W + 80, h: p ? 104 : 96, id: 'ozh3', seed: 6 }).svg;
    s += `<g data-narr="peak">${Cast.everest(x, gy, w, h, { id: 'ozev', snow: 0.75 })}</g>`;
    const tip = [x + w * 0.04, gy - h], base = x - w * 0.38, u = 0.78;
    G.climber = { x: base + (tip[0] - base) * u, y: gy - h * u + 4, h: p ? 56 : 64 };
    return s;
  }

  _tags(G) {
    const { W, p, step, GY, y0, y1, ts } = G, t = [];
    const T = (x, y, text, al, o = {}) => {
      let sz = o.size ?? ts;
      while (tw(text, sz) > W - 12 && sz > 17) sz -= 1;
      o = { ...o, size: sz };
      const w = tw(text, sz), X = al === 'left' ? x : al === 'right' ? x - w : x - w / 2;
      const cx = Math.max(6, Math.min(W - 6 - w, X));
      return tag(cx, y, text, { size: o.size ?? ts, align: 'left', w: w - 22, ...o });
    };
    const T2 = (x, y, lines, al, o = {}) => {
      const sz = o.size ?? ts, w = Math.max(...lines.map((l) => tw(l, sz))), X = al === 'right' ? x - w : al === 'mid' ? x - w / 2 : x;
      return tag2(Math.max(6, Math.min(W - 6 - w, X)), y, lines, { ...o, size: sz });
    };
    // every tag sits in the air beside its thing: never on the ground line, a ray end, a figure or another tag
    if (step === 0) {
      t.push(T(W - 12, y1 + 26, 'ozone layer', 'right', { narr: 'ozone', tone: 'var(--sim-series-5)' }));
      t.push(T2(W - 12, GY - (p ? 40 : 44), ['a little UV', 'reaches the ground'], 'right', { narr: 'uv' }));
    } else if (step === 1) {
      const hole = this._s === 'vthin';
      t.push(T(W - 12, y1 + 24, hole ? 'ozone hole' : 'ozone layer', 'right', { narr: hole ? 'hole' : 'ozone', tone: 'var(--sim-series-5)' }));
      if (G.cfcTop) t.push(p ? T(6, G.cfcTop.y - 26, 'CFCs', 'left', { narr: 'cfc' }) : T(G.cfcTop.right, G.cfcTop.mid, 'CFCs', 'left', { narr: 'cfc' }));
      t.push(T2(W - 8, p ? 31 : 40, ['&#10003; Montreal Protocol', 'recovering'], 'right', { tone: 'var(--sim-good)', size: p ? 18 : 24 }));
    } else if (step === 2) {
      const sz = p ? 18 : ts;
      t.push(T(p ? 110 : 188, p ? 210 : GY - 110, 'eyes and skin', 'left', { narr: 'skin', size: sz }));
      if (G.tube) t.push(p ? T2(352, G.tube.y - 34, ['fluorescent', 'lights'], 'right', { narr: 'lights', size: sz }) : T(W - 12, G.tube.y - 36, 'fluorescent lights', 'right', { narr: 'lights' }));
      if (G.purifier) t.push(T2(G.purifier.x - (p ? 22 : 40), GY - (p ? 30 : 38), ['germs in', 'water purifiers'], 'right', { narr: 'purifier', size: sz }));
    } else if (G.climber) {
      t.push(T2(W - 10, p ? 84 : 80, ['ozone lower', 'than expected'], 'right', { narr: 'ozone', tone: 'var(--sim-series-5)' }));
      const c = G.climber;
      t.push(p ? T2(c.x - 26, c.y + 6, ['18,000 feet', '1934'], 'right', { narr: 'climb' }) : T(c.x - 30, c.y - c.h * 0.2, '18,000 feet, 1934', 'right', { narr: 'climb' }));
    }
    return t.join('');
  }

  // people on the sprite layer: one fixed pose per beat
  _life(ctx, c) {
    const G = this.G;
    if (!G) return;
    if (G.step === 2) {
      const h = G.p ? 120 : 150, at = { x: G.p ? 56 : 112, y: G.GY + (G.p ? 16 : 22) };
      const sk = Cast.person(ctx, c, at, 'walker', { h, facing: 1, phase: 0.25 });
      const hd = sk?.anchors?.head;
      if (hd) { this._capOn(ctx, c, hd); this._shades(ctx, c, hd); }
    } else if (G.step === 3 && G.climber) {
      const C = G.climber;
      Cast.person(ctx, c, { x: C.x, y: C.y }, 'climber', { h: C.h, facing: 1 });
    }
  }
  _capOn(ctx, c, head) {
    const { x, y, r } = head;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.5, r * 1.04, r * 0.66, 0, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = c.s1; ctx.fill(); ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = c.label; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + r * 0.9, y - r * 0.46, r * 0.75, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  _shades(ctx, c, head) {
    const { x, y, r } = head;
    ctx.save();
    ctx.fillStyle = c.label; ctx.strokeStyle = c.label; ctx.lineWidth = Math.max(1.5, r * 0.1);
    for (const dx of [-0.05, 0.55]) { ctx.beginPath(); ctx.ellipse(x + r * dx, y - r * 0.02, r * 0.26, r * 0.19, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(x + r * 0.2, y - r * 0.06); ctx.lineTo(x + r * 0.3, y - r * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - r * 0.04); ctx.lineTo(x - r * 0.85, y - r * 0.12); ctx.stroke();
    ctx.restore();
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const { W, p, step, GY, y0, y1, bandY, sun: S } = G, n = p ? 5 : 6;
    const sh = step === 1 ? this._s : 'thick', pass = Math.min(n, PASS[sh] - (p && sh === 'vthin' ? 1 : 0)) / n;
    const band = { y0: y0 - 4, y1: y1 + 4 };
    if (step === 3) {
      uvRays(L, 'uv3', [W * 0.16, 16], [W * 0.5, GY - 120], { n: 4, W, w: p ? 44 : 56, pass: 0, stopY: bandY, band, narr: { rays: 'uv', pass: 'uv', band: 'ozone' } });
      return;
    }
    const from = [S.x + S.r * 0.75, S.y + S.r * 0.75];
    const to = step === 2 ? [p ? 44 : 96, GY - (p ? 76 : 92)] : step === 0 ? [W * (p ? 0.3 : 0.36), GY + 16] : [W * (p ? 0.68 : 0.56), GY + 16];
    uvRays(L, `uv-${sh}`, from, to, { n, W, w: step === 2 ? 60 : p && step === 1 ? 60 : p || step < 2 ? 100 : 150, pass, stopY: bandY, band, speed: 90, narr: { rays: 'uv', pass: step === 1 ? 'hole' : 'uv', band: 'ozone' } });
    if (step === 1 && G.nozzle) puffs(L, 'spray', G.nozzle[0], G.nozzle[1], { dir: [0.45, -1], d: p ? 46 : 60, s: p ? 0.42 : 0.5, period: 2, narr: 'cfc' });
  }
}
