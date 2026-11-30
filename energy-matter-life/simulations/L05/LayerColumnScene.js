// LayerColumnScene - the air and its layers, after Fig 13.7 (blk-l05-s03, 4 beats). Rebuilt on the cast (EmlFlow
// layerColumn, globe, tag, pill). b0: what air is made of: a block of 100 dots (78 nitrogen, 21 oxygen, 1 other)
// taken from the air round a small Earth, gravity arrows holding the air down. b1: the troposphere lit (aircraft,
// cloud, Everest inside it) + an inset globe whose air layer is tallest above the equator. b2: the stratosphere and
// its ozone band (data-narr ozone). b3: the three upper layers, the 100 km line and a meteor streak. The column is
// not to scale and says so once.
import { SvgScene, fill, stroke, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, keep, tag, pill, pillW, layerColumn, loadGlobe, globe, cloud } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((idx) => [{ idx, dwellMs: null }]);
const f = (v) => (Math.round(v * 10) / 10).toString();
const N2 = 'var(--sim-series-3)', O2 = 'var(--sim-oxygen)', OTHER = 'var(--sim-co2)';
const DIM = [[], ['stratosphere', 'upper', 'space', 'ozone'], ['troposphere', 'upper', 'space'], ['troposphere', 'stratosphere', 'ozone']];
// A chunky arrow pointing right from (0, 0), length L.
const arrow = (L, s, col) => `<path d="M0 ${-6 * s}H${L - 14 * s}V${-13 * s}L${L} 0L${L - 14 * s} ${13 * s}V${6 * s}H0Z" ${fill(col, `stroke:${shade(col, 60)};stroke-width:2.5;stroke-linejoin:round`)}/>`;
const km = (x, y, text, size) => `<text x="${f(x)}" y="${f(y + size * 0.34)}" text-anchor="end" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${text}</text>`;

