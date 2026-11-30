// AirJobScene - blk-l05-s01 (2 beats) and blk-l05-s02 (predict setup). One hill town at seven in the morning: hills
// behind, a terrace with a mud house, a concrete house, a small temple with a bell, and a person on the road.
// Air on (b0): blue sky with light scattering in it (moving specks), the bell swings and sound rings spread to the
// person, breath puffs, a thin UV band mostly stopped high up. Air off (b1, and the chip): black sky with stars, the
// bell still swings but no rings leave it, no breath, UV dashes reach the ground. Predict setup: the same town with
// no air (black sky, lit ground) and a thermometer reading "?": no answer, no hot or cold colouring.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, keep, uvRays, soundRings, puffs, COL } from '../shared/EmlFlow.js';

const ON = 0, OFF = 1, SETUP = 2;
const RUN = 16;
const MAP = [[{ idx: ON, dwellMs: null }], [{ idx: OFF, dwellMs: null }]];
const SET = [[{ idx: SETUP, dwellMs: null }]];
const f = (v) => (Math.round(v * 10) / 10).toString();
// no air: the same EmlFlow sun() disc with its glow, halo rings and rays cut away (a bare disc on a black sky)
const bareSun = (x, y, r, o) => {
  const s = sun(x, y, r, { ...o, rays: false }), i = s.indexOf(`<circle cx="${x}" cy="${y + r * 0.06}"`);
  return i < 0 ? s : `<g data-narr="${o.narr ?? 'sun'}">` + s.slice(i);
};
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const BRASS = 'color-mix(in oklab, var(--sim-warning) 62%, var(--sim-strata-3))';
const STONE = Cast.mixc(Cast.LAND.sand, Cast.LAND.stone, 55);
const ROOF = Cast.mixc(Cast.LAND.clay, 'var(--sim-series-6)', 70);

