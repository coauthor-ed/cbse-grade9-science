// CityHeatBudgetGameScene - blk-l03-s08. A made-up district on a heat score (not a temperature), START 10, target 6
// or less, three changes. The board is the district picture: EmlCast city with its road, a pavement in front, an
// empty lot on the right. Each pick changes the picture (street trees, pale roofs, a park in the lot, a pond; wrong
// picks add a concrete flyover or an asphalt car park) and the wavy heat lines rising over it grow or shrink with the
// score. Tap a picked chip again to undo. Check -> finishGame when the score is 6 or less; otherwise Try again
// clears the picks, so the learner can always win. Controls: .ch-opt (data-pick), Check / Try again (.ch-act).
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, cloud, COL } from '../shared/EmlFlow.js';

const START = 10, TARGET = 6, BUDGET = 3;
const OPTS = [
  { id: 'trees', name: 'Street trees', d: -2, why: 'Trees give shade and cool the air through transpiration.' },
  { id: 'roof', name: 'Pale roofs', d: -1, why: 'A pale roof has a higher albedo, so it reflects more sunlight.' },
  { id: 'flyover', name: 'Flyover', d: 1, why: 'More concrete absorbs solar radiation and retains heat.' },
  { id: 'park', name: 'Park in the lot', d: -2, why: 'Grass and trees stay cool through shade and transpiration.' },
  { id: 'pond', name: 'Pond', d: -1, why: 'Water surfaces lose heat by evaporation and warm slowly.' },
  { id: 'carpark', name: 'Car park', d: 1, why: 'Dark asphalt absorbs more sunlight and heats up quickly.' },
];
// the picture is 600 x 400: the district sits in the bottom 280 (landscape crops to it), portrait shows the high sky too
const VW = 600, VH = 280, DY = 140, PH = VH + DY, GY = 222, BASE = GY - 22, LOT = [352, 592];
const r1 = (v) => Math.round(v * 10) / 10;
const hsh = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

