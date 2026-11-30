// BeltSection.js - the Earth with its circulation cycles on the right rim, after Fig 13.9b, both
// hemispheres. Heights above the rim are stretched: a cycle is really about 12 km deep. Legs are drawn
// one by one, so a beat can add them. A leg is { from: lat, to: lat, at: 'high' | 'low' } or
// { lat, dir: 'up' | 'down' }.
import { svgGlobe, svgSystemColour as sc } from '../shared/SystemArt.js';

const RAD = Math.PI / 180, RISE = 'var(--sim-series-6)', SINK = 'var(--sim-series-1)', FLOW = 'var(--sim-series-2)';

export function beltGeo(W, H, P) {
  const R = P ? 128 : 148, d = P ? 36 : 46, cx = P ? 128 : W * 0.44, cy = H / 2 - (P ? 12 : 0);
  return { R, d, cx, cy, pt: (lat, r) => [cx + r * Math.cos(lat * RAD), cy - r * Math.sin(lat * RAD)] };
}

const head = (g, x, y, ax, ay, col, s = 11) => {
  const L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L, nx = -uy, ny = ux;
  return `<path d="M${(x + ux * s).toFixed(1)} ${(y + uy * s).toFixed(1)}L${(x - ux * s + nx * s).toFixed(1)} ${(y - uy * s + ny * s).toFixed(1)}L${(x - ux * s - nx * s).toFixed(1)} ${(y - uy * s - ny * s).toFixed(1)}Z" style="fill:${col};stroke:${sc('ink')};stroke-width:1.5"/>`;
};

/** One leg of a cycle. Up and down legs sit on one latitude; flows follow the rim, at height or at the ground. */
export function svgLeg(g, leg) {
  const r0 = g.R + 8, r1 = g.R + g.d + 8, gap = 2.5;
  if (leg.lat !== undefined) {
    const a = g.pt(leg.lat, leg.dir === 'up' ? r0 : r1), b = g.pt(leg.lat, leg.dir === 'up' ? r1 : r0), col = leg.dir === 'up' ? RISE : SINK;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    return `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}" style="stroke:${col};stroke-width:8;stroke-linecap:round"/>${head(g, mx, my, b[0] - a[0], b[1] - a[1], col)}`;
  }
  const r = leg.at === 'high' ? r1 : r0, n = 12, sg = Math.sign(leg.to - leg.from), f0 = leg.from + gap * sg, f1 = leg.to - gap * sg;
  let d = '';
  for (let i = 0; i <= n; i++) { const p = g.pt(f0 + (f1 - f0) * i / n, r); d += `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; }
  const m0 = g.pt((leg.from + leg.to) / 2 - (leg.to - leg.from) * 0.02, r), m1 = g.pt((leg.from + leg.to) / 2 + (leg.to - leg.from) * 0.02, r);
  return `<path d="${d}" style="fill:none;stroke:${FLOW};stroke-width:8;stroke-linecap:round;stroke-linejoin:round"/>${head(g, (m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2, m1[0] - m0[0], m1[1] - m0[1], FLOW)}`;
}

export const CELL = {
  // Each hemisphere: sign s = 1 north, -1 south.
  up0: () => [{ lat: 0, dir: 'up' }],
  away: (s) => [{ from: 0, to: 30 * s, at: 'high' }, { lat: 30 * s, dir: 'down' }],
  back: (s) => [{ from: 30 * s, to: 0, at: 'low' }],
  mid: (s) => [{ from: 30 * s, to: 60 * s, at: 'low' }, { lat: 60 * s, dir: 'up' }, { from: 60 * s, to: 30 * s, at: 'high' }],
  polar: (s) => [{ from: 60 * s, to: 88 * s, at: 'high' }, { lat: 88 * s, dir: 'down' }, { from: 88 * s, to: 60 * s, at: 'low' }],
};

export function svgEarth(g) {
  return svgGlobe(g.cx, g.cy, 1, { R: g.R, ice: 0.2, lat: [0, 30, -30, 60, -60], air: false });
}
