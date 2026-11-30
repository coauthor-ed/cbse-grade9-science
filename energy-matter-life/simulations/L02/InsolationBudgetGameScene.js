// InsolationBudgetGameScene - blk-l02-s08. Three made-up villages seen from a little above, under a band of
// sunlight. The learner taps roofs to put solar panels on them (1 square metre of panels per roof) and sets the
// hours of sun with - and +. Energy = 1 kW per square metre x area x hours x 3.6 MJ per kWh. A meter fills
// towards the village's need; exact match wins the round. Several answers per round and every step can be
// undone, so the learner can always win. Picture: EmlCast rooftops + roofPanels, EmlFlow sky and sun.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, tag, COL } from '../shared/EmlFlow.js';

// need in kWh (x 3.6 = MJ); roofs = cols x rows of the village
const ROUNDS = [
  { need: 12, cols: 2, rows: 2 },
  { need: 24, cols: 3, rows: 2 },
  { need: 40, cols: 4, rows: 2 },
];
const MAXH = 10;
const VW = 600, VH = 300, HZ = 104;
const mj = (u) => (u * 3.6).toFixed(1).replace(/\.0$/, '');
const r1 = (v) => Math.round(v * 10) / 10;

const CSS = Cast.CAST_CSS + `
.gm.ib { background: var(--sim-bg-deep); border-radius: 14px; }
.ib .board { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; align-items: stretch; }
.ib .pic { position: relative; height: 100%; aspect-ratio: ${VW} / ${VH}; border-radius: 14px; overflow: hidden;
  border: var(--sim-border); box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); }
.ib .pic svg { display: block; width: 100%; height: 100%; }
.ib .roof { position: absolute; padding: 0; margin: 0; background: transparent; border: 3px dashed color-mix(in oklab, var(--sim-accent) 80%, transparent);
  border-radius: 10px; box-shadow: none; min-height: 0; }
.ib .roof[data-on="1"] { border-color: transparent; }
.ib .roof:active { transform: none; box-shadow: none; }
.ib .ray { stroke-dasharray: 30 22; animation: ib-ray 1.1s linear infinite; }
@keyframes ib-ray { to { stroke-dashoffset: -52; } }
.ib .glow { animation: ib-glow 1.6s ease-in-out infinite alternate; }
@keyframes ib-glow { from { opacity: 0.35; } to { opacity: 0.85; } }
.ib .side { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ib .card { background: var(--sim-bg-surface); border: var(--sim-border); border-radius: var(--sim-radius-lg); padding: 8px 12px;
  box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); display: flex; flex-direction: column; gap: 6px; }
.ib .lab { font-size: 15px; font-weight: 700; color: var(--sim-label-muted); }
.ib .big { font-family: var(--sim-font-display); font-size: 26px; font-weight: 700; line-height: 1.1; }
.ib .meter { position: relative; height: 22px; border-radius: 11px; background: var(--sim-bg-deep); border: var(--sim-border); overflow: visible; }
.ib .meter i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 10px; background: var(--sim-warning); transition: width 0.5s cubic-bezier(.3,1.4,.5,1); }
.ib .meter i[data-over="1"] { background: var(--sim-bad); }
.ib .meter b { position: absolute; top: -5px; bottom: -5px; width: 4px; margin-left: -2px; border-radius: 2px; background: var(--sim-label); }
.ib .meter[data-ok="1"]::after { content: ''; position: absolute; right: -10px; top: 50%; width: 30px; height: 30px; margin-top: -15px; border-radius: 50%;
  border: 4px solid var(--sim-good); animation: ib-ring 0.7s ease-out both; }
@keyframes ib-ring { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
.ib .got { font-size: 15px; font-weight: 700; }
.ib .got b { font-family: var(--sim-font-display); font-size: 20px; }
.ib .line { font-size: 15px; font-weight: 700; line-height: 1.3; }
.ib .row { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; }
.ib .row > * { flex: 0 0 auto; }
.ib .pm { width: 52px; min-height: 50px; font-size: 26px; font-weight: 800; padding: 0; }
.ib .pm[disabled] { opacity: 0.4; }
.ib .hrs { font-family: var(--sim-font-display); font-size: 24px; font-weight: 700; min-width: 64px; text-align: center; }
.ib .row > .btn.next { background: var(--sim-accent); color: var(--sim-bg-deep); border: 0; flex: 1 1 auto; font-size: 16px; font-weight: 800; }
.ib .why { margin: 0; min-height: 20px; font-size: 15px; font-weight: 700; }
.ib .why[data-bad="1"] { color: var(--sim-bad); }
.sim-dom-root--portrait .ib .sub { display: none; }
.sim-dom-root--portrait .ib .board { display: flex; flex-direction: column; gap: 8px; }
.sim-dom-root--portrait .ib .pic { width: 100%; height: auto; }
.sim-dom-root--portrait .ib .side { gap: 8px; }
.sim-dom-root--portrait .ib .card { padding: 8px 10px; gap: 4px; }
.sim-dom-root--portrait .ib .card.need { display: none; }
.sim-dom-root--portrait .ib .hide-p { display: none; }
.ib .short { display: none; }
.sim-dom-root--portrait .ib .short { display: none; flex: 1 1 auto; white-space: nowrap; text-align: right; font-family: var(--sim-font-display); font-size: 18px; font-weight: 700; }
.sim-dom-root--portrait .ib .row { order: 1; }
.sim-dom-root--portrait .ib .meterc { order: 2; }
.sim-dom-root--portrait .ib .why { order: 3; }
`;

