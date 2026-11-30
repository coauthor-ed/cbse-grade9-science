// SphereBalanceGameScene - blk-l10-s10. One hillside, six actions, choose up to four. Five meters move as you choose; each
// action moves more than one. Check plan needs all five in the green. Scores are made up and say so (once). Any choice can
// be undone, so a learner can always win. One winning core: trees, moong in rotation, save water.
// The board: the hillside picture IS the board (forest on the hill, two wheat fields, a lake, a diesel pump by the lake).
// Every chosen action changes the picture with a short motion (0.7 s, rAF time only): new trees grow in at the hill foot,
// the lower forest falls to stumps on bare soil, field two turns to moong rows, sacks drop by the fields and a green scum
// spreads over the lake edge, two rain ponds are dug and fill, a solar pump rises where the diesel pump stood and its
// smoke stops. Five drawn gauges with small icons stand beside the picture. A wrong plan names each low meter with a
// one-line reason (beside its gauge in landscape, in a short list on a phone); the learner changes a choice and checks again.
// The rest frame comes from the choices alone.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, cloud } from '../shared/EmlFlow.js';

const METERS = [['a', 'Air'], ['w', 'Water'], ['s', 'Soil'], ['h', 'Habitat'], ['f', 'Food']];
const START = 2, GOAL = 3, TOP = 5, MAXPICK = 4, ANIM_S = 0.7;
const ACT = [
  { id: 'trees', name: 'Plant trees', short: 'Plant trees', d: { a: 1, s: 1, h: 1 } },
  { id: 'clear', name: 'Clear the forest for farms', short: 'Clear forest', d: { f: 2, a: -1, w: -1, s: -1, h: -2 } },
  { id: 'moong', name: 'Grow moong with the wheat', short: 'Moong + wheat', d: { s: 1, f: 1 } },
  { id: 'fert', name: 'Use much more fertiliser', short: 'More fertiliser', d: { f: 2, w: -1, s: -1 } },
  { id: 'pond', name: 'Save rain in ponds', short: 'Rain ponds', d: { w: 1 } },
  { id: 'solar', name: 'Solar pumps, not diesel', short: 'Solar pumps', d: { a: 1 } },
];
// one short reason per low meter: what pulls it down when a harmful action is on, else what is missing
function reason(k, on) {
  if (k === 'a') return on.clear ? 'the forest is cut' : 'diesel smoke, few trees';
  if (k === 'w') return on.clear ? 'bare hills shed rain' : on.fert ? 'fertiliser in the lake' : 'no rain is saved';
  if (k === 's') return on.clear ? 'bare soil washes off' : on.fert ? 'too much fertiliser' : 'nothing feeds the soil';
  if (k === 'h') return on.clear ? 'forest homes are gone' : 'no new trees';
  return 'no extra food grown';
}

const LEAF = Cast.LAND.leaf, GRASS = Cast.LAND.grass, SOIL = Cast.LAND.soil, WATER = Cast.LAND.water, DEEP = Cast.LAND.deep;
const STONE = Cast.LAND.stone, BARE = Cast.mixc(Cast.LAND.soil, Cast.LAND.sand, 70);
const ALGAE = Cast.mixc('var(--sim-series-3)', Cast.LAND.leaf, 55), SMOKE = Cast.mixc(Cast.T('strata-5'), Cast.T('strata-6'), 55);
const PANEL = Cast.mixc(Cast.T('sea-deep'), Cast.T('strata-6'), 62), ENGINE = Cast.mixc('var(--sim-series-6)', Cast.LAND.stone, 55);
const PIPE = Cast.mixc(Cast.LAND.stone, Cast.LAND.concrete, 60);
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const cl01 = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => 1 - (1 - cl01(u)) ** 3;
const hsh = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

