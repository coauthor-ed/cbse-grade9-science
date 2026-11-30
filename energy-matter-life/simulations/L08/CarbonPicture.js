// CarbonPicture - the Fig 13.13 carbon cycle picture shared by CarbonFastCycleScene and CarbonSlowCycleScene.
// A sky with CO2 in the air at the top centre; a cross-section land (EmlCast section) with the sea and plankton on
// the left, a rotting log with mushrooms, a tree, a white goat (sprite layer), a fire, an oil pump and a factory on the
// right, and strata with a coal seam and an oil and gas dome below. The arcs are open token runs (EmlFlow tokenRun)
// between the air and each part. Design px; one layout for any W x H (the portrait stage is narrower and taller).
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, school, pill, keep } from '../shared/EmlFlow.js';

const f1 = (v) => Math.round(v * 10) / 10;

/**
 * Lay out and paint the picture.
 * o: id (unique per svg), portrait, plants (1 | 0: a bare grey tree), animals (1 | 0: for the caller's goat), burning
 *    (0 | 1: the factory and pump drawn live by burners()), zoom (true: the camera moves in on the sea; anchors follow),
 *    gy (ground line y in px; default 0.66 H, portrait 0.62 H), zoomTop (with zoom: the zoomed sea surface stays at or
 *    below this y, so the sky above keeps room for the air), treeH (tree height as a share of H; 0.38, portrait 0.3).
 * -> { svg, A } with A the anchors in stage px: air, sun, gy, sea {x, y, w, h}, floor (sea floor y), crown {x, y, r},
 *    trunk {x, y}, tree {x, gy, h}, goat {x, y, len}, log {x, y}, fire {x, gy, s}, pump {x, gy, s}, factory {x, gy, s},
 *    chimney, well, fossil {coal, oil, gas}, k (zoom), Z(pt) (base to stage), W, H, p.
 */
