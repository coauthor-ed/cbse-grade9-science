// HeatIslandScene - blk-l03-s06 (4 beats). One side view: fields, then a city (EmlCast city), then a forest, on one
// ground band. A warm-air line above the land shows how warm the air is: low (cool) over fields and forest, highest
// over the city. Beat 0: heat rising from the city (moving) up to the high part of the line. Beat 1: the city's
// materials give out heat: roofs and the road (heatOut, moving). Beat 2: fields and forest: tree shade on the ground,
// transpiration wisps rising from the leaves (moving), the line low there. Beat 3: air-conditioner boxes on the
// buildings blow warm air out (moving) and the city part of the line rises a little more (it rises as the beat opens).
// Evening light (dusk sky, low Sun, lit windows). Portrait keeps a strip of fields, the city large, and the forest edge.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, heatOut, riseUp, airArrow, keep, grow, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }], [{ idx: 3, dwellMs: null }]];
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const warmMix = (k) => `color-mix(in oklab, ${COL.warm} ${Math.round(k * 100)}%, ${COL.cool})`;

export class HeatIslandScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A side view of fields, a city and a forest. A line above the land shows how warm the air is: low over the fields and the forest, highest over the city, where heat rises from roofs, walls and roads.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 444;

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 520 : 420; }
  enter() { this.play(16); }
  busy() { return false; }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, GY = H - (p ? 84 : 72);
    const fx1 = p ? W * 0.2 : W * 0.25, cx0 = fx1 + 6, cx1 = p ? W * 0.78 : W * 0.735, kx0 = cx1 + 8;
    const bodies = this._blocks(cx0, cx1, GY, p ? 290 : 225, p ? 4 : 5);
    const top = Math.min(...bodies.map((b) => b.y));
    return { W, H, p, GY, fx1, cx0, cx1, kx0, bodies, top, yLow: GY - (p ? 196 : 150), yPk: top - 34, rise: 26 };
  }

  // the blocks: the cast city blocks (lit face, shade side, parapet, tank, balconies, shutters, a few lit windows)
  _blocks(x0, x1, gy, maxH, n) { return Cast.cityBlocks(x0, x1, gy, maxH, n); }
  _block(q, gy) { return Cast.cityBlock(q, gy); }

  // evening sky over the kit sky (keeps its glow gradient for the Sun), a few early stars
  _dusk(W, gy) {
    const top = `color-mix(in oklab, ${COL.night} 42%, var(--sim-set-sky-top))`, mid = 'color-mix(in oklab, var(--sim-sky-dusk) 40%, var(--sim-set-sky-top))', low = 'color-mix(in oklab, var(--sim-sky-dusk) 78%, var(--sim-set-sky-low))';
    let st = ''; for (let i = 0; i < 9; i++) st += `<circle cx="${f(W * hs(i, 8))}" cy="${f(gy * 0.32 * hs(i, 9) + 8)}" r="${f(1.2 + hs(i, 3))}" style="fill:${COL.sunLit};opacity:0.75"/>`;
    return `<defs><linearGradient id="hiDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${top}"/><stop offset="0.6" style="stop-color:${mid}"/><stop offset="1" style="stop-color:${low}"/></linearGradient></defs>`
      + `<g data-narr="sky"><rect width="${W}" height="${gy}" style="fill:url(#hiDusk)"/>${st}</g>`;
  }

  // how warm the air is over x, 0..1: 1 over the city, falling off beyond its edges
  _warm(G, x) {
    const d = x < G.cx0 ? G.cx0 - x : x > G.cx1 ? x - G.cx1 : 0;
    return Math.exp(-((d / 70) ** 2));
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, GY } = G, b = this.stepIndex;
    this.G = G;
    const lit = (part) => ({ 0: ['city', 'fields', 'forest'], 1: ['city'], 2: ['fields', 'forest'], 3: ['city'] }[b] ?? ['city', 'fields', 'forest']).includes(part);
    const op = (part) => (lit(part) ? 1 : 0.32);
    const L = Cast.LAND;
    let svg = `<defs><clipPath id="hiClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#hiClip)">`
      + sky({ W, horizon: GY, id: 'his', stars: false }) + this._dusk(W, GY)
      + sun(p ? W * 0.12 : G.fx1 * 0.72, GY - 12, p ? 22 : 26, { id: 'his', W }); // setting: half under the ground line
    // ground band: grass under fields and forest, the road under the city, soil below with a darker foot
    svg += `<rect x="0" y="${GY}" width="${W}" height="${H - GY}" style="fill:${L.soil}"/><rect x="0" y="${f(GY + (H - GY) * 0.55)}" width="${W}" height="${f((H - GY) * 0.45)}" style="fill:${L.clay};opacity:0.55"/>`
      + `<rect x="0" y="${GY - 2}" width="${W}" height="12" rx="4" style="fill:${L.grass};stroke:${Cast.mixc(L.grass, L.dark, 70)};stroke-width:2"/>`;
    svg += `<g data-narr="fields" style="opacity:${op('fields')}">${Cast.wheatField(0, GY + 4, G.fx1, p ? 60 : 70)}${p ? '' : Cast.tree(G.fx1 * 0.3, GY + 2, 70, { kind: 'broadleaf', seed: 4 })}</g>`;
    // forest edge; on beat 2 its shade lies on the grass under the trees
    const kw = W - G.kx0;
    svg += `<g data-narr="forest" style="opacity:${op('forest')}">`
      + (b === 2 ? `<ellipse cx="${f(G.kx0 + kw / 2)}" cy="${GY + 6}" rx="${f(kw * 0.55)}" ry="9" style="fill:${L.dark};opacity:0.45"/>` : '')
      + Cast.forest(G.kx0, GY + 4, kw + 10, p ? 170 : 130, { seed: 6 }) + '</g>';
    const cw = G.cx1 - G.cx0;
    svg += `<g data-narr="city" class="ec-land" style="opacity:${op('city')}">` + G.bodies.map((q) => this._block(q, GY)).join('')
      + Cast.road(G.cx0 - 4, GY, cw + 10, 30)
      + Cast.tree(G.cx0 + cw * 0.27, GY + 2, 46, { kind: 'broadleaf', seed: 3 }) + Cast.tree(G.cx0 + cw * 0.71, GY + 2, 42, { kind: 'broadleaf', seed: 5 })
      + Cast.car(G.cx0 + cw * 0.18, GY + 26, 0.34) + Cast.car(G.cx0 + cw * 0.62, GY + 26, 0.34, { col: Cast.T('series-4', 90) });
    if (b === 3) svg += this._acs(G).map((a) => Cast.acUnit(a.x, a.y, a.s)).join('');
    svg += '</g></g>';
    return { svg, over: this._tags(G, b) };
  }

  // two or three AC boxes on the right walls of the taller blocks
  _acs(G) {
    const s = G.p ? 0.4 : 0.44;
    return [...G.bodies].sort((a, c) => a.y - c.y).slice(0, G.p ? 2 : 3)
      .map((q) => ({ x: q.x + q.w - 96 * s * 0.4, y: q.y + q.h * 0.42, s, w: 96 * s, h: 66 * s }));
  }

  _tags(G, b) {
    const { W, p, GY } = G, gt = GY + (p ? 56 : 52), t = [];
    // a centred tag kept inside the frame (26 px Nunito: about 14.5 px a letter plus padding)
    const tag = (x, y, text, side, o) => { const h = (text.length * 14.5 + 30) / 2; return Cast.tagBeside(Math.max(h + 8, Math.min(W - h - 8, x)), y, text, side, o); };
    const cityX = (G.cx0 + G.cx1) / 2, kX = G.kx0 + (W - G.kx0) / 2;
    const pk = this._lineY(G, cityX, b === 3 ? 1 : 0);
    if (b === 0) {
      t.push(tag(G.fx1 / 2, gt, 'Fields', 'below', { gap: -18 }));
      t.push(tag(cityX, gt, 'City', 'below', { gap: -18 }), tag(Math.min(kX, W - 56), gt, 'Forest', 'below', { gap: -18 }));
      t.push(tag(cityX, pk - 8, 'Warmest air', 'above'));
    } else if (b === 1) {
      const b0 = G.bodies[0];
      t.push(tag(cityX, gt, 'Asphalt road', 'below', { gap: -18 }));
      t.push(tag(cityX, pk - 8, 'Concrete, brick, steel', 'above'));
      // beside the first block, under the air line and clear of the heat lines
      if (b0 && !p) t.push(Cast.tagBeside(b0.x - 6, b0.y + 40, 'Roofs', 'left', { gap: 0 }));
    } else if (b === 2) {
      // portrait: the air line runs over the narrow forest, so the transpiration tag sits under the field's wisps
      if (p) t.push(Cast.tagBeside(8, gt, 'Transpiration', 'right', { gap: 0 }));
      else t.push(tag(G.fx1 / 2, gt, 'Fields', 'below', { gap: -18 }));
      t.push(tag(Math.min(kX, W - 70), gt, 'Shade', 'below', { gap: -18 }));
      if (!p) t.push(tag(W - 100, G.yLow - 48, 'Transpiration', 'above'));
    } else {
      t.push(tag(cityX, gt, 'Air conditioners', 'below', { gap: -18 }));
      t.push(tag(cityX, pk - 8, 'Warmer still', 'above'));
    }
    return t.join('');
  }

  _lineY(G, x, u) {
    const k = this._warm(G, x), pk = G.yPk - G.rise * u;
    return G.yLow - (G.yLow - pk) * k;
  }

  animate() {
    const G = this.G, L = this.live, b = this.stepIndex;
    if (!G || !L) return;
    keep(L, { run: 16 });
    const t = L.t, u = b === 3 ? grow(t, 0.4, 0.9) : 0;
    // the warm-air line, segments coloured cool to warm with height; a pale halo under it
    const n = Math.ceil(G.W / 12), pts = [];
    for (let i = 0; i <= n; i++) { const x = (i / n) * G.W; pts.push([x, this._lineY(G, x, u), this._warm(G, x)]); }
    const d = pts.map((q, i) => `${i ? 'L' : 'M'}${f(q[0])} ${f(q[1])}`).join('');
    const halo = L.shape('line:halo', 'path');
    L.attrs(halo, { d, style: 'fill:none;stroke:var(--sim-bg-surface);stroke-width:13;stroke-linecap:round;stroke-linejoin:round;opacity:0.75' });
    // three whole paths over each other (no beads): cool everywhere, mid where it warms, hot over the city
    const part = (k0) => { let q = '', on = false; for (const a of pts) { if (a[2] >= k0) { q += `${on ? 'L' : 'M'}${f(a[0])} ${f(a[1])}`; on = true; } else on = false; } return q; };
    [[0, 0.06, b === 2 ? 1 : 0.6], [0.25, 0.55, b === 2 ? 0.5 : 1], [0.7, 1, b === 2 ? 0.45 : 1]].forEach(([k0, mix, o], i) => {
      L.attrs(L.shape(`line:${i}`, 'path'), { d: part(k0), style: `fill:none;stroke:${warmMix(mix)};stroke-width:7;stroke-linecap:round;stroke-linejoin:round;opacity:${o}` });
    });
    // moving heat
    const tops = G.bodies.map((q) => ({ x: q.x, w: q.w + 10, y: q.y - 6 }));
    if (b === 0 || b === 1 || b === 3) for (const [i, q] of tops.entries()) {
      const h = Math.max(30, q.y - this._lineY(G, q.x + q.w / 2, u) - 6);
      heatOut(L, `roof${i}`, q.x + 4, q.y, q.w - 8, { h, strength: b === 1 ? 1 : 0.7, n: 2, narr: 'heat' });
    }
    if (b === 1) heatOut(L, 'road', G.cx0 + 10, G.GY + 12, G.cx1 - G.cx0 - 20, { h: 70, strength: 0.9, n: 5, narr: 'heat' });
    if (b === 2) {
      const kw = G.W - G.kx0;
      riseUp(L, 'forest', G.kx0 + kw / 2, G.GY - (G.p ? 150 : 118), { w: kw * 0.8, h: G.p ? 50 : 70, n: G.p ? 2 : 3, narr: 'vapour' });
      riseUp(L, 'fields', G.fx1 / 2, G.GY - (G.p ? 30 : 10), { w: G.fx1 * 0.7, h: G.p ? 60 : 70, n: 2, narr: 'vapour' });
    }
    if (b === 3) this._acs(G).forEach((a, i) => {
      const vx = a.x + a.w, vy = a.y + a.h * 0.5;
      airArrow(L, `ac${i}`, [[vx + 2, vy], [vx + 40, vy - 10], [vx + 70, vy - 40]], 'warm', { size: 0.55, gap: 60, speed: 40, narr: 'warm-air' });
    });
  }
}
