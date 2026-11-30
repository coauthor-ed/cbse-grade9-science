// IndiaSunScene - blk-l02-s05, 4 beats. India only from the Survey of India layer (EmlFlow indiaInset, credit inside).
// b0 the tropical and sub-tropical parts, Tropic of Cancer, a steep band of sunlight falling on the land.
// b1 the land warms and the southwest monsoon moves in from the Arabian Sea and the Bay of Bengal, clouds drifting with it.
// b2 insolation measured across India (dots appear), a short timeline and a plain closed book with its title only.
// b3 the Thar tinted on the map, a panel square to scale (5000 sq km, about 2.5 per cent), a zoom box of panel rows;
//    Add gaps triples the square. Positions are approximate; the square is placed, not a real site.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { loadIndia, indiaInset, sky, cloud, tag, COL, RUN, keep, grow, smooth, track, sunBand, airArrow, heatOut } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const r1 = (v) => Math.round(v * 10) / 10;
const PANEL_KM2 = 5000;
// rough places where sunshine is measured (approximate spread, not named stations)
const DOTS = [[77.2, 28.6], [72.8, 19.1], [80.3, 13.1], [88.4, 22.6], [78.5, 17.4], [75.8, 26.9], [73.0, 26.3], [76.9, 8.5], [91.7, 26.1],
  [85.1, 25.6], [77.6, 12.9], [72.6, 23.0], [81.6, 21.3], [74.8, 32.7], [83.0, 25.3], [70.9, 22.3]];
const ARAB = [[64.5, 8.5], [68.8, 12.5], [72.4, 17], [75.5, 21.2], [77.5, 24]];
const BAY = [[85.5, 8], [89.2, 13.5], [90, 19.5], [87, 24.2], [82, 26.6]];

