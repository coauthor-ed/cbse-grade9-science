// WaterArt - the land-to-sea slice of L08 on an SVG stage: sky, snow peak, river, field, trees, soil, ground
// water, sea. Helper, not a scene. The picture splits into parts so a scene can dim them: air, ice, water,
// ground, life. No colour literals; no faces. The slice is not to scale, and no place on it is a real place.
//   const L = worldLayout(W, H);
//   worldSvg(L, o)    o: id, off(part), snow, river, rise (px of sea rise), dry, dark (rain cloud), rain, gw (0..1 ground water)
//   arrow(pts, o)     a fat process arrow with a rim; o: col, w, op, flow
//   tag(x, y, s, o)   a name on the picture, ink with a halo
//   twoFields(W, H, portrait, answer, id)   the two fields of the rain question; answer false shows no outcome
import * as Art from '../shared/SystemArt.js';
import { sky, tx, skyRect, windArrow } from '../shared/AirDraw.js';

export const SOIL_RED = `color-mix(in oklab, ${sky('soil')} 62%, ${sky('soilDark')})`;
export const WATER_CSS = `
svg .wa-move { stroke-dasharray: 10 18; animation: wa-move 1.5s linear 8; }
@keyframes wa-move { to { stroke-dashoffset: -28; } }
@media (prefers-reduced-motion: reduce) { svg .wa-move { animation: none; } }
`;
export const tag = (x, y, s, o = {}) => tx(x, y, s, { col: sky('ink'), halo: sky('cloud'), haloW: 4, size: 15, ...o });
export const arrow = (pts, o = {}) => windArrow(pts, { w: o.w ?? 10, col: o.col ?? sky('cloud'), rim: o.rim ?? sky('ink'), curve: pts.length > 2, flow: o.flow, op: o.op });

export function worldLayout(W, H) {
  const gy = H * 0.6;
  return { W, H, gy, sx: W * 0.66, seaY: gy + 9, gwTop: H * 0.78, gwBot: H * 0.86, peak: { x: W * 0.17, w: W * 0.46, h: H * 0.42 } };
}
export function fish(x, y, s = 1, col = sky('sunCore')) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-12 0q12 -9 24 0q-12 9 -24 0ZM-11 0l-9 -6v12Z" style="fill:${col};stroke:${sky('ink')};stroke-width:2;stroke-linejoin:round"/></g>`;
}
function city(x, y, k) {
  const body = sky('metal'), dark = sky('metalDark');
  let s = '';
  for (const [dx, w, h] of [[-44, 16, 34], [-26, 18, 50], [-6, 15, 28]]) {
    s += `<rect x="${x + dx * k}" y="${y - h * k}" width="${w * k}" height="${h * k}" style="fill:${body};stroke:${dark};stroke-width:2"/>`;
    for (let i = 0; i < Math.floor(h / 13); i++) s += `<rect x="${x + (dx + 4) * k}" y="${y - (h - 5 - i * 13) * k}" width="${(w - 8) * k}" height="${5 * k}" style="fill:${sky('planeGlass')}"/>`;
  }
  return s;
}

