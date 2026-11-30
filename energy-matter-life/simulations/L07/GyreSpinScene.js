// GyreSpinScene - predict setup blk-l07-s02 and blk-l07-s03 (4 beats). Built on the EmlFlow cast (worldMap, basinGyre,
// acc, airArrow, current, tag). Land only, no country lines; India from the Survey of India layer with its credit.
//   step 4 setup: the Pacific, two rings of moving water either side of a dashed equator; no wind, no turn cue.
//   step 0 rotation: the same rings, thin pale winds over them, and a bend diagram beside each ring.
//   step 1 gyres: the five gyres on the world map (Pacific in the middle, Fig 13.10a); tap a name to light one.
//   step 2 Antarctica: the Antarctic Circumpolar Current runs east round Antarctica; the gyres dim.
//   step 3 warm and cold sides: every gyre red on the west side, blue on the east; the South Atlantic ring
//          follows the coast of Brazil (a continent bends the path).
import { SvgScene, shade } from 'simulations/base/kit/SimSvg.js';
import { COL, RUN, tag, keep, track, smooth, ARROW, worldMap, basinGyre, acc, airArrow, current, loadGlobe, CREDIT } from '../shared/EmlFlow.js';

const r1 = (v) => Math.round(v * 10) / 10;
const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const SET = [[{ idx: 4, dwellMs: null }]];
const NEUTRAL = 'var(--sim-ice)';
// Book basins (EmlFlow manual). N clockwise, S counter clockwise (Fig 13.10a).
// ring: each gyre shaped to its own basin (lon, lat), in flow order from the start of its west side, 8 points =
// four legs (west, poleward edge, east, equatorward edge); box3: the step 3 basinGyre box, kept off Japan and the US.
const GYRES = [
  { id: 'np', name: 'North Pacific', box: { lon0: 135, lon1: 235, lat0: 12, lat1: 50 }, box3: { lon0: 149, lon1: 236, lat0: 14, lat1: 46 }, tagLL: [186, 67], tone: 1,
    ring: [[150, 16], [149, 30], [160, 42], [192, 46], [226, 42], [236, 30], [228, 17], [190, 13]] },
  { id: 'na', name: 'North Atlantic', box: { lon0: -80, lon1: -12, lat0: 12, lat1: 50 }, box3: { lon0: -72, lon1: -14, lat0: 18, lat1: 44 }, tagLL: [-40, 67], tone: 2,
    ring: [[-68, 24], [-71, 34], [-60, 42], [-38, 45], [-18, 40], [-14, 30], [-22, 18], [-48, 16]] },
  { id: 'io', name: 'Indian Ocean', box: { lon0: 48, lon1: 112, lat0: -42, lat1: -8 }, tagLL: [80, -58], tone: 3,
    ring: [[56, -12], [55, -26], [64, -38], [86, -42], [106, -36], [108, -22], [100, -12], [78, -8]] },
  { id: 'sp', name: 'South Pacific', box: { lon0: 160, lon1: 280, lat0: -45, lat1: -10 }, tagLL: [220, -58], tone: 5,
    ring: [[182, -14], [183, -32], [198, -44], [238, -46], [272, -40], [280, -24], [262, -12], [220, -8]] },
  { id: 'sa', name: 'South Atlantic', box: { lon0: -50, lon1: 10, lat0: -42, lat1: -8 }, tagLL: [-20, -58], tone: 6,
    ring: [[-32, -10], [-38, -20], [-44, -30], [-38, -40], [-15, -41], [4, -34], [7, -20], [-12, -9]] },
];
// The South Atlantic ring of step 3, counter clockwise, its west side pressed along the coast of Brazil (lon, lat).
const SA_BENT = [
  { pts: [[-31, -9.5], [-35, -16], [-38, -23], [-43, -30], [-48, -35]], kind: 'warm', w: 0.8 },
  { pts: [[-48, -35], [-43, -38.5], [-26, -39.5]], kind: 'warm', w: 1, head: false },
  { pts: [[-26, -39.5], [-8, -39.5], [2, -36]], kind: 'cold', w: 1 },
  { pts: [[2, -36], [7, -28], [7, -18]], kind: 'cold', w: 1.5 },
  { pts: [[7, -18], [4, -12], [-6, -10]], kind: 'cold', w: 1, head: false },
  { pts: [[-6, -10], [-18, -9], [-29, -9.3]], kind: 'warm', w: 1 },
];

