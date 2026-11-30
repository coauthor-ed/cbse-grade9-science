// SeaMap - the sea maps of L07 on an SVG stage. Helper, not a scene. Land comes from the world layer with
// no country lines; India only from the Survey of India layer, so any view that shows it carries the credit.
//   worldView(geo, box)     all the oceans, Pacific in the middle; cut in Africa so no gyre is split
//   atlanticView(geo, box)  the North Atlantic, north up
//   current(v, pts, kind, o)   a warm or cold current with a light casing; pts are [lon, lat]
//   ring(cx, cy, rx, ry, cw, o)  a gyre as a ring with arrowheads; o.warmSide -1 west, 1 east when it is two-coloured
//   harbour(x, y, r, frozen, id)  a port as a round lens: open water and a moving boat, or sea ice round a boat
import * as Art from '../shared/SystemArt.js';
import { sky, tx, pathThrough } from '../shared/AirDraw.js';

export const WARM = 'var(--sim-flame)';
export const COLD = 'var(--sim-sea-deep)';
export const ATL = [[-96, 12], [26, 70]];
export const PORTS = { bergen: [5.3, 60.4], nain: [-61.7, 56.5] };

export const SEA_CSS = `
svg .sm-move { stroke-dasharray: 10 18; animation: sm-move 1.5s linear 8; }
@keyframes sm-move { to { stroke-dashoffset: -28; } }
svg .sm-bob { animation: sm-bob 2.4s ease-in-out 5 alternate; }
@keyframes sm-bob { to { transform: translateY(3px); } }
@media (prefers-reduced-motion: reduce) { svg .sm-move, svg .sm-bob { animation: none; } }
`;

export function worldView(geo, box) {
  const key = `w${box.x},${box.y},${box.w},${box.h}`;
  const seen = geo.cache.get(key);
  if (seen) return seen;
  const west = 40, east = 378, deg = (east - west), k = box.w / (deg * Math.PI / 180), mid = (west + east) / 2;
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  const yN = merc(68), yS = merc(-66), scale = Math.min(k, box.h / (yN - yS));
  const proj = geo.d3.geoMercator().rotate([-mid, 0]).scale(scale).translate([box.x + box.w / 2, box.y + box.h / 2 + scale * (yN + yS) / 2]);
  const path = geo.d3.geoPath(proj);
  const d = (g) => (path(g) || '').replace(/(\.\d)\d+/g, '$1');
  const v = { box, at: (ll) => proj(ll), scale, id: `sw${Math.round(box.w)}x${Math.round(box.h)}`, land: d(geo.land), india: d(geo.india) };
  geo.cache.set(key, v);
  return v;
}

