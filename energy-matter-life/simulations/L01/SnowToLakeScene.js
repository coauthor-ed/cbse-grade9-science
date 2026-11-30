// SnowToLakeScene - blk-l01-s01 (3 beats) and the predict setup blk-l01-s02. The mountain valley of the
// book's first figure, drawn from the shared cast. Beat 0: sunlight falls on the valley from the upper left,
// the hot interior glows under it. Beat 1: the six things (snow, lake, grass, rock, shepherd with sheep, air).
// Beat 2: Warm season: the snowline climbs, meltwater runs down the gullies, the lake rises.
// Setup: a dry winter, thin snow; the lake and grass look as usual, so the answer does not show.
import { SvgScene, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sunBand, stream, keep, COL, RUN } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const SETUP = [[{ idx: 3, dwellMs: null }]];
const MELT = 4.2;                       // seconds of one warm season
const USUAL = { snow: 1, lake: 0.74, grass: 1 };
const MELTED = { snow: 0.44, lake: 0.97, grass: 1 };   // a small summer cap stays on both peaks
const THIN = { snow: 0.3, lake: 0.74, grass: 1 };
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Gullies and meltwater: the cast's grooves and stream.
const f1 = (v) => v.toFixed(1);
const { fallLine } = Cast;
/** The gullies on stage: in portrait the left one starts off the edge, so it is left out. */
const gulliesOf = (L, p) => (p ? L.gullies.slice(1) : L.gullies);
/** The cast's gully group swapped for grooves on the fall lines (EmlCast grooveGullies); meltwater = EmlFlow stream. */
const withGrooves = (L, p) => Cast.grooveGullies(L, { portrait: p });

/** D29n without see-through land: every data-narr group but ids goes grey and flat (opacity alone shows the page through). */
function dimCss(ids) {
  const not = ids.map((i) => `:not([data-narr="${i}"])`).join('');
  return `<style>svg [data-narr]${not} { filter: grayscale(0.85) contrast(0.6) brightness(1.1); opacity: 0.82; }</style>`;
}
const CSS = Cast.CAST_CSS + `
.stl-btn { position: absolute; transform: translate(-50%, -50%); min-height: 60px; padding: 6px 22px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 28px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill); box-shadow: 0 calc(5px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.stl-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.stl-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.stl-btn[disabled] { cursor: default; opacity: 0.7; }
.stl-btn--done { background: color-mix(in oklab, var(--sim-series-2) 30%, var(--sim-bg-surface)); color: var(--sim-label);
  transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); font-size: 26px; }
.stl-btn--ready { animation: stl-nudge 1.8s ease-in-out 3; }
@keyframes stl-nudge { 50% { transform: translate(-50%, -50%) scale(1.06); } }
.svs[data-step="2"] svg [data-narr="snow"] { filter: drop-shadow(0 0 7px var(--sim-warning)); }
`;

