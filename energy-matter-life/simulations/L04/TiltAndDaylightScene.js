// TiltAndDaylightScene - blk-l04-s04 (4 beats). The Sun (EmlFlow sun) on a perspective orbit (EmlFlow orbit); the Earth
// is an EmlFlow globe with real land, its axis leaning 23.5 degrees the same way on the screen all year: towards the Sun
// in June (left of the Sun), away in December (right). June / December chips move the Earth along the orbit (tween).
// Numbers are the slide's: Chennai 13 N noon Sun about 54 (December) and 80 (June), day about 11 and 13 hours;
// Delhi 29 N: 38 and 85, 10 and 14 hours. The orbit on step 3 is drawn far more oval than the real one.
//   step 0 the axis keeps its lean (June and December, chips)     step 1 the two cities: noon-Sun diagrams + day bars
//   step 2 the North Pole close: June lit all round (low Sun circling), December dark      step 3 nearest in early January
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, sun, tag, globe, loadGlobe, orbit, sunBand, keep } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const TILT = 23.5, TWEEN = 1.4, VIEW_LON = 78;
const CITY = [
  { name: 'Chennai', lat: 13, noon: { dec: 54, jun: 80 }, day: { dec: 11, jun: 13 }, narr: 'chennai' },
  { name: 'Delhi', lat: 29, noon: { dec: 38, jun: 85 }, day: { dec: 10, jun: 14 }, narr: 'delhi' },
];
const r1 = (v) => Math.round(v * 10) / 10;
const fillS = (c, more = '') => `style="fill:${c};${more}"`;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const DEG = { jun: 180, dec: 0 };

