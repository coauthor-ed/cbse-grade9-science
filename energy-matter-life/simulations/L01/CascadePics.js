// CascadePics - the twelve link pictures of the three L01 chains (SphereCascadeScene and
// CascadeChainGameScene). Each picture is a small scene on a 480 x 330 box, drawn from the shared cast:
// pic(chain, link, { id, u, still, geo }) -> { svg, tags, fx }. u 0..1 is the change the link names (the
// scene animates it: lake falling, glacier shrinking, sea rising); still draws a still hint of the
// motion (shimmer, vapour, rain, meltwater) for small copies. tags: [[x, y, side, text]] beside the
// subject; fx: anchor points for the scene's motion recipes. India only from the India layer (geo =
// await loadIndia()), with its credit. Tokens only.
import * as Cast from '../shared/EmlCast.js';
import { sky, cloud, rain, indiaInset, COL } from '../shared/EmlFlow.js';

export const PW = 480, PH = 330;
export const CHAINS = [
  ['less snow', 'less meltwater', 'lower lake', 'thinner grass'],
  ['warmer sea', 'more evaporation', 'monsoon clouds', 'flood and drought'],
  ['glacier shrinks', 'sea rises', 'city at the water', 'mangroves go under'],
];
const r1 = (v) => Math.round(v * 10) / 10;
const lerp = (a, b, u) => a + (b - a) * u;

function frame(id, inner) {
  return `<defs><clipPath id="${id}-c"><rect width="${PW}" height="${PH}" rx="18"/></clipPath></defs>`
    + `<g clip-path="url(#${id}-c)">${inner}</g>`
    + `<rect x="1.5" y="1.5" width="${PW - 3}" height="${PH - 3}" rx="17" style="fill:none;stroke:${COL.rim};stroke-width:3"/>`;
}

/** Wavy lines rising (heat: orange-red; vapour: pale), still. */
function wisps(x, y, w, h, n, col, sw) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x0 = x + (w * (i + 0.5)) / n;
    d += `M${r1(x0)} ${r1(y)}`;
    for (let k = 1; k <= 4; k++) d += `Q${r1(x0 + (k % 2 ? 9 : -9))} ${r1(y - (h * (k - 0.5)) / 4)} ${r1(x0)} ${r1(y - (h * k) / 4)}`;
  }
  return `<path d="${d}" style="fill:none;stroke:${col};stroke-width:${sw};stroke-linecap:round;opacity:0.85"/>`;
}

// ---------------------------------------------------------------- chain 0: the valley
function valley(link, o) {
  const id = o.id, u = o.u ?? 1;
  const lake = link < 2 ? 0.74 : link === 2 ? lerp(0.74, 0.32, u) : 0.32;
  const grass = link < 3 ? 1 : lerp(1, 0.08, u);
  const snow = link === 0 ? lerp(1, 0.22, u) : 0.22;
  const L = Cast.landscape({ kind: 'valley', x: -30, y: 46, w: PW + 60, h: PH - 46, id: `${id}v`, seed: 2, snow, lake, oldShore: link >= 2, grass });
  const [pl] = L.peaks, lk = L.lake, g0 = L.gullies[0];
  // each link zooms onto its own subject: the whole valley (snow), one peak and its stream, the lake, the meadow
  const Z = [null,
    { k: 1.7, f: [(pl[0] + g0[3][0]) / 2, (pl[1] + g0[3][1]) / 2], c: [PW * 0.5, PH * 0.5] },
    { k: 1.75, f: [lk.x, lk.y], c: [PW * 0.5, PH * 0.56] },
    { k: 1.5, f: [PW * 0.5, L.groundY(PW * 0.5) - 10], c: [PW * 0.5, PH * 0.3] }][link];
  const T = Z ? ([x, y]) => [x * Z.k + Z.c[0] - Z.f[0] * Z.k, y * Z.k + Z.c[1] - Z.f[1] * Z.k] : (p) => p;
  let land = L.svg;
  if (link === 1 && o.still) for (const g of L.gullies) land += `<path d="${Cast.smooth(g)}" style="fill:none;stroke:${COL.water};stroke-width:3;stroke-linecap:round;opacity:0.9"/>`;
  let s = sky({ W: PW, horizon: PH * 0.62, id: `${id}s` });
  s += Z ? `<g transform="translate(${r1(Z.c[0] - Z.f[0] * Z.k)} ${r1(Z.c[1] - Z.f[1] * Z.k)}) scale(${Z.k})">${land}</g>` : land;
  const fx = { peak: pl, lake: lk, L };
  fx.gullies = L.gullies.map((g) => g.map(T)).filter((g) => g.every(([x, y]) => x > 4 && x < PW - 4 && y > 4 && y < PH - 4));
  if (link === 3) s += meadow(id, u, fx);
  const G = T(g0[2]), K = T([lk.x, lk.y - lk.ry]);
  const tags = [
    [[pl[0] + 22, pl[1] + 30, 'right', 'less snow']],
    [[G[0] - 26, G[1], 'left', 'less meltwater']],
    [[Math.min(PW - 60, K[0] + 40), Math.max(44, K[1] - 34), 'above', 'lower lake']],
    [[16, 40, 'right', 'thinner grass']],
  ][link];
  return { svg: s, tags, fx };
}

