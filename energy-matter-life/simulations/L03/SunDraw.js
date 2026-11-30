// SunDraw - small SVG helpers for the L03 and L04 scenes: text on a sky, rimmed cards, flat arrows, wavy
// heat arrows, drawn houses and tap targets. No colour literals. Nothing here is a scene.
import { esc } from 'simulations/base/SimUi.js';
import * as Art from '../shared/SystemArt.js';

export const sky = Art.svgSystemColour;
export const svgRays = Art.svgRays, svgGround = Art.svgGround, svgGlobe = Art.svgGlobe, svgTree = Art.svgTree, svgGrass = Art.svgGrass,
  svgSun = Art.svgSun, svgCloud = Art.svgCloud, svgThermometer = Art.svgThermometer, svgLake = Art.svgLake, skyGradient = Art.svgSkyGradient,
  globePoint = Art.globePoint;
export const INK = sky('ink');
export const CARD = 'var(--sim-bg-surface)';
export const LABEL = 'var(--sim-label)';
export const MUTED = 'var(--sim-label-muted)';
export const HEAT = sky('liquid');
export const n1 = (v) => Math.round(v * 10) / 10;
export const rad = (d) => d * Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

export const SUN_CSS = `
.sim-dom-root--portrait.svs { padding: var(--sim-space-1) 0; }
.sd-hit { position: absolute; display: block; padding: 0; margin: 0; border: 0; background: transparent; cursor: pointer; touch-action: manipulation;
  pointer-events: auto; border-radius: var(--sim-radius-md); -webkit-tap-highlight-color: transparent; color: inherit; font: inherit; }
.sd-hit:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 2px; }
.sd-row { display: flex; justify-content: center; align-items: center; gap: var(--sim-space-2); padding: var(--sim-space-2) var(--sim-space-1) 0; flex-wrap: wrap; }
.sd-row[hidden] { display: none; }
.sd-seg { min-height: 50px; min-width: 96px; padding: 6px 16px; cursor: pointer; touch-action: manipulation; font: 800 16px/1.15 var(--sim-font); color: var(--sim-label);
  background: var(--sim-bg-surface); border: var(--sim-border); border-radius: var(--look-pill); box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); }
.sd-seg[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-bg-deep); }
.sd-seg:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 2px; }
.sd-seg:active { transform: translateY(2px); }
.sd-slide { display: flex; align-items: center; gap: var(--sim-space-2); width: 100%; max-width: 460px; min-height: 50px; font: 800 15px/1.2 var(--sim-font); color: var(--sim-label); }
.sd-slide span { white-space: nowrap; }
.sd-slide input { flex: 1 1 auto; min-width: 0; height: 50px; }
svg .sd-in { transform-box: fill-box; transform-origin: center; animation: sd-in 0.5s var(--look-spring-soft, ease-out) both; animation-delay: var(--d, 0s); }
@keyframes sd-in { from { transform: scale(0.75); opacity: 0; } }
svg .sd-flow { stroke-dasharray: 16 18; animation: sd-flow 1.4s linear 6; }
@keyframes sd-flow { to { stroke-dashoffset: -34; } }
@media (prefers-reduced-motion: reduce) { svg .sd-in, svg .sd-flow { animation: none; } }
`;

/** Text. o: size, anchor, col, weight, display (Fredoka), halo, op, raw. */
export function tx(x, y, s, o = {}) {
  const st = [`fill:${o.col ?? LABEL}`, `font-size:${o.size ?? 15}px`, `font-weight:${o.weight ?? 800}`];
  if (o.display) st.push('font-family:var(--sim-font-display, var(--sim-font))');
  if (o.halo) st.push(`stroke:${o.halo}`, `stroke-width:${o.haloW ?? 4}px`, 'paint-order:stroke', 'stroke-linejoin:round');
  if (o.op != null) st.push(`opacity:${o.op}`);
  return `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${o.anchor ?? 'middle'}" style="${st.join(';')}">${o.raw ? s : esc(s)}</text>`;
}
/** Dark ink with a pale halo, for words on a day sky. */
export const skyTx = (x, y, s, o = {}) => tx(x, y, s, { col: INK, halo: sky('cloud'), ...o });
/** Pale ink with a dark halo, for words on a night sky. */
export const nightTx = (x, y, s, o = {}) => tx(x, y, s, { col: sky('cloud'), halo: INK, ...o });

