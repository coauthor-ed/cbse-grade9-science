// SeaLife - L08 scene-local helpers (WaterCycleScene, WarmingWaterCycleScene): a sea that deepens off the shore of a
// Cast.section() (its sea is a thin strip when strataH is set), small side-view fish and a fish + plankton spread.
// Gap for EmlCast / EmlFlow: a fish() builder and a deep-sea option on section().
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, school } from '../shared/EmlFlow.js';

const f1 = (v) => (+v).toFixed(1);

/** The sea deepens off the shore to the stage bottom (the cast sea is a thin strip with strataH): lit top, deep
 *  bottom, a sandy shelf down from the shore, ripples. Room for fish and plankton. */
export function deepSea(S, H, id) {
  const sea = S.seaSurface, x0 = sea.x0 - 4, x1 = sea.x1, y = sea.y, sw = x1 - x0;
  const sx = x1 - sw * (sw < 140 ? 0.16 : 0.3), wat = Cast.LAND.water, dp = Cast.mixc(Cast.LAND.deep, Cast.T('strata-6'), 82), sand = Cast.LAND.sand;
  const shelf = `M${f1(x1 + 2)} ${f1(y - 1)}C${f1(x1 - sw * 0.1)} ${f1(y + 20)} ${f1(sx + sw * 0.06)} ${f1(H - 40)} ${f1(sx)} ${f1(H + 4)}`;
  let s = `<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(y)}" x2="0" y2="${f1(H)}"><stop offset="0" style="stop-color:${glossOf(wat, 82)}"/><stop offset="0.35" style="stop-color:${wat}"/><stop offset="1" style="stop-color:${dp}"/></linearGradient></defs>`;
  s += `<path d="${shelf}L${f1(x1 + 30)} ${f1(H + 4)}L${f1(x1 + 30)} ${f1(y + 8)}Z" style="fill:${Cast.mixc(sand, Cast.LAND.stone, 70)}"/>`;
  s += `<path d="M${f1(x0)} ${f1(y)}L${f1(x1 + 2)} ${f1(y - 1)}${shelf.replace(/^M[^C]*/, '')}L${f1(x0)} ${f1(H + 4)}Z" style="fill:url(#${id}g);stroke:${shade(wat, 62)};stroke-width:2"/>`;
  s += `<path d="${shelf}" style="fill:none;stroke:${sand};stroke-width:7;stroke-linecap:round"/><path d="${shelf}" style="fill:none;stroke:${glossOf(sand, 50)};stroke-width:2.4;stroke-linecap:round;opacity:0.8"/>`;
  // light from the top left: a lit band under the surface, ripples, a few deep shade streaks
  let rp = '';
  for (let i = 0; i < 5; i++) { const xx = x0 + 14 + i * sw * 0.18; if (xx < x1 - 24) rp += `M${f1(xx)} ${f1(y + 9 + (i % 2) * 9)}q8 -4 16 0q8 4 16 0`; }
  s += `<path d="M${f1(x0)} ${f1(y + 1.5)}L${f1(x1)} ${f1(y + 1.5)}" style="fill:none;stroke:${glossOf(wat, 40)};stroke-width:3.5"/>`
    + `<path d="${rp}" style="fill:none;stroke:${glossOf(wat, 35)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`;
  return `<g data-narr="sea">${s}</g>`;
}


/** b2: marine life in the deep sea: a few fish and a plankton school. */
export function seaLife(S, H, p) {
  const sea = S.seaSurface, x0 = Math.max(4, sea.x0 + 8), w = sea.x1 - x0 - (p ? 34 : 48), d = H - sea.y;
  let s = school(x0, sea.y + d * 0.5, w, d * 0.42, p ? 4 : 6, 3, { r: p ? [10, 13] : [11, 15] });
  const F = p ? [[x0 + 18, sea.y + d * 0.24, 0.9, 1, 3], [x0 + w * 0.7, sea.y + d * 0.36, 0.8, -1, 6]]
    : [[x0 + 22, sea.y + d * 0.22, 1.05, 1, 3], [x0 + w * 0.62, sea.y + d * 0.3, 0.95, -1, 6], [x0 + w * 0.36, sea.y + d * 0.8, 0.85, 1, 4]];
  s += `<g data-narr="fish">${F.map(([x, y, k, dir, tn]) => fish(x, y, k, dir, `var(--sim-series-${tn})`)).join('')}</g>`;
  return s;
}


export /** A small side-view fish (about 34 x 16 at k 1) facing dir: body, tail, fin, lit back, shade belly, rim. */
function fish(x, y, k, dir, col) {
  const L = 17 * k, Hh = 8 * k, rim = shade(col, 58), d = dir;
  const body = `M${f1(x + d * L)} ${f1(y)}Q${f1(x + d * L * 0.3)} ${f1(y - Hh * 1.25)} ${f1(x - d * L * 0.7)} ${f1(y - Hh * 0.2)}Q${f1(x - d * L * 0.3)} ${f1(y + Hh * 1.2)} ${f1(x + d * L)} ${f1(y)}Z`;
  const tail = `M${f1(x - d * L * 0.62)} ${f1(y - Hh * 0.1)}L${f1(x - d * L * 1.15)} ${f1(y - Hh * 0.9)}L${f1(x - d * L * 1.02)} ${f1(y + Hh * 0.05)}L${f1(x - d * L * 1.15)} ${f1(y + Hh * 0.9)}Z`;
  const fin = `M${f1(x)} ${f1(y - Hh * 0.75)}q${f1(-d * 5 * k)} ${f1(-7 * k)} ${f1(-d * 11 * k)} ${f1(-2 * k)}`;
  return `<path d="${tail}" style="fill:${shade(col, 82)};stroke:${rim};stroke-width:1.6;stroke-linejoin:round"/>`
    + `<path d="${body}" style="fill:${col};stroke:${rim};stroke-width:1.8"/>`
    + `<path d="M${f1(x + d * L * 0.75)} ${f1(y + Hh * 0.25)}Q${f1(x)} ${f1(y + Hh * 0.95)} ${f1(x - d * L * 0.6)} ${f1(y + Hh * 0.15)}" style="fill:none;stroke:${shade(col, 78)};stroke-width:${f1(2.6 * k)};stroke-linecap:round"/>`
    + `<path d="M${f1(x + d * L * 0.6)} ${f1(y - Hh * 0.45)}Q${f1(x)} ${f1(y - Hh * 0.95)} ${f1(x - d * L * 0.45)} ${f1(y - Hh * 0.35)}" style="fill:none;stroke:${glossOf(col, 50)};stroke-width:${f1(2.2 * k)};stroke-linecap:round"/>`
    + `<path d="${fin}" style="fill:none;stroke:${rim};stroke-width:1.8;stroke-linecap:round"/>`
    + `<circle cx="${f1(x + d * L * 0.62)}" cy="${f1(y - Hh * 0.2)}" r="${f1(1.5 * k)}" style="fill:${COL.ink}"/>`;
}

