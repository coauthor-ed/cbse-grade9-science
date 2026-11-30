// ValleyArt - the mountain valley of L01 on an SVG stage: sky, peaks, snow, lake, stream, meadow,
// boulders, and a canvas layer on top for the kit's shepherd and sheep. Helper, not a scene.
// The picture splits by sphere so a scene can dim all but one: 'atmo', 'geo', 'cryo', 'hydro', 'bio'.
//   const L = valleyLayout(st.W, st.H);
//   valleySvg(L, state, off)      the picture. off(sphere) -> true dims that sphere. state: see STATE
//   valleyUpdate(root, L, state)  moves snow, lake, stream and grass with no repaint
//   valleySprites(scene, L)       the shepherd and sheep; .paint(), .dim(bool)
// Snow is drawn apart from rock and grass apart from soil, so each can change on its own.
import { loadColors } from 'simulations/base/kit/SimLook.js';
import { drawFigure, figureFor } from 'simulations/base/kit/SimFigure.js';
import { drawAnimal } from 'simulations/base/kit/SimAnimal.js';
import * as Art from '../shared/SystemArt.js';
import { sky, skyRect } from '../shared/AirDraw.js';

export const STATE = { usual: { snow: 0.85, level: 0.72, grass: 1, stream: 0 }, thin: { snow: 0.34, level: 0.72, grass: 1, stream: 0 }, low: { snow: 0.34, level: 0.2, grass: 0.22, stream: 0 } };
const op = (v) => `style="opacity:${v}"`;
const DIM = 0.22;

export function valleyLayout(W, H) {
  return {
    W, H, hz: H * 0.5,
    peak: { x: W * 0.34, w: W * 0.8, h: H * 0.46 }, peak2: { x: W * 0.84, w: W * 0.58, h: H * 0.32 },
    lake: { x: W * 0.56, y: H * 0.6, w: W * 0.8, h: H * 0.18 },
    stream: [[W * 0.33, H * 0.2], [W * 0.27, H * 0.3], [W * 0.34, H * 0.38], [W * 0.3, H * 0.46], [W * 0.36, H * 0.56]],
  };
}
const pathOf = (p) => p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');

function cryo(L, s) {
  return Art.svgSnowPeak(L.peak2.x, L.hz + 4, 1, { w: L.peak2.w, h: L.peak2.h, seed: 7, snow: s.snow * 0.9, capOnly: true })
    + Art.svgSnowPeak(L.peak.x, L.hz + 4, 1, { w: L.peak.w, h: L.peak.h, seed: 4, snow: s.snow, capOnly: true });
}
function hydro(L, s) {
  let out = Art.svgLake(L.lake.x, L.lake.y, 1, { w: L.lake.w, h: L.lake.h, level: s.level, t: 1, shore: false });
  if (s.stream > 0.02) {
    const d = pathOf(L.stream);
    out += `<path d="${d}" style="fill:none;stroke:${sky('seaMid')};stroke-width:${(3 + 5 * s.stream).toFixed(1)};stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path class="air-flow" d="${d}" style="fill:none;stroke:${sky('foam')};stroke-width:2.5;stroke-linecap:round"/>`;
  }
  return out;
}
function bio(L, s) {
  const { W, H } = L, top = H * 0.67;
  const d = `M0 ${top.toFixed(1)}Q${(W * 0.3).toFixed(1)} ${(H * 0.72).toFixed(1)} ${(W * 0.55).toFixed(1)} ${(H * 0.74).toFixed(1)}T${W} ${(H * 0.66).toFixed(1)}L${W} ${H}L0 ${H}Z`;
  const g = Math.max(0, Math.min(1, s.grass));
  return `<path d="${d}" style="fill:${sky('grass')};opacity:${(0.18 + 0.82 * g).toFixed(2)}"/>`
    + Art.svgGrass(0, H * 0.8, W, H * 0.76, { seed: 3, n: Math.round(4 + 34 * g), tall: 15 })
    + Art.svgGrass(0, H * 0.94, W, H * 0.92, { seed: 5, n: Math.round(4 + 38 * g), tall: 18 });
}

/** The whole valley. off(sphere): dim it. o.id: clip id, unique in the stage. o.narr: sphere -> focus id.
 *  A focus id goes on a plain <g> inside the sphere group, so the engine's dim has no inline opacity to fight. */
