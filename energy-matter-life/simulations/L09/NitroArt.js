// NitroArt - drawings shared by the L09 and L10 scenes on an SVG stage: a field in cross-section, wheat,
// moong with root nodules, plain rod bacteria (no faces), nitrogen and oxygen molecules, labelled boxes,
// the steps of the nitrogen cycle laid out as the book's cycle figure, and a canvas layer for the kit animal.
//   fieldSvg(W, H, gy, id, o)        sky above gy, soil below, grass line. o.sky false keeps the soil only
//   wheat(x, gy, h, o) moong(x, gy, h, o) bacterium(x, y, len, ang, col) molecule(x, y, r, col, o)
//   box(x, y, label, o)              a labelled pill. o: tone (colour), w, size, op, sub (a second line)
//   arrowFlow(pts, col, o)           a fat curved arrow. o: w, op, flow
//   cycleLayout(W, H, p)             every position of the cycle figure
//   spriteLayer(scene)               .paint(fn) fn(ctx, colors, W, H); .keep(fn) repaints if the stage changed;
//                                    .dim(bool) .remove()
import { loadColors } from 'simulations/base/kit/SimLook.js';
import * as Art from '../shared/SystemArt.js';
import { sky, tx, skyRect, windArrow, CARD, LABEL } from '../shared/AirDraw.js';

export { Art };
const n1 = (v) => Math.round(v * 10) / 10;
export const INK = sky('ink');
export const STEP_COL = { fix: 'var(--sim-series-1)', nitr: 'var(--sim-series-2)', assim: 'var(--sim-series-3)', amm: 'var(--sim-series-4)', den: 'var(--sim-series-5)' };

export const NITRO_CSS = `
svg .na-sway { transform-box: fill-box; transform-origin: bottom; animation: na-sway 4s ease-in-out 2; }
@keyframes na-sway { 50% { transform: rotate(1.6deg); } }
svg .na-in { transform-box: fill-box; transform-origin: center; animation: na-in 0.55s var(--look-spring-soft, ease-out) both; animation-delay: var(--d, 0s); }
@keyframes na-in { from { transform: scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { svg .na-sway, svg .na-in { animation: none; } }
`;

export function fieldSvg(W, H, gy, id = 'nf', o = {}) {
  const r = o.r ?? 18;
  let s = `<defs><clipPath id="${id}"><rect width="${W}" height="${H}" rx="${r}"/></clipPath></defs><g clip-path="url(#${id})">`;
  if (o.sky !== false) s += skyRect(`${id}S`, 0, 0, W, gy + 6, 0, 6);
  s += Art.svgSoil([[0, gy], [W, gy], [W, H], [0, H]], { seed: o.seed ?? 5, stones: Math.round(W / 40), top: 16 });
  s += `<rect x="0" y="${gy - 5}" width="${W}" height="9" rx="4" style="fill:${sky('grass')};stroke:${sky('grassDark')};stroke-width:2"/>`;
  s += Art.svgGrass(0, gy - 1, W, gy - 1, { seed: 4, n: Math.round(W / 16), tall: 10 });
  return s + (o.more ?? '') + '</g>';
}

