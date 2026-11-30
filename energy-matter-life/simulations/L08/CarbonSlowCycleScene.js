// CarbonSlowCycleScene - blk-l08-s06 (and the Teach-Quill item q-l08-e01, cardBeat 0 buried, 1 burning).
// The same Fig 13.13 picture as the fast cycle (CarbonPicture), the same land and camera, with deeper rock below.
// Beat 0: dead plants and animals sink into the rock and become the coal seam, then the oil, then the gas (3 s).
// Beat 1: the oil pump nods, the fire burns, the factory smokes; CO2 lifts off into the air in a very short time and
// joins the fast cycle at the tree; a pipe runs down to the oil: carbon from long ago.
// Beat 2: the camera moves in on the sea: CO2 goes down into the water (some comes back), plankton, dead plankton
// and shells sink to the floor, where the carbon stays stored for a long time.
// Predict setup (beat MAX): beat 0's picture (the buried fuels), never the path to the air.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, tag, keep, tokenRun, smoke, plankton } from '../shared/EmlFlow.js';
import { carbonPicture, carbonArcs, burners, carbonLife } from './CarbonPicture.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const f1 = (v) => Math.round(v * 10) / 10;
const cl = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => { const v = cl(u); return v * v * (3 - 2 * v); };
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;
// what each beat's sentence names (D29n); everything else dims
// land and sea forms fade to pale colour (no see-through); standing things fade out
const DIM = [
  { land: ['sea', 'seabed', 'grass'], things: ['sun', 'tree', 'factory', 'pump', 'plankton'] },
  { land: ['sea', 'seabed', 'grass', 'soil', 'bedrock'], things: ['decomp', 'plankton'], hide: ['sun'] },
  { land: ['soil', 'bedrock', 'grass'], things: ['sun', 'tree', 'decomp'] },
];
// hide: parts the beat's tags need the room of (beat 1: the Sun's corner holds the combustion tag)
const dimCss = ({ land, things, hide = [] }) => '<style>' + land.map((i) => `svg [data-narr="${i}"]`).join(',') + ' { filter: saturate(0.35) brightness(1.12); }'
  + things.map((i) => `svg [data-narr="${i}"]`).join(',') + ' { opacity: 0.3; }'
  + (hide.length ? hide.map((i) => `svg [data-narr="${i}"]`).join(',') + ' { opacity: 0; }' : '') + '</style>';
// reveal times (s) of the three fuels on beat 0
const REVEAL = { coal: 0.5, oil: 1.4, gas: 2.3 };

