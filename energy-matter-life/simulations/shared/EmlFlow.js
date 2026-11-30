// EmlFlow - the sky, light, heat, air, water and matter flows, the globe and the molecule pills of
// energy-matter-life. One way to draw each, for every lesson. Helper, not a scene. Manual: EmlFlow.md.
// Static builders return SVG markup strings (each part in a data-narr group). Motion recipes draw on an
// SvgScene live layer (this.live in animate(st, t)) from scene time only (live.t); they keep the clock
// running while live.t < o.run (default RUN) and every frame of them is a meaningful rest frame.
// Points are [x, y] arrays in stage design px. Colours are tokens only. Original code.
import { fill, stroke, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { SimGeo } from 'simulations/base/SimGeo.js';
import { loadIndia, indiaView, mapSvg, mapEnd, creditSvg, CREDIT } from './IndiaMapSvg.js';
import * as Cast from './EmlCast.js';

export { loadIndia, CREDIT };

const r1 = (v) => Math.round(v * 10) / 10;
const TAU = Math.PI * 2;
/** How long motion recipes keep the clock running (s); a scene calls this.play(RUN) on enter. */
export const RUN = 16;

/** The one palette of the module (token expressions). */
export const COL = {
  skyTop: 'color-mix(in oklab, var(--sim-set-sky-top) 58%, var(--sim-sky-day))',
  skyLow: 'color-mix(in oklab, var(--sim-set-sky-low) 82%, var(--sim-sky-dusk))',
  // sunlight: pale yellow (hue nudged from gold/sand towards yellow), never the orange of heat
  sun: 'color-mix(in oklch, color-mix(in oklch, var(--sim-strata-1) 84%, var(--sim-series-3)) 62%, white)',
  sunLit: 'color-mix(in oklch, var(--sim-warning) 12%, white)',
  ray: 'color-mix(in oklch, var(--sim-warning) 22%, white)',
  rayGlow: 'color-mix(in oklch, color-mix(in oklch, var(--sim-strata-1) 84%, var(--sim-series-3)) 72%, white)',
  rayRim: 'color-mix(in oklch, var(--sim-warning) 80%, var(--sim-series-3))',
  band: 'color-mix(in srgb, color-mix(in oklch, color-mix(in oklch, var(--sim-strata-1) 84%, var(--sim-series-3)) 60%, white) 30%, transparent)',
  warm: 'var(--sim-series-6)', cool: 'var(--sim-series-1)', heat: 'var(--sim-series-8)',
  cloud: 'color-mix(in oklab, var(--sim-ice) 84%, var(--sim-set-sky-low))',
  sea: 'var(--sim-sea-deep)', seaLit: 'var(--sim-sea-shallow)',
  land: 'color-mix(in oklab, var(--sim-elev-mid) 62%, var(--sim-chloro))',
  water: 'color-mix(in oklab, var(--sim-water) 75%, var(--sim-sea-shallow))',
  ink: 'var(--sim-label)', plate: 'var(--sim-bg-surface)', rim: 'var(--sim-stroke)',
  night: 'color-mix(in oklab, var(--sim-set-sky-top) 55%, black)',
};

// ---------------------------------------------------------------- easing and paths
export const clamp01 = (u) => Math.max(0, Math.min(1, u));
export const easeOut = (u) => 1 - (1 - clamp01(u)) ** 3;
/** Spring arrival 0 -> 1 with one small overshoot. */
export function spring(u) { u = clamp01(u); return u >= 1 ? 1 : 1 - Math.exp(-5.5 * u) * Math.cos(8.2 * u); }
/** grow(t, delay, d): spring arrival of a part that starts at delay and lasts d seconds (0.4-0.8). */
export const grow = (t, delay = 0, d = 0.6) => spring((t - delay) / d);
/** Keep the frame clock running while live.t < o.run. Every recipe calls it. */
export function keep(live, o = {}) { if (!live.skipping && live.t < (o.run ?? RUN)) live.more(); }
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Catmull-Rom through points, sampled k per span. closed: the curve returns to its first point. */
export function smooth(P, closed = false, k = 10) {
  const n = P.length, out = [];
  if (n < 3) return P.slice();
  const get = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const a = get(i - 1), b = get(i), c = get(i + 1), d = get(i + 2);
    for (let j = 0; j < k; j++) {
      const u = j / k, u2 = u * u, u3 = u2 * u;
      const f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(P[n - 1]);
  return out;
}

/** A polyline with arc length: { L, at(s) -> { x, y, a }, d, part(s0, s1) -> d, closed }. */
export function track(points, closed = false) {
  const pts = closed ? [...points, points[0]] : points.slice(), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1] || 1;
  const at = (s) => {
    s = closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const p = pts[i - 1], q = pts[i], seg = cum[i] - cum[i - 1] || 1, u = (s - cum[i - 1]) / seg;
    return { x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, a: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  };
  const dOf = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join('');
  const part = (s0, s1) => {
    s0 = Math.max(0, s0); s1 = Math.min(L, s1);
    if (s1 <= s0) return '';
    const list = [[at(s0).x, at(s0).y]];
    for (let i = 1; i < pts.length - 1; i++) if (cum[i] > s0 && cum[i] < s1) list.push(pts[i]);
    const e = at(s1);
    list.push([e.x, e.y]);
    return dOf(list);
  };
  return { L, at, part, d: dOf(pts) + (closed ? 'Z' : ''), closed, pts };
}

const chevron = (x, y, a, s, col, w = 4) => `<path d="M${-s} ${-s * 0.9}L${s * 0.4} 0L${-s} ${s * 0.9}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a * 180 / Math.PI)})" ${stroke(col, w)}/>`;

// ---------------------------------------------------------------- words on the picture
const textW = (s, size) => String(s).replace(/<[^>]*>|&#\d+;/g, 'x').length * size * 0.6;
/** A rimmed tag centred on (x, y): Fredoka words on a plate with a lip. @o size (24), tone (rim col), narr, alpha
 *  text: one line, or two lines (an array of two strings, or a string with a newline): both centred, one rim. */
export function tag(x, y, text, o = {}) {
  const lines = Array.isArray(text) ? text : String(text).split('\n');
  if (lines.length > 1) return tag2(x, y, lines.slice(0, 3), o);
  // width: 0.6 em a letter (Fredoka) with a slimmer pad, never narrower than the old 0.56 em + 22 plate
  const size = o.size ?? 24, w = o.w != null ? o.w + 22 : Math.max(textW(text, size) * 0.56 / 0.6 + 22, textW(text, size) + 16), h = Math.round(size * 1.48), col = o.tone ?? COL.rim;
  const X = x - (o.align === 'left' ? 0 : o.align === 'right' ? w : w / 2), Y = y - h / 2;
  return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>`
    + `<rect x="${r1(X)}" y="${r1(Y + 3)}" width="${r1(w)}" height="${h}" rx="${h / 2}" ${fill(shade(col, 70))}/>`
    + `<rect x="${r1(X)}" y="${r1(Y)}" width="${r1(w)}" height="${h}" rx="${h / 2}" ${fill('color-mix(in oklab, var(--sim-bg-surface) 94%, transparent)', `stroke:${col};stroke-width:2.5`)}/>`
    + `<text x="${r1(X + w / 2)}" y="${r1(y + size * 0.36)}" text-anchor="middle" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${o.ink ?? COL.ink}">${text}</text></g>`;
}
function tag2(x, y, lines, o) {
  const size = o.size ?? 24, lh = size * 1.12, n = lines.length, w = (o.w ?? Math.max(...lines.map((l) => textW(l, size)))) + 24, h = Math.round(size * 1.3 + lh * (n - 1)), col = o.tone ?? COL.rim;
  const X = x - (o.align === 'left' ? 0 : o.align === 'right' ? w : w / 2), Y = y - h / 2, rx = Math.min(h / 2, size * 0.9), cx = r1(X + w / 2);
  return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>`
    + `<rect x="${r1(X)}" y="${r1(Y + 3)}" width="${r1(w)}" height="${h}" rx="${r1(rx)}" ${fill(shade(col, 70))}/>`
    + `<rect x="${r1(X)}" y="${r1(Y)}" width="${r1(w)}" height="${h}" rx="${r1(rx)}" ${fill('color-mix(in oklab, var(--sim-bg-surface) 94%, transparent)', `stroke:${col};stroke-width:2.5`)}/>`
    + `<text text-anchor="middle" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${o.ink ?? COL.ink}">`
    + lines.map((l, i) => `<tspan x="${cx}" y="${r1(y + (i - (n - 1) / 2) * lh + size * 0.36)}">${l}</tspan>`).join('') + '</text></g>';
}

// ---------------------------------------------------------------- sky, Sun, clouds, rain
/** The sky from y 0 to o.horizon (day in light theme, night in dark; same world). @o W, horizon, sun {x, y, r} | null, id, stars */
export function sky(o = {}) {
  const W = o.W ?? 680, H = o.horizon ?? 400, id = o.id ?? 'ef';
  let s = `<defs><linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.skyTop}"/><stop offset="0.72" style="stop-color:color-mix(in oklab, ${COL.skyTop} 45%, ${COL.skyLow})"/><stop offset="1" style="stop-color:${COL.skyLow}"/></linearGradient>`
    + `<radialGradient id="${id}-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.85"/><stop offset="0.45" style="stop-color:${COL.ray};stop-opacity:0.35"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`
    + `<g data-narr="${o.narr ?? 'sky'}"><rect x="0" y="0" width="${W}" height="${H}" style="fill:url(#${id}-sky)"/>`
    + `<rect x="0" y="${r1(H - 36)}" width="${W}" height="36" ${fill(COL.skyLow, 'opacity:0.55')}/>`;
  if (o.stars !== false) for (let i = 0; i < 26; i++) {
    const x = hash(i) * W, y = hash(i + 50) * H * 0.7, r = 1 + hash(i + 9) * 1.6;
    s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" ${fill('var(--sim-set-star)')}/>`;
  }
  s += '</g>';
  if (o.sun) s += sun(o.sun.x, o.sun.y, o.sun.r ?? 40, { id, narr: o.sun.narr, W });
  return s;
}

/** The Sun: a glow, a disc with a lit side and a shade side and a rim. No face. Needs sky()'s glow gradient (same id). */
export function sun(x, y, r = 40, o = {}) {
  const id = o.id ?? 'ef', R = Math.max(r * 1.2, Math.min(r * 2.6, y + 10, x + 12, (o.W ?? 1e9) - x + 12)), halo = o.glow !== false;
  // o.glow false: the disc alone (no glow, halo or rays; needs no sky() gradient)
  let s = `<g data-narr="${o.narr ?? 'sun'}">` + (halo ? `<circle cx="${x}" cy="${y}" r="${r1(R)}" style="fill:url(#${id}-glow)"/>` : '');
  // radiant halo: three soft rings of fading glow, then short soft rays (o.rays false: none)
  if (halo) for (const [k, a] of [[1.85, 0.12], [1.5, 0.2], [1.22, 0.3]]) s += `<circle cx="${x}" cy="${y}" r="${r1(Math.min(r * k, R))}" ${fill(`color-mix(in oklch, ${COL.rayGlow} 62%, ${COL.rayRim})`, `opacity:${a}`)}/>`;
  if (halo && o.rays !== false) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26, r0 = r * 1.18, r2 = r * (i % 2 ? 1.42 : 1.56), c = Math.cos(a), sn = Math.sin(a);
    s += `<path d="M${r1(x + c * r0)} ${r1(y + sn * r0)}L${r1(x + c * r2)} ${r1(y + sn * r2)}" ${stroke(COL.rayGlow, Math.max(3, r * 0.11), 'opacity:0.75')}/>`;
  }
  return s + `<circle cx="${x}" cy="${y + r * 0.06}" r="${r * 1.03}" ${fill(COL.rayRim, 'opacity:0.55')}/>`
    + `<circle cx="${x - r * 0.04}" cy="${y - r * 0.04}" r="${r * 0.94}" ${fill(COL.sun)}/>`
    + `<circle cx="${x - r * 0.16}" cy="${y - r * 0.16}" r="${r * 0.7}" ${fill(COL.sunLit, 'opacity:0.85')}/>`
    + `<circle cx="${x - r * 0.38}" cy="${y - r * 0.4}" r="${r * 0.2}" ${fill('color-mix(in oklab, var(--sim-warning) 8%, white)', 'opacity:0.9')}/>`
    + sunDay(x, y, r, `${id}-sd${Math.round(x)}x${Math.round(y)}`) + '</g>';
}
/** Day only: a brighter yellow-white disc with a warm rim over the night disc. Masked by --sim-set-sun (white by day,
 *  transparent by night), so the dark theme keeps its own disc untouched. */
function sunDay(x, y, r, mid) {
  // the amber token lifted to a bright yellow (relative oklch keeps its chroma; a mix with white would turn it cream)
  const body = 'oklch(from var(--sim-warning) calc(l + 0.29) c calc(h + 16))';
  const core = 'oklch(from var(--sim-warning) calc(l + 0.35) calc(c * 0.5) calc(h + 16))';
  const rim = 'oklch(from var(--sim-warning) calc(l + 0.1) calc(c * 1.1) calc(h - 14))';
  const m = `<rect x="${r1(x - r * 1.2)}" y="${r1(y - r * 1.2)}" width="${r1(r * 2.4)}" height="${r1(r * 2.4)}" ${fill('var(--sim-set-sun)')}/>`;
  return `<mask id="${mid}" maskUnits="userSpaceOnUse" x="${r1(x - r * 1.3)}" y="${r1(y - r * 1.3)}" width="${r1(r * 2.6)}" height="${r1(r * 2.6)}">${m}${m}${m}</mask>`
    + `<g mask="url(#${mid})"><circle cx="${x}" cy="${y + r * 0.05}" r="${r1(r * 1.04)}" ${fill(rim)}/>`
    + `<circle cx="${x - r * 0.03}" cy="${y - r * 0.03}" r="${r1(r * 0.93)}" ${fill(body)}/>`
    + `<circle cx="${x - r * 0.12}" cy="${y - r * 0.12}" r="${r1(r * 0.72)}" ${fill(core, 'opacity:0.92')}/>`
    + `<circle cx="${x - r * 0.36}" cy="${y - r * 0.38}" r="${r1(r * 0.2)}" ${fill('var(--sim-bg-surface)', 'opacity:0.95')}/></g>`;
}

const PUFFS = {
  cumulus: [[-50, 2, 28], [-22, -16, 34], [14, -22, 38], [46, -4, 28], [0, 4, 32], [-30, 8, 24], [34, 8, 24]],
  tower: [[-46, 8, 30], [-12, 2, 36], [24, 4, 34], [54, 10, 26], [-14, -36, 32], [18, -42, 30], [-4, -74, 30], [16, -96, 26], [-60, -114, 22], [-30, -124, 28], [2, -128, 30], [34, -122, 28], [62, -112, 20]],
};
/** One cloud: kind cumulus | tower (monsoon) | thin. Lit top, shade belly, darker rim. (x, y) = foot centre. */
export function cloud(x, y, s = 1, o = {}) {
  const kind = o.kind ?? 'cumulus', col = o.tone ?? COL.cloud, belly = shade(col, kind === 'tower' ? 62 : 80);
  const T = (dx, dy) => `${r1(x + dx * s)} ${r1(y + dy * s)}`;
  let out = `<g data-narr="${o.narr ?? 'cloud'}"${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>`;
  if (kind === 'thin') {
    for (const [dx, dy, rx] of [[-30, 0, 78], [40, -14, 56], [-60, -18, 40]]) {
      out += `<ellipse cx="${r1(x + dx * s)}" cy="${r1(y + dy * s + 3)}" rx="${r1(rx * s)}" ry="${r1(9 * s)}" ${fill(belly, 'opacity:0.75')}/>`
        + `<ellipse cx="${r1(x + dx * s)}" cy="${r1(y + dy * s)}" rx="${r1(rx * s)}" ry="${r1(8 * s)}" ${fill(col, 'opacity:0.85')}/>`
        + `<ellipse cx="${r1(x + dx * s - 8 * s)}" cy="${r1(y + dy * s - 3 * s)}" rx="${r1(rx * s * 0.6)}" ry="${r1(3 * s)}" ${fill(glossOf(col, 50), 'opacity:0.8')}/>`;
    }
    return out + '</g>';
  }
  const P = PUFFS[kind] ?? PUFFS.cumulus;
  const base = kind === 'tower' ? [-62, -6, 124, 26] : [-70, -4, 140, 22];
  const blob = (dx, dy, k, c) => P.map(([px, py, pr]) => `<circle cx="${r1(x + (px + dx) * s)}" cy="${r1(y + (py + dy) * s)}" r="${r1(pr * s * k)}" ${fill(c)}/>`).join('')
    + `<rect x="${r1(x + (base[0] + dx) * s)}" y="${r1(y + (base[1] + dy) * s)}" width="${r1(base[2] * s * k)}" height="${r1(base[3] * s)}" rx="${r1(11 * s)}" ${fill(c)}/>`;
  out += blob(0, 5, 1.04, shade(col, 64)) + blob(0, 0, 1, belly)
    + P.map(([px, py, pr]) => `<circle cx="${r1(x + (px - pr * 0.12) * s)}" cy="${r1(y + (py - pr * 0.16) * s)}" r="${r1(pr * s * 0.88)}" ${fill(col)}/>`).join('')
    + `<g style="opacity:0.55">` + P.filter((p) => p[1] - p[2] * 0.5 < (kind === 'tower' ? -100 : -10)).map(([px, py, pr]) => `<circle cx="${r1(x + (px - pr * 0.22) * s)}" cy="${r1(y + (py - pr * 0.28) * s)}" r="${r1(pr * s * 0.66)}" ${fill(glossOf(col, 35))}/>`).join('') + '</g>';
  return out + '</g>';
}

/** Still rain or snow streaks in a box (for a rest frame; rainFall moves them). */
export function rain(box, o = {}) {
  const n = o.n ?? 12, col = o.snow ? COL.cloud : COL.water;
  let s = `<g data-narr="${o.narr ?? 'rain'}">`;
  for (let i = 0; i < n; i++) {
    const x = box.x + hash(i + 3) * box.w, y = box.y + hash(i + 17) * (box.h - 20);
    s += o.snow ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.5" ${fill(col, `stroke:${shade(col, 75)};stroke-width:1.5`)}/>` : `<path d="M${r1(x)} ${r1(y)}l-4 16" ${stroke(col, 3.5)}/>`;
  }
  return s + '</g>';
}

// ---------------------------------------------------------------- globe and India
let _globe = null;
/** Load d3, world land and the India layer once (cached). Resolves to null if the data cannot load. */
export function loadGlobe() {
  if (!_globe) _globe = Promise.all([SimGeo.d3(), SimGeo.loadWorld('land'), SimGeo.loadLayer('india')])
    .then(([d3, land, india]) => ({ d3, land, india })).catch(() => null);
  return _globe;
}

/**
 * globe(g, o) -> { svg, at([lon, lat]) -> [x, y] | null }   g: from await loadGlobe() (null: plain sea disc).
 * @o cx, cy, r, lon (78), lat (view latitude, 10), roll (deg the pole leans, 0; 23.5 for the tilt),
 *    sun [lon, lat] (the point under the Sun: draws the night side), lats (array of latitudes), axis (bool),
 *    india (bool: India from the Survey of India layer; then show CREDIT), id
 */
export function globe(g, o = {}) {
  const cx = o.cx ?? 340, cy = o.cy ?? 220, r = o.r ?? 160, id = o.id ?? 'ef', lon = o.lon ?? 78, lat = o.lat ?? 10, roll = o.roll ?? 0;
  let s = `<defs><radialGradient id="${id}-gsea" cx="0.36" cy="0.32" r="0.75"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="0.55" style="stop-color:${COL.sea}"/><stop offset="1" style="stop-color:${shade(COL.sea, 60)}"/></radialGradient>`
    + `<radialGradient id="${id}-glimb" cx="0.42" cy="0.4" r="0.66"><stop offset="0.62" style="stop-color:${COL.night};stop-opacity:0"/><stop offset="1" style="stop-color:${COL.night};stop-opacity:0.55"/></radialGradient>`
    + `<radialGradient id="${id}-ghi" cx="0.3" cy="0.26" r="0.4"><stop offset="0" style="stop-color:${glossOf(COL.seaLit, 30)};stop-opacity:0.55"/><stop offset="1" style="stop-color:${glossOf(COL.seaLit, 30)};stop-opacity:0"/></radialGradient></defs>`
    + `<g data-narr="${o.narr ?? 'globe'}"><ellipse cx="${cx + r * 0.08}" cy="${r1(cy + r * 1.04)}" rx="${r1(r * 0.8)}" ry="${r1(r * 0.12)}" ${fill(shade(COL.rim, 60), 'opacity:0.18')}/>`
    + `<circle cx="${cx}" cy="${cy + 5}" r="${r}" ${fill(shade(COL.sea, 50))}/><circle cx="${cx}" cy="${cy}" r="${r}" style="fill:url(#${id}-gsea)"/>`;
  let at = () => null, visible = () => false, bandSvg = '', oz = null;
  if (g) {
    const proj = g.d3.geoOrthographic().translate([cx, cy]).scale(r).rotate([-lon, -lat, roll]).clipAngle(90);
    const path = g.d3.geoPath(proj), d = (f) => (path(f) || '').replace(/(\.\d)\d+/g, '$1');
    oz = { d3: g.d3, d, proj };
    // at(ll) -> [x, y, visible] (visible: on the near side); visible(ll) alone
    const vis = (ll) => g.d3.geoDistance(ll, [lon, lat]) < Math.PI / 2 - 1e-3;
    at = (ll) => { const p = proj(ll); return p ? [p[0], p[1], vis(ll)] : null; };
    visible = vis;
    if (o.bands) for (const b of o.bands) {
      // a latitude band: two polar caps, even-odd (clipped to the near side by the projection)
      const a0 = Math.min(b.lat0, b.lat1), a1 = Math.max(b.lat0, b.lat1), tn = b.tone === 'High' ? COL.cool : b.tone === 'Low' ? COL.warm : (b.tone ?? COL.cool);
      const cap = (la) => (la >= 90 ? '' : d(g.d3.geoCircle().center([0, 90]).radius(90 - la).precision(2)()));
      bandSvg += `<path data-narr="${b.narr ?? 'band'}" d="${cap(a0)}${cap(a1)}" fill-rule="evenodd" ${fill(`color-mix(in oklab, ${tn} 75%, white)`, `opacity:${b.alpha ?? 0.42}`)}/>`;
    }
    const land = d(g.land);
    s += `<g data-narr="land"><path d="${land}" transform="translate(0 3)" ${fill(shade(COL.land, 66))}/><path d="${land}" ${fill(COL.land, `stroke:${shade(COL.land, 70)};stroke-width:1.6;stroke-linejoin:round`)}/>`
      + `<path d="${land}" transform="translate(-1.2 -1.2)" ${stroke(glossOf(COL.land, 55), 1.2, 'opacity:0.7')}/></g>`;
    if (o.india) s += `<path data-narr="india" d="${d(g.india)}" ${fill('color-mix(in oklab, var(--sim-elev-mid) 55%, var(--sim-strata-1))', `stroke:${COL.ink};stroke-width:1.8;stroke-linejoin:round`)}/>`;
    s += bandSvg;
    for (const ln of o.lons ?? []) {
      const mer = { type: 'LineString', coordinates: Array.from({ length: 37 }, (_, i) => [ln, -90 + i * 5]) };
      s += `<path data-narr="meridian" d="${d(mer)}" ${stroke(glossOf(COL.cool, 45), 1.8, 'opacity:0.7;stroke-dasharray:4 6')}/>`;
    }
    for (const la of o.lats ?? []) {
      const ring = { type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, la]) };
      const eq = la === 0, named = Math.abs(Math.abs(la) - 23.5) < 0.6 || Math.abs(Math.abs(la) - 66.5) < 0.6;
      const id = eq ? 'equator' : named ? (Math.abs(la) < 30 ? 'tropics' : 'polar-circles') : `lat-${Math.abs(la)}${la > 0 ? 'n' : 's'}`;
      s += `<path data-narr="${id}" d="${d(ring)}" ${stroke(eq ? COL.warm : named ? glossOf(COL.cool, 30) : glossOf(COL.ink, 20), eq ? 3.5 : 2.5, eq ? '' : named ? 'stroke-dasharray:9 7' : 'stroke-dasharray:3 6;opacity:0.85')}/>`;
    }
    if (o.sun) {
      // night side: o.night 0..1 = how dark (default 0.6, today's look); a firm terminator with a thin soft edge
      const [sl, sa] = o.sun, anti = [sl + 180, -sa], k = clamp01(o.night ?? 0.6) / 0.6;
      for (const [rad, op] of [[91.5, 0.18], [90.5, 0.22], [89.5, 0.32]]) s += `<path data-narr="night" d="${d(g.d3.geoCircle().center(anti).radius(rad)())}" ${fill(COL.night, `opacity:${r1(op * k * 100) / 100}`)}/>`;
    }
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:url(#${id}-glimb)"/><circle cx="${cx}" cy="${cy}" r="${r}" style="fill:url(#${id}-ghi)"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${r}" ${stroke(shade(COL.sea, 55), 3)}/>`
    + `<path d="M${r1(cx + r * Math.cos(3.6))} ${r1(cy + r * Math.sin(3.6))}A${r} ${r} 0 0 1 ${r1(cx + r * Math.cos(4.9))} ${r1(cy + r * Math.sin(4.9))}" ${stroke(glossOf(COL.seaLit, 40), 3, 'opacity:0.8')}/>`;
  const G = { at, visible, cx, cy, r, lon, lat, roll, _oz: oz };
  if (o.ozone) s += ozoneShell(G, o.ozone);
  if (o.axis) {
    const a = -roll * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a), e = r * 1.28;
    s += `<g data-narr="axis"><path d="M${r1(cx - ux * e)} ${r1(cy - uy * e)}L${r1(cx + ux * e)} ${r1(cy + uy * e)}" ${stroke(shade(COL.rim, 70), 7)}/>`
      + `<path d="M${r1(cx - ux * e)} ${r1(cy - uy * e)}L${r1(cx + ux * e)} ${r1(cy + uy * e)}" ${stroke(COL.ink, 4)}/>`
      + `<circle cx="${r1(cx + ux * e)}" cy="${r1(cy + uy * e)}" r="7" ${fill(COL.ink)}/>`
      + `<path d="M${cx} ${r1(cy - e)}L${cx} ${r1(cy - r * 0.6)}" ${stroke(COL.ink, 2.5, 'stroke-dasharray:6 6;opacity:0.6')}/></g>`;
  }
  return { svg: s + '</g>', ...G };
}

// ---------------------------------------------------------------- wave 5 (L10): ozone shell, smog, acid strip, O2 gauge, fizz, sinking algae
const OZ = 'color-mix(in oklch, var(--sim-series-5) 52%, white)';
const SHINE = 'color-mix(in oklch, var(--sim-ice) 35%, white)', SINK = 'color-mix(in oklab, var(--sim-label) 60%, black)';
const OZ_RIM = 'color-mix(in oklch, var(--sim-series-5) 80%, var(--sim-label))';
/** Arc of a circle (deg, 0 = right, clockwise on screen) as a path d. */
const arcD = (cx, cy, R, a0, a1) => {
  const p = (a) => [cx + R * Math.cos(a * Math.PI / 180), cy + R * Math.sin(a * Math.PI / 180)], A = p(a0), B = p(a1);
  return `M${r1(A[0])} ${r1(A[1])}A${r1(R)} ${r1(R)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${r1(B[0])} ${r1(B[1])}`;
};
/**
 * ozoneShell(G, o) -> markup: the ozone layer round a globe() G as a pale violet shell just outside the limb plus a faint
 * veil over the near side; a hole over the pole (o.pole -90 south | 90 north) is cut out of the veil with a dashed rim and,
 * where the pole lies near the limb, the shell thins there to a dashed arc. Repaint with a smaller hole to show it closing
 * (live: L.shape(key, 'g', { html: ozoneShell(G, { hole }) })). @o hole 0..1 (0 none; 1 = 32 deg round the pole), thin
 * 0..1 (fainter shell), pole, narr ('ozone'; the hole 'ozone-hole'). globe(g, { ozone: o }) calls it for you.
 */
export function ozoneShell(G, o = {}) {
  const { cx, cy, r } = G, hole = clamp01(o.hole ?? 0), thin = clamp01(o.thin ?? 0), k = 1 - 0.55 * thin, pole = o.pole ?? -90;
  const R = r * 1.055, sw = Math.max(6, r * 0.075);
  // where the pole sits on screen: its angle round the centre and how near the limb it is (0 centre, 1 limb)
  let gap = 0, ang = 90;
  if (G._oz && hole > 0) {
    const p = G._oz.proj([0, pole]), dist = p ? Math.hypot(p[0] - cx, p[1] - cy) / r : 0;
    const near = G.visible([0, pole]) ? clamp01((dist - 0.45) / 0.55) : 1;
    if (p && dist > 0.02) ang = Math.atan2(p[1] - cy, p[0] - cx) * 180 / Math.PI;
    gap = hole * 70 * near;
  }
  let s = `<g data-narr="${o.narr ?? 'ozone'}" style="pointer-events:none">`;
  // the shell: a soft halo, the band, a lit inner rim and a darker outer rim (a gap where the hole meets the limb)
  const ring = (rr, col, w, op, extra = '') => (gap > 1
    ? `<path d="${arcD(cx, cy, rr, ang + gap / 2, ang + 360 - gap / 2)}" ${stroke(col, w, `opacity:${r1(op * 100) / 100};${extra}`)}/>`
    : `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rr)}" ${stroke(col, w, `opacity:${r1(op * 100) / 100};${extra}`)}/>`);
  s += ring(R + sw * 0.2, OZ, sw * 2.1, 0.18 * k) + ring(R, OZ, sw, 0.62 * k) + ring(R - sw * 0.42, glossOf(OZ, 50), 2.2, 0.85 * k)
    + ring(R + sw * 0.52, OZ_RIM, 2.4, 0.7 * k);
  if (gap > 1) s += `<path d="${arcD(cx, cy, R, ang - gap / 2, ang + gap / 2)}" ${stroke(OZ_RIM, 2.6, `opacity:${r1(0.8 * k * 100) / 100};stroke-dasharray:7 7`)}/>`;
  // the veil over the near side, the hole cut out of it
  const disc = `M${r1(cx - r)} ${r1(cy)}A${r} ${r} 0 1 0 ${r1(cx + r)} ${r1(cy)}A${r} ${r} 0 1 0 ${r1(cx - r)} ${r1(cy)}Z`;
  const hd = hole > 0 && G._oz ? G._oz.d(G._oz.d3.geoCircle().center([0, pole]).radius(Math.max(1, hole * 32)).precision(2)()) : '';
  s += `<path d="${disc}${hd}" fill-rule="evenodd" ${fill(OZ, `opacity:${r1(0.3 * k * 100) / 100}`)}/>`;
  if (hd) s += `<g data-narr="${o.narrHole ?? 'ozone-hole'}"><path d="${hd}" ${fill('none', `stroke:${OZ};stroke-width:7;opacity:0.35`)}/>`
    + `<path d="${hd}" ${fill('none', `stroke:${OZ_RIM};stroke-width:3;stroke-dasharray:9 7;stroke-linejoin:round`)}/></g>`;
  return s + '</g>';
}

const HAZE = 'color-mix(in oklab, var(--sim-strata-2) 42%, var(--sim-strata-5))';
/**
 * smogHaze(live, key, box, o): a brown-grey haze that GROWS up from the street (box bottom) to o.grow (0..1) of the box
 * height over o.form (3 s), then holds: four soft drifting bands, each with a wavy lit top edge and a shade line under it,
 * fading at the box sides (never a flat rectangle). @o grow (1), form (3), delay, strength 0..1 (0.8: denser), narr
 * ('smog'). Rest frame full after delay + form.
 */
export function smogHaze(live, key, box, o = {}) {
  keep(live, o);
  const t = live.t, st = clamp01(o.strength ?? 0.8), u = easeOut((t - (o.delay ?? 0)) / (o.form ?? 3)), Ht = box.h * clamp01(o.grow ?? 1) * u;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'smog'), gid = `${key.replace(/\W/g, '')}-hz`, bot = box.y + box.h;
  const fade = (c, a) => `<stop offset="0" style="stop-color:${c};stop-opacity:0"/><stop offset="0.12" style="stop-color:${c};stop-opacity:${a}"/><stop offset="0.88" style="stop-color:${c};stop-opacity:${a}"/><stop offset="1" style="stop-color:${c};stop-opacity:0"/>`;
  const defs = live.shape(`${key}:d`, 'defs', { parent: g, html: `<linearGradient id="${gid}f">${fade(HAZE, 1)}</linearGradient><linearGradient id="${gid}l">${fade(glossOf(HAZE, 55), 1)}</linearGradient><linearGradient id="${gid}s">${fade(shade(HAZE, 70), 1)}</linearGradient>` });
  live.attrs(defs, {});
  for (let i = 0; i < 4; i++) {
    const top = bot - Ht * (1 - i * 0.2), amp = 6 + 3 * (i % 2), wl = box.w / (2.2 + i * 0.6), dir = i % 2 ? 1 : -1, sh = dir * t * (9 + 3 * i) + i * 37;
    const pts = [];
    for (let j = 0; j <= 24; j++) { const x = box.x + (j / 24) * box.w; pts.push([x, top + amp * Math.sin(((x + sh) / wl) * TAU) + 3 * Math.sin(((x - sh * 0.6) / (wl * 0.43)) * TAU)]); }
    const edge = polyD(pts), body = `${edge}L${r1(box.x + box.w)} ${r1(bot)}L${r1(box.x)} ${r1(bot)}Z`, on = Ht > 2 ? 1 : 0;
    const op = (0.26 + 0.06 * i) * (0.55 + 0.6 * st) * on;
    live.attrs(live.shape(`${key}:b${i}`, 'path', { parent: g }), { d: body, style: `fill:url(#${gid}f);opacity:${r1(op * 100) / 100}` });
    live.attrs(live.shape(`${key}:s${i}`, 'path', { parent: g }), { d: edge, transform: 'translate(0 7)', style: `fill:none;stroke:url(#${gid}s);stroke-width:7;stroke-linecap:round;opacity:${r1(0.22 * on * 100) / 100}` });
    live.attrs(live.shape(`${key}:l${i}`, 'path', { parent: g }), { d: edge, style: `fill:none;stroke:url(#${gid}l);stroke-width:${i === 0 ? 4 : 3};stroke-linecap:round;opacity:${r1((i === 0 ? 0.42 : 0.18) * (0.6 + 0.4 * st) * on * 100) / 100}` });
  }
}

