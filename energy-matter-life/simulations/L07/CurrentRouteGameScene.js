// CurrentRouteGameScene - blk-l07-s07. Steer water round the North Atlantic on a real land map (cast worldMap, land
// only). Part 1: warm water from the Gulf of Mexico to the port of Bergen. Part 2: cold water back down the east side
// to the tropics, which closes the clockwise circle. Each stop offers two next stops; a wrong one shakes, says why in
// one line and costs nothing, so the game is always winnable. A right one grows the current (moving dashes, warm red
// or cold blue) along the true sea route to that stop, and a small pin stays there. Controls: the map stops, each a
// button named by its place, and Next / Finish at the end of a part.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { withClock, liveLayer } from 'simulations/base/kit/SimSvg.js';
import { esc } from 'simulations/base/SimUi.js';
import { COL, RUN, loadGlobe, worldMap, tag, current, clamp01, easeOut } from '../shared/EmlFlow.js';
import { BERGEN, pin, seaClip } from './PortMap.js';

// Every route point is on the sea (Florida Strait between Florida and Cuba, then between Florida and the Bahamas, the
// Gulf Stream off the coast, out to sea at about 40 N), checked on the 110m land at both map scales; the live layer is
// also clipped to the sea, so a band wider than a strait never shows on land. Every right-stop pin is on the sea.
// Wrong stops are on land or the wrong way on purpose. '*' stops are the right answers, by index. The cold return
// starts where the warm route ends, at Bergen.
const ROUNDS = [
  { title: 'Warm water to Bergen', kind: 'warm', rule: 'Land blocks a current. Warm water flows away from the equator.',
    route: [[-89, 25.6], [-85, 24.4], [-82.5, 24], [-80.6, 24.2], [-79.7, 25.3], [-79.4, 26.8], [-79.3, 28.6], [-78, 31], [-74.6, 32.4], [-73.6, 35.4], [-70.5, 37.8], [-66, 40.2], [-56, 43.6], [-42, 48.4], [-28, 52.6], [-14, 56.6], [-6, 59.6], [0.6, 61.4], [3.8, 60.6]],
    start: 'Gulf of Mexico', legs: [
      { at: 8, name: 'past Florida', bad: [{ at: [-96.5, 17.5], name: 'west', why: 'Land blocks the way: the current cannot cross Mexico.' }] },
      { at: 10, name: 'up the east coast', bad: [{ at: [-62, 19], name: 'south', why: 'Warm water here moves away from the equator, so it goes north.' }] },
      { at: 13, name: 'across the ocean', bad: [{ at: [-86, 42], name: 'inland', why: 'Land blocks the way: the current follows the coast and then leaves it.' }] },
      { at: 15, name: 'north-east', bad: [{ at: [-24, 32], name: 'south-east', why: 'The Drift carries on towards north-west Europe before any water turns south.' }] },
      { at: 18, name: 'Bergen', bad: [{ at: [2, 47], name: 'France', why: 'Land blocks the way: this stop is on land.' }] },
    ], end: 'The warm water reaches Bergen, and the harbour stays open.' },
  { title: 'Close the circle', kind: 'cold', rule: 'North of the equator, the circle of water turns clockwise.',
    route: [[3.8, 60.6], [-1.5, 60.8], [-8, 58.6], [-12.5, 54], [-13.5, 48], [-13, 43], [-15.5, 37], [-18.5, 29], [-20.5, 22.5], [-26, 18.6], [-34, 16.8], [-43, 16.4], [-52, 16.8], [-58.5, 17.4]],
    start: 'Bergen', legs: [
      { at: 5, name: 'south', bad: [{ at: [-32, 58], name: 'west', why: 'North of the equator a gyre turns clockwise, so water on its east side goes south, not west.' }] },
      { at: 8, name: 'on south', bad: [{ at: [4, 22], name: 'east', why: 'Land blocks the way: Africa stands there.' }] },
      { at: 13, name: 'west', bad: [{ at: [-30, 32], name: 'north', why: 'That goes against the clockwise turn: at the bottom of the circle water moves west.' }] },
    ], end: 'The water has gone right round: a clockwise gyre.' },
];
// Map boxes (design px = CSS px at scale 1). Landscape: the map fills the board, extent Gulf of Mexico to Norway.
// lat 13..64 only (every stop 3 deg or more inside): the land fills the strip's height (more scale than 8..66)
const LAND = { w: 1064, h: 282, extent: [[-98, 13], [14, 64]], tag: 17, pin: 10 };
const PORT = { w: 312, h: 214, extent: [[-106, 10], [14, 66]], tag: 14, pin: 9 };
const GROW = 0.6;
const r1 = (v) => Math.round(v * 10) / 10;

