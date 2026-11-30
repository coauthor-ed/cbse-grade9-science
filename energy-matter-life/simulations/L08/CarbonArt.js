// CarbonArt - one drawn landscape for the carbon cycle of L08: sea with plankton and shells, a tree and a goat,
// a factory and an oil pump, coal, oil and gas under the ground, CO2 in the air. Helper, not a scene.
// Not to scale: rock layers that lie far below are drawn close. No faces drawn here; no colour literals.
//   const L = carbonLayout(W, H)
//   carbonSvg(L, o)            o.off(part): dim it. Parts: air, life, sea, fuel, works
//   carbonArrow(L, id, o)      an arrow by process: photo, resp, resp2, eat, decomp, absorb, burn, bury, sink
//   goatLayer(scene)           the kit's goat on a canvas over the SVG: .paint(L), .dim(b), .remove()
import { loadColors } from 'simulations/base/kit/SimLook.js';
import { drawAnimal } from 'simulations/base/kit/SimAnimal.js';
import * as Art from '../shared/SystemArt.js';
import { sky, skyRect, tx } from '../shared/AirDraw.js';
import { arrow } from './WaterArt.js';

export const carbonLayout = (W, H) => ({ W, H, gy: H * 0.56, sx: W * 0.28, k: Math.min(W / 680, H / 430) * 1.05 });

const ARROWS = {
  photo: (W, H) => [[W * 0.46, H * 0.15], [W * 0.4, H * 0.22], [W * 0.43, H * 0.31]],
  resp: (W, H) => [[W * 0.51, H * 0.3], [W * 0.56, H * 0.22], [W * 0.54, H * 0.15]],
  resp2: (W, H) => [[W * 0.63, H * 0.42], [W * 0.66, H * 0.26], [W * 0.6, H * 0.13]],
  eat: (W, H) => [[W * 0.5, H * 0.51], [W * 0.56, H * 0.51]],
  decomp: (W, H) => [[W * 0.36, H * 0.52], [W * 0.32, H * 0.3], [W * 0.4, H * 0.12]],
  absorb: (W, H) => [[W * 0.38, H * 0.08], [W * 0.22, H * 0.16], [W * 0.14, H * 0.52]],
  burn: (W, H) => [[W * 0.87, H * 0.32], [W * 0.83, H * 0.16], [W * 0.64, H * 0.08]],
  bury: (W, H) => [[W * 0.56, H * 0.6], [W * 0.6, H * 0.7]],
  sink: (W, H) => [[W * 0.1, H * 0.62], [W * 0.13, H * 0.78]],
};
const COLS = { photo: () => sky('grass'), resp: () => sky('cloud'), resp2: () => sky('cloud'), eat: () => sky('grass'), decomp: () => sky('soil'), absorb: () => sky('sea'), burn: () => sky('metal'), bury: () => sky('soilDark'), sink: () => sky('sea') };
export const carbonArrow = (L, id, o = {}) => arrow(ARROWS[id](L.W, L.H), { w: o.w ?? (L.W < 420 ? 8 : 11), col: COLS[id](), flow: o.flow ?? true, op: o.op });