export class LayerColumnScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 468;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 544;
  static CONTROLS = [];
  static ARIA_LABEL = 'The air around the Earth, held by gravity: 78 parts in 100 are nitrogen, 21 oxygen and 1 other gases. Then the atmosphere as a tall column, not to scale. Bottom to top: troposphere to 12 km, with clouds, an aircraft and Mount Everest, tallest above the equator; stratosphere from 12 to 50 km, with the ozone layer; mesosphere, thermosphere and exosphere; outer space from about 100 km.';

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 520 : 444; }
  async setup() { this.geo = await loadGlobe(); await super.setup(); }
  enter() { this.play(RUN); }
  busy() { return false; }

  // ------------------------------------------------------------ geometry
  _geo(st) {
    const P = st.portrait, W = st.W, H = st.H;
    if (this.stepIndex === 0) {
      return P ? { g: { cx: Math.round(W * 0.3), cy: 106, r: 60 }, b: { x: 24, y: 246, d: 18 }, tx: 216, size: 16, ox: 12 }
        : { g: { cx: 96, cy: 292, r: 72 }, b: { x: 196, y: 92, d: 19 }, tx: 402, size: 20, ox: 188 };
    }
    const C = P ? { x: 60, y: 10, w: 156, h: H - 20 } : { x: 88, y: 12, w: 240, h: H - 24 };
    return { C, nx: C.x + C.w + (P ? 8 : 12), size: P ? 16 : 23, ks: P ? 15 : 21, W, H, P };
  }

  paint(st) {
    const W = st.W, H = st.H, P = st.portrait, s = this.stepIndex, G = this._geo(st);
    this.G = G;
    let svg = `<defs><clipPath id="lcs-clip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#lcs-clip)">`
      + `<rect width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>`;
    svg += s === 0 ? this._air(W, H, P, G) : this._column(W, H, P, G, s);
    return { svg: svg + '</g>', over: '' };
  }

  // ------------------------------------------------------------ b0: what air is made of
  _air(W, H, P, G) {
    const { cx, cy, r } = G.g, sh = r * 0.26;
    let s = `<defs><radialGradient id="lcs-air" cx="0.5" cy="0.5" r="0.5"><stop offset="${f(r / (r + sh))}" style="stop-color:${COL.skyLow};stop-opacity:0.95"/><stop offset="1" style="stop-color:${COL.skyTop};stop-opacity:0.15"/></radialGradient></defs>`;
    s += `<g data-narr="atmosphere"><circle cx="${cx}" cy="${cy}" r="${f(r + sh)}" style="fill:url(#lcs-air)"/><circle cx="${cx}" cy="${cy}" r="${f(r + sh)}" ${stroke(COL.skyTop, 2, 'opacity:0.5;stroke-dasharray:4 6')}/></g>`;
    s += globe(this.geo, { cx, cy, r, lon: 78, lat: 12, id: 'lcs-g' }).svg;
    // the sample of air, taken from the shell, and the block of 100 dots it stands for
    const sa = P ? 0.95 : -0.7, sx = cx + (r + sh * 0.55) * Math.cos(sa), sy = cy + (r + sh * 0.55) * Math.sin(sa), B = G.b, bw = B.d * 10;
    s += `<g data-narr="gases"><rect x="${f(sx - 9)}" y="${f(sy - 9)}" width="18" height="18" rx="4" ${fill('none', `stroke:${COL.rim};stroke-width:3`)}/>`
      + `<path d="M${f(sx + 9)} ${f(sy - 9)}L${f(B.x - 6)} ${f(B.y - 6)}M${f(sx + 9)} ${f(sy + 9)}L${f(B.x - 6)} ${f(B.y + bw + 6)}" ${stroke(COL.rim, 2, 'stroke-dasharray:6 6;opacity:0.55')}/>`
      + `<rect x="${f(B.x - 8)}" y="${f(B.y - 8 + 4)}" width="${f(bw + 16)}" height="${f(bw + 16)}" rx="14" ${fill(shade(COL.rim, 70), 'opacity:0.45')}/>`
      + `<rect x="${f(B.x - 8)}" y="${f(B.y - 8)}" width="${f(bw + 16)}" height="${f(bw + 16)}" rx="14" ${fill(glossOf(COL.skyLow, 55), `stroke:${COL.rim};stroke-width:3`)}/>`;
    const ty = (row) => B.y + B.d * (row + 0.5), tx = G.tx, z = G.size;
    s += tag(B.x + bw / 2, B.y - 8 - z * 1.0, 'In 100 bits of air', { size: z });
    s += tag(tx, ty(3.5), 'nitrogen 78', { size: z, align: 'left', tone: N2 })
      + `<path d="M${f(B.x + bw + 10)} ${f(ty(3.5))}H${f(tx - 2)}" ${stroke(N2, 3)}/>`
      + tag(tx, ty(8), 'oxygen 21', { size: z, align: 'left', tone: O2 })
      + `<path d="M${f(B.x + bw + 10)} ${f(ty(8))}H${f(tx - 2)}" ${stroke(O2, 3)}/>`;
    // the "others": one dot, named underneath with the gases the text lists
    const oy = B.y + bw + 8 + z * 1.5, pw = pillW('CO2', 26), hw = pillW('H2O', 26);
    let ox = G.ox;
    s += tag(ox, oy, 'others 1', { size: z, align: 'left', tone: OTHER });
    ox += z * 0.56 * 8 + 22 + 10;
    s += pill('CO2', ox + pw / 2, oy, { size: 26 }); ox += pw + 8;
    s += pill('H2O', ox + hw / 2, oy, { size: 26 }); ox += hw + 8;
    s += tag(ox, oy, 'argon', { size: z, align: 'left' });
    s += '</g>';
    s += `<g data-narr="gravity">${P ? tag(cx + r + sh + 8, cy - r * 0.5, 'gravity', { size: z, align: 'left', tone: 'var(--sim-series-2)' }) : tag(cx + r + sh + 12, H - 40, 'gravity holds the air', { size: z, align: 'left', tone: 'var(--sim-series-2)' })}</g>`;
    return s;
  }

  // ------------------------------------------------------------ b1-b3: the column
  _column(W, H, P, G, step) {
    // portrait: the column draws its things here instead, so the aircraft can be larger in the narrow column
    const C = layerColumn({ ...G.C, id: 'lcs', space: true, labels: false, dim: DIM[step], things: !P });
    this.C = C;
    let things = '';
    if (P) {
      const w = G.C.w, dimT = DIM[step].includes('troposphere') ? ' style="opacity:0.4"' : '', sa = (w * 0.46) / 240, sc = (w * 0.32) / 150;
      things = `<g data-narr="aircraft"${dimT}>${Cast.aircraft(C.aircraft.x + w * 0.04, C.aircraft.y, sa, { id: 'lcs-airP' })}</g>`
        + `<g${dimT}>${cloud(C.cloud.x - w * 0.12, C.cloud.y, sc)}</g>`
        + `<g data-narr="everest"${dimT}>${Cast.everest(C.everest.x, C.yAt(0) + 1, w * 0.38, C.yAt(0) - C.everest.y, { id: 'lcs-evP', snow: 0.8 })}</g>`;
    }
    const y0 = C.yAt(0), y12 = C.yAt(12), y50 = C.yAt(50), y100 = C.yAt(100), z = G.size, nx = G.nx, kx = G.C.x - 8;
    let s = C.svg + things;
    s += `<g data-narr="km">${km(kx, y0, '0 km', G.ks)}${km(kx, y12, '12 km', G.ks)}${km(kx, y50, '50 km', G.ks)}${step === 3 ? km(kx, y100, '100 km', G.ks) : ''}</g>`;
    const name = (y, text, narr, on, tone) => `<g data-narr="${narr}" style="opacity:${on ? 1 : 0.35}">${tag(nx, y, text, { size: z, align: 'left', tone })}</g>`;
    s += name((y12 + y0) / 2 + (P ? 30 : 0), 'Troposphere', 'troposphere', step === 1, step === 1 ? 'var(--sim-series-1)' : undefined);
    if (step >= 2) s += name(C.yAt(step === 3 ? 24 : 43), 'Stratosphere', 'stratosphere', step === 2);
    if (step === 2) s += name((C.ozoneY0 + C.ozoneY1) / 2 + 4, 'Ozone layer', 'ozone', true, 'var(--sim-series-5)');
    if (step === 3) {
      const mid = (y50 + y100) / 2, gap = z * 1.66, br = nx - 4;
      s += `<g data-narr="upper"><path d="M${f(G.C.x + G.C.w + 2)} ${f(y50 - 3)}H${f(br)}V${f(y100 + 3)}H${f(G.C.x + G.C.w + 2)}" ${stroke(COL.rim, 3)}/>`
        + tag(nx + 4, mid - gap, 'Exosphere', { size: z, align: 'left' }) + tag(nx + 4, mid, 'Thermosphere', { size: z, align: 'left' })
        + tag(nx + 4, mid + gap, 'Mesosphere', { size: z, align: 'left' }) + '</g>';
      s += `<g data-narr="space">${tag(nx, Math.min((G.C.y + y100) / 2, mid - gap * 2) - 2, 'Outer space', { size: z, align: 'left', tone: 'var(--sim-series-5)' })}</g>`;
    }
    if (step === 1) s += this._inset(W, H, P, G, y12);
    s += tag(W - 8, H - (P ? 18 : 20), 'not to scale', { size: P ? 16 : 19, align: 'right', alpha: 0.85 });
    return s;
  }

  // b1 inset: a small globe whose troposphere is taller above the equator than above the poles.
  _inset(W, H, P, G, y12) {
    const x0 = G.nx - 2, x1 = W - 6, y0 = 8, y1 = Math.min(y12 - 26, P ? 214 : 222), cx = (x0 + x1) / 2, r = P ? 36 : 46, cy = y0 + (P ? 48 : 52) + r;
    const he = P ? 20 : 24, hp = P ? 6 : 7;
    let ring = '';
    for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, th = hp + (he - hp) * Math.cos(a) ** 2; ring += `${i ? 'L' : 'M'}${f(cx + (r + th) * Math.cos(a))} ${f(cy + (r + th) * Math.sin(a))}`; }
    let s = `<g data-narr="troposphere"><rect x="${f(x0)}" y="${f(y0 + 4)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}" rx="14" ${fill(shade(COL.rim, 70), 'opacity:0.4')}/>`
      + `<rect x="${f(x0)}" y="${f(y0)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}" rx="14" ${fill('var(--sim-bg-surface)', `stroke:${COL.rim};stroke-width:3`)}/>`;
    s += `<path d="${ring}Z" ${fill('color-mix(in oklab, var(--sim-series-1) 38%, var(--sim-bg-surface))', `stroke:var(--sim-series-1);stroke-width:3`)}/>`;
    s += globe(this.geo, { cx, cy, r, lon: 78, lat: 0, id: 'lcs-i' }).svg;
    const z = P ? 14 : 20;   // 14 design px = 13 px on a 390 phone: keeps the tags inside the narrower inset
    s += tag(cx, y0 + 6 + z * 0.85, P ? 'poles: low' : 'poles: lowest', { size: z });
    s += tag(cx, cy + r + he + z * 0.5 + (P ? 12 : 6), P ? 'equator: tall' : 'equator: tallest', { size: z, tone: 'var(--sim-series-1)' });
    return s + '</g>';
  }

  // ------------------------------------------------------------ motion
  animate(st, t) {
    const L = this.live, s = this.stepIndex, G = this._geo(st);
    if (s > 0 && !this.C) return;
    keep(L, { run: RUN });
    if (s === 0) {
      // the dots arrive row by row, then jiggle in place (air is always moving)
      const B = G.b, gp = L.shape('dots', 'g');
      L.attrs(gp, { 'data-narr': 'gases' });
      for (let i = 0; i < 100; i++) {
        const row = Math.floor(i / 10), col = i % 10, a = Math.max(0, Math.min(1, (t - row * 0.07) / 0.45));
        const jx = 1.6 * Math.sin(t * 2.3 + i * 1.7), jy = 1.6 * Math.cos(t * 1.9 + i * 2.9);
        const c = i < 78 ? N2 : i < 99 ? O2 : OTHER;
        L.attrs(L.shape(`d${i}`, 'circle', { parent: gp }), { cx: f(B.x + B.d * (col + 0.5) + jx), cy: f(B.y + B.d * (row + 0.5) + jy), r: f(B.d * 0.36 * a),
          style: `fill:${c};stroke:${shade(c, 60)};stroke-width:1.5` });
      }
      // gravity: arrows moving in towards the ground from the edge of the air
      const { cx, cy, r } = G.g, gg = L.shape('grav', 'g');
      L.attrs(gg, { 'data-narr': 'gravity' });
      [-Math.PI / 2, Math.PI * 0.82, Math.PI * 0.18].forEach((a, j) => {
        const ph = ((t * 0.7 + j * 0.33) % 1), d0 = r + r * 0.62 - ph * r * 0.3, x = cx + d0 * Math.cos(a), y = cy + d0 * Math.sin(a);
        L.attrs(L.shape(`ga${j}`, 'g', { parent: gg, html: arrow(r * 0.3, 0.75, 'var(--sim-series-2)') }),
          { transform: `translate(${f(x)} ${f(y)}) rotate(${f(a * 180 / Math.PI + 180)})`, style: `opacity:${f(Math.sin(Math.PI * ph) ** 0.6)}` });
      });
    } else if (s === 2 && this.C) {
      // a soft light sweeping along the ozone band
      const C = this.C, b = C.box, u = ((t * 0.22) % 1), x = b.x + 48 + (b.w - 96) * u;
      L.attrs(L.shape('oz', 'ellipse'), { cx: f(x), cy: f((C.ozoneY0 + C.ozoneY1) / 2), rx: 46, ry: f((C.ozoneY1 - C.ozoneY0) * 0.42),
        style: `fill:${glossOf('var(--sim-series-5)', 40)};opacity:0.55`, 'data-narr': 'ozone' });
    } else if (s === 3 && this.C) {
      // a meteor: a thin streak (bright head, fading tail) coming in at a slant from space, burning up below 100 km
      const C = this.C, b = C.box, ph = (t % 2.8) / 2.8, k = Math.min(1, ph / 0.6);
      const ax = b.x + b.w * 0.94, ay = b.y + 4, bx = b.x + b.w * 0.3, by = C.yAt(74);
      const hx = ax + (bx - ax) * k, hy = ay + (by - ay) * k, dx = ax - bx, dy = ay - by, dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl;
      const tl = Math.min(dl * 0.5, 30 + dl * 0.45 * k), burn = C.yAt(100) < hy ? Math.min(1, (hy - C.yAt(100)) / (by - C.yAt(100))) : 0;
      const op = ph < 0.6 ? 1 : Math.max(0, 1 - (ph - 0.6) / 0.18);
      const g = L.shape('met', 'g');
      L.attrs(g, { 'data-narr': 'upper', style: `opacity:${f(op)}` });
      for (let i = 0; i < 8; i++) {
        const u0 = i / 8, u1 = (i + 1) / 8;
        L.attrs(L.shape(`mt${i}`, 'path', { parent: g }), { d: `M${f(hx + ux * tl * u0)} ${f(hy + uy * tl * u0)}L${f(hx + ux * tl * u1)} ${f(hy + uy * tl * u1)}`,
          style: `fill:none;stroke:${i < 2 ? COL.sunLit : COL.heat};stroke-width:${f(4.2 - u0 * 3.4)};stroke-linecap:round;opacity:${f((1 - u0) * 0.95)}` });
      }
      L.attrs(L.shape('mg', 'circle', { parent: g }), { cx: f(hx), cy: f(hy), r: f(6 + 5 * burn), style: `fill:${COL.heat};opacity:${f(0.25 + 0.3 * burn)}` });
      L.attrs(L.shape('mh', 'circle', { parent: g }), { cx: f(hx), cy: f(hy), r: f(3.2), style: `fill:${COL.sunLit}` });
    }
  }
}
