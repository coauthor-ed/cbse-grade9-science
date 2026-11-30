// TwoLayerOceanScene - blk-l07-s04. A slice of ocean from the equator to a pole, depth not to scale. Beat 0:
// warm water over the surface, cold dense water slowly back below. Beat 1: a parcel of water: More salt
// sinks it, Less salt brings it near the surface. Beat 2: what moves the sea, each named where it acts.
// Bridged to the cast (wave 3): EmlCast sea({ cut, toPole }) cut-away, equator left, pole right, depth not to scale.
//   step 0 warm red dashes move over the surface towards the pole; cold blue dashes creep back along the bottom
//          (slower); tags "warm, near the surface" / "cold, deeper"; equator / pole at the ends
//   step 1 chips More salt / Less salt (rest More salt): a cast saltPatch sinks (more salt, darker) or stays up
//          (less salt, lighter); its tag rides beside it
//   step 2 four causes at once: winds over the top, a ring bending (rotation), a dense plume sinking at the pole
//          side (temperature and salt), a coast turning the deep current up (continents)
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, sky, tag, current, airArrow, gyre, easeOut } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const SINK = 2.6;
const tw = (text, fs) => Math.max(...[].concat(text).map((s) => s.length)) * fs * 0.6 + 24;
const CSS = Cast.CAST_CSS + `
.tl-btn { position: absolute; transform: translate(-50%, -50%); min-height: 60px; min-width: 140px; padding: 4px 18px; white-space: nowrap; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); text-align: center;
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--tl-tone); border-radius: 18px;
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--tl-tone) 60%, black); }
.tl-btn[aria-pressed="true"] { background: color-mix(in oklab, var(--tl-tone) 26%, var(--sim-bg-surface)); }
.tl-btn:active { transform: translate(-50%, calc(-50% + 3px)); }
.tl-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class TwoLayerOceanScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 384;
  static PORTRAIT_HEIGHT = 428;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static ARIA_LABEL = 'A slice of ocean from the equator to a pole. Warm water moves over the surface towards the pole, and cold dense water moves slowly back at depth. Saltier water is denser and sinks; less salty water stays near the surface. Winds, the Earth\'s rotation, differences in temperature and salt, and continents move the sea.';
  static CONTROLS = [];
  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 404 : 360; }
  async setup() {
    this._salty = true;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-salt]');
      if (!b || !this.root.contains(b)) return;
      const next = b.dataset.salt === 'more';
      if (next === this._salty) return;
      this._salty = next; this.repaint(); this.play(RUN);
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  onBeatChange(beat, count) {
    this._salty = true;
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this._salty = true; this.play(RUN); }
  busy() { return false; }

  /** Layout in design px; the sea fills the stage (its surface at 22% of the height). */
  _g(st) {
    const W = st.W, H = st.H, P = st.portrait, step = this.stepIndex, fs = P ? 20 : 22;
    // the sea is drawn wider than the stage so its box rim falls off both sides: a slice of the planet, not a box
    const S = Cast.landscape({ kind: 'sea', cut: true, toPole: true, x: -10, y: 0, w: W + 20, h: H, id: 'tl', plume: step === 2 ? { x: W * (P ? 0.88 : 0.86) } : null });
    const sy = H * 0.22, deepY = H - Math.max(28, H * 0.09);
    return { W, H, P, fs, S, sy, deepY, pw: W * (P ? 0.5 : 0.4), ph: (H - sy) * 0.3, px: W * (P ? 0.31 : 0.3) };
  }

  /** Scene-local world parts: deep-water bands, the sea floor, the polar ice coast (right) and, on b2, a low
   *  continental shore with its shelf and slope (left). */
  _world(g, step) {
    const { W, H, sy } = g, R = Cast.LAND, P2 = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join('') + 'Z';
    let s = '';
    // depth bands: the cold water darkens downwards in soft layers
    for (let i = 0; i < 3; i++) {
      const y = sy + (H - sy) * (0.5 + i * 0.16);
      s += `<path d="M-6 ${r1(y)}Q${r1(W * 0.3)} ${r1(y - 8)} ${r1(W * 0.6)} ${r1(y + 2)}T${W + 6} ${r1(y - 2)}L${W + 6} ${H + 6}L-6 ${H + 6}Z" style="fill:${R.dark};opacity:${0.1 + i * 0.04}"/>`;
    }
    // sea floor: muddy sand with a lit top edge, stones, a darker rim
    const fl = []; for (let i = 0; i <= 12; i++) { const x = -6 + (W + 12) * i / 12; fl.push([x, H - 12 + Math.sin(i * 1.7) * 3 - (i % 3 === 0 ? 3 : 0)]); }
    const mud = Cast.mixc(R.sand, R.deep, 55);
    s += `<g class="ec-land"><path d="${P2([...fl, [W + 6, H + 6], [-6, H + 6]])}" style="fill:${mud};stroke:${shade(mud, 60)};stroke-width:2.5;stroke-linejoin:round"/>`
      + `<path d="${fl.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1] + 2)}`).join('')}" style="fill:none;stroke:${glossOf(mud, 55)};stroke-width:2;opacity:0.7"/>`;
    for (let i = 0; i < 7; i++) { const x = W * (0.08 + i * 0.13); s += `<ellipse cx="${r1(x)}" cy="${r1(H - 6)}" rx="${5 + (i % 3) * 2}" ry="3.5" style="fill:${shade(mud, 75)}"/>`; }
    s += '</g>';
    // polar coast (right): rock under the water, an ice sheet above it, lit snow top
    const ice = [[W * 0.9, sy + 2], [W * 0.925, sy - 15], [W * 0.96, sy - 22], [W + 6, sy - 25], [W + 6, sy + 10], [W * 0.92, sy + 12]];
    const rockP = [[W * 0.92, sy + 6], [W + 6, sy + 6], [W + 6, H + 6], [W * 0.99, H * 0.8], [W * 0.97, H * 0.55], [W * 0.945, sy + 40], [W * 0.92, sy + 14]];
    s += `<g class="ec-land" data-narr="pole-coast"><path d="${P2(ice)}" style="fill:${R.snow};stroke:${R.snowShade};stroke-width:2.5;stroke-linejoin:round"/>`
      + `<path d="${P2(rockP)}" style="fill:${mud};stroke:${shade(mud, 60)};stroke-width:2.5;stroke-linejoin:round"/>`
      + `<path d="${P2([[W * 0.965, sy + 10], [W + 6, sy + 10], [W + 6, H * 0.8], [W * 0.985, H * 0.55]])}" style="fill:${shade(mud, 75)};opacity:0.6"/>`
      + `<path d="M${r1(W * 0.92)} ${r1(sy + 15)}L${r1(W * 0.945)} ${r1(sy + 41)}L${r1(W * 0.97)} ${r1(H * 0.55)}" style="fill:none;stroke:${glossOf(mud, 55)};stroke-width:2.2;opacity:0.7"/>`
      + `<path d="M${r1(W * 0.925)} ${r1(sy - 13)}L${r1(W * 0.96)} ${r1(sy - 20)}L${W + 6} ${r1(sy - 23)}" style="fill:none;stroke:${glossOf(R.snow, 40)};stroke-width:3.5;stroke-linecap:round"/>`
      + `<path d="M${r1(W * 0.93)} ${r1(sy - 4)}L${r1(W * 0.99)} ${r1(sy - 8)}" style="fill:none;stroke:${R.snowShade};stroke-width:2;opacity:0.7"/></g>`;
    if (step === 2) {
      // low continental shore (left): beach, grassy land a little above the sea, a shelf, then the slope to the floor
      const top = sy - 14, land = [[-6, top], [W * 0.06, top - 3], [W * 0.11, top + 2], [W * 0.14, sy + 1], [W * 0.2, sy + 26], [W * 0.23, sy + 44], [W * 0.3, H - 12], [W * 0.3, H + 6], [-6, H + 6]];
      s += `<g class="ec-land" data-narr="continents"><path d="${P2(land)}" style="fill:${mud};stroke:${shade(mud, 60)};stroke-width:2.5;stroke-linejoin:round"/>`
        + `<path d="${P2([[W * 0.2, sy + 26], [W * 0.23, sy + 44], [W * 0.3, H - 12], [W * 0.3, H + 6], [W * 0.22, H + 6], [W * 0.17, sy + 64], [W * 0.15, sy + 30]])}" style="fill:${shade(mud, 75)};opacity:0.55"/>`
        + `<path d="M${r1(W * 0.14)} ${r1(sy + 3)}L${r1(W * 0.2)} ${r1(sy + 28)}L${r1(W * 0.23)} ${r1(sy + 46)}L${r1(W * 0.3)} ${r1(H - 10)}" style="fill:none;stroke:${glossOf(mud, 55)};stroke-width:2.2;opacity:0.7"/>`
        + `<path d="${P2([[-6, top + 6], [W * 0.11, top + 8], [W * 0.14, sy + 1], [W * 0.12, sy + 12], [-6, sy + 14]])}" style="fill:${R.rock};stroke:${R.rockShade};stroke-width:2"/>`
        + `<path d="${P2([[-6, top], [W * 0.06, top - 3], [W * 0.11, top + 2], [W * 0.14, sy + 1], [W * 0.12, sy + 6], [W * 0.09, top + 10], [-6, top + 9]])}" style="fill:${R.grass};stroke:${shade(R.grass, 70)};stroke-width:2"/>`
        + `<path d="M${r1(W * 0.1)} ${r1(top + 3)}L${r1(W * 0.14)} ${r1(sy + 1)}" style="fill:none;stroke:${R.sand};stroke-width:6;stroke-linecap:round"/>`;
      for (let i = 0; i < 5; i++) { const x = W * (0.02 + i * 0.045), y = sy + 40 + i * 9; s += `<ellipse cx="${r1(x)}" cy="${r1(y + (i % 2) * 30)}" rx="5" ry="3" style="fill:${shade(mud, 78)}"/>`; }
      s += '</g>';
    }
    return s;
  }

  paint(st) {
    const g = this._g(st), { W, H, P, fs, S, sy } = g, step = this.stepIndex;
    this.g = g;
    let s = sky({ W, horizon: sy + 6, id: 'tl' }) + S.svg + this._world(g, step), over = '';
    if (step === 0) {
      const we = tw('equator', fs), wp = tw('pole', fs), ty = P ? 22 : sy * 0.48;
      s += tag(8 + we / 2, ty, 'equator', { size: fs }) + tag(W - 8 - wp / 2, ty, 'pole', { size: fs });
      // the warm tag sits in the sky just above the warm layer it names (portrait: a second row)
      s += `<g data-narr="warm">${tag(W * (P ? 0.48 : 0.53), P ? sy - 24 : sy * 0.48, 'warm, near the surface', { size: fs, tone: COL.warm })}</g>`;
      s += `<g data-narr="cold">${tag(W * 0.5, g.deepY - (P ? 40 : 36), 'cold, deeper', { size: fs, tone: COL.cool })}</g>`;
    } else if (step === 1) {
      const by = sy * 0.5;
      for (const [k, txt, x] of [['more', 'More salt', 0.28], ['less', 'Less salt', 0.72]]) {
        const on = (k === 'more') === this._salty;
        over += `<button type="button" class="tap btn tl-btn" data-salt="${k}" aria-pressed="${on}" style="left:${r1(W * x)}px;top:${r1(by)}px;--tl-tone:${k === 'more' ? COL.cool : 'var(--sim-series-7)'}">${txt}</button>`;
      }
    } else {
      // the low shore (continents) is drawn by _world(); tags sit beside each cause, never on it
      const wc = tw('Continents', fs), R = this._ring(g), rt = ["Earth's", 'rotation'], wr = tw(rt, fs);
      s += `<g data-narr="continents">${tag(8 + wc / 2, sy * 0.42, 'Continents', { size: fs })}</g>`;
      s += `<g data-narr="winds">${tag(W * (P ? 0.84 : 0.76), sy * 0.5, 'Winds', { size: fs })}</g>`;
      // the ring track: a clear, thick ellipse the moving arrows bend round
      s += `<g data-narr="rotation"><ellipse cx="${r1(R.x)}" cy="${r1(R.y)}" rx="${r1(R.r)}" ry="${r1(R.r * R.q)}" style="fill:${COL.cool};fill-opacity:0.08;stroke:${COL.ink};stroke-width:4;stroke-dasharray:10 8;opacity:0.55"/>`
        + (P ? tag(R.x, R.y + R.r * R.q + 44, rt, { size: fs }) : tag(R.x + R.r + 30 + wr / 2, R.y, rt, { size: fs })) + '</g>';
      const tt = ['Temperature', 'and salt'];
      s += `<g data-narr="density">${tag(W * (P ? 0.58 : 0.6), g.deepY - (P ? 58 : 56), tt, { size: fs, tone: COL.cool })}</g>`;
    }
    return { svg: `<defs><clipPath id="tlclip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#tlclip)">${s}</g>`, over, floor: H };
  }

  /** b2 rotation ring: centre, radius, squash (bigger in landscape, kept clear of the coast current and plume). */
  _ring(g) { const { W, sy, P } = g; return { x: W * (P ? 0.52 : 0.43), y: sy + (P ? 72 : 80), r: W * (P ? 0.15 : 0.14), q: 0.55 }; }

  animate(st, t) {
    const L = this.live, g = this.g, step = this.stepIndex;
    if (!L || !g) return;
    const { W, H, P, S, sy, deepY } = g;
    if (step === 0) {
      const pts = []; for (let i = 0; i <= 8; i++) { const x = W * (0.05 + 0.84 * i / 8); pts.push([x, S.surfaceY(x) + 16]); }
      current(L, 'warm', pts, 'warm', { w: P ? 12 : 14, speed: 46, narr: 'warm' });
      current(L, 'cold', [[W * 0.93, deepY], [W * 0.5, deepY - 4], [W * 0.06, deepY]], 'cold', { w: P ? 11 : 13, speed: 20, narr: 'cold' });
    } else if (step === 1) {
      const sa = this._salty, x = g.px - g.pw / 2, y0 = sy + 14, y1 = deepY - g.ph + 8;
      const u = sa ? easeOut(t / SINK) : 0, bob = sa ? 0 : Math.sin(t * 1.8) * 3;
      const y = y0 + (y1 - y0) * u + bob;
      if (sa) {
        const tr = L.shape('trail', 'path');
        L.attrs(tr, { d: `M${r1(g.px)} ${r1(y0 + g.ph)}L${r1(g.px)} ${r1(y + 4)}`, 'data-narr': 'salt', style: `fill:none;stroke:${COL.cool};stroke-width:5;stroke-dasharray:3 11;stroke-linecap:round;opacity:0.85` });
      }
      // the block of water is the hero: a big rounded block, salt grains as dots; denser = darker, and it sinks
      const lite = sa ? '' : `<rect x="1.5" y="1.5" width="${r1(g.pw - 3)}" height="${r1(g.ph - 3)}" rx="7" style="fill:${Cast.LAND.water};opacity:0.6"/>`;
      const shine = `<path d="M10 ${r1(g.ph * 0.3)}L10 ${r1(g.ph - 12)}" style="fill:none;stroke:${glossOf(Cast.LAND.water, 40)};stroke-width:4;stroke-linecap:round;opacity:0.55"/>`;
      const p = L.shape(`patch-${sa ? 'm' : 'l'}`, 'g', { html: Cast.saltPatch(0, 0, g.pw, g.ph, { salt: sa ? 1 : 0.15, id: 'salt' }) + lite + shine });
      L.attrs(p, { transform: `translate(${r1(x)} ${r1(y)})`, 'data-narr': 'salt' });
      const txt = sa ? (P ? ['denser,', 'sinks'] : ['more salt:', 'denser, sinks']) : (P ? ['lighter,', 'stays up'] : ['less salt:', 'lighter, stays up']), wt = tw(txt, g.fs);
      const tg = L.shape(`tag-${sa ? 'm' : 'l'}`, 'g', { html: tag(0, 0, txt, { size: g.fs, tone: sa ? COL.cool : 'var(--sim-series-7)' }) });
      L.attrs(tg, { transform: `translate(${r1(g.px + g.pw / 2 + 14 + wt / 2)} ${r1(y + g.ph / 2)})`, 'data-narr': 'salt' });
      if (t < RUN) L.more();
    } else {
      const R = this._ring(g);
      airArrow(L, 'wind', [[W * (P ? 0.47 : 0.36), sy * 0.5], [W * (P ? 0.68 : 0.64), sy * 0.5]], 'cool', { size: P ? 0.7 : 0.8, gap: 80, speed: 50, narr: 'winds' });
      const sp = []; for (let i = 0; i <= 6; i++) { const x = W * (0.26 + 0.46 * i / 6); sp.push([x, S.surfaceY(x) + 12]); }
      current(L, 'drag', sp, 'warm', { w: 10, speed: 40, narr: 'winds', alpha: 0.9 });
      gyre(L, 'rot', [R.x, R.y], R.r, { squash: R.q, dir: 1, narr: 'rotation', size: P ? 1 : 1.15 });
      const px = W * (P ? 0.88 : 0.86);
      current(L, 'sink', [[px, sy + 12], [px - 3, sy + (H - sy) * 0.4], [px - 14, deepY - 30], [px - 50, deepY], [W * 0.56, deepY + 2]], 'cold', { w: 11, speed: 26, narr: 'density' });
      // the deep current meets the continental slope and is turned up it, onto the shelf
      const off = P ? 20 : 26, sl = (y) => W * 0.23 + (y - sy - 44) / (H - 12 - sy - 44) * W * 0.07 + off;
      current(L, 'coast', [[W * 0.52, deepY + 2], [W * 0.38, deepY - 2], [sl(H * 0.74), H * 0.74], [sl(sy + (H - sy) * 0.4), sy + (H - sy) * 0.4], [W * 0.21 + off * 0.8, sy + 40], [W * 0.24 + off, sy + 30]], 'cold', { w: 11, speed: 26, narr: 'continents' });
    }
  }
}
