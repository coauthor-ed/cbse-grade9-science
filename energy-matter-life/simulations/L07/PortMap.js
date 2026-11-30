// PortMap - L07 scene-local helper shared by FrozenPortScene (s01) and GulfStreamScene (s05): the North Atlantic
// land map (cast worldMap, land only), the Bergen and Nain pins, and the two cast harbour pictures beside the map
// (right of it in landscape, below it in portrait), plus a ship that sails in and out of an open harbour.
import { COL, RUN, worldMap, tag, keep } from '../shared/EmlFlow.js';
import * as Cast from '../shared/EmlCast.js';

// pins at the harbour mouths: the 110m coast puts the towns a little inland, so the pin centres sit on the sea edge
export const BERGEN = [4.6, 60.4];
export const NAIN = [-60.9, 56.5];
/** The Labrador Current kept on the sea: Davis Strait, off the Labrador coast (beside the Nain pin, clear of it),
 *  east of Newfoundland. Checked on the 110m land at the map scales of L07 (pixcheck in M/progress/F3w-tools). */
export const LABRADOR_SEA = [[-60, 65], [-57.5, 61], [-55, 57.5], [-54, 55], [-51.5, 52], [-49, 49.5], [-48.5, 46.5]];
/** The warm route kept on the sea: Gulf of Mexico, round Florida, Gulf Stream, North Atlantic Drift to Norway
 *  (cast DRIFT cuts the Florida tip; this one goes round it): the Florida Strait between Florida and Cuba, north
 *  between Florida and the Bahamas, the Gulf Stream off the coast (never on it), out to sea at about 40 N.
 *  Every centre point is on the sea; seaClip() keeps the wide band off the land too. */
export const WARM_SEA = [[-92, 25.8], [-88, 25.4], [-85, 24.4], [-82.5, 24], [-80.6, 24.2], [-79.7, 25.3], [-79.4, 26.8], [-79.3, 28.6], [-78, 31], [-76, 33.2], [-73.6, 35.4], [-70.5, 37.8], [-66, 40.2], [-56, 43.6], [-42, 48.4], [-28, 52.6], [-14, 56.6], [-6, 59.6], [0.6, 61.4]];
export const TAG = 20;
const r1 = (v) => Math.round(v * 10) / 10;

/** Boxes in design px: map, harbour Bergen hb, harbour Nain hn (each { x, y, w, h }) and the name tag spots. */
export function portLayout(st, o = {}) {
  const W = st.W, P = st.portrait;
  if (P) {
    const map = { x: 0, y: 0, w: W, h: 232 }, y = 246, w = (W - 12) / 2, h = 112;
    return { P, map, hb: { x: W - w, y, w, h }, hn: { x: 0, y, w, h }, nameY: y + h + 24 };
  }
  if (o.compact) {
    // a slide with a what-if grid: a shorter stage
    const map = { x: 0, y: 8, w: 378, h: 300 }, x = 392, w = W - x, h = 104;
    return { P, map, hb: { x, y: 8, w, h }, hn: { x, y: 166, w, h } };
  }
  const map = { x: 0, y: 12, w: 378, h: 330 }, x = 392, w = W - x, h = 116;
  return { P, map, hb: { x, y: 14, w, h }, hn: { x, y: 194, w, h } };
}

/** The land map (no country lines), sea fills the box. */
export function baseMap(geo, lay, id) {
  if (!geo) {
    // no map data (offline export): plain sea in the same box, a flat lon/lat grid, so every beat still draws
    const b = lay.map, at = ([lon, lat]) => [b.x + (lon + 100) / 122 * b.w, b.y + (72 - lat) / 66 * b.h];
    return { svg: `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" style="fill:${COL.sea};stroke:${COL.ink};stroke-width:3"/>`, at, inside: () => true, box: b };
  }
  return worldMap(geo, { ...lay.map, extent: 'northAtlantic', graticule: false, labels: false, id });
}

/** A clipPath (id + '-water') = the map box minus the land, for currents: a band wider than a strait never shows
 *  on the land. M: from baseMap (the land path is read from its own land clip). Not id + '-sea': worldMap already
 *  uses that id for its sea gradient, and a clip-path pointing at a gradient is ignored (the old Florida fault). */