const CSS = `${Cast.CAST_CSS}
.gm.sb { background: var(--sim-bg-deep); border-radius: 14px; }
.sb .kicker { display: none; }
.sb .gm-head h2 { margin-right: 60px; }
.sb .sb-msg { min-height: 20px; font-size: 16px; font-weight: 700; }
.sb .sb-msg[data-tone="bad"] { color: var(--sim-bad); }
.sb .sb-msg[data-tone="good"] { color: var(--sim-good); }
.sb .board { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 14px; align-items: center; }
.sb .fig svg { display: block; width: 100%; height: auto; overflow: visible; }
.sb .btns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.sb .btns .btn { display: flex; align-items: center; gap: 8px; min-height: 52px; font-size: 15px; font-weight: 800; line-height: 1.15; padding: 4px 10px; text-align: left; }
.sb .btns .btn svg { flex: 0 0 auto; width: 40px; height: 40px; overflow: visible; }
.sb .btns .btn[aria-pressed="true"] { background: color-mix(in oklab, var(--sim-accent) 26%, var(--sim-bg-surface)); border-color: var(--sim-accent); box-shadow: 0 var(--sim-lift) 0 var(--sim-accent); }
.sb .btns .btn.go { background: var(--sim-accent); color: var(--sim-bg-deep); border-color: color-mix(in oklab, var(--sim-accent) 70%, var(--sim-label)); }
.sb .btns .btn .ls { display: none; }
.sb .why { display: none; margin: 0; padding: 0; list-style: none; font-size: 14px; font-weight: 700; color: var(--sim-bad); }
.sb .sb-sun { transition: opacity 0.3s; }
html[data-theme="dark"] .sb .sb-sun { display: none; }
:host-context([data-theme="dark"]) .sb .sb-sun { display: none; }
.sb .puff { transform-box: fill-box; transform-origin: center; animation: sb-puff 2.4s linear infinite; }
.sb .puff.p2 { animation-delay: -0.8s; } .sb .puff.p3 { animation-delay: -1.6s; }
@keyframes sb-puff { 0% { transform: translate(0, 0) scale(0.7); opacity: 1; } 60% { opacity: 0.8; } 100% { transform: translate(-16px, -54px) scale(2.2); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .sb .puff { animation: none; } }
.sim-dom-root--portrait .sb.gm { padding: 8px 8px 10px; gap: 6px; }
.sim-dom-root--portrait .sb .gm-head h2 { display: none; }
.sim-dom-root--portrait .sb .sb-msg { font-size: 14px; line-height: 1.3; min-height: 18px; margin-right: 52px; }
.sim-dom-root--portrait .sb .board { grid-template-columns: minmax(0, 1fr); gap: 6px; }
.sim-dom-root--portrait .sb .btns { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
.sim-dom-root--portrait .sb .btns .btn { flex-direction: column; justify-content: center; gap: 1px; min-height: 58px; font-size: 14px; line-height: 1.1; padding: 2px 3px; text-align: center; }
.sim-dom-root--portrait .sb .btns .btn svg { width: 26px; height: 26px; }
.sim-dom-root--portrait .sb .btns .btn .lf { display: none; }
.sim-dom-root--portrait .sb .btns .btn .ls { display: inline; }
.sim-dom-root--portrait .sb .why { display: block; }
`;

