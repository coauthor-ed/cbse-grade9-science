// KeelingCurveScene - blk-l08-s07. The Keeling curve: CO2 in the air from 1960 to 2025 (values from the printed figure).
// Beat 0: the whole curve; drag the marker to read any year. Beat 1: zoomed on a few years: a leafy tree at each dip
// (northern summer, plants absorb CO2), a bare tree at each climb. Beat 2: 315 ppm in 1960 and 420 ppm, the rise
// bracketed: up about a third. Beat 3: the climb lit warm beside three drawn results (greenhouse effect, glaciers
// melting, stronger monsoon); the rest of the graph dimmed.
import { SvgScene, fill, stroke, panelSvg } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, tag, keep, sun, cloud, heatOut, rainFall } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const Y0 = 1960, Y1 = 2025, PPM_MIN = 310, PPM_MAX = 440;
const ZOOM = [2017, 2023];
const Y_END = 2023;
/** Annual means 1960..2025, the sixty-six plotted values, taken from the printed figure. */
const ANNUAL = [
  316.91, 317.64, 318.45, 318.96, 319.62, 320.04, 321.38, 322.16, 323.04, 324.62, 325.68,
  326.32, 327.45, 329.14, 330.18, 331.11, 332.03, 333.84, 335.41, 336.84, 338.76, 340.12,
  341.45, 343.05, 344.87, 346.12, 347.58, 349.19, 351.56, 353.12, 354.45, 355.70, 356.54,
  357.16, 358.83, 360.82, 362.61, 363.73, 366.70, 368.38, 369.55, 371.14, 373.28, 375.77,
  377.52, 379.80, 381.90, 383.79, 385.60, 387.43, 389.90, 391.65, 393.85, 396.52, 398.65,
  400.83, 404.24, 406.55, 408.52, 411.44, 414.24, 416.45, 418.56, 421.08, 424.61, 427.90,
];

const mean = (y) => {
  // Annual means sit at mid-year; between them the line runs straight.
  const t = Math.max(0, Math.min(ANNUAL.length - 1, y - Y0 - 0.5)), i = Math.floor(t), j = Math.min(ANNUAL.length - 1, i + 1);
  return ANNUAL[i] + (ANNUAL[j] - ANNUAL[i]) * (t - i);
};
/** The yearly swing, about 6 ppm from top to bottom: highest in May, falling fast to its lowest in late September. */
function swing(f) {
  const top = 0.37, low = 0.74, u = f < top ? f + 1 : f;
  if (u < low + 0) return 3 * Math.cos(Math.PI * (u - top) / (low - top));
  const r = (u + (u < low ? 1 : 0) - low) / (1 + top - low);
  return -3 * Math.cos(Math.PI * Math.min(1, r));
}
const valueAt = (x) => mean(x) + swing(x - Math.floor(x));
function sampleRange(x0, x1, per = 12) {
  const pts = [], n = Math.ceil((x1 - x0) * per);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push({ x, y: valueAt(x) }); }
  return pts;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const f1 = (v) => Math.round(v * 10) / 10;
const LINE = 'var(--sim-series-1)', WARM = 'var(--sim-series-6)', MARK = 'var(--sim-accent)', INK = 'var(--sim-label)';
const CSS = Cast.CAST_CSS + `
.kc-num { font: 600 var(--kc-tick, 20px) var(--sim-font-display, var(--sim-font)); fill: var(--sim-label); }
`;