export function seaClip(M, id) {
  const m = M.svg.match(/<clipPath id="[^"]*-land"><path d="([^"]*)"/), b = M.box ?? { x: 0, y: 0, w: 0, h: 0 };
  if (!m) return '';
  return `<defs><clipPath id="${id}-water"><path clip-rule="evenodd" d="M${b.x} ${b.y}h${b.w}v${b.h}h${-b.w}Z${m[1]}"/></clipPath></defs>`;
}
/** Put the live groups of current(s) (keys as passed to current / basinGyre, ':g' added) inside the sea clip. */
export function onSea(live, id, keys) {
  if (!live?.shape) return;
  for (const k of keys) live.attrs(live.shape(`${k}:g`, 'g'), { 'clip-path': `url(#${id}-water)` });
}

/** Heat given out by the sea: n thin wavy orange lines rising off the water from x..x+w at y, h tall, fading at the
 *  top; the dashes travel up and the waves sway (scene-local: the cast heatOut packets read as flames at map scale).
 *  o: n (3), h (40), narr ('heat'), alpha (1), delay (s before they grow in). */
export function heatLines(live, key, x, y, w, o = {}) {
  keep(live, o);
  const n = o.n ?? 3, h = o.h ?? 40, t = live.t, gid = `${key}-hg${Math.round(y)}`;
  const g = live.shape(`${key}:g`, 'g');
  live.attrs(g, { 'data-narr': o.narr ?? 'heat', style: `opacity:${r1(Math.min(1, Math.max(0, (t - (o.delay ?? 0)) / 0.6)) * (o.alpha ?? 1) * 100) / 100}` });
  live.shape(`${gid}:def`, 'g', { parent: g, html: `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="${r1(y)}" x2="0" y2="${r1(y - h)}">`
    + `<stop offset="0" style="stop-color:${COL.heat};stop-opacity:0.95"/><stop offset="0.7" style="stop-color:${COL.heat};stop-opacity:0.7"/><stop offset="1" style="stop-color:${COL.heat};stop-opacity:0"/></linearGradient>` });
  for (let i = 0; i < n; i++) {
    const x0 = x + ((i + 0.5) * w) / n, pts = [];
    for (let k = 0; k <= 12; k++) pts.push(`${r1(x0 + 3.5 * Math.sin(k * 0.95 - t * 3.2 + i * 1.7))} ${r1(y - (k * h) / 12)}`);
    const d = 'M' + pts.join('L');
    live.attrs(live.shape(`${key}:u${i}`, 'path', { parent: g }), { d, style: `fill:none;stroke:url(#${gid});stroke-width:6;stroke-linecap:round;stroke-linejoin:round;opacity:0.3` });
    live.attrs(live.shape(`${key}:l${i}`, 'path', { parent: g }), { d, style: `fill:none;stroke:url(#${gid});stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:12 7;stroke-dashoffset:${r1(t * 26 + i * 6)}` });
  }
}

/** A small round pin at a place. r: the disc radius (7.5). */
export function pin(at, tone, r = 7.5) {
  const [x, y] = at;
  return `<g><circle cx="${r1(x)}" cy="${r1(y + 1.5)}" r="${r + 1}" style="fill:${COL.ink};opacity:0.25"/>`
    + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" style="fill:${tone};stroke:var(--sim-bg-surface);stroke-width:3"/></g>`;
}

/** The sky strip behind a harbour picture (the caller paints sky first) and its rimmed frame. */
export function harbourFrame(b, id) {
  return `<defs><linearGradient id="${id}-sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.skyTop}"/><stop offset="1" style="stop-color:${COL.skyLow}"/></linearGradient>`
    + `<clipPath id="${id}-cl"><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="14"/></clipPath></defs>`
    + `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="14" style="fill:url(#${id}-sk)"/>`;
}
export function harbourRim(b) {
  return `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="14" style="fill:none;stroke:${COL.ink};stroke-width:3;opacity:0.55"/>`;
}
/** One clipped harbour picture: sky, cast harbour, rim. o: frozen, few, ship. */
export function harbourPic(b, id, o = {}) {
  return harbourFrame(b, id) + `<g clip-path="url(#${id}-cl)">${Cast.harbour(b.x, b.y, b.w, b.h, { ...o, id })}</g>` + harbourRim(b);
}

/** The ship group of a cast harbour (drawn alone, for a ship that moves). */
export function shipMarkup(b, id) {
  const a = Cast.harbour(b.x, b.y, b.w, b.h, { id, ship: false }), c = Cast.harbour(b.x, b.y, b.w, b.h, { id, ship: true });
  return c.slice(a.length - 4, c.length - 4);
}

/** A ship that sails along the quay and back (period 9 s; always in the picture), clipped to the harbour box.
 *  Needs harbourFrame(b, id) in the static svg (its clip). */
export function movingShip(live, key, b, id, t, o = {}) {
  const ph = ((t + (o.phase ?? 0)) % 9) / 9, u = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
  const dx = -b.w * 0.34 + b.w * 0.36 * u, bob = Math.sin(t * 2.4) * 1.2;
  const c = live.shape(`${key}:c`, 'g');
  live.attrs(c, { 'clip-path': `url(#${id}-cl)`, 'data-narr': o.narr ?? 'ship' });
  const s = live.shape(`${key}:s`, 'g', { parent: c, html: shipMarkup(b, id) });
  live.attrs(s, { transform: `translate(${r1(dx)} ${r1(bob)})` });
  if (o.alpha != null) live.attrs(c, { style: `opacity:${o.alpha}` });
  if (t < RUN) live.more();
}

/** A tag below a harbour picture (portrait: under it; landscape: under it too). */
export function nameTag(lay, b, text, tone) {
  return tag(b.x + b.w / 2, b.y + b.h + 24, text, { size: TAG, tone });
}