/** Wheat from the ground up: h tall, ears gold when full. o: n (stalks), roots (px, 0 none), thin (0..1), spread */
export function wheat(x, gy, h, o = {}) {
  const n = o.n ?? 5, sp = o.spread ?? h * 0.62, thin = o.thin ?? 0;
  const green = thin > 0.4 ? sky('sand') : sky('grass'), dark = sky('grassDark'), gold = thin > 0.4 ? sky('sandDark') : sky('sun');
  let s = '';
  if (o.roots) for (let i = 0; i < n + 2; i++) { const u = (i / (n + 1) - 0.5) * sp * 1.3; s += `<path d="M${n1(x + u * 0.3)} ${gy}q${n1(u * 0.5)} ${n1(o.roots * 0.5)} ${n1(u)} ${n1(o.roots * (0.8 + (i % 3) * 0.1))}" style="fill:none;stroke:${sky('sandDark')};stroke-width:2.5;stroke-linecap:round"/>`; }
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5, tx0 = x + u * sp * 0.5, tipx = x + u * sp, hh = h * (0.86 + ((i * 7) % 3) * 0.07), ty = gy - hh;
    s += `<path d="M${n1(tx0)} ${gy}Q${n1(tx0)} ${n1(gy - hh * 0.6)} ${n1(tipx)} ${n1(ty)}" style="fill:none;stroke:${dark};stroke-width:6;stroke-linecap:round"/>`;
    s += `<path d="M${n1(tx0)} ${gy}Q${n1(tx0)} ${n1(gy - hh * 0.6)} ${n1(tipx)} ${n1(ty)}" style="fill:none;stroke:${green};stroke-width:3.5;stroke-linecap:round"/>`;
    s += `<path d="M${n1(tx0)} ${n1(gy - hh * 0.3)}q${n1(u * h * 0.7 + 14)} ${n1(-h * 0.12)} ${n1(u * h * 0.9 + 22)} ${n1(h * 0.08)}" style="fill:none;stroke:${green};stroke-width:4;stroke-linecap:round"/>`;
    if (h > 40) for (let k = 0; k < 7; k++) s += `<ellipse cx="${n1(tipx + (k % 2 ? 2.6 : -2.6) * (1 - k * 0.05))}" cy="${n1(ty + k * 4.2 - 5)}" rx="2.8" ry="4.4" transform="rotate(${k % 2 ? 16 : -16} ${n1(tipx)} ${n1(ty + k * 4.2 - 5)})" style="fill:${gold};stroke:${sky('brassDark')};stroke-width:1"/>`;
  }
  return s;
}

/** A moong plant: a low bush with leaf threes and pods. o: roots (px), nodules (count), dry (stalks with no leaves) */
export function moong(x, gy, h, o = {}) {
  let s = '';
  const R = o.roots ?? 0, leaf = o.dry ? sky('sand') : sky('grass');
  if (R) {
    for (let i = -2; i <= 2; i++) s += `<path d="M${x} ${gy}q${i * 10} ${n1(R * 0.5)} ${i * 22} ${n1(R * (1 - Math.abs(i) * 0.1))}" style="fill:none;stroke:${sky('sandDark')};stroke-width:3;stroke-linecap:round"/>`;
    for (let i = 0; i < (o.nodules ?? 0); i++) { const u = [-1, 1, -2, 2, 0, -1.5, 1.5][i % 7], v = [0.45, 0.5, 0.7, 0.75, 0.8, 0.9, 0.95][i % 7]; s += `<circle cx="${n1(x + u * 16)}" cy="${n1(gy + R * v)}" r="6" style="fill:${sky('cloud')};stroke:${INK};stroke-width:2"/>`; }
  }
  s += `<path d="M${x} ${gy}L${x} ${n1(gy - h * 0.8)}M${x} ${n1(gy - h * 0.3)}L${n1(x - h * 0.34)} ${n1(gy - h * 0.62)}M${x} ${n1(gy - h * 0.45)}L${n1(x + h * 0.36)} ${n1(gy - h * 0.76)}" style="fill:none;stroke:${sky('grassDark')};stroke-width:4;stroke-linecap:round"/>`;
  for (const [u, v] of [[-0.34, 0.62], [0, 0.82], [0.36, 0.76], [-0.16, 0.42], [0.2, 0.48]]) {
    const cx = x + u * h, cy = gy - v * h, r = h * 0.15;
    for (const a of [-40, 40, 0]) s += `<ellipse cx="${n1(cx + Math.sin(a * Math.PI / 180) * r)}" cy="${n1(cy - Math.cos(a * Math.PI / 180) * r * 0.9)}" rx="${n1(r * 0.62)}" ry="${n1(r)}" transform="rotate(${a} ${n1(cx)} ${n1(cy)})" style="fill:${leaf};stroke:${sky('grassDark')};stroke-width:1.5"/>`;
  }
  s += `<path d="M${n1(x + h * 0.1)} ${n1(gy - h * 0.34)}q${n1(h * 0.16)} ${n1(h * 0.05)} ${n1(h * 0.26)} ${n1(h * 0.2)}" style="fill:none;stroke:${sky('grassDark')};stroke-width:5;stroke-linecap:round"/>`;
  return s;
}