const CSS = `
.gm.cr { background: var(--sim-bg-deep); border-radius: 14px; gap: 8px; }
.cr .say-row { display: flex; align-items: center; gap: 12px; min-height: 48px; padding-right: 96px; }
.cr .say { flex: 1 1 auto; margin: 0; font-size: 17px; font-weight: 800; line-height: 1.3; color: var(--sim-label); }
.cr .say[data-bad="1"] { color: var(--sim-bad); }
.cr .say[data-good="1"] { color: var(--sim-good); }
.cr .say .rule { font-weight: 700; color: var(--sim-label-muted); }
.cr .nm { flex: 0 0 auto; min-height: 48px; padding: 6px 22px; font-size: 17px; font-weight: 800; border-radius: var(--sim-radius-md);
  border: 0; background: var(--sim-accent); color: var(--sim-bg-deep); }
.cr .map { position: relative; width: 100%; border-radius: var(--sim-radius-lg); }
.cr .map > svg { display: block; width: 100%; height: auto; overflow: visible; }
.cr .map > svg .cr-live { pointer-events: none; }
.cr .stop { position: absolute; width: 48px; height: 48px; min-height: 48px; padding: 0; display: grid; place-items: center;
  border: 0; border-radius: 50%; background: transparent; box-shadow: none; }
.cr .stop:active { box-shadow: none; }
.cr .stop span { width: 24px; height: 24px; border-radius: 50%; background: var(--sim-bg-surface);
  border: 4px solid var(--sim-accent); box-shadow: 0 calc(2px * var(--look-lip)) 0 var(--sim-stroke); animation: cr-beat 1.6s ease-in-out infinite; }
.cr .stop[data-bad="1"] span { border-color: var(--sim-bad); background: color-mix(in oklab, var(--sim-bad) 30%, var(--sim-bg-surface)); animation: cr-shake 0.45s ease-in-out 1; }
.cr .stop:focus-visible span { outline: 3px solid var(--sim-label); outline-offset: 3px; }
@keyframes cr-beat { 50% { transform: scale(1.2); } }
@keyframes cr-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-8px); } 40% { transform: translateX(7px); }
  60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
.sim-dom-root--portrait .cr .say-row { padding-right: 56px; gap: 8px; min-height: 40px; }
.sim-dom-root--portrait .cr .say { font-size: 15px; }
.sim-dom-root--portrait .cr .nm { padding: 6px 16px; font-size: 16px; }
@media (prefers-reduced-motion: reduce) { .cr .stop span { animation: none !important; } }
`;

export class CurrentRouteGameScene extends withClock(GameBoard) {
  // the taller map (282) needs a taller landscape frame than the kit 405; 432 still shows at scale 0.95+ at 1280x800
  static HEIGHT = 432;
  static OBJECTIVE = { prompt: { en: 'Steer warm water to Bergen, then bring cold water back.' } };
  static ARIA_LABEL = 'A map of the North Atlantic. Choose the next stop for moving water, first warm water from the Gulf of Mexico to Bergen, then cold water back to the tropics.';

  async setup() {
    await super.setup();
    this._reset();
    mountGame(this, {
      css: CSS, check: false, onResize: () => { if (this._port() !== this._wasPort) this._draw?.(); },
      html: '<div class="gm cr"><div class="gm-head"><p class="kicker" id="cr-k"></p><h2 id="cr-t"></h2></div>'
        + '<div class="say-row"><p class="say" id="cr-s" aria-live="polite"></p><span id="cr-n"></span></div><div class="map" id="cr-m"></div></div>',
    });
    this.root.querySelector('.cr')?.addEventListener('click', (e) => this._click(e));
    this._geo = await loadGlobe().catch(() => null);
    this._draw();
    this.play(RUN);
    this.quill?.speak('Pick the next stop.', 4200);
  }
  _reset() { this._r = 0; this._leg = 0; this._bad = null; this._msg = ''; this._done = false; this._from = 0; }
  resetChallenge() { super.resetChallenge(); this._reset(); this._draw?.(); this.play?.(RUN); }
  _port() { const r = this.root; return !!(r?.classList?.contains('sim-dom-root--portrait') || r?.closest?.('.sim-dom-root--portrait')); }