// ------------------------------------------------------------------ small scene-local art (cast has no pumps or ponds)
/** Diesel pump set on a skid at (x, gy): engine block, flywheel, exhaust pipe; returns its exhaust mouth too. */
function dieselPump(x, gy, s) {
  const r = (a, b, w, h, c, o = '') => `<rect x="${f1(x + a * s)}" y="${f1(gy + b * s)}" width="${f1(w * s)}" height="${f1(h * s)}" rx="${f1(4 * s)}" style="fill:${c};stroke:${shade(c, 58)};stroke-width:2.2${o}"/>`;
  let q = Cast.shadow(x, gy, 84 * s) + r(-38, -9, 76, 9, shade(STONE, 80));
  q += r(-32, -40, 46, 31, ENGINE) + `<path d="M${f1(x - 4 * s)} ${f1(gy - 38 * s)}h${f1(16 * s)}v${f1(27 * s)}h${f1(-16 * s)}z" style="fill:${shade(ENGINE, 78)}"/>`;
  q += `<path d="M${f1(x - 27 * s)} ${f1(gy - 35 * s)}h${f1(26 * s)}" style="fill:none;stroke:${glossOf(ENGINE, 55)};stroke-width:3;stroke-linecap:round"/>`;
  for (let i = 0; i < 3; i++) q += `<path d="M${f1(x - 26 * s + i * 8 * s)} ${f1(gy - 28 * s)}v${f1(13 * s)}" style="fill:none;stroke:${shade(ENGINE, 62)};stroke-width:2;stroke-linecap:round"/>`;
  q += `<circle cx="${f1(x + 25 * s)}" cy="${f1(gy - 22 * s)}" r="${f1(14 * s)}" style="fill:${shade(STONE, 70)};stroke:${shade(STONE, 45)};stroke-width:2.4"/>`
    + `<circle cx="${f1(x + 25 * s)}" cy="${f1(gy - 22 * s)}" r="${f1(4 * s)}" style="fill:${glossOf(STONE, 60)}"/>`
    + `<path d="M${f1(x + 15 * s)} ${f1(gy - 30 * s)}A${f1(13 * s)} ${f1(13 * s)} 0 0 1 ${f1(x + 33 * s)} ${f1(gy - 31 * s)}" style="fill:none;stroke:${glossOf(STONE, 55)};stroke-width:2.4;stroke-linecap:round"/>`;
  q += r(-26, -64, 8, 26, shade(STONE, 66)) + r(-28.5, -68, 13, 6, shade(STONE, 56));
  return { svg: `<g data-narr="pump">${q}</g>`, mouth: [x - 22 * s, gy - 70 * s] };
}
/** Solar pump at (x, gy): a tilted panel of dark cells on a pole and a small pump box. k 0..1 rises it from the ground. */
function solarPump(x, gy, s, k) {
  const e = ease(k), lift = (1 - e) * 30 * s;
  const P = (a, b) => `${f1(x + a * s)} ${f1(gy + b * s + lift)}`;
  let q = Cast.shadow(x, gy, 80 * s * Math.max(0.2, e));
  q += `<path d="M${P(-2, 0)}L${P(-2, -46)}L${P(4, -46)}L${P(4, 0)}Z" style="fill:${shade(STONE, 70)};stroke:${shade(STONE, 45)};stroke-width:2"/>`;
  q += `<path d="M${P(-40, -44)}L${P(-26, -82)}L${P(42, -82)}L${P(32, -44)}Z" style="fill:${PANEL};stroke:${shade(PANEL, 55)};stroke-width:2.6;stroke-linejoin:round"/>`;
  for (let i = 1; i < 4; i++) { const u = i / 4; q += `<path d="M${P(-40 + 72 * u, -44)}L${P(-26 + 68 * u, -82)}" style="fill:none;stroke:${glossOf(PANEL, 40)};stroke-width:1.4;opacity:0.7"/>`; }
  q += `<path d="M${P(-33, -63)}L${P(37, -63)}" style="fill:none;stroke:${glossOf(PANEL, 40)};stroke-width:1.4;opacity:0.7"/>`
    + `<path d="M${P(-24, -79)}L${P(38, -79)}" style="fill:none;stroke:${glossOf(PANEL, 70)};stroke-width:2.6;stroke-linecap:round"/>`;
  q += `<rect x="${f1(x + 10 * s)}" y="${f1(gy - 20 * s + lift)}" width="${f1(28 * s)}" height="${f1(20 * s)}" rx="${f1(4 * s)}" style="fill:${PIPE};stroke:${shade(PIPE, 55)};stroke-width:2"/>`
    + `<path d="M${f1(x + 14 * s)} ${f1(gy - 16 * s + lift)}h${f1(18 * s)}" style="fill:none;stroke:${glossOf(PIPE, 55)};stroke-width:2.4;stroke-linecap:round"/>`;
  return `<g data-narr="solar" style="opacity:${f1(cl01(k * 1.6))}">${q}</g>`;
}
/** A dug rain pond at (x, y): earth rim, then water rising with level 0..1. */
function rainPond(x, y, rx, ry, k) {
  const dig = cl01(k * 2.2), lv = ease((k - 0.35) / 0.65);
  if (dig <= 0) return '';
  let q = `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1((rx + 6) * dig)}" ry="${f1((ry + 4) * dig)}" style="fill:${BARE};stroke:${shade(BARE, 60)};stroke-width:2.2"/>`
    + `<ellipse cx="${f1(x)}" cy="${f1(y + 1)}" rx="${f1(rx * dig)}" ry="${f1(ry * dig)}" style="fill:${shade(SOIL, 70)}"/>`;
  if (lv > 0) q += `<ellipse cx="${f1(x)}" cy="${f1(y + 1 + ry * (1 - lv) * 0.4)}" rx="${f1(rx * (0.55 + 0.42 * lv))}" ry="${f1(ry * (0.5 + 0.42 * lv))}" style="fill:${WATER};stroke:${shade(WATER, 62)};stroke-width:1.6"/>`
    + `<path d="M${f1(x - rx * 0.5 * lv)} ${f1(y - ry * 0.2)}q${f1(rx * 0.25)} ${f1(-3)} ${f1(rx * 0.5 * lv)} 0" style="fill:none;stroke:${glossOf(WATER, 45)};stroke-width:2.2;stroke-linecap:round"/>`;
  return `<g data-narr="ponds">${q}</g>`;
}