/** A rimmed panel. o: col, rim, r, lift, op */
export function panel(x, y, w, h, o = {}) {
  const r = o.r ?? 14, rim = o.rim ?? 'var(--sim-stroke)', lift = o.lift ?? 3;
  return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><rect x="${n1(x)}" y="${n1(y + lift)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" style="fill:${rim}"/>`
    + `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" style="fill:${o.col ?? CARD};stroke:${rim};stroke-width:2.5"/></g>`;
}
/** A label above a big reading. */
export function reading(x, y, label, value, o = {}) {
  const w = o.w ?? 130, h = o.h ?? 66;
  return panel(x, y, w, h, o) + tx(x + w / 2, y + 22, label, { size: 14, col: MUTED, weight: 700 })
    + tx(x + w / 2, y + h - 12, value, { size: o.size ?? 26, display: true, weight: 700, col: o.tone ?? LABEL });
}
/** A short tag on a rimmed pill, centred at x, y. */
export function tag(x, y, s, o = {}) {
  const size = o.size ?? 15, w = Math.round(String(s).length * size * 0.56) + 20, h = size + 13;
  return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><rect x="${n1(x - w / 2)}" y="${n1(y - h / 2 + 3)}" width="${w}" height="${h}" rx="${h / 2}" style="fill:var(--sim-stroke)"/>`
    + `<rect x="${n1(x - w / 2)}" y="${n1(y - h / 2)}" width="${w}" height="${h}" rx="${h / 2}" style="fill:${o.col ?? CARD};stroke:var(--sim-stroke);stroke-width:2"/>`
    + tx(x, y + size * 0.36, s, { size, col: o.ink ?? LABEL }) + '</g>';
}
/** A straight flat arrow of width w from a to b, with a dark rim. */
export function arrow(a, b, w, col, o = {}) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), head = Math.max(w * 1.5, 13), hw = Math.max(w * 1.1, 10);
  const bx = b[0] - Math.cos(ang) * head, by = b[1] - Math.sin(ang) * head;
  const nx = -Math.sin(ang), ny = Math.cos(ang), hs = w / 2;
  const d = `M${n1(a[0] + nx * hs)} ${n1(a[1] + ny * hs)}L${n1(bx + nx * hs)} ${n1(by + ny * hs)}L${n1(bx + nx * hw)} ${n1(by + ny * hw)}L${n1(b[0])} ${n1(b[1])}L${n1(bx - nx * hw)} ${n1(by - ny * hw)}L${n1(bx - nx * hs)} ${n1(by - ny * hs)}L${n1(a[0] - nx * hs)} ${n1(a[1] - ny * hs)}Z`;
  return `<path${o.cls ? ` class="${o.cls}"` : ''} d="${d}" style="fill:${col};stroke:${o.rim ?? INK};stroke-width:2.5;stroke-linejoin:round${o.d != null ? `;--d:${o.d}s` : ''}${o.op != null ? `;opacity:${o.op}` : ''}"/>`;
}
/** A wavy heat arrow from a to b. */
export function wave(a, b, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(2, Math.round(L / 22)), amp = o.amp ?? 6;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, end = L - 12;
  let d = `M${n1(a[0])} ${n1(a[1])}`;
  for (let i = 0; i < n; i++) {
    const s0 = end * i / n, s1 = end * (i + 1) / n, sm = (s0 + s1) / 2, sg = i % 2 ? -1 : 1;
    d += `Q${n1(a[0] + ux * sm + nx * amp * 2 * sg)} ${n1(a[1] + uy * sm + ny * amp * 2 * sg)} ${n1(a[0] + ux * s1)} ${n1(a[1] + uy * s1)}`;
  }
  const hx = a[0] + ux * end, hy = a[1] + uy * end, col = o.col ?? HEAT, w = o.w ?? 5, hw = w * 1.7;
  const tip = `M${n1(b[0])} ${n1(b[1])}L${n1(hx + nx * hw)} ${n1(hy + ny * hw)}L${n1(hx - nx * hw)} ${n1(hy - ny * hw)}Z`;
  const line = (c, sw) => `<path d="${d}" style="fill:none;stroke:${c};stroke-width:${sw};stroke-linecap:round;stroke-linejoin:round"/>`;
  return `<g class="sd-in" style="--d:${o.d ?? 0}s${o.op != null ? `;opacity:${o.op}` : ''}">${line(INK, w + 3)}${line(col, w)}<path d="${tip}" style="fill:${col};stroke:${INK};stroke-width:2;stroke-linejoin:round"/></g>`;
}
/** A see-through tap target on the overlay. */
export const hit = (x, y, w, h, act, label, o = {}) => `<button type="button" class="sd-hit" data-act="${esc(act)}" aria-label="${esc(label)}"${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''} style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${n1(h)}px"></button>`;

/** One delegated listener for [data-act] on a scene's root. Repaints, then gives focus back. */
export function bindActs(scene, fn) {
  const root = scene.root;
  const onClick = (e) => {
    const b = e.target.closest?.('[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    fn(act);
    scene.repaint();
    [...root.querySelectorAll('[data-act]')].find((x) => x.dataset.act === act)?.focus?.({ preventScroll: true });
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
/** A row of pressed-state buttons under the stage; returns the row. opts: [[act, label]]. */
export function segRow(scene, opts, label) {
  const row = document.createElement('div');
  row.className = 'sd-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', label);
  row.innerHTML = opts.map(([a, l]) => `<button type="button" class="sd-seg" data-act="${esc(a)}" aria-pressed="false">${esc(l)}</button>`).join('');
  scene.root.appendChild(row);
  return row;
}
export function markSeg(row, act) { row?.querySelectorAll('.sd-seg').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.act === act))); }