export class SnowToLakeScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 0: SETUP, [Number.MAX_SAFE_INTEGER]: SETUP, 1: SETUP, 3: MAP };
  static ARIA_LABEL = 'A mountain valley with snow on the peaks, a lake, grass, rock, a shepherd and his sheep, under the Sun.';
  static CONTROLS = [];
  static WIDTH = 540;   // the right-hand column at 1280 has about 452 px of height (405 on the predict slide)
  static HEIGHT = 420;

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 560 : 390; }

  async setup() {
    this._melt = 0; this._go = false; this._found = false;
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="melt"]');
      if (!b || !this.root.contains(b) || this._go || this._step() !== 2) return;
      this._melt = 0; this._go = true;
      this.clockReset?.(); this.play(MELT + 0.2);
      this.repaint();
      this.root.querySelector('[data-act="melt"]')?.focus?.({ preventScroll: true });
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); this.sprites?.remove(); super.destroy(); }
  enter() { this._melt = 0; this._go = false; this.play(RUN); }
  busy() { return this._go; }

  _step() { return this.hostRole === 'setup' ? 3 : this.stepIndex; }

  /** The land state of this beat at melt progress u (0..1). Never from history: the beat decides. */
  _state(u) {
    const s = this._step();
    if (s === 3) return THIN;
    if (s !== 2) return USUAL;
    return { snow: lerp(USUAL.snow, MELTED.snow, ease(u / 0.75)), lake: lerp(USUAL.lake, MELTED.lake, ease((u - 0.25) / 0.75)), grass: 1 };
  }

  _box(st) {
    const W = st.W, H = st.H, p = st.portrait, y = p ? H * 0.17 : H * 0.15;
    return { kind: 'valley', x: p ? -W * 0.34 : -W * 0.02, y, w: p ? W * 1.68 : W * 1.04, h: H - y, id: 'stlv', seed: 2 };
  }
  _land(st, s) { return Cast.landscape({ ...this._box(st), snow: s.snow, lake: s.lake, grass: s.grass }); }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this._step();
    // During a run the static land shows the melted snow and the old lake; the live layer draws the rest on top.
    const s = this._go ? { ...MELTED, lake: USUAL.lake } : step === 2 && this._melt ? MELTED : this._state(0);
    const L = this._land(st, s), b = this._box(st);
    this.L = L; this.Lb = b;
    const sun = { x: p ? 50 : 62, y: p ? 50 : 56, r: p ? 30 : 36 };
    this._sun = sun;
    let svg = `<defs><clipPath id="stlClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#stlClip)">`
      + sky({ W, horizon: b.y + b.h * 0.62, sun: step === 0 || step === 3 ? sun : undefined, id: 'stls' })
      + withGrooves(L, p);
    // one broadleaf tree, clear of every gully
    const tx = p ? W * 0.88 : W * 0.08;
    svg += `<g data-narr="trees">${Cast.tree(tx, L.groundY(tx) + 8, p ? 64 : 78, { kind: 'broadleaf', seed: 3 })}</g>`;
    if (step === 2 && this._melt && !this._go) {
      // where the lake reached before the melt: a faint dashed line on the water
      const u = this._land(st, USUAL).lake;
      svg += `<g data-narr="shore"><ellipse cx="${f1(u.x)}" cy="${f1(u.y)}" rx="${f1(u.rx)}" ry="${f1(u.ry)}" style="fill:none;stroke:${glossOf(Cast.LAND.water, 30)};stroke-width:2.6;stroke-dasharray:10 8;stroke-linecap:round;opacity:0.85"/></g>`;
    }
    if (step === 0) svg += this._interior(W, H);
    if (step === 2) svg += dimCss(['snow', 'gullies', 'lake', 'shore', 'meltwater', 'sky', 'sun']);
    svg += '</g>';

    let over = '';
    const lk = L.lake, [pl] = L.peaks;
    if (step === 0) {
      over += Cast.tagBeside(sun.x + sun.r, sun.y, 'Sun: main source', 'right', { tone: 'accent' });
      over += Cast.tagBeside(W - (p ? 92 : 110), H - 44, 'Hot interior', 'above', { gap: 2 });
    } else if (step === 1) {
      over += Cast.tagBeside(pl[0], pl[1], 'snow', 'above', { gap: 4 });
      over += Cast.tagBeside(Math.min(W - 52, lk.x + lk.rx * 0.78), lk.y - lk.ry * 0.62, 'lake', 'above', { gap: 6 });
      over += p ? Cast.tagBeside(8, b.y + b.h * 0.52, 'rock', 'right', { gap: 0 }) : Cast.tagBeside(b.x + b.w * 0.06 + 34, b.y + b.h * 0.93, 'rock', 'right', { gap: 4 });
      over += Cast.tagBeside(W * (p ? 0.62 : 0.56), H * 0.2 - 34, 'air', 'right', { gap: 0 });
    } else if (step === 2) {
      const done = this._melt && !this._go;
      over += `<button type="button" class="stl-btn${done ? ' stl-btn--done' : this._go ? '' : ' stl-btn--ready'}" data-act="melt"${this._go ? ' disabled' : ''} style="left:${W - (p ? 104 : 124)}px;top:${p ? 46 : 42}px">${esc(done ? 'Again' : 'Warm season')}</button>`;
      over += Cast.tagBeside(pl[0], pl[1], 'snow', 'above', { gap: 4 });
    } else {
      over += Cast.tagBeside(L.peaks[1][0] - 8, L.peaks[1][1] + 14, 'thin snow', 'left', { gap: 4, tone: 'accent' });
    }
    return { svg, over };
  }

  /** The hot interior under the valley: a cut band glowing deeper down. */
  _interior(W, H) {
    const top = H - 40, pts = [];
    for (let i = 0; i <= 12; i++) pts.push([-6 + (W + 12) * i / 12, top + Math.sin(i * 1.7) * 4]);
    const edge = Cast.smooth(pts);
    const heat = COL.heat;
    return `<g data-narr="interior"><defs><linearGradient id="stlHot" x1="0" y1="0" x2="0" y2="1">`
      + `<stop offset="0" style="stop-color:${Cast.LAND.dark}"/><stop offset="0.55" style="stop-color:${Cast.mixc(heat, Cast.LAND.dark, 55)}"/><stop offset="1" style="stop-color:${heat}"/></linearGradient></defs>`
      + `<path d="${edge}L${W + 6} ${H + 6}L-6 ${H + 6}Z" style="fill:url(#stlHot)"/>`
      + `<path d="${edge}" style="fill:none;stroke:${Cast.LAND.soil};stroke-width:5"/>`
      + `<path d="M20 ${top + 18}l60 3M${W * 0.3} ${top + 14}l70 -2M${W * 0.62} ${top + 20}l54 2" style="fill:none;stroke:${Cast.LAND.dark};stroke-width:2.5;stroke-linecap:round;opacity:0.7"/></g>`;
  }

  repaint() {
    super.repaint();
    const step = this._step();
    this.sprites?.paint((ctx, c) => this._life(ctx, c));
    // keep the people and sheep above the live layer (moving water and snow are drawn there)
    const cv = this.sprites?.canvas, wrap = this.sv?.wrap;
    if (cv && wrap && wrap.lastElementChild !== cv) wrap.appendChild(cv);
    this.sprites?.dim(step === 0 ? 0 : step === 2 ? true : false);
  }

  _life(ctx, c) {
    const L = this.L, st = this.sv;
    if (!L || !st) return;
    const W = st.W, p = st.portrait, len = p ? 62 : 84;
    const fb = { ...L.flock }, x0 = Math.max(fb.x, W * (p ? 0.3 : 0.36)), x1 = Math.min(fb.x + fb.w, W - 10);
    fb.x = x0; fb.w = x1 - x0;
    Cast.flock(ctx, c, fb, p ? 5 : 6, { len });
    Cast.shepherd(ctx, c, { x: x0 - (p ? 30 : 40), y: Math.min(st.H - 14, fb.y + fb.h * 0.7) }, { h: p ? 108 : 128, facing: 1 });
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st || !this.L) return;
    const live = this.live, W = st.W, H = st.H, p = st.portrait, step = this._step(), L = this.L;
    t = Number.isFinite(t) ? t : live.t;
    if (step === 0) {
      const s = this._sun, a = [s.x + s.r * 0.7, s.y + s.r * 0.7];
      sunBand(live, 'sun', a, [W * (p ? 0.62 : 0.56), H * 0.8], { n: p ? 6 : 8, w: p ? 120 : 170, speed: 110 });
    } else if (step === 1) {
      keep(live);
      this._breeze(live, W, H, p, t);
    } else if (step === 2 && (this._go || this._melt)) {
      const u = this._go ? Math.min(1, t / MELT) : 1;
      gulliesOf(L, p).forEach((g, i) => stream(live, `melt${i}`, fallLine(g), { delay: 0.3 + i * 0.25, w0: 2.5, w1: p ? 9 : 11, run: this._go ? MELT + 1 : RUN }));
      if (this._go) {
        const s = this._state(u), key = `${s.snow.toFixed(3)}:${s.lake.toFixed(3)}`;
        const g = live.shape('moving', 'g');
        g.setAttribute('clip-path', 'url(#stlClip)');
        if (g.dataset.k !== key) {
          const svg = this._land(st, s).svg;
          g.innerHTML = Cast.castGroup(svg, 'snow', 'gullies') + Cast.castGroup(svg, 'lake', 'rocks');
          g.dataset.k = key;
        }
        live.more();
        if (u >= 1) {
          this._go = false; this._melt = 1;
          if (!this._found) { this._found = true; this.celebrate(L.lake.x, L.lake.y); }
          queueMicrotask(() => { this.repaint(); this.requestUiUpdate?.(); });
        }
      }
    }
  }

  /** Air over everything: faint breeze lines drifting across the sky and the valley. */
  _breeze(live, W, H, p, t) {
    const rows = [0.2, 0.33, 0.5];
    rows.forEach((r, i) => {
      const y = H * r, amp = 6 + i * 2, x0 = 6, x1 = W - 6;
      let d = `M${x0} ${y.toFixed(1)}`;
      for (let x = x0 + 40; x <= x1 + 1; x += 40) d += `Q${(x - 20).toFixed(1)} ${(y + (((x / 40) | 0) % 2 ? amp : -amp)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
      const el = live.shape(`air${i}`, 'path');
      el.setAttribute('data-narr', 'air');
      el.setAttribute('d', d);
      el.setAttribute('style', `fill:none;stroke:${COL.cloud};stroke-width:${p ? 4 : 5};stroke-linecap:round;stroke-dasharray:70 46;stroke-dashoffset:${(-t * (40 + i * 8)).toFixed(1)};opacity:0.8`);
    });
  }
}
