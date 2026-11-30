// DeflectionScene - straight path against the path over the ground (blk-l06-s06, 3 beats). Bridged to the cast.
// A top-down patch of the Earth's surface (sea, a few islands, a faint grid of meridians). North up, east right.
// The parcel goes straight on the screen (straight in space) while the ground slides east under it, so the track it
// leaves ON THE GROUND bends west. Ground coords of the track: (gx - bow * v, y0 + s * D * v^0.45); the ground moves
// bow * v, so the parcel stays at screen x = gx and the track's start is carried east by bow.
//   step 0 the dashed straight line High -> Low, the parcel waiting (focus.straight)
//   step 1 Release (also runs once on landing): parcel runs, grid slides east, the orange track curves and stays
//          (focus.curve, focus.all); chips 30 N / 30 S; "the bend is drawn larger than it is"
//   step 2 two panels (side by side at 1280, one above the other in portrait): north (30 N at the top, heading south,
//          bends to its right) and south (30 S at the bottom, heading north, bends to its left). Both end bent west.
// Ground = a real map patch (EmlFlow worldMap: Atlantic with Africa / the Americas), fitted so 30 deg and the equator
// sit on the drawn lines; the small fallback islands show only while the map data loads.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, tag, pressureTag, parcel, stillArrow, airArrow, loadGlobe, worldMap } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((idx) => [{ idx, dwellMs: null }]);
const RUN = 2.6, T0 = 0.35;
const PATH = `color-mix(in oklab, var(--sim-series-2) 62%, ${COL.warm})`;
const r1 = (v) => Math.round(v * 10) / 10;
const ease = (u) => u * u * (3 - 2 * u);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const CSS = Cast.CAST_CSS + `
.df-chip { position: absolute; transform: translate(-50%, -50%); min-height: 56px; min-width: 92px; padding: 4px 16px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 24px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap; color: var(--sim-label);
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.df-chip[aria-pressed="true"], .df-go { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep)); border-color: color-mix(in oklab, var(--sim-accent) 60%, black);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.df-chip:active { transform: translate(-50%, calc(-50% + 3px)); }
.df-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

/** Islands in ground coords: blobs with a shade side, a lit side, a rim and a beach line (light from the top left). */
function islands(x0, x1, y0, y1, seed) {
  let s = '';
  for (let i = 0, x = x0 + 30; x < x1; i++) {
    const cx = x + hash(seed + i) * 40, cy = y0 + (0.15 + 0.7 * hash(seed + i + 9)) * (y1 - y0), R = 18 + 26 * hash(seed + i + 4);
    const pts = Array.from({ length: 9 }, (_, k) => { const a = k / 9 * Math.PI * 2, q = R * (0.7 + 0.45 * hash(seed * 3 + i * 11 + k)); return [cx + Math.cos(a) * q * 1.25, cy + Math.sin(a) * q * 0.85]; });
    const d = Cast.smooth(pts, true);
    s += `<path d="${d}" transform="translate(3 4)" style="fill:${shade(COL.land, 60)};opacity:0.55"/>`
      + `<path d="${d}" style="fill:${COL.land};stroke:${glossOf(COL.sea, 45)};stroke-width:5;paint-order:stroke"/>`
      + `<path d="${d}" style="fill:none;stroke:${shade(COL.land, 62)};stroke-width:2"/>`
      + `<ellipse cx="${r1(cx - R * 0.3)}" cy="${r1(cy - R * 0.25)}" rx="${r1(R * 0.55)}" ry="${r1(R * 0.3)}" style="fill:${glossOf(COL.land, 30)};opacity:0.6"/>`;
    x += 120 + 90 * hash(seed + i + 2);
  }
  return s;
}

export class DeflectionScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_HEIGHT = 464;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [MAP[0]] };
  static CONTROLS = [];
  static ARIA_LABEL = 'Air set moving from 30 degrees towards the equator. The dashed line is the straight path. The ground turns under the air, so the solid path over the ground bends to the right in the north and to the left in the south.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 440 : 400; }
  async setup() {
    this._h = 1; this._u = 1; this.geo = null;
    await super.setup();
    this.geo = await loadGlobe().catch(() => null);
    if (this.geo && this.sv) this.repaint();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-df]');
      if (!b || !this.root.contains(b)) return;
      if (b.dataset.df === 'go') this._go();
      else { this._h = Number(b.dataset.df); this._go(); }
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  // state from the beat: step 1 lands on the finished track and replays the run once; step 2 keeps arrows moving
  enter() { this._h = 1; this._u = 1; if (this.stepIndex === 1) this._go(true); else this.play(16); }
  busy() { return false; }
  _go(quiet) {
    this._u = 0; this.clockReset?.(); this.repaint(); this.play(RUN + T0 + 0.4);
    if (!quiet) this.after?.(RUN + T0 + 0.1, () => { if (!this._found) { this._found = true; this.celebrate?.(); } });
  }

  /** One hemisphere strip: y0 = the 30 degree line (High), y1 = the equator (Low); s = +1 heading down (north). */
  _geo(box, h, m) {
    const y0 = h > 0 ? box.y + m : box.y + box.h - m, y1 = h > 0 ? box.y + box.h - m * 0.6 : box.y + m * 0.6;
    const bow = box.bow ?? box.w * 0.24, gx = box.gx ?? box.x + box.w * 0.5 - bow * 0.5;
    return { ...box, box, h, y0, y1, bow, gx, D: y1 - y0, at: (v) => [gx - bow * v, y0 + (y1 - y0) * Math.pow(v, 0.45)] };
  }
  /** The ground (islands + meridians) shifted east by off; the dashed straight line sits on it. */
  _ground(box, off, seed, extra = '', g = null) {
    const land = g && this.geo ? this._map(box, g, seed) : islands(box.x - 200, box.x + box.w + 40, box.y + 10, box.y + box.h - 10, seed);
    let s = `<g data-slide="1" transform="translate(${r1(off)} 0)">${land}`;
    for (let x = box.x - 200; x < box.x + box.w + 40; x += 64) s += `<path d="M${r1(x)} ${box.y}V${box.y + box.h}" style="stroke:${glossOf(COL.sea, 50)};stroke-width:2.5;opacity:0.5"/>`;
    return s + extra + '</g>';
  }
  /** A real map patch under one strip: lat(y) is linear, 30 deg on g.y0 and the equator on g.y1; wider than the box
   *  on the west by the slide (bow) so the ground can be carried east. Land only (no country lines). */
  _map(box, g, seed) {
    const lat = (y) => 30 * g.h * (g.y1 - y) / (g.y1 - g.y0), la1 = lat(box.y), la0 = lat(box.y + box.h);
    const mx = box.x - g.bow - 24, mw = box.w + g.bow + 48, dlon = mw * (la1 - la0) / box.h, c = g.h > 0 ? -19 : -30;
    return worldMap(this.geo, { x: mx, y: box.y, w: mw, h: box.h, extent: [[c - dlon / 2, la0], [c + dlon / 2, la1]], id: `dfm${seed}` }).svg;
  }
  _sea(box, id) {
    return `<defs><clipPath id="${id}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="18"/></clipPath>`
      + `<linearGradient id="${id}-g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${shade(COL.sea, 80)}"/></linearGradient></defs>`
      + `<rect x="${box.x}" y="${box.y + 5}" width="${box.w}" height="${box.h}" rx="18" style="fill:${shade(COL.sea, 50)}"/>`
      + `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="18" style="fill:url(#${id}-g)"/>`;
  }
  /** The latitude lines of one strip (fixed: the belts do not move sideways). */
  _lines(g, x0, x1) {
    return `<path d="M${r1(x0)} ${r1(g.y0)}H${r1(x1)}" style="stroke:${COL.cool};stroke-width:3;stroke-dasharray:12 9;opacity:0.8"/>`
      + `<path d="M${r1(x0)} ${r1(g.y1)}H${r1(x1)}" style="stroke:${COL.warm};stroke-width:3.5;opacity:0.85"/>`;
  }
  _trailD(g, u, off) {
    let d = '';
    for (let i = 0; i <= 28; i++) { const v = u * i / 28, p = g.at(v); d += `${i ? 'L' : 'M'}${r1(p[0] + off)} ${r1(p[1])}`; }
    return d;
  }
  _trail(g, u, off) {
    if (u <= 0.001) return '';
    const d = this._trailD(g, u, off);
    return `<g data-narr="curve"><path d="${d}" style="fill:none;stroke:${shade(PATH, 60)};stroke-width:13;stroke-linecap:round;opacity:0.6"/>`
      + `<path d="${d}" style="fill:none;stroke:${PATH};stroke-width:8;stroke-linecap:round"/></g>`;
  }

  _lay(st) {
    const W = st.W, H = st.H, P = st.portrait;
    return { W, H, P, fs: P ? 22 : 24, ps: P ? 24 : 26, box: { x: 0, y: 0, w: W, h: P ? 370 : 330, gx: P ? W * 0.5 : undefined, bow: P ? W * 0.2 : undefined }, chipY: P ? 404 : 368 };
  }
  _gOne(L) { return this._geo(L.box, this._h, 44); }
  _gTwo(L) {
    const { W, H, P } = L, gap = 14;
    const boxes = P ? [{ x: 0, y: 0, w: W, h: (H - gap) / 2 }, { x: 0, y: (H + gap) / 2, w: W, h: (H - gap) / 2 }]
      : [{ x: 0, y: 0, w: (W - gap) / 2, h: H }, { x: (W + gap) / 2, y: 0, w: (W - gap) / 2, h: H }];
    return boxes.map((b, i) => this._geo({ ...b, bow: b.w * (P ? 0.2 : 0.26), gx: b.x + b.w * 0.44 }, i ? -1 : 1, P ? 36 : 44));
  }

  paint(st) {
    const L = this._lay(st), { W, H, P, fs, ps } = L, step = this.stepIndex;
    const deg = '&#176;', ink = 'var(--sim-label)';
    if (step === 2) {
      // two panels: each its own map card, the 30 deg line (dashed blue), the equator (red), the straight path
      // (dashed), the start arrow, the bent track and the parcel at its end; latitude words left / right, turn words left
      let b = '';
      const pf = P ? 22 : 22;
      for (const g of this._gTwo(L)) {
        const bx = g.x, bw = g.w, N = g.h > 0, id = N ? 'dfn' : 'dfs';
        b += this._sea(g.box, id) + `<g clip-path="url(#${id})">${this._ground(g.box, g.bow, N ? 7 : 11, '', g)}</g>`;
        b += this._lines(g, bx, bx + bw);
        b += `<path data-narr="straight" d="M${r1(g.gx + g.bow)} ${r1(g.y0)}V${r1(g.y1)}" style="fill:none;stroke:${ink};stroke-width:3;stroke-dasharray:10 9;stroke-linecap:round;opacity:0.5"/>`;
        b += this._trail(g, 1, g.bow);
        b += stillArrow(g.gx + g.bow, g.y0 + g.h * 20, N ? 90 : -90, PATH, { size: 1.2, narr: 'start' });
        b += parcel(g.gx, g.y1 + g.h * 2, '', { tag: false, r: 18, warm: 0.6 });
        const lt = P ? 22 : 26, my = (g.y0 + g.y1) / 2 + g.h * (P ? 4 : 30);
        b += tag(bx + 12, g.y0 + g.h * lt, `30${deg} ${N ? 'N' : 'S'}`, { size: pf, align: 'left' })
          + tag(bx + bw - 12, g.y1 - g.h * lt, 'Equator', { size: pf, align: 'right' });
        b += `<g data-narr="${N ? 'right' : 'left'}">${tag(bx + 12, my, ['turns', N ? 'right' : 'left'], { size: fs, align: 'left', tone: PATH })}</g>`;
      }
      return { svg: b, floor: H };
    }
    const g = this._gOne(L), box = L.box, off = step === 1 ? g.bow * this._u : 0, N = this._h > 0;
    let b = this._sea(box, 'df1') + `<g clip-path="url(#df1)"><g data-narr="ground">${this._ground(box, off, 3, `<path data-narr="straight" d="M${r1(g.gx)} ${r1(g.y0)}V${r1(g.y1)}" style="fill:none;stroke:${ink};stroke-width:4;stroke-dasharray:12 10;stroke-linecap:round;opacity:${step === 1 ? 0.6 : 0.95}"/>`, g)}</g></g>`;
    b += this._lines(g, box.x, box.x + box.w);
    b += pressureTag(70, N ? g.y0 + 46 : g.y0 - 12, 'High', { size: ps }) + pressureTag(70, N ? g.y1 - 12 : g.y1 + 46, 'Low', { size: ps });
    b += tag(W - (P ? 6 : 12), P ? g.y0 + (N ? -22 : 22) : g.y0 + (N ? 26 : -26), `30${deg} ${N ? 'N' : 'S'}`, { size: fs, align: 'right' }) + tag(W - 12, g.y1 + (N ? -26 : 26), 'Equator', { size: fs, align: 'right' });
    let over = '';
    if (step === 0) {
      b += `<g class="sv-breathe">${parcel(g.gx, g.y0, '', { tag: false, r: 26, warm: 0.6 })}</g>`;
      b += `<g data-narr="straight">${P ? tag(g.gx - 22, (g.y0 + g.y1) / 2, ['straight', 'line?'], { size: fs, align: 'right' }) : tag(g.gx + 22, (g.y0 + g.y1) / 2, 'straight line?', { size: fs, align: 'left' })}</g>`;
    } else {
      // beside the patch, clear of the dashed line and the track: the bend note, then the Earth turning east
      const bend = ['bend drawn', 'extra large'];
      b += P ? tag(12, N ? 160 : 128, bend, { size: fs - 2, align: 'left' }) : tag(W - 12, (g.y0 + g.y1) / 2, bend, { size: fs - 2, align: 'right' });
      const ey = P ? (N ? 236 : 208) : (N ? 170 : 150), ay = ey + (P ? 50 : 54), ax0 = P ? 22 : 30, ax1 = P ? 128 : 170;
      b += `<g data-narr="turn">${tag(P ? 12 : 20, ey, ['Earth turns', 'this way'], { size: fs - 2, align: 'left', tone: COL.ink })}`
        + `<path d="M${ax0} ${ay}H${ax1 - 18}" style="fill:none;stroke:${shade(COL.ink, 60)};stroke-width:12;stroke-linecap:round;opacity:0.5"/>`
        + `<path d="M${ax0} ${ay}H${ax1 - 18}" style="fill:none;stroke:${COL.ink};stroke-width:7;stroke-linecap:round"/>`
        + stillArrow(ax1 - 14, ay, 0, COL.ink, { size: 1.1 }) + '</g>';
      b = `<g data-narr="all">${b}</g>`;
      const xs = P ? [62, 172, 294] : [100, 222, 430];
      over = `<button type="button" class="tap btn df-chip" data-df="1" aria-pressed="${N}" style="left:${xs[0]}px;top:${L.chipY}px">30${deg} N</button>`
        + `<button type="button" class="tap btn df-chip" data-df="-1" aria-pressed="${!N}" style="left:${xs[1]}px;top:${L.chipY}px">30${deg} S</button>`
        + `<button type="button" class="tap btn df-chip df-go" data-df="go" style="left:${xs[2]}px;top:${L.chipY}px">Release</button>`;
    }
    return { svg: b, over, floor: H };
  }

  animate(st, t) {
    const live = this.live, step = this.stepIndex, L = this._lay(st);
    if (!live) return;
    if (step === 2) {
      for (const g of this._gTwo(L)) {
        const pts = Array.from({ length: 15 }, (_, i) => { const p = g.at(i / 14); return [p[0] + g.bow, p[1]]; });
        airArrow(live, `w${g.h}`, pts, 'warm', { track: false, gap: 70, speed: 40, size: 0.8, narr: 'curve' });
      }
      return;
    }
    if (step !== 1) return;
    const g = this._gOne(L), u = this._u >= 1 ? 1 : ease(Math.max(0, Math.min(1, (t - T0) / RUN)));
    if (u >= 1) this._u = 1;
    const off = g.bow * u, el = this.root?.querySelector?.('[data-slide]');
    if (el) el.setAttribute('transform', `translate(${r1(off)} 0)`);
    // the track left on the ground: laid at the parcel, then carried east with the ground
    const tr = live.shape('trail', 'g');
    live.attrs(tr, { 'data-narr': 'curve' });
    const d = u > 0.001 ? this._trailD(g, u, off) : `M${r1(g.gx)} ${r1(g.y0)}`;
    live.attrs(live.shape('trail:rim', 'path', { parent: tr }), { d, style: `fill:none;stroke:${shade(PATH, 60)};stroke-width:13;stroke-linecap:round;opacity:0.6` });
    live.attrs(live.shape('trail:core', 'path', { parent: tr }), { d, style: `fill:none;stroke:${PATH};stroke-width:8;stroke-linecap:round` });
    const p = g.at(u), pc = live.shape('pc', 'g', { html: parcel(0, 0, '', { tag: false, r: 26, warm: 0.6 }) });
    live.attrs(pc, { transform: `translate(${r1(p[0] + off)} ${r1(p[1])})` });
  }
}