const CSS = Cast.CAST_CSS + `
.gm.ch { background: var(--sim-bg-deep); border-radius: 14px; }
.ch .board { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; align-items: stretch; }
.ch .pic { position: relative; height: 100%; aspect-ratio: ${VW} / ${VH}; border-radius: 14px; overflow: hidden;
  border: var(--sim-border); box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); }
.ch .pic svg { display: block; width: 100%; height: 100%; }
.ch .po { display: none; }
.sim-dom-root--portrait .ch .po { display: inline; }
.ch .score { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 10px; padding: 3px 10px; border: var(--sim-border); border-left: 7px solid var(--sim-bad);
  border-radius: var(--sim-radius-md); background: var(--sim-bg-surface); }
.ch .opts { order: 1; } .ch .score { order: 2; } .ch .why { order: 3; } .ch .act { order: 4; }
.sim-dom-root--portrait .ch .score { order: 0; }
.ch .score[data-ok="1"] { border-left-color: var(--sim-good); }
.ch .score b { font: 700 20px var(--sim-font-display, var(--sim-font)); color: var(--sim-label); }
.ch .score span { font-size: 15px; font-weight: 700; color: var(--sim-label-muted); }
.ch .hx { transform-box: fill-box; animation: ch-rise var(--d, 2.4s) linear infinite; }
@keyframes ch-rise { 0% { transform: translateY(10px); opacity: 0; } 25% { opacity: 1; } 75% { opacity: 0.85; } 100% { transform: translateY(-34px); opacity: 0; } }
.ch .wisp { transform-box: fill-box; animation: ch-wisp 3s ease-in-out infinite; }
@keyframes ch-wisp { 0% { transform: translateY(6px); opacity: 0; } 40% { opacity: 0.9; } 100% { transform: translateY(-26px); opacity: 0; } }
.ch .pop { transform-box: fill-box; transform-origin: 50% 100%; animation: ch-pop 0.6s cubic-bezier(.3,1.5,.5,1) both; }
@keyframes ch-pop { from { transform: scale(0.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.ch .side { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ch .opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ch .ch-opt { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 60px; padding: 3px;
  border: var(--sim-border); border-radius: var(--sim-radius-md); background: var(--sim-bg-surface); font-size: 15px; font-weight: 800; line-height: 1.1; text-align: center; }
.ch .ch-opt svg { width: 46px; height: 33px; flex: 0 0 auto; }
.ch .sub, .ch .used { display: none; }
.ch .ch-opt[aria-pressed="true"] { background: color-mix(in oklab, var(--sim-accent) 24%, var(--sim-bg-surface)); border-color: var(--sim-accent); }
.ch .ch-opt[disabled] { opacity: 0.55; }
.ch .used { font-size: 15px; font-weight: 700; color: var(--sim-label-muted); margin: 0; }
.ch .why { margin: 0; min-height: 40px; font-size: 15px; font-weight: 700; line-height: 1.3; }
.ch .why[data-bad="1"] { color: var(--sim-bad); }
.ch .act { display: flex; }
.ch .ch-act { flex: 1 1 auto; min-height: 44px; border: 0; border-radius: var(--sim-radius-md); background: var(--sim-accent); color: var(--sim-bg-deep); font-size: 17px; font-weight: 800; }
.ch .ch-act[disabled] { opacity: 0.45; }
.sim-dom-root--portrait .ch .sub { display: none; }
.sim-dom-root--portrait .ch h2 { font-size: 20px; }
.sim-dom-root--portrait .ch .board { display: flex; flex-direction: column; gap: 6px; }
.sim-dom-root--portrait .ch .pic { width: 100%; height: auto; aspect-ratio: ${VW} / ${PH}; }
.sim-dom-root--portrait .ch .score b { font-size: 18px; white-space: nowrap; }
.sim-dom-root--portrait .ch .score { padding: 3px 6px; gap: 2px 6px; }
.sim-dom-root--portrait .ch .score span { font-size: 14px; white-space: nowrap; }
.sim-dom-root--portrait .ch .act { justify-content: center; }
.sim-dom-root--portrait .ch .ch-act { flex: 0 0 auto; min-height: 44px; padding: 0 28px; font-size: 16px; }
.sim-dom-root--portrait .ch .side { gap: 6px; }
.sim-dom-root--portrait .ch .opts { gap: 6px; }
.sim-dom-root--portrait .ch .ch-opt { min-height: 48px; flex-direction: row; gap: 3px; font-size: 14px; padding: 2px 3px; }
.sim-dom-root--portrait .ch .ch-opt svg { width: 30px; height: 26px; }
.sim-dom-root--portrait .ch .used { display: none; }
.sim-dom-root--portrait .ch .why { min-height: 0; font-size: 14px; }
`;

// small pictures for the chips, drawn with the same cast colours as the district
const ICON = {
  trees: () => `<rect x="0" y="40" width="56" height="8" style="fill:${Cast.LAND.stone}"/>` + Cast.tree(18, 42, 34, { kind: 'broadleaf', seed: 3 }) + Cast.tree(40, 42, 30, { kind: 'broadleaf', seed: 6 }),
  roof: () => `<rect x="12" y="14" width="32" height="30" rx="2" style="fill:${Cast.LAND.concrete};stroke:${Cast.LAND.dark};stroke-width:2"/><rect x="8" y="8" width="40" height="9" rx="3" style="fill:${Cast.LAND.snow};stroke:${Cast.LAND.stone};stroke-width:2"/><path d="M18 22h6v6h-6zM32 22h6v6h-6z" style="fill:${Cast.LAND.glass}"/>`,
  flyover: () => `<rect x="2" y="12" width="52" height="9" rx="2" style="fill:${Cast.LAND.concrete};stroke:${Cast.LAND.dark};stroke-width:2"/><path d="M12 21h7v22h-7zM37 21h7v22h-7z" style="fill:${Cast.LAND.stone};stroke:${Cast.LAND.dark};stroke-width:2"/>`,
  park: () => `<ellipse cx="28" cy="40" rx="27" ry="8" style="fill:${Cast.LAND.grass};stroke:${Cast.LAND.pine};stroke-width:2"/>` + Cast.tree(28, 40, 34, { kind: 'broadleaf', seed: 8 }),
  pond: () => `<ellipse cx="28" cy="30" rx="26" ry="12" style="fill:${Cast.LAND.grass}"/><ellipse cx="28" cy="30" rx="20" ry="8" style="fill:${Cast.LAND.water};stroke:${Cast.LAND.deep};stroke-width:2"/><path d="M18 28h10" style="stroke:${Cast.LAND.snow};stroke-width:2;stroke-linecap:round"/>`,
  carpark: () => `<rect x="0" y="26" width="56" height="18" rx="2" style="fill:${Cast.LAND.dark}"/><path d="M14 28v14M28 28v14M42 28v14" style="stroke:${Cast.LAND.snow};stroke-width:1.5"/>` + Cast.car(28, 38, 0.3),
};

