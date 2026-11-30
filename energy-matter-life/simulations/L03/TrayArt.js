// TrayArt - L03 surface art shared by AlbedoBenchScene and AlbedoLedgerScene (no class, helpers only).
// Six surfaces with one albedo each: snow 0.85, ice 0.60, crushed rock 0.275 (Table 13.1 mids); light soil 0.35,
// black soil 0.10, sea water 0.08 (mids of the typical reference ranges used in AlbedoLedgerScene).
// tray(): a steel tray with a glass front in slight perspective, the filling seen on top and in depth through the
// glass. swatch(): a small flat square of the same material for a table row. Tokens only, light from the top left.
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { LAND, T, mixc } from '../shared/EmlCast.js';
import { tag } from '../shared/EmlFlow.js';

export const SURF = {
  snow: { name: 'Snow', albedo: 0.85, narr: 'snow' },
  ice: { name: 'Ice', albedo: 0.6, narr: 'ice' },
  rock: { name: 'Crushed rock', albedo: 0.275, narr: 'rock' },
  lightSoil: { name: 'Light soil', albedo: 0.35, narr: 'light' },
  blackSoil: { name: 'Black soil', albedo: 0.1, narr: 'black' },
  ocean: { name: 'Sea water', albedo: 0.08, narr: 'ocean' },
};
/** The surface whose albedo is nearest to a. */
export function nearestSurface(a) {
  let best = 'snow', d = 9;
  for (const [k, v] of Object.entries(SURF)) { const e = Math.abs(v.albedo - a); if (e < d - 1e-9) { d = e; best = k; } }
  return best;
}

const r1 = (v) => Math.round(v * 10) / 10;
const h = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const P = (pts) => `M${pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L')}Z`;
const STEEL = mixc(LAND.concrete, T('ice'), 70);

/** Colours of one surface: top (lit face), body, deep, rim. */
export function surfCols(kind) {
  const dark = mixc(T('strata-6', 94), LAND.soil, 82);
  switch (kind) {
    case 'snow': return { top: LAND.snow, body: mixc(LAND.snow, LAND.snowShade, 55), deep: LAND.snowShade, rim: shade(LAND.snowShade, 72) };
    case 'ice': { const c = mixc(LAND.ice, LAND.snow, 55); return { top: c, body: mixc(LAND.ice, LAND.water, 70), deep: shade(LAND.ice, 72), rim: shade(LAND.ice, 60) }; }
    case 'rock': return { top: LAND.rock, body: LAND.rockShade, deep: shade(LAND.rock, 58), rim: shade(LAND.rock, 50) };
    case 'lightSoil': { const c = mixc(LAND.sand, LAND.clay, 72); return { top: c, body: shade(c, 88), deep: shade(c, 70), rim: shade(c, 55) }; }
    case 'blackSoil': return { top: dark, body: shade(dark, 88), deep: shade(dark, 70), rim: shade(dark, 55) };
    default: return { top: mixc(LAND.water, LAND.deep, 45), body: LAND.deep, deep: shade(LAND.deep, 70), rim: shade(LAND.deep, 55) };
  }
}

