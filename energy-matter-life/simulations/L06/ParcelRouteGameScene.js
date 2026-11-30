// ParcelRouteGameScene - blk-l06-s08. One parcel of air, eight moves round the cycles, on a cross-section after
// Fig 13.9a from the equator (left) to the North Pole (right): EmlFlow sky, Sun, tower cloud over the equator,
// a farmland strip with polar sea ice, the three circulation loops of Fig 13.9a as thick arrows (rising red,
// sinking blue, legs blend), belt marks 0 / 30 / 60 / 90 with High / Low shown from the first frame. A right move slides the parcel
// along the loop to its next place (0.6 s) and lights that belt; a wrong move shakes it, gives the reason in one
// line and asks the same move again, so every run ends in a win. The board shows the picture before the first tap.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, sky, sun, cloud, tag, pressureTag, parcel, stillArrow } from '../shared/EmlFlow.js';

const STEPS = [
  { at: [0, 0], ask: 'Intense heating warms this air at the equator. What next?', opts: ['Rises', 'Sinks', 'Stays still'], key: 0, why: 'Warm air rises, and this forms the equatorial low.' },
  { at: [0, 1], ask: 'It has risen. Where does it go now?', opts: ['Back down at the equator', 'Towards the pole, high up', 'Along the ground'], key: 1, why: 'Risen air moves towards the poles at height.' },
  { at: [30, 1], ask: 'It has cooled near 30 degrees. What next?', opts: ['Rises higher', 'Stays high', 'Sinks'], key: 2, why: 'Cooled air is denser, so it sinks and forms a high.' },
  { at: [30, 0], ask: 'It is at the ground, in the high pressure belt. It flows on towards the pole. Which way does it turn?', opts: ['Left', 'Right', 'It stays straight'], key: 1, why: 'North of the equator, winds turn to the right.' },
  { at: [55, 0], ask: 'Near 60 degrees it meets cold air from the polar region. What next?', opts: ['Rises', 'Sinks', 'Stays still'], key: 0, why: 'It rises here, and this forms the sub-polar low.' },
  { at: [90, 1], ask: 'Now look at the air over the pole. What does it do?', opts: ['Rises', 'Sinks', 'Stays still'], key: 1, why: 'Very cold, dense air sinks and forms the polar high.' },
  { at: [90, 0], ask: 'It has sunk at the pole. Where does it flow next?', opts: ['Up again at the pole', 'Towards 60 degrees along the ground', 'Towards the equator high up'], key: 1, why: 'Air flows from the polar high towards the sub-polar low.' },
  { at: [15, 0], ask: 'Air also flows from 30 degrees back to the equator. Which belt is it flowing into?', opts: ['A high pressure belt', 'A low pressure belt', 'No belt at all'], key: 1, why: 'Wind flows from high pressure to low pressure.' },
];
const END = [0, 0];
const BELTS = [[0, 'Low'], [30, 'High'], [60, 'Low'], [90, 'High']];
// the parcel at each place: how warm it looks (0 cool .. 1 warm), its word, and which side its word sits
const LOOK = [[1, 'warm', 1], [0.85, 'warm', 1], [0.3, 'cool', -1], [0.35, 'cool', 1], [0.6, 'warm', -1], [0, 'cold', -1], [0, 'cold', -1], [0.45, '', 1], [0.9, '', 1]];
// the way along the loops for move i (from place i to place i + 1); a null splits a hop (fade, then go on)
const ROUTES = [
  [[0, 0], [0, 1]], [[0, 1], [30, 1]], [[30, 1], [30, 0]], [[30, 0], [55, 0]],
  [[55, 0], [60, 0], [60, 1], [90, 1]], [[90, 1], [90, 0]], [[90, 0], [60, 0], null, [30, 0], [15, 0]], [[15, 0], [0, 0]],
];
const MOVE_S = 0.6;

