// AirlessGroundScene - blk-l05-s02b (2 beats), the answer to the predict. b0: a Moon-like ground under a black sky
// (no air). Day / Night chips: by day a band of sunlight lands and the ground glows hot, the thermometer reads "above
// 100 C"; by night stars, the ground blue-cold, "below -100 C". A small side panel gives the Earth today as one number
// (average about 15 C), never a day or a night value for the Earth. b1: two ground strips. No air: heat lines rise
// from the ground straight out to space. With air: a thin air layer; part of the lines stop at it and turn back to the
// ground, the rest leave. Thermometers: about -18 C (no air) and about 15 C (today). What-if: param air (1 | 0)
// switches b1 to one wide strip of that kind; outcome({ air }) -> { avgTemp }.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, tag, keep, sunBand, heatToSpace, COL } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const DEG = '&#176;C';
const REG = Cast.mixc(Cast.LAND.stone, Cast.LAND.rock, 60);   // grey moon ground

const CSS = Cast.CAST_CSS + `
.ag-row { display: flex; justify-content: center; gap: 14px; padding: 4px 0 10px; }
.ag-chip { min-height: 52px; min-width: 120px; padding: 4px 18px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.ag-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.ag-chip:active { transform: translateY(3px); }
.ag-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class AirlessGroundScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 452;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 522;
  static CONTROLS = [];
  static ARIA_LABEL = 'Ground with no air under a black sky. By day the Sun heats it above 100 degrees Celsius; at night it falls below minus 100. The Earth today averages about 15 degrees. With no air the heat from the ground goes straight to space; with air part of it is held back, so the Earth is about 15 degrees instead of about minus 18.';

  static WORLDS = {
    withAir: { label: { en: 'Earth with air' }, params: { air: 1 } },
    noAir: { label: { en: 'Earth with no air' }, params: { air: 0 } },
  };
  /** Pure: the Earth's average temperature with air (1) or with none (0), in degrees C (the text's numbers). */
  static outcome({ air } = {}) { return { avgTemp: Number(air) === 0 ? -18 : 15 }; }

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 420 : 350; }

  async setup() {
    this._day = true; this._world = null;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-tod]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 0) return;
      const day = b.dataset.tod === 'day';
      if (day === this._day) return;
      this._day = day;
      this.clockReset?.(); this.play(RUN);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._day = true; this.play(RUN); }
  busy() { return false; }

  applyWorldParams(p = {}) {
    if (p.air != null && Number.isFinite(Number(p.air))) this._world = Number(p.air) ? 1 : 0;
    this.clockReset?.(); this.play(RUN);
    this.repaint();
  }
  worldValues() {
    const air = this._world ?? 1;
    return { ...super.worldValues(), air, ...AirlessGroundScene.outcome({ air }) };
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait;
    this.G = { W, H, p };
    let s = `<defs><clipPath id="agClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="agBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade(COL.night, 30)}"/><stop offset="1" style="stop-color:${shade('var(--sim-sea-deep)', 32)}"/></linearGradient>`
      + `<linearGradient id="agBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade('var(--sim-sky-day)', 80)}"/><stop offset="1" style="stop-color:${glossOf('var(--sim-sky-day)', 55)}"/></linearGradient>`
      + `<linearGradient id="agAir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-sky-day);stop-opacity:0.15"/><stop offset="0.25" style="stop-color:var(--sim-sky-day);stop-opacity:0.5"/><stop offset="1" style="stop-color:${glossOf('var(--sim-sky-day)', 60)};stop-opacity:0.85"/></linearGradient></defs>`
      + `<g clip-path="url(#agClip)">` + sky({ W, horizon: H, id: 'ag', stars: false })
      + `<rect width="${W}" height="${H}" style="fill:url(#agBlack)"/>`;
    const out = this.stepIndex === 0 ? this._moon(W, H, p) : this._strips(W, H, p);
    s += out.svg + '</g>';
    return { svg: s, over: '', head: this.stepIndex === 0 ? this._chips() : '' };
  }

  _chips() {
    const b = (id, label, on) => `<button type="button" class="tap btn ag-chip" data-tod="${id}" aria-pressed="${on}">${label}</button>`;
    return `<div class="ag-row">${b('day', 'Day', this._day)}${b('night', 'Night', !this._day)}</div>`;
  }

  _stars(x0, w, h, n, seed, a = 1) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${f(x0 + hs(i, seed) * w)}" cy="${f(6 + hs(i, seed + 2) * h)}" r="${f(0.9 + hs(i, seed + 4) * 1.6)}" style="fill:${COL.sunLit};opacity:${f(a * (0.5 + hs(i, seed + 6) * 0.5))}"/>`;
    return s;
  }

  // ------------------------------------------------------------ beat 0: the Moon-like ground, day or night
  _moon(W, H, p) {
    const GY = p ? 262 : 214, day = this._day;
    const g = { GY, sun: { x: p ? 56 : 82, y: p ? 64 : 72, r: p ? 28 : 34 }, land: [W * (p ? 0.4 : 0.42), GY + (p ? 44 : 40)],
      th: { x: W - (p ? 52 : 80), y: GY - (p ? 136 : 90), h: p ? 150 : 122 } };
    this.G = { ...this.G, ...g, step: 0 };
    let s = `<g data-narr="sky">${this._stars(0, W, GY - 30, day ? 24 : 60, 3, day ? 0.6 : 1)}</g>`;
    if (day) s += sun(g.sun.x, g.sun.y, g.sun.r, { id: 'ag', W, rays: false });
    s += `<g data-narr="moon">` + this._regolith(W, H, GY, day ? 'hot' : 'cold');
    const lvl = day ? 0.93 : 0.05;
    s += Cast.thermometer(g.th.x, g.th.y, g.th.h, lvl, { narr: 'moon' });
    s += tag(W - 8, GY + (p ? 70 : 62), day ? `above 100 ${DEG}` : `below -100 ${DEG}`, { size: p ? 24 : 26, align: 'right', tone: day ? COL.heat : COL.cool, w: (day ? 12 : 13) * (p ? 12.6 : 13.6) });
    s += tag(p ? 10 : 14, H - 30, 'The Moon: no air', { size: p ? 24 : 26, align: 'left', w: 16 * (p ? 12 : 13) });
    s += '</g>' + this._earthPanel(W, p);
    return { svg: s };
  }

  // grey ground with low ridges, craters and stones; hot (warm glow) or cold (blue) tint
  _regolith(W, H, GY, mode) {
    const L = Cast.LAND, r1 = shade(REG, 88), lit = glossOf(REG, 78);
    let s = `<g class="ec-land">`;
    // far ridges
    s += `<path d="M-4 ${GY + 4}Q${f(W * 0.12)} ${GY - 26} ${f(W * 0.28)} ${GY - 8}T${f(W * 0.6)} ${GY - 14}T${W + 4} ${GY - 4}V${GY + 20}H-4Z" style="fill:${shade(REG, 74)};stroke:${shade(REG, 55)};stroke-width:2"/>`;
    s += `<path d="M${f(W * 0.03)} ${GY - 4}Q${f(W * 0.12)} ${GY - 24} ${f(W * 0.2)} ${GY - 12}" style="fill:none;stroke:${lit};stroke-width:3;stroke-linecap:round;opacity:0.7"/>`;
    // the near plain, lit at the left
    s += `<defs><linearGradient id="agReg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${lit}"/><stop offset="0.5" style="stop-color:${REG}"/><stop offset="1" style="stop-color:${r1}"/></linearGradient></defs>`;
    s += `<path d="M-4 ${GY + 8}Q${f(W * 0.5)} ${GY - 4} ${W + 4} ${GY + 10}V${H + 4}H-4Z" style="fill:url(#agReg);stroke:${shade(REG, 55)};stroke-width:2.5"/>`;
    // craters: dark bowl, shaded far wall, lit near rim
    for (let i = 0; i < 7; i++) {
      const x = W * (0.06 + hs(i, 31) * 0.86), y = GY + 22 + hs(i, 33) * (H - GY - 44), rx = 16 + hs(i, 35) * 28 * ((y - GY) / (H - GY) + 0.4), ry = rx * 0.32;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx + 4)}" ry="${f(ry + 3)}" style="fill:${glossOf(REG, 70)}"/>`
        + `<ellipse cx="${f(x)}" cy="${f(y + 1)}" rx="${f(rx)}" ry="${f(ry)}" style="fill:${shade(REG, 66)};stroke:${shade(REG, 50)};stroke-width:1.6"/>`
        + `<path d="M${f(x - rx * 0.9)} ${f(y)}Q${f(x)} ${f(y + ry * 1.4)} ${f(x + rx * 0.9)} ${f(y)}" style="fill:none;stroke:${glossOf(REG, 60)};stroke-width:2.4;opacity:0.8"/>`;
    }
    for (let i = 0; i < 10; i++) {
      const x = W * (0.03 + hs(i, 41) * 0.94), y = GY + 14 + hs(i, 43) * (H - GY - 20), r = 3 + hs(i, 45) * 6;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.3)}" ry="${f(r)}" style="fill:${L.stone};stroke:${shade(L.stone, 55)};stroke-width:1.5"/><ellipse cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.4)}" rx="${f(r * 0.5)}" ry="${f(r * 0.3)}" style="fill:${glossOf(L.stone, 55)}"/>`;
    }
    s += '</g>';
    // hot or cold tint over the plain
    const col = mode === 'hot' ? COL.heat : COL.cool;
    s += `<defs><radialGradient id="agTint" cx="0.42" cy="0.2" r="0.9"><stop offset="0" style="stop-color:${col};stop-opacity:${mode === 'hot' ? 0.55 : 0.5}"/><stop offset="1" style="stop-color:${col};stop-opacity:${mode === 'hot' ? 0.22 : 0.4}"/></radialGradient></defs>`;
    s += `<path d="M-4 ${GY + 8}Q${f(W * 0.5)} ${GY - 4} ${W + 4} ${GY + 10}V${H + 4}H-4Z" style="fill:url(#agTint)"/>`;
    if (mode === 'cold') for (let i = 0; i < 26; i++) s += `<circle cx="${f(W * hs(i, 51))}" cy="${f(GY + 10 + hs(i, 53) * (H - GY - 14))}" r="${f(1.2 + hs(i, 55) * 1.4)}" style="fill:${glossOf('var(--sim-ice)', 30)};opacity:0.85"/>`;
    return s;
  }

  // the Earth today: one small panel, one number
  _earthPanel(W, p) {
    const w = p ? 238 : 222, h = 104, x0 = W - w - 10, y0 = 10, mw = p ? 50 : 62, L = Cast.LAND;
    let s = `<g data-narr="earth"><rect x="${x0}" y="${y0 + 4}" width="${w}" height="${h}" rx="16" style="fill:${shade('var(--sim-stroke)', 70)}"/>`
      + `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="16" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:3"/>`;
    const mx = x0 + 10, my = y0 + 10, mh = h - 20;
    s += `<clipPath id="agMini"><rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="10"/></clipPath><g clip-path="url(#agMini)">`
      + `<rect x="${mx}" y="${my}" width="${mw}" height="${mh}" style="fill:url(#agBlue)"/>`
      + `<path d="M${mx} ${my + mh * 0.66}Q${mx + mw * 0.5} ${my + mh * 0.56} ${mx + mw} ${my + mh * 0.64}V${my + mh}H${mx}Z" style="fill:${L.grass};stroke:${shade(L.grass, 60)};stroke-width:2"/>`
      + Cast.grassClump(mx + mw * 0.3, my + mh * 0.68, 12) + Cast.grassClump(mx + mw * 0.75, my + mh * 0.67, 10)
      + `</g><rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="10" style="fill:none;stroke:${shade('var(--sim-stroke)', 85)};stroke-width:2"/>`;
    const tx = mx + mw + (p ? 10 : 12);
    s += `<text x="${tx}" y="${y0 + 29}" style="font:700 ${p ? 21 : 22}px var(--sim-font);fill:var(--sim-label)">Earth today</text>`
      + `<text x="${tx}" y="${y0 + 63}" style="font:600 ${p ? 24 : 27}px var(--sim-font-display, var(--sim-font));fill:var(--sim-label)">about 15 ${DEG}</text>`
      + `<text x="${tx}" y="${y0 + 92}" style="font:700 ${p ? 19 : 20}px var(--sim-font);fill:var(--sim-label-muted)">on average</text></g>`;
    return s;
  }

  // ------------------------------------------------------------ beat 1: where the heat goes
  _strips(W, H, p) {
    const gap = 10, kinds = this._world == null ? ['no-air', 'with-air'] : [this._world ? 'with-air' : 'no-air'];
    const sw = (W - gap * (kinds.length - 1)) / kinds.length, GY = H - (p ? 78 : 70);
    const strips = kinds.map((k, i) => ({ k, x: i * (sw + gap), w: sw }));
    this.G = { ...this.G, step: 1, GY, strips };
    let s = '';
    for (const S of strips) {
      const air = S.k === 'with-air', top = GY - (p ? 150 : 140);
      S.top = top;
      s += `<g data-narr="${S.k}"><clipPath id="agS-${S.k}"><rect x="${f(S.x)}" y="0" width="${f(S.w)}" height="${H}" rx="14"/></clipPath><g clip-path="url(#agS-${S.k})">`;
      s += this._stars(S.x, S.w, top - 40, p ? 12 : 18, air ? 7 : 9);
      if (air) {
        s += `<rect x="${f(S.x)}" y="${f(top)}" width="${f(S.w)}" height="${f(GY - top + 10)}" style="fill:url(#agAir)"/>`
          + `<path d="M${f(S.x + 8)} ${f(top)}H${f(S.x + S.w - 8)}" style="fill:none;stroke:${glossOf('var(--sim-sky-day)', 40)};stroke-width:3;stroke-dasharray:12 9;stroke-linecap:round"/>`;
      }
      // ground: the SAME soil slice with a grassy top in both strips (a fair test: only the air differs)
      s += Cast.soilBox(S.x - 4, GY, S.w + 8, H - GY + 4, { id: `ags${S.k}`, roots: false, narr: S.k });
      const tx = S.x + (p ? 26 : 34);
      s += Cast.thermometer(tx, GY - (p ? 118 : 128), p ? 112 : 122, air ? 0.62 : 0.32, { narr: S.k });
      s += `</g>`;
      const ts = p ? 22 : 26;
      s += tag(S.x + S.w / 2, 26, air ? 'With air' : 'No air', { size: ts });
      s += tag(S.x + S.w / 2, H - (p ? 30 : 30), air ? `about 15 ${DEG}` : `about -18 ${DEG}`, { size: ts, tone: air ? COL.warm : COL.cool, w: (air ? 11 : 12) * ts * 0.52 });
      s += '</g>';
    }
    return { svg: s };
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    if (G.step === 0) {
      if (this._day && G.sun) {
        const from = [G.sun.x + G.sun.r * 0.7, G.sun.y + G.sun.r * 0.7];
        sunBand(L, 'sun', from, G.land, { n: 7, w: G.p ? 56 : 80, glow: true, narr: { band: 'moon', absorbed: 'moon', reflected: 'moon' } });
      }
      return;
    }
    if (G.step !== 1 || !G.strips) return;
    for (const S of G.strips) {
      const air = S.k === 'with-air', x0 = S.x + (G.p ? 62 : 84), x1 = S.x + S.w - (G.p ? 22 : 26), n = G.p ? 3 : 4, gy = G.GY - 4;
      for (let i = 0; i < n; i++) {
        const x = x0 + ((x1 - x0) * i) / (n - 1);
        if (!air || i % 2 === 1) heatToSpace(L, `${S.k}${i}`, [[x, gy], [x + 2, (gy + S.top) / 2], [x + 4, G.p ? 76 : 82]], { narr: S.k, m: 3, period: 3, delay: i * 0.15 });
        else {
          // held back: up to the air layer's top, then turned back down to the ground
          const t0 = S.top + 22, dx = G.p ? 24 : 30;
          heatToSpace(L, `${S.k}${i}`, [[x, gy], [x, t0 + 40], [x + dx * 0.3, t0], [x + dx, t0 + 10], [x + dx * 1.15, t0 + 60], [x + dx * 1.2, gy - 2]], { narr: S.k, m: 3, period: 3.4, delay: i * 0.15 });
        }
      }
    }
  }
}