/**
 * acidStrip(x, y, w, o) static: a rimmed strip shaded from 'less acidic' (left) to 'more acidic' (right), a chunky pointer
 * above it at o.level 0..1, the two words under the ends (26 px; two lines each when the strip is narrow). No numbers.
 * Animate by repainting with a new level (o.part 'pointer' returns the pointer alone; 'strip' the rest). @o level (0.3),
 * h (34), size (26), flip (more acidic on the left), id ('as', unique per svg), narr ('acid').
 */
export function acidStrip(x, y, w, o = {}) {
  const h = o.h ?? 34, size = Math.max(26, o.size ?? 26), id = o.id ?? 'as', flip = !!o.flip, lv = clamp01(o.level ?? 0.3);
  const lo = 'color-mix(in oklab, var(--sim-series-3) 80%, var(--sim-series-7))', mid = 'var(--sim-series-2)', hi = 'var(--sim-series-6)';
  const px = x + (flip ? 1 - lv : lv) * w, py = y - 6;
  const pointer = `<g data-narr="${o.narr ?? 'acid'}-marker" transform="translate(${r1(px)} ${r1(py)})">`
    + `<path d="M-19 -40Q-19 -46 -13 -46L13 -46Q19 -46 19 -40L19 -20L4 -2Q0 2 -4 -2L-19 -20Z" transform="translate(0 4)" ${fill(shade(COL.ink, 60), 'opacity:0.35')}/>`
    + `<path d="M-19 -40Q-19 -46 -13 -46L13 -46Q19 -46 19 -40L19 -20L4 -2Q0 2 -4 -2L-19 -20Z" ${fill('var(--sim-bg-surface)', `stroke:${COL.ink};stroke-width:3.5;stroke-linejoin:round`)}/>`
    + `<path d="M-13 -40L-13 -22L-2 -9" ${stroke(glossOf('var(--sim-bg-surface)', 40), 3, 'stroke-linecap:round;opacity:0.9')}/>`
    + `<path d="M6 -40L13 -40L13 -22" ${stroke(shade('var(--sim-bg-surface)', 80), 3, 'stroke-linecap:round')}/></g>`;
  if (o.part === 'pointer') return pointer;
  const stops = flip ? [hi, mid, lo] : [lo, mid, hi];
  let s = `<g data-narr="${o.narr ?? 'acid'}"><defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="0">`
    + stops.map((c, i) => `<stop offset="${i / 2}" style="stop-color:${c}"/>`).join('') + `</linearGradient>`
    + `<linearGradient id="${id}-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${SHINE};stop-opacity:0.38"/><stop offset="0.45" style="stop-color:${SHINE};stop-opacity:0"/><stop offset="0.7" style="stop-color:${SINK};stop-opacity:0"/><stop offset="1" style="stop-color:${SINK};stop-opacity:0.22"/></linearGradient></defs>`
    + `<rect x="${r1(x)}" y="${r1(y + 5)}" width="${r1(w)}" height="${h}" rx="${h / 2}" ${fill(shade(COL.rim, 60), 'opacity:0.5')}/>`
    + `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${h}" rx="${h / 2}" style="fill:url(#${id}-g)"/>`
    + `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${h}" rx="${h / 2}" style="fill:url(#${id}-v);stroke:${shade(COL.rim, 70)};stroke-width:3"/>`
    + `<path d="M${r1(x + h * 0.5)} ${r1(y + 6)}L${r1(x + w - h * 0.5)} ${r1(y + 6)}" ${stroke(SHINE,2.5, 'stroke-linecap:round;opacity:0.45')}/>`;
  const L = 'less acidic', M = 'more acidic', two = w < textW(L, size) * 2 + 40, tw = (txt) => (two ? txt.replace(' ', '\n') : txt);
  const ty = y + h + 12 + (two ? size * 1.1 : size * 0.74);
  const [a, b] = flip ? [M, L] : [L, M];
  s += tag(x, ty, tw(a), { size, align: 'left' }) + tag(x + w, ty, tw(b), { size, align: 'right' });
  return o.part === 'strip' ? s + '</g>' : s + pointer + '</g>';
}

/**
 * o2Gauge(x, y, h, o) static: a tall glass tube (top centre x, y; height h) on a small stand, blue water filled from the
 * bottom to o.level 0..1 with a few O2 bubbles in it, lit left edge, shade right, rim; blank ticks (no numbers); the word
 * 'Oxygen' under the stand (26 px); o.madeUp adds a 'made-up scale' tag once (o.madeUpSide 'above' | 'left' | 'right').
 * Animate by repainting with a new level. @o level (0.7), w (tube width, max(34, 0.17 h)), size (26), label ('Oxygen'),
 * id ('og'), narr ('oxygen').
 */
export function o2Gauge(x, y, h, o = {}) {
  const lv = clamp01(o.level ?? 0.7), tw = o.w ?? Math.max(34, h * 0.17), size = Math.max(26, o.size ?? 26), X = x - tw / 2, bot = y + h;
  const glass = 'color-mix(in oklab, var(--sim-ice) 40%, var(--sim-bg-surface))', liq = `color-mix(in oklab, var(--sim-oxygen) 55%, ${COL.water})`, base = 'color-mix(in oklab, var(--sim-strata-3) 70%, var(--sim-strata-5))';
  const inset = 5, lh = (h - inset * 2) * lv, ly = bot - inset - lh, rx = tw / 2;
  let s = `<g data-narr="${o.narr ?? 'oxygen'}">`
    // stand: a rounded slab with a lit top
    + `<rect x="${r1(x - tw * 1.15)}" y="${r1(bot - 4 + 5)}" width="${r1(tw * 2.3)}" height="18" rx="9" ${fill(shade(base, 55))}/>`
    + `<rect x="${r1(x - tw * 1.15)}" y="${r1(bot - 4)}" width="${r1(tw * 2.3)}" height="18" rx="9" ${fill(base, `stroke:${shade(base, 55)};stroke-width:2.5`)}/>`
    + `<rect x="${r1(x - tw * 1.0)}" y="${r1(bot - 1)}" width="${r1(tw * 1.6)}" height="4" rx="2" ${fill(glossOf(base, 40), 'opacity:0.8')}/>`
    // glass back, liquid, meniscus, shade side
    + `<rect x="${r1(X)}" y="${r1(y)}" width="${r1(tw)}" height="${r1(h)}" rx="${r1(rx)}" ${fill(glass, 'opacity:0.85')}/>`;
  if (lh > 1) {
    s += `<rect x="${r1(X + inset)}" y="${r1(ly)}" width="${r1(tw - inset * 2)}" height="${r1(lh)}" rx="${r1(Math.min(rx - inset, lh / 2))}" ${fill(liq)}/>`
      + `<rect x="${r1(x + tw * 0.08)}" y="${r1(ly + 4)}" width="${r1(tw * 0.34 - inset)}" height="${r1(Math.max(0, lh - 8))}" rx="4" ${fill(shade(liq, 72), 'opacity:0.6')}/>`
      + `<ellipse cx="${r1(x)}" cy="${r1(ly + 2)}" rx="${r1(tw / 2 - inset)}" ry="4" ${fill(glossOf(liq, 45), `stroke:${shade(liq, 70)};stroke-width:1.5`)}/>`;
    // a few O2 bubbles (fixed spots inside the liquid)
    for (let i = 0; i < 4; i++) {
      const by = bot - inset - lh * (0.15 + 0.22 * i), bx = x + (hash(i + 3) - 0.5) * (tw - inset * 2 - 12), br = 3.5 + 2 * hash(i + 8);
      if (by > ly + br + 4) s += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(br)}" ${fill(glossOf(liq, 50), `stroke:${shade('var(--sim-oxygen)', 70)};stroke-width:1.5`)}/><circle cx="${r1(bx - br * 0.35)}" cy="${r1(by - br * 0.35)}" r="${r1(br * 0.3)}" ${fill(SHINE,'opacity:0.8')}/>`;
    }
  }
  for (let i = 1; i <= 4; i++) { const ty = bot - inset - (h - inset * 2) * i / 5; s += `<path d="M${r1(X + tw - 3)} ${r1(ty)}L${r1(X + tw - 12)} ${r1(ty)}" ${stroke(shade(COL.rim, 70), 2.5, 'stroke-linecap:round;opacity:0.7')}/>`; }
  // rim, lit left edge, top lip
  s += `<rect x="${r1(X)}" y="${r1(y)}" width="${r1(tw)}" height="${r1(h)}" rx="${r1(rx)}" ${fill('none', `stroke:${shade(COL.rim, 62)};stroke-width:3.5`)}/>`
    + `<path d="M${r1(X + 6)} ${r1(y + rx)}L${r1(X + 6)} ${r1(bot - rx)}" ${stroke(SHINE,4, 'stroke-linecap:round;opacity:0.6')}/>`
    + `<rect x="${r1(X - 4)}" y="${r1(y - 4)}" width="${r1(tw + 8)}" height="10" rx="5" ${fill(glass, `stroke:${shade(COL.rim, 62)};stroke-width:3`)}/>`;
  const lab = o.label ?? 'Oxygen';
  if (lab) s += tag(x, bot + 24 + size * 0.74, lab, { size, tone: 'var(--sim-oxygen)' });
  if (o.madeUp) {
    const side = o.madeUpSide ?? 'above', mw = textW('made-up scale', 22) + 16;
    const [mx, my, al] = side === 'left' ? [X - 10, y + h * 0.3, 'right'] : side === 'right' ? [X + tw + 10, y + h * 0.3, 'left'] : [x, y - 30, undefined];
    s += tag(mx, my, 'made-up scale', { size: 22, align: al, w: mw - 22 });
  }
  return s + '</g>';
}

/**
 * fizz(live, key, box, o): bubbles rising and popping inside a box (a soda bottle neck, a water column): each bubble
 * grows a little as it rises and pops at the top (a small ring and two flecks). @o n (bubbles a period: 3 few, 10 many),
 * period (2.4), r (5), col (water tint), narr ('fizz').
 */
export function fizz(live, key, box, o = {}) {
  keep(live, o);
  const t = live.t, n = Math.max(1, Math.min(14, o.n ?? 5)), per = o.period ?? 2.4, R = o.r ?? 6.5, col = o.col ?? glossOf(COL.water, 40);
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'fizz'), top = box.y + R * 2, bot = box.y + box.h - R;
  for (let j = 0; j < 14; j++) {
    const ph = (((t / per + (j + 0.37 * hash(j)) / n) % 1) + 1) % 1, on = j < n;
    const x0 = box.x + box.w * (0.18 + 0.64 * hash(j + 11)), x = x0 + 4 * Math.sin(t * 3 + j * 1.9) * ph;
    const rise = clamp01(ph / 0.86), y = bot - (bot - top) * rise, r = R * (0.6 + 0.5 * rise);
    const pop = clamp01((ph - 0.86) / 0.14);
    const html = `<circle r="${r1(r)}" ${fill(col, `stroke:${shade(COL.water, 62)};stroke-width:1.6;opacity:${r1((1 - pop) * 100) / 100}`)}/>`
      + `<circle cx="${r1(-r * 0.35)}" cy="${r1(-r * 0.35)}" r="${r1(r * 0.32)}" ${fill(SHINE,`opacity:${r1(0.85 * (1 - pop) * 100) / 100}`)}/>`
      + (pop > 0 ? `<circle r="${r1(r + 7 * pop)}" ${stroke(shade(COL.water, 62), 1.8, `opacity:${r1((1 - pop) * 100) / 100}`)}/>`
        + `<circle cx="${r1(-6 - 5 * pop)}" cy="${r1(-5 - 7 * pop)}" r="1.8" ${fill(col, `opacity:${r1((1 - pop) * 100) / 100}`)}/><circle cx="${r1(6 + 5 * pop)}" cy="${r1(-5 - 8 * pop)}" r="1.8" ${fill(col, `opacity:${r1((1 - pop) * 100) / 100}`)}/>` : '');
    live.attrs(live.shape(`${key}:b${j}`, 'g', { parent: g, html: on ? html : '' }), { transform: `translate(${r1(x)} ${r1(y)})`, style: `opacity:${on ? r1(clamp01(ph / 0.06) * 100) / 100 : 0}` });
  }
}

/**
 * sinkFall(live, key, box, o): dead algae: green specks drift DOWN from the top of a water box, swaying, and settle on
 * its floor in a thin lumpy layer that thickens over o.settle (6 s) then holds. @o n (9), tone ('algae' | colour),
 * period (5), settle (6), layer (10 px at full), narr ('sinking'). Rest frame: specks spread down the box + the layer.
 */
export function sinkFall(live, key, box, o = {}) {
  keep(live, o);
  const t = live.t, n = o.n ?? 9, per = o.period ?? 5, col = !o.tone || o.tone === 'algae' ? 'color-mix(in oklab, var(--sim-chloro) 62%, var(--sim-strata-4))' : o.tone;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'sinking'), bot = box.y + box.h, lay = (o.layer ?? 10) * (0.35 + 0.65 * easeOut(t / (o.settle ?? 6)));
  // the settled layer on the floor: lumpy top, lit edge, shade under
  const pts = [];
  for (let j = 0; j <= 20; j++) { const x = box.x + (j / 20) * box.w; pts.push([x, bot - lay * (0.7 + 0.3 * Math.sin(j * 1.7 + 0.5) * Math.sin(j * 0.6))]); }
  const top = polyD(pts);
  live.attrs(live.shape(`${key}:ly`, 'path', { parent: g }), { d: `${top}L${r1(box.x + box.w)} ${r1(bot)}L${r1(box.x)} ${r1(bot)}Z`, style: `fill:${col};stroke:${shade(col, 60)};stroke-width:2` });
  live.attrs(live.shape(`${key}:ll`, 'path', { parent: g }), { d: top, transform: 'translate(0 1.5)', style: `fill:none;stroke:${glossOf(col, 45)};stroke-width:2.5;stroke-linecap:round;opacity:0.8` });
  const speck = (s) => `<path d="M${-6 * s} ${-1 * s}Q${-4 * s} ${-5 * s} ${1 * s} ${-4 * s}Q${7 * s} ${-3 * s} ${6 * s} ${1 * s}Q${4 * s} ${5 * s} ${-1 * s} ${4 * s}Q${-7 * s} ${3 * s} ${-6 * s} ${-1 * s}Z" ${fill(col, `stroke:${shade(col, 58)};stroke-width:1.6`)}/>`
    + `<path d="M${-3.5 * s} ${-2.2 * s}Q${-1 * s} ${-3.6 * s} ${2 * s} ${-2.6 * s}" ${stroke(glossOf(col, 50), 1.6 * s, 'stroke-linecap:round')}/>`;
  for (let j = 0; j < n; j++) {
    const ph = (((t / per + (j + 0.5) / n) % 1) + 1) % 1, x0 = box.x + box.w * (0.08 + 0.84 * hash(j + 31));
    const x = x0 + 12 * Math.sin(t * 1.3 + j * 2.1) * (0.4 + ph * 0.6), y = box.y + 8 + (box.h - 8 - lay - 4) * ph;
    const op = clamp01(ph / 0.08) * clamp01((1 - ph) / 0.08), s = (o.s ?? 1.6) * (1 + 0.4 * hash(j + 5));
    live.attrs(live.shape(`${key}:k${j}`, 'g', { parent: g, html: speck(s) }), { transform: `translate(${r1(x)} ${r1(y)}) rotate(${Math.round(hash(j) * 360 + 40 * Math.sin(t + j))})`, style: `opacity:${r1(op * 100) / 100}` });
  }
}