/** The meadow close up: pale soil with sparse, dry grass clumps (u 0 lush, 1 thin). The sheep is painted by paintLife. */
function meadow(id, u, fx) {
  const gy = PH * 0.38, dry = Math.round(u * 100);
  const col = Cast.mixc(Cast.LAND.dryGrass, Cast.LAND.grass, dry);
  const soil = Cast.mixc(Cast.LAND.sand, Cast.LAND.grass, Math.round(30 + u * 60));
  let s = `<g class="ec-land" data-narr="grass"><path d="M0 ${gy + 8}Q${PW * 0.5} ${gy - 10} ${PW} ${gy + 6}V${PH}H0Z" style="fill:${soil}"/>`
    + `<path d="M0 ${gy + 8}Q${PW * 0.5} ${gy - 10} ${PW} ${gy + 6}" style="fill:none;stroke:${Cast.mixc(soil, Cast.LAND.dark, 70)};stroke-width:4"/>`
    + `<path d="M0 ${PH - 40}Q${PW * 0.5} ${PH - 70} ${PW} ${PH - 30}V${PH}H0Z" style="fill:${Cast.mixc(soil, Cast.LAND.dark, 82)}"/>`;
  // bare patches and small stones on the soil
  for (let i = 0; i < 6; i++) {
    const x = 30 + ((i * 97) % 430), y = gy + 40 + ((i * 53) % 140);
    s += `<ellipse cx="${x}" cy="${y}" rx="${26 + (i % 3) * 10}" ry="7" style="fill:${Cast.mixc(soil, Cast.LAND.dark, 74)};opacity:0.7"/>`;
  }
  const n = Math.round(24 - 17 * u);
  for (let i = 0; i < n; i++) {
    const a = (i * 0.618) % 1, b = (i * 0.382 + 0.17) % 1;
    const x = 18 + a * (PW - 36), y = gy + 26 + b * (PH - gy - 40), h = 30 + b * 44;
    s += Cast.grassClump(x, y, h * (1 - 0.3 * u), { col });
  }
  fx.sheep = [{ x: PW * 0.6, y: PH - 36, len: 176, facing: -1 }];
  return s + '</g>';
}

/** Living things drawn on a canvas over a picture (pic coordinates): the grazing sheep of the thinner-grass link. */
export function paintLife(ctx, c, fx) {
  for (const sh of fx?.sheep ?? []) Cast.animal(ctx, c, 'sheep', { x: sh.x, y: sh.y }, { len: sh.len, facing: sh.facing, pose: 'graze' });
}

// ---------------------------------------------------------------- chain 1: the Arabian Sea and India
function seaPic(link, o) {
  const id = o.id, sy = PH * 0.42;
  const sun = { x: 70, y: 62, r: 34 };
  const L = Cast.landscape({ kind: 'sea', cut: true, x: -10, y: sy, w: PW + 20, h: PH - sy, id: `${id}w` });
  let s = sky({ W: PW, horizon: sy + 4, id: `${id}s`, sun }) + L.svg;
  if (link === 0 && o.still) s += wisps(PW * 0.3, sy - 8, PW * 0.6, 80, 5, COL.heat, 5);
  if (link === 1) {
    s += cloud(PW * 0.66, 92, 0.75, { kind: 'cumulus' });
    if (o.still) s += wisps(PW * 0.38, sy - 8, PW * 0.5, 110, 4, COL.cloud, 7);
  }
  const tags = link === 0 ? [[PW * 0.5, sy + 70, 'below', 'warmer sea']] : [[PW * 0.3, sy - 70, 'left', 'more evaporation']];
  return { svg: s, tags, fx: { sun, sy } };
}

