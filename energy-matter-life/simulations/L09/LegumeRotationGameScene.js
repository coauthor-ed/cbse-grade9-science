// LegumeRotationGameScene - blk-l09-s08. Plan the seasons on one plot. Wheat takes nitrogen out of the soil, moong dug in
// adds it. Two rounds: a target of wheat harvests, and the soil must end no lower than it began. A wheat crop on soil
// with too little nitrogen fails. All numbers are made up and say so (once). Try again clears the round; a plan is
// always completable, so a learner can always win.
// The board: the seasons as field patches in a row (cast fieldTile), the soil tint follows the nitrogen after each
// season (paler when poor, richer when high), an 8-cell nitrogen bar under the row, picture buttons. Before a tap the
// next season is bare ploughed soil (pulsing outline) and later seasons are faint outlines of the empty plot; each
// patch's far corner carries a weather mark (rains = cloud, winter / summer = Sun).
// A placed crop grows in its patch (0.5 s, rAF time only); the rest frame comes from the plan alone.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sun, cloud } from '../shared/EmlFlow.js';

const ROUNDS = [
  { start: 4, seasons: 4, wheat: 2, say: 'Four seasons. Grow wheat twice.' },
  { start: 2, seasons: 6, wheat: 3, say: 'A poorer plot, six seasons. Grow wheat three times.' },
];
const TAKE = 2, GIVE = 2, MAX = 8, GROW_S = 0.5, FAIL_STAGE = 0.32;
const LEAF = Cast.LAND.leaf;
const CSS = `${Cast.CAST_CSS}
.gm.lg { background: var(--sim-bg-deep); border-radius: 14px; }
.lg .kicker { display: none; }
.lg .gm-head h2 { margin-right: 60px; }
.lg .lg-msg { min-height: 20px; font-size: 16px; font-weight: 700; }
.lg .lg-msg[data-tone="bad"] { color: var(--sim-bad); }
.lg .lg-msg[data-tone="good"] { color: var(--sim-good); }
.lg .board { display: grid; grid-template-columns: minmax(0, 1fr) 220px; gap: 14px; align-items: center; }
.lg .fig svg { display: block; width: 100%; height: auto; overflow: visible; }
.lg .btns { display: flex; flex-direction: column; gap: 10px; }
.lg .btns .btn { display: flex; align-items: center; gap: 10px; min-height: 60px; font-size: 19px; font-weight: 800; padding: 4px 12px; }
.lg .btns .btn svg { flex: 0 0 auto; width: 44px; height: 44px; overflow: visible; }
.lg .btns .btn.go { background: var(--sim-accent); color: var(--sim-bg-deep); border-color: color-mix(in oklab, var(--sim-accent) 70%, var(--sim-label)); justify-content: center; }
.lg .lg-patch { transition: opacity 0.3s ease; }
.lg .lg-next { animation: lg-pulse 1.4s ease-in-out infinite; }
@keyframes lg-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
.sim-dom-root--portrait .lg .gm-head h2 { font-size: 19px; line-height: 1.2; }
.sim-dom-root--portrait .lg .lg-msg { font-size: 14px; line-height: 1.3; min-height: 18px; }
.sim-dom-root--portrait .lg .board { grid-template-columns: minmax(0, 1fr); gap: 8px; }
.sim-dom-root--portrait .lg .btns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.sim-dom-root--portrait .lg .btns .btn { min-height: 52px; font-size: 15px; gap: 4px; padding: 2px 6px; justify-content: center; }
.sim-dom-root--portrait .lg .btns .btn svg { width: 30px; height: 30px; }
.sim-dom-root--portrait .lg .btns .btn.go { grid-column: 1 / -1; }
@media (prefers-reduced-motion: reduce) { .lg .lg-next { animation: none; } }
`;

// picture icons for the buttons (cast plants; a round arrow for Start again)
const ICON = {
  wheat: `<svg viewBox="0 0 60 60" aria-hidden="true">${Cast.wheat(22, 58, 52, { ripe: 1 })}${Cast.wheat(36, 58, 48, { ripe: 1 })}</svg>`,
  moong: `<svg viewBox="0 0 60 60" aria-hidden="true">${Cast.moong(30, 50, 40, {})}</svg>`,
  again: `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M46 30a16 16 0 1 1-5-11.6" style="fill:none;stroke:var(--sim-label);stroke-width:6;stroke-linecap:round"/><path d="M43 8l2 13-13 1z" style="fill:var(--sim-label);stroke:var(--sim-label);stroke-width:3;stroke-linejoin:round"/></svg>`,
};