export function worldSvg(L, o = {}) {
  const { W, H, gy, sx, gwTop, gwBot } = L, id = o.id ?? 'wl', off = o.off ?? (() => false), a = (k) => `style="opacity:${off(k) ? 0.3 : 1};transition:opacity 0.2s"`;
  const snow = o.snow ?? 0.8, riverW = o.river ?? 5, rise = o.rise ?? 0, gw = o.gw ?? 1, k = Math.min(W / 680, H / 430) * 1.05, seaY = L.seaY - rise;
  const bedPts = `M0 ${gy}L${sx} ${gy + 8}L${W * 0.86} ${H * 0.84}L${W} ${H * 0.86}L${W} ${H}L0 ${H}Z`;
  let s = `<defs><clipPath id="${id}C"><rect x="0" y="0" width="${W}" height="${H}" rx="18"/></clipPath><clipPath id="${id}G"><path d="${bedPts}"/></clipPath></defs><g clip-path="url(#${id}C)">`;
  s += `<g ${a('air')}>${skyRect(`${id}S`, 0, 0, W, gy + 20, 0, 7)}${Art.svgSun(o.dry ? W * 0.56 : W * 0.93, H * 0.09, 0.62 * k)}</g>`;
  s += `<g ${a('ground')}>${Art.svgHills(W * 0.3, gy + 2, 1, { w: W * 0.34, h: H * 0.16, seed: 9, far: true, peaks: 3 })}${Art.svgSnowPeak(L.peak.x, gy + 4, 1, { w: L.peak.w, h: L.peak.h, seed: 4, snow: 0 })}</g>`;
  s += `<g ${a('ice')}>${Art.svgSnowPeak(L.peak.x, gy + 4, 1, { w: L.peak.w, h: L.peak.h, seed: 4, snow, capOnly: true })}</g>`;
  // Ground, with soil above rock and a layer of ground water between.
  s += `<g ${a('ground')}><path d="${bedPts}" style="fill:${sky('soil')}"/><g clip-path="url(#${id}G)">`
    + `<rect x="0" y="${gy + H * 0.075}" width="${W}" height="${H}" style="fill:${SOIL_RED}"/>`
    + `<rect x="0" y="${gwBot + 2}" width="${W}" height="${H}" style="fill:${sky('rockDark')}"/>`;
  const stones = [[0.08, 0.92], [0.22, 0.95], [0.36, 0.91], [0.5, 0.96], [0.64, 0.93], [0.78, 0.97], [0.92, 0.94]];
  for (const [u, v] of stones) s += `<ellipse cx="${W * u}" cy="${H * v}" rx="${16 * k}" ry="${8 * k}" style="fill:${sky('rock')}"/>`;
  s += '</g></g>';
  const top = gwBot - (gwBot - gwTop) * gw;
  s += `<g ${a('water')}><g clip-path="url(#${id}G)"><rect x="0" y="${top}" width="${W}" height="${gwBot - top}" style="fill:${sky('sea')}"/>`;
  for (let i = 0; i < 16; i++) s += `<circle cx="${W * (i + 0.5) / 16}" cy="${top + (gwBot - top) * (i % 2 ? 0.35 : 0.68)}" r="3" style="fill:${sky('foam')};opacity:0.8"/>`;
  s += '</g>';
  // The sea, up to the shore; a rise pushes it inland over the low shore.
  const shore = sx - rise * 3.2;
  s += `<path d="M${shore} ${seaY}H${W}V${H * 0.86}L${W * 0.86} ${H * 0.84}L${sx} ${gy + 8}Z" style="fill:${sky('seaMid')}"/><path d="M${shore} ${seaY}H${W}V${seaY + 16}H${shore + 18}Z" style="fill:${sky('sea')}"/>`;
  let wave = '';
  for (let i = 0; i < 5; i++) wave += `M${sx + (W - sx) * (i + 0.15) / 5} ${seaY + 7}q${11 * k} -5 ${22 * k} 0`;
  s += `<path d="${wave}" style="fill:none;stroke:${sky('foam')};stroke-width:2.5;stroke-linecap:round"/>`;
  // The river, from the foot of the peak along the surface to the sea.
  const r = `M${W * 0.26} ${gy + 2}Q${W * 0.45} ${gy + 5} ${sx + 4} ${gy + 7}`;
  const r1 = o.dry ? `M${W * 0.26} ${gy + 2}L${W * 0.43} ${gy + 4}` : r;
  if (o.dry) s += `<path d="${r}" style="fill:none;stroke:${sky('seaMid')};stroke-width:3;stroke-linecap:round"/>`;
  s += `<path d="${r1}" style="fill:none;stroke:${sky('seaMid')};stroke-width:${riverW + 3};stroke-linecap:round"/><path d="${r1}" style="fill:none;stroke:${sky('sea')};stroke-width:${riverW};stroke-linecap:round"/>`;
  s += '</g>';
  if (o.more) s += o.more;
  // Life: trees, a crop, fish.
  const crops = o.dry ? 6 : 26;
  s += `<g ${a('life')}>${Art.svgTree(W * 0.3, gy + 2, 1.05 * k, { seed: 2 })}${Art.svgTree(W * 0.39, gy + 3, 1.2 * k, { seed: 5 })}${Art.svgTree(W * 0.34, gy + 1, 0.8 * k, { kind: 'pine', seed: 1 })}`
    + Art.svgGrass(W * 0.44, gy + 3, sx - W * 0.12, gy + 5, { seed: 4, n: crops, tall: (o.dry ? 8 : 18) * k })
    + fish(W * 0.76, H * 0.73, k) + fish(W * 0.88, H * 0.79, 0.85 * k) + '</g>';
  if (o.dry) {
    s += `<g ${a('ground')}><path d="M${W * 0.44} ${gy + 9}L${sx - W * 0.015} ${gy + 13}" style="stroke:${sky('sand')};stroke-width:13"/>`;
    for (const u of [0.46, 0.5, 0.54, 0.58, 0.62]) s += `<path d="M${W * u} ${gy + 4}l-5 11l7 8l-3 8" style="fill:none;stroke:${sky('soilDark')};stroke-width:3"/>`;
    s += '</g>';
  }
  if (o.city) s += `<g ${a('life')}>${city(sx - 12 * k, gy + 7, k)}</g>`;
  const cl = o.dark ? { kind: 'rain', seed: 3 } : { seed: 3 };
  s += `<g ${a('air')}>${Art.svgCloud(W * 0.3, H * 0.23, 1.05 * k, cl)}${o.dry ? '' : Art.svgCloud(W * 0.56, H * 0.19, 0.8 * k, { seed: 6 })}</g>`;
  if (o.rain) s += `<g ${a('air')}>${Art.svgRain(W * 0.3, H * 0.24, 1, { w: W * 0.26, h: gy - H * 0.24, heavy: !!o.heavy, t: 0.4 })}</g>`;
  return s;
}

