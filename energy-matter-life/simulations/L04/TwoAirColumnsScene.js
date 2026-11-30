// TwoAirColumnsScene - blk-l04-s05 (3 beats), blk-l04-d01 (detour, 1 beat = step 0). No temperatures, no made-up
// numbers: thermometers show levels only. One Sun high on the left; its rays fall steeply and close together on the
// ground near the equator (left) and slant and spread on the ground near the poles (right). The rays cross the clear
// air without warming it; the ground warms first and then warms the air above it, from the bottom up.
//   step 0 rays, the ground warms, warmth creeps up the left column (detour lands here)
//   step 1 the warm column expands: its top edge rises above the cold one; a thermometer beside each column
//   step 2 warm air flows high towards the pole side, cool air back low; in the sea warm and cold currents
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, sky, sun, tag, sunBand, heatOut, warmFront, airArrow, current } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const fillS = (c, more = '') => `style="fill:${c};${more}"`;

export class TwoAirColumnsScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_HEIGHT = 416;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, 2: MAP.slice(0, 2), 1: [one(0)] };
  static ARIA_LABEL = 'Sunlight falls steeply and close together near the equator and slants and spreads near the poles. The rays pass through clear air; the ground warms first and warms the air above it. The warm column of air expands and stands taller. Winds and ocean currents carry heat from the warm region towards the cold one.';
  static CONTROLS = [];

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 392 : 400; }
  enter() { this.play(RUN); }
  busy() { return false; }

  _lay(st) {
    const W = st.W, H = st.H, P = st.portrait;
    const g = P ? { gy: 262, sea: 338, L: { x: 44, w: 110 }, Rc: { x: 198, w: 108 }, top: 138, grow: 44, sun: [70, 44, 28], fs: 22, th: [176, 327], thH: 88, tree: [22, 46] }
      : { gy: 270, sea: 334, L: { x: 82, w: 170 }, Rc: { x: 330, w: 170 }, top: 150, grow: 52, sun: [130, 48, 32], fs: 22, th: [291, 532], thH: 112, tree: [42, 62] };
    // the right thermometer never leaves the stage
    g.th[1] = Math.min(g.th[1], W - 22);
    return { ...g, W, H, P };
  }

  paint(st) {
    const g = this._lay(st), { W, H, P, gy, sea, L, Rc, fs } = g, step = this.stepIndex;
    this._g = g;
    let s = sky({ W, horizon: gy, id: 'tc' }) + sun(g.sun[0], g.sun[1], g.sun[2], { id: 'tc', W });
    // the two columns of clear air: pale glass with a dashed top edge (the warm tint is drawn live)
    const colBox = (c, narr) => `<g data-narr="${narr}"><rect x="${c.x}" y="${g.top}" width="${c.w}" height="${gy - g.top}" rx="22" style="fill:color-mix(in oklab, var(--sim-ice) 34%, transparent);stroke:${COL.cool};stroke-width:3;opacity:0.75"/>`
      + `<rect x="${c.x + 8}" y="${g.top + 10}" width="10" height="${gy - g.top - 30}" rx="5" ${fillS('var(--sim-ice)', 'opacity:0.35')}/></g>`;
    s += `<g data-narr="columns">${colBox(L, 'column-warm')}${colBox(Rc, 'column-cold')}</g>`;
    // ground: tropical land on the left, ice on the right, both with a lit top and a shade face
    const mid = (L.x + L.w + Rc.x) / 2;
    s += `<g data-narr="ground">${groundFace(0, mid, gy, sea, 'land')}${groundFace(mid, W, gy, sea, 'ice')}</g>`;
    // living things on the warm ground, at the same place on every beat (clear of rays, arrows and thermometers)
    s += Cast.tree(g.tree[0], gy, g.tree[1], { kind: 'broadleaf', seed: 3 }) + Cast.grassClump(L.x + 22, gy, 16) + Cast.grassClump(L.x + L.w * 0.62, gy, 14);
    // the sea under both
    s += `<g data-narr="sea"><defs><linearGradient id="tc-sea" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${shade(COL.sea, 80)}"/></linearGradient></defs>`
      + `<rect x="0" y="${sea}" width="${W}" height="${H - sea}" style="fill:url(#tc-sea)"/><rect x="0" y="${sea}" width="${W}" height="${r1((H - sea) * 0.4)}" ${fillS(glossOf(COL.seaLit, 30), 'opacity:0.25')}/>`;
    for (let i = 0; i < 7; i++) { const x = 20 + i * (W - 40) / 7, y = sea + 16 + (i % 2) * 22; s += `<path d="M${r1(x)} ${y}q12 -6 24 0t24 0" style="fill:none;stroke:${glossOf(COL.seaLit, 40)};stroke-width:2.5;opacity:0.7"/>`; }
    s += '</g>';
    let over = '';
    // place tags sit on the calm front face of the ground under each column, never on the sea
    const ty = gy + (sea - gy) / 2 + 4;
    if (step !== 2) {
      s += P ? tag(L.x + L.w / 2 - 6, ty, 'Equator side', { size: fs }) + tag(Rc.x + Rc.w / 2 + 6, ty, 'Pole side', { size: fs })
        : tag(L.x + L.w / 2, ty, 'Near the equator', { size: fs }) + tag(Rc.x + Rc.w / 2, ty, 'Near the poles', { size: fs });
    }
    // b1 is about the columns only: the sea steps back (the rays are not drawn on this beat)
    if (step === 1) s += `<style>[data-narr="sea"] { opacity: 0.35; }</style>`;
    if (step === 1) {
      s += Cast.thermometer(g.th[0], gy - g.thH - 12, g.thH, 0.82, { narr: 'thermometer' }) + Cast.thermometer(g.th[1], gy - g.thH - 12, g.thH, 0.22, { narr: 'thermometer' });
      s += `<g data-narr="columns">${tag(L.x + L.w + (P ? 4 : 10), g.top - g.grow - 4, 'taller', { size: fs, align: 'left' })}</g>`;
    }
    if (step === 2) {
      s += `<g data-narr="wind">${tag(mid, g.top - g.grow - (P ? 34 : 36), 'winds', { size: fs })}</g>`;
      s += `<g data-narr="current">${tag(P ? W - 8 : Rc.x + Rc.w / 2, ty, 'ocean currents', { size: fs, align: P ? 'right' : undefined })}</g>`;
    }
    return { svg: s, over, floor: H };
  }

  animate(st) {
    const g = this._g ?? this._lay(st), L = this.live, step = this.stepIndex, { gy, sea, W, H, P } = g, Lc = g.L, Rc = g.Rc;
    const [sx, sy] = g.sun;
    // sunlight: steep and close on the left; slanted and spread on the right (same band width)
    const bw = P ? 52 : 70, n = P ? 5 : 6;
    if (step === 0) {
      sunBand(L, 'eq', [Lc.x + Lc.w * 0.42, sy + g.sun[2] + 10], [Lc.x + Lc.w * 0.5, gy], { n, w: bw, glow: 1, narr: { band: 'rays', absorbed: 'ground' } });
      sunBand(L, 'po', [sx + g.sun[2] + 6, sy + 12], [Rc.x + Rc.w * 0.5, gy], { n, w: bw, glow: 0.3, narr: { band: 'rays', absorbed: 'ground' } });
    }
    // the ground gives out heat (strong on the left), and the air warms from the bottom up
    if (step !== 2) {
      heatOut(L, 'hl', Lc.x + 24, gy - 4, Lc.w - 48, { strength: 0.6, h: P ? 44 : 56, delay: 0.8, narr: 'ground' });
      heatOut(L, 'hr', Rc.x + 44, gy - 4, Rc.w - 88, { strength: 0.15, h: 30, delay: 0.8, narr: 'ground' });
    }
    const growK = step === 0 ? 0 : 1;
    warmFront(L, 'wl', { x: Lc.x + 3, y: g.top, w: Lc.w - 6, h: gy - g.top }, { top: true, grow: growK, growPx: g.grow, rise: 3, delay: step === 0 ? 1.2 : 0, narr: 'warm-air' });
    warmFront(L, 'wr', { x: Rc.x + 3, y: g.top + (gy - g.top) * 0.55, w: Rc.w - 6, h: (gy - g.top) * 0.45 }, { strength: 0.25, rise: 3, delay: step === 0 ? 1.2 : 0, narr: 'warm-air' });
    if (step === 2) {
      const yHi = g.top - g.grow * 0.5, yLo = gy - 26;
      airArrow(L, 'hi', [[Lc.x + Lc.w * 0.55, yHi + 30], [Lc.x + Lc.w * 0.8, yHi], [Rc.x + Rc.w * 0.3, yHi + 4], [Rc.x + Rc.w * 0.6, g.top + 26]], 'warm', { narr: 'wind', size: P ? 0.8 : 1 });
      airArrow(L, 'lo', [[Rc.x + Rc.w * 0.6, yLo - 20], [Rc.x + Rc.w * 0.3, yLo], [Lc.x + Lc.w * 0.8, yLo], [Lc.x + Lc.w * 0.5, yLo - 10]], 'cool', { narr: 'wind', size: P ? 0.8 : 1 });
      const s1 = sea + (H - sea) * 0.3, s2 = sea + (H - sea) * 0.7;
      current(L, 'cw', [[30, s1], [W * 0.5, s1 - 4], [W - 40, s1]], 'warm', { narr: 'current', w: P ? 10 : 14 });
      current(L, 'cc', [[W - 40, s2], [W * 0.5, s2 + 4], [30, s2]], 'cold', { narr: 'current', w: P ? 10 : 14 });
    }
  }
}

