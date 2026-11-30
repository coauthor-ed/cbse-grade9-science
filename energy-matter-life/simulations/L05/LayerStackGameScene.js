// LayerStackGameScene - blk-l05-s10. The book's Fig 13.7 column (EmlFlow layerColumn: ground, sky gradient to
// dark space, dashed 12 km and 50 km lines, aircraft, cloud, Everest, ozone band) stands on the board with five
// empty name plates beside it, each joined to its layer by a short leader. Round 1: a card names one layer at a
// time (shuffled); tap the plate where it goes. Round 2: a card shows a thing (ozone layer, aircraft, meteor,
// cloud, Everest); tap its layer and it springs into place on the column. A wrong tap gives the reason and the
// same turn again, so the learner can always win (no dead end). The cast's upper band is split at its middle into
// mesosphere and thermosphere and the band above 100 km is the exosphere, as in LayerNamesDecodeScene.
// NOT to scale (the cast column says so in its own manual); no numbers between the lines.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import { glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, cloud, layerColumn } from '../shared/EmlFlow.js';

const NAMES = ['Troposphere', 'Stratosphere', 'Mesosphere', 'Thermosphere', 'Exosphere'];
const TONE = [1, 5, 3, 6, 7].map((n) => `var(--sim-series-${n})`);
const WHY = [
  'Tropo is the lowest layer, on the ground.',
  'Strato is the second layer, above the troposphere.',
  'Meso means middle: the third of the five.',
  'Thermo is the fourth, just below the outermost.',
  'Exo means outside: the outermost layer.',
];
const ORDER = [2, 0, 4, 1, 3];
const THINGS = [
  { k: 'ozone', t: 'The ozone layer', at: 1, why: 'The ozone layer is in the stratosphere.' },
  { k: 'aircraft', t: 'An aircraft', at: 0, why: 'Aircraft fly below about 12 km.' },
  { k: 'meteor', t: 'A meteor', at: 2, why: 'Meteors burn up in the mesosphere.' },
  { k: 'cloud', t: 'A cloud', at: 0, why: 'Clouds and weather stay in the lowest layer.' },
  { k: 'everest', t: 'Mount Everest', at: 0, why: 'Everest is about 9 km high, below 12 km.' },
];
// Figure sizes in CSS px (the frame renders at scale 1): svg width, height, column x and width, plate gap,
// km label size. Both keep the km labels outside the column on the left; the leaders use the gap on the right.
const FIG = { l: { W: 364, H: 298, x: 64, w: 242, gap: 8, km: 17 }, p: { W: 180, H: 236, x: 50, w: 106, gap: 3, km: 14 } };
// Mount Everest's own shape (width : height of the cast peak), so it is never stretched into a spike.
const EV_ASPECT = 1.75;

