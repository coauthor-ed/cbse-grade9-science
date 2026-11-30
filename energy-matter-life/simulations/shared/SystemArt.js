// SystemArt.js - the Earth-system world for this module: sky, Sun, cloud, snow peak, lake, grass, tree,
// soil, the Earth seen as a disc or a curved edge, parallel rays, a thermometer. No faces. No colour
// literals: every colour is a recipe over sim tokens, so canvas and SVG read the same art. Nothing
// here writes a word. Only batch A edits this file; ask, or write a local helper.
//
// Import everything from here. Scene needs: static COLOR_MAP = SYSTEM_COLOR_MAP (canvas); c = this.colors.
// Re-exported whole:
//   SkyArt.js    drawCloud drawSun drawEarthEdge drawSea drawLand drawHills drawRain drawThermometer
//                drawBarometer drawRainGauge drawWindVane drawBalloon drawAeroplane drawDhow
//                skyAt drawSkyColumn svgSkyGradient drawSunGlow svgSunGlow skyColour svgSkyColour
//                thermometerTop thermometerY  (each draw has an svg twin: svgCloud(x, y, s, o))
//   EarthArt.js  drawRock drawWater drawIce drawSnow drawSand drawSoil drawHotRock (outline pts, o)
//                drawBoulder drawTree drawGrass drawEarthSky svgEarthSky drawFlowArrow roughen smooth
//                earthColour svgEarthColour earthLabelBg
//   The header of each file is its manual.
// Added here, all (ctx, c, x, y, s, o) on canvas and (x, y, s, o) on SVG; o also takes rot, flip, alpha:
//   SnowPeak  middle of the foot; o.w (300) by o.h (220); snow 0..1 how far down the cap reaches, seed,
//             capOnly (draw the snow alone, so a scene can light rock and snow apart)
//   Lake      centre; o.w (260) by o.h (80); level 0..1 (bare shore shows as it falls), t, shore (true)
//   Ground    left end of the surface; o.w (300) by o.h (80); top 'grass' | 'snow' | 'sand' | 'rock' |
//             'road' | 'soil' | 'pale', topH (px, 14), seed. A slab with soil under the surface.
//   Globe     centre; o.R (120); ice 0..1 (polar cap size), lat [degrees...] (lines drawn on it),
//             air (true), tiltDeg (0, turns the pole line). A plain ocean disc: no land, so it can
//             never be read as a false map.
//   Rays      middle of the row of starts; o.span (200), n (7), dir (degrees, 90 straight down, 0 right),
//             len (number or one per ray), w (6), role ('sunRay'), head (true), t (seconds, moves a
//             bright dash down each ray). Every ray has the same direction: parallel by construction.
// SVG stage helpers beside this file (copied from atmosphere-climate, use them):
//   AirDraw.js     tx skyTx panel reading skyRect sunEdge windArrow hit btn bindActs creditPlate AIR_CSS
//   IndiaMapSvg.js loadIndia indiaView mapSvg mapEnd creditSvg mapText pinSvg: India only from the Survey layer
// SvgScene is 1:1 with screen px, so text stays readable at 390. Prefer it to a canvas scene.
// Pure helpers:
//   globePoint(x, y, R, latDeg, side)   a point on the rim of a Globe; side 1 right, -1 left
//   SYSTEM_COLOR_MAP, systemColour(c, role), svgSystemColour(role)   roles of SkyArt + EarthArt
import { GEO_COLOR_MAP } from 'simulations/base/kit/GeoLook.js';
import { skyColour, svgSkyColour } from './SkyArt.js';
import { earthColour, svgEarthColour } from './EarthArt.js';

export * from './SkyArt.js';
export * from './EarthArt.js';

export const SYSTEM_COLOR_MAP = GEO_COLOR_MAP;
export const systemColour = (c, role) => (ONLY_EARTH.has(role) ? earthColour(c, role) : skyColour(c, role));
export const svgSystemColour = (role) => (ONLY_EARTH.has(role) ? svgEarthColour(role) : svgSkyColour(role));
const ONLY_EARTH = new Set(['leaf', 'leafDark', 'leafLit', 'pine', 'pineDark', 'bark', 'barkDark', 'iceBody', 'iceShade', 'iceDeep', 'iceLit', 'skyTop', 'skyMid', 'skyLow', 'slate', 'slateDark', 'slateLit', 'soilTop', 'soilStone', 'sandLit']);