/**
 * ozoneBand(x, y0, y1, w, o) static: the ozone layer as a pale violet band across a sky column (no layerColumn needed):
 * soft top and bottom, three faint wavy lines, optional O3 pills in it. Pair it with uvRays(..., { stopY: (y0 + y1) / 2,
 * band: { y0, y1 }, W }). @o pills (0: none; n O3 pills spread along it), id ('ob', unique per svg), alpha, narr ('ozone').
 */
export function ozoneBand(x, y0, y1, w, o = {}) {
  const id = o.id ?? 'ob', hh = y1 - y0, n = o.pills ?? 0;
  let s = `<g data-narr="${o.narr ?? 'ozone'}"${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}><defs><linearGradient id="${id}-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-series-5);stop-opacity:0"/><stop offset="0.3" style="stop-color:var(--sim-series-5);stop-opacity:0.5"/><stop offset="0.7" style="stop-color:var(--sim-series-5);stop-opacity:0.5"/><stop offset="1" style="stop-color:var(--sim-series-5);stop-opacity:0"/></linearGradient></defs>`
    + `<rect x="${r1(x)}" y="${r1(y0)}" width="${r1(w)}" height="${r1(hh)}" style="fill:url(#${id}-o)"/>`;
  for (let k = 0; k < 3; k++) { const yy = y0 + hh * (0.3 + k * 0.2); let d = `M${r1(x)} ${r1(yy)}`; for (let j = 1; j <= 8; j++) d += `Q${r1(x + (j - 0.5) * w / 8)} ${r1(yy + (j % 2 ? -4 : 4))} ${r1(x + j * w / 8)} ${r1(yy)}`; s += `<path d="${d}" ${stroke(glossOf('var(--sim-series-5)', 45), 2, 'opacity:0.55')}/>`; }
  for (let i = 0; i < n; i++) s += pill('O3', x + w * (i + 0.5) / n, y0 + hh * (0.5 + (i % 2 ? 0.08 : -0.08)), { narr: 'pill-o3' });
  return s + '</g>';
}

/** India from the Survey of India layer in a rimmed box, with its credit inside. geo: await loadIndia().
 *  @o extent [[lon0, lat0], [lon1, lat1]], inner(v) -> markup drawn on the map (v.at, v.line), credit { size }, narr */
export function indiaInset(geo, box, o = {}) {
  if (!geo) return `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="16" ${fill(COL.sea, `stroke:${COL.rim};stroke-width:3`)}/>`;
  const ext = typeof o.extent === 'string' ? EXTENTS[o.extent] : o.extent;
  const v = indiaView(geo, box, ext ?? EXTENTS.india);
  // v.patch(points [[lon, lat]...] | region name, o): a tinted closed area clipped to India (a desert patch).
  v.patch = (pts, po = {}) => {
    const P = (typeof pts === 'string' ? REGIONS[pts] : pts).map(v.at), cid = `${v.id}-${po.id ?? 'pt'}`, tone = po.tone ?? 'var(--sim-strata-1)';
    let d = ''; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; d += `${i ? '' : `M${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`}Q${r1(q[0])} ${r1(q[1])} ${r1((q[0] + P[(i + 2) % P.length][0]) / 2)} ${r1((q[1] + P[(i + 2) % P.length][1]) / 2)}`; });
    let dots = ''; const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), wx = Math.max(...xs) - x0, hy = Math.max(...ys) - y0;
    for (let i = 0; i < 14; i++) dots += `<path d="M${r1(x0 + hash(i + 40) * wx)} ${r1(y0 + hash(i + 70) * hy)}q4 -4 8 0" ${stroke(shade(tone, 62), 2, 'opacity:0.7')}/>`;
    return `<g data-narr="${po.narr ?? 'region'}"><defs><clipPath id="${cid}c"><path d="${v.india}"/></clipPath><clipPath id="${cid}r"><path d="${d}Z"/></clipPath></defs>`
      + `<g clip-path="url(#${cid}c)"><path d="${d}Z" ${fill(tone, `opacity:${po.alpha ?? 0.85};stroke:${shade(tone, 55)};stroke-width:2.5;stroke-dasharray:${po.dash ?? '7 5'}`)}/>`
      + `<g clip-path="url(#${cid}r)">${dots}</g></g></g>`;
  };
  const regions = (o.regions ?? []).map((rg) => v.patch(rg.points ?? rg.name, rg)).join('');
  return `<g data-narr="${o.narr ?? 'india'}">${mapSvg(v, o)}${regions}${o.inner ? o.inner(v) : ''}${mapEnd(v)}${creditFit(box, o.credit ?? {})}</g>`;
}
/** Map windows: india (whole), northWest (Thar and Punjab), south, east. Pass the name or [[lon0, lat0], [lon1, lat1]]. */
export const EXTENTS = { india: [[64, 5], [100, 37]], northWest: [[67, 22], [80, 33]], south: [[72, 7], [86, 20]], east: [[84, 20], [97, 29]] };
/** Named region outlines [lon, lat] for v.patch / o.regions: thar (the Thar desert, Rajasthan). */
export const REGIONS = { thar: [[69.6, 26.6], [70.4, 28.4], [72.0, 29.6], [73.8, 29.8], [75.2, 28.8], [75.0, 27.1], [74.0, 25.8], [72.6, 24.8], [71.1, 24.5], [70.1, 25.3]] };
/** The credit plate inside the box's bottom corner, 15 px minimum; wraps to two lines when one would not fit.
 *  o: size (15), side 'right' | 'left'. Text content stays exactly CREDIT. */
function creditFit(box, o = {}) {
  const size = Math.max(15, o.size ?? 15), one = Math.round(CREDIT.length * size * 0.5) + 16, room = box.w - 12;
  if (one <= room && !o.lines) return creditSvg({ box }, { size, ...(o.side === 'left' ? { x: box.x + 6 + one } : {}) });
  const cut = CREDIT.indexOf(': ') + 2, a = CREDIT.slice(0, cut), b = CREDIT.slice(cut);
  const w = Math.round(Math.max(a.length, b.length) * size * 0.5) + 16, h = Math.round(size * 2.6);
  const x = o.side === 'left' ? box.x + 6 : box.x + box.w - 6 - w, y = box.y + box.h - 6 - h;
  return `<g><rect x="${r1(x)}" y="${r1(y)}" width="${w}" height="${h}" rx="8" style="fill:var(--sim-bg-surface);opacity:0.92"/>`
    + `<text x="${r1(x + w / 2)}" y="${r1(y + size * 1.15)}" text-anchor="middle" style="font:700 ${size}px var(--sim-font);fill:var(--sim-label)">`
    + `<tspan>${a}</tspan><tspan x="${r1(x + w / 2)}" dy="${r1(size * 1.15)}">${b}</tspan></text></g>`;
}

// ---------------------------------------------------------------- pills, bacteria, plankton, tags, parcel
const PILL_TONE = {
  CO2: 'var(--sim-co2)', O2: 'var(--sim-oxygen)', N2: 'var(--sim-series-3)', NH3: 'var(--sim-series-4)', NH4: 'var(--sim-series-4)',
  NO2: 'var(--sim-series-8)', NO3: 'var(--sim-series-2)', H2O: 'var(--sim-water)', CH4: 'var(--sim-series-7)', C: 'var(--sim-strata-3)',
  // wave 5: ozone, its own fuchsia (between pink and violet): apart from O2 blue and CO2 violet
  O3: 'color-mix(in oklch, var(--sim-series-4) 72%, var(--sim-series-5))',
};
/** Formula text -> { html (tspans), w }: digits after a letter are subscripts, a trailing + or - is a superscript. */
export function formula(f, size = 26) {
  const parts = [];
  for (let i = 0; i < f.length; i++) {
    const ch = f[i];
    if (/\d/.test(ch) && i > 0) parts.push(['sub', ch]);
    else if ((ch === '-' || ch === '+') && i === f.length - 1) parts.push(['sup', ch === '-' ? '&#8722;' : '+']);
    else parts.push(['n', ch]);
  }
  let cur = 0, w = 0, html = '';
  for (const [k, ch] of parts) {
    const target = k === 'sub' ? size * 0.2 : k === 'sup' ? -size * 0.42 : 0, fs = k === 'n' ? size : k === 'sub' ? size * 0.8 : size * 0.68;
    html += `<tspan dy="${r1(target - cur)}" style="font-size:${r1(fs)}px">${ch}</tspan>`;
    cur = target; w += fs * (k === 'n' ? 0.64 : k === 'sub' ? 0.56 : 0.62);
  }
  return { html, w };
}
/** A molecule pill centred on (x, y): CO2, O2, N2, NH3, NO2-, NO3-, H2O, CH4. @o size (26, the floor), tone, alpha, narr */
export function pill(f, x, y, o = {}) {
  const size = Math.max(26, o.size ?? 26), { html, w } = formula(f, size), col = o.tone ?? PILL_TONE[f.replace(/[+-]$/, '')] ?? 'var(--sim-series-5)';
  const W = w + size * 0.9, H = size * 1.42, X = x - W / 2, Y = y - H / 2;
  return `<g data-narr="${o.narr ?? 'pill-' + f.replace(/[+-]$/, '').toLowerCase()}"${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>`
    + `<rect x="${r1(X)}" y="${r1(Y + 4)}" width="${r1(W)}" height="${r1(H)}" rx="${r1(H / 2)}" ${fill(shade(col, 60))}/>`
    + `<rect x="${r1(X)}" y="${r1(Y)}" width="${r1(W)}" height="${r1(H)}" rx="${r1(H / 2)}" ${fill(`color-mix(in oklab, ${col} 30%, var(--sim-bg-surface))`, `stroke:${col};stroke-width:3`)}/>`
    // gloss: a short thin bar hugging the top rim, well above the letters (a 4 px bar at Y + 4 touched the caps in dark)
    + `<rect x="${r1(X + H * 0.5)}" y="${r1(Y + 3)}" width="${r1(Math.max(4, W - H * 1.1))}" height="2.6" rx="1.3" ${fill(glossOf(col, 30), 'opacity:0.42')}/>`
    + `<text x="${r1(X + size * 0.45)}" y="${r1(y + size * 0.34)}" style="font:700 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${html}</text></g>`;
}
/** Width of a pill in design px (for laying out rows). */
export const pillW = (f, size = 26) => formula(f, Math.max(26, size)).w + Math.max(26, size) * 0.9;

/** A bacterium, no face. kind rod (default) | oval | curved (short bent rod) | chain (three short rods in a row).
 *  Shade body, lit side up-left (stays up-left whatever the angle), rim, gloss, a few grains. @o len (46), angle (deg),
 *  tone (species tint), tail (true: a short wavy flagellum at the back end), narr ('bacteria') */
export const BACT_TONES = ['color-mix(in oklab, var(--sim-series-3) 65%, var(--sim-strata-1))', 'color-mix(in oklab, var(--sim-series-4) 70%, var(--sim-strata-1))',
  'color-mix(in oklab, var(--sim-series-7) 60%, var(--sim-strata-1))', 'color-mix(in oklab, var(--sim-series-2) 60%, var(--sim-strata-1))'];
export function bacterium(x, y, o = {}) {
  const L = o.len ?? 46, kind = o.kind ?? 'rod', col = o.tone ?? BACT_TONES[0], ang = o.angle ?? 0;
  const h = kind === 'oval' ? L * 0.66 : kind === 'chain' ? L * 0.24 : L * 0.4;
  // centre lines (each drawn as a thick round-capped stroke)
  const runs = [];
  if (kind === 'curved') runs.push(`M${r1(-L / 2 + h / 2)} ${r1(h * 0.2)}Q0 ${r1(-L * 0.2)} ${r1(L / 2 - h / 2)} ${r1(h * 0.2)}`);
  else if (kind === 'chain') { const sl = L * 0.32, gap = L * 0.04; for (let k = -1; k <= 1; k++) { const cx = k * (sl + gap), cy = k * k * L * 0.04; runs.push(`M${r1(cx - (sl - h) / 2)} ${r1(cy)}L${r1(cx + (sl - h) / 2)} ${r1(cy)}`); } }
  else { const hl = Math.max(0.5, (L - h) / 2); runs.push(`M${r1(-hl)} 0L${r1(hl)} 0`); }
  // lit offset, counter-rotated so the light stays top-left on screen
  const ra = -ang * Math.PI / 180, ox = -0.1 * h, oy = -0.17 * h, lx = r1(ox * Math.cos(ra) - oy * Math.sin(ra)), ly = r1(ox * Math.sin(ra) + oy * Math.cos(ra));
  const sx = r1(3 * Math.sin(ra)), sy = r1(3 * Math.cos(ra));
  const P = (d, c, w, extra = '') => `<path d="${d}" style="fill:none;stroke:${c};stroke-width:${r1(w)};stroke-linecap:round;stroke-linejoin:round${extra}"/>`;
  let s = `<g data-narr="${o.narr ?? 'bacteria'}" transform="translate(${r1(x)} ${r1(y)}) rotate(${ang})">`;
  if (o.tail) s += `<path d="M${r1(-L / 2 + 2)} 0c${r1(-L * 0.12)} ${r1(-h * 0.5)} ${r1(-L * 0.18)} ${r1(h * 0.5)} ${r1(-L * 0.3)} 0s${r1(-L * 0.18)} ${r1(h * 0.5)} ${r1(-L * 0.3)} 0" ${stroke(shade(col, 60), 2, 'opacity:0.8;stroke-linecap:round')}/>`;
  for (const d of runs) s += `<g transform="translate(${sx} ${sy})">${P(d, shade(col, 52), h + 4, ';opacity:0.45')}</g>`;
  for (const d of runs) s += P(d, shade(col, 58), h + 4);
  for (const d of runs) s += P(d, shade(col, 82), h);
  for (const d of runs) s += `<g transform="translate(${lx} ${ly})">${P(d, col, h * 0.62)}</g>`;
  for (const d of runs) s += `<g transform="translate(${r1(lx * 1.9)} ${r1(ly * 1.9)})">${P(d, glossOf(col, 28), Math.max(2, h * 0.14), ';opacity:0.85;stroke-dasharray:' + r1(L * 0.22) + ' ' + r1(L * 2))}</g>`;
  if (kind !== 'chain') for (const [gx, gy] of [[-0.18, 0.12], [0.12, 0.18], [0.26, -0.02]]) s += `<circle cx="${r1(gx * L * (kind === 'oval' ? 0.6 : 1))}" cy="${r1(gy * h + (kind === 'curved' ? -L * 0.12 : 0))}" r="${r1(Math.max(1.6, h * 0.09))}" ${fill(shade(col, 66), 'opacity:0.7')}/>`;
  return s + '</g>';
}
const DIATOM = 'color-mix(in oklab, var(--sim-chloro) 40%, var(--sim-strata-1))';
const SHELL = 'color-mix(in oklab, var(--sim-strata-1) 40%, var(--sim-ice))';
/** A plankton cell. kind diatom (round glass shell, amber-green, radial ribs, pores, golden chloroplasts, lit rim)
 *  | cell (green oval, soft nucleus patch, grains, a short flagellum) | shell (tiny coiled marine shell). @o r (14), angle, narr */
export function plankton(x, y, o = {}) {
  const r = o.r ?? 14, kind = o.kind ?? 'diatom';
  let s = `<g data-narr="${o.narr ?? 'plankton'}" transform="translate(${r1(x)} ${r1(y)}) rotate(${o.angle ?? 0})">`;
  if (kind === 'cell') {
    const col = 'var(--sim-chloro)', body = `color-mix(in oklab, ${col} 62%, var(--sim-ice))`, rx = r * 1.3, ry = r * 0.82;
    s += `<path d="M${r1(rx - 1)} 0c${r1(r * 0.4)} ${r1(-r * 0.3)} ${r1(r * 0.5)} ${r1(r * 0.3)} ${r1(r * 0.9)} 0" ${stroke(shade(col, 60), 1.8, 'stroke-linecap:round;opacity:0.85')}/>`
      + `<ellipse cx="0" cy="2.5" rx="${r1(rx)}" ry="${r1(ry)}" ${fill(shade(col, 52), 'opacity:0.5')}/>`
      + `<ellipse cx="0" cy="0" rx="${r1(rx)}" ry="${r1(ry)}" ${fill(shade(body, 80), `stroke:${shade(col, 60)};stroke-width:2`)}/>`
      + `<ellipse cx="${r1(-r * 0.12)}" cy="${r1(-r * 0.1)}" rx="${r1(rx * 0.84)}" ry="${r1(ry * 0.76)}" ${fill(body)}/>`;
    for (const [dx, dy] of [[-0.6, 0.1], [-0.15, 0.35], [0.55, 0.2], [-0.35, -0.3]]) s += `<ellipse cx="${r1(dx * r)}" cy="${r1(dy * r)}" rx="${r1(r * 0.2)}" ry="${r1(r * 0.13)}" ${fill(col, 'opacity:0.9')}/>`;
    // nucleus: a soft darker-green patch (no rim, no glint: never an eye)
    s += `<ellipse cx="${r1(r * 0.3)}" cy="${r1(-r * 0.04)}" rx="${r1(r * 0.36)}" ry="${r1(r * 0.26)}" transform="rotate(-14 ${r1(r * 0.3)} ${r1(-r * 0.04)})" ${fill(`color-mix(in oklab, ${shade(col, 70)} 70%, ${body})`, 'opacity:0.55')}/>`
      + `<ellipse cx="${r1(-r * 0.55)}" cy="${r1(-r * 0.42)}" rx="${r1(r * 0.36)}" ry="${r1(r * 0.12)}" transform="rotate(-18 ${r1(-r * 0.55)} ${r1(-r * 0.42)})" ${fill(glossOf(col, 20), 'opacity:0.9')}/>`;
  } else if (kind === 'shell') {
    const col = SHELL;
    s += `<circle cx="0" cy="2.5" r="${r1(r)}" ${fill(shade(col, 55), 'opacity:0.5')}/>`
      + `<circle cx="0" cy="0" r="${r1(r)}" ${fill(shade(col, 80), `stroke:${shade(col, 55)};stroke-width:2`)}/>`
      + `<circle cx="${r1(-r * 0.1)}" cy="${r1(-r * 0.1)}" r="${r1(r * 0.84)}" ${fill(col)}/>`;
    const sp = [];
    for (let k = 0; k <= 30; k++) { const a = k * 0.42, rr = r * 0.82 * Math.exp(-0.16 * a); sp.push(`${r1(Math.cos(a) * rr)} ${r1(Math.sin(a) * rr)}`); }
    s += `<path d="M${sp.join('L')}" ${stroke(shade(col, 58), 2, 'stroke-linecap:round')}/>`;
    for (let k = 0; k < 9; k++) { const a = k * 0.62 + 0.3, ro = r * 0.82 * Math.exp(-0.16 * a), ri = r * 0.82 * Math.exp(-0.16 * (a + TAU)); s += `<path d="M${r1(Math.cos(a) * ri)} ${r1(Math.sin(a) * ri)}L${r1(Math.cos(a) * ro)} ${r1(Math.sin(a) * ro)}" ${stroke(shade(col, 70), 1.2, 'opacity:0.8')}/>`; }
    s += `<ellipse cx="${r1(-r * 0.42)}" cy="${r1(-r * 0.5)}" rx="${r1(r * 0.3)}" ry="${r1(r * 0.12)}" transform="rotate(-30 ${r1(-r * 0.42)} ${r1(-r * 0.5)})" ${fill(glossOf(col, 20), 'opacity:0.9')}/>`;
  } else {
    const col = DIATOM, glass = `color-mix(in oklab, ${col} 58%, var(--sim-ice))`, rib = shade(col, 78);
    s += `<circle cx="0" cy="2.5" r="${r1(r)}" ${fill(shade(col, 52), 'opacity:0.5')}/>`
      + `<circle cx="0" cy="0" r="${r1(r)}" ${fill(shade(glass, 80), `stroke:${shade(col, 56)};stroke-width:2.2`)}/>`
      + `<circle cx="${r1(-r * 0.07)}" cy="${r1(-r * 0.07)}" r="${r1(r * 0.86)}" ${fill(glass)}/>`
      + `<circle cx="0" cy="0" r="${r1(r * 0.62)}" ${stroke(rib, 1.3, 'opacity:0.75')}/>`;
    for (const [dx, dy, rr] of [[-0.3, 0.22, 0.26], [0.28, 0.18, 0.22], [0.05, -0.32, 0.2]]) s += `<circle cx="${r1(dx * r)}" cy="${r1(dy * r)}" r="${r1(rr * r)}" ${fill('color-mix(in oklab, var(--sim-strata-3) 45%, var(--sim-chloro))', 'opacity:0.72')}/>`;
    for (let k = 0; k < 14; k++) {
      const a = k * TAU / 14, b = a + TAU / 28;
      s += `<path d="M${r1(Math.cos(a) * r * 0.2)} ${r1(Math.sin(a) * r * 0.2)}L${r1(Math.cos(a) * r * 0.84)} ${r1(Math.sin(a) * r * 0.84)}" ${stroke(rib, 1.1, 'opacity:0.7')}/>`
        + `<circle cx="${r1(Math.cos(b) * r * 0.74)}" cy="${r1(Math.sin(b) * r * 0.74)}" r="${r1(Math.max(0.9, r * 0.055))}" ${fill(rib, 'opacity:0.8')}/>`;
    }
    s += `<circle cx="0" cy="0" r="${r1(r * 0.17)}" ${fill(glossOf(glass, 35), `stroke:${rib};stroke-width:1.2`)}/>`
      + `<path d="M${r1(-r * 0.78)} ${r1(-r * 0.05)}A${r1(r * 0.78)} ${r1(r * 0.78)} 0 0 1 ${r1(-r * 0.05)} ${r1(-r * 0.78)}" ${stroke(glossOf(glass, 15), Math.max(2, r * 0.14), 'stroke-linecap:round;opacity:0.95')}/>`;
  }
  return s + '</g>';
}
/** school(x, y, w, h, n, seed): a still spread of mixed plankton (diatoms, green cells, every fifth a shell) in a water
 *  box, seeded, no overlaps. @o r [rMin, rMax] ([14, 21]), narr ('plankton') */
export function school(x, y, w, h, n = 10, seed = 1, o = {}) {
  const [ra, rb] = o.r ?? [14, 21], cols = Math.max(1, Math.round(Math.sqrt(n * w / h))), rows = Math.ceil(n / cols), cw = w / cols, ch = h / rows;
  let s = `<g data-narr="${o.narr ?? 'plankton'}">`;
  for (let i = 0; i < n; i++) {
    const c = i % cols, rw = Math.floor(i / cols), hz = (k) => hash(seed * 31 + i * 7 + k);
    const r = ra + (rb - ra) * hz(1), kind = i % 5 === 4 ? 'shell' : hz(2) < 0.5 ? 'diatom' : 'cell', rk = kind === 'shell' ? r * 0.75 : r;
    const mx = Math.max(0, cw / 2 - rk * 1.4), my = Math.max(0, ch / 2 - rk * 1.1);
    s += plankton(x + (c + 0.5) * cw + (hz(3) - 0.5) * 2 * mx, y + (rw + 0.5) * ch + (hz(4) - 0.5) * 2 * my, { kind, r: rk, angle: Math.round(hz(5) * 360), narr: o.narr ?? 'plankton' });
  }
  return s + '</g>';
}
/** A pressure word on the ground: 'High' (blue) or 'Low' (red), with a ground shadow. (x, y) = ground point. */
export function pressureTag(x, y, word, o = {}) {
  const hi = /^h/i.test(word), col = hi ? COL.cool : COL.warm, size = o.size ?? 28, ink = `color-mix(in oklab, ${col} 55%, var(--sim-label))`;
  return `<g data-narr="${o.narr ?? (hi ? 'high' : 'low')}"><ellipse cx="${x}" cy="${y}" rx="${textW(word, size) * 0.7 + 16}" ry="9" ${fill(shade(COL.rim, 60), 'opacity:0.22')}/>`
    + tag(x, y - size * 0.95, word, { size, tone: col, ink }) + '</g>';
}
/** One air parcel: a soft round bubble with a temperature tag beside it. @o r (44), warm (0..1, 1), side (1 right, -1 left), tag (false: bubble alone), narr */
export function parcel(x, y, tempText, o = {}) {
  const r = o.r ?? 44, wk = Math.round(clamp01(o.warm ?? 1) * 100), col = `color-mix(in oklab, ${COL.warm} ${wk}%, ${COL.cool})`, side = o.side ?? 1;
  const tw = textW(tempText, 24) + 22;
  return `<g data-narr="${o.narr ?? 'parcel'}"><circle cx="${x}" cy="${y}" r="${r * 1.12}" ${fill(col, 'opacity:0.14')}/>`
    + `<circle cx="${x}" cy="${y}" r="${r}" ${fill(`color-mix(in oklab, ${col} 30%, transparent)`, `stroke:${col};stroke-width:3;stroke-opacity:0.75`)}/>`
    + `<circle cx="${x}" cy="${y + r * 0.2}" r="${r * 0.72}" ${fill(col, 'opacity:0.14')}/>`
    + `<path d="M${r1(x - r * 0.62)} ${r1(y - r * 0.3)}A${r * 0.7} ${r * 0.7} 0 0 1 ${r1(x - r * 0.1)} ${r1(y - r * 0.68)}" ${stroke(glossOf(col, 25), 5, 'opacity:0.85')}/>`
    + (o.tag === false ? '' : tag(x + side * (r + 10 + tw / 2), y, tempText, { tone: col })) + '</g>';
}