/** The ground as a block seen from the front: a lit grassy (or snowy) top, then a soil (or ice) face with layers,
 *  stones (or cracks) and a shaded foot. x0..x1, top gy, foot at the sea line. */
function groundFace(x0, x1, gy, sea, kind) {
  const ice = kind === 'ice', topC = ice ? Cast.LAND.snow : Cast.LAND.grass, body = ice ? Cast.mixc(Cast.LAND.ice, Cast.LAND.snow, 55) : Cast.LAND.soil;
  const h = sea - gy, w = x1 - x0;
  let q = `<path d="M${r1(x0)} ${gy}H${r1(x1)}V${sea}H${r1(x0)}Z" ${fillS(body)}/>`
    + `<path d="M${r1(x0)} ${r1(gy + h * 0.62)}H${r1(x1)}V${sea}H${r1(x0)}Z" ${fillS(shade(body, 80))}/>`
    + `<path d="M${r1(x0)} ${r1(sea - 6)}H${r1(x1)}V${sea}H${r1(x0)}Z" ${fillS(shade(body, 62))}/>`;
  // layer lines across the face
  for (let k = 1; k <= 2; k++) {
    const y = gy + 10 + h * (k * 0.3);
    let d = `M${r1(x0)} ${r1(y)}`;
    for (let x = x0; x <= x1; x += 40) d += `Q${r1(x + 20)} ${r1(y + (k % 2 ? 3 : -3))} ${r1(Math.min(x1, x + 40))} ${r1(y)}`;
    q += `<path d="${d}" style="fill:none;stroke:${shade(body, 70)};stroke-width:2;opacity:0.6"/>`;
  }
  // stones in the soil or cracks in the ice, placed by index (no randomness)
  const n = Math.max(3, Math.round(w / 46));
  for (let i = 0; i < n; i++) {
    const x = x0 + 14 + (i + 0.5) * (w - 28) / n + ((i * 17) % 11) - 5, y = gy + 14 + ((i * 29) % 7) / 7 * (h - 26);
    q += ice ? `<path d="M${r1(x)} ${r1(y)}l9 7l-4 8l8 6" style="fill:none;stroke:${shade(body, 62)};stroke-width:2.2;stroke-linecap:round"/>`
      : `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${5 + (i % 3)}" ry="${3.5 + (i % 2)}" ${fillS(Cast.LAND.stone, `stroke:${shade(Cast.LAND.stone, 60)};stroke-width:1.5`)}/>`
        + `<ellipse cx="${r1(x - 1.5)}" cy="${r1(y - 1.2)}" rx="2" ry="1.2" ${fillS(glossOf(Cast.LAND.stone, 60))}/>`;
  }
  // the lit top: grass (with a blade fringe) or snow, and its rim
  q += `<path d="M${r1(x0)} ${gy - 2}H${r1(x1)}V${gy + 9}H${r1(x0)}Z" ${fillS(topC)}/>`
    + `<path d="M${r1(x0)} ${gy}H${r1(x1)}" style="stroke:${glossOf(topC, 55)};stroke-width:4"/>`
    + `<path d="M${r1(x0)} ${gy + 9}H${r1(x1)}" style="stroke:${shade(topC, 65)};stroke-width:2.5"/>`;
  if (!ice) { let d = ''; for (let x = x0 + 6; x < x1 - 4; x += 11) d += `M${r1(x)} ${gy + 9}l3 6`; q += `<path d="${d}" style="fill:none;stroke:${shade(topC, 70)};stroke-width:2;stroke-linecap:round"/>`; }
  return q;
}