/** Two fields under the same amount of rain. answer true adds what happens to it. */
export function twoFields(W, H, p, answer, id) {
  const gap = 12, pw = p ? W : (W - gap) / 2, ph = p ? (H - gap) / 2 : H;
  const panel = (x, y, heavy, n) => {
    const gy0 = y + ph * 0.5, gy1 = y + ph * 0.6, gt = heavy ? y + ph * 0.84 : y + ph * 0.72, gb = y + ph * 0.94, cid = `${id}${n}`;
    let s = `<defs><clipPath id="${cid}"><rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="16"/></clipPath></defs><g clip-path="url(#${cid})">`;
    s += skyRect(`${cid}S`, x, y, pw, ph * 0.66, 0, 7);
    const ground = `M${x} ${gy0}L${x + pw} ${gy1}V${y + ph}H${x}Z`;
    s += `<path d="${ground}" style="fill:${sky('soil')}"/>`;
    const lev = answer ? gt : y + ph * 0.78;
    s += `<rect x="${x}" y="${lev}" width="${pw}" height="${gb - lev}" style="fill:${sky('sea')}"/><rect x="${x}" y="${gb}" width="${pw}" height="${y + ph - gb}" style="fill:${sky('rockDark')}"/>`;
    s += Art.svgGrass(x + 8, gy0 + 1, x + pw - 8, gy1 + 1, { seed: 3 + n, n: 18, tall: 16 });
    const cx = x + pw * 0.44;
    s += Art.svgRain(cx, y + ph * 0.2, 1, { w: pw * 0.56, h: ph * 0.3, heavy, t: 0.4 });
    s += Art.svgCloud(cx, y + ph * 0.21, p ? 0.9 : 1.05, { kind: heavy ? 'rain' : 'puff', seed: 3 + n });
    if (answer) {
      const ink = sky('ink');
      s += arrow([[x + pw * 0.36, gy0 + ph * 0.015], [x + pw * (heavy ? 0.96 : 0.62), gy0 + (gy1 - gy0) * (heavy ? 0.94 : 0.6) + ph * 0.015]], { w: heavy ? 12 : 5, col: heavy ? SOIL_RED : sky('sea'), rim: sky('cloud') });
      for (const u of heavy ? [0.3] : [0.16, 0.34, 0.52, 0.7]) {
        const yt = gy0 + (gy1 - gy0) * u + 10;
        s += arrow([[x + pw * u, yt], [x + pw * u, heavy ? yt + ph * 0.07 : gt - 2]], { w: 6, col: sky('sea'), rim: ink });
      }
      s += tag(x + pw * (heavy ? 0.74 : 0.8), gy0 + (gy1 - gy0) * 0.6 - 16, heavy ? 'run off, soil lost' : 'little run off', { size: p ? 15 : 15 });
      s += tag(x + pw / 2, gb - 7 < y + ph - 2 ? y + ph - 6 : gb, heavy ? 'less ground water' : 'more ground water', { size: 15, col: sky('cloud'), halo: ink });
    } else {
      s += tag(x + pw / 2, y + ph - 6, 'ground water', { size: 15, col: sky('cloud'), halo: sky('ink') });
    }
    s += tag(x + 12, y + 24, heavy ? 'All in one hour' : 'Over one week', { size: 17, anchor: 'start', display: true });
    return `${s}</g><rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="16" style="fill:none;stroke:var(--sim-stroke);stroke-width:3"/>`;
  };
  return panel(0, 0, true, 1) + (p ? panel(0, ph + gap, false, 2) : panel(pw + gap, 0, false, 2));
}