const CSS = Cast.CAST_CSS + `
.gm.ls { background: var(--sim-bg-deep); border-radius: 14px; }
.ls .kicker { display: none; }
.ls h2 .hp { display: none; }
.ls h2 b { color: var(--sim-accent); }
.ls .msg { min-height: 21px; margin: 0; font-size: 16px; font-weight: 700; line-height: 1.3; color: var(--sim-label-muted); }
.ls .msg[data-tone="bad"] { color: var(--sim-bad); }
.ls .msg[data-tone="good"] { color: var(--sim-good); }
.ls .board { display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
.ls .fig { display: flex; align-items: stretch; justify-content: center; }
.ls .fig svg { display: block; overflow: visible; }
.ls .fig-p { display: none; }
.ls .plates { display: flex; flex-direction: column; justify-content: space-between; }
.ls .plate { display: flex; align-items: center; justify-content: flex-start; gap: 8px; padding: 0 10px; text-align: left;
  font-size: 17px; font-weight: 800; color: var(--sim-label); border-style: dashed; box-shadow: none; min-height: 44px; }
.ls .plate[data-on="1"] { border-style: solid; border-left: 7px solid var(--c);
  background: color-mix(in oklab, var(--c) 26%, var(--sim-bg-surface));
  box-shadow: 0 var(--sim-lift) 0 color-mix(in oklab, var(--c) 45%, var(--sim-stroke)); }
.ls .plate .q { color: var(--sim-label-muted); font-weight: 700; }
.ls .plate[data-bad="1"] { border-color: var(--sim-bad); animation: ls-shake 0.4s ease; }
.ls .plate[data-just="1"] { animation: ls-pop 0.5s cubic-bezier(.3,1.6,.5,1); }
.ls .card { margin: 0; padding: 5px 14px 5px 5px; height: 88px; max-width: 470px; display: flex; flex-direction: row; align-items: center; gap: 14px;
  background: var(--sim-bg-surface); border: var(--sim-border); border-radius: var(--sim-radius-lg); }
.ls .card .txt { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding-left: 8px; }
.ls .card .big { font-family: var(--sim-font-display); font-size: 30px; font-weight: 700; color: var(--sim-accent); line-height: 1.1; }
.ls .card .how { font-size: 16px; color: var(--sim-label-muted); margin: 0; }
.ls .card svg { display: block; width: 132px; height: 77px; flex: none; }
.ls h2 .hp svg { display: inline-block; vertical-align: middle; width: 66px; height: 39px; margin: -6px 8px -4px 0; }
.ls .ls-air .ec-land { filter: none; }
html[data-theme="dark"] .ls .ls-air .ec-land { filter: brightness(1.35) saturate(1.1); }
:host-context([data-theme="dark"]) .ls .ls-air .ec-land { filter: brightness(1.35) saturate(1.1); }
.ls .card[data-new="1"] { animation: ls-pop 0.5s cubic-bezier(.3,1.6,.5,1); }
.ls .dots { display: flex; gap: 8px; }
.ls .dots i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--sim-stroke); }
.ls .dots i[data-on="1"] { background: var(--sim-good); border-color: var(--sim-good); }
.ls .pop { transform-box: fill-box; transform-origin: center; animation: ls-pop 0.6s cubic-bezier(.3,1.6,.5,1); }
.ls .glow { animation: ls-glow 1.4s ease forwards; }
@keyframes ls-pop { 0% { transform: scale(0.3); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes ls-glow { 0% { opacity: 0; } 30% { opacity: 1; } 100% { opacity: 0.55; } }
@keyframes ls-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
@media (prefers-reduced-motion: reduce) { .ls .pop, .ls .glow, .ls .plate, .ls .card { animation: none !important; } }
.sim-dom-root--portrait .gm.ls { gap: 6px; padding-left: 10px; padding-right: 10px; }
.sim-dom-root--portrait .ls h2 { font-size: 21px; }
.sim-dom-root--portrait .ls h2 .hl { display: none; }
.sim-dom-root--portrait .ls h2 .hp { display: inline; }
.sim-dom-root--portrait .ls .msg { min-height: 37px; font-size: 14px; padding-right: 52px; }
.sim-dom-root--portrait .ls h2 { padding-right: 52px; }
.sim-dom-root--portrait .ls .fig-l, .sim-dom-root--portrait .ls .card { display: none; }
.sim-dom-root--portrait .ls .fig-p { display: flex; }
.sim-dom-root--portrait .ls .fig-p .plates { flex: 1 1 auto; min-width: 0; }
.sim-dom-root--portrait .ls .plate { font-size: 15px; padding: 0 6px; letter-spacing: -0.01em; }
.sim-dom-root--portrait .ls .plate[data-on="1"] { border-left-width: 5px; }
`;