export class CityHeatBudgetGameScene extends GameBoard {
  static OBJECTIVE = { prompt: { en: 'Choose three changes that bring this made-up district down to the target heat score.' } };
  static ARIA_LABEL = 'A game: a made-up district with a heat score of 10. Choose up to three changes, such as street trees or a flyover, to bring the score to 6 or less.';

  async setup() {
    await super.setup();
    this._reset();
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm ch"><div class="gm-head"><h2>Cool the district</h2><p class="sub">Made-up heat scores. Pick three changes.</p></div>'
        + '<div class="board"><div class="pic" id="ch-p"></div><div class="side"><div class="score" id="ch-s"></div><div class="opts">'
        + OPTS.map((o) => `<button type="button" class="tap btn ch-opt" data-pick="${o.id}" aria-pressed="false"><svg viewBox="0 0 56 48" aria-hidden="true">${ICON[o.id]()}</svg><span>${esc(o.name)}</span></button>`).join('')
        + '</div><p class="used" id="ch-u"></p><p class="why" id="ch-w" aria-live="polite"></p><div class="act"><button type="button" class="tap btn ch-act" data-pick="check">Check my district</button></div></div></div></div>',
    });
    this.root.querySelector('.ch')?.addEventListener('click', (e) => this._onClick(e));
    this._draw();
    this.quill?.speak('Pick three changes.', 4000);
  }
  _reset() { this._on = new Set(); this._new = null; this._miss = false; this._won = false; }
  resetChallenge() { super.resetChallenge(); this._reset(); this._draw?.(); }

  _score() { return OPTS.reduce((v, o) => v + (this._on.has(o.id) ? o.d : 0), START); }

  _onClick(e) {
    const b = e.target.closest?.('[data-pick]');
    if (!b || b.disabled || this._won) return;
    const id = b.dataset.pick, why = this.root.querySelector('#ch-w');
    if (id === 'check') {
      if (!this._on.size) return;
      if (this._score() <= TARGET) {
        this._won = true; this._draw();
        this.quill?.setExpression?.('happy'); this.quill?.perform?.('hop');
        if (why) { why.dataset.bad = '0'; why.textContent = `Heat score ${this._score()}: the district is cooler.`; }
        finishGame(this); return;
      }
      this._miss = true; this._draw();
      if (why) { why.dataset.bad = '1'; why.textContent = `Heat score ${this._score()} is above ${TARGET}. Swap a change that adds heat for one that gives shade or reflects more.`; }
      return;
    }
    if (id === 'again') { this._reset(); this._draw(); if (why) { why.dataset.bad = '0'; why.textContent = 'Pick three changes again.'; } return; }
    const o = OPTS.find((x) => x.id === id);
    this._miss = false;
    if (this._on.has(id)) { this._on.delete(id); this._new = null; this._draw(); if (why) { why.dataset.bad = '0'; why.textContent = `Undone: ${o.name.toLowerCase()}.`; } return; }
    if (this._on.size >= BUDGET) { if (why) { why.dataset.bad = '1'; why.textContent = 'All three changes are used. Tap one again to undo it.'; } return; }
    this._on.add(id); this._new = id; this._draw();
    if (why) { why.dataset.bad = '0'; why.textContent = o.why; }
  }

  _draw() {
    const root = this.root;
    if (!root?.querySelector?.('#ch-p')) return;
    root.querySelector('#ch-p').innerHTML = this._pic();
    root.querySelectorAll('.ch-opt').forEach((b) => { const on = this._on.has(b.dataset.pick); b.setAttribute('aria-pressed', String(on)); b.disabled = this._won; });
    const sc = root.querySelector('#ch-s'), score = this._score();
    if (sc) { sc.dataset.ok = score <= TARGET ? '1' : '0'; sc.innerHTML = `<b>Heat score ${score}</b><span>made up, target ${TARGET} or less</span>`; }
    const u = root.querySelector('#ch-u'); if (u) u.textContent = `Changes used: ${this._on.size} of ${BUDGET}. Tap a chosen change again to undo it.`;
    const act = root.querySelector('.ch-act');
    if (act) {
      act.dataset.pick = this._miss ? 'again' : 'check';
      act.textContent = this._won ? 'District cooled' : this._miss ? 'Try again' : 'Check my district';
      act.disabled = this._won || (!this._miss && !this._on.size);
    }
    this.relayout?.();
  }

  // ---- the district picture -------------------------------------------------------------------
  _pic() {
    const on = (id) => this._on.has(id), pop = (id) => (this._new === id ? ' class="pop"' : '');
    const score = this._score(), L = Cast.LAND;
    const top = sky({ W: VW, horizon: 190 + DY, id: 'ch' }) + `<g class="po">${cloud(250, 34, 0.45)}${cloud(450, 30, 0.4, { kind: 'thin' })}</g>`
      + sun(540, DY + 36, 18, { id: 'ch', W: VW });
    let s = '';
    // back ground: a far tree line and earth behind the city and the lot
    s += `<rect x="0" y="176" width="${VW}" height="${GY - 176}" style="fill:${Cast.mixc(L.grass, L.sand, 55)}"/>`;
    s += Cast.forest(330, 190, 270, 46, { seed: 2, far: true });
    // the empty lot: bare dusty earth with cracks (park and pond sit on it)
    const [lx0, lx1] = LOT;
    s += `<path d="M${lx0 + 10} 186L${lx1 - 6} 186L${lx1} ${BASE + 2}L${lx0} ${BASE + 2}Z" style="fill:${L.sand};stroke:${L.clay};stroke-width:2.5;stroke-linejoin:round"/>`
      + `<path d="M${lx0 + 40} 192l14 6l-6 8M${lx0 + 120} 190l10 9l16 -2M${lx0 + 190} 196l-12 5" style="fill:none;stroke:${L.clay};stroke-width:2;stroke-linecap:round;opacity:0.7"/>`;
    // the city: blocks and its road; roof caps on every block, dark tar or pale paint
    const C = Cast.city(8, GY, 336);
    s += C;
    const bodies = [...Cast.castGroup(C, 'buildings', 'road').matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }));
    const roofCol = on('roof') ? L.snow : L.dark, roofRim = on('roof') ? L.stone : Cast.mixc(L.dark, L.stone, 70);
    s += `<g${pop('roof')}>` + bodies.map((b) => `<rect x="${r1(b.x - 3)}" y="${r1(b.y - 8)}" width="${r1(b.w + 14)}" height="9" rx="3" style="fill:${roofCol};stroke:${roofRim};stroke-width:2"/>`
      + `<path d="M${r1(b.x + 2)} ${r1(b.y - 5)}h${r1(b.w * 0.5)}" style="stroke:${Cast.mixc(roofCol, L.snow, 50)};stroke-width:2;stroke-linecap:round;opacity:0.8"/>`).join('') + '</g>';
    // park (left of the lot) and pond (right of the lot)
    if (on('park')) {
      s += `<g${pop('park')}><path d="M${lx0 + 12} 192Q${lx0 + 70} 184 ${lx0 + 140} 190L${lx0 + 146} ${BASE}L${lx0 + 2} ${BASE}Z" style="fill:${L.grass};stroke:${L.pine};stroke-width:2.5"/>`
        + Cast.grassClump(lx0 + 30, BASE - 2, 14) + Cast.grassClump(lx0 + 120, BASE - 2, 12)
        + Cast.tree(lx0 + 40, BASE - 4, 64, { kind: 'broadleaf', seed: 11 }) + Cast.tree(lx0 + 104, BASE - 6, 74, { kind: 'broadleaf', seed: 12 }) + '</g>';
    }
    if (on('pond')) {
      const px = on('park') ? lx0 + 196 : lx0 + 150;
      s += `<g${pop('pond')}><ellipse cx="${px}" cy="${BASE - 10}" rx="48" ry="15" style="fill:${L.grass}"/><ellipse cx="${px}" cy="${BASE - 10}" rx="40" ry="11" style="fill:${L.water};stroke:${L.deep};stroke-width:2.5"/>`
        + `<ellipse cx="${px + 4}" cy="${BASE - 7}" rx="26" ry="5" style="fill:${L.deep};opacity:0.35"/><path d="M${px - 26} ${BASE - 14}h18M${px + 6} ${BASE - 15}h10" style="stroke:${L.snow};stroke-width:2.5;stroke-linecap:round;opacity:0.85"/></g>`;
    }
    // flyover: a concrete deck on pillars over the road
    if (on('flyover')) {
      let fl = '';
      for (const x of [70, 250, 430]) fl += `<rect x="${x}" y="150" width="16" height="${GY + 8 - 150}" rx="2" style="fill:${L.stone};stroke:${L.dark};stroke-width:2"/><rect x="${x + 10}" y="152" width="6" height="${GY + 6 - 152}" style="fill:${L.dark};opacity:0.3"/>`;
      fl += `<rect x="-4" y="136" width="${VW + 8}" height="18" rx="2" style="fill:${L.concrete};stroke:${L.dark};stroke-width:2.5"/><rect x="-4" y="148" width="${VW + 8}" height="6" style="fill:${L.dark};opacity:0.35"/>`
        + `<path d="M0 132H${VW}" style="stroke:${L.stone};stroke-width:4"/>` + Cast.car(380, 136, 0.32);
      s += `<g${pop('flyover')}>${fl}</g>`;
    }
    // front: pavement strip; the car park takes its right part
    s += `<rect x="0" y="${GY}" width="${VW}" height="${VH - GY}" style="fill:${Cast.mixc(L.stone, L.snow, 55)}"/><rect x="0" y="${GY}" width="${VW}" height="5" style="fill:${L.stone}"/>`;
    s += `<path d="M0 ${GY + 30}H${VW}" style="stroke:${L.stone};stroke-width:2;stroke-dasharray:40 6;opacity:0.6"/>`;
    if (on('carpark')) {
      let cp = `<rect x="${lx0 - 8}" y="${GY + 6}" width="${VW - lx0 + 12}" height="${VH - GY}" rx="3" style="fill:${L.dark};stroke:${Cast.mixc(L.dark, L.stone, 60)};stroke-width:2"/>`;
      for (let i = 0; i < 6; i++) cp += `<path d="M${lx0 + 14 + i * 42} ${GY + 14}v40" style="stroke:${L.snow};stroke-width:2.5;opacity:0.8"/>`;
      cp += Cast.car(lx0 + 56, GY + 50, 0.34) + Cast.car(lx0 + 182, GY + 50, 0.34, { col: Cast.T('series-4', 90) });
      s += `<g${pop('carpark')}>${cp}</g>`;
    }
    // street trees along the pavement
    if (on('trees')) s += `<g${pop('trees')}>` + [44, 142, 240, 322].map((x, i) => Cast.shadow(x, GY + 50, 50) + Cast.tree(x, GY + 50, 92, { kind: 'broadleaf', seed: 20 + i })).join('') + '</g>';
    s += this._heat(bodies, score);
    // the score lives in its own row beside the picture (#ch-s), never on the district
    if (!on('park') && !on('pond') && !this._on.size) s += `<g><rect x="${lx0 + 46}" y="146" width="150" height="34" rx="10" style="fill:var(--sim-bg-surface);stroke:${L.clay};stroke-width:3"/><text x="${lx0 + 121}" y="170" text-anchor="middle" style="font:700 24px var(--sim-font);fill:var(--sim-label)">Empty lot</text></g>`;
    return `<svg viewBox="0 0 ${VW} ${PH}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="The district with heat score ${score}">${top}<g transform="translate(0 ${DY})">${s}</g></svg>`;
  }

  // wavy heat lines rising from the hot surfaces; how many and how tall follow the score
  _heat(bodies, score) {
    const on = (id) => this._on.has(id), src = [];
    bodies.forEach((b) => src.push({ x0: b.x, x1: b.x + b.w, y: b.y - 10, k: on('roof') ? 0.25 : 1 }));
    src.push({ x0: 20, x1: 330, y: BASE + 2, k: on('trees') ? 0.3 : 1.2 });
    if (!on('park')) src.push({ x0: LOT[0] + 20, x1: on('pond') ? LOT[0] + 100 : LOT[1] - 30, y: 196, k: 0.8 });
    if (on('carpark')) src.push({ x0: LOT[0] + 10, x1: VW - 20, y: GY + 20, k: 1.6 });
    if (on('flyover')) src.push({ x0: 20, x1: 430, y: 132, k: 1.4 });
    const n = Math.max(2, Math.round((score - 2) * 1.8)), tot = src.reduce((a, b) => a + b.k, 0), h = 30 + score * 6;
    let s = '', given = 0, acc = 0;
    src.forEach((p, j) => {
      acc += p.k; const m = Math.round((acc / tot) * n) - given; given += m;
      for (let i = 0; i < m; i++) {
        const x = p.x0 + (p.x1 - p.x0) * ((i + 0.5) / m), y = p.y, q = h / 4;
        const d = `M${r1(x)} ${r1(y)}q7 ${r1(-q / 2)} 0 ${r1(-q)}t0 ${r1(-q)}t0 ${r1(-q)}t0 ${r1(-q)}`;
        const dl = -(hsh(i + j * 7, 3) * 2.4).toFixed(2), dur = (2.1 + hsh(i, j + 2) * 0.8).toFixed(2);
        s += `<path class="hx" d="${d}" style="--d:${dur}s;animation-delay:${dl}s;fill:none;stroke:${COL.heat};stroke-width:${score > 8 ? 5 : 4};stroke-linecap:round;opacity:0.9"/>`;
      }
    });
    // transpiration wisps over the leaves, cool and pale
    const wisp = (x, y) => `<path class="wisp" d="M${x} ${y}q-6 -8 0 -16t0 -16" style="fill:none;stroke:${COL.cool};stroke-width:3.5;stroke-linecap:round;animation-delay:-${(hsh(x, 1) * 3).toFixed(2)}s"/>`;
    if (on('trees')) [44, 142, 240, 322].forEach((x) => { s += wisp(x - 12, GY - 36) + wisp(x + 14, GY - 30); });
    if (on('park')) [LOT[0] + 40, LOT[0] + 104].forEach((x) => { s += wisp(x - 10, BASE - 70) + wisp(x + 12, BASE - 64); });
    return `<g data-narr="heat">${s}</g>`;
  }

  checkObjective() {
    if (!this._won) return null;
    return { ok: true };
  }
}