export function carbonPicture(W, H, o = {}) {
  const p = !!o.portrait, id = o.id ?? 'cp';
  const gy = Math.round(o.gy ?? H * (p ? 0.62 : 0.66)), sh = H - gy + 6;
  // strataH: the strata keep their depth (sh) but the parts inside (coal lumps, the oil and gas arch) are drawn at the
  // larger land scale sh / sk, so the fuels read big without the rock filling the stage
  const sk = o.strataK ?? 0.55;
  const S = Cast.section({ x: -6, y: gy, w: W + 12, h: sh / sk, strataH: sk, id: `${id}s`, sea: 'left', seaW: 0.2, mountain: 0, trees: false, fossil: true, seed: 3 });
  const k0 = W / 580, sc = p ? 1.15 : 1;
  const at = { fac: {}, pump: {} };
  const A = { W, H, p, gy, k: 1 };
  const ss = S.seaSurface, bed = S.seabed;
  A.sea = { x: 0, y: ss.y, w: ss.x1, h: bed.h - sh * 0.05 };
  A.floor = ss.y + A.sea.h;
  // the air band: one row of CO2 pills (37 px tall at size 26) whose top stays 8 px inside the stage; band.bot is the
  // lowest pill edge, and the tree is capped so its crown top stays a clear gap (14 px) below the band
  A.air = { x: W * (o.airX ?? 0.52), y: o.airY ?? 30 };
  A.band = { top: A.air.y - 22, bot: A.air.y + 24 };
  A.sun = { x: p ? 26 : 36, y: p ? 28 : 30, r: p ? 17 : 21 };
  const thWant = H * (o.treeH ?? (p ? 0.42 : 0.56));
  const th = o.capTree === false ? thWant : Math.min(thWant, (gy - A.band.bot - 14) / 0.99), tx = W * (p ? 0.36 : 0.3);
  A.tree = { x: tx, gy: gy + 2, h: th };
  A.crown = { x: tx, y: gy - th * 0.66, r: th * 0.33 };
  A.trunk = { x: tx, y: gy - th * 0.18 };
  A.goat = { x: W * (p ? 0.53 : 0.52), y: gy + 4, len: Math.round(p ? 62 : 76) };
  A.head = { x: A.goat.x - A.goat.len * 0.45, y: gy + 4 - A.goat.len * 0.55 };
  A.log = { x: W * (p ? 0.66 : 0.6), y: gy + 3 };
  // the burning props: about 1.4x the first draft, the factory standing whole inside the right edge (x = its left end)
  A.fire = { x: W * (p ? 0.74 : 0.665), gy: gy + 3, s: 0.46 * k0 * sc };
  A.pump = { x: W * (p ? 0.82 : 0.76), gy: gy + 2, s: 0.48 * k0 * sc };
  A.factory = { x: W - 236 * 0.5 * k0 * sc, gy: gy + 2, s: 0.5 * k0 * sc };
  A.fossil = S.fossil;
  // CO2 pill slots in the air (stage px): row 0 on the band, row 1 under it, all right of the crown and left of the
  // top-right corner (kept for the readout / time tags), so pills never sit on the crown, a tag or each other
  const cr = A.crown.x + A.crown.r + 36, ay = A.air.y, r1y = ay + 42;
  A.slots = p
    ? [[W * 0.3, ay], [W * 0.49, ay], [Math.max(cr, W * 0.58), r1y], [W * 0.8, r1y], [Math.max(cr, W * 0.58), r1y + 42]]
    : [[W * 0.45, ay], [W * 0.58, ay], [Math.max(cr, W * 0.49), r1y], [W * 0.62, r1y], [W * 0.75, r1y]];
  // static parts: sky, Sun, land, plants, decomposers, factory (and the pump at rest when nothing burns)
  let land = S.svg;
  land += `<g data-narr="plankton">${school(A.sea.w * 0.1, A.sea.y + A.sea.h * 0.15, A.sea.w * 0.7, A.sea.h * 0.55, p ? 3 : 4, 5, { r: [10, 13] })}</g>`;
  const lg = Cast.leafLitter(A.log.x - 34 * k0, A.log.y + 2, 68 * k0) + Cast.rottingLog(A.log.x, A.log.y, 0.42 * k0 * sc) + Cast.mushrooms(A.log.x + 36 * k0 * sc, A.log.y + 1, 0.46 * k0 * sc);
  land += `<g data-narr="decomp">${lg}</g>`;
  land += `<g data-narr="tree">${o.plants === 0 ? bareTree(A.tree.x, A.tree.gy, th) : Cast.tree(A.tree.x, A.tree.gy, th, { kind: 'broadleaf', seed: 4 })}</g>`;
  land += `<g data-narr="factory">${Cast.factory(A.factory.x, A.factory.gy, A.factory.s, { at: at.fac })}</g>`;
  const pumpSvg = Cast.oilPump(A.pump.x, A.pump.gy, A.pump.s, { phase: 0, at: at.pump });
  if (!o.burning) land += `<g data-narr="pump">${pumpSvg}</g>`;
  A.chimney = at.fac.chimney; A.well = at.pump.well;
  let svg = sky({ W, horizon: gy + 8, id: `${id}k`, stars: true }) + `<g data-narr="sun">${sun(A.sun.x, A.sun.y, A.sun.r, { id: `${id}k`, W })}</g>`;
  if (o.zoom) {
    // the camera moves in on the sea: k about the sea surface, the sea floor lands near the stage foot
    const k = Math.min(p ? 2.5 : 2.3, o.zoomTop != null ? (H - 12 - o.zoomTop) / (A.floor - A.sea.y) : 9), oy = H - 12 - k * (A.floor - A.sea.y), ty = oy - k * A.sea.y;
    A.k = k; A.Z = ([x, y]) => [x * k, y * k + ty];
    svg += `<g transform="matrix(${k} 0 0 ${k} 0 ${f1(ty)})">${land}</g>`;
    const zb = (b) => { const [x, y] = A.Z([b.x, b.y]); return { x, y, w: b.w * k, h: b.h * k }; };
    A.sea = zb(A.sea); A.floor = A.Z([0, A.floor])[1]; A.gy = A.Z([0, gy])[1];
    A.crown = { ...A.crown, ...xy(A.Z([A.crown.x, A.crown.y])), r: A.crown.r * k };
  } else {
    A.Z = (q) => q;
    svg += land;
  }
  return { svg, A, pumpSvg };
}
const xy = ([x, y]) => ({ x, y });

