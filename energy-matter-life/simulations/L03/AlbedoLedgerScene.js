// AlbedoLedgerScene - blk-l03-s04, 3 beats. Six surfaces of Table 13.1. Snow, ice and crushed rock carry the book's
// ranges; light soil 0.25-0.45, black soil 0.05-0.15 and ocean water 0.05-0.10 are typical reference values.
//   step 0 six rows: a real swatch, the name, the range bar on a 0 to 1 scale and its two ends; book rows, then typical
//   step 1 tap a surface (Snow at rest): one band of 10 rays meets a tray of it; round(10 x mid albedo) rays turn back,
//          the rest end in it and it glows; absorbed = 1 - albedo with that row's ends (snow 0.10 to 0.20)
//   step 2 two pictures: polar snow and ice sends most rays back (0.85), dark ocean water takes most in (0.08) and warms
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, tag, sun, keep, sunBand, heatOut } from '../shared/EmlFlow.js';
import { surfCols, swatch, tray, tagBesideBand } from './TrayArt.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const ROWS = [
  { id: 'snow', kind: 'snow', name: 'Snow', lo: 0.8, hi: 0.9 },
  { id: 'ice', kind: 'ice', name: 'Ice', lo: 0.5, hi: 0.7 },
  { id: 'rock', kind: 'rock', name: 'Crushed rock', lo: 0.25, hi: 0.3 },
  { id: 'lsoil', kind: 'lightSoil', name: 'Light soil', lo: 0.25, hi: 0.45, typ: true },
  { id: 'bsoil', kind: 'blackSoil', name: 'Black soil', lo: 0.05, hi: 0.15, typ: true },
  { id: 'ocean', kind: 'ocean', name: 'Ocean water', lo: 0.05, hi: 0.1, typ: true },
];
const RUN_S = 16;
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const r1 = (v) => Math.round(v * 10) / 10;
const TXT = (x, y, t, size, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${o.anchor ?? 'start'}" style="font:${o.weight ?? 700} ${size}px ${o.display ? 'var(--sim-font-display, var(--sim-font))' : 'var(--sim-font)'};fill:${o.col ?? 'var(--sim-label)'}">${t}</text>`;

const CSS = Cast.CAST_CSS + `
.lg-hit { position: absolute; transform: translate(-50%, -50%); pointer-events: auto; cursor: pointer; touch-action: manipulation;
  background: transparent; border: 0; border-radius: 16px; padding: 0; color: transparent; }
.lg-hit:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 2px; }
`;

export class AlbedoLedgerScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 474;
  static PORTRAIT_HEIGHT = 644;
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Six surfaces with their albedo on a scale from 0 to 1: snow 0.80 to 0.90, ice 0.50 to 0.70, crushed rock 0.25 to 0.30 from the book, and typical values for light soil, black soil and ocean water. Tap a surface to see the light it reflects and absorbs; then polar ice sends most light back while dark ocean water takes most in.';
  static CONTROLS = [];

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 620 : 450; }

  async setup() {
    this._sel = 'snow';
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-row]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 1) return;
      this._sel = b.dataset.row;
      this.clockReset?.(); this.play(RUN_S);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this.play(RUN_S); }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex;
    const bg = Cast.mixc(Cast.LAND.concrete, Cast.LAND.sand, 70);
    let s = `<rect width="${W}" height="${H}" style="fill:${glossOf(bg, 86)}"/>`;
    this._v = { W, H, p };
    if (step === 0) return { svg: s + this._table(W, H, p), floor: H };
    if (step === 1) return this._split(W, H, p, s);
    return { svg: s + this._two(W, H, p), floor: H };
  }

  // ------------------------------------------------------------ b0: the table
  _table(W, H, p) {
    const fs = p ? 22 : 26, bgc = Cast.mixc(Cast.LAND.concrete, Cast.LAND.sand, 70), bg = () => bgc;
    let s = '';
    const bx0 = p ? 62 : 250, bx1 = p ? W - 14 : 420, X = (v) => bx0 + (bx1 - bx0) * v;
    // the 0 to 1 scale above the bars (data-narr all with the bars)
    s += `<g data-narr="all">${TXT(X(0), 30, '0', fs, { anchor: 'middle', display: true })}${TXT(X(0.5), 30, '0.5', fs, { anchor: 'middle', display: true, col: 'var(--sim-muted, var(--sim-label))' })}${TXT(X(1), 30, '1', fs, { anchor: 'middle', display: true })}`
      + `<path d="M${X(0)} 40V48M${X(0.5)} 40V48M${X(1)} 40V48" style="stroke:var(--sim-label);stroke-width:3;stroke-linecap:round"/></g>`;
    const secH = p ? 34 : 34, rowH = p ? 74 : 52, top0 = 54;
    let y = top0;
    ROWS.forEach((r, i) => {
      if (i === 0 || i === 3) {
        s += tag(10, y + secH / 2, i === 0 ? 'From the book' : 'Typical values', { size: p ? 20 : 22, align: 'left', tone: i === 0 ? 'var(--sim-series-1)' : 'var(--sim-series-5)' });
        y += secH;
      }
      const cy = y + rowH / 2, sw = p ? 44 : 44, sy = p ? y + 8 : cy - sw / 2;
      // the label part: swatch and name
      let lab = swatch(10, sy, sw, r.kind, `lg-sw${i}`);
      lab += p ? TXT(62, y + 26, r.name, fs, { weight: 800 }) : TXT(64, cy + 9, r.name, fs, { weight: 800 });
      s += `<g data-narr="${r.id}">${lab}</g>`;
      // the bar part: track, range bar, its two ends
      const by = p ? y + 50 : cy, x0 = X(r.lo), x1 = X(r.hi), w = Math.max(16, x1 - x0), mx = (x0 + x1) / 2, C = surfCols(r.kind);
      let bar = `<rect x="${bx0}" y="${by - 6}" width="${bx1 - bx0}" height="12" rx="6" style="fill:${shade(bg(), 80)};stroke:${shade(bg(), 60)};stroke-width:1.5"/>`;
      bar += `<rect class="sv-grow" x="${r1(mx - w / 2)}" y="${by - 13}" width="${r1(w)}" height="26" rx="10" style="fill:${C.top};stroke:${C.rim};stroke-width:2.5;--d:${(i * 0.08).toFixed(2)}s"/>`;
      bar += `<path d="M${r1(mx - w / 2 + 6)} ${by - 8}H${r1(mx + w / 2 - 6)}" style="stroke:${glossOf(C.top, 45)};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`;
      const rt = `${f2(r.lo)}-${f2(r.hi)}`;
      bar += p ? TXT(W - 14, y + 26, rt, fs, { anchor: 'end', display: true }) : TXT(bx1 + 14, cy + 9, rt, fs, { display: true });
      s += `<g data-narr="${r.id} all">${bar}</g>`;
      y += rowH;
    });
    return s;
  }

  // ------------------------------------------------------------ b1: tap a surface, the band splits
  _split(W, H, p, s) {
    const cols = p ? 2 : 3, cw = p ? (W - 24) / 2 : (W - 32) / 3, ch = p ? 54 : 54, gx = p ? 8 : 10, x0 = (W - (cols * cw + (cols - 1) * gx)) / 2;
    let over = '';
    ROWS.forEach((r, i) => {
      const c = i % cols, rr = Math.floor(i / cols), x = x0 + c * (cw + gx), y = 10 + rr * (ch + 8), on = this._sel === r.id;
      const face = on ? 'var(--sim-accent)' : 'var(--sim-bg-surface)', rim = on ? shade('var(--sim-accent)', 60) : 'var(--sim-stroke)';
      s += `<g data-narr="${r.id}"><rect x="${r1(x)}" y="${y + 5}" width="${r1(cw)}" height="${ch}" rx="16" style="fill:${shade(rim, 80)}"/>`
        + `<rect x="${r1(x)}" y="${y}" width="${r1(cw)}" height="${ch}" rx="16" style="fill:${face};stroke:${rim};stroke-width:3"/>`
        + swatch(x + 8, y + (ch - (p ? 26 : 30)) / 2, p ? 26 : 30, r.kind, `lg-c${i}`)
        + TXT(x + (p ? 40 : 46), y + ch / 2 + 7, r.name, p ? 17 : 20, { weight: 800, col: on ? 'var(--sim-ink-on-accent, var(--sim-bg-deep))' : 'var(--sim-label)' }) + '</g>';
      over += `<button type="button" class="tap btn lg-hit" data-row="${r.id}" aria-pressed="${on}" aria-label="${r.name}" style="left:${r1(x + cw / 2)}px;top:${r1(y + ch / 2)}px;width:${r1(cw)}px;height:${ch}px"></button>`;
    });
    const r = ROWS.find((q) => q.id === this._sel) ?? ROWS[0];
    const gTop = 10 + Math.ceil(6 / cols) * (ch + 8) + 4;
    // a strip of sky with the Sun, then the tray of the chosen surface
    s += `<defs><linearGradient id="lg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.skyTop}"/><stop offset="1" style="stop-color:${COL.skyLow}"/></linearGradient>`
      + `<radialGradient id="lg-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.85"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient></defs>`;
    const skyB = p ? H - 150 : H - 150;
    s += `<rect x="8" y="${gTop}" width="${W - 16}" height="${skyB - gTop}" rx="18" style="fill:url(#lg-sky)"/>`;
    const sunP = p ? [52, gTop + 48] : [70, gTop + 52];
    s += sun(sunP[0], sunP[1], p ? 26 : 30, { id: 'lg', W, rays: false });
    const tw = p ? 210 : 250, tcx = p ? W * 0.46 : W * 0.42, ty = skyB - (p ? 64 : 76);
    const T = tray(tcx, ty, tw, r.kind, { id: 'lg-t', depth: tw * 0.2, narr: r.id });
    s += T.svg;
    this._sp = { sun: sunP, from: [sunP[0] + 20, sunP[1] + 18], to: [tcx - tw * 0.06, T.surf.y], bw: p ? 86 : 104, rLen: p ? 120 : 140, a: (r.lo + r.hi) / 2, narr: r.id };
    const fs = p ? 20 : 26, ab = `${f2(1 - r.hi)} to ${f2(1 - r.lo)}`;
    s += tag(W / 2, H - (p ? 82 : 86), 'absorbed = 1 - albedo', { size: fs });
    s += tag(W / 2, H - (p ? 34 : 36), `${r.name}: ${ab} absorbed`, { size: fs, tone: COL.heat });
    // the reflected tag beside the turned rays (never on them), placed from the same band the motion draws
    const q = this._sp;
    s += tagBesideBand(q.from, q.to, q.bw, q.rLen, 'reflected', { size: p ? 20 : 24, tone: COL.rayRim, box: [14, gTop + 6, W - 14, skyB - 6],
      avoid: [[sunP[0] - 44, sunP[1] - 44, sunP[0] + 44, sunP[1] + 44], [tcx - tw / 2 - 4, ty - 4, tcx + tw / 2 + 4, H]] });
    return { svg: s, over, floor: H };
  }

  // ------------------------------------------------------------ b2: polar ice and dark ocean
  _two(W, H, p) {
    const boxes = p ? [{ x: 8, y: 8, w: W - 16, h: 280 }, { x: 8, y: 300, w: W - 16, h: 280 }] : [{ x: 8, y: 8, w: (W - 24) / 2, h: H - 18 }, { x: W / 2 + 4, y: 8, w: (W - 24) / 2, h: H - 18 }];
    this._boxes = boxes;
    let s = `<defs><linearGradient id="lg-sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.skyTop}"/><stop offset="1" style="stop-color:${COL.skyLow}"/></linearGradient>`
      + `<radialGradient id="lg2-glow"><stop offset="0" style="stop-color:${COL.sunLit};stop-opacity:0.85"/><stop offset="1" style="stop-color:${COL.ray};stop-opacity:0"/></radialGradient>`;
    boxes.forEach((b, i) => { s += `<clipPath id="lg-clip${i}"><rect x="${b.x}" y="${b.y}" width="${r1(b.w)}" height="${b.h}" rx="18"/></clipPath>`; });
    s += '</defs>';
    boxes.forEach((b, i) => {
      const hz = b.y + b.h * (p ? 0.5 : 0.48);
      b.hz = hz;
      let g = `<rect x="${b.x}" y="${b.y}" width="${r1(b.w)}" height="${b.h}" style="fill:url(#lg-sky2)"/>`;
      if (i === 0) {
        // polar snow and ice: far ice cliffs, a snowfield with drifts and blue shade, cracks in the sea ice
        const C = surfCols('snow'), I = surfCols('ice');
        g += `<path d="M${b.x} ${hz}L${b.x + b.w * 0.18} ${hz - 30}L${b.x + b.w * 0.34} ${hz - 18}L${b.x + b.w * 0.5} ${hz - 40}L${b.x + b.w * 0.72} ${hz - 14}L${b.x + b.w} ${hz - 26}V${hz + 10}H${b.x}Z" style="fill:${I.top};stroke:${I.rim};stroke-width:2.5;stroke-linejoin:round"/>`;
        g += `<path d="M${b.x + b.w * 0.5} ${hz - 40}L${b.x + b.w * 0.58} ${hz + 4}L${b.x + b.w * 0.72} ${hz - 14}Z" style="fill:${I.deep};opacity:0.55"/>`;
        g += `<rect x="${b.x}" y="${hz}" width="${r1(b.w)}" height="${r1(b.y + b.h - hz)}" style="fill:${C.top}"/>`;
        for (let k = 0; k < 6; k++) {
          const yy = hz + 16 + k * (b.h - (hz - b.y)) / 6.4, xx = b.x + ((k * 37) % 60) + 10;
          g += `<path d="M${r1(xx)} ${r1(yy + 8)}Q${r1(xx + b.w * 0.25)} ${r1(yy - 6)} ${r1(xx + b.w * 0.55)} ${r1(yy + 6)}" style="fill:none;stroke:${C.deep};stroke-width:4;stroke-linecap:round;opacity:0.45"/>`
            + `<path d="M${r1(xx + 8)} ${r1(yy + 2)}Q${r1(xx + b.w * 0.22)} ${r1(yy - 9)} ${r1(xx + b.w * 0.42)} ${r1(yy)}" style="fill:none;stroke:${glossOf(C.top, 30)};stroke-width:3;stroke-linecap:round;opacity:0.9"/>`;
        }
      } else {
        // dark ocean water: a horizon, darker with depth, rows of waves with lit crests
        const D = surfCols('ocean');
        g += `<defs><linearGradient id="lg-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${D.top}"/><stop offset="1" style="stop-color:${D.deep}"/></linearGradient></defs>`;
        g += `<rect x="${b.x}" y="${hz}" width="${r1(b.w)}" height="${r1(b.y + b.h - hz)}" style="fill:url(#lg-sea)"/>`;
        for (let k = 0; k < 7; k++) {
          const yy = hz + 10 + k * (b.y + b.h - hz) / 7.2, a = 3 + k * 1.2, step = 26 + k * 6;
          let d = `M${b.x - 10} ${r1(yy)}`;
          for (let x = b.x - 10; x < b.x + b.w + step; x += step) d += `q${r1(step / 4)} ${-a} ${r1(step / 2)} 0t${r1(step / 2)} 0`;
          g += `<path d="${d}" style="fill:none;stroke:${glossOf(D.top, 40 + k * 4)};stroke-width:${r1(1.6 + k * 0.4)};opacity:0.7"/>`;
        }
      }
      s += `<g clip-path="url(#lg-clip${i})">${g}</g><rect x="${b.x}" y="${b.y}" width="${r1(b.w)}" height="${b.h}" rx="18" style="fill:none;stroke:var(--sim-stroke);stroke-width:3"/>`;
      const sp = [b.x + 40, b.y + 40];
      b.sun = sp;
      s += sun(sp[0], sp[1], p ? 20 : 24, { id: 'lg2', W, rays: false });
      const fs = p ? 20 : 24;
      s += p ? tag(b.x + b.w - 10, b.y + 30, i === 0 ? 'Polar snow and ice' : 'Ocean water', { size: fs, align: 'right' })
        : tag(b.x + b.w / 2, b.y + b.h - 28, i === 0 ? 'Polar snow and ice' : 'Ocean water', { size: fs });
    });
    return s;
  }

  // ------------------------------------------------------------ motion
  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st || !this._v) return;
    const live = this.live, step = this.stepIndex, p = this._v.p;
    keep(live, { run: RUN_S });
    if (step === 1 && this._sp) {
      const q = this._sp;
      sunBand(live, 'b', q.from, q.to, { n: 10, w: q.bw, reflect: q.a, surfaceY: q.to[1], reflectLen: q.rLen, narr: { band: q.narr, reflected: q.narr, absorbed: q.narr }, run: RUN_S });
      live.attrs(live.shape('b:abs', 'g'), { style: `opacity:${r1((0.2 + 0.8 * (1 - q.a)) * 100) / 100}` });
    }
    if (step === 2 && this._boxes) {
      this._boxes.forEach((b, i) => {
        const to = [b.x + b.w * (p ? 0.42 : 0.5), b.hz + (b.y + b.h - b.hz) * (p ? 0.5 : 0.36)];
        sunBand(live, `s${i}`, [b.sun[0] + 14, b.sun[1] + 14], to, { n: 10, w: p ? 90 : 84, reflect: i === 0 ? 0.85 : 0.08, surfaceY: to[1], reflectLen: p ? 90 : 120, glow: i === 1, run: RUN_S,
          narr: { band: i ? 'ocean' : 'snow', reflected: i ? 'ocean' : 'snow', absorbed: i ? 'ocean' : 'snow' } });
        // the ocean warms: faint heat lines rise from it; the ice gives out almost none
        if (i === 1) heatOut(live, 'oh', b.x + b.w * 0.6, to[1] + 6, b.w * 0.3, { strength: 0.6, n: 3, h: p ? 80 : 110, narr: 'ocean', run: RUN_S });
        const th = p ? 100 : 120, tx = b.x + b.w - (p ? 34 : 34), ty = b.y + b.h - th - (p ? 26 : 70);
        const tg = live.shape(`th${i}`, 'g');
        tg.innerHTML = Cast.thermometer(tx, ty, th, i === 0 ? 0.18 : 0.62);
      });
    }
  }
}