const CSS = Cast.CAST_CSS + `
.is-btn { position: absolute; transform: translate(-50%, -50%); min-height: 56px; padding: 6px 24px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill); box-shadow: 0 calc(5px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.is-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.is-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class IndiaSunScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'India in the tropical and sub-tropical regions under steep sunlight; the southwest monsoon moving onto the land; insolation mapped across India in the 1950s and the 1982 atlas; and a square of solar panels in the Thar desert drawn to scale.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 464;

  css() { return CSS; }
  // portrait b0/b1: the stage ends just under the map and its tag row (no empty band)
  stageHeight(st) { return !st.portrait ? 440 : this.stepIndex <= 1 ? (this.stepIndex === 0 ? 70 : 12) + Math.min(st.W - 16, 400) + 66 : 610; }

  async setup() {
    this._gaps = false; this._gapAt = -1;
    // wait a short while for the India layer so the first paint has the map; never block the host longer
    const late = new Promise((r) => setTimeout(() => r(null), 3000));
    try { this._geo = await Promise.race([loadIndia(), late]); } catch (_) { this._geo = null; }
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="gaps"]');
      if (!b || !this.root.contains(b) || this.stepIndex !== 3) return;
      this._gaps = !this._gaps;
      this.clockReset?.(); this.play(1.2);
      this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
    // the India layer can be slow on first load: keep trying in the background and repaint when it arrives
    if (!this._geo) this._retryMap(0);
  }
  _retryMap(i) {
    if (i > 6 || this._geo) return;
    setTimeout(async () => {
      try { this._geo = await loadIndia(); } catch (_) { this._geo = null; }
      if (this._geo && this.root?.isConnected !== false) { this.repaint(); this.play(RUN); } else this._retryMap(i + 1);
    }, 600 * (i + 1));
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  enter() { this._gaps = false; this.play(RUN); }
  busy() { return false; }

  // a tag at (tx, ty) with a short leader to the point (px, py) it names
  _lead(px, py, tx, ty, text, o = {}) {
    const al = o.align ?? 'left', size = o.size ?? 26, ex = al === 'left' ? tx - 4 : al === 'right' ? tx + 4 : tx;
    return `<g${o.narr ? ` data-narr="${o.narr}"` : ''}><path d="M${r1(px)} ${r1(py)}L${r1(ex)} ${r1(ty)}" style="fill:none;stroke:${COL.ink};stroke-width:2.5;opacity:0.7"/>`
      + `<circle cx="${r1(px)}" cy="${r1(py)}" r="5" style="fill:${COL.ink}"/>${tag(tx, ty, text, { size, align: al })}</g>`;
  }
  // India tinted by latitude (clipped to the India outline)
  _band(v, lat0, lat1, col, a, id) {
    const p = v.at([60, lat1]), q = v.at([104, lat0]);
    return `<defs><clipPath id="${id}"><path d="${v.india}"/></clipPath></defs><rect x="${r1(p[0])}" y="${r1(p[1])}" width="${r1(q[0] - p[0])}" height="${r1(q[1] - p[1])}" clip-path="url(#${id})" style="fill:${col};opacity:${a}"/>`;
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, s = this.stepIndex, geo = this._geo, fs = p ? 22 : 26;
    if (!geo) return { svg: tag(W / 2, H / 2, 'Loading the map', { size: fs }) };
    let svg = '', over = '';
    this._v = null; this._vs = s;
    if (s <= 1) {
      const box = p ? { x: 8, y: s === 0 ? 70 : 12, w: W - 16, h: Math.min(W - 16, 400) } : { x: 12, y: 12, w: 430, h: H - 24 };
      this._box = box;
      const inner = (v) => {
        this._v = v;
        let m = this._band(v, 5, 23.5, 'var(--sim-warning)', s === 0 ? 0.5 : 0.22, 'is-tr') + this._band(v, 23.5, 37.5, 'var(--sim-ice)', s === 0 ? 0.42 : 0.16, 'is-st');
        if (s === 1) m += `<path d="${v.india}" style="fill:${COL.heat};opacity:0.22"/>`;
        const a = v.at([64, 23.5]), b = v.at([100, 23.5]);
        m += `<g data-narr="tropic"><path d="M${r1(a[0])} ${r1(a[1])}H${r1(b[0])}" style="stroke:${COL.ink};stroke-width:3;stroke-dasharray:12 8;opacity:${s === 0 ? 0.9 : 0.4}"/></g>`;
        return m;
      };
      svg += indiaInset(geo, box, { extent: [[64, 5], [100, 37]], inner });
      const v = this._v;
      if (v && s === 0) {
        const tr = v.at([100, 23.5]), t1 = v.at([78, 16]), t2 = v.at([79, 27.5]);
        const R = { size: fs, align: 'right' }, ne = v.at([99, 35.2]), se = v.at([99, 8.5]);
        svg += (p ? this._lead(...v.at([84, 29]), ne[0], ne[1], 'sub-tropical', R) : this._lead(...v.at([88, 27.6]), W - 10, v.at([0, 31])[1], 'sub-tropical', R))
          + this._lead(...v.at([80, 14]), se[0], se[1], 'tropical', R);
        svg += p ? this._lead(tr[0] - 10, tr[1], W - 14, box.y + box.h + 34, 'Tropic of Cancer', R)
          : this._lead(tr[0] - 6, tr[1], W - 10, tr[1] - 40, 'Tropic of Cancer', R);
      }
      if (v && s === 1) {
        const b1 = v.at(BAY[1]), ne = v.at([99, 35.2]), R = { size: fs, align: 'right' };
        svg += p ? this._lead(b1[0] + 8, b1[1] + 6, W - 14, box.y + box.h + 34, 'southwest monsoon', R)
          : this._lead(b1[0] + 10, b1[1] + 6, W - 10, b1[1] + 30, 'southwest monsoon', R);
        svg += this._lead(...v.at([78.6, 15.2]), ne[0], ne[1], 'land warms', R);
      }
    } else if (s === 2) {
      const box = p ? { x: 8, y: 8, w: W - 16, h: 250 } : { x: 12, y: 30, w: 280, h: 380 };
      this._box = box;
      svg += indiaInset(geo, box, { extent: [[64, 5], [100, 37]], inner: (v) => { this._v = v; return ''; } });
      svg += this._timeline(st, box);
    } else {
      const box = p ? { x: 8, y: 8, w: W - 16, h: Math.min(W - 16, 300) } : { x: 12, y: 12, w: 290, h: H - 24 };
      this._box = box;
      svg += indiaInset(geo, box, { extent: 'northWest', regions: [{ name: 'thar', narr: 'desert', alpha: 0.8 }], inner: (v) => { this._v = v; return ''; } });
      const v = this._v, zb = p ? { x: 8, y: box.y + box.h + 12, w: W - 16, h: 130 } : { x: box.x + box.w + 18, y: 20, w: W - box.x - box.w - 30, h: 230 };
      this._zb = zb;
      svg += this._zoom(zb);
      if (v) {
                const tt = v.at([79.6, 31.8]);
        svg += this._lead(...v.at([72.8, 28.4]), tt[0], tt[1], 'Thar desert', { size: fs, narr: 'desert', align: 'right' });
        const bx = p ? W * 0.5 : zb.x + zb.w / 2, by = p ? zb.y + zb.h + 96 : zb.y + zb.h + 130;
        const share = this._gaps ? 'with gaps: about 7.5 per cent' : 'panels: about 2.5 per cent';
        svg += `<g data-narr="panels">${tag(p ? W / 2 : zb.x + zb.w / 2, p ? zb.y + zb.h + 34 : zb.y + zb.h + 60, share, { size: p ? 20 : 22, align: 'center' })}</g>`;
        over += `<button type="button" class="is-btn" data-act="gaps" style="left:${r1(bx)}px;top:${r1(by)}px">${this._gaps ? 'Panels only' : 'Add gaps'}</button>`;
      }
    }
    return { svg, over };
  }

  // b2: two dated steps on a line, and a plain closed book
  _timeline(st, box) {
    const W = st.W, H = st.H, p = st.portrait, fs = p ? 22 : 26;
    const x = p ? 26 : box.x + box.w + 26, y0 = p ? box.y + box.h + 30 : 54;
    let s = `<path d="M${x} ${y0}V${p ? y0 + 124 : y0 + 130}" style="stroke:${COL.ink};stroke-width:4;stroke-linecap:round;opacity:0.5"/>`;
    const ent = (y, yr, lines) => `<circle cx="${x}" cy="${y}" r="10" style="fill:var(--sim-accent);stroke:${COL.ink};stroke-width:2.5"/>`
      + `<text x="${x + 22}" y="${y + 10}" style="font:700 ${fs + 6}px var(--sim-font-display);fill:var(--sim-accent)">${yr}</text>`
      + lines.map((l, i) => `<text x="${x + 22}" y="${y + 14 + (i + 1) * (fs + 10)}" style="font:600 ${fs}px var(--sim-font);fill:${COL.ink}">${l}</text>`).join('');
    s += ent(y0, '1950s', ['Insolation mapped', 'across India']);
    s += ent(p ? y0 + 124 : y0 + 130, '1982', p ? ['First insolation atlas'] : ['First insolation', 'atlas']);
    // the book: closed, cover and spine, page edges, title only
    const bw = p ? 150 : 180, bh = p ? 112 : 120, bx = p ? W - bw - 16 : W - bw - 30, by = p ? y0 + 186 : H - bh - 14;
    const cov = 'var(--sim-series-5)', pages = Cast.LAND.concrete;
    s += `<g data-narr="book">${Cast.shadow(bx + bw / 2 + 6, by + bh + 4, bw * 1.1)}`
      + `<path d="M${bx + 10} ${by + 8}h${bw}v${bh}h-${bw}Z" style="fill:${pages};stroke:${COL.ink};stroke-width:2"/>`
      + `<path d="M${bx + 14} ${by + bh}h${bw - 4}M${bx + 14} ${by + bh + 3}h${bw - 4}" style="stroke:${COL.ink};stroke-width:1.2;opacity:0.4"/>`
      + `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" style="fill:${cov};stroke:color-mix(in oklab, ${cov} 55%, black);stroke-width:3"/>`
      + `<rect x="${bx}" y="${by}" width="16" height="${bh}" rx="5" style="fill:color-mix(in oklab, ${cov} 70%, black)"/>`
      + `<path d="M${bx + 20} ${by + 6}h${bw - 26}" style="stroke:color-mix(in oklab, ${cov} 55%, white);stroke-width:3;stroke-linecap:round"/>`;
    const tl = ['Solar', 'Radiation', 'Over India'], ts = p ? 20 : 24;
    tl.forEach((l, i) => { s += `<text x="${bx + 8 + bw / 2}" y="${by + bh * 0.3 + i * (ts + 8)}" text-anchor="middle" style="font:700 ${ts}px var(--sim-font-display);fill:var(--sim-ink-on-5, white)">${l}</text>`; });
    return s + '</g>';
  }

  // b3 zoom box: a desert from a little above with rows of panels (spread out when gaps are added)
  _zoom(z) {
    const id = 'is-z', hz = z.y + z.h * 0.26, sand = Cast.LAND.sand;
    let s = `<defs><clipPath id="${id}"><rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="14"/></clipPath></defs><g data-narr="panels"><g clip-path="url(#${id})">`;
    s += sky({ W: z.x + z.w, horizon: hz, id: 'isz', stars: false });
    s += `<rect x="${z.x}" y="${r1(hz)}" width="${z.w}" height="${r1(z.y + z.h - hz)}" style="fill:${sand}"/>`;
    for (let i = 0; i < 3; i++) {
      const y = hz + 4 + i * 9;
      s += `<path d="M${z.x} ${r1(y + 6)}Q${r1(z.x + z.w * (0.2 + i * 0.2))} ${r1(y - 4)} ${r1(z.x + z.w * 0.55)} ${r1(y + 4)}T${z.x + z.w} ${r1(y + 2)}" style="fill:none;stroke:color-mix(in oklab, ${sand} 70%, black);stroke-width:2;opacity:0.5"/>`;
    }
    const g = this._gaps;
    s += Cast.panelRows(z.x + z.w * 0.08, hz + z.h * 0.08, z.w * 0.84, z.h * 0.6, { rows: g ? 2 : 3, gap: g ? 2.2 : 1, cols: g ? 4 : 5, narr: 'panels' });
    s += `</g><rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="14" style="fill:none;stroke:${COL.ink};stroke-width:3"/></g>`;
    return s;
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const v = this._v, live = this.live, s = this.stepIndex;
    if (!st || !v || this._vs !== s) return;
    t = Number.isFinite(t) ? t : live.t;
    const p = st.portrait, box = this._box;
    if (s === 0) {
      const c = v.at([79, 20]);
      sunBand(live, 'sun', [c[0] - box.w * 0.1, Math.max(4, box.y - 60)], [c[0], c[1] + box.h * 0.06], { n: 7, w: box.w * 0.5, glow: false, narr: { band: 'sunlight', absorbed: 'sunlight' } });
    }
    if (s === 1) {
      const P = (pts) => pts.map((q) => v.at(q));
      airArrow(live, 'arab', P(ARAB), 'cool', { size: p ? 0.8 : 1, narr: 'monsoon' });
      airArrow(live, 'bay', P(BAY), 'cool', { size: p ? 0.8 : 1, narr: 'monsoon' });
      const a = v.at([78.6, 14.2]);
      heatOut(live, 'land', a[0] - 30, a[1], 60, { strength: 0.6, h: p ? 40 : 50, narr: 'land' });
      keep(live, { run: RUN });
      // monsoon clouds drift in with the winds and fade over the land, then the next one comes
      let k = 0;
      for (const [route, off] of [[ARAB, 0], [ARAB, 0.5], [BAY, 0.25], [BAY, 0.75]]) {
        const tr = track(smooth(P(route))), u = ((t / 9 + off) % 1 + 1) % 1, q = tr.at(u * tr.L);
        const g = live.shape(`cl${k}`, 'g');
        if (!g.dataset.k) { g.innerHTML = cloud(0, 0, p ? 0.32 : 0.4, { kind: 'tower' }); g.dataset.k = '1'; }
        const a2 = Math.min(1, u / 0.15, (1 - u) / 0.2);
        live.attrs(g, { transform: `translate(${r1(q.x)} ${r1(q.y - 8)})`, 'data-narr': 'monsoon', style: `opacity:${r1(Math.max(0, a2) * 100) / 100}` });
        k++;
      }
    }
    if (s === 2) {
      DOTS.forEach(([lo, la], i) => {
        const q = v.at([lo, la]), k = grow(t, 0.3 + i * 0.12, 0.5), g = live.shape(`d${i}`, 'circle');
        live.attrs(g, { cx: r1(q[0]), cy: r1(q[1]), r: r1(Math.max(0.01, 7 * k)), 'data-narr': 'measured', style: `fill:${COL.sun};stroke:${COL.rayRim};stroke-width:2.5` });
      });
      keep(live, { run: 4 });
    }
    if (s === 3) {
      // the panel square to scale: side = sqrt(5000 sq km) (x 3 area with gaps), 1 degree of latitude = 111 km
      const c = v.at([71.6, 27.2]), n = v.at([71.6, 28.2]), pxKm = Math.abs(c[1] - n[1]) / 111;
      const s1 = Math.sqrt(PANEL_KM2) * pxKm, s3 = Math.sqrt(PANEL_KM2 * 3) * pxKm, k = grow(t, 0, 0.6);
      const side = this._gaps ? s1 + (s3 - s1) * k : s3 + (s1 - s3) * k, side2 = this._gapAt < 0 && !this._gaps ? s1 : side;
      const q = live.shape('sq', 'g'), z = this._zb, x0 = c[0] - side2 / 2, y0 = c[1] - side2 / 2;
      const A = p ? [[x0, y0 + side2], [z.x + 14, z.y], [x0 + side2, y0 + side2], [z.x + z.w - 14, z.y]] : [[x0 + side2, y0], [z.x, z.y + 14], [x0 + side2, y0 + side2], [z.x, z.y + z.h - 14]];
      q.innerHTML = `<path d="M${r1(A[0][0])} ${r1(A[0][1])}L${r1(A[1][0])} ${r1(A[1][1])}M${r1(A[2][0])} ${r1(A[2][1])}L${r1(A[3][0])} ${r1(A[3][1])}" style="stroke:${COL.ink};stroke-width:2;stroke-dasharray:6 5;opacity:0.6"/>`
        + `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(side2)}" height="${r1(side2)}" style="fill:color-mix(in oklab, var(--sim-sea-deep) 70%, black);stroke:${COL.ink};stroke-width:2.5"/>`;
      live.attrs(q, { 'data-narr': 'panels' });
      if (this._gaps) this._gapAt = 1;
      keep(live, { run: 1.2 });
    }
  }
}