// gauge icons, centred on (x, y), about 30 px
const ICONS = {
  a: (x, y) => cloud(x, y + 9, 0.21, { narr: 'icon' }),
  w: (x, y) => `<path d="M${f1(x)} ${f1(y - 14)}C${f1(x + 4)} ${f1(y - 6)} ${f1(x + 11)} ${f1(y)} ${f1(x + 11)} ${f1(y + 5)}A11 11 0 0 1 ${f1(x - 11)} ${f1(y + 5)}C${f1(x - 11)} ${f1(y)} ${f1(x - 4)} ${f1(y - 6)} ${f1(x)} ${f1(y - 14)}Z" style="fill:${WATER};stroke:${shade(WATER, 55)};stroke-width:2.2"/><path d="M${f1(x - 5)} ${f1(y + 2)}q0 5 4 7" style="fill:none;stroke:${glossOf(WATER, 40)};stroke-width:2.4;stroke-linecap:round"/>`,
  s: (x, y) => `<path d="M${f1(x - 15)} ${f1(y + 12)}Q${f1(x - 12)} ${f1(y - 2)} ${f1(x)} ${f1(y - 2)}Q${f1(x + 12)} ${f1(y - 2)} ${f1(x + 15)} ${f1(y + 12)}Z" style="fill:${SOIL};stroke:${shade(SOIL, 55)};stroke-width:2.2"/><path d="M${f1(x - 9)} ${f1(y + 2)}q7 -4 14 0" style="fill:none;stroke:${glossOf(SOIL, 50)};stroke-width:2.2;stroke-linecap:round"/><path d="M${f1(x)} ${f1(y - 2)}v-9" style="fill:none;stroke:${shade(LEAF, 60)};stroke-width:2.4;stroke-linecap:round"/><ellipse cx="${f1(x - 5)}" cy="${f1(y - 11)}" rx="5.5" ry="3" transform="rotate(-25 ${f1(x - 5)} ${f1(y - 11)})" style="fill:${LEAF};stroke:${shade(LEAF, 55)};stroke-width:1.4"/><ellipse cx="${f1(x + 5)}" cy="${f1(y - 13)}" rx="5.5" ry="3" transform="rotate(25 ${f1(x + 5)} ${f1(y - 13)})" style="fill:${LEAF};stroke:${shade(LEAF, 55)};stroke-width:1.4"/>`,
  h: (x, y) => Cast.tree(x, y + 15, 32, { kind: 'broadleaf', seed: 3 }),
  f: (x, y) => Cast.wheat(x - 4, y + 15, 32, { ripe: 1 }) + Cast.wheat(x + 5, y + 15, 30, { ripe: 1 }),
};
// picture icons for the buttons
const BTN_ICON = {
  trees: Cast.tree(30, 56, 50, { kind: 'broadleaf', seed: 2 }),
  clear: Cast.stump(22, 50, 1.1) + Cast.stump(42, 54, 0.8),
  moong: Cast.moong(30, 46, 34, {}),
  fert: Cast.sack(30, 56, 0.62),
  pond: rainPond(30, 38, 22, 11, 1),
  solar: solarPump(28, 56, 0.62, 1),
  check: `<path d="M12 32l12 12 24-26" style="fill:none;stroke:var(--sim-bg-deep);stroke-width:8;stroke-linecap:round;stroke-linejoin:round"/>`,
  again: `<path d="M46 30a16 16 0 1 1-5-11.6" style="fill:none;stroke:var(--sim-label);stroke-width:6;stroke-linecap:round"/><path d="M43 8l2 13-13 1z" style="fill:var(--sim-label);stroke:var(--sim-label);stroke-width:3;stroke-linejoin:round"/>`,
};
const icon = (k) => `<svg viewBox="0 0 60 60" aria-hidden="true">${BTN_ICON[k]}</svg>`;

const FOREST = [0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.87, 0.94], CUT = 5, PLANT = [0.47, 0.53, 0.59];

export class SphereBalanceGameScene extends GameBoard {
  static HEIGHT = 334;
  static OBJECTIVE = { prompt: { en: 'Choose up to four actions so that all five meters reach the green.' } };
  static ARIA_LABEL = 'One hillside and six actions. Choose up to four. Each action changes several of five meters: air, water, soil, habitat and food. All five must reach the green.';