/** A rod bacterium: capsule, one inner line, a tail. No face. */
export function bacterium(x, y, len, ang, col, o = {}) {
  const w = len * 0.42, rim = o.rim ?? INK;
  return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${ang})"><path d="M${n1(-len / 2 - 2)} 0q${n1(-len * 0.2)} ${n1(-len * 0.18)} ${n1(-len * 0.34)} 0t${n1(-len * 0.3)} 0" style="fill:none;stroke:${rim};stroke-width:2;stroke-linecap:round"/>`
    + `<rect x="${n1(-len / 2)}" y="${n1(-w / 2)}" width="${n1(len)}" height="${n1(w)}" rx="${n1(w / 2)}" style="fill:${col};stroke:${rim};stroke-width:2.2"/>`
    + `<path d="M${n1(-len * 0.28)} ${n1(-w * 0.2)}L${n1(len * 0.22)} ${n1(-w * 0.2)}" style="fill:none;stroke:color-mix(in oklab, ${col} 45%, white);stroke-width:2.2;stroke-linecap:round"/></g>`;
}

/** A molecule of two joined atoms. No face. */
export function molecule(x, y, r, col, o = {}) {
  const a = (o.ang ?? -20) * Math.PI / 180, d = r * 0.8, dx = Math.cos(a) * d, dy = Math.sin(a) * d;
  const atom = (cx, cy) => `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" style="fill:${col};stroke:${INK};stroke-width:${o.w ?? 2}"/><circle cx="${n1(cx - r * 0.3)}" cy="${n1(cy - r * 0.34)}" r="${n1(r * 0.26)}" style="fill:color-mix(in oklab, ${col} 40%, white)"/>`;
  return `<g${o.op != null ? ` opacity="${o.op}"` : ''}>${atom(x - dx, y - dy)}${atom(x + dx, y + dy)}</g>`;
}

export function box(x, y, label, o = {}) {
  const size = o.size ?? 15, w = o.w ?? Math.round(String(label).length * size * 0.58) + 22, h = o.sub ? size * 2 + 16 : size + 16, col = o.tone ?? 'var(--sim-stroke)';
  return `<g${o.op != null ? ` opacity="${o.op}"` : ''}${o.cls ? ` class="${o.cls}"` : ''}><rect x="${n1(x - w / 2)}" y="${n1(y - h / 2 + 3)}" width="${w}" height="${h}" rx="10" style="fill:${col}"/>`
    + `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${w}" height="${h}" rx="10" style="fill:${o.col ?? CARD};stroke:${col};stroke-width:3"/>`
    + tx(x, o.sub ? y - 2 : y + size * 0.36, label, { size, col: o.ink ?? LABEL, display: true, weight: 700 })
    + (o.sub ? tx(x, y + size + 1, o.sub, { size: o.subSize ?? size - 1, col: o.ink ?? LABEL }) : '') + '</g>';
}

export const arrowFlow = (pts, col, o = {}) => windArrow(pts, { w: o.w ?? 9, col, rim: INK, curve: o.curve ?? true, flow: o.flow, op: o.op, head: o.head });

export function cycleLayout(W, H, p) {
  const gy = Math.round(H * (p ? 0.4 : 0.42)), nw = p ? 92 : 112, s = p ? 15 : 16;
  return {
    W, H, p, gy, nw, s,
    n2: [W * 0.47, 28], am: [W * 0.84, gy + (H - gy) * 0.36], ni: [W * 0.84, H - 26], na: [W * 0.2, H - 26],
    de: [W * 0.47, gy + (H - gy) * 0.36], wheat: W * 0.2, moong: W * (p ? 0.7 : 0.66), goat: W * (p ? 0.47 : 0.43),
  };
}