export class KeelingCurveScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 340;
  static PORTRAIT_HEIGHT = 344;
  static CONTROLS = [];
  static ARIA_LABEL = 'Line graph of carbon dioxide in the air in parts per million, 1960 to 2025. The curve climbs from about 315 ppm in 1960 to 420 ppm, with a small rise and dip in every year: it dips in the northern summer when growing plants absorb carbon dioxide, and climbs again for the rest of the year. The rise is about a third.';
  css() { return CSS; }
  // portrait stays short: the host budgets the phone panel from PORTRAIT_HEIGHT, and the ticks must stay 12 px on screen
  stageHeight(st) { return st.portrait ? 320 : 380; }
  enter() { this._year = 2000; this.play(RUN); }
  busy() { return false; }
  async setup() { this._year = 2000; await super.setup(); }

  /** The plot box and the value -> px maps for this beat. */
  frame(st) {
    const step = this.stepIndex, p = !!st.portrait, W = st.W, H = st.H, zoomed = step === 1;
    const [x0, x1] = zoomed ? ZOOM : [Y0, Y1];
    const [v0, v1] = zoomed ? [394, 428] : [PPM_MIN, PPM_MAX];
    let box = p ? { x: 50, y: 18, w: W - 64, h: H - 62 } : { x: 62, y: 20, w: W - 82, h: H - 66 };
    if (step === 3) box = p ? { x: 50, y: 14, w: W - 64, h: 100 } : { x: 56, y: 20, w: 226, h: H - 66 };
    const px = (v) => box.x + (v - x0) / (x1 - x0) * box.w, py = (v) => box.y + box.h - (v - v0) / (v1 - v0) * box.h;
    const vx = (q) => x0 + (q - box.x) / box.w * (x1 - x0);
    const xt = zoomed ? [2017, 2018, 2019, 2020, 2021, 2022, 2023] : (step === 3 || p ? [1960, 1980, 2000, 2020] : [1960, 1970, 1980, 1990, 2000, 2010, 2020]);
    const yt = zoomed ? [400, 410, 420] : [320, 360, 400, 440];
    const xl = zoomed && p ? [2017, 2019, 2021, 2023] : xt;
    return { box, px, py, vx, x0, x1, v0, v1, xt, xl, yt, zoomed, p };
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, F = this.frame(st), { box, px, py } = F;
    const z = p ? 20 : 24, tk = p ? 17 : 20;
    let s = panelSvg({ x: 2, y: 2, w: W - 4, h: H - 8 }, 18);
    // axes: grid, ticks and numbers (Fredoka, big), the plot floor
    let g = '';
    for (const v of F.yt) g += `<path d="M${f1(box.x)} ${f1(py(v))}H${f1(box.x + box.w)}" ${stroke('var(--sim-stroke)', 1.5, 'opacity:0.45')}/>`
      + `<text class="kc-num" x="${f1(box.x - 8)}" y="${f1(py(v) + tk * 0.36)}" text-anchor="end" style="font-size:${tk}px">${v}</text>`;
    for (const v of F.xt) g += `<path d="M${f1(px(v))} ${f1(box.y + box.h)}v7" ${stroke(INK, 2)}/>`;
    for (const v of F.xl) g += `<text class="kc-num" x="${f1(clamp(px(v), box.x + tk, box.x + box.w - tk))}" y="${f1(box.y + box.h + tk + 8)}" text-anchor="middle" style="font-size:${tk}px">${v}</text>`;
    g += `<path d="M${f1(box.x)} ${f1(box.y)}V${f1(box.y + box.h)}H${f1(box.x + box.w)}" ${stroke(INK, 3, 'fill:none;stroke-linecap:round')}/>`;
    s += `<g data-narr="axes">${g}</g>`;
    // the curve: a chunky line with a darker rim; beat 3 lights the climb warm and dims the rest
    const pts = sampleRange(F.x0, F.x1, F.zoomed ? 24 : 12);
    const d = (arr) => 'M' + arr.map((q) => `${f1(px(q.x))} ${f1(py(q.y))}`).join('L');
    const w = F.zoomed ? 6 : 2.2, rim = F.zoomed ? 3 : 1.6;
    const line = (dd, col, a = 1, narr = 'graph') => `<g data-narr="${narr}" style="opacity:${a}"><path d="${dd}" style="fill:none;stroke:color-mix(in oklab, ${col} 60%, var(--sim-label));stroke-width:${w + rim};stroke-linejoin:round;stroke-linecap:round"/>`
      + `<path d="${dd}" style="fill:none;stroke:${col};stroke-width:${w};stroke-linejoin:round;stroke-linecap:round"/></g>`;
    if (step === 3) {
      const cut = pts.findIndex((q) => q.x >= 1990);
      s += line(d(pts.slice(0, cut + 1)), LINE, 0.35) + line(d(pts.slice(cut)), WARM, 1, 'climb');
    } else s += line(d(pts), LINE, 1, F.zoomed ? 'teeth' : 'graph');
    const t = [];
    if (step === 0) {
      const ts = p ? 17 : 22;
      t.push(`<g data-narr="graph">${tag(box.x + (p ? 6 : 10), box.y + (p ? 28 : 34), ['CO2 in the air,', 'parts per million (ppm)'], { size: ts, align: 'left' })}</g>`);
      s += this._marker(F, p);
    }
    if (step === 1) {
      // a leafy tree under each dip (plants growing), a bare tree over each climb (plants resting)
      const th = p ? 28 : 38;
      let tr = '';
      for (let y = 2017; y <= 2022; y++) {
        const dx = y + 0.74, hx = y + 0.37;
        tr += Cast.tree(px(dx), py(valueAt(dx)) + 10 + th, th, { kind: 'broadleaf', seed: y });
        tr += bareTree(px(hx), py(valueAt(hx)) - 10, th * 0.9);
      }
      s += `<g data-narr="teeth">${tr}</g>`;
      const dl = 2021.74, ph = 2018.37;
      t.push(leader(px(dl), py(valueAt(dl)) + 14 + th, px(dl) - (p ? 30 : 40), box.y + box.h - (p ? 22 : 26), ['dips:', 'plants grow'], p ? 17 : 22, 'right', 'teeth'));
      t.push(leader(px(ph), py(valueAt(ph)) - 14 - th, px(ph) + (p ? 22 : 34), box.y + (p ? 24 : 28), 'climbs again', p ? 17 : 22, 'left', 'teeth', W));
    }
    if (step === 2) {
      const ax = px(1960), ay = py(valueAt(1960)), bx = px(2023.08), by = py(420), b315 = py(315);
      s += `<g data-narr="climb"><path d="M${f1(ax)} ${f1(b315)}H${f1(bx)}" ${stroke(MARK, 3, 'fill:none;stroke-dasharray:8 7')}/>`
        + dot(ax + 3, ay) + dot(bx, by) + '</g>';
      t.push(leader(ax + 6, ay - 8, box.x + (p ? 6 : 10), py(p ? 356 : 352), ['315 ppm', 'in 1960'], p ? 18 : z, 'left', 'climb', W));
      t.push(`<g data-narr="climb">${tag(bx - 12, py(p ? 434 : 433), '420 ppm', { size: z, align: 'right' })}</g>`);
      this._br = { x: bx, y0: b315, y1: by };
      t.push(`<g data-narr="climb">${tag(bx - 14, py(p ? 331 : 344), ['up about', 'a third'], { size: p ? 18 : z, align: 'right' })}</g>`);
    }
    if (step === 3) {
      // three results beside the climb: greenhouse effect, glaciers melting, stronger monsoon
      const R = this._rows = rows(W, H, p);
      let r = '';
      R.forEach((q, i) => {
        if (i === 0) r += `<path d="M${f1(q.ix - q.iw * 0.48)} ${f1(q.iy + q.ih * 0.42)}Q${f1(q.ix)} ${f1(q.iy - q.ih * 0.62)} ${f1(q.ix + q.iw * 0.48)} ${f1(q.iy + q.ih * 0.42)}" style="fill:color-mix(in srgb, ${WARM} 12%, transparent);stroke:${WARM};stroke-width:2.5;stroke-dasharray:6 5"/>`
          + `<rect x="${f1(q.ix - q.iw * 0.5)}" y="${f1(q.iy + q.ih * 0.38)}" width="${f1(q.iw)}" height="${f1(q.ih * 0.14)}" rx="5" ${fill('var(--sim-elev-low)', 'stroke:color-mix(in oklab, var(--sim-elev-low) 55%, var(--sim-label));stroke-width:2')}/>`
          + sun(q.ix - q.iw * 0.3, q.iy - q.ih * 0.18, q.ih * 0.16, { glow: false });
        if (i === 1) r += Cast.glacier(q.ix - q.iw * 0.5, q.iy - q.ih * 0.5, q.iw, q.ih, { length: 0.45, id: 'kcg' });
        if (i === 2) r += cloud(q.ix, q.iy + q.ih * 0.16, q.ih / 260, { kind: 'tower' });
        r += tag(q.tx, q.ty, q.text, { size: q.size, align: q.align });
      });
      s += `<g data-narr="balance">${r}</g>`;
    }
    s += `<g data-narr="tags">${t.join('')}</g>`;
    return { svg: s };
  }

  _marker(F, p) {
    const y = this._year, mx = F.px(y), my = F.py(valueAt(y)), b = F.box, rs = p ? 18 : 26;
    let m = `<g class="sv-drag" data-narr="marker"><rect x="${f1(mx - 30)}" y="${f1(b.y)}" width="60" height="${f1(b.h + 30)}" ${fill(INK, 'opacity:0')}/>`
      + `<path d="M${f1(mx)} ${f1(b.y)}V${f1(b.y + b.h)}" ${stroke(MARK, 3, 'stroke-dasharray:7 6')}/>`
      + `<circle cx="${f1(mx)}" cy="${f1(my)}" r="16" ${fill(MARK, 'opacity:0.22')}/>` + dot(mx, my, 9);
    // the grip on the axis: a round handle with two arrows (drag left or right)
    const gy = b.y + b.h;
    m += `<circle cx="${f1(mx)}" cy="${f1(gy + 2)}" r="15" ${fill('color-mix(in oklab, var(--sim-accent) 60%, var(--sim-label))')}/>`
      + `<circle cx="${f1(mx)}" cy="${f1(gy)}" r="15" ${fill(MARK, 'stroke:color-mix(in oklab, var(--sim-accent) 55%, var(--sim-label));stroke-width:2.5')}/>`
      + `<path d="M${f1(mx - 4)} ${f1(gy - 6)}l-6 6 6 6M${f1(mx + 4)} ${f1(gy - 6)}l6 6-6 6" ${stroke('var(--sim-bg-surface)', 3, 'fill:none;stroke-linecap:round;stroke-linejoin:round')}/>`;
    // the reading, beside the dot (never on the line): left of the dot on the right half
    // the reading matches the text and the figure labels: 'about' + the value to the nearest 5 (1960: about 315)
    const text = `${y}: about ${Math.round(mean(y + 0.5) / 5) * 5} ppm`, right = mx < b.x + b.w * 0.55;
    const ty = clamp(my - (p ? 34 : 40), b.y + 14, b.y + b.h - 20);
    // keep the whole plate on the stage (the reading is longer with 'about')
    const tw = text.length * rs * 0.6 + 24, tx = right ? Math.min(mx + 18, F.box.x + F.box.w + 8 - tw) : Math.max(mx - 18, 8 + tw);
    m += tag(tx, ty, text, { size: rs, align: right ? 'left' : 'right', tone: MARK });
    return m + '</g>';
  }

  animate(st) {
    const live = this.live;
    if (!live) return;
    keep(live, { run: RUN });
    const step = this.stepIndex, F = this.frame(st), { px, py } = F, t = live.t;
    if (step === 0) {
      // the marker's ring breathes: it can be dragged
      const y = this._year, mx = px(y), gy = F.box.y + F.box.h, k = (t % 1.6) / 1.6;
      live.attrs(live.shape('kc:ring', 'circle', {}), { cx: f1(mx), cy: f1(gy), r: f1(15 + 14 * k), style: `fill:none;stroke:${MARK};stroke-width:3;opacity:${f1(0.7 * (1 - k))}` });
    }
    if (step === 1) {
      // one dot rides the line: down in each northern summer, up again for the rest of the year
      const u = ((t / 9) % 1), x = F.x0 + (F.x1 - F.x0) * u;
      live.attrs(live.shape('kc:ride', 'g', { html: `<g data-narr="teeth">${dot(px(x), py(valueAt(x)), 10)}</g>` }), {});
    }
    if (step === 2) {
      // the rise grows up from 315 to 420, then holds
      const b = this._br; if (!b) return;
      const u = Math.min(1, Math.max(0, (t - 0.3) / 1.2)), e = u * u * (3 - 2 * u), y = b.y0 + (b.y1 - b.y0) * e;
      live.attrs(live.shape('kc:br', 'g', { html: `<g data-narr="climb"><path d="M${f1(b.x)} ${f1(b.y0)}V${f1(y)}" ${stroke(MARK, 6, 'stroke-linecap:round')}/>`
        + `<path d="M${f1(b.x - 9)} ${f1(b.y0)}h18M${f1(b.x - 9)} ${f1(y)}h18" ${stroke(MARK, 4, 'stroke-linecap:round')}/></g>` }), {});
    }
    if (step === 3) {
      const R = this._rows; if (!R) return;
      const a = R[0], c = R[2];
      heatOut(live, 'gh', a.ix - a.iw * 0.1, a.iy + a.ih * 0.36, a.iw * 0.4, { n: 2, strength: 0.6, h: a.ih * 0.5, narr: 'balance' });
      rainFall(live, 'mr', { x: c.ix - c.iw * 0.28, y: c.iy + c.ih * 0.18, w: c.iw * 0.56, h: c.ih * 0.3 }, { n: 8, narr: 'balance' });
      // the climb glows: a warm dot runs up it, 1990 to 2025
      const u = (t / 4) % 1, x = 1990 + 35 * u;
      live.attrs(live.shape('kc:up', 'g', { html: `<g data-narr="climb">${dot(px(x), py(valueAt(x)), 8, WARM)}</g>` }), {});
    }
  }

  pointerDown(q) {
    if (this.stepIndex !== 0) return false;
    const { box: b } = this.frame(this.sv);
    if (q.x < b.x - 12 || q.x > b.x + b.w + 12 || q.y < b.y - 14 || q.y > b.y + b.h + 34) return false;
    this._move(this.frame(this.sv), q.x);
    this.repaint();
    return true;
  }
  pointerMove(q) { return this.stepIndex === 0 ? this._move(this.frame(this.sv), q.x) : false; }
  _move(F, x) {
    // the last stop is 2023 (about 420 ppm, the book's number)
    const y = clamp(Math.round(F.vx(x)), Y0, Y_END);
    if (y === this._year) return false;
    this._year = y;
    return true;
  }
}

