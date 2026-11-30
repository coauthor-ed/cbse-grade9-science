// BeamAngleGameScene - blk-l04-s06. One clear-sky beam of 1000 W for each square metre of beam, with loss in the air left
// out. The learner drags the Sun's height h; ground under one square metre of beam = 1 / sin h; reading on the ground =
// 1000 / that, in W/m2. Five rounds, each a target to hit within 10. Controls: input.ba-h, .ba-next.
import { GameBoard, mountGame, finishGame, onTap } from 'simulations/base/kit/GameFrame.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, COL } from '../shared/EmlFlow.js';

const n1 = (v) => (Math.round(v * 10) / 10).toString();
const rad = (d) => (d * Math.PI) / 180;

const ROUNDS = [
  { place: 'Overhead Sun at the equator, equinox noon', goal: 1000, h: 90 },
  { place: 'Latitude 30 degrees, equinox noon', goal: 870, h: 60 },
  { place: 'Winter noon in Delhi', goal: 620, h: 38 },
  { place: 'Latitude 60 degrees, equinox noon', goal: 500, h: 30 },
  { place: 'Latitude 80 degrees, equinox noon', goal: 170, h: 10 },
];
const TOL = 10;
const CSS = `
.gm.ba { gap: 8px; background: var(--sim-bg-deep); border-radius: 14px; }
.ba-board { display: grid; grid-template-columns: 410px minmax(0, 1fr); gap: 16px; align-items: start; }
.ba-fig { border: var(--sim-border); border-radius: var(--sim-radius-lg); overflow: hidden; box-shadow: 0 var(--sim-lift) 0 var(--sim-stroke); line-height: 0; }
.ba-fig svg { display: block; width: 100%; height: auto; }
.ba-side { display: grid; grid-template-columns: minmax(0, 1fr) 170px; gap: 6px; min-width: 0; align-items: center; }
.ba-side > * { grid-column: 1 / -1; }
.ba-side > .ba-why { grid-column: 1; }
.ba-side > .ba-next { grid-column: 2; }
.sim-dom-root--portrait .ba-side { display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
.ba-q { margin: 0; font: 700 16px/1.25 var(--sim-font); }
.ba-goal { font: 600 22px/1.2 var(--sim-font-display, var(--sim-font)); }
.ba-def { margin: 0; font: 700 15px/1.3 var(--sim-font); color: var(--sim-label-muted); }
.ba-read { display: flex; align-items: baseline; gap: 8px; font: 700 15px/1.2 var(--sim-font); color: var(--sim-label-muted); }
.ba-num { font: 600 36px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); }
.ba-sl { display: flex; align-items: center; gap: 8px; font: 800 15px/1.2 var(--sim-font); min-height: 50px; }
.ba-sl input { flex: 1 1 auto; min-width: 0; height: 50px; }
.ba-area { margin: 0; font: 700 15px/1.25 var(--sim-font); }
.ba-why { margin: 0; min-height: 22px; font: 700 15px/1.3 var(--sim-font); }
.ba-next { min-height: 50px; border: 0; border-radius: var(--sim-radius-md); background: var(--sim-accent); color: var(--sim-bg-surface); font: 800 16px/1 var(--sim-font); box-shadow: 0 var(--sim-lift) 0 color-mix(in oklab, var(--sim-accent) 65%, var(--sim-label)); }
.ba-next[hidden] { display: none; }
.ba-ray { stroke-dasharray: 26 16; animation: ba-run 0.7s linear infinite; }
@keyframes ba-run { to { stroke-dashoffset: -42; } }
@media (prefers-reduced-motion: reduce) { .ba-ray { animation: none; } }
.sim-dom-root--portrait .ba-board { grid-template-columns: minmax(0, 1fr); }
`;

export class BeamAngleGameScene extends GameBoard {
  static HEIGHT = 364;
  static OBJECTIVE = { prompt: { en: 'Move the Sun until the ground receives the sunlight asked for.' } };
  static ARIA_LABEL = 'A game: set the height of the Sun so that one square metre of ground receives the sunlight asked for. Five rounds.';

