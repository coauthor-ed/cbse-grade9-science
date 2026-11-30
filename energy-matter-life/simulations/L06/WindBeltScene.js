// WindBeltScene - curved winds on the whole Earth, after Fig 13.9b (blk-l06-s07, 2 beats).
// The ThreeCell globe (seen from the equator, real land, High / Low bands). Six surface winds, each a curved lane on
// the globe with moving arrows: 30 -> 0 turned west (trade winds), 30 -> 60 turned east (westerlies), 90 -> 60 turned
// west (polar easterlies), mirrored south. North is up and east is to the right, so "turned west" bends left.
//   step 0 the six curved winds + Low 0 / High 30 / Low 60 / High 90 beside the globe
//   step 1 the names: three two-line buttons beside the globe ("Trade winds / from the east" ...); a tap lights that
//          wind and dims the rest; at rest all three are named.
import { SvgScene, shade } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, ARROW, tag, sky, globe, loadGlobe, beltTags, airArrow } from '../shared/EmlFlow.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1)];
const r1 = (v) => Math.round(v * 10) / 10;
// each wind: start [lon, lat] -> end, lon turns by dLon (minus = west) along u^1.6 (the bend grows as it goes)
const WINDS = [
  { id: 'trade', narr: 'trade', name: 'Trade winds', from: 'from the east', kind: 'warm', lon: 62, la0: 27, la1: 6, dLon: -42 },
  { id: 'west', narr: 'westerly', name: 'Westerlies', from: 'from the west', kind: 'warm', lon: 26, la0: 33, la1: 56, dLon: 48 },
  { id: 'polar', narr: 'polar-east', name: 'Polar easterlies', from: 'from the east', kind: 'cool', lon: 80, la0: 81, la1: 63, dLon: -62 },
];

const CSS = Cast.CAST_CSS + `
.wb-btn { position: absolute; transform: translate(-50%, -50%); min-height: 56px; min-width: 120px; padding: 4px 16px; white-space: nowrap; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 600 22px/1.12 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); text-align: center;
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--wb-tone); border-radius: 18px;
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--wb-tone) 60%, black); transition: opacity 0.3s; }
.wb-btn b { display: block; font-weight: 700; color: color-mix(in oklab, var(--wb-tone) 55%, var(--sim-label)); }
.wb-btn[aria-pressed="true"] { background: color-mix(in oklab, var(--wb-tone) 22%, var(--sim-bg-surface)); }
.wb-btn.wb-off { opacity: 0.45; }
.wb-btn:active { transform: translate(-50%, calc(-50% + 3px)); }
.wb-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.wb-btn.wb-p i { font-style: normal; white-space: nowrap; }
.wb-btn.wb-p { min-width: 0; padding: 4px 3px; white-space: normal; font-size: 15px; line-height: 1.15; }
`;

