// EutrophicationScene - blk-l10-s05 (4 beats) and the detour blk-l10-d01 (2 beats). A wheat field on a slope at the
// left runs down to a lake cut in section (Fig 13.17 as a section), with an oxygen gauge beside the lake.
// Beat 0: rain on the field, run off carries nitrate pills down into the lake.
// Beat 1: the algal bloom grows across the surface, sunlight stops on it, the water plants below turn brown;
//         a few O2 pills sit just under the green layer only.
// Beat 2: dead algae sink, decomposers at the floor, O2 pills fade one by one, the gauge falls.
// Beat 3: the fish lie pale near the floor, too little oxygen; the nitrate came from the farm.
// Detour (2 beats, steps 4-5): two oxygen bars over the lake count both sides. Step 4 'Count both sides': the algae
// bar runs in short (near the top, for a short time) while the shaded plants' bar runs out to nothing. Step 5 'The
// decomposers use more': the algae dead and sinking, the decomposers' 'use' bar grows longer than the algae bar and
// the gauge falls. The gauge is a made-up scale (no numbers); the bars carry no numbers either.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, cloud, tag, pill, o2Gauge, rainFall, runOff, tokenRun, sunBand, sinkFall, bacteriaSwarm, easeOut, clamp01 } from '../shared/EmlFlow.js';

const m = (i) => [{ idx: i, dwellMs: null }];
const MAP = [m(0), m(1), m(2), m(3)];
const DETOUR = [m(4), m(5)];
const FIELD = ['field', 'wheat', 'sack'];
// D29n: what each beat does NOT name goes grey and faint (the fish never: an animal is never dimmed grey)
const DIM = [
  ['oxygen'],
  [...FIELD],
  [...FIELD, 'plants'],
  ['plants'],
  [...FIELD],
  [...FIELD, 'plants'],
];
function dimCss(ids) {
  return `<style>${ids.map((i) => `svg [data-narr="${i}"]`).join(', ')} { filter: grayscale(0.8) contrast(0.65) brightness(1.06); opacity: 0.5; }</style>`;
}
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;