/** The six legs of a basin ring (the basinGyre shape), as screen points. */
function ringLegs(map, o) {
  const h = (o.lat0 + o.lat1) / 2 >= 0 ? 'N' : 'S';
  const A = map.at([o.lon0, o.lat0]), B = map.at([o.lon1, o.lat1]);
  const xa = Math.min(A[0], B[0]), xb = Math.max(A[0], B[0]), ya = Math.min(A[1], B[1]), yb = Math.max(A[1], B[1]);
  const ins = 0.1, x0 = xa + (xb - xa) * ins * 0.5, x1 = xb - (xb - xa) * ins, y0 = ya + (yb - ya) * ins, y1 = yb - (yb - ya) * ins;
  const P = (u, v) => [x0 + (x1 - x0) * u, h === 'N' ? y0 + (y1 - y0) * v : y1 - (y1 - y0) * v];
  const arc = (cu, cv, ru, rv, a0, a1) => Array.from({ length: 6 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 5) * Math.PI / 180; return [cu + ru * Math.cos(a), cv + rv * Math.sin(a)]; });
  const rw = 0.14, re = 0.3, rv = 0.32;
  const legs = [
    { pts: [[0, 1 - rv], [0, 0.5], [0, rv]], w: 0.8, sp: 1.5 },
    { pts: [...arc(rw, rv, rw, rv, 180, 270), [0.5, 0]], w: 1, sp: 1, head: false },
    { pts: [[0.5, 0], ...arc(1 - re, rv, re, rv, 270, 360)], w: 1, sp: 1 },
    { pts: [[1, rv], [1, 0.5], [1, 1 - rv]], w: 1.5, sp: 0.7 },
    { pts: [...arc(1 - re, 1 - rv, re, rv, 0, 90), [0.5, 1]], w: 1, sp: 1, head: false },
    { pts: [[0.5, 1], ...arc(rw, 1 - rv, rw, rv, 90, 180)], w: 1, sp: 1 },
  ];
  return legs.map((L) => ({ ...L, pts: L.pts.map(([u, v]) => P(u, v)) }));
}
/** current() in any colour: flowing dashes with a head (neutral rings before the warm and cold sides are named). */
function flow(live, key, pts, col, o = {}) {
  keep(live, o);
  const tr = track(pts.length > 2 ? smooth(pts) : pts), w = o.w ?? 12, off = r1(-live.t * (o.speed ?? 42));
  const g = live.attrs(live.shape(`${key}:g`, 'g'), { 'data-narr': o.narr ?? 'gyre', style: `opacity:${o.alpha ?? 1}` });
  live.attrs(live.shape(`${key}:rib`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${col};stroke-width:${w + 10};stroke-linecap:round;opacity:0.22` });
  live.attrs(live.shape(`${key}:rim`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${shade(COL.sea, 55)};stroke-width:${r1(w * 0.62 + 3)};stroke-linecap:round;stroke-dasharray:26 16;stroke-dashoffset:${off}` });
  live.attrs(live.shape(`${key}:dash`, 'path', { parent: g }), { d: tr.d, style: `fill:none;stroke:${col};stroke-width:${r1(w * 0.62)};stroke-linecap:round;stroke-dasharray:26 16;stroke-dashoffset:${off}` });
  const e = tr.at(tr.L), hs = o.head === false ? 0 : (o.headSize ?? 0.75);
  live.attrs(live.shape(`${key}:head`, 'g', { parent: g, html: hs ? ARROW(hs, col) : '' }), { transform: `translate(${r1(e.x)} ${r1(e.y)}) rotate(${r1(e.a * 180 / Math.PI)})` });
}
/** A basin-shaped ring (g.ring) as four moving legs with heads, in one colour. */
function shapedRing(live, key, map, ring, o = {}) {
  const P = ring.map((ll) => map.at(ll).slice(0, 2));
  [[0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0]].forEach((ix, i) => flow(live, `${key}:${i}`, ix.map((k) => P[k]), o.col ?? NEUTRAL, { w: (o.w ?? 12) * (i === 0 ? 0.85 : 1), speed: i === 0 ? 54 : 40, headSize: 0.7, alpha: o.alpha, narr: o.narr }));
}
function neutralRing(live, key, map, box, o = {}) {
  ringLegs(map, box).forEach((L, i) => flow(live, `${key}:${i}`, L.pts, NEUTRAL, { w: (o.w ?? 12) * L.w, speed: 42 * L.sp, head: L.head, alpha: o.alpha, narr: o.narr }));
}
const leader = (x0, y0, x1, y1) => `<path d="M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}" style="fill:none;stroke:${COL.rim};stroke-width:3;stroke-linecap:round"/><circle cx="${r1(x1)}" cy="${r1(y1)}" r="5" style="fill:${COL.rim}"/>`;
const tagW = (text, size) => Math.max(...[].concat(text).map((l) => l.length)) * size * 0.6 + 24;