// ---------------------------------------------------------------- motion: light
const narr = (live, el, id) => (id ? live.attrs(el, { 'data-narr': id }) : el);

/**
 * sunBand(live, key, from, to, o): a band of parallel pale-yellow rays moving from the Sun side (from) towards
 * the surface point (to). o.reflect (0..1): that share of the rays turns at the surface (the same ray,
 * thinner and lighter, flying away); the rest end in the surface, which glows warm (absorbed).
 * @o n (7 rays), w (band width 90), surfaceY (to.y), reflectDir [dx, dy] (mirror), reflectLen, speed (90 px/s),
 *    delay, glow (true | false | 0..1 | 'share': the surface glow scales with the absorbed share), narr { band, reflected, absorbed } ids. Returns { ends: [[x, y, reflected]] }.
 */
export function sunBand(live, key, from, to, o = {}) {
  keep(live, o);
  const t = live.t, n = Math.max(1, o.n ?? 6), w = o.w ?? 90, ratio = clamp01(o.reflect ?? 0), sY = o.surfaceY ?? to[1];
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, px = -uy, py = ux;
  let [rx, ry] = o.reflectDir ?? [ux, -uy];
  const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
  const rLen = o.reflectLen ?? len * 0.75, speed = o.speed ?? 90, d0 = o.delay ?? 0;
  const g1 = grow(t, d0, 0.8), g2 = grow(t, d0 + 0.7, 0.8), ids = o.narr ?? {};
  const gIn = narr(live, live.shape(`${key}:in`, 'g'), ids.band ?? 'sunlight');
  const gOut = narr(live, live.shape(`${key}:out`, 'g'), ids.reflected ?? 'reflected');
  const gAbs = narr(live, live.shape(`${key}:abs`, 'g'), ids.absorbed ?? 'absorbed');
  const rays = [], ends = [];
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * w, sx = from[0] + px * off, sy = from[1] + py * off;
    const k = Math.abs(uy) > 0.05 ? (sY - sy) / uy : len, ex = sx + ux * k, ey = sy + uy * k;
    const nr = Math.round(n * ratio), refl = nr > 0 && Math.floor(((i + 0.5) * nr) / n) !== Math.floor(((i - 0.5) * nr) / n);
    rays.push({ sx, sy, ex, ey, k, refl }); ends.push([ex, ey, refl]);
  }
  // the soft beam under the rays
  const a = rays[0], b = rays[n - 1], m = (u) => [a.sx + (a.ex - a.sx) * u, a.sy + (a.ey - a.sy) * u], q = (u) => [b.sx + (b.ex - b.sx) * u, b.sy + (b.ey - b.sy) * u];
  const pad = [px * 16, py * 16], A0 = m(0), A1 = m(g1), B0 = q(0), B1 = q(g1);
  live.attrs(live.shape(`${key}:beam`, 'path', { parent: gIn }), { d: `M${r1(A0[0] - pad[0])} ${r1(A0[1] - pad[1])}L${r1(A1[0] - pad[0])} ${r1(A1[1] - pad[1])}L${r1(B1[0] + pad[0])} ${r1(B1[1] + pad[1])}L${r1(B0[0] + pad[0])} ${r1(B0[1] + pad[1])}Z`, style: `fill:${COL.band}` });
  const off = -t * speed, dw = Math.max(3, Math.min(5.5, (n > 1 ? w / (n - 1) : 20) * 0.3)), DA = 'stroke-dasharray:64 30';
  rays.forEach((ry0, i) => {
    const ex = ry0.sx + (ry0.ex - ry0.sx) * g1, ey = ry0.sy + (ry0.ey - ry0.sy) * g1, d = `M${r1(ry0.sx)} ${r1(ry0.sy)}L${r1(ex)} ${r1(ey)}`;
    live.attrs(live.shape(`${key}:rr${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:${r1(dw + 6)};stroke-linecap:round;opacity:0.22` });
    live.attrs(live.shape(`${key}:rd${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:${r1(dw + 2)};stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:0.55` });
    live.attrs(live.shape(`${key}:rg${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:${r1(dw)};stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)}` });
    live.attrs(live.shape(`${key}:rc${i}`, 'path', { parent: gIn }), { d, style: `fill:none;stroke:${COL.ray};stroke-width:${r1(dw * 0.45)};stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)}` });
    if (ry0.refl && g1 > 0.98) {
      const L2 = Math.min(rLen, ry < -0.01 ? (ry0.ey - 14) / -ry : rLen) * g2, d2 = `M${r1(ry0.ex)} ${r1(ry0.ey)}L${r1(ry0.ex + rx * L2)} ${r1(ry0.ey + ry * L2)}`, o2 = r1(off + ry0.k);
      live.attrs(live.shape(`${key}:fr${i}`, 'path', { parent: gOut }), { d: d2, style: `fill:none;stroke:${COL.rayRim};stroke-width:${r1(dw * 0.7 + 1.5)};stroke-linecap:round;${DA};stroke-dashoffset:${o2};opacity:0.35` });
      live.attrs(live.shape(`${key}:fg${i}`, 'path', { parent: gOut }), { d: d2, style: `fill:none;stroke:${COL.rayGlow};stroke-width:${r1(dw * 0.7)};stroke-linecap:round;${DA};stroke-dashoffset:${o2};opacity:0.75` });
      live.attrs(live.shape(`${key}:fc${i}`, 'path', { parent: gOut }), { d: d2, style: `fill:none;stroke:${COL.ray};stroke-width:${r1(dw * 0.3)};stroke-linecap:round;${DA};stroke-dashoffset:${o2};opacity:0.8` });
      if (g2 > 0.9) live.attrs(live.shape(`${key}:fh${i}`, 'g', { parent: gOut, html: chevron(0, 0, 0, 8, COL.rayGlow, 3.5) }), { transform: `translate(${r1(ry0.ex + rx * L2)} ${r1(ry0.ey + ry * L2)}) rotate(${r1(Math.atan2(ry, rx) * 180 / Math.PI)})` });
    }
  });
  const abs = rays.filter((r) => !r.refl);
  const gk = o.glow === 'share' ? 1 - ratio : typeof o.glow === 'number' ? clamp01(o.glow) : 1;
  if (abs.length && o.glow !== false && gk > 0 && g1 > 0.9) {
    const xs = abs.map((r) => r.ex), cx = (Math.min(...xs) + Math.max(...xs)) / 2, hw = ((Math.max(...xs) - Math.min(...xs)) / 2 + 26) * (0.55 + 0.45 * gk);
    const pulse = 0.8 + 0.2 * Math.sin(t * 3.2), gg = clamp01((g1 - 0.9) * 10) * (0.3 + 0.7 * gk);
    live.attrs(live.shape(`${key}:g0`, 'ellipse', { parent: gAbs }), { cx: r1(cx), cy: r1(sY + 4), rx: r1(hw + 18), ry: 20, style: `fill:${COL.heat};opacity:${r1(0.22 * pulse * gg * 100) / 100}` });
    live.attrs(live.shape(`${key}:g1`, 'ellipse', { parent: gAbs }), { cx: r1(cx), cy: r1(sY + 3), rx: r1(hw), ry: 11, style: `fill:${COL.heat};opacity:${r1(0.45 * pulse * gg * 100) / 100}` });
    live.attrs(live.shape(`${key}:g2`, 'ellipse', { parent: gAbs }), { cx: r1(cx), cy: r1(sY + 2), rx: r1(hw * 0.6), ry: 5, style: `fill:${glossOf(COL.heat, 40)};opacity:${r1(0.7 * gg * 100) / 100}` });
  }
  return { ends };
}

/** Wavy packets moving one way along a track (heat, vapour). Shared by heatOut, heatToSpace, riseUp, energyStream. */
function packets(live, key, tr, o = {}) {
  const t = live.t, per = o.period ?? 2.4, m = o.m ?? 2, plen = o.plen ?? 56, amp = o.amp ?? 6, col = o.col ?? COL.heat, rim = o.rim ?? COL.warm;
  const w = o.width ?? 5, a0 = o.alpha ?? 1, ph0 = o.phase ?? 0, parent = o.parent;
  for (let j = 0; j < m; j++) {
    const ph = (((t / per + j / m + ph0) % 1) + 1) % 1, s0 = ph * (tr.L + plen) - plen, fade = Math.sin(Math.PI * ph) ** 0.6 * a0;
    const pts = [];
    for (let k = 0; k <= 14; k++) {
      const s = s0 + (k * plen) / 14;
      if (s < 0 || s > tr.L) continue;
      const p = tr.at(s), off = amp * Math.sin(k * 0.85 - t * 7);
      pts.push(`${r1(p.x - Math.sin(p.a) * off)} ${r1(p.y + Math.cos(p.a) * off)}`);
    }
    const d = pts.length > 1 ? 'M' + pts.join('L') : 'M0 0';
    const op = r1(fade * 100) / 100;
    live.attrs(live.shape(`${key}:r${j}`, 'path', { parent }), { d, style: `fill:none;stroke:${rim};stroke-width:${w + 3.5};stroke-linecap:round;stroke-linejoin:round;opacity:${op}` });
    live.attrs(live.shape(`${key}:c${j}`, 'path', { parent }), { d, style: `fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;opacity:${op}` });
    const hs = s0 + plen;
    if (o.head !== false && hs > 4 && hs < tr.L) {
      const h = tr.at(hs);
      live.attrs(live.shape(`${key}:h${j}`, 'g', { parent, html: chevron(0, 0, 0, 8, rim, w + 1) }), { transform: `translate(${r1(h.x)} ${r1(h.y)}) rotate(${r1(h.a * 180 / Math.PI)})`, style: `opacity:${op}` });
    } else live.attrs(live.shape(`${key}:h${j}`, 'g', { parent, html: '' }), { transform: null });
  }
}

/** heatOut(live, key, x, y, w, o): wavy orange-red lines rising and fading from a surface (x..x+w at y).
 *  @o strength (0..1, 1: more lines, brighter), h (rise, 110), period (2.4 s), narr ('heat'), delay,
 *     dir 'up' (default) | 'down' | 'left' | 'right' (left / right: the surface is the vertical line x, y..y+w) */
export function heatOut(live, key, x, y, w, o = {}) {
  keep(live, o);
  const k = clamp01(o.strength ?? 1), n = Math.max(1, Math.round(o.n ?? (2 + k * 3))), h = o.h ?? 110, gg = grow(live.t, o.delay ?? 0, 0.6);
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'heat');
  for (let i = 0; i < n; i++) {
    const al = ((i + 0.5) * w) / n, dir = o.dir ?? 'up';
    const tr = track(dir === 'left' ? [[x - 4, y + al], [x - 4 - h, y + al]] : dir === 'right' ? [[x + 4, y + al], [x + 4 + h, y + al]]
      : dir === 'down' ? [[x + al, y + 4], [x + al, y + 4 + h]] : [[x + al, y - 4], [x + al, y - 4 - h]]);
    packets(live, `${key}:${i}`, tr, { parent: g, period: o.period ?? 2.4, m: 2, phase: hash(i + 5), alpha: (0.45 + 0.55 * k) * gg, width: 3.5 + 2 * k, amp: 5 });
  }
}
/** heatToSpace(live, key, points, o): heat leaving one way along points (towards space) as wavy packets; it never comes back. */
export function heatToSpace(live, key, points, o = {}) {
  keep(live, o);
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'heat-out'), tr = track(points.length > 2 ? smooth(points) : points);
  packets(live, key, tr, { parent: g, period: o.period ?? 2.8, m: o.m ?? 3, plen: 60, alpha: grow(live.t, o.delay ?? 0, 0.6), width: 5, amp: 6 });
}

// ---------------------------------------------------------------- motion: air and sea
/** A chunky arrow shape pointing +x, centred near 0 0 (about 38 x 30 at s 1); airArrow's arrow. Wrap it in a
 *  translate/rotate group, or use stillArrow(). */
export const ARROW = (s, col) => `<path d="M${-17 * s} ${-8 * s}L${5 * s} ${-8 * s}L${5 * s} ${-15 * s}L${21 * s} 0L${5 * s} ${15 * s}L${5 * s} ${8 * s}L${-17 * s} ${8 * s}Z" transform="translate(0 ${2.5 * s})" ${fill(shade(col, 60))}/>`
  + `<path d="M${-17 * s} ${-8 * s}L${5 * s} ${-8 * s}L${5 * s} ${-15 * s}L${21 * s} 0L${5 * s} ${15 * s}L${5 * s} ${8 * s}L${-17 * s} ${8 * s}Z" ${fill(col, `stroke:${shade(col, 62)};stroke-width:2;stroke-linejoin:round`)}/>`
  + `<path d="M${-14 * s} ${-4.5 * s}L${4 * s} ${-4.5 * s}" ${stroke(glossOf(col, 40), 2.5 * s, 'opacity:0.8')}/>`;
/** stillArrow(x, y, deg, kind, o): one static chunky arrow (kind 'warm' red | 'cool' blue | a colour). @o size (1), narr, alpha */
export function stillArrow(x, y, deg, kind = 'warm', o = {}) {
  const col = kind === 'warm' ? COL.warm : kind === 'cool' || kind === 'cold' ? COL.cool : kind;
  return `<g${o.narr ? ` data-narr="${o.narr}"` : ''} transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)})"${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>${ARROW(o.size ?? 1, col)}</g>`;
}
const mixWarm = (p) => `color-mix(in oklab, ${COL.warm} ${p}%, ${COL.cool})`;

function arrowsOn(live, key, tr, colAt, o) {
  const t = live.t, gap = o.gap ?? 105, speed = o.speed ?? 55, s = o.size ?? 1, parent = o.parent;
  const span = tr.closed ? tr.L : tr.L + gap, n = tr.closed ? Math.max(2, Math.round(tr.L / gap)) : Math.ceil(span / gap), step = tr.closed ? tr.L / n : gap;
  for (let j = 0; j < n; j++) {
    let pos = (t * speed + j * step) % span;
    if (!tr.closed) pos -= gap * 0.25;
    const inside = tr.closed || (pos > 0 && pos < tr.L), p = tr.at(pos), col = colAt(p, pos);
    const op = tr.closed ? 1 : clamp01(Math.min(pos, tr.L - pos) / 30);
    const el = live.shape(`${key}:a${j}`, 'g', { parent, html: ARROW(s, col) });
    live.attrs(el, { transform: `translate(${r1(p.x)} ${r1(p.y)}) rotate(${r1(p.a * 180 / Math.PI)})`, style: `opacity:${inside ? r1(op * (o.alpha ?? 1) * 100) / 100 : 0}` });
  }
}
const trackLine = (live, key, tr, col, parent, w = 10) => live.attrs(live.shape(key, 'path', { parent }), { d: tr.d, style: `fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;opacity:0.22` });

/** airArrow(live, key, points, kind, o): red (warm) or blue (cool) arrows moving along a path (rise, sink, along the ground).
 *  @o speed (55 px/s), gap (105), size (1), smooth (true), track (true: a faint lane), narr, alpha */
export function airArrow(live, key, points, kind = 'warm', o = {}) {
  keep(live, o);
  const col = kind === 'cool' || kind === 'cold' ? COL.cool : COL.warm, tr = track(o.smooth === false || points.length < 3 ? points : smooth(points));
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? (col === COL.warm ? 'warm-air' : 'cool-air'));
  if (o.track !== false) trackLine(live, `${key}:t`, tr, col, g, 14 * (o.size ?? 1));
  arrowsOn(live, `${key}:`, tr, () => col, { ...o, parent: g });
}
/** loopCell(live, key, box, o): one circulation cell: warm air rises on one side (red), cool air sinks on the other (blue),
 *  joined along the top and the ground. @o dir (1: rises on the left, -1: on the right), speed, gap, narr ('cell') */
export function loopCell(live, key, box, o = {}) {
  keep(live, o);
  const { x, y, w, h } = box, dir = o.dir ?? 1, rr = Math.min(w, h) * 0.3;
  let P = [[x, y + h - rr], [x, y + rr], [x + rr * 0.3, y + rr * 0.3], [x + rr, y], [x + w - rr, y], [x + w - rr * 0.3, y + rr * 0.3], [x + w, y + rr], [x + w, y + h - rr], [x + w - rr * 0.3, y + h - rr * 0.3], [x + w - rr, y + h], [x + rr, y + h], [x + rr * 0.3, y + h - rr * 0.3]];
  if (dir < 0) P = P.map(([px, py]) => [2 * x + w - px, py]);
  const tr = track(smooth(P, true, 6), true), g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'cell'), mid = y + h / 2;
  trackLine(live, `${key}:t`, tr, 'var(--sim-label-muted, var(--sim-stroke))', g, 16);
  arrowsOn(live, `${key}:`, tr, (p) => {
    const vy = Math.sin(p.a), warm = Math.abs(vy) > 0.5 ? (vy < 0 ? 100 : 0) : (p.y < mid ? 70 : 20);
    return mixWarm(Math.round(warm / 10) * 10);
  }, { ...o, parent: g, gap: o.gap ?? 120 });
}
/** current(live, key, points, kind, o): a warm (red) or cold (blue) sea current as flowing dashes with a head. @o speed (45), w (14), narr */
export function current(live, key, points, kind = 'warm', o = {}) {
  keep(live, o);
  const col = kind === 'cold' || kind === 'cool' ? COL.cool : COL.warm, tr = track(points.length > 2 ? smooth(points) : points), w = o.w ?? 14;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? (col === COL.warm ? 'warm-current' : 'cold-current')), off = r1(-live.t * (o.speed ?? 45));
  live.attrs(live.shape(`${key}:rib`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${col};stroke-width:${w + 10};stroke-linecap:round;opacity:0.22` });
  live.attrs(live.shape(`${key}:rim`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${shade(col, 62)};stroke-width:${w * 0.62 + 3};stroke-linecap:round;stroke-dasharray:26 16;stroke-dashoffset:${off}` });
  live.attrs(live.shape(`${key}:dash`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${col};stroke-width:${w * 0.62};stroke-linecap:round;stroke-dasharray:26 16;stroke-dashoffset:${off}` });
  const e = tr.at(tr.L), hs = o.head === false ? 0 : (o.headSize ?? 0.9);
  live.attrs(live.shape(`${key}:head`, 'g', { parent: g, html: hs ? ARROW(hs, col) : '' }), { transform: `translate(${r1(e.x)} ${r1(e.y)}) rotate(${r1(e.a * 180 / Math.PI)})` });
  if (o.alpha != null) live.attrs(g, { style: `opacity:${o.alpha}` });
}
/** gyre(live, key, [cx, cy], r, o): a ring of sea current going round; poleward legs red (warm), equatorward legs blue (cold).
 *  @o dir (1 clockwise on screen, -1 counter clockwise), squash (0.62), hemi ('N' pole up, 'S' pole down), speed, narr ('gyre') */
export function gyre(live, key, c, r, o = {}) {
  keep(live, o);
  const sq = o.squash ?? 0.62, dir = o.dir ?? 1, N = 28, P = [];
  for (let i = 0; i < N; i++) { const a = dir * i * TAU / N; P.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * sq]); }
  const tr = track(P, true), g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'gyre'), up = (o.hemi ?? 'N') === 'N' ? -1 : 1;
  trackLine(live, `${key}:t`, tr, 'var(--sim-ice)', g, 18);
  arrowsOn(live, `${key}:`, tr, (p) => { const vy = Math.sin(p.a) * up; return mixWarm(Math.round((vy > 0.35 ? 100 : vy < -0.35 ? 0 : 50) / 10) * 10); }, { ...o, parent: g, gap: o.gap ?? 90, size: o.size ?? 0.8, speed: o.speed ?? 40 });
}

// ---------------------------------------------------------------- motion: matter and energy
const DROP = (s, col) => `<path d="M0 ${-15 * s}C${7 * s} ${-5 * s} ${11 * s} ${1 * s} ${11 * s} ${6 * s}A${11 * s} ${11 * s} 0 0 1 ${-11 * s} ${6 * s}C${-11 * s} ${1 * s} ${-7 * s} ${-5 * s} 0 ${-15 * s}Z" transform="translate(0 ${2.5 * s})" ${fill(shade(col, 58))}/>`
  + `<path d="M0 ${-15 * s}C${7 * s} ${-5 * s} ${11 * s} ${1 * s} ${11 * s} ${6 * s}A${11 * s} ${11 * s} 0 0 1 ${-11 * s} ${6 * s}C${-11 * s} ${1 * s} ${-7 * s} ${-5 * s} 0 ${-15 * s}Z" ${fill(col, `stroke:${shade(col, 60)};stroke-width:2`)}/>`
  + `<ellipse cx="${-4 * s}" cy="${3 * s}" rx="${2.6 * s}" ry="${4.5 * s}" ${fill(glossOf(col, 30), 'opacity:0.85')}/>`;
/** A still water drop centred on (x, y) (the tokenLoop token). */
export const drop = (x, y, s = 1, col = COL.water) => `<g transform="translate(${r1(x)} ${r1(y)})">${DROP(s, col)}</g>`;

/**
 * tokenLoop(live, key, points, kind, n, o): n tokens at even spacing moving round a CLOSED loop through points and
 * coming back; token 0 wears a ring so the eye can follow it round. kind: 'drop' or a formula ('CO2', 'N2', ...).
 * @o period (9 s a lap), dir (1 | -1), size (1), labels [{ at (0..1 along the loop), text, out (px, 34) }],
 *    focus [f0, f1] (that stretch is lit, its label toned, the other tokens dim), trackCol, narr ('loop'), mark (true)
 * Returns the track (tr.at(s), tr.L) for placing more things.
 */
export function tokenLoop(live, key, points, kind = 'drop', n = 6, o = {}) {
  keep(live, o);
  const tr = track(o.smooth === false ? points : smooth(points, true, 10), true), t = live.t, per = o.period ?? 9, dir = o.dir ?? 1;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'loop'), col = kind === 'drop' ? COL.water : PILL_TONE[kind] ?? 'var(--sim-series-5)';
  const tcol = o.trackCol ?? col, F = o.focus;
  const inF = (f) => !F || (F[0] <= F[1] ? f >= F[0] && f <= F[1] : f >= F[0] || f <= F[1]);
  live.attrs(live.shape(`${key}:t0`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${tcol};stroke-width:20;stroke-linejoin:round;opacity:${F ? 0.12 : 0.2}` });
  live.attrs(live.shape(`${key}:t1`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${shade(tcol, 70)};stroke-width:3;stroke-dasharray:4 12;stroke-linecap:round;opacity:0.55` });
  if (F) {
    const a = F[0] * tr.L, b = F[1] * tr.L, d = a <= b ? tr.part(a, b) : tr.part(a, tr.L) + tr.part(0, b);
    live.attrs(live.shape(`${key}:tf`, 'path', { parent: g }), { d, style: `fill:none;stroke:${tcol};stroke-width:22;stroke-linecap:round;stroke-linejoin:round;opacity:0.45` });
  }
  for (let i = 0; i < 6; i++) {
    const p = tr.at(((i + 0.5) / 6) * tr.L), a = dir > 0 ? p.a : p.a + Math.PI;
    live.attrs(live.shape(`${key}:cv${i}`, 'g', { parent: g, html: chevron(0, 0, 0, 7, shade(tcol, 65), 3.5) }), { transform: `translate(${r1(p.x)} ${r1(p.y)}) rotate(${r1(a * 180 / Math.PI)})`, style: 'opacity:0.6' });
  }
  const cx = tr.pts.reduce((s, p) => s + p[0], 0) / tr.pts.length, cy = tr.pts.reduce((s, p) => s + p[1], 0) / tr.pts.length;
  (o.labels ?? []).forEach((lb, i) => {
    const p = tr.at(lb.at * tr.L), vx = p.x - cx, vy = p.y - cy, vl = Math.hypot(vx, vy) || 1, out = lb.out ?? 34;
    const lit = F && inF(lb.at), sz = lb.size ?? 24, hw = (String(lb.text).length * sz * 0.56 + 22) / 2;
    let lx = p.x + (vx / vl) * out; if (o.W) lx = Math.max(hw + 4, Math.min(o.W - hw - 4, lx));
    live.attrs(live.shape(`${key}:lb${i}`, 'g', { parent: g, html: tag(lx, p.y + (vy / vl) * out, lb.text, { size: sz, tone: lit ? 'var(--sim-accent)' : undefined, alpha: F && !lit ? 0.55 : 1 }) }), {});
  });
  // default delay -0.6: the tokens are already spread round the loop at t = 0 (rest frame = full loop)
  const s = o.size ?? 1, gg = grow(t, o.delay ?? -0.6, 0.6);
  for (let j = 0; j < n; j++) {
    const f = ((((dir * t) / per + j / n) % 1) + 1) % 1, p = tr.at(f * tr.L), lit = inF(f), k = (F && lit ? 1.2 : 1) * s * gg;
    const html = (j === 0 && o.mark !== false ? `<circle r="${22 * s}" ${stroke('var(--sim-accent)', 3.5, 'stroke-dasharray:5 5')}/>` : '')
      + (kind === 'drop' ? DROP(k, col) : `<g transform="scale(${r1(k * 0.85 * 100) / 100})">${pill(kind, 0, 0)}</g>`);
    live.attrs(live.shape(`${key}:k${j}`, 'g', { parent: g, html }), { transform: `translate(${r1(p.x)} ${r1(p.y)})`, style: `opacity:${F && !lit ? 0.4 : 1}` });
  }
  return tr;
}

/** energyStream(live, key, pathIn, pathOut, o): energy flowing THROUGH: pale-yellow rays in along pathIn (from the Sun),
 *  orange-red heat out along pathOut (to space); one way, never looping back. @o w (band 40), speed, narr { in, out } */
export function energyStream(live, key, pathIn, pathOut, o = {}) {
  keep(live, o);
  const ids = o.narr ?? {}, t = live.t, w = o.w ?? 40;
  const gIn = narr(live, live.shape(`${key}:in`, 'g'), ids.in ?? 'energy-in'), gOut = narr(live, live.shape(`${key}:out`, 'g'), ids.out ?? 'energy-out');
  const tin = track(pathIn.length > 2 ? smooth(pathIn) : pathIn), g1 = grow(t, o.delay ?? 0, 0.8), off = r1(-t * (o.speed ?? 80));
  const part = tin.part(0, tin.L * g1) || 'M0 0';
  live.attrs(live.shape(`${key}:band`, 'path', { parent: gIn }), { d: part, style: `fill:none;stroke:${COL.band};stroke-width:${w + 16};stroke-linecap:round;stroke-linejoin:round` });
  for (const [i, k] of [[0, -0.3], [1, 0], [2, 0.3]]) {
    const st = `stroke-dasharray:56 26;stroke-dashoffset:${r1(off + i * 16)};stroke-linecap:round;fill:none`, tf = `translate(${r1(k * w * Math.cos(tin.at(0).a + Math.PI / 2))} ${r1(k * w * Math.sin(tin.at(0).a + Math.PI / 2))})`;
    live.attrs(live.shape(`${key}:ir${i}`, 'path', { parent: gIn }), { d: part, transform: tf, style: `stroke:${COL.rayRim};stroke-width:7;${st};opacity:0.45` });
    live.attrs(live.shape(`${key}:ig${i}`, 'path', { parent: gIn }), { d: part, transform: tf, style: `stroke:${COL.rayGlow};stroke-width:5;${st}` });
    live.attrs(live.shape(`${key}:ic${i}`, 'path', { parent: gIn }), { d: part, transform: tf, style: `stroke:${COL.ray};stroke-width:2.4;${st}` });
  }
  const e = tin.at(tin.L * g1);
  live.attrs(live.shape(`${key}:ih`, 'g', { parent: gIn, html: ARROW(1, COL.rayGlow) }), { transform: `translate(${r1(e.x)} ${r1(e.y)}) rotate(${r1(e.a * 180 / Math.PI)})` });
  const tout = track(pathOut.length > 2 ? smooth(pathOut) : pathOut);
  live.attrs(live.shape(`${key}:ob`, 'path', { parent: gOut }), { d: tout.d, style: `fill:none;stroke:${COL.heat};stroke-width:${w * 0.8};stroke-linecap:round;stroke-linejoin:round;opacity:${r1(0.14 * grow(t, 0.8, 0.6) * 100) / 100}` });
  for (const k of [-0.22, 0.22]) {
    const sh = [k * w * Math.cos(tout.at(0).a + Math.PI / 2), k * w * Math.sin(tout.at(0).a + Math.PI / 2)];
    const tk = track(tout.pts.map((p) => [p[0] + sh[0], p[1] + sh[1]]));
    packets(live, `${key}:o${k > 0 ? 1 : 0}`, tk, { parent: gOut, period: 2.6, m: 3, plen: 60, alpha: grow(t, 0.8, 0.6), phase: k > 0 ? 0.5 : 0, width: 5, amp: 6 });
  }
}

/** flowDown(live, key, points, o): meltwater or a river running down a polyline (top to bottom): the stream draws
 *  in, then light glints keep running down it. @o w (12), speed (70), fill (1.2 s to draw in), delay, narr ('meltwater') */
export function flowDown(live, key, points, o = {}) {
  keep(live, o);
  const tr = track(points.length > 2 ? smooth(points) : points), w = o.w ?? 12, t = live.t, u = easeOut((t - (o.delay ?? 0)) / (o.fill ?? 1.2));
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'meltwater'), d = tr.part(0, tr.L * u) || 'M0 0';
  live.attrs(live.shape(`${key}:r`, 'path', { parent: g }), { d, style: `fill:none;stroke:${shade(COL.water, 62)};stroke-width:${w + 4};stroke-linecap:round;stroke-linejoin:round` });
  live.attrs(live.shape(`${key}:b`, 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.water};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round` });
  live.attrs(live.shape(`${key}:l`, 'path', { parent: g }), { d, style: `fill:none;stroke:${glossOf(COL.water, 30)};stroke-width:${r1(w * 0.36)};stroke-linecap:round;stroke-dasharray:10 30;stroke-dashoffset:${r1(-t * (o.speed ?? 70))}` });
  if (u < 1) { const h = tr.at(tr.L * u); live.attrs(live.shape(`${key}:h`, 'g', { parent: g, html: DROP(0.9, COL.water) }), { transform: `translate(${r1(h.x)} ${r1(h.y)}) rotate(${r1(h.a * 180 / Math.PI - 90)})` }); }
}

