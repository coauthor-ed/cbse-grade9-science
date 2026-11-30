// SphereCrossTalkScene - blk-l01-s03. The valley of the first slide, drawn from the shared cast.
// Beat 0 answers the predict: after a few thin winters the lake drops and the grass thins and pales
// (moving), the dashed old shore stays where the water used to reach. Beat 1: Geosphere, Hydrosphere,
// Cryosphere; beat 2: Atmosphere, Biosphere. A name lights its part of the valley and dims the rest.
import { SvgScene, chip } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, stream, keep, COL, RUN } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const DROP = 3.6;                          // seconds the lake takes to fall
const USUAL = { snow: 1, lake: 0.74, grass: 1 };
const LOW = { snow: 0.3, lake: 0.22, grass: 0.12 };
const NAMES = { geo: 'Geosphere', hydro: 'Hydrosphere', cryo: 'Cryosphere', atmo: 'Atmosphere', bio: 'Biosphere' };
const TONE = { geo: 3, hydro: 1, cryo: 7, atmo: 5, bio: 4 };
// the cast groups each sphere lights (air and living things also draw on the live and sprite layers)
const PARTS = { geo: ['peaks', 'rocks', 'gullies'], hydro: ['lake', 'shore', 'meltwater'], cryo: ['snow'], atmo: ['air'], bio: ['grass', 'trees'] };
const SETS = [[], ['geo', 'hydro', 'cryo'], ['atmo', 'bio']];
const FIRST = [null, 'geo', 'bio'];
const chipsOf = (ids) => ids.map((id) => ({ id, label: NAMES[id], targets: [id], tone: TONE[id] }));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

// Gullies and meltwater: the cast's grooves and stream.
const { fallLine } = Cast;
/** The gullies on stage: in portrait the left one starts off the edge, so it is left out. */
const gulliesOf = (L, p) => (p ? L.gullies.slice(1) : L.gullies);
/** The cast's gully group swapped for grooves on the fall lines (EmlCast grooveGullies); meltwater = EmlFlow stream. */
const withGrooves = (L, p) => Cast.grooveGullies(L, { portrait: p });

/** D29n without see-through land: every data-narr group but ids goes grey and flat (opacity alone shows the page through).
 *  Dark theme: a darker, nearly opaque grey-out (the day formula reads milky at night). */
function dimCss(ids) {
  const sel = `svg [data-narr]${ids.map((i) => `:not([data-narr="${i}"])`).join('')}`;
  return `<style>${sel} { filter: grayscale(0.85) contrast(0.6) brightness(1.1); opacity: 0.82; }`
    + `html[data-theme="dark"] ${sel} { filter: grayscale(0.8) brightness(0.62) contrast(0.85); opacity: 0.95; }`
    + `:host-context([data-theme="dark"]) ${sel} { filter: grayscale(0.8) brightness(0.62) contrast(0.85); opacity: 0.95; }</style>`;
}
const CSS = Cast.CAST_CSS + `
.svs .tl-row { margin-top: 6px; }
.sim-dom-root--portrait.svs { position: relative; }
.sim-dom-root--portrait.svs > .tl-row { position: absolute; z-index: 3; top: calc(var(--sim-space-3) + 8px); left: var(--sim-space-4); right: var(--sim-space-4);
  width: auto; margin: 0; padding: 0 6px; }
` + Object.entries(TONE).map(([k, n]) => `.svs[data-lit="${k}"] svg :is(${PARTS[k].map((g) => `[data-narr="${g}"]`).join(', ')}) { filter: drop-shadow(0 0 5px var(--sim-series-${n})) drop-shadow(0 0 2px var(--sim-series-${n})); }`).join('\n');