const CSS = `${Cast.CAST_CSS}
.gm.pr { background: var(--sim-bg-deep); border-radius: 14px; }
.pr .board { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 14px; align-items: start; }
.pr .fig svg { display: block; width: 100%; height: auto; border-radius: var(--sim-radius-md); }
.pr .side { display: flex; flex-direction: column; gap: 8px; }
.pr .ask { margin: 0 56px 0 0; font-size: 21px; font-weight: 800; line-height: 1.28; }
.pr .count { display: inline-block; margin-right: 8px; padding: 1px 10px; border-radius: 999px; font-size: 24px; font-weight: 800;
  color: var(--sim-label-muted); background: var(--sim-bg-surface); vertical-align: 1px; }
.pr .opts { display: flex; flex-direction: column; gap: 8px; }
.pr .opts .btn { font-size: 20px; white-space: normal; line-height: 1.15; }
.pr .msg { min-height: 22px; margin: 0; font-size: 18px; font-weight: 700; line-height: 1.3; color: var(--sim-bad); }
.pr .msg[data-good="1"] { color: var(--sim-good); }
.pr .pc-shake { animation: pr-shake 0.45s ease-in-out 1; }
@keyframes pr-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); }
  60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
.pr .lit { animation: pr-lit 0.4s ease-out 0.45s both; }
@keyframes pr-lit { from { opacity: 0; } to { opacity: 1; } }
.sim-dom-root--portrait .pr .board { grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 10px; }
.sim-dom-root--portrait .pr .side { gap: 6px; }
.sim-dom-root--portrait .pr .ask { margin-right: 0; font-size: 15px; line-height: 1.28; }
.sim-dom-root--portrait .pr .count { font-size: 15px; margin-right: 6px; padding: 0 8px; }
.sim-dom-root--portrait .pr .opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.sim-dom-root--portrait .pr .opts .btn { font-size: 14px; line-height: 1.15; padding: 6px 4px; min-height: 48px; white-space: normal; }
.sim-dom-root--portrait .pr .msg { font-size: 14px; min-height: 18px; }
@media (prefers-reduced-motion: reduce) { .pr .pc-shake, .pr .lit { animation: none; } }
`;

export class ParcelRouteGameScene extends GameBoard {
  static OBJECTIVE = { prompt: { en: 'Follow one parcel of air round a circulation cycle, choosing each move.' } };
  static ARIA_LABEL = 'A section from the equator to the North Pole with the three circulation loops and belts of low and high pressure. Choose each move of a parcel of air.';