export class CarbonSlowCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 420;
  static PORTRAIT_WIDTH = 340;
  static PORTRAIT_HEIGHT = 384;
  static CONTROLS = [];
  static ARIA_LABEL = 'The slow carbon cycle: the same land as the fast cycle with deep rock below. Dead plants and animals are buried and over millions of years become a coal seam, oil and gas. Burning these fuels in a fire, a factory and from an oil pump releases carbon dioxide into the air in a very short time, where it joins the fast cycle at a tree. The sea takes in carbon dioxide; plankton use it, and dead plankton and shells sink to the sea floor, where the carbon stays stored for a long time.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 360 : 396; }

  async setup() {
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
  }
  destroy() { this.sprites?.remove(); super.destroy(); }
  onBeatChange(beat, count) {
    // the predict setup shows the buried fuels only (beat 0), never the burning path
    if (beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN); }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, z = p ? 20 : 22;
    // beat 0 is about the rock: the camera drops so the strata (and the coal, oil and gas in them) fill the stage
    const gy = step === 0 ? (p ? 128 : 142) : (p ? 196 : 205);
    const P = carbonPicture(W, H, { id: 'cs', portrait: p, gy, airX: p ? 0.44 : 0.52, burning: step === 1 ? 1 : 0, zoom: step === 2, zoomTop: p ? 136 : 128, treeH: 0.3, capTree: step !== 0 });
    const A = this.A = P.A;
    let s = `<defs><clipPath id="csClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#csClip)">` + P.svg;
    const fz = A.fossil, t = [];
    if (step === 0) {
      const c = fz.coal, o = fz.oil, g = fz.gas;
      t.push(lead(c.x - 2, c.y + c.h / 2, c.x - (p ? 10 : 16), c.y + c.h / 2, 'Coal', z, 'right', 'coal'));
      t.push(lead(o.x + o.w * 0.2, o.y + o.h * 0.55, o.x - (p ? 6 : 12), Math.min(H - z, o.y + o.h * 0.55 + (p ? 26 : 18)), 'Oil', z, 'right', 'oil'));
      t.push(lead(g.x + g.w * 0.8, g.y + g.h * 0.4, Math.min(W - 6, g.x + g.w + (p ? 4 : 30)), g.y - (p ? 30 : 22), 'Gas', z, 'right-edge', 'gas', W));
    }
    if (step === 1) {
      // the well pipe from the pump down into the oil: the fuel comes up from long ago
      const w = A.well, o = fz.oil, ox = Math.min(w.x, o.x + o.w * 0.75), oy = o.y + o.h * 0.4, ky = Math.min(oy - 20, (w.y + oy) * 0.5);
      const pts = [[w.x, w.y], [w.x, ky], [ox, oy]], d = `M${f1(w.x)} ${f1(w.y)}L${f1(w.x)} ${f1(ky)}L${f1(ox)} ${f1(oy)}`;
      this._pipe = pts;
      s += `<g data-narr="pipe"><path d="${d}" style="fill:none;stroke:var(--sim-strata-6);stroke-width:10;stroke-linecap:round;stroke-linejoin:round"/>`
        + `<path d="${d}" style="fill:none;stroke:color-mix(in oklab, var(--sim-strata-4) 70%, var(--sim-strata-6));stroke-width:5.5;stroke-linecap:round;stroke-linejoin:round"/></g>`;
      // tags (tagSpot rule: sky only, never on the strata or rock): combustion in the top-left corner (the Sun is hidden
      // on this beat), 'joins the fast cycle' beside the crown, 'carbon from long ago' in the sky over the well with a
      // short leader down to the pipe's top
      const c = A.crown, cz = p ? 14 : 18, ch = Math.round(cz * 1.3 + cz * 1.12 * 2);
      t.push(`<g data-narr="combustion">${tag(6, 6 + ch / 2, ['combustion of', 'fossil fuels:', 'a very short time'], { size: cz, align: 'left' })}</g>`);
      t.push(`<g data-narr="join">${p ? tag(6, (6 + ch + c.y - c.r) / 2 + 2, 'joins the fast cycle', { size: 15, align: 'left' }) : tag(6, c.y + c.r * 0.75, ['joins the', 'fast cycle'], { size: 18, align: 'left' })}</g>`);
      const lz = p ? 14 : 18, lh = Math.round(lz * 1.3 + lz * 1.12), lx = p ? W - 4 : W * 0.67, ly = p ? 6 + lh / 2 : A.gy - 72;
      const lw = 11 * lz * 0.6 + 24, ex = p ? W - 4 - lw * 0.5 : lx;
      t.push(`<g data-narr="fossil"><path d="M${f1(ex)} ${f1(ly + lh / 2)}L${f1(w.x)} ${f1(w.y - (p ? 4 : 30))}" style="fill:none;stroke:var(--sim-label);stroke-width:2.4;stroke-linecap:round"/>`
        + tag(lx, ly, ['carbon from', 'long ago'], { size: lz, align: p ? 'right' : undefined }) + '</g>');
    }
    if (step === 2) {
      // the shell layer on the sea floor (stage px, after the zoom)
      const sea = A.sea, fy = A.floor, n = Math.round(sea.w / 15);
      let sh = `<path d="M${f1(sea.x)} ${f1(fy + 2)}Q${f1(sea.x + sea.w * 0.5)} ${f1(fy - 12)} ${f1(sea.x + sea.w * 0.96)} ${f1(fy + 2)}Z" style="fill:color-mix(in oklab, var(--sim-strata-1) 80%, var(--sim-bg-surface));stroke:var(--sim-strata-3);stroke-width:2"/>`;
      for (let i = 0; i < n; i++) { const x = sea.x + 12 + i * (sea.w * 0.9 / n), y = fy - 3 - 6 * Math.sin(Math.PI * cl((x - sea.x) / sea.w)) + (i % 2) * 2; sh += plankton(x, y, { kind: 'shell', r: 7 + (i % 3), angle: i * 47 }); }
      s += `<g data-narr="floor">${sh}</g>`;
      const sz = p ? 15 : 20;
      const tx = sea.x + sea.w + (p ? 6 : 14), al = 'left';
      t.push(`<g data-narr="floor">${tag(tx, Math.min(H - 30, fy - 18), ['stays stored', 'for a long time'], { size: sz, align: al })}</g>`);
      // beside the sea, in the sky over the land to its right (never on the rock)
      t.push(`<g data-narr="absorption">${tag(tx, A.gy - (p ? 34 : 40), ['carbonate and', 'bicarbonate ions'], { size: sz, align: al })}</g>`);
    }
    s += `<g data-narr="tags">${t.join('')}</g>`;
    s += dimCss(DIM[step]) + '</g>';
    return { svg: s };
  }

  repaint() {
    super.repaint();
    // portrait beat 1 puts a tag where the goat grazes: the goat (not named there) steps out
    const goat = !(this.sv?.portrait && this.stepIndex === 1);
    this.sprites?.paint((ctx, c) => { if (this.A && goat) carbonLife(ctx, c, this.A); });
    this.sprites?.dim(true);
  }

  animate(st) {
    const live = this.live, A = this.A;
    if (!live || !A) return;
    keep(live, { run: RUN });
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, t = live.t, fz = A.fossil, z = p ? 20 : 22;
    const R = carbonArcs(A);
    if (step === 0) {
      // the fuels form one after another (state from the clock only: at rest all three are there)
      for (const k of ['coal', 'oil', 'gas']) {
        const u = ease((t - REVEAL[k]) / 0.8), el = this.root?.querySelector?.(`.sv-stage > svg:not(.sv-live) [data-narr="${k}"]`);
        if (el) el.style.opacity = String(f1(0.08 + 0.92 * u));
      }
      // buried remains: leaves, twigs and a shell sink from the dead log into the rock and darken (loops)
      const c = fz.coal, o = fz.oil, rows = [];
      const SRC = [
        [c.x + c.w * 0.25, c.y + c.h * 0.5, 0], [c.x + c.w * 0.55, c.y + c.h * 0.5, 1], [c.x + c.w * 0.8, c.y + c.h * 0.5, 2],
        [o.x + o.w * 0.35, o.y + o.h * 0.3, 3], [o.x + o.w * 0.7, o.y + o.h * 0.3, 0],
      ];
      SRC.forEach(([x, y1, kind], i) => {
        const per = 3.2, ph = ((t / per + i * 0.21) % 1 + 1) % 1, y0 = A.gy + 6, y = y0 + (y1 - y0) * ease(ph / 0.8);
        const op = cl(ph / 0.08) * (1 - cl((ph - 0.8) / 0.2)), dk = Math.round(cl(ph / 0.8) * 80);
        rows.push(`<g transform="translate(${f1(x + 4 * Math.sin(t + i))} ${f1(y)}) rotate(${f1(i * 50 + ph * 90)})" style="opacity:${f1(op)}">${remain(kind, dk, p ? 0.85 : 1)}</g>`);
      });
      live.attrs(live.shape('cs:rem', 'g', { html: `<g data-narr="remains">${rows.join('')}</g>` }), {});
      // the slow clock: hands sweep round many times while the tag says how long
      const r = p ? 15 : 18, cy = p ? 30 : 36, cx = W - 6 - (17 * z * 0.6 + 22) - r - 10;
      const a1 = t * 2.4, a2 = t * 0.4;
      const hand = (a, L, w) => `<path d="M${f1(cx)} ${f1(cy)}L${f1(cx + Math.sin(a) * L)} ${f1(cy - Math.cos(a) * L)}" style="stroke:var(--sim-label);stroke-width:${w};stroke-linecap:round"/>`;
      const clock = `<circle cx="${f1(cx)}" cy="${f1(cy + 2)}" r="${r + 3}" style="fill:var(--sim-strata-6);opacity:0.35"/>`
        + `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${r + 2}" style="fill:var(--sim-bg-surface);stroke:var(--sim-accent);stroke-width:3"/>`
        + hand(a2, r * 0.55, 3.2) + hand(a1, r * 0.85, 2.2) + `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="2.5" style="fill:var(--sim-label)"/>`;
      live.attrs(live.shape('cs:clk', 'g', { html: `<g data-narr="clock">${clock}${tag(cx + r + 8, cy, 'millions of years', { size: z, align: 'left' })}</g>` }), {});
    }
    if (step === 1) {
      burners(live, A);
      smoke(live, 'sm', A.chimney.x, A.chimney.y, { strength: 0.6, h: p ? 22 : 20 });
      // fuel CO2 rises from the chimney into the air left of the tag, then joins the fast cycle at the tree
      // fuel CO2 lifts off the chimney into the air and runs on into the crown: it joins the fast cycle at the tree
      const c = A.crown, burn = p ? [[A.chimney.x, A.chimney.y - 6], [W * 0.58, c.y - 14], [c.x + c.r * 0.85, c.y - c.r * 0.2]]
        : [[A.chimney.x, A.chimney.y - 6], [W * 0.6, A.air.y + 10], [c.x + c.r * 0.8, c.y - c.r * 0.6]];
      tokenRun(live, 'burn', burn, 'CO2', p ? 1 : 2, { narr: 'combustion', W, focus: true, period: 5 });
      // oil drops rise up the well pipe
      const q = this._pipe;
      if (q) {
        let d = '';
        const L1 = q[1][1] - q[0][1], L2 = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
        for (let j = 0; j < 4; j++) {
          const ph = ((t / 2.2 + j / 4) % 1 + 1) % 1, s0 = (1 - ph) * (L1 + L2), u = s0 <= L1 ? null : (s0 - L1) / L2;
          const x = u == null ? q[0][0] : q[1][0] + (q[2][0] - q[1][0]) * u, y = u == null ? q[0][1] + s0 : q[1][1] + (q[2][1] - q[1][1]) * u;
          d += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3" ry="4.2" style="fill:color-mix(in oklab, var(--sim-strata-6) 55%, var(--sim-gold));opacity:${f1(cl(ph / 0.1) * cl((1 - ph) / 0.1))}"/>`;
        }
        live.attrs(live.shape('cs:oil', 'g', { html: `<g data-narr="pipe">${d}</g>` }), {});
      }
    }
    if (step === 2) {
      const sea = A.sea;
      tokenRun(live, 'abs', R.absorb, 'CO2', 2, { narr: 'absorption', W, focus: true, period: 5 });
      tokenRun(live, 'rel', R.release, 'CO2', 1, { narr: 'release', W, focus: false, alpha: 0.5, period: 7 });
      // dead plankton and shells sink slowly to the floor (loops)
      let d = '';
      for (let j = 0; j < 6; j++) {
        const per = 4.5, ph = ((t / per + j / 6) % 1 + 1) % 1, x = sea.x + sea.w * (0.14 + 0.13 * j) + 6 * Math.sin(t * 1.3 + j * 2);
        const y0 = sea.y + sea.h * 0.42, y = y0 + (A.floor - 10 - y0) * ph;
        d += `<g transform="translate(${f1(x)} ${f1(y)})" style="opacity:${f1(cl(ph / 0.1) * (1 - cl((ph - 0.9) / 0.1)))}">${plankton(0, 0, { kind: j % 2 ? 'shell' : 'diatom', r: p ? 10 : 11, angle: j * 60 + t * 20 })}</g>`;
      }
      live.attrs(live.shape('cs:sink', 'g', { html: `<g data-narr="shells">${d}</g>` }), {});
    }
  }
}

