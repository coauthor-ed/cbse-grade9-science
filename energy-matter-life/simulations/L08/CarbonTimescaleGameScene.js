// CarbonTimescaleGameScene - blk-l08-s09. Tap a card, tap a cycle: does this carbon go round in the fast cycle
// or the slow cycle? The burnt-coal card is the turn: coal is slow, but its CO2 in the air is fast again.
// Each tap is judged at once: right = the card stays in its cycle; wrong = the card shakes, one line says why,
// and the learner tries again (no dead end). All six sorted = the win (finishGame).
// Control names: .card[data-id], .bin[data-bin]. Kit GameBoard + mountGame; pictures from the cast.
import { GameBoard, mountGame, finishGame, onTap } from 'simulations/base/kit/GameFrame.js';
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { pill, flame, COL } from '../shared/EmlFlow.js';

const HINTS = {
  breath: 'CO2 you breathe out is back in a plant within days to years.',
  leaf: 'A growing leaf takes in CO2 and gives some back by respiration.',
  rot: 'Decomposition returns this carbon to the air quickly.',
  coal: 'Coal took millions of years to form underground.',
  oil: 'Oil formed from buried remains over millions of years.',
  smoke: 'Once coal is burnt, its carbon is CO2 in the air, and it joins the fast cycle.',
};
const card = (id, text, answer) => ({ id, text, aria: text, answer });
const CARDS = [
  card('coal', 'Coal deep underground', 'slow'),
  card('breath', 'CO2 you breathe out', 'fast'),
  card('rot', 'A fallen leaf rotting', 'fast'),
  card('oil', 'Oil under the ground', 'slow'),
  card('leaf', 'A growing leaf', 'fast'),
  card('smoke', 'CO2 from burnt coal', 'fast'),
];
const BINS = [
  { id: 'fast', name: 'Fast cycle', time: 'days to years' },
  { id: 'slow', name: 'Slow cycle', time: 'millions of years' },
];
const co2 = (t) => t.replace('CO2', 'CO<sub>2</sub>');

// ---- scene-local art (no cast leaf part) ----
const r1 = (v) => Math.round(v * 10) / 10;
/** One leaf from its base (x, y), len long, pointing at deg: lit upper half, shaded lower half, midrib, veins, rim. */
function leaf(x, y, len, deg, col) {
  const L = len, w = len * 0.34;
  let veins = '';
  for (const u of [0.28, 0.48, 0.68]) veins += `M${r1(L * u)} 0l${r1(L * 0.14)} ${r1(-w * 0.62)}M${r1(L * u)} 0l${r1(L * 0.14)} ${r1(w * 0.62)}`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${deg})">`
    + `<path d="M0 0Q${r1(L * 0.45)} ${r1(-w * 1.25)} ${L} 0Q${r1(L * 0.45)} ${r1(w * 1.25)} 0 0Z" style="fill:${col};stroke:${shade(col, 52)};stroke-width:2.4;stroke-linejoin:round"/>`
    + `<path d="M0 0Q${r1(L * 0.45)} ${r1(w * 1.25)} ${L} 0Q${r1(L * 0.5)} ${r1(w * 0.3)} 0 0Z" style="fill:${shade(col, 76)}"/>`
    + `<path d="M${r1(L * 0.12)} ${r1(-w * 0.28)}Q${r1(L * 0.4)} ${r1(-w * 0.86)} ${r1(L * 0.7)} ${r1(-w * 0.5)}" style="fill:none;stroke:${glossOf(col, 55)};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`
    + `<path d="M0 0L${r1(L * 0.96)} 0${veins}" style="fill:none;stroke:${shade(col, 58)};stroke-width:1.6;stroke-linecap:round"/></g>`;
}
/** Breath: three soft puffs drifting to the right, each with a lit top and a shaded belly. */
function puffs(x, y) {
  const c = COL.cloud;
  let q = '';
  [[0, 0, 15], [24, -6, 19], [52, -2, 15]].forEach(([dx, dy, r], i) => {
    const cx = x + dx, cy = y + dy, op = 0.95 - i * 0.12;
    q += `<g style="opacity:${op}"><circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${c};stroke:${shade(c, 62)};stroke-width:2.2"/>`
      + `<path d="M${cx - r * 0.8} ${cy + r * 0.3}A${r} ${r} 0 0 0 ${cx + r * 0.8} ${cy + r * 0.3}Q${cx} ${cy + r * 0.55} ${cx - r * 0.8} ${cy + r * 0.3}Z" style="fill:${shade(c, 84)}"/>`
      + `<ellipse cx="${cx - r * 0.35}" cy="${cy - r * 0.4}" rx="${r * 0.38}" ry="${r * 0.22}" style="fill:${glossOf(c, 40)}"/></g>`;
  });
  return q;
}
/** A clock face (lit rim, ticks, two hands). */
function clock(x, y, r) {
  const face = 'var(--sim-bg-surface)', rim = 'var(--sim-accent)';
  let ticks = '';
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, l = k % 3 ? 0.12 : 0.22; ticks += `M${r1(x + Math.cos(a) * r * 0.82)} ${r1(y + Math.sin(a) * r * 0.82)}L${r1(x + Math.cos(a) * r * (0.82 - l))} ${r1(y + Math.sin(a) * r * (0.82 - l))}`; }
  return `<circle cx="${x}" cy="${y + 3}" r="${r}" style="fill:${shade(rim, 60)}"/><circle cx="${x}" cy="${y}" r="${r}" style="fill:${face};stroke:${rim};stroke-width:4"/>`
    + `<path d="${ticks}" style="stroke:var(--sim-label-muted);stroke-width:2;stroke-linecap:round"/>`
    + `<path class="hand" d="M${x} ${y}L${x} ${r1(y - r * 0.62)}" style="stroke:var(--sim-label);stroke-width:3.4;stroke-linecap:round"/>`
    + `<path d="M${x} ${y}L${r1(x + r * 0.45)} ${r1(y + r * 0.2)}" style="stroke:var(--sim-label);stroke-width:3.4;stroke-linecap:round"/>`
    + `<circle cx="${x}" cy="${y}" r="3" style="fill:var(--sim-label)"/>`;
}