/** Texture marks for a surface inside the quad (bl back-left, br back-right, fl front-left, fr front-right). */
function texture(kind, q, seed, n0) {
  const C = surfCols(kind), at = (u, v) => lerp(lerp(q.bl, q.br, u), lerp(q.fl, q.fr, u), v);
  const span = Math.hypot(q.fr[0] - q.fl[0], q.fr[1] - q.fl[1]), s = Math.max(0.5, span / 200);
  let o = '';
  const n = Math.round((n0 ?? 34) * Math.max(0.6, s));
  for (let i = 0; i < n; i++) {
    const u = 0.06 + 0.88 * h(seed + i * 3), v = 0.1 + 0.8 * h(seed + i * 3 + 1), [x, y] = at(u, v), k = 0.6 + 0.6 * v, z = h(seed + i * 7);
    if (kind === 'snow') {
      if (i % 3 === 0) o += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(14 * s * k)}" ry="${r1(4 * s * k)}" style="fill:${glossOf(C.top, 40)};opacity:0.9"/>`;
      else if (i % 3 === 1) o += `<ellipse cx="${r1(x)}" cy="${r1(y + 2)}" rx="${r1(12 * s * k)}" ry="${r1(3 * s * k)}" style="fill:${C.deep};opacity:0.35"/>`;
      else o += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(1.6 * k)}" style="fill:${glossOf(C.top, 20)}"/>`;
    } else if (kind === 'ice') {
      if (i % 4 === 0) o += `<path d="M${r1(x)} ${r1(y)}l${r1(16 * s * k)} ${r1(-3 * s)}l${r1(9 * s * k)} ${r1(5 * s)}" style="fill:none;stroke:${glossOf(C.top, 30)};stroke-width:1.6;stroke-linecap:round;opacity:0.9"/>`;
      else if (i % 4 === 1) o += `<path d="M${r1(x)} ${r1(y)}l${r1(-12 * s * k)} ${r1(4 * s)}" style="fill:none;stroke:${C.deep};stroke-width:1.4;opacity:0.55"/>`;
    } else if (kind === 'rock') {
      const r = (3 + 4 * z) * s * k, col = i % 3 === 0 ? LAND.rockLit : i % 3 === 1 ? LAND.rock : LAND.rockShade;
      o += `<path d="${P([[x - r, y + r * 0.3], [x - r * 0.4, y - r * 0.6], [x + r * 0.7, y - r * 0.5], [x + r, y + r * 0.4], [x, y + r * 0.7]])}" style="fill:${col};stroke:${shade(LAND.rock, 50)};stroke-width:1.2;stroke-linejoin:round"/>`;
    } else if (kind === 'ocean') {
      if (i % 2 === 0) { const w = 18 * s * k; o += `<path d="M${r1(x - w)} ${r1(y)}q${r1(w / 2)} ${r1(-4 * k)} ${r1(w)} 0t${r1(w)} 0" style="fill:none;stroke:${glossOf(C.top, 45)};stroke-width:${r1(1.4 + k)};stroke-linecap:round;opacity:0.8"/>`; }
    } else {
      const r = (1.6 + 2.6 * z) * k, col = i % 2 ? glossOf(C.top, 70) : shade(C.top, 70);
      o += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(r * 1.3)}" ry="${r1(r)}" style="fill:${col};opacity:0.9"/>`;
    }
  }
  return o;
}

/** tray(cx, y, w, kind, o) -> { svg, surf: { x0, x1, y, cx }, bottom }. y = the back edge of the rim.
 *  o: id (unique per svg), depth (front height), narr (data-narr of the group). */