  async setup() {
    await super.setup();
    this._on = {}; this._msg = ''; this._good = false; this._done = false; this._low = []; this._anim = null;
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm sb"><div class="gm-head"><h2>Choose up to four actions for this hillside</h2><p class="sub sb-msg" id="sb-msg" role="status"></p></div><div class="board"><div class="fig" id="sb-fig"></div><div class="btns" id="sb-btns"></div></div><ul class="why" id="sb-why"></ul></div>',
    });
    this.root.querySelector('#sb-btns')?.addEventListener('click', (e) => this._click(e));
    this._draw();
  }
  resetChallenge() { super.resetChallenge(); this._stop(); this._on = {}; this._msg = ''; this._good = false; this._done = false; this._low = []; this._draw?.(); }
  destroy() { this._stop(); super.destroy(); }

  _vals(on = this._on) { const v = Object.fromEntries(METERS.map(([k]) => [k, START])); for (const a of ACT) if (on[a.id]) for (const [k, n] of Object.entries(a.d)) v[k] += n; for (const k in v) v[k] = Math.max(0, Math.min(TOP, v[k])); return v; }

  _click(e) {
    const b = e.target.closest?.('[data-do]');
    if (!b || this._done) return;
    const id = b.dataset.do;
    if (id === 'check') { this._check(); return; }
    if (id === 'again') { this._stop(); this._on = {}; this._msg = ''; this._good = false; this._low = []; this._draw(); return; }
    const n = Object.values(this._on).filter(Boolean).length;
    if (!this._on[id] && n >= MAXPICK) { this._msg = 'Four is the limit. Tap one again to drop it.'; this._good = false; this._low = []; this._draw(); return; }
    const before = { ...this._on };
    this._on[id] = !this._on[id]; this._msg = ''; this._low = [];
    this._startAnim(id, before);
    this._draw();
  }
  _check() {
    const v = this._vals(), low = METERS.filter(([k]) => v[k] < GOAL);
    this._low = low.map(([k]) => k);
    if (low.length) { this._msg = `Still too low: ${low.map(([, n]) => n).join(', ')}. Change a choice and check again.`; this._good = false; this._draw(); return; }
    this._done = true; this._good = true; this._msg = 'All five are in the green. No single action could do that.';
    this.quill?.setExpression?.('happy'); this._draw(); finishGame(this);
  }

  // ------------------------------------------------------------------ geometry
  _geo() {
    const P = !!this.root?.closest?.('.sim-dom-root--portrait') || !!this.root?.classList?.contains?.('sim-dom-root--portrait');
    // phone: the picture takes the full width, the five gauges stand in a row under it
    return P ? { P, W: 480, H: 360, pw: 480, ph: 252, gy: 262, colW: 96, fs: 24 } : { P, W: 760, H: 262, pw: 468, ph: 262, gx: 486, rowH: 52.4, fs: 24 };
  }
  /** On-ness 0..1 of each action: 1 or 0 from the choices, the one just toggled eases over ANIM_S. */
  _amounts(u) {
    const K = {};
    for (const a of ACT) K[a.id] = this._on[a.id] ? 1 : 0;
    const A = this._anim;
    if (A && u < 1) K[A.id] = this._on[A.id] ? u : 1 - u;
    return K;
  }

  // ------------------------------------------------------------------ the hillside picture
  _pic(w, h, K) {
    const hz = h * 0.4, px = w * 0.78, py = h * 0.12, y0 = h * 0.62;
    const hy = (x) => y0 - (y0 - py) * Math.exp(-(((x - px) / (w * 0.2)) ** 2));
    let s = sky({ W: w, horizon: hz + 6, sun: null, id: 'sb' });
    s += `<g class="sb-sun">${sun(w * 0.09, h * 0.12, Math.max(14, w * 0.045), { id: 'sb', W: w })}</g>`;
    s += cloud(w * 0.42, h * 0.2, w / 1400, {});
    // the plain: lit far band, shade near band, rim
    s += `<g class="ec-land" data-narr="plain"><path d="M0 ${f1(hz)}Q${f1(w * 0.3)} ${f1(hz - 6)} ${f1(w * 0.55)} ${f1(hz + 2)}T${f1(w)} ${f1(hz)}L${f1(w)} ${f1(h)}L0 ${f1(h)}Z" style="fill:${GRASS};stroke:${shade(GRASS, 60)};stroke-width:2.4"/>`
      + `<path d="M0 ${f1(hz + 4)}Q${f1(w * 0.3)} ${f1(hz - 2)} ${f1(w * 0.55)} ${f1(hz + 6)}T${f1(w)} ${f1(hz + 4)}L${f1(w)} ${f1(hz + h * 0.07)}L0 ${f1(hz + h * 0.07)}Z" style="fill:${glossOf(GRASS, 70)};opacity:0.55"/>`
      + `<rect x="0" y="${f1(h * 0.93)}" width="${f1(w)}" height="${f1(h * 0.07)}" style="fill:${shade(GRASS, 84)};opacity:0.7"/></g>`;
    // the hill: lit left face, shade right face, rim, inner lines
    let d = `M${f1(w * 0.36)} ${f1(y0 + 4)}`;
    for (let x = w * 0.36; x <= w + 2; x += w / 60) d += `L${f1(x)} ${f1(hy(x))}`;
    d += `L${f1(w)} ${f1(y0 + 4)}Z`;
    const hc = Cast.mixc(GRASS, LEAF, 60);
    let shadeD = `M${f1(px)} ${f1(py)}`;
    for (let x = px; x <= w + 2; x += w / 60) shadeD += `L${f1(x)} ${f1(hy(x))}`;
    shadeD += `L${f1(w)} ${f1(y0 + 4)}L${f1(px + w * 0.02)} ${f1(y0 + 4)}Z`;
    s += `<g class="ec-land" data-narr="hill"><path d="${d}" style="fill:${hc};stroke:${shade(hc, 58)};stroke-width:2.6;stroke-linejoin:round"/>`
      + `<path d="${shadeD}" style="fill:${shade(hc, 80)}"/>`
      + `<path d="M${f1(w * 0.5)} ${f1(hy(w * 0.5) + 2)}Q${f1(w * 0.64)} ${f1(hy(w * 0.64) - 6)} ${f1(px - 4)} ${f1(py + 6)}" style="fill:none;stroke:${glossOf(hc, 60)};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`
      + `<path d="M${f1(w * 0.6)} ${f1(y0 - 2)}Q${f1(w * 0.72)} ${f1(h * 0.42)} ${f1(w * 0.84)} ${f1(h * 0.36)}" style="fill:none;stroke:${shade(hc, 70)};stroke-width:2;opacity:0.6"/></g>`;
    // the forest: the lower trees fall to stumps when cleared; bare soil shows under them
    const kc = K.clear, th = h * 0.19;
    if (kc > 0) {
      let bd = `M${f1(w * 0.46)} ${f1(hy(w * 0.46) + 8)}`;
      for (let x = w * 0.46; x <= w * 0.77; x += w / 50) bd += `L${f1(x)} ${f1(hy(x) - 2)}`;
      for (let x = w * 0.77; x >= w * 0.46; x -= w / 50) bd += `L${f1(x)} ${f1(hy(x) + 20)}`;
      s += `<g class="ec-land" data-narr="bare" style="opacity:${f1(cl01(kc * 1.5))}"><path d="${bd}Z" style="fill:${BARE};stroke:${shade(BARE, 62)};stroke-width:2"/></g>`;
    }
    let trees = '';
    FOREST.forEach((u, i) => {
      const x = w * u, gy = hy(x) + 3, hh = th * (0.88 + 0.25 * hsh(i, 4)), kind = i % 3 === 1 ? 'conifer' : 'broadleaf';
      const fall = i < CUT ? cl01(kc * 1.3 - (CUT - 1 - i) * 0.07) : 0;
      if (fall > 0) trees += Cast.stump(x, gy, hh / 95);
      if (fall < 1) {
        const t = Cast.tree(x, gy, hh, { kind, seed: i + 2 });
        trees += fall > 0 ? `<g transform="rotate(${f1(-fall * 82)} ${f1(x)} ${f1(gy)})" style="opacity:${f1(1 - fall * fall)}">${t}</g>` : t;
      }
    });
    s += `<g data-narr="forest">${trees}</g>`;
    // planted trees grow in at the hill foot
    if (K.trees > 0) {
      let p = '';
      PLANT.forEach((u, i) => {
        const g = cl01(K.trees * 1.35 - i * 0.15), x = w * u, gy = hy(x) + 14 + (i % 2) * 6;
        if (g > 0) p += Cast.tree(x, gy, th * 0.78 * (0.3 + 0.7 * ease(g)), { kind: 'broadleaf', seed: 11 + i });
      });
      s += `<g data-narr="planted">${p}</g>`;
    }
    // the fields: one wheat, the other wheat or moong
    const fy = h * 0.4, fw = w * 0.245, fh = h * 0.27;
    s += Cast.fieldTile(w * 0.005, fy, fw, fh, { crop: 'wheat', stage: 1, id: 'sbA' });
    s += K.moong > 0 ? Cast.fieldTile(w * 0.24, fy + h * 0.015, fw, fh, { crop: 'moong', stage: Math.max(0.06, ease(K.moong)), id: 'sbB' })
      : Cast.fieldTile(w * 0.24, fy + h * 0.015, fw, fh, { crop: 'wheat', stage: 1, id: 'sbB' });
    // the lake, and a green scum spreading from the field side when fertiliser runs in
    const lx = w * 0.66, ly = h * 0.84, rx = w * 0.2, ry = h * 0.075;
    s += `<g class="ec-land" data-narr="lake"><ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="${f1(rx + 7)}" ry="${f1(ry + 5)}" style="fill:${Cast.mixc(SOIL, GRASS, 55)};stroke:${shade(SOIL, 60)};stroke-width:2.2"/>`
      + `<ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="${f1(rx)}" ry="${f1(ry)}" style="fill:${WATER};stroke:${shade(WATER, 58)};stroke-width:2.2"/>`
      + `<ellipse cx="${f1(lx + rx * 0.12)}" cy="${f1(ly + ry * 0.18)}" rx="${f1(rx * 0.7)}" ry="${f1(ry * 0.6)}" style="fill:${DEEP};opacity:0.55"/>`
      + `<path d="M${f1(lx - rx * 0.8)} ${f1(ly - ry * 0.35)}Q${f1(lx - rx * 0.3)} ${f1(ly - ry * 0.95)} ${f1(lx + rx * 0.35)} ${f1(ly - ry * 0.8)}" style="fill:none;stroke:${glossOf(WATER, 45)};stroke-width:2.6;stroke-linecap:round"/>`
      + `<path d="M${f1(lx + rx * 0.1)} ${f1(ly + ry * 0.05)}h${f1(rx * 0.3)}M${f1(lx - rx * 0.2)} ${f1(ly + ry * 0.4)}h${f1(rx * 0.22)}" style="fill:none;stroke:${glossOf(WATER, 55)};stroke-width:2;stroke-linecap:round;opacity:0.8"/>`;
    if (K.fert > 0) {
      const g = ease(K.fert), gw = rx * 1.15 * g;
      s += `<defs><clipPath id="sb-lk"><ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="${f1(rx)}" ry="${f1(ry)}"/></clipPath></defs>`
        + `<g clip-path="url(#sb-lk)" data-narr="bloom"><ellipse cx="${f1(lx - rx)}" cy="${f1(ly)}" rx="${f1(gw)}" ry="${f1(ry * 1.3)}" style="fill:${ALGAE};stroke:${shade(ALGAE, 60)};stroke-width:2"/>`;
      for (let i = 0; i < 6; i++) s += `<circle cx="${f1(lx - rx + gw * (0.15 + 0.13 * i))}" cy="${f1(ly - ry * 0.5 + ry * hsh(i, 7))}" r="${f1(2.5 + 2 * hsh(i, 9))}" style="fill:${glossOf(ALGAE, 55)}"/>`;
      s += '</g>';
    }
    s += '</g>';
    // a pipe from the lake to the pump and on to field two
    const pX = w * 0.44, pY = h * 0.8, sc = w / 520;
    s += `<path d="M${f1(lx - rx * 0.92)} ${f1(ly - 2)}L${f1(pX + 30 * sc)} ${f1(pY - 4)}M${f1(pX - 32 * sc)} ${f1(pY - 6)}Q${f1(w * 0.38)} ${f1(h * 0.73)} ${f1(w * 0.36)} ${f1(h * 0.64)}" style="fill:none;stroke:${shade(PIPE, 55)};stroke-width:${f1(9 * sc)};stroke-linecap:round"/>`
      + `<path d="M${f1(lx - rx * 0.92)} ${f1(ly - 2)}L${f1(pX + 30 * sc)} ${f1(pY - 4)}M${f1(pX - 32 * sc)} ${f1(pY - 6)}Q${f1(w * 0.38)} ${f1(h * 0.73)} ${f1(w * 0.36)} ${f1(h * 0.64)}" style="fill:none;stroke:${PIPE};stroke-width:${f1(5 * sc)};stroke-linecap:round"/>`;
    // the pump: diesel with a smoking exhaust, or solar (the smoke stops)
    const ks = K.solar;
    if (ks < 1) {
      const D = dieselPump(pX, pY, sc);
      const [mx, my] = D.mouth, r0 = 10 * sc;
      s += `<g style="opacity:${f1(1 - ease(ks))}">${D.svg}<g data-narr="smoke">`
        + [1, 2, 3].map((i) => `<circle class="puff p${i}" cx="${f1(mx)}" cy="${f1(my - 2)}" r="${f1(r0)}" style="fill:${SMOKE};stroke:${shade(SMOKE, 62)};stroke-width:1.6"/>`).join('') + '</g></g>';
    }
    if (ks > 0) s += solarPump(pX, pY, sc * 1.05, ks);
    // rain ponds in front of the fields
    if (K.pond > 0) s += rainPond(w * 0.1, h * 0.9, w * 0.07, h * 0.04, K.pond) + rainPond(w * 0.28, h * 0.92, w * 0.07, h * 0.04, cl01(K.pond * 1.25 - 0.12));
    // fertiliser sacks drop in beside the fields
    if (K.fert > 0) {
      const g = ease(K.fert);
      s += `<g data-narr="sacks" style="opacity:${f1(cl01(K.fert * 2))}"><g transform="translate(0 ${f1(-(1 - g) * 40)})">${Cast.sack(w * 0.2, h * 0.75, 0.42 * sc * 1.7)}${Cast.sack(w * 0.255, h * 0.765, 0.38 * sc * 1.7)}</g></g>`;
    }
    return s;
  }

  // ------------------------------------------------------------------ the five gauges
  _gauges(g, v) {
    let s = '';
    METERS.forEach(([k, name], i) => {
      const y = g.P ? g.gy : i * g.rowH, val = v[k], ok = val >= GOAL - 1e-6, low = this._low.includes(k);
      const c0 = i * (g.colW ?? 0), ix = g.P ? c0 + g.colW / 2 - 2 : g.gx + 18, iy = g.P ? y + 18 : y + 18;
      s += `<g data-narr="meter-${k}">`;
      s += `<circle cx="${f1(ix)}" cy="${f1(iy)}" r="17" style="fill:var(--sim-bg-surface);stroke:${low ? 'var(--sim-bad)' : 'var(--sim-stroke)'};stroke-width:${low ? 3.5 : 2}"/>`;
      s += ICONS[k](ix, iy);
      s += g.P ? `<text x="${f1(ix)}" y="${f1(y + 60)}" text-anchor="middle" style="font-family:var(--sim-font-display);font-size:${g.fs}px;font-weight:700;fill:var(--sim-label)">${name}</text>`
        : `<text x="${f1(g.gx + 42)}" y="${f1(iy + 8)}" style="font-family:var(--sim-font-display);font-size:${g.fs}px;font-weight:700;fill:var(--sim-label)">${name}</text>`;
      // the bar: 5 cells; cells 3-5 are the green zone (tinted), a goal mark before cell 3; the fill eases to the value
      // phone: taller, wider cells (about 17 x 12 px on a 390 screen), 2 px gaps
      const bx = g.P ? c0 + 1 : g.gx + 152, bw = g.P ? g.colW - 4 : g.W - bx - 2, by = g.P ? y + 68 : y + 6, bh = g.P ? 27 : 24, gp = g.P ? 2 : 3;
      const cw = (bw - gp * (TOP - 1)) / TOP, fillC = ok ? 'var(--sim-good)' : 'var(--sim-bad)';
      for (let c = 0; c < TOP; c++) {
        const cx = bx + c * (cw + gp), part = cl01(val - c);
        s += `<rect x="${f1(cx)}" y="${f1(by)}" width="${f1(cw)}" height="${bh}" rx="5" style="fill:${c >= GOAL - 1 ? 'color-mix(in oklab, var(--sim-good) 16%, var(--sim-bg-surface))' : 'var(--sim-bg-surface)'};stroke:var(--sim-stroke);stroke-width:2"/>`;
        if (part > 0) s += `<rect x="${f1(cx)}" y="${f1(by)}" width="${f1(cw * part)}" height="${bh}" rx="5" style="fill:${fillC};stroke:${shade(fillC, 62)};stroke-width:2"/>`
          + (part > 0.6 ? `<path d="M${f1(cx + 4)} ${f1(by + 4)}H${f1(cx + cw * part - 4)}" style="fill:none;stroke:${glossOf(fillC, 50)};stroke-width:2.4;stroke-linecap:round"/>` : '');
      }
      const gxm = bx + (GOAL - 1) * (cw + gp) - gp / 2;
      s += `<path d="M${f1(gxm)} ${f1(by - 4)}v${bh + 8}" style="fill:none;stroke:var(--sim-label);stroke-width:3.5;stroke-linecap:round"/>`;
      if (!g.P && low) s += `<text x="${f1(g.gx + 42)}" y="${f1(y + 47)}" style="font-size:19px;font-weight:700;fill:var(--sim-bad)">${esc(reason(k, this._on))}</text>`;
      s += '</g>';
    });
    return s;
  }

  _svg(u = 1) {
    const g = this._geo(), K = this._amounts(u), A = this._anim;
    let v = this._vals();
    if (A && u < 1) { const a = this._vals(A.before), e = ease(u); v = Object.fromEntries(METERS.map(([k]) => [k, a[k] + (v[k] - a[k]) * e])); }
    const vv = this._vals(), lab = METERS.map(([k, n]) => `${n} ${vv[k]} of ${TOP}`).join(', ');
    return `<svg viewBox="0 0 ${g.W} ${g.H}" role="img" aria-label="The hillside. ${lab}. Green from ${GOAL}."><defs><clipPath id="sb-pc"><rect x="0" y="0" width="${g.pw}" height="${g.ph}" rx="14"/></clipPath></defs>`
      + `<g clip-path="url(#sb-pc)">${this._pic(g.pw, g.ph, K)}</g><rect x="0" y="0" width="${g.pw}" height="${g.ph}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`
      + this._gauges(g, v) + '</svg>';
  }

  _draw() {
    const fig = this.root?.querySelector?.('#sb-fig');
    if (!fig) return;
    fig.innerHTML = this._svg(this._anim ? this._u ?? 0 : 1);
    const n = Object.values(this._on).filter(Boolean).length;
    const act = (a) => `<button type="button" class="tap btn" data-do="${a.id}" aria-pressed="${!!this._on[a.id]}" aria-label="${esc(a.name)}">${icon(a.id)}<span class="lf">${esc(a.name)}</span><span class="ls">${esc(a.short)}</span></button>`;
    this.root.querySelector('#sb-btns').innerHTML = ACT.map(act).join('') + (this._done ? ''
      : `<button type="button" class="tap btn go" data-do="check">${icon('check')}<span class="lf">Check plan</span><span class="ls">Check plan</span></button>`
      + `<button type="button" class="tap btn" data-do="again">${icon('again')}<span class="lf">Start again</span><span class="ls">Start again</span></button>`);
    const msg = this.root.querySelector('#sb-msg');
    msg.textContent = this._msg || `Get all five meters into the green. Made-up scores. ${n} of ${MAXPICK} chosen.`;
    msg.dataset.tone = this._msg ? (this._good ? 'good' : 'bad') : '';
    const why = this.root.querySelector('#sb-why');
    why.innerHTML = this._low.map((k) => { const nm = METERS.find((m) => m[0] === k)[1]; return `<li>${nm}: ${esc(reason(k, this._on))}.</li>`; }).join('');
    this.relayout?.();
  }

  // ------------------------------------------------------------------ the toggled action moves (rAF time only)
  _stop() { if (this._af) cancelAnimationFrame(this._af); this._af = 0; this._anim = null; this._u = 1; }
  _startAnim(id, before) {
    if (this._af) cancelAnimationFrame(this._af);
    const A = { id, before }; this._anim = A; this._u = 0;
    let t0 = null;
    const frame = (ts) => {
      const fig = this.root?.querySelector?.('#sb-fig');
      if (!fig || this._anim !== A) { this._af = 0; return; }
      if (t0 == null) t0 = ts;
      this._u = Math.min(1, (ts - t0) / (ANIM_S * 1000));
      fig.innerHTML = this._svg(this._u);
      if (this._u < 1) this._af = requestAnimationFrame(frame);
      else { this._af = 0; this._anim = null; this._u = 1; fig.innerHTML = this._svg(1); }
    };
    this._af = requestAnimationFrame(frame);
  }

  checkObjective() { return this._done ? { ok: true } : null; }
}