/** Card art in a 160 x 100 box; sfx keeps the cast's gradient ids unique per copy. */
function art(id, sfx) {
  const leafCol = Cast.LAND.leaf, brown = 'color-mix(in oklab, var(--sim-strata-3) 70%, var(--sim-gold))';
  switch (id) {
    case 'coal': return Cast.soilBox(4, 12, 152, 86, { id: `ctgA${sfx}`, roots: false }) + Cast.coal(80, 62, 1.3);
    case 'oil': return Cast.soilBox(4, 12, 152, 86, { id: `ctgB${sfx}`, roots: false }) + Cast.oilDrop(80, 58, 1.22);
    case 'breath': return `<g transform="translate(-6 -8) scale(1.3)">${puffs(22, 58)}</g>` + `<g class="pl">${pill('CO2', 116, 34, { narr: 'co2', size: 30 })}</g>`;
    case 'rot': return Cast.soilBox(6, 80, 148, 18, { id: `ctgC${sfx}`, roots: false })
      + Cast.leafLitter(8, 82, 70) + leaf(12, 72, 84, -14, brown) + Cast.mushrooms(122, 82, 1.1);
    case 'leaf': return Cast.soilBox(6, 84, 148, 14, { id: `ctgD${sfx}`, roots: false })
      + `<path d="M80 86Q76 60 82 24" style="fill:none;stroke:${shade(leafCol, 50)};stroke-width:6;stroke-linecap:round"/><path d="M80 86Q76 60 82 24" style="fill:none;stroke:${leafCol};stroke-width:3;stroke-linecap:round"/>`
      + leaf(79, 70, 62, -158, leafCol) + leaf(80, 52, 68, -20, leafCol) + leaf(82, 26, 34, -70, glossOf(leafCol, 30));
    case 'smoke': return Cast.coal(66, 80, 0.95) + flame(66, 74, 0.95, { logs: false }) + `<g class="pl">${pill('CO2', 124, 26, { narr: 'co2', size: 28 })}</g>`;
    default: return '';
  }
}
/** Zone header art in a 220 x 120 box. */
function zoneArt(id) {
  if (id === 'fast') {
    const ring = 'var(--sim-accent)';
    const head = (x, y, deg) => `<path d="M-9 -8L6 0L-9 8Z" transform="translate(${x} ${y}) rotate(${deg})" style="fill:${ring};stroke:${shade(ring, 55)};stroke-width:2;stroke-linejoin:round"/>`;
    return Cast.soilBox(0, 100, 220, 20, { id: 'ctgZf', roots: false }) + Cast.tree(104, 102, 84, { seed: 3 })
      + `<g class="ring"><path d="M40 70A66 44 0 0 1 162 40" style="fill:none;stroke:${ring};stroke-width:5;stroke-linecap:round"/>`
      + `<path d="M168 70A66 44 0 0 1 46 100" style="fill:none;stroke:${ring};stroke-width:5;stroke-linecap:round"/></g>`
      + head(164, 42, 62) + head(44, 99, 200) + clock(196, 26, 18);
  }
  return Cast.section({ x: 0, y: 26, w: 220, h: 94, id: 'ctgZs', sea: false, mountain: 0, lake: false, trees: 1, fossil: true }).svg;
}
const svg = (vb, body, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

const CSS = `
.ctg { background: var(--sim-bg-deep); border-radius: 14px; }
.ctg .gm-head h2 { font-size: 26px; }
.ctg sub { font-size: 0.8em; line-height: 0; }
.ctg .kicker { font-size: 18px; }
.ctg .why { font-size: 18px; line-height: 1.3; margin: 0; min-height: 44px; color: var(--sim-label-muted); }
.ctg .why[data-tone="bad"] { color: var(--sim-label); }
.ctg .why[data-tone="bad"] b { color: var(--sim-bad); }
.ctg .why[data-tone="good"] b { color: var(--sim-good); }
.ctg .board { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 12px; }
.ctg .tray { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
.ctg .card.btn { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px;
                 padding: 4px 6px 5px; text-align: center; min-height: 0; overflow: hidden; border-radius: var(--sim-radius-lg); }
.ctg .card svg { width: 100%; flex: 1 1 0; min-height: 0; height: auto; display: block; }
.ctg .card .pp { display: none; }
.ctg .ct { flex: none; font-size: 18px; font-weight: 800; line-height: 1.15; }
.ctg .card[aria-pressed="true"] { outline: 3px solid var(--sim-accent); outline-offset: 1px;
                                  background: color-mix(in oklab, var(--sim-accent) 16%, var(--sim-bg-surface)); }
.ctg .card[data-placed="1"] { opacity: 0.5; box-shadow: none; border-style: dashed; cursor: default; }
.ctg .card .ok { display: none; position: absolute; top: 6px; right: 8px; font: 800 14px var(--sim-font-display, var(--sim-font));
                 color: var(--sim-bg-deep); background: var(--sim-good); border-radius: 999px; padding: 1px 8px; }
.ctg .card[data-placed="1"] .ok { display: block; }
.ctg .card.shake { animation: ctg-shake 420ms ease; border-color: var(--sim-bad); }
@keyframes ctg-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); }
                       60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
.ctg .bins { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.ctg .bin.btn { display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 8px 10px 10px; border-radius: var(--sim-radius-lg);
                border: var(--sim-border-width, 2px) dashed var(--sim-stroke); }
.ctg .bin[data-bin="fast"] { background: color-mix(in oklab, var(--sim-chloro, var(--sim-good)) 12%, var(--sim-bg-surface)); }
.ctg .bin[data-bin="slow"] { background: color-mix(in oklab, var(--sim-strata-3, var(--sim-stroke)) 16%, var(--sim-bg-surface)); }
.ctg .bin[data-armed="1"] { border-color: var(--sim-accent); border-style: solid; }
.ctg .bin.bad { animation: ctg-shake 420ms ease; border-color: var(--sim-bad); border-style: solid; }
.ctg .bin .zart { width: 100%; height: 98px; display: block; border-radius: var(--sim-radius-md); }
.ctg .bin .nm { font: 700 21px/1.15 var(--sim-font-display, var(--sim-font)); text-align: center; }
.ctg .bin .tm { font-size: 18px; font-weight: 700; color: var(--sim-label-muted); text-align: center; line-height: 1.2; }
.ctg .got { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; min-height: 32px; }
.ctg .got svg { width: 50px; height: 32px; background: var(--sim-bg-deep); border-radius: 8px; border: 1.5px solid var(--sim-stroke); }
/* The CO2 pills read on a card at 1280; on a phone card and in the small icons they would be under 12 px: the words say CO2. */
.ctg .got .pl, .sim-dom-root--portrait .ctg .card .pl { display: none; }
.ctg .ring path { stroke-dasharray: 26 12; animation: ctg-flow 2.4s linear infinite; }
.ctg .hand { transform-box: view-box; transform-origin: 196px 26px; animation: ctg-turn 3s linear infinite; }
@keyframes ctg-flow { to { stroke-dashoffset: -38; } }
@keyframes ctg-turn { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ctg .ring path, .ctg .hand, .ctg .shake, .ctg .bin.bad { animation: none; } }

.sim-dom-root--portrait .ctg { padding: 4px 4px 6px; gap: 6px; }
.sim-dom-root--portrait .ctg .gm-head h2 { font-size: 21px; }
.sim-dom-root--portrait .ctg .why { font-size: 14px; min-height: 36px; margin-right: 40px; }
.sim-dom-root--portrait .ctg .board { display: flex; flex-direction: column-reverse; gap: 8px; }
.sim-dom-root--portrait .ctg .bins { gap: 6px; }
.sim-dom-root--portrait .ctg .bin.btn { padding: 4px 5px 5px; gap: 1px; }
.sim-dom-root--portrait .ctg .bin .zart { height: 62px; }
.sim-dom-root--portrait .ctg .bin .nm { font-size: 16px; }
.sim-dom-root--portrait .ctg .bin .tm { font-size: 14px; }
.sim-dom-root--portrait .ctg .got { min-height: 22px; gap: 3px; }
.sim-dom-root--portrait .ctg .got svg { width: 32px; height: 20px; border-radius: 5px; }
.sim-dom-root--portrait .ctg .tray { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: none; gap: 6px; }
.sim-dom-root--portrait .ctg .card.btn { flex-direction: row; gap: 4px; padding: 3px 6px 3px 3px; min-height: 50px; text-align: left; }
.sim-dom-root--portrait .ctg .card svg { width: 50px; height: 42px; flex: none; }
.sim-dom-root--portrait .ctg .card.btn { overflow: visible; }
.sim-dom-root--portrait .ctg .ct { flex: 0 1 auto; font-size: 15px; line-height: 1.12; }
.sim-dom-root--portrait .ctg sub { font-size: 14px; }
/* phone: the CO2 pill would be under 26 design px on a 50 px picture, so the word sits on the picture's free corner */
.sim-dom-root--portrait .ctg .card .pp { display: block; position: absolute; top: 1px; left: 8px; font: 800 14px/1.25 var(--sim-font-display, var(--sim-font));
                 color: var(--sim-label); background: color-mix(in oklab, var(--sim-co2) 30%, var(--sim-bg-surface));
                 border: 2px solid var(--sim-co2); border-radius: 999px; padding: 0 5px; pointer-events: none; }
.sim-dom-root--portrait .ctg .card .pp sub { font-size: 14px; }
.sim-dom-root--portrait .ctg .card[data-placed="1"] .pp { display: none; }
.sim-dom-root--portrait .ctg .card .ok { top: 2px; right: auto; left: 3px; font-size: 14px; padding: 0 5px; }
`;

export class CarbonTimescaleGameScene extends GameBoard {
  static OBJECTIVE = { prompt: { en: 'Put each store of carbon in its cycle.' } };
  static ARIA_LABEL = 'Sort six stores of carbon into the fast cycle or the slow cycle.';
  static CARDS = CARDS;
  static BINS = BINS;
  static LINE = 'Tap a card first.';

  constructor(container, config) {
    super(container, config);
    this.placements = {};
    this._active = null;
    this._moved = false;
    this._timers = [];
  }

  async setup() {
    await super.setup();
    mountGame(this, {
      check: false,
      css: Cast.CAST_CSS + CSS,
      html: `
        <div class="gm ctg">
          <div class="gm-head">
            <p class="kicker">Fast or slow?</p>
            <h2>Which cycle is this carbon in now?</h2>
            <p class="why" aria-live="polite">Tap a card, then tap a cycle.</p>
          </div>
          <div class="board">
            <div class="tray">
              ${CARDS.map((c) => `<div class="card tap btn" data-id="${c.id}" role="button" tabindex="0" aria-pressed="false" aria-label="${c.aria}">
                ${svg('4 6 152 94', art(c.id, c.id))}${/CO2/.test(c.text) ? '<span class="pp" aria-hidden="true">CO<sub>2</sub></span>' : ''}<span class="ct">${co2(c.text)}</span><span class="ok" aria-hidden="true">in</span></div>`).join('')}
            </div>
            <div class="bins">
              ${BINS.map((b) => `<div class="bin tap btn" data-bin="${b.id}" role="button" tabindex="0" aria-label="${b.name}: ${b.time}">
                ${svg('0 0 220 120', zoneArt(b.id), 'zart')}<span class="nm">${b.name}</span><span class="tm">${b.time}</span><div class="got"></div></div>`).join('')}
            </div>
          </div>
        </div>`,
    });
    this.root.querySelectorAll('.card').forEach((el) => onTap(el, () => this._tapCard(el.dataset.id)));
    this.root.querySelectorAll('.bin').forEach((el) => onTap(el, () => this._tapBin(el.dataset.bin)));
    this._render();
    this.quill?.speak(CarbonTimescaleGameScene.LINE, 5200);
  }

  _say(html, tone = '') {
    const el = this.root?.querySelector('.why');
    if (!el) return;
    el.innerHTML = html;
    el.dataset.tone = tone;
  }

  _flash(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;            // restart the animation on a second wrong tap
    el.classList.add(cls);
    this._timers.push(setTimeout(() => el.classList.remove(cls), 450));
  }

  _tapCard(id) {
    if (this.placements[id]) return;             // a sorted card stays sorted
    this._active = this._active === id ? null : id;
    this._moved = true;
    if (this._active) this._say(`Now tap the cycle for <b>${co2(CARDS.find((c) => c.id === id).text)}</b>.`);
    this._render();
  }

  _tapBin(bin) {
    if (this._active === null) { this._say('Tap a card first.'); return; }
    const c = CARDS.find((k) => k.id === this._active);
    this._active = null;
    if (c.answer === bin) {
      this.placements[c.id] = bin;
      const left = CARDS.length - Object.keys(this.placements).length;
      if (left === 0) {
        this._say('<b>All six sorted.</b> Burnt coal is the turn: its CO<sub>2</sub> is back in the fast cycle.', 'good');
        this.quill?.perform('hop');
        this._render();
        finishGame(this);
        return;
      }
      this._say(`<b>Right.</b> ${co2(HINTS[c.id])}`, 'good');
      this.quill?.setExpression('happy');
    } else {
      this._say(`<b>Not that one.</b> ${co2(this.wrongHint(c))} Try again.`, 'bad');
      this._flash(this.root.querySelector(`.card[data-id="${c.id}"]`), 'shake');
      this._flash(this.root.querySelector(`.bin[data-bin="${bin}"]`), 'bad');
      this.quill?.setExpression('surprised');
    }
    this._render();
  }

  _render() {
    if (!this.root?.querySelector('.bin')) return;
    this.root.querySelectorAll('.card').forEach((el) => {
      const id = el.dataset.id;
      el.dataset.placed = this.placements[id] ? '1' : '0';
      el.setAttribute('aria-pressed', id === this._active ? 'true' : 'false');
      if (this.placements[id]) el.setAttribute('aria-label', `${CARDS.find((c) => c.id === id).aria}: in the ${this.placements[id]} cycle`);
    });
    for (const b of BINS) {
      const el = this.root.querySelector(`.bin[data-bin="${b.id}"]`);
      const held = CARDS.filter((c) => this.placements[c.id] === b.id);
      el.querySelector('.got').innerHTML = held.map((c) => svg('0 0 160 100', art(c.id, `${c.id}g`))).join('');
      el.dataset.armed = this._active !== null ? '1' : '0';
      el.setAttribute('aria-label', `${b.name}: ${b.time}, ${held.length} sorted`);
    }
  }

  wrongHint(c) { return HINTS[c.id]; }

  checkObjective() {
    if (!this._moved) return null;
    if (Object.keys(this.placements).length < CARDS.length) return null;
    const wrong = CARDS.filter((c) => this.placements[c.id] !== c.answer);
    if (wrong.length === 0) return { ok: true };
    return { ok: false, hint: this.wrongHint(wrong[0]) };
  }

  resetChallenge() {
    super.resetChallenge?.();
    this.placements = {};
    this._active = null;
    this._moved = false;
    this._say('Tap a card, then tap a cycle.');
    this._render();
  }

  destroy() {
    this._timers.forEach(clearTimeout);
    this._timers = [];
    super.destroy();
  }
}