export function spriteLayer(scene) {
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;transition:opacity 200ms';
  let sized = '';
  const place = () => { const wrap = scene.sv?.wrap, main = wrap?.querySelector('.sv-main'); if (main && (cv.parentNode !== wrap || cv.previousSibling !== main)) main.after(cv); };
  return {
    paint(fn) {
      place();
      const k = 2, W = scene.sv.W, H = scene.sv.H, c = loadColors(scene.root, Art.SYSTEM_COLOR_MAP);
      if (sized !== `${W}x${H}`) { cv.width = W * k; cv.height = H * k; sized = `${W}x${H}`; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, W, H);
      fn(ctx, c, W, H);
    },
    dim(b) { cv.style.opacity = b === true ? '0.25' : b === false ? '1' : String(b); },
    remove() { cv.remove(); },
  };
}

/** A fertiliser factory: sheds, two towers, a stack. x, gy foot of the middle; s scale. o.smoke */
export function factory(x, gy, s = 1, o = {}) {
  const m = sky('metal'), d = sky('metalDark'), l = sky('metalLit');
  const r = (a, b, w, h, f) => `<rect x="${n1(x + a * s)}" y="${n1(gy - b * s)}" width="${n1(w * s)}" height="${n1(h * s)}" rx="3" style="fill:${f};stroke:${INK};stroke-width:2.5"/>`;
  let q = '';
  if (o.smoke) for (const [u, v, c] of [[46, 150, 16], [62, 172, 22], [84, 198, 28]]) q += `<circle cx="${n1(x + u * s)}" cy="${n1(gy - v * s)}" r="${n1(c * s)}" style="fill:${sky('cloudDark')};opacity:0.7"/>`;
  q += r(30, 128, 22, 128, d) + r(26, 134, 30, 10, sky('brass'));
  const tower = (u, w, h) => `<path d="M${n1(x + (u - w) * s)} ${gy}Q${n1(x + (u - w * 0.5) * s)} ${n1(gy - h * 0.6 * s)} ${n1(x + (u - w * 0.72) * s)} ${n1(gy - h * s)}L${n1(x + (u + w * 0.72) * s)} ${n1(gy - h * s)}Q${n1(x + (u + w * 0.5) * s)} ${n1(gy - h * 0.6 * s)} ${n1(x + (u + w) * s)} ${gy}Z" style="fill:${l};stroke:${INK};stroke-width:2.5"/>`;
  q += tower(-70, 32, 100) + tower(-18, 26, 84);
  q += r(-110, 58, 200, 58, m);
  for (let i = 0; i < 6; i++) q += `<rect x="${n1(x + (-100 + i * 32) * s)}" y="${n1(gy - 44 * s)}" width="${n1(20 * s)}" height="${n1(16 * s)}" rx="2" style="fill:${sky('hazeLow')};stroke:${INK};stroke-width:1.6"/>`;
  return q;
}
/** A person as a plain shape with no face, filled to share 0..1 from the feet. id: unique */
export function personFill(x, feet, h, share, col, id) {
  const hw = h * 0.16, top = feet - h, r = h * 0.11, d = `M${n1(x - hw)} ${n1(feet)}L${n1(x - hw)} ${n1(top + r * 2.5 + hw)}Q${n1(x - hw)} ${n1(top + r * 2.4)} ${n1(x)} ${n1(top + r * 2.4)}Q${n1(x + hw)} ${n1(top + r * 2.4)} ${n1(x + hw)} ${n1(top + r * 2.5 + hw)}L${n1(x + hw)} ${n1(feet)}Z`;
  const yf = feet - h * share;
  return `<defs><clipPath id="${id}"><rect x="${n1(x - h)}" y="${n1(yf)}" width="${n1(h * 2)}" height="${n1(h * share + 2)}"/></clipPath></defs>`
    + `<g><circle cx="${n1(x)}" cy="${n1(top + r)}" r="${n1(r)}" style="fill:${CARD};stroke:${INK};stroke-width:3"/><path d="${d}" style="fill:${CARD};stroke:${INK};stroke-width:3"/>`
    + `<g clip-path="url(#${id})"><circle cx="${n1(x)}" cy="${n1(top + r)}" r="${n1(r)}" style="fill:${col}"/><path d="${d}" style="fill:${col};stroke:${INK};stroke-width:3"/></g></g>`;
}