  async setup() {
    this._i = 0; this._h = 45; this._ok = false; this._done = false;
    await super.setup();
    mountGame(this, { css: CSS, check: false, onResize: () => this._reshape(), html: `<div class="gm ba"><div class="gm-head"><h2>Aim the Sun</h2><p class="sub">Clear sky. Loss in the air is left out.</p></div>
      <div class="ba-board"><div class="ba-fig"></div><div class="ba-side"><p class="ba-q"></p><div class="ba-goal"></div><p class="ba-def">W/m\u00b2 (watts per square metre: the power on each square metre)</p>
      <div class="ba-read"><span class="ba-num"></span><span class="ba-unit">W/m\u00b2 on the ground</span></div>
      <p class="ba-area"></p><label class="ba-sl"><span>Sun's height</span><input class="ba-h" type="range" min="8" max="90" step="1" value="45" aria-label="Height of the Sun in degrees"></label>
      <p class="ba-why" aria-live="polite"></p><button type="button" class="tap btn ba-next" hidden>Next round</button></div></div></div>` });
    const q = (s) => this.root.querySelector(s);
    this._q = q('.ba-q'); this._g = q('.ba-goal'); this._n = q('.ba-num'); this._w = q('.ba-why'); this._f = q('.ba-fig'); this._in = q('.ba-h'); this._nx = q('.ba-next'); this._a = q('.ba-area');
    this._in?.addEventListener('input', () => { if (this._ok) return; this._h = Number(this._in.value); this._show(); });
    if (this._nx) onTap(this._nx, () => this._next());
    this._deal();
  }