/** A smooth current along [lon, lat] points. o: lit, dim, w, flow */
export function current(v, pts, kind, o = {}) {
  const p = pts.map((q) => v.at(q)), col = kind === 'warm' ? WARM : COLD, w = o.w ?? (o.lit ? 7 : 4.5);
  const a = p[p.length - 2], b = p[p.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const head = w * 2.8, bx = b[0] - Math.cos(ang) * head, by = b[1] - Math.sin(ang) * head, hw = head * 0.58;
  const dd = pathThrough([...p.slice(0, -1), [bx, by]], true);
  const tip = `M${b[0].toFixed(1)} ${b[1].toFixed(1)}L${(bx - Math.sin(ang) * hw).toFixed(1)} ${(by + Math.cos(ang) * hw).toFixed(1)}L${(bx + Math.sin(ang) * hw).toFixed(1)} ${(by - Math.cos(ang) * hw).toFixed(1)}Z`;
  const cloud = sky('cloud');
  return `<g style="opacity:${o.dim ? 0.3 : 1}"><path d="${dd}" style="fill:none;stroke:${cloud};stroke-width:${w + 3.5};stroke-linecap:round"/><path d="${tip}" style="fill:${cloud};stroke:${cloud};stroke-width:3.5;stroke-linejoin:round"/>`
    + `<path d="${dd}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round"/><path d="${tip}" style="fill:${col}"/>`
    + (o.flow === false ? '' : `<path class="sm-move" d="${dd}" style="fill:none;stroke:${cloud};stroke-width:${Math.max(1.5, w * 0.3)};stroke-linecap:round"/>`) + '</g>';
}

const onRing = (cx, cy, rx, ry, th) => [cx + rx * Math.cos(th), cy + ry * Math.sin(th)];
const arc = (cx, cy, rx, ry, a0, a1) => { const n = 18, pts = []; for (let i = 0; i <= n; i++) pts.push(onRing(cx, cy, rx, ry, a0 + (a1 - a0) * i / n)); return pts; };
function arrowHead(p, ang, s, col) {
  const b = [p[0] - Math.cos(ang) * s, p[1] - Math.sin(ang) * s], h = s * 0.62;
  return `<path d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${(b[0] - Math.sin(ang) * h).toFixed(1)} ${(b[1] + Math.cos(ang) * h).toFixed(1)}L${(b[0] + Math.sin(ang) * h).toFixed(1)} ${(b[1] - Math.cos(ang) * h).toFixed(1)}Z" style="fill:${col};stroke:${sky('cloud')};stroke-width:2;stroke-linejoin:round;paint-order:stroke"/>`;
}
/** A gyre: four arcs, each ending in a head. cw on screen when cw is true. o: w, col, sides (warm west, cold east), dim, lit */
export function ring(cx, cy, rx, ry, cw, o = {}) {
  const w = o.w ?? 5, dir = cw ? 1 : -1, gap = 0.2, head = Math.max(11, w * 2.3);
  let s = '';
  for (let i = 0; i < 4; i++) {
    const a0 = i * Math.PI / 2 + Math.PI / 4 * 0 + gap * 0.3, a1 = a0 + (Math.PI / 2 - gap);
    const st = cw ? a0 : -a0, en = cw ? a1 : -a1;
    const pts = arc(cx, cy, rx, ry, st, en);
    const mid = pts[9], west = mid[0] < cx;
    // In either hemisphere the western side carries water away from the equator.
    const col = o.sides ? (west ? WARM : COLD) : (o.col ?? sky('cloud'));
    const d = pathThrough(pts, false), e = pts[18], q = pts[16], ang = Math.atan2(e[1] - q[1], e[0] - q[0]);
    s += `<path d="${d}" style="fill:none;stroke:${o.casing ?? sky('ink')};stroke-width:${w + 3};stroke-linecap:round;opacity:${o.sides ? 0.45 : 0.7}"/>`
      + `<path d="${d}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round"/>` + arrowHead(e, ang, head, col);
    if (!o.still) s += `<path class="sm-move" d="${d}" style="fill:none;stroke:${sky('ink')};stroke-width:1.6;opacity:0.5"/>`;
  }
  return `<g style="opacity:${o.dim ? 0.28 : 1}" data-dir="${dir}">${s}</g>`;
}

export function boat(x, y, s, o = {}) {
  const hull = sky('planeTrim'), white = sky('planeBody');
  return `<g transform="translate(${x} ${y}) scale(${s}) rotate(${o.tilt ?? 0})"><g${o.bob ? ' class="sm-bob"' : ''}><path d="M-30 -10H30L22 7H-22Z" style="fill:${hull};stroke:${sky('ink')};stroke-width:2;stroke-linejoin:round"/><rect x="-12" y="-24" width="26" height="14" rx="2" style="fill:${white};stroke:${sky('ink')};stroke-width:2"/><rect x="-6" y="-20" width="7" height="6" style="fill:${sky('planeGlass')}"/><path d="M4 -24V-40" style="stroke:${sky('ink')};stroke-width:3;stroke-linecap:round"/></g></g>`;
}
/** A port as a lens: r is the lens radius. */
export function harbour(x, y, r, frozen, id) {
  const k = r / 60;
  let s = `<defs><clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath></defs><g clip-path="url(#${id})"><rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" style="fill:${sky('sky')}"/>`;
  s += Art.svgHills(x - r, y + 2 * k, 1, { w: 2 * r, h: 34 * k, seed: 5, snow: true, peaks: 3 });
  if (frozen) {
    s += `<rect x="${x - r}" y="${y}" width="${2 * r}" height="${r}" style="fill:${sky('snow')}"/>`;
    const crack = sky('snowShade');
    for (const [a, b, c, e] of [[-48, 14, -14, 26], [-8, 36, 30, 22], [20, 12, 52, 30], [-40, 44, 4, 54]]) s += `<path d="M${x + a * k} ${y + b * k}L${x + (a + c) / 2 * k} ${y + (b + e) / 2 * k + 3}L${x + c * k} ${y + e * k}" style="fill:none;stroke:${crack};stroke-width:2.4;stroke-linecap:round"/>`;
    s += boat(x + 2 * k, y + 22 * k, k, { tilt: -5 });
  } else {
    s += `<rect x="${x - r}" y="${y}" width="${2 * r}" height="${r}" style="fill:${sky('sea')}"/>`;
    for (const [a, b] of [[-40, 14], [10, 12], [-16, 46], [28, 40]]) s += `<path d="M${x + a * k} ${y + b * k}q${9 * k} -5 ${18 * k} 0" style="fill:none;stroke:${sky('foam')};stroke-width:3;stroke-linecap:round"/>`;
    s += boat(x, y + 22 * k, k, { bob: true });
  }
  return `${s}</g><circle cx="${x}" cy="${y}" r="${r}" style="fill:none;stroke:${sky('cloud')};stroke-width:5"/><circle cx="${x}" cy="${y}" r="${r + 2.5}" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
}
/** A leader from a pin to a lens, and the pin. */
export function pin(p, lens, col) {
  return `<path d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${lens[0].toFixed(1)} ${lens[1].toFixed(1)}" style="stroke:${sky('ink')};stroke-width:2.5;stroke-dasharray:2 5;stroke-linecap:round"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="7" style="fill:${col};stroke:${sky('cloud')};stroke-width:3"/>`;
}
export const seaName = (x, y, s, o = {}) => tx(x, y, s, { col: sky('ink'), halo: sky('cloud'), haloW: 4, size: 15, ...o });