export function valleySvg(L, s, off = () => false, o = {}) {
  const { W, H } = L, id = o.id ?? 'vClip', a = (k) => op(off(k) ? DIM : 1), narr = o.narr ?? {};
  const g = (k, html) => (narr[k] ? `<g data-narr="${narr[k]}">${html}</g>` : html);
  return `<defs><clipPath id="${id}"><rect x="0" y="0" width="${W}" height="${H}" rx="18"/></clipPath></defs><g clip-path="url(#${id})">`
    + `<g ${a('atmo')}>${skyRect(`${id}S`, 0, 0, W, H * 0.62, 0, 9)}${Art.svgCloud(W * 0.72, H * 0.14, W < 420 ? 0.6 : 0.8, { seed: 2 })}${Art.svgCloud(W * 0.5, H * 0.07, 0.42, { seed: 6 })}</g>`
    + `<g ${a('geo')}>${Art.svgHills(0, L.hz + 6, 1, { w: W, h: H * 0.2, seed: 8, far: true, peaks: 4 })}`
    + `${Art.svgSnowPeak(L.peak2.x, L.hz + 4, 1, { w: L.peak2.w, h: L.peak2.h, seed: 7, snow: 0 })}${Art.svgSnowPeak(L.peak.x, L.hz + 4, 1, { w: L.peak.w, h: L.peak.h, seed: 4, snow: 0 })}</g>`
    + `<g id="${id}-cryo" ${a('cryo')}>${g('cryo', cryo(L, s))}</g>`
    + `<g ${a('geo')}><rect x="0" y="${L.hz}" width="${W}" height="${H - L.hz}" style="fill:${sky('sand')}"/></g>`
    + `<g id="${id}-hydro" ${a('hydro')}>${g('hydro', hydro(L, s))}</g>`
    + `<g id="${id}-bio" ${a('bio')}>${g('bio', bio(L, s))}</g>`
    + `<g ${a('geo')}>${Art.svgBoulder(W * 0.1, H * 0.86, 0.95, { seed: 2 })}${Art.svgBoulder(W * 0.22, H * 0.95, 0.7, { seed: 5 })}${Art.svgBoulder(W * 0.04, H * 0.97, 0.6, { seed: 3 })}</g>`
    + (o.more ?? '') + '</g>';
}
export function valleyUpdate(root, L, s, id = 'vClip') {
  const set = (k, html) => {
    const e = root.querySelector(`#${id}-${k}`);
    if (!e) return;
    // Write inside the focus wrapper when valleySvg was given one, so the data-narr id survives the repaint.
    const t = e.querySelector(':scope > [data-narr]') ?? e;
    t.innerHTML = html;
  };
  set('cryo', cryo(L, s)); set('hydro', hydro(L, s)); set('bio', bio(L, s));
}

/** The shepherd and flock on a canvas above the SVG (the kit draws them on canvas only). */
export function valleySprites(scene) {
  const cv = document.createElement('canvas');
  cv.className = 'vl-sprites';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;transition:opacity 200ms';
  const place = () => { const wrap = scene.sv?.wrap; const main = wrap?.querySelector('.sv-main'); if (main && cv.parentNode !== wrap) main.after(cv); };
  return {
    paint(L) {
      place();
      const k = 2, { W, H } = L, c = loadColors(scene.root, Art.SYSTEM_COLOR_MAP);
      if (cv.width !== W * k || cv.height !== H * k) { cv.width = W * k; cv.height = H * k; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const u = W < 420 ? 0.72 : 1;
      drawFigure(ctx, c, figureFor(c, { role: 'farmer', pose: 'stand', x: W * 0.36, y: H * 0.9, height: Math.min(H * 0.36, 128), facing: 1 }));
      for (const [x, y, f, q] of [[0.6, 0.8, 1, 0.8], [0.76, 0.79, -1, 0.8], [0.9, 0.83, -1, 0.9], [0.52, 0.91, 1, 1], [0.7, 0.92, 1, 1], [0.87, 0.95, -1, 1]]) {
        drawAnimal(ctx, c, { kind: 'sheep', pose: x === 0.7 ? 'stand' : 'graze', x: W * x, y: H * y, length: 86 * q * u, facing: f }, { mark: 'wool' });
      }
    },
    keep(L) { if (!cv.isConnected || cv.width !== L.W * 2 || cv.height !== L.H * 2) this.paint(L); },
    dim(b) { cv.style.opacity = b ? String(DIM) : '1'; },
    show(b, top = 0, h = null) { cv.style.display = b ? 'block' : 'none'; cv.style.top = `${top}px`; cv.style.height = h == null ? '100%' : `${h}px`; },
    remove() { cv.remove(); },
  };
}