function dot(x, y, r = 8, col = MARK) {
  return `<circle cx="${f1(x)}" cy="${f1(y + 1.5)}" r="${r + 1}" style="fill:color-mix(in oklab, ${col} 55%, var(--sim-label))"/>`
    + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" style="fill:${col};stroke:var(--sim-bg-surface);stroke-width:2.5"/>`
    + `<circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.32)}" style="fill:var(--sim-bg-surface);opacity:0.55"/>`;
}

/** A tag with a thin leader from (x0, y0) on the thing to the tag's near edge at (x1, y1). */
function leader(x0, y0, x1, y1, text, size, align, narr, W) {
  const lines = Array.isArray(text) ? text : [text], w = Math.max(...lines.map((l) => l.length)) * size * 0.6 + 24;
  const tx = align === 'left' && W ? Math.min(x1, W - 8 - w) : x1;
  return `<g data-narr="${narr}"><path d="M${f1(x0)} ${f1(y0)}L${f1(tx)} ${f1(y1)}" style="fill:none;stroke:${INK};stroke-width:2.2;stroke-linecap:round"/>`
    + `<circle cx="${f1(x0)}" cy="${f1(y0)}" r="3.5" style="fill:${INK}"/>` + tag(tx, y1, text, { size, align }) + '</g>';
}