// soil tint per nitrogen level n (0..8): poor soil washes pale and grey, rich soil goes deeper; no colour values
function soilFilters(pre) {
  let s = '';
  for (let n = 0; n <= MAX; n++) {
    const pale = n < 5 ? 0.46 * (1 - n / 5) : 0, slope = n < 5 ? 1 - pale : 1 - 0.05 * (n - 4), sat = 0.3 + 0.16 * n;
    s += `<filter id="${pre}${n}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="${sat.toFixed(2)}"/>`
      + `<feComponentTransfer><feFuncR type="linear" slope="${slope.toFixed(3)}" intercept="${pale.toFixed(3)}"/><feFuncG type="linear" slope="${slope.toFixed(3)}" intercept="${pale.toFixed(3)}"/><feFuncB type="linear" slope="${slope.toFixed(3)}" intercept="${(pale * 0.8).toFixed(3)}"/></feComponentTransfer></filter>`;
  }
  return s;
}

export class LegumeRotationGameScene extends GameBoard {
  static HEIGHT = 334;
  static OBJECTIVE = { prompt: { en: 'Plan the seasons so the wheat grows and the soil keeps its nitrogen.' } };
  static ARIA_LABEL = 'Plan the seasons on one plot. Wheat takes nitrogen from the soil. Moong dug into the soil adds nitrogen. Finish with the wheat harvests asked for and the soil no lower than it began.';