export function tray(cx, y, w, kind, o = {}) {
  const C = surfCols(kind), id = o.id ?? `tr${Math.round(cx)}`, d = w * 0.24, D = o.depth ?? w * 0.3, bw = w * 0.86;
  const BL = [cx - bw / 2, y], BR = [cx + bw / 2, y], FL = [cx - w / 2, y + d], FR = [cx + w / 2, y + d];
  const FLb = [FL[0] + 3, y + d + D], FRb = [FR[0] - 3, y + d + D], rim = 7;
  const iq = { bl: [BL[0] + rim, BL[1] + 3], br: [BR[0] - rim, BR[1] + 3], fl: [FL[0] + rim, FL[1] - 2], fr: [FR[0] - rim, FR[1] - 2] };
  let s = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${C.body}"/><stop offset="1" style="stop-color:${C.deep}"/></linearGradient>`
    + `<linearGradient id="${id}-l" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" style="stop-color:${glossOf(C.top, 55)};stop-opacity:0.55"/><stop offset="0.5" style="stop-color:${C.top};stop-opacity:0"/><stop offset="1" style="stop-color:${C.deep};stop-opacity:0.4"/></linearGradient></defs>`;
  // contact shadow
  s += `<ellipse cx="${r1(cx + 6)}" cy="${r1(y + d + D + 3)}" rx="${r1(w * 0.56)}" ry="${r1(Math.max(5, w * 0.05))}" style="fill:${T('strata-6', 90)};opacity:0.28"/>`;
  // steel rim (top), then the filling inside it
  s += `<path d="${P([BL, BR, FR, FL])}" style="fill:${STEEL};stroke:${shade(STEEL, 50)};stroke-width:2.5;stroke-linejoin:round"/>`;
  let top = P([iq.bl, iq.br, iq.fr, iq.fl]);
  if (kind === 'snow') {
    // the snow is heaped: a soft mounded back edge above the rim
    const m = (u) => lerp(iq.bl, iq.br, u), hb = w * 0.07;
    let p = `M${r1(iq.fl[0])} ${r1(iq.fl[1])}L${r1(iq.bl[0])} ${r1(iq.bl[1])}`;
    for (let i = 0; i < 4; i++) { const a = m(i / 4), b = m((i + 1) / 4), mx = (a[0] + b[0]) / 2; p += `Q${r1(mx)} ${r1(a[1] - hb * (0.7 + 0.5 * h(i + 3)))} ${r1(b[0])} ${r1(b[1])}`; }
    top = `${p}L${r1(iq.fr[0])} ${r1(iq.fr[1])}Z`;
  }
  s += `<path d="${top}" style="fill:${C.top};stroke:${C.rim};stroke-width:2;stroke-linejoin:round"/>`;
  s += texture(kind, iq, (o.seed ?? 3) * 31, o.marks);
  s += `<path d="${top}" style="fill:url(#${id}-l)"/>`;
  // front: glass panel showing the filling in depth, darker lower down
  const gy = FL[1] + 2;
  s += `<path d="${P([[FL[0], gy], [FR[0], gy], FRb, FLb])}" style="fill:url(#${id}-g);stroke:${C.rim};stroke-width:2"/>`;
  if (kind === 'ocean' || kind === 'ice') {
    for (let i = 0; i < 6; i++) s += `<circle cx="${r1(FL[0] + 14 + h(i + 40) * (w - 28))}" cy="${r1(gy + 8 + h(i + 60) * (D - 16))}" r="${r1(1.5 + 2 * h(i + 70))}" style="fill:none;stroke:${glossOf(C.body, 45)};stroke-width:1.3;opacity:0.7"/>`;
  } else {
    for (let i = 0; i < 14; i++) {
      const x = FL[0] + 10 + h(i + 80) * (w - 20), yy = gy + 6 + h(i + 90) * (D - 12), r = (kind === 'rock' ? 3 : 1.6) + 2.4 * h(i + 99);
      s += `<ellipse cx="${r1(x)}" cy="${r1(yy)}" rx="${r1(r * 1.3)}" ry="${r1(r)}" style="fill:${i % 2 ? glossOf(C.body, 75) : shade(C.deep, 75)};opacity:0.85"/>`;
    }
    s += `<path d="M${r1(FL[0] + 4)} ${r1(gy + D * 0.35)}Q${r1(cx)} ${r1(gy + D * 0.42)} ${r1(FR[0] - 4)} ${r1(gy + D * 0.33)}" style="fill:none;stroke:${shade(C.body, 78)};stroke-width:1.6;opacity:0.6"/>`;
  }
  // glass gloss and steel frame posts and rail
  s += `<path d="M${r1(FL[0] + 12)} ${r1(gy + 6)}L${r1(FL[0] + 28)} ${r1(gy + D - 6)}" style="stroke:${glossOf(STEEL, 30)};stroke-width:4;stroke-linecap:round;opacity:0.55"/>`;
  s += `<path d="M${r1(FL[0])} ${r1(gy - 2)}L${r1(FLb[0])} ${r1(FLb[1])}H${r1(FRb[0])}L${r1(FR[0])} ${r1(gy - 2)}" style="fill:none;stroke:${shade(STEEL, 62)};stroke-width:6;stroke-linejoin:round;stroke-linecap:round"/>`;
  s += `<path d="M${r1(FL[0])} ${r1(FL[1])}H${r1(FR[0])}" style="stroke:${glossOf(STEEL, 50)};stroke-width:3;stroke-linecap:round"/>`;
  const sy = (iq.bl[1] + iq.fl[1]) / 2;
  return { svg: o.narr ? `<g data-narr="${o.narr}">${s}</g>` : s, surf: { x0: iq.fl[0], x1: iq.fr[0], y: sy, cx }, bottom: y + d + D, front: FL[1] };
}

/** swatch(x, y, size, kind, id): a small flat square of the material, rounded, lit top-left corner, darker rim. */
export function swatch(x, y, sz, kind, id) {
  const C = surfCols(kind), q = { bl: [x, y], br: [x + sz, y], fl: [x, y + sz], fr: [x + sz, y + sz] };
  return `<defs><clipPath id="${id}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(sz)}" height="${r1(sz)}" rx="${r1(sz * 0.22)}"/></clipPath></defs>`
    + `<rect x="${r1(x + 2)}" y="${r1(y + 4)}" width="${r1(sz)}" height="${r1(sz)}" rx="${r1(sz * 0.22)}" style="fill:${shade(C.deep, 70)}"/>`
    + `<g clip-path="url(#${id})"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(sz)}" height="${r1(sz)}" style="fill:${C.top}"/>${texture(kind, q, 11 + sz, 12)}`
    + `<path d="M${r1(x)} ${r1(y + sz)}L${r1(x + sz)} ${r1(y + sz * 0.45)}V${r1(y + sz)}Z" style="fill:${C.deep};opacity:0.35"/></g>`
    + `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(sz)}" height="${r1(sz)}" rx="${r1(sz * 0.22)}" style="fill:none;stroke:${C.rim};stroke-width:2.5"/>`
    + `<path d="M${r1(x + sz * 0.2)} ${r1(y + 4)}H${r1(x + sz * 0.6)}" style="stroke:${glossOf(C.top, 40)};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`;
}