// ---------------------------------------------------------------- a tapered stream in its groove (lifted from L01)
const f1 = (v) => v.toFixed(1);
const hashS = (k) => { const s = Math.sin(k * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
const polyD = (P) => 'M' + P.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L');
/** fallLine(gully, n): the fall line of one EmlCast valley gully (4 points): snowline down to just inside the lake
 *  edge, one gentle curve. -> n + 1 points. */
export function fallLine(g, n = 24) {
  const a = g[0], c = g[1], e = [g[3][0], g[3][1] + 7], pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; pts.push([v * v * a[0] + 2 * v * u * c[0] + u * u * e[0], v * v * a[1] + 2 * v * u * c[1] + u * u * e[1]]); }
  return pts;
}
/** ribbon(pts, w0, w1, upto): a band along pts, w0 wide at the top widening to w1, cut at fraction upto.
 *  -> { d, L (lit, upper-left edge), R, C (centre line) } */
export function ribbon(pts, w0, w1, upto = 1) {
  const n = pts.length - 1, m = n * Math.max(0, Math.min(1, upto)), k = Math.floor(m), L = [], R = [], C = [];
  const at = (s) => { const i = Math.min(n - 1, Math.floor(s)), u = s - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; };
  const ss = []; for (let i = 0; i <= k; i++) ss.push(i); if (m > k + 0.01) ss.push(m);
  for (const s of ss) {
    const p = at(s), q = at(Math.min(n, s + 0.5)), o = at(Math.max(0, s - 0.5));
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const hw = (w0 + (w1 - w0) * s / n) / 2;
    L.push([p[0] - dy * hw, p[1] + dx * hw]); R.push([p[0] + dy * hw, p[1] - dx * hw]); C.push(p);
  }
  return { d: polyD([...L, ...R.slice().reverse()]) + 'Z', L, R, C };
}
/** stream(live, key, points, o): meltwater inside its groove (EmlCast grooveGullies): thin at the top, wider down,
 *  lit edge, white-water flecks, a sparkle running down. Draws in over o.fill (1.2 s) after o.delay.
 *  @o w0 (3), w1 (12), upto (1: the whole line; 0.5 a stream that reaches half way), fill, delay, run, narr ('meltwater') */
export function stream(live, key, pts, o = {}) {
  keep(live, o);
  const t = live.t, u = Math.max(0, Math.min(1, (t - (o.delay ?? 0)) / (o.fill ?? 1.2))), uu = (1 - (1 - u) * (1 - u)) * clamp01(o.upto ?? 1);
  const g = live.shape(`${key}:g`, 'g');
  g.setAttribute('data-narr', o.narr ?? 'meltwater');
  const w0 = o.w0 ?? 3, w1 = o.w1 ?? 12, r = ribbon(pts, w0, w1, Math.max(0.02, uu)), wat = COL.water;
  live.attrs(live.shape(`${key}:b`, 'path', { parent: g }), { d: r.d, style: `fill:${wat};stroke:${shade(wat, 60)};stroke-width:1.6;stroke-linejoin:round` });
  live.attrs(live.shape(`${key}:l`, 'path', { parent: g }), { d: polyD(r.L), style: `fill:none;stroke:${glossOf(wat, 35)};stroke-width:2.4;stroke-linecap:round` });
  live.attrs(live.shape(`${key}:s`, 'path', { parent: g }), { d: polyD(r.C), style: `fill:none;stroke:${glossOf(wat, 12)};stroke-width:${f1(w1 * 0.22)};stroke-linecap:round;stroke-dasharray:5 26;stroke-dashoffset:${f1(-t * 75)}` });
  const n = r.C.length - 1;
  for (let k = 0; k < 6; k++) {
    const s = ((t * 0.32 + hashS(k + 1)) % 1) * n, i = Math.min(n - 1, Math.floor(s));
    const el = live.shape(`${key}:f${k}`, 'path', { parent: g });
    if (n < 2) { live.attrs(el, { d: 'M0 0' }); continue; }
    const a = r.C[i], b = r.C[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, hw = (w0 + (w1 - w0) * s / (pts.length - 1)) * 0.3 * (hashS(k + 9) - 0.5) * 2;
    const x = a[0] + (dx / d) * (s - i) * d - (dy / d) * hw, y = a[1] + (dy / d) * (s - i) * d + (dx / d) * hw;
    live.attrs(el, { d: `M${f1(x)} ${f1(y)}l${f1((dx / d) * 5)} ${f1((dy / d) * 5)}`, style: `fill:none;stroke:${glossOf(wat, 8)};stroke-width:2.2;stroke-linecap:round;opacity:${f1(Math.min(1, s / 2, (n - s) / 2) * 0.95)}` });
  }
}

/** wave(live, key, x, y, w, o): a travelling wave line whose wavelength grows along its length, o.l0 at the start
 *  (left, or top when o.vertical) to o.l1 at the end: the EM spectrum strip. Crests move towards the end.
 *  @o l0 (14), l1 (120), amp (16), freq (0.7 crests a second pass each point), col (series-5) or grad [c0, c1]
 *     (colour along the strip), width (5), axis (true: a faint centre line), vertical, narr ('wave') */
export function wave(live, key, x, y, w, o = {}) {
  keep(live, o);
  const l0 = o.l0 ?? 14, l1 = o.l1 ?? 120, A = o.amp ?? 16, t = live.t, vert = !!o.vertical, id = `${key.replace(/\W/g, '')}-wg`;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'wave');
  const ph = (s) => (Math.abs(l1 - l0) < 0.01 ? s / l0 : (w / (l1 - l0)) * Math.log((l0 + (l1 - l0) * s / w) / l0));
  const P = (s, d) => (vert ? [x + d, y + s] : [x + s, y + d]);
  const N = Math.max(60, Math.ceil(w / 2)), pts = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * w, lam = l0 + (l1 - l0) * s / w, env = Math.min(1, s / 10, (w - s) / 10) * Math.min(1, 0.45 + lam / 60);
    pts.push(P(s, -A * env * Math.sin(TAU * (ph(s) - t * (o.freq ?? 0.7)))));
  }
  const d = 'M' + pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L'), lw = o.width ?? 5;
  let col = o.col ?? 'var(--sim-series-5)';
  if (o.grad) {
    const [a, b] = [P(0, 0), P(w, 0)];
    live.attrs(live.shape(`${key}:gr`, 'linearGradient', { parent: g, html: `<stop offset="0" style="stop-color:${o.grad[0]}"/><stop offset="1" style="stop-color:${o.grad[1]}"/>` }), { id, gradientUnits: 'userSpaceOnUse', x1: r1(a[0]), y1: r1(a[1]), x2: r1(b[0]), y2: r1(b[1]) });
    col = `url(#${id})`;
  }
  if (o.axis !== false) { const a = P(0, 0), b = P(w, 0); live.attrs(live.shape(`${key}:ax`, 'path', { parent: g }), { d: `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`, style: `fill:none;stroke:${COL.rim};stroke-width:2;stroke-dasharray:3 9;stroke-linecap:round;opacity:0.6` }); }
  const rim = o.grad ? 'var(--sim-stroke)' : shade(col, 55);
  live.attrs(live.shape(`${key}:r`, 'path', { parent: g }), { d, style: `fill:none;stroke:${rim};stroke-width:${lw + 3};stroke-linecap:round;stroke-linejoin:round;opacity:0.75` });
  live.attrs(live.shape(`${key}:b`, 'path', { parent: g }), { d, style: `fill:none;stroke:${col};stroke-width:${lw};stroke-linecap:round;stroke-linejoin:round` });
  live.attrs(live.shape(`${key}:h`, 'path', { parent: g }), { d, transform: vert ? 'translate(-1.4 0)' : 'translate(0 -1.4)', style: `fill:none;stroke:${glossOf(o.grad ? 'var(--sim-bg-surface)' : col, 40)};stroke-width:${r1(lw * 0.3)};stroke-linecap:round;opacity:0.7` });
}
/** riseUp(live, key, x, y, o): vapour rising from a surface as pale wisps (evaporation). @o w (80), h (90), n (3), narr ('vapour') */
export function riseUp(live, key, x, y, o = {}) {
  keep(live, o);
  const n = o.n ?? 3, w = o.w ?? 80, h = o.h ?? 90, g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'vapour');
  // three tones of vapour (pale blue, paler, cloud white) so the wisps read as rising water, not one flat line
  const tones = [glossOf(COL.water, 45), glossOf(COL.water, 22), COL.cloud], rims = [COL.water, shade(COL.water, 85), glossOf(COL.water, 50)];
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + ((i + 0.5) * w) / n;
    packets(live, `${key}:${i}`, track([[cx, y], [cx + 6, y - h]]), { parent: g, period: o.period ?? 3, m: 2, plen: 44, phase: hash(i + 2), col: tones[i % 3], rim: rims[i % 3], width: 4 + (i % 3 === 2 ? 1.5 : 0), amp: 5, head: false });
  }
}
/** rainFall(live, key, box, o): rain streaks (or o.snow flakes) falling through a box, looping. @o n (14), speed (260), narr ('rain') */
export function rainFall(live, key, box, o = {}) {
  keep(live, o);
  const n = o.n ?? 14, sp = o.snow ? 60 : (o.speed ?? 260), g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'rain'), col = o.snow ? COL.cloud : COL.water;
  for (let i = 0; i < n; i++) {
    const y = box.y + ((live.t * sp / box.h + hash(i + 17)) % 1) * box.h, x = box.x + hash(i + 3) * box.w + (o.snow ? 6 * Math.sin(live.t * 2 + i) : 0);
    const op = r1(clamp01(Math.min(y - box.y, box.y + box.h - y) / 18) * 100) / 100;
    const el = live.shape(`${key}:${i}`, o.snow ? 'circle' : 'path', { parent: g });
    if (o.snow) live.attrs(el, { cx: r1(x), cy: r1(y), r: 4, style: `fill:${col};stroke:${shade(col, 72)};stroke-width:1.5;opacity:${op}` });
    else live.attrs(el, { d: `M${r1(x)} ${r1(y)}l-4 18`, style: `fill:none;stroke:${col};stroke-width:3.5;stroke-linecap:round;opacity:${op}` });
  }
}

// ---------------------------------------------------------------- wave 2: atmosphere column, UV, parcels, infrared, warm air, sound, orbit
const UV = 'color-mix(in oklch, var(--sim-series-5) 62%, white)';
const UV_RIM = 'color-mix(in oklch, var(--sim-series-5) 82%, var(--sim-label))';
const SPACE = 'color-mix(in oklab, var(--sim-set-sky-top) 16%, black)';
const kmText = (x, y, text, size, anchor) => `<text x="${r1(x)}" y="${r1(y + size * 0.34)}" text-anchor="${anchor}" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${text}</text>`;

/**
 * layerColumn(o): Fig 13.7 as a real column of air, ground at the bottom, dark space at the top. Static.
 * NOT to scale: 0-12 km gets 46% of the height, 12-50 km 30%, 50-100 km 24% (say so if a sentence gives heights).
 * @o x, y, w (380), h (420), id ('lc', unique per svg), labels (true), names 'right' | 'left' (layer names outside the
 *    column on that side, km tags outside on the other: leave about 150 px and 70 px), ozone (true), things (true:
 *    aircraft just under 12 km, a cumulus, Everest at the ground), space (false: the 100 km line + an outer space band),
 *    dim [ids] (troposphere, stratosphere, upper, ozone, space), size (24), kmSize (22), upper ('Upper layers').
 * Returns { svg, yAt(km), box, ozoneY0, ozoneY1, aircraft, cloud, everest, narr }.
 */
export function layerColumn(o = {}) {
  const x = o.x ?? 120, y = o.y ?? 20, w = o.w ?? 380, h = o.h ?? 420, id = o.id ?? 'lc', side = o.names ?? 'right';
  const dim = new Set(o.dim ?? []), size = o.size ?? 24, ks = o.kmSize ?? 22, R = 16;
  const gH = Math.max(14, h * 0.05), spH = o.space ? h * 0.11 : 0, y0 = y + h - gH, U = h - gH - spH;
  const F = [[0, 0], [12, 0.46], [50, 0.76], [100, 1]];
  const yAt = (km) => {
    if (km >= 100) return y0 - U - Math.min(1, (km - 100) / 40) * spH;
    for (let i = 1; i < F.length; i++) if (km <= F[i][0]) { const [k0, f0] = F[i - 1], [k1, f1] = F[i]; return y0 - U * (f0 + (f1 - f0) * (Math.max(0, km) - k0) / (k1 - k0)); }
    return y0 - U;
  };
  const y12 = yAt(12), y50 = yAt(50), y100 = yAt(100), oz0 = yAt(32), oz1 = yAt(19);
  const veil = (k) => (dim.has(k) ? 0.62 : 0);
  let s = `<defs><clipPath id="${id}-c"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${R}"/></clipPath>`
    + `<linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="0" y1="${r1(y0)}" x2="0" y2="${r1(y100)}">`
    + `<stop offset="0" style="stop-color:${COL.skyLow}"/><stop offset="0.46" style="stop-color:${COL.skyTop}"/>`
    + `<stop offset="0.76" style="stop-color:color-mix(in oklab, ${COL.skyTop} 52%, black)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sim-set-sky-top) 26%, black)"/></linearGradient>`
    + `<linearGradient id="${id}-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-series-5);stop-opacity:0"/><stop offset="0.3" style="stop-color:var(--sim-series-5);stop-opacity:0.5"/><stop offset="0.7" style="stop-color:var(--sim-series-5);stop-opacity:0.5"/><stop offset="1" style="stop-color:var(--sim-series-5);stop-opacity:0"/></linearGradient></defs>`
    + `<g data-narr="${o.narr ?? 'column'}"><rect x="${r1(x)}" y="${r1(y + 5)}" width="${r1(w)}" height="${r1(h)}" rx="${R}" ${fill(shade(COL.rim, 70), 'opacity:0.5')}/><g clip-path="url(#${id}-c)">`;
  const layer = (k, top, bot, f) => `<g data-narr="${k}"><rect x="${r1(x)}" y="${r1(top)}" width="${r1(w)}" height="${r1(bot - top + 0.5)}" style="fill:${f}"/>`
    + (veil(k) ? `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(w)}" height="${r1(bot - top + 0.5)}" ${fill('var(--sim-bg-surface)', `opacity:${veil(k)}`)}/>` : '') + '</g>';
  s += layer('troposphere', y12, y0, `url(#${id}-g)`) + layer('stratosphere', y50, y12, `url(#${id}-g)`) + layer('upper', y100, y50, `url(#${id}-g)`);
  if (o.space) s += layer('space', y - 2, y100, SPACE);
  let st = '';
  for (let i = 0; i < 22; i++) { const sx = x + 10 + hash(i + 70) * (w - 20), sy = y + 8 + hash(i + 91) * (y50 - y - 16); st += `<circle cx="${r1(sx)}" cy="${r1(sy)}" r="${r1(1 + hash(i + 33) * 1.4)}" ${fill('var(--sim-set-star)', `opacity:${r1(0.35 + 0.6 * (y50 - sy) / (y50 - y + 1))}`)}/>`; }
  s += `<g data-narr="upper">${st}</g>`;
  if (o.ozone !== false) {
    s += `<g data-narr="ozone"${dim.has('ozone') ? ' style="opacity:0.3"' : ''}><rect x="${r1(x)}" y="${r1(oz0)}" width="${r1(w)}" height="${r1(oz1 - oz0)}" style="fill:url(#${id}-o)"/>`;
    for (let k = 0; k < 3; k++) { const yy = oz0 + (oz1 - oz0) * (0.3 + k * 0.2); let d = `M${r1(x)} ${r1(yy)}`; for (let j = 1; j <= 8; j++) d += `Q${r1(x + (j - 0.5) * w / 8)} ${r1(yy + (j % 2 ? -4 : 4))} ${r1(x + j * w / 8)} ${r1(yy)}`; s += `<path d="${d}" ${stroke(glossOf('var(--sim-series-5)', 45), 2, 'opacity:0.55')}/>`; }
    s += '</g>';
  }
  // dashed boundaries
  const dash = (yy) => `<path d="M${r1(x)} ${r1(yy)}H${r1(x + w)}" style="fill:none;stroke:${shade(COL.rim, 60)};stroke-width:5;stroke-dasharray:12 9;opacity:0.6"/><path d="M${r1(x)} ${r1(yy)}H${r1(x + w)}" style="fill:none;stroke:var(--sim-ice);stroke-width:2.5;stroke-dasharray:12 9"/>`;
  s += dash(y12) + dash(y50) + (o.space ? dash(y100) : '');
  // the ground with a lit top edge
  s += `<g data-narr="ground" class="ec-land"><rect x="${r1(x)}" y="${r1(y0)}" width="${r1(w)}" height="${r1(gH + 2)}" ${fill(COL.land)}/><rect x="${r1(x)}" y="${r1(y0 + gH * 0.55)}" width="${r1(w)}" height="${r1(gH)}" ${fill(shade(COL.land, 72))}/><path d="M${r1(x)} ${r1(y0 + 1.5)}H${r1(x + w)}" ${stroke(glossOf(COL.land, 45), 3)}/></g>`;
  const A = { x: x + w * 0.3, y: yAt(9.8) }, Cl = { x: x + w * 0.5, y: yAt(2.6) }, E = { x: x + w * 0.8, y: yAt(8.8) };
  if (o.things !== false) {
    const sa = (w * 0.27) / 240, sc = (w * 0.24) / 150;
    s += `<g data-narr="aircraft"${dim.has('troposphere') ? ' style="opacity:0.4"' : ''}>${Cast.aircraft(A.x, A.y, sa, { id: `${id}-air` })}</g>`;
    s += `<g${dim.has('troposphere') ? ' style="opacity:0.4"' : ''}>${cloud(Cl.x, Cl.y, sc)}</g>`;
    s += `<g data-narr="everest"${dim.has('troposphere') ? ' style="opacity:0.4"' : ''}>${Cast.everest(E.x, y0 + 1, w * 0.38, y0 - E.y, { id: `${id}-ev`, snow: 0.8 })}</g>`;
    Cl.y -= 40 * sc;
  }
  // a lit left edge and a shade right edge on the column, then its rim
  s += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w * 0.05)}" height="${r1(h)}" ${fill('var(--sim-ice)', 'opacity:0.12')}/><rect x="${r1(x + w * 0.93)}" y="${r1(y)}" width="${r1(w * 0.07)}" height="${r1(h)}" ${fill(SPACE, 'opacity:0.14')}/>`;
  s += `</g><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${R}" ${fill('none', `stroke:${COL.rim};stroke-width:3`)}/></g>`;
  if (o.labels !== false) {
    const nx = side === 'left' ? x - 14 : x + w + 14, kx = side === 'left' ? x + w + 10 : x - 10, al = side === 'left' ? 'right' : 'left';
    const nm = (yy, text, k, tone) => `<g data-narr="${k}"${dim.has(k) ? ' style="opacity:0.4"' : ''}>${tag(nx, yy, text, { size, align: al, tone, w: textW(text, size) * 0.56 / 0.6 })}</g>`; // the plate width these scenes were laid out with
    s += nm((y12 + y0) / 2, 'Troposphere', 'troposphere') + nm(yAt(42), 'Stratosphere', 'stratosphere')
      + nm((y50 + y100) / 2, o.upper ?? 'Upper layers', 'upper') + (o.space ? nm((y + y100) / 2, 'Outer space', 'space') : '');
    if (o.ozone !== false) s += nm((oz0 + oz1) / 2 + size * 0.2, 'Ozone layer', 'ozone', 'var(--sim-series-5)');
    const an = side === 'left' ? 'start' : 'end';
    s += `<g data-narr="km">${kmText(kx, y0, '0 km', ks, an)}${kmText(kx, y12, '12 km', ks, an)}${kmText(kx, y50, '50 km', ks, an)}${o.space ? kmText(kx, y100, '100 km', ks, an) : ''}</g>`;
  }
  return { svg: s, yAt, box: { x, y, w, h }, ozoneY0: oz0, ozoneY1: oz1, aircraft: A, cloud: Cl, everest: E,
    narr: { column: o.narr ?? 'column', troposphere: 'troposphere', stratosphere: 'stratosphere', upper: 'upper', ozone: 'ozone', space: 'space' } };
}