function indiaPic(link, o) {
  const id = o.id, geo = o.geo;
  const box = { x: 0, y: 0, w: PW, h: PH };
  const pts = {};
  let s = `<rect width="${PW}" height="${PH}" style="fill:${COL.sea}"/>`;
  s += indiaInset(geo, box, {
    // link 3 shows more sea on both sides, so the two outcome pictures sit beside India, not on it
    extent: link === 3 ? [[48, 5], [116, 37]] : [[64, 5], [100, 37]],
    inner: (v) => {
      // India's relief: a lit north-west, a shaded south-east, a soft inner edge, monsoon cloud shadows
      const ci = `${id}-ind`;
      let m = `<defs><clipPath id="${ci}"><path d="${v.india}"/></clipPath>`
        + `<linearGradient id="${ci}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--sim-bg-surface);stop-opacity:0.42"/>`
        + `<stop offset="0.5" style="stop-color:var(--sim-bg-surface);stop-opacity:0"/><stop offset="1" style="stop-color:${Cast.LAND.dark};stop-opacity:0.34"/></linearGradient></defs>`
        + `<g clip-path="url(#${ci})" style="pointer-events:none"><rect width="${PW}" height="${PH}" style="fill:url(#${ci}-g)"/>`
        + `<path d="${v.india}" style="fill:none;stroke:${Cast.LAND.dark};stroke-width:22;stroke-linejoin:round;opacity:0.16"/>`
        + `<path d="${v.india}" style="fill:none;stroke:${Cast.LAND.dark};stroke-width:9;stroke-linejoin:round;opacity:0.18"/>`;
      for (const [lon, lat, rx, ry] of [[76, 21, 44, 18], [84, 24, 52, 20], [79, 14, 36, 15], [89, 25.5, 30, 12]]) {
        const [x, y] = v.at([lon, lat]);
        m += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${rx}" ry="${ry}" style="fill:${Cast.LAND.dark};opacity:0.14"/>`;
      }
      m += '</g>';
      if (link === 2) {
        const C = [[73.5, 17], [78, 22], [84, 24], [89, 26]].map((ll) => v.at(ll));
        pts.clouds = C;
        if (o.still) for (const [x, y] of C) m += rain({ x: x - 26, y: y + 4, w: 52, h: 34 });
        for (const [x, y] of C) m += cloud(x, y, 0.42, { kind: 'tower' });
      } else {
        pts.flood = v.at([90.5, 26.2]);   // Assam and the Brahmaputra plain
        pts.dry = v.at([72.5, 26.5]);     // Rajasthan
        for (const [x, y] of [pts.flood, pts.dry]) m += `<circle cx="${r1(x)}" cy="${r1(y)}" r="8" style="fill:${COL.ink};stroke:${COL.cloud};stroke-width:3"/>`;
      }
      return m;
    },
  });
  const fx = { ...pts };
  if (link === 3 && pts.flood) {
    // beside the map: drought in the Arabian Sea margin (west), flood in the Bay of Bengal margin (east)
    const fb = { x: PW - 134, y: 118, w: 126, h: 104 }, db = { x: 8, y: 118, w: 126, h: 104 };
    const lead = (p, q) => `<path d="M${r1(p[0])} ${r1(p[1])}L${r1(q[0])} ${r1(q[1])}" style="fill:none;stroke:${COL.ink};stroke-width:4;stroke-linecap:round"/>`;
    s += lead(pts.flood, [fb.x + 4, fb.y + 6]) + lead(pts.dry, [db.x + db.w - 4, db.y + 6]);
    s += `<rect x="${fb.x - 3}" y="${fb.y - 3}" width="${fb.w + 6}" height="${fb.h + 6}" rx="14" style="fill:${COL.rim}"/>` + Cast.floodField(fb.x, fb.y, fb.w, fb.h, { id: `${id}fl`, level: lerp(0.3, 0.7, o.u ?? 1) });
    s += `<rect x="${db.x - 3}" y="${db.y - 3}" width="${db.w + 6}" height="${db.h + 6}" rx="14" style="fill:${COL.rim}"/>` + Cast.dryField(db.x, db.y, db.w, db.h, { id: `${id}dr` });
    fx.fb = fb; fx.db = db;
  }
  const tags = link === 2
    ? [[12, 36, 'right', 'monsoon clouds']]
    : [[PW - 71, 118 + 104 + 8, 'below', 'flood'], [71, 118 + 104 + 8, 'below', 'drought']];
  return { svg: s, tags, fx };
}