function factory(x, y, k) {
  const body = sky('metal'), dark = sky('metalDark');
  let s = `<rect x="${x - 34 * k}" y="${y - 34 * k}" width="${68 * k}" height="${34 * k}" style="fill:${body};stroke:${dark};stroke-width:2.5"/><path d="M${x - 34 * k} ${y - 34 * k}l${17 * k} ${-13 * k}v${13 * k}l${17 * k} ${-13 * k}v${13 * k}l${17 * k} ${-13 * k}v${13 * k}" style="fill:${body};stroke:${dark};stroke-width:2.5"/>`;
  s += `<rect x="${x + 12 * k}" y="${y - 88 * k}" width="${13 * k}" height="${54 * k}" style="fill:${dark}"/>`;
  for (const [dx, dy, r] of [[18, -98, 11], [26, -112, 14], [18, -126, 11]]) s += `<circle cx="${x + dx * k}" cy="${y + dy * k}" r="${r * k}" style="fill:${sky('cloudDark')};opacity:0.85"/>`;
  return s;
}
function pump(x, y, k) {
  const ink = sky('metalDark');
  return `<path d="M${x - 16 * k} ${y}L${x} ${y - 34 * k}L${x + 16 * k} ${y}" style="fill:none;stroke:${ink};stroke-width:4;stroke-linejoin:round"/><path d="M${x - 28 * k} ${y - 24 * k}L${x + 26 * k} ${y - 42 * k}" style="stroke:${ink};stroke-width:6;stroke-linecap:round"/><path d="M${x - 28 * k} ${y - 24 * k}v${24 * k}" style="stroke:${ink};stroke-width:3"/>`;
}
export function carbonSvg(L, o = {}) {
  const { W, H, gy, sx, k } = L, id = o.id ?? 'cb', off = o.off ?? (() => false), a = (p) => `style="opacity:${off(p) ? 0.3 : 1}"`;
  const hill = `M${sx - 8} ${gy + 10}Q${W * 0.4} ${gy - H * 0.05} ${W * 0.6} ${gy}T${W} ${gy + 4}V${H}H${W * 0.12}L${W * 0.06} ${H * 0.86}Z`;
  let s = `<defs><clipPath id="${id}C"><rect x="0" y="0" width="${W}" height="${H}" rx="18"/></clipPath><clipPath id="${id}G"><path d="${hill}"/></clipPath></defs><g clip-path="url(#${id}C)">`;
  s += `<g ${a('air')}>${skyRect(`${id}S`, 0, 0, W, gy + 24, 0, 7)}${Art.svgSun(W * 0.09, H * 0.13, 0.55 * k)}</g>`;
  // Sea on the left.
  s += `<g ${a('sea')}><rect x="0" y="${gy + 6}" width="${sx + 20}" height="${H - gy}" style="fill:${sky('seaMid')}"/><rect x="0" y="${gy + 6}" width="${sx + 20}" height="${H * 0.08}" style="fill:${sky('sea')}"/></g>`;
  // Land and rock layers.
  s += `<path d="${hill}" style="fill:${sky('soil')}"/><g clip-path="url(#${id}G)">`;
  s += `<rect x="0" y="${gy - H * 0.1}" width="${W}" height="${H * 0.14}" style="fill:${sky('grass')}"/>`;
  s += `<path d="M0 ${H * 0.68}Q${W * 0.5} ${H * 0.63} ${W} ${H * 0.68}V${H}H0Z" style="fill:color-mix(in oklab, ${sky('soil')} 60%, ${sky('soilDark')})"/>`;
  s += `<path d="M0 ${H * 0.9}Q${W * 0.5} ${H * 0.82} ${W} ${H * 0.9}V${H}H0Z" style="fill:${sky('rockDark')}"/></g>`;
  s += `<g clip-path="url(#${id}G)"><g ${a('fuel')}>`;
  s += `<path d="M${W * 0.48} ${H * 0.72}Q${W * 0.72} ${H * 0.66} ${W} ${H * 0.72}V${H * 0.77}Q${W * 0.72} ${H * 0.72} ${W * 0.48} ${H * 0.77}Z" style="fill:${sky('ink')}"/>`;
  s += `<path d="M${W * 0.56} ${H * 0.88}Q${W * 0.76} ${H * 0.74} ${W * 0.96} ${H * 0.88}Q${W * 0.76} ${H * 0.84} ${W * 0.56} ${H * 0.88}Z" style="fill:${sky('hazeLow')};stroke:${sky('metalDark')};stroke-width:2"/>`;
  s += `<path d="M${W * 0.56} ${H * 0.88}Q${W * 0.76} ${H * 0.84} ${W * 0.96} ${H * 0.88}Q${W * 0.76} ${H * 0.97} ${W * 0.56} ${H * 0.88}Z" style="fill:${sky('woodDark')}"/></g></g>`;
  // Shells on the sea floor.
  s += `<g ${a('sea')}>`;
  for (let i = 0; i < 14; i++) { const x = W * (0.03 + i * 0.019), y = H * (0.9 + (i % 3) * 0.022); s += `<path d="M${x - 7 * k} ${y}a${7 * k} ${7 * k} 0 0 1 ${14 * k} 0Z" style="fill:${sky('sailShade')};stroke:${sky('soilDark')};stroke-width:1.5"/>`; }
  const fr = (v) => v - Math.floor(v);
  for (let i = 0; i < 14; i++) s += `<circle cx="${W * (0.02 + 0.2 * fr(i * 0.618))}" cy="${gy + 16 + 34 * fr(i * 0.377)}" r="3" style="fill:${sky('grassLit')};stroke:${sky('grassDark')};stroke-width:1"/>`;
  s += '</g>';
  // Life.
  s += `<g ${a('life')}>${Art.svgTree(W * 0.47, gy - 2, 1.75 * k, { seed: 5 })}${Art.svgTree(W * 0.39, gy - 2, 1.05 * k, { seed: 2 })}${Art.svgGrass(W * 0.3, gy + 1, W * 0.66, gy + 1, { seed: 6, n: 26, tall: 14 * k })}`;
  s += `<path d="M${W * 0.33} ${gy - 3}l${28 * k} -5l2 7l-28 5Z" style="fill:${sky('wood')};stroke:${sky('woodDark')};stroke-width:2"/></g>`;
  s += `<g ${a('works')}>${pump(W * 0.72, gy + 3, k)}${factory(W * 0.87, gy + 3, k)}</g>`;
  // The carbon dioxide in the air, as a plain plate.
  s += `<g ${a('air')}><rect x="${W * 0.5 - 62}" y="${H * 0.03}" width="124" height="34" rx="12" style="fill:${sky('cloud')};stroke:${sky('ink')};stroke-width:2.5"/>${tx(W * 0.5, H * 0.03 + 23, 'CO2 in the air', { size: 15, col: sky('ink') })}</g>`;
  return s;
}
export function goatLayer(scene) {
  const cv = document.createElement('canvas');
  cv.className = 'cb-goat';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;transition:opacity 200ms';
  return {
    paint(L) {
      const wrap = scene.sv?.wrap, main = wrap?.querySelector('.sv-main');
      if (main && cv.parentNode !== wrap) main.after(cv);
      const q = 2, c = loadColors(scene.root, Art.SYSTEM_COLOR_MAP), { W, H, gy, k } = L;
      if (cv.width !== W * q || cv.height !== H * q) { cv.width = W * q; cv.height = H * q; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(q, 0, 0, q, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawAnimal(ctx, c, { kind: 'goat', pose: 'graze', x: W * 0.6, y: gy + 2, length: 78 * k, facing: -1 }, {});
    },
    dim(b) { cv.style.opacity = b ? '0.3' : '1'; },
    show(b) { cv.style.display = b ? 'block' : 'none'; },
    remove() { cv.remove(); },
  };
}