export class WindBeltScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 424;
  static PORTRAIT_HEIGHT = 408;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 2: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static CONTROLS = [];
  static ARIA_LABEL = 'The Earth with six curved surface winds. Trade winds blow towards the equator and turn west, so they come from the east. Westerlies blow towards the poles between 30 and 60 degrees and come from the west. Polar easterlies blow away from the poles and come from the east. The pattern is mirrored south of the equator.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 384 : 400; }

  async setup() {
    this.geo = null; this._pick = null;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-wind]');
      if (!b || !this.root.contains(b)) return;
      const id = b.dataset.wind;
      this._pick = this._pick === id ? null : id;
      this.play(RUN); this.repaint();
    };
    this.root.addEventListener('click', this._onClick);
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  onBeatChange(beat, count) {
    this._pick = null;
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this._pick = null; this.play(RUN); }
  busy() { return false; }

  _lay(st) {
    const W = st.W, H = st.H, P = st.portrait, step = this.stepIndex;
    if (P) return step === 0 ? { W, H, P, cx: W - 126, cy: 192, r: 124, fs: 22 } : { W, H, P, cx: W / 2, cy: 160, r: Math.min(124, W / 2 - 22), fs: 22 };
    return step === 0 ? { W, H, P, cx: 318, cy: 200, r: 160, fs: 24 } : { W, H, P, cx: 180, cy: 200, r: 160, fs: 24 };
  }
  /** Screen points of one wind in one hemisphere (h 1 north, -1 south). */
  _pts(Wd, h) {
    const out = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, p = this.G.at([Wd.lon + Wd.dLon * Math.pow(u, 1.6), h * (Wd.la0 + (Wd.la1 - Wd.la0) * u)]);
      if (p) out.push([p[0], p[1]]);
    }
    return out;
  }
  _alpha(Wd) { return this.stepIndex === 1 && this._pick && this._pick !== Wd.id ? 0.22 : 1; }

  paint(st) {
    const g = this._lay(st), { W, H, P, cx, cy, r, fs } = g, step = this.stepIndex;
    const a = step === 0 ? 0.36 : 0.14;
    const bands = [{ lat0: -7, lat1: 7, tone: 'Low', alpha: a }, { lat0: 23, lat1: 37, tone: 'High', alpha: a }, { lat0: -37, lat1: -23, tone: 'High', alpha: a },
      { lat0: 53, lat1: 67, tone: 'Low', alpha: a }, { lat0: -67, lat1: -53, tone: 'Low', alpha: a }, { lat0: 80, lat1: 90, tone: 'High', alpha: a }, { lat0: -90, lat1: -80, tone: 'High', alpha: a }];
    this.G = globe(this.geo, { cx, cy, r, lon: 20, lat: 0, roll: 0, sun: [40, 0], night: 0.3, lats: [0, 30, -30, 60, -60], lons: [-20, 20, 60], bands, id: 'wb' });
    // day sky behind the globe in the light theme, night sky with stars in the dark theme (EmlFlow sky, as ThreeCell)
    let s = `<defs><clipPath id="wb-clip"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs><g clip-path="url(#wb-clip)">${sky({ W, horizon: H, id: 'wb' })}</g>`;
    s += this.G.svg;
    // each wind: a chunky lane with a head at its end (the way it goes, readable at rest); moving arrows ride on it
    let winds = '';
    for (const Wd of WINDS) {
      const col = Wd.kind === 'cool' ? COL.cool : COL.warm;
      let wg = '';
      for (const h of [1, -1]) {
        const p = this._pts(Wd, h);
        if (p.length < 3) continue;
        const d = p.map((q, i) => `${i ? 'L' : 'M'}${r1(q[0])} ${r1(q[1])}`).join('');
        const e = p[p.length - 1], f = p[p.length - 2], ang = Math.atan2(e[1] - f[1], e[0] - f[0]) * 180 / Math.PI;
        wg += `<path d="${d}" style="fill:none;stroke:${shade(col, 60)};stroke-width:15;stroke-linecap:round;stroke-linejoin:round;opacity:0.55"/>`
          + `<path d="${d}" style="fill:none;stroke:${col};stroke-width:9;stroke-linecap:round;stroke-linejoin:round;opacity:0.6"/>`
          + `<g transform="translate(${r1(e[0])} ${r1(e[1])}) rotate(${r1(ang)})">${ARROW(1.05, col)}</g>`;
      }
      winds += `<g data-narr="${Wd.narr}" style="opacity:${this._alpha(Wd)}">${wg}</g>`;
    }
    s += `<g data-narr="winds">${winds}</g>`;
    let over = '';
    if (step === 0) {
      // the pole words beside the poles on the left (the polar lanes start right of the pole point)
      let poles = '';
      for (const h of [1, -1]) {
        // pole High: up and out to the left of the Low at 60 (no stacking), leader to the pole point left of the polar lanes
        const px = cx - (r + 7) * Math.cos(78 * Math.PI / 180), py = cy - h * (r + 7) * Math.sin(78 * Math.PI / 180), tx = cx - r * 1.02, ty = cy - h * (r + 20);
        poles += `<path d="M${r1(px)} ${r1(py)}Q${r1(px)} ${r1(ty)} ${r1(tx + 6)} ${r1(ty)}" style="fill:none;stroke:${COL.cool};stroke-width:3;stroke-linecap:round"/><circle cx="${r1(px)}" cy="${r1(py)}" r="4.5" style="fill:${COL.cool}"/>`
          + tag(tx, ty, 'High', { size: fs, tone: COL.cool, ink: `color-mix(in oklab, ${COL.cool} 55%, var(--sim-label))`, align: 'right' });
      }
      s += `<g data-narr="belts">${beltTags(this.G, { hemi: 'both', side: 'left', size: fs, lead: P ? 18 : 26, lats: [0, 30, 60] })}<g data-narr="high">${poles}</g></g>`;
    } else {
      // three named buttons OUTSIDE the globe, each level with its own wind belt; a short leader ends on the globe's
      // edge at that belt's latitude (never inside the face or a wind lane).
      // landscape: right of the globe (polar + trade north, westerly south); portrait: one row of three below.
      const D = Math.PI / 180, bw = P ? Math.floor((W - 8) / 3) - 4 : 0;
      const spots = P ? [[W / 2 - bw - 4, H - 40], [W / 2 + bw + 4, H - 40], [W / 2, H - 40]] : [[460, 156], [460, 318], [460, 54]];
      // the edge point: [side (1 right, -1 left), latitude]; portrait: trade left, westerly right, polar at the bottom
      const edge = P ? [[-1, -24], [1, -40], [0, -90]] : [[1, 16], [1, -38], [1, 74]];
      WINDS.forEach((Wd, i) => {
        const [bx, by] = spots[i], [sd, la] = edge[i], R = r + 7;
        const e = sd === 0 ? [cx, cy + R] : [cx + sd * R * Math.cos(la * D), cy - R * Math.sin(la * D)];
        const col = Wd.kind === 'cool' ? COL.cool : COL.warm;
        // the leader starts under the button (hidden by it) and stops at the edge dot
        const s0 = P ? [bx + (e[0] - bx) * 0.15, by - 20] : [bx - 70, by];
        s += `<g style="opacity:${this._alpha(Wd)}"><path d="M${r1(s0[0])} ${r1(s0[1])}L${r1(e[0])} ${r1(e[1])}" style="fill:none;stroke:${col};stroke-width:3;stroke-linecap:round"/>`
          + `<circle cx="${r1(e[0])}" cy="${r1(e[1])}" r="5" style="fill:${col}"/></g>`;
        const label = P ? `<b>${Wd.name.replace(' ', '<br>')}</b><i>${Wd.from}</i>` : `<b>${Wd.name}</b>${Wd.from}`;
        over += `<button type="button" class="tap btn wb-btn${P ? ' wb-p' : ''}${this._pick && this._pick !== Wd.id ? ' wb-off' : ''}" data-wind="${Wd.id}" aria-pressed="${this._pick === Wd.id}"`
          + ` style="left:${r1(bx)}px;top:${by}px;--wb-tone:${col}${P ? `;width:${bw}px` : ''}">${label}</button>`;
      });
    }
    return { svg: s, over, floor: H };
  }

  animate(st, t) {
    const L = this.live;
    if (!this.G || !L) return;
    for (const Wd of WINDS) for (const h of [1, -1]) {
      const p = this._pts(Wd, h), key = `w-${Wd.id}${h}`;
      if (p.length < 3) continue;
      airArrow(L, key, p, Wd.kind, { track: false, gap: 48, speed: 36, size: 0.78, narr: Wd.narr });
      L.attrs(L.shape(`${key}:g`, 'g'), { style: `opacity:${this._alpha(Wd)}` });
    }
  }
}