const b = (a, c, t) => ({ a, b: c, t });
const n1 = (v) => Math.round(v * 10) / 10;
const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${n1(p[0])} ${n1(p[1])}`).join('');
const closed = (pts) => `${line(pts)}Z`;
const circle = (x, y, r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
const ell = (x, y, rx, ry) => `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(2 * rx)} 0a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(-2 * rx)} 0Z`;
const rnd = (seed) => { let s = (seed * 2654435761 + 1) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

function paintCanvas(ctx, c, prims, x, y, s, o) {
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot * Math.PI / 180);
  ctx.scale(o.flip ? -s : s, s);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of prims) {
    const path = new Path2D(p.d), base = ctx.globalAlpha;
    if (p.a !== undefined) ctx.globalAlpha = base * p.a;
    if (p.f) { ctx.fillStyle = systemColour(c, p.f); ctx.fill(path); }
    if (p.s) { ctx.strokeStyle = systemColour(c, p.s); ctx.lineWidth = p.w ?? 2; ctx.stroke(path); }
    ctx.globalAlpha = base;
  }
  ctx.restore();
}
function paintSvg(prims, x, y, s, o) {
  const t = `translate(${n1(x)} ${n1(y)})${o.rot ? ` rotate(${n1(o.rot)})` : ''} scale(${o.flip ? -s : s} ${s})`;
  const body = prims.map((p) => {
    const st = [`fill:${p.f ? svgSystemColour(p.f) : 'none'}`];
    if (p.s) st.push(`stroke:${svgSystemColour(p.s)}`, `stroke-width:${p.w ?? 2}`, 'stroke-linecap:round', 'stroke-linejoin:round');
    if (p.a !== undefined) st.push(`opacity:${p.a}`);
    return `<path d="${p.d}" style="${st.join(';')}"/>`;
  }).join('');
  return `<g transform="${t}"${o.alpha !== undefined ? ` opacity="${o.alpha}"` : ''}>${body}</g>`;
}
const pair = (build) => [
  (ctx, c, x, y, s = 1, o = {}) => paintCanvas(ctx, c, build(o), x, y, s, o),
  (x, y, s = 1, o = {}) => paintSvg(build(o), x, y, s, o),
];

function snowPeak(o) {
  const w = o.w ?? 300, h = o.h ?? 220, r = rnd(o.seed ?? 4), snow = Math.max(0, Math.min(1, o.snow ?? 0.5));
  const px = -w * 0.04, L = [-w / 2, 0], R = [w / 2, 0], T = [px, -h];
  // The ridge line down the middle splits a lit face (left, key light) from a shaded face (right).
  const ridge = [T, [px + w * 0.05, -h * 0.72], [px - w * 0.02, -h * 0.5], [px + w * 0.07, -h * 0.26], [px + w * 0.02, 0]];
  const out = [
    { d: closed([L, [L[0] * 0.5, -h * 0.34], ...ridge, R]), f: 'rock' },
    { d: closed([...ridge, R, [w * 0.3, -h * 0.26], [w * 0.14, -h * 0.6]]), f: 'rockDark', a: 0.8 },
    { d: closed([[L[0] * 0.5, -h * 0.34], [px - w * 0.14, -h * 0.72], [px - w * 0.1, -h * 0.5], [-w * 0.26, -h * 0.16]]), f: 'rockLit', a: 0.6 },
  ];
  if (o.capOnly) out.length = 0;
  if (snow > 0.01) {
    // The cap edge is a zigzag at a height set by snow; it widens with the mountain.
    const yEdge = -h * (1 - 0.72 * snow), half = (u) => w * 0.5 * (u + 0.04);
    const u = (yEdge + h) / h, n = 7, pts = [T, [px + half(u) * 0.86, yEdge]];
    for (let i = 1; i < n; i++) { const t = i / n, ox = px + half(u) * 0.86 * (1 - 2 * t), oy = yEdge + (i % 2 ? h * 0.05 + r() * h * 0.05 : -r() * h * 0.03); pts.push([ox, oy]); }
    pts.push([px - half(u) * 0.86, yEdge]);
    out.push({ d: closed(pts), f: 'snow' });
    out.push({ d: closed([T, [px + half(u) * 0.86, yEdge], [px + half(u) * 0.3, yEdge + h * 0.05], [px + w * 0.03, -h * (1 - u * 0.4)]]), f: 'snowShade', a: 0.8 });
  }
  return out;
}
function lake(o) {
  const w = o.w ?? 260, h = o.h ?? 80, lv = Math.max(0, Math.min(1, o.level ?? 1)), t = o.t ?? 0, k = 0.5 + 0.5 * lv;
  const out = [];
  if (o.shore !== false) out.push({ d: ell(0, 3, w / 2, h / 2 + 2), f: 'sandDark' }, { d: ell(0, 0, w / 2, h / 2), f: 'sand' });
  const rx = w / 2 * 0.94 * k, ry = h / 2 * 0.9 * k;
  out.push({ d: ell(0, 0, rx, ry), f: 'seaMid' }, { d: ell(-rx * 0.06, -ry * 0.12, rx * 0.86, ry * 0.74), f: 'sea' });
  let ripple = '';
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.42, x = u * rx + Math.sin(t * 0.8 + i) * 4, y = (i % 2 ? 0.28 : -0.3) * ry; ripple += `M${n1(x - rx * 0.13)} ${n1(y)}q${n1(rx * 0.13)} -3 ${n1(rx * 0.26)} 0`; }
  out.push({ d: ripple, s: 'foam', w: 3, a: 0.75 });
  return out;
}
const GROUND_TOP = {
  grass: ['grass', 'grassDark'], snow: ['snow', 'snowShade'], sand: ['sand', 'sandDark'], rock: ['rock', 'rockDark'],
  road: [b('strata6', 'strata5', 0.2), 'strata6'], soil: ['soilDark', 'soilTop'], pale: [b('elevPeak', 'strata1', 0.34), b('elevPeak', 'strata5', 0.3)],
};
function ground(o) {
  const w = o.w ?? 300, h = o.h ?? 80, topH = o.topH ?? 14, r = rnd(o.seed ?? 9), [a, d] = GROUND_TOP[o.top ?? 'grass'];
  const out = [
    { d: closed([[0, 0], [w, 0], [w, h], [0, h]]), f: 'soil' },
    { d: closed([[0, h * 0.6], [w, h * 0.54], [w, h], [0, h]]), f: 'soilDark', a: 0.7 },
  ];
  let st = '';
  for (let i = 0; i < Math.floor(w / 40); i++) st += ell(r() * w, topH + 8 + r() * Math.max(4, h - topH - 16), 5 + r() * 5, 3 + r() * 2);
  out.push({ d: st, f: 'soilStone', a: 0.7 });
  out.push({ d: closed([[0, 0], [w, 0], [w, topH + 3], [0, topH + 3]]), f: d }, { d: closed([[0, 0], [w, 0], [w, topH], [0, topH]]), f: a });
  out.push({ d: line([[0, 1.5], [w, 1.5]]), s: b('elevPeak', 'strata1', 0.2), w: 3, a: 0.28 });
  return out;
}
/** The rim point of a Globe drawn at x, y, R. */
export function globePoint(x, y, R, latDeg, side = 1) {
  const a = latDeg * Math.PI / 180;
  return [x + side * R * Math.cos(a), y - R * Math.sin(a)];
}
function globe(o) {
  const R = o.R ?? 120, ice = Math.max(0, Math.min(1, o.ice ?? 0.5)), tilt = (o.tiltDeg ?? 0) * Math.PI / 180, out = [];
  if (o.air !== false) for (const [q, al] of [[1.1, 0.16], [1.065, 0.3], [1.03, 0.5]]) out.push({ d: circle(0, 0, R * q), f: 'airRim', a: al });
  out.push({ d: circle(0, 0, R), f: 'sea' });
  // One cushion shade, away from the top-left key light.
  const arc = (r0) => `M${n1(R * Math.cos(-0.5))} ${n1(R * Math.sin(-0.5))}A${R} ${R} 0 0 1 ${n1(R * Math.cos(2.1))} ${n1(R * Math.sin(2.1))}A${n1(r0)} ${n1(r0)} 0 0 0 ${n1(R * Math.cos(-0.5))} ${n1(R * Math.sin(-0.5))}Z`;
  out.push({ d: arc(R * 1.5), f: 'seaMid', a: 0.85 });
  out.push({ d: ell(-R * 0.36, -R * 0.42, R * 0.3, R * 0.2), f: 'foam', a: 0.2 });
  // Soft cloud bands, not land.
  let band = '';
  for (const [u, v, q] of [[-0.3, -0.05, 0.42], [0.3, 0.2, 0.34], [-0.1, 0.5, 0.3], [0.42, -0.42, 0.22]]) band += ell(u * R, v * R, q * R, q * R * 0.17) + ell((u + 0.1) * R, (v + 0.05) * R, q * R * 0.6, q * R * 0.12);
  out.push({ d: band, f: 'cloud', a: 0.7 });
  if (ice > 0.01) {
    const half = (26 * ice) * Math.PI / 180, cap = (sgn) => {
      const pts = [];
      for (let i = 0; i <= 28; i++) { const ph = half * (2 * i / 28 - 1) + tilt; pts.push([sgn * Math.sin(ph) * R, -sgn * Math.cos(ph) * R]); }
      return closed(pts);
    };
    out.push({ d: cap(1), f: 'snow' }, { d: cap(-1), f: 'snow' });
  }
  if (o.lat) {
    let d = '';
    for (const l of o.lat) { const [x, y] = [R * Math.cos(l * Math.PI / 180), -R * Math.sin(l * Math.PI / 180)]; d += line([[-x, y], [x, y]]); }
    out.push({ d, s: 'foam', w: 2.5, a: 0.6 });
  }
  return out;
}
function rays(o) {
  const span = o.span ?? 200, n = o.n ?? 7, dir = (o.dir ?? 90) * Math.PI / 180, w = o.w ?? 6, role = o.role ?? 'sunRay', t = o.t;
  const ux = Math.cos(dir), uy = Math.sin(dir), px = -uy, py = ux, out = [];
  let shaft = '', head = '', dash = '';
  for (let i = 0; i < n; i++) {
    const q = n === 1 ? 0 : i / (n - 1) - 0.5, x = px * q * span, y = py * q * span;
    const len = Array.isArray(o.len) ? o.len[i] : (o.len ?? 160), tip = len - (o.head === false ? 0 : w * 2.4);
    shaft += line([[x, y], [x + ux * tip, y + uy * tip]]);
    if (o.head !== false) {
      const ex = x + ux * len, ey = y + uy * len, hw = w * 1.7, bx = x + ux * tip, by = y + uy * tip;
      head += closed([[ex, ey], [bx + px * hw, by + py * hw], [bx - px * hw, by - py * hw]]);
    }
    if (t !== undefined) {
      const seg = len * 0.14, u = ((t * 0.5 + i * 0.37) % 1) * Math.max(1, tip - seg);
      dash += line([[x + ux * u, y + uy * u], [x + ux * (u + seg), y + uy * (u + seg)]]);
    }
  }
  out.push({ d: shaft, s: role, w });
  if (head) out.push({ d: head, f: role });
  if (dash) out.push({ d: dash, s: 'sunCore', w: w * 0.55 });
  return out;
}

const peakPair = pair(snowPeak);   export const drawSnowPeak = peakPair[0]; export const svgSnowPeak = peakPair[1];
const lakePair = pair(lake);       export const drawLake = lakePair[0];     export const svgLake = lakePair[1];
const groundPair = pair(ground);   export const drawGround = groundPair[0]; export const svgGround = groundPair[1];
const globePair = pair(globe);     export const drawGlobe = globePair[0];   export const svgGlobe = globePair[1];
const raysPair = pair(rays);       export const drawRays = raysPair[0];     export const svgRays = raysPair[1];