export class InsolationBudgetGameScene extends GameBoard {
  static OBJECTIVE = { prompt: { en: 'Collect the sunlight energy that each made-up village needs.' } };
  static ARIA_LABEL = 'Three made-up villages under sunlight. Tap roofs to put one square metre of solar panels on each, and set the hours of sun, until the energy collected equals what the village needs.';

  async setup() {
    await super.setup();
    this._reset();
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm ib"><div class="gm-head"><p class="kicker">Sunlight for a village</p><h2 id="ib-t"></h2>'
        + '<p class="sub">Tap a roof to put 1 m\u00b2 of panels on it, then set the hours of sun.</p></div>'
        + '<div class="board"><div class="pic" id="ib-p"></div><div class="side" id="ib-s"></div></div></div>',
    });
    this.root.querySelector('.ib')?.addEventListener('click', (e) => this._onClick(e));
    this._draw();
    this.quill?.speak('Tap a roof first.', 4200);
  }
  _reset() { this._i = 0; this._on = new Set(); this._h = 1; this._ok = false; this._done = false; this._won = 0; }
  resetChallenge() { super.resetChallenge(); this._reset(); this._draw?.(); }

  _onClick(e) {
    const b = e.target.closest?.('[data-pick]');
    if (!b || b.disabled) return;
    const v = b.dataset.pick;
    if (v === 'next') {
      if (this._i + 1 >= ROUNDS.length) { this._done = true; this._draw(); finishGame(this); return; }
      this._i += 1; this._on = new Set(); this._h = 1; this._ok = false; this._draw(); return;
    }
    if (this._ok) return;
    if (v.startsWith('roof-')) { const k = +v.slice(5); if (this._on.has(k)) this._on.delete(k); else this._on.add(k); }
    if (v === 'h+') this._h = Math.min(MAXH, this._h + 1);
    if (v === 'h-') this._h = Math.max(1, this._h - 1);
    if (this._on.size * this._h === ROUNDS[this._i].need) {
      this._ok = true; this._won += 1;
      this.quill?.setExpression?.('happy'); this.quill?.speak('Exactly what the village needs!', 3000);
    }
    this._draw();
  }

  // the picture: sky with the Sun along its day arc (hours), a band of parallel rays, trees, the village
  _pic(r) {
    const cols = r.cols, rows = r.rows, vw = Math.min(520, cols * 140), vx = (VW - vw) / 2, vy = HZ + 6, vh = VH - vy - 8;
    const R = Cast.rooftops(vx, vy, vw, vh, { cols, rows });
    const u = this._h / MAXH, P0 = [34, HZ - 8], P1 = [VW / 2, -44], P2 = [VW - 34, HZ - 8];
    const bz = (k) => [(1 - k) ** 2 * P0[0] + 2 * k * (1 - k) * P1[0] + k * k * P2[0], (1 - k) ** 2 * P0[1] + 2 * k * (1 - k) * P1[1] + k * k * P2[1]];
    const S = bz(u), arc = `M${P0[0]} ${P0[1]}Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`;
    let s = sky({ W: VW, horizon: HZ + 30, id: 'ib' });
    // ground behind the village, lit at the back, darker in front
    s += `<rect x="0" y="${HZ}" width="${VW}" height="${VH - HZ}" style="fill:${Cast.LAND.grass}"/>`
      + `<rect x="0" y="${HZ}" width="${VW}" height="10" style="fill:color-mix(in oklab, ${Cast.LAND.grass} 70%, white);opacity:0.5"/>`;
    // the day arc: dashed whole day, solid for the hours of sun
    s += `<path d="${arc}" pathLength="100" style="fill:none;stroke:${COL.rayRim};stroke-width:3;stroke-dasharray:4 6;opacity:0.55"/>`
      + `<path d="${arc}" pathLength="100" style="fill:none;stroke:${COL.rayRim};stroke-width:6;stroke-linecap:round;stroke-dasharray:${r1(u * 100)} 200"/>`;
    s += sun(r1(S[0]), r1(S[1]), 22, { id: 'ib', W: VW, rays: false });
    // trees on the edges, in front of the ground and behind the village
    for (const [x, h, sd] of [[vx - 34, 92, 3], [vx + vw + 34, 86, 5], [vx - 70, 70, 7], [vx + vw + 72, 66, 9]]) if (x > 10 && x < VW - 10) s += Cast.tree(x, VH - 30, h, { kind: 'broadleaf', seed: sd });
    s += R.svg;
    // parallel sunlight rays from the Sun's side, ending on the roofs; panels glow where they land
    const cx = vx + vw / 2, cy = vy + vh / 2, dx = cx - S[0], dy = cy - S[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    let rays = '';
    for (const b of R.roofs) {
      const tx = b.x + b.w / 2, ty = b.y + b.h * 0.35, on = this._on.has(b.i);
      for (const off of [-0.25, 0.25]) {
        const ex = tx + off * b.w, ey = ty, len = Math.min(140, (ey - 10) / Math.max(0.2, uy));
        const d = `M${r1(ex - ux * len)} ${r1(ey - uy * len)}L${r1(ex)} ${r1(ey)}`;
        rays += `<path d="${d}" style="fill:none;stroke:${COL.band};stroke-width:${on ? 16 : 12};stroke-linecap:round"/>`
          + `<path class="ray" d="${d}" style="fill:none;stroke:${COL.rayRim};stroke-width:${on ? 7 : 5.5};stroke-linecap:round;opacity:${on ? 0.9 : 0.55}"/>`
          + `<path class="ray" d="${d}" style="fill:none;stroke:${COL.ray};stroke-width:${on ? 4 : 3};stroke-linecap:round"/>`;
      }
      if (on) s += `<ellipse class="glow" cx="${r1(tx)}" cy="${r1(b.y + b.h * 0.36)}" rx="${r1(b.w * 0.55)}" ry="${r1(b.h * 0.42)}" style="fill:${COL.rayGlow}"/>`
        + Cast.roofPanels(b, { n: 2, narr: `panels-${b.i}` });
    }
    s += `<g data-narr="sunlight">${rays}</g>`;
    // hours tag beside the Sun, on the side away from the arc's end
    const left = u > 0.6, low = S[1] > 55;
    s += low ? tag(r1(Math.max(80, Math.min(VW - 80, S[0]))), r1(S[1] - 42), `${this._h} h of sun`, { size: 26 })
      : tag(r1(S[0] + (left ? -34 : 34)), r1(S[1] + 6), `${this._h} h of sun`, { size: 26, align: left ? 'right' : 'left' });
    // high in the sky, clear of the roof frames (they start just under the horizon) and of the hours tag
    if (!this._on.size) s += tag(left ? 150 : VW - 150, HZ - 58, 'Tap a roof', { size: 26 });
    const hits = R.roofs.map((b) => {
      const p = 8, on = this._on.has(b.i), x = (b.x - p) / VW * 100, y = (b.y - p) / VH * 100, w = (b.w + 2 * p) / VW * 100, h = (b.h + 2 * p) / VH * 100;
      return `<button type="button" class="tap btn roof" data-pick="roof-${b.i}" data-on="${on ? 1 : 0}" aria-pressed="${on}" aria-label="Roof ${b.i + 1}${on ? ', has panels' : ''}" style="left:${r1(x)}%;top:${r1(y)}%;width:${r1(w)}%;height:${r1(h)}%"${this._ok ? ' disabled' : ''}></button>`;
    }).join('');
    return `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A village of ${R.roofs.length} roofs under sunlight">${s}</svg>${hits}`;
  }

  _draw() {
    const root = this.root;
    if (!root?.querySelector?.('#ib-p')) return;
    const r = ROUNDS[this._i], a = this._on.size, units = a * this._h, over = units > r.need;
    const max = r.need * 1.5, pct = Math.min(100, units / max * 100), tick = r.need / max * 100;
    root.querySelector('#ib-t').textContent = `Made-up village ${this._i + 1} of ${ROUNDS.length}`;
    root.querySelector('#ib-p').innerHTML = this._pic(r);
    const last = this._i + 1 === ROUNDS.length;
    const next = this._ok && !this._done ? `<button type="button" class="tap btn next" data-pick="next">${last ? 'Finish' : 'Next village'}</button>` : '';
    root.querySelector('#ib-s').innerHTML =
      `<div class="card need"><div class="lab">The village needs</div><div class="big">${mj(r.need)} MJ</div></div>`
      + `<div class="card meterc"><div class="got">Collected <b>${mj(units)}</b> of <b>${mj(r.need)}</b> MJ</div>`
      + `<div class="meter" data-ok="${this._ok ? 1 : 0}"><i data-over="${over ? 1 : 0}" style="width:${pct.toFixed(1)}%"></i><b style="left:${tick.toFixed(1)}%"></b></div>`
      + `<div class="line">1 kW per m\u00b2 \u00d7 ${a} m\u00b2 \u00d7 ${this._h} h \u00d7 3.6 = ${mj(units)} MJ</div></div>`
      + `<div class="row"><button type="button" class="tap btn pm" data-pick="h-" aria-label="Fewer hours"${this._h <= 1 || this._ok ? ' disabled' : ''}>\u2212</button>`
      + `<span class="hrs">${this._h} h</span><button type="button" class="tap btn pm" data-pick="h+" aria-label="More hours"${this._h >= MAXH || this._ok ? ' disabled' : ''}>+</button>${next || `<span class="short">${mj(units)} of ${mj(r.need)} MJ</span>`}</div>`
      + `<p class="why${this._ok || over ? '' : ' hide-p'}" data-bad="${over && !this._ok ? 1 : 0}" aria-live="polite">${esc(this._ok ? 'Exactly the sunlight the village needs.' : over ? 'Too much. Take panels off a roof or set fewer hours.' : '')}</p>`;
    this.relayout?.();
  }
  checkObjective() {
    if (!this._done) return null;
    return { ok: this._won === ROUNDS.length };
  }
}