  async setup() {
    await super.setup();
    this._r = 0; this._reset();
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm lg"><div class="gm-head"><h2 id="lg-title"></h2><p class="sub lg-msg" id="lg-msg" role="status"></p></div><div class="board"><div class="fig" id="lg-fig"></div><div class="btns" id="lg-btns"></div></div></div>',
    });
    this.root.querySelector('#lg-btns')?.addEventListener('click', (e) => this._click(e));
    this._draw();
  }
  _reset() { this._stop(); this._plan = []; this._msg = ''; this._good = false; this._grow = null; }
  resetChallenge() { super.resetChallenge(); this._r = 0; this._done = false; this._reset(); this._draw?.(); }
  destroy() { this._stop(); super.destroy(); }

  /** Nitrogen after the first k seasons of the plan (all of it by default). */
  _soil(k = this._plan.length) {
    let s = ROUNDS[this._r].start;
    for (const p of this._plan.slice(0, k)) s = p.k === 'wheat' ? (p.bad ? s : s - TAKE) : Math.min(MAX, s + GIVE);
    return s;
  }

  _click(e) {
    const b = e.target.closest?.('[data-do]');
    if (!b || b.disabled) return;
    const R = ROUNDS[this._r], act = b.dataset.do;
    if (act === 'again') { this._reset(); this._draw(); return; }
    if (act === 'next') { this._r += 1; this._reset(); this._draw(); return; }
    if (this._plan.length >= R.seasons) return;
    const s = this._soil(), bad = act === 'wheat' && s < TAKE;
    this._plan.push({ k: act, bad });
    this._msg = bad ? 'Too little nitrogen in the soil: this wheat crop failed.' : ''; this._good = false;
    if (this._plan.length === R.seasons) this._finish();
    this._grow = { i: this._plan.length - 1 };
    this._draw();
    this._startGrow();
  }
  _finish() {
    const R = ROUNDS[this._r], good = this._plan.filter((p) => p.k === 'wheat' && !p.bad).length, end = this._soil();
    if (good >= R.wheat && end >= R.start) {
      this._good = true;
      if (this._r === ROUNDS.length - 1) { this._done = true; this._msg = 'Wheat every time, and the soil kept its nitrogen.'; this.quill?.setExpression?.('happy'); finishGame(this); } else this._msg = 'Good: the soil ended where it began.';
    } else if (good < R.wheat) this._msg = `Only ${good} good wheat crop${good === 1 ? '' : 's'}. Moong first would give the wheat more nitrogen.`;
    else this._msg = 'The wheat grew, but the soil ended lower than it began. Add more moong.';
  }

  // ------------------------------------------------------------------ geometry
  _geo() {
    const P = !!this.root?.closest?.('.sim-dom-root--portrait'), n = ROUNDS[this._r].seasons;
    const W = P ? 480 : 820, gap = P ? 8 : 14, ph = P ? (n > 4 ? 112 : 128) : 142, fs = P ? (n > 4 ? 20 : 23) : 21;
    const pw = (W - gap * (n - 1)) / n, ly = ph + fs + 6;
    const bar = P ? { lx: 0, ly: ly + fs + 14, x: 0, y: ly + fs + 24, w: W, h: 30 } : { lx: 0, ly: ly + 40, x: 340, y: ly + 20, w: W - 340, h: 30 };
    return { P, n, W, gap, ph, pw, fs, ly, bar, H: bar.y + bar.h + 6, X: (i) => i * (pw + gap) };
  }

  // the next season is ploughed bare soil; later seasons are faint outlines of the empty plot (the plan is still open)
  _patch(g, i, stage) {
    const p = this._plan[i], x = g.X(i);
    if (!p && i > this._plan.length) return `<g class="lg-patch">${Cast.fieldTile(x, 0, g.pw, g.ph, { crop: 'bare', ghost: true, id: `field-${i}` })}</g>`;
    const crop = !p ? 'bare' : p.k, st = !p ? 1 : stage ?? (p.bad ? FAIL_STAGE : 1);
    const soil = !p ? this._soil() : this._soil(i + 1);
    return `<g class="lg-patch" filter="url(#lgN${soil})">${Cast.fieldTile(x, 0, g.pw, g.ph, { crop, stage: st, id: `field-${i}` })}</g>`;
  }
  /** A small weather mark beside a season's label: rains (cloud), then winter and summer (Sun); the year repeats. */
  _season(i, x, y, r) {
    return i % 3 === 0 ? cloud(x, y + r * 0.55, r / 55, { narr: 'season' }) : sun(x, y, r * 0.8, { glow: false, narr: 'season' });
  }

  _draw() {
    const fig = this.root?.querySelector?.('#lg-fig');
    if (!fig) return;
    const R = ROUNDS[this._r], g = this._geo(), full = this._plan.length >= R.seasons, soil = this._soil();
    const prev = this._plan.length ? this._soil(this._plan.length - 1) : soil;
    this.root.querySelector('#lg-title').textContent = `Round ${this._r + 1} of ${ROUNDS.length}: ${R.say}`;

    // behind the row: one strip of farmland (hedge bank), so the patches read as one plot through the seasons
    const bk = Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 70);
    let s = `<svg viewBox="0 0 ${g.W} ${g.H}" role="img" aria-label="One plot through ${R.seasons} seasons. Soil nitrogen ${soil}; it began at ${R.start}."><defs>${soilFilters('lgN')}</defs>`;
    s += `<rect x="-4" y="${(g.ph * 0.06).toFixed(1)}" width="${g.W + 8}" height="${(g.ph * 0.94).toFixed(1)}" rx="12" style="fill:${bk};stroke:${shade(bk, 70)};stroke-width:2.5"/>`
      + `<path d="M6 ${(g.ph * 0.06 + 3).toFixed(1)}H${g.W - 6}" style="fill:none;stroke:${glossOf(bk, 55)};stroke-width:3;stroke-linecap:round"/>`;
    for (let i = 0; i < g.n; i++) {
      const growing = this._grow && this._grow.i === i;
      s += `<g id="lg-p${i}">${this._patch(g, i, growing ? 0.04 : undefined)}</g>`;
      const p = this._plan[i], cx = g.X(i) + g.pw / 2;
      if (!p && i === this._plan.length) s += `<rect class="lg-next" x="${(g.X(i) - 3).toFixed(1)}" y="-3" width="${(g.pw + 6).toFixed(1)}" height="${g.ph + 6}" rx="10" style="fill:none;stroke:var(--sim-accent);stroke-width:4;stroke-dasharray:12 8"/>`;
      const word = !p ? (g.pw >= 100 ? `Season ${i + 1}` : `${i + 1}`) : p.bad ? 'Failed' : p.k === 'wheat' ? 'Wheat' : 'Moong';
      const col = !p ? 'var(--sim-label-muted)' : p.bad ? 'var(--sim-bad)' : 'var(--sim-label)';
      const r = Math.min(g.pw * 0.085, g.ph * 0.1);
      s += this._season(i, g.X(i) + r * 1.4, r * 1.9, r);
      s += `<text x="${cx.toFixed(1)}" y="${g.ly}" text-anchor="middle" style="font-size:${g.fs}px;font-weight:800;fill:${col}">${word}</text>`;
    }
    // the nitrogen bar: 8 cells; the start cell carries a marker; the cells the last crop took or gave are outlined
    const b = g.bar, cw = (b.w - 4 * (MAX - 1)) / MAX, lost = [Math.min(soil, prev), Math.max(soil, prev)];
    s += `<text x="${b.lx}" y="${b.ly}" style="font-size:${g.fs}px;font-weight:800;fill:var(--sim-label)">Soil nitrogen ${soil}<tspan style="fill:var(--sim-label-muted);font-weight:700"> (began at ${R.start})</tspan></text>`;
    for (let i = 0; i < MAX; i++) {
      const x = b.x + i * (cw + 4), on = i < soil, changed = i >= lost[0] && i < lost[1];
      const c = on ? LEAF : 'var(--sim-bg-surface)';
      s += `<rect x="${x.toFixed(1)}" y="${b.y}" width="${cw.toFixed(1)}" height="${b.h}" rx="6" style="fill:${c};stroke:${changed ? (soil < prev ? 'var(--sim-bad)' : 'var(--sim-good)') : shade(on ? LEAF : 'var(--sim-stroke)', 70)};stroke-width:${changed ? 4 : 2}${changed && soil < prev ? ';stroke-dasharray:6 4' : ''}"/>`;
      if (on) s += `<path d="M${(x + 6).toFixed(1)} ${b.y + 6}H${(x + cw - 6).toFixed(1)}" style="fill:none;stroke:${glossOf(LEAF, 50)};stroke-width:3;stroke-linecap:round"/>`;
      if (i === R.start - 1) s += `<path d="M${(x + cw - 4).toFixed(1)} ${b.y - 4}v${b.h + 8}" style="fill:none;stroke:var(--sim-label);stroke-width:4;stroke-linecap:round"/>`;
    }
    fig.innerHTML = `${s}</svg>`;

    const won = full && this._good;
    const pic = (k, label) => `<button type="button" class="tap btn" data-do="${k}">${ICON[k]}<span>${label}</span></button>`;
    this.root.querySelector('#lg-btns').innerHTML = won
      ? (this._done ? '' : '<button type="button" class="tap btn go" data-do="next">Next round</button>')
      : full
        ? `<button type="button" class="tap btn go" data-do="again">${ICON.again}<span>Try again</span></button>`
        : pic('wheat', 'Wheat') + pic('moong', 'Moong') + pic('again', 'Start again');
    const msg = this.root.querySelector('#lg-msg');
    msg.textContent = this._msg || 'Wheat takes 2 from the soil. Moong dug in adds 2. Made-up numbers.';
    msg.dataset.tone = this._msg ? (this._good ? 'good' : 'bad') : '';
    this.relayout?.();
  }

  // ------------------------------------------------------------------ the crop grows in its patch (rAF time only)
  _stop() { if (this._af) cancelAnimationFrame(this._af); this._af = 0; }
  _startGrow() {
    this._stop();
    const gr = this._grow;
    if (!gr) return;
    const p = this._plan[gr.i], top = p.bad ? FAIL_STAGE : 1;
    let t0 = null;
    const frame = (ts) => {
      const el = this.root?.querySelector?.(`#lg-p${gr.i}`);
      if (!el || this._grow !== gr) { this._af = 0; return; }
      if (t0 == null) t0 = ts;
      const u = Math.min(1, (ts - t0) / (GROW_S * 1000)), e = 1 - (1 - u) * (1 - u);
      el.innerHTML = this._patch(this._geo(), gr.i, 0.04 + (top - 0.04) * e);
      if (u < 1) this._af = requestAnimationFrame(frame);
      else { this._af = 0; this._grow = null; this._draw(); }
    };
    this._af = requestAnimationFrame(frame);
  }

  checkObjective() { return this._done ? { ok: true } : null; }
}