/** One travelling dashed ray (glow, rim, core) from a to b on the live layer. */
function dashRay(live, k, parent, a, b, dw, off, col, rim, op = 1) {
  const d = `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`, DA = 'stroke-dasharray:44 22';
  live.attrs(live.shape(`${k}:w`, 'path', { parent }), { d, style: `fill:none;stroke:${col};stroke-width:${r1(dw + 6)};stroke-linecap:round;opacity:${r1(0.22 * op * 100) / 100}` });
  live.attrs(live.shape(`${k}:r`, 'path', { parent }), { d, style: `fill:none;stroke:${rim};stroke-width:${r1(dw + 2.5)};stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:${r1(0.75 * op * 100) / 100}` });
  live.attrs(live.shape(`${k}:c`, 'path', { parent }), { d, style: `fill:none;stroke:${col};stroke-width:${r1(dw)};stroke-linecap:round;${DA};stroke-dashoffset:${r1(off)};opacity:${op}` });
}

/**
 * uvRays(live, key, from, to, o): pale violet ultraviolet rays travelling like sunBand from the Sun side (from) to the
 * surface (to). o.stopY: where the ozone stops them; o.pass (0..1, 0.2): that share of the rays goes on past stopY to
 * the surface, the rest end at stopY and the band glows warm there (o.band { y0, y1 }: the glowing strip).
 * @o n (6), w (80), speed (80), delay, narr ('uv' or { rays, pass, band } ids: uv, uv-pass, ozone-glow). Rest frame full.
 */
export function uvRays(live, key, from, to, o = {}) {
  keep(live, o);
  const t = live.t, n = Math.max(1, o.n ?? 6), w = o.w ?? 80, share = clamp01(o.pass ?? 0.2), sY = to[1], stopY = o.stopY ?? sY;
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const ids = typeof o.narr === 'string' ? { rays: o.narr } : (o.narr ?? {}), d0 = o.delay ?? 0, g1 = grow(t, d0, 0.8), g2 = grow(t, d0 + 0.7, 0.8);
  const gR = narr(live, live.shape(`${key}:g`, 'g'), ids.rays ?? 'uv'), gP = narr(live, live.shape(`${key}:p`, 'g'), ids.pass ?? 'uv-pass');
  const gB = narr(live, live.shape(`${key}:b`, 'g'), ids.band ?? 'ozone-glow');
  const off = -t * (o.speed ?? 80), dw = Math.max(3, Math.min(5, (n > 1 ? w / (n - 1) : 20) * 0.3)), np = Math.round(n * share), stops = [];
  for (let i = 0; i < n; i++) {
    const offs = n === 1 ? 0 : (i / (n - 1) - 0.5) * w, sx = from[0] + px * offs, sy = from[1] + py * offs;
    const kS = Math.abs(uy) > 0.05 ? (stopY - sy) / uy : len, kE = Math.abs(uy) > 0.05 ? (sY - sy) / uy : len;
    const thru = np > 0 && Math.floor(((i + 0.5) * np) / n) !== Math.floor(((i - 0.5) * np) / n);
    const S = [sx + ux * kS, sy + uy * kS], E = [sx + ux * kE, sy + uy * kE];
    dashRay(live, `${key}:a${i}`, gR, [sx, sy], [sx + (S[0] - sx) * g1, sy + (S[1] - sy) * g1], dw, off, UV, UV_RIM);
    if (thru) {
      const q = g1 > 0.98 ? g2 : 0;
      dashRay(live, `${key}:t${i}`, gP, S, [S[0] + (E[0] - S[0]) * q, S[1] + (E[1] - S[1]) * q], dw * 0.8, off + kS, UV, UV_RIM, q > 0 ? 0.9 : 0);
      if (q > 0.9) live.attrs(live.shape(`${key}:th${i}`, 'g', { parent: gP, html: chevron(0, 0, 0, 8, UV_RIM, 3.5) }), { transform: `translate(${r1(E[0])} ${r1(E[1])}) rotate(${r1(Math.atan2(uy, ux) * 180 / Math.PI)})` });
    } else stops.push(S);
  }
  if (stops.length && g1 > 0.9) {
    const gg = clamp01((g1 - 0.9) * 10), pulse = 0.8 + 0.2 * Math.sin(t * 3.4), xs = stops.map((p) => p[0]);
    // soft warm glow along the band: a radial gradient stretched over the band, fading to nothing at every edge (no box, no dots)
    const b = o.band ?? { y0: stopY - 14, y1: stopY + 14 }, bh = Math.max(16, b.y1 - b.y0), x0 = Math.max(0, Math.min(...xs) - 70), x1 = Math.min(o.W ?? Infinity, Math.max(...xs) + 70), gid = `${key.replace(/\W/g, '')}-uvg`;
    live.attrs(live.shape(`${key}:bgr`, 'radialGradient', { parent: gB, html: `<stop offset="0" style="stop-color:${glossOf(COL.heat, 35)};stop-opacity:0.75"/><stop offset="0.45" style="stop-color:${COL.warm};stop-opacity:0.42"/><stop offset="0.8" style="stop-color:${COL.warm};stop-opacity:0.12"/><stop offset="1" style="stop-color:${COL.warm};stop-opacity:0"/>` }), { id: gid, cx: 0.5, cy: 0.5, r: 0.5 });
    live.attrs(live.shape(`${key}:bg`, 'rect', { parent: gB }), { x: r1(x0), y: r1(b.y0 - bh * 0.35), width: r1(x1 - x0), height: r1(bh * 1.7), style: `fill:url(#${gid});opacity:${r1(pulse * gg * 100) / 100}` });
  }
}

/**
 * parcelRise(live, key, points, o): one air parcel (parcel()) travelling along points (up, then bending sideways if the
 * points do), a faint trail behind it, the temperature tag riding beside it. Stops at the last point; o.spread: there it
 * spreads out (two arrows moving apart). Rest frame = parked at the end.
 * @o temp(u 0..1) -> text (or text), tone: warm 0..1 or fn(u) -> 0..1, r (40), side (1 | -1), dur (4 s), delay,
 *    loop (false: once), narr ('parcel').
 */
export function parcelRise(live, key, points, o = {}) {
  keep(live, o);
  const t = live.t, dur = o.dur ?? 4, d0 = o.delay ?? 0, tr = track(points.length > 2 ? smooth(points) : points), r = o.r ?? 40;
  let tt = t - d0;
  if (o.loop) tt = ((tt % (dur + 2)) + dur + 2) % (dur + 2);
  const u = clamp01(tt / dur), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, p = tr.at(e * tr.L);
  const wk = typeof o.tone === 'function' ? clamp01(o.tone(e)) : clamp01(o.tone ?? 1), col = `color-mix(in oklab, ${COL.warm} ${Math.round(wk * 100)}%, ${COL.cool})`;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'parcel');
  live.attrs(live.shape(`${key}:tr`, 'path', { parent: g }), { d: tr.part(0, e * tr.L) || 'M0 0', style: `fill:none;stroke:${col};stroke-width:${r1(r * 0.5)};stroke-linecap:round;opacity:0.13` });
  live.attrs(live.shape(`${key}:td`, 'path', { parent: g }), { d: tr.part(0, Math.max(0, e * tr.L - r)) || 'M0 0', style: `fill:none;stroke:${col};stroke-width:3;stroke-dasharray:3 10;stroke-linecap:round;opacity:0.6` });
  const text = typeof o.temp === 'function' ? o.temp(e) : (o.temp ?? o.text ?? '');
  live.attrs(live.shape(`${key}:p`, 'g', { parent: g, html: parcel(0, 0, text, { r, warm: wk, side: o.side ?? 1, narr: o.narr ?? 'parcel' }) }), { transform: `translate(${r1(p.x)} ${r1(p.y)})` });
  if (o.spread) {
    const sg = clamp01((tt - dur) / 0.6);
    for (const sd of [-1, 1]) {
      const ph = ((t * 0.6) % 1 + 1) % 1, tw = sd === (o.side ?? 1) && text ? textW(text, 24) + 32 : 0, dxs = sd * (r + 18 + tw + 46 * ph);
      live.attrs(live.shape(`${key}:sp${sd}`, 'g', { parent: g, html: ARROW(0.9, col) }), { transform: `translate(${r1(p.x + dxs)} ${r1(p.y + 4)}) rotate(${sd < 0 ? 180 : 0})`, style: `opacity:${r1(sg * Math.sin(Math.PI * ph) ** 0.5 * 100) / 100}` });
    }
  }
}

/** A wavy infrared line from a to b, crests moving forward; drawn up to share prog (0..1), with a head when it arrives. */
function irLine(live, k, parent, a, b, prog, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, lam = o.lam ?? 24, amp = o.amp ?? 7, lw = o.width ?? 4.5, t = live.t;
  const end = L * clamp01(prog), N = Math.max(2, Math.ceil(end / 4)), pts = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * end, env = Math.min(1, s / 12, (L - s) / 12 + 0.3), off = amp * env * Math.sin(TAU * (s / lam - t * 1.1));
    pts.push(`${r1(a[0] + ux * s - uy * off)} ${r1(a[1] + uy * s + ux * off)}`);
  }
  const d = end > 1 ? 'M' + pts.join('L') : 'M0 0', op = o.alpha ?? 1;
  live.attrs(live.shape(`${k}:r`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.warm};stroke-width:${lw + 3};stroke-linecap:round;stroke-linejoin:round;opacity:${r1(0.85 * op * 100) / 100}` });
  live.attrs(live.shape(`${k}:c`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.heat};stroke-width:${lw};stroke-linecap:round;stroke-linejoin:round;opacity:${op}` });
  const hd = prog >= 0.98 ? chevron(0, 0, 0, 8, COL.warm, lw + 0.5) : '';
  live.attrs(live.shape(`${k}:h`, 'g', { parent, html: hd }), { transform: `translate(${r1(a[0] + ux * end)} ${r1(a[1] + uy * end)}) rotate(${r1(Math.atan2(uy, ux) * 180 / Math.PI)})`, style: `opacity:${op}` });
}

/**
 * irRelay(live, key, from, molPoint, o): infrared (wavy orange-red lines) leaves the ground at from, travels to a gas
 * pill at molPoint, the pill glows when it arrives, then two thinner lines leave the pill: one back down to the ground,
 * one up / sideways. o.escape (0..1): that share of o.n ground lines skips the gas and goes on to o.space.
 * @o gas ('CO2' | 'CH4' | 'H2O'), size (26 pill), n (1), gap (34 px between ground lines), back [x, y] (down end),
 *    out [x, y] (up end), space [x, y] (escaping end), delay, narr { up: 'infrared', gas: 'pill-co2', back: 'ir-back',
 *    out: 'ir-out', escape: 'ir-escape' }. Rest frame full (all lines drawn, crests moving).
 */
export function irRelay(live, key, from, mol, o = {}) {
  keep(live, o);
  const t = live.t, d0 = o.delay ?? 0, f = o.gas ?? 'CO2', n = Math.max(1, o.n ?? 1), ne = Math.round(n * clamp01(o.escape ?? 0)), gap = o.gap ?? 34, ids = o.narr ?? {};
  const pw = pillW(f, o.size ?? 26), ph = Math.max(26, o.size ?? 26) * 1.42;
  const gU = narr(live, live.shape(`${key}:u`, 'g'), ids.up ?? 'infrared'), gE = narr(live, live.shape(`${key}:e`, 'g'), ids.escape ?? 'ir-escape');
  const gM = live.shape(`${key}:m`, 'g'), gBk = narr(live, live.shape(`${key}:bk`, 'g'), ids.back ?? 'ir-back'), gO = narr(live, live.shape(`${key}:o`, 'g'), ids.out ?? 'ir-out');
  const g1 = grow(t, d0, 0.9), arrived = clamp01((t - d0 - 0.9) / 0.3), g2 = grow(t, d0 + 1.2, 0.9);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = [from[0] + (i - (n - 1) / 2) * gap, from[1]], esc = i >= n - ne;
    if (esc) {
      const sp = o.space ?? [mol[0] + pw * 1.6, mol[1] - 170];
      irLine(live, `${key}:x${i}`, gE, a, [sp[0] + (i - (n - 1) / 2) * gap * 0.6, sp[1]], g1, { alpha: 0.8 });
    } else {
      irLine(live, `${key}:i${i}`, gU, a, [mol[0] + (k - (n - ne - 1) / 2) * Math.min(14, pw * 0.2), mol[1] + ph / 2 + 4], g1); k++;
    }
  }
  const pulse = arrived * (0.75 + 0.25 * Math.sin(t * 4));
  live.attrs(live.shape(`${key}:gw`, 'ellipse', { parent: gM }), { cx: r1(mol[0]), cy: r1(mol[1] + 2), rx: r1(pw / 2 + 18), ry: r1(ph / 2 + 14), style: `fill:${glossOf(COL.heat, 30)};opacity:${r1(0.6 * pulse * 100) / 100}` });
  live.attrs(live.shape(`${key}:pl`, 'g', { parent: gM, html: pill(f, mol[0], mol[1], { size: o.size ?? 26, narr: ids.gas }) }), {});
  if (k > 0) {
    const bk = o.back ?? [mol[0] - pw * 1.9, from[1] - 6], ot = o.out ?? [mol[0] - pw * 1.7, mol[1] - 120];
    irLine(live, `${key}:b`, gBk, [mol[0] - pw * 0.5, mol[1] + ph * 0.3], bk, g2, { width: 3.2, amp: 6 });
    irLine(live, `${key}:o`, gO, [mol[0] - pw * 0.4, mol[1] - ph / 2 - 2], ot, g2, { width: 3.2, amp: 6 });
  }
}

/**
 * warmFront(live, key, box, o): the air above a surface takes up warmth: a soft warm tint creeps up from the bottom of
 * box over o.rise seconds and holds, faint wisps rise in it. o.strength 0 = clear air, nothing drawn.
 * @o rise (3), strength (1), delay, top (false: draw a dashed top edge on the warm air), grow (0..1) + growPx (60): the
 *    top edge rises that far after the tint fills (the warm column expands), narr ('warm-air').
 */
export function warmFront(live, key, box, o = {}) {
  keep(live, o);
  const k = clamp01(o.strength ?? 1);
  if (k <= 0) return;
  const t = live.t, d0 = o.delay ?? 0, u = easeOut((t - d0) / (o.rise ?? 3)), gu = (o.grow ?? 0) * easeOut((t - d0 - (o.rise ?? 3) * 0.7) / 1.4);
  const top = box.y - gu * (o.growPx ?? 60), y = box.y + box.h - (box.y + box.h - top) * u, id = `${key.replace(/\W/g, '')}-wf`;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'warm-air');
  live.attrs(live.shape(`${key}:gr`, 'linearGradient', { parent: g, html: `<stop offset="0" style="stop-color:${COL.warm};stop-opacity:0"/><stop offset="0.35" style="stop-color:${COL.warm};stop-opacity:${r1(0.22 * k * 100) / 100}"/><stop offset="1" style="stop-color:${COL.heat};stop-opacity:${r1(0.42 * k * 100) / 100}"/>` }), { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  live.attrs(live.shape(`${key}:t`, 'rect', { parent: g }), { x: r1(box.x), y: r1(y), width: r1(box.w), height: r1(Math.max(0, box.y + box.h - y)), rx: r1(Math.min(40, box.w * 0.18)), style: `fill:url(#${id})` });
  if (o.top) live.attrs(live.shape(`${key}:e`, 'path', { parent: g }), { d: `M${r1(box.x + 8)} ${r1(y)}H${r1(box.x + box.w - 8)}`, style: `fill:none;stroke:${COL.warm};stroke-width:3;stroke-dasharray:10 8;stroke-linecap:round;opacity:${r1(0.8 * u * 100) / 100}` });
  const n = Math.max(2, Math.round(2 + k * 3)), hh = (box.y + box.h - y) * 0.8;
  for (let i = 0; i < n; i++) {
    const cx = box.x + ((i + 0.5) * box.w) / n;
    packets(live, `${key}:w${i}`, track([[cx, box.y + box.h - 6], [cx + 4, box.y + box.h - 6 - Math.max(20, hh)]]), { parent: g, period: 2.8, m: 2, plen: 40, phase: hash(i + 13), alpha: 0.55 * k * u, col: glossOf(COL.warm, 35), rim: COL.warm, width: 3, amp: 5, head: false });
  }
}

/** soundRings(live, key, x, y, o): rings spreading from a point (a bell, a mouth). o.on false: only the point.
 *  @o r (90), m (3 rings), period (1.6), arc [a0, a1] deg (a part ring, 0 = right; default full), col, dot (true), narr ('sound') */
export function soundRings(live, key, x, y, o = {}) {
  keep(live, o);
  const t = live.t, R = o.r ?? 90, m = o.m ?? 3, per = o.period ?? 1.6, col = o.col ?? 'var(--sim-series-7)', g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'sound');
  for (let j = 0; j < m; j++) {
    const ph = ((t / per + j / m) % 1 + 1) % 1, rr = 10 + ph * (R - 10), op = o.on === false ? 0 : r1(Math.sin(Math.PI * ph) ** 0.7 * 0.9 * 100) / 100;
    let d;
    if (o.arc) { const a0 = o.arc[0] * Math.PI / 180, a1 = o.arc[1] * Math.PI / 180; d = `M${r1(x + rr * Math.cos(a0))} ${r1(y + rr * Math.sin(a0))}A${r1(rr)} ${r1(rr)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r1(x + rr * Math.cos(a1))} ${r1(y + rr * Math.sin(a1))}`; }
    else d = `M${r1(x - rr)} ${r1(y)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(2 * rr)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-2 * rr)} 0`;
    live.attrs(live.shape(`${key}:r${j}`, 'path', { parent: g }), { d, style: `fill:none;stroke:${shade(col, 62)};stroke-width:7;stroke-linecap:round;opacity:${r1(op * 0.45 * 100) / 100}` });
    live.attrs(live.shape(`${key}:c${j}`, 'path', { parent: g }), { d, style: `fill:none;stroke:${col};stroke-width:4;stroke-linecap:round;opacity:${op}` });
  }
  if (o.dot !== false) live.attrs(live.shape(`${key}:d`, 'g', { parent: g, html: `<circle cx="0" cy="2" r="9" ${fill(shade(col, 60))}/><circle cx="0" cy="0" r="9" ${fill(col, `stroke:${shade(col, 62)};stroke-width:2`)}/><circle cx="-3" cy="-3" r="3" ${fill(glossOf(col, 30))}/>` }), { transform: `translate(${r1(x)} ${r1(y)})` });
}
/** puffs(live, key, x, y, o): breath puffs drifting from a point (a mouth) and fading. @o dir [dx, dy] ([1, -0.35]), d (80), m (3), period (2.2), s (1), narr ('puffs') */
export function puffs(live, key, x, y, o = {}) {
  keep(live, o);
  const t = live.t, [dx0, dy0] = o.dir ?? [1, -0.35], dl = Math.hypot(dx0, dy0) || 1, D = o.d ?? 80, m = o.m ?? 3, per = o.period ?? 2.2, S = o.s ?? 1, col = COL.cloud;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'puffs');
  for (let j = 0; j < m; j++) {
    const ph = ((t / per + j / m) % 1 + 1) % 1, cx = x + (dx0 / dl) * D * ph, cy = y + (dy0 / dl) * D * ph, s = S * (0.5 + 0.8 * ph), op = r1(Math.sin(Math.PI * ph) ** 0.6 * 0.95 * 100) / 100;
    const blob = [[-9, 2, 9], [3, -4, 11], [13, 3, 8]].map(([bx, by, br]) => `<circle cx="${bx}" cy="${by}" r="${br}"/>`).join('');
    live.attrs(live.shape(`${key}:p${j}`, 'g', { parent: g, html: `<g style="fill:${shade(col, 70)}" transform="translate(0 2.5)">${blob}</g><g style="fill:${col};stroke:${shade(col, 72)};stroke-width:1.5">${blob}</g><circle cx="0" cy="-7" r="3.5" style="fill:${glossOf(col, 30)}"/>` }), { transform: `translate(${r1(cx)} ${r1(cy)}) scale(${r1(s * 100) / 100})`, style: `opacity:${op}` });
  }
}

/**
 * orbit(o): a dashed orbit seen in perspective (an ellipse), split so a planet can pass behind or in front of the Sun.
 * Paint svgBack, then the Sun, then svgFront, then the planet at at(deg). Static.
 * @o cx, cy (the Sun), rx (220), ry (70), tilt (deg, 0), ecc (0..0.1: the slightly oval real orbit, Sun at a focus), id, narr ('orbit')
 * at(deg): 0 = right, 90 = front (nearest, bottom), 180 = left, 270 = back. -> { x, y, s (0.85 back .. 1.15 front), front }
 */
export function orbit(o = {}) {
  const cx = o.cx ?? 340, cy = o.cy ?? 230, rx = o.rx ?? 220, e = Math.max(0, Math.min(0.3, o.ecc ?? 0)), ry = (o.ry ?? 70) * Math.sqrt(1 - e * e);
  const tl = (o.tilt ?? 0) * Math.PI / 180, ox = -e * rx;
  const P = (a) => { const px = ox + rx * Math.cos(a), py = ry * Math.sin(a); return [cx + px * Math.cos(tl) - py * Math.sin(tl), cy + px * Math.sin(tl) + py * Math.cos(tl)]; };
  const arc = (a0, a1) => { let d = ''; for (let i = 0; i <= 48; i++) { const p = P(a0 + (a1 - a0) * i / 48); d += `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`; } return d; };
  const line = (d, op) => `<path d="${d}" style="fill:none;stroke:${shade(COL.rim, 62)};stroke-width:6;stroke-linecap:round;opacity:${r1(op * 0.3 * 100) / 100}"/><path d="${d}" style="fill:none;stroke:var(--sim-ice);stroke-width:3;stroke-dasharray:12 10;stroke-linecap:round;opacity:${op}"/>`;
  const nr = o.narr ?? 'orbit';
  const plane = `<path d="${arc(0, TAU)}Z" ${fill('var(--sim-set-sky-low)', 'opacity:0.14')}/>`;
  return {
    svgBack: `<g data-narr="${nr}">${plane}${line(arc(Math.PI, TAU), 0.65)}</g>`,
    svgFront: `<g data-narr="${nr}">${line(arc(0, Math.PI), 1)}</g>`,
    at: (deg) => { const a = deg * Math.PI / 180, p = P(a), sn = Math.sin(a); return { x: p[0], y: p[1], s: 1 + 0.15 * sn, front: sn > 0 }; },
  };
}

// ---------------------------------------------------------------- wave 3 (L06 winds, L07 currents)
/** slopeTrack(line, off, from, to): points off px above a surface polyline (top to floor), from u0 to u1 (0..1 along
 *  it; 0 = top). Feed airArrow: slopeTrack(L.leftLine, 18, 0.85, 0.2) runs up the slope. Never reaches the peak. */
export function slopeTrack(line, off = 18, from = 0.85, to = 0.2, n = 14) {
  // either order works: the line is turned top first (Cast's rightLine runs floor to top), then smoothed like the drawn edge
  const top = line[0][1] <= line[line.length - 1][1] ? line : line.slice().reverse();
  const tr = track(smooth(top)), cl = (u) => Math.max(0.08, Math.min(0.97, u)), out = [];
  for (let i = 0; i <= n; i++) {
    const u = cl(from + (to - from) * i / n), p = tr.at(u * tr.L);
    let nx = Math.sin(p.a), ny = -Math.cos(p.a);
    if (ny > 0) { nx = -nx; ny = -ny; }
    out.push([p.x + nx * off, p.y + ny * off]);
  }
  return out;
}
/** breeze(live, key, L, o): both slopes of a Cast slope landscape at once. o.dir 'up' (warm red, valley breeze by day)
 *  | 'down' (cool blue, mountain breeze at night); n (2 arrows a slope), off (20), span [0.85, 0.22] (floor end, top
 *  end), size (0.9), speed, narr ('breeze'). */