/** A meteor: a glowing rock with a fading tail, head at (x, y), flying down to the right. Scene-local (no cast part). */
function meteor(x, y, len, id) {
  const ux = -0.86, uy = -0.5, r = Math.max(3, len * 0.1), tx = x + ux * len, ty = y + uy * len;
  const g = `${id}-mt`, hot = 'var(--sim-series-8)';
  return `<defs><linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}">`
    + `<stop offset="0" style="stop-color:${hot};stop-opacity:0"/><stop offset="0.7" style="stop-color:${hot};stop-opacity:0.75"/>`
    + `<stop offset="1" style="stop-color:${COL.sunLit};stop-opacity:1"/></linearGradient></defs>`
    + `<g data-narr="meteor"><path d="M${tx.toFixed(1)} ${ty.toFixed(1)}L${(x - uy * r).toFixed(1)} ${(y + ux * r).toFixed(1)}L${(x + uy * r).toFixed(1)} ${(y - ux * r).toFixed(1)}Z" style="fill:url(#${g})"/>`
    + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 2.1).toFixed(1)}" style="fill:${hot};opacity:0.35"/>`
    + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" style="fill:color-mix(in oklab, ${hot} 55%, var(--sim-strata-5));stroke:color-mix(in oklab, ${hot} 40%, var(--sim-label));stroke-width:1.5"/>`
    + `<circle cx="${(x - r * 0.3).toFixed(1)}" cy="${(y - r * 0.35).toFixed(1)}" r="${(r * 0.4).toFixed(1)}" style="fill:${glossOf(hot, 60)}"/></g>`;
}

/** An ozone band: pale violet with wavy lines across, x..x+w, y0..y1. */
function ozoneBand(x, y0, w, y1, id) {
  let s = `<defs><linearGradient id="${id}-oz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-series-5);stop-opacity:0"/>`
    + `<stop offset="0.3" style="stop-color:var(--sim-series-5);stop-opacity:0.6"/><stop offset="0.7" style="stop-color:var(--sim-series-5);stop-opacity:0.6"/>`
    + `<stop offset="1" style="stop-color:var(--sim-series-5);stop-opacity:0"/></linearGradient></defs>`
    + `<rect x="${x}" y="${y0.toFixed(1)}" width="${w}" height="${(y1 - y0).toFixed(1)}" style="fill:url(#${id}-oz)"/>`;
  for (let k = 0; k < 3; k++) {
    const yy = y0 + (y1 - y0) * (0.3 + k * 0.2);
    let d = `M${x} ${yy.toFixed(1)}`;
    for (let j = 1; j <= 8; j++) d += `Q${(x + (j - 0.5) * w / 8).toFixed(1)} ${(yy + (j % 2 ? -4 : 4)).toFixed(1)} ${(x + j * w / 8).toFixed(1)} ${yy.toFixed(1)}`;
    s += `<path d="${d}" style="fill:none;stroke:${glossOf('var(--sim-series-5)', 45)};stroke-width:2.5;opacity:0.7"/>`;
  }
  return s;
}

export class LayerStackGameScene extends GameBoard {
  // The slide's scene column is about 591 px at 1280: a 590 wide frame renders near scale 1 (the kit's 1100 frame
  // came out at about 0.54, so the column was a sixth of the width and the hint about 8 px).
  static WIDTH = 590;
  static HEIGHT = 486;
  static OBJECTIVE = { prompt: { en: 'Stack the five layers in order, then put each thing in its layer.' } };
  static ARIA_LABEL = 'The layers of the air as a column from the ground to space with five empty name plates. Round 1: tap where each layer name goes. Round 2: tap the layer each thing is in.';