export class EutrophicationScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 4: MAP, 2: DETOUR };
  static WIDTH = 580;
  static HEIGHT = 404;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 424;
  static CONTROLS = [];
  static ARIA_LABEL = 'A wheat field on a slope beside a lake cut in section, with an oxygen gauge. Rain washes nitrate from the field into the lake, a green algal bloom spreads over the surface and shades the water plants, dead algae sink and decomposers use up the oxygen, and the fish die.';
  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 400 : 380; }
  enter() { this.play(RUN); }
  busy() { return false; }

  /** All positions for landscape (580 x 380) and portrait (about 350 x 400). */
  _lay(st) {
    const p = st.portrait, W = st.W;
    // st.W follows the host (about 544-590 wide, 340-380 in portrait): the lake and the gauge are laid from the right edge
    const L = p ? { x: 112, y: 148, w: W - 116, h: 252 } : { x: 184, y: 130, w: W - 184 - 96, h: 250 };
    const bankY = L.y + L.h * 0.15, top = p ? 108 : 100, h = (p ? 400 : 380) - top + 4;
    const slope = (bankY - top + 2) / (0.3 * h);
    return {
      p, W, L, top, h, slope,
      // the Sun over the right half of the lake: its band falls on the green layer, clear of the bloom tag (left half)
      sun: p ? { x: L.x + L.w * 0.89 - 34, y: 36, r: 20 } : { x: L.x + L.w * 0.89 - 44, y: 40, r: 24 },
      cloud: p ? { x: 74, y: 64, s: 0.66 } : { x: 156, y: 68, s: 0.84 },
      gauge: p ? { x: 44, y: 262, h: 80 } : { x: W - 50, y: 200, h: 118 },
      sackX: p ? 24 : 34,
      wheat: p ? [58, 80, 102] : [80, 106, 132, 158],
      size: p ? 20 : 22,
    };
  }

  _step() { return this.stepIndex; }

  paint(st) {
    const W = st.W, H = st.H, A = this._lay(st), step = this._step(), p = A.p;
    const S = Cast.section({ x: -10, y: A.top, w: A.L.x + 40, h: A.h, id: 'euf', sea: false, mountain: 0, lake: false, trees: 1, slope: A.slope, groundwater: 0.35, seed: 3 });
    this.S = S; this.A = A;
    // the lake box is painted on the live layer (the bloom grows, the fish swim); anchors here for tags
    const K = Cast.lakeSection(A.L.x, A.L.y, A.L.w, A.L.h, { id: 'eul0' });
    this.K = K;
    let svg = `<defs><clipPath id="euClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#euClip)">`
      + sky({ W, horizon: H, sun: step >= 4 ? null : A.sun, id: 'eus' });
    if (step === 0) svg += cloud(A.cloud.x, A.cloud.y, A.cloud.s, { narr: 'cloud' });
    svg += `<g data-narr="field">${S.svg}</g>`;
    let wh = '';
    for (const x of A.wheat) wh += Cast.wheat(x, S.groundAt(x) + 2, p ? 58 : 68, { ripe: 0.6 });
    svg += `<g data-narr="wheat">${wh}</g>`;
    svg += `<g data-narr="sack">${Cast.sack(A.sackX, S.groundAt(A.sackX) + 3, p ? 0.7 : 0.86)}</g>`;
    svg += dimCss(DIM[step]) + '</g>';
    return { svg };
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const live = this.live, A = this.A, S = this.S, K0 = this.K;
    if (!st || !live || !A || !S) return;
    const step = this._step(), p = A.p, tt = live.skipping ? 99 : live.t, sz = A.size;
    const ramp = (a, d) => easeOut((tt - a) / d);
    // lake state per beat (from the beat and the clock only)
    const bloom = step === 0 ? 0 : step === 1 ? ramp(0.3, 3) : 1;
    const plants = step === 0 ? 1 : step === 1 ? 1 - 0.85 * ramp(1.2, 2.6) : step === 4 ? 1 - 0.86 * ramp(0.8, 2.2) : 0.12;
    const dead = step === 2 || step === 5 ? 0.85 * ramp(0.8, 5) : step === 3 ? 1 : 0;
    const fishDead = step === 3 ? ramp(0.4, 2.2) : 0;
    const level = step === 0 ? 0.82 : step === 1 ? 0.82 - 0.1 * ramp(1.2, 2.6) : step === 2 ? 0.72 - 0.6 * ramp(0.8, 4.4)
      : step === 4 ? 0.76 : step === 5 ? 0.76 - 0.6 * ramp(1.2, 4) : 0.08;
    // the lake: rebuilt only when its look changes (fish swim at 12 frames a second)
    const tq = Math.round(Math.min(tt, RUN) * 12) / 12, q = (v) => Math.round(v * 50) / 50;
    const key = `${step}|${q(bloom)}|${q(plants)}|${q(dead)}|${q(fishDead)}|${tq}|${p}`;
    const lk = live.shape('eu:lake', 'g');
    if (this._lkKey !== key || !lk.firstChild) {
      this._lkKey = key;
      const K = Cast.lakeSection(A.L.x, A.L.y, A.L.w, A.L.h, { id: 'eul', bloom: q(bloom), plants: q(plants), dead: q(dead), fishDead: q(fishDead), t: tq });
      live.attrs(live.shape('eu:lake', 'g', { html: K.svg }), {});
    } else live.shape('eu:lake', 'g');
    const sf = K0.surface, fl = K0.floor, x0 = sf.x0, x1 = sf.x1, sy = sf.y;
    // gauge (falls smoothly in beat 2)
    if (step > 0) live.attrs(live.shape('eu:gauge', 'g', { html: o2Gauge(A.gauge.x, A.gauge.y, A.gauge.h, { level: Math.round(level * 100) / 100, label: false }) }), {});
    // O2 pills in the water: by the plants (b0), just under the green layer (b1), fading one by one (b2)
    const o2 = live.shape('eu:o2', 'g');
    o2.setAttribute('data-narr', 'o2');
    const mid = p ? [[0.22, 0.5], [0.5, 0.62], [0.76, 0.46]] : [[0.2, 0.52], [0.42, 0.64], [0.62, 0.48], [0.84, 0.6]];
    const top = p ? [[0.12, 0.13], [0.42, 0.15]] : [[0.07, 0.13], [0.31, 0.13]];
    const wy = (v) => sy + (fl - sy) * v, wx = (u) => x0 + (x1 - x0) * u;
    let ph = '';
    if (step === 0) mid.forEach(([u, v]) => { ph += pill('O2', wx(u), wy(v), { size: 26 }); });
    if (step === 1) {
      const fade = 1 - ramp(1.2, 2.2), rise = ramp(2.4, 1);
      // only the pills left of the shade tag (right half) fade here, so no pill ever sits under a tag
      mid.filter(([u]) => u < 0.3).forEach(([u, v]) => { if (fade > 0.02) ph += pill('O2', wx(u), wy(v) + 10, { size: 26, alpha: fade.toFixed(2) }); });
      top.forEach(([u, v]) => { if (rise > 0.02) ph += pill('O2', wx(u), wy(v) + 22, { size: 26, alpha: rise.toFixed(2) }); });
    }
    // beat 2: three pills low in the water (under the decomposers tag, above the bacteria) fade one by one
    // step 4: two O2 pills appear just under the green layer, near the top only
    if (step === 4) [[0.14, 0.13], [0.5, 0.13]].forEach(([u, v], i) => { const a = ramp(0.6 + i * 0.4, 0.8); if (a > 0.02) ph += pill('O2', wx(u), wy(v) + 22 - 10 * a, { size: 26, alpha: a.toFixed(2) }); });
    if (step === 2 || step === 5) [[0.22, 0.66], [0.5, 0.66], [0.78, 0.66]].forEach(([u, v], i) => { const a = 1 - clamp01((tt - 1 - i * 0.9) / 0.6); if (a > 0.02) ph += pill('O2', wx(u), wy(v), { size: 26, alpha: a.toFixed(2) }); });
    live.attrs(live.shape('eu:o2p', 'g', { parent: o2, html: ph }), {});
    // flows
    const W = st.W, gA = (x) => S.groundAt(x);
    const surf = [8, 0.25, 0.5, 0.75].map((u) => (u > 1 ? u : u * (A.L.x + 8)));
    const slopePts = [...surf.map((x) => [x + 14, gA(x + 14) - 3]), [K0.bankL.x + 6, K0.bankL.y - 1], [x0 + 6, sy + 6]];
    if (step === 0) {
      const cb = { x: A.cloud.x - 50 * A.cloud.s, y: A.cloud.y - 4, w: 100 * A.cloud.s, h: gA(A.cloud.x) - A.cloud.y - 6 };
      rainFall(live, 'eu:rain', cb, { n: p ? 9 : 12, narr: 'rain' });
      runOff(live, 'eu:ro', slopePts.slice(0, 5), { strength: 0.7, narr: 'runoff' });
    }
    const nPts = [[A.sackX + 34, gA(A.sackX + 34) - 22], [A.L.x * 0.5, gA(A.L.x * 0.5) - 22], [K0.bankL.x, K0.bankL.y - 18], [x0 + 26, sy - 4], [x0 + (p ? 52 : 64), wy(0.34)]];
    if (step === 0) tokenRun(live, 'eu:no3', nPts, 'NO3-', p ? 2 : 3, { period: 5, focus: true, narr: 'nitrate', W });
    if (step === 3) tokenRun(live, 'eu:no3', nPts.slice(0, 4), 'NO3-', p ? 2 : 3, { period: 6, alpha: 0.55, narr: 'nitrate', W });
    if (step === 1) {
      const tx = x1 - (p ? 46 : 70);
      sunBand(live, 'eu:sun', [A.sun.x - 6, A.sun.y + A.sun.r], [tx, sy - 10], { n: p ? 4 : 5, w: p ? 60 : 84, glow: false, delay: 0.4 });
    }
    if (step === 4 || step === 5) this._bars(live, A, step, ramp);
    if (step === 2 || step === 5) {
      // the specks sink in the left part of the water; the decomposers tag sits clear of them at the right
      sinkFall(live, 'eu:sink', { x: x0 + 16, y: sy + 16, w: (x1 - x0) * 0.5, h: fl - sy - 22 }, { n: p ? 6 : 8, layer: 0, narr: 'sinking' });
      bacteriaSwarm(live, 'eu:bac', { x: wx(0.24), y: fl - (p ? 36 : 40), w: (x1 - x0) * 0.52, h: p ? 28 : 32 }, { n: 4, len: p ? 30 : 32, kinds: ['rod', 'oval', 'rod', 'curved', 'oval'], narr: 'bacteria' });
    }
    // tags last (a key per beat keeps them above every flow of that beat)
    let tg = '';
    const g = A.gauge, gb = g.y + g.h;
    if (step > 0) {
      tg += tag(g.x, g.y - (p ? 34 : 40), ['made-up', 'scale'], { size: p ? 18 : 20, narr: 'oxygen' });
      tg += tag(g.x, gb + 40, 'Oxygen', { size: sz, tone: 'var(--sim-oxygen)', narr: 'oxygen' });
    }
    if (step === 0) {
      tg += tag(4, p ? 22 : 24, 'fertiliser', { size: sz, align: 'left', narr: 'sack' });
      tg += tag(wx(p ? 0.76 : 0.78), wy(0.2), 'nitrate', { size: sz, narr: 'nitrate' });
    } else if (step === 1) {
      tg += tag(x0 + (p ? 50 : 58), sy - (p ? 42 : 48), ['algal', 'bloom'], { size: sz, narr: 'bloom' });
      tg += tag(wx(p ? 0.74 : 0.72), wy(0.44), ['plants', 'in shade'], { size: p ? 18 : 20, narr: 'shade' });
    } else if (step === 2) {
      tg += tag(x1 - 6, wy(0.36), ['decomposers', 'use oxygen'], { size: p ? 18 : 20, align: 'right', narr: 'decomposers' });
    } else if (step === 4) {
      tg += tag(x1 - 6, wy(0.52), ['shaded plants', 'stop'], { size: p ? 18 : 20, align: 'right', narr: 'shade' });
    } else if (step === 5) {
      tg += tag(x1 - 6, wy(0.36), 'decomposers', { size: p ? 18 : 20, align: 'right', narr: 'decomposers' });
    } else {
      tg += tag(wx(0.5), wy(p ? 0.32 : 0.3), 'too little oxygen', { size: sz, narr: 'fish' });
      tg += tag(p ? 6 : 10, A.top - (p ? 60 : 58), ['extra nitrogen', 'from the farm'], { size: p ? 18 : 20, align: 'left', narr: 'nitrate' });
    }
    const tgEl = live.shape(`eu:tags${step}`, 'g', { html: tg });
    tgEl.setAttribute('data-narr', 'tags');
  }

  /** Detour: two oxygen bars on a rimmed plate in the sky over the lake (two words each, no numbers).
   *  Step 4: 'algae make' runs in short, 'plants make' runs out to nothing. Step 5: 'algae make' stays short,
   *  'decomposers use' grows past it. */
  _bars(live, A, step, ramp) {
    const p = A.p, L = A.L, x = L.x + 4, w = L.w - 8, y = p ? 8 : 10, fs = p ? 18 : 20, rowH = p ? 54 : 58, bh = p ? 18 : 20;
    const bx = x + 14, bw = w - 28;
    const rows = step === 4
      ? [['algae make', 'var(--sim-oxygen)', 0.3 * ramp(0.6, 1.2)], ['plants make', 'var(--sim-oxygen)', 0.62 * (1 - ramp(0.8, 2.2))]]
      : [['algae make', 'var(--sim-oxygen)', 0.3], ['decomposers use', COL.heat, 0.92 * ramp(1.2, 4)]];
    const h = 2 * rowH + 8;
    let s = `<g data-narr="oxygen-count"><rect x="${x}" y="${y + 4}" width="${w}" height="${h}" rx="14" style="fill:${shade('var(--sim-bg-surface)', 70)}"/>`
      + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" style="fill:var(--sim-bg-surface);stroke:${COL.ink};stroke-width:2.5;opacity:0.95"/>`;
    rows.forEach(([label, col, k], i) => {
      const ty = y + 8 + i * rowH + fs * 0.9, by = ty + 8, len = Math.max(0, bw * k);
      s += `<text x="${bx}" y="${ty.toFixed(1)}" style="font:600 ${fs}px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${label}</text>`;
      s += `<rect x="${bx}" y="${by.toFixed(1)}" width="${bw}" height="${bh}" rx="${bh / 2}" style="fill:color-mix(in oklab, var(--sim-bg-surface) 70%, ${COL.ink} 8%);stroke:${COL.ink};stroke-width:1.6;opacity:0.6"/>`;
      if (len > 2) {
        s += `<rect x="${bx}" y="${by.toFixed(1)}" width="${Math.max(bh, len).toFixed(1)}" height="${bh}" rx="${bh / 2}" style="fill:${col};stroke:${shade(col, 58)};stroke-width:2.2"/>`
          + `<rect x="${bx + 6}" y="${(by + 3).toFixed(1)}" width="${Math.max(4, Math.max(bh, len) - 12).toFixed(1)}" height="3" rx="1.5" style="fill:${glossOf(col, 45)};opacity:0.8"/>`;
      }
    });
    live.attrs(live.shape('eu:bars', 'g', { html: s + '</g>' }), {});
    if (!live.skipping && live.t < RUN) live.more();
  }
}