export function breeze(live, key, L, o = {}) {
  const up = (o.dir ?? 'up') === 'up', [uf, ut] = o.span ?? [0.85, 0.22], off = o.off ?? 20, n = Math.max(1, o.n ?? 2);
  [['l', L.leftLine], ['r', L.rightLine]].forEach(([k, line]) => {
    const pts = up ? slopeTrack(line, off, uf, ut) : slopeTrack(line, off, ut, uf), len = track(pts).L;
    airArrow(live, `${key}:${k}`, pts, up ? 'warm' : 'cool', { size: o.size ?? 0.9, speed: o.speed ?? 40, gap: Math.max(60, len / n), narr: o.narr ?? 'breeze', smooth: false, run: o.run });
  });
}

/** globeCells(live, key, G, o): the three-cell loops of Fig 13.9b hugging the right limb of a globe drawn with lat 0,
 *  roll 0 (G = globe(...)). Cells 0 (0-30), 1 (30-60), 2 (60-90); air rises (red) at 0 and 60, sinks (blue) at 30 and 90.
 *  The surface leg rides just outside the limb. @o hemi 'N' | 'S' | 'both', cells ([0, 1, 2]), focus (index: lit,
 *  others dimmed), size (1: band depth and arrow size), side ('right' | 'left'), speed (34), narr ('cells'; each cell
 *  'cell-0..2'). */
export function globeCells(live, key, G, o = {}) {
  keep(live, o);
  const { cx, cy, r } = G, k = o.size ?? 1, R0 = r * 1.05, R1 = r * (1.05 + 0.24 * k), side = o.side === 'left' ? -1 : 1;
  const hemis = o.hemi === 'S' ? [-1] : o.hemi === 'both' ? [1, -1] : [1];
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'cells'), D = Math.PI / 180;
  const P = (R, la, h) => [cx + side * R * Math.cos(la * D), cy - h * R * Math.sin(la * D)];
  const arc = (R, a, b, h) => Array.from({ length: 7 }, (_, i) => P(R, a + (b - a) * i / 6, h));
  for (const h of hemis) for (const c of o.cells ?? [0, 1, 2]) {
    const a = c * 30 + 3, b = c * 30 + 27, rise = c !== 1; // rising leg at a for cells 0 and 2, at b for cell 1
    const Rm = (R0 + R1) / 2;
    const pts = rise
      ? [P(Rm, a - 2, h), ...arc(R1, a, b, h), P(Rm, b + 2, h), ...arc(R0, b, a, h)]
      : [P(Rm, a - 2, h), ...arc(R0, a, b, h), P(Rm, b + 2, h), ...arc(R1, b, a, h)];
    const tr = track(smooth(pts, true, 5), true), cg = narr(live, live.shape(`${key}:c${h}${c}`, 'g', { parent: g }), `cell-${c}`);
    live.attrs(cg, { style: `opacity:${o.focus != null && o.focus !== c ? 0.28 : 1}` });
    live.attrs(live.shape(`${key}:t${h}${c}r`, 'path', { parent: cg }), { d: tr.d, style: `fill:none;stroke:${shade(COL.rim, 70)};stroke-width:${r1(17 * k)};stroke-linejoin:round;opacity:0.16` });
    live.attrs(live.shape(`${key}:t${h}${c}`, 'path', { parent: cg }), { d: tr.d, style: `fill:none;stroke:var(--sim-ice);stroke-width:${r1(12 * k)};stroke-linejoin:round;opacity:0.7` });
    arrowsOn(live, `${key}:${h}${c}:`, tr, (p) => {
      // warm near the rising side, cool near the sinking side, a blend between (by latitude across the cell)
      const dx = p.x - cx, dy = p.y - cy, la = Math.asin(Math.max(-1, Math.min(1, -h * dy / (Math.hypot(dx, dy) || 1)))) / D;
      const f = clamp01((la - c * 30) / 30), w = rise ? 1 - f : f;
      return mixWarm(w > 0.7 ? 100 : w < 0.3 ? 0 : 50);
    }, { parent: cg, gap: o.gap ?? 50 * k, size: o.arrow ?? 0.62 * k, speed: o.speed ?? 34 });
  }
}
/** beltTags(G, o) -> markup: the pressure belts as words beside the globe, outside the limb, with short leaders:
 *  Low at 0, High at 30, Low at 60, High at 90 (and the south with o.hemi 'both' | 'S'). @o side ('left' | 'right';
 *  put them on the side without cells), size (26), lats ([0, 30, 60, 90]), lead (26), narr per word ('low' / 'high'). */
export function beltTags(G, o = {}) {
  const { cx, cy, r } = G, side = o.side === 'right' ? 1 : -1, size = o.size ?? 26, lead = o.lead ?? 26, D = Math.PI / 180;
  const hemis = o.hemi === 'S' ? [-1] : o.hemi === 'both' ? [1, -1] : [1];
  let s = '';
  const done = new Set();
  for (const h of hemis) for (const la of o.lats ?? [0, 30, 60, 90]) {
    if (la === 0 && done.has(0)) continue;
    done.add(la);
    const word = la % 60 === 0 ? 'Low' : 'High', hi = word === 'High', col = hi ? COL.cool : COL.warm;
    if (la === 90) continue;
    const x0 = cx + side * r * Math.cos(la * D), y0 = cy - h * r * Math.sin(la * D), x1 = x0 + side * lead;
    s += `<g data-narr="${hi ? 'high' : 'low'}"><path d="M${r1(x0 + side * 2)} ${r1(y0)}L${r1(x1)} ${r1(y0)}" ${stroke(col, 3, 'stroke-linecap:round')}/><circle cx="${r1(x0)}" cy="${r1(y0)}" r="4.5" ${fill(col)}/>`
      + tag(x1 + side * 4, y0, word, { size, tone: col, ink: `color-mix(in oklab, ${col} 55%, var(--sim-label))`, align: side > 0 ? 'left' : 'right' }) + '</g>';
  }
  // the poles: the word above (north) or below (south) the pole, on the tag side, with a bent leader
  for (const h of hemis) if ((o.lats ?? [0, 30, 60, 90]).includes(90)) {
    const x0 = cx, y0 = cy - h * r, col = COL.cool, x1 = cx + side * r * 0.32, y1 = y0 - h * size * 0.9;
    s += `<g data-narr="high"><path d="M${r1(x0)} ${r1(y0 - h * 3)}Q${r1(x0)} ${r1(y1)} ${r1(x1)} ${r1(y1)}" ${stroke(col, 3, 'fill:none;stroke-linecap:round')}/><circle cx="${r1(x0)}" cy="${r1(y0)}" r="4.5" ${fill(col)}/>`
      + tag(x1 + side * 4, y1, 'High', { size, tone: col, ink: `color-mix(in oklab, ${col} 55%, var(--sim-label))`, align: side > 0 ? 'left' : 'right' }) + '</g>';
  }
  return s;
}

/** Named map windows for worldMap ([[lon0, lat0], [lon1, lat1]]; lon1 may pass 180 for the Pacific). */
export const MAP_EXTENTS = { world: [[-180, -80], [180, 82]], worldPacific: [[20, -80], [380, 82]], northAtlantic: [[-100, 6], [22, 72]], pacific: [[110, -62], [290, 62]], indian: [[25, -50], [120, 30]] };
/**
 * worldMap(g, o) -> { svg, at([lon, lat]) -> [x, y], inside([lon, lat]), box, narr }   g: await loadGlobe().
 * A flat land map (a mild cylindrical projection fitted to the box): calm sea gradient, land with a darker coast rim and
 * ice at the poles; land only, never country lines. @o x, y, w, h, extent (MAP_EXTENTS name or [[lon0, lat0], [lon1, lat1]]),
 * india (India from the Survey of India layer + CREDIT inside the box), credit { size (15), side 'left' }, graticule
 * (equator dashed + both tropics; o.labels 'right' | 'left' | false: words outside the box), labelSize (20), id.
 * narr 'map', 'land', 'equator', 'tropics', 'india'.
 */
export function worldMap(g, o = {}) {
  const box = { x: o.x ?? 0, y: o.y ?? 0, w: o.w ?? 680, h: o.h ?? 360 }, id = o.id ?? 'wm', rx = 16;
  const ext = typeof o.extent === 'string' ? MAP_EXTENTS[o.extent] : (o.extent ?? MAP_EXTENTS.world);
  const [[lo0, la0], [lo1, la1]] = ext, D = Math.PI / 180, c = (lo0 + lo1) / 2, mid = (la0 + la1) / 2;
  const sx = (lo1 - lo0) * D, sy = (la1 - la0) * D, k = Math.max(0.8, Math.min(1.3, (box.h / sy) / (box.w / sx)));
  let s = `<defs><linearGradient id="${id}-sea" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:color-mix(in oklab, ${COL.sea} 82%, ${COL.seaLit})"/></linearGradient>`
    + `<clipPath id="${id}-clip"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${rx}"/></clipPath></defs>`
    + `<g data-narr="${o.narr ?? 'map'}"><rect x="${box.x}" y="${box.y + 4}" width="${box.w}" height="${box.h}" rx="${rx}" ${fill(shade(COL.rim, 60), 'opacity:0.25')}/>`
    + `<g clip-path="url(#${id}-clip)"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" style="fill:url(#${id}-sea)"/>`;
  // no data yet: a plain linear map (longitudes wrapped into the window, like the projection)
  let at = ([lon, lat]) => [box.x + ((((lon - c + 540) % 360) - 180 + (c - lo0)) / (lo1 - lo0)) * box.w, box.y + ((la1 - lat) / (la1 - la0)) * box.h];
  if (g) {
    const raw = (l, p) => [l, p * k];
    const sc = Math.min(box.w / sx, box.h / (sy * k));
    const proj = g.d3.geoProjection(raw).rotate([-c, 0]).scale(sc).translate([box.x + box.w / 2, box.y + box.h / 2 + sc * k * mid * D])
      .clipExtent([[box.x - 2, box.y - 2], [box.x + box.w + 2, box.y + box.h + 2]]).precision(0.5);
    const path = g.d3.geoPath(proj), d = (f) => (path(f) || '').replace(/(\.\d)\d+/g, '$1');
    at = (ll) => proj(ll);
    // swell lines: calm, faint, sea only
    for (let i = 1; i < 7; i++) s += `<path d="M${box.x} ${r1(box.y + box.h * i / 7)}q${r1(box.w / 8)} -6 ${r1(box.w / 4)} 0t${r1(box.w / 4)} 0t${r1(box.w / 4)} 0t${r1(box.w / 4)} 0" ${stroke(glossOf(COL.seaLit, 40), 2, 'opacity:0.22')}/>`;
    const land = d(g.land), iceN = at([c, 68])[1], iceS = at([c, -62])[1];
    s += `<clipPath id="${id}-land"><path d="${land}"/></clipPath>`
      + `<g data-narr="land"><path d="${land}" transform="translate(0 2.5)" ${fill(shade(COL.land, 62))}/><path d="${land}" ${fill(COL.land)}/>`
      + `<g clip-path="url(#${id}-land)"><path d="${land}" transform="translate(2 3)" ${stroke(shade(COL.land, 82), 5, 'opacity:0.55')}/>`
      + (iceN > box.y ? `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${r1(iceN - box.y)}" ${fill('var(--sim-ice)', 'opacity:0.85')}/>` : '')
      + (iceS < box.y + box.h ? `<rect x="${box.x}" y="${r1(iceS)}" width="${box.w}" height="${r1(box.y + box.h - iceS)}" ${fill('var(--sim-ice)', 'opacity:0.9')}/>` : '')
      + `<path d="${land}" transform="translate(-1.5 -1.5)" ${stroke(glossOf(COL.land, 50), 2, 'opacity:0.6')}/></g>`
      + `<path d="${land}" ${stroke(shade(COL.land, 58), 2, 'stroke-linejoin:round')}/></g>`;
    if (o.india) s += `<path data-narr="india" d="${d(g.india)}" ${fill('color-mix(in oklab, var(--sim-elev-mid) 55%, var(--sim-strata-1))', `stroke:${COL.ink};stroke-width:1.6;stroke-linejoin:round`)}/>`;
  }
  let lab = '';
  if (o.graticule) for (const la of [0, 23.5, -23.5]) {
    const y = at([c, la])[1];
    if (y < box.y + 4 || y > box.y + box.h - 4) continue;
    const eq = la === 0;
    s += `<path data-narr="${eq ? 'equator' : 'tropics'}" d="M${box.x} ${r1(y)}H${box.x + box.w}" ${stroke(eq ? COL.warm : glossOf(COL.ink, 25), eq ? 3 : 2, eq ? 'stroke-dasharray:12 8' : 'stroke-dasharray:4 7;opacity:0.8')}/>`;
    if (eq && o.labels !== false) {
      const left = o.labels === 'left', size = o.labelSize ?? 20;
      lab += `<text data-narr="equator" x="${r1(left ? box.x - 8 : box.x + box.w + 8)}" y="${r1(y + size * 0.34)}" text-anchor="${left ? 'end' : 'start'}" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">Equator</text>`;
    }
  }
  s += `</g><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${rx}" ${stroke(COL.rim, 3)}/>`
    + `<rect x="${box.x + 3}" y="${box.y + 3}" width="${box.w - 6}" height="${box.h - 6}" rx="${rx - 3}" ${stroke(glossOf(COL.seaLit, 40), 1.5, 'opacity:0.6')}/>`;
  if (o.india && g) s += creditFit(box, o.credit ?? {});
  const inside = (ll) => { const p = at(ll); return !!p && p[0] >= box.x && p[0] <= box.x + box.w && p[1] >= box.y && p[1] <= box.y + box.h; };
  return { svg: s + lab + '</g>', at, inside, box, narr: ['map', 'land', 'equator'] };
}

/** basinGyre(live, key, map, o): a ring of current going round an ocean basin on a worldMap. N turns clockwise, S counter
 *  clockwise (the book). The west edge is a strong narrow warm (red) flow moving away from the equator; the east edge a
 *  broad slower cool (blue) return; the two cross legs turn from one colour to the other halfway.
 *  @o lon0, lon1, lat0, lat1 (the basin box), hemi ('N' | 'S'; default from the latitudes), warmSide ('west' | 'east'),
 *  speed (42), w (12), inset (0.1 of the box kept clear at each edge), narr ('gyre'), id (key suffix). */
export function basinGyre(live, key, map, o = {}) {
  keep(live, o);
  const h = o.hemi ?? ((o.lat0 + o.lat1) / 2 >= 0 ? 'N' : 'S'), west = (o.warmSide ?? 'west') === 'west';
  const A = map.at([o.lon0, o.lat0]), B = map.at([o.lon1, o.lat1]);
  const xa = Math.min(A[0], B[0]), xb = Math.max(A[0], B[0]), ya = Math.min(A[1], B[1]), yb = Math.max(A[1], B[1]);
  const ins = o.inset ?? 0.1, x0 = xa + (xb - xa) * ins * 0.5, x1 = xb - (xb - xa) * ins, y0 = ya + (yb - ya) * ins, y1 = yb - (yb - ya) * ins;
  // in box units u (0 west .. 1 east), v (0 poleward edge .. 1 equator edge); P maps them to the screen
  const P = (u, v) => [west ? x0 + (x1 - x0) * u : x1 - (x1 - x0) * u, h === 'N' ? y0 + (y1 - y0) * v : y1 - (y1 - y0) * v];
  const arc = (cu, cv, ru, rv, a0, a1) => Array.from({ length: 6 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 5) * Math.PI / 180; return [cu + ru * Math.cos(a), cv + rv * Math.sin(a)]; });
  const rw = 0.14, re = 0.3, rv = 0.32; // tight corners on the warm west side, broad on the east
  const legs = [
    // west: up the west edge, away from the equator (v 1 -> 0)
    { pts: [[0, 1 - rv], [0, 0.5], [0, rv]], kind: 'warm', w: 0.8, sp: 1.5 },
    { pts: [...arc(rw, rv, rw, rv, 180, 270), [0.5, 0]], kind: 'warm', w: 1, sp: 1, head: false },
    { pts: [[0.5, 0], ...arc(1 - re, rv, re, rv, 270, 360)], kind: 'cold', w: 1, sp: 1 },
    { pts: [[1, rv], [1, 0.5], [1, 1 - rv]], kind: 'cold', w: 1.5, sp: 0.7 },
    { pts: [...arc(1 - re, 1 - rv, re, rv, 0, 90), [0.5, 1]], kind: 'cold', w: 1, sp: 1, head: false },
    { pts: [[0.5, 1], ...arc(rw, 1 - rv, rw, rv, 90, 180)], kind: 'warm', w: 1, sp: 1 },
  ];
  const w = o.w ?? 12;
  legs.forEach((L, i) => current(live, `${key}:${i}`, L.pts.map(([u, v]) => P(u, v)), L.kind, { w: w * L.w, speed: (o.speed ?? 42) * L.sp, head: L.head, headSize: 0.75, narr: o.narr ?? 'gyre', run: o.run, alpha: o.alpha }));
}
/** acc(live, key, map, o): the Antarctic Circumpolar Current, a long eastward band across the whole map at o.lat
 *  (-58). Cool. @o lat, w (16), speed (40), narr ('acc'). Returns { y, x0, x1 } (put a tag above or below it). */
export function acc(live, key, map, o = {}) {
  const b = map.box, la = o.lat ?? -58, n = 9, pts = [];
  const y = map.at([0, la])[1];
  for (let i = 0; i <= n; i++) { const x = b.x + 14 + (b.w - 40) * i / n; pts.push([x, y + Math.sin(i * 1.3) * 5]); }
  current(live, `${key}:a`, pts, 'cold', { w: o.w ?? 16, speed: o.speed ?? 40, narr: o.narr ?? 'acc', run: o.run });
  return { y, x0: b.x + 14, x1: b.x + b.w - 26 };
}
/** The North Atlantic route of L07 in [lon, lat]: Gulf of Mexico, Florida Strait, Gulf Stream, North Atlantic Drift to Norway. */
export const DRIFT = [[-90, 24], [-82, 25], [-78, 30], [-70, 38], [-50, 46], [-30, 52], [-10, 58], [5, 62]];
/** The cold Labrador Current down the Canadian coast. */
export const LABRADOR = [[-60, 66], [-58, 56], [-55, 48]];
/** driftPath(live, key, map, o): the warm Gulf Stream / North Atlantic Drift (narr 'drift') and the cold Labrador
 *  Current (narr 'labrador') on a worldMap (extent 'northAtlantic'). @o warm (true), cold (true), w (14), speed (45). */
export function driftPath(live, key, map, o = {}) {
  if (o.warm !== false) current(live, `${key}:w`, DRIFT.map(map.at), 'warm', { w: o.w ?? 14, speed: o.speed ?? 45, narr: o.narr ?? 'drift', run: o.run });
  if (o.cold !== false) current(live, `${key}:c`, LABRADOR.map(map.at), 'cold', { w: (o.w ?? 14) * 0.9, speed: (o.speed ?? 45) * 0.8, narr: 'labrador', run: o.run });
}

// ---------------------------------------------------------------- wave 4: L08 water + carbon, L09 nitrogen
const SMOKE = 'color-mix(in oklab, color-mix(in oklab, var(--sim-strata-5) 50%, var(--sim-strata-4)) 78%, black)';
const MUD = `color-mix(in oklab, var(--sim-strata-2) 80%, ${COL.water})`;
const FIRE_Y = 'color-mix(in oklch, var(--sim-warning) 70%, white)';
const toneOf = (kind) => (kind === 'drop' ? COL.water : PILL_TONE[String(kind).replace(/[+-]$/, '')] ?? 'var(--sim-series-5)');
/** A token centred on 0 0: a drop or a pill (26 px floor); ring: the dashed follow-me ring. */
function tokenHtml(kind, size, ring) {
  const isDrop = kind === 'drop', rx = isDrop ? size * 0.9 : pillW(kind, size) / 2 + 7, ry = isDrop ? size * 0.9 : size * 0.71 + 7;
  return (ring ? `<ellipse rx="${r1(rx)}" ry="${r1(ry)}" ${stroke('var(--sim-accent)', 3.5, 'stroke-dasharray:5 5')}/>` : '')
    + (isDrop ? DROP(size / 24, COL.water) : pill(kind, 0, 0, { size }));
}
/** Where a tag goes beside a track at fraction at: out px off the path (> 0 left of travel, above a path going right),
 *  or, with away [cx, cy], on the side facing away from that point. Clamped to W. */
function besideAt(tr, at, text, size, out, W, away) {
  const p = tr.at(clamp01(at) * tr.L), lines = Array.isArray(text) ? text : String(text).split('\n');
  let nx = Math.sin(p.a), ny = -Math.cos(p.a), k = Math.abs(out);
  if (away) { if (nx * (p.x - away[0]) + ny * (p.y - away[1]) < 0) { nx = -nx; ny = -ny; } } else if (out < 0) { nx = -nx; ny = -ny; }
  const hw = (Math.max(...lines.map((l) => textW(l, size))) + 22) / 2, hh = size * (lines.length > 1 ? 1.25 : 0.74);
  const d = k + hw * Math.abs(nx) + hh * Math.abs(ny);
  let lx = p.x + nx * d, ly = p.y + ny * d;
  if (W) lx = Math.max(hw + 4, Math.min(W - hw - 4, lx));
  return [lx, ly];
}
const headOn = (live, k, parent, tr, s, col, op = 1) => {
  const e = tr.at(tr.L);
  live.attrs(live.shape(k, 'g', { parent, html: ARROW(s, col) }), { transform: `translate(${r1(e.x - Math.cos(e.a) * 12 * s)} ${r1(e.y - Math.sin(e.a) * 12 * s)}) rotate(${r1(e.a * 180 / Math.PI)})`, style: `opacity:${op}` });
};

/**
 * tokenRun(live, key, points, kind, n, o): the OPEN-path partner of tokenLoop (Fig 13.13 arcs). n tokens (pill formula
 * or 'drop') travel from the first to the last point, evenly spaced, and start again; token 0 wears the dashed ring.
 * Faint lane, chunky head at the end. @o period (6 s a trip), size (26 floor), label { at 0..1, text, out (40; > 0 left of
 * travel), size (24) } beside the path, focus (true: lit lane + accent label; false: dimmed to o.alpha 0.28), alpha,
 * headSize (1), trackCol, smooth, delay (-0.6), W, narr ('run'). Returns the track.
 */
/** A polyline moved off px sideways (> 0 left of travel on screen, like label out): a parallel lane (wave 5, tokenRun o.offset). */
export function offsetLine(P, off) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dy / l) * off, p[1] - (dx / l) * off];
  });
}
export function tokenRun(live, key, points, kind = 'CO2', n = 3, o = {}) {
  keep(live, o);
  let path = points.length > 2 && o.smooth !== false ? smooth(points) : points;
  if (o.offset) path = offsetLine(path, o.offset);
  const tr = track(path), t = live.t, per = o.period ?? 6;
  const col = toneOf(kind), tcol = o.trackCol ?? col, lit = o.focus === true, hs = o.headSize ?? 1, size = Math.max(26, o.size ?? 26);
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'run');
  live.attrs(g, { style: `opacity:${o.alpha ?? (o.focus === false ? 0.28 : 1)}` });
  const lane = tr.part(0, Math.max(1, tr.L - 14 * hs)) || tr.d;
  live.attrs(live.shape(`${key}:t0`, 'path', { parent: g }), { d: lane, style: `fill:none;stroke:${tcol};stroke-width:${lit ? 24 : 18};stroke-linecap:round;stroke-linejoin:round;opacity:${lit ? 0.42 : 0.2}` });
  live.attrs(live.shape(`${key}:t1`, 'path', { parent: g }), { d: lane, style: `fill:none;stroke:${shade(tcol, 70)};stroke-width:3;stroke-dasharray:4 12;stroke-linecap:round;opacity:0.55` });
  headOn(live, `${key}:hd`, g, tr, hs, tcol);
  if (o.label) {
    const lb = o.label, sz = lb.size ?? 24, [lx, ly] = besideAt(tr, lb.at ?? 0.5, lb.text, sz, lb.out ?? 40, o.W);
    live.attrs(live.shape(`${key}:lb`, 'g', { parent: g, html: tag(lx, ly, lb.text, { size: sz, tone: lit ? 'var(--sim-accent)' : tcol }) }), {});
  }
  const gg = grow(t, o.delay ?? -0.6, 0.6), Lr = Math.max(1, tr.L - 26 * hs);
  for (let j = 0; j < n; j++) {
    const f = ((((t / per) + (j + 0.5) / n) % 1) + 1) % 1, p = tr.at(f * Lr), op = clamp01(Math.min(f, 1 - f) / 0.07);
    live.attrs(live.shape(`${key}:k${j}`, 'g', { parent: g, html: tokenHtml(kind, size, j === 0 && o.mark !== false) }), { transform: `translate(${r1(p.x)} ${r1(p.y)}) scale(${r1(gg * 100) / 100})`, style: `opacity:${r1(op * 100) / 100}` });
  }
  return tr;
}

