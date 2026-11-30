/**
 * EmlCast - land, places, plants and living things for the energy-matter-life bundle.
 * SVG string builders in design px (680-wide frame), tokens only. Every main form has a lit
 * side (light from the top left), a shade side, an ink rim of its own darker tone and an inner
 * line or texture. Land is drawn from a top line down: the caller paints the sky (EmlFlow).
 * People and animals are kit SimFigure / SimAnimal canvas painters on spriteLayer(scene).
 * Manual: EmlCast.md. ASCII only.
 */
import { chip, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { loadColors, mix } from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureFor } from 'simulations/base/kit/SimFigure.js';
import { drawAnimal, animalLook } from 'simulations/base/kit/SimAnimal.js';
import { ribbon, fallLine } from './EmlFlow.js';
export { fallLine };

// ---- small helpers ---------------------------------------------------------------------------
const f = (v) => (Math.round(v * 10) / 10).toString();
const V = (t) => `var(--sim-${t})`;
/** A land tone: the token, drawn a little towards the page so dark theme reads as night. */
export const T = (t, k = 86) => `color-mix(in oklab, var(--sim-${t}) ${k}%, var(--sim-bg-deep))`;
export const mixc = (a, b, k) => `color-mix(in oklab, ${a} ${k}%, ${b})`;
const rimOf = (c) => shade(c, 52);
const hash = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const line = (pts, close) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + (close ? 'Z' : '');
/** A smooth path through points (Catmull-Rom as cubic curves). */
export function smooth(pts, close = false) {
  if (pts.length < 3) return line(pts, close);
  const n = pts.length, P = (i) => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), e = P(i + 2);
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (close ? 'Z' : '');
}
const path = (d, col, o = {}) => `<path d="${d}" style="fill:${col};${o.rim === false ? '' : `stroke:${o.rim ?? rimOf(col)};stroke-width:${o.w ?? 2.5};stroke-linejoin:round;`}${o.op != null ? `opacity:${o.op};` : ''}"/>`;
const strokeP = (d, col, w, o = {}) => `<path d="${d}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round${o.op != null ? `;opacity:${o.op}` : ''}${o.dash ? `;stroke-dasharray:${o.dash}` : ''}"/>`;
const circ = (x, y, r, col, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" style="fill:${col};${o.rim === false ? '' : `stroke:${o.rim ?? rimOf(col)};stroke-width:${o.w ?? 2};`}${o.op != null ? `opacity:${o.op}` : ''}"/>`;
const ell = (x, y, rx, ry, col, o = {}) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" style="fill:${col};${o.rim === false ? '' : `stroke:${o.rim ?? rimOf(col)};stroke-width:${o.w ?? 2};`}${o.op != null ? `opacity:${o.op}` : ''}"/>`;
const rect = (x, y, w, h, col, o = {}) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${o.r ?? 3}" style="fill:${col};${o.rim === false ? '' : `stroke:${o.rim ?? rimOf(col)};stroke-width:${o.w ?? 2};`}${o.op != null ? `opacity:${o.op}` : ''}"/>`;
const G = (id, body, extra = '') => `<g class="ec-land" data-narr="${id}"${extra}>${body}</g>`;
/** Night class without a narr id (dark theme dims .ec-land; nested ones are reset in CAST_CSS). */
const LG = (body) => `<g class="ec-land">${body}</g>`;

/** Named land colours (night in dark theme through T). */
export const LAND = {
  rock: T('elev-high'), rockLit: glossOf(T('elev-high'), 72), rockShade: shade(T('elev-high'), 70),
  snow: T('elev-peak', 94), snowShade: mixc(T('ice'), V('strata-5'), 78),
  grass: T('elev-low'), dryGrass: T('elev-mid'), soil: T('strata-2'), sand: T('strata-1'), clay: T('strata-3'),
  stone: T('strata-5'), dark: T('strata-6'), water: T('sea-shallow'), deep: T('sea-deep'), ice: T('ice'),
  leaf: mixc(T('chloro'), T('elev-low'), 45), pine: mixc(T('chloro'), T('strata-6'), 52), bark: T('strata-3'),
  concrete: mixc(T('strata-5'), T('elev-peak'), 42), glass: mixc(T('sea-deep'), T('sea-shallow'), 55),
};

/** Soft contact shadow under a thing standing at (x, gy), w wide. */
export function shadow(x, gy, w, o = {}) {
  return `<ellipse cx="${f(x)}" cy="${f(gy + 1)}" rx="${f(w / 2)}" ry="${f(Math.max(3, w * 0.07))}" style="fill:${V('strata-6')};opacity:${o.op ?? 0.22}"/>`;
}

/** A 26 px tag beside (x, y), off the subject: side right | left | above | below. o: gap, tone, cls */
export function tagBeside(x, y, text, side = 'right', o = {}) {
  const g = o.gap ?? 12, opt = { tone: o.tone ?? 'plain', cls: `ec-tag ${o.cls ?? ''}`.trim() };
  if (side === 'left') return chip(text, x - g, y, { ...opt, align: 'right' });
  if (side === 'above') return chip(text, x, y - g - 18, opt);
  if (side === 'below') return chip(text, x, y + g + 18, opt);
  return chip(text, x + g, y, { ...opt, align: 'left' });
}

/** Scene CSS for the cast: tag size and dimming. Add to the scene's css(). */
export const CAST_CSS = `
.sv-chip.ec-tag { font-size: 26px; padding: 2px 14px; line-height: 1.2; }
svg [data-narr] { transition: opacity 0.35s ease; }
html[data-theme="dark"] .ec-land { filter: brightness(0.72) saturate(0.85); }
:host-context([data-theme="dark"]) .ec-land { filter: brightness(0.72) saturate(0.85); }
html[data-theme="dark"] .ec-land .ec-land { filter: none; }
:host-context([data-theme="dark"]) .ec-land .ec-land { filter: none; }
`;
/** D29n helper: a style element that dims every data-narr group except ids (put it in the svg). */
export function focusCss(ids, k = 0.28) {
  const not = ids.map((i) => `:not([data-narr="${i}"])`).join('');
  return `<style>svg [data-narr]${not} { opacity: ${k}; }</style>`;
}

// ---- grass and blades --------------------------------------------------------------------------
function blades(x0, x1, yAt, n, h, col, seed = 1) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * ((i + hash(i, seed) * 0.8) / n), y = yAt(x) + hash(i, seed + 3) * 4, k = h * (0.6 + 0.6 * hash(i, seed + 7));
    d += `M${f(x - 3)} ${f(y)}Q${f(x - 2)} ${f(y - k * 0.6)} ${f(x - 5)} ${f(y - k)}M${f(x)} ${f(y)}Q${f(x + 1)} ${f(y - k * 0.7)} ${f(x + 3)} ${f(y - k * 1.1)}`;
  }
  return strokeP(d, col, 2.2);
}

/** A grass clump at (x, gy), h tall. */
export function grassClump(x, gy, h = 30, o = {}) { return LG(grassClumpRaw(x, gy, h, o)); }
function grassClumpRaw(x, gy, h, o) {
  const col = o.col ?? LAND.grass;
  let back = '', front = '';
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.3, tx = x + Math.sin(a) * h * 0.7, ty = gy - Math.cos(a) * h * (0.75 + 0.25 * hash(i, 9));
    const d = `M${f(x + a * 5 - 3)} ${f(gy)}Q${f(x + a * 8)} ${f(gy - h * 0.5)} ${f(tx)} ${f(ty)}Q${f(x + a * 8 + 3)} ${f(gy - h * 0.45)} ${f(x + a * 5 + 3)} ${f(gy)}Z`;
    if (i % 2) back += path(d, shade(col, 78), { w: 1.6 }); else front += path(d, col, { w: 1.6 });
  }
  return back + front + strokeP(`M${f(x - h * 0.15)} ${f(gy - h * 0.35)}l${f(-h * 0.08)} ${f(-h * 0.3)}`, glossOf(col, 60), 2, { op: 0.8 });
}

// ---- peaks -----------------------------------------------------------------------------------
/** One snow peak: body, shade face, strata, snow cap clipped to the body. Returns { rock, snow, snowY, ridge }. */
function peak(id, tip, xl, xr, by, snow, seed, po = {}) {
  const L = [], R = [];
  for (let i = 0; i <= 6; i++) { const u = i / 6; L.push([xl + (tip[0] - xl) * u + (i && i < 6 ? (hash(i, seed) - 0.5) * 18 : 0), by + (tip[1] - by) * Math.pow(u, 0.9) + (i && i < 6 ? (hash(i, seed + 2) - 0.5) * 16 : 0)]); }
  for (let i = 1; i <= 6; i++) { const u = i / 6; R.push([tip[0] + (xr - tip[0]) * u + (i < 6 ? (hash(i, seed + 5) - 0.5) * 16 : 0), tip[1] + (by - tip[1]) * Math.pow(u, 1.1) + (i < 6 ? (hash(i, seed + 6) - 0.5) * 14 : 0)]); }
  const body = [...L, ...R];
  const spine = [tip, [tip[0] + (xr - tip[0]) * 0.12 + 6, tip[1] + (by - tip[1]) * 0.35], [tip[0] + (xr - tip[0]) * 0.05, tip[1] + (by - tip[1]) * 0.7], [tip[0] + (xr - tip[0]) * 0.18, by]];
  const shadeFace = [...spine, ...R.slice().reverse().slice(0, R.length)].reverse();
  const bd = line(body, true);
  let rock = `<defs><clipPath id="${id}b"><path d="${bd}"/></clipPath><clipPath id="${id}s"><path d="${line([tip, ...R, [xr, by], ...spine.slice().reverse()], true)}"/></clipPath></defs>`;
  rock += path(bd, LAND.rock, { rim: false });
  rock += `<g clip-path="url(#${id}b)">`;
  rock += path(line([tip, ...R, [xr, by + 4], ...spine.slice().reverse()], true), LAND.rockShade, { rim: false });
  // strata only on the bare rock band low on the face: a few short, tilted, broken ledges
  let sd = '', sl = '';
  for (let k = 0; k < 3; k++) {
    const v = 0.66 + k * 0.1, yb = tip[1] + (by - tip[1]) * v, half = (xr - xl) * (0.18 + 0.32 * v);
    for (let j = 0; j < 4; j++) {
      if (hash(k * 5 + j, seed + 11) < 0.3) continue;
      const xa = tip[0] - half + 2 * half * (j / 4 + 0.03 + hash(j, seed + k) * 0.05), len = 2 * half * (0.12 + 0.08 * hash(j + k, seed + 2)), ya = yb + (xa - tip[0]) * 0.09;
      sd += `M${f(xa)} ${f(ya)}l${f(len)} ${f(len * 0.09 + 2)}`; sl += `M${f(xa + 2)} ${f(ya + 3.5)}l${f(len - 4)} ${f(len * 0.09 + 2)}`;
    }
  }
  rock += strokeP(sd, shade(LAND.rock, 58), 2.6, { op: 0.6 }) + strokeP(sl, LAND.rockLit, 1.6, { op: 0.55 });
  rock += strokeP(line(spine.slice(0, 3)), LAND.rockLit, 3, { op: 0.7 });
  rock += '</g>' + path(bd, 'none', { rim: shade(LAND.rock, 45), w: 3 });
  let snowSvg = '', snowY = by;
  if (snow > 0.02) {
    snowY = tip[1] + (by - tip[1]) * (0.1 + 0.62 * snow);
    const edge = [];
    for (let i = 0; i <= 12; i++) { const x = xl + (xr - xl) * i / 12; edge.push([x, snowY + (i % 2 ? 16 : -6) * (0.6 + hash(i, seed + 9)) - Math.abs(x - tip[0]) * 0.18]); }
    const sd2 = line([[xl - 10, tip[1] - 10], ...edge, [xr + 10, tip[1] - 10]], true);
    const sSh = po.blue ? mixc(LAND.snowShade, T('sea-shallow'), 62) : LAND.snowShade;
    snowSvg = `<g clip-path="url(#${id}b)">${path(sd2, LAND.snow, { rim: false })}<g clip-path="url(#${id}s)">${path(sd2, sSh, { rim: false })}</g>`
      + strokeP(line(edge), shade(LAND.snowShade, 80), 2.5, { op: 0.6 }) + '</g>';
  }
  return { rock, snow: snowSvg, snowY, body };
}

// ---- landscape -------------------------------------------------------------------------------
/**
 * landscape(o) -> { svg, ...anchors }. o: { kind: valley|slope|plain|coast|sea, x=0, y (top of land),
 * w=680, h, id (unique per svg), seed, and the kind's params (see EmlCast.md) }.
 */
export function landscape(o = {}) {
  const k = o.kind ?? 'valley';
  const b = { x: o.x ?? 0, y: o.y ?? 0, w: o.w ?? 680, h: o.h ?? 400, id: o.id ?? 'ec', seed: o.seed ?? 1 };
  const fn = { valley, slope, plain, coast, sea }[k];
  if (!fn) throw new Error(`landscape: unknown kind "${k}" (valley slope plain coast sea)`);
  const r = fn(b, o);
  r.svg = `<g class="ec-land">${r.svg}</g>`;
  return r;
}

function valley(b, o) {
  const { x, y, w, h, id } = b, snow = o.snow ?? 1, lake = o.lake ?? 1, grass = o.grass ?? 1;
  const by = y + h * 0.6;
  const pR = peak(`${id}pR`, [x + w * 0.75, y + h * 0.06], x + w * 0.4, x + w * 1.06, by, snow, b.seed + 4);
  const pL = peak(`${id}pL`, [x + w * 0.28, y], x - w * 0.06, x + w * 0.66, by + 4, snow, b.seed);
  // the rock face and gullies (snow melt runs down them to the lake)
  const lc = [x + w * 0.47, y + h * 0.72], rxF = w * 0.31, ryF = h * 0.075, kL = 0.55 + 0.45 * lake;
  const gullies = [
    [[x + w * 0.2, pL.snowY + 8], [x + w * 0.26, y + h * 0.5], [x + w * 0.3, y + h * 0.6], [lc[0] - rxF * kL * 0.7, lc[1] - ryF * kL * 0.6]],
    [[x + w * 0.36, pL.snowY + 4], [x + w * 0.4, y + h * 0.52], [x + w * 0.44, y + h * 0.6], [lc[0] - rxF * kL * 0.1, lc[1] - ryF * kL * 0.95]],
    [[x + w * 0.7, pR.snowY + 8], [x + w * 0.66, y + h * 0.52], [x + w * 0.62, y + h * 0.6], [lc[0] + rxF * kL * 0.5, lc[1] - ryF * kL * 0.8]],
  ];
  const bandTop = []; for (let i = 0; i <= 10; i++) { const u = i / 10; bandTop.push([x + w * u, y + h * (0.53 + 0.04 * Math.sin(u * 7 + b.seed)) + (u > 0.4 && u < 0.6 ? h * 0.03 : 0)]); }
  const band = smooth([[x - 4, y + h * 0.75], ...bandTop, [x + w + 4, y + h * 0.75]]);
  const meadowCol = mixc(LAND.grass, LAND.sand, Math.round(25 + 75 * grass));
  let rock = pR.rock + pL.rock;
  rock += path(band + 'Z', mixc(LAND.rock, LAND.dryGrass, 55));
  let ledges = '';
  for (let i = 0; i < 6; i++) { const cx = x + w * (0.04 + i * 0.17 + hash(i, 3) * 0.04), cy = y + h * (0.6 + hash(i, 4) * 0.04); ledges += `M${f(cx)} ${f(cy)}l${f(w * 0.07)} ${f(h * 0.008)}`; }
  rock += strokeP(ledges, shade(LAND.rock, 60), 2.2, { op: 0.45 });
  rock += strokeP(smooth(bandTop), glossOf(LAND.dryGrass, 55), 3, { op: 0.8 });
  let gl = '';
  // shallow grooves: a soft dark bed, a darker centre line, a lit far edge (light from the top left)
  for (const g of gullies) gl += strokeP(smooth(g), shade(LAND.rock, 72), 9, { op: 0.35 }) + strokeP(smooth(g), shade(LAND.rock, 55), 2.6, { op: 0.6 })
    + strokeP(smooth(g.map((p) => [p[0] + 4.5, p[1] + 1])), LAND.rockLit, 2, { op: 0.7 });
  // meadow
  const top = []; for (let i = 0; i <= 12; i++) { const u = i / 12; top.push([x + w * u, y + h * (0.66 + 0.035 * Math.sin(u * 5 + 1 + b.seed))]); }
  const yAt = (xx) => { const u = Math.max(0, Math.min(1, (xx - x) / w)); return y + h * (0.66 + 0.035 * Math.sin(u * 5 + 1 + b.seed)); };
  let mead = path(smooth([[x - 4, y + h + 4], ...top, [x + w + 4, y + h + 4]]) + 'Z', meadowCol);
  mead += ell(x + w * 0.2, y + h * 0.76, w * 0.22, h * 0.05, glossOf(meadowCol, 72), { rim: false, op: 0.7 });
  mead += ell(x + w * 0.85, y + h * 0.95, w * 0.25, h * 0.07, shade(meadowCol, 85), { rim: false, op: 0.4 });
  // lake
  const blob = (kx) => { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; p.push([lc[0] + Math.cos(a) * rxF * kx * (1 + 0.06 * Math.sin(a * 3 + 1)), lc[1] + ryF * (1 - 0.6 * (1 - lake)) * 0 + Math.sin(a) * ryF * kx * (1 + 0.1 * Math.cos(a * 2))]); } return smooth(p, true); };
  let lk = '';
  if (o.oldShore) lk += path(blob(1.02), mixc(LAND.soil, LAND.sand, 50), { rim: false }) + strokeP(blob(1.02), shade(LAND.soil, 60), 2.4, { dash: '8 7' })
    + strokeP(`M${f(lc[0] - rxF * 0.8)} ${f(lc[1] + ryF * 0.5)}l14 -4l10 6M${f(lc[0] + rxF * 0.6)} ${f(lc[1] - ryF * 0.6)}l12 5l9 -3`, shade(LAND.soil, 60), 1.8, { op: 0.7 });
  const shore = path(blob(kL * 1.09), LAND.sand, { rim: false });
  lk += `<g data-narr="shore">${shore}</g>`;
  lk += path(blob(kL), LAND.water, { rim: shade(LAND.water, 55), w: 3 });
  lk += ell(lc[0] + rxF * kL * 0.08, lc[1] + ryF * kL * 0.15, rxF * kL * 0.6, ryF * kL * 0.45, mixc(LAND.water, LAND.deep, 55), { rim: false });
  lk += strokeP(`M${f(lc[0] - rxF * kL * 0.6)} ${f(lc[1] - ryF * kL * 0.45)}q${f(rxF * kL * 0.4)} -6 ${f(rxF * kL * 0.75)} -2`, glossOf(LAND.water, 50), 3, { op: 0.8 });
  let rip = ''; for (let i = 0; i < 4; i++) { const rx0 = lc[0] + rxF * kL * (-0.4 + i * 0.25), ry0 = lc[1] + ryF * kL * (0.1 + (i % 2) * 0.3); rip += `M${f(rx0)} ${f(ry0)}q8 -4 16 0q8 4 16 0`; }
  lk += strokeP(rip, glossOf(LAND.water, 40), 2, { op: 0.75 });
  // foreground rocks and blades
  let rocks = '';
  for (const [u, v, s] of [[0.06, 0.95, 1.1], [0.16, 0.99, 0.7], [0.93, 0.85, 0.9], [0.7, 1.0, 0.8]]) rocks += boulder(x + w * u, y + h * v, 34 * s);
  const bl = blades(x, x + w, (xx) => Math.max(yAt(xx) + 10, (xx > lc[0] - rxF * kL * 1.1 && xx < lc[0] + rxF * kL * 1.1) ? lc[1] + ryF * kL * 1.2 : 0), Math.round(30 + 120 * grass), 6 + 8 * grass, shade(meadowCol, 72), b.seed)
    + blades(x, x + w, (xx) => y + h * 0.9 + Math.sin(xx * 0.05) * 8, Math.round(10 + 50 * grass), 8 + 8 * grass, glossOf(meadowCol, 70), b.seed + 1);
  let trees = '';
  if (o.trees !== false) for (const [u, v, s] of [[0.86, 0.6, 0.9], [0.91, 0.62, 1.1], [0.96, 0.6, 0.85], [0.03, 0.62, 1], [0.08, 0.63, 0.8]]) trees += tree(x + w * u, y + h * v, h * 0.15 * s, { kind: 'conifer', seed: u * 10 });
  const svg = G('peaks', rock) + G('snow', pR.snow + pL.snow) + G('gullies', gl) + G('trees', trees) + G('grass', mead + bl) + G('lake', lk) + G('rocks', rocks);
  return { svg, gullies, lake: { x: lc[0], y: lc[1], rx: rxF * kL, ry: ryF * kL }, snowY: [pL.snowY, pR.snowY], peaks: [[x + w * 0.28, y], [x + w * 0.75, y + h * 0.06]],
    oldShore: { x: lc[0], y: lc[1], rx: rxF * 1.02, ry: ryF * 1.02 }, shepherd: { x: x + w * 0.11, y: y + h * 0.94 }, flock: { x: x + w * 0.45, y: y + h * 0.8, w: w * 0.5, h: h * 0.18 }, groundY: yAt };
}

function boulder(x, gy, s) {
  const pts = [[x - s, gy], [x - s * 0.9, gy - s * 0.45], [x - s * 0.4, gy - s * 0.75], [x + s * 0.3, gy - s * 0.7], [x + s * 0.9, gy - s * 0.35], [x + s, gy]];
  return shadow(x, gy, s * 2.2) + path(smooth(pts) + 'Z', LAND.stone, { w: 2.5 })
    + path(line([[x + s * 0.1, gy - s * 0.7], [x + s * 0.3, gy - s * 0.7], [x + s * 0.9, gy - s * 0.35], [x + s, gy], [x + s * 0.2, gy]], true), shade(LAND.stone, 72), { rim: false })
    + strokeP(`M${f(x - s * 0.8)} ${f(gy - s * 0.45)}Q${f(x - s * 0.5)} ${f(gy - s * 0.75)} ${f(x - s * 0.05)} ${f(gy - s * 0.72)}`, glossOf(LAND.stone, 55), 3);
}

function slope(b, o) {
  if (o.himalaya) return slopeFig(b, o);
  const { x, y, w, h } = b, rocky = o.surface === 'rock';
  const fl = y + h * 0.78;
  const left = [[x - 4, y + h * 0.1], [x + w * 0.12, y + h * 0.05], [x + w * 0.25, y + h * 0.22], [x + w * 0.38, y + h * 0.58], [x + w * 0.45, fl]];
  const right = [[x + w * 0.55, fl], [x + w * 0.64, y + h * 0.55], [x + w * 0.76, y + h * 0.2], [x + w * 0.9, y], [x + w + 4, y + h * 0.04]];
  const top = rocky ? LAND.stone : LAND.grass, body = rocky ? mixc(LAND.stone, LAND.rock, 50) : mixc(LAND.soil, LAND.grass, 35);
  const ground = smooth([...left, [x + w * 0.5, fl + 6], ...right]);
  let s = path(`${ground}L${f(x + w + 4)} ${f(y + h + 4)}L${f(x - 4)} ${f(y + h + 4)}Z`, body);
  // lit face (right hill faces the top-left light), shade face (left hill)
  s += G('leftSlope', path(smooth([left[1], left[2], left[3], left[4], [x + w * 0.5, fl + 30], [x + w * 0.2, y + h * 0.5]]) + 'Z', shade(body, 78), { rim: false }));
  s += G('rightSlope', path(smooth([right[0], right[1], right[2], right[3], [x + w * 0.85, y + h * 0.4], [x + w * 0.6, fl + 20]]) + 'Z', glossOf(body, 78), { rim: false }));
  s += strokeP(smooth([...left, [x + w * 0.5, fl + 6], ...right]), top, 12) + strokeP(smooth([...left, [x + w * 0.5, fl + 6], ...right]), rimOf(top), 2.5, { op: 0.8 });
  let st = ''; for (let i = 0; i < 4; i++) st += `M${f(x)} ${f(y + h * (0.62 + i * 0.09))}Q${f(x + w * 0.5)} ${f(y + h * (0.98 + i * 0.03))} ${f(x + w)} ${f(y + h * (0.58 + i * 0.09))}`;
  s += strokeP(st, shade(body, 60), 2, { op: 0.35 });
  s += G('valleyFloor', path(`M${f(x + w * 0.42)} ${f(fl + 4)}Q${f(x + w * 0.5)} ${f(fl + 14)} ${f(x + w * 0.58)} ${f(fl + 4)}Q${f(x + w * 0.5)} ${f(fl + 2)} ${f(x + w * 0.42)} ${f(fl + 4)}Z`, LAND.water, { w: 2 }));
  if (rocky) { for (const [u, v] of [[0.3, 0.38], [0.7, 0.4], [0.2, 0.2], [0.8, 0.18]]) s += boulder(x + w * u, y + h * v, 16); }
  else {
    s += blades(x, x + w * 0.44, (xx) => interp(left, xx) + 6, 30, 9, shade(top, 70), 3) + blades(x + w * 0.56, x + w, (xx) => interp(right, xx) + 6, 30, 9, shade(top, 70), 4);
    for (const [u, k2] of [[0.14, 1], [0.2, 0.8], [0.82, 1.1], [0.88, 0.9]]) { const xx = x + w * u; s += tree(xx, interp(u < 0.5 ? left : right, xx) + 4, h * 0.2 * k2, { kind: u < 0.5 ? 'conifer' : 'broadleaf', seed: u * 9 }); }
  }
  return { svg: s, leftLine: left, rightLine: right, floor: { x: x + w * 0.5, y: fl } };
}

// ---- slope, Fig 13.8 look (o.himalaya) ---------------------------------------------------------
const NIGHT_TINT = mixc(V('sea-deep'), mixc(V('bg-deep'), V('nucleus'), 70), 62);
const STAR = mixc(V('elev-peak'), V('gold'), 85);
const WIN_LIT = mixc(V('gold'), V('set-sun'), 55);
/** A small hill house in 3/4 view: lit front wall with a gable, shaded side wall, pitched roof.
 *  (x, gy) ground centre of the front wall; s 1 = 46 px wide. o.kind 'wood' | 'stone', o.snow 0..1. -> { svg, win } */
function hillHouseRaw(x, gy, s, o = {}) {
  const W = 46 * s, H = 28 * s, d = 15 * s, gh = 15 * s, x0 = x - W / 2, top = gy - H, stone = o.kind === 'stone';
  const wall = stone ? LAND.concrete : mixc(T('strata-3'), T('strata-2'), 60), roof = stone ? mixc(LAND.stone, LAND.dark, 62) : mixc(T('strata-3'), LAND.dark, 55);
  let q = shadow(x + d / 2, gy, W + d * 1.4);
  q += path(line([[x0 + W, gy], [x0 + W + d, gy - d * 0.45], [x0 + W + d, top - d * 0.45], [x0 + W, top]], true), shade(wall, 68), { w: 1.8 });
  q += path(line([[x0, gy], [x0, top], [x, top - gh], [x0 + W, top], [x0 + W, gy]], true), wall, { w: 1.8 });
  let tx = '';
  if (stone) for (let i = 1; i < 4; i++) { const yy = top + H * i / 4; tx += `M${f(x0 + 2)} ${f(yy)}l${f(W - 4)} 0`; for (let j = 0; j < 3; j++) tx += `M${f(x0 + W * (0.2 + j * 0.3 + (i % 2) * 0.12))} ${f(yy - H / 4)}l0 ${f(H / 4)}`; }
  else for (let i = 1; i < 6; i++) tx += `M${f(x0 + 2)} ${f(top + H * i / 6)}l${f(W - 4)} 0`;
  q += strokeP(tx, shade(wall, 70), Math.max(0.8, 1.1 * s), { op: 0.7 });
  q += strokeP(`M${f(x0 + 2)} ${f(top + 2)}L${f(x0 + 2)} ${f(gy - 2)}`, glossOf(wall, 55), Math.max(1.2, 1.8 * s));
  const win = { x: x0 + W * 0.14, y: top + H * 0.22, w: W * 0.24, h: H * 0.34 };
  q += rect(win.x, win.y, win.w, win.h, mixc(LAND.glass, LAND.dark, 55), { r: 1, w: 1.4, rim: shade(wall, 45) });
  q += rect(x0 + W * 0.56, gy - H * 0.66, W * 0.22, H * 0.66, shade(roof, 80), { r: 1, w: 1.4 });
  q += circ(x, top - gh * 0.45, Math.max(1.2, 2.2 * s), shade(wall, 50), { rim: false });
  const rp = [[x, top - gh], [x + d, top - gh - d * 0.45], [x0 + W + d + 3 * s, top - d * 0.45 + 2 * s], [x0 + W + 3 * s, top + 2 * s]];
  q += path(line(rp, true), roof, { w: 1.8 });
  let rl = ''; for (let i = 1; i < 4; i++) { const u = i / 4; rl += `M${f(x + (x0 + W + 3 * s - x) * u)} ${f(top - gh + (gh + 2 * s) * u)}l${f(d)} ${f(-d * 0.45)}`; }
  q += strokeP(rl, shade(roof, 66), Math.max(0.8, 1.2 * s), { op: 0.8 });
  q += strokeP(`M${f(x0 - 3 * s)} ${f(top + 2 * s)}L${f(x)} ${f(top - gh)}L${f(x0 + W + 3 * s)} ${f(top + 2 * s)}`, roof, Math.max(2.2, 3.4 * s)) + strokeP(`M${f(x0 - 3 * s)} ${f(top + 2 * s)}L${f(x)} ${f(top - gh)}`, glossOf(roof, 55), Math.max(0.8, 1.2 * s));
  if (o.snow > 0.02) {
    q += `<g style="opacity:${f(Math.min(1, o.snow * 1.3))}">${path(line([[x + 1, top - gh + 2], [x + d + 1, top - gh - d * 0.45 + 2], [x0 + W + d * 0.6, top - d * 0.45 + 1], [x0 + W * 0.7, top - gh * 0.3]], true), LAND.snow, { w: 1.4, rim: LAND.snowShade })}`
      + strokeP(`M${f(x0 - 3 * s)} ${f(top + 1)}L${f(x)} ${f(top - gh - 1.5)}`, LAND.snow, Math.max(2, 3 * s)) + '</g>';
  }
  return { svg: q, win };
}
/** A small hill house (L06 village): (x, gy) ground centre, s 1 = 46 px. o.kind wood | stone, o.lit 0..1 (night window), o.snow. narr house */
export function hillHouse(x, gy, s = 1, o = {}) {
  const r = hillHouseRaw(x, gy, s, o);
  return G(o.id ?? 'house', r.svg + (o.lit > 0 ? litWindow(r.win, o.lit) : ''));
}
function litWindow(wn, k) {
  return circ(wn.x + wn.w / 2, wn.y + wn.h / 2, Math.max(wn.w, wn.h) * 1.3, V('set-sun'), { rim: false, op: 0.28 * k })
    + rect(wn.x, wn.y, wn.w, wn.h, WIN_LIT, { r: 1, rim: false, op: k })
    + strokeP(`M${f(wn.x + wn.w / 2)} ${f(wn.y)}l0 ${f(wn.h)}`, shade(WIN_LIT, 60), 1, { op: k });
}
function slopeFig(b, o) {
  const { x, y, w, h, id } = b, sd = b.seed, pk = o.peak ?? 0.46, night = Math.max(0, Math.min(1, o.night ?? 0));
  const surf = o.surface ?? 'grass', rockL = surf === 'rock', rockR = surf === 'rock' || surf === 'mixed';
  const fl = y + h * 0.8, by = y + h + 4, P = (u, v) => [x + w * u, y + h * v];
  // the snow range behind
  const pks = [
    { tip: P(pk - 0.3, 0.17), xl: x - w * 0.02, xr: x + w * (pk - 0.02), snow: 0.62, s: sd + 3 },
    { tip: P(pk + 0.31, 0.1), xl: x + w * (pk + 0.05), xr: x + w * 1.02, snow: 0.66, s: sd + 5 },
    { tip: P(pk, 0), xl: x + w * (pk - 0.36), xr: x + w * (pk + 0.34), snow: 0.8, s: sd + 1 },
  ];
  let ps = ''; const bodies = [];
  pks.forEach((q, i) => { const r = peak(`${id}k${i}`, q.tip, q.xl, q.xr, y + h * 0.68, q.snow, q.s); ps += r.rock + r.snow; bodies.push(r.body); });
  ps += `<defs><linearGradient id="${id}hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-set-sky-low);stop-opacity:0"/><stop offset="1" style="stop-color:var(--sim-set-sky-low);stop-opacity:0.55"/></linearGradient></defs>`
    + `<rect x="${f(x)}" y="${f(y + h * 0.36)}" width="${f(w)}" height="${f(h * 0.32)}" style="fill:url(#${id}hz)"/>`;
  // the far head of the valley: a forested ridge closing the gap between the peaks' foot and the floor
  const farC = mixc(LAND.pine, LAND.rock, 72), far = [P(0.2, 0.68), P(0.32, 0.6), P(0.42, 0.64), P(0.52, 0.58), P(0.62, 0.63), P(0.74, 0.6), P(0.84, 0.68)];
  ps += path(smooth(far) + `L${f(x + w * 0.84)} ${f(y + h * 0.84)}L${f(x + w * 0.2)} ${f(y + h * 0.84)}Z`, farC, { w: 2 });
  ps += path(line([P(0.52, 0.58), P(0.62, 0.63), P(0.74, 0.6), P(0.84, 0.68), P(0.84, 0.84), P(0.56, 0.84)], true), shade(farC, 80), { rim: false });
  let ft = ''; for (let i = 0; i < 22; i++) { const u = 0.24 + 0.58 * i / 21, xx = x + w * u, yy = interp(far, xx) + 4 + hash(i, sd + 31) * h * 0.06, th2 = h * 0.045; ft += `M${f(xx)} ${f(yy - th2)}L${f(xx + th2 * 0.38)} ${f(yy)}L${f(xx - th2 * 0.38)} ${f(yy)}Z`; }
  ps += `<path d="${ft}" style="fill:${shade(farC, 72)};stroke:${shade(farC, 55)};stroke-width:1"/>` + strokeP(smooth(far.slice(0, 4)), glossOf(farC, 55), 2, { op: 0.6 });
  let s = G('peaks', ps);
  // the floor: meadow strips and a stream that widens towards the viewer
  const left = [P(-0.01, 0.3), P(0.1, 0.33), P(0.21, 0.45), P(0.32, 0.62), P(0.42, 0.8)];
  const right = [P(0.58, 0.8), P(0.68, 0.61), P(0.79, 0.43), P(0.91, 0.31), P(1.01, 0.27)];
  const toeL = x + w * 0.35, toeR = x + w * 0.65;
  const meadow = mixc(LAND.grass, LAND.dryGrass, 62);
  let fs = path(line([[x + w * 0.38, fl - 4], [x + w * 0.62, fl - 4], [toeR + 10, by], [toeL - 10, by]], true), meadow, { rim: false });
  let strips = ''; for (let i = 0; i < 5; i++) { const v = fl + (by - fl) * (0.1 + i * 0.2), hw = w * (0.11 + 0.08 * (v - fl) / (by - fl)); strips += `M${f(x + w * 0.5 - hw)} ${f(v)}L${f(x + w * 0.5 + hw)} ${f(v + 2)}`; }
  fs += strokeP(strips, shade(meadow, 82), 3, { op: 0.6 }) + strokeP(`M${f(x + w * 0.39)} ${f(fl - 3)}L${f(x + w * 0.61)} ${f(fl - 3)}`, glossOf(meadow, 55), 2.5, { op: 0.8 });
  const sc = [P(0.5, 0.79), P(0.475, 0.85), P(0.525, 0.9), P(0.485, 0.96), P(0.515, 1.03)], sw = [2, 4, 7, 10, 14].map((v) => v * Math.max(0.6, w / 590));
  const sL = sc.map((p, i) => [p[0] - sw[i] / 2, p[1]]), sR = sc.map((p, i) => [p[0] + sw[i] / 2, p[1]]).reverse();
  fs += path(smooth(sL) + smooth(sR).replace(/^M/, 'L') + 'Z', LAND.water, { w: 1.8 }) + strokeP(smooth(sc.map((p, i) => [p[0] - sw[i] * 0.15, p[1]])), glossOf(LAND.water, 45), 1.6, { op: 0.85 });
  s += G('floor', fs);
  // a slope face: body, inner contour lines, lit surface edge; rock gets strata and screes, grass gets forest
  const face = (pts, poly, lit, rocky, side, extra) => {
    const base = rocky ? mixc(LAND.stone, LAND.rock, 50) : mixc(LAND.grass, LAND.pine, 68), col = lit ? base : shade(base, 80);
    const cid = `${id}f${side}`;
    let q = `<defs><clipPath id="${cid}"><path d="${poly}"/></clipPath></defs>` + path(poly, col, { rim: false }) + `<g clip-path="url(#${cid})">`;
    let ct = ''; for (let k = 1; k <= 6; k++) { const dy = k * h * 0.06, tilt = (side === 'L' ? 1 : -1) * k * 0.02; ct += smooth(pts.map(([px, py]) => [px, py + dy + (px - x - w / 2) * tilt])); }
    if (rocky) {
      q += strokeP(ct, shade(col, 58), 2.6, { op: 0.7, dash: `${f(w * 0.06)} ${f(w * 0.025)} ${f(w * 0.03)} ${f(w * 0.02)}` });
      q += `<g transform="translate(0 3)">${strokeP(ct, glossOf(col, 60), 1.4, { op: 0.6, dash: `${f(w * 0.05)} ${f(w * 0.035)} ${f(w * 0.02)} ${f(w * 0.03)}` })}</g>`;
      const toe = side === 'L' ? [x + w * 0.38, fl + 6] : [x + w * 0.62, fl + 6];
      const up = side === 'L' ? [x + w * 0.26, y + h * 0.52] : [x + w * 0.74, y + h * 0.5];
      q += path(line([up, [toe[0] - (side === 'L' ? w * 0.13 : -w * 0.02), by], [toe[0] + (side === 'L' ? w * 0.03 : w * 0.13), by]], true), mixc(LAND.stone, LAND.sand, 55), { rim: false, op: 0.75 });
      let st = ''; for (let i = 0; i < 26; i++) { const u = hash(i, sd + 21), v = hash(i, sd + 23), px = up[0] + (toe[0] - up[0]) * (0.4 + 0.6 * v) + (u - 0.5) * w * 0.12 * v, py = up[1] + (by - up[1]) * (0.35 + 0.65 * v); st += ell(px, py, 1.6 + 3 * v * Math.max(0.6, w / 590), 1.2 + 2 * v * Math.max(0.6, w / 590), hash(i, 3) < 0.5 ? LAND.stone : glossOf(LAND.stone, 70), { w: 1.2 }); }
      q += st;
    } else q += strokeP(ct, shade(col, 70), 2, { op: 0.35 });
    q += (extra ?? '') + '</g>';
    q += strokeP(smooth(pts), glossOf(col, 62), 7, { op: 0.75 }) + strokeP(smooth(pts), rimOf(col), 2.5, { op: 0.85 });
    return q;
  };
  const trees = (pts, side, rows, skip) => {
    let q = ''; const sc2 = Math.max(0.55, w / 590);
    for (let r = 0; r < rows; r++) {
      const n = 9 + r * 2;
      for (let i = 0; i < n; i++) {
        const u = side === 'L' ? 0.0 + 0.38 * (i + 0.5 * (r % 2)) / n : 0.62 + 0.38 * (i + 0.5 * (r % 2)) / n, xx = x + w * u;
        const yy = interp(pts, xx) + 6 + r * h * 0.065 + hash(i + r * 7, sd) * 6;
        if (yy > fl - 2) { const lim = side === 'L' ? x + w * 0.42 - (w * 0.07) * (yy - fl) / (by - fl) - 8 : x + w * 0.58 + (w * 0.07) * (yy - fl) / (by - fl) + 8; if (side === 'L' ? xx > lim : xx < lim) continue; }
        if (yy > by - 4 || (skip && skip(xx, yy))) continue;
        const ht = (h * 0.075 + r * h * 0.012) * (0.8 + 0.4 * hash(i, sd + r)) * Math.min(1.3, sc2 * 1.1);
        q += treeRaw(xx, yy, ht, { kind: r > 1 && hash(i, sd + 9) < 0.35 ? 'broadleaf' : 'conifer', seed: i + r * 3 });
      }
    }
    return q;
  };
  const polyR = smooth(right) + `L${f(x + w + 6)} ${f(by)}L${f(toeR)} ${f(by)}Z`;
  const polyL = smooth(left) + `L${f(toeL)} ${f(by)}L${f(x - 6)} ${f(by)}Z`;
  s += G('rightSlope', face(right, polyR, true, rockR, 'R', rockR ? '' : trees(right, 'R', 6)));
  // terraced fields on the lower left slope
  let fields = null, fsvg = '';
  if (o.terraces) {
    fields = { x: x + w * 0.02, y: y + h * 0.64, w: w * 0.29, h: by - 4 - (y + h * 0.64) };
    const n = 3, bh = fields.h / n, crop = mixc(LAND.dryGrass, LAND.grass, 55), riser = mixc(LAND.soil, LAND.dark, 80);
    for (let i = 0; i < n; i++) {
      const yt = fields.y + i * bh, x1 = fields.x + fields.w * (0.72 + 0.14 * i), x0 = x - 8, tl = (xx) => yt + (xx - x0) * 0.06;
      fsvg += path(`M${f(x0)} ${f(tl(x0))}L${f(x1)} ${f(tl(x1))}Q${f(x1 + 10)} ${f(tl(x1) + bh * 0.4)} ${f(x1)} ${f(tl(x1) + bh)}L${f(x0)} ${f(tl(x0) + bh)}Z`, riser, { w: 1.8 });
      fsvg += path(`M${f(x0)} ${f(tl(x0))}L${f(x1)} ${f(tl(x1))}Q${f(x1 + 6)} ${f(tl(x1) + bh * 0.3)} ${f(x1 - 2)} ${f(tl(x1) + bh * 0.62)}L${f(x0)} ${f(tl(x0) + bh * 0.62)}Z`, crop, { w: 1.6 });
      fsvg += strokeP(`M${f(x0)} ${f(tl(x0) + 1.5)}L${f(x1 - 2)} ${f(tl(x1) + 1.5)}`, glossOf(crop, 50), 2.2, { op: 0.8 });
      const m = Math.max(4, Math.floor((x1 - x - 6) / Math.max(8, 11 * w / 590)));
      for (let j = 0; j < m; j++) { const xx = x + 6 + (x1 - x - 14) * (j + 0.5) / m; fsvg += wheatRaw(xx, tl(xx) + bh * 0.56, bh * 0.62, { ripe: 0.35 + 0.18 * i }); }
    }
    fsvg = `<g clip-path="url(#${id}fL)">${fsvg}</g>`;
  }
  const inField = (xx, yy) => fields && xx < fields.x + fields.w * 0.95 && yy > fields.y - 4;
  s += G('leftSlope', face(left, polyL, false, rockL, 'L', rockL ? '' : trees(left, 'L', 6, inField)));
  if (fields) s += G('fields', fsvg);
  // the village on the floor and the toes of the slopes
  const hs = Math.max(0.42, w / 590 * 0.66), spots = [[0.355, 0.9, 1, 'stone'], [0.43, 0.97, 1.08, 'wood'], [0.57, 0.86, 0.84, 'stone'], [0.625, 0.95, 1.05, 'wood'], [0.445, 0.85, 0.78, 'wood']];
  const houses = []; let vs = '', wins = [];
  spots.sort((a, b2) => a[1] - b2[1]).forEach(([u, v, k, kind]) => { const hx = x + w * u, gy = y + h * v, r = hillHouseRaw(hx, gy, hs * k, { kind }); vs += r.svg; wins.push(r.win); houses.push({ x: hx, y: gy, w: 46 * hs * k }); });
  s += G('village', vs);
  if (night > 0) {
    const cl = `${id}nt`;
    s += `<defs><clipPath id="${cl}">${bodies.map((bd) => `<path d="${line(bd, true)}"/>`).join('')}<path d="${polyL}"/><path d="${polyR}"/><path d="${smooth(far)}L${f(x + w * 0.84)} ${f(fl)}L${f(x + w * 0.2)} ${f(fl)}Z"/><rect x="${f(x + w * 0.3)}" y="${f(fl - 6)}" width="${f(w * 0.4)}" height="${f(by - fl + 6)}"/></clipPath></defs>`;
    s += `<g clip-path="url(#${cl})" style="pointer-events:none"><rect x="${f(x - 20)}" y="${f(y - 20)}" width="${f(w + 40)}" height="${f(h + 40)}" style="fill:${NIGHT_TINT};opacity:${f(0.62 * night)}"/></g>`;
    s += G('lights', wins.map((wn) => litWindow(wn, night)).join(''));
  }
  return { svg: s, leftLine: left, rightLine: right, floor: { x: x + w * 0.5, y: fl }, houses, fields, stream: sc, peaks: pks.map((q) => q.tip),
    leftSlope: { x: x + w * 0.2, y: y + h * 0.55 }, rightSlope: { x: x + w * 0.8, y: y + h * 0.53 }, village: houses[houses.length - 1] };
}

/** Small night stars inside a box, none near its edges (8% margin). -> markup. n stars, seed. */
export function stars(x, y, w, h, n = 24, seed = 1) {
  let q = '';
  for (let i = 0; i < n; i++) {
    const sx = x + w * (0.08 + 0.84 * hash(i, seed + 61)), sy = y + h * (0.08 + 0.84 * hash(i, seed + 67)), r = 1.1 + 1.6 * hash(i, seed + 71);
    q += r > 2.2 ? path(`M${f(sx)} ${f(sy - r * 2)}Q${f(sx + r * 0.3)} ${f(sy - r * 0.3)} ${f(sx + r * 2)} ${f(sy)}Q${f(sx + r * 0.3)} ${f(sy + r * 0.3)} ${f(sx)} ${f(sy + r * 2)}Q${f(sx - r * 0.3)} ${f(sy + r * 0.3)} ${f(sx - r * 2)} ${f(sy)}Q${f(sx - r * 0.3)} ${f(sy - r * 0.3)} ${f(sx)} ${f(sy - r * 2)}Z`, STAR, { rim: false })
      : circ(sx, sy, r, STAR, { rim: false, op: 0.6 + 0.4 * hash(i, seed + 73) });
  }
  return `<g data-narr="stars" style="pointer-events:none">${q}</g>`;
}
function interp(pts, xx) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]]; if (xx >= a[0] && xx <= c[0]) return a[1] + (c[1] - a[1]) * (xx - a[0]) / Math.max(1e-6, c[0] - a[0]); }
  return pts[xx < pts[0][0] ? 0 : pts.length - 1][1];
}

function plain(b, o) {
  const { x, y, w, h } = b, hz = y + h * 0.16, vx = x + w * 0.5, vy = y - h * 0.8;
  let s = path(line([[x, hz], [x + w, hz], [x + w, y + h], [x, y + h]], true), mixc(LAND.grass, LAND.dryGrass, 60), { rim: false });
  s += G('forest', forest(x, hz + 4, w, h * 0.12, { seed: b.seed, far: true }));
  const rows = [hz, y + h * 0.3, y + h * 0.52, y + h * 0.82, y + h + 2], cols = o.cols ?? 5, fields = [];
  const atX = (u, yy) => vx + (x + w * u - vx) * (yy - vy) / (y + h - vy);
  const kinds = ['crop', 'plough', 'wheat', 'crop', 'plough', 'wheat'];
  let fs = '', fur = '';
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols; c++) {
    const u0 = -0.3 + c * 1.6 / cols, u1 = -0.3 + (c + 1) * 1.6 / cols, y0 = rows[r], y1 = rows[r + 1];
    const q = [[atX(u0, y0), y0], [atX(u1, y0), y0], [atX(u1, y1), y1], [atX(u0, y1), y1]];
    const kind = kinds[(r * 2 + c + b.seed) % kinds.length], col = kind === 'crop' ? LAND.grass : kind === 'plough' ? LAND.soil : mixc(LAND.sand, LAND.dryGrass, 60);
    fs += path(line(q, true), r % 2 ? shade(col, 92) : col, { rim: glossOf(LAND.sand, 55), w: 3.5 });
    const n = kind === 'plough' ? 7 : 5;
    for (let i = 1; i < n; i++) { const uu = u0 + (u1 - u0) * i / n; fur += `M${f(atX(uu, y0))} ${f(y0 + 2)}L${f(atX(uu, y1))} ${f(y1 - 2)}`; }
    fields.push({ kind, quad: q });
  }
  s += G('fields', fs + strokeP(fur, shade(LAND.soil, 60), 1.8, { op: 0.45 }));
  s += tree(x + w * 0.12, rows[2] + 6, h * 0.2, { kind: 'broadleaf', seed: 2 }) + tree(x + w * 0.9, rows[3] + 4, h * 0.26, { kind: 'broadleaf', seed: 5 });
  return { svg: s, fields, horizon: hz };
}

function coast(b, o) {
  const { x, y, w, h, id } = b, lv = Math.max(0, Math.min(1, o.level ?? 0.3));
  const prof = [[x - 4, y + h * 0.3], [x + w * 0.3, y + h * 0.32], [x + w * 0.46, y + h * 0.4], [x + w * 0.6, y + h * 0.55], [x + w * 0.8, y + h * 0.78], [x + w + 4, y + h * 0.9]];
  // level 0: shore just seaward of the mangroves; level 1: water in the first row of the town
  const seaY = y + h * (0.6 - 0.27 * lv);
  const land = smooth(prof) + `L${f(x + w + 4)} ${f(y + h + 4)}L${f(x - 4)} ${f(y + h + 4)}Z`;
  let s = G('land', path(land, mixc(LAND.soil, LAND.sand, 60)) + strokeP(smooth(prof.slice(0, 3)), mixc(LAND.grass, LAND.dryGrass, 70), 12) + strokeP(`M${f(x)} ${f(y + h * 0.5)}Q${f(x + w * 0.2)} ${f(y + h * 0.55)} ${f(x + w * 0.4)} ${f(y + h * 0.62)}M${f(x)} ${f(y + h * 0.7)}Q${f(x + w * 0.25)} ${f(y + h * 0.75)} ${f(x + w * 0.5)} ${f(y + h * 0.82)}`, shade(LAND.soil, 60), 2, { op: 0.4 }) + path(smooth(prof.slice(2)) + `L${f(x + w + 4)} ${f(y + h + 4)}L${f(x + w * 0.46)} ${f(y + h + 4)}Z`, LAND.sand, { rim: false })
    + strokeP(smooth(prof.slice(0, 3)), glossOf(LAND.grass, 60), 3, { op: 0.8 }));
  s += G('beach', strokeP(`M${f(x + w * 0.5)} ${f(y + h * 0.46)}l12 4M${f(x + w * 0.62)} ${f(y + h * 0.6)}l14 5M${f(x + w * 0.72)} ${f(y + h * 0.7)}l10 4`, shade(LAND.sand, 70), 2, { op: 0.6 }));
  // town on the old water line (front row nearest the sea), mangroves at the shore
  let town = ''; for (const [u, k2, kd] of [[0.3, 0.8, 'mud'], [0.37, 0.7, 'concrete'], [0.43, 0.65, 'mud']]) { const xx = x + w * u; town += kd === 'mud' ? mudHouse(xx, interp(prof, xx) + 2, k2 * 0.55) : concreteHouse(xx, interp(prof, xx) + 2, k2 * 0.5); }
  s += G('town', town);
  let man = ''; for (const u of [0.49, 0.53, 0.57]) { const xx = x + w * u; man += tree(xx, interp(prof, xx) + 2, h * 0.24, { kind: 'mangrove', seed: u * 20 }); }
  s += G('mangroves', man);
  // the sea: water over every bit of land below the sea line, in front of houses and roots
  const shoreX = (() => { for (let xx = x; xx < x + w; xx += 1) if (interp(prof, xx) >= seaY) return xx; return x + w; })();
  const wet = `${id}cw`, gr = `${id}cg`, sh = mixc(LAND.water, LAND.deep, 45), dp = mixc(LAND.deep, T('strata-6'), 80);
  let sea = `<defs><clipPath id="${wet}"><path d="${smooth(prof)}L${f(x + w + 4)} ${f(y - 4)}L${f(x - 4)} ${f(y - 4)}Z"/></clipPath>`
    + `<linearGradient id="${gr}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(seaY)}" x2="0" y2="${f(y + h)}"><stop offset="0" style="stop-color:${sh}"/><stop offset="1" style="stop-color:${dp}"/></linearGradient></defs>`;
  sea += strokeP(smooth(prof), shade(LAND.sand, 72), 6, { op: 0.5 });
  sea += `<g clip-path="url(#${wet})"><rect x="${f(x - 4)}" y="${f(seaY)}" width="${f(w + 8)}" height="${f(y + h - seaY + 4)}" style="fill:url(#${gr});opacity:0.9"/>`
    + strokeP(`M${f(shoreX)} ${f(seaY + 7)}L${f(x + w + 4)} ${f(seaY + 7)}`, glossOf(sh, 70), 6, { op: 0.35 }) + '</g>';
  s += G('sea', sea);
  let sw = ''; for (let i = 0; i < 7; i++) { const xx = shoreX + 26 + i * (x + w - shoreX) / 7; if (xx < x + w - 20) sw += `M${f(xx)} ${f(seaY + 10 + (i % 2) * 14)}q9 -5 18 0q9 5 18 0`; }
  s += G('surface', strokeP(`M${f(shoreX - 2)} ${f(seaY)}L${f(x + w + 4)} ${f(seaY)}`, glossOf(LAND.water, 45), 3) + strokeP(sw, glossOf(LAND.water, 40), 2.2, { op: 0.8 })
    + strokeP(`M${f(shoreX - 4)} ${f(seaY + 1)}q8 -4 16 0q6 3 12 0`, glossOf(LAND.water, 25), 3.2));
  return { svg: s, seaY, shoreX, town: { x: x + w * 0.37, y: interp(prof, x + w * 0.37) }, front: { x: x + w * 0.43, y: interp(prof, x + w * 0.43) },
    mangroves: { x: x + w * 0.53, y: interp(prof, x + w * 0.53) }, groundY: (xx) => interp(prof, xx) };
}

/** sea cut-away from the equator (left) to the pole (right): warm top layer deep on the left, thin and cold on the
 *  right, ice cap at the surface on the right; o.plume {x, y} a cold dense plume sinking (static). */
function seaPole(b, o) {
  const { x, y, w, h, id } = b, surf = y + h * 0.22, bot = y + h;
  const surfaceY = (xx) => surf + Math.sin((xx - x) * 0.09) * 2.2;
  const thermoY = (xx) => surf + 10 + h * 0.4 * Math.pow(1 - Math.max(0, Math.min(1, (xx - x) / w)), 1.25);
  const warm = mixc(glossOf(LAND.water, 80), T('elev-low'), 74), coolTop = mixc(LAND.water, LAND.ice, 62);
  const cold = mixc(LAND.deep, T('strata-6'), 72), coldDeep = mixc(LAND.deep, T('strata-6'), 45);
  const sfc = [], th = [];
  for (let i = 0; i <= 20; i++) { const xx = x - 2 + (w + 4) * i / 20; sfc.push([xx, surfaceY(xx)]); th.push([xx, thermoY(xx) + Math.sin(i * 1.4) * 2.5]); }
  const gw = `${id}pw`, gc = `${id}pc`;
  let s = `<defs><linearGradient id="${gw}" gradientUnits="userSpaceOnUse" x1="${f(x)}" y1="0" x2="${f(x + w)}" y2="0"><stop offset="0" style="stop-color:${warm}"/><stop offset="0.55" style="stop-color:${mixc(warm, coolTop, 55)}"/><stop offset="1" style="stop-color:${coolTop}"/></linearGradient>`
    + `<linearGradient id="${gc}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(surf)}" x2="0" y2="${f(bot)}"><stop offset="0" style="stop-color:${cold}"/><stop offset="1" style="stop-color:${coldDeep}"/></linearGradient></defs>`;
  // deep cold water first (whole box), then the warm top over it
  let cd = `<rect x="${f(x - 2)}" y="${f(surf)}" width="${f(w + 4)}" height="${f(bot - surf + 2)}" style="fill:url(#${gc})"/>`;
  let dk = ''; for (let i = 0; i < 14; i++) dk += circ(x + w * hash(i, 53), thermoY(x + w * hash(i, 53)) + 12 + (bot - thermoY(x + w * hash(i, 53)) - 16) * hash(i, 59), 1.3, glossOf(cold, 35), { rim: false, op: 0.5 });
  s += G('cold', cd + dk);
  let wm = `<path d="${smooth(sfc)}L${f(x + w + 2)} ${f(th[20][1])}${smooth(th.slice().reverse()).replace(/^M/, 'L')}Z" style="fill:url(#${gw})"/>`;
  wm += strokeP(smooth(th), mixc(warm, cold, 50), 9, { op: 0.45 }) + strokeP(smooth(th), glossOf(cold, 55), 1.6, { op: 0.6, dash: '6 6' });
  let sp = ''; for (let i = 0; i < 16; i++) { const xx = x + w * 0.55 * hash(i, 41); sp += circ(xx, surf + 6 + (thermoY(xx) - surf - 10) * hash(i, 43), 1.5 + hash(i, 47) * 1.3, glossOf(warm, 50), { rim: false, op: 0.85 }); }
  const fish = (fx, fy, k, dir) => path(`M${f(fx)} ${f(fy)}q${f(dir * 9 * k)} ${f(-6 * k)} ${f(dir * 18 * k)} 0q${f(-dir * 9 * k)} ${f(6 * k)} ${f(-dir * 18 * k)} 0Z`, T('gold', 88), { w: 1.6 })
    + path(`M${f(fx)} ${f(fy)}l${f(-dir * 7 * k)} ${f(-5 * k)}l0 ${f(10 * k)}Z`, shade(T('gold', 88), 80), { w: 1.4 });
  wm += sp + fish(x + w * 0.12, surf + h * 0.18, 1.2, 1) + fish(x + w * 0.24, surf + h * 0.3, 1, -1);
  s += G('warm', wm);
  // surface: ripples and a lit edge; ice cap on the pole end
  let su = strokeP(smooth(sfc), glossOf(warm, 40), 4);
  let rp = ''; for (let xx = x + 10; xx < x + w * 0.78; xx += 34) rp += `M${f(xx)} ${f(surfaceY(xx) + 6)}q8 -3 16 0`;
  su += strokeP(rp, glossOf(LAND.water, 45), 1.8, { op: 0.7 });
  const ix = x + w * 0.74, it = Math.max(10, h * 0.035), ice = [[ix, surf - 1], [ix + w * 0.03, surf - it * 0.8], [ix + w * 0.08, surf - it], [x + w + 4, surf - it * 1.1], [x + w + 4, surf + it * 2], [ix + w * 0.1, surf + it * 1.8], [ix + w * 0.04, surf + it]];
  let crk = ''; for (let i = 1; i < 5; i++) { const cx = ix + w * 0.06 * i; crk += `M${f(cx)} ${f(surf - it * 0.9)}l${f(3 - i)} ${f(it * 0.8)}`; }
  su += G('ice', path(line(ice, true), mixc(LAND.ice, LAND.snow, 45), { w: 2, rim: shade(LAND.ice, 55) })
    + path(line([[ix + w * 0.01, surf + 1], [x + w + 4, surf + 1], [x + w + 4, surf + it * 2], [ix + w * 0.1, surf + it * 1.8], [ix + w * 0.04, surf + it]], true), shade(LAND.ice, 80), { rim: false, op: 0.9 })
    + strokeP(crk, shade(LAND.ice, 55), 1.4, { op: 0.7 }) + strokeP(line([[ix + w * 0.03, surf - it * 0.8], [ix + w * 0.08, surf - it], [x + w + 4, surf - it * 1.1]]), LAND.snow, 3.5));
  s += G('surface', su);
  if (o.plume) {
    const px = o.plume.x, py = o.plume.y ?? surf + 6, ph = bot - py - 8, pc = mixc(coldDeep, LAND.dark, 55);
    // a tongue that sinks from the surface, bends at the floor and creeps along it towards the equator
    const run = Math.min(w * 0.45, px - x - 10), sk = Math.max(0.6, w / 600);
    const cl = [[px, py], [px - 3 * sk, py + ph * 0.3], [px - 10 * sk, py + ph * 0.6], [px - 34 * sk, py + ph * 0.86], [px - run * 0.45, bot - 22 * sk], [px - run, bot - 16 * sk]];
    const wd = [13, 20, 26, 26, 18, 9].map((v) => v * sk), nrm = (i) => { const a = cl[Math.max(0, i - 1)], b2 = cl[Math.min(cl.length - 1, i + 1)], dx = b2[0] - a[0], dy = b2[1] - a[1], L2 = Math.hypot(dx, dy) || 1; return [-dy / L2, dx / L2]; };
    const sideA = cl.map((p, i) => { const n = nrm(i); return [p[0] + n[0] * wd[i], p[1] + n[1] * wd[i]]; }), sideB = cl.map((p, i) => { const n = nrm(i); return [p[0] - n[0] * wd[i], p[1] - n[1] * wd[i]]; });
    let pl = path(smooth(sideA) + `Q${f(cl[5][0] - 14 * sk)} ${f(cl[5][1])} ${f(sideB[5][0])} ${f(sideB[5][1])}` + smooth(sideB.slice().reverse()).replace(/^M/, 'L') + 'Z', pc, { w: 2.2, rim: shade(pc, 55) });
    let streak = ''; for (const k of [-0.5, 0, 0.5]) streak += smooth(cl.map((p, i) => { const n = nrm(i); return [p[0] + n[0] * wd[i] * k, p[1] + n[1] * wd[i] * k]; }).slice(0, 6));
    pl += strokeP(streak, shade(pc, 70), 1.4, { op: 0.45 }) +strokeP(smooth(sideB.slice(0, 4)), glossOf(pc, 45), 2.2, { op: 0.6 });
    s += G('plume', pl);
  }
  s += rect(x, surf, w, bot - surf, 'none', { rim: shade(LAND.deep, 50), w: 3, r: 0 });
  const thL = thermoY(x);
  return { svg: s, surfaceY, thermoY, warmTop: { x, y: surf, w: w * 0.55, h: thL - surf }, deepFlow: { x, y: thL + 14, w, h: bot - thL - 24 } };
}
/** A small box of water drawn denser by salt (0..1): darker water with tiny white grains. -> markup. narr salt */
export function saltPatch(x, y, w, h, o = {}) {
  const k = Math.max(0, Math.min(1, o.salt ?? 0.6)), c = mixc(LAND.deep, LAND.dark, 100 - 38 * k);
  let q = rect(x, y, w, h, c, { r: 8, w: 2.4 }) + strokeP(`M${f(x + 8)} ${f(y + 3)}L${f(x + w * 0.6)} ${f(y + 3)}`, glossOf(c, 45), 2.4, { op: 0.75 });
  const n = Math.round(k * w * h / 90);
  for (let i = 0; i < n; i++) q += circ(x + 5 + (w - 10) * hash(i, 81), y + 6 + (h - 10) * hash(i, 83), 1.1 + 0.8 * hash(i, 87), LAND.snow, { rim: false, op: 0.95 });
  return G(o.id ?? 'salt', q);
}

function sea(b, o) {
  if (o.cut && o.toPole) return seaPole(b, o);
  const { x, y, w, h, id } = b, surf = o.cut ? y + h * 0.28 : y + h;
  let s = `<defs><clipPath id="${id}sw"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(surf - y)}"/></clipPath></defs>`;
  let top = rect(x, y, w, surf - y, mixc(LAND.water, LAND.deep, 40), { rim: false, r: 0 });
  let sw = '';
  for (let r = 0; r < 6; r++) { const yy = y + (surf - y) * (0.1 + r * 0.16), a = 3 + r * 2, l = 20 + r * 10; for (let xx = x - (r % 2) * l; xx < x + w; xx += l * 2) sw += `M${f(xx)} ${f(yy)}q${f(l / 2)} ${f(-a)} ${l} 0`; }
  top += strokeP(sw, glossOf(LAND.water, 50), 2.6, { op: 0.85 });
  s += G('surface', `<g clip-path="url(#${id}sw)">${top}</g>`);
  if (o.cut) {
    const th = y + h * 0.56, wave = [], sfc = [];
    for (let i = 0; i <= 10; i++) wave.push([x + w * i / 10, th + Math.sin(i * 1.3) * 5]);
    for (let i = 0; i <= 16; i++) sfc.push([x - 2 + (w + 4) * i / 16, surf + (i % 2 ? 4 : -3)]);
    const warm = mixc(glossOf(LAND.water, 80), T('elev-low'), 78), cold = mixc(LAND.deep, T('strata-6'), 72), coldDeep = mixc(LAND.deep, T('strata-6'), 45);
    const gw = `${id}gw`, gc = `${id}gc`, ge = `${id}ge`;
    s += `<defs><linearGradient id="${gw}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(surf)}" x2="0" y2="${f(th)}"><stop offset="0" style="stop-color:${glossOf(warm, 80)}"/><stop offset="1" style="stop-color:${warm}"/></linearGradient>`
      + `<linearGradient id="${gc}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(th)}" x2="0" y2="${f(y + h)}"><stop offset="0" style="stop-color:${cold}"/><stop offset="1" style="stop-color:${coldDeep}"/></linearGradient>`
      + `<linearGradient id="${ge}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${warm};stop-opacity:0"/><stop offset="0.5" style="stop-color:${mixc(warm, cold, 50)};stop-opacity:0.9"/><stop offset="1" style="stop-color:${cold};stop-opacity:0"/></linearGradient></defs>`;
    let wm = `<path d="${smooth(sfc)}L${f(x + w + 2)} ${f(th)}${smooth(wave.slice().reverse()).replace(/^M/, 'L')}L${f(x - 2)} ${f(surf)}Z" style="fill:url(#${gw})"/>`;
    let sp = ''; for (let i = 0; i < 14; i++) sp += circ(x + w * hash(i, 41), surf + (th - surf) * (0.2 + 0.7 * hash(i, 43)), 1.6 + hash(i, 47) * 1.4, glossOf(warm, 50), { rim: false, op: 0.85 });
    const fish = (fx, fy, k, dir) => path(`M${f(fx)} ${f(fy)}q${f(dir * 9 * k)} ${f(-6 * k)} ${f(dir * 18 * k)} 0q${f(-dir * 9 * k)} ${f(6 * k)} ${f(-dir * 18 * k)} 0Z`, T('gold', 88), { w: 1.6 })
      + path(`M${f(fx)} ${f(fy)}l${f(-dir * 7 * k)} ${f(-5 * k)}l0 ${f(10 * k)}Z`, shade(T('gold', 88), 80), { w: 1.4 }) + circ(fx + dir * 13 * k, fy - 1 * k, 1.3 * k, T('strata-6'), { rim: false });
    wm += sp + fish(x + w * 0.22, surf + (th - surf) * 0.45, 1.3, 1) + fish(x + w * 0.3, surf + (th - surf) * 0.7, 1, 1) + fish(x + w * 0.72, surf + (th - surf) * 0.55, 1.15, -1);
    wm += strokeP(smooth(sfc), glossOf(warm, 40), 4);
    s += G('warm', wm);
    let cd = path(smooth(wave) + `L${f(x + w + 2)} ${f(y + h + 2)}L${f(x - 2)} ${f(y + h + 2)}Z`, `url(#${gc})`, { rim: false });
    cd += `<rect x="${f(x - 2)}" y="${f(th - 16)}" width="${f(w + 4)}" height="34" style="fill:url(#${ge})"/>`;
    let dk = ''; for (let i = 0; i < 9; i++) dk += circ(x + w * hash(i, 53), th + (y + h - th) * (0.25 + 0.65 * hash(i, 59)), 1.3, glossOf(cold, 35), { rim: false, op: 0.5 });
    cd += dk + `<g style="opacity:0.5">${fish(x + w * 0.58, th + (y + h - th) * 0.55, 1.1, -1)}</g>`;
    s += G('cold', cd);
    s += rect(x, surf, w, y + h - surf, 'none', { rim: shade(LAND.deep, 50), w: 3, r: 0 });
    return { svg: s, surfaceY: surf, thermoY: th };
  }
  return { svg: s, surfaceY: surf };
}

/** Land with a horizon and a field in perspective inside the box: { svg (land), P(u, v) field point, sc(v) scale, hz }. */
function fieldLand(x, y, w, h, ground, seed) {
  const hz = y + h * 0.2, fy = y + h * 0.3, by = y + h;
  const hill = smooth([[x - 4, hz + 4], [x + w * 0.18, hz - h * 0.05], [x + w * 0.4, hz - h * 0.01], [x + w * 0.62, hz - h * 0.08], [x + w * 0.85, hz - h * 0.02], [x + w + 4, hz]]);
  let g = path(hill + `L${f(x + w + 4)} ${f(by + 2)}L${f(x - 4)} ${f(by + 2)}Z`, mixc(ground, LAND.stone, 72), { w: 2 });
  g += path(`M${f(x - 4)} ${f(hz + 6)}Q${f(x + w * 0.5)} ${f(hz + 1)} ${f(x + w + 4)} ${f(hz + 5)}L${f(x + w + 4)} ${f(by + 2)}L${f(x - 4)} ${f(by + 2)}Z`, ground, { w: 2 });
  g += strokeP(`M${f(x + w * 0.05)} ${f(hz + h * 0.1)}q${f(w * 0.1)} -3 ${f(w * 0.2)} 0M${f(x + w * 0.7)} ${f(hz + h * 0.07)}q${f(w * 0.1)} -3 ${f(w * 0.22)} 0`, glossOf(ground, 60), 2.2, { op: 0.7 });
  const pv = (v) => fy + (by - 2 - fy) * (v * (0.45 + 0.55 * v));
  const P = (u, v) => { const yy = pv(v), k = (yy - fy) / (by - fy); return [x + w * (0.2 - 0.17 * k) + w * (0.6 + 0.34 * k) * u, yy]; };
  return { svg: g, P, sc: (v) => 0.45 + 0.75 * ((pv(v) - fy) / (by - fy)), hz, fy, by };
}
/** A bare tree with a few dry leaves at (x, gy), h tall. */
function dryTree(x, gy, h) {
  const b = LAND.bark;
  let q = shadow(x, gy, h * 0.5) + path(`M${f(x - h * 0.05)} ${f(gy)}Q${f(x - h * 0.03)} ${f(gy - h * 0.4)} ${f(x - h * 0.015)} ${f(gy - h * 0.55)}L${f(x + h * 0.02)} ${f(gy - h * 0.55)}Q${f(x + h * 0.03)} ${f(gy - h * 0.4)} ${f(x + h * 0.05)} ${f(gy)}Z`, b, { w: 2 });
  const br = `M${f(x)} ${f(gy - h * 0.5)}Q${f(x - h * 0.2)} ${f(gy - h * 0.7)} ${f(x - h * 0.34)} ${f(gy - h * 0.82)}M${f(x - h * 0.17)} ${f(gy - h * 0.68)}l${f(-h * 0.02)} ${f(-h * 0.22)}M${f(x)} ${f(gy - h * 0.52)}Q${f(x + h * 0.06)} ${f(gy - h * 0.78)} ${f(x + h * 0.02)} ${f(gy - h)}M${f(x + h * 0.04)} ${f(gy - h * 0.7)}Q${f(x + h * 0.2)} ${f(gy - h * 0.76)} ${f(x + h * 0.32)} ${f(gy - h * 0.9)}M${f(x + h * 0.2)} ${f(gy - h * 0.77)}l${f(h * 0.1)} ${f(h * 0.02)}`;
  q += strokeP(br, rimOf(b), h * 0.06 + 2) + strokeP(br, b, h * 0.06) + strokeP(`M${f(x - h * 0.02)} ${f(gy - h * 0.1)}l0 ${f(-h * 0.35)}`, glossOf(b, 60), 1.6, { op: 0.8 });
  for (const [u, v] of [[-0.3, -0.84], [0.3, -0.92], [0.05, -1.0]]) q += ell(x + u * h, gy + v * h, h * 0.035, h * 0.02, T('elev-mid'), { w: 1.2 });
  return q;
}
/** A dry field in perspective on bare land with a horizon (x, y top-left, w, h): cracked plates, a wilted row, a dry tree. */
export function dryField(x, y, w, h, o = {}) {
  const ground = mixc(LAND.dryGrass, LAND.sand, 55), col = mixc(LAND.sand, T('elev-peak'), 72), crack = mixc(LAND.soil, LAND.dark, 55);
  const L = fieldLand(x, y, w, h, ground, 3), P = L.P;
  let s = L.svg + dryTree(x + w * 0.14, L.hz + h * 0.06, h * 0.32);
  s += path(line([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], true), crack, { w: 2.5 });
  const nx = o.nx ?? 6, ny = o.ny ?? 4, j = (i, k2, a) => (hash(i * 7 + k2, a) - 0.5) * 0.28;
  let plates = '', fine = '';
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const Q = (cc, rr) => [(cc + (cc % nx ? j(cc, rr, 1) : 0)) / nx, (rr + (rr % ny ? j(cc, rr, 2) : 0)) / ny];
    const cu = (c + 0.5) / nx, cv = (r + 0.5) / ny, gap = 0.1;
    const q = [Q(c, r), Q(c + 1, r), Q(c + 1, r + 1), Q(c, r + 1)].map(([u, v]) => P(u + (cu - u) * gap, v + (cv - v) * gap * 1.4));
    const lit = (r + c * 2) % 4 === 0;
    plates += path(line(q, true), lit ? glossOf(col, 82) : col, { rim: shade(col, 72), w: 1.6 });
    plates += strokeP(line([q[3], q[0], q[1]]), glossOf(col, 55), 1.6, { op: 0.8 });
    if (hash(r * nx + c, 9) > 0.55) { const m = P(cu, cv), e = P(cu + 0.06, cv + 0.12); fine += `M${f(m[0])} ${f(m[1])}L${f(e[0])} ${f(e[1])}`; }
  }
  s += plates + strokeP(fine, crack, 1.4, { op: 0.8 });
  let wl = '';
  for (let i = 0; i < 7; i++) {
    const [px, py] = P(0.08 + i * 0.14, 0.46), k = 16 * L.sc(0.46) * h / 100;
    wl += strokeP(`M${f(px)} ${f(py)}q${f(-1)} ${f(-k)} ${f(k * 0.5)} ${f(-k * 1.1)}q${f(k * 0.3)} 0 ${f(k * 0.5)} ${f(k * 0.6)}M${f(px)} ${f(py - k * 0.6)}q${f(-k * 0.4)} ${f(-k * 0.2)} ${f(-k * 0.6)} ${f(k * 0.4)}`, mixc(LAND.dryGrass, LAND.clay, 60), 2.4)
      + ell(px, py + 1, k * 0.35, k * 0.12, shade(col, 70), { rim: false, op: 0.6 });
  }
  s += wl;
  return G(o.id ?? 'dry', s);
}
/** A flooded field in perspective (x, y top-left, w, h): brown water over it, crop tips, a fence and a hut half under. o.level 0..1 (0.6). */
export function floodField(x, y, w, h, o = {}) {
  const lv = Math.max(0, Math.min(1, o.level ?? 0.6)), ground = mixc(LAND.grass, LAND.dryGrass, 55);
  const water = mixc(LAND.soil, LAND.water, 58), L = fieldLand(x, y, w, h, ground, 5), P = L.P, sk = h / 100;
  let s = L.svg;
  const fieldD = line([P(-0.04, -0.03), P(1.04, -0.03), P(1.04, 1.01), P(-0.04, 1.01)], true);
  s += path(fieldD, water, { rim: shade(water, 60), w: 2.5 });
  s += path(line([P(-0.04, -0.03), P(1.04, -0.03), P(1.04, 0.3), P(-0.04, 0.3)], true), glossOf(water, 78), { rim: false, op: 0.55 });
  s += path(line([P(-0.04, 0.7), P(1.04, 0.7), P(1.04, 1.01), P(-0.04, 1.01)], true), shade(water, 85), { rim: false, op: 0.6 });
  // hut at the back, its lower walls under the water
  const [hx, hy] = P(0.78, 0.12), hs = 0.42 * sk * L.sc(0.12), sub = 30 * hs * (0.3 + lv);
  s += mudHouse(hx, hy + sub, hs, { id: 'hut' });
  s += rect(hx - 64 * hs, hy - 1, 128 * hs, sub + 3, water, { rim: false, r: 0 }) + strokeP(`M${f(hx - 62 * hs)} ${f(hy)}l${f(124 * hs)} 0`, glossOf(water, 45), 2) + strokeP(`M${f(hx - 50 * hs)} ${f(hy + 5)}q${f(12 * hs)} -3 ${f(24 * hs)} 0q${f(12 * hs)} 3 ${f(24 * hs)} 0`, glossOf(water, 50), 1.6, { op: 0.8 });
  // fence posts along the left edge, half under
  let fence = '', rails = [];
  for (let i = 0; i < 5; i++) {
    const v = 0.15 + i * 0.2, [px, py] = P(0.02, v), k = L.sc(v) * sk, ph = 26 * k * (1.15 - lv * 0.5);
    fence += rect(px - 2.5 * k, py - ph, 5 * k, ph, LAND.bark, { r: 1, w: 1.4 }) + ell(px, py, 7 * k, 2.2 * k, 'none', { rim: glossOf(water, 45), w: 1.6 });
    rails.push([px, py - ph * 0.65]);
  }
  s += strokeP(line(rails), LAND.bark, 2.2) + fence;
  // crop tips poking out with rings of ripples
  let tips = '', rings = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const v = 0.2 + r * 0.24, [px, py] = P(0.14 + c * 0.15 + (r % 2) * 0.05, v), k = L.sc(v) * sk * (1.2 - lv * 0.6);
    tips += `M${f(px)} ${f(py)}q-1 ${f(-6 * k)} ${f(-4 * k)} ${f(-11 * k)}M${f(px + 1)} ${f(py)}q1 ${f(-7 * k)} ${f(5 * k)} ${f(-12 * k)}`;
    if ((r + c) % 2 === 0) rings += `M${f(px - 7 * k)} ${f(py + 1)}q${f(7 * k)} ${f(3 * k)} ${f(14 * k)} 0`;
  }
  s += strokeP(rings, glossOf(water, 45), 1.6, { op: 0.85 }) + strokeP(tips, LAND.grass, 2.6);
  let rp = ''; for (let i = 0; i < 5; i++) { const [px, py] = P(0.2 + (i % 3) * 0.28, 0.35 + Math.floor(i / 3) * 0.42); rp += `M${f(px)} ${f(py)}q${f(8 * sk)} -3 ${f(16 * sk)} 0q${f(8 * sk)} 3 ${f(16 * sk)} 0`; }
  s += strokeP(rp, glossOf(water, 55), 2, { op: 0.75 });
  return G(o.id ?? 'flood', s);
}

// ---- places ----------------------------------------------------------------------------------
/** Mud house with thick walls, a thatch roof and a wooden door. (x, gy) ground centre; s scale (1 = 120 px wide). */
export function mudHouse(x, gy, s = 1, o = {}) {
  const W = 120 * s, H = 62 * s, d = 26 * s, wall = T('strata-2'), roof = mixc(LAND.sand, LAND.dryGrass, 70);
  const x0 = x - W / 2, top = gy - H;
  let q = shadow(x + d / 2, gy, W + d);
  q += path(line([[x0 + W, gy], [x0 + W + d, gy - d * 0.5], [x0 + W + d, top - d * 0.5], [x0 + W, top]], true), shade(wall, 72));
  q += rect(x0, top, W, H, wall, { r: 2 * s, w: 2.5 });
  for (let i = 0; i < 6; i++) q += ell(x0 + W * (0.1 + hash(i, 3) * 0.8), top + H * (0.2 + hash(i, 5) * 0.6), 5 * s, 2.5 * s, glossOf(wall, 70), { rim: false, op: 0.7 });
  q += rect(x - 15 * s, gy - 42 * s, 30 * s, 42 * s, shade(wall, 55), { r: 1, rim: false });
  q += rect(x - 10 * s, gy - 40 * s, 22 * s, 40 * s, T('strata-3'), { r: 1, w: 2 });
  q += strokeP(`M${f(x - 3 * s)} ${f(gy - 38 * s)}l0 ${f(36 * s)}M${f(x + 4 * s)} ${f(gy - 38 * s)}l0 ${f(36 * s)}`, shade(T('strata-3'), 60), 1.6);
  q += rect(x0 + 12 * s, top + 16 * s, 20 * s, 16 * s, shade(wall, 45), { r: 1, w: 2 }) + strokeP(`M${f(x0 + 19 * s)} ${f(top + 16 * s)}l0 ${f(16 * s)}M${f(x0 + 25 * s)} ${f(top + 16 * s)}l0 ${f(16 * s)}`, T('strata-3'), 2);
  const rp = [[x0 - 12 * s, top + 6 * s], [x - 6 * s, top - 40 * s], [x + 6 * s, top - 40 * s], [x0 + W + d + 10 * s, top - d * 0.5 + 4 * s], [x0 + W + 4 * s, top + 8 * s]];
  q += path(line(rp, true), roof, { w: 2.5 });
  q += path(line([[x + 6 * s, top - 40 * s], [x0 + W + d + 10 * s, top - d * 0.5 + 4 * s], [x0 + W + 4 * s, top + 8 * s], [x + 10 * s, top - 30 * s]], true), shade(roof, 78), { rim: false });
  let th = ''; for (let i = 0; i < 9; i++) { const u = i / 9; th += `M${f(x0 - 8 * s + u * W * 0.9)} ${f(top + 4 * s)}l${f(8 * s)} ${f(-28 * s)}`; }
  q += strokeP(th, shade(roof, 60), 1.6, { op: 0.7 });
  return G(o.id ?? 'mudHouse', q);
}
/** Concrete house, flat roof, two storeys, tank on top. (x, gy) ground centre; s scale (1 = 110 px wide). */
export function concreteHouse(x, gy, s = 1, o = {}) {
  const W = 110 * s, H = 120 * s, d = 22 * s, c = LAND.concrete, x0 = x - W / 2, top = gy - H;
  let q = shadow(x + d / 2, gy, W + d);
  q += path(line([[x0 + W, gy], [x0 + W + d, gy - d * 0.5], [x0 + W + d, top - d * 0.5], [x0 + W, top]], true), shade(c, 72));
  q += path(line([[x0, top], [x0 + W, top], [x0 + W + d, top - d * 0.5], [x0 + d, top - d * 0.5]], true), glossOf(c, 70));
  q += rect(x0, top, W, H, c, { r: 1, w: 2.5 });
  q += strokeP(`M${f(x0)} ${f(top + H * 0.5)}l${f(W)} 0`, shade(c, 70), 3);
  for (const r2 of [0.12, 0.6]) for (const u of [0.12, 0.6]) q += rect(x0 + W * u, top + H * r2, W * 0.28, H * 0.24, LAND.glass, { r: 1, w: 2 }) + strokeP(`M${f(x0 + W * u + 4)} ${f(top + H * r2 + 4)}l${f(W * 0.12)} 0`, glossOf(LAND.glass, 45), 2.5);
  q += rect(x0 + W * 0.42, gy - H * 0.3, W * 0.16, H * 0.3, T('strata-5'), { r: 1 });
  q += rect(x0 + W * 0.62, top - 26 * s, 26 * s, 22 * s, T('strata-6'), { r: 5 * s }) + strokeP(`M${f(x0 + W * 0.64)} ${f(top - 20 * s)}l${f(10 * s)} 0`, glossOf(T('strata-6'), 50), 2);
  return G(o.id ?? 'concreteHouse', q);
}
/** A city block group with a road and few trees; o.green 'left' | 'right' adds a green edge. (x, gy) left end of the road; w wide. */
export function city(x, gy, w = 400, o = {}) {
  let bld = '', tr = '';
  const n = Math.max(3, Math.round(w / 70)), gx = o.green === 'left' ? x + w * 0.28 : x, gw = o.green ? w * 0.72 : w, boxes = [];
  if (o.blocks) {
    cityBlocks(gx, gx + gw, gy - 22, o.maxH ?? 190, Math.min(5, n)).forEach((q) => { boxes.push(q); bld += cityBlock(q, gy - 22, { lit: o.lit }); });
  }
  for (let i = 0; i < (o.blocks ? 0 : n); i++) {
    const bw = gw / n * 0.86, bx = gx + i * gw / n, bh = 80 + hash(i, 5) * 110, col = [LAND.concrete, mixc(LAND.concrete, T('strata-2'), 70), mixc(LAND.concrete, LAND.stone, 60)][i % 3];
    bld += path(line([[bx + bw, gy - 22], [bx + bw + 10, gy - 28], [bx + bw + 10, gy - 22 - bh - 6], [bx + bw, gy - 22 - bh]], true), shade(col, 70));
    bld += rect(bx, gy - 22 - bh, bw, bh, col, { r: 1, w: 2.2 });
    let win = ''; for (let r = 0; r < Math.floor(bh / 26); r++) for (let c2 = 0; c2 < Math.max(1, Math.floor(bw / 20)); c2++) win += `M${f(bx + 7 + c2 * 20)} ${f(gy - 22 - bh + 10 + r * 26)}h10v12h-10z`;
    bld += `<path d="${win}" style="fill:${LAND.glass}"/>`;
    boxes.push({ i, x: bx, y: gy - 22 - bh, w: bw, h: bh, col });
  }
  const road = rect(x, gy - 22, w, 22, T('strata-6'), { r: 0 }) + strokeP(`M${f(x + 6)} ${f(gy - 11)}L${f(x + w)} ${f(gy - 11)}`, T('elev-peak'), 2.5, { dash: '14 12', op: 0.8 });
  for (let i = 0; i < 2; i++) tr += tree(gx + gw * (0.3 + i * 0.4), gy - 20, 44, { kind: 'broadleaf', seed: i + 3 });
  let green = '';
  if (o.green) { const ex = o.green === 'left' ? x : x + w - w * 0.28; green = rect(ex, gy - 26, w * 0.28, 8, LAND.grass, { r: 3 }) + forest(ex, gy - 22, w * 0.28, 90, { seed: 4 }); }
  const svg = LG(G('buildings', bld) + G('road', road) + G('trees', tr) + (green ? G('green', green) : ''));
  return o.boxes ? { svg, boxes } : svg;
}
/** cityBlocks(x0, x1, gy, maxH, n) -> boxes [{ i, x, y, w, h, col }]: n blocks of varied widths and heights on the ground line gy. */
export function cityBlocks(x0, x1, gy, maxH = 225, n = 5) {
  const L = LAND, wt = [1.1, 0.85, 1.2, 0.9, 1.05].slice(0, n), sum = wt.reduce((a, b) => a + b, 0), hk = [0.62, 1, 0.5, 0.86, 0.72];
  const cols = [L.concrete, mixc(L.clay, L.concrete, 50), mixc(L.concrete, L.stone, 62), mixc(L.sand, L.concrete, 45)];
  let x = x0; const span = x1 - x0 - 10;
  return wt.map((k, i) => { const w = span * k / sum - 9, h = maxH * hk[i]; const q = { i, x, y: gy - h, w, h, col: cols[i % 4] }; x += w + 9; return q; });
}

/** cityBlock(q, gy, { lit 0..1 (0.38) }): one block from cityBlocks: lit face, shade side, parapet, water tank (even i),
 *  balconies, shop shutters, windows (share o.lit lit, for evening / night). */
export function cityBlock(q, gy, o = {}) {
  const L = LAND, c = q.col, rim = shade(c, 58), d = 9, lit = `color-mix(in oklab, color-mix(in oklch, var(--sim-warning) 12%, white) 78%, var(--sim-warning))`, cut = 1 - (o.lit ?? 0.38), dark = mixc(L.glass, L.dark, 62);
  let s = `<path d="M${f(q.x + q.w)} ${f(gy)}L${f(q.x + q.w + d)} ${f(gy - 5)}L${f(q.x + q.w + d)} ${f(q.y - 11)}L${f(q.x + q.w)} ${f(q.y - 6)}Z" style="fill:${shade(c, 68)};stroke:${rim};stroke-width:2;stroke-linejoin:round"/>`
    + `<rect x="${f(q.x)}" y="${f(q.y)}" width="${f(q.w)}" height="${f(q.h)}" rx="1.5" style="fill:${c};stroke:${rim};stroke-width:2.2"/>`
    + `<rect x="${f(q.x + 2.5)}" y="${f(q.y + 2)}" width="4" height="${f(q.h - 24)}" style="fill:${glossOf(c, 62)};opacity:0.7"/>`
    + `<rect x="${f(q.x - 2)}" y="${f(q.y - 7)}" width="${f(q.w + 4)}" height="8" rx="2" style="fill:${shade(c, 86)};stroke:${rim};stroke-width:2"/>`
    + `<path d="M${f(q.x)} ${f(q.y - 5)}h${f(q.w * 0.6)}" style="stroke:${glossOf(c, 55)};stroke-width:2;stroke-linecap:round;opacity:0.8"/>`;
  if (q.i % 2 === 0) { const tx = q.x + q.w - 22; s += `<rect x="${f(tx)}" y="${f(q.y - 24)}" width="15" height="17" rx="2" style="fill:${L.dark};stroke:${shade(L.dark, 70)};stroke-width:1.6"/><ellipse cx="${f(tx + 7.5)}" cy="${f(q.y - 24)}" rx="7.5" ry="2.6" style="fill:${glossOf(L.dark, 70)}"/><path d="M${f(tx + 4)} ${f(q.y - 7)}v-3m7 3v-3" style="stroke:${L.dark};stroke-width:2"/>`; }
  // shop shutters at the foot
  s += `<rect x="${f(q.x + 1)}" y="${f(gy - 22)}" width="${f(q.w - 2)}" height="21" style="fill:${shade(c, 80)}"/>`;
  let sh = ''; for (let k = 0; k < 5; k++) sh += `M${f(q.x + 4)} ${f(gy - 19 + k * 4)}h${f(q.w - 8)}`;
  s += `<path d="${sh}" style="stroke:${shade(c, 60)};stroke-width:1.4"/>`;
  const nc = Math.max(2, Math.floor((q.w - 8) / 17)), cw = (q.w - 10) / nc;
  let wl = '', wd = '', bal = '';
  for (let r = 0, wy = q.y + 14; wy < gy - 42; r++, wy += 23) {
    for (let k = 0; k < nc; k++) { const wx = q.x + 6 + k * cw + (cw - 10) / 2, on = hash(q.i * 31 + r * 7 + k, 2) > cut; (on ? (v) => { wl += v; } : (v) => { wd += v; })(`M${f(wx)} ${f(wy)}h10v13h-10z`); }
    if (q.i % 3 === 1 && r % 2 === 1) { bal += `M${f(q.x - 3)} ${f(wy + 16)}h${f(q.w + 6)}`; for (let bx = q.x; bx <= q.x + q.w; bx += 6) bal += `M${f(bx)} ${f(wy + 16)}v-7`; bal += `M${f(q.x - 3)} ${f(wy + 9)}h${f(q.w + 6)}`; }
  }
  s += `<path d="${wd}" style="fill:${dark};stroke:${rim};stroke-width:1"/><path d="${wl}" style="fill:${lit};stroke:${rim};stroke-width:1"/>`;
  if (bal) s += `<path d="${bal}" style="fill:none;stroke:${shade(c, 50)};stroke-width:2;stroke-linecap:round"/>`;
  return s;
}
/** houseGeo(kind, cx, gy, s): the cut-away house geometry { kind, cx, gy, s, x0, w, h, top, t (wall), tt, roofY, room {x, y, w, h} }. */
export function houseGeo(kind, cx, gy, s = 1) {
  if (kind === 'concrete') {
    const w = 110 * s, h = 120 * s, x0 = cx - w / 2, top = gy - h, t = 7 * s;
    return { kind, cx, gy, s, x0, w, h, top, t, tt: t, roofY: top, room: { x: x0 + w * 0.09, y: top + h * 0.5 + 3 * s, w: w * 0.82, h: h * 0.5 - 6 * s } };
  }
  // thick mud wall: about three times the concrete wall on screen
  const w = 120 * s, h = 62 * s, x0 = cx - w / 2, top = gy - h, t = 15 * s;
  return { kind, cx, gy, s, x0, w, h, top, t, tt: 7 * s, roofY: top - 22 * s, room: { x: x0 + 7 * s + t, y: top + 8 * s, w: w - 14 * s - 2 * t, h: h - 11 * s } };
}

// the cut: room interior, the wall section around it (thin concrete, thick mud with straw and a wooden post), a bed, the thermometer
function houseCut(Hs, level) {
  const L = LAND, r = Hs.room, t = Hs.t, tt = Hs.tt, s = Hs.s;
  const back = Hs.kind === 'concrete' ? mixc(L.concrete, L.sand, 55) : mixc(L.sand, L.soil, 60);
  const sec = Hs.kind === 'concrete' ? mixc(L.stone, L.dark, 75) : L.clay;
  let q = `<path d="M${f(r.x - t)} ${f(r.y - tt)}h${f(r.w + 2 * t)}v${f(r.h + tt)}h${f(-r.w - 2 * t)}Z M${f(r.x)} ${f(r.y)}v${f(r.h)}h${f(r.w)}v${f(-r.h)}Z" style="fill:${sec};fill-rule:evenodd;stroke:${mixc(sec, L.dark, 60)};stroke-width:2"/>`;
  if (Hs.kind === 'mud') {
    // packed mud courses, a lit outer edge, straw flecks, a wooden post in each wall and a beam over the room
    const wood = L.bark, woodRim = mixc(L.bark, L.dark, 55);
    let crs = '', lit = '', st2 = '';
    [r.x - t, r.x + r.w].forEach((wx, side) => {
      for (let yy = r.y - tt + 7 * s, k = 0; yy < r.y + r.h - 3; yy += 7 * s, k++) {
        const j = (hash(k, side + 3) - 0.5) * 2 * s;
        crs += `M${f(wx + 2)} ${f(yy + j)}q${f(t * 0.25)} ${f(-2 * s)} ${f(t * 0.5)} 0t${f(t * 0.5 - 4)} 0`;
      }
      lit += `M${f(wx + (side ? t - 3 : 3))} ${f(r.y - tt + 3)}V${f(r.y + r.h - 3)}`;
      for (let i = 0; i < 9; i++) { const yy = r.y + r.h * hash(i, side + 4), xx = wx + t * (0.12 + 0.7 * hash(i, side + 6)); st2 += `M${f(xx)} ${f(yy)}l${f(4 * s)} ${f(-1.6 * s)}`; }
    });
    q += `<path d="${crs}" style="fill:none;stroke:${shade(sec, 76)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`
      + `<path d="${lit}" style="stroke:${glossOf(sec, 62)};stroke-width:3;stroke-linecap:round;opacity:0.75"/>`
      + `<path d="${st2}" style="stroke:${L.sand};stroke-width:2;stroke-linecap:round;opacity:0.9"/>`;
    for (const px of [r.x - t * 0.5, r.x + r.w + t * 0.5]) {
      q += `<rect x="${f(px - t * 0.16)}" y="${f(r.y - tt)}" width="${f(t * 0.32)}" height="${f(r.h + tt)}" rx="2" style="fill:${wood};stroke:${woodRim};stroke-width:1.8"/>`
        + `<path d="M${f(px - t * 0.04)} ${f(r.y + 4)}V${f(r.y + r.h - 6)}" style="stroke:${glossOf(wood, 62)};stroke-width:1.8;opacity:0.8"/>`;
    }
    q += `<rect x="${f(r.x - t)}" y="${f(r.y - tt)}" width="${f(r.w + 2 * t)}" height="${f(tt * 0.8)}" rx="2" style="fill:${wood};stroke:${woodRim};stroke-width:1.8"/>`
      + `<path d="M${f(r.x - t + 4)} ${f(r.y - tt + 3)}h${f(r.w + 2 * t - 8)}" style="stroke:${glossOf(wood, 62)};stroke-width:1.8;opacity:0.8"/>`;
  } else {
    let dots = ''; for (let i = 0; i < 10; i++) dots += `M${f(r.x - t / 2)} ${f(r.y + r.h * hash(i, 2))}h0.1M${f(r.x + r.w + t / 2)} ${f(r.y + r.h * hash(i, 3))}h0.1`;
    q += `<path d="${dots}" style="stroke:${L.stone};stroke-width:2.5;stroke-linecap:round"/>`;
  }
  q += `<rect x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="${f(r.h)}" style="fill:${back}"/>`
    + `<rect x="${f(r.x)}" y="${f(r.y + r.h - 10 * s)}" width="${f(r.w)}" height="${f(10 * s)}" style="fill:${mixc(back, L.dark, 72)}"/>`
    + `<rect x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="6" style="fill:${L.dark};opacity:0.18"/>`;
  // a low bed (charpai) on the floor, right side of the room
  const bx = r.x + r.w * 0.5, bw = r.w * 0.42, by = r.y + r.h - 10 * s - 14 * s;
  q += `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(6 * s)}" rx="2" style="fill:${L.bark};stroke:${mixc(L.bark, L.dark, 60)};stroke-width:1.5"/>`
    + `<path d="M${f(bx + 3)} ${f(by + 6 * s)}v${f(8 * s)}M${f(bx + bw - 3)} ${f(by + 6 * s)}v${f(8 * s)}" style="stroke:${L.bark};stroke-width:${f(3 * s)};stroke-linecap:round"/>`
    + `<path d="M${f(bx + 4)} ${f(by + 2)}h${f(bw - 8)}" style="stroke:${L.sand};stroke-width:2;stroke-dasharray:4 3"/>`;
  const th = Math.max(Math.min(r.h - 16, 96), Math.min(r.h - 6, 40));
  q += thermometer(r.x + 22, r.y + (r.h - th) / 2 - 2, th, level, { narr: 'thermometer' });
  return q;
}

/** houseCutaway(x, gy, s, { kind 'concrete' | 'mud', level 0..1 (thermometer, 0.55), at }): the house (concreteHouse or mudHouse)
 *  cut away to one room: thin concrete wall or thick mud wall with straw and wooden posts, a low bed, a thermometer on
 *  the back wall. o.at gets the houseGeo fields (room, t, roofY ...). narr concreteHouse | mudHouse, thermometer. */
export function houseCutaway(x, gy, s = 1, o = {}) {
  const kind = o.kind === 'mud' ? 'mud' : 'concrete', Hs = houseGeo(kind, x, gy, s);
  if (o.at) Object.assign(o.at, Hs);
  return (kind === 'mud' ? mudHouse(x, gy, s) : concreteHouse(x, gy, s)) + houseCut(Hs, o.level ?? 0.55);
}
/**
 * Village rooftops seen from a slight top angle: { svg, roofs: [{ x, y, w, h, kind, i }] }. o.kinds: list of
 * 'tin'|'tile'|'flat'. Flat concrete roofs carry a water tank; tin is corrugated with stones; tile is pitched.
 * A lane runs between the rows. narr rooftops, roof-<i>.
 */
export function rooftops(x, y, w, h, o = {}) {
  const cols = o.cols ?? 4, rows = o.rows ?? 2, cw = w / cols, rh = h / rows, roofs = [];
  const earth = mixc(LAND.sand, LAND.soil, 70), lane = mixc(LAND.sand, T('elev-peak'), 70);
  let s = rect(x, y, w, h, earth, { r: 14, rim: shade(earth, 80), w: 1.6 });
  for (let r = 0; r < rows - 1; r++) { const ly = y + (r + 1) * rh - rh * 0.06; s += rect(x + 2, ly, w - 4, rh * 0.18, lane, { rim: false, r: 2 }) + strokeP(`M${f(x + 6)} ${f(ly + rh * 0.16)}h${f(w - 12)}`, shade(earth, 65), 2, { op: 0.6 }); }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, kind = o.kinds?.[i] ?? ['tile', 'tin', 'flat', 'tile', 'flat', 'tin'][(i + r) % 6];
    const jx = (hash(i, 13) - 0.5) * cw * 0.1, jy = (hash(i, 17) - 0.5) * rh * 0.06, jw = 0.88 + 0.12 * hash(i, 19);
    const bx = x + c * cw + cw * 0.12 + jx, by = y + r * rh + rh * 0.14 + jy, bw = cw * 0.76 * jw, bh = rh * 0.62, wall = rh * 0.16;
    if (c < cols - 1 && hash(i, 23) > 0.45) s += circ(x + (c + 1) * cw, y + r * rh + rh * 0.3, Math.min(cw, rh) * 0.11, LAND.leaf, { w: 1.6 }) + circ(x + (c + 1) * cw - 2, y + r * rh + rh * 0.27, Math.min(cw, rh) * 0.05, glossOf(LAND.leaf, 65), { rim: false });
    const wc = kind === 'flat' ? mixc(LAND.concrete, T('strata-2'), 60) : T('strata-2');
    let q = shadow(bx + bw / 2 + 4, by + bh + wall, bw * 1.05, { op: 0.18 });
    q += rect(bx, by + bh - 2, bw, wall + 2, shade(wc, 84), { r: 1 }) + rect(bx + bw * 0.14, by + bh + wall * 0.25, bw * 0.12, wall * 0.75, T('strata-6', 80), { r: 1, w: 1.2 }) + rect(bx + bw * 0.6, by + bh + wall * 0.22, bw * 0.16, wall * 0.42, LAND.glass, { r: 1, w: 1.2 });
    if (kind === 'flat') {
      const col = LAND.concrete;
      q += rect(bx, by, bw, bh, col, { r: 2, w: 2.2 }) + rect(bx + 4, by + 4, bw - 8, bh - 8, shade(col, 90), { rim: shade(col, 70), w: 1.6, r: 1 })
        + strokeP(`M${f(bx + 2)} ${f(by + bh - 2)}V${f(by + 2)}H${f(bx + bw - 2)}`, glossOf(col, 55), 2);
      const tr = Math.min(bw, bh) * 0.17, tx = bx + bw - tr - 8, ty = by + tr * 0.6 + 8, tk = T('strata-6', 88);
      q += rect(tx - tr, ty, tr * 2, tr * 1.5, tk, { r: 2, w: 1.6 }) + ell(tx, ty, tr, tr * 0.42, glossOf(tk, 72), { w: 1.6 }) + strokeP(`M${f(tx - tr * 0.6)} ${f(ty + 3)}v${f(tr * 1.2)}`, glossOf(tk, 55), 2, { op: 0.8 });
      q += rect(bx + 8, by + 8, bw * 0.22, bh * 0.3, mixc(col, T('strata-2'), 70), { r: 1, w: 1.6 });
    } else if (kind === 'tin') {
      const col = mixc(LAND.concrete, LAND.ice, 60);
      q += rect(bx, by, bw, bh, col, { r: 2, w: 2.2 }) + rect(bx + 2, by + bh * 0.55, bw - 4, bh * 0.43, shade(col, 88), { rim: false, r: 1 });
      let l = '', g = ''; for (let k2 = 1; k2 < 9; k2++) { const xx = bx + bw * k2 / 9; l += `M${f(xx)} ${f(by + 2)}v${f(bh - 4)}`; g += `M${f(xx - 3)} ${f(by + 3)}v${f(bh - 6)}`; }
      q += strokeP(g, glossOf(col, 55), 1.6, { op: 0.8 }) + strokeP(l, shade(col, 68), 1.6) + ell(bx + bw * 0.3, by + bh * 0.4, bw * 0.05, bh * 0.07, mixc(LAND.clay, col, 45), { rim: false, op: 0.6 });
      for (const [u, v] of [[0.22, 0.25], [0.72, 0.3], [0.5, 0.75]]) q += ell(bx + bw * u, by + bh * v, bw * 0.045, bh * 0.06, LAND.stone, { w: 1.2 });
    } else {
      const col = LAND.clay, ry = by + bh * 0.38;
      q += rect(bx, by, bw, bh, col, { r: 2, w: 2.2 }) + rect(bx + 1, by + 1, bw - 2, ry - by, shade(col, 78), { rim: false, r: 1 });
      let t = ''; for (let k2 = 1; k2 < 4; k2++) { const yy = ry + (by + bh - ry) * k2 / 4; for (let xx = bx + 2; xx < bx + bw - 6; xx += 9) t += `M${f(xx)} ${f(yy - 4)}q4.5 5 9 0`; }
      q += strokeP(t, shade(col, 65), 1.6) + strokeP(`M${f(bx)} ${f(ry)}h${f(bw)}`, shade(col, 55), 3.2) + strokeP(`M${f(bx + 3)} ${f(ry + 3)}h${f(bw - 6)}`, glossOf(col, 55), 1.8, { op: 0.85 });
    }
    s += `<g data-narr="roof-${i}">${q}</g>`;
    roofs.push({ x: bx, y: by, w: bw, h: bh + wall, kind, i });
  }
  return { svg: G('rooftops', s), roofs };
}

// ---- wave 1 parts: solar panels, road, paved path, AC unit, thermometer, soil ----------------------
const quad = (a, b, c, d) => `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}L${f(d[0])} ${f(d[1])}Z`;
const lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
/** One solar module on a quad (bl, br, tr, tl): frame, dark blue cells with a pale grid, lit top edge, glint. */
function module(bl, br, tr, tl, nx = 6, ny = 3) {
  const fr = mixc(LAND.concrete, T('elev-peak'), 55), cell = mixc(T('sea-deep'), T('strata-6'), 62);
  let s = path(quad(bl, br, tr, tl), fr, { rim: shade(fr, 55), w: 2 });
  const k = 0.06, a = lerp2(lerp2(bl, tl, k), lerp2(br, tr, k), k), b = lerp2(lerp2(br, tr, k), lerp2(bl, tl, k), k);
  const c = lerp2(lerp2(tr, br, k), lerp2(tl, bl, k), k), d = lerp2(lerp2(tl, bl, k), lerp2(tr, br, k), k);
  s += path(quad(a, b, c, d), cell, { rim: shade(cell, 60), w: 1.4 });
  let g = '';
  for (let i = 1; i < nx; i++) { const p = lerp2(a, b, i / nx), q = lerp2(d, c, i / nx); g += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`; }
  for (let j = 1; j < ny; j++) { const p = lerp2(a, d, j / ny), q = lerp2(b, c, j / ny); g += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`; }
  s += strokeP(g, glossOf(cell, 42), 1.3, { op: 0.8 });
  // sky glint on the upper left cells, lit top edge of the frame
  const g0 = lerp2(d, c, 0.08), g1 = lerp2(d, c, 0.42), g2 = lerp2(a, b, 0.16), g3 = lerp2(a, b, 0.02);
  s += path(quad(lerp2(g3, g0, 0.35), lerp2(g2, g1, 0.35), g1, g0), glossOf(cell, 70), { rim: false, op: 0.28 });
  return s + strokeP(`M${f(tl[0])} ${f(tl[1])}L${f(tr[0])} ${f(tr[1])}`, glossOf(fr, 75), 2.4);
}
/** panelRows(x, y, w, h, o): a solar farm on the ground in perspective rows (back row smaller). o: rows (3), gap (1:
 *  spacing between rows), cols (modules per front row, 4), narr ('panels'). Draw on a ground; (x, y) top left. */
export function panelRows(x, y, w, h, o = {}) {
  const rows = o.rows ?? 3, gap = o.gap ?? 1, legC = shade(LAND.concrete, 62);
  const step = h / (rows - 1 + 1.45 / Math.max(0.6, gap)) , ph0 = step * 0.95 / Math.max(0.75, gap) * 0.62;
  let s = '';
  for (let r = 0; r < rows; r++) {
    const u = rows === 1 ? 1 : r / (rows - 1), k = 0.62 + 0.38 * u, rw = w * (0.74 + 0.26 * u), rx = x + (w - rw) / 2;
    const yb = y + h - (rows - 1 - r) * step, ph = Math.min(ph0 * 1.3, step * 1.15) * k * 1.3, lh = ph * 0.32, tilt = rw * 0.012;
    const n = Math.max(2, Math.round((o.cols ?? 4) * (0.7 + 0.3 * u))), sg = 4 * k, mw = (rw - sg * (n - 1)) / n;
    s += shadow(x + w / 2, yb + 2, rw * 1.02, { op: 0.2 });
    for (let i = 0; i < n; i++) {
      const x0 = rx + i * (mw + sg), x1 = x0 + mw, bot = yb - lh, top = bot - ph;
      s += strokeP(`M${f(x0 + mw * 0.15)} ${f(bot - 2)}V${f(yb)}M${f(x1 - mw * 0.15)} ${f(bot - 2)}V${f(yb)}M${f(x0 + mw * 0.15)} ${f(top + ph * 0.5)}L${f(x0 + mw * 0.15)} ${f(bot)}`, legC, Math.max(2, 3.2 * k));
      s += module([x0, bot], [x1, bot], [x1 - tilt, top], [x0 + tilt, top], 6, 3);
    }
  }
  return G(o.narr ?? 'panels', s);
}
/** roofPanels(box, o): solar panels laid on one rooftops() roof box (roofs[i]): two modules on short legs. narr 'panels' */
export function roofPanels(box, o = {}) {
  const fx = box.x + box.w * 0.1, fw = box.w * 0.8, fy = box.y + box.h * 0.12, fh = box.h * 0.5, n = o.n ?? 2, sg = 4, mw = (fw - sg * (n - 1)) / n;
  let s = shadow(fx + fw / 2 + 3, fy + fh + 3, fw, { op: 0.25 });
  for (let i = 0; i < n; i++) { const x0 = fx + i * (mw + sg), x1 = x0 + mw; s += module([x0, fy + fh], [x1, fy + fh], [x1 - 2, fy], [x0 + 2, fy], 4, 2); }
  return G(o.narr ?? 'panels', s);
}
/** road(x, gy, w, h, o): a dark asphalt strip from its far edge gy (top) to gy + h, slight perspective (far edge 92 per
 *  cent), grain, kerbs, a dashed lane line. narr 'road'. L03 TwoSurfaces pairs it with pavedPath. */
export function road(x, gy, w, h, o = {}) {
  const ink = mixc(T('strata-6', 92), T('strata-5'), 72), kerb = mixc(LAND.concrete, T('elev-peak'), 50), lane = mixc(T('elev-peak', 96), T('warning'), 78);
  const inset = w * 0.04, tl = [x + inset, gy], tr = [x + w - inset, gy], br = [x + w, gy + h], bl = [x, gy + h];
  const id = o.id ?? `rd${Math.round(x)}x${Math.round(gy)}`;
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(ink, 86)}"/><stop offset="1" style="stop-color:${shade(ink, 80)}"/></linearGradient></defs>`;
  s += `<path d="${quad(bl, br, tr, tl)}" style="fill:url(#${id});stroke:${shade(ink, 60)};stroke-width:2.5;stroke-linejoin:round"/>`;
  let gr = '', gl = '';
  for (let i = 0; i < Math.round(w * h / 260); i++) {
    const v = hash(i, 3), u = hash(i, 5), y = gy + 6 + v * (h - 12), half = (w - 2 * inset * (1 - v)) / 2, xx = x + w / 2 + (u - 0.5) * 2 * half * 0.96;
    const dash = `M${f(xx)} ${f(y)}h${f(1.4 + v * 1.6)}`;
    if (i % 3) gr += dash; else gl += dash;
  }
  s += strokeP(gr, shade(ink, 62), 1.8, { op: 0.7 }) + strokeP(gl, glossOf(ink, 60), 1.6, { op: 0.6 });
  const kh = Math.max(4, h * 0.07);
  s += path(quad([tl[0], gy + kh], [tr[0], gy + kh], tr, tl), kerb, { w: 1.6 }) + strokeP(`M${f(tl[0])} ${f(gy + 1)}H${f(tr[0])}`, glossOf(kerb, 70), 2);
  s += path(quad(bl, br, [br[0] - inset * kh / h, gy + h - kh], [bl[0] + inset * kh / h, gy + h - kh]), shade(kerb, 88), { w: 1.6 });
  // lane: 'along' (the road runs away from the viewer: dashes down the middle, longer and wider as they come near),
  // 'across' (the road runs sideways: thin long dashes across), 'auto' picks along when the strip is deep (h > 0.45 w)
  const mode = o.lane === 'along' || o.lane === 'across' ? o.lane : (h > w * 0.45 ? 'along' : 'across');
  if (o.lane === false) return G(o.narr ?? 'road', s);
  if (mode === 'along') {
    const lx = x + w / 2, y1 = gy + h - (o.laneStop ?? h * 0.12);
    let yy = gy + 14, d = '', dk = '';
    while (yy < y1 - 6) {
      const u = (yy - gy) / h, len = Math.min(y1 - yy, 10 + 22 * u), wd = 3 + 4 * u;
      d += `<path d="M${f(lx)} ${f(yy)}V${f(yy + len)}" style="stroke:${lane};stroke-width:${f(wd)};stroke-linecap:round"/>`;
      dk += `<path d="M${f(lx + 1.5)} ${f(yy + 1.5)}V${f(yy + len + 1.5)}" style="stroke:${shade(lane, 60)};stroke-width:${f(wd)};stroke-linecap:round;opacity:0.6"/>`;
      yy += len + 10 + 10 * u;
    }
    return G(o.narr ?? 'road', s + dk + d);
  }
  const my = gy + h * 0.52, lw = Math.max(3, Math.min(5, h * 0.075)); let dl = '';
  for (let xx = x + w * 0.06; xx < x + w * 0.92; xx += w * 0.14) dl += `M${f(xx)} ${f(my)}h${f(Math.max(w * 0.075, lw * 4))}`;
  s += strokeP(dl, shade(lane, 70), lw + 2) + strokeP(dl, lane, lw);
  return G(o.narr ?? 'road', s);
}
/** pavedPath(x, gy, w, h, o): a pale slab path from its far edge gy to gy + h in slight perspective: slabs with joints,
 *  each slab a little different, a lit top edge on each row. narr 'path'. */
export function pavedPath(x, gy, w, h, o = {}) {
  const slab = mixc(LAND.concrete, LAND.sand, 66), jt = shade(slab, 62), inset = w * 0.04, rows = o.rows ?? 4;
  let s = path(quad([x, gy + h], [x + w, gy + h], [x + w - inset, gy], [x + inset, gy]), shade(slab, 80), { w: 2.5 });
  let yy = gy;
  for (let r = 0; r < rows; r++) {
    const rh = h * (0.7 + 0.6 * r / Math.max(1, rows - 1)) / rows, v0 = (yy - gy) / h, v1 = (yy + rh - gy) / h;
    const x0a = x + inset * (1 - v0), x1a = x + w - inset * (1 - v0), x0b = x + inset * (1 - v1), x1b = x + w - inset * (1 - v1);
    const n = Math.max(3, Math.round(w / (rh * 1.6))), off = r % 2 ? 0.5 : 0;
    for (let i = -1; i < n; i++) {
      const ua = Math.max(0, (i + off) / n), ub = Math.min(1, (i + 1 + off) / n); if (ub <= ua) continue;
      const c = mixc(slab, hash(r * 9 + i, 7) > 0.5 ? T('elev-peak', 94) : LAND.stone, 86 + hash(r * 9 + i, 11) * 10);
      const a = [x0b + (x1b - x0b) * ua + 1.5, yy + rh - 1.5], b = [x0b + (x1b - x0b) * ub - 1.5, yy + rh - 1.5], cc = [x0a + (x1a - x0a) * ub - 1.5, yy + 1.5], d = [x0a + (x1a - x0a) * ua + 1.5, yy + 1.5];
      s += path(quad(a, b, cc, d), c, { rim: jt, w: 1.6 }) + strokeP(`M${f(d[0] + 2)} ${f(d[1] + 1.5)}L${f(cc[0] - 2)} ${f(cc[1] + 1.5)}`, glossOf(c, 70), 1.8, { op: 0.9 });
    }
    yy += rh;
  }
  return G(o.narr ?? 'path', s);
}
/** acUnit(x, y, s, o): an outdoor AC unit, (x, y) top left, 96 x 66 at s 1, on two wall brackets: a box with a lit
 *  top and a shaded side, a grille on the left, a fan behind a guard on the right. o.phase turns the fan (live layer).
 *  o.at receives { vent: {x, y, w} } (the top, where heat leaves: EmlFlow heatOut there). narr 'ac' */
export function acUnit(x, y, s = 1, o = {}) {
  const w = 96 * s, h = 66 * s, dep = 10 * s, body = mixc(LAND.concrete, T('elev-peak', 96), 45), dark = T('strata-6', 88);
  let q = shadow(x + w / 2 + 4, y + h + 14 * s, w * 0.9, { op: 0.15 });
  q += strokeP(`M${f(x + w * 0.18)} ${f(y + h)}v${f(12 * s)}h${f(-10 * s)}M${f(x + w * 0.82)} ${f(y + h)}v${f(12 * s)}h${f(10 * s)}`, shade(body, 55), 3.2 * s);
  q += path(`M${f(x + w)} ${f(y)}l${f(dep)} ${f(-dep * 0.6)}v${f(h)}l${f(-dep)} ${f(dep * 0.6)}Z`, shade(body, 76), { w: 1.8 });
  q += path(`M${f(x)} ${f(y)}l${f(dep)} ${f(-dep * 0.6)}h${f(w)}l${f(-dep)} ${f(dep * 0.6)}Z`, glossOf(body, 60), { w: 1.8 });
  q += rect(x, y, w, h, body, { r: 4 * s, w: 2.2 }) + strokeP(`M${f(x + 3)} ${f(y + h - 3)}V${f(y + 3)}H${f(x + w - 3)}`, glossOf(body, 70), 2);
  let sl = ''; for (let i = 0; i < 6; i++) sl += `M${f(x + 8 * s)} ${f(y + (12 + i * 8.5) * s)}h${f(w * 0.3)}`;
  q += rect(x + 5 * s, y + 6 * s, w * 0.36, h - 12 * s, shade(body, 86), { r: 2, w: 1.4 }) + strokeP(sl, shade(body, 58), 2.4 * s);
  const fx = x + w * 0.7, fy = y + h / 2, fr = h * 0.38, ph = (o.phase ?? 0) * Math.PI * 2;
  q += circ(fx, fy, fr, dark, { w: 2 });
  let bl = ''; for (let i = 0; i < 4; i++) { const a = ph + i * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); bl += `M${f(fx)} ${f(fy)}Q${f(fx + (c * 0.9 - sn * 0.5) * fr)} ${f(fy + (sn * 0.9 + c * 0.5) * fr)} ${f(fx + c * fr * 0.88)} ${f(fy + sn * fr * 0.88)}Z`; }
  q += path(bl, mixc(body, dark, 55), { rim: shade(body, 50), w: 1.2 }) + circ(fx, fy, fr * 0.16, shade(body, 70), { w: 1.2 });
  q += `<circle cx="${f(fx)}" cy="${f(fy)}" r="${f(fr * 0.62)}" style="fill:none;stroke:${shade(body, 60)};stroke-width:1.4"/>`
    + `<circle cx="${f(fx)}" cy="${f(fy)}" r="${f(fr)}" style="fill:none;stroke:${glossOf(body, 40)};stroke-width:2"/>`
    + strokeP(`M${f(fx - fr)} ${f(fy)}H${f(fx + fr)}M${f(fx)} ${f(fy - fr)}V${f(fy + fr)}`, shade(body, 60), 1.4);
  if (o.at) o.at.vent = { x: x + dep / 2, y: y - dep * 0.6, w };
  return G(o.narr ?? 'ac', q);
}
/** thermometer(x, y, h, level, o): glass tube with a bulb, (x, y) = top of the tube, h to the bottom of the bulb;
 *  red column up to level 0..1, ticks on the right, lit left side, on a small plate. Reads at h 120. narr 'thermometer' */
export function thermometer(x, y, h, level = 0.5, o = {}) {
  const tw = Math.max(12, h * 0.11), br = tw * 0.95, tb = y + h - br * 1.7, glass = mixc(T('ice'), T('elev-peak', 98), 40), red = T('series-6', 96);
  const plate = mixc(LAND.bark, LAND.sand, 55), top = y + tw * 0.6, len = tb - top, cy = tb - clamp(level) * len;
  let q = rect(x - tw * 1.55, y - tw * 0.6, tw * 3.1, h + tw * 0.9, plate, { r: tw * 0.8, w: 2.2 }) + strokeP(`M${f(x - tw * 1.2)} ${f(y + h)}V${f(y - tw * 0.1)}`, glossOf(plate, 60), 2.2, { op: 0.8 });
  q += rect(x - tw / 2, y, tw, tb - y + br * 0.4, glass, { r: tw / 2, w: 2 });
  q += circ(x, tb + br * 0.7, br, glass, { w: 2 });
  q += rect(x - tw * 0.24, cy, tw * 0.48, tb - cy + br * 0.6, red, { r: tw * 0.24, rim: false }) + circ(x, tb + br * 0.7, br * 0.74, red, { rim: shade(red, 60), w: 1.6 });
  q += circ(x - br * 0.28, tb + br * 0.45, br * 0.22, glossOf(red, 70), { rim: false, op: 0.9 });
  q += strokeP(`M${f(x - tw * 0.26)} ${f(y + tw * 0.4)}V${f(tb - 2)}`, glossOf(glass, 80), Math.max(1.8, tw * 0.16), { op: 0.85 });
  let tk = ''; for (let i = 0; i <= 4; i++) { const ty = top + (len * i) / 4; tk += `M${f(x + tw * 0.62)} ${f(ty)}h${f(i % 2 ? tw * 0.4 : tw * 0.68)}`; }
  q += strokeP(tk, shade(plate, 50), 2.2);
  return G(o.narr ?? 'thermometer', q);
}
const clamp = (u) => Math.max(0, Math.min(1, u));
/** soilBox(x, y, w, h, o): a slice of soil from its top line y down: darker with depth, a lit grassy top edge, crumbs,
 *  small stones, root hairs and grains. o: id (unique per svg), roots (true), r (6), narr ('soil'). */
export function soilBox(x, y, w, h, o = {}) {
  const id = o.id ?? `sb${Math.round(x)}x${Math.round(y)}`, top = mixc(LAND.soil, LAND.clay, 70), deep = mixc(LAND.dark, LAND.clay, 60);
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${top}"/><stop offset="0.55" style="stop-color:${mixc(top, deep, 55)}"/><stop offset="1" style="stop-color:${deep}"/></linearGradient></defs>`;
  s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${o.r ?? 6}" style="fill:url(#${id});stroke:${shade(deep, 70)};stroke-width:2.5"/>`;
  s += strokeP(`M${f(x + 2)} ${f(y + h * 0.16)}Q${f(x + w * 0.3)} ${f(y + h * 0.2)} ${f(x + w / 2)} ${f(y + h * 0.15)}T${f(x + w - 2)} ${f(y + h * 0.17)}`, shade(top, 72), 1.6, { op: 0.6 });
  let cr = '', cl = '';
  for (let i = 0; i < Math.round(w * h / 140); i++) {
    const px = x + 5 + hash(i, 31) * (w - 10), py = y + 6 + hash(i, 37) * (h - 10), dz = (py - y) / h, rr = 1.2 + hash(i, 41) * 2;
    if (dz > 0.92) continue;
    const crumb = `M${f(px - rr)} ${f(py)}a${f(rr)} ${f(rr * 0.8)} 0 1 0 ${f(rr * 2)} 0a${f(rr)} ${f(rr * 0.8)} 0 1 0 ${f(-rr * 2)} 0`;
    if (hash(i, 43) > 0.45) cr += crumb; else cl += crumb;
  }
  s += `<path d="${cr}" style="fill:${shade(top, 66)};opacity:0.75"/><path d="${cl}" style="fill:${glossOf(top, 50)};opacity:0.55"/>`;
  for (let i = 0; i < Math.max(3, Math.round(w / 45)); i++) {
    const px = x + 10 + hash(i, 53) * (w - 20), py = y + h * (0.35 + hash(i, 59) * 0.55), rx = 4 + hash(i, 61) * 5, st = LAND.stone;
    s += ell(px, py, rx, rx * 0.66, st, { w: 1.4 }) + ell(px - rx * 0.3, py - rx * 0.25, rx * 0.35, rx * 0.2, glossOf(st, 60), { rim: false });
  }
  if (o.roots !== false) {
    let rt = ''; const rc = mixc(LAND.sand, T('elev-peak'), 55);
    for (let i = 0; i < Math.max(2, Math.round(w / 60)); i++) { const px = x + 14 + hash(i, 67) * (w - 28), l = h * (0.25 + hash(i, 71) * 0.3); rt += `M${f(px)} ${f(y + 2)}q${f(-5)} ${f(l * 0.5)} ${f(2)} ${f(l)}M${f(px - 1)} ${f(y + l * 0.45)}l${f(-7)} ${f(6)}`; }
    s += strokeP(rt, shade(rc, 72), 2.4, { op: 0.75 }) + strokeP(rt, rc, 1.2, { op: 0.8 });
  }
  const gc = LAND.grass; let bl = '';
  for (let xx = x + 4; xx < x + w - 4; xx += 7) { const hh = 5 + hash(xx, 79) * 7; bl += `M${f(xx)} ${f(y + 2)}l${f(hash(xx, 83) * 4 - 2)} ${f(-hh)}`; }
  s += strokeP(`M${f(x + 3)} ${f(y + 1.5)}H${f(x + w - 3)}`, glossOf(top, 60), 3) + strokeP(bl, shade(gc, 65), 3) + strokeP(bl, gc, 1.8);
  return G(o.narr ?? 'soil', s);
}
/** Factory: sheds with a saw-tooth roof and a brick chimney. o.at receives { chimney: {x, y} } (the mouth). */
export function factory(x, gy, s = 1, o = {}) {
  const shed = mixc(LAND.concrete, LAND.stone, 60), brick = T('strata-3');
  let q = shadow(x, gy, 220 * s);
  q += rect(x + 40 * s, gy - 170 * s, 24 * s, 170 * s, brick, { r: 2, w: 2.5 }) + rect(x + 40 * s, gy - 170 * s, 10 * s, 170 * s, glossOf(brick, 75), { rim: false, op: 0.6 });
  q += rect(x + 36 * s, gy - 176 * s, 32 * s, 10 * s, shade(brick, 70), { r: 2 }) + rect(x + 40 * s, gy - 140 * s, 24 * s, 9 * s, T('elev-peak'), { r: 0, op: 0.85 });
  const tooth = []; for (let i = 0; i < 4; i++) { const bx = x - 110 * s + i * 40 * s; tooth.push([bx, gy - 60 * s], [bx, gy - 88 * s], [bx + 40 * s, gy - 60 * s]); }
  q += path(line([[x - 110 * s, gy], ...tooth, [x + 50 * s, gy - 60 * s], [x + 50 * s, gy]], true), shed, { w: 2.5 });
  for (let i = 0; i < 4; i++) q += path(line([[x - 108 * s + i * 40 * s, gy - 64 * s], [x - 108 * s + i * 40 * s, gy - 84 * s], [x - 100 * s + i * 40 * s, gy - 79 * s], [x - 100 * s + i * 40 * s, gy - 64 * s]], true), LAND.glass, { w: 1.5 });
  q += rect(x - 110 * s, gy - 60 * s, 160 * s, 60 * s, shade(shed, 85), { r: 1, rim: false, op: 0.5 });
  q += rect(x - 90 * s, gy - 34 * s, 30 * s, 34 * s, T('strata-6'), { r: 1 }) + rect(x - 40 * s, gy - 44 * s, 60 * s, 16 * s, LAND.glass, { r: 1 });
  q += rect(x + 64 * s, gy - 70 * s, 50 * s, 70 * s, mixc(shed, T('strata-2'), 70), { r: 1, w: 2.2 }) + strokeP(`M${f(x + 50 * s)} ${f(gy - 50 * s)}h${f(14 * s)}`, T('strata-5'), 5 * s);
  if (o.at) o.at.chimney = { x: x + 52 * s, y: gy - 176 * s };
  return G(o.id ?? 'factory', q);
}
/** Oil pump (nodding donkey). phase 0..1 nods the beam (animate it). o.at gets { well: {x, y} }. */
export function oilPump(x, gy, s = 1, o = {}) {
  const a = Math.sin((o.phase ?? 0) * Math.PI * 2) * 0.22, beam = T('gold', 90), frame = T('strata-6', 92);
  const px = x, py = gy - 70 * s, L1 = 70 * s, L2 = 56 * s, ca = Math.cos(a), sa = Math.sin(a);
  const hx = px + L1 * ca, hy = py + L1 * sa, tx = px - L2 * ca, ty = py - L2 * sa;
  const cx = x - 50 * s, cy = gy - 26 * s, crA = (o.phase ?? 0) * Math.PI * 2, cr = 14 * s;
  let q = shadow(x, gy, 190 * s) + rect(x - 85 * s, gy - 8 * s, 170 * s, 8 * s, frame, { r: 2 });
  q += strokeP(`M${f(px - 22 * s)} ${f(gy - 8 * s)}L${f(px)} ${f(py)}L${f(px + 22 * s)} ${f(gy - 8 * s)}`, frame, 7 * s) + strokeP(`M${f(px - 12 * s)} ${f(gy - 40 * s)}h${f(24 * s)}`, frame, 4 * s);
  q += rect(cx - 10 * s, cy, 20 * s, gy - 8 * s - cy, shade(frame, 85), { r: 2 });
  const kx = cx + Math.cos(crA) * cr, ky = cy + Math.sin(crA) * cr;
  q += strokeP(`M${f(tx)} ${f(ty)}L${f(kx)} ${f(ky)}`, frame, 4 * s);
  q += path(`M${f(cx)} ${f(cy)}L${f(cx + Math.cos(crA + 2.6) * 28 * s)} ${f(cy + Math.sin(crA + 2.6) * 28 * s)}A${f(28 * s)} ${f(28 * s)} 0 0 1 ${f(cx + Math.cos(crA + 3.7) * 28 * s)} ${f(cy + Math.sin(crA + 3.7) * 28 * s)}Z`, beam, { w: 2 });
  q += strokeP(`M${f(tx)} ${f(ty)}L${f(hx)} ${f(hy)}`, rimOf(beam), 11 * s) + strokeP(`M${f(tx)} ${f(ty)}L${f(hx)} ${f(hy)}`, beam, 7.5 * s) + strokeP(`M${f(tx)} ${f(ty - 2 * s)}L${f(hx)} ${f(hy - 2 * s)}`, glossOf(beam, 60), 2 * s);
  const nx = -sa, ny = ca;
  q += path(line([[hx - nx * 6 * s, hy - ny * 6 * s], [hx + ca * 14 * s - nx * 4 * s, hy + sa * 14 * s - ny * 4 * s], [hx + ca * 16 * s + nx * 22 * s, hy + sa * 16 * s + ny * 22 * s], [hx + nx * 26 * s, hy + ny * 26 * s]], true), beam, { w: 2.2 });
  const wx = hx + ca * 15 * s + nx * 24 * s;
  q += strokeP(`M${f(wx)} ${f(hy + sa * 16 * s + ny * 22 * s)}L${f(wx)} ${f(gy - 14 * s)}`, T('strata-5'), 2.2) + rect(wx - 9 * s, gy - 16 * s, 18 * s, 16 * s, frame, { r: 2 });
  q += circ(px, py, 5 * s, T('strata-5'), { w: 1.6 });
  if (o.at) o.at.well = { x: wx, y: gy };
  return G(o.id ?? 'oilPump', q);
}
/** A car, side view, facing right. (x, gy) ground centre; s (1 = 130 px long). o.col, o.at gets { exhaust }. */
export function car(x, gy, s = 1, o = {}) {
  const col = o.col ?? T('series-1', 92), x0 = x - 65 * s;
  let q = shadow(x, gy, 140 * s);
  const body = smooth([[x0, gy - 14 * s], [x0 + 2 * s, gy - 34 * s], [x0 + 30 * s, gy - 38 * s], [x0 + 46 * s, gy - 58 * s], [x0 + 92 * s, gy - 58 * s], [x0 + 110 * s, gy - 38 * s], [x0 + 128 * s, gy - 32 * s], [x0 + 130 * s, gy - 14 * s]]) + 'Z';
  q += path(body, col, { w: 2.5 }) + path(`M${f(x0 + 2 * s)} ${f(gy - 24 * s)}L${f(x0 + 130 * s)} ${f(gy - 24 * s)}L${f(x0 + 130 * s)} ${f(gy - 14 * s)}L${f(x0)} ${f(gy - 14 * s)}Z`, shade(col, 80), { rim: false });
  q += path(line([[x0 + 36 * s, gy - 40 * s], [x0 + 50 * s, gy - 54 * s], [x0 + 70 * s, gy - 54 * s], [x0 + 70 * s, gy - 40 * s]], true), LAND.glass, { w: 1.8 });
  q += path(line([[x0 + 75 * s, gy - 40 * s], [x0 + 75 * s, gy - 54 * s], [x0 + 90 * s, gy - 54 * s], [x0 + 104 * s, gy - 40 * s]], true), LAND.glass, { w: 1.8 });
  q += strokeP(`M${f(x0 + 34 * s)} ${f(gy - 36 * s)}L${f(x0 + 108 * s)} ${f(gy - 36 * s)}`, glossOf(col, 55), 2.5);
  for (const u of [28, 104]) q += circ(x0 + u * s, gy - 12 * s, 12 * s, T('strata-6'), { w: 2.2 }) + circ(x0 + u * s, gy - 12 * s, 5 * s, LAND.concrete, { w: 1.4 });
  q += rect(x0 - 6 * s, gy - 16 * s, 10 * s, 4 * s, T('strata-5'), { r: 1, w: 1.2 });
  if (o.at) o.at.exhaust = { x: x0 - 6 * s, y: gy - 14 * s };
  return G(o.id ?? 'car', q);
}
/** An airliner, side view, facing right, centred on (x, y); s (1 = 240 px long). */
export function aircraft(x, y, s = 1, o = {}) {
  const c = T('elev-peak', 92), sh = mixc(c, T('strata-5'), 65), x0 = x - 120 * s;
  let q = path(line([[x0 + 120 * s, y + 4 * s], [x0 + 160 * s, y + 4 * s], [x0 + 96 * s, y + 34 * s], [x0 + 80 * s, y + 34 * s]], true), sh, { w: 2 });
  q += path(line([[x0 + 4 * s, y - 6 * s], [x0 - 6 * s, y - 46 * s], [x0 + 14 * s, y - 46 * s], [x0 + 44 * s, y - 8 * s]], true), T('series-1', 90), { w: 2 });
  q += path(smooth([[x0, y - 8 * s], [x0 + 30 * s, y - 13 * s], [x0 + 200 * s, y - 13 * s], [x0 + 232 * s, y - 6 * s], [x0 + 240 * s, y + 2 * s], [x0 + 226 * s, y + 11 * s], [x0 + 30 * s, y + 12 * s], [x0 + 6 * s, y + 4 * s]], true), c, { w: 2.5 });
  q += path(`M${f(x0 + 12 * s)} ${f(y + 4 * s)}L${f(x0 + 236 * s)} ${f(y + 4 * s)}L${f(x0 + 226 * s)} ${f(y + 11 * s)}L${f(x0 + 30 * s)} ${f(y + 12 * s)}Z`, sh, { rim: false, op: 0.8 });
  let win = ''; for (let i = 0; i < 16; i++) win += `M${f(x0 + 50 * s + i * 10 * s)} ${f(y - 5 * s)}h${f(5 * s)}v${f(5 * s)}h${f(-5 * s)}z`;
  q += `<path d="${win}" style="fill:${LAND.glass}"/>` + path(`M${f(x0 + 220 * s)} ${f(y - 8 * s)}l${f(10 * s)} 0l${f(6 * s)} ${f(6 * s)}l${f(-16 * s)} 0z`, LAND.glass, { w: 1.4 });
  q += strokeP(`M${f(x0 + 30 * s)} ${f(y - 10 * s)}L${f(x0 + 200 * s)} ${f(y - 10 * s)}`, glossOf(c, 60), 2.5);
  q += path(line([[x0 + 118 * s, y + 6 * s], [x0 + 150 * s, y + 6 * s], [x0 + 104 * s, y + 26 * s], [x0 + 92 * s, y + 26 * s]], true), c, { w: 2 });
  q += rect(x0 + 104 * s, y + 18 * s, 34 * s, 12 * s, sh, { r: 6 * s, w: 1.8 });
  return G(o.id ?? 'aircraft', q);
}
/**
 * A glacier tongue: a pale ice river winding down a rock valley towards the viewer (top = far
 * snowy head between two snow peaks). Shaded left wall, lit right wall, crevasses across the flow,
 * moraine stripes along it, a rounded snout with an ice cave and a meltwater stream. length 0..1
 * (1 = snout near the bottom); a shorter tongue leaves bare grey moraine and a pale old-ice line.
 * o.at gets { snout, head }. narr glacierValley (all), glacier (ice), bare (moraine floor).
 */
export function glacier(x, y, w, h, o = {}) {
  const len = Math.max(0, Math.min(1, o.length ?? 1)), id = `${o.id ?? 'gl'}${Math.round(x)}_${Math.round(y)}`;
  const y0 = y + h * 0.27, yb = y + h + 2, Y = (t) => y0 + (yb - y0) * t;
  const C = (t) => x + w * (0.49 + 0.12 * Math.sin((t * 1.45 - 0.25) * Math.PI)), hw = (t) => w * (0.075 + 0.2 * t);
  const rock = mixc(LAND.rock, LAND.stone, 45), litR = glossOf(rock, 70), shR = shade(rock, 66), bare = mixc(LAND.stone, LAND.concrete, 55);
  const iceTop = mixc(LAND.ice, LAND.snow, 45), iceSh = mixc(LAND.ice, T('sea-shallow'), 45), iceDeep = mixc(T('sea-deep'), LAND.ice, 60), crev = mixc(T('sea-deep'), LAND.ice, 82);
  const sw2 = Math.max(1.6, w / 90), N = 16, TL = [], TR = [];
  for (let i = 0; i <= N; i++) { const t = i / N; TL.push([C(t) - hw(t), Y(t)]); TR.push([C(t) + hw(t), Y(t)]); }
  // far snowy head: a snow basin between the two peaks and a back ridge
  const pkL = [x + w * 0.2, y + h * 0.02], pkR = [x + w * 0.8, y + h * 0.07], pkB = [C(0) + w * 0.03, y + h * 0.09];
  const back = [[x + w * 0.24, y + h * 0.2], [x + w * 0.38, y + h * 0.12], pkB, [x + w * 0.64, y + h * 0.13], [x + w * 0.76, y + h * 0.2], [TR[0][0] + 6, y0 + 6], [TL[0][0] - 6, y0 + 6]];
  let s = path(line(back, true), LAND.snow, { w: sw2 }) + path(line([pkB, [x + w * 0.64, y + h * 0.13], [x + w * 0.7, y + h * 0.2], [TR[0][0] + 6, y0 + 6], [C(0) + w * 0.04, y0 - h * 0.04]], true), LAND.snowShade, { rim: false, op: 0.8 });
  // rock walls: left faces away from the light (shade), right faces it (lit)
  const wallL = [[x - 2, yb], [x - 2, y + h * 0.3], [x + w * 0.08, y + h * 0.15], pkL, [x + w * 0.31, y + h * 0.12], [x + w * 0.36, y + h * 0.2], [TL[0][0] - 2, y0 - 3], ...TL];
  const wallR = [[x + w + 2, yb], [x + w + 2, y + h * 0.27], [x + w * 0.93, y + h * 0.16], pkR, [x + w * 0.68, y + h * 0.15], [x + w * 0.63, y + h * 0.21], [TR[0][0] + 2, y0 - 3], ...TR];
  let walls = path(line(wallL, true), shR, { w: sw2 + 0.6 }) + path(line(wallR, true), litR, { w: sw2 + 0.6 });
  let gL = '', gR = '';
  for (let i = 0; i < 4; i++) {
    const t = 0.12 + i * 0.24, a = TL[Math.round(t * N)], b = TR[Math.round(t * N)];
    gL += `M${f(x + w * (0.05 + 0.05 * i))} ${f(y + h * (0.24 + 0.1 * i))}Q${f((x + a[0]) / 2)} ${f(a[1] - h * 0.02)} ${f(a[0] - 5)} ${f(a[1] + 2)}`;
    gR += `M${f(x + w * (0.95 - 0.05 * i))} ${f(y + h * (0.26 + 0.1 * i))}Q${f((x + w + b[0]) / 2)} ${f(b[1] - h * 0.02)} ${f(b[0] + 5)} ${f(b[1] + 2)}`;
  }
  walls += strokeP(gL, shade(shR, 62), sw2, { op: 0.7 }) + strokeP(gR, shade(litR, 70), sw2 * 0.9, { op: 0.55 });
  walls += strokeP(line([[x + w * 0.93, y + h * 0.16], pkR, [x + w * 0.68, y + h * 0.15]]), glossOf(litR, 55), sw2 + 0.8, { op: 0.85 });
  // snow caps on both peaks: the shaded wall gets the blue shade snow
  const cap = (p, sL, sR, col) => path(line([[p[0] - w * sL, p[1] + h * 0.11], [p[0] - w * sL * 0.5, p[1] + h * 0.07], p, [p[0] + w * sR * 0.5, p[1] + h * 0.06], [p[0] + w * sR, p[1] + h * 0.1], [p[0] + w * sR * 0.3, p[1] + h * 0.075], [p[0] - w * sL * 0.2, p[1] + h * 0.12]], true), col, { w: sw2 * 0.8, rim: shade(LAND.snowShade, 70) });
  walls += cap(pkL, 0.11, 0.1, LAND.snowShade) + cap(pkR, 0.11, 0.12, LAND.snow);
  // the valley floor (moraine): drawn whole; the ice covers its upper part
  let fl = path(line([...TL, ...TR.slice().reverse()], true), bare, { w: sw2 }), st = '';
  for (let i = 0; i < 24; i++) { const t = 0.06 + 0.92 * hash(i, 31), u = (hash(i, 37) - 0.5) * 1.6, r = Math.max(1.4, w / 160) * (1 + 2.6 * t); st += ell(C(t) + u * hw(t), Y(t), r * 1.3, r * 0.8, i % 3 ? shade(bare, 80) : mixc(LAND.stone, LAND.dark, 65), { w: 1.1 }); }
  fl += st;
  // the ice tongue, snout at tS; a shorter glacier also thins
  const tS = 0.12 + 0.8 * len, k = Math.max(2, Math.round(tS * N)), thin = 0.8 + 0.1 * len, iw = (t) => hw(t) * thin * (1 - 0.3 * Math.pow(t / tS, 6));
  const IL = [], IR = [];
  for (let i = 0; i <= k; i++) { const t = tS * i / k; IL.push([C(t) - iw(t), Y(t)]); IR.push([C(t) + iw(t), Y(t)]); }
  const sx = C(tS), sy = Y(tS), sw = iw(tS), d = h * (0.025 + 0.045 * tS), th = h * (0.02 + 0.035 * tS);
  const lobe = [[sx + sw * 0.78, sy + d * 0.5], [sx + sw * 0.35, sy + d * 0.95], [sx - sw * 0.3, sy + d], [sx - sw * 0.8, sy + d * 0.5]];
  const top = [[C(0) - iw(0) * 1.15, y0 - 8], [C(0) + iw(0) * 1.15, y0 - 8], ...IR, ...lobe, ...IL.slice().reverse()];
  const face = [IR[IR.length - 1], ...lobe, IL[IL.length - 1]];
  let ice = path(smooth([...face, ...face.slice().reverse().map((p) => [p[0], p[1] + th])], true), iceDeep, { w: sw2 });
  ice += `<defs><clipPath id="${id}i"><path d="${smooth(top, true)}"/></clipPath></defs>` + path(smooth(top, true), iceTop, { rim: false });
  ice += `<g clip-path="url(#${id}i)">`;
  // snowy head: fresh snow over the top of the ice, fading into it
  ice += ell(C(0.03), y0 + h * 0.01, iw(0.05) * 1.5, h * 0.07, LAND.snow, { rim: false, op: 0.95 }) + ell(C(0.08), y0 + h * 0.06, iw(0.1) * 1.2, h * 0.05, LAND.snow, { rim: false, op: 0.5 });
  // blue shade side (right third, away from the key light) and a blue foot over the snout
  const shSide = []; for (let i = 0; i <= k; i++) { const t = tS * i / k; shSide.push([C(t) + iw(t) * 0.36, Y(t)]); }
  ice += path(line([[C(0) + iw(0) * 0.4, y0 - 10], [x + w, y0 - 10], [x + w, sy + d + 4], ...shSide.slice().reverse()], true), iceSh, { rim: false, op: 0.85 });
  ice += path(line([...lobe.map((p) => [p[0], p[1] - d * 0.45]), [sx - sw, sy + d + 4], [sx + sw, sy + d + 4]], true), mixc(iceSh, iceDeep, 70), { rim: false, op: 0.55 });
  // crevasses: short broken cracks across the flow, staggered rows, each with a lit upper lip
  let cr = '', crL = '';
  for (let i = 1; i <= 7; i++) {
    const t = tS * (i - 0.4) / 7.2, yy = Y(t), hi = iw(t), c0 = C(t), dx = (C(t + 0.02) - c0) / (Y(t + 0.02) - yy), bow = h * (0.008 + 0.02 * t);
    const pieces = i % 2 ? [[-0.78, -0.36], [-0.1, 0.32]] : [[-0.5, -0.08], [0.2, 0.7]];
    for (const [u0, u1] of pieces) {
      if (hash(i, u0 * 10 + 3) < 0.12) continue;
      const xa = c0 + hi * u0, xb = c0 + hi * u1, ya = yy - (xa - c0) * dx * 0.6, yb2 = yy - (xb - c0) * dx * 0.6;
      cr += `M${f(xa)} ${f(ya)}Q${f((xa + xb) / 2)} ${f((ya + yb2) / 2 + bow)} ${f(xb)} ${f(yb2)}`;
      crL += `M${f(xa + 1)} ${f(ya - 2)}Q${f((xa + xb) / 2)} ${f((ya + yb2) / 2 + bow - 2)} ${f(xb - 1)} ${f(yb2 - 2)}`;
    }
  }
  ice += strokeP(crL, glossOf(iceTop, 30), sw2 * 0.8, { op: 0.9 }) + strokeP(cr, crev, sw2 * (0.8 + 0.7 * tS));
  // flow lines: a lit stripe on the sunny left part, dark moraine stripes along both edges and the middle
  const along = (u) => smooth(IL.map((p, i) => { const t = tS * i / k; return [C(t) + iw(t) * u, p[1]]; }));
  ice += strokeP(along(-0.5), glossOf(iceTop, 25), sw2 * 1.4, { op: 0.9 });
  const morC = mixc(LAND.stone, LAND.dark, 55);
  ice += strokeP(along(-0.88), morC, sw2 * 1.3, { op: 0.75 }) + strokeP(along(0.88), morC, sw2 * 1.3, { op: 0.75 }) + strokeP(along(0.08), morC, sw2, { dash: `${f(sw2 * 3)} ${f(sw2 * 3)}`, op: 0.65 });
  ice += '</g>' + path(smooth(top, true), 'none', { rim: shade(iceSh, 55), w: sw2 });
  // ice cave at the snout and the meltwater stream winding down the moraine floor
  const mx = sx - sw * 0.05, my = sy + d * 0.95 + th;
  ice += path(`M${f(mx - sw * 0.24)} ${f(my)}Q${f(mx)} ${f(my - th * 1.6)} ${f(mx + sw * 0.24)} ${f(my)}Z`, T('sea-deep', 92), { w: sw2 * 0.8 });
  let wt = '';
  if (tS < 0.97) {
    const pts = []; for (let i = 0; i <= 6; i++) { const t = tS + (1 - tS) * i / 6; pts.push([mx + (C(t) - sx) + Math.sin(i * 1.9) * hw(t) * 0.22, i === 0 ? my - 1 : Y(t) + (i === 6 ? 4 : 0)]); }
    const wd = (i) => Math.max(1.6, w / 100) * (1 + 1.6 * i / 6);
    const Lw = pts.map((p, i) => [p[0] - wd(i), p[1]]), Rw = pts.map((p, i) => [p[0] + wd(i), p[1]]);
    wt = path(smooth([...Lw, ...Rw.slice().reverse()], true), LAND.water, { w: sw2 * 0.9 }) + strokeP(smooth(pts.map((p, i) => [p[0] - wd(i) * 0.3, p[1]])), glossOf(LAND.water, 45), sw2 * 0.8, { op: 0.9 });
    // end moraine: a low stony ridge curving round the snout
    fl += strokeP(`M${f(sx - sw * 1.1)} ${f(sy + d * 0.3)}Q${f(sx)} ${f(my + h * 0.07)} ${f(sx + sw * 1.1)} ${f(sy + d * 0.3)}`, mixc(LAND.stone, LAND.dark, 50), sw2 * 2, { op: 0.55 });
    // the old ice line: pale scraped rock along the walls where the glacier used to be
    const trim = (sg) => smooth(Array.from({ length: 5 }, (_, i) => { const t = tS + (0.98 - tS) * i / 4; return [C(t) + sg * hw(t) * 1.03, Y(t) - 4 - 6 * t]; }));
    fl += strokeP(trim(-1), glossOf(shR, 55), sw2 * 2, { op: 0.6 }) + strokeP(trim(1), glossOf(litR, 45), sw2 * 2, { op: 0.6 });
  }
  s += walls + G('bare', fl + wt) + G('glacier', ice);
  if (o.at) { o.at.snout = { x: mx, y: my }; o.at.head = { x: C(0), y: y0 }; }
  return G(o.id ?? 'glacierValley', s);
}
/** A tall peak like Mount Everest: lit and shade faces, summit snow, rock bands. (x, gy) base centre, w, h. */
export function everest(x, gy, w, h, o = {}) {
  // aspect-safe: a box taller than o.maxRatio * w (1.4) keeps the summit at (x + 0.04 w, gy - h) but widens
  // the base to h / maxRatio (it overflows the box: the caller clips), so a narrow column never gets a needle.
  // o.spire: instead a steep spire with concave flanks inside w.
  const mr = o.maxRatio ?? 1.4;
  if (h > w * mr * 1.02 && o.maxRatio !== false && !o.spire) { const w2 = h / mr; return everest(x + w * 0.04 - w2 * 0.04, gy, w2, h, { ...o, maxRatio: false }); }
  if (o.spire) {
    // a spire with concave flanks: broad foot, narrow summit (reads as a steep mountain, not a needle)
    const id = o.id ?? 'evp', tip = [x + w * 0.03, gy - h], Lp = [], Rp = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, j = i && i < 10 ? (hash(i, 23) - 0.5) * w * 0.07 : 0; Lp.push([x - (w / 2) * Math.pow(1 - t, 1.45) + j, gy - h * t]); }
    for (let i = 10; i >= 0; i--) { const t = i / 10, j = i && i < 10 ? (hash(i, 29) - 0.5) * w * 0.06 : 0; Rp.push([x + w * 0.03 + (w / 2 - w * 0.03) * Math.pow(1 - t, 1.7) + j, gy - h * t]); }
    Lp[10] = tip; Rp[0] = tip;
    const bd = line([...Lp, ...Rp.slice(1)], true), spine = [tip, [x + w * 0.1, gy - h * 0.62], [x + w * 0.1, gy - h * 0.3], [x + w * 0.2, gy + 2]];
    let q = `<defs><clipPath id="${id}b"><path d="${bd}"/></clipPath></defs>` + path(bd, LAND.rock, { rim: false }) + `<g clip-path="url(#${id}b)">`;
    q += path(line([...spine, [x + w, gy + 2], [x + w, gy - h - 4]], true), LAND.rockShade, { rim: false });
    let st = ''; for (let k = 1; k < 9; k++) { const yy = gy - h * (0.08 + k * 0.07), hw = (w / 2) * Math.pow(1 - (gy - yy) / h, 1.45); st += `M${f(x - hw * 0.9)} ${f(yy)}l${f(hw * (0.5 + 0.4 * hash(k, 3)))} ${f(hw * 0.12 + 2)}M${f(x + w * 0.12)} ${f(yy + 3)}l${f(hw * 0.6)} ${f(hw * 0.14 + 2)}`; }
    q += strokeP(st, shade(LAND.rock, 58), 2.2, { op: 0.6 });
    const sy = gy - h * (0.25 + 0.35 * (1 - (o.snow ?? 0.85))), edge = [];
    for (let i = 0; i <= 10; i++) { const xx = x - w / 2 + w * i / 10; edge.push([xx, sy + (i % 2 ? h * 0.07 : -h * 0.02) * (0.6 + hash(i, 31))]); }
    const snowD = line([[x - w, gy - h - 10], ...edge, [x + w, gy - h - 10]], true);
    q += path(snowD, LAND.snow, { rim: false }) + `<clipPath id="${id}sh"><path d="${line([...spine, [x + w, gy + 2], [x + w, gy - h - 4]], true)}"/></clipPath><g clip-path="url(#${id}sh)">${path(snowD, LAND.snowShade, { rim: false })}</g>`;
    let cou = ''; for (let i = 0; i < 4; i++) { const cx = x - w * 0.3 + w * 0.2 * i, cy = sy + h * 0.04; cou += `M${f(cx)} ${f(cy)}l${f(w * 0.02)} ${f(h * (0.08 + 0.06 * hash(i, 37)))}`; }
    q += strokeP(cou, LAND.snow, Math.max(2, w * 0.03), { op: 0.85 }) + strokeP(line(edge), shade(LAND.snowShade, 80), 2, { op: 0.6 });
    q += strokeP(line(spine.slice(0, 3)), LAND.rockLit, 2.5, { op: 0.7 }) + strokeP(line(Lp.slice(2, 10)), glossOf(LAND.rock, 55), 2.4, { op: 0.6 }) + '</g>';
    q += path(bd, 'none', { rim: shade(LAND.rock, 45), w: 2.5 });
    return G(o.id ?? 'peak', q);
  }
  const tip = [x + w * 0.04, gy - h];
  const p = peak(o.id ?? 'evp', tip, x - w / 2, x + w / 2, gy, o.snow ?? 0.85, 7);
  return G(o.id ?? 'peak', p.rock + p.snow + strokeP(`M${f(x - w * 0.3)} ${f(gy - h * 0.42)}Q${f(x)} ${f(gy - h * 0.48)} ${f(x + w * 0.3)} ${f(gy - h * 0.4)}`, T('strata-1'), 5, { op: 0.6 }));
}

// ---- harbour (L07 Bergen / Nain) ---------------------------------------------------------------
/** Sea ice over a water box, growing from its top edge (the shore): level 0 none .. 1 full. Plates with lit
 *  edges, dark cracks, a thin pale new-ice edge. -> markup, narr ice (or o.id). */
export function seaIce(x, y, w, h, o = {}) {
  const lv = Math.max(0, Math.min(1, o.level ?? 0.6)), id = o.id ?? 'ice';
  if (lv < 0.01) return '';
  const ey = y + h * lv, sc = Math.max(0.5, Math.min(1.6, w / 200)), edge = [[x - 2, y - 2]];
  for (let i = 0; i <= 12; i++) edge.push([x + w * i / 12, lv >= 0.99 ? y + h + 2 : ey + (hash(i, 13) - 0.5) * 10 * sc]);
  edge.push([x + w + 2, y - 2]);
  const cid = `${id}-ic`, cols = Math.max(3, Math.round(w / (22 * sc))), rows = Math.max(2, Math.round(h / (15 * sc)));
  const V2 = (i, j) => [x + w * i / cols + (i && i < cols ? (hash(i * 31 + j, 3) - 0.5) * w / cols * 0.5 : 0), y + h * j / rows + (j && j < rows ? (hash(i * 17 + j, 5) - 0.5) * h / rows * 0.5 : 0)];
  let pl = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const q = [V2(i, j), V2(i + 1, j), V2(i + 1, j + 1), V2(i, j + 1)], k = hash(i + j * 7, 19), c = mixc(LAND.ice, LAND.snow, 30 + k * 55);
    pl += path(line(q, true), c, { w: 1.4, rim: shade(LAND.ice, 62) }) + strokeP(line([q[3], q[0], q[1]]), glossOf(c, 45), 1.4, { op: 0.8 });
  }
  let cr = ''; for (let i = 0; i < 4; i++) { const sx = x + w * (0.15 + 0.22 * i), sy = y + 3; cr += `M${f(sx)} ${f(sy)}l${f((hash(i, 2) - 0.5) * 14 * sc)} ${f(h * 0.25)}l${f((hash(i, 4) - 0.5) * 18 * sc)} ${f(h * 0.3)}l${f((hash(i, 6) - 0.5) * 12 * sc)} ${f(h * 0.4)}`; }
  const body = `<defs><clipPath id="${cid}"><path d="${line(edge, true)}"/></clipPath></defs><g clip-path="url(#${cid})">${pl}${strokeP(cr, shade(LAND.ice, 40), 1.6, { op: 0.75 })}</g>`
    + (lv < 0.99 ? strokeP(line(edge.slice(1, -1)), mixc(LAND.snow, LAND.water, 55), 4 * sc, { op: 0.75 }) + strokeP(line(edge.slice(1, -1)), shade(LAND.ice, 55), 1.4) : '');
  return G(id, body);
}
/** A gabled waterfront house front: (x, gy) bottom left, w wide, wall hh, colour col, snow 0..1. */
function quayHouse(x, gy, w, hh, col, snow, i) {
  const gh = w * 0.55, top = gy - hh;
  let q = path(line([[x, gy], [x, top], [x + w / 2, top - gh], [x + w, top], [x + w, gy]], true), col, { w: 1.8 });
  q += path(line([[x + w * 0.8, gy], [x + w * 0.8, top + 1], [x + w, top], [x + w, gy]], true), shade(col, 76), { rim: false });
  q += strokeP(`M${f(x + 1.5)} ${f(top + 2)}L${f(x + 1.5)} ${f(gy - 1)}`, glossOf(col, 55), 1.4);
  const ww = w * 0.2, wh = hh * 0.2; let wn = '';
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) wn += rect(x + w * (0.18 + c * 0.42), top + hh * (0.16 + r * 0.38), ww, wh, mixc(LAND.glass, LAND.dark, 50), { r: 0.6, w: 1, rim: shade(col, 45) });
  q += wn + rect(x + w * (0.36 + (i % 2) * 0.1), top - gh * 0.45, w * 0.16, gh * 0.3, mixc(LAND.glass, LAND.dark, 50), { r: 0.6, w: 1, rim: shade(col, 45) });
  q += strokeP(`M${f(x - 2)} ${f(top + 2)}L${f(x + w / 2)} ${f(top - gh - 1)}L${f(x + w + 2)} ${f(top + 2)}`, mixc(LAND.dark, col, 70), 3);
  if (snow > 0.02) q += `<g style="opacity:${f(Math.min(1, snow * 1.4))}">` + strokeP(`M${f(x - 1)} ${f(top)}L${f(x + w / 2)} ${f(top - gh - 3)}L${f(x + w + 1)} ${f(top)}`, LAND.snow, 3.6) + strokeP(`M${f(x + w * 0.2)} ${f(top - gh * 0.55)}L${f(x + w / 2)} ${f(top - gh - 1)}`, glossOf(LAND.snow, 40), 1.2) + '</g>';
  return q;
}
/** A small cargo boat, bow to the left: hull with lit gunwale and shade under, deckhouse, funnel, mast with a
 *  boom. (x, wy) = hull centre at the waterline; L long. o.smoke. */
function cargoBoat(x, wy, L, o = {}) {
  const Hh = L * 0.17, hull = mixc(V('danger'), LAND.dark, 62), x0 = x - L / 2, x1 = x + L / 2;
  const hp = [[x0 - L * 0.04, wy - Hh * 1.15], [x1, wy - Hh * 0.95], [x1 - L * 0.04, wy + Hh * 0.2], [x0 + L * 0.1, wy + Hh * 0.2]];
  let q = '';
  if (o.smoke) for (let i = 0; i < 3; i++) q += circ(x1 - L * 0.16 + i * L * 0.07, wy - Hh * 3.3 - i * L * 0.07, L * (0.045 + i * 0.02), mixc(LAND.stone, LAND.snow, 55), { rim: false, op: 0.75 - i * 0.18 });
  q += strokeP(`M${f(x0 + L * 0.18)} ${f(wy - Hh)}L${f(x0 + L * 0.18)} ${f(wy - Hh * 4)}M${f(x0 + L * 0.18)} ${f(wy - Hh * 3.4)}L${f(x0 + L * 0.5)} ${f(wy - Hh * 1.6)}`, mixc(LAND.dark, LAND.stone, 70), Math.max(1.6, L * 0.025));
  const dh = { x: x1 - L * 0.32, y: wy - Hh * 2.3, w: L * 0.24, h: Hh * 1.35 }, cab = LAND.concrete;
  q += rect(dh.x, dh.y, dh.w, dh.h, cab, { r: 1.5, w: 1.6 }) + rect(dh.x + dh.w * 0.72, dh.y + 1, dh.w * 0.26, dh.h - 2, shade(cab, 74), { r: 1, rim: false });
  q += rect(dh.x + dh.w * 0.12, dh.y + dh.h * 0.25, dh.w * 0.5, dh.h * 0.28, mixc(LAND.glass, LAND.dark, 50), { r: 0.6, w: 1 });
  q += rect(x1 - L * 0.17, wy - Hh * 3.05, L * 0.08, Hh * 0.8, mixc(LAND.dark, hull, 55), { r: 1, w: 1.4 }) + rect(x1 - L * 0.17, wy - Hh * 2.85, L * 0.08, Hh * 0.18, T('gold', 90), { r: 0, rim: false });
  q += rect(x0 + L * 0.28, wy - Hh * 1.7, L * 0.26, Hh * 0.7, mixc(T('strata-2'), LAND.dark, 80), { r: 1, w: 1.4 });
  q += path(line(hp, true), hull, { w: 2 }) + path(line([[x0 + L * 0.06, wy - Hh * 0.35], [x1 - L * 0.02, wy - Hh * 0.3], [x1 - L * 0.04, wy + Hh * 0.2], [x0 + L * 0.1, wy + Hh * 0.2]], true), shade(hull, 66), { rim: false });
  q += strokeP(line([hp[0], hp[1]]), glossOf(hull, 50), Math.max(1.6, L * 0.022)) + strokeP(`M${f(x0 + L * 0.06)} ${f(wy - Hh * 0.55)}L${f(x1 - L * 0.01)} ${f(wy - Hh * 0.45)}`, T('elev-peak', 90), Math.max(1.2, L * 0.016), { op: 0.85 });
  return q;
}
/** harbour(x, y, w, h, { frozen 0..1, ship (true), smoke, few, id, at }): quay with houses behind, calm sea in front,
 *  a cargo boat at the quay; frozen grows sea ice from the quay, snows the roofs and quay. o.few = Nain (3 houses).
 *  The caller paints the sky. at.ship {x, y}, at.sea {x, y, w, h}, at.quay {x, y, w}. narr harbour, ship, ice. */
export function harbour(x, y, w, h, o = {}) {
  const fz = Math.max(0, Math.min(1, o.frozen ?? 0)), id = o.id ?? 'hb', few = !!o.few;
  const qy = y + h * 0.56, qb = y + h * 0.66, sea = { x, y: qb, w, h: y + h - qb };
  const hillC = few ? mixc(LAND.rock, LAND.dryGrass, 55) : mixc(LAND.pine, LAND.rock, 55);
  const hill = [[x - 4, qy], [x - 4, y + h * 0.3], [x + w * 0.18, y + h * 0.16], [x + w * 0.42, y + h * 0.26], [x + w * 0.66, y + h * 0.1], [x + w * 0.86, y + h * 0.2], [x + w + 4, y + h * 0.17], [x + w + 4, qy]];
  let s = path(smooth(hill.slice(1, -1)) + `L${f(x + w + 4)} ${f(qy)}L${f(x - 4)} ${f(qy)}Z`, hillC, { w: 2 });
  s += path(line([[x + w * 0.66, y + h * 0.1], [x + w * 0.86, y + h * 0.2], [x + w + 4, y + h * 0.17], [x + w + 4, qy], [x + w * 0.56, qy]], true), shade(hillC, 80), { rim: false });
  s += strokeP(smooth([[x + w * 0.02, y + h * 0.29], [x + w * 0.18, y + h * 0.17], [x + w * 0.36, y + h * 0.24]]), glossOf(hillC, 55), 2.2, { op: 0.8 });
  if (!few) { let tr = ''; for (let i = 0; i < 9; i++) { const tx = x + w * (0.05 + 0.105 * i), ty = qy - h * (0.04 + 0.05 * hash(i, 3)); tr += treeRaw(tx, ty, h * 0.12, { kind: 'conifer', col: shade(LAND.pine, 90) }); } s += `<g style="opacity:0.9">${tr}</g>`; }
  if (fz > 0.02) s += `<g style="opacity:${f(fz)}">${path(smooth([[x - 4, y + h * 0.3], [x + w * 0.18, y + h * 0.16], [x + w * 0.42, y + h * 0.26], [x + w * 0.66, y + h * 0.1], [x + w * 0.86, y + h * 0.2], [x + w + 4, y + h * 0.17]]) + `L${f(x + w + 4)} ${f(y + h * 0.27)}Q${f(x + w * 0.66)} ${f(y + h * 0.2)} ${f(x + w * 0.42)} ${f(y + h * 0.33)}Q${f(x + w * 0.2)} ${f(y + h * 0.25)} ${f(x - 4)} ${f(y + h * 0.38)}Z`, LAND.snow, { rim: false })}</g>`;
  // houses along the quay
  const cols = [T('danger', 72), T('gold', 82), LAND.concrete, mixc(T('strata-3'), T('danger'), 60), T('strata-1', 90)];
  const hu = few ? [[0.06, 0.13], [0.3, 0.12], [0.5, 0.11]] : [[0.02, 0.105], [0.13, 0.1], [0.235, 0.11], [0.35, 0.1], [0.455, 0.105]];
  hu.forEach(([u, ww], i) => { s += quayHouse(x + w * u, qy, w * ww, h * (few ? 0.12 : 0.17 + 0.03 * hash(i, 4)), cols[(i * (few ? 2 : 1)) % 5], fz, i); });
  // quay: stone blocks, lit top, snow
  const stn = mixc(LAND.stone, LAND.concrete, 60);
  let qd = rect(x - 2, qy, w + 4, qb - qy, stn, { r: 0, w: 2 });
  let jn = ''; for (let i = 0; i < 12; i++) { const jx = x + w * (i + 0.5 * (i % 2)) / 12; jn += `M${f(jx)} ${f(qy + (qb - qy) * 0.45)}l0 ${f((qb - qy) * 0.55)}`; }
  qd += strokeP(`M${f(x)} ${f(qy + (qb - qy) * 0.45)}L${f(x + w)} ${f(qy + (qb - qy) * 0.45)}` + jn, shade(stn, 66), 1.2, { op: 0.8 }) + strokeP(`M${f(x)} ${f(qy + 1.5)}L${f(x + w)} ${f(qy + 1.5)}`, glossOf(stn, 50), 2);
  qd += rect(x - 2, qb - (qb - qy) * 0.28, w + 4, (qb - qy) * 0.28, shade(stn, 74), { r: 0, rim: false });
  if (fz > 0.02) qd += rect(x - 2, qy - 2, w + 4, (qb - qy) * 0.4, LAND.snow, { r: 1.5, rim: LAND.snowShade, w: 1.2, op: Math.min(1, fz * 1.3) });
  const bx = x + w * 0.6; qd += rect(bx - 2.5, qy - 5, 5, 6, LAND.dark, { r: 1.5, w: 1 });
  s += qd;
  // calm sea, reflections, ripples
  const gid = `${id}-sg`;
  let sq = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade(LAND.water, 85)}"/><stop offset="1" style="stop-color:${LAND.deep}"/></linearGradient></defs>`
    + `<rect x="${f(x - 2)}" y="${f(qb)}" width="${f(w + 4)}" height="${f(y + h - qb + 2)}" style="fill:url(#${gid})"/>`;
  let rf = ''; hu.forEach(([u, ww], i) => { rf += rect(x + w * (u + ww * 0.15), qb + 2, w * ww * 0.7, sea.h * 0.3, cols[(i * (few ? 2 : 1)) % 5], { r: 0, rim: false, op: 0.22 }); });
  let rp = ''; for (let r = 0; r < 4; r++) { const yy = qb + sea.h * (0.3 + r * 0.18); for (let xx = x + (r % 2) * 18; xx < x + w; xx += 40) rp += `M${f(xx)} ${f(yy)}q7 -2 14 0`; }
  sq += rf + strokeP(rp, glossOf(LAND.water, 45), 1.6, { op: 0.8 });
  s += sq + seaIce(sea.x, sea.y, sea.w, sea.h, { level: fz, id: `${id}-ice` }).replace(`data-narr="${id}-ice"`, 'data-narr="ice"');
  // the boat at the quay
  const ship = { x: x + w * 0.74, y: qb + sea.h * 0.42 }, L = w * 0.4;
  if (o.ship !== false) {
    let sh = cargoBoat(ship.x, ship.y, L, { smoke: o.smoke ?? fz < 0.6 });
    if (fz > 0.45) { let rg = ''; for (let i = 0; i < 7; i++) { const rx = ship.x - L * 0.5 + L * i / 6, rr = L * (0.035 + 0.03 * hash(i, 9)); rg += path(`M${f(rx - rr * 1.8)} ${f(ship.y + L * 0.05)}Q${f(rx - rr * 1.4)} ${f(ship.y - rr * 0.9)} ${f(rx)} ${f(ship.y - rr * 0.8)}Q${f(rx + rr * 1.5)} ${f(ship.y - rr * 0.7)} ${f(rx + rr * 1.8)} ${f(ship.y + L * 0.05)}Z`, mixc(LAND.ice, LAND.snow, 25 + 40 * hash(i, 4)), { w: 1.2, rim: shade(LAND.ice, 60) }); } sh += `<g style="opacity:${f(Math.min(1, (fz - 0.45) * 2.5))}">${rg}</g>`; }
    else sh += strokeP(`M${f(ship.x - L * 0.5)} ${f(ship.y + L * 0.05)}q${f(L * 0.25)} 3 ${f(L * 0.5)} 0t${f(L * 0.5)} 0`, glossOf(LAND.water, 40), 1.6, { op: 0.8 });
    s += G('ship', sh);
  }
  if (o.at) { o.at.ship = ship; o.at.sea = sea; o.at.quay = { x, y: qy, w }; }
  return G('harbour', s);
}

// ---- plants ----------------------------------------------------------------------------------
/** A tree standing at (x, gy), h tall. o.kind broadleaf | conifer | mangrove. */
export function tree(x, gy, h, o = {}) { return LG(treeRaw(x, gy, h, o)); }
function treeRaw(x, gy, h, o) {
  const kind = o.kind ?? 'broadleaf', sd = o.seed ?? 1;
  if (kind === 'conifer') {
    const c = o.col ?? LAND.pine;
    let q = shadow(x, gy, h * 0.5) + rect(x - h * 0.04, gy - h * 0.22, h * 0.08, h * 0.22, LAND.bark, { r: 1, w: 1.6 });
    for (let i = 0; i < 4; i++) {
      const yb = gy - h * (0.15 + i * 0.2), yt = yb - h * 0.34, hw = h * (0.3 - i * 0.06);
      const d = `M${f(x)} ${f(yt)}L${f(x + hw)} ${f(yb)}Q${f(x + hw * 0.5)} ${f(yb + 5)} ${f(x)} ${f(yb + 2)}Q${f(x - hw * 0.5)} ${f(yb + 5)} ${f(x - hw)} ${f(yb)}Z`;
      q += path(d, c, { w: 2 }) + path(`M${f(x)} ${f(yt)}L${f(x + hw)} ${f(yb)}Q${f(x + hw * 0.5)} ${f(yb + 5)} ${f(x)} ${f(yb + 2)}Z`, shade(c, 78), { rim: false })
        + strokeP(`M${f(x - 2)} ${f(yt + 6)}L${f(x - hw * 0.7)} ${f(yb - 3)}`, glossOf(c, 60), 2);
    }
    return q;
  }
  const c = o.col ?? LAND.leaf, mang = kind === 'mangrove';
  let q = shadow(x, gy, h * 0.7);
  const tw = h * 0.09, trunkTop = gy - h * (mang ? 0.55 : 0.5);
  if (mang) { let r = ''; for (let i = -3; i <= 3; i++) r += `M${f(x + i * 2)} ${f(gy - h * 0.3)}Q${f(x + i * h * 0.06)} ${f(gy - h * 0.25)} ${f(x + i * h * 0.1)} ${f(gy)}`; q += strokeP(r, rimOf(LAND.bark), 5) + strokeP(r, LAND.bark, 3); }
  q += path(`M${f(x - tw)} ${f(mang ? gy - h * 0.3 : gy)}Q${f(x - tw * 0.6)} ${f(gy - h * 0.3)} ${f(x - tw * 0.4)} ${f(trunkTop)}L${f(x + tw * 0.4)} ${f(trunkTop)}Q${f(x + tw * 0.6)} ${f(gy - h * 0.3)} ${f(x + tw)} ${f(mang ? gy - h * 0.3 : gy)}Z`, LAND.bark, { w: 2 });
  q += strokeP(`M${f(x)} ${f(gy - h * 0.38)}Q${f(x - h * 0.12)} ${f(gy - h * 0.5)} ${f(x - h * 0.2)} ${f(gy - h * 0.6)}M${f(x + 1)} ${f(gy - h * 0.44)}Q${f(x + h * 0.1)} ${f(gy - h * 0.55)} ${f(x + h * 0.2)} ${f(gy - h * 0.62)}`, LAND.bark, h * 0.04);
  const fl = mang ? 0.7 : 1;
  const cl = [[-0.22, -0.64, 0.19], [0.2, -0.66, 0.2], [0, -0.78, 0.22], [-0.14, -0.92, 0.16], [0.14, -0.9, 0.16], [-0.32, -0.76, 0.13], [0.33, -0.78, 0.13]]
    .map(([u, v, r], i) => [x + u * h * (mang ? 1.25 : 1) + (hash(i, sd) - 0.5) * h * 0.04, gy + (mang ? -0.62 + (v + 0.64) * fl : v) * h, r * h]);
  let back = '', mid = '', lit = '';
  for (const [cx, cy, r] of cl) back += `<circle cx="${f(cx + r * 0.12)}" cy="${f(cy + r * 0.14)}" r="${f(r * 1.06)}"/>`;
  q += `<g style="fill:${shade(c, 70)};stroke:${shade(c, 48)};stroke-width:2.5">${back}</g>`;
  for (const [cx, cy, r] of cl) mid += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.94)}"/>`;
  q += `<g style="fill:${c}">${mid}</g>`;
  for (const [cx, cy, r] of cl) if (cx < x + h * 0.15 && cy < gy - h * 0.62) lit += `<ellipse cx="${f(cx - r * 0.3)}" cy="${f(cy - r * 0.4)}" rx="${f(r * 0.42)}" ry="${f(r * 0.26)}"/>`;
  q += `<g style="fill:${glossOf(c, 78)};opacity:0.85">${lit}</g>`;
  let leafs = ''; for (let i = 0; i < 10; i++) { const [cx, cy, r] = cl[i % cl.length]; leafs += `M${f(cx + (hash(i, sd + 2) - 0.5) * r)} ${f(cy + (hash(i, sd + 3) - 0.3) * r)}q3 -3 6 0`; }
  return q + strokeP(leafs, shade(c, 62), 1.6, { op: 0.7 });
}
/** A strip of trees from x to x + w, h tall, at gy. o.far makes them smaller and paler. */
export function forest(x, gy, w, h, o = {}) {
  // wave 5: o.cleared 0..1 turns trees into stumps on bare soil from the right (a few logs); o.ghost adds a faint
  // dashed outline of each lost crown; o.at gets { trees [{x,y,h}], stumps [{x,y}], bare {x0,x1,y} }.
  let q = ''; const n = Math.max(3, Math.round(w / (h * 0.45))), cl = Math.max(0, Math.min(1, o.cleared ?? 0)), cutX = x + w * (1 - cl);
  const trees = [], stumps = []; let ghosts = '', logs = '';
  if (cl > 0) q += bareSoil(cutX - 10, x + w + 6, gy, h, o.seed ?? 1);
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const xx = x + (i + 0.5 + (r ? 0.5 : 0)) * w / (n + 0.5), hh = h * (r ? 0.95 : 0.78) * (0.85 + 0.3 * hash(i + r * 9, o.seed ?? 1)), ty = gy + (r ? 4 : -4);
    if (cl > 0 && xx > cutX) {
      q += stump(xx, ty, hh / 150);
      stumps.push({ x: xx, y: ty });
      if (o.ghost) ghosts += ghostCrown(xx, ty, hh, i + r * 7);
      continue;
    }
    trees.push({ x: xx, y: ty, h: hh });
    q += tree(xx, ty, hh, { kind: (i + r) % 3 === 0 ? 'conifer' : 'broadleaf', seed: i + r * 5, col: r ? undefined : shade(LAND.leaf, 86) });
  }
  const nl = Math.round(cl * 3);
  for (let i = 0; i < nl; i++) { const lx = cutX + (x + w - cutX) * (0.25 + 0.3 * i) , ly = gy + 6 + (i % 2) * 5; if (lx < x + w - h * 0.12) logs += logPiece(lx, ly, h * 0.22, h * 0.035, i); }
  if (o.at) Object.assign(o.at, { trees, stumps, bare: cl > 0 ? { x0: cutX, x1: x + w, y: gy } : null });
  q += logs + (ghosts ? `<g style="opacity:0.7">${ghosts}</g>` : '');
  return o.far ? `<g class="ec-land" style="opacity:0.85">${q}</g>` : LG(q);
}
/** Bare cleared soil from x0 to x1 at gy: a low brown strip with clods and a few dry tufts. */
function bareSoil(x0, x1, gy, h, sd) {
  const soil = mixc(LAND.soil, LAND.sand, 70), th = Math.max(8, h * 0.07);
  let q = path(`M${f(x0)} ${f(gy - 4)}Q${f((x0 + x1) / 2)} ${f(gy - th)} ${f(x1)} ${f(gy - 5)}L${f(x1)} ${f(gy + th)}L${f(x0)} ${f(gy + th)}Z`, soil, { w: 2 });
  q += strokeP(`M${f(x0 + 6)} ${f(gy - 4)}Q${f((x0 + x1) / 2)} ${f(gy - th + 1)} ${f(x1 - 4)} ${f(gy - 5)}`, glossOf(soil, 55), 2.4, { op: 0.8 });
  let cd = ''; for (let i = 0; i < Math.round((x1 - x0) / 16); i++) { const cx = x0 + 6 + hash(i, sd + 91) * (x1 - x0 - 12), cy = gy - 2 + hash(i, sd + 93) * th * 0.8; cd += ell(cx, cy, 2.5 + hash(i, sd + 95) * 2.5, 1.8, shade(soil, 72), { rim: false, op: 0.8 }); }
  return q + cd;
}
/** A tree stump at (x, gy); s 1 = 30 px wide: cut face with rings (lit), bark shade side, flared roots. narr stump (in forest none). */
export function stump(x, gy, s = 1, o = {}) {
  const bark = LAND.bark, face = mixc(LAND.sand, T('gold'), 78), r = 15 * s, hh = 20 * s;
  let q = shadow(x, gy, 46 * s, { op: 0.28 });
  q += path(`M${f(x - r - 7 * s)} ${f(gy)}Q${f(x - r)} ${f(gy - 4 * s)} ${f(x - r)} ${f(gy - 10 * s)}L${f(x - r)} ${f(gy - hh)}L${f(x + r)} ${f(gy - hh)}L${f(x + r)} ${f(gy - 10 * s)}Q${f(x + r)} ${f(gy - 4 * s)} ${f(x + r + 8 * s)} ${f(gy)}Z`, bark, { w: 2.2 });
  q += path(`M${f(x + r * 0.35)} ${f(gy - hh)}L${f(x + r)} ${f(gy - hh)}L${f(x + r)} ${f(gy - 10 * s)}Q${f(x + r)} ${f(gy - 4 * s)} ${f(x + r + 8 * s)} ${f(gy)}L${f(x + r * 0.35)} ${f(gy)}Z`, shade(bark, 76), { rim: false });
  q += strokeP(`M${f(x - r * 0.6)} ${f(gy - hh + 4 * s)}v${f(hh * 0.6)}M${f(x - r * 0.1)} ${f(gy - hh + 6 * s)}v${f(hh * 0.5)}`, shade(bark, 60), 1.4, { op: 0.8 });
  q += ell(x, gy - hh, r, r * 0.38, face, { rim: shade(bark, 60), w: 2 }) + ell(x, gy - hh, r * 0.62, r * 0.23, 'none', { rim: shade(face, 70), w: 1.2 }) + ell(x, gy - hh, r * 0.28, r * 0.1, 'none', { rim: shade(face, 70), w: 1.2 });
  q += ell(x - r * 0.4, gy - hh - r * 0.12, r * 0.3, r * 0.1, glossOf(face, 50), { rim: false, op: 0.8 });
  return o.narr ? G(o.narr, q) : LG(q);
}
function logPiece(x, gy, L, r, i) {
  const bark = LAND.bark, face = mixc(LAND.sand, T('gold'), 78), a = i % 2 ? -6 : 5;
  return `<g transform="rotate(${a} ${f(x)} ${f(gy)})">` + shadow(x, gy + r, L * 1.05, { op: 0.25 }) + rect(x - L / 2, gy - r * 2, L, r * 2, bark, { r: r, w: 2 })
    + strokeP(`M${f(x - L / 2 + r)} ${f(gy - r * 1.5)}H${f(x + L / 2 - r)}`, glossOf(bark, 60), Math.max(1.5, r * 0.5), { op: 0.8 })
    + ell(x + L / 2 - r * 0.3, gy - r, r * 0.55, r, face, { rim: shade(bark, 60), w: 1.6 }) + '</g>';
}
/** A faint dashed outline of an old crown over a stump (o.ghost). */
function ghostCrown(x, gy, h, sd) {
  const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rr = h * 0.33 * (0.88 + 0.18 * hash(i, sd + 5)); pts.push([x + Math.cos(a) * rr, gy - h * 0.72 + Math.sin(a) * rr * 0.9]); }
  const col = shade(LAND.leaf, 60);
  return `<path d="${smooth(pts, true)}" style="fill:${LAND.leaf};fill-opacity:0.1;stroke:${col};stroke-width:2.2;stroke-dasharray:7 6"/>`
    + strokeP(`M${f(x)} ${f(gy - h * 0.1)}L${f(x)} ${f(gy - h * 0.45)}`, col, 2, { dash: '5 6', op: 0.8 });
}
/** Soil cut under a forest, (x, y) top left: roots grip the soil (thick, branching) where trees stand; under the cleared
 *  share (from the right, o.cleared) roots are gone, the soil is looser with cracks. o.xs = tree x list (else every w/4), o.id. narr roots */
export function rootCut(x, y, w, h, o = {}) {
  const cl = Math.max(0, Math.min(1, o.cleared ?? 0)), cutX = x + w * (1 - cl), id = o.id ?? `rc${Math.round(x)}_${Math.round(y)}`;
  let q = soilBox(x, y, w, h, { id, roots: false, narr: `${id}-soil` }).replace(`data-narr="${id}-soil"`, '');
  const xs = o.xs ?? Array.from({ length: Math.max(2, Math.round(w / 80)) }, (_, i) => x + (i + 0.5) * w / Math.max(2, Math.round(w / 80)));
  const rc = mixc(LAND.bark, LAND.sand, 70); let rt = '', fine = '';
  for (const [j, rx] of xs.entries()) {
    if (rx > cutX) continue;
    const L = h * 0.82;
    rt += `M${f(rx)} ${f(y)}Q${f(rx + 4)} ${f(y + L * 0.5)} ${f(rx - 2)} ${f(y + L)}`;
    for (const [dx, dy, k] of [[-0.42, 0.28, 1], [0.44, 0.32, 1], [-0.3, 0.6, 0.7], [0.34, 0.66, 0.7]]) {
      const sx = rx + (dy > 0.5 ? 1 : 0), sy = y + L * dy * 0.45, ex = rx + dx * Math.min(w / xs.length, h * 1.1), ey = y + L * dy;
      rt += `M${f(sx)} ${f(sy)}Q${f((sx + ex) / 2)} ${f(sy + 4)} ${f(ex)} ${f(ey)}`;
      for (let m = 0; m < 3; m++) { const u = 0.4 + m * 0.22, px = sx + (ex - sx) * u, py = sy + (ey - sy) * u + 2; fine += `M${f(px)} ${f(py)}l${f((hash(m + j, 3) - 0.5) * 10)} ${f(6 + 5 * hash(m, j + 7))}`; }
    }
  }
  q += strokeP(rt, shade(rc, 55), Math.max(8, h * 0.075)) + strokeP(rt, rc, Math.max(5, h * 0.048)) + strokeP(rt, glossOf(rc, 55), 1.3, { op: 0.7 }) + strokeP(fine, rc, 1.4, { op: 0.85 });
  if (cl > 0) { // loose soil: cracks and loose crumbs near the top, a few dead root bits
    let ck = '', lc = ''; const x0 = Math.max(x + 6, cutX);
    for (let i = 0; i < Math.max(2, Math.round((x + w - x0) / 40)); i++) { const cx = x0 + 10 + hash(i, 11) * (x + w - x0 - 20); let yy = y + 3; ck += `M${f(cx)} ${f(yy)}`; for (let k = 0; k < 4; k++) { yy += h * 0.09; ck += `L${f(cx + (k % 2 ? 5 : -5) + hash(k, i) * 4)} ${f(yy)}`; } }
    for (let i = 0; i < Math.round((x + w - x0) / 9); i++) lc += circ(x0 + hash(i, 17) * (x + w - x0 - 4), y + 4 + hash(i, 19) * h * 0.35, 1.5 + hash(i, 23) * 2, mixc(LAND.soil, LAND.sand, 55), { rim: false, op: 0.85 });
    q += strokeP(ck, shade(LAND.dark, 70), 2.2, { op: 0.85 }) + lc;
  }
  if (o.at) o.at.cut = cutX;
  return G(o.narr ?? 'roots', q);
}
/** A wheat plant at (x, gy), h tall. o.ripe 0..1 (green to gold). */
export function wheat(x, gy, h, o = {}) { return LG(wheatRaw(x, gy, h, o)); }
function wheatRaw(x, gy, h, o) {
  const c = mixc(LAND.sand, LAND.grass, Math.round(30 + 70 * (o.ripe ?? 1)));
  let q = strokeP(`M${f(x)} ${f(gy)}Q${f(x + 3)} ${f(gy - h * 0.5)} ${f(x + h * 0.06)} ${f(gy - h * 0.72)}`, shade(c, 70), 3.5) + strokeP(`M${f(x)} ${f(gy)}Q${f(x + 3)} ${f(gy - h * 0.5)} ${f(x + h * 0.06)} ${f(gy - h * 0.72)}`, c, 2);
  q += path(`M${f(x)} ${f(gy - h * 0.25)}q${f(-h * 0.2)} ${f(-h * 0.05)} ${f(-h * 0.26)} ${f(-h * 0.22)}q${f(h * 0.12)} ${f(h * 0.04)} ${f(h * 0.26)} ${f(h * 0.17)}z`, mixc(c, LAND.grass, 60), { w: 1.4 });
  q += path(`M${f(x + 2)} ${f(gy - h * 0.42)}q${f(h * 0.2)} ${f(-h * 0.04)} ${f(h * 0.24)} ${f(-h * 0.2)}q${f(-h * 0.1)} ${f(h * 0.06)} ${f(-h * 0.24)} ${f(h * 0.15)}z`, mixc(c, LAND.grass, 60), { w: 1.4 });
  const ex = x + h * 0.06, ey = gy - h * 0.72;
  let aw = '';
  for (let i = 0; i < 7; i++) { const yy = ey - i * h * 0.04, sx = ex + i * h * 0.005; q += ell(sx - h * 0.025, yy, h * 0.028, h * 0.022, c, { w: 1.4 }) + ell(sx + h * 0.025, yy, h * 0.028, h * 0.022, glossOf(c, 80), { w: 1.4 }); aw += `M${f(sx - h * 0.04)} ${f(yy - 2)}l${f(-h * 0.06)} ${f(-h * 0.1)}M${f(sx + h * 0.04)} ${f(yy - 2)}l${f(h * 0.06)} ${f(-h * 0.1)}`; }
  return q + strokeP(aw, shade(c, 70), 1.2, { op: 0.8 });
}
/** A wheat field: soil strip and rows of wheat. */
export function wheatField(x, gy, w, h, o = {}) {
  let q = rect(x, gy - 6, w, 14, LAND.soil, { r: 4 });
  for (let r = 0; r < 2; r++) for (let i = 0; i < Math.round(w / 34); i++) q += wheat(x + 14 + i * 34 + r * 17, gy - (r ? 0 : 6), h * (r ? 1 : 0.85) * (0.9 + 0.2 * hash(i, r + 2)), o);
  return G(o.id ?? 'wheat', q);
}
/** A moong (legume) plant at (x, gy), h tall above ground, roots below with round nodules. o.soil draws a soil block. */
export function moong(x, gy, h, o = {}) {
  const c = LAND.leaf, rootC = mixc(LAND.sand, T('elev-peak'), 60), nod = mixc(T('strata-3'), T('series-4'), 55);
  let q = '';
  if (o.soil) q += soilBox(x - h * 0.7, gy, h * 1.4, h * 0.8, { id: `${o.id ?? 'moong'}-soil${Math.round(x)}`, roots: false });
  const roots = `M${f(x)} ${f(gy)}Q${f(x + 4)} ${f(gy + h * 0.35)} ${f(x)} ${f(gy + h * 0.7)}M${f(x)} ${f(gy + h * 0.12)}Q${f(x - h * 0.2)} ${f(gy + h * 0.2)} ${f(x - h * 0.4)} ${f(gy + h * 0.42)}M${f(x + 2)} ${f(gy + h * 0.18)}Q${f(x + h * 0.24)} ${f(gy + h * 0.24)} ${f(x + h * 0.42)} ${f(gy + h * 0.46)}M${f(x + 1)} ${f(gy + h * 0.4)}Q${f(x - h * 0.15)} ${f(gy + h * 0.5)} ${f(x - h * 0.24)} ${f(gy + h * 0.64)}`;
  q += G('roots', strokeP(roots, shade(rootC, 60), 5) + strokeP(roots, rootC, 3));
  const nk = o.nodSize ?? 1, nodAt = [[-0.2, 0.24], [-0.32, 0.36], [0.2, 0.27], [0.33, 0.38], [0.03, 0.5], [-0.12, 0.54], [-0.02, 0.32]].slice(0, o.nodules ?? 7);
  let nd = ''; for (const [u, v] of nodAt) nd += circ(x + u * h, gy + v * h, h * 0.035 * nk, nod, { w: 1.4 }) + circ(x + u * h - h * 0.01 * nk, gy + v * h - h * 0.012 * nk, h * 0.012 * nk, glossOf(nod, 50), { rim: false });
  if (o.at) o.at.nodules = nodAt.map(([u, v]) => ({ x: x + u * h, y: gy + v * h, r: h * 0.035 * nk }));
  q += G('nodules', nd);
  let stems = '', leaves = '';
  for (const [a, l] of [[-0.5, 0.75], [0.05, 1], [0.55, 0.8]]) {
    const ex = x + Math.sin(a) * h * 0.45 * l, ey = gy - Math.cos(a) * h * 0.9 * l;
    stems += `M${f(x)} ${f(gy)}Q${f(x + Math.sin(a) * h * 0.15)} ${f(gy - h * 0.4 * l)} ${f(ex)} ${f(ey)}`;
    for (const [da, k2] of [[-0.9, 1], [0, 1.15], [0.9, 1]]) { const lx = ex + Math.sin(a + da) * h * 0.13 * k2, ly = ey - Math.cos(a + da) * h * 0.13 * k2; leaves += `<ellipse cx="${f(lx)}" cy="${f(ly)}" rx="${f(h * 0.075)}" ry="${f(h * 0.12)}" transform="rotate(${f((a + da) * 57.3)} ${f(lx)} ${f(ly)})"/>`; }
  }
  q += strokeP(stems, shade(c, 60), 4) + strokeP(stems, c, 2.4);
  q += `<g style="fill:${c};stroke:${shade(c, 52)};stroke-width:1.8">${leaves}</g>`;
  for (const [u, v, a] of [[0.12, 0.42, 30], [-0.1, 0.36, -35]]) q += `<ellipse cx="${f(x + u * h)}" cy="${f(gy - v * h)}" rx="${f(h * 0.022)}" ry="${f(h * 0.1)}" transform="rotate(${a} ${f(x + u * h)} ${f(gy - v * h)})" style="fill:${shade(c, 70)};stroke:${shade(c, 45)};stroke-width:1.4"/>`;
  return G(o.id ?? 'moong', q);
}
/** A pond seen from a little above (x, y top-left, w, h): grassy bank, deep water, a thick green scum with streaks, dead fish at the edge. */
export function algaeBloom(x, y, w, h, o = {}) {
  const cx = x + w * 0.5, cy = y + h * 0.54, id = `${o.id ?? 'bloom'}${Math.round(x)}_${Math.round(y)}`;
  const ring = (kx, ky, sd) => { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; p.push([cx + Math.cos(a) * w * 0.5 * kx * (1 + 0.04 * Math.sin(a * 3 + sd)), cy + Math.sin(a) * h * 0.46 * ky * (1 + 0.06 * Math.cos(a * 2 + sd))]); } return smooth(p, true); };
  const bank = mixc(LAND.grass, LAND.dryGrass, 70), mud = mixc(LAND.soil, LAND.sand, 55), water = mixc(LAND.water, LAND.deep, 55), scum = mixc(T('chloro'), T('elev-mid'), 62);
  let s = path(ring(1, 1, 1), bank, { w: 2.5 }) + ell(cx - w * 0.22, cy - h * 0.3, w * 0.16, h * 0.06, glossOf(bank, 65), { rim: false, op: 0.7 });
  s += path(ring(0.9, 0.86, 2), mud, { rim: shade(mud, 60), w: 2 });
  s += `<defs><clipPath id="${id}w"><path d="${ring(0.84, 0.78, 3)}"/></clipPath></defs>`;
  let wt = path(ring(0.84, 0.78, 3), water, { rim: false }) + ell(cx + w * 0.04, cy + h * 0.06, w * 0.3, h * 0.24, mixc(water, LAND.deep, 45), { rim: false });
  // scum: covers most of the water; a crescent of clear water on the right
  const sp = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = (Math.cos(a) > 0.45 ? 0.62 : 0.98) * (0.94 + 0.08 * hash(i, 61)); sp.push([cx - w * 0.06 + Math.cos(a) * w * 0.42 * r, cy + Math.sin(a) * h * 0.38 * r]); }
  wt += path(smooth(sp, true), scum, { rim: shade(scum, 62), w: 2.2 });
  let lit = '', dk = '', blobs = '';
  for (let i = 0; i < 6; i++) { const yy = cy + h * (-0.24 + i * 0.09), x0 = cx - w * (0.36 - 0.03 * (i % 2)), l = w * (0.3 + 0.12 * hash(i, 67)); lit += `M${f(x0)} ${f(yy)}q${f(l * 0.5)} ${f(-4 - 3 * hash(i, 71))} ${f(l)} ${f(2)}`; dk += `M${f(x0 + 12)} ${f(yy + 6)}q${f(l * 0.4)} 3 ${f(l * 0.8)} 0`; }
  for (let i = 0; i < 10; i++) blobs += ell(cx - w * 0.3 + w * 0.5 * hash(i, 73), cy - h * 0.25 + h * 0.5 * hash(i, 79), 4 + 5 * hash(i, 83), 2.5 + 2 * hash(i, 89), i % 2 ? glossOf(scum, 55) : shade(scum, 75), { rim: false, op: 0.9 });
  wt += strokeP(lit, glossOf(scum, 50), 2.6, { op: 0.85 }) + strokeP(dk, shade(scum, 62), 2.2, { op: 0.7 }) + blobs;
  wt += strokeP(`M${f(cx + w * 0.22)} ${f(cy - h * 0.06)}q10 -4 20 0M${f(cx + w * 0.26)} ${f(cy + h * 0.08)}q8 -3 16 0`, glossOf(water, 45), 2, { op: 0.8 });
  s += `<g clip-path="url(#${id}w)">${wt}</g>` + path(ring(0.84, 0.78, 3), 'none', { rim: shade(mud, 52), w: 2.5 });
  // dead fish belly-up at the scum edge near the shore
  const fishC = mixc(T('elev-peak'), LAND.stone, 72);
  const dead = (fx, fy, k, rot) => `<g transform="rotate(${rot} ${f(fx)} ${f(fy)})">` + path(`M${f(fx - 12 * k)} ${f(fy)}q${f(12 * k)} ${f(-7 * k)} ${f(24 * k)} 0q${f(-12 * k)} ${f(7 * k)} ${f(-24 * k)} 0Z`, fishC, { w: 1.6 })
    + path(`M${f(fx + 12 * k)} ${f(fy)}l${f(8 * k)} ${f(-6 * k)}l0 ${f(12 * k)}Z`, shade(fishC, 80), { w: 1.4 }) + strokeP(`M${f(fx - 8 * k)} ${f(fy + 2 * k)}q${f(8 * k)} ${f(3 * k)} ${f(16 * k)} 0`, glossOf(fishC, 40), 1.6) + circ(fx - 8 * k, fy - 1.5 * k, 1.4 * k, T('strata-6'), { rim: false }) + '</g>';
  s += dead(cx + w * 0.12, cy + h * 0.3, Math.max(0.9, w / 150), 8) + dead(cx - w * 0.3, cy + h * 0.25, Math.max(0.8, w / 180), -14);
  s += grassClump(x + w * 0.08, cy - h * 0.02, h * 0.18) + grassClump(x + w * 0.9, cy + h * 0.06, h * 0.16);
  return G(o.id ?? 'bloom', s);
}
/** A coral cluster on a sandy bed at (x, gy); s (1 = 140 x 110): branching coral, a brain-coral dome, a sea fan, a fish. */
export function coral(x, gy, s = 1, o = {}) {
  // o.bleach 0..1 (wave 5): every coral fades towards a pale white-cream, polyps go, the fish swims off at 1.
  // (o.thinShells: this coral draws no shells; plankton shells live in EmlFlow.)
  const bl = Math.max(0, Math.min(1, o.bleach ?? 0)), cream = mixc(T('elev-peak', 96), T('strata-1'), 78), bk = Math.round(bl * 88);
  const fade = (col) => (bk ? mixc(cream, col, bk) : col);
  const a = fade(mixc(V('flame'), T('strata-1'), 62)), b = fade(mixc(T('shape-alt'), T('strata-1'), 72)), c = fade(T('gold', 86)), sand = T('strata-1');
  const X = (u) => f(x + u * s), Y = (v) => f(gy - v * s);
  let q = path(`M${X(-72)} ${Y(-4)}Q${X(-40)} ${Y(12)} ${X(0)} ${Y(10)}Q${X(44)} ${Y(12)} ${X(72)} ${Y(-4)}L${X(72)} ${Y(-8)}L${X(-72)} ${Y(-8)}Z`, sand, { w: 2.2 });
  q += strokeP(`M${X(-60)} ${Y(4)}Q${X(-20)} ${Y(12)} ${X(30)} ${Y(9)}`, glossOf(sand, 50), 2.4, { op: 0.8 }) + strokeP(`M${X(-50)} ${Y(-3)}q${f(6 * s)} -2 ${f(12 * s)} 0M${X(40)} ${Y(-2)}q${f(6 * s)} -2 ${f(12 * s)} 0`, shade(sand, 70), 1.6, { op: 0.7 });
  // sea fan at the back left: a lattice
  const fb = [-36, 4], fanD = `M${X(fb[0] - 3)} ${Y(fb[1])}Q${X(-70)} ${Y(40)} ${X(-62)} ${Y(78)}Q${X(-40)} ${Y(104)} ${X(-12)} ${Y(92)}Q${X(-6)} ${Y(50)} ${X(fb[0] + 3)} ${Y(fb[1])}Z`;
  q += path(fanD, b, { w: 2.2, op: 0.95 });
  let lat = ''; for (let i = 0; i < 7; i++) { const u = -62 + i * 8.5, v = 76 + Math.sin(i * 0.7) * 16; lat += `M${X(fb[0])} ${Y(fb[1] + 2)}L${X(u)} ${Y(v)}`; }
  for (const k of [0.45, 0.72]) lat += `M${X(-36 - 30 * k)} ${Y(4 + 74 * k)}Q${X(-36)} ${Y(4 + 96 * k)} ${X(-36 + 26 * k)} ${Y(4 + 84 * k)}`;
  q += strokeP(lat, shade(b, 62), 1.6, { op: 0.9 }) + strokeP(`M${X(-64)} ${Y(66)}Q${X(-52)} ${Y(96)} ${X(-24)} ${Y(96)}`, glossOf(b, 55), 2.4, { op: 0.8 });
  // branching coral in the middle: thick tapered arms, round lit tips, polyp dots
  const arms = [[[-14, 0], [-16, 30], [-34, 58], [-38, 82]], [[-16, 30], [-6, 56], [-12, 90]], [[-14, 14], [4, 40], [14, 72]], [[-34, 58], [-24, 74]], [[4, 40], [22, 50], [28, 64]]];
  const ad = arms.map((A) => A.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join('')).join('');
  q += strokeP(ad, rimOf(a), 13 * s) + strokeP(ad, a, 9 * s) + strokeP(arms.map((A) => A.map((p, i) => `${i ? 'L' : 'M'}${X(p[0] - 2.2)} ${Y(p[1])}`).join('')).join(''), glossOf(a, 62), 2.6 * s, { op: 0.9 });
  let tips = '', pol = '';
  for (const A of arms) { const t = A[A.length - 1]; tips += circ(x + t[0] * s, gy - t[1] * s, 5.5 * s, glossOf(a, 72), { rim: shade(a, 55), w: 1.6 }); }
  for (const A of arms) for (let i = 1; i < A.length; i++) { const p0 = A[i - 1], p1 = A[i]; for (let k = 1; k < 3; k++) { const u = k / 3; pol += `<circle cx="${X(p0[0] + (p1[0] - p0[0]) * u + 2)}" cy="${Y(p0[1] + (p1[1] - p0[1]) * u)}" r="${f(1.5 * s)}"/>`; } }
  q += tips + (bl < 0.6 ? `<g style="fill:${shade(a, 66)};opacity:${f(1 - bl / 0.6)}">${pol}</g>` : '');
  // brain coral dome on the right: shade side, meandering grooves, highlight
  const bx = 40, br = 30, bh = 36, id = `${o.id ?? 'coral'}${Math.round(x)}_${Math.round(gy)}`;
  const dome = `M${X(bx - br)} ${Y(-2)}Q${X(bx - br)} ${Y(bh * 1.3)} ${X(bx)} ${Y(bh)}Q${X(bx + br)} ${Y(bh * 1.3)} ${X(bx + br)} ${Y(-2)}Z`;
  q += `<defs><clipPath id="${id}d"><path d="${dome}"/></clipPath></defs>` + path(dome, c, { rim: false });
  let gr = ''; for (let r = 0; r < 5; r++) { const v = 4 + r * 6.5, half = br * Math.sqrt(Math.max(0, 1 - Math.pow((v - 2) / (bh * 1.05), 2))); let d = `M${X(bx - half)} ${Y(v)}`; for (let k = 0; k < 6; k++) d += `q${f(half * s / 6)} ${f((k % 2 ? 4 : -4) * s)} ${f(half * s / 3)} 0`; gr += d; }
  q += `<g clip-path="url(#${id}d)">` + path(`M${X(bx + 4)} ${Y(bh + 4)}Q${X(bx + br + 6)} ${Y(bh)} ${X(bx + br + 4)} ${Y(-4)}L${X(bx + 6)} ${Y(-4)}Z`, shade(c, 80), { rim: false })
    + strokeP(gr, shade(c, 62), 2 * s) + ell(x + (bx - 12) * s, gy - (bh - 8) * s, 9 * s, 5 * s, glossOf(c, 60), { rim: false, op: 0.85 }) + '</g>' + path(dome, 'none', { rim: shade(c, 55), w: 2.2 });
  // a small reef fish
  const fc = T('series-2', 90), fx = x + (52 + 40 * bl) * s, fy = gy - (78 + 22 * bl) * s, k = s;
  if (bl < 1) q += `<g style="opacity:${f(1 - bl * 0.85)}">` + path(`M${f(fx - 13 * k)} ${f(fy)}q${f(13 * k)} ${f(-9 * k)} ${f(26 * k)} 0q${f(-13 * k)} ${f(9 * k)} ${f(-26 * k)} 0Z`, fc, { w: 1.8 }) + path(`M${f(fx + 13 * k)} ${f(fy)}l${f(9 * k)} ${f(-7 * k)}l0 ${f(14 * k)}Z`, shade(fc, 78), { w: 1.6 })
    + strokeP(`M${f(fx - 2 * k)} ${f(fy - 6 * k)}q${f(2 * k)} ${f(6 * k)} 0 ${f(12 * k)}`, glossOf(fc, 40), 2.2 * k) + circ(fx - 7 * k, fy - 1.5 * k, 1.8 * k, T('strata-6'), { rim: false }) + '</g>';
  if (bl > 0.3) { // bare white skeleton: pale pits where the polyps were
    let pit = ''; for (const A of arms) for (let i = 1; i < A.length; i++) { const p0 = A[i - 1], p1 = A[i]; pit += `<circle cx="${X((p0[0] + p1[0]) / 2 + 2)}" cy="${Y((p0[1] + p1[1]) / 2)}" r="${f(1.2 * s)}"/>`; }
    q += `<g style="fill:${shade(a, 80)};opacity:${f((bl - 0.3) / 0.7)}">${pit}</g>`;
  }
  return G(o.id ?? 'coral', q);
}

// ---- wave 5 (L10): lake cut, power station, action pictures, CFC sources, soda bottle, meal, rust ------
/** Where a polyline (top to bottom points) crosses height yy: x, linear between points. */
function crossX(pts, yy) {
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if ((y0 - yy) * (y1 - yy) <= 0 && y0 !== y1) return x0 + (x1 - x0) * (yy - y0) / (y1 - y0); }
  return pts[pts.length - 1][0];
}
/** A side-view fish at (x, y) facing left (dir 1) or right (dir -1), k scale (1 = 30 px long); o.dead lies it pale and tilted. */
function fishSide(x, y, k, dir, col, o = {}) {
  const d = o.dead ?? 0, c = d ? mixc(mixc(T('elev-peak', 96), LAND.stone, 70), col, Math.round(d * 100)) : col;
  const rot = d * (o.tilt ?? 14), sy = 1 - 0.15 * d;
  let q = path(`M${f(-15)} 0q15 -10 30 0q-15 10 -30 0Z`, c, { w: 1.8 }) + path(`M15 0l10 -8l-2 8l2 8Z`, shade(c, 78), { w: 1.6 })
    + path(`M-2 -7q6 -6 12 -1Z`, shade(c, 82), { w: 1.4 }) + path(`M-12 1q12 7 27 0q-14 4 -27 0Z`, shade(c, 84), { rim: false })
    + strokeP(`M-9 -3q8 -5 18 -2`, glossOf(c, 45), 2) + strokeP(`M-4 -6q2 6 0 12`, shade(c, 68), 1.2, { op: 0.7 }) + circ(-9, -1.5, 1.8, T('strata-6'), { rim: false });
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot * dir)}) scale(${f(k * dir)} ${f(k * sy)})">${q}</g>`;
}
/** A water plant rooted at (x, fy) on a lake floor, h tall when alive; a 0..1 alive (0 = brown, drooping). */
function lakePlant(x, fy, h, a, sd) {
  const c = mixc(mixc(LAND.leaf, T('chloro'), 70), mixc(T('strata-3'), LAND.sand, 70), Math.round(a * 100)), hh = h * (0.55 + 0.45 * a);
  let st = '', lv = '';
  for (let j = 0; j < 3; j++) {
    const lean = (j - 1) * h * 0.16 + (1 - a) * h * (j === 1 ? 0.3 : 0.45) * (j % 2 ? 1 : -1) * 0.8, H = hh * (j === 1 ? 1 : 0.78);
    const P0 = [x + (j - 1) * 3, fy], C = [x + (j - 1) * 3 + lean * 0.2, fy - H * 0.8], P1 = [x + lean, fy - H + (1 - a) * H * 0.45];
    st += `M${f(P0[0])} ${f(P0[1])}Q${f(C[0])} ${f(C[1])} ${f(P1[0])} ${f(P1[1])}`;
    for (let m = 1; m <= 4; m++) {
      const t = m / 5, px = (1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0], py = (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1];
      const side = (m + j) % 2 ? 1 : -1, ang = side * (50 - 25 * a) + (1 - a) * 40 * side;
      lv += `<ellipse cx="${f(px + side * h * 0.07)}" cy="${f(py)}" rx="${f(h * 0.075)}" ry="${f(h * 0.028)}" transform="rotate(${f(ang)} ${f(px + side * h * 0.07)} ${f(py)})"/>`;
    }
  }
  return strokeP(st, shade(c, 60), 3.4) + strokeP(st, c, 2) + `<g style="fill:${c};stroke:${shade(c, 55)};stroke-width:1.3">${lv}</g>`;
}
/** A lake in cross-section, (x, y) top left of the box w x h (Fig 13.17 as a cut). See EmlCast.md "Wave 5". */
export function lakeSection(x, y, w, h, o = {}) {
  const id = o.id ?? `lk${Math.round(x)}_${Math.round(y)}`, bloom = Math.max(0, Math.min(1, o.bloom ?? 0)), dead = Math.max(0, Math.min(1, o.dead ?? 0));
  const alive = Math.max(0, Math.min(1, o.plants ?? 1)), fd = Math.max(0, Math.min(1, o.fishDead ?? 0)), nf = o.fish ?? 4, t = o.t ?? 0;
  const P = (u, v) => [x + u * w, y + v * h];
  const bed = [P(0, 0.15), P(0.07, 0.16), P(0.12, 0.29), P(0.19, 0.6), P(0.27, 0.8), P(0.4, 0.85), P(0.6, 0.86), P(0.74, 0.82), P(0.81, 0.64), P(0.875, 0.34), P(0.92, 0.18), P(0.96, 0.15), P(1, 0.15)];
  const sy = y + h * 0.25, fy = y + h * 0.855, x0 = crossX(bed.slice(0, 6), sy), x1 = crossX(bed.slice(6).reverse(), sy);
  const water = LAND.water, deep = LAND.deep, scum = mixc(T('chloro'), T('elev-mid'), 62), scumLit = mixc(T('chloro'), T('gold'), 70);
  const bx = x0 + bloom * (x1 - x0), k = Math.min(w / 360, h / 230) * 1.1;
  // water body: lighter at the top, dark with depth
  let wt = `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${mixc(water, T('ice'), 78)}"/><stop offset="0.45" style="stop-color:${mixc(water, deep, 55)}"/><stop offset="1" style="stop-color:${mixc(deep, LAND.dark, 80)}"/></linearGradient>`
    + `<clipPath id="${id}c"><rect x="${f(x)}" y="${f(sy)}" width="${f(w)}" height="${f(fy - sy + h * 0.05)}"/></clipPath></defs>`;
  wt += `<rect x="${f(x)}" y="${f(sy)}" width="${f(w)}" height="${f(fy - sy + h * 0.04)}" style="fill:url(#${id}g)"/>`;
  let sh = ''; // light shafts where the surface is clear
  for (let i = 0; i < 5; i++) { const u = x0 + (x1 - x0) * (0.14 + i * 0.18); if (u < bx + 10) continue; sh += `M${f(u)} ${f(sy + 2)}L${f(u + w * 0.05)} ${f(sy + 2)}L${f(u + w * 0.1)} ${f(fy - h * 0.08)}L${f(u + w * 0.03)} ${f(fy - h * 0.08)}Z`; }
  if (sh) wt += `<path d="${sh}" style="fill:${glossOf(water, 30)};opacity:${f(0.22 * (1 - bloom * 0.6))}"/>`;
  if (bloom > 0) wt += `<defs><linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="${f(bx - 30)}" y1="0" x2="${f(bx + 30)}" y2="0"><stop offset="0" style="stop-color:${mixc(deep, LAND.dark, 60)};stop-opacity:1"/><stop offset="1" style="stop-color:${mixc(deep, LAND.dark, 60)};stop-opacity:0"/></linearGradient></defs>`
    + `<rect x="${f(x)}" y="${f(sy)}" width="${f(bx - x + 32)}" height="${f(fy - sy)}" style="fill:url(#${id}s);opacity:${f(0.45 * bloom)}"/>`
    + `<rect x="${f(x)}" y="${f(sy)}" width="${f(w)}" height="${f(fy - sy)}" style="fill:${mixc(deep, scum, 70)};opacity:${f(0.18 * bloom)}"/>`;
  // land: banks and floor (soil, lit grass shelves above the water, mud under it)
  const soil = mixc(LAND.soil, LAND.clay, 70), land = smooth(bed) + `L${f(x + w)} ${f(y + h)}L${f(x)} ${f(y + h)}Z`;
  let ld = `<defs><clipPath id="${id}l"><path d="${land}"/></clipPath></defs>` + path(land, soil, { w: 2.5 });
  let cr = ''; for (let i = 0; i < Math.round(w / 9); i++) { const px = x + hash(i, 7) * w, py = fy + 6 + hash(i, 9) * (y + h - fy - 8); cr += circ(px, py, 1.4 + hash(i, 13) * 2, i % 3 ? shade(soil, 70) : glossOf(soil, 55), { rim: false, op: 0.75 }); }
  const mud = mixc(LAND.soil, LAND.dark, 62);
  ld += `<g clip-path="url(#${id}l)">${cr}${strokeP(smooth(bed.slice(1, 12)), mud, h * 0.09)}${strokeP(smooth(bed.slice(2, 11)), shade(mud, 80), h * 0.035, { op: 0.6 })}</g>`;
  const grass = LAND.grass, topL = bed.slice(0, 3), topR = bed.slice(10);
  ld += strokeP(smooth(topL), shade(grass, 62), 9) + strokeP(smooth(topL), grass, 6) + strokeP(smooth(topR), shade(grass, 62), 9) + strokeP(smooth(topR), grass, 6) + strokeP(smooth(topL), glossOf(grass, 55), 2);
  ld += path(land, 'none', { rim: shade(soil, 55), w: 2.5 });
  // floor: dead algae settled as a green-brown layer
  let fl = '';
  if (dead > 0) {
    const dc = mixc(scum, T('strata-3'), 48), fb = [[x + w * 0.24, y + h * 0.76], ...bed.slice(4, 8), [x + w * 0.77, y + h * 0.76]], th = h * 0.06 * dead;
    fl += strokeP(smooth(fb), shade(dc, 70), th + 3) + strokeP(smooth(fb), dc, th);
    let sp = ''; for (let i = 0; i < 18; i++) { const px = x0 + 20 + hash(i, 101) * (x1 - x0 - 40), py = fy - h * (0.02 + 0.22 * hash(i, 103)) * dead; sp += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(1.6 + 1.4 * hash(i, 107))}"/>`; }
    fl += `<g style="fill:${dc};opacity:${f(0.55 + 0.4 * dead)}">${sp}</g>`;
  }
  // plants rooted on the floor
  const plantX = [0.3, 0.44, 0.56, 0.69].map((u) => x + u * w), plants = plantX.map((px) => ({ x: px, y: fy - 2 }));
  let pl = ''; plantX.forEach((px, i) => { pl += lakePlant(px, fy - 1, h * (0.34 + 0.06 * (i % 2)), alive, i); });
  // fish: mid depth, swimming with t; dead ones lie pale near the floor
  const fishSpots = []; let fs = '';
  for (let i = 0; i < nf; i++) {
    const u = 0.3 + (0.44 / Math.max(1, nf - 1)) * i, dir = i % 2 ? -1 : 1, sw = Math.sin(t * 0.9 + i * 1.7) * w * 0.035 * (1 - fd);
    const ax = x + u * w + sw, ay = y + h * (0.46 + 0.1 * ((i * 7) % 3) / 2) + Math.sin(t * 1.3 + i) * 2 * (1 - fd);
    const dx = x + (0.3 + (0.42 / Math.max(1, nf - 1)) * i) * w, dy = fy - h * (0.04 + dead * 0.04);
    const px = ax + (dx - ax) * fd, py = ay + (dy - ay) * fd;
    fishSpots.push({ x: px, y: py });
    fs += fishSide(px, py, k, dir, T('series-2', 90), { dead: fd, tilt: i % 2 ? 16 : -12 });
  }
  // surface: lit line and ripples where it is clear
  let sf = strokeP(`M${f(x0)} ${f(sy)}H${f(x1)}`, glossOf(water, 40), 3);
  let rp = ''; for (let i = 0; i < 6; i++) { const rx = x0 + (x1 - x0) * (0.1 + i * 0.16); if (rx < bx + 8) continue; rp += `M${f(rx)} ${f(sy + 5)}q${f(7 * k)} -3 ${f(14 * k)} 0`; }
  if (rp) sf += strokeP(rp, glossOf(water, 30), 2, { op: 0.8 });
  // reeds at the waterline on both banks
  const reed = (rx, ry, n, sd) => { let st = '', hd = ''; const rcol = mixc(LAND.grass, LAND.dryGrass, 60);
    for (let i = 0; i < n; i++) { const xx = rx + (i - n / 2) * 4 * k, hh = h * (0.2 + 0.1 * hash(i, sd)); st += `M${f(xx)} ${f(ry)}Q${f(xx + 2)} ${f(ry - hh * 0.6)} ${f(xx + (i - n / 2) * 2)} ${f(ry - hh)}`; if (i % 2 === 0) hd += `<rect x="${f(xx + (i - n / 2) * 1.6 - 2.5 * k)}" y="${f(ry - hh * 0.9)}" width="${f(5 * k)}" height="${f(hh * 0.22)}" rx="${f(2.5 * k)}"/>`; }
    return strokeP(st, shade(rcol, 60), 3) + strokeP(st, rcol, 1.8) + `<g style="fill:${T('strata-3')};stroke:${shade(T('strata-3'), 60)};stroke-width:1.2">${hd}</g>`; };
  const bankL = { x: x + w * 0.05, y: y + h * 0.155 }, bankR = { x: x + w * 0.95, y: y + h * 0.15 };
  const rd = reed(x0 - 6 * k, sy + 2, 6, 3) + reed(x1 + 6 * k, sy + 2, 5, 5) + grassClump(x + w * 0.035, y + h * 0.16, h * 0.1) + grassClump(x + w * 0.975, y + h * 0.155, h * 0.09);
  // the algal bloom: a thick lumpy green layer from the left bank, streaks, clumps, strands, gaps; never a flat band
  let bm = '';
  if (bloom > 0.01) {
    const L = bx - x0, n = Math.max(6, Math.round(L / (8 * k))), th = h * (0.045 + 0.045 * bloom), top = [], bot = [];
    for (let i = 0; i <= n; i++) { const u = i / n, xx = x0 - 6 + (L + 6) * u, taper = u > 0.85 ? (1 - u) / 0.15 * 0.7 + 0.3 : 1;
      top.push([xx, sy - th * (0.25 + 0.35 * hash(i, 111)) * taper]); bot.push([xx, sy + th * (0.55 + 0.35 * hash(i, 113)) * taper]); }
    const d = smooth([...top, ...bot.reverse()], true);
    bm += path(d, scum, { rim: shade(scum, 58), w: 2.2 });
    let fil = ''; for (let i = 0; i < Math.round(L / (14 * k)); i++) { const fx = x0 + 6 + hash(i, 117) * (L - 10), fl2 = th * (0.8 + 1.4 * hash(i, 119)) * bloom; fil += `M${f(fx)} ${f(sy + th * 0.6)}q${f(3)} ${f(fl2 * 0.5)} ${f(-1)} ${f(fl2)}`; }
    bm += strokeP(fil, shade(scum, 72), 1.6, { op: 0.7 });
    let lit = '', dk = '', cl = '', gap = '';
    for (let i = 0; i < Math.round(L / (16 * k)); i++) { const sx = x0 + hash(i, 121) * L * 0.92, l = (10 + 16 * hash(i, 123)) * k; lit += `M${f(sx)} ${f(sy - th * 0.15)}q${f(l / 2)} ${f(-3)} ${f(l)} 1`; dk += `M${f(sx + 6)} ${f(sy + th * 0.35)}q${f(l / 2)} 2 ${f(l * 0.8)} 0`; }
    for (let i = 0; i < Math.round(L / (11 * k)); i++) { const cx = x0 + hash(i, 127) * L, rr = (3 + 4 * hash(i, 131)) * k; cl += ell(cx, sy - th * 0.35 - rr * 0.3, rr * 1.3, rr * 0.7, i % 3 ? scumLit : glossOf(scumLit, 60), { rim: shade(scum, 62), w: 1.2 }); }
    for (let i = 0; i < Math.round(L / (60 * k)); i++) { const gx = x0 + 20 + hash(i, 137) * (L - 40); gap += ell(gx, sy + th * 0.05, (5 + 5 * hash(i, 139)) * k, th * 0.18, mixc(deep, water, 60), { rim: false, op: 0.75 }); }
    bm += strokeP(lit, glossOf(scumLit, 45), 2.2, { op: 0.9 }) + strokeP(dk, shade(scum, 62), 2, { op: 0.7 }) + gap + cl;
    for (let i = 0; i < 3 && bloom < 0.97; i++) { const cx = bx + (10 + i * 16) * k, rr = (5 - i) * k; bm += ell(cx, sy - 1, rr * 1.4, rr * 0.6, scum, { w: 1.2, op: 0.9 - i * 0.2 }); }
  }
  const narr = o.narr ?? {};
  const svg = G(narr.lake ?? 'lake', `<g clip-path="url(#${id}c)">${wt}</g>` + ld) + G(narr.floor ?? 'floor', fl) + G(narr.plants ?? 'plants', pl)
    + G(narr.fish ?? 'fish', fs) + G(narr.lake ?? 'lake', sf + rd) + G(narr.bloom ?? 'bloom', bm);
  return { svg, surface: { x0, x1, y: sy }, floor: fy, fishSpots, plants, bankL, bankR, bloomEdge: bx, water: { x: x0, y: sy, w: x1 - x0, h: fy - sy } };
}

/** Coal power station on the ground at (x, gy), s 1 = about 280 x 230: coal heap, conveyor, boiler hall, tall chimney,
 *  one cooling tower with a lit side. o.lit 0..1 (or o.night) lights the windows. o.at gets { chimney, tower, heap }. narr power */
export function powerStation(x, gy, s = 1, o = {}) {
  const X = (u) => x + u * s, Y = (v) => gy - v * s, con = mixc(LAND.concrete, LAND.stone, 55), hall = mixc(LAND.concrete, T('strata-3'), 62), lit = o.lit ?? (o.night ? 1 : 0);
  let q = shadow(x, gy, 290 * s);
  // cooling tower (back right): hyperboloid
  const tx = 92, tw0 = 46, tw1 = 26, tw2 = 32, th = 120;
  const tower = `M${f(X(tx - tw0))} ${f(Y(0))}Q${f(X(tx - tw1 + 4))} ${f(Y(th * 0.55))} ${f(X(tx - tw2))} ${f(Y(th))}L${f(X(tx + tw2))} ${f(Y(th))}Q${f(X(tx + tw1 - 4))} ${f(Y(th * 0.55))} ${f(X(tx + tw0))} ${f(Y(0))}Z`;
  q += path(tower, con, { w: 2.5 });
  q += path(`M${f(X(tx + 6))} ${f(Y(0))}Q${f(X(tx + 8))} ${f(Y(th * 0.55))} ${f(X(tx + 8))} ${f(Y(th))}L${f(X(tx + tw2))} ${f(Y(th))}Q${f(X(tx + tw1 - 4))} ${f(Y(th * 0.55))} ${f(X(tx + tw0))} ${f(Y(0))}Z`, shade(con, 76), { rim: false });
  q += strokeP(`M${f(X(tx - tw0 + 8))} ${f(Y(4))}Q${f(X(tx - tw1 + 10))} ${f(Y(th * 0.55))} ${f(X(tx - tw2 + 7))} ${f(Y(th - 4))}`, glossOf(con, 52), 9 * s, { op: 0.9 })
    + strokeP(`M${f(X(tx - tw0 + 20))} ${f(Y(6))}Q${f(X(tx - tw1 + 18))} ${f(Y(th * 0.55))} ${f(X(tx - tw2 + 16))} ${f(Y(th - 6))}`, glossOf(con, 70), 6 * s, { op: 0.6 });
  q += ell(X(tx), Y(th), tw2 * s, 5 * s, shade(con, 52), { w: 2 }) + strokeP(`M${f(X(tx - tw0 + 2))} ${f(Y(10))}H${f(X(tx + tw0 - 2))}`, shade(con, 70), 2, { op: 0.6 });
  // chimney: tall tapered stack with two pale red bands
  const cx = 30, ch = 230;
  q += path(`M${f(X(cx - 11))} ${f(Y(0))}L${f(X(cx - 6))} ${f(Y(ch))}L${f(X(cx + 6))} ${f(Y(ch))}L${f(X(cx + 11))} ${f(Y(0))}Z`, con, { w: 2.4 })
    + path(`M${f(X(cx + 1))} ${f(Y(0))}L${f(X(cx + 1))} ${f(Y(ch))}L${f(X(cx + 6))} ${f(Y(ch))}L${f(X(cx + 11))} ${f(Y(0))}Z`, shade(con, 76), { rim: false });
  const band = mixc(V('flame'), T('elev-peak'), 55);
  for (const v of [ch - 18, ch - 46]) { const hw = 6 + 5 * (1 - v / ch); q += rect(X(cx) - hw * s, Y(v + 10), hw * 2 * s, 10 * s, band, { r: 0, w: 1.4 }); }
  q += rect(X(cx - 8), Y(ch + 4), 16 * s, 6 * s, shade(con, 60), { r: 1, w: 1.4 });
  // boiler hall with a shade side and a row of windows
  const hx0 = -70, hx1 = 22, hh = 96;
  q += rect(X(hx0), Y(hh), (hx1 - hx0) * s, hh * s, hall, { r: 2, w: 2.5 }) + rect(X(hx1 - 18), Y(hh), 18 * s, hh * s, shade(hall, 78), { r: 0, rim: false });
  q += path(line([[X(hx0 - 4), Y(hh)], [X(hx0 + 10), Y(hh + 14)], [X(hx1 - 6), Y(hh + 14)], [X(hx1 + 4), Y(hh)]], true), shade(hall, 70), { w: 2.2 });
  q += strokeP(`M${f(X(hx0 + 4))} ${f(Y(hh - 3))}H${f(X(hx1 - 22))}`, glossOf(hall, 55), 2.5, { op: 0.8 });
  const win = (i) => (hash(i, 211) < lit ? WIN_LIT : LAND.glass);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) q += rect(X(hx0 + 8 + i * 17), Y(hh - 16 - r * 30), 11 * s, 16 * s, win(i + r * 4), { r: 1, w: 1.4 });
  q += rect(X(hx0 + 12), Y(26), 22 * s, 26 * s, T('strata-6'), { r: 1, w: 1.6 });
  // coal heap (front left) and a conveyor up to the hall
  q += strokeP(`M${f(X(-128))} ${f(Y(28))}L${f(X(hx0 + 2))} ${f(Y(hh - 24))}`, shade(T('strata-6'), 80), 7 * s) + strokeP(`M${f(X(-128))} ${f(Y(28))}L${f(X(hx0 + 2))} ${f(Y(hh - 24))}`, T('strata-5'), 3.5 * s);
  for (const u of [-118, -100, -84]) q += strokeP(`M${f(X(u))} ${f(Y(30 + (u + 128) * 0.9))}L${f(X(u))} ${f(Y(0))}`, T('strata-5'), 2.5 * s);
  q += path(`M${f(X(-148))} ${f(Y(0))}Q${f(X(-126))} ${f(Y(40))} ${f(X(-104))} ${f(Y(36))}Q${f(X(-88))} ${f(Y(30))} ${f(X(-74))} ${f(Y(0))}Z`, COAL, { rim: mixc(COAL, T('elev-peak'), 70), w: 2 });
  q += coalLumps(X(-118), Y(18), 13 * s, 5, 7) + coalLumps(X(-96), Y(12), 10 * s, 4, 9);
  if (o.at) Object.assign(o.at, { chimney: { x: X(cx), y: Y(ch + 4) }, tower: { x: X(tx), y: Y(th) }, heap: { x: X(-112), y: Y(36) } });
  return G(o.id ?? 'power', q);
}

/** Wind turbine at (x, gy), s 1 = about 130 tall: tapered tower, nacelle, hub, three blades turned by o.phase (0..1 = one turn). narr wind */
export function windTurbine(x, gy, s = 1, o = {}) {
  const col = mixc(T('elev-peak', 96), LAND.concrete, 70), H = 74 * s, hx = x, hy = gy - H, ph = (o.phase ?? 0) * 360;
  let q = shadow(x, gy, 40 * s) + path(`M${f(x - 5 * s)} ${f(gy)}L${f(x - 2.2 * s)} ${f(hy)}L${f(x + 2.2 * s)} ${f(hy)}L${f(x + 5 * s)} ${f(gy)}Z`, col, { w: 2 })
    + path(`M${f(x + 0.5 * s)} ${f(gy)}L${f(x + 0.5 * s)} ${f(hy)}L${f(x + 2.2 * s)} ${f(hy)}L${f(x + 5 * s)} ${f(gy)}Z`, shade(col, 80), { rim: false });
  q += rect(hx - 4 * s, hy - 5 * s, 16 * s, 9 * s, col, { r: 3 * s, w: 1.8 });
  let bl = '';
  for (let i = 0; i < 3; i++) bl += `<g transform="rotate(${f(ph + i * 120)} ${f(hx - 5 * s)} ${f(hy)})">` + path(`M${f(hx - 5 * s)} ${f(hy - 3 * s)}Q${f(hx - 5 * s + 6 * s)} ${f(hy - 19 * s)} ${f(hx - 5 * s + 1.5 * s)} ${f(hy - 40 * s)}Q${f(hx - 5 * s - 2.5 * s)} ${f(hy - 21 * s)} ${f(hx - 5 * s - 2.5 * s)} ${f(hy - 3 * s)}Z`, col, { w: 1.6 }) + '</g>';
  q += bl + circ(hx - 5 * s, hy, 4 * s, glossOf(col, 70), { w: 1.6 });
  return G(o.narr ?? 'wind', q);
}
/** Planting a tree at (x, gy), s 1 = about 120 x 100: a dug hole with a dirt pile, a sapling, a watering can. Leave room on the
 *  left for a kit child (o.at.child = {x, y}). narr planting */
export function treePlanting(x, gy, s = 1, o = {}) {
  const soil = mixc(LAND.soil, LAND.clay, 70), leaf = mixc(LAND.leaf, T('chloro'), 70), can = T('series-3', 90);
  let q = path(`M${f(x - 30 * s)} ${f(gy)}Q${f(x - 10 * s)} ${f(gy - 6 * s)} ${f(x + 14 * s)} ${f(gy)}Z`, soil, { w: 1.8 });
  q += ell(x - 8 * s, gy + 2 * s, 18 * s, 5 * s, shade(soil, 55), { w: 1.6 }) + path(`M${f(x + 6 * s)} ${f(gy + 1)}Q${f(x + 14 * s)} ${f(gy - 12 * s)} ${f(x + 26 * s)} ${f(gy + 1)}Z`, soil, { w: 1.8 })
    + circ(x + 13 * s, gy - 5 * s, 2 * s, glossOf(soil, 55), { rim: false }) + circ(x + 19 * s, gy - 3 * s, 1.6 * s, shade(soil, 70), { rim: false });
  const st = `M${f(x - 8 * s)} ${f(gy + 1)}Q${f(x - 6 * s)} ${f(gy - 26 * s)} ${f(x - 9 * s)} ${f(gy - 46 * s)}`;
  q += strokeP(st, shade(LAND.bark, 60), 4 * s) + strokeP(st, LAND.bark, 2.4 * s);
  let lv = ''; for (const [dx, dy, a] of [[-6, -44, -30], [-12, -36, -60], [-2, -34, 40], [-13, -26, -70], [-1, -22, 55], [-9, -50, 0]]) { const lx = x + dx * s, ly = gy + dy * s; lv += `<ellipse cx="${f(lx)}" cy="${f(ly)}" rx="${f(4 * s)}" ry="${f(8 * s)}" transform="rotate(${a} ${f(lx)} ${f(ly)})"/>`; }
  q += `<g style="fill:${leaf};stroke:${shade(leaf, 55)};stroke-width:1.4">${lv}</g>` + ell(x - 10 * s, gy - 46 * s, 2 * s, 4 * s, glossOf(leaf, 55), { rim: false });
  // watering can on the right
  const cx = x + 44 * s, cy = gy;
  q += shadow(cx, cy, 34 * s) + path(`M${f(cx - 14 * s)} ${f(cy)}L${f(cx - 12 * s)} ${f(cy - 24 * s)}L${f(cx + 12 * s)} ${f(cy - 24 * s)}L${f(cx + 14 * s)} ${f(cy)}Z`, can, { w: 2 })
    + rect(cx + 4 * s, cy - 24 * s, 10 * s, 24 * s, shade(can, 80), { r: 0, rim: false }) + strokeP(`M${f(cx - 9 * s)} ${f(cy - 20 * s)}V${f(cy - 4 * s)}`, glossOf(can, 55), 2 * s)
    + strokeP(`M${f(cx - 6 * s)} ${f(cy - 24 * s)}Q${f(cx)} ${f(cy - 38 * s)} ${f(cx + 8 * s)} ${f(cy - 24 * s)}`, shade(can, 60), 3 * s)
    + strokeP(`M${f(cx - 13 * s)} ${f(cy - 8 * s)}L${f(cx - 28 * s)} ${f(cy - 24 * s)}`, shade(can, 60), 4.5 * s) + strokeP(`M${f(cx - 13 * s)} ${f(cy - 8 * s)}L${f(cx - 28 * s)} ${f(cy - 24 * s)}`, can, 2.6 * s)
    + ell(cx - 29 * s, cy - 25 * s, 3.5 * s, 2 * s, shade(can, 70), { w: 1.2, op: 1 });
  if (o.at) o.at.child = { x: x - 48 * s, y: gy };
  return G(o.narr ?? 'planting', q);
}
/** A closed tap over a bucket at (x, gy), s 1 = about 90 x 110: a wall pipe, tap with handle shut (no drip), bucket with water. narr tap */
export function tapBucket(x, gy, s = 1, o = {}) {
  const metal = mixc(LAND.concrete, T('elev-peak'), 70), bucket = T('series-1', 90), wall = mixc(LAND.concrete, LAND.sand, 70);
  let q = rect(x - 40 * s, gy - 110 * s, 80 * s, 110 * s, wall, { r: 4, w: 2 }) + rect(x + 22 * s, gy - 110 * s, 18 * s, 110 * s, shade(wall, 88), { r: 0, rim: false });
  for (let r = 0; r < 4; r++) q += strokeP(`M${f(x - 38 * s)} ${f(gy - (22 + r * 26) * s)}H${f(x + 38 * s)}`, shade(wall, 75), 1.2, { op: 0.6 });
  q += rect(x - 4 * s, gy - 108 * s, 8 * s, 34 * s, metal, { r: 2, w: 1.6 }) + path(`M${f(x - 4 * s)} ${f(gy - 76 * s)}h${f(8 * s)}v${f(6 * s)}h${f(10 * s)}v${f(10 * s)}h${f(-6 * s)}v${f(-4 * s)}h${f(-12 * s)}Z`, metal, { w: 1.6 });
  q += rect(x - 10 * s, gy - 84 * s, 20 * s, 4 * s, shade(metal, 70), { r: 2, w: 1.2 }) + strokeP(`M${f(x - 2 * s)} ${f(gy - 104 * s)}V${f(gy - 80 * s)}`, glossOf(metal, 50), 1.6);
  // bucket below
  const bt = gy - 44 * s;
  q += shadow(x + 6 * s, gy, 54 * s) + path(`M${f(x - 20 * s)} ${f(bt)}L${f(x - 15 * s)} ${f(gy)}L${f(x + 27 * s)} ${f(gy)}L${f(x + 32 * s)} ${f(bt)}Z`, bucket, { w: 2 })
    + path(`M${f(x + 14 * s)} ${f(bt)}L${f(x + 15 * s)} ${f(gy)}L${f(x + 27 * s)} ${f(gy)}L${f(x + 32 * s)} ${f(bt)}Z`, shade(bucket, 78), { rim: false })
    + strokeP(`M${f(x - 12 * s)} ${f(bt + 6 * s)}L${f(x - 9 * s)} ${f(gy - 5 * s)}`, glossOf(bucket, 55), 2.4 * s)
    + ell(x + 6 * s, bt, 26 * s, 5 * s, mixc(LAND.water, T('ice'), 70), { rim: shade(bucket, 55), w: 2 })
    + strokeP(`M${f(x - 20 * s)} ${f(bt)}Q${f(x + 6 * s)} ${f(bt - 30 * s)} ${f(x + 32 * s)} ${f(bt)}`, shade(metal, 62), 2);
  return G(o.narr ?? 'tap', q);
}
/** The recycling mark: three chasing arrows round a triangle, centred (x, y), r radius. */
function recycleMark(x, y, r, col) {
  let q = '';
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + i * Math.PI * 2 / 3 + 0.35, a1 = a0 + Math.PI * 2 / 3 - 0.7;
    const p0 = [x + Math.cos(a0) * r, y + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y + Math.sin(a1) * r];
    q += `M${f(p0[0])} ${f(p0[1])}A${f(r)} ${f(r)} 0 0 1 ${f(p1[0])} ${f(p1[1])}`;
    const tx = -Math.sin(a1), ty = Math.cos(a1), hl = r * 0.42;
    q += `M${f(p1[0] + tx * hl * 0.2 - Math.cos(a1) * hl * 0.45)} ${f(p1[1] + ty * hl * 0.2 - Math.sin(a1) * hl * 0.45)}L${f(p1[0] + tx * hl * 0.55)} ${f(p1[1] + ty * hl * 0.55)}L${f(p1[0] + tx * hl * 0.2 + Math.cos(a1) * hl * 0.45)} ${f(p1[1] + ty * hl * 0.2 + Math.sin(a1) * hl * 0.45)}`;
  }
  return strokeP(q, col, Math.max(2, r * 0.22));
}
/** Recycling bins at (x, gy), s 1 = about 130 x 80: three bins with lids, handles, wheels, a recycling mark. narr recycle */
export function recycleBins(x, gy, s = 1, o = {}) {
  let q = '';
  [['series-3', -44], ['series-1', 0], ['gold', 44]].forEach(([tk, dx], i) => {
    const c = T(tk, 88), bx = x + dx * s, w0 = 18 * s, w1 = 15 * s, top = gy - 62 * s;
    q += shadow(bx, gy, 42 * s) + path(`M${f(bx - w0)} ${f(top)}L${f(bx - w1)} ${f(gy - 4 * s)}L${f(bx + w1)} ${f(gy - 4 * s)}L${f(bx + w0)} ${f(top)}Z`, c, { w: 2 })
      + path(`M${f(bx + w0 * 0.35)} ${f(top)}L${f(bx + w1 * 0.4)} ${f(gy - 4 * s)}L${f(bx + w1)} ${f(gy - 4 * s)}L${f(bx + w0)} ${f(top)}Z`, shade(c, 80), { rim: false })
      + strokeP(`M${f(bx - w0 + 4 * s)} ${f(top + 6 * s)}L${f(bx - w1 + 3 * s)} ${f(gy - 10 * s)}`, glossOf(c, 55), 2.2 * s)
      + rect(bx - w0 - 3 * s, top - 7 * s, (w0 + 3 * s) * 2, 8 * s, shade(c, 82), { r: 3 * s, w: 1.8 }) + rect(bx - 6 * s, top - 11 * s, 12 * s, 4 * s, shade(c, 66), { r: 2, w: 1.2 })
      + circ(bx - w1 + 3 * s, gy - 3 * s, 4 * s, T('strata-6'), { w: 1.2 }) + circ(bx + w1 - 3 * s, gy - 3 * s, 4 * s, T('strata-6'), { w: 1.2 });
    q += recycleMark(bx - 1 * s, gy - 34 * s, 9 * s, mixc(T('elev-peak', 96), c, 82));
  });
  return G(o.narr ?? 'recycle', q);
}
/** Switch off: a wall switch in the off position beside a standing fan with still blades, at (x, gy), s 1 = about 120 x 110. narr switch */
export function switchOff(x, gy, s = 1, o = {}) {
  const wall = mixc(LAND.concrete, LAND.sand, 70), plate = mixc(T('elev-peak', 96), LAND.concrete, 70), fan = mixc(T('series-1', 90), LAND.concrete, 55);
  let q = rect(x - 60 * s, gy - 110 * s, 120 * s, 110 * s, wall, { r: 4, w: 2 }) + rect(x - 60 * s, gy - 8 * s, 120 * s, 8 * s, shade(wall, 70), { r: 0, w: 1.4 });
  // switch plate (left), toggle down = off, dark dot
  const px = x - 38 * s, py = gy - 74 * s;
  q += rect(px - 12 * s, py - 16 * s, 24 * s, 32 * s, plate, { r: 3, w: 1.8 }) + rect(px - 5 * s, py - 9 * s, 10 * s, 18 * s, shade(plate, 80), { r: 2, w: 1.4 })
    + rect(px - 4 * s, py, 8 * s, 8 * s, shade(plate, 60), { r: 2, w: 1.2 }) + circ(px, py - 12 * s, 1.6 * s, T('strata-6'), { rim: false });
  // standing fan: base, pole, guard, three still blades
  const fx = x + 22 * s, fy = gy - 70 * s, R = 24 * s;
  q += ell(fx, gy - 4 * s, 18 * s, 5 * s, fan, { w: 1.6 }) + strokeP(`M${f(fx)} ${f(gy - 6 * s)}V${f(fy + R * 0.6)}`, shade(fan, 70), 5 * s) + strokeP(`M${f(fx)} ${f(gy - 6 * s)}V${f(fy + R * 0.6)}`, fan, 3 * s);
  let bl = ''; for (let i = 0; i < 3; i++) { const a = 20 + i * 120; bl += `<ellipse cx="${f(fx)}" cy="${f(fy - R * 0.45)}" rx="${f(R * 0.25)}" ry="${f(R * 0.45)}" transform="rotate(${a} ${f(fx)} ${f(fy)})"/>`; }
  q += circ(fx, fy, R, mixc(T('ice'), wall, 40), { rim: shade(fan, 60), w: 2.4, op: 0.9 }) + `<g style="fill:${glossOf(fan, 70)};stroke:${shade(fan, 60)};stroke-width:1.4">${bl}</g>`;
  let gd = ''; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; gd += `M${f(fx)} ${f(fy)}L${f(fx + Math.cos(a) * R)} ${f(fy + Math.sin(a) * R)}`; }
  q += strokeP(gd, shade(fan, 70), 1, { op: 0.6 }) + circ(fx, fy, 5 * s, fan, { w: 1.4 });
  return G(o.narr ?? 'switch', q);
}
/** An old fridge at (x, gy), s 1 = 70 x 130: rounded body, freezer door, handle, a coil grid at the back. narr fridge */
export function fridge(x, gy, s = 1, o = {}) {
  const c = mixc(T('elev-peak', 96), LAND.concrete, 72), metal = mixc(LAND.concrete, LAND.stone, 60);
  let q = shadow(x, gy, 80 * s);
  let coil = ''; for (let i = 0; i < 7; i++) coil += `M${f(x + 30 * s)} ${f(gy - (16 + i * 14) * s)}h${f(9 * s)}v${f(7 * s)}h${f(-9 * s)}`;
  q += strokeP(coil, shade(metal, 70), 2.2) + strokeP(`M${f(x + 39 * s)} ${f(gy - 112 * s)}V${f(gy - 10 * s)}`, shade(metal, 70), 2);
  q += rect(x - 35 * s, gy - 130 * s, 70 * s, 124 * s, c, { r: 14 * s, w: 2.4 }) + rect(x + 16 * s, gy - 126 * s, 17 * s, 116 * s, shade(c, 84), { r: 8 * s, rim: false });
  q += strokeP(`M${f(x - 33 * s)} ${f(gy - 88 * s)}H${f(x + 33 * s)}`, shade(c, 60), 2) + strokeP(`M${f(x - 26 * s)} ${f(gy - 120 * s)}V${f(gy - 96 * s)}M${f(x - 26 * s)} ${f(gy - 80 * s)}V${f(gy - 20 * s)}`, glossOf(c, 70), 3 * s, { op: 0.9 });
  q += rect(x + 18 * s, gy - 112 * s, 5 * s, 16 * s, metal, { r: 2, w: 1.4 }) + rect(x + 18 * s, gy - 78 * s, 5 * s, 30 * s, metal, { r: 2, w: 1.4 });
  q += rect(x - 28 * s, gy - 8 * s, 8 * s, 8 * s, T('strata-6'), { r: 1, w: 1 }) + rect(x + 20 * s, gy - 8 * s, 8 * s, 8 * s, T('strata-6'), { r: 1, w: 1 });
  return G(o.narr ?? 'fridge', q);
}
/** A spray can at (x, gy), s 1 = 30 x 76 plus a faint mist to the right. No brand text. narr spray */
export function sprayCan(x, gy, s = 1, o = {}) {
  const c = T('series-5', 88), metal = mixc(LAND.concrete, T('elev-peak'), 70);
  let q = shadow(x, gy, 36 * s) + rect(x - 15 * s, gy - 62 * s, 30 * s, 62 * s, c, { r: 4 * s, w: 2 }) + rect(x + 5 * s, gy - 62 * s, 10 * s, 62 * s, shade(c, 80), { r: 0, rim: false });
  q += strokeP(`M${f(x - 10 * s)} ${f(gy - 56 * s)}V${f(gy - 8 * s)}`, glossOf(c, 55), 3 * s) + rect(x - 15 * s, gy - 40 * s, 30 * s, 14 * s, mixc(c, T('elev-peak'), 60), { r: 0, w: 1.2 });
  q += path(`M${f(x - 15 * s)} ${f(gy - 62 * s)}Q${f(x)} ${f(gy - 74 * s)} ${f(x + 15 * s)} ${f(gy - 62 * s)}Z`, metal, { w: 1.8 }) + rect(x - 4 * s, gy - 78 * s, 8 * s, 8 * s, metal, { r: 2, w: 1.4 }) + rect(x + 3 * s, gy - 76 * s, 4 * s, 3 * s, shade(metal, 60), { r: 1, rim: false });
  let mist = ''; for (let i = 0; i < 16; i++) { const u = hash(i, 301), px = x + (10 + 40 * u) * s, py = gy - 75 * s + (hash(i, 303) - 0.5) * 26 * u * s; mist += `<circle cx="${f(px)}" cy="${f(py)}" r="${f((1.2 + 2 * u) * s)}"/>`; }
  q += `<g style="fill:${mixc(T('ice'), T('elev-peak'), 50)};opacity:0.55">${mist}</g>`;
  return G(o.narr ?? 'spray', q);
}
/** A glass soda bottle at (x, gy), s 1 = 40 x 130, cap off. o.tone 'cold' (blue tint, frost dots) | 'warm' (amber).
 *  o.at gets { neck {x,y,w,h}, liquid {x,y,w,h} } (EmlFlow fizz draws the bubbles). narr soda (or o.narr) */
export function sodaBottle(x, gy, s = 1, o = {}) {
  const cold = (o.tone ?? 'cold') === 'cold', glass = mixc(LAND.glass, T('ice'), 50);
  const liq = cold ? mixc(T('sea-shallow'), T('ice'), 60) : mixc(T('gold'), T('strata-3'), 64);
  const bw = 20 * s, top = gy - 130 * s, nw = 7 * s, sh = gy - 82 * s, ly = gy - 70 * s;
  const body = `M${f(x - nw)} ${f(top)}L${f(x - nw)} ${f(top + 26 * s)}Q${f(x - bw)} ${f(sh - 8 * s)} ${f(x - bw)} ${f(sh + 10 * s)}L${f(x - bw)} ${f(gy - 6 * s)}Q${f(x - bw)} ${f(gy)} ${f(x - bw + 6 * s)} ${f(gy)}L${f(x + bw - 6 * s)} ${f(gy)}Q${f(x + bw)} ${f(gy)} ${f(x + bw)} ${f(gy - 6 * s)}L${f(x + bw)} ${f(sh + 10 * s)}Q${f(x + bw)} ${f(sh - 8 * s)} ${f(x + nw)} ${f(top + 26 * s)}L${f(x + nw)} ${f(top)}Z`;
  const cid = `${o.id ?? 'soda'}${Math.round(x)}_${Math.round(gy)}`;
  let q = shadow(x, gy, 50 * s) + `<defs><clipPath id="${cid}"><path d="${body}"/></clipPath></defs>` + path(body, glass, { rim: false, op: 0.45 });
  q += `<g clip-path="url(#${cid})"><rect x="${f(x - bw)}" y="${f(ly)}" width="${f(bw * 2)}" height="${f(gy - ly)}" style="fill:${liq}"/>`
    + `<rect x="${f(x + bw * 0.35)}" y="${f(ly)}" width="${f(bw * 0.65)}" height="${f(gy - ly)}" style="fill:${shade(liq, 80)}"/>`
    + strokeP(`M${f(x - bw)} ${f(ly)}H${f(x + bw)}`, glossOf(liq, 50), 2.4) + '</g>';
  q += path(body, 'none', { rim: shade(glass, 55), w: 2.4 }) + strokeP(`M${f(x - bw + 5 * s)} ${f(sh + 14 * s)}V${f(gy - 10 * s)}M${f(x - nw + 2.5 * s)} ${f(top + 4 * s)}V${f(top + 22 * s)}`, glossOf(glass, 30), 3 * s, { op: 0.9 });
  q += rect(x - nw - 1.5 * s, top - 2 * s, (nw + 1.5 * s) * 2, 6 * s, mixc(glass, T('elev-peak'), 60), { r: 2, w: 1.6 });
  if (cold) { let fr = ''; for (let i = 0; i < 26; i++) { const px = x - bw + 3 * s + hash(i, 311) * (bw * 2 - 6 * s), py = sh + hash(i, 313) * (gy - sh - 6 * s); fr += `<circle cx="${f(px)}" cy="${f(py)}" r="${f((0.9 + 1.3 * hash(i, 317)) * s)}"/>`; } q += `<g style="fill:${T('elev-peak', 98)};opacity:0.85">${fr}</g>`; }
  if (o.at) Object.assign(o.at, { neck: { x: x - nw, y: top, w: nw * 2, h: 26 * s }, liquid: { x: x - bw, y: ly, w: bw * 2, h: gy - ly } });
  return G(o.narr ?? 'soda', q);
}
/** A meal seen from a little above, centred (x, y), s 1 = 200 x 120: a steel plate, two roti, a bowl of dal with lentils and a spoon.
 *  narr meal (plate), roti, dal */
export function meal(x, y, s = 1, o = {}) {
  const steel = mixc(LAND.concrete, T('elev-peak'), 66), roti = mixc(T('gold'), T('strata-1'), 45), dal = mixc(T('gold'), V('flame'), 84);
  let pl = shadow(x, y + 46 * s, 190 * s, { op: 0.25 }) + ell(x, y, 96 * s, 52 * s, steel, { w: 2.4 }) + ell(x, y + 2 * s, 80 * s, 42 * s, shade(steel, 90), { rim: shade(steel, 70), w: 1.6 });
  pl += strokeP(`M${f(x - 86 * s)} ${f(y - 14 * s)}Q${f(x - 60 * s)} ${f(y - 46 * s)} ${f(x)} ${f(y - 49 * s)}`, glossOf(steel, 45), 3 * s, { op: 0.9 });
  let rt = '';
  for (const [dx, dy, a] of [[-38, 6, -8], [-22, -6, 10]]) {
    const cx = x + dx * s, cy = y + dy * s;
    rt += `<g transform="rotate(${a} ${f(cx)} ${f(cy)})">` + ell(cx, cy, 36 * s, 21 * s, roti, { w: 2 }) + ell(cx + 4 * s, cy + 3 * s, 30 * s, 15 * s, shade(roti, 92), { rim: false })
      + strokeP(`M${f(cx - 32 * s)} ${f(cy - 5 * s)}Q${f(cx - 14 * s)} ${f(cy - 20 * s)} ${f(cx + 16 * s)} ${f(cy - 17 * s)}`, glossOf(roti, 50), 2.4 * s, { op: 0.9 });
    let sp = ''; for (let i = 0; i < 9; i++) sp += `<ellipse cx="${f(cx + (hash(i, 401 + dx) - 0.5) * 52 * s)}" cy="${f(cy + (hash(i, 403 + dx) - 0.5) * 26 * s)}" rx="${f((1.6 + 2 * hash(i, 405)) * s)}" ry="${f((1 + 1.2 * hash(i, 407)) * s)}"/>`;
    rt += `<g style="fill:${shade(roti, 62)};opacity:0.85">${sp}</g></g>`;
  }
  const bx = x + 46 * s, by = y - 2 * s;
  let dl = path(`M${f(bx - 30 * s)} ${f(by)}Q${f(bx - 28 * s)} ${f(by + 24 * s)} ${f(bx)} ${f(by + 26 * s)}Q${f(bx + 28 * s)} ${f(by + 24 * s)} ${f(bx + 30 * s)} ${f(by)}Z`, steel, { w: 2 })
    + path(`M${f(bx + 8 * s)} ${f(by + 25 * s)}Q${f(bx + 28 * s)} ${f(by + 22 * s)} ${f(bx + 30 * s)} ${f(by)}L${f(bx + 10 * s)} ${f(by)}Z`, shade(steel, 78), { rim: false })
    + ell(bx, by, 30 * s, 13 * s, shade(steel, 86), { w: 2 }) + ell(bx, by + 1.5 * s, 25 * s, 10 * s, dal, { rim: shade(dal, 70), w: 1.4 })
    + ell(bx - 9 * s, by - 2 * s, 9 * s, 3 * s, glossOf(dal, 50), { rim: false, op: 0.8 });
  let le = ''; for (let i = 0; i < 12; i++) le += `<circle cx="${f(bx + (hash(i, 411) - 0.5) * 38 * s)}" cy="${f(by + 1 + (hash(i, 413) - 0.5) * 14 * s)}" r="${f(1.6 * s)}"/>`;
  dl += `<g style="fill:${shade(dal, 72)}">${le}</g>`;
  dl += strokeP(`M${f(bx + 6 * s)} ${f(by + 2 * s)}L${f(bx + 40 * s)} ${f(by - 26 * s)}`, shade(steel, 60), 5 * s) + strokeP(`M${f(bx + 6 * s)} ${f(by + 2 * s)}L${f(bx + 40 * s)} ${f(by - 26 * s)}`, steel, 3 * s) + ell(bx + 4 * s, by + 3 * s, 6 * s, 3.5 * s, steel, { w: 1.4 });
  return G(o.narr ?? 'meal', pl) + G('roti', rt) + G('dal', dl);
}
/** An old iron plough lying on grass at (x, gy), s 1 = 160 x 50, with red-brown rust patches. narr rust */
export function rustPlough(x, gy, s = 1, o = {}) {
  const iron = mixc(T('strata-6'), LAND.stone, 40), rust = mixc(V('flame'), T('strata-3'), 45);
  let q = shadow(x, gy, 170 * s, { op: 0.3 });
  const beam = `M${f(x - 78 * s)} ${f(gy - 20 * s)}L${f(x + 40 * s)} ${f(gy - 10 * s)}`;
  const hnd = `M${f(x - 40 * s)} ${f(gy - 17 * s)}L${f(x - 64 * s)} ${f(gy - 50 * s)}M${f(x - 28 * s)} ${f(gy - 16 * s)}L${f(x - 46 * s)} ${f(gy - 52 * s)}`;
  q += strokeP(hnd, shade(iron, 66), 9 * s) + strokeP(hnd, iron, 6 * s) + strokeP(`M${f(x - 68 * s)} ${f(gy - 50 * s)}L${f(x - 42 * s)} ${f(gy - 52 * s)}`, shade(iron, 66), 6 * s);
  q += strokeP(beam, shade(iron, 66), 15 * s) + strokeP(beam, iron, 11 * s) + strokeP(`M${f(x - 74 * s)} ${f(gy - 23 * s)}L${f(x + 36 * s)} ${f(gy - 13.5 * s)}`, glossOf(iron, 55), 2.6 * s);
  q += strokeP(`M${f(x - 6 * s)} ${f(gy - 14 * s)}L${f(x + 4 * s)} ${f(gy + 2)}`, iron, 6 * s);
  q += path(`M${f(x + 24 * s)} ${f(gy - 18 * s)}Q${f(x + 62 * s)} ${f(gy - 40 * s)} ${f(x + 88 * s)} ${f(gy - 4 * s)}L${f(x + 72 * s)} ${f(gy + 1)}Q${f(x + 52 * s)} ${f(gy - 8 * s)} ${f(x + 28 * s)} ${f(gy - 2 * s)}Z`, iron, { w: 2.4 })
    + path(`M${f(x + 50 * s)} ${f(gy - 26 * s)}Q${f(x + 74 * s)} ${f(gy - 22 * s)} ${f(x + 88 * s)} ${f(gy - 4 * s)}L${f(x + 72 * s)} ${f(gy + 1)}Q${f(x + 62 * s)} ${f(gy - 8 * s)} ${f(x + 50 * s)} ${f(gy - 8 * s)}Z`, shade(iron, 78), { rim: false })
    + strokeP(`M${f(x + 36 * s)} ${f(gy - 13 * s)}Q${f(x + 58 * s)} ${f(gy - 26 * s)} ${f(x + 76 * s)} ${f(gy - 8 * s)}`, glossOf(iron, 55), 2 * s);
  let rs = ''; for (const [u, v, r] of [[-60, -19, 6], [-20, -15, 5], [10, -12, 7], [55, -14, 9], [70, -6, 6], [-52, -36, 4], [-40, -38, 4]]) rs += ell(x + u * s, gy + v * s, r * s, r * 0.55 * s, rust, { rim: false, op: 0.9 }) + circ(x + (u + 2) * s, gy + (v - 1) * s, 1.4 * s, shade(rust, 60), { rim: false });
  q += rs + grassClump(x - 70 * s, gy + 2, 20 * s) + grassClump(x + 10 * s, gy + 2, 16 * s) + grassClump(x + 84 * s, gy + 2, 18 * s);
  return G(o.narr ?? 'rust', q);
}

// ---- wave 4 (L08 / L09): cross-section land, fossils, fire, nodule lens, decomposers, fields, well ---
const COAL = shade(V('strata-6'), 62);
const OIL = mixc(T('strata-6', 96), V('gold'), 66);
const GAS = mixc(T('ice'), T('elev-peak', 96), 55);
/** Coal lumps clustered round (cx, cy), r the cluster radius. */
function coalLumps(cx, cy, r, n, seed) {
  let q = '';
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, d = i ? r * (0.35 + 0.45 * hash(i, seed)) : 0, px = cx + Math.cos(a) * d * 1.4, py = cy + Math.sin(a) * d * 0.55, rr = r * (0.5 - 0.12 * hash(i, seed + 1));
    const pts = []; for (let k = 0; k < 6; k++) { const b = k / 6 * Math.PI * 2 + hash(k + i, seed + 2) * 0.5; pts.push([px + Math.cos(b) * rr * (0.8 + 0.3 * hash(k, i + seed)), py + Math.sin(b) * rr * 0.78]); }
    q += path(line(pts, true), COAL, { rim: mixc(COAL, T('elev-peak'), 70), w: Math.max(1.2, r * 0.05) });
    q += path(line([pts[3], pts[4], [px, py]], true), glossOf(COAL, 62), { rim: false, op: 0.9 });
    q += strokeP(`M${f(pts[3][0])} ${f(pts[3][1])}L${f(pts[4][0])} ${f(pts[4][1])}`, mixc(T('elev-peak'), COAL, 70), Math.max(1.2, r * 0.06));
  }
  return q;
}
/** A coal icon (lumps with lit facets and a shine), centred at (x, y); s 1 = 60 px. narr coal */
export function coal(x, y, s = 1, o = {}) {
  return G(o.narr ?? 'coal', shadow(x, y + 18 * s, 54 * s, { op: 0.3 }) + coalLumps(x, y, 34 * s, 5, 3)
    + ell(x - 9 * s, y - 9 * s, 5 * s, 2.4 * s, mixc(T('elev-peak'), V('ice'), 80), { rim: false, op: 0.9 }));
}
/** An oil drop icon (dark amber, glint), centred at (x, y); s 1 = 60 px tall. narr oil */
export function oilDrop(x, y, s = 1, o = {}) {
  const d = `M${f(x)} ${f(y - 30 * s)}C${f(x + 6 * s)} ${f(y - 16 * s)} ${f(x + 21 * s)} ${f(y - 2 * s)} ${f(x + 21 * s)} ${f(y + 10 * s)}A${f(21 * s)} ${f(20 * s)} 0 0 1 ${f(x - 21 * s)} ${f(y + 10 * s)}C${f(x - 21 * s)} ${f(y - 2 * s)} ${f(x - 6 * s)} ${f(y - 16 * s)} ${f(x)} ${f(y - 30 * s)}Z`;
  return G(o.narr ?? 'oil', path(d, OIL, { rim: shade(OIL, 50), w: 2.5 })
    + path(`M${f(x + 6 * s)} ${f(y + 26 * s)}A${f(19 * s)} ${f(18 * s)} 0 0 0 ${f(x + 19 * s)} ${f(y + 8 * s)}C${f(x + 12 * s)} ${f(y + 20 * s)} ${f(x)} ${f(y + 26 * s)} ${f(x + 6 * s)} ${f(y + 26 * s)}Z`, shade(OIL, 70), { rim: false })
    + ell(x - 9 * s, y + 4 * s, 4 * s, 8 * s, mixc(T('gold'), T('elev-peak'), 50), { rim: false, op: 0.85 })
    + circ(x - 8 * s, y - 7 * s, 2 * s, T('elev-peak', 96), { rim: false }));
}

/**
 * section(o) -> { svg, ...anchors }: ONE cross-section land for Figs 13.12 + 13.13. o.y = the plain's
 * surface; the peak rises 0.5 h * mountain above it; everything else is drawn down to y + h.
 */
export function section(o = {}) {
  const x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? 680, h = o.h ?? 360, id = o.id ?? 'sec', sd = o.seed ?? 1;
  const side = o.sea === undefined ? 'left' : o.sea, hasSea = !!side, narrow = w < 440;
  const seaW = hasSea ? (o.seaW ?? (narrow ? 0.24 : 0.28)) : 0, mtn = o.mountain ?? 0.8, gwL = Math.max(0, Math.min(1, o.groundwater ?? 0));
  const fl0 = o.strataH != null ? 1 : 0, D = h * Math.max(0.1, Math.min(1, o.strataH ?? 1)), seaY = y + Math.min(h * 0.07, D * 0.22), shoreX = x + w * seaW, bedY = y + D * 0.5, N = 56;
  const slp = (X) => (o.slope ?? 0) * h * 0.3 * Math.max(0, X - x) / w;
  const ground = (X) => {
    const wv = Math.sin((X - x) / w * 9 + sd) * 1.6;
    if (!hasSea || X >= shoreX + w * 0.05) return y + wv + slp(X);
    if (X >= shoreX) { const u = (X - shoreX) / (w * 0.05); return seaY + (y - seaY) * (0.5 - 0.5 * Math.cos(u * Math.PI)) + wv * u; }
    const t = Math.min(1, (shoreX - X) / Math.max(1, shoreX - x) * 1.5); return seaY + (bedY - seaY) * Math.sin(t * Math.PI / 2) + Math.sin(X * 0.09) * 1.5;
  };
  const wv = (X, k) => Math.sin((X - x) / w * (5 + k) + sd * k) * D * 0.012;
  const t1 = (X) => ground(X) + Math.max(7 * fl0, D * 0.075);
  const t2 = (X) => Math.max(t1(X) + Math.max(5 * fl0, D * 0.04), y + D * 0.3 + wv(X, 1));
  const t3 = (X) => Math.max(t2(X) + Math.max(6 * fl0, D * 0.05), y + D * 0.62 + wv(X, 2));
  const gwY = (X) => t3(X) - (t3(X) - t2(X)) * gwL;
  const xs = Array.from({ length: N + 1 }, (_, i) => x + w * i / N), bot = y + D;
  const band = (top, under) => line([...xs.map((X) => [X, top(X)]), ...(under ? xs.slice().reverse().map((X) => [X, under(X)]) : [[x + w, bot], [x, bot]])], true);
  const edge = (fn, dy = 0) => smooth(xs.filter((_, i) => i % 2 === 0).map((X) => [X, fn(X) + dy]));
  const top = mixc(LAND.soil, LAND.dark, 62), sub = mixc(LAND.soil, LAND.clay, 55), grav = mixc(LAND.sand, LAND.clay, 70), rock = mixc(LAND.stone, LAND.dark, 55);
  const grain = (fa, fb, n, col, seed) => { let d = ''; for (let i = 0; i < n; i++) { const X = x + hash(i, seed) * w, u = 0.15 + 0.7 * hash(i, seed + 1), Y = fa(X) + (fb(X) - fa(X)) * u, r = 1 + hash(i, seed + 2) * 1.6; d += `M${f(X - r)} ${f(Y)}a${f(r)} ${f(r * 0.8)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r * 0.8)} 0 1 0 ${f(-r * 2)} 0`; } return `<path d="${d}" style="fill:${col};opacity:0.7"/>`; };
  // bedrock: dark rock with cobbles and cracks
  let br = `<defs><clipPath id="${id}br"><path d="${band(t3)}"/></clipPath></defs>` + path(band(t3), rock, { rim: false }) + `<g clip-path="url(#${id}br)">`;
  const rowH = Math.max(fl0 ? 10 : 14, Math.min(h * 0.05, D * 0.16));
  for (let r = 0, Y = y + D * 0.6; Y < bot + rowH; r++, Y += rowH) for (let i = 0, X = x - (r % 2) * rowH; X < x + w + rowH; i++, X += rowH * 1.7) {
    const cx = X + hash(i, r + 3) * 6, cy = Y + hash(i, r + 5) * 4, rx = rowH * (0.72 + 0.2 * hash(i + r, 7)), c = hash(i, r) > 0.5 ? shade(rock, 86) : mixc(rock, LAND.stone, 60);
    br += ell(cx, cy, rx, rx * 0.58, c, { rim: shade(rock, 50), w: 1.6 }) + ell(cx - rx * 0.3, cy - rx * 0.24, rx * 0.4, rx * 0.16, glossOf(c, 56), { rim: false, op: 0.7 });
  }
  br += '</g>' + strokeP(edge(t3), shade(rock, 45), 3) + strokeP(edge(t3, 3), glossOf(grav, 60), 1.6, { op: 0.6 });
  // soil layers
  let soil = path(band(t2, t3), grav, { rim: false }) + grain(t2, t3, Math.round(w / 6), shade(grav, 70), 11) + grain(t2, t3, Math.round(w / 10), glossOf(grav, 50), 13);
  soil += path(band(t1, t2), sub, { rim: false }) + grain(t1, t2, Math.round(w / 7), shade(sub, 68), 17) + strokeP(edge(t2), shade(sub, 55), 2.4) + strokeP(edge(t2, 2.5), glossOf(grav, 60), 1.4, { op: 0.6 });
  soil += path(band(ground, t1), top, { rim: false }) + grain(ground, t1, Math.round(w / 8), shade(top, 62), 19) + strokeP(edge(t1), shade(top, 55), 2.2) + strokeP(edge(t1, 2.5), glossOf(sub, 55), 1.4, { op: 0.5 });
  soil += strokeP(edge(ground), glossOf(top, 55), 2.5);
  // ground water: a blue layer in the lower soil, lit top line, pore drops
  let gw = '';
  if (gwL > 0.01) {
    const wc = mixc(LAND.water, LAND.deep, 70);
    gw = path(band(gwY, t3), wc, { rim: false, op: 0.88 });
    let dp = ''; for (let i = 0; i < Math.round(w / 9); i++) { const X = x + hash(i, 23) * w, Y = gwY(X) + (t3(X) - gwY(X)) * (0.2 + 0.6 * hash(i, 29)); dp += `M${f(X)} ${f(Y)}h5`; }
    gw += strokeP(dp, glossOf(wc, 45), 2, { op: 0.75 }) + strokeP(edge(gwY), glossOf(wc, 30), 3) + strokeP(edge(gwY, 3), shade(wc, 70), 1.4, { op: 0.6 });
  }
  // the sea: cut-away water body over the seabed
  let sea = '', bed = '';
  if (hasSea) {
    const sx = xs.filter((X) => ground(X) > seaY + 1), x1 = Math.min(shoreX + w * 0.02, (sx[sx.length - 1] ?? shoreX) + w / N * 0.6);
    const pts = [[x, seaY], [x1, seaY], ...sx.slice().reverse().map((X) => [X, ground(X)])];
    sea = `<defs><linearGradient id="${id}sw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${LAND.water}"/><stop offset="1" style="stop-color:${LAND.deep}"/></linearGradient></defs>`
      + `<path d="${line(pts, true)}" style="fill:url(#${id}sw)"/>`;
    let wave = `M${f(x)} ${f(seaY)}`; for (let X = x; X < x1; X += 16) wave += `q4 -4 8 0t8 0`;
    let cur = ''; for (let i = 0; i < 5; i++) { const X = x + w * seaW * (0.1 + 0.18 * i), Y = seaY + (bedY - seaY) * (0.25 + 0.12 * (i % 3)); if (ground(X) > Y + 8) cur += `M${f(X)} ${f(Y)}q8 -3 16 0`; }
    sea += strokeP(cur, glossOf(LAND.water, 40), 1.8, { op: 0.45 }) + strokeP(wave, glossOf(LAND.water, 30), 3) + strokeP(`M${f(x)} ${f(seaY + 4)}H${f(x1)}`, shade(LAND.water, 80), 1.4, { op: 0.5 });
    if (o.seabed !== false) {
      const bx = xs.filter((X) => X < shoreX + w * 0.04), sand = LAND.sand;
      bed = path(line([...bx.map((X) => [X, ground(X) - 1]), ...bx.slice().reverse().map((X) => [X, ground(X) + D * 0.045])], true), sand, { rim: false }) + strokeP(smooth(bx.map((X) => [X, ground(X)])), glossOf(sand, 55), 2.2);
      for (let i = 0; i < (narrow ? 3 : 5); i++) {
        const X = x + (shoreX - x) * (0.12 + 0.18 * i), Y = ground(X), sc = i % 2 ? mixc(V('danger'), T('elev-peak'), 40) : mixc(T('gold'), T('elev-peak'), 45), r = 5;
        bed += path(`M${f(X - r)} ${f(Y)}A${f(r)} ${f(r)} 0 0 1 ${f(X + r)} ${f(Y)}Z`, sc, { w: 1.4 }) + strokeP(`M${f(X)} ${f(Y)}l-3 -4M${f(X)} ${f(Y)}v-5M${f(X)} ${f(Y)}l3 -4`, shade(sc, 60), 1);
        const wx = X + 9, wh = 14 + 8 * hash(i, 31); if (ground(wx) - wh > seaY + 6) bed += strokeP(`M${f(wx)} ${f(ground(wx))}q-4 ${f(-wh / 3)} 0 ${f(-wh / 1.6)}t0 ${f(-wh / 2.6)}`, T('chloro', 80), 2.6);
      }
    }
  }
  // the land on top: grass, lake, mountain, trees
  const tipX = x + w * (narrow ? 0.76 : 0.79), tip = [tipX, y - h * 0.5 * mtn], xl = x + w * (narrow ? 0.5 : 0.56), xr = x + w * 1.04;
  let lake = '', lk = null;
  // a lake dug into the plain at (lx, gy): dark bank, water lens with a lit line, reeds, two cat-tails
  const drawLake = (lx, rx, ry, y) => {
    const wc = LAND.water;
    let lake = path(`M${f(lx - rx - 6)} ${f(y)}Q${f(lx)} ${f(y + ry * 2.6)} ${f(lx + rx + 6)} ${f(y)}Z`, mixc(top, LAND.dark, 70), { rim: false })
      + path(`M${f(lx - rx)} ${f(y + 1)}Q${f(lx)} ${f(y + ry * 2.2)} ${f(lx + rx)} ${f(y + 1)}Z`, wc, { rim: shade(wc, 60), w: 2 })
      + path(`M${f(lx - rx * 0.62)} ${f(y + ry * 0.55)}Q${f(lx)} ${f(y + ry * 2)} ${f(lx + rx * 0.62)} ${f(y + ry * 0.55)}Z`, mixc(wc, LAND.deep, 55), { rim: false, op: 0.8 })
      + strokeP(`M${f(lx - rx + 4)} ${f(y + 3)}H${f(lx + rx - 4)}`, glossOf(wc, 30), 2.4);
    let rd = ''; for (const [X, k] of [[lx - rx - 3, 1], [lx - rx + 2, 0.8], [lx + rx - 1, 0.9], [lx + rx + 4, 1.1]]) rd += `M${f(X)} ${f(y + 2)}q1 -8 ${f(-2 * k)} ${f(-15 * k)}M${f(X + 1)} ${f(y + 2)}q2 -6 ${f(4 * k)} ${f(-11 * k)}`;
    lake += strokeP(rd, shade(LAND.grass, 60), 3.2) + strokeP(rd, LAND.grass, 1.8);
    for (const X of [lx - rx - 1, lx + rx + 2]) lake += ell(X, y - 15, 1.8, 4, LAND.bark, { w: 1 });
    return lake;
  };
  const lakeRy = Math.max(10, Math.min(h * 0.05, D * 0.14));
  if (o.lake) {
    const lo = typeof o.lake === 'object' ? o.lake : {}, lx = x + w * (lo.u ?? (narrow ? 0.36 : 0.43)), rx = w * (lo.rx ?? (narrow ? 0.08 : 0.085)), ry = lakeRy * (lo.depth ?? 1);
    lk = { x: lx, y: y + ry * 0.5, rx, ry };
    lake = drawLake(lx, rx, ry, y);
  }
  const P = mtn > 0.02 ? peak(`${id}pk`, tip, xl, xr, y + 6, o.snow ?? (mtn >= 1 ? 0.6 : 0.5), sd + 4, { blue: true }) : null;
  const gx0 = hasSea ? shoreX + w * 0.05 : x, gx1 = P ? xl + 8 : x + w;
  let grass = o.grass === false ? '' : blades(gx0, gx1, (X) => ground(X) + 1, Math.round((gx1 - gx0) / 7), 7, LAND.grass, sd + 9);
  const spots = [], tufts = typeof o.trees === 'number';
  if (tufts) for (let i = 0; i < Math.round(o.trees * 3); i++) { const X = gx0 + (gx1 - gx0) * (0.12 + 0.76 * (i + 0.5 * hash(i, sd)) / Math.max(1, Math.round(o.trees * 3))); grass += grassClumpRaw(X, ground(X) + 2, Math.min(26, h * 0.08), {}); }
  if (!tufts && o.trees !== false) {
    spots.push({ x: hasSea ? shoreX + w * (narrow ? 0.09 : 0.08) : x + w * 0.1, y, kind: 'broadleaf' });
    if (!narrow) spots.push({ x: lk ? (lk.x + lk.rx + xl) / 2 + 4 : x + w * 0.46, y, kind: 'broadleaf' });
    if (P) { const u = 0.2; spots.push({ x: xl + (tip[0] - xl) * u + 6, y: y + 6 + (tip[1] - y) * u * 0.9, kind: 'conifer' }); }
  }
  const th = h * (narrow ? 0.24 : 0.22);
  const trees = spots.map((t, i) => treeRaw(t.x, t.y + 2, th * (t.kind === 'conifer' ? 0.8 : 1), { kind: t.kind, seed: sd + i })).join('');
  // fossil fuels: a coal seam, an oil pocket under a cap-rock dome, a gas pocket above the oil
  let fos = '', fz = null;
  if (o.fossil) {
    // coal: a seam of packed lumps (lit facets, rims, shine) on a thin dark bed, never a flat bar
    const cx0 = x + w * (narrow ? 0.3 : 0.34), cx1 = x + w * (narrow ? 0.62 : 0.6), cy = (X) => (t2(X) + t3(X)) / 2, ch = Math.max(18, Math.min(h * 0.085, (t3(cx0) - t2(cx0)) * 0.9));
    const cxs = xs.filter((X) => X >= cx0 && X <= cx1);
    let cs = strokeP(smooth(cxs.map((X) => [X, cy(X) + ch * 0.32])), shade(COAL, 80), Math.max(3, ch * 0.22), { op: 0.75 });
    const step = ch * 0.78, nl = Math.max(3, Math.round((cx1 - cx0) / step));
    for (let i = 0; i < nl; i++) { const X = cx0 + step * 0.5 + i * (cx1 - cx0 - step) / Math.max(1, nl - 1); cs += coalLumps(X, cy(X) + (hash(i, 41) - 0.5) * ch * 0.18, ch * (0.5 + 0.12 * hash(i, 43)), 3, i + 5); }
    // oil and gas: a cap-rock arch in the bedrock; under it porous rock holding TWO pockets,
    // a pale gas dome at the top and a dark amber oil pool below it
    const dx = x + w * (narrow ? 0.72 : 0.75), dw = w * (narrow ? 0.22 : 0.17), dt = fl0 ? Math.min(t3(dx) + 4, bot - Math.max(64, D * 0.62)) : t3(dx) + 4, dh = bot - dt - 4, base = dt + dh * 0.96;
    const cap = mixc(LAND.stone, T('elev-peak'), 62), ct = dh * 0.16, ctl = dt + ct - dh * 0.62, yin = (base + ctl) / 2, R = base - yin;
    const outer = `M${f(dx - dw * 1.2)} ${f(base)}Q${f(dx)} ${f(dt - dh * 0.7)} ${f(dx + dw * 1.2)} ${f(base)}Z`;
    const innerD = `M${f(dx - dw * 0.92)} ${f(base)}Q${f(dx)} ${f(ctl)} ${f(dx + dw * 0.92)} ${f(base)}Z`;
    const res = mixc(LAND.sand, LAND.stone, 60);
    let dome = path(outer, cap, { rim: shade(cap, 55), w: 2.4 }) + strokeP(`M${f(dx - dw * 1.05)} ${f(base - dh * 0.12)}Q${f(dx)} ${f(dt - dh * 0.45)} ${f(dx + dw * 1.05)} ${f(base - dh * 0.12)}`, glossOf(cap, 55), 2, { op: 0.7 });
    dome += `<defs><clipPath id="${id}dm"><path d="${innerD}"/></clipPath></defs>` + path(innerD, res, { rim: false });
    let pores = ''; for (let i = 0; i < 18; i++) { const px = dx + (hash(i, 51) - 0.5) * dw * 1.7, py = yin + R * (0.08 + 0.88 * hash(i, 53)); pores += `M${f(px - 1.6)} ${f(py)}a1.6 1.2 0 1 0 3.2 0a1.6 1.2 0 1 0 -3.2 0`; }
    dome += `<g clip-path="url(#${id}dm)"><path d="${pores}" style="fill:${shade(res, 70)};opacity:0.7"/></g>`;
    const gw = dw * 0.46, gh = R * 0.3, gb = yin + gh * 1.12 + 2;
    const gasD = `M${f(dx - gw)} ${f(gb)}Q${f(dx)} ${f(gb - gh * 2)} ${f(dx + gw)} ${f(gb)}Q${f(dx)} ${f(gb + gh * 0.4)} ${f(dx - gw)} ${f(gb)}Z`;
    let bub = ''; for (let i = 0; i < 4; i++) bub += circ(dx - gw * 0.5 + i * gw * 0.34, gb - gh * (0.25 + 0.3 * (i % 2)), Math.max(1.8, dw * 0.04), T('elev-peak', 96), { rim: shade(GAS, 60), w: 1 });
    const gas = `<g clip-path="url(#${id}dm)">` + path(gasD, GAS, { rim: shade(GAS, 58), w: 2 }) + strokeP(`M${f(dx - gw * 0.55)} ${f(gb - gh * 0.62)}Q${f(dx - gw * 0.1)} ${f(gb - gh * 0.98)} ${f(dx + gw * 0.25)} ${f(gb - gh * 0.9)}`, T('elev-peak', 96), 2, { op: 0.8 }) + bub + '</g>';
    const ot = gb + R * 0.12, ob = Math.min(base - 3, ot + R * 0.34), ow = dw * 0.5, oww = dw * 0.66;
    const oilD = `M${f(dx - ow)} ${f(ot)}L${f(dx + ow)} ${f(ot)}C${f(dx + oww)} ${f(ot + (ob - ot) * 0.5)} ${f(dx + oww * 0.6)} ${f(ob)} ${f(dx)} ${f(ob)}C${f(dx - oww * 0.6)} ${f(ob)} ${f(dx - oww)} ${f(ot + (ob - ot) * 0.5)} ${f(dx - ow)} ${f(ot)}Z`;
    const oil = `<g clip-path="url(#${id}dm)">` + path(oilD, OIL, { rim: shade(OIL, 50), w: 2 }) + strokeP(`M${f(dx - ow + 2)} ${f(ot + 1.5)}H${f(dx + ow - 2)}`, mixc(T('gold'), T('elev-peak'), 50), 2.2)
      + ell(dx - ow * 0.35, ot + (ob - ot) * 0.5, ow * 0.2, (ob - ot) * 0.16, mixc(T('gold'), T('elev-peak'), 50), { rim: false, op: 0.7 }) + '</g>' + path(innerD, 'none', { rim: shade(cap, 50), w: 2 });
    fz = { coal: { x: cx0, y: cy((cx0 + cx1) / 2) - ch / 2, w: cx1 - cx0, h: ch }, oil: { x: dx - oww, y: ot, w: oww * 2, h: ob - ot }, gas: { x: dx - gw, y: gb - gh, w: gw * 2, h: gh * 1.3 }, dome: { x: dx, y: dt } };
    fos = G('coal', cs) + G('oil', dome + oil) + G('gas', gas);
  }
  let svg = G('bedrock', br) + G('soil', soil) + (gw ? G('groundwater', gw) : '') + (fos ? G('fossil', fos) : '') + (sea ? G('sea', sea) : '') + (bed ? G('seabed', bed) : '')
    + G('grass', grass) + (lake ? G('lake', lake) : '') + (P ? G('mountain', P.rock) + G('snow', P.snow) : '') + (trees ? G('trees', trees) : '');
  const flip = side === 'right', mx = (X) => (flip ? 2 * x + w - X : X), mp = (p) => [mx(p[0]), p[1]], mb = (b) => b && (flip ? { ...b, x: 2 * x + w - b.x - (b.w ?? 0) } : b);
  if (flip) svg = `<g transform="translate(${f(2 * x + w)} 0) scale(-1 1)">${svg}</g>`;
  const runLine = (!hasSea && !P) ? [0.04, 0.27, 0.5, 0.73, 0.96].map((u) => [x + w * u, ground(x + w * u) - 2]).map(mp) : [P ? [tip[0] - (tip[0] - xl) * 0.3, tip[1] + (y - tip[1]) * 0.36] : [x + w * 0.9, y], P ? [tip[0] - (tip[0] - xl) * 0.62, tip[1] + (y - tip[1]) * 0.66] : [x + w * 0.75, y],
    [xl + w * 0.02, y - 2], [hasSea ? shoreX + w * 0.1 : x + w * 0.3, y - 2], [hasSea ? shoreX - w * 0.015 : x + w * 0.1, hasSea ? seaY + 3 : y]].map(mp);
  const mid = hasSea ? (shoreX + xl) / 2 : x + w / 2;
  return {
    svg: `<g class="ec-land">${svg}</g>`,
    seaSurface: hasSea ? { x0: Math.min(mx(x), mx(shoreX)), x1: Math.max(mx(x), mx(shoreX)), y: seaY } : null, bottomY: bot,
    landLine: [...(P ? [tip, [xl, y]] : []), [hasSea ? shoreX + w * 0.05 : x, y], ...(hasSea ? [[shoreX, seaY]] : [])].map(mp),
    peak: P ? { x: mx(tip[0]), y: tip[1] } : null, lake: lk && { ...lk, x: mx(lk.x) }, runLine,
    lakeAt: (cx, rx = w * 0.085, ry = lakeRy) => { const gy = ground(mx(cx)); return { svg: G('lake', drawLake(cx, rx, ry, gy)), x: cx, y: gy + ry * 0.5, rx, ry }; },
    treeSpots: spots.map((t) => ({ x: mx(t.x), y: t.y })), soilTop: y, groundY: gwY(mid), groundYAt: (X) => gwY(mx(X)),
    strataBox: mb({ x: hasSea ? shoreX : x, y, w: hasSea ? x + w - shoreX : w, h: D }), seabed: hasSea ? mb({ x, y: seaY, w: shoreX - x, h: bedY - seaY + D * 0.05 }) : null,
    seepX: [0.12, 0.28, 0.44, 0.6, 0.76, 0.9].map((u) => mx(hasSea ? shoreX + (x + w - shoreX) * u : x + w * u)), groundAt: (X) => ground(mx(X)),
    fossil: fz && { coal: mb(fz.coal), oil: mb(fz.oil), gas: mb(fz.gas) }, bedrockY: t3(mid),
  };
}

/** A burning log pile or bush (x, gy ground centre, s 1 = 110 px wide). o.phase 0..1 flickers; o.at.top = smoke start. narr fire */
export function fire(x, gy, s = 1, o = {}) {
  const ph = (o.phase ?? 0) * Math.PI * 2, kind = o.kind ?? 'log', red = mixc(V('danger'), V('flame'), 55), org = V('flame'), yel = mixc(V('gold'), V('set-sun'), 70);
  let q = `<ellipse cx="${f(x)}" cy="${f(gy)}" rx="${f(78 * s)}" ry="${f(14 * s)}" style="fill:${org};opacity:0.22"/><ellipse cx="${f(x)}" cy="${f(gy)}" rx="${f(48 * s)}" ry="${f(8 * s)}" style="fill:${yel};opacity:0.28"/>`;
  if (kind === 'bush') {
    const bc = mixc(LAND.dryGrass, LAND.bark, 55);
    for (const [u, v, r] of [[-0.32, 0.3, 0.26], [0.3, 0.28, 0.26], [0, 0.42, 0.3], [-0.12, 0.2, 0.22], [0.16, 0.18, 0.22]]) q += circ(x + u * 100 * s, gy - v * 100 * s, r * 100 * s, bc, { w: 2.2 });
    q += strokeP(`M${f(x - 30 * s)} ${f(gy - 50 * s)}l-8 -14M${f(x + 26 * s)} ${f(gy - 52 * s)}l10 -12M${f(x)} ${f(gy - 70 * s)}v-10`, shade(LAND.bark, 60), 3 * s);
  } else {
    const lg = LAND.bark;
    for (const [a, dx] of [[-14, -6], [14, 6], [0, 0]]) {
      const L = 96 * s, c = Math.cos(a / 57.3), sn = Math.sin(a / 57.3), cy = gy - 10 * s - (a ? 2 : 10) * s;
      q += `<g transform="rotate(${a} ${f(x + dx * s)} ${f(cy)})">` + rect(x + dx * s - L / 2, cy - 8 * s, L, 16 * s, lg, { r: 7 * s, w: 2.2 }) + rect(x + dx * s - L / 2 + 6, cy - 6 * s, L - 12, 4 * s, glossOf(lg, 65), { rim: false, op: 0.7 })
        + ell(x + dx * s + L / 2 - 2, cy, 5 * s, 8 * s, mixc(T('strata-1'), lg, 55), { w: 1.6 }) + `</g>`;
      void c; void sn;
    }
  }
  const top = kind === 'bush' ? gy - 60 * s : gy - 22 * s;
  let co = ''; for (let i = 0; i < 6; i++) co += ell(x - 34 * s + i * 13.5 * s, gy - 4 * s - (i % 2) * 3 * s, 7 * s, 4 * s, i % 2 ? org : red, { rim: shade(red, 55), w: 1.2 });
  q += co + ell(x - 6 * s, gy - 6 * s, 9 * s, 3 * s, yel, { rim: false, op: 0.8 });
  const tongue = (cx, hgt, wd, k, col, rim) => {
    const sw = Math.sin(ph + k) * wd * 0.35, tx = cx + sw, ty = top - hgt * (0.92 + 0.08 * Math.sin(ph * 2 + k));
    return path(`M${f(cx - wd)} ${f(top + 4 * s)}C${f(cx - wd * 1.1)} ${f(top - hgt * 0.4)} ${f(tx - wd * 0.3)} ${f(top - hgt * 0.6)} ${f(tx)} ${f(ty)}C${f(tx + wd * 0.25)} ${f(top - hgt * 0.55)} ${f(cx + wd * 1.1)} ${f(top - hgt * 0.35)} ${f(cx + wd)} ${f(top + 4 * s)}Z`, col, { rim, w: 1.8 });
  };
  q += tongue(x - 22 * s, 58 * s, 18 * s, 0, red, shade(red, 60)) + tongue(x + 22 * s, 62 * s, 18 * s, 2, red, shade(red, 60)) + tongue(x, 86 * s, 26 * s, 1, red, shade(red, 60));
  q += tongue(x - 18 * s, 40 * s, 12 * s, 0.6, org, false) + tongue(x + 18 * s, 44 * s, 12 * s, 2.5, org, false) + tongue(x, 64 * s, 18 * s, 1.3, org, false);
  q += tongue(x, 38 * s, 10 * s, 1.9, yel, false) + tongue(x - 12 * s, 22 * s, 6 * s, 3, yel, false);
  if (o.at) o.at.top = { x: x + Math.sin(ph + 1) * 6 * s, y: top - 86 * s };
  return G(o.narr ?? 'fire', q);
}

/** Magnifier lens at (x, y), radius r, showing a cut nodule with rod bacteria; o.at {x,y} = the nodule on the root (leader). narr nodule, bacteria */
export function noduleZoom(x, y, r, o = {}) {
  const id = o.id ?? `nz${Math.round(x)}`, tissue = mixc(LAND.sand, T('elev-peak', 96), 45), nod = mixc(V('danger'), T('elev-peak', 96), 52), cellC = mixc(nod, T('elev-peak', 96), 55), bac = T('series-3', 92);
  let q = '';
  if (o.at) { const a = Math.atan2(o.at.y - y, o.at.x - x), ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
    q += strokeP(`M${f(ex)} ${f(ey)}L${f(o.at.x)} ${f(o.at.y)}`, shade(LAND.stone, 60), 4) + strokeP(`M${f(ex)} ${f(ey)}L${f(o.at.x)} ${f(o.at.y)}`, T('elev-peak', 96), 1.8)
      + `<circle cx="${f(o.at.x)}" cy="${f(o.at.y)}" r="${f(Math.max(7, r * 0.09))}" style="fill:none;stroke:${shade(LAND.stone, 60)};stroke-width:3"/>`; }
  let inner = `<rect x="${f(x - r)}" y="${f(y - r)}" width="${f(2 * r)}" height="${f(2 * r)}" style="fill:${tissue}"/>`;
  const cs = r * 0.16; let cw = '';
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const cx = x + i * cs + (j % 2) * cs * 0.5, cy = y + j * cs * 0.8; cw += `<rect x="${f(cx - cs * 0.46)}" y="${f(cy - cs * 0.36)}" width="${f(cs * 0.92)}" height="${f(cs * 0.72)}" rx="${f(cs * 0.2)}"/>`; }
  inner += `<g style="fill:${glossOf(tissue, 70)};stroke:${shade(tissue, 70)};stroke-width:1.4">${cw}</g>`;
  const nx = x + r * 0.12, ny = y + r * 0.08, nr = r * 0.62;
  let nd = circ(nx, ny, nr, nod, { rim: shade(nod, 55), w: 3 });
  let cells = '', rods = '';
  for (let k = 0; k < 19; k++) {
    const ring = k === 0 ? 0 : k < 7 ? 1 : 2, a = k * (ring === 1 ? 1.047 : 0.524) + ring * 0.3, d = ring * nr * 0.36, cx = nx + Math.cos(a) * d, cy = ny + Math.sin(a) * d, cr = nr * 0.17;
    if (d + cr > nr * 0.95) continue;
    cells += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(cr)}"/>`;
    for (let b = 0; b < 3; b++) { const ba = a + b * 2.1 + k, bx = cx + Math.cos(ba) * cr * 0.45, by = cy + Math.sin(ba) * cr * 0.45; rods += `<rect x="${f(bx - cr * 0.3)}" y="${f(by - cr * 0.11)}" width="${f(cr * 0.6)}" height="${f(cr * 0.22)}" rx="${f(cr * 0.11)}" transform="rotate(${f(ba * 57.3)} ${f(bx)} ${f(by)})"/>`; }
  }
  nd += `<g style="fill:${cellC};stroke:${shade(nod, 62)};stroke-width:1.4">${cells}</g>` + path(`M${f(nx - nr * 0.7)} ${f(ny - nr * 0.45)}A${f(nr)} ${f(nr)} 0 0 1 ${f(nx + nr * 0.2)} ${f(ny - nr * 0.92)}`, 'none', { rim: glossOf(nod, 50), w: 3 });
  inner += G('nodule', nd) + G('bacteria', `<g style="fill:${bac};stroke:${shade(bac, 50)};stroke-width:1">${rods}</g>`);
  q += `<defs><clipPath id="${id}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/></clipPath></defs><g clip-path="url(#${id})">${inner}</g>`;
  const rim = mixc(LAND.stone, LAND.dark, 60);
  q += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 5)}" style="fill:none;stroke:${shade(rim, 60)};stroke-width:14"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 5)}" style="fill:none;stroke:${rim};stroke-width:9"/>`;
  q += strokeP(`M${f(x - r * 0.95)} ${f(y - r * 0.2)}A${f(r + 5)} ${f(r + 5)} 0 0 1 ${f(x - r * 0.2)} ${f(y - r * 0.95)}`, glossOf(rim, 50), 3) + strokeP(`M${f(x - r * 0.78)} ${f(y - r * 0.32)}A${f(r * 0.86)} ${f(r * 0.86)} 0 0 1 ${f(x - r * 0.32)} ${f(y - r * 0.78)}`, T('elev-peak', 98), 3, { op: 0.6 });
  return `<g class="ec-land">${q}</g>`;
}

/** Decomposers. mushrooms(x, gy, s): a cluster of cap mushrooms (s 1 = 70 px). narr decomposers */
export function mushrooms(x, gy, s = 1, o = {}) {
  const cap = mixc(T('strata-3'), T('flame'), 72), stem = mixc(T('strata-1'), T('elev-peak', 96), 45);
  let q = shadow(x, gy, 70 * s);
  for (const [dx, hh, r] of [[-20, 26, 14], [16, 22, 12], [-2, 40, 20], [28, 12, 8]]) {
    const cx = x + dx * s, top = gy - hh * s, R = r * s;
    q += rect(cx - R * 0.28, top, R * 0.56, hh * s, stem, { r: R * 0.2, w: 1.6 }) + rect(cx - R * 0.28, top, R * 0.18, hh * s, glossOf(stem, 60), { rim: false, op: 0.7 });
    q += path(`M${f(cx - R)} ${f(top + 2)}Q${f(cx - R)} ${f(top - R * 1.1)} ${f(cx)} ${f(top - R * 1.1)}Q${f(cx + R)} ${f(top - R * 1.1)} ${f(cx + R)} ${f(top + 2)}Z`, cap, { w: 2 })
      + path(`M${f(cx + R * 0.1)} ${f(top - R * 1.08)}Q${f(cx + R)} ${f(top - R * 1.05)} ${f(cx + R)} ${f(top + 2)}L${f(cx + R * 0.3)} ${f(top + 2)}Z`, shade(cap, 78), { rim: false })
      + strokeP(`M${f(cx - R * 0.8)} ${f(top + 1)}h${f(R * 1.6)}`, shade(cap, 55), 2) + strokeP(`M${f(cx - R * 0.6)} ${f(top + 3)}h${f(R * 1.2)}`, mixc(stem, cap, 60), 1.2, { op: 0.8 })
      + ell(cx - R * 0.45, top - R * 0.6, R * 0.25, R * 0.14, glossOf(cap, 55), { rim: false });
  }
  return G(o.narr ?? 'decomposers', q);
}
/** A rotting log with moss, bracket fungus and crumbling bark; (x, gy) ground centre, s 1 = 150 px long. narr decomposers */
export function rottingLog(x, gy, s = 1, o = {}) {
  const lg = mixc(LAND.bark, LAND.dark, 70), moss = mixc(T('chloro'), LAND.grass, 55), fung = mixc(T('gold'), T('strata-1'), 60);
  let q = shadow(x, gy, 150 * s) + rect(x - 72 * s, gy - 32 * s, 144 * s, 32 * s, lg, { r: 15 * s, w: 2.4 });
  q += rect(x - 66 * s, gy - 29 * s, 120 * s, 6 * s, glossOf(lg, 65), { rim: false, op: 0.6 });
  let cr = ''; for (let i = 0; i < 6; i++) cr += `M${f(x - 56 * s + i * 20 * s)} ${f(gy - 20 * s)}l${f(8 * s)} ${f(4 * s)}l${f(-3 * s)} ${f(6 * s)}`;
  q += strokeP(cr, shade(lg, 55), 1.8) + ell(x + 70 * s, gy - 16 * s, 8 * s, 15 * s, mixc(T('strata-1'), lg, 50), { w: 2 }) + ell(x + 70 * s, gy - 16 * s, 4 * s, 8 * s, shade(lg, 70), { rim: false });
  q += path(`M${f(x - 66 * s)} ${f(gy - 28 * s)}Q${f(x - 40 * s)} ${f(gy - 42 * s)} ${f(x - 10 * s)} ${f(gy - 30 * s)}Q${f(x - 40 * s)} ${f(gy - 26 * s)} ${f(x - 66 * s)} ${f(gy - 24 * s)}Z`, moss, { w: 1.6 });
  for (const [dx, dy] of [[14, -24], [30, -16], [22, -8]]) q += path(`M${f(x + dx * s)} ${f(gy + dy * s)}q${f(10 * s)} ${f(-6 * s)} ${f(18 * s)} 0q${f(-9 * s)} ${f(4 * s)} ${f(-18 * s)} 0Z`, fung, { w: 1.4 }) + strokeP(`M${f(x + dx * s + 3)} ${f(gy + dy * s - 1.5)}q${f(6 * s)} ${f(-3 * s)} ${f(12 * s)} 0`, glossOf(fung, 50), 1.4);
  for (let i = 0; i < 5; i++) q += ell(x - 60 * s + i * 30 * s + hash(i, 3) * 8, gy + 1, 3 * s, 1.8 * s, LAND.bark, { w: 1 });
  return G(o.narr ?? 'decomposers', q);
}
/** A few fallen leaves along (x .. x + w) at y. narr decomposers */
export function leafLitter(x, y, w, o = {}) {
  let q = '';
  const cols = [mixc(T('gold'), T('strata-3'), 55), mixc(T('flame'), T('strata-3'), 45), mixc(LAND.leaf, T('strata-3'), 45)];
  for (let i = 0; i < Math.max(3, Math.round(w / 22)); i++) {
    const lx = x + (i + 0.5) * w / Math.max(3, Math.round(w / 22)) + (hash(i, 5) - 0.5) * 8, ly = y - 2 - hash(i, 7) * 3, a = (hash(i, 9) - 0.5) * 120, c = cols[i % 3];
    q += `<g transform="rotate(${f(a)} ${f(lx)} ${f(ly)})">` + path(`M${f(lx - 10)} ${f(ly)}Q${f(lx)} ${f(ly - 7)} ${f(lx + 10)} ${f(ly)}Q${f(lx)} ${f(ly + 7)} ${f(lx - 10)} ${f(ly)}Z`, c, { w: 1.4 }) + strokeP(`M${f(lx - 9)} ${f(ly)}H${f(lx + 9)}`, shade(c, 60), 1) + '</g>';
  }
  return G(o.narr ?? 'decomposers', q);
}

/** One perspective field patch in the box (x, y, w, h): o.crop wheat | moong | bare | fallow, o.stage 0..1. narr field (or o.id) */
export function fieldTile(x, y, w, h, o = {}) {
  // seen from a little above: a cushioned plot (far edge arched, near edge bowed) on a low earth bank, curved
  // furrows that taper into the distance, crops growing from the ridges; o.ghost: only a faint outline of the plot
  const crop = o.crop ?? 'wheat', st = clamp(o.stage ?? 1), sc = Math.max(0.6, Math.min(1.4, w / 150));
  const yF = y + h * 0.14, yN = y + h * 0.8, bankH = h * 0.08, insF = w * 0.17, arch = h * 0.014, R = Math.max(4, Math.round(w / 21));
  const soilC = crop === 'bare' ? mixc(LAND.sand, LAND.soil, 66) : crop === 'fallow' ? mixc(LAND.soil, LAND.dryGrass, 70) : LAND.soil;
  const sm =(a, b, u) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
  const at = (u, v) => {
    const xl = x + w * 0.03 + insF * (1 - v), xr = x + w * 0.97 - insF * (1 - v), c = 1 - 4 * (u - 0.5) * (u - 0.5);
    return [xl + (xr - xl) * u + w * 0.06 * Math.sin(Math.PI * v) * 4 * u * (1 - u), yF + (yN - yF) * v * (0.55 + 0.45 * v) - arch * (1 - v) * c + arch * 1.4 * v * c];
  };
  const edge = (u0, u1, v0, v1, n = 10) => Array.from({ length: n + 1 }, (_, i) => at(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n));
  const top = [...edge(0, 1, 0, 0), ...edge(1, 1, 0, 1), ...edge(1, 0, 1, 1), ...edge(0, 0, 1, 0)];
  const near = edge(0, 1, 1, 1, 12), bank = [...near, ...near.map(([px, py]) => [px, py + bankH]).reverse()];
  if (o.ghost) {
    const gc = 'var(--sim-label-muted)', dash = `${f(9 * sc)} ${f(7 * sc)}`;
    let gq = path(line(top, true), soilC, { rim: false, op: 0.16 }) + path(line(bank, true), soilC, { rim: false, op: 0.1 });
    let fur = ''; for (let i = 1; i < R; i++) fur += line(edge(i / R, i / R, 0.05, 0.95, 6));
    gq += strokeP(fur, gc, 1.4 * sc, { op: 0.22 }) + strokeP(line(top, true), gc, 2.4 * sc, { dash, op: 0.75 }) + strokeP(line(bank, true), gc, 1.8 * sc, { dash, op: 0.45 });
    return G(o.id ?? 'field', gq);
  }
  const bankC = mixc(shade(soilC, 68), LAND.dark, 82);
  let q = shadow(x + w / 2, yN + arch * 0.8 + bankH - 1, w, { op: 0.26 }) + path(line(bank, true), bankC, { w: 2 * sc })
    + strokeP(line(near.map(([px, py]) => [px, py + bankH * 0.55])), shade(bankC, 78), 1.4 * sc, { op: 0.6 })
    + path(line(top, true), soilC, { w: 2.2 * sc })
    + path(line([...edge(0, 1, 0, 0), ...edge(1, 0, 0.2, 0.2)], true), glossOf(soilC, 80), { rim: false, op: 0.5 })
    + path(line([...edge(0.66, 1, 0, 0, 4), ...edge(1, 1, 0, 1, 8), ...edge(1, 0.6, 1, 1, 4)], true), shade(soilC, 84), { rim: false, op: 0.55 });
  // furrows: tapered troughs between the ridges, a lit stripe on each ridge's left side
  const band = (u, k0, k1, col, op) => {
    const L = [], Rr = [];
    for (let j = 0; j <= 10; j++) { const v = 0.015 + 0.97 * j / 10, d = (k0 + (k1 - k0) * v) / R; L.push(at(u - d, v)); Rr.push(at(u + d, v)); }
    return path(line([...L, ...Rr.reverse()], true), col, { rim: false, op });
  };
  const deep = crop === 'bare' ? 1.35 : 1;
  for (let i = 1; i < R; i++) q += band(i / R, 0.04 * deep, 0.15 * deep, shade(soilC, 64), 0.7);
  for (let i = 0; i < R; i++) q += band((i + 0.38) / R, 0.015, 0.05, glossOf(soilC, 55), 0.7);
  q += strokeP(line(edge(0, 1, 0, 0)), glossOf(soilC, 45), 2.6 * sc) + strokeP(line(near), glossOf(soilC, 60), 2 * sc, { op: 0.8 });
  if (crop === 'bare') for (let i = 0; i < Math.round(w / 12); i++) {
    const v = 0.1 + 0.85 * hash(i, 11), [px, py] = at((Math.floor(hash(i, 13) * R) + 0.5) / R, v), r = (1.8 + 3.2 * v) * sc * (0.7 + 0.6 * hash(i, 17));
    q += ell(px, py, r * 1.3, r * 0.8, shade(soilC, 86), { w: sc }) + ell(px - r * 0.3, py - r * 0.3, r * 0.6, r * 0.3, glossOf(soilC, 60), { rim: false });
  }
  // the crop: sizes and colours follow the stage smoothly (no swap); far plants first
  const ripe = sm(0.55, 1, st), young = mixc(LAND.grass, LAND.sand, 70), wc = mixc(mixc(T('gold'), LAND.sand, 62), young, Math.round(ripe * 100));
  const lc = LAND.leaf, podA = sm(0.55, 0.75, st), podC = mixc(lc, T('strata-6'), Math.round(85 - 30 * sm(0.8, 0.95, st)));
  const wheatC = (px, py, hh) => {
    const bw = Math.max(0.9, Math.min(1.9 * sc, hh * 0.11));
    let d = '';
    for (const a of [-0.6, -0.3, 0, 0.28, 0.58]) d += `M${f(px + a * 2)} ${f(py)}Q${f(px + Math.sin(a) * hh * 0.25)} ${f(py - hh * 0.6)} ${f(px + Math.sin(a) * hh * 0.75)} ${f(py - Math.cos(a) * hh * 0.95)}`;
    let s = strokeP(d, shade(wc, 70), bw * 1.7) + strokeP(d, wc, bw);
    if (ripe > 0.02) {
      let e = '', sk = '';
      for (const a of [-0.18, 0.06, 0.3]) {
        const ex = px + Math.sin(a) * hh * 0.5, ey = py - hh * 1.12;
        sk += `M${f(px)} ${f(py)}Q${f(px + Math.sin(a) * hh * 0.15)} ${f(py - hh * 0.6)} ${f(ex)} ${f(ey)}`;
        e += `<ellipse cx="${f(ex)}" cy="${f(ey - hh * 0.1)}" rx="${f(hh * 0.08)}" ry="${f(hh * 0.19)}" transform="rotate(${f(a * 57.3)} ${f(ex)} ${f(ey)})"/>`;
      }
      s += `<g style="opacity:${ripe.toFixed(2)}">${strokeP(sk, shade(wc, 78), bw * 0.8)}<g style="fill:${glossOf(wc, 82)};stroke:${shade(wc, 70)};stroke-width:${f(bw * 0.5)}">${e}</g></g>`;
    }
    return s;
  };
  const leaflet = (cx, cy, a, L) => { const lx = cx + Math.sin(a) * L * 0.55, ly = cy - Math.cos(a) * L * 0.55; return `<ellipse cx="${f(lx)}" cy="${f(ly)}" rx="${f(L * 0.3)}" ry="${f(L * 0.5)}" transform="rotate(${f(a * 57.3)} ${f(lx)} ${f(ly)})"/>`; };
  const moongT = (px, py, sz) => {
    const bw = Math.max(0.8, Math.min(1.4 * sc, sz * 0.08)), tx = px + sz * 0.05, ty = py - sz, sx = px + sz * 0.45, sy = py - sz * 0.62;
    let lv = '', lv2 = '';
    for (const a of [-1.2, 0, 1.2]) lv += leaflet(tx, ty, a, sz * 0.5);
    for (const a of [-1.1, 0.1, 1.3]) lv2 += leaflet(sx, sy, a, sz * 0.36);
    let s = strokeP(`M${f(px)} ${f(py)}Q${f(px - sz * 0.1)} ${f(py - sz * 0.5)} ${f(tx)} ${f(ty)}M${f(px)} ${f(py - sz * 0.35)}Q${f(px + sz * 0.3)} ${f(py - sz * 0.5)} ${f(sx)} ${f(sy)}`, shade(lc, 60), bw * 2);
    s += `<g style="fill:${shade(lc, 88)};stroke:${shade(lc, 52)};stroke-width:${f(bw)}">${lv2}</g><g style="fill:${lc};stroke:${shade(lc, 52)};stroke-width:${f(bw)}">${lv}</g>`;
    s += ell(tx - sz * 0.04, ty - sz * 0.3, sz * 0.06, sz * 0.12, glossOf(lc, 60), { rim: false, op: 0.8 });
    if (podA > 0.02) s += `<g style="opacity:${podA.toFixed(2)};fill:${podC};stroke:${shade(podC, 55)};stroke-width:${f(bw)}">`
      + `<ellipse cx="${f(px - sz * 0.22)}" cy="${f(py - sz * 0.42)}" rx="${f(sz * 0.07)}" ry="${f(sz * 0.22)}" transform="rotate(25 ${f(px - sz * 0.22)} ${f(py - sz * 0.42)})"/>`
      + `<ellipse cx="${f(px + sz * 0.2)}" cy="${f(py - sz * 0.3)}" rx="${f(sz * 0.07)}" ry="${f(sz * 0.22)}" transform="rotate(-30 ${f(px + sz * 0.2)} ${f(py - sz * 0.3)})"/></g>`;
    return s;
  };
  const weed = (px, py, hh) => strokeP(`M${f(px)} ${f(py)}q${f(-hh * 0.1)} ${f(-hh * 0.5)} 0 ${f(-hh)}`, shade(lc, 60), Math.max(1, 1.4 * sc))
    + ell(px - hh * 0.2, py - hh * 0.45, hh * 0.18, hh * 0.1, lc, { w: Math.max(0.8, sc) }) + ell(px + hh * 0.2, py - hh * 0.6, hh * 0.18, hh * 0.1, lc, { w: Math.max(0.8, sc) })
    + circ(px, py - hh, hh * 0.14, mixc(T('gold'), T('elev-peak'), 70), { w: Math.max(0.8, sc) });
  const tc = mixc(LAND.grass, LAND.dryGrass, 60);
  const tuft = (px, py, hh) => {
    let d = '';
    for (const a of [-0.8, -0.45, -0.15, 0.15, 0.45, 0.8]) d += `M${f(px + a * hh * 0.15)} ${f(py)}Q${f(px + a * hh * 0.3)} ${f(py - hh * 0.5)} ${f(px + Math.sin(a) * hh * 0.8)} ${f(py - Math.cos(a) * hh)}`;
    const bw = Math.max(0.9, Math.min(1.8 * sc, hh * 0.12));
    return strokeP(d, shade(tc, 62), bw * 1.8) + strokeP(d, tc, bw);
  };
  const plants = [], g = crop === 'wheat' || crop === 'moong' ? st : 0;
  const vRows = crop === 'wheat' ? (w >= 120 ? [0.05, 0.2, 0.36, 0.52, 0.68, 0.84] : [0.08, 0.32, 0.56, 0.82]) : (w >= 120 ? [0.08, 0.3, 0.54, 0.8] : [0.14, 0.48, 0.82]);
  if (g > 0.01) for (const v0 of vRows) for (let r = 0; r < R; r++) {
    const v = v0 + (r % 2) * 0.05, k = 0.42 + 0.58 * v, [px, py] = at((r + 0.5) / R, v);
    plants.push([v, crop === 'wheat' ? wheatC(px, py, h * 0.27 * k * g) : moongT(px, py, h * 0.17 * k * g)]);
  }
  if (crop === 'fallow') for (let i = 0; i < Math.round(w / 14) + 3; i++) {
    const v = 0.08 + 0.88 * hash(i, 21), k = 0.42 + 0.58 * v, [px, py] = at(0.06 + 0.88 * hash(i, 23), v), hh = h * 0.13 * k * (0.45 + 0.55 * st);
    plants.push([v, i % 3 === 2 ? weed(px, py, hh * 0.9) : tuft(px, py, hh)]);
  }
  plants.sort((a, b) => a[0] - b[0]);
  q += plants.map((p) => p[1]).join('');
  if (crop !== 'bare') q += blades(x + w * 0.05, x + w * 0.95, (xx) => yN + arch * 0.8 * (1 - 4 * ((xx - x) / w - 0.5) ** 2) + bankH * 0.3, Math.round(w / 8), 7 * sc, LAND.grass, 7);
  return G(o.id ?? 'field', q);
}
/** A fertiliser sack (stitched top, leaf mark, no brand), (x, gy) ground centre, s 1 = 60 x 80. narr sack */
export function sack(x, gy, s = 1, o = {}) {
  const c = mixc(T('elev-peak', 96), LAND.sand, 55);
  let q = shadow(x, gy, 64 * s) + path(`M${f(x - 26 * s)} ${f(gy)}Q${f(x - 32 * s)} ${f(gy - 40 * s)} ${f(x - 24 * s)} ${f(gy - 72 * s)}L${f(x + 24 * s)} ${f(gy - 72 * s)}Q${f(x + 32 * s)} ${f(gy - 40 * s)} ${f(x + 26 * s)} ${f(gy)}Z`, c, { w: 2.4 });
  q += path(`M${f(x + 8 * s)} ${f(gy - 72 * s)}L${f(x + 24 * s)} ${f(gy - 72 * s)}Q${f(x + 32 * s)} ${f(gy - 40 * s)} ${f(x + 26 * s)} ${f(gy)}L${f(x + 12 * s)} ${f(gy)}Q${f(x + 18 * s)} ${f(gy - 40 * s)} ${f(x + 8 * s)} ${f(gy - 72 * s)}Z`, shade(c, 84), { rim: false });
  q += path(`M${f(x - 26 * s)} ${f(gy - 70 * s)}L${f(x - 22 * s)} ${f(gy - 84 * s)}L${f(x + 22 * s)} ${f(gy - 84 * s)}L${f(x + 26 * s)} ${f(gy - 70 * s)}Z`, shade(c, 90), { w: 2 }) + strokeP(`M${f(x - 22 * s)} ${f(gy - 74 * s)}H${f(x + 22 * s)}`, shade(c, 55), 1.6, { dash: `${f(4 * s)} ${f(3 * s)}` });
  q += strokeP(`M${f(x - 18 * s)} ${f(gy - 60 * s)}Q${f(x - 22 * s)} ${f(gy - 34 * s)} ${f(x - 18 * s)} ${f(gy - 10 * s)}`, glossOf(c, 60), 3);
  const lc = LAND.leaf; q += path(`M${f(x - 8 * s)} ${f(gy - 26 * s)}Q${f(x - 8 * s)} ${f(gy - 50 * s)} ${f(x + 12 * s)} ${f(gy - 52 * s)}Q${f(x + 10 * s)} ${f(gy - 30 * s)} ${f(x - 8 * s)} ${f(gy - 26 * s)}Z`, lc, { w: 1.6 }) + strokeP(`M${f(x - 6 * s)} ${f(gy - 28 * s)}L${f(x + 9 * s)} ${f(gy - 49 * s)}`, shade(lc, 55), 1.4);
  return G(o.narr ?? 'sack', q);
}
/** A bread loaf with a scored top, centred at (x, y) bottom, s 1 = 90 px long. narr bread */
export function loaf(x, y, s = 1, o = {}) {
  const c = mixc(T('gold'), T('strata-3'), 60);
  let q = shadow(x, y, 90 * s) + path(`M${f(x - 44 * s)} ${f(y)}Q${f(x - 48 * s)} ${f(y - 40 * s)} ${f(x)} ${f(y - 42 * s)}Q${f(x + 48 * s)} ${f(y - 40 * s)} ${f(x + 44 * s)} ${f(y)}Z`, c, { w: 2.4 });
  q += path(`M${f(x + 10 * s)} ${f(y - 41 * s)}Q${f(x + 48 * s)} ${f(y - 38 * s)} ${f(x + 44 * s)} ${f(y)}L${f(x + 18 * s)} ${f(y)}Q${f(x + 30 * s)} ${f(y - 22 * s)} ${f(x + 10 * s)} ${f(y - 41 * s)}Z`, shade(c, 80), { rim: false });
  const pale = mixc(T('elev-peak', 96), T('gold'), 60);
  for (const dx of [-24, -4, 16]) q += path(`M${f(x + dx * s)} ${f(y - 30 * s)}q${f(8 * s)} ${f(-10 * s)} ${f(14 * s)} ${f(-8 * s)}q${f(-4 * s)} ${f(6 * s)} ${f(-14 * s)} ${f(8 * s)}Z`, pale, { rim: shade(c, 60), w: 1.4 });
  q += strokeP(`M${f(x - 36 * s)} ${f(y - 24 * s)}Q${f(x - 30 * s)} ${f(y - 36 * s)} ${f(x - 14 * s)} ${f(y - 39 * s)}`, glossOf(c, 55), 3);
  return G(o.narr ?? 'bread', q);
}
/** A well on a small mound with a cut-away shaft down to the ground water; (x, gy) ground centre, s 1 = 120 wide, shaft 170 deep. o.level 0..1; o.at gets water {x,y}, bucket. narr well */
export function wellHead(x, gy, s = 1, o = {}) {
  const lv = Math.max(0, Math.min(1, o.level ?? 0.6)), D = 170 * s, sw = 34 * s, stone = mixc(LAND.stone, T('elev-peak'), 75), wc = mixc(LAND.water, LAND.deep, 60);
  let q = soilBox(x - 70 * s, gy, 140 * s, D + 18 * s, { id: `${o.id ?? 'wl'}s${Math.round(x)}`, roots: false });
  const wb = gy + D - 44 * s;
  q += path(line([[x - 70 * s, wb], [x + 70 * s, wb], [x + 70 * s, gy + D + 18 * s], [x - 70 * s, gy + D + 18 * s]], true), mixc(LAND.sand, LAND.clay, 70), { rim: false, op: 0.9 });
  if (lv > 0.01) q += rect(x - 70 * s, wb + (1 - lv) * 40 * s, 140 * s, 44 * s - (1 - lv) * 40 * s + 18 * s, wc, { rim: false, r: 0, op: 0.85 });
  q += rect(x - sw / 2 - 6 * s, gy, sw + 12 * s, D, stone, { r: 2, w: 2 }) + rect(x - sw / 2, gy, sw, D, mixc(LAND.dark, T('strata-6'), 60), { r: 0, rim: false });
  let bl = ''; for (let yy = gy + 12 * s; yy < gy + D; yy += 14 * s) bl += `M${f(x - sw / 2 - 6 * s)} ${f(yy)}h${f(6 * s)}M${f(x + sw / 2)} ${f(yy)}h${f(6 * s)}`;
  q += strokeP(bl, shade(stone, 60), 1.4);
  const wy = lv > 0.01 ? wb + (1 - lv) * 40 * s : gy + D;
  if (lv > 0.01) q += rect(x - sw / 2, wy, sw, gy + D - wy, wc, { rim: false, r: 0 }) + strokeP(`M${f(x - sw / 2 + 2)} ${f(wy + 1)}h${f(sw - 4)}`, glossOf(wc, 30), 2.4);
  else q += path(`M${f(x - sw / 2)} ${f(gy + D)}h${f(sw)}v${f(-6 * s)}h${f(-sw)}Z`, LAND.clay, { rim: false }) + strokeP(`M${f(x - 10 * s)} ${f(gy + D - 6 * s)}l4 3l3 -3M${f(x + 4 * s)} ${f(gy + D - 6 * s)}l3 4`, shade(LAND.clay, 55), 1.2);
  if (lv > 0.01) q += strokeP(`M${f(x - 70 * s)} ${f(wy)}H${f(x - sw / 2 - 6 * s)}M${f(x + sw / 2 + 6 * s)} ${f(wy)}H${f(x + 70 * s)}`, glossOf(wc, 40), 2, { op: 0.7, dash: '6 5' });
  // mound, ring wall, frame, pulley, rope and bucket above ground
  q += path(`M${f(x - 66 * s)} ${f(gy + 1)}Q${f(x)} ${f(gy - 22 * s)} ${f(x + 66 * s)} ${f(gy + 1)}Z`, mixc(LAND.grass, LAND.soil, 55), { w: 2 });
  const rt = gy - 30 * s;
  q += rect(x - 30 * s, rt, 60 * s, gy - rt - 8 * s, stone, { r: 3, w: 2.2 }) + rect(x + 10 * s, rt, 20 * s, gy - rt - 8 * s, shade(stone, 80), { rim: false, op: 0.7 }) + ell(x, rt, 30 * s, 7 * s, stone, { w: 2 }) + ell(x, rt, 22 * s, 4.5 * s, LAND.dark, { rim: false });
  let cs = ''; for (let i = 0; i < 3; i++) cs += `M${f(x - 30 * s)} ${f(rt + 8 * s + i * 7 * s)}h${f(60 * s)}`;
  q += strokeP(cs, shade(stone, 62), 1.2, { op: 0.7 });
  const pt = gy - 90 * s, wood = LAND.bark;
  q += strokeP(`M${f(x - 26 * s)} ${f(rt + 2)}L${f(x - 22 * s)} ${f(pt)}M${f(x + 26 * s)} ${f(rt + 2)}L${f(x + 22 * s)} ${f(pt)}`, shade(wood, 60), 6 * s) + strokeP(`M${f(x - 26 * s)} ${f(rt + 2)}L${f(x - 22 * s)} ${f(pt)}M${f(x + 26 * s)} ${f(rt + 2)}L${f(x + 22 * s)} ${f(pt)}`, wood, 3.6 * s);
  q += rect(x - 28 * s, pt - 6 * s, 56 * s, 8 * s, wood, { r: 2, w: 1.6 }) + circ(x, pt + 4 * s, 6 * s, LAND.stone, { w: 1.6 });
  const by = rt - 26 * s;
  q += strokeP(`M${f(x)} ${f(pt + 8 * s)}V${f(by)}`, mixc(LAND.sand, LAND.clay, 50), 1.6) + path(`M${f(x - 10 * s)} ${f(by)}h${f(20 * s)}l${f(-3 * s)} ${f(16 * s)}h${f(-14 * s)}Z`, mixc(LAND.stone, T('gold'), 70), { w: 1.6 });
  if (o.at) { o.at.water = { x, y: wy }; o.at.bucket = { x, y: by + 8 * s }; o.at.shaft = { x: x - sw / 2, y: gy, w: sw, h: D }; }
  return G(o.narr ?? 'well', q);
}

/** The markup of one cast group (data-narr id) of a landscape svg, up to the next group (or the end). */
export function castGroup(svg, id, next) {
  const a = svg.indexOf(`<g class="ec-land" data-narr="${id}"`);
  if (a < 0) return '';
  const b = next ? svg.indexOf(`<g class="ec-land" data-narr="${next}"`) : svg.length - 4;
  return svg.slice(a, b > a ? b : svg.length - 4);
}

// ---- valley gullies as grooves (for EmlFlow stream) ---------------------------------------------
const f1 = (v) => v.toFixed(1);
const polyD = (P) => 'M' + P.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L');
/** The fall lines of a valley's gullies on stage (o.portrait: the left one starts off the edge, so it is left out). */
export const gullyLines = (L, o = {}) => (o.portrait ? L.gullies.slice(1) : L.gullies).map((g) => fallLine(g));
/** A gully at rest: a shallow groove in the slope (dark channel, shaded near wall, lit far lip). */
function grooveSvg(pts, p) {
  const r = ribbon(pts, p ? 6 : 7, p ? 18 : 22), lip = r.R.map((q) => [q[0] + 1.5, q[1]]);
  return `<path d="${r.d}" style="fill:${shade(LAND.rock, 52)};opacity:0.5"/>`
    + `<path d="${polyD(r.C)}" style="fill:none;stroke:${shade(LAND.rock, 40)};stroke-width:${p ? 3 : 3.5};stroke-linecap:round;opacity:0.55"/>`
    + `<path d="${polyD(r.L)}" style="fill:none;stroke:${shade(LAND.rock, 45)};stroke-width:2.4;stroke-linecap:round;opacity:0.75"/>`
    + `<path d="${polyD(lip)}" style="fill:none;stroke:${LAND.rockLit};stroke-width:3;stroke-linecap:round;opacity:0.9"/>`;
}
/** grooveGullies(L, o) -> valley svg: L.svg with the gully group swapped for grooves on the fall lines, laid over the
 *  meadow and under the lake. Run EmlFlow stream(live, key, line) on gullyLines(L, o). o.portrait (narrower grooves). */
export function grooveGullies(L, o = {}) {
  const old = castGroup(L.svg, 'gullies', 'trees');
  const g = `<g class="ec-land" data-narr="gullies">${gullyLines(L, o).map((q) => grooveSvg(q, !!o.portrait)).join('')}</g>`;
  return L.svg.replace(old, '').replace('<g class="ec-land" data-narr="lake"', `${g}$&`);
}

// ---- living things on a canvas layer -----------------------------------------------------------
/** A canvas over the SVG stage, in design px: { paint(fn(ctx, c, W, H)), dim(true|false|alpha), remove() }. */
export function spriteLayer(scene) {
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;transition:opacity 300ms';
  let sized = '';
  // above the live layer (moving water, rays) when there is one, else above the painted SVG; HTML tags stay on top.
  // A scene that still re-appends the canvas as the last child keeps working.
  const place = () => {
    const wrap = scene.sv?.wrap, at = wrap && (wrap.querySelector(':scope > .sv-live') || wrap.querySelector(':scope > .sv-main'));
    if (at && cv.parentNode !== wrap) at.after(cv);
    else if (at && cv.previousSibling !== at && cv !== wrap.lastElementChild) at.after(cv);
  };
  return {
    canvas: cv,
    paint(fn) {
      place();
      if (!scene.sv) return;
      const k = 2, W = scene.sv.W, H = scene.sv.H, c = loadColors(scene.root);
      if (sized !== `${W}x${H}`) { cv.width = W * k; cv.height = H * k; sized = `${W}x${H}`; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, W, H);
      fn(ctx, c, W, H);
    },
    clear() { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); },
    dim(b) { cv.style.opacity = b === true ? '0.28' : b === false || b == null ? '1' : String(b); },
    remove() { cv.remove(); },
  };
}

function cap(ctx, c, head, col) {
  const { x, y, r } = head;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.55, r * 1.02, r * 0.62, 0, Math.PI, 0); ctx.lineTo(x + r * 1.02, y - r * 0.38); ctx.lineTo(x - r * 1.02, y - r * 0.38); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = mix(col, c.label, 0.45); ctx.stroke();
  ctx.beginPath(); ctx.rect(x - r * 1.02, y - r * 0.6, r * 2.04, r * 0.24); ctx.fillStyle = c.s6; ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** The shepherd of Fig 13.1: plain shirt, shawl, woollen cap, staff, standing. at {x, y} feet; o.h (120), o.facing. */
export function shepherd(ctx, c, at, o = {}) {
  const h = o.h ?? 120, fc = o.facing ?? 1;
  const spec = figureFor(c, { role: 'adult', pose: 'stand', x: at.x, y: at.y, height: h, facing: fc, i: 0,
    look: { outfit: 'shirt', pattern: 'plain', top: 'cream', dupatta: true, trim: 'maroon', bottom: 'charcoal', moustache: true, hairStyle: 'short', shoeStyle: 'shoe', mood: 'smile' } });
  const gx = at.x + fc * h * 0.22;
  spec.hands = [{ x: gx, y: at.y - h * 0.55 }, null]; spec.autoReach = false;
  const sk = drawFigure(ctx, c, spec, spec.look, {
    between: (cx) => { cx.save(); cx.lineCap = 'round'; cx.strokeStyle = mix(c.label, c.warning, 0.5); cx.lineWidth = Math.max(3, h * 0.035); cx.beginPath(); cx.moveTo(gx, at.y); cx.lineTo(gx, at.y - h * 1.05); cx.stroke(); cx.restore(); },
  });
  cap(ctx, c, sk.anchors.head, mix(c.labelMuted, c.stroke, 0.5));
  return sk;
}

/** A person for later lessons. role: farmer | walker | climber | adult. at {x, y}; o.h, o.facing, o.phase (walker). */
export function person(ctx, c, at, role = 'adult', o = {}) {
  const h = o.h ?? 120, fc = o.facing ?? 1;
  if (role === 'climber') {
    const spec = figureFor(c, { role: 'adult', pose: 'stand', x: at.x, y: at.y, height: h, facing: fc, i: 2,
      look: { outfit: 'tee', top: 's6', sleeves: 'long', bottom: 'charcoal', hairStyle: 'short', shoeStyle: 'sneaker', shoe: 'brown' } });
    spec.autoReach = false;
    const sk = drawFigure(ctx, c, spec, spec.look, { behind: (cx, s) => { const sh = s.anchors.shoulder ?? { x: at.x, y: at.y - h * 0.75 }; cx.save(); cx.fillStyle = c.s5; cx.strokeStyle = mix(c.s5, c.label, 0.5); cx.lineWidth = 2; cx.beginPath(); cx.roundRect(sh.x - fc * h * 0.1 - h * 0.07, sh.y - h * 0.03, h * 0.14, h * 0.28, h * 0.04); cx.fill(); cx.stroke(); cx.restore(); } });
    cap(ctx, c, sk.anchors.head, c.s2);
    return sk;
  }
  if (role === 'child') {
    // a school child: about 0.6 x an adult (o.h is the child's own height; default 72 = 0.6 x 120); o.bag a school bag
    const ch = o.h ?? 72, spec = figureFor(c, { role: 'child', pose: 'stand', x: at.x, y: at.y, height: ch, facing: fc, i: o.i ?? 3 });
    spec.autoReach = false;
    const bag = o.bag ? { behind: (cx, s) => { const sh = s.anchors.shoulder ?? { x: at.x, y: at.y - ch * 0.72 }; cx.save(); cx.fillStyle = c.s3; cx.strokeStyle = mix(c.s3, c.label, 0.5); cx.lineWidth = 2; cx.beginPath(); cx.roundRect(sh.x - fc * ch * 0.13 - ch * 0.09, sh.y - ch * 0.02, ch * 0.18, ch * 0.26, ch * 0.05); cx.fill(); cx.stroke(); cx.fillStyle = mix(c.s3, c.label, 0.25); cx.beginPath(); cx.roundRect(sh.x - fc * ch * 0.13 - ch * 0.07, sh.y + ch * 0.12, ch * 0.14, ch * 0.08, ch * 0.03); cx.fill(); cx.stroke(); cx.restore(); } } : undefined;
    return drawFigure(ctx, c, spec, spec.look, bag);
  }
  const r = role === 'farmer' ? 'farmer' : 'adult';
  const pose = role === 'walker' ? { name: 'walk', phase: o.phase ?? 0.25 } : 'stand';
  const spec = figureFor(c, { role: r, pose, x: at.x, y: at.y, height: h, facing: fc, i: o.i ?? (role === 'walker' ? 5 : 1) });
  spec.autoReach = false;
  const sk = drawFigure(ctx, c, spec, spec.look);
  if (role === 'walker' && o.cap !== false && sk?.anchors?.head) {
    const hd = sk.anchors.head;
    cap(ctx, c, hd, c.s2);
    // peak of the cap towards the facing side, then sunglasses at eye level
    ctx.save(); ctx.fillStyle = mix(c.s2, c.label, 0.25); ctx.strokeStyle = mix(c.s2, c.label, 0.5); ctx.lineWidth = Math.max(1.2, hd.r * 0.1);
    ctx.beginPath(); ctx.ellipse(hd.x + fc * hd.r * 0.95, hd.y - hd.r * 0.42, hd.r * 0.62, hd.r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const ey = hd.y + hd.r * 0.14, ex = hd.x + fc * hd.r * 0.26, gw = hd.r * 0.44, gh = hd.r * 0.32;
    const lum = (h) => { const m = /^#?([0-9a-f]{6})/i.exec(String(h)); if (!m) return 0.5; const n = parseInt(m[1], 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
    const ink = lum(c.label) < lum(c.bgDeep) ? c.label : c.bgDeep; ctx.fillStyle = ink; ctx.strokeStyle = ink;
    for (const dx of [-gw * 0.62, gw * 0.62]) { ctx.beginPath(); ctx.roundRect(ex + dx - gw / 2, ey - gh / 2, gw, gh, gh * 0.4); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(ex - gw * 0.12, ey); ctx.lineTo(ex + gw * 0.12, ey); ctx.moveTo(ex - fc * gw * 1.1, ey - gh * 0.2); ctx.lineTo(hd.x - fc * hd.r * 0.7, ey - gh * 0.3); ctx.stroke();
    ctx.globalAlpha = 0.7; ctx.fillStyle = c.s2; ctx.beginPath(); ctx.ellipse(ex - gw * 0.62 - gw * 0.15, ey - gh * 0.15, gw * 0.14, gh * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  return sk;
}

/** One animal: kind sheep | goat | cow | deer (any ANIMAL_KINDS). at {x, y}; o.len (90), o.facing, o.pose, o.coat ('brown' | 'white' for goats). */
export function animal(ctx, c, kind, at, o = {}) {
  const coat = kind === 'goat' && o.coat === 'white' ? animalLook(c, 'sheep').coat : undefined;
  const look = animalLook(c, kind, { ...(coat ? { coat, mark: 'none' } : {}), t: o.t ?? 0 });
  return drawAnimal(ctx, c, { x: at.x, y: at.y, length: o.len ?? 90, facing: o.facing ?? 1, kind, pose: o.pose ?? 'stand', phase: o.phase ?? 0 }, look);
}
export const goat = (ctx, c, at, colour = 'brown', o = {}) => animal(ctx, c, 'goat', at, { ...o, coat: colour });
export const cow = (ctx, c, at, o = {}) => animal(ctx, c, 'cow', at, { len: 120, ...o });
export const deer = (ctx, c, at, o = {}) => animal(ctx, c, 'deer', at, o);

/** A flock of n sheep inside box {x, y, w, h} (y top of the back row), back rows first, no overlap. -> boxes. */
export function flock(ctx, c, box, n = 6, o = {}) {
  let len = o.len ?? Math.min(110, box.h * 0.8), per = 1, rows = n;
  for (; len > 34; len *= 0.94) {
    per = Math.max(1, Math.floor(box.w / (len * 1.12)));
    rows = Math.ceil(n / per);
    if ((rows - 1) * len * 0.6 <= box.h) break;
  }
  const out = [], dy = rows > 1 ? Math.min(box.h / (rows - 1), len * 0.7) : 0;
  for (let r = 0; r < rows; r++) {
    const k = rows > 1 ? 0.9 + 0.1 * r / (rows - 1) : 1, yy = box.y + r * dy + len * 0.3;
    const inRow = Math.min(per, n - r * per), step = box.w / per;
    for (let i = 0; i < inRow; i++) {
      const j = r * per + i, xx = box.x + (i + 0.5) * step + ((r % 2) - 0.5) * step * 0.3;
      const pose = j % 3 === 1 ? 'stand' : 'graze', fc = j % 4 === 2 ? -1 : (o.facing ?? 1);
      const sk = animal(ctx, c, 'sheep', { x: xx, y: yy }, { len: len * k, facing: fc, pose, t: o.t });
      out.push(sk.anchors?.bounds ?? null);
    }
  }
  return out;
}