export class SphereCrossTalkScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'The mountain valley. After a few thin winters the lake is lower and the grass thinner. Press a sphere name to light that part of the valley.';
  static CONTROLS = [];
  static WIDTH = 600;   // at 1280 the slide gives about 451 px of height
  static HEIGHT = 460;
  tl = tapLight({ label: 'The spheres', chips: chipsOf(SETS[1]), onChange: () => this.repaint() });

  css() { return CSS + '.svs[data-step="0"] .tl-row { display: none; }'; }
  stageHeight(st) { return st.portrait ? 520 : 360; }

  async setup() {
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
    this.repaint();
  }
  destroy() { this.sprites?.remove(); this.tl.destroy(); super.destroy(); }
  enter(step) {
    if (step >= 1) this.tl?.set({ chips: chipsOf(SETS[step]), lit: FIRST[step], disabled: false });
    this.play(step === 0 ? DROP + 0.4 : RUN);
  }
  busy() { return this.stepIndex === 0 && (this.clock ?? 0) < DROP; }

  /** The lit sphere: the learner's choice, else the beat's own. */
  _lit() {
    const s = this.stepIndex;
    if (s === 0) return null;
    const l = this.tl.lit().find((t) => SETS[s].includes(t));
    return l ?? FIRST[s];
  }

  _box(st) {
    // portrait: the chip row sits in the top band of the stage (beats 1-2), over the sky
    const W = st.W, H = st.H, p = st.portrait, y = p ? H * (this.stepIndex ? 0.2 : 0.14) : H * 0.14;
    return { kind: 'valley', x: p ? -W * 0.34 : -W * 0.02, y, w: p ? W * 1.68 : W * 1.04, h: H - y, id: 'sctv', seed: 2 };
  }
  _land(st, s) { return Cast.landscape({ ...this._box(st), snow: s.snow, lake: s.lake, grass: s.grass }); }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, lit = this._lit();
    this.root.dataset.lit = lit ?? '';
    const L = this._land(st, step === 0 ? LOW : USUAL), b = this._box(st);
    this.L = L;
    let land = withGrooves(L, p);
    if (step === 0) {
      // the dry bed and the dashed old shore, under the water
      const o = L.oldShore;
      const bed = `<g data-narr="old-shore"><ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" style="fill:${Cast.mixc(Cast.LAND.soil, Cast.LAND.sand, 45)}"/>`
        + `<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx * 0.9}" ry="${o.ry * 0.78}" style="fill:${Cast.mixc(Cast.LAND.soil, Cast.LAND.sand, 70)};opacity:0.7"/>`
        + `<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" style="fill:none;stroke:${Cast.LAND.dark};stroke-width:3.5;stroke-dasharray:12 9;stroke-linecap:round"/></g>`;
      land = land.replace('<g class="ec-land" data-narr="lake"', `${bed}$&`);
    }
    let svg = `<defs><clipPath id="sctClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#sctClip)">`
      + sky({ W, horizon: b.y + b.h * 0.62, id: 'scts' }) + land;
    // the tree stands clear of every gully; on the living-things beat it is the hero, so it grows
    const big = lit === 'bio', tx = p ? W * (big ? 0.74 : 0.84) : W * 0.09, tgy = L.groundY(tx) + 8, th = p ? (big ? 178 : 72) : (big ? 104 : 78);
    svg += `<g data-narr="trees">${Cast.tree(tx, tgy, th, { kind: 'broadleaf', seed: 3 })}</g>`;
    if (lit) svg += dimCss([...PARTS[lit], 'sky']);
    svg += '</g>';

    let over = '';
    const lk = L.lake, o = L.oldShore, [pl] = L.peaks;
    if (step === 0) {
      // beside the dashed line, clear of it: above its far right part
      const ox = Math.min(W - 80, o.x + o.rx * 0.6);
      over += Cast.tagBeside(ox, o.y - o.ry * Math.sqrt(Math.max(0, 1 - ((ox - o.x) / o.rx) ** 2)), 'old shore', 'above', { gap: 14 });
    } else if (lit) {
      const at = {
        geo: p ? [8, b.y + b.h * 0.5, 'right'] : [b.x + b.w * 0.06 + 34, b.y + b.h * 0.93, 'right'],
        hydro: null,
        cryo: p ? [pl[0] + 26, L.snowY[0] - 6, 'right'] : [pl[0], pl[1], 'above'],
        atmo: [W * (p ? 0.46 : 0.6), p ? b.y + b.h * 0.3 : 30, 'right'],
        bio: p ? [tx - th * 0.42, tgy - th * 0.72, 'left'] : [Math.max(86, tx), tgy - th, 'above'],
      }[lit];
      if (at) over += Cast.tagBeside(at[0], at[1], NAMES[lit], at[2], { gap: at[2] === 'right' ? 0 : 4, tone: TONE[lit] });
      else {
        // beside the water, never on a stream: above the stream tops (portrait: between them; landscape: over the right one)
        const a = fallLine(L.gullies[1]), c = fallLine(L.gullies[2]);
        if (p) over += chip(NAMES[lit], (a[0][0] + c[0][0]) / 2, Math.min(a[0][1], c[0][1]) - 34, { tone: TONE[lit], cls: 'ec-tag' });
        else over += chip(NAMES[lit], Math.min(W - 110, c[0][0]), c[0][1] - 34, { tone: TONE[lit], cls: 'ec-tag' });
      }
    }
    return { svg, over };
  }

  repaint() {
    super.repaint();
    this.sprites?.paint((ctx, c) => this._life(ctx, c));
    const cv = this.sprites?.canvas, wrap = this.sv?.wrap;
    if (cv && wrap && wrap.lastElementChild !== cv) wrap.appendChild(cv);
    const lit = this._lit();
    this.sprites?.dim(lit && lit !== 'bio' ? true : false);
  }

  _life(ctx, c) {
    const L = this.L, st = this.sv;
    if (!L || !st) return;
    const W = st.W, H = st.H, p = st.portrait, len = p ? 60 : 80;
    if (this.stepIndex === 0) {
      // the lake beat: shepherd and sheep stand clear of the lake edge and the dashed old shore
      const o = L.oldShore, by = o.y + o.ry + 16;
      Cast.flock(ctx, c, { x: W * (p ? 0.06 : 0.48), y: by, w: W * (p ? 0.64 : 0.34), h: Math.max(30, H - by - 8) }, p ? 3 : 4, { len: p ? 54 : 66 });
      Cast.shepherd(ctx, c, { x: W - (p ? 44 : 60), y: H - 10 }, { h: p ? 96 : 112, facing: -1 });
      return;
    }
    const fb = { ...L.flock }, x0 = Math.max(fb.x, W * (p ? 0.3 : 0.36)), x1 = Math.min(fb.x + fb.w, W - 10);
    fb.x = x0; fb.w = x1 - x0;
    Cast.flock(ctx, c, fb, p ? 5 : 6, { len });
    Cast.shepherd(ctx, c, { x: x0 - (p ? 30 : 40), y: Math.min(st.H - 14, fb.y + fb.h * 0.7) }, { h: p ? 104 : 122, facing: 1 });
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st || !this.L) return;
    const live = this.live, W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, lit = this._lit();
    t = Number.isFinite(t) ? t : live.t;
    if (step === 0) {
      // the lake falls and the grass pales: the cast's grass and lake at this moment, over the low static valley
      const u = Math.min(1, t / DROP);
      if (u < 1) {
        const k = ease(u), s = { snow: LOW.snow, lake: lerp(USUAL.lake, LOW.lake, k), grass: lerp(USUAL.grass, LOW.grass, k) };
        const key = `${s.lake.toFixed(3)}`, g = live.shape('fall', 'g');
        g.setAttribute('clip-path', 'url(#sctClip)');
        if (g.dataset.k !== key) { g.innerHTML = Cast.castGroup(this._land(st, s).svg, 'grass', 'rocks'); g.dataset.k = key; }
        live.more();
      } else live.shape('fall', 'g').innerHTML = '';
      return;
    }
    if (lit === 'hydro') gulliesOf(this.L, p).forEach((g, i) => stream(live, `w${i}`, fallLine(g), { delay: i * 0.2, w0: 2.5, w1: p ? 9 : 11 }));
    if (lit === 'atmo') { keep(live); this._air(live, W, H, p, t); }
  }

  /** The atmosphere: a soft band of air over the whole valley with breeze lines moving through it. */
  _air(live, W, H, p, t) {
    const band = live.shape('airband', 'rect');
    band.setAttribute('data-narr', 'air');
    band.setAttribute('x', '4'); band.setAttribute('y', '4'); band.setAttribute('width', String(W - 8)); band.setAttribute('height', String(H * 0.62));
    band.setAttribute('rx', '14');
    band.setAttribute('style', `fill:var(--sim-series-${TONE.atmo});opacity:${(0.14 + 0.04 * Math.sin(t * 1.6)).toFixed(3)}`);
    const rows = p ? [0.2, 0.34, 0.5] : [0.2, 0.33, 0.48];   // the top row is left for the tag
    rows.forEach((r, i) => {
      const y = H * r, amp = 6 + (i % 2) * 3, x0 = 8, x1 = W - 8;
      let d = `M${x0} ${y.toFixed(1)}`;
      for (let x = x0 + 40; x <= x1 + 1; x += 40) d += `Q${(x - 20).toFixed(1)} ${(y + (((x / 40) | 0) % 2 ? amp : -amp)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
      const el = live.shape(`air${i}`, 'path');
      el.setAttribute('data-narr', 'air');
      el.setAttribute('d', d);
      el.setAttribute('style', `fill:none;stroke:${COL.cloud};stroke-width:${p ? 5 : 6};stroke-linecap:round;stroke-dasharray:80 40;stroke-dashoffset:${(-t * (46 + i * 9)).toFixed(1)}`);
    });
  }
}