/**
 * tokenChain(live, key, segments, o): matter that CHANGES form going round (Fig 13.15). segments: [{ points, formula
 * ('N2' | 'NH3' | 'NO2-' | 'NO3-' ...), label (step name, beside the lane, away from the loop centre), labelAt (0.5),
 * out, narr ('chain-<i>') }]. Each segment is its own lane (its formula's colour) with a head at its end; the next
 * segment starts where it ends (a closed loop). Tokens carry the segment's formula and swap with a 0.25 s squash at
 * each node. @o n (one per segment), period (12 s a lap), size (26), focus (segment index lit, others at o.alpha 0.28),
 * nodes [{ at: segIndex, text, out (40), narr ('node') }] rimmed tags beside the node at the START of that segment,
 * W, headSize (0.8), delay (-0.6), mark, narr ('chain'). Returns the tracks.
 */
/** Arc length where a segment's form changes (sg.endFormula), or null: sg.changeAt 0..1 of its length, or
 * sg.changePoint (index into sg.points: the change happens at that point); default 0.5. */
function changeS(sg, tr) {
  if (!sg.endFormula) return null;
  if (sg.changePoint != null && sg.points[sg.changePoint]) {
    const [px, py] = sg.points[sg.changePoint]; let best = 0, bd = Infinity;
    for (let k = 0; k <= 60; k++) { const s = tr.L * k / 60, q = tr.at(s), d = Math.hypot(q.x - px, q.y - py); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  return tr.L * clamp01(sg.changeAt ?? 0.5);
}
export function tokenChain(live, key, segments, o = {}) {
  keep(live, o);
  const t = live.t, per = o.period ?? 12, F = o.focus, hs = o.headSize ?? 0.8, size = Math.max(26, o.size ?? 26);
  const isF = (i) => (Array.isArray(F) ? F.includes(i) : F === i);
  const trs = segments.map((sg) => track(sg.points.length > 2 && o.smooth !== false ? smooth(sg.points) : sg.points));
  const Ls = trs.map((tr) => tr.L), Lt = Ls.reduce((a, b) => a + b, 0) || 1, all = trs.flatMap((tr) => tr.pts);
  const cen = [all.reduce((s, p) => s + p[0], 0) / all.length, all.reduce((s, p) => s + p[1], 0) / all.length];
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'chain');
  segments.forEach((sg, i) => {
    const tr = trs[i], col = toneOf(sg.formula), on = F == null || isF(i), lit = isF(i);
    const sgG = narr(live, live.shape(`${key}:s${i}`, 'g', { parent: g }), sg.narr ?? `chain-${i}`);
    live.attrs(sgG, { style: `opacity:${on ? 1 : (o.alpha ?? 0.28)}` });
    const cs = changeS(sg, tr), endL = Math.max(1, tr.L - 12 * hs), col2 = sg.endFormula ? toneOf(sg.endFormula) : col;
    const lane = (cs != null ? tr.part(0, Math.min(cs, endL)) : tr.part(0, endL)) || tr.d;
    live.attrs(live.shape(`${key}:s${i}t0`, 'path', { parent: sgG }), { d: lane, style: `fill:none;stroke:${col};stroke-width:${lit ? 24 : 18};stroke-linecap:round;stroke-linejoin:round;opacity:${lit ? 0.45 : 0.22}` });
    live.attrs(live.shape(`${key}:s${i}t1`, 'path', { parent: sgG }), { d: lane, style: `fill:none;stroke:${shade(col, 70)};stroke-width:3;stroke-dasharray:4 12;stroke-linecap:round;opacity:0.55` });
    if (cs != null) {
      // after the change point the lane wears the new form's colour
      const lane2 = tr.part(Math.min(cs, endL - 1), endL) || tr.d;
      live.attrs(live.shape(`${key}:s${i}t2`, 'path', { parent: sgG }), { d: lane2, style: `fill:none;stroke:${col2};stroke-width:${lit ? 24 : 18};stroke-linecap:round;stroke-linejoin:round;opacity:${lit ? 0.45 : 0.22}` });
      live.attrs(live.shape(`${key}:s${i}t3`, 'path', { parent: sgG }), { d: lane2, style: `fill:none;stroke:${shade(col2, 70)};stroke-width:3;stroke-dasharray:4 12;stroke-linecap:round;opacity:0.55` });
    }
    headOn(live, `${key}:s${i}hd`, sgG, tr, hs, col2);
    if (sg.label) {
      const sz = sg.size ?? o.labelSize ?? 24, [lx, ly] = besideAt(tr, sg.labelAt ?? 0.5, sg.label, sz, sg.out ?? o.out ?? 34, o.W, cen);
      live.attrs(live.shape(`${key}:s${i}lb`, 'g', { parent: sgG, html: tag(lx, ly, sg.label, { size: sz, tone: lit ? 'var(--sim-accent)' : col }) }), {});
    }
  });
  (o.nodes ?? []).forEach((nd, k) => {
    const tr = trs[nd.at] ?? trs[0], sz = nd.size ?? o.labelSize ?? 24, p = tr.at(0), vx = p.x - cen[0], vy = p.y - cen[1], vl = Math.hypot(vx, vy) || 1;
    const lines = Array.isArray(nd.text) ? nd.text : String(nd.text).split('\n'), hw = (Math.max(...lines.map((l) => textW(l, sz))) + 22) / 2, hh = sz * 0.74 * lines.length;
    const out = nd.out ?? 40;
    let lx = p.x + (vx / vl) * (out + hw * Math.abs(vx / vl)), ly = p.y + (vy / vl) * (out + hh * Math.abs(vy / vl));
    if (o.W) lx = Math.max(hw + 4, Math.min(o.W - hw - 4, lx));
    const on = F == null || isF(nd.at) || isF((nd.at - 1 + segments.length) % segments.length);
    live.attrs(live.shape(`${key}:nd${k}`, 'g', { parent: g, html: tag(lx, ly, nd.text, { size: sz, narr: nd.narr ?? 'node', alpha: on ? 1 : 0.55 }) }), {});
  });
  const n = o.n ?? segments.length, v = Lt / per, gg = grow(t, o.delay ?? -0.6, 0.6);
  for (let j = 0; j < n; j++) {
    let S = ((((t / per) + (j + 0.5) / n) % 1) + 1) % 1 * Lt, i = 0;
    while (i < Ls.length - 1 && S > Ls[i]) { S -= Ls[i]; i++; }
    const cs = changeS(segments[i], trs[i]), past = cs != null && S >= cs, since = (past ? S - cs : S) / v;
    const p = trs[i].at(S), q = since < 0.25 ? Math.sin(Math.PI * since / 0.25) : 0, sx = (1 + 0.3 * q) * gg, sy = (1 - 0.3 * q) * gg;
    const dim = F != null && !isF(i);
    live.attrs(live.shape(`${key}:k${j}`, 'g', { parent: g, html: tokenHtml(past ? segments[i].endFormula : segments[i].formula, size, j === 0 && o.mark !== false) }), { transform: `translate(${r1(p.x)} ${r1(p.y)}) scale(${r1(sx * 100) / 100} ${r1(sy * 100) / 100})`, style: `opacity:${dim ? 0.45 : 1}` });
  }
  return trs;
}

/**
 * seep(live, key, x, y0, y1, o): infiltration: drops sink through the soil from y0 to y1 along faint dashed seep lines,
 * then vanish into a ground water line at y1 with a small ripple. @o w (70 spread), n (4) or strength 0..1 (how much soaks
 * in: n = 1 + 6 x strength; slow rain 0.8, sudden burst 0.2), speed (34 px/s), narr ('infiltration').
 */
export function seep(live, key, x, y0, y1, o = {}) {
  keep(live, o);
  const st = o.strength, n = o.n ?? (st != null ? Math.max(1, Math.round(1 + 6 * clamp01(st))) : 4), w = o.w ?? 70, H = Math.max(10, y1 - y0), per = H / (o.speed ?? 34) / 0.82, t = live.t;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'infiltration');
  const gx0 = x - w / 2 - 26, gx1 = x + w / 2 + 26, wv = [];
  for (let k = 0; k <= 12; k++) { const px = gx0 + (k * (gx1 - gx0)) / 12; wv.push(`${r1(px)} ${r1(y1 + 2.5 * Math.sin(k * 0.9 + t * 2))}`); }
  const wd = 'M' + wv.join('L');
  live.attrs(live.shape(`${key}:gw`, 'path', { parent: g }), { d: wd, style: `fill:none;stroke:${COL.water};stroke-width:8;stroke-linecap:round;opacity:0.8` });
  live.attrs(live.shape(`${key}:gl`, 'path', { parent: g }), { d: wd, transform: 'translate(0 -2.5)', style: `fill:none;stroke:${glossOf(COL.water, 35)};stroke-width:2.5;stroke-linecap:round;opacity:0.9` });
  for (let i = 0; i < 7; i++) {
    const on = i < n, cx = x - w / 2 + (n === 1 ? w / 2 : (i * w) / Math.max(1, n - 1)) + (hash(i + 40) - 0.5) * 8;
    const ph = (((t / per + hash(i + 9)) % 1) + 1) % 1, moving = ph < 0.82, yy = y0 + H * (ph / 0.82), q = (ph - 0.82) / 0.18;
    live.attrs(live.shape(`${key}:ln${i}`, 'path', { parent: g }), { d: `M${r1(cx)} ${r1(y0)}L${r1(cx)} ${r1(y1 - 4)}`, style: `fill:none;stroke:${COL.water};stroke-width:2.5;stroke-dasharray:3 9;stroke-linecap:round;opacity:${on ? 0.5 : 0}` });
    live.attrs(live.shape(`${key}:d${i}`, 'g', { parent: g, html: DROP(0.62, COL.water) }), { transform: `translate(${r1(cx)} ${r1(yy)})`, style: `opacity:${on && moving ? r1(clamp01(ph / 0.08) * 100) / 100 : 0}` });
    live.attrs(live.shape(`${key}:rp${i}`, 'ellipse', { parent: g }), { cx: r1(cx), cy: r1(y1), rx: r1(4 + 16 * clamp01(q)), ry: r1(2 + 4 * clamp01(q)), style: `fill:none;stroke:${glossOf(COL.water, 20)};stroke-width:2.5;opacity:${on && !moving ? r1((1 - q) * 100) / 100 : 0}` });
  }
}

/**
 * runOff(live, key, points, o): run off: a brown-tinted sheet of water with fast streaks and droplets running down a
 * slope polyline (points top to bottom), head at the foot. @o strength 0..1 (0.6; slow rain 0.3: thin, few, slow;
 * sudden burst 1: wide, many, fast), narr ('runoff').
 */
export function runOff(live, key, points, o = {}) {
  keep(live, o);
  const st = clamp01(o.strength ?? 0.6), tr = track(points.length > 2 ? smooth(points) : points), t = live.t, w = 6 + 20 * st, sp = 50 + 170 * st;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'runoff'), lane = tr.part(0, Math.max(1, tr.L - 10)) || tr.d;
  live.attrs(live.shape(`${key}:rim`, 'path', { parent: g }), { d: lane, style: `fill:none;stroke:${shade(MUD, 70)};stroke-width:${r1(w + 4)};stroke-linecap:round;stroke-linejoin:round;opacity:${r1((0.3 + 0.4 * st) * 100) / 100}` });
  live.attrs(live.shape(`${key}:sh`, 'path', { parent: g }), { d: lane, style: `fill:none;stroke:${MUD};stroke-width:${r1(w)};stroke-linecap:round;stroke-linejoin:round;opacity:${r1((0.45 + 0.45 * st) * 100) / 100}` });
  const off = (s, d) => { const p = tr.at(s); return [p.x - Math.sin(p.a) * d, p.y + Math.cos(p.a) * d]; };
  const m = Math.round(2 + 7 * st), len = 24 + 40 * st;
  for (let j = 0; j < 9; j++) {
    const on = j < m, d = (hash(j + 60) - 0.5) * w * 0.7, s0 = ((t * sp + hash(j + 70) * (tr.L + len)) % (tr.L + len)) - len, pts = [];
    for (let k = 0; k <= 8; k++) { const s = s0 + (k * len) / 8; if (s >= 0 && s <= tr.L) pts.push(off(s, d)); }
    live.attrs(live.shape(`${key}:s${j}`, 'path', { parent: g }), { d: pts.length > 1 ? 'M' + pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L') : 'M0 0', style: `fill:none;stroke:${glossOf(COL.water, 30)};stroke-width:${r1(2.5 + 1.5 * st)};stroke-linecap:round;opacity:${on && pts.length > 1 ? r1((0.55 + 0.4 * st) * 100) / 100 : 0}` });
  }
  const k = Math.round(1 + 8 * st);
  for (let j = 0; j < 9; j++) {
    const s = (t * sp * 1.15 + hash(j + 90) * tr.L) % tr.L, [px, py] = off(s, (hash(j + 95) - 0.5) * w * 0.8);
    live.attrs(live.shape(`${key}:p${j}`, 'circle', { parent: g }), { cx: r1(px), cy: r1(py), r: r1(3 + 2 * st), style: `fill:${glossOf(MUD, 25)};stroke:${shade(MUD, 65)};stroke-width:1.5;opacity:${j < k ? 0.9 : 0}` });
  }
  headOn(live, `${key}:hd`, g, tr, 0.5 + 0.45 * st, MUD, r1((0.5 + 0.5 * st) * 100) / 100);
}

/**
 * smoke(live, key, x, y, o): a dark grey plume rising from a chimney mouth or fire at (x, y): soft puffs (lit side,
 * shade side) that grow, drift along o.dir and fade. @o strength 0..1 (0.8: more, bigger, darker), dir ([0.4, -1]),
 * h (150 rise), period (4.2), narr ('smoke').
 */
export function smoke(live, key, x, y, o = {}) {
  keep(live, o);
  const st = clamp01(o.strength ?? 0.8), m = Math.round(3 + 4 * st), per = o.period ?? 4.2, h = o.h ?? 150, dir = o.dir ?? [0.4, -1], t = live.t;
  const dl = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / dl, dy = dir[1] / dl;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'smoke');
  const html = `<circle r="1.06" cy="0.05" ${fill(shade(SMOKE, 72))}/><circle r="1" ${fill(SMOKE)}/>`
    + `<circle cx="0.55" cy="0.2" r="0.62" ${fill(SMOKE)}/><circle cx="-0.5" cy="0.25" r="0.55" ${fill(SMOKE)}/>`
    + `<circle cx="-0.22" cy="-0.26" r="0.66" ${fill(glossOf(SMOKE, 22))}/><circle cx="-0.36" cy="-0.42" r="0.26" ${fill(glossOf(SMOKE, 40), 'opacity:0.7')}/>`;
  for (let j = 0; j < 7; j++) {
    const ph = (((t / per + j / m) % 1) + 1) % 1, d = h * ph, px = x + dx * d + 14 * Math.sin(t * 1.1 + j * 2.3) * ph, py = y + dy * d;
    const r = (7 + 34 * ph) * (0.7 + 0.5 * st), op = j < m ? clamp01(ph / 0.1) * (1 - ph) ** 0.9 * (0.6 + 0.35 * st) : 0;
    live.attrs(live.shape(`${key}:p${j}`, 'g', { parent: g, html }), { transform: `translate(${r1(px)} ${r1(py)}) scale(${r1(r)})`, style: `opacity:${r1(op * 100) / 100}` });
  }
}

/** flame(x, y, s, { phase, logs }): a small fire, base at (x, y): three red tongues, orange inside, yellow core, glow,
 *  two logs (o.logs false: none). Static: call it per frame with phase (0..1, e.g. live.t % 1) to flicker. narr 'fire'. */
export function flame(x, y, s = 1, o = {}) {
  const ph = (o.phase ?? 0) * TAU, red = 'var(--sim-series-6)', org = 'var(--sim-flame)';
  const tongue = (dx, w, h, k) => {
    const hh = h * (1 + 0.12 * Math.sin(ph + k * 2.1)), ln = 4 * Math.sin(ph * 2 + k * 1.7);
    return `M${r1(dx - w)} 0Q${r1(dx - w * 1.15)} ${r1(-hh * 0.55)} ${r1(dx + ln)} ${r1(-hh)}Q${r1(dx + w * 1.15)} ${r1(-hh * 0.55)} ${r1(dx + w)} 0Q${r1(dx)} ${r1(w * 0.5)} ${r1(dx - w)} 0Z`;
  };
  let out = `<g data-narr="${o.narr ?? 'fire'}" transform="translate(${r1(x)} ${r1(y)}) scale(${s})">`
    + `<ellipse cx="0" cy="-6" rx="${r1(44 + 3 * Math.sin(ph))}" ry="18" ${fill(COL.rayGlow, 'opacity:0.35')}/>`;
  if (o.logs !== false) {
    const wood = 'color-mix(in oklab, var(--sim-strata-3) 75%, var(--sim-strata-2))';
    for (const a of [-12, 12]) out += `<g transform="rotate(${a})"><rect x="-30" y="-6" width="60" height="12" rx="6" ${fill(shade(wood, 70), `stroke:${shade(wood, 50)};stroke-width:2`)}/><rect x="-27" y="-6" width="54" height="5" rx="2.5" ${fill(wood)}/><circle cx="${a > 0 ? 25 : -25}" cy="0" r="4" ${fill(glossOf(wood, 30))}/></g>`;
  }
  out += `<path d="${tongue(-11, 10, 34, 0)} ${tongue(11, 10, 38, 1)} ${tongue(0, 15, 58, 2)}" ${fill(red, `stroke:${shade(red, 60)};stroke-width:2;stroke-linejoin:round`)} transform="translate(0 -4)"/>`
    + `<path d="${tongue(-6, 7, 24, 3)} ${tongue(7, 7, 26, 4)} ${tongue(0, 11, 42, 5)}" ${fill(org)} transform="translate(0 -4)"/>`
    + `<path d="${tongue(0, 6.5, 24, 6)}" ${fill(FIRE_Y)} transform="translate(0 -4)"/>`;
  return out + '</g>';
}

/** co2Out(live, key, x, y, o): CO2 given off by a source (fire, chimney, breathing animal, rotting log): pills lift off
 *  (x, y), rise along o.dir and fade, then start again. @o n (3), dir ([0.3, -1]), h (120), period (3.6), formula ('CO2'),
 *  size (26), narr ('co2-out'). */
export function co2Out(live, key, x, y, o = {}) {
  keep(live, o);
  const n = o.n ?? 3, per = o.period ?? 3.6, h = o.h ?? 120, dir = o.dir ?? [0.3, -1], f = o.formula ?? 'CO2', size = Math.max(26, o.size ?? 26), t = live.t;
  const dl = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / dl, dy = dir[1] / dl;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'co2-out'), html = pill(f, 0, 0, { size });
  for (let j = 0; j < n; j++) {
    const ph = (((t / per + (j + 0.5) / n) % 1) + 1) % 1, px = x + dx * h * ph + 6 * Math.sin(t * 1.6 + j * 2.4), py = y + dy * h * ph;
    const op = clamp01(ph / 0.12) * clamp01((1 - ph) / 0.3);
    live.attrs(live.shape(`${key}:k${j}`, 'g', { parent: g, html }), { transform: `translate(${r1(px)} ${r1(py)})`, style: `opacity:${r1(op * 100) / 100}` });
  }
}

/** lightning(x, y, s, { phase }): a jagged bolt with glow hanging from a cloud base point (x, y). phase 0..1: off, a
 *  flash (0.18-0.32), a short gap, a second flash (0.4-0.62), off. Static: call per frame with phase = (live.t / 2) % 1,
 *  or leave phase out for a lit rest frame. narr 'lightning'. */
export function lightning(x, y, s = 1, o = {}) {
  const ph = ((((o.phase ?? 0.5) % 1) + 1) % 1), on = (ph > 0.18 && ph < 0.32) ? 1 : (ph > 0.4 && ph < 0.62) ? 0.9 : 0;
  const bolt = 'M-8 0L14 0L5 38L21 38L-10 106L-2 56L-17 56Z';
  return `<g data-narr="${o.narr ?? 'lightning'}" transform="translate(${r1(x)} ${r1(y)}) scale(${s})" style="opacity:${on}">`
    + `<ellipse cx="2" cy="4" rx="56" ry="24" ${fill(COL.rayGlow, 'opacity:0.4')}/>`
    + `<path d="${bolt}" ${stroke(COL.rayGlow, 16, 'stroke-linejoin:round;opacity:0.45')}/>`
    + `<path d="M5 38L30 60L26 74" ${stroke(COL.rayRim, 6, 'stroke-linecap:round;stroke-linejoin:round')}/><path d="M5 38L30 60L26 74" ${stroke(COL.sunLit, 3, 'stroke-linecap:round;stroke-linejoin:round')}/>`
    + `<path d="${bolt}" ${fill(COL.sunLit, `stroke:${COL.rayRim};stroke-width:3;stroke-linejoin:round`)}/>`
    + `<path d="M-4 4L8 4L1 40" ${stroke(FIRE_Y, 2.5, 'stroke-linecap:round;opacity:0.9')}/></g>`;
}

/** condense(live, key, box, o): condensation: vapour wisps (three tones) drift in from the bottom and sides of box and
 *  gather into a cloud (cloud()) that grows and thickens over o.form (3 s), then holds. Rest frame: the cloud near full
 *  with wisps still arriving. @o n (5), s (cloud scale, fits the box), kind ('cumulus'), form, delay, narr ('condense') */
export function condense(live, key, box, o = {}) {
  keep(live, o);
  const t = live.t, n = o.n ?? 5, cx = box.x + box.w / 2, fy = box.y + box.h * 0.6, s = o.s ?? Math.min(box.w / 160, box.h / 100);
  const u = easeOut((t - (o.delay ?? 0)) / (o.form ?? 3)), k = 0.55 + 0.45 * u;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'condense');
  const tones = [glossOf(COL.water, 45), glossOf(COL.water, 22), COL.cloud];
  for (let i = 0; i < n; i++) {
    const side = i % 3, sx = side === 0 ? box.x + 8 : side === 1 ? box.x + box.w - 8 : box.x + ((i + 0.5) / n) * box.w, sy = side === 2 ? box.y + box.h - 6 : box.y + box.h * (0.55 + 0.4 * hash(i + 5));
    const tx = cx + (sx - cx) * 0.45, ty = fy + 6 * s;
    packets(live, `${key}:w${i}`, track([[sx, sy], [(sx + tx) / 2 + (side === 2 ? 10 : 0), (sy + ty) / 2 + 12], [tx, ty]]), { parent: g, period: 2.6, m: 2, plen: 40, phase: hash(i + 21), col: tones[i % 3], rim: COL.water, width: 4, amp: 5, head: false });
  }
  live.attrs(live.shape(`${key}:c`, 'g', { parent: g, html: cloud(0, 0, s, { kind: o.kind ?? 'cumulus', narr: 'cloud' }) }), { transform: `translate(${r1(cx)} ${r1(fy)}) scale(${r1(k * 100) / 100})`, style: `opacity:${r1((0.55 + 0.45 * u) * 100) / 100}` });
}

/** bacteriaSwarm(live, key, box, o): a few bacteria drifting slowly inside a box (seeded wobble and turn, never
 *  Math.random). @o n (5), kinds (['rod', 'oval', 'curved', 'chain', 'rod']), len (46), tones (BACT_TONES) or tone,
 *  seed (1), speed (1), tail (true on rods), narr ('bacteria') */
export function bacteriaSwarm(live, key, box, o = {}) {
  keep(live, o);
  const n = o.n ?? 5, kinds = o.kinds ?? ['rod', 'oval', 'curved', 'chain', 'rod'], t = live.t * (o.speed ?? 1), seed = o.seed ?? 1, len = o.len ?? 46;
  const cols = Math.max(1, Math.round(Math.sqrt(n * box.w / box.h))), rows = Math.ceil(n / cols), cw = box.w / cols, ch = box.h / rows;
  const g = narr(live, live.shape(`${key}:g`, 'g'), o.narr ?? 'bacteria');
  for (let i = 0; i < n; i++) {
    const hz = (k) => hash(seed * 13 + i * 5 + k), kind = kinds[i % kinds.length], ph = hz(1) * TAU;
    const ax = Math.max(0, Math.min(cw / 2 - len * 0.55, 18)), ay = Math.max(0, Math.min(ch / 2 - len * 0.3, 12));
    const bx = box.x + ((i % cols) + 0.5) * cw + (hz(2) - 0.5) * ax, by = box.y + (Math.floor(i / cols) + 0.5) * ch + (hz(3) - 0.5) * ay;
    const px = bx + ax * 0.6 * Math.sin(t * 0.45 + ph), py = by + ay * 0.6 * Math.sin(t * 0.37 + ph * 1.3), ang = Math.round(hz(4) * 360 + 14 * Math.sin(t * 0.5 + ph));
    const tone = o.tone ?? (o.tones ?? BACT_TONES)[i % (o.tones ?? BACT_TONES).length];
    live.attrs(live.shape(`${key}:b${i}`, 'g', { parent: g, html: bacterium(0, 0, { kind, len, angle: ang, tone, tail: o.tail ?? (kind === 'rod' || kind === 'curved'), narr: 'bacteria' }) }), { transform: `translate(${r1(px)} ${r1(py)})` });
  }
}