/** A tree with no leaves, grey: trunk and branches only (the no-plants world). */
function bareTree(x, gy, h) {
  const bk = Cast.mixc(Cast.LAND.stone, Cast.LAND.bark, 55), d = (a) => a.map((v) => f1(v)).join(' ');
  let q = Cast.shadow(x, gy, h * 0.5);
  q += `<path d="M${d([x - h * 0.05, gy])}L${d([x - h * 0.03, gy - h * 0.5])}L${d([x + h * 0.03, gy - h * 0.5])}L${d([x + h * 0.05, gy])}Z" style="fill:${bk};stroke:${shade(bk, 55)};stroke-width:2"/>`;
  const br = [[-0.03, 0.42, -0.3, 0.78], [0.02, 0.46, 0.28, 0.82], [0, 0.5, -0.04, 0.98], [-0.12, 0.62, -0.22, 0.9], [0.12, 0.64, 0.18, 0.95]];
  let s = ''; for (const [a, b, c, e] of br) s += `M${d([x + a * h, gy - b * h])}Q${d([x + (a + c) * 0.5 * h, gy - (b + e) * 0.45 * h])} ${d([x + c * h, gy - e * h])}`;
  q += `<path d="${s}" style="fill:none;stroke:${shade(bk, 70)};stroke-width:${f1(h * 0.045)};stroke-linecap:round"/>`;
  q += `<path d="${s}" style="fill:none;stroke:${glossOf(bk, 60)};stroke-width:${f1(h * 0.016)};stroke-linecap:round;opacity:0.6"/>`;
  return q;
}

/** The arcs of Fig 13.13 as open paths in stage px, each in the direction carbon goes. No point rises above the
 *  air band (A.air.y), so a pill on any arc stays whole inside the stage and clears the crown top by the band gap. */
export function carbonArcs(A) {
  // each arc is long enough for two pills (60 px apart); arcs to the air end on the band row
  const { W, p } = A, a = A.air, c = A.crown, h = A.head, top = a.y, hx = p ? a.x - 26 : W * (W < 540 ? 0.36 : 0.42); // narrower designs (the 500 portrait, 30 px pills) start further left
  return {
    // from the band, along the row above the crown (clear gap), then down the crown's left side
    photo: [[hx, top], [c.x + c.r * 0.1, top + 2], [c.x - c.r * 1.05, c.y - c.r * 0.2]],
    resp: p ? [[c.x + c.r * 0.9, c.y - c.r * 0.2], [c.x + c.r + 34, c.y - c.r * 0.9], [W * 0.46, top + 4]]
      : [[c.x + c.r * 0.95, c.y - c.r * 0.3], [c.x + c.r + 16, c.y - c.r * 1.1], [W * 0.52, top + 4]],
    // the goat breathes out from its head, up to the band right of the tree's arc
    resp2: p ? [[h.x + 8, h.y - 14], [h.x + 30, (h.y + top) * 0.5 + 6], [W * 0.58, top + 50]] : [[h.x + 12, h.y - 40], [h.x + 50, h.y - 50], [Math.min(W * 0.62, W - 200), top + 46]],
    eat: [[c.x + c.r * 0.75, c.y + c.r * 0.6], [(c.x + c.r + h.x) * 0.5, c.y + c.r * 1.1], [h.x - 8, h.y + 2]],
    decomp: p ? [[A.log.x + 8, A.log.y - 26], [A.log.x + 26, (A.log.y + top) * 0.5 + 18], [W * 0.8, top + 42]] : [[A.log.x + 8, A.log.y - 44], [A.log.x + 50, A.log.y - 72], [W * 0.84, top + 80]],
    absorb: [[hx - 6, top], [W * 0.12, top + 30], [A.sea.x + A.sea.w * 0.45, A.sea.y + A.sea.h * 0.35]],
    release: [[A.sea.x + A.sea.w * 0.8, A.sea.y + 4], [A.sea.x + A.sea.w * 0.95, (A.sea.y + top) * 0.55], [hx - 10, top + 14]],
    burn: [[A.chimney.x, A.chimney.y - 6], [W * 0.86, top + 44], [a.x + (p ? 70 : 110), top + 14]],
  };
}

