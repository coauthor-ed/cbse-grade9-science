// GreenhouseSwitchScene - two jobs of the atmosphere, after Fig 13.5 (blk-l05-s09, 4 beats).
// b0: a sunlight band comes down; violet UV ends in the ozone layer, part of the band ends in a cloud, the rest
// reaches the ground and warms it. b1: the ground gives out infrared; waves go to CO2 / CH4 / H2O pills, the pills
// glow and send two thinner waves on, one back down; other waves escape to space. b2: None / Today / Too much chips
// (no pills: all heat escapes, cold ground; few: about 15 C; many: almost none escape, hotter). b3: two panels:
// ozone hole (more UV down) and global warming (more heat held back).
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, cloud, tag, keep, grow, sunBand, uvRays, irRelay, pill, pillW, COL } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [0, 1, 2, 3].map((idx) => [{ idx, dwellMs: null }]);
const GASES = ['CO2', 'CH4', 'H2O'];
const OZ_Y = 114;
const TAU = Math.PI * 2;
const LEVEL = { none: 0.14, today: 0.5, much: 0.86 };
const READ = { none: 'about -18 &#176;C', today: 'about 15 &#176;C', much: 'hotter' };
const SAYS = { none: 'all heat escapes', today: 'about half escapes', much: 'more is held back' };
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const tw = (text, size) => text.replace(/&#\d+;/g, 'x').length * size * 0.6 + 22;

const CSS = Cast.CAST_CSS + `
.gh-row { display: flex; justify-content: center; gap: 12px; padding: 4px 0 10px; flex-wrap: wrap; }
.gh-chip { min-height: 52px; min-width: 104px; padding: 4px 16px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.gh-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.gh-chip:active { transform: translateY(3px); }
.gh-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.sim-dom-root--portrait .gh-chip { min-width: 0; padding: 4px 12px; font-size: 20px; }
`;

export class GreenhouseSwitchScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 4: MAP };
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 512;
  static CONTROLS = [];
  static ARIA_LABEL = 'Sunlight comes down: the ozone layer stops the ultraviolet part, clouds absorb some, the rest warms the ground. The ground gives out infrared; carbon dioxide, methane and water vapour absorb part of it and send some back down. With no greenhouse gases the Earth would be about minus 18 degrees Celsius, today about 15; too much makes it hotter.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 410 : this.stepIndex === 2 ? 302 : 380; }

  async setup() {
    this._g = 'today';
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-gh]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 2 || b.dataset.gh === this._g) return;
      this._g = b.dataset.gh;
      if (this._g === 'none' && !this._found) { this._found = true; this.after(0.6, () => this.celebrate?.()); }
      this.clockReset?.(); this.play(RUN);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._g = 'today'; this._found = false; this.play(RUN); }
  busy() { return false; }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, GY = H - (p ? 92 : step === 2 ? 70 : 84);
    return { W, H, p, step, GY, ts: p ? 20 : 24, sun: step === 0 ? { x: p ? 44 : 52, y: p ? 30 : 32, r: p ? 20 : 22 } : { x: p ? 40 : 44, y: 34, r: 22 } };
  }

  paint(st) {
    const G = this._geo(st), { W, H, step } = G;
    this.G = G;
    if (step === 3) return { svg: this._panels(G) };
    const mood = step === 2 ? this._g : step === 0 ? 'sun' : 'today';
    let s = `<defs><clipPath id="ghClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#ghClip)">`;
    s += this._world(G, W, H, G.GY, 'gh', mood);
    if (step === 1 || step === 2) s += this._statPills(this._lay(G).stat ?? []);
    if (step === 0) s += this._ozone(W, OZ_Y, 22) + `<g data-narr="clouds">${cloud(W * (G.p ? 0.72 : 0.74), G.p ? 214 : 194, G.p ? 0.66 : 0.86)}</g>`;
    if (step === 2) s += `<g data-narr="thermometer">${Cast.thermometer(W - (G.p ? 22 : 34), G.GY - 128, 122, LEVEL[this._g])}</g>`;
    s += '</g>';
    return { svg: s + this._tags(G), head: step === 2 ? this._chips() : '' };
  }

  _chips() {
    const b = (id, label) => `<button type="button" class="tap btn gh-chip" data-gh="${id}" aria-pressed="${this._g === id}">${label}</button>`;
    return `<div class="gh-row">${b('none', 'None')}${b('today', 'Today')}${b('much', 'Too much')}</div>`;
  }

  // sky, hills and the ground; the ground is tinted cold (no gases) or warm (too much)
  _world(G, W, H, GY, id, mood) {
    const L = Cast.LAND, p = G.p;
    let s = sky({ W, horizon: GY + 10, id });
    if (mood === 'sun' || this.stepIndex === 1) s += sun(G.sun.x, G.sun.y, G.sun.r, { id, W });
    s += Cast.landscape({ kind: 'slope', x: -40, y: GY - (p ? 96 : 90), w: W + 80, h: p ? 130 : 120, id: `${id}h`, seed: 5 }).svg;
    const top = `M-4 ${GY + 6}Q${f(W * 0.3)} ${GY - 4} ${f(W * 0.6)} ${GY + 2}T${W + 4} ${GY}`;
    s += `<defs><linearGradient id="${id}G" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${glossOf(L.grass, 82)}"/><stop offset="0.35" style="stop-color:${Cast.mixc(L.grass, L.soil, 60)}"/><stop offset="1" style="stop-color:${shade(L.soil, 80)}"/></linearGradient></defs>`;
    s += `<g class="ec-land" data-narr="ground"><path d="${top}L${W + 4} ${H + 4}L-4 ${H + 4}Z" style="fill:url(#${id}G);stroke:${shade(L.grass, 60)};stroke-width:2.5"/>`;
    s += `<path d="${top}" style="fill:none;stroke:${glossOf(L.grass, 70)};stroke-width:9;stroke-linecap:round"/>`;
    for (let i = 0; i < 5; i++) s += Cast.grassClump(W * (0.05 + i * 0.2 + hs(i, 3) * 0.05), GY + 8 + hs(i, 4) * 4, 14 + hs(i, 6) * 8);
    const tint = mood === 'none' ? `${COL.cool};opacity:0.42` : mood === 'much' ? `${COL.warm};opacity:0.4` : '';
    if (tint) s += `<path d="${top}L${W + 4} ${H + 4}L-4 ${H + 4}Z" style="fill:${tint}"/>`;
    if (mood === 'none') for (let i = 0; i < 8; i++) s += `<ellipse cx="${f(W * (0.06 + i * 0.12))}" cy="${f(GY + 10 + hs(i, 8) * 30)}" rx="${f(14 + hs(i, 9) * 10)}" ry="4" style="fill:var(--sim-ice);opacity:0.85"/>`;
    return s + '</g>';
  }

  // the ozone layer: a soft violet strip with faint wavy lines
  _ozone(W, y, th, x0 = 0) {
    let s = `<g data-narr="ozone"><rect x="${x0}" y="${f(y - th / 2 - 6)}" width="${W}" height="${f(th + 12)}" style="fill:var(--sim-series-5);opacity:0.18"/><rect x="${x0}" y="${f(y - th / 2)}" width="${W}" height="${f(th)}" style="fill:var(--sim-series-5);opacity:0.3"/>`;
    for (const k of [-0.25, 0.25]) {
      let d = `M${x0} ${f(y + th * k)}`;
      for (let j = 1; j <= 8; j++) d += `Q${f(x0 + (j - 0.5) * W / 8)} ${f(y + th * k + (j % 2 ? -3 : 3))} ${f(x0 + j * W / 8)} ${f(y + th * k)}`;
      s += `<path d="${d}" style="fill:none;stroke:${glossOf('var(--sim-series-5)', 45)};stroke-width:2;opacity:0.6"/>`;
    }
    return s + '</g>';
  }

  // the heat picture for b1 and each b2 chip (design px, laid out by hand so no wave crosses a pill, a tag or the
  // thermometer): relays = pills fed by ground lines (n lines each, out = where the re-sent line goes: space or another
  // pill), stat = pills that only receive a re-sent line, esc = ground lines that run straight up to space.
  _lay(G) {
    const p = G.p, k = G.step === 1 ? 'b1' : this._g;
    const R = (gas, x, y, o = {}) => ({ gas, x, y, n: 1, gap: 30, fx: x + 16, bx: x - 34, out: [x - 24, Math.max(14, y - 84)], ...o });
    const L = {
      b1: p ? { relays: [R('H2O', 80, 150), R('CO2', 186, 210), R('CH4', 300, 130)], esc: [124, 236], held: { x: 8, y: G.GY + 30 } }
        : { relays: [R('CO2', 230, 170), R('CH4', 370, 120), R('H2O', 500, 170)], esc: [300, 440], held: { x: 10, y: 200 } },
      none: { relays: [], esc: p ? [50, 130, 210, 290] : [80, 170, 260, 350, 440] },
      today: p ? { relays: [R('CO2', 160, 206, { fx: 170 }), R('H2O', 250, 118, { fx: 250, bx: 216 })], esc: [60, 300], held: { x: 8, y: G.GY + 30 } }
        : { relays: [R('CO2', 220, 130), R('H2O', 420, 110)], esc: [300, 490], held: { x: 10, y: 130 } },
      much: p ? { relays: [R('CO2', 90, 200, { n: 2, fx: 90, bx: 52, out: [86, 118] }), R('H2O', 220, 190, { n: 2, fx: 220, bx: 186, out: [216, 112] })],
        stat: [['CH4', 80, 96], ['CO2', 210, 90], ['H2O', 150, 140]], esc: [290] }
        : { relays: [R('CO2', 140, 150, { n: 2, gap: 34, fx: 140, bx: 90, out: [130, 81] }), R('H2O', 330, 150, { n: 2, gap: 34, fx: 330, bx: 280, out: [320, 81] })],
          stat: [['CH4', 120, 58], ['CO2', 320, 58], ['H2O', 210, 100]], esc: [450] },
    };
    return L[k] ?? L.today;
  }

  // pills that only take in a re-sent line: the pill with a soft warm glow behind it
  _statPills(list, narr = 'gases') {
    return list.map(([gas, x, y]) => `<g data-narr="${narr}"><ellipse cx="${f(x)}" cy="${f(y + 2)}" rx="${f(pillW(gas) / 2 + 16)}" ry="30" style="fill:${glossOf(COL.heat, 30)};opacity:0.4"/>${pill(gas, x, y)}</g>`).join('');
  }

  // b3: two panels, ozone hole and global warming
  _panels(G) {
    const { W, H, p } = G, gap = 12, pw = p ? W : (W - gap) / 2, ph = p ? (H - gap) / 2 : H;
    const B = p ? [0, ph + gap] : [pw + gap, 0], gy = ph - (p ? 52 : 84);
    G.panels = { pw, ph, B, gy };
    const one = (ox, oy, id, inner) => `<g transform="translate(${f(ox)} ${f(oy)})"><clipPath id="${id}c"><rect width="${f(pw)}" height="${f(ph)}" rx="14"/></clipPath><g clip-path="url(#${id}c)">${this._world({ ...G, sun: { x: 36, y: 30, r: 20 } }, pw, ph, gy, id, id === 'ghb' ? 'much' : 'today')}${inner}</g><rect width="${f(pw)}" height="${f(ph)}" rx="14" style="fill:none;stroke:${COL.rim};stroke-width:3"/></g>`;
    const T = (x, y, text) => tag(x, y, text, { size: G.ts, w: tw(text, G.ts) - 22 });
    // the thinned shield: still thick at the panel edges, worn thin in the middle where the UV comes through
    const yb = p ? 46 : 96, oz = this._ozone(pw, yb, 4) + this._ozone(pw * 0.26, yb, 18) + this._ozone(pw * 0.26, yb, 18, pw * 0.74);
    const ups = this._warmLay(G).stat;
    const a = one(0, 0, 'gha', `<g data-narr="hole">${oz}</g>`) + `<g data-narr="hole">${tag(10, p ? 20 : 54, 'ozone hole', { size: G.ts, align: 'left', w: tw('ozone hole', G.ts) - 22 })}${T(pw / 2, gy + (p ? 30 : 48), 'more UV down')}</g>`;
    const b = one(B[0], B[1], 'ghb', this._statPills(ups, 'warming'))
      + `<g data-narr="warming">${p ? tag(B[0] + 10, B[1] + 20, 'global warming', { size: G.ts, align: 'left', w: tw('global warming', G.ts) - 22 }) : T(B[0] + pw / 2, B[1] + 30, 'global warming')}${T(B[0] + pw / 2, B[1] + gy + (p ? 30 : 48), 'more heat held')}</g>`;
    return a + b;
  }

  // b3 warming panel (panel px): three pills fed from the ground, their re-sent lines caught again by extra pills above
  _warmLay(G) {
    const p = G.p, R = (gas, x, y, out, bx) => ({ gas, x, y, fx: x + 16, bx: bx ?? x - 30, out });
    return p ? { relays: [R('CO2', 70, 110, [100, 84], 36), R('CH4', 190, 100, [170, 46]), R('H2O', 300, 112, [290, 74])], stat: [['H2O', 110, 62], ['CO2', 290, 52]] }
      : { relays: [R('CO2', 60, 200, [70, 150]), R('CH4', 150, 176, [160, 118]), R('H2O', 230, 206, [236, 152])], stat: [['H2O', 70, 128], ['CO2', 160, 96], ['CH4', 240, 130]] };
  }

  _tags(G) {
    const { W, p, step, GY } = G, t = [];
    const T = (x, y, text, al, o = {}) => {
      let sz = o.size ?? G.ts;
      while (tw(text, sz) > W - 12 && sz > 17) sz -= 1;
      const w = tw(text, sz), X = al === 'left' ? x : al === 'right' ? x - w : x - w / 2;
      return tag(Math.max(6, Math.min(W - 6 - w, X)), y, text, { align: 'left', ...o, size: sz, w: w - 22 });
    };
    const ground = GY + (p ? 46 : step === 2 ? 40 : 48);
    if (step === 0) {
      t.push(T(W - 10, OZ_Y - 36, 'ozone layer stops UV', 'right', { narr: 'ozone', tone: 'var(--sim-series-5)' }));
      t.push(T(W - 10, (p ? 214 : 194) + 30, 'clouds absorb some', 'right', { narr: 'clouds' }));
      t.push(T(W - 10, ground, 'the rest warms the ground', 'right', { narr: 'ground' }));
    } else if (step === 1) {
      const h = this._lay(G).held;
      t.push(T(h.x, h.y, 'held back', 'left', { narr: 'ir-back' }));
      t.push(T(W - 10, p ? GY + 68 : ground, 'gives out infrared', 'right', { narr: 'infrared' }));
    } else if (step === 2) {
      const h = this._lay(G).held;
      if (h) t.push(T(h.x, h.y, 'held back', 'left', { narr: 'ir-back' }));
      t.push(T(W - 10, p ? GY + 30 : ground, READ[this._g], 'right', { narr: 'thermometer', tone: this._g === 'none' ? COL.cool : this._g === 'much' ? COL.warm : undefined }));
      t.push(T(8, p ? GY + 68 : ground, SAYS[this._g], 'left', { narr: 'gases' }));
    }
    return t.join('');
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const { W, p, step, GY } = G;
    if (step === 0) {
      const S = G.sun, from = [S.x + S.r * 0.7, S.y + S.r * 0.7];
      // UV dashes start below the Sun's rim (never on the disc) and end in the ozone band
      uvRays(L, 'uv', [S.x - S.r * 0.5, S.y + S.r + 10], [S.x - S.r * 1.6, GY], { n: 3, W, w: 26, pass: 0, stopY: OZ_Y, band: { y0: OZ_Y - 14, y1: OZ_Y + 14 }, narr: { rays: 'ozone', band: 'ozone' } });
      sunBand(L, 'sun', [from[0], from[1] + 6], [W * (p ? 0.36 : 0.32), GY + 10], { n: p ? 5 : 6, w: p ? 70 : 90, glow: true, narr: { band: 'ground', absorbed: 'ground' } });
      const cx = W * (p ? 0.72 : 0.74), cy = (p ? 214 : 194) - 34;
      sunBand(L, 'cl', [from[0] + 10, from[1] - 4], [cx - 40, cy], { n: 2, w: 22, glow: false, narr: { band: 'clouds', absorbed: 'clouds' } });
      return;
    }
    if (step === 3) {
      const { pw, ph, B, gy } = G.panels, yb = p ? 46 : 96;
      uvRays(L, 'uvh', [pw * (p ? 0.66 : 0.68), p ? 10 : 20], [pw * (p ? 0.7 : 0.72), gy + 10], { n: 5, W: pw, w: p ? 70 : 60, pass: 0.8, stopY: yb, band: { y0: yb - 8, y1: yb + 8 }, narr: { rays: 'hole', pass: 'hole', band: 'hole' } });
      this._warmLay(G).relays.forEach((P, i) => irRelay(L, `wb${i}`, [B[0] + P.fx, B[1] + gy + 4], [B[0] + P.x, B[1] + P.y], { gas: P.gas, back: [B[0] + P.bx, B[1] + gy - 2], out: [B[0] + P.out[0], B[1] + P.out[1]], delay: i * 0.2, narr: { up: 'warming', gas: 'warming', back: 'warming', out: 'warming' } }));
      return;
    }
    const Y = this._lay(G);
    Y.relays.forEach((P, i) => irRelay(L, `ir${i}`, [P.fx, GY + 4], [P.x, P.y], { gas: P.gas, n: P.n, gap: P.gap, back: [P.bx, GY - 2], out: P.out, delay: i * 0.15, narr: { up: 'infrared', gas: 'gases', back: 'ir-back', out: 'ir-out' } }));
    Y.esc.forEach((x, i) => this._escape(L, `es${i}`, [x, GY + 4], [x - 4, 8], 0.1 * i));
  }

  // one infrared line leaving the ground and running straight up to space (the same wavy line irRelay draws), head at the top
  _escape(L, key, a, b, delay) {
    const t = L.t, prog = grow(t, delay, 0.9), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const g = L.attrs(L.shape(`${key}:g`, 'g'), { 'data-narr': 'ir-escape' }), end = len * Math.max(0, Math.min(1, prog)), N = Math.max(2, Math.ceil(end / 4)), pts = [];
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * end, env = Math.min(1, s / 12, (len - s) / 12 + 0.3), off = 7 * env * Math.sin(TAU * (s / 24 - t * 1.1));
      pts.push(`${f(a[0] + ux * s - uy * off)} ${f(a[1] + uy * s + ux * off)}`);
    }
    const d = end > 1 ? 'M' + pts.join('L') : 'M0 0';
    L.attrs(L.shape(`${key}:r`, 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.warm};stroke-width:7.5;stroke-linecap:round;stroke-linejoin:round;opacity:0.7` });
    L.attrs(L.shape(`${key}:c`, 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.heat};stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round;opacity:0.85` });
    const hd = prog >= 0.98 ? `<path d="M-8 -7.2L3.2 0L-8 7.2" style="fill:none;stroke:${COL.warm};stroke-width:5;stroke-linecap:round;stroke-linejoin:round"/>` : '';
    L.attrs(L.shape(`${key}:h`, 'g', { parent: g, html: hd }), { transform: `translate(${f(a[0] + ux * end)} ${f(a[1] + uy * end)}) rotate(${f(Math.atan2(uy, ux) * 180 / Math.PI)})` });
  }
}