const CSS = Cast.CAST_CSS + `
.aj-row { display: flex; justify-content: center; gap: 14px; padding: 4px 0 10px; }
.aj-chip { min-height: 52px; min-width: 128px; padding: 4px 18px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.aj-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.aj-chip:active { transform: translateY(3px); box-shadow: 0 calc(2px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.aj-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class AirJobScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 2: MAP, 0: SET, 1: SET, [Number.MAX_SAFE_INTEGER]: SET };
  static WIDTH = 580;
  static HEIGHT = 452;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 532;
  static CONTROLS = [];
  static ARIA_LABEL = 'A hill town in the morning. With air the sky is blue, a temple bell is heard and a person breathes. With the air off the sky is black with stars, the bell swings without a sound, there is nothing to breathe and more ultraviolet rays reach the ground.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 430 : 350; }

  async setup() {
    this._air = true;
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-air]');
      if (!b || !this.root.contains(b) || this.stepIndex === SETUP) return;
      const air = b.dataset.air === 'on';
      if (air === this._air) return;
      this._air = air;
      if (!air && !this._found) { this._found = true; this.after(0.6, () => this.celebrate?.()); }
      this.clockReset?.(); this.play(RUN);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); this.sprites?.remove(); super.destroy(); }

  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, Number.MAX_SAFE_INTEGER);
    return super.onBeatChange(beat, count);
  }
  enter(step) { this._air = step === ON; this._found = step === OFF; this.play(RUN); }
  busy() { return false; }

  repaint() {
    super.repaint();
    this.sprites?.paint((ctx, c) => this._life(ctx, c));
  }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, GY = H - (p ? 118 : 96), gy = GY + 14;
    const ts = p ? 0.7 : 0.78, tx = W * (p ? 0.6 : 0.55);
    const px = W * (p ? 0.89 : 0.82), ph = p ? 92 : 100;
    return { W, H, p, GY, gy, ts, tx, px, ph, sun: { x: p ? 54 : 70, y: p ? 54 : 62, r: p ? 28 : 34 },
      mud: { x: W * (p ? 0.11 : 0.1), s: p ? 0.48 : 0.62 }, con: { x: W * (p ? 0.27 : 0.255), s: p ? 0.4 : 0.5 },
      uvTo: [W * (p ? 0.42 : 0.42), GY + 30] };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, GY, gy } = G, setup = this.stepIndex === SETUP, air = this._air && !setup;
    this.G = G;
    let s = `<defs><clipPath id="ajClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="ajBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade('var(--sim-sky-day)', 78)}"/><stop offset="0.7" style="stop-color:var(--sim-sky-day)"/><stop offset="1" style="stop-color:${glossOf('var(--sim-sky-day)', 50)}"/></linearGradient>`
      + `<linearGradient id="ajBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade(COL.night, 30)}"/><stop offset="1" style="stop-color:${shade('var(--sim-sea-deep)', 30)}"/></linearGradient>`
      + `<linearGradient id="ajGround" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${glossOf(Cast.LAND.grass, 82)}"/><stop offset="0.35" style="stop-color:${Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 60)}"/><stop offset="1" style="stop-color:${shade(Cast.LAND.soil, 80)}"/></linearGradient></defs>`
      + `<g clip-path="url(#ajClip)">`;
    // sky: the kit sky gives the Sun's glow; over it a blue morning sky (air) or a black sky with stars (no air)
    s += sky({ W, horizon: GY + 10, id: 'aj', stars: false });
    s += `<g data-narr="sky"><rect width="${W}" height="${GY + 10}" style="fill:url(#${air ? 'ajBlue' : 'ajBlack'})"/>`;
    if (!air) for (let i = 0; i < (p ? 34 : 52); i++) {
      const x = hs(i, 2) * W, y = hs(i, 5) * (GY - 120), r = 0.9 + hs(i, 7) * 1.7;
      s += `<circle cx="${f(x)}" cy="${f(y + 6)}" r="${f(r)}" style="fill:${COL.sunLit};opacity:${f(0.55 + hs(i, 9) * 0.45)}"/>`;
    }
    s += '</g>' + (air ? sun(G.sun.x, G.sun.y, G.sun.r, { id: 'aj', W }) : bareSun(G.sun.x, G.sun.y, G.sun.r, { id: 'aj', W }));
    // hills behind the town
    s += Cast.landscape({ kind: 'slope', x: -40, y: GY - (p ? 150 : 132), w: W + 80, h: p ? 192 : 172, id: 'ajh', seed: 3 }).svg;
    s += this._terrace(G);
    s += `<g data-narr="houses">${Cast.mudHouse(G.mud.x, gy, G.mud.s)}${Cast.concreteHouse(G.con.x, gy + 2, G.con.s)}`
      + `${p ? '' : Cast.tree(W * 0.37, gy - 2, 66, { kind: 'broadleaf', seed: 7 })}</g>`;
    s += this._temple(G);
    if (setup) s += Cast.thermometer(G.px, gy - 132, 124, 0.5);
    s += '</g>';
    return { svg: s, over: this._tags(G, setup, air), head: setup ? '' : this._chips() };
  }

  _chips() {
    const b = (id, label, on) => `<button type="button" class="tap btn aj-chip" data-air="${id}" aria-pressed="${on}">${label}</button>`;
    return `<div class="aj-row">${b('on', 'Air on', this._air)}${b('off', 'Air off', !this._air)}</div>`;
  }

  // the terrace the town stands on: grass lip, soil body lit at the left, a dirt lane to the temple, stones
  _terrace(G) {
    const { W, H, GY, gy, tx } = G, L = Cast.LAND;
    const top = `M-4 ${GY + 6}Q${f(W * 0.3)} ${GY - 4} ${f(W * 0.6)} ${GY + 2}T${W + 4} ${GY}`;
    let s = `<g class="ec-land" data-narr="ground"><path d="${top}L${W + 4} ${H + 4}L-4 ${H + 4}Z" style="fill:url(#ajGround);stroke:${shade(L.grass, 60)};stroke-width:2.5"/>`;
    s += `<path d="${top}" style="fill:none;stroke:${glossOf(L.grass, 70)};stroke-width:9;stroke-linecap:round"/>`;
    s += `<path d="${top}" style="fill:none;stroke:${shade(L.grass, 72)};stroke-width:2;transform:translateY(6px)"/>`;
    // the lane: from the front edge up to the temple steps, widening towards the viewer
    const lane = `M${f(tx - 26)} ${gy + 2}C${f(tx - 40)} ${f(gy + 30)} ${f(tx - 120)} ${f(H - 30)} ${f(tx - 150)} ${H + 4}L${f(tx - 40)} ${H + 4}C${f(tx - 40)} ${f(H - 40)} ${f(tx + 6)} ${f(gy + 30)} ${f(tx + 26)} ${gy + 2}Z`;
    s += `<path d="${lane}" style="fill:${Cast.mixc(L.sand, L.soil, 70)};stroke:${shade(L.soil, 70)};stroke-width:2.5"/>`;
    s += `<path d="M${f(tx - 18)} ${gy + 8}C${f(tx - 28)} ${f(gy + 34)} ${f(tx - 90)} ${f(H - 30)} ${f(tx - 112)} ${H}" style="fill:none;stroke:${glossOf(L.sand, 60)};stroke-width:4;opacity:0.7"/>`;
    for (let i = 0; i < 9; i++) {
      const x = W * (0.04 + hs(i, 11) * 0.92), y = gy + 18 + hs(i, 13) * (H - gy - 26), r = 4 + hs(i, 17) * 5;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.4)}" ry="${f(r)}" style="fill:${L.stone};stroke:${shade(L.stone, 60)};stroke-width:1.5"/>`
        + `<ellipse cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.35)}" rx="${f(r * 0.6)}" ry="${f(r * 0.35)}" style="fill:${glossOf(L.stone, 55)}"/>`;
    }
    for (let i = 0; i < 7; i++) s += Cast.grassClump(W * (0.03 + i * 0.15 + hs(i, 3) * 0.05), GY + 8 + hs(i, 4) * 4, 16 + hs(i, 6) * 8);
    return s + '</g>';
  }

  // a small hill temple: stepped plinth, four pillars (two in front), dark shrine, lintel, pitched roof lit on the
  // left and shaded on the right, a side roof plane going back, a brass finial. The bell hangs from the lintel (live).
  _temple(G) {
    const { tx: x, gy, ts: k } = G, L = Cast.LAND, d = 22 * k;
    const p0 = gy - 10 * k, p1 = p0 - 9 * k, colTop = p1 - 82 * k, lin = colTop - 12 * k, apex = lin - 58 * k;
    const rect = (x0, y0, w, h, col, r = 2) => `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" rx="${r}" style="fill:${col};stroke:${shade(col, 58)};stroke-width:2.2"/>`;
    let s = Cast.shadow(x + d / 2, gy, 170 * k);
    // side plane of the plinth and the walls going back
    s += `<path d="M${f(x + 76 * k)} ${f(gy)}L${f(x + 76 * k + d)} ${f(gy - d * 0.5)}L${f(x + 76 * k + d)} ${f(lin - d * 0.5)}L${f(x + 60 * k)} ${f(lin)}Z" style="fill:${shade(STONE, 70)};stroke:${shade(STONE, 55)};stroke-width:2"/>`;
    s += rect(x - 76 * k, p0, 152 * k, gy - p0, shade(STONE, 92)) + rect(x - 66 * k, p1, 132 * k, p0 - p1, STONE);
    s += `<path d="M${f(x - 64 * k)} ${f(p1 + 2)}H${f(x + 64 * k)}" style="stroke:${glossOf(STONE, 60)};stroke-width:3;stroke-linecap:round"/>`;
    // the shrine behind the pillars, dark inside, a lamp niche
    s += rect(x - 54 * k, colTop, 108 * k, p1 - colTop, shade(STONE, 55), 1);
    s += `<path d="M${f(x - 14 * k)} ${f(p1)}V${f(p1 - 40 * k)}Q${f(x)} ${f(p1 - 56 * k)} ${f(x + 14 * k)} ${f(p1 - 40 * k)}V${f(p1)}Z" style="fill:${shade(STONE, 35)}"/>`;
    s += `<circle cx="${f(x)}" cy="${f(p1 - 12 * k)}" r="${f(4 * k)}" style="fill:var(--sim-warning)"/>`;
    // pillars: lit left edge, shaded right edge, capital and base
    for (const cx of [x - 58 * k, x - 36 * k, x + 36 * k, x + 58 * k]) {
      const w = (Math.abs(cx - x) > 50 * k ? 13 : 9) * k;
      s += rect(cx - w / 2, colTop, w, p1 - colTop, Math.abs(cx - x) > 50 * k ? glossOf(STONE, 88) : STONE, 1);
      s += `<path d="M${f(cx + w * 0.22)} ${f(colTop + 4)}V${f(p1 - 4)}" style="stroke:${shade(STONE, 78)};stroke-width:${f(w * 0.35)}"/>`;
      s += rect(cx - w * 0.85, colTop - 2, w * 1.7, 7 * k, STONE, 1) + rect(cx - w * 0.8, p1 - 6 * k, w * 1.6, 6 * k, STONE, 1);
    }
    s += rect(x - 70 * k, lin, 140 * k, colTop - lin + 2, Cast.mixc(L.bark, STONE, 55), 2);
    // roof: front gable split lit / shade, side plane back to the right, tile lines, eave
    const eL = [x - 84 * k, lin + 2], eR = [x + 84 * k, lin + 2], A = [x, apex];
    s += `<path d="M${f(A[0])} ${f(A[1])}L${f(A[0] + d)} ${f(A[1] - d * 0.5)}L${f(eR[0] + d)} ${f(eR[1] - d * 0.5)}L${f(eR[0])} ${f(eR[1])}Z" style="fill:${shade(ROOF, 62)};stroke:${shade(ROOF, 45)};stroke-width:2.2;stroke-linejoin:round"/>`;
    s += `<path d="M${f(A[0])} ${f(A[1])}L${f(eL[0])} ${f(eL[1])}H${f(A[0])}Z" style="fill:${glossOf(ROOF, 82)}"/>`;
    s += `<path d="M${f(A[0])} ${f(A[1])}L${f(eR[0])} ${f(eR[1])}H${f(A[0])}Z" style="fill:${shade(ROOF, 84)}"/>`;
    let tl = ''; for (let i = 1; i < 6; i++) { const u = i / 6; tl += `M${f(A[0] + (eL[0] - A[0]) * u)} ${f(A[1] + (eL[1] - A[1]) * u)}L${f(A[0] + (eR[0] - A[0]) * u)} ${f(A[1] + (eR[1] - A[1]) * u)}`; }
    s += `<path d="${tl}" style="fill:none;stroke:${shade(ROOF, 60)};stroke-width:2;opacity:0.6"/>`;
    s += `<path d="M${f(A[0])} ${f(A[1])}L${f(eL[0])} ${f(eL[1])}H${f(eR[0])}Z" style="fill:none;stroke:${shade(ROOF, 48)};stroke-width:3;stroke-linejoin:round"/>`;
    s += `<path d="M${f(eL[0] - 4)} ${f(eL[1] + 3)}H${f(eR[0] + 4)}" style="stroke:${shade(ROOF, 55)};stroke-width:${f(7 * k)};stroke-linecap:round"/>`;
    s += `<path d="M${f(A[0] - 2)} ${f(A[1] + 6)}L${f(eL[0] + 10)} ${f(eL[1] - 4)}" style="stroke:${glossOf(ROOF, 55)};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`;
    // brass finial (kalash): pot, neck, tip
    s += `<path d="M${f(x)} ${f(apex + 4)}V${f(apex - 8 * k)}" style="stroke:${shade(BRASS, 60)};stroke-width:3"/>`
      + `<circle cx="${f(x)}" cy="${f(apex - 15 * k)}" r="${f(9 * k)}" style="fill:${BRASS};stroke:${shade(BRASS, 55)};stroke-width:2"/>`
      + `<circle cx="${f(x - 3 * k)}" cy="${f(apex - 18 * k)}" r="${f(3 * k)}" style="fill:${glossOf(BRASS, 40)}"/>`
      + `<path d="M${f(x - 4 * k)} ${f(apex - 23 * k)}L${f(x)} ${f(apex - 36 * k)}L${f(x + 4 * k)} ${f(apex - 23 * k)}Z" style="fill:${BRASS};stroke:${shade(BRASS, 55)};stroke-width:1.8"/>`;
    G.bell = { x, y: colTop + 2, k, apex };
    return `<g class="ec-land" data-narr="bell">${s}</g>`;
  }

  _tags(G, setup, air) {
    const { W, p, gy, px, ph, tx, ts } = G, t = [];
    const fit = (x, text) => { const h = (text.length * 14.5 + 30) / 2; return Math.max(h + 8, Math.min(W - h - 8, x)); };
    const T = (x, y, text, side, o) => Cast.tagBeside(fit(x, text), y, text, side, o);
    if (setup) {
      t.push(Cast.tagBeside(px, gy - 136, '?', 'above', { gap: 4 }));   // above the thermometer, off the temple roof
      return t.join('');
    }
    const apex = G.bell?.apex ?? gy - 170 * ts;
    t.push(T(W * (p ? 0.64 : 0.7), 22, air ? 'Blue sky' : 'Black sky', 'below', { gap: -6 }));
    // portrait: right of the temple roof, clear of the UV band and its pass ray (they fall on the left half)
    if (p) t.push(Cast.tagBeside(W - 8, apex - 30 * ts, air ? 'Bell heard' : 'No sound', 'left', { gap: 0 }));
    else t.push(T(tx, apex - 34 * ts, air ? 'Bell heard' : 'No sound', 'above', { gap: 0 }));
    const by = p ? G.H - 34 : gy + 40;
    t.push(T(p ? W - 150 : px - 30, by, air ? 'Air to breathe' : 'Nothing to breathe', 'below', { gap: -18 }));
    if (!air) {
      const [ux, uy] = G.uvTo;
      t.push(p ? Cast.tagBeside(G.sun.x + 100, 118, 'More UV', 'right', { gap: 0 }) : Cast.tagBeside(ux - 58, uy + 36, 'More UV', 'left', { gap: 0 }));
    }
    return t.join('');
  }

  // the person on the road, facing the temple: one fixed pose
  _life(ctx, c) {
    const G = this.G;
    if (!G || this.stepIndex === SETUP) return;
    const sk = Cast.person(ctx, c, { x: G.px, y: G.gy + 6 }, 'adult', { h: G.ph, facing: -1, i: 1 });
    this._headAt = sk?.anchors?.head ?? null;
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const t = L.t, setup = this.stepIndex === SETUP, air = this._air && !setup, { W, p, GY } = G;
    // light scattered by the air: soft pale specks drifting in the blue sky
    const sc = L.shape('scatter', 'g');
    L.attrs(sc, { 'data-narr': 'sky', style: `opacity:${air ? 1 : 0}` });
    for (let i = 0; i < (p ? 12 : 18); i++) {
      const x = hs(i, 21) * W + Math.sin(t * 0.7 + i) * 10, y = 20 + hs(i, 23) * (GY - 150) + Math.cos(t * 0.5 + i * 1.7) * 6;
      const a = 0.35 + 0.35 * Math.sin(t * 1.6 + i * 2.1);
      L.attrs(L.shape(`sp${i}`, 'circle', { parent: sc }), { cx: f(x), cy: f(y), r: f(2.6 + hs(i, 25) * 2.4), style: `fill:${glossOf('var(--sim-sky-day)', 22)};opacity:${f(Math.max(0.1, a))}` });
    }
    // UV from the Sun: with air a thin band, mostly stopped high up; with no air a strong band down to the ground
    if (!setup) {
      const from = [G.sun.x + G.sun.r * 0.9, G.sun.y + G.sun.r * 0.9];
      if (air) uvRays(L, 'uv', from, G.uvTo, { n: 3, w: 26, pass: 0.34, stopY: from[1] + (G.uvTo[1] - from[1]) * 0.32, narr: { rays: 'uv', pass: 'uv', band: 'uv' } });
      else uvRays(L, 'uv', from, G.uvTo, { n: p ? 4 : 6, w: p ? 30 : 70, pass: 1, narr: { rays: 'uv', pass: 'uv', band: 'uv' } });
    }
    // the bell swings (with or without air); sound rings only with air
    const B = G.bell;
    if (B) {
      const k = B.k, ang = Math.sin(t * 2.6) * 16, bl = BRASS;
      const body = `<path d="M0 0V${f(14 * k)}" style="stroke:${shade(bl, 50)};stroke-width:${f(3 * k)}"/>`
        + `<path d="M${f(-13 * k)} ${f(38 * k)}Q${f(-12 * k)} ${f(14 * k)} 0 ${f(14 * k)}Q${f(12 * k)} ${f(14 * k)} ${f(13 * k)} ${f(38 * k)}Q${f(16 * k)} ${f(41 * k)} ${f(17 * k)} ${f(43 * k)}H${f(-17 * k)}Q${f(-16 * k)} ${f(41 * k)} ${f(-13 * k)} ${f(38 * k)}Z" style="fill:${bl};stroke:${shade(bl, 52)};stroke-width:2.4;stroke-linejoin:round"/>`
        + `<path d="M${f(4 * k)} ${f(18 * k)}Q${f(10 * k)} ${f(26 * k)} ${f(11 * k)} ${f(39 * k)}" style="fill:none;stroke:${shade(bl, 72)};stroke-width:${f(5 * k)};opacity:0.7"/>`
        + `<path d="M${f(-6 * k)} ${f(20 * k)}Q${f(-9 * k)} ${f(28 * k)} ${f(-9 * k)} ${f(36 * k)}" style="fill:none;stroke:${glossOf(bl, 40)};stroke-width:${f(3.5 * k)};stroke-linecap:round"/>`
        + `<circle cx="0" cy="${f(46 * k)}" r="${f(4.5 * k)}" style="fill:${shade(bl, 55)}"/>`;
      L.attrs(L.shape('bell', 'g', { html: body }), { 'data-narr': 'bell', transform: `translate(${f(B.x)} ${f(B.y)}) rotate(${f(ang)})` });
      const rg = L.shape('rings', 'g');
      L.attrs(rg, { style: `opacity:${air ? 1 : 0}` });
      if (air) soundRings(L, 'ring', B.x + 20 * k, B.y + 30 * k, { r: Math.max(80, G.px - B.x - 30), m: 3, arc: [-38, 38], dot: false, period: 1.8, narr: 'bell' });
      else soundRings(L, 'ring', B.x, B.y + 30 * k, { on: false, dot: false, narr: 'bell' });
    }
    // breath puffs from the person's mouth, drifting towards the temple
    if (air) {
      const hd = this._headAt ?? { x: G.px - 4, y: G.gy + 6 - G.ph * 0.86, r: G.ph * 0.08 };
      puffs(L, 'breath', hd.x - hd.r * 1.1, hd.y + hd.r * 0.35, { dir: [-1, -0.3], d: p ? 46 : 60, s: p ? 0.7 : 0.85, period: 2.4, narr: 'breath' });
    } else puffs(L, 'breath', -100, -100, { m: 0, narr: 'breath' });
  }
}