/** A tree with no leaves (trunk and branches), standing on (x, gy), h tall. */
function bareTree(x, gy, h) {
  const bk = 'color-mix(in oklab, var(--sim-strata-3) 70%, var(--sim-strata-6))', p = (a) => a.map(f1).join(' ');
  let q = `<path d="M${p([x - h * 0.06, gy])}L${p([x - h * 0.035, gy - h * 0.5])}L${p([x + h * 0.035, gy - h * 0.5])}L${p([x + h * 0.06, gy])}Z" style="fill:${bk};stroke:color-mix(in oklab, ${bk} 60%, var(--sim-label));stroke-width:1.6"/>`;
  const br = [[-0.03, 0.42, -0.3, 0.8], [0.02, 0.46, 0.28, 0.84], [0, 0.5, -0.04, 1], [-0.12, 0.62, -0.22, 0.92], [0.12, 0.64, 0.18, 0.96]];
  let s = ''; for (const [a, b, c, e] of br) s += `M${p([x + a * h, gy - b * h])}Q${p([x + (a + c) * 0.5 * h, gy - (b + e) * 0.45 * h])} ${p([x + c * h, gy - e * h])}`;
  q += `<path d="${s}" style="fill:none;stroke:${bk};stroke-width:${f1(Math.max(2.4, h * 0.07))};stroke-linecap:round"/>`;
  return `<g class="ec-land">${Cast.shadow(x, gy, h * 0.6)}${q}</g>`;
}

/** Beat 3 layout: three rows (landscape, a column right of the graph) or three cells (portrait, under it). */
function rows(W, H, p) {
  const T = [['greenhouse', 'effect'], ['glaciers', 'melting'], ['stronger', 'monsoon']];
  if (p) {
    // three cells side by side under the graph: icon (about 100 px) above its two-line tag
    const y0 = 150, cw = W / 3, ih = H - y0 - 66;
    return T.map((text, i) => ({ ix: cw * (i + 0.5), iy: y0 + ih * 0.5, iw: Math.min(100, cw - 10), ih, tx: cw * (i + 0.5), ty: H - 34, text, size: 15, align: undefined }));
  }
  const x0 = 296, rh = (H - 30) / 3;
  return T.map((text, i) => ({ ix: x0 + 52, iy: 16 + rh * (i + 0.5), iw: 100, ih: rh * 0.9, tx: x0 + 110, ty: 16 + rh * (i + 0.5), text, size: 20, align: 'left' }));
}