const CSS = Cast.CAST_CSS + `
.td-chip { position: absolute; transform: translate(-50%, -50%); min-height: 56px; min-width: 120px; padding: 4px 16px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap; color: var(--sim-label);
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.td-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); border-color: color-mix(in oklab, var(--sim-accent) 60%, black);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.td-chip:active { transform: translate(-50%, calc(-50% + 3px)); }
.td-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;
const GLOW = `<defs><radialGradient id="td-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.85"/><stop offset="0.45" style="stop-color:${COL.ray};stop-opacity:0.35"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`;

export class TiltAndDaylightScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_HEIGHT = 416;
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'The Earth goes round the Sun with its axis leaning the same way all year. In June the north leans towards the Sun and in December away. Chennai and Delhi have a higher noon Sun and longer days in June. The North Pole has daylight for months in June and darkness in December. The Earth is nearest the Sun in early January.';
  static CONTROLS = [];

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 392 : 400; }

  async setup() {
    this._m = 'jun'; this._deg = DEG.jun; this._from = null; this.geo = null;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-month]');
      if (!b || !this.root.contains(b) || b.dataset.month === this._m) return;
      this._from = this._deg; this._m = b.dataset.month;
      this.clockReset?.(); this.play(RUN); this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter(step) { this._m = step === 3 ? 'dec' : 'jun'; this._deg = step === 3 ? 8 : DEG[this._m]; this._from = null; this.play(RUN); }
  busy() { return false; }

  /** The Earth at orbit angle deg: north leans right on the screen all year (towards the Sun at 180, away at 0). */
  _earth(p, r, deg, id, o = {}) {
    const a = deg * Math.PI / 180, sLon = -12 - deg, sLat = -TILT * Math.cos(a);
    const G = globe(this.geo, { cx: r1(p.x), cy: r1(p.y), r: r1(r), lon: VIEW_LON, lat: 0, roll: -TILT, sun: [sLon, sLat], axis: true, lats: [0], id });
    return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}${o.alpha != null ? ` style="opacity:${o.alpha}"` : ''}>${G.svg}</g>`;
  }
  _space(W, H) {
    let s = `<defs><linearGradient id="td-space" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${COL.night}"/><stop offset="1" style="stop-color:${shade(COL.night, 70)}"/></linearGradient></defs>`
      + `<rect width="${W}" height="${H}" rx="18" style="fill:url(#td-space)"/>`;
    for (let i = 0; i < 30; i++) s += `<circle cx="${r1(W * (((i * 37) % 97) / 97))}" cy="${r1(H * (((i * 61) % 89) / 89))}" r="${i % 4 ? 1.3 : 2.2}" ${fillS('var(--sim-set-star)', 'opacity:0.8')}/>`;
    return s + GLOW;
  }
  /** Orbit, Sun and Earth(s) in depth order. earths: [{ deg, r, alpha, narr, id }] */
  _system(O, cx, cy, sr, earths) {
    const back = earths.filter((e) => !O.at(e.deg).front), front = earths.filter((e) => O.at(e.deg).front);
    const draw = (e) => { const p = O.at(e.deg); return this._earth(p, e.r * p.s, e.deg, e.id, e); };
    return O.svgBack + back.map(draw).join('') + sun(cx, cy, sr, { id: 'td' }) + O.svgFront + front.map(draw).join('');
  }

  paint(st) {
    const W = st.W, H = st.H, P = st.portrait, step = this.stepIndex, fs = P ? 22 : 22;
    let s = this._space(W, H), over = '';
    this._lay = null;
    if (step === 0) {
      const cx = W / 2, cy = P ? 214 : 214, O = orbit({ cx, cy, rx: P ? 128 : 196, ry: P ? 54 : 66 }), r = P ? 40 : 54;
      const other = this._m === 'jun' ? 'dec' : 'jun', ghostDeg = DEG[other];
      s += this._system(O, cx, cy, P ? 26 : 34, [{ deg: ghostDeg, r, alpha: 0.42, id: 'tdg', narr: other === 'jun' ? 'june' : 'december' }, { deg: this._deg, r, id: 'tde', narr: this._m === 'jun' ? 'june' : 'december' }]);
      const pj = O.at(DEG.jun), pd = O.at(DEG.dec);
      s += tag(pj.x, pj.y + r + (P ? 26 : 30), 'June', { size: fs, narr: 'june' }) + tag(pd.x, pd.y + r + (P ? 26 : 30), 'December', { size: fs, narr: 'december' });
      const lean = this._m === 'jun' ? 'north leans towards the Sun' : 'north leans away from the Sun';
      s += tag(W / 2, H - (P ? 26 : 24), lean, { size: P ? 21 : fs - 1 });
      over = [['jun', 'June'], ['dec', 'December']].map(([k, lab], i) => `<button type="button" class="tap btn td-chip" data-month="${k}" aria-pressed="${this._m === k}" style="left:${P ? W / 2 + (i - 0.5) * 150 : 90 + i * 160}px;top:${P ? 34 : 36}px">${lab}</button>`).join('');
      this._lay = { O, r };
    } else if (step === 1) {
      const cx = W / 2, cy = P ? 74 : 84, O = orbit({ cx, cy, rx: P ? 118 : 170, ry: P ? 30 : 38 }), r = P ? 26 : 32;
      s += this._system(O, cx, cy, P ? 18 : 22, [{ deg: DEG.dec, r, id: 'tdd' }, { deg: DEG.jun, r, id: 'tdj' }]);
      const top = P ? 128 : 168;
      CITY.forEach((c, i) => {
        const box = P ? { x: 10, y: top + i * 132, w: W - 20, h: 126 } : { x: 10 + i * (W - 20) / 2 + (i ? 5 : 0), y: top, w: (W - 30) / 2, h: H - top - 10 };
        s += this._city(c, box, P);
      });
    } else if (step === 2) {
      const bh = (H - 30) / 2, boxes = P ? [{ x: 10, y: 10, w: W - 20, h: bh }, { x: 10, y: 20 + bh, w: W - 20, h: bh }] : [{ x: 12, y: 12, w: (W - 36) / 2, h: H - 30 }, { x: W / 2 + 6, y: 12, w: (W - 36) / 2, h: H - 30 }];
      s += this._pole(boxes[0], true, P, fs) + this._pole(boxes[1], false, P, fs);
      this._lay = { june: boxes[0], P };
      this._poles = this._poles ?? {};
    } else {
      const cx = W * 0.56, cy = P ? 166 : 196, O = orbit({ cx, cy, rx: P ? 124 : 172, ry: P ? 64 : 74, ecc: 0.3 }), r = P ? 38 : 46;
      s += this._system(O, cx, cy, P ? 24 : 30, [{ deg: 180, r, alpha: 0.5, id: 'tdf' }, { deg: 8, r, id: 'tdn', narr: 'nearest' }]);
      const pn = O.at(8), pf = O.at(180);
      s += `<g data-narr="nearest">${tag(W - 10, pn.y + r + (P ? 28 : 32), 'Early January: nearest', { size: fs, align: 'right' })}${tag(W - 10, pn.y + r + (P ? 64 : 72), 'Delhi: winter', { size: fs, align: 'right' })}</g>`;
      s += tag(10, pf.y - r - (P ? 46 : 34), 'Delhi: summer', { size: fs, align: 'left' });
      // portrait: the note sits in two lines at the foot (it does not fit one line across the top)
      s += P ? tag(W / 2, H - 66, 'orbit drawn more', { size: fs }) + tag(W / 2, H - 28, 'oval than real', { size: fs })
        : tag(W / 2, 30, 'orbit drawn more oval than real', { size: fs - 2 });
    }
    return { svg: s, over, floor: H };
  }

  /** One city: December and June side by side, each a noon-Sun diagram and a day-length bar. */
  _city(c, b, P) {
    const fs = P ? 21 : 20, big = P ? 23 : 24;
    let s = `<g data-narr="${c.narr}"><rect x="${r1(b.x)}" y="${r1(b.y + 3)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="16" ${fillS(shade(COL.rim, 60))}/>`
      + `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="16" style="fill:color-mix(in oklab, var(--sim-bg-surface) 94%, transparent);stroke:${COL.rim};stroke-width:3"/>`;
    const head = P ? 0 : 30;
    if (!P) s += `<text x="${r1(b.x + b.w / 2)}" y="${r1(b.y + 26)}" text-anchor="middle" style="font:700 ${big}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${c.name}, ${c.lat}&#176; N</text>`;
    const x0 = P ? b.x + 104 : b.x, cw = P ? (b.w - 104) / 2 : b.w / 2;
    if (P) s += `<text x="${r1(b.x + 12)}" y="${r1(b.y + b.h / 2 - 4)}" style="font:700 ${big}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${c.name}</text><text x="${r1(b.x + 12)}" y="${r1(b.y + b.h / 2 + 22)}" style="font:600 ${fs}px var(--sim-font);fill:${COL.ink}">${c.lat}&#176; N</text>`;
    ['dec', 'jun'].forEach((m, i) => {
      const x = x0 + i * cw, y = b.y + head, mx = x + cw / 2;
      s += `<text x="${r1(mx)}" y="${r1(y + 22)}" text-anchor="middle" style="font:700 ${fs}px var(--sim-font);fill:${COL.ink}">${m === 'dec' ? 'December' : 'June'}</text>`;
      // noon Sun over a flat horizon (to the south, on the left), the angle marked
      const hy = y + (P ? 80 : 118), ox = mx + (P ? 2 : 6), Lr = P ? 52 : 74, a = c.noon[m] * Math.PI / 180;
      const sx = ox - Lr * Math.cos(a), sy = hy - Lr * Math.sin(a);
      s += `<path d="M${r1(mx - cw * 0.42)} ${r1(hy)}H${r1(mx + cw * 0.42)}" style="stroke:${shade(Cast.LAND.grass, 70)};stroke-width:5;stroke-linecap:round"/>`
        + `<path d="M${r1(sx)} ${r1(sy)}L${r1(ox)} ${r1(hy)}" style="stroke:${COL.rayRim};stroke-width:4;stroke-linecap:round;stroke-dasharray:8 5"/>`
        + `<path d="M${r1(ox - 22)} ${r1(hy)}A22 22 0 0 1 ${r1(ox - 22 * Math.cos(a))} ${r1(hy - 22 * Math.sin(a))}" style="fill:none;stroke:${COL.ink};stroke-width:2.5"/>`
        + sun(r1(sx), r1(sy), P ? 8 : 10, { id: 'td', rays: false })
        + `<text x="${r1(ox + 8)}" y="${r1(hy - 10)}" style="font:700 ${big}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${c.noon[m]}&#176;</text>`;
      // day length: a 24-hour bar, the lit hours in sunlight colour
      // the bar stops short so its hour label stays inside the panel
      const by = hy + (P ? 12 : 22), bw = cw * 0.48, bx = mx - cw * 0.45, lit = bw * c.day[m] / 24;
      s += `<rect x="${r1(bx)}" y="${r1(by)}" width="${r1(bw)}" height="18" rx="9" ${fillS(COL.night, `stroke:${COL.rim};stroke-width:2`)}/>`
        + `<rect x="${r1(bx)}" y="${r1(by)}" width="${r1(lit)}" height="18" rx="9" ${fillS(COL.sun, `stroke:${COL.rayRim};stroke-width:2`)}/>`
        + `<text x="${r1(bx + bw + 6)}" y="${r1(by + 16)}" style="font:700 ${fs}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${c.day[m]} h</text>`;
    });
    return s + '</g>';
  }

  /** The North Pole seen from above: a globe tipped towards us so the Arctic cap is large. June: the cap lit all
   *  round (the Sun north of the equator), a low Sun going round it without setting. December: the cap in the dark. */
  _pole(b, day, P, fs) {
    const id = day ? 'tdpj' : 'tdpd';
    const q = P ? { cx: b.x + b.w * 0.28, cy: b.y + b.h * 0.54, r: Math.min(b.h * 0.34, b.w * 0.24) } : { cx: b.x + b.w / 2, cy: b.y + b.h * 0.47, r: Math.min(b.w * 0.36, b.h * 0.3) };
    const VLON = 40, VLAT = 52, sunLL = [VLON, day ? TILT : -TILT];
    let s = `<g data-narr="pole"><rect x="${b.x}" y="${r1(b.y + 3)}" width="${b.w}" height="${b.h}" rx="16" ${fillS(shade(COL.rim, 60))}/>`
      + `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" style="fill:color-mix(in oklab, ${day ? 'var(--sim-bg-surface)' : COL.night} ${day ? 24 : 70}%, transparent);stroke:${COL.rim};stroke-width:3"/>`;
    const G = globe(this.geo, { cx: r1(q.cx), cy: r1(q.cy), r: r1(q.r), lon: VLON, lat: VLAT, roll: 0, sun: sunLL, lats: [0, 66.5], id });
    s += G.svg;
    // the Arctic cap: lit ice in June, in the dark in December (drawn with the globe's own projection)
    const pole = G.at([0, 90]);
    if (this.geo && pole) {
      const d3 = this.geo.d3, proj = d3.geoOrthographic().translate([q.cx, q.cy]).scale(q.r).rotate([-VLON, -VLAT, 0]).clipAngle(90);
      const cap = (d3.geoPath(proj)(d3.geoCircle().center([0, 90]).radius(23.5)()) || '').replace(/(\.\d)\d+/g, '$1');
      s += day ? `<path data-narr="cap" d="${cap}" ${fillS(Cast.LAND.snow, `opacity:0.62;stroke:${glossOf(COL.sun, 40)};stroke-width:4`)}/>`
        : `<path data-narr="cap" d="${cap}" ${fillS(COL.night, `opacity:0.62;stroke:${shade(COL.cool, 60)};stroke-width:3`)}/>`;
      s += `<circle cx="${r1(pole[0])}" cy="${r1(pole[1])}" r="6" ${fillS(COL.ink, `stroke:${day ? COL.sun : 'var(--sim-ice)'};stroke-width:2.5`)}/>`;
    }
    this._poles = this._poles ?? {};
    this._poles[day ? 'jun' : 'dec'] = { ...q, pole: pole ?? [q.cx, q.cy - q.r * 0.6] };
    // tags beside the globe, never on it
    if (P) {
      const tx = b.x + b.w - 12;
      s += tag(tx, b.y + 30, day ? 'June' : 'December', { size: fs, align: 'right' });
      s += tag(tx, b.y + b.h * 0.5, day ? 'daylight' : 'darkness', { size: fs, align: 'right' });
      s += tag(tx, b.y + b.h * 0.5 + 40, 'for months', { size: fs, align: 'right' });
    } else {
      s += tag(b.x + 12, b.y + 28, day ? 'June' : 'December', { size: fs, align: 'left' });
      s += tag(b.x + b.w / 2, b.y + b.h - 26, day ? 'daylight for months' : 'darkness for months', { size: fs });
    }
    return s + '</g>';
  }

  animate(st, t) {
    const L = this.live, step = this.stepIndex;
    keep(L);
    if (step === 0 && this._from != null) {
      const u = ease(t / TWEEN), to = DEG[this._m];
      // the near side of the orbit: from 180 down to 0 through 90 (front), or back
      this._deg = this._from + (to - this._from) * u;
      if (u >= 1) { this._from = null; this._deg = to; }
      this.repaint();
    } else if (step === 2 && this._poles?.jun) {
      // June: the low Sun goes round the pole on a ring just above the cap and never sets; shallow rays reach the cap
      const q = this._poles.jun, P = this._lay?.P, [px0, py0] = q.pole, rx = q.r * 1.05, ry = q.r * 0.26, cy0 = py0 - q.r * 0.42;
      L.attrs(L.shape('ps:ring', 'ellipse'), { cx: r1(px0), cy: r1(cy0), rx: r1(rx), ry: r1(ry), 'data-narr': 'pole', style: `fill:none;stroke:${COL.sun};stroke-width:2.5;stroke-dasharray:6 7;opacity:0.75` });
      const a = 0.8 + t * 0.9, px = px0 + Math.cos(a) * rx, py = cy0 + Math.sin(a) * ry, front = Math.sin(a) > 0;
      sunBand(L, 'pr', [px, py], [px0 + (px - px0) * 0.3, py0 + (py - py0) * 0.1 + 6], { n: 3, w: P ? 18 : 24, glow: 0.4, speed: 70, narr: { band: 'pole', absorbed: 'pole' } });
      L.attrs(L.shape('ps:g', 'g', { html: sun(0, 0, P ? 13 : 16, { id: 'td' }) }), { transform: `translate(${r1(px)} ${r1(py)}) scale(${front ? 1 : 0.8})`, 'data-narr': 'pole' });
    }
  }
}