  async setup() {
    await super.setup();
    this._i = 0; this._msg = ''; this._good = false; this._shake = false;
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm pr"><div class="gm-head"><h2>Move the parcel of air</h2></div><div class="board"><div class="fig" id="pr-fig"></div><div class="side" id="pr-side"></div></div></div>',
    });
    this.root.querySelector('#pr-side')?.addEventListener('click', (e) => this._pick(e));
    this._draw();
  }
  resetChallenge() { super.resetChallenge(); this._i = 0; this._msg = ''; this._good = false; this._shake = false; this._stop(); this._draw?.(); }
  destroy() { this._stop(); super.destroy(); }

  _pick(e) {
    const b = e.target.closest?.('[data-o]');
    if (!b || this._i >= STEPS.length) return;
    const S = STEPS[this._i];
    if (Number(b.dataset.o) === S.key) {
      const from = this._i;
      this._i += 1; this._msg = ''; this._good = true; this._shake = false;
      this._draw();
      this._slide(from);
    } else { this._msg = `Not that one. ${S.why}`; this._good = false; this._shake = true; this._stop(); this._draw(); }
    if (this._i >= STEPS.length) { this.quill?.setExpression?.('happy'); finishGame(this); }
  }

  // ------------------------------------------------------------------ geometry
  _geo() {
    const P = !!this.root?.closest?.('.sim-dom-root--portrait');
    // the parcel is the hero, about 60-70 px across in a 680 px wide view: landscape the figure is about 744 of the
    // 1100 frame (r 48), portrait it fills the 320 phone width (r 42)
    const W = P ? 480 : 680, H = P ? 330 : 320, GY = H - (P ? 76 : 80);
    const x0 = P ? 64 : 100, x1 = W - (P ? 50 : 70);
    return { P, W, H, GY, yT: P ? 66 : 62, yG: GY - (P ? 42 : 44), r: P ? 42 : 48, z: P ? 22 : 20, X: (lat) => x0 + (x1 - x0) * lat / 90 };
  }
  _pt(g, at) { return [g.X(at[0]), at[1] ? g.yT : g.yG]; }

  /** The three cells of Fig 13.9a as thick loops: rising leg red, sinking leg blue, the top and ground legs blend
   *  (a stroke gradient across the cell), a rimmed tube and one still arrow head on each leg. */
  _loops(g) {
    const { X, yT, yG, P } = g, ins = P ? 8 : 10, rr = P ? 20 : 26, sw = P ? 11 : 12, az = P ? 0.62 : 0.7;
    const mix = (k) => `color-mix(in oklab, ${COL.warm} ${k}%, ${COL.cool})`;
    let defs = '', body = '';
    // [lat a, lat b, inset a, inset b, rises at a?, ground arrow lat]
    [[0, 30, 0, ins, true, 24], [30, 60, ins, ins, false, 40], [60, 90, ins, 0, true, 76]].forEach(([a, b, ia, ib, upA, gl], k) => {
      const x0 = X(a) + ia, x1 = X(b) - ib, y0 = yT, y1 = yG, xr = upA ? x0 : x1, xs = upA ? x1 : x0, id = `prc${k}`;
      defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${xr}" y1="0" x2="${xs}" y2="0"><stop offset="0.12" style="stop-color:${COL.warm}"/><stop offset="0.88" style="stop-color:${COL.cool}"/></linearGradient>`;
      const d = `M${x0 + rr} ${y0}H${x1 - rr}Q${x1} ${y0} ${x1} ${y0 + rr}V${y1 - rr}Q${x1} ${y1} ${x1 - rr} ${y1}H${x0 + rr}Q${x0} ${y1} ${x0} ${y1 - rr}V${y0 + rr}Q${x0} ${y0} ${x0 + rr} ${y0}Z`;
      body += `<g data-narr="cell-${k}"><path d="${d}" style="fill:none;stroke:var(--sim-bg-deep);stroke-width:${sw + 7};opacity:0.35"/>`
        + `<path d="${d}" style="fill:none;stroke:url(#${id});stroke-width:${sw};stroke-linejoin:round"/>`
        + `<path d="${d}" style="fill:none;stroke:var(--sim-bg-surface);stroke-width:2;stroke-dasharray:14 22;opacity:0.55"/>`;
      const dir = upA ? 1 : -1, ym = (y0 + y1) / 2;
      body += stillArrow(xr, ym, -90, 'warm', { size: az }) + stillArrow(xs, ym, 90, 'cool', { size: az })
        + stillArrow((x0 + x1) / 2, y0, dir > 0 ? 0 : 180, mix(50), { size: az }) + stillArrow(X(gl), y1, dir > 0 ? 180 : 0, mix(50), { size: az }) + '</g>';
    });
    return `<defs>${defs}</defs><g data-narr="loop">${body}</g>`;
  }

  _parcel(g, place, x, y) {
    const [warm, word, side] = LOOK[place];
    let s = parcel(x, y, '', { r: g.r, warm, tag: false });
    if (word) {
      // beside the parcel, inside its cell (off the loop legs): below it at the top, above it on the ground
      const tw = word.length * g.z * 0.6 + 22, top = y === g.yT, gap = g.P ? 22 : 26;
      s += tag(x + side * (gap + tw / 2), y + (top ? g.r + g.z * 0.75 + 8 : -(g.r + g.z * 0.75 + 8)), word, { size: g.z, tone: warm > 0.5 ? COL.warm : COL.cool });
    }
    return s;
  }

  _fig() {
    const g = this._geo(), { P, W, H, GY, X } = g, i = this._i;
    const place = Math.min(i, STEPS.length), at = i >= STEPS.length ? END : STEPS[i].at, [px, py] = this._pt(g, at);
    const near = BELTS.find(([lat]) => Math.abs(lat - at[0]) <= 5);
    const lit = i > 0 && near ? near[0] : null;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Section from the equator to the North Pole"><defs><clipPath id="prClip"><rect width="${W}" height="${H}" rx="14"/></clipPath></defs><g clip-path="url(#prClip)">`;
    s += sky({ W, horizon: GY + 6, id: 'prs', stars: false }) + sun(P ? 22 : 34, P ? 24 : 30, P ? 14 : 20, { id: 'prs', W });
    // ground: farmland from the equator to about 68 N, then polar sea with ice
    const xi = X(70);
    s += `<g data-narr="ground">${Cast.landscape({ kind: 'plain', x: -12, y: GY - 6, w: xi + 12, h: H - GY + 8, id: 'prg', seed: 3, cols: P ? 3 : 4 }).svg}`;
    s += `<rect x="${xi}" y="${GY - 2}" width="${W - xi}" height="${H - GY + 2}" style="fill:${Cast.LAND.water}"/>` + Cast.seaIce(xi, GY - 2, W - xi, H - GY + 2, { level: 1, id: 'pri' }) + '</g>';
    // the rising air at the equator builds tall cloud, as in the book's figure
    s += cloud(X(0) + (P ? 4 : 6), g.yT + (P ? 64 : 86), P ? 0.46 : 0.62, { kind: 'tower', alpha: 0.94 });
    if (lit != null) s += `<g class="lit"><rect x="${X(lit) - g.r - 8}" y="${g.yT - g.r - 6}" width="${2 * g.r + 16}" height="${GY - g.yT + g.r + 6}" rx="${g.r}" style="fill:var(--sim-warning);opacity:0.26"/></g>`;
    s += this._loops(g) + '</g>';
    // belt marks: latitude on the ground strip, the pressure word above it once met
    const ly = H - (P ? 18 : 17), lz = P ? 22 : 20, pz = P ? 23 : 24;
    s += '<g data-narr="lat">' + BELTS.map(([lat]) => tag(X(lat), ly, lat ? `${lat}&#176; N` : '0&#176;', { size: lz, tone: lat === lit ? 'var(--sim-warning)' : undefined })).join('') + '</g>';
    BELTS.forEach(([lat, name]) => { s += pressureTag(X(lat), GY + (P ? 34 : 40), name, { size: pz }); });
    s += `<g id="pr-pc"><g class="${this._shake ? 'pc-shake' : ''}">${this._parcel(g, place, px, py)}</g></g></svg>`;
    return s;
  }

  _draw() {
    const fig = this.root?.querySelector?.('#pr-fig');
    if (!fig) return;
    fig.innerHTML = this._fig();
    const side = this.root.querySelector('#pr-side'), S = STEPS[this._i];
    const msg = `<p class="msg"${this._good ? ' data-good="1"' : ''} role="status">${esc(this._msg)}</p>`;
    side.innerHTML = S ? `<p class="ask"><span class="count">${this._i + 1} of ${STEPS.length}</span>${esc(S.ask)}</p><div class="opts">${S.opts.map((o, k) => `<button type="button" class="tap btn" data-o="${k}">${esc(o)}</button>`).join('')}</div>${msg}`
      : `<p class="ask">Each cycle closes: air rises at low pressure, sinks at high pressure and flows back along the ground.</p>${msg}`;
    this.relayout?.();
  }

  // ------------------------------------------------------------------ the slide along the loop (rAF time only)
  _stop() { if (this._af) cancelAnimationFrame(this._af); this._af = 0; }
  _slide(move) {
    this._stop();
    const g = this._geo(), route = ROUTES[move], to = this._pt(g, route[route.length - 1]);
    const legs = [];   // [[x, y] ...] runs; a hop between runs fades the parcel
    let run = [];
    for (const p of route) { if (p) run.push(this._pt(g, p)); else { legs.push(run); run = []; } }
    legs.push(run);
    const lens = legs.map((L) => L.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - L[k][0], p[1] - L[k][1]), 0));
    const total = lens.reduce((a, b) => a + b, 0), dur = MOVE_S * (legs.length > 1 ? 1.6 : Math.max(1, Math.min(1.7, total / (g.P ? 150 : 210))));
    const at = (u) => {   // u 0..1 over the whole route -> [x, y, alpha]
      let d = u * total;
      for (let k = 0; k < legs.length; k++) {
        if (d <= lens[k] || k === legs.length - 1) {
          const L = legs[k];
          for (let j = 1; j < L.length; j++) {
            const sl = Math.hypot(L[j][0] - L[j - 1][0], L[j][1] - L[j - 1][1]);
            if (d <= sl || j === L.length - 1) { const f = sl ? Math.min(1, d / sl) : 1; return [L[j - 1][0] + (L[j][0] - L[j - 1][0]) * f, L[j - 1][1] + (L[j][1] - L[j - 1][1]) * f, k > 0 ? Math.min(1, d / 30) : (legs.length > 1 ? Math.min(1, (lens[0] - d) / 30 + 0.05) : 1)]; }
            d -= sl;
          }
        }
        d -= lens[k];
      }
      return [to[0], to[1], 1];
    };
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
    let t0 = null;
    const frame = (ts) => {
      const el = this.root?.querySelector?.('#pr-pc');
      if (!el) { this._af = 0; return; }
      if (t0 == null) t0 = ts;
      const u = Math.min(1, (ts - t0) / (dur * 1000)), [x, y, a] = at(ease(u));
      el.setAttribute('transform', u >= 1 ? '' : `translate(${(x - to[0]).toFixed(1)} ${(y - to[1]).toFixed(1)})`);
      el.style.opacity = u >= 1 ? '' : String(Math.max(0, a));
      this._af = u < 1 ? requestAnimationFrame(frame) : 0;
    };
    const el0 = this.root?.querySelector?.('#pr-pc');
    if (el0) { const [x, y] = at(0); el0.setAttribute('transform', `translate(${(x - to[0]).toFixed(1)} ${(y - to[1]).toFixed(1)})`); }
    this._af = requestAnimationFrame(frame);
  }

  checkObjective() { return this._i >= STEPS.length ? { ok: true } : null; }
}