  _portrait() { return !!this.root?.closest?.('.sim-dom-root--portrait'); }
  /** Redraw the picture when the phone layout comes or goes (it uses a tighter, larger frame there). */
  _reshape() { const p = this._portrait(); if (p !== this._wasP) { this._wasP = p; if (this._f) this._f.innerHTML = this._draw(); } }
  _power() { return Math.round(1000 * Math.sin(rad(this._h))); }
  _deal() {
    const r = ROUNDS[this._i];
    this._ok = false; this._h = this._i % 2 ? 75 : 20;
    if (this._in) { this._in.value = String(this._h); this._in.disabled = false; }
    if (this._q) this._q.textContent = `Round ${this._i + 1} of ${ROUNDS.length}: ${r.place}`;
    if (this._g) this._g.textContent = `Target: about ${r.goal} W/m\u00b2`;
    if (this._w) this._w.textContent = '';
    if (this._nx) { this._nx.hidden = true; this._nx.textContent = this._i === ROUNDS.length - 1 ? 'Finish' : 'Next round'; }
    this._show();
  }
  _show() {
    const p = this._power(), r = ROUNDS[this._i];
    if (this._n) this._n.textContent = String(p);
    this._wasP = this._portrait();
    if (this._f) this._f.innerHTML = this._draw();
    const k = 1 / Math.sin(rad(this._h));
    if (this._a) this._a.textContent = `Sun at ${this._h}\u00b0: 1 m\u00b2 of beam covers ${k.toFixed(2)} m\u00b2 of ground`;
    if (!this._ok && Math.abs(p - r.goal) <= TOL) {
      this._ok = true;
      if (this._in) this._in.disabled = true;
      if (this._w) this._w.textContent = `Yes: 1000 W/m\u00b2 of beam shared over ${k.toFixed(2)} m\u00b2 of ground.`;
      if (this._nx) this._nx.hidden = false;
      this.quill?.perform?.('hop');
    }
    this.relayout?.();
  }
  _next() {
    if (!this._ok) return;
    if (this._i < ROUNDS.length - 1) { this._i += 1; this._deal(); return; }
    this._done = true;
    finishGame(this);
  }
  // the Sun (EmlFlow sun) at the chosen height; a band of parallel rays, dashes moving from the Sun to the ground
  // (soil with grass); the footprint of 1 square metre of beam as a bright bar on the ground; the ground warms in
  // colour with the share of the beam each square metre gets (sin of the height)
  _draw() {
    // phone: a tighter frame round the beam, so the same picture shows about 1.3 times larger
    const P = this._portrait(), W = P ? 380 : 500, H = P ? 262 : 300, gy = P ? 204 : 236, h = this._h, a = rad(h), cx = P ? 168 : 236, L = P ? 268 : 300;
    const ux = Math.cos(a), uy = Math.sin(a), bw = 44, foot = bw / uy, share = uy;
    const sx = cx + ux * L * 0.56, sy = gy - uy * L * 0.56;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="A band of sunlight from the Sun at ${h} degrees lands on the ground; the bright bar shows the ground one square metre of beam covers.">`;
    s += sky({ W, horizon: gy + 6, id: 'ba', stars: false });
    s += Cast.soilBox(-4, gy, W + 8, H - gy + 4, { id: 'bas', roots: false, narr: 'ground' });
    s += `<rect x="0" y="${gy}" width="${W}" height="${H - gy}" style="fill:${COL.heat};opacity:${n1(0.06 + 0.42 * share * share)}"/>`;
    s += Cast.grassClump(40, gy + 4, 20) + Cast.grassClump(W - 50, gy + 4, 18) + Cast.grassClump(120, gy + 6, 14);
    const A = [sx + uy * bw / 2, sy + ux * bw / 2], B = [sx - uy * bw / 2, sy - ux * bw / 2];   // the two edges of the beam, parallel
    const fa = cx - foot / 2, fb = cx + foot / 2;
    // the beam: a pale band, then five rays as moving dashes
    s += `<path d="M${n1(A[0])} ${n1(A[1])}L${n1(fb)} ${gy}H${n1(fa)}L${n1(B[0])} ${n1(B[1])}Z" style="fill:${COL.band}"/>`;
    for (let i = 0; i < 5; i++) {
      const u = i / 4, x0 = B[0] + (A[0] - B[0]) * u, y0 = B[1] + (A[1] - B[1]) * u, x1 = fa + (fb - fa) * u;
      s += `<path d="M${n1(x0)} ${n1(y0)}L${n1(x1)} ${gy}" style="fill:none;stroke:${COL.rayRim};stroke-width:6;stroke-linecap:round;opacity:0.45"/>`;
      s += `<path class="ba-ray" d="M${n1(x0)} ${n1(y0)}L${n1(x1)} ${gy}" style="fill:none;stroke:${COL.ray};stroke-width:3.6;stroke-linecap:round;animation-delay:${-i * 0.13}s"/>`;
    }
    // footprint of 1 square metre of beam: a bright bar on the ground with a warm glow under it
    s += `<ellipse cx="${n1(cx)}" cy="${gy + 4}" rx="${n1(foot / 2 + 10)}" ry="9" style="fill:${COL.warm};opacity:${n1(0.2 + 0.5 * share)}"/>`;
    s += `<rect x="${n1(fa)}" y="${gy - 3}" width="${n1(foot)}" height="10" rx="5" style="fill:${COL.sunLit};stroke:${COL.rayRim};stroke-width:2.5"/>`;
    // the reading sits in the calm sky at the top left (the beam always comes from the right), a leader down to the bar
    // (two lines, so it stays narrow and clear of an overhead beam)
    const ts = P ? 24 : 22, pw = 9 * ts * 0.56 + 26, ph = ts * 2.6, px = 10, py = 10;
    s += `<path d="M${n1(px + pw * 0.5)} ${n1(py + ph)}L${n1(fa + 4)} ${gy - 6}" style="fill:none;stroke:${COL.rim};stroke-width:2.5;stroke-dasharray:5 6;stroke-linecap:round"/>`
      + `<circle cx="${n1(fa + 4)}" cy="${gy - 6}" r="4" style="fill:${COL.rim}"/>`
      + `<rect x="${px}" y="${py + 3}" width="${n1(pw)}" height="${n1(ph)}" rx="${n1(ts * 0.7)}" style="fill:${COL.rim};opacity:0.6"/>`
      + `<rect x="${px}" y="${py}" width="${n1(pw)}" height="${n1(ph)}" rx="${n1(ts * 0.7)}" style="fill:var(--sim-bg-surface);stroke:${COL.rim};stroke-width:2.5"/>`
      + `<text x="${n1(px + pw / 2)}" y="${n1(py + ts * 1.08)}" text-anchor="middle" style="font:700 ${ts}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${(1 / share).toFixed(2)} m&#178;</text>`
      + `<text x="${n1(px + pw / 2)}" y="${n1(py + ts * 2.18)}" text-anchor="middle" style="font:600 ${ts}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">of ground</text>`;
    s += sun(Math.round(Math.min(W - 36, sx + ux * 26)), Math.round(Math.max(34, sy - uy * 26)), P ? 26 : 24, { id: "ba", W });
    return `${s}</svg>`;
  }
  checkObjective() { return this._done ? { ok: true } : null; }
}
