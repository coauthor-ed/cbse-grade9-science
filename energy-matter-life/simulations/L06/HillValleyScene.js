// HillValleyScene - a Himalayan hill valley, after Fig 13.8 (cast slope landscape, himalaya). Mounted three ways:
//   2 beats blk-l06-s01: the valley in the morning; then day: sunlight on both slopes, warm air moving up them.
//   predict setup blk-l06-s02: the same valley after sunset, no arrows, no temperature words.
//   3 beats blk-l06-s03 (worlds): night, cool air moving down both slopes; Day / Night chips; night over the crops.
// Worlds: params time ('day' | 'night') and surface ('grass' | 'rock' | 'mixed'). The beat sets the state on entry;
// a world or a chip changes it after. outcome() gives only the direction (the grass / rock difference is untaught).
import { SvgScene, shade } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, tag, keep, sunBand, heatOut, airArrow, breeze, slopeTrack, drop, COL } from '../shared/EmlFlow.js';

const S_INTRO = 0, S_DAY = 1, S_SETUP = 2, S_NIGHT = 3, S_BOTH = 4, S_USE = 5;
const RUN = 16;
const m = (...a) => a.map((idx) => [{ idx, dwellMs: null }]);
const MAP2 = m(S_INTRO, S_DAY), MAP3 = m(S_NIGHT, S_BOTH, S_USE), SET = m(S_SETUP);
const TIMES = ['day', 'night'], SURFS = ['grass', 'rock', 'mixed'];

const CSS = Cast.CAST_CSS + `
.hv-row { display: flex; justify-content: center; gap: 14px; padding: 2px 0 6px; }
.hv-chip { min-height: 50px; min-width: 120px; padding: 2px 18px; cursor: pointer; touch-action: manipulation;
  font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); background: var(--sim-bg-surface);
  border: calc(3px * var(--look-rim, 1)) solid var(--sim-stroke); border-radius: var(--look-pill, 999px);
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.hv-chip[aria-pressed="true"] { background: var(--sim-accent); color: var(--sim-ink-on-accent, var(--sim-bg-deep));
  border-color: color-mix(in oklab, var(--sim-accent) 60%, black); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black); }
.hv-chip:active { transform: translateY(3px); box-shadow: 0 calc(2px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-stroke) 70%, black); }
.hv-chip:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.hv-row.hv-in { position: absolute; top: 10px; right: 12px; padding: 0; gap: 8px; }
.hv-in .hv-chip { min-width: 96px; padding: 2px 14px; font-size: 21px; }
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;
const NIGHT_SKY = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${shade(COL.night, 30)}"/><stop offset="0.75" style="stop-color:${shade('var(--sim-sea-deep)', 45)}"/><stop offset="1" style="stop-color:${shade('var(--sim-sea-deep)', 62)}"/></linearGradient></defs>`;
// a point on a cast slope line at u (0 = top, 1 = floor), either order of line
const onLine = (line, u) => { const P = line[0][1] < line[line.length - 1][1] ? line : [...line].reverse(), k = Math.max(0, Math.min(1, u)) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)), a = k - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * a, P[i][1] + (P[i + 1][1] - P[i][1]) * a]; };
// the surface point of a slope line at screen x (nearest segment that spans x)
const atX = (line, x) => { for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i], line[i + 1]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const k = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + (b[1] - a[1]) * k]; } } return onLine(line, 0.5); };
// b2 zoom on the terraced lower left slope: scale k about the bottom left corner of the stage
const ZK = 1.5, ZDY = -9; // ZDY lifts the zoomed land so the far peaks cover the stage top (no night-sky teeth)
const zoomPt = (H) => ([x, y]) => [x * ZK, H + ZDY - (H - y) * ZK];
const zoomL = (L, H) => { const z = zoomPt(H), F = L.fields; return { ...L, leftLine: L.leftLine.map(z), rightLine: L.rightLine.map(z), floor: (([x, y]) => ({ x, y }))(z([L.floor.x, L.floor.y])),
  fields: F && { x: F.x * ZK, y: H + ZDY - (H - F.y) * ZK, w: F.w * ZK, h: F.h * ZK } }; };