  async setup() {
    await super.setup();
    this._reset();
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm ls"><div class="gm-head"><h2 id="ls-title"></h2><p class="msg" id="ls-msg" role="status"></p></div><div class="board" id="ls-board"></div></div>',
    });
    this.root.querySelector('#ls-board')?.addEventListener('click', (e) => this._tap(e));
    this._draw();
  }
  _reset() { this._a = 0; this._b = 0; this._msg = ''; this._tone = ''; this._just = -1; this._bad = -1; this._newCard = false; }
  resetChallenge() { super.resetChallenge(); this._reset(); this._draw?.(); }

  get _done() { return this._b >= THINGS.length; }

  _tap(e) {
    const b = e.target.closest?.('[data-slot]');
    if (!b || this._done) return;
    const l = Number(b.dataset.slot);
    this._just = -1; this._bad = -1; this._newCard = false;
    if (this._a < ORDER.length) {
      const want = ORDER[this._a];
      if (l === want) {
        this._a += 1; this._just = l; this._tone = 'good'; this._newCard = true;
        this._msg = this._a === ORDER.length ? 'All five in order. Now tap the layer each thing is in.' : WHY[want];
        this.quill?.perform?.('hop');
      } else if (l < this._a && ORDER.slice(0, this._a).includes(l)) {
        this._tone = 'bad'; this._msg = `Taken. ${WHY[want]}`; this._bad = l;
      } else { this._tone = 'bad'; this._msg = `Not there. ${WHY[want]}`; this._bad = l; }
    } else {
      const T = THINGS[this._b];
      if (l === T.at) {
        this._b += 1; this._just = l; this._tone = 'good'; this._msg = T.why; this._newCard = true;
        if (this._done) { this._msg = `${T.why} All five things are in place.`; this.quill?.setExpression?.('happy'); }
        else this.quill?.perform?.('hop');
      } else { this._tone = 'bad'; this._msg = `Not that layer. ${T.why}`; this._bad = l; }
    }
    this._draw();
    if (this._done) finishGame(this);
  }

  _named(l) { return this._a >= ORDER.length || ORDER.slice(0, this._a).includes(l); }

  /** The column with its plates for one layout (k 'l' landscape, 'p' portrait). */
  _figure(k) {
    const F = FIG[k], id = `ls${k}`, round2 = this._a >= ORDER.length;
    const placed = new Set(THINGS.slice(0, this._b).map((t) => t.k)), last = this._b > 0 ? THINGS[this._b - 1].k : '';
    // things: false always: the cast column draws its Everest at w * 0.38 wide and the full 8.8 km tall, a
    // stretched spike in a narrow column; this scene draws the things itself (round 1: all, as in Fig 13.7).
    const C = layerColumn({ x: F.x, y: 2, w: F.w, h: F.H - 4, id, labels: false, space: true, things: false, ozone: !round2 });
    const y0 = C.yAt(0), y12 = C.yAt(12), y50 = C.yAt(50), y100 = C.yAt(100), mid = (y50 + y100) / 2, top = 2;
    const band = [[y12, y0], [y50, y12], [mid, y50], [y100, mid], [top, y100]];
    const x = F.x, w = F.w;
    let s = C.svg;
    // the split inside the cast's upper band, drawn like its own boundaries
    s += `<path d="M${x} ${mid.toFixed(1)}H${x + w}" style="fill:none;stroke:var(--sim-ice);stroke-width:2.5;stroke-dasharray:9 7;opacity:0.6"/>`;
    // Everest at its own shape: as tall as 8.8 km allows, but never wider than 0.6 of the column; whole, at the right.
    let evW = (y0 - C.everest.y) * EV_ASPECT;
    if (evW > w * 0.6) evW = w * 0.6;
    const evH = evW / EV_ASPECT, evX = x + w - 6 - evW / 2;
    const cl = { x: x + w * 0.3, y: C.cloud.y }, cs = (w * 0.26) / 150;
    const things = {
      everest: () => Cast.everest(evX, y0 + 1, evW, evH, { id: `${id}-ev`, snow: 0.8 }),
      cloud: () => cloud(cl.x, cl.y, cs),
      aircraft: () => `<g class="ls-air">${Cast.aircraft(C.aircraft.x, C.aircraft.y, (w * 0.3) / 240, { id: `${id}-air` })}</g>`,
      ozone: () => ozoneBand(x, C.ozoneY0, w, C.ozoneY1, id),
      meteor: () => meteor(x + w * 0.62, (mid + y50) / 2 + 2, Math.min(w * 0.3, (y50 - mid) * 1.6), id),
    };
    if (!round2) s += `<g clip-path="url(#${id}-c)">${things.everest()}${things.cloud()}${things.aircraft()}</g>`;
    // round 2: the things the learner has placed, drawn where layerColumn puts them
    if (round2) {
      const pop = (key) => `<g class="${key === 'aircraft' ? '' : 'ec-land'}${key === last && this._just >= 0 ? ' pop' : ''}">${things[key]()}</g>`;
      const t = ['ozone', 'everest', 'cloud', 'aircraft', 'meteor'].filter((k) => placed.has(k)).map(pop).join('');
      s += `<g clip-path="url(#${id}-c)">${t}</g>`;
    }
    // named layers: an inner rim in the layer's colour; the one just placed glows
    for (let l = 0; l < 5; l++) {
      if (!this._named(l)) continue;
      const [a, b] = band[l], hh = Math.max(6, b - a - 6);
      s += `<rect x="${x + 3}" y="${(a + 3).toFixed(1)}" width="${w - 6}" height="${hh.toFixed(1)}" rx="8" class="${l === this._just ? 'glow' : ''}"`
        + ` style="fill:none;stroke:${TONE[l]};stroke-width:${l === this._just ? 5 : 2};opacity:${l === this._just ? 1 : 0.3}"/>`;
    }
    // leaders from each band's middle to its plate (plates are even, top plate = exosphere). Each runs flat out of
    // the column to its own elbow, then bends to its plate: the higher the band, the farther its elbow, so the
    // leaders of the thin upper bands fan apart instead of bunching at the column edge.
    const hp = (F.H - 4 * F.gap) / 5, x1 = x + w - 4, x2 = F.W, room = x2 - x1;
    for (let l = 0; l < 5; l++) {
      const i = 4 - l, py = hp / 2 + i * (hp + F.gap), by = (band[l][0] + band[l][1]) / 2, on = this._named(l);
      const col = on ? TONE[l] : 'var(--sim-label-muted)', ex = x1 + room * (0.12 + l * 0.13), bend = (x2 - ex) * 0.55;
      s += `<path d="M${x1} ${by.toFixed(1)}H${ex.toFixed(1)}C${(ex + bend).toFixed(1)} ${by.toFixed(1)} ${(x2 - bend).toFixed(1)} ${py.toFixed(1)} ${x2} ${py.toFixed(1)}"`
        + ` style="fill:none;stroke:${col};stroke-width:${on ? 3.5 : 2.5};stroke-linecap:round${on ? '' : ';stroke-dasharray:5 5'}"/>`
        + `<circle cx="${x1}" cy="${by.toFixed(1)}" r="${on ? 5 : 4}" style="fill:${col};stroke:var(--sim-bg-deep);stroke-width:1.5"/>`;
    }
    // km tags outside the column on the left, level with each dashed line (never on it)
    const km = (yy, t) => `<text x="${x - 6}" y="${(yy + F.km * 0.36).toFixed(1)}" text-anchor="end" style="font-size:${F.km}px;font-weight:700;fill:var(--sim-label-muted)">${t}</text>`;
    s += `<g data-narr="km">${km(y0, '0 km')}${km(y12, '12 km')}${km(y50, '50 km')}${km(y100, '100 km')}</g>`;
    const svg = `<svg viewBox="0 0 ${F.W} ${F.H}" width="${F.W}" height="${F.H}" aria-hidden="true" focusable="false">${s}</svg>`;
    const plates = [4, 3, 2, 1, 0].map((l) => {
      const on = this._named(l);
      return `<button type="button" class="tap btn plate" data-slot="${l}" style="--c:${TONE[l]};height:${hp.toFixed(1)}px"`
        + `${on ? ' data-on="1"' : ''}${l === this._just ? ' data-just="1"' : ''}${l === this._bad ? ' data-bad="1"' : ''}`
        + ` aria-label="${on ? NAMES[l] : `Empty plate, layer ${l + 1} from the ground`}">${on ? esc(NAMES[l]) : '<span class="q">?</span>'}</button>`;
    }).join('');
    return `<div class="fig fig-${k}">${svg}<div class="plates" style="height:${F.H}px;width:${k === 'l' ? '190px' : 'auto'}">${plates}</div></div>`;
  }

  /** The big card (landscape): the layer name in round 1, a picture of the thing in round 2. */
  _card() {
    const dots = (n, m) => `<div class="dots" aria-hidden="true">${Array.from({ length: m }, (_, i) => `<i${i < n ? ' data-on="1"' : ''}></i>`).join('')}</div>`;
    const nw = this._newCard ? ' data-new="1"' : '';
    if (this._a < ORDER.length) {
      return `<div class="card"${nw}><div class="txt"><p class="how">Where does this layer go? Tap its plate.</p><div class="big">${esc(NAMES[ORDER[this._a]])}</div>`
        + `${dots(this._a, 5)}</div></div>`;
    }
    if (this._done) return `<div class="card"><div class="txt"><div class="big">The air is built</div><p class="how">Five layers in order, five things in place.</p>${dots(5, 5)}</div></div>`;
    const T = THINGS[this._b];
    return `<div class="card"${nw}>${this._pic(T.k, 'lsc')}<div class="txt"><p class="how">Which layer is this in?</p><div class="big">${esc(T.t)}</div>${dots(this._b, THINGS.length)}</div></div>`;
  }

  /** The card picture of one thing (k), in a 240 x 140 frame; id keeps its defs apart from other copies. */
  _pic(k, id) {
    const W = 240, H = 140;
    const bg = k === 'meteor' || k === 'ozone'
      ? COL.night : COL.skyLow;
    let s = `<defs><clipPath id="${id}-cl"><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14"/></clipPath></defs>`
      + `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14" style="fill:${bg}"/><g clip-path="url(#${id}-cl)">`;
    if (k === 'aircraft') s += `<g class="ls-air">${Cast.aircraft(W / 2, H / 2, 0.75, { id: `${id}-air` })}</g>`;
    else if (k === 'cloud') s += cloud(W / 2, H - 22, 1.05);
    else if (k === 'everest') s += Cast.everest(W / 2, H + 2, 210, 118, { id: `${id}-ev`, snow: 0.8 });
    else if (k === 'ozone') s += ozoneBand(2, 30, W - 4, H - 30, id);
    else if (k === 'meteor') s += meteor(W * 0.68, H * 0.62, 150, id);
    s += `</g><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14" style="fill:none;stroke:${COL.rim};stroke-width:3"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s}</svg>`;
  }

  _draw() {
    const board = this.root?.querySelector?.('#ls-board');
    if (!board) return;
    const r2 = this._a >= ORDER.length;
    const item = r2 ? (this._done ? '' : esc(THINGS[this._b].t)) : esc(NAMES[ORDER[this._a]]);
    this.root.querySelector('#ls-title').innerHTML = this._done
      ? 'The air is built'
      // phone: the card is hidden, so round 2 puts the thing's picture in the title beside its name
      : `<span class="hl">${r2 ? 'Put each thing in its layer' : 'Build the air from the ground up'}</span>`
        + `<span class="hp">${r2 ? this._pic(THINGS[this._b].k, 'lst') : 'Place: '}<b>${item}</b></span>`;
    const msg = this.root.querySelector('#ls-msg');
    msg.textContent = this._msg || (r2 ? 'Tap the layer this thing is in.' : 'Tap the plate where this layer goes.');
    if (this._tone) msg.dataset.tone = this._tone; else delete msg.dataset.tone;
    board.innerHTML = this._card() + this._figure('l') + this._figure('p');
    this.relayout?.();
  }

  checkObjective() { return this._done ? { ok: true } : null; }
}