/** tagBesideBand(from, to, w, rLen, text, o): a word plate beside the reflected part of a sunBand (same from, to,
 *  w and reflectLen as the band), never on its rays or on the incoming band, with a short leader to the band edge.
 *  Tries spots along both sides of the reflected band and past its tips; takes the first one clear of both bands,
 *  of o.avoid rects [[x0, y0, x1, y1]] and inside o.box [x0, y0, x1, y1]. o: size (24), tone, narr, spots (centres to
 *  try first, leader to the band tip). */
export function tagBesideBand(from, to, w, rLen, text, o = {}) {
  const size = o.size ?? 24, tw = size * 0.56 * String(text).length + 22, th = size * 1.48;
  const dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const rx = ux, ry = -uy, nx = -ry, ny = rx, px = -uy, py = ux, hw = w / 2 + 18;
  const foot = (w / 2) / Math.max(0.2, Math.abs(uy)) + 8;
  const f0 = [from[0] - ux * 24, from[1] - uy * 24];
  const inQ = [[f0[0] + px * hw, f0[1] + py * hw], [f0[0] - px * hw, f0[1] - py * hw], [to[0] - foot, to[1]], [to[0] + foot, to[1]]];
  const a0 = [to[0] - foot, to[1]], a1 = [to[0] + foot, to[1]];
  const outQ = [a0, a1, [a1[0] + rx * (rLen + 10), a1[1] + ry * (rLen + 10)], [a0[0] + rx * (rLen + 10), a0[1] + ry * (rLen + 10)]];
  // corners in order round their centre, so each quad is convex whichever way the band points
  const ring = (P) => { const cx = P.reduce((v, q) => v + q[0], 0) / P.length, cy = P.reduce((v, q) => v + q[1], 0) / P.length; return P.slice().sort((A, B) => Math.atan2(A[1] - cy, A[0] - cx) - Math.atan2(B[1] - cy, B[0] - cx)); };
  inQ.splice(0, 4, ...ring(inQ)); outQ.splice(0, 4, ...ring(outQ));
  const box = o.box ?? [4, 4, 1e4, 1e4], avoid = o.avoid ?? [];
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const hits = (cx, cy) => {
    let n = 0;
    for (let i = 0; i <= 6; i++) for (let k = 0; k <= 2; k++) {
      const x = cx - tw / 2 + tw * i / 6, y = cy - th / 2 + th * k / 2;
      if (inPoly(x, y, inQ) || inPoly(x, y, outQ) || avoid.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) n++;
    }
    return n;
  };
  const clampP = ([x, y]) => [Math.max(box[0] + tw / 2, Math.min(box[2] - tw / 2, x)), Math.max(box[1] + th / 2, Math.min(box[3] - th / 2, y))];
  const ext = (ax, ay) => Math.abs(tw / 2 * ax) + Math.abs(th / 2 * ay);
  const tip0 = [to[0] + rx * rLen, to[1] + ry * rLen];
  const cands = (o.spots ?? []).map((P) => ({ P: [P[0], P[1]], E: tip0 }));
  for (const k of [0.55, 0.8, 0.3, 1]) for (const sd of [1, -1]) {
    const C = [to[0] + rx * rLen * k, to[1] + ry * rLen * k], off = w / 2 + 12 + ext(nx, ny);
    cands.push({ P: [C[0] + sd * nx * off, C[1] + sd * ny * off], E: [C[0] + sd * nx * (w / 2 + 4), C[1] + sd * ny * (w / 2 + 4)] });
  }
  const tip = [to[0] + rx * rLen, to[1] + ry * rLen], te = ext(rx, ry) + 14;
  cands.push({ P: [tip[0] + rx * te, tip[1] + ry * te], E: tip });
  let best = null;
  for (const c of cands) { c.P = clampP(c.P); c.n = hits(c.P[0], c.P[1]); if (!best || c.n < best.n) best = c; if (c.n === 0) break; }
  const [X, Y] = best.P, E = best.E;
  const Q = [Math.max(X - tw / 2, Math.min(X + tw / 2, E[0])), Math.max(Y - th / 2, Math.min(Y + th / 2, E[1]))];
  const lead = Math.hypot(Q[0] - E[0], Q[1] - E[1]) > 8
    ? `<path d="M${r1(E[0])} ${r1(E[1])}L${r1(Q[0])} ${r1(Q[1])}" style="fill:none;stroke:${o.tone ?? 'var(--sim-stroke)'};stroke-width:3;stroke-linecap:round"/>` : '';
  return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}>${lead}${tag(X, Y, text, { size, tone: o.tone })}</g>`;
}