/**
 * Tag placement rule for both carbon scenes: tags go in the sky or beside a part, never on the section() strata or
 * rock band (below A.gy) and never inside the air band. name -> { x, y, align } for tag(); h = the tag's height.
 *  'corner'   top-right corner of the sky (o.row 0, 1: stacked plates, row 1 under row 0)
 *  'crown-r' / 'crown-l'  beside the crown, at its centre height, kept in the sky
 *  'sea'      the sky over the sea, left edge, just above the water
 *  'above'    just above the ground at o.x (o.align), the lowest sky spot
 */
export function tagSpot(A, name, o = {}) {
  const { W, gy } = A, c = A.crown, h = o.h ?? 34, lo = gy - h / 2 - 8;
  const sky = (y) => Math.max(A.band.bot + h / 2 + 6, Math.min(lo, y));
  if (name === 'corner') return { x: W - 6, y: 6 + h / 2 + (o.row ?? 0) * (o.rowH ?? h + 8), align: 'right' };
  if (name === 'crown-r') return { x: c.x + c.r + 8, y: sky(o.y ?? c.y), align: 'left' };
  if (name === 'crown-l') return { x: c.x - c.r - 8, y: sky(o.y ?? c.y), align: 'right' };
  if (name === 'sea') return { x: 4, y: lo, align: 'left' };
  return { x: o.x ?? W / 2, y: lo - (o.up ?? 0), align: o.align };
}

/** Fire flicker, oil pump nodding (live layer), only when burning. */
export function burners(live, A) {
  keep(live);
  const t = live.t;
  live.attrs(live.shape('cp:fire', 'g', { html: `<g data-narr="fire">${Cast.fire(A.fire.x, A.fire.gy, A.fire.s, { phase: (t * 1.7) % 1 })}</g>` }), {});
  live.attrs(live.shape('cp:pump', 'g', { html: `<g data-narr="pump">${Cast.oilPump(A.pump.x, A.pump.gy, A.pump.s, { phase: (t / 2.4) % 1 })}</g>` }), {});
}

/** CO2 pills in the air on the picture's slots (A.slots: never on the crown or each other); slow bob (time only). */
export function airPills(live, A, n, o = {}) {
  keep(live);
  const t = live.t, s = o.size ?? 26, rows = [], f0 = o.from ?? 0, sl = A.slots.slice(f0).concat(A.slots.slice(0, f0));
  for (let i = 0; i < Math.min(n, sl.length); i++) {
    const x = sl[i][0] + 4 * Math.sin(t * 0.7 + i * 1.9), y = sl[i][1] + 3 * Math.sin(t * 0.9 + i);
    const b = o.base ?? 0, g = o.grow && i >= b ? Math.max(0, Math.min(1, (t - 0.4 - o.grow * (i - b)) / 0.5)) : 1;
    if (g > 0) rows.push(`<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(g)})" style="opacity:${o.alpha ?? 0.92}">${pill('CO2', 0, 0, { size: s })}</g>`);
  }
  live.attrs(live.shape(o.key ?? 'cp:air', 'g', { html: `<g data-narr="${o.narr ?? 'air'}">${rows.join('')}</g>` }), {});
}

/** The white goat (Fig 13.13) on the sprite layer, grazing beside the tree. */
export function carbonLife(ctx, c, A, o = {}) {
  if (o.animals === 0 || A.k !== 1) return;
  Cast.goat(ctx, c, { x: A.goat.x, y: A.goat.y }, 'white', { len: A.goat.len, facing: -1, pose: o.pose ?? 'graze' });
}