// ---------------------------------------------------------------- chain 2: warmer air
function icePic(link, o) {
  const id = o.id, u = o.u ?? 1;
  if (link === 0) {
    const at = {};
    const s = sky({ W: PW, horizon: PH * 0.5, id: `${id}s` })
      + Cast.glacier(20, 30, PW - 40, PH - 30, { length: lerp(1, 0.38, u), at, id: `${id}g` });
    const sn = at.snout ?? [PW / 2, PH * 0.6], sx = sn.x ?? sn[0], sy = sn.y ?? sn[1];
    return { svg: s, tags: [[sx, sy + 24, 'below', 'glacier shrinks']], fx: { at } };
  }
  if (link === 3) return mangroves(o);
  const level = link === 1 ? lerp(0, 0.55, u) : lerp(0.55, 1, u);
  // the coast at its own size, zoomed onto the shore (link 1) or the town (link 2)
  const L = Cast.landscape({ kind: 'coast', x: 0, y: 60, w: 680, h: 340, id: `${id}c`, level });
  const k = link === 1 ? 1.35 : 1.75, f = link === 1 ? [L.shoreX, L.seaY] : [L.town.x, L.town.y];
  const dx = PW * (link === 1 ? 0.45 : 0.42) - f[0] * k, dy = PH * 0.6 - f[1] * k, T = (x, y) => [x * k + dx, y * k + dy];
  const s = sky({ W: PW, horizon: PH * 0.62, id: `${id}s` }) + `<g transform="translate(${r1(dx)} ${r1(dy)}) scale(${k})">${L.svg}</g>`;
  const [ax, ay] = link === 1 ? T(L.shoreX, L.seaY) : T(L.town.x, L.town.y);
  const tags = link === 1 ? [[Math.min(PW - 150, ax + 50), ay + 60, 'right', 'sea rises']] : [[ax, Math.max(40, ay - 120), 'above', 'city at the water']];
  return { svg: s, tags, fx: { L } };
}

/** Mangroves on a mud flat, the sea rising over their roots and up their crowns. */
function mangroves(o) {
  const id = o.id, u = o.u ?? 1, gy = PH - 70;
  let s = sky({ W: PW, horizon: gy, id: `${id}s` });
  s += `<g class="ec-land"><path d="M0 ${gy}Q${PW * 0.5} ${gy - 12} ${PW} ${gy}V${PH}H0Z" style="fill:${Cast.LAND.soil}"/>`
    + `<path d="M0 ${gy}Q${PW * 0.5} ${gy - 12} ${PW} ${gy}" style="fill:none;stroke:${Cast.mixc(Cast.LAND.soil, Cast.LAND.dark, 50)};stroke-width:4"/></g>`;
  for (const [x, h, sd] of [[70, 118, 3], [175, 128, 2], [290, 132, 5], [405, 120, 8]]) s += Cast.tree(x, gy + 6, h, { kind: 'mangrove', seed: sd });
  // the last link: the water climbs past the stilt roots and trunks; only the crown tops stay out
  const top = lerp(gy + 10, gy - 108, u);
  s += `<g data-narr="sea"><rect x="0" y="${r1(top)}" width="${PW}" height="${r1(PH - top)}" style="fill:${COL.sea};opacity:0.72"/>`
    + `<path d="M0 ${r1(top)}${Array.from({ length: 12 }, (_, i) => `q20 ${i % 2 ? 7 : -7} 40 0`).join('')}" style="fill:none;stroke:${COL.seaLit};stroke-width:5;stroke-linecap:round"/></g>`;
  return { svg: s, tags: [[PW * 0.5, 22, 'below', 'mangroves go under']], fx: { top } };
}

/** One link picture. o: id (unique per page), u (0..1, the change), still (motion hint drawn still), geo. */
export function pic(chain, link, o = {}) {
  o = { id: `cp${chain}${link}`, ...o };
  const r = chain === 0 ? valley(link, o) : chain === 1 ? (link < 2 ? seaPic(link, o) : indiaPic(link, o)) : icePic(link, o);
  return { ...r, svg: frame(o.id, r.svg) };
}

/** Links whose picture changes with u (the scene redraws them while the change plays). */
export const CHANGES = { '0:0': 1, '0:2': 1, '0:3': 1, '1:3': 1, '2:0': 1, '2:1': 1, '2:2': 1, '2:3': 1 };
