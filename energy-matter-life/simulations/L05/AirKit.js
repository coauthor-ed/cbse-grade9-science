// AirKit.js - small helpers shared by the L05 and L06 SVG scenes: a row of flat chip buttons that live
// in the scene, chunky arrows, wavy heat arrows, parcels of air. No colour literals, no faces.
import { fill, shade, stroke } from 'simulations/base/kit/SimSvg.js';
import { TAG_CSS } from '../shared/AirDraw.js';

const n1 = (v) => Math.round(v * 10) / 10;

export const AIR_CSS = `${TAG_CSS}
.cr-row { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--sim-space-2); margin-top: var(--sim-space-2); }
.cr-row[hidden] { display: none; }
.cr-btn { min-height: 48px; min-width: 88px; padding: 6px 16px; font: 800 16px/1.15 var(--sim-font); color: var(--sim-label);
  background: var(--sim-bg-surface); border: calc(2px * var(--look-rim)) solid var(--sim-stroke); border-radius: var(--sim-radius-md);
  box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); cursor: pointer; touch-action: manipulation; }
.cr-btn[aria-pressed="true"] { background: var(--sim-accent); border-color: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); }
.cr-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--sim-stroke); }
.cr-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 2px; }
.cr-btn[disabled] { opacity: 0.55; cursor: default; }
.sim-dom-root--portrait .cr-btn { min-height: 54px; flex: 1 1 28%; padding: 6px 8px; }
`;

/**
 * A row of buttons inside the scene, under the figure.
 * choiceRow({ label, options: [{ id, label }], value, onPick, press })
 *   press true: plain buttons (no pressed state). .mount(root, scene), .set(id), .show(bool), .able(bool), .destroy()
 */
export function choiceRow(o) {
  let host = null, scene = null, value = o.value ?? null;
  const paint = () => host?.querySelectorAll('.cr-btn').forEach((b) => {
    if (!o.press) b.setAttribute('aria-pressed', String(b.dataset.id === value));
  });
  const click = (e) => {
    const b = e.target.closest?.('.cr-btn');
    if (!b || b.disabled) return;
    if (!o.press) { value = b.dataset.id; paint(); }
    o.onPick?.(b.dataset.id);
  };
  return {
    get value() { return value; },
    mount(root, sc2) {
      scene = sc2;
      host = document.createElement('div');
      host.className = 'cr-row';
      host.setAttribute('role', 'group');
      host.setAttribute('aria-label', o.label);
      host.innerHTML = o.options.map((x) => `<button type="button" class="cr-btn" data-id="${x.id}">${x.label}</button>`).join('');
      host.addEventListener('click', click);
      root.appendChild(host);
      paint();
    },
    set(id) { value = id; paint(); },
    show(on) { if (!host) return; if (host.hidden === on) { host.hidden = !on; scene?.relayout?.(); } },
    able(on) { host?.querySelectorAll('.cr-btn').forEach((b) => { b.disabled = !on; }); },
    label(id, text) { const b = host?.querySelector(`[data-id="${id}"]`); if (b) b.textContent = text; },
    destroy() { host?.removeEventListener('click', click); host?.remove(); host = null; },
  };
}

/** A chunky straight arrow, tail to tip. o: w (shaft), head, cls, opacity */
export function svgArrow(x0, y0, x1, y1, col, o = {}) {
  const w = o.w ?? 10, h = o.head ?? w * 2.2, L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  const bx = x1 - ux * h, by = y1 - uy * h, p = [
    [x0 + nx * w / 2, y0 + ny * w / 2], [bx + nx * w / 2, by + ny * w / 2], [bx + nx * w * 1.15, by + ny * w * 1.15], [x1, y1],
    [bx - nx * w * 1.15, by - ny * w * 1.15], [bx - nx * w / 2, by - ny * w / 2], [x0 - nx * w / 2, y0 - ny * w / 2]];
  return `<path${o.cls ? ` class="${o.cls}"` : ''} d="M${p.map((q) => `${n1(q[0])} ${n1(q[1])}`).join('L')}Z" style="fill:${col};stroke:${shade(col)};stroke-width:2;stroke-linejoin:round${o.opacity !== undefined ? `;opacity:${o.opacity}` : ''}"/>`;
}

/** A thick curved arrow along a quadratic curve a -> c -> b; the head is at b. o: w, head, opacity, dash */
export function svgBend(ax, ay, cx, cy, bx, by, col, o = {}) {
  const w = o.w ?? 8, h = o.head ?? w * 2.4, L = Math.hypot(bx - cx, by - cy) || 1, ux = (bx - cx) / L, uy = (by - cy) / L, nx = -uy, ny = ux;
  const tx = bx - ux * h, ty = by - uy * h;
  const op = o.opacity !== undefined ? `;opacity:${o.opacity}` : '';
  return `<path d="M${n1(ax)} ${n1(ay)}Q${n1(cx)} ${n1(cy)} ${n1(tx)} ${n1(ty)}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round${o.dash ? `;stroke-dasharray:${o.dash}` : ''}${op}"/>`
    + `<path d="M${n1(tx + nx * w * 1.2)} ${n1(ty + ny * w * 1.2)}L${n1(bx)} ${n1(by)}L${n1(tx - nx * w * 1.2)} ${n1(ty - ny * w * 1.2)}Z" style="fill:${col}${op}"/>`;
}

/** The d of a wavy line from (x0, y0) to (x1, y1). */
export function waveD(x0, y0, x1, y1, n = 5, a = 8) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, s = L / n;
  let d = `M${n1(x0)} ${n1(y0)}`;
  for (let i = 0; i < n; i++) {
    const mx = x0 + ux * s * (i + 0.5) + nx * (i % 2 ? -a : a), my = y0 + uy * s * (i + 0.5) + ny * (i % 2 ? -a : a);
    d += `Q${n1(mx)} ${n1(my)} ${n1(x0 + ux * s * (i + 1))} ${n1(y0 + uy * s * (i + 1))}`;
  }
  return d;
}

/** A wavy heat arrow: infrared going up or out. */
export function svgHeat(x0, y0, x1, y1, col, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, w = o.w ?? 6, h = w * 2.4;
  const tx = x1 - ux * h, ty = y1 - uy * h, op = o.opacity !== undefined ? `;opacity:${o.opacity}` : '';
  return `<path d="${waveD(x0, y0, tx, ty, o.n ?? 5, o.a ?? 8)}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linecap:round${op}"/>`
    + `<path d="M${n1(tx + nx * w * 1.3)} ${n1(ty + ny * w * 1.3)}L${n1(x1)} ${n1(y1)}L${n1(tx - nx * w * 1.3)} ${n1(ty - ny * w * 1.3)}Z" style="fill:${col}${op}"/>`;
}

/** A soft round parcel of air with one highlight. */
export function svgParcel(x, y, r, col) {
  return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" style="fill:${col};stroke:${shade(col)};stroke-width:3"/>`
    + `<ellipse cx="${n1(x - r * 0.3)}" cy="${n1(y - r * 0.34)}" rx="${n1(r * 0.34)}" ry="${n1(r * 0.2)}" ${fill('color-mix(in oklab, ' + col + ' 45%, white)')}/>`;
}
export { stroke };