export class HillValleyScene extends SvgScene {
  static BEAT_STEP_MAP = MAP2;
  static BEAT_MAPS = { 2: MAP2, 3: MAP3, 0: SET, 1: SET, [Number.MAX_SAFE_INTEGER]: SET };
  static WIDTH = 580;
  static HEIGHT = 352;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static PORTRAIT_WIDTH = 340;
  static PORTRAIT_HEIGHT = 400;
  static CONTROLS = [
    {
      id: 'time',
      type: 'segmented',
      label: 'Time of day',
      options: [
        { value: 'Day', label: 'Day' },
        { value: 'Night', label: 'Night' },
      ],
      value: 'Day',
    },
  ];
  static EPISODE_STATES = {
    'setup-sunset': {
      params: { step: S_SETUP, time: 'Night', surface: 'grass' },
      interactiveControls: [],
      ariaLabel: 'The Himalayan hill valley after sunset under a starry night sky, with no wind arrows or temperature labels shown yet.',
    },
    'observe-day-night': {
      params: { step: S_BOTH, time: 'Day', surface: 'grass' },
      interactiveControls: ['time'],
      ariaLabel: 'Interactive Himalayan valley: switch between Day and Night to observe how the breeze over the slopes changes after sunset.',
      observations: {
        time: {
          Day: { en: 'By day, sunlight warms the slopes faster than the valley floor, so warm air rises and a valley breeze blows up both slopes.' },
          Night: { en: 'At night, the slopes lose heat faster and cool down; cool, dense air sinks down both slopes into the valley as a mountain breeze.' },
        },
      },
    },
    'lab-night-breeze': {
      params: { step: S_NIGHT, time: 'Night', surface: 'grass' },
      interactiveControls: [],
      ariaLabel: 'At night, heat leaves both slopes so they become cooler than the valley floor, and cool dense air flows down both slopes into the valley as a mountain breeze.',
    },
    'lab-day-breeze': {
      params: { step: S_DAY, time: 'Day', surface: 'grass' },
      interactiveControls: [],
      ariaLabel: 'By day, sunlight heats both slopes faster than the valley floor, driving a valley breeze up the slopes.',
    },
    'lab-crops-night': {
      params: { step: S_USE, time: 'Night', surface: 'grass' },
      interactiveControls: [],
      ariaLabel: 'Close-up of terraced valley crops at night as a cool mountain breeze drifts down the slope, helping keep soil and leaves moist.',
    },
    'lab-mixed-slopes': {
      params: { step: S_NIGHT, time: 'Night', surface: 'mixed' },
      interactiveControls: [],
      ariaLabel: 'At night with a grass slope on the left and a bare rock slope on the right, both slopes form a mountain breeze that can differ because rock and grass cool at different rates.',
    },
  };
  static ARIA_LABEL = 'A Himalayan hill valley with a snow peak, forest, a village and a stream. By day the Sun warms the slopes; the air over them warms and rises, and cooler air from the valley moves up both slopes to replace it: a valley breeze. After sunset the slopes cool, and cool, dense air flows down both slopes into the valley: a mountain breeze.';
  static WORLDS = {
    day: { label: { en: 'Day' }, params: { time: 'day', surface: 'grass' } },
    night: { label: { en: 'Night' }, params: { time: 'night', surface: 'grass' } },
    slopes: { label: { en: 'Grass slope and rock slope' }, params: { time: 'day', surface: 'mixed' } },
  };
  /** Pure: which way the air over the slopes moves. */
  static outcome({ time } = {}) { return { breeze: time === 'night' ? 'down' : 'up' }; }

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 304 : 296; }

  _guard(id) {
    if (Array.isArray(this._episodeInteractiveControls)) {
      return this._episodeInteractiveControls.includes(id);
    }
    return true;
  }

  getControlValue(id) {
    if (id === 'time') return this._time === 'night' ? 'Night' : 'Day';
    if (id === 'surface') return this._surf;
    if (id === 'step') return this.stepIndex;
    return undefined;
  }

  onControlChange(id, value) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'step') {
      const s = Number(value);
      if (Number.isFinite(s)) this.stepIndex = s;
    } else if (id === 'time') {
      const low = String(value).toLowerCase();
      if (TIMES.includes(low)) this._time = low;
    } else if (id === 'surface') {
      const low = String(value).toLowerCase();
      if (SURFS.includes(low)) this._surf = low;
    }
    this.clockReset?.(); this.play?.(RUN);
    this.repaint();
  }

  async setup() {
    this._time = 'day'; this._surf = 'grass';
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-time]');
      if (!b || !this.root.contains(b) || (this.stepIndex !== S_BOTH && this.stepIndex !== S_USE)) return;
      if (!this._guard('time')) return;
      const t = b.dataset.time;
      if (!TIMES.includes(t) || t === this._time) return;
      this._time = t;
      if (t === 'day' && !this._found) { this._found = true; this.after(0.9, () => this.celebrate?.()); }
      this.clockReset?.(); this.play(RUN);
      this.repaint();
      this.recordObservation?.('time', t === 'night' ? 'Night' : 'Day');
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }

  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, Number.MAX_SAFE_INTEGER);
    return super.onBeatChange(beat, count);
  }
  enter(step) {
    this._time = step === S_INTRO || step === S_DAY ? 'day' : 'night';
    // a world applied earlier (e.g. slopes: grass and rock) keeps its surface across s03 beats
    this._surf = this._worldSurf ?? 'grass'; this._found = false;
    this.play(RUN);
  }
  busy() { return false; }

  applyWorldParams(p = {}) {
    if (p.step != null && Number.isFinite(Number(p.step))) {
      this.stepIndex = Number(p.step);
      if (this.root) this.root.dataset.step = String(this.stepIndex);
    }
    if (p.time != null) {
      const low = String(p.time).toLowerCase();
      if (TIMES.includes(low)) this._time = low;
    }
    if (SURFS.includes(p.surface)) this._surf = this._worldSurf = p.surface;
    this.clockReset?.(); this.play(RUN);
    this.repaint();
  }
  worldValues() {
    return { ...super.worldValues(), time: this._time, surface: this._surf, ...HillValleyScene.outcome({ time: this._time }) };
  }

  // ------------------------------------------------------------ what each beat shows
  _state() {
    const s = this.stepIndex, night = this._time === 'night';
    const arrows = s === S_DAY || s === S_NIGHT || s === S_BOTH || s === S_USE;
    return { s, night, arrows, band: arrows && !night && s !== S_USE, mixed: this._surf === 'mixed' };
  }

  _focus(S) {
    const base = ['sky', 'stars', 'sun'];
    if (S.s === S_INTRO) return [...base, 'leftSlope', 'rightSlope', 'floor', 'village', 'lights'];
    if (S.s === S_SETUP) return null;
    // b2: the sky dims with the land (the zoomed far peaks leave sky teeth at the top edge)
    if (S.s === S_USE) return ['sun', 'fields', 'breeze', 'damp'];
    return [...base, 'leftSlope', 'rightSlope', 'floor', 'village', 'lights', 'breeze', 'sunlight', 'absorbed', 'heat', 'warm-air'];
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, S = this._state();
    const top = p ? 34 : 18;
    const L = Cast.landscape({ kind: 'slope', himalaya: true, x: p ? (S.s === S_USE ? -8 : -44) : -12, y: top, w: W + (p ? (S.s === S_USE ? 52 : 88) : 24), h: H - top + 6,
      id: 'hv', seed: 3, surface: S.mixed ? 'mixed' : (this._surf === 'rock' ? 'rock' : 'grass'), night: S.night ? 1 : 0, terraces: S.s === S_USE });
    this.L = L;
    this.G = { W, H, p, sun: { x: p ? 46 : 62, y: p ? 40 : 46, r: p ? 24 : 30 } };
    let s = `<defs><clipPath id="hvClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#hvClip)">`;
    if (S.night) s += NIGHT_SKY('hvN') + `<g data-narr="sky"><rect width="${W}" height="${H}" style="fill:url(#hvN)"/></g>`
      + Cast.stars(0, 0, W, H * 0.42, p ? 26 : 40, 3);
    else s += sky({ W, horizon: H, id: 'hvs', stars: false }) + sun(this.G.sun.x, this.G.sun.y, this.G.sun.r, { id: 'hvs', W });
    if (S.s === S_USE) {
      // b2: the camera moves in on the terraced crops, so the rows fill the lower slope
      s += `<g transform="translate(0 ${H + ZDY - H * ZK}) scale(${ZK})">${L.svg}${L.fields && S.night ? this._damp(L.fields) : ''}</g>`;
      this.L = zoomL(L, H);
    } else s += L.svg;
    s += '</g>';
    const fo = this._focus(S);
    if (fo) s += Cast.focusCss(fo, 0.4);
    // the Day / Night chips: inside the sky (top right) on a wide stage, a row above it in portrait
    const chips = (S.s === S_BOTH || S.s === S_USE) && this._guard('time');
    return { svg: s, over: chips && !p ? this._chips(true) : '', head: chips && p ? this._chips(false) : '' };
  }

  _chips(inside) {
    const b = (id, label) => `<button type="button" class="tap btn hv-chip" data-time="${id}" aria-pressed="${this._time === id}">${label}</button>`;
    return `<div class="hv-row${inside ? ' hv-in' : ''}">${b('day', 'Day')}${b('night', 'Night')}</div>`;
  }

  // b2: damp soil on the terraces (a darker wet tone) and drops resting on the crop leaves
  _damp(F) {
    const id = 'hvDamp';
    let s = `<defs><radialGradient id="${id}"><stop offset="0" style="stop-color:${Cast.LAND.soil};stop-opacity:0.55"/><stop offset="1" style="stop-color:${Cast.LAND.soil};stop-opacity:0"/></radialGradient></defs>`;
    s += `<g data-narr="damp"><ellipse cx="${F.x + F.w * 0.5}" cy="${F.y + F.h * 0.62}" rx="${F.w * 0.55}" ry="${F.h * 0.45}" style="fill:url(#${id})"/>`;
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7, x = F.x + F.w * (0.1 + 0.8 * u), y = F.y + F.h * (0.28 + 0.5 * ((i * 0.618) % 1));
      s += drop(x, y, 0.42);
    }
    return s + '</g>';
  }

  // ------------------------------------------------------------ moving air, light and heat
  animate(st) {
    const live = this.live, L = this.L, G = this.G;
    if (!live || !L || !G) return;
    keep(live, { run: RUN });
    const S = this._state(), { W, p } = G;
    if (S.band) {
      const from = [G.sun.x + G.sun.r * 0.6, G.sun.y + G.sun.r * 0.6];
      // two bands from the Sun in the top left corner, falling steeply onto the middle of each slope, which glows warm
      const qL = atX(L.leftLine, W * 0.3), qR = atX(L.rightLine, W * 0.72);
      sunBand(live, 'bandL', from, [qL[0], qL[1] + 4], { n: 4, w: p ? 30 : 40, glow: 0.6 });
      sunBand(live, 'bandR', [from[0] + 8, from[1] - 2], [qR[0], qR[1] + 4], { n: 5, w: p ? 36 : 48, glow: 0.6, delay: 0.2 });
    }
    if (S.arrows && S.s !== S_USE) breeze(live, 'bz', L, { dir: S.night ? 'down' : 'up', n: 3, size: p ? 0.85 : 1, speed: 38, span: [0.86, 0.3] });
    // b2 (zoomed in): cool air comes down the left slope and drifts on over the terraced crops
    if (S.s === S_USE) {
      airArrow(live, 'slope', S.night ? slopeTrack(L.leftLine, 22, 0.3, 0.72) : slopeTrack(L.leftLine, 22, 0.72, 0.3), S.night ? 'cool' : 'warm', { size: p ? 0.9 : 1.05, speed: 34, gap: 120, narr: 'breeze', smooth: false });
      if (L.fields && S.night) { const F = L.fields; airArrow(live, 'crops', [[F.x + F.w * 0.08, F.y + F.h * 0.08], [F.x + F.w * 0.45, F.y + F.h * 0.2], [F.x + F.w * 0.8, F.y + F.h * 0.34]], 'cool', { size: p ? 0.85 : 1, speed: 30, gap: 110, narr: 'breeze' }); }
    }
    if (S.arrows && S.night && S.s !== S_USE) {
      // heat leaving the slopes: faint lines rising from high on each slope, above where the arrows start; kept on stage
      [L.leftLine, L.rightLine].forEach((ln, i) => { const q = onLine(ln, p ? 0.34 : 0.24), hx = Math.max(8, Math.min(W - 52, q[0] - 22)); heatOut(live, `ht${i}`, hx, q[1] - 2, 44, { strength: 0.24, h: p ? 34 : 44, n: 2 }); });
      const fx = L.floor.x, fy = L.floor.y;
      // the floor stays warmer: a small warm arrow over it (not in the grass / rock world, where the tags need the room)
      if (!S.mixed) airArrow(live, 'rise', [[fx, fy - 24], [fx, fy - (p ? 80 : 88)]], 'warm', { size: 0.7, speed: 26, gap: 70 });
    }
    this._tags(live, S, L, G, W, p);
  }

  // tags on the live layer (they follow the time of day without a repaint of the land)
  _tags(live, S, L, G, W, p) {
    const z = p ? 21 : 24, rows = [];
    const lf = L.floor, ls = L.leftSlope, rs = L.rightSlope;
    // keep a tag whole on stage: half its plate width (longest line, 0.6 em a letter + pad) from each edge
    const cl = (x, t, sz = z) => { const n = Math.max(...[].concat(t).map((l) => l.length)), h = (n * 0.6 * sz + 22) / 2 + 6; return Math.max(h, Math.min(W - h, x)); };
    const name = S.night ? 'Mountain breeze' : 'Valley breeze', tone = S.night ? COL.cool : COL.warm;
    if (S.s === S_INTRO) rows.push(tag(W * 0.5, p ? 20 : 26, 'Hill valley', { size: z + 2 }));
    else if (S.s === S_SETUP) rows.push(tag(W * (p ? 0.68 : 0.76), p ? 22 : 30, 'After sunset', { size: z + 2 }));
    else if (S.s === S_USE) {
      // beside the arrow coming down the slope (to its right, in the sky), and beside the soil (right of the crops)
      const q = onLine(L.leftLine, 0.45), cb = S.night ? ['cool', 'breeze'] : ['Valley', 'breeze'];
      rows.push(tag(cl(q[0] + (p ? 92 : 120), cb), Math.max(p ? 34 : 36, q[1] - 34), cb, { size: z, tone: S.night ? COL.cool : COL.warm }));
      if (L.fields && S.night) { const F = L.fields, t2 = ['healthy soil', 'and crops']; rows.push(tag(Math.min(W - 8 - (10 * 0.6 * z + 24), F.x + F.w + 8), F.y + F.h * (p ? 0.5 : 0.56), t2, { size: z, align: 'left' })); }
    } else {
      // the breeze name: beside the arrows of the right slope, top; on the chips beat it sits left of the chips, clear of the Sun
      if (S.s === S_BOTH && !p) rows.push(tag(S.night ? 180 : 205, 32, name, { size: z, tone }));
      else rows.push(tag(cl(W * (p ? 0.68 : 0.74), name, z + 2), p ? 22 : 30, name, { size: z + 2, tone }));
      if (S.s === S_DAY || (S.s === S_BOTH && !S.night)) {
        rows.push(tag(cl(p ? 84 : 98, 'slopes warmer'), G.H - (p ? 20 : 22), 'slopes warmer', { size: z }));
      } else if (S.mixed) {
        // grass / rock world: the two slope names, and what may differ above the valley floor (whole, off the houses)
        rows.push(tag(cl(p ? 0 : ls.x - 6, 'grass slope'), ls.y + (p ? 48 : 34), 'grass slope', { size: z }));
        rows.push(tag(cl(p ? W : rs.x + 10, 'rock slope'), rs.y + (p ? 4 : 34), 'rock slope', { size: z }));
        // (portrait: on the left mountain face, above the arrows and clear of the heat marks)
        rows.push(tag(p ? W * 0.4 : cl(lf.x, 'can differ'), p ? 94 : lf.y - 96, 'can differ', { size: z, tone: COL.cool }));
      } else {
        // cold air sinking: beside the valley floor (bottom right, off the houses); slopes cooler bottom left
        const t2 = ['Cold air', 'sinking'];
        rows.push(tag(cl(W, t2, p ? 20 : z), G.H - (p ? 33 : 40), t2, { size: p ? 20 : z, tone: COL.cool }));
        rows.push(p ? tag(6, G.H - 20, 'slopes cooler', { size: 20, align: 'left' }) : tag(cl(98, 'slopes cooler'), G.H - 22, 'slopes cooler', { size: z }));
      }
    }
    live.shape('tags', 'g', { html: rows.join('') });
  }
}