/** A tag with a short leader from (x0, y0) on the thing to the tag's near edge at (x1, y1). */
function lead(x0, y0, x1, y1, text, size, side, narr, W) {
  const w = text.length * size * 0.6 + 22;
  let tx = x1, al = 'right', ex = x1;
  if (side === 'right-edge') { tx = Math.min(W - 6, x1 + w); al = 'right'; ex = tx - w; }
  return `<g data-narr="${narr}"><path d="M${f1(x0)} ${f1(y0)}L${f1(ex)} ${f1(y1)}" style="fill:none;stroke:var(--sim-label);stroke-width:2.4;stroke-linecap:round"/>`
    + `<circle cx="${f1(x0)}" cy="${f1(y0)}" r="3.5" style="fill:var(--sim-label)"/>`
    + tag(tx, y1, text, { size, align: al }) + '</g>';
}

/** One buried remain (s 1 about 22 px): 0 leaf, 1 twig, 2 bone, 3 shell; dk 0..80 darkens it towards coal. */
function remain(kind, dk, s) {
  const base = ['var(--sim-elev-low)', 'var(--sim-strata-3)', 'var(--sim-strata-1)', 'var(--sim-strata-1)'][kind];
  const col = `color-mix(in oklab, var(--sim-strata-6) ${dk}%, ${base})`, rim = `color-mix(in oklab, var(--sim-strata-6) ${Math.min(100, dk + 30)}%, ${base})`;
  const st = `style="fill:${col};stroke:${rim};stroke-width:1.6"`;
  const k = (v) => f1(v * s);
  if (kind === 0) return `<path d="M${k(-11)} 0Q0 ${k(-9)} ${k(11)} 0Q0 ${k(9)} ${k(-11)} 0Z" ${st}/><path d="M${k(-10)} 0H${k(9)}" style="stroke:${rim};stroke-width:1.2"/>`;
  if (kind === 1) return `<path d="M${k(-12)} ${k(2)}L${k(12)} ${k(-2)}M${k(2)} 0L${k(8)} ${k(-7)}" style="fill:none;stroke:${col};stroke-width:${k(4)};stroke-linecap:round"/>`;
  if (kind === 2) return `<path d="M${k(-9)} 0H${k(9)}" style="stroke:${col};stroke-width:${k(4)};stroke-linecap:round"/><circle cx="${k(-10)}" cy="${k(-2)}" r="${k(3)}" ${st}/><circle cx="${k(-10)}" cy="${k(2)}" r="${k(3)}" ${st}/><circle cx="${k(10)}" cy="${k(-2)}" r="${k(3)}" ${st}/><circle cx="${k(10)}" cy="${k(2)}" r="${k(3)}" ${st}/>`;
  return `<path d="M0 ${k(8)}L${k(-10)} ${k(-4)}Q0 ${k(-12)} ${k(10)} ${k(-4)}Z" ${st}/><path d="M0 ${k(8)}L${k(-4)} ${k(-8)}M0 ${k(8)}L${k(4)} ${k(-8)}" style="stroke:${rim};stroke-width:1.1"/>`;
}