  /** The live layer sits inside the map svg (map viewBox units), between the land and the pins. */
  clockStage() {
    if (!this._crStage && this.root) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), over = document.createElement('div');
      g.setAttribute('class', 'cr-live');
      const self = this;
      this._crStage = {
        get W() { return self._M?.w ?? 0; }, get H() { return self._M?.h ?? 0; }, get portrait() { return self._port(); },
        live() {
          const slot = self.root?.querySelector?.('#cr-m .cr-slot');
          if (slot && g.parentNode !== slot) { slot.appendChild(g); g.setAttribute('clip-path', 'url(#crm-water)'); }
          return { svg: g, over };
        },
      };
    }
    return this._crStage;
  }
  get live() {
    if (!this._crLive) { const st = this.clockStage(); if (st) this._crLive = liveLayer(st); }
    return this._crLive;
  }
  busy() { return false; }

  /** Route in map px, its cumulative lengths, and the length at each stop. */
  _route(R) {
    const P = R.route.map((ll) => this._map.at(ll)), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { P, cum };
  }
  _upto(rt, s) {
    const out = [rt.P[0]];
    for (let i = 1; i < rt.P.length; i++) {
      if (rt.cum[i] <= s) { out.push(rt.P[i]); continue; }
      const u = (s - rt.cum[i - 1]) / ((rt.cum[i] - rt.cum[i - 1]) || 1);
      if (u > 0.02) out.push([rt.P[i - 1][0] + (rt.P[i][0] - rt.P[i - 1][0]) * u, rt.P[i - 1][1] + (rt.P[i][1] - rt.P[i - 1][1]) * u]);
      break;
    }
    return out;
  }
  _len(r, k) { const R = ROUNDS[r]; return k ? this._route(R).cum[R.legs[k - 1].at] : 0; }

  _click(e) {
    const b = e.target.closest?.('[data-pick]');
    if (!b) return;
    const v = b.dataset.pick, R = ROUNDS[this._r];
    if (v === 'next') { this._r += 1; this._leg = 0; this._msg = ''; this._bad = null; this._from = 0; this._draw(); this.play(RUN); return; }
    if (v === 'finish') { this._done = true; finishGame(this); this._draw(); return; }
    const leg = R.legs[this._leg];
    if (v === 'good') {
      this._from = this._map ? this._len(this._r, this._leg) : 0;
      this._leg += 1; this._bad = null;
      const end = this._leg === R.legs.length;
      this._msg = end ? R.end : `Yes: ${leg.name}. Where next?`;
      if (end) { this.quill?.setExpression?.('happy'); this.quill?.speak?.(this._r === 0 ? 'Bergen!' : 'Full circle!', 2600); }
      this._draw();
      this.play(RUN);
    } else {
      this._bad = Number(v); this._msg = `Try again. ${leg.bad[this._bad].why}`;
      this.quill?.setExpression?.('thinking');
      this._draw();
      this.liveFrame();
    }
  }

  _draw() {
    const root = this.root, m = root?.querySelector?.('#cr-m');
    if (!m) return;
    const P = this._port(), M = P ? PORT : LAND, R = ROUNDS[this._r], end = this._leg === R.legs.length;
    this._wasPort = P; this._M = M;
    this._map = worldMap(this._geo, { x: 0, y: 0, w: M.w, h: M.h, extent: M.extent, id: 'crm' });
    const at = (ll) => this._map.at(ll), ts = M.tag;
    root.querySelector('#cr-k').textContent = `Part ${this._r + 1} of ${ROUNDS.length}`;
    root.querySelector('#cr-t').textContent = R.title;
    // pins: the two book places, the start, every stop reached so far
    let pins = '';
    const gm = at(ROUNDS[0].route[0]), bg = at(BERGEN);
    // the start's name above the pin (over the land to the north), away from both first choices (south-west and east)
    const tw = ts * 0.6 * 14 + 24, pr = M.pin;
    // portrait: higher, above the first right stop, with a short leader down to the pin
    const gy = gm[1] - (P ? 64 : 36), lead = P ? `<path d="M${r1(gm[0])} ${r1(gy + ts * 0.75)}V${r1(gm[1] - pr - 4)}" style="fill:none;stroke:${COL.warm};stroke-width:2.5;stroke-linecap:round"/>` : '';
    if (this._r === 0) pins += pin(gm, COL.warm, pr) + (this._leg === 0 ? lead + tag(Math.max(gm[0] - (P ? 20 : 70), tw / 2 + 6), gy, 'Gulf of Mexico', { size: ts, tone: COL.warm }) : '');
    pins += pin(bg, 'var(--sim-good)', pr) + tag(P ? bg[0] - ts * 1.2 : bg[0] + ts * 3, P ? bg[1] - ts * 1.6 : bg[1] + 2, 'Bergen', { size: ts, tone: 'var(--sim-good)' });
    for (let r = 0; r <= this._r; r++) {
      const Rr = ROUNDS[r], n = r < this._r ? Rr.legs.length : this._leg, col = Rr.kind === 'warm' ? COL.warm : COL.cool;
      for (let i = 0; i < n - (r === 0 && n === Rr.legs.length ? 1 : 0); i++) pins += pin(at(Rr.route[Rr.legs[i].at]), col, pr);
    }
    let svg = `<svg viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Map of the North Atlantic">${this._map.svg}${seaClip(this._map, 'crm')}<g class="cr-slot"></g>${pins}</svg>`;
    let stops = '';
    if (!end && !this._done) {
      const leg = R.legs[this._leg], good = R.route[leg.at];
      const opts = this._leg % 2 ? [['good', good, leg.name], ...leg.bad.map((q, i) => [i, q.at, q.name])] : [...leg.bad.map((q, i) => [i, q.at, q.name]), ['good', good, leg.name]];
      for (const [id, ll, name] of opts) {
        const c = at(ll);
        stops += `<button type="button" class="tap btn stop" data-pick="${id}" data-bad="${this._bad === id ? 1 : 0}" aria-label="Go ${esc(name)}" style="left:calc(${(c[0] / M.w * 100).toFixed(2)}% - 24px);top:calc(${(c[1] / M.h * 100).toFixed(2)}% - 24px)"><span></span></button>`;
      }
    }
    m.innerHTML = svg + stops;
    const sEl = root.querySelector('#cr-s');
    if (this._msg) sEl.textContent = this._msg;
    else sEl.innerHTML = `${P ? '' : `Start: ${esc(R.start)}. `}Tap the next stop. <span class="rule">${esc(R.rule)}</span>`;
    sEl.dataset.bad = this._bad != null ? '1' : '0'; sEl.dataset.good = end ? '1' : '0';
    const n = root.querySelector('#cr-n'), last = this._r + 1 >= ROUNDS.length;
    n.innerHTML = end && !this._done ? `<button type="button" class="tap btn nm" data-pick="${last ? 'finish' : 'next'}">${last ? 'Finish' : 'Next'}</button>` : '';
    this.relayout?.();
    this.liveFrame();
  }

  animate(st, t) {
    if (!this._map) return;
    const L = this.live, u = easeOut(clamp01(t / GROW));
    for (let r = 0; r <= this._r; r++) {
      const R = ROUNDS[r], rt = this._route(R), done = r < this._r;
      const k = done ? R.legs.length : this._leg;
      const to = k ? rt.cum[R.legs[k - 1].at] : 0, from = done ? to : Math.min(this._from, to), s = from + (to - from) * u;
      if (s < 2) continue;
      const pts = this._upto(rt, s), w = this._M === PORT ? 9 : 12;
      current(L, `c${r}`, pts, R.kind, { w, speed: 40, headSize: this._M === PORT ? 0.6 : 0.8, alpha: done ? 0.55 : null, narr: R.kind === 'warm' ? 'drift' : 'cold-current' });
      if (!done && !this._done) {
        // the current head: a soft ring that breathes where the water has got to
        const e = pts[pts.length - 1], rr = (this._M === PORT ? 10 : 13) + Math.sin(t * 3.2) * 2;
        L.attrs(L.shape(`h${r}`, 'circle'), { cx: r1(e[0]), cy: r1(e[1]), r: r1(rr), style: `fill:none;stroke:${R.kind === 'warm' ? COL.warm : COL.cool};stroke-width:3;opacity:0.7` });
      }
    }
  }
  checkObjective() { return this._done ? { ok: true } : null; }
}