export class GyreSpinScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 392;
  static PORTRAIT_HEIGHT = 412;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 0: SET, 1: SET, [Number.MAX_SAFE_INTEGER]: SET, 4: MAP };
  static ARIA_LABEL = 'Rings of moving ocean water: clockwise north of the equator, counter clockwise south of it. Winds drag the water and the Earth\'s rotation turns it. Then the five gyres, the current round Antarctica, and the warm and cold sides of each gyre.';
  static CONTROLS = [];
  // The name chips are drawn in the SVG (they scale with the map): the kit TapLight row keeps 44 screen px and 15 px
  // text at any scale, so at 390 its five chips wrapped into a taller row, the fit shrank the scene, the row wrapped
  // again, and the scene collapsed to 5 px. Here they always sit in two rows (3 + 2).
  stageHeight(st) { return this.lay(st).H; }
  async setup() {
    this.geo = null; this._lit = null;
    await super.setup();
    this._onClick = (e) => {
      const c = e.target.closest?.('[data-chip]');
      if (!c || !this.root.contains(c)) return;
      this.pick(c.dataset.chip, e.detail === 0);
    };
    this.root.addEventListener('click', this._onClick);
    this.enter(this.stepIndex);
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  css() { return '.gs-chip{position:absolute;pointer-events:auto;box-sizing:border-box;border-radius:999px;border:3px solid var(--c);background:var(--sim-bg-surface);color:var(--sim-label);box-shadow:0 4px 0 color-mix(in oklab, var(--c) 62%, var(--sim-label));font:600 var(--fs) var(--sim-font-display, var(--sim-font));line-height:1.08;cursor:pointer;padding:0 6px;touch-action:manipulation}'
    + '.gs-chip[aria-pressed="true"]{background:var(--c);color:var(--ci)}.gs-chip:focus-visible{outline:3px solid var(--sim-label);outline-offset:3px}'; }
  pick(id, keyboard) {
    if (this.stepIndex !== 1 || !GYRES.some((g) => g.id === id)) return;
    this._lit = this._lit === id ? null : id;
    this.repaint();
    if (keyboard) this.root.querySelector?.(`[data-chip="${id}"]`)?.focus?.();
  }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, Number.MAX_SAFE_INTEGER);
    return super.onBeatChange(beat, count);
  }
  enter(step) {
    this._lit = null;
    this.play?.(RUN);
  }
  busy() { return false; }

  // ------------------------------------------------------------ layout
  lay(st) {
    const W = st.W, P = st.portrait, s = this.stepIndex ?? 0;
    const size = P ? 17 : 20;
    if (s === 4) {
      // landscape: a wide short frame (the predict slide must keep Submit above the fold), tags beside the rings on
      // the right; portrait: tags above and below the map
      if (!P) { const map = { x: 8, y: 8, w: W - 182, h: 222 }; return { W, P, s, size, map, side: true, H: 238 }; }
      const th = 38, map = { x: 8, y: th, w: W - 16, h: 252 };
      return { W, P, s, size, map, th, H: map.y + map.h + th };
    }
    if (s === 0) {
      if (P) {
        const map = { x: 8, y: 8, w: W - 16, h: 232 }, pw = (W - 24) / 2, py = map.y + map.h + 8;
        return { W, P, s, size, map, panels: [{ x: 8, y: py, w: pw, h: 132 }, { x: 16 + pw, y: py, w: pw, h: 132 }], H: py + 140 };
      }
      const map = { x: 8, y: 8, w: W - 206, h: 346 }, px = W - 190;
      return { W, P, s, size, map, panels: [{ x: px, y: 8, w: 182, h: 169 }, { x: px, y: 185, w: 182, h: 169 }], H: 362 };
    }
    const map = { x: 8, y: 8, w: W - 16, h: s === 1 ? (P ? 150 : 252) : (P ? 236 : 288) };
    const strip = s === 1 ? (P ? 132 : 100) : s === 2 ? (P ? 112 : 64) : (P ? 62 : 64);
    return { W, P, s, size, map, H: map.y + map.h + 8 + strip };
  }

  // ------------------------------------------------------------ static picture
  paint(st) {
    const Y = this.lay(st), { W, P, s, size } = Y;
    let svg = '';
    if (s === 4 || s === 0) {
      this.M = worldMap(this.geo, { ...Y.map, extent: 'pacific', graticule: true, labels: false, id: 'gs-p' });
      svg += this.M.svg;
      if (s === 4) {
        const n = this.ringMid(GYRES[0].box), so = this.ringMid(GYRES[3].box);
        if (Y.side) {
          const x = W - 84, tN = ['north of', 'the equator'], tS = ['south of', 'the equator'];
          return { svg: svg + leader(x - 74, n[1], Y.map.x + Y.map.w - 4, n[1]) + tag(x, n[1], tN, { size })
            + leader(x - 74, so[1], Y.map.x + Y.map.w - 4, so[1]) + tag(x, so[1], tS, { size }) };
        }
        svg += tag(this.clampX(n[0], 'north of the equator', size + 1, W), Y.th / 2, 'north of the equator', { size: size + 1 })
          + tag(this.clampX(so[0], 'south of the equator', size + 1, W), Y.H - Y.th / 2, 'south of the equator', { size: size + 1 });
      } else {
        svg += this.panel(Y.panels[0], 'N', size) + this.panel(Y.panels[1], 'S', size);
        const w = this.M.at([124, 55]);
        svg += tag(Math.max(w[0], tagW('winds', size) / 2 + 12), w[1], 'winds', { size, tone: COL.cool });
      }
      return { svg };
    }
    // India and its credit drawn here, the credit in the top corner: the cast's bottom credit would cover the
    // Antarctic Circumpolar Current and the southern tags (gap reported: worldMap credit side 'top')
    this.M = worldMap(this.geo, { ...Y.map, extent: 'worldPacific', graticule: true, labels: false, id: 'gs-w' });
    svg += this.M.svg + this.india(Y.map, P ? 17 : 15);
    const at = this.M.at, mb = Y.map.y + Y.map.h;
    let over = '';
    if (s === 1) {
      over = this.chips(Y, mb + 10);
      if (this._lit) {
        const g = GYRES.find((x) => x.id === this._lit);
        if (g) { const p = at(g.tagLL); svg += tag(this.clampX(p[0], g.name, size, W), this.clampY(p[1], size, Y.map), g.name, { size, tone: `var(--sim-series-${g.tone})` }); }
      } else {
        // every northern gyre turns clockwise, every southern one counter clockwise: in portrait the words sit on the
        // polar ice between rings, clear of the ring tops and the credit
        const a = at(P ? [250, 78] : [186, 66]), b = at(P ? [300, -74] : [220, -63]), z = P ? 16 : size;
        svg += tag(this.clampX(a[0], 'clockwise', z, W), this.clampY(a[1], z, Y.map), 'clockwise', { size: z })
          + tag(this.clampX(b[0], 'counter clockwise', z, W), this.clampY(b[1], z, Y.map), 'counter clockwise', { size: z });
      }
    } else if (s === 2) {
      const ay = at([0, -58])[1], t1 = ['Antarctic Circumpolar', 'Current'], w1 = tagW(t1, size), h1 = size * 2.42;
      if (P) {
        const x1 = W - 8 - w1 / 2, y1 = mb + 10 + h1 / 2, t2 = 'flows all round Antarctica';
        svg += leader(x1, y1 - h1 / 2, x1, ay + 12) + tag(x1, y1, t1, { size, tone: COL.cool })
          + tag(W - 8 - tagW(t2, size) / 2, y1 + h1 / 2 + 8 + size * 0.74, t2, { size });
      } else {
        const t2 = ['flows all round', 'Antarctica'], w2 = tagW(t2, size), x2 = W - 8 - w2 / 2, x1 = x2 - w2 / 2 - 10 - w1 / 2, y = mb + 8 + h1 / 2;
        svg += leader(x1, y - h1 / 2, x1, ay + 13) + tag(x1, y, t1, { size, tone: COL.cool }) + tag(x2, y, t2, { size });
      }
    } else {
      const y = mb + 8 + (P ? 26 : 28), sw = P ? 22 : 30;
      const key = (x, col, word) => `<path d="M${r1(x)} ${r1(y)}h${sw}" style="stroke:${col};stroke-width:9;stroke-linecap:round"/>`
        + `<text x="${r1(x + sw + 10)}" y="${r1(y + size * 0.36)}" style="font:600 ${size}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${word}</text>`;
      svg += key(14, COL.warm, 'warm') + key(14 + sw + 10 + size * (P ? 2.7 : 3) + (P ? 8 : 18), COL.cool, 'cold');
      // beside the bent coast of Brazil: landscape in the open South Atlantic just south of the ring, short leader;
      // portrait (map too narrow for the plate): in the key row right under the coast, leader straight up
      const t = ['continents bend', 'the path'], tgt = at([-46, -31]);
      if (P) {
        const tw = tagW(t, size), tx = W - 8 - tw / 2, h = size * 2.42;
        svg += leader(Math.max(tx - tw / 2 + 14, Math.min(tx + tw / 2 - 14, tgt[0])), y - h / 2 + 2, tgt[0] - 4, tgt[1] + 8) + tag(tx, y, t, { size });
      } else {
        const z = size - 2, tw = tagW(t, z), c = at([-22, -57]), tx = Math.min(W - 12 - tw / 2, c[0]), ty = c[1];
        svg += leader(tx - tw * 0.3, ty - z * 1.21 + 2, tgt[0] - 2, tgt[1] + 8) + tag(tx, ty, t, { size: z });
      }
    }
    return { svg, over };
  }
  /** India from the Survey of India layer (the worldMap look) and the credit plate, top left inside the map. */
  india(box, size) {
    const g = this.geo, at = this.M.at;
    if (!g?.india) return '';
    const path = g.d3.geoPath(g.d3.geoTransform({ point(x, y) { const p = at([x, y]); this.stream.point(p[0], p[1]); } }));
    const d = (path(g.india) || '').replace(/(\.\d)\d+/g, '$1');
    const cut = CREDIT.indexOf(': ') + 2, a = CREDIT.slice(0, cut).trim(), b = CREDIT.slice(cut);
    const w = Math.round(Math.max(a.length, b.length) * size * 0.5) + 16, h = Math.round(size * 2.6), x = box.x + 6, y = box.y + 6;
    return `<path data-narr="india" d="${d}" style="fill:color-mix(in oklab, var(--sim-elev-mid) 55%, var(--sim-strata-1));stroke:${COL.ink};stroke-width:1.6;stroke-linejoin:round"/>`
      + `<g data-narr="credit"><rect x="${r1(x)}" y="${r1(y)}" width="${w}" height="${h}" rx="8" style="fill:var(--sim-bg-surface);opacity:0.92"/>`
      + `<text x="${r1(x + w / 2)}" y="${r1(y + size * 1.15)}" text-anchor="middle" style="font:700 ${size}px var(--sim-font);fill:var(--sim-label)">`
      + `<tspan>${a}</tspan><tspan x="${r1(x + w / 2)}" dy="${r1(size * 1.15)}">${b}</tspan></text></g>`;
  }
  /** Five flat name chips with a solid lip (HTML buttons on the overlay, scaled with the map), two rows (3 + 2);
   *  the lit one filled in its gyre's tone. Portrait: the two words on two lines. */
  chips(Y, y0) {
    const { W, P } = Y, gap = 8, cw = P ? (W - 16 - 2 * gap) / 3 : 180, ch = P ? 60 : 46, size = P ? 18 : 19;
    let s = '';
    GYRES.forEach((g, i) => {
      const row = i < 3 ? 0 : 1, n = row ? 2 : 3, col = row ? i - 3 : i, rw = n * cw + (n - 1) * gap;
      const x = (W - rw) / 2 + col * (cw + gap), y = y0 + row * (ch + gap), on = this._lit === g.id;
      const label = P ? g.name.split(' ').join('<br>') : g.name;
      s += `<button type="button" class="gs-chip" data-chip="${g.id}" aria-pressed="${on}" aria-label="${g.name}" style="left:${r1(x)}px;top:${r1(y)}px;width:${r1(cw)}px;height:${ch - 4}px;--fs:${size}px;--c:var(--sim-series-${g.tone});--ci:var(--sim-ink-on-${g.tone}, var(--sim-bg-deep))">${label}</button>`;
    });
    return s;
  }
  /** Centre of a ring's box on the current map. */
  ringMid(b) { const a = this.M.at([b.lon0, b.lat0]), c = this.M.at([b.lon1, b.lat1]); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; }
  clampX(x, text, size, W) { const hw = tagW(text, size) / 2; return Math.max(hw + 10, Math.min(W - hw - 10, x)); }
  clampY(y, size, m) { const hh = size * 0.74 + 4; return Math.max(m.y + hh, Math.min(m.y + m.h - hh, y)); }
  /** A bend diagram: water leaving the equator, the straight-on line, and the path it really takes. */
  panel(b, hemi, size) {
    const N = hemi === 'N', eqY = N ? b.y + b.h * 0.9 : b.y + b.h * 0.1, sx = b.x + b.w * 0.16, top = N ? b.y + b.h * 0.08 : b.y + b.h * 0.92;
    let s = `<g data-narr="${N ? 'turn-right' : 'turn-left'}"><rect x="${r1(b.x)}" y="${r1(b.y + 4)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="16" style="fill:${shade(COL.rim, 60)};opacity:0.25"/>`
      + `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="16" style="fill:color-mix(in oklab, ${COL.seaLit} 70%, ${COL.sea});stroke:${COL.rim};stroke-width:3"/>`
      + `<path d="M${r1(b.x + 6)} ${r1(eqY)}H${r1(b.x + b.w - 6)}" style="stroke:${COL.warm};stroke-width:3;stroke-dasharray:12 8"/>`
      + `<path d="M${r1(sx)} ${r1(eqY)}V${r1(top)}" style="fill:none;stroke:${COL.ink};stroke-width:2.5;stroke-dasharray:5 8;opacity:0.5"/>`;
    const t = N ? ['turns to', 'its right'] : ['turns to', 'its left'];
    s += tag(b.x + b.w * 0.62, N ? b.y + b.h * 0.64 : b.y + b.h * 0.36, t, { size: size - 1 }) + '</g>';
    return s;
  }
  panelPath(b, hemi) {
    const N = hemi === 'N', sx = b.x + b.w * 0.16, f = (v) => (N ? b.y + b.h * v : b.y + b.h * (1 - v));
    return [[sx, f(0.88)], [sx, f(0.62)], [sx + b.w * 0.06, f(0.4)], [sx + b.w * 0.22, f(0.24)], [b.x + b.w * 0.56, f(0.15)], [b.x + b.w * 0.86, f(0.12)]];
  }

  // ------------------------------------------------------------ motion
  animate(st) {
    const L = this.live, M = this.M;
    if (!L || !M) return;
    const Y = this.lay(st), { P, s } = Y, w = P ? 8 : 12;
    if (s === 4 || s === 0) {
      neutralRing(L, 'np', M, GYRES[0].box, { w });
      neutralRing(L, 'sp', M, GYRES[3].box, { w });
      if (s === 0) {
        const wind = (key, pts) => airArrow(L, key, pts.map(M.at), 'cool', { size: P ? 0.45 : 0.55, alpha: 0.75, speed: 46, gap: P ? 70 : 90, narr: 'wind' });
        wind('wn', [[150, 55], [190, 56], [230, 55]]);
        wind('tn', [[245, 7], [200, 6], [150, 7]]);
        wind('ts', [[265, -5], [215, -4], [170, -5]]);
        wind('ws', [[170, -52], [220, -53], [272, -52]]);
        Y.panels.forEach((b, i) => flow(L, `bend${i}`, this.panelPath(b, i ? 'S' : 'N'), NEUTRAL, { w: P ? 9 : 10, speed: 34, headSize: 0.7, narr: i ? 'turn-left' : 'turn-right' }));
      }
      return;
    }
    if (s === 1 || s === 2) {
      const lit = s === 1 && this._lit ? [this._lit] : [];
      for (const g of GYRES) {
        const on = s === 1 && (!lit.length || lit.includes(g.id));
        shapedRing(L, g.id, M, g.ring, { w: on && lit.length ? w * 1.3 : w * 0.8, alpha: on ? 1 : 0.22, narr: g.id });
      }
      if (s === 2) acc(L, 'acc', M, { lat: -58, w: P ? 11 : 15 });
      return;
    }
    for (const g of GYRES) if (g.id !== 'sa') basinGyre(L, g.id, M, { ...(g.box3 ?? g.box), w: w * 0.85, narr: g.id });
    SA_BENT.forEach((leg, i) => current(L, `sa:${i}`, leg.pts.map(M.at), leg.kind, { w: w * 0.85 * leg.w, speed: 42, head: leg.head, headSize: 0.75, narr: 'sa' }));
  }
}
