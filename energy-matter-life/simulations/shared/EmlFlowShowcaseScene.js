// EmlFlowShowcaseScene - the sample sheet of EmlFlow.js for the lead's approval (not on a lesson slide).
// b0 sky, clouds, Sun and a band of sunlight splitting into reflected and absorbed; b1 heat given out, a
// circulation cell and an air parcel; b2 the globe (night side, tilt, latitudes) and India with its credit;
// b3 water going round beside energy flowing through; b4 pills, bacteria, plankton, High / Low, currents, gyre;
// b5 wave 1: Sun (day disc), stream in its groove (one part-filled), wavelength strip, north-west India with the Thar;
// wave 2: b6 layer column with ozone and UV stopped there; b7 a parcel rising, warm air growing, infrared relayed by CO2;
// b8 orbit (Earth behind and in front of the Sun), sound rings, breath puffs, sunBand glow by absorbed share, sideways heat.
// wave 4: b13 plankton school + kinds; b14 tokenRun arcs (carbon); b15 tokenChain (nitrogen); b16 seep + runOff, slow rain
// and sudden burst; b17 fire, smoke, CO2 given off; b18 lightning, condensation, evaporation; b19 bacteria kinds + swarm.
// wave 4 fix (FC): b20 pill row at size 26 (bigger subscripts), green cells (soft nucleus), three-line tag, tokenChain with
// endFormula (NO3- turns to N2 where it leaves the soil) and focus on two segments.
// wave 5 (L10): b21 pill row with O3, ozoneBand over a city, uvRays stopped there (no layerColumn); b22 smogHaze over a
// street; b23 globe from below the south pole with the ozone shell and its hole closing, a tilted globe with the hole at
// the limb; b24 acidStrip (marker sliding) and o2Gauge (level falling); b25 fizz in a cold and a warm bottle, sinkFall;
// b26 oxygen cycle arcs: O2 and CO2 tokenRun pairs on parallel lanes (o.offset).
import { SvgScene, fill, stroke, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from './EmlCast.js';
import {
  COL, RUN, sky, cloud, tag, globe, loadGlobe, loadIndia, indiaInset, pill, pillW, bacterium, plankton, pressureTag, parcel,
  sunBand, heatOut, loopCell, current, gyre, tokenLoop, energyStream, rainFall, riseUp, stream, wave,
  sun, layerColumn, uvRays, parcelRise, irRelay, warmFront, soundRings, puffs, orbit,
  beltTags, globeCells, breeze, stillArrow, worldMap, basinGyre, acc, driftPath,
  school, tokenRun, tokenChain, seep, runOff, smoke, flame, co2Out, lightning, condense, bacteriaSwarm,
  easeOut, ozoneShell, ozoneBand, smogHaze, acidStrip, o2Gauge, fizz, sinkFall,
} from './EmlFlow.js';

const r1 = (v) => Math.round(v * 10) / 10;
const EARTH = 'color-mix(in oklab, var(--sim-elev-mid) 58%, var(--sim-strata-2))';

/** Cast land clipped to a box (the plain's fields run wider than the box in perspective). */
const clipTo = (id, x, y, w, h, svg) => `<defs><clipPath id="${id}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/></clipPath></defs><g clip-path="url(#${id})">${svg}</g>`;
/** The ground: EmlCast farmland (plain) whose horizon sits 24 px above hy, so rays land on the near fields. */
function ground(W, H, hy) {
  const h = (H - hy + 24) / 0.84;
  return clipTo('gpc', 0, 0, W, H, Cast.landscape({ kind: 'plain', x: -10, y: H - h, w: W + 20, h, id: 'gp' }).svg);
}
/** A stretch of sea from EmlCast (surface with swells, rimmed). */
const sea = (x, y, w, h, id = 'gs') => Cast.landscape({ kind: 'sea', x, y, w, h, id }).svg;

export class EmlFlowShowcaseScene extends SvgScene {
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }], [{ idx: 3 }], [{ idx: 4 }], [{ idx: 5 }], [{ idx: 6 }], [{ idx: 7 }], [{ idx: 8 }], [{ idx: 9 }], [{ idx: 10 }], [{ idx: 11 }], [{ idx: 12 }], [{ idx: 13 }], [{ idx: 14 }], [{ idx: 15 }], [{ idx: 16 }], [{ idx: 17 }], [{ idx: 18 }], [{ idx: 19 }], [{ idx: 20 }], [{ idx: 21 }], [{ idx: 22 }], [{ idx: 23 }], [{ idx: 24 }], [{ idx: 25 }], [{ idx: 26 }]];
  static ARIA_LABEL = 'Sample sheet of the sky, sunlight, heat, air, water and matter flows, the globe and the molecule pills used in this module.';
  static CONTROLS = [];

  css() { return Cast.CAST_CSS; }

  async setup() {
    this.geo = null; this.india = null;
    await super.setup();
    const [g, ind] = await Promise.all([loadGlobe(), loadIndia().catch(() => null)]);
    this.geo = g; this.india = ind;
    if (this.sv) this.repaint();
  }

  stageHeight(st) { return st.portrait ? 600 : 460; }

  enter() { this.play(RUN); }

  /** The motion here is ambient (it loops); it never holds the host. */
  busy() { return false; }

  lay(st) {
    const W = st.W, H = st.H, P = st.portrait;
    return { W, H, P, hy: H * (P ? 0.8 : 0.78), sunAt: [W * (P ? 0.13 : 0.13), H * (P ? 0.09 : 0.13)] };
  }

  paint(st) {
    const { W, H, P, hy, sunAt } = this.lay(st), s = this.stepIndex;
    let svg = '';
    if (s === 0) {
      svg += sky({ W, horizon: hy, sun: { x: sunAt[0], y: sunAt[1], r: P ? 32 : 38 } })
        + (P ? '' : cloud(W * 0.6, H * 0.2, 0.8)) + cloud(W * 0.86, H * 0.1, P ? 0.5 : 0.7, { kind: 'thin' })
        + cloud(W * 0.84, H * (P ? 0.7 : 0.5), P ? 0.5 : 0.7, { kind: 'tower', narr: 'monsoon-cloud' }) + ground(W, H, hy);
      const hit = W * (P ? 0.3 : 0.4);
      svg += tag(W * (P ? 0.5 : 0.11), H * (P ? 0.08 : 0.62), 'Sunlight', { size: P ? 20 : 24 }) + tag(W * (P ? 0.76 : 0.6), H * (P ? 0.27 : 0.42), 'Reflected', { tone: COL.rayRim, size: P ? 20 : 24 })
        + tag(hit, hy + (H - hy) * 0.5, 'Absorbed', { tone: COL.heat });
    } else if (s === 1) {
      svg += sky({ W, horizon: hy, sun: { x: W * 0.9, y: H * 0.1, r: 28 } }) + ground(W, H, hy);
      const tl = P ? W * 0.27 : W * 0.2, tr = P ? W * 0.72 : W * 0.66;
      svg += tag(tl, H * 0.1, 'Warm air rises', { tone: COL.warm, size: P ? 20 : 24 }) + tag(tr, H * (P ? 0.17 : 0.1), 'Cool air sinks', { tone: COL.cool, size: P ? 20 : 24 })
        + parcel(W * (P ? 0.14 : 0.13), H * 0.42, '30 &#176;C', { warm: 1, r: P ? 32 : 40 })
        + tag(W * (P ? 0.36 : 0.3), H * 0.42 + 36, 'made up', { size: 18 })
        + tag(W * (P ? 0.24 : 0.2), hy + (H - hy) * 0.5, 'Gives out heat', { tone: COL.heat, size: P ? 20 : 24 });
    } else if (s === 2) {
      const gb = P ? { cx: W / 2, cy: H * 0.27, r: W * 0.33 } : { cx: W * 0.3, cy: H * 0.52, r: H * 0.34 };
      const G = globe(this.geo, { ...gb, lon: 78, lat: 8, roll: 23.5, sun: [18, 23.5], lats: [0, 23.5, -23.5, 66.5, -66.5], axis: true, india: true });
      const box = P ? { x: W * 0.05, y: H * 0.6, w: W * 0.9, h: H * 0.38 } : { x: W * 0.57, y: H * 0.06, w: W * 0.41, h: H * 0.88 };
      svg += `<circle cx="${gb.cx}" cy="${gb.cy}" r="${gb.r * 1.25}" ${fill('var(--sim-set-sky-low)', 'opacity:0.35')}/>` + G.svg
        + tag(gb.cx + gb.r * 0.62, gb.cy - gb.r * 1.08, 'Tilt 23.5&#176;', { size: P ? 20 : 22 })
        + indiaInset(this.india, box);
    } else if (s === 3) {
      svg += sky({ W, horizon: hy, sun: P ? { x: W * 0.84, y: H * 0.07, r: 24 } : { x: W * 0.87, y: H * 0.1, r: 30 }, stars: true })
        + ground(W, H, hy) + sea(W * 0.02, hy - 6, W * (P ? 0.5 : 0.36), H - hy - 10)
        + cloud(W * (P ? 0.48 : 0.3), H * (P ? 0.11 : 0.14), P ? 0.5 : 0.6)
        + tag(W * (P ? 0.32 : 0.28), H * (P ? 0.48 : 0.5), 'Goes round', { tone: COL.water, size: P ? 20 : 24 })
        + tag(W * (P ? 0.68 : 0.74), hy + (H - hy) * 0.55, 'Flows through', { tone: COL.heat, size: P ? 20 : 24 });
    } else if (s === 6) {
      this.C6 = layerColumn(this.b6(W, H, P));
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>` + this.C6.svg;
    } else if (s === 7) {
      svg += sky({ W, horizon: hy, id: 'e7' }) + ground(W, H, hy);
      svg += Cast.road(W * 0.36, hy + 2, W * 0.27, H - hy - 4, { id: 'rd7' })
        + tag(W * 0.45, H * 0.08, 'Warm air grows', { size: P ? 18 : 22, tone: COL.warm }) + tag(W * 0.8, H * 0.08, 'Infrared', { size: P ? 18 : 22, tone: COL.heat });
    } else if (s === 8) {
      const O = this.o8(W, H, P), e1 = O.at(250), e2 = O.at(70);
      svg += sky({ W, horizon: H, id: 'e8' }) + O.svgBack + this.earth(e1, P) + sun(O.cx, O.cy, P ? 24 : 30, { id: 'e8', W }) + O.svgFront + this.earth(e2, P);
      svg += tag(e2.x + (P ? 0 : 60), e2.y + (P ? 44 : 34), 'Earth', { size: P ? 18 : 22 });
      const gy = H * 0.86;
      svg += clipTo('g8c', W * 0.52, gy - 20, W * 0.48, H - gy + 20, Cast.landscape({ kind: 'plain', x: W * 0.5, y: gy - 24, w: W * 0.52, h: H - gy + 30, id: 'g8p', cols: 3 }).svg);
      svg += `<rect x="${r1(W * 0.84)}" y="${r1(H * 0.5)}" width="${r1(W * 0.12)}" height="${r1(gy - H * 0.5)}" rx="8" ${fill(shade(EARTH, 86), `stroke:${shade(EARTH, 60)};stroke-width:3`)}/>`;
      svg += tag(W * 0.6, H * 0.06, 'Sound', { size: P ? 18 : 22 }) + tag(W * 0.6, H * 0.3, 'Breath', { size: P ? 18 : 22 });
    } else if (s === 5) {
      const b = this.b5(W, H, P), L = Cast.landscape({ kind: 'valley', x: b.v.x - (P ? b.v.w * 0.3 : 0), y: b.v.y + b.v.h * 0.16, w: b.v.w * (P ? 1.6 : 1), h: b.v.h * 0.84, id: 'v5', snow: 0.7, lake: 0.8 });
      this.L5 = L;
      svg += clipTo('v5c', b.v.x, b.v.y, b.v.w, b.v.h, sky({ W, horizon: b.v.y + b.v.h, id: 'e5', sun: { x: b.v.x + 46, y: b.v.y + 42, r: 30 } }) + Cast.grooveGullies(L, { portrait: P }))
        + `<rect x="${b.v.x}" y="${b.v.y}" width="${b.v.w}" height="${b.v.h}" rx="14" ${fill('none', 'stroke:var(--sim-stroke);stroke-width:2.5')}/>`;
      svg += `<rect x="${r1(b.w.x)}" y="${r1(b.w.y)}" width="${r1(b.w.w)}" height="${r1(b.w.h)}" rx="14" ${fill('var(--sim-bg-surface)', 'stroke:var(--sim-stroke);stroke-width:2.5')}/>`
        + (P ? tag(b.w.x + b.w.w / 2, b.w.y - 18, 'Long', { size: 20 }) + tag(b.w.x + b.w.w / 2, b.w.y + b.w.h + 18, 'Short', { size: 20 })
          : tag(b.w.x + 40, b.w.y + b.w.h + 20, 'Short', { size: 22 }) + tag(b.w.x + b.w.w - 40, b.w.y + b.w.h + 20, 'Long', { size: 22 }));
      svg += indiaInset(this.india, b.m, { extent: 'northWest', regions: [{ name: 'thar', narr: 'thar' }] })
        + tag(b.m.x + b.m.w * 0.36, b.m.y + 22, 'Thar', { size: 22, tone: 'var(--sim-strata-3)' });
    } else if (s >= 21) {
      svg += this.paintW5(W, H, P, s);
    } else if (s >= 13) {
      svg += this.paintW4(W, H, P, s);
    } else if (s >= 9) {
      svg += this.paintW3(W, H, P, s);
    } else {
      svg += sea(0, H * 0.5, W, H * 0.5, 'g4s');
      let x = 14, y = H * (P ? 0.07 : 0.09);
      for (const f of ['CO2', 'O2', 'N2', 'NH3', 'NO3-', 'H2O', 'CH4']) {
        const w = pillW(f);
        if (x + w > W - 10) { x = 14; y += 50; }
        svg += pill(f, x + w / 2, y); x += w + 12;
      }
      const ly = H * (P ? 0.4 : 0.36);
      svg += clipTo('g4c', 0, ly - H * 0.05, W * 0.62, H * 0.17, Cast.landscape({ kind: 'plain', x: 0, y: ly - H * 0.05, w: W * 0.62, h: H * 0.17, id: 'g4p', cols: 4 }).svg)
        + pressureTag(W * 0.13, ly + 6, 'High') + pressureTag(W * 0.4, ly + 6, 'Low');
      svg += `<rect x="${r1(W * 0.64)}" y="${r1(ly)}" width="${r1(W * 0.34)}" height="${r1(H * 0.12)}" rx="16" ${fill(shade(EARTH, 82), `stroke:${shade(EARTH, 62)};stroke-width:3`)}/>`;
      for (let i = 0; i < 4; i++) svg += bacterium(W * (P ? 0.72 : 0.7) + i * (P ? 22 : 34), ly + 20 + (i % 2) * 18, { kind: i % 2 ? 'oval' : 'rod', angle: -20 + i * 25, len: P ? 30 : 40 });
      for (let i = 0; i < 5; i++) svg += plankton(W * (0.62 + i * 0.07), H * (0.62 + (i % 2) * 0.08), { kind: i % 2 ? 'cell' : 'diatom', r: 10 });
    }
    return { svg };
  }

  /** Wave 4 boxes. b16: two hill panels (a slow rain, b sudden burst) with surface line, soil and ground water. */
  w4(W, H, P) {
    const pan = (x, y, w, h) => ({ x, y, w, h, top: [[x, y + h * 0.36], [x + w * 0.5, y + h * 0.5], [x + w, y + h * 0.6]], gw: y + h * 0.88 });
    return P ? { a: pan(8, 8, W - 16, H * 0.48 - 12), b: pan(8, H * 0.5 + 4, W - 16, H * 0.48 - 12) }
      : { a: pan(8, 8, W * 0.5 - 12, H - 16), b: pan(W * 0.5 + 4, 8, W * 0.5 - 12, H - 16) };
  }
  /** b20 layout: pill rows, green cells, three-line tag, a box loop whose last segment turns NO3- into N2 where it leaves the soil. */
  b20(W, H, P) {
    const rows = P ? [['CO2', 'O2', 'N2', 'NH3'], ['NH4+', 'NO2-', 'NO3-']] : [['CO2', 'O2', 'N2', 'NH3', 'NH4+', 'NO2-', 'NO3-']];
    const ly = P ? H * 0.3 : H * 0.22, x0 = W * (P ? 0.2 : 0.42), x1 = W * (P ? 0.62 : 0.66), y0 = ly + (P ? 70 : 60), y1 = H - 40, soilY = (y0 + y1) / 2 - 10, cx = (x0 + x1) / 2;
    const segs = [
      { points: [[cx, y0], [x1, y0], [x1, soilY + 30]], formula: 'N2', label: 'Fixation', labelAt: 0.4 },
      { points: [[x1, soilY + 30], [x1, y1]], formula: 'NH3' },
      { points: [[x1, y1], [x0, y1]], formula: 'NO2-' },
      { points: [[x0, y1], [x0, soilY], [x0, y0], [cx, y0]], formula: 'NO3-', endFormula: 'N2', changePoint: 1, label: P ? 'Denitri-\nfication' : 'Denitrification', labelAt: 0.3 },
    ];
    return { rows, pillY: P ? 30 : 34, soilY, segs, cell: P ? { x: W * 0.13, y: H * 0.2 } : { x: W * 0.1, y: H * 0.38 }, tag3: P ? { x: W * 0.64, y: H * 0.27 } : { x: W - 92, y: H * 0.62 } };
  }
  /** b15 nitrogen box loop (Fig 13.15 order): N2 -> fixation -> NH3 -> nitrification -> NO2- -> NO3- -> back to N2. */
  n15(W, H, P) {
    const x0 = W * (P ? 0.4 : 0.34), x1 = W * (P ? 0.6 : 0.7), y0 = H * (P ? 0.16 : 0.2), y1 = H * (P ? 0.84 : 0.84), cx = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    return [
      { points: [[cx, y0], [x1, y0], [x1, ym]], formula: 'N2', label: 'Fixation', labelAt: 0.8, narr: 'fixation' },
      { points: [[x1, ym], [x1, y1]], formula: 'NH3', label: 'Nitrification', narr: 'nitrification' },
      { points: [[x1, y1], [x0, y1]], formula: 'NO2-', label: P ? 'Nitrification' : 'Nitrification', narr: 'nitrification-2' },
      { points: [[x0, y1], [x0, y0], [cx, y0]], formula: 'NO3-', label: 'Denitrification', labelAt: 0.4, narr: 'denitrification' },
    ];
  }
  paintW4(W, H, P, s) {
    let svg = '';
    const ts = P ? 18 : 22, water = `color-mix(in oklab, ${COL.seaLit} 55%, ${COL.sea})`;
    if (s === 13) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill(water)}/><rect x="0" y="0" width="${W}" height="${r1(H * 0.06)}" ${fill(glossOf(COL.seaLit, 30), 'opacity:0.7')}/>`;
      const sb = P ? { x: 10, y: H * 0.08, w: W - 20, h: H * 0.5 } : { x: 14, y: H * 0.1, w: W * 0.56, h: H * 0.82 };
      svg += school(sb.x, sb.y, sb.w, sb.h, P ? 12 : 16, 3);
      const kinds = [['diatom', 'Diatom', 22], ['cell', 'Green cell', 20], ['shell', 'Shell', 18]];
      kinds.forEach(([k, name, r], i) => {
        const x = P ? W * (0.18 + i * 0.32) : W * 0.7, y = P ? H * 0.72 : H * (0.2 + i * 0.3);
        svg += plankton(x, y, { kind: k, r }) + (P ? tag(x, y + 52, name, { size: ts }) : tag(x + 40, y, name, { size: ts, align: 'left' }));
      });
    } else if (s === 14) {
      const hy = H * 0.74;
      svg += sky({ W, horizon: hy, id: 'e14' }) + ground(W, H, hy) + pill('CO2', W * 0.44, H * 0.09) + tag(W * 0.44 + 44, H * 0.09, 'in air', { size: ts, align: 'left' });
      svg += `<g data-narr="factory"><rect x="${r1(W * 0.84)}" y="${r1(hy - 60)}" width="${r1(W * 0.1)}" height="62" rx="6" ${fill(shade(EARTH, 86), `stroke:${shade(EARTH, 60)};stroke-width:3`)}/>`
        + `<rect x="${r1(W * 0.9)}" y="${r1(hy - 110)}" width="16" height="54" rx="3" ${fill(shade(EARTH, 76), `stroke:${shade(EARTH, 56)};stroke-width:3`)}/></g>`;
    } else if (s === 15) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>`;
    } else if (s === 20) {
      const B = this.b20(W, H, P);
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>`;
      svg += `<rect x="0" y="${r1(B.soilY)}" width="${W}" height="${r1(H - B.soilY)}" ${fill(`color-mix(in oklab, ${EARTH} 45%, var(--sim-bg-surface))`)}/>`;
      B.rows.forEach((row, ri) => {
        const ws = row.map((f) => pillW(f, 26)), tot = ws.reduce((a, b) => a + b, 0) + 10 * (row.length - 1);
        let x = (W - tot) / 2;
        row.forEach((f, i) => { svg += pill(f, x + ws[i] / 2, B.pillY + ri * 46, { size: 26 }); x += ws[i] + 10; });
      });
      svg += plankton(B.cell.x, B.cell.y, { kind: 'cell', r: 22 }) + plankton(B.cell.x + 20, B.cell.y + 56, { kind: 'cell', r: 14, angle: 30 });
      svg += tag(B.tag3.x, B.tag3.y, ['Bacteria in', 'the soil turn', 'nitrate to N2'], { size: P ? 18 : 20 });
    } else if (s === 16) {
      const B = this.w4(W, H, P);
      for (const [k, p] of [['a', B.a], ['b', B.b]]) {
        const top = p.top.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L'), soil = `M${top}L${p.x + p.w} ${p.y + p.h}L${p.x} ${p.y + p.h}Z`;
        svg += clipTo(`c16${k}`, p.x, p.y, p.w, p.h, `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" ${fill(COL.skyLow)}/>`
          + `<path d="${soil}" ${fill(shade(EARTH, 84), `stroke:${shade(EARTH, 58)};stroke-width:3`)}/>`
          + `<rect x="${p.x}" y="${r1(p.gw - 4)}" width="${p.w}" height="${r1(p.y + p.h - p.gw + 4)}" ${fill(`color-mix(in oklab, ${COL.water} 30%, ${shade(EARTH, 70)})`)}/>`
          + `<path d="M${top}" ${stroke('var(--sim-chloro)', 9, 'stroke-linecap:round;stroke-linejoin:round')}/><path d="M${top}" transform="translate(0 -3)" ${stroke(glossOf('var(--sim-chloro)', 30), 3, 'stroke-linecap:round')}/>`)
          + `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="14" ${fill('none', 'stroke:var(--sim-stroke);stroke-width:2.5')}/>`
          + cloud(p.x + p.w * 0.5, p.y + p.h * 0.17, (P ? 0.55 : 0.7) * (k === 'b' ? 1.25 : 1))
          + tag(p.x + p.w * 0.2, p.y + 26, k === 'a' ? 'Slow rain' : 'Sudden burst', { size: ts });
        svg += tag(p.x + p.w * 0.8, p.gw - 20, 'Ground water', { size: P ? 16 : 18 });
      }
    } else if (s === 17) {
      const hy = H * 0.76;
      svg += sky({ W, horizon: hy, id: 'e17' }) + ground(W, H, hy);
      svg += `<g data-narr="factory"><rect x="${r1(W * 0.62)}" y="${r1(hy - 90)}" width="${r1(W * 0.2)}" height="92" rx="6" ${fill(shade(EARTH, 86), `stroke:${shade(EARTH, 60)};stroke-width:3`)}/>`
        + `<rect x="${r1(W * 0.74)}" y="${r1(hy - 200)}" width="24" height="114" rx="4" ${fill(shade(EARTH, 76), `stroke:${shade(EARTH, 56)};stroke-width:3`)}/></g>`
        + tag(W * 0.3, hy + 40, 'Burning', { size: ts }) + tag(W * 0.6, hy + 40, 'Smoke', { size: ts });
    } else if (s === 18) {
      const hy = H * 0.78;
      svg += sky({ W, horizon: hy, id: 'e18' }) + sea(0, hy, W, H - hy, 'g18') + cloud(W * 0.24, H * 0.36, P ? 0.6 : 0.85, { kind: 'tower' })
        + tag(W * 0.24, H * 0.92, 'Lightning', { size: ts }) + tag(W * 0.7, H * 0.08, 'Condensation', { size: ts }) + tag(W * 0.86, hy - 20, 'Evaporation', { size: P ? 16 : 20 });
    } else if (s === 19) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>`;
      const soil = `color-mix(in oklab, ${EARTH} 70%, var(--sim-strata-2))`;
      const a = P ? { x: 10, y: 10, w: W - 20, h: H * 0.42 } : { x: 14, y: 20, w: W * 0.46, h: H - 40 };
      svg += `<rect x="${a.x}" y="${a.y}" width="${r1(a.w)}" height="${r1(a.h)}" rx="18" ${fill(glossOf(soil, 55), `stroke:${shade(soil, 60)};stroke-width:3`)}/>`;
      const kinds = [['rod', 'Rod'], ['oval', 'Oval'], ['curved', 'Curved rod'], ['chain', 'Chain']];
      kinds.forEach(([k, name], i) => {
        const x = a.x + a.w * (P ? (i % 2 ? 0.72 : 0.22) : 0.3), y = a.y + a.h * (P ? (i < 2 ? 0.3 : 0.75) : 0.15 + i * 0.23);
        svg += bacterium(x, y, { kind: k, len: P ? 48 : 64, angle: i === 2 ? 0 : -10, tail: k === 'rod', tone: undefined }) + tag(x + (P ? 0 : 62), y + (P ? 44 : 0), name, { size: P ? 16 : 20, align: P ? undefined : 'left' });
      });
      const c = P ? { cx: W / 2, cy: H * 0.74, r: H * 0.22 } : { cx: W * 0.74, cy: H * 0.52, r: H * 0.36 };
      svg += `<circle cx="${r1(c.cx)}" cy="${r1(c.cy + 4)}" r="${r1(c.r)}" ${fill(shade(soil, 60))}/><circle cx="${r1(c.cx)}" cy="${r1(c.cy)}" r="${r1(c.r)}" ${fill(`color-mix(in oklab, ${soil} 45%, var(--sim-bg-surface))`, `stroke:${shade(soil, 55)};stroke-width:4`)}/>`
        + tag(c.cx, c.cy - c.r - (P ? -6 : 0), 'Inside a root nodule', { size: P ? 16 : 20 });
      this.c19 = c;
    }
    return svg;
  }
  animateW4(L, W, H, P, s) {
    const ts = P ? 18 : 22;
    if (s === 14) {
      const hy = H * 0.74;
      tokenRun(L, 'ps', [[W * 0.42, H * 0.16], [W * 0.26, H * 0.3], [W * 0.2, hy - 50]], 'CO2', 3, { label: { at: 0.3, text: 'Photosynthesis', out: -40, size: ts }, focus: true, W });
      tokenRun(L, 'rs', [[W * 0.53, hy - 30], [W * 0.5, H * 0.42], [W * 0.52, H * 0.2]], 'CO2', 3, { label: { at: 0.2, text: 'Respiration', out: 40, size: ts }, focus: false, W });
      tokenRun(L, 'cb', [[W * 0.91, hy - 120], [W * 0.84, H * 0.3], [W * 0.68, H * 0.18]], 'CO2', 3, { label: { at: 0.45, text: 'Burning', out: 40, size: ts }, W });
    } else if (s === 15) {
      tokenChain(L, 'nc', this.n15(W, H, P), { focus: 1, W, labelSize: P ? 16 : 18, period: 14,
        nodes: [{ at: 0, text: 'Nitrogen gas', out: 34 }, { at: 1, text: 'Ammonia', out: 58 }, { at: 2, text: 'Nitrite', out: 40 }, { at: 3, text: 'Nitrate', out: 40 }].map((n) => ({ ...n, size: P ? 16 : 18 })) });
    } else if (s === 16) {
      const B = this.w4(W, H, P);
      for (const [k, p, st] of [['a', B.a, 0.3], ['b', B.b, 1]]) {
        rainFall(L, `r${k}`, { x: p.x + p.w * 0.25, y: p.y + p.h * 0.17, w: p.w * 0.5, h: p.h * 0.18 }, { n: st > 0.5 ? 26 : 9, speed: st > 0.5 ? 380 : 200 });
        runOff(L, `ro${k}`, p.top.map((q) => [q[0] + (q === p.top[0] ? 10 : q === p.top[2] ? -10 : 0), q[1] - 4]), { strength: st });
        seep(L, `sp${k}`, p.x + p.w * 0.33, p.y + p.h * 0.56, p.gw, { strength: st > 0.5 ? 0.2 : 0.8, w: p.w * 0.36 });
      }
    } else if (s === 17) {
      const hy = H * 0.76;
      L.attrs(L.shape('fl', 'g', { html: flame(W * 0.3, hy - 4, P ? 0.9 : 1.2, { phase: (L.t * 1.7) % 1 }) }), {});
      co2Out(L, 'co', W * 0.3, hy - 80, { n: 3, h: H * 0.42 });
      smoke(L, 'sm', W * 0.74 + 12, hy - 200, { strength: 0.9, h: H * 0.24, dir: [-0.35, -1] });
    } else if (s === 18) {
      const hy = H * 0.78;
      L.attrs(L.shape('lt', 'g', { html: lightning(W * 0.24, H * 0.38, P ? 0.8 : 1.1, { phase: ((L.t + 0.4) / 2.2) % 1 }) }), {});
      condense(L, 'cd', { x: W * 0.5, y: H * 0.12, w: W * 0.42, h: H * 0.42 }, {});
      riseUp(L, 'ev', W * 0.7, hy - 6, { w: W * 0.3, h: H * 0.22 });
    } else if (s === 20) {
      const B = this.b20(W, H, P);
      tokenChain(L, 'nc20', B.segs, { focus: [2, 3], W, labelSize: P ? 16 : 18, period: 14 });
    } else if (s === 19 && this.c19) {
      const c = this.c19, k = c.r * 0.62;
      bacteriaSwarm(L, 'bs', { x: c.cx - k, y: c.cy - k, w: 2 * k, h: 2 * k }, { n: 5, len: P ? 40 : 50 });
    }
  }

  /** Wave 5 layout per board. */
  w5(W, H, P, s) {
    if (s === 21) return { gy: H - 34, oy0: H * (P ? 0.2 : 0.22), oy1: H * (P ? 0.3 : 0.36), pillY: P ? 30 : 34 };
    if (s === 22) return { gy: H - 30, box: { x: 0, y: H * (P ? 0.5 : 0.42), w: W, h: H * (P ? 0.45 : 0.53) } };
    if (s === 23) return P ? { a: { cx: W * 0.5, cy: H * 0.31, r: W * 0.36 }, b: { cx: W * 0.26, cy: H * 0.8, r: W * 0.15 } }
      : { a: { cx: W * 0.32, cy: H * 0.47, r: H * 0.36 }, b: { cx: W * 0.8, cy: H * 0.42, r: H * 0.2 } };
    if (s === 24) return P ? { st: { x: W * 0.1, y: H * 0.16, w: W * 0.8 }, ga: { x: W * 0.5, y: H * 0.46, h: H * 0.34 } }
      : { st: { x: W * 0.07, y: H * 0.3, w: W * 0.52 }, ga: { x: W * 0.8, y: H * 0.16, h: H * 0.58 } };
    if (s === 25) {
      const bw = P ? W * 0.22 : W * 0.13, bh = P ? H * 0.4 : H * 0.62, by = P ? H * 0.05 : H * 0.1;
      return { bw, bh, bottles: [{ cx: W * (P ? 0.25 : 0.12), y: by, tone: COL.cool, word: 'Cold', n: 3 }, { cx: W * (P ? 0.72 : 0.33), y: by, tone: COL.warm, word: 'Warm', n: 10 }],
        lake: P ? { x: 14, y: H * 0.6, w: W - 28, h: H * 0.36 } : { x: W * 0.47, y: H * 0.16, w: W * 0.5, h: H * 0.76 } };
    }
    const hy = H * 0.8, at = {};
    const fx = W * (P ? 0.18 : 0.15), f = Cast.factory(fx, hy + 4, P ? 0.55 : 0.6, { at });
    const tx = W * (P ? 0.7 : 0.8), th = H * (P ? 0.3 : 0.42);
    return { hy, f, ch: at.chimney ?? { x: fx + 30, y: hy - 100 }, tx, th, crown: { x: tx, y: hy - th * 0.66 }, store: { x: W * 0.5, y: H * 0.09 } };
  }
  /** Soda bottle centred on cx, top y: glass with a lit left edge and rim, liquid from the shoulder down. */
  bottle(cx, y, w, h, tone) {
    const nw = w * 0.36, nh = h * 0.24, sh = h * 0.12, glass = 'color-mix(in oklab, var(--sim-ice) 45%, var(--sim-bg-surface))', liq = `color-mix(in oklab, ${tone} 22%, ${COL.water})`;
    const d = `M${r1(cx - nw / 2)} ${r1(y)}L${r1(cx - nw / 2)} ${r1(y + nh)}Q${r1(cx - w / 2)} ${r1(y + nh + sh * 0.3)} ${r1(cx - w / 2)} ${r1(y + nh + sh)}L${r1(cx - w / 2)} ${r1(y + h - 12)}Q${r1(cx - w / 2)} ${r1(y + h)} ${r1(cx - w / 2 + 12)} ${r1(y + h)}`
      + `L${r1(cx + w / 2 - 12)} ${r1(y + h)}Q${r1(cx + w / 2)} ${r1(y + h)} ${r1(cx + w / 2)} ${r1(y + h - 12)}L${r1(cx + w / 2)} ${r1(y + nh + sh)}Q${r1(cx + w / 2)} ${r1(y + nh + sh * 0.3)} ${r1(cx + nw / 2)} ${r1(y + nh)}L${r1(cx + nw / 2)} ${r1(y)}Z`;
    const ly = y + nh * 0.45;
    return `<g data-narr="soda"><path d="${d}" transform="translate(4 5)" ${fill(shade(COL.rim, 60), 'opacity:0.25')}/><path d="${d}" ${fill(glass, 'opacity:0.9')}/>`
      + `<defs><clipPath id="bt${Math.round(cx)}"><path d="${d}"/></clipPath></defs><g clip-path="url(#bt${Math.round(cx)})"><rect x="${r1(cx - w / 2)}" y="${r1(ly)}" width="${r1(w)}" height="${r1(y + h - ly)}" ${fill(liq)}/>`
      + `<rect x="${r1(cx + w * 0.18)}" y="${r1(ly)}" width="${r1(w * 0.32)}" height="${r1(y + h - ly)}" ${fill(shade(liq, 75), 'opacity:0.6')}/></g>`
      + `<path d="${d}" ${fill('none', `stroke:${shade(COL.rim, 62)};stroke-width:3.5;stroke-linejoin:round`)}/>`
      + `<path d="M${r1(cx - w / 2 + 7)} ${r1(y + nh + sh + 6)}L${r1(cx - w / 2 + 7)} ${r1(y + h - 16)}" ${stroke(glossOf(glass, 60), 4, 'stroke-linecap:round;opacity:0.8')}/>`
      + `<rect x="${r1(cx - nw / 2 - 4)}" y="${r1(y - 10)}" width="${r1(nw + 8)}" height="12" rx="4" ${fill(tone, `stroke:${shade(tone, 60)};stroke-width:2.5`)}/></g>`;
  }
  paintW5(W, H, P, s) {
    const B = this.w5(W, H, P, s), ts = P ? 20 : 22;
    let svg = '';
    if (s === 21) {
      svg += sky({ W, horizon: B.gy, id: 'e21' }) + ozoneBand(0, B.oy0, B.oy1, W, { id: 'ob21' }) + Cast.city(-10, B.gy, W + 20, { blocks: true });
      svg += pill('O3', W * (P ? 0.72 : 0.68), (B.oy0 + B.oy1) / 2 - 6) + pill('O3', W * 0.9, (B.oy0 + B.oy1) / 2 + 8)
        + tag(W * (P ? 0.78 : 0.82), B.oy1 + 30, 'Ozone layer', { size: ts, tone: 'var(--sim-series-5)' });
      const row = ['CO2', 'O2', 'N2', 'O3'], ws = row.map((f) => pillW(f)), tot = ws.reduce((a, b) => a + b, 0) + 12 * 3;
      let x = (W - tot) / 2;
      svg += `<rect x="${r1(x - 12)}" y="${r1(B.pillY - 28)}" width="${r1(tot + 24)}" height="56" rx="20" ${fill('var(--sim-bg-surface)', 'opacity:0.88;stroke:var(--sim-stroke);stroke-width:2.5')}/>`;
      row.forEach((f, i) => { svg += pill(f, x + ws[i] / 2, B.pillY); x += ws[i] + 12; });
    } else if (s === 22) {
      svg += sky({ W, horizon: B.gy, id: 'e22' }) + Cast.city(-10, B.gy, W + 20, { blocks: true, lit: 0.5 });
      this.carAt = [];
      for (const [i, cx] of [[0, W * 0.28], [1, W * 0.62]]) { const at = {}; svg += Cast.car(cx, B.gy + 14, P ? 0.5 : 0.6, { at }); this.carAt[i] = at.exhaust ?? { x: cx - 30, y: B.gy }; }
    } else if (s === 23) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill(COL.night)}/>`;
      if (this.geo) {
        this.G23 = globe(this.geo, { ...B.a, lat: -90, lon: 0, id: 'g23a' });
        svg += this.G23.svg + globe(this.geo, { ...B.b, lat: -40, lon: 30, id: 'g23b', ozone: { hole: 0.9 } }).svg;
      }
      svg += P ? tag(B.b.cx + B.b.r + 100, B.b.cy, ['Thin patch', 'at the pole'], { size: ts, tone: 'var(--sim-series-5)' })
        : tag(B.b.cx, B.b.cy + B.b.r + 56, ['Thin patch', 'at the pole'], { size: ts, tone: 'var(--sim-series-5)' });
      svg += P ? '' : tag(100, H - 26, 'Antarctica, from below', { size: ts - 2, align: 'left', w: 230 });
    } else if (s === 24) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>` + acidStrip(B.st.x, B.st.y, B.st.w, { part: 'strip', id: 'as24' });
    } else if (s === 25) {
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>`;
      for (const b of B.bottles) svg += this.bottle(b.cx, b.y, B.bw, B.bh, b.tone) + tag(b.cx, b.y + B.bh + 30, b.word, { size: ts + 4, tone: b.tone });
      const k = B.lake, water = `color-mix(in oklab, ${COL.seaLit} 55%, ${COL.sea})`;
      svg += `<defs><linearGradient id="lk25" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${shade(water, 70)}"/></linearGradient></defs>`
        + `<rect x="${r1(k.x)}" y="${r1(k.y + 5)}" width="${r1(k.w)}" height="${r1(k.h)}" rx="16" ${fill(shade(water, 55))}/>`
        + `<rect x="${r1(k.x)}" y="${r1(k.y)}" width="${r1(k.w)}" height="${r1(k.h)}" rx="16" style="fill:url(#lk25);stroke:${shade(water, 55)};stroke-width:3"/>`
        + `<path d="M${r1(k.x + 14)} ${r1(k.y + 8)}L${r1(k.x + k.w - 14)} ${r1(k.y + 8)}" ${stroke(glossOf(COL.seaLit, 45), 3, 'stroke-linecap:round;opacity:0.8')}/>`
        + tag(k.x + k.w / 2, k.y - (P ? 22 : 26), 'Dead algae sink', { size: ts });
    } else {
      svg += sky({ W, horizon: B.hy, id: 'e26' }) + ground(W, H, B.hy) + B.f + Cast.tree(B.tx, B.hy + 6, B.th, { kind: 'broadleaf', seed: 3 });
      svg += `<ellipse cx="${r1(B.store.x)}" cy="${r1(B.store.y)}" rx="${r1(W * 0.17)}" ry="30" ${fill(glossOf('var(--sim-oxygen)', 70), 'opacity:0.35')}/>`
        + pill('O2', B.store.x - 60, B.store.y) + tag(B.store.x - 24, B.store.y, 'in the air', { size: ts, align: 'left' });
    }
    return svg;
  }
  animateW5(L, W, H, P, s, t) {
    const B = this.w5(W, H, P, s), ts = P ? 18 : 20;
    if (s === 21) {
      uvRays(L, 'uv21', [W * 0.2, B.pillY + 58], [W * 0.3, B.gy - 130], { stopY: (B.oy0 + B.oy1) / 2, pass: 0.2, n: 5, w: W * (P ? 0.32 : 0.26), band: { y0: B.oy0, y1: B.oy1 }, W });
    } else if (s === 22) {
      smogHaze(L, 'smog', B.box, { strength: 0.85 });
      (this.carAt ?? []).forEach((a, i) => smoke(L, `ex${i}`, a.x, a.y, { strength: 0.35, h: 60, dir: [-1, -0.5] }));
      const u = easeOut(t / 3);
      if (u > 0.6) L.attrs(L.shape('smt', 'g', { html: tag(W * 0.78, B.box.y + B.box.h * 0.12, 'Smog', { size: P ? 22 : 24 }) }), { style: `opacity:${r1((u - 0.6) / 0.4 * 100) / 100}` });
    } else if (s === 23 && this.G23) {
      const hole = 0.95 - 0.6 * easeOut((t - 0.4) / 6);
      L.attrs(L.shape('oz', 'g', { html: ozoneShell(this.G23, { hole: r1(hole * 50) / 50 }) }), {});
    } else if (s === 24) {
      const lv = 0.18 + 0.64 * easeOut((t - 0.3) / 3.5), gl = 0.88 - 0.68 * easeOut((t - 0.6) / 5);
      L.attrs(L.shape('ap', 'g', { html: acidStrip(B.st.x, B.st.y, B.st.w, { part: 'pointer', level: r1(lv * 200) / 200 }) }), {});
      L.attrs(L.shape('og', 'g', { html: o2Gauge(B.ga.x, B.ga.y, B.ga.h, { level: r1(gl * 200) / 200, madeUp: true, madeUpSide: 'above' }) }), {});
    } else if (s === 25) {
      for (const [i, b] of B.bottles.entries()) fizz(L, `fz${i}`, { x: b.cx - B.bw * 0.3, y: b.y + 6, w: B.bw * 0.6, h: B.bh - 16 }, { n: b.n, period: 2.4 });
      const k = B.lake;
      sinkFall(L, 'sk', { x: k.x + 10, y: k.y + 12, w: k.w - 20, h: k.h - 16 }, { n: P ? 8 : 10 });
    } else if (s === 26) {
      // each arc: O2 one way, CO2 the other, on parallel lanes 2 x off apart; the label beside the CO2 (outer) lane
      const st = B.store, c = B.crown, ch = B.ch, off = 24, lab = (text, at) => ({ at, text, out: -(off + 34), size: ts });
      const a = P ? [[st.x - 40, st.y + 56], [W * 0.2, H * 0.3], [ch.x, ch.y - 18]] : [[st.x - 70, st.y + 54], [W * 0.2, H * 0.28], [ch.x, ch.y - 18]];
      const b = [[st.x + 10, st.y + 58], [W * 0.5, H * 0.32], [c.x - B.th * 0.32, c.y - 10]];
      const p = P ? [[c.x + B.th * 0.1, c.y - B.th * 0.3], [W * 0.86, H * 0.3], [st.x + 60, st.y + 52]] : [[c.x + B.th * 0.18, c.y - B.th * 0.3], [W * 0.86, H * 0.22], [st.x + 100, st.y + 52]];
      // portrait: the label goes on the inner side (beyond the O2 lane), the CO2 lane keeps the outer side
      tokenRun(L, 'ao', a, 'O2', 2, { offset: off, label: P ? undefined : { ...lab(['Industrial', 'combustion'], 0.5), out: -(2 * off + 44) }, focus: true, W });
      tokenRun(L, 'ac', [...a].reverse(), 'CO2', 2, { offset: off, W });
      if (!P) tokenRun(L, 'bo', b, 'O2', 2, { offset: off, label: lab('Plant respiration', 0.5), W });
      if (!P) tokenRun(L, 'bc', [...b].reverse(), 'CO2', 2, { offset: off, W });
      tokenRun(L, 'po', p, 'O2', 2, { offset: off, label: P ? undefined : lab('Photosynthesis', 0.4), W });
      tokenRun(L, 'pc', [...p].reverse(), 'CO2', 2, { offset: off, W });
    }
  }

  /** Wave 3 boards: b9 globe (night, belts, cells, belt words); b10 slope breezes, two-line tag, still arrow,
   *  bare parcel, Sun without halo; b11 world map with India, gyres and the ACC; b12 North Atlantic drift + Pacific gyres. */
  w3(W, H, P, s) {
    if (s === 9) return { G: P ? { cx: W * 0.56, cy: H * 0.42, r: W * 0.3 } : { cx: W * 0.45, cy: H * 0.5, r: H * 0.34 } };
    if (s === 10) return P ? { a: { x: 0, y: 8, w: W, h: H * 0.42 }, b: { x: 0, y: H * 0.5, w: W, h: H * 0.42 } }
      : { a: { x: 0, y: H * 0.12, w: W * 0.5, h: H * 0.7 }, b: { x: W * 0.5, y: H * 0.12, w: W * 0.5, h: H * 0.7 } };
    if (s === 11) return P ? { m: { x: 8, y: 40, w: W - 16, h: H * 0.42 } } : { m: { x: 10, y: 30, w: W - 110, h: H - 60 } };
    return P ? { a: { x: 8, y: 8, w: W - 16, h: H * 0.46 }, b: { x: 8, y: H * 0.52, w: W - 16, h: H * 0.46 } }
      : { a: { x: 8, y: 30, w: W * 0.5 - 14, h: H - 60 }, b: { x: W * 0.5 + 6, y: 30, w: W * 0.5 - 14, h: H - 60 } };
  }
  paintW3(W, H, P, s) {
    const b = this.w3(W, H, P, s);
    let svg = '';
    if (s === 9) {
      const bands = [{ lat0: -8, lat1: 8, tone: 'Low', narr: 'low' }, { lat0: 22, lat1: 38, tone: 'High', narr: 'high' }, { lat0: -38, lat1: -22, tone: 'High', narr: 'high' },
        { lat0: 52, lat1: 68, tone: 'Low', narr: 'low' }, { lat0: -68, lat1: -52, tone: 'Low', narr: 'low' }, { lat0: 80, lat1: 90, tone: 'High', narr: 'high' }, { lat0: -90, lat1: -80, tone: 'High', narr: 'high' }];
      this.G9 = globe(this.geo, { ...b.G, lon: 20, lat: 0, sun: [70, 0], night: 0.35, lats: [0, 30, -30, 60, -60], lons: [-20, 20, 60], bands, id: 'g9' });
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>` + this.G9.svg + beltTags(this.G9, { hemi: 'both', size: P ? 20 : 26, side: 'left' });
    } else if (s === 10) {
      for (const [k, bx] of [['a', b.a], ['b', b.b]]) {
        const L = Cast.landscape({ kind: 'slope', x: bx.x, y: bx.y + bx.h * 0.2, w: bx.w, h: bx.h * 0.8, id: `sl${k}` });
        this[`L10${k}`] = L;
        svg += clipTo(`c10${k}`, bx.x, bx.y, bx.w, bx.h, sky({ W, horizon: bx.y + bx.h, id: `e10${k}` }) + L.svg);
      }
      svg += sun(b.a.x + 40, b.a.y + 34, 22, { glow: false }) + tag(b.b.x + b.b.w * 0.5, b.b.y + 30, ['Mountain breeze', 'at night'], { size: P ? 18 : 22, tone: COL.cool })
        + tag(b.a.x + b.a.w * 0.58, b.a.y + 30, 'Valley breeze\nby day', { size: P ? 18 : 22, tone: COL.warm })
        + stillArrow(W * 0.5, P ? H * 0.47 : H * 0.9, 0, 'warm', { size: 0.8 }) + parcel(W * (P ? 0.7 : 0.6), P ? H * 0.47 : H * 0.92, '', { tag: false, r: 18, warm: 0.3 });
    } else if (s === 11) {
      this.M11 = worldMap(this.geo, { ...b.m, extent: 'worldPacific', india: true, graticule: true, labels: P ? false : 'right', labelSize: 20, id: 'wm11', credit: { side: 'left' } });
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>` + this.M11.svg;
      const at = this.M11.at;
      svg += tag(at([190, 56])[0], at([190, 56])[1], 'North Pacific', { size: P ? 16 : 20 }) + (P ? tag(W / 2, b.m.y + b.m.h + 30, 'Antarctic Circumpolar Current', { size: 18 }) : tag(at([150, -71])[0], at([150, -71])[1], 'Antarctic Circumpolar', { size: 18 }));
    } else {
      this.M12a = worldMap(this.geo, { ...b.a, extent: 'northAtlantic', id: 'wm12a', graticule: true, labels: false });
      this.M12b = worldMap(this.geo, { ...b.b, extent: 'pacific', id: 'wm12b', graticule: true, labels: false });
      svg += `<rect x="0" y="0" width="${W}" height="${H}" ${fill('var(--sim-bg-surface)')}/>` + this.M12a.svg + this.M12b.svg;
      const A = this.M12a.at, nw = A([-36, 27]);
      svg += tag(nw[0], nw[1], 'North Atlantic Drift', { size: P ? 18 : 20, tone: COL.warm });
    }
    return svg;
  }
  animateW3(L, W, H, P, s) {
    if (s === 9 && this.G9) globeCells(L, 'gc', this.G9, { hemi: 'both', size: P ? 0.8 : 1, focus: null });
    else if (s === 10 && this.L10a) { breeze(L, 'bu', this.L10a, { dir: 'up' }); breeze(L, 'bd', this.L10b, { dir: 'down' }); }
    else if (s === 11 && this.M11) {
      const m = this.M11;
      basinGyre(L, 'np', m, { lon0: 135, lon1: 235, lat0: 12, lat1: 50 });
      basinGyre(L, 'sp', m, { lon0: 160, lon1: 280, lat0: -45, lat1: -10 });
      basinGyre(L, 'na', m, { lon0: -80, lon1: -12, lat0: 12, lat1: 50, w: 10 });
      basinGyre(L, 'sa', m, { lon0: -50, lon1: 10, lat0: -42, lat1: -8, w: 10 });
      basinGyre(L, 'io', m, { lon0: 48, lon1: 112, lat0: -42, lat1: -8, w: 10 });
      acc(L, 'acc', m, { lat: -57 });
    } else if (s === 12 && this.M12a) {
      driftPath(L, 'dr', this.M12a);
      basinGyre(L, 'pn', this.M12b, { lon0: 135, lon1: 240, lat0: 10, lat1: 48 });
      basinGyre(L, 'ps', this.M12b, { lon0: 160, lon1: 285, lat0: -46, lat1: -10 });
    }
  }

  /** b6 column options. */
  b6(W, H, P) {
    return { x: W * (P ? 0.2 : 0.24), y: 14, w: W * (P ? 0.4 : 0.34), h: H - 28, id: 'lc6', space: true, size: P ? 18 : 22, kmSize: P ? 18 : 20 };
  }
  /** b8 orbit (cx, cy kept on it for the Sun). */
  o8(W, H, P) {
    const cx = W * (P ? 0.3 : 0.27), cy = H * (P ? 0.36 : 0.45), O = orbit({ cx, cy, rx: W * (P ? 0.26 : 0.22), ry: H * 0.13, ecc: 0.06, tilt: -6 });
    return { ...O, cx, cy };
  }
  /** a small Earth for the orbit board, scaled by depth. */
  earth(p, P) {
    const r = (P ? 13 : 17) * p.s;
    return `<g data-narr="earth"><circle cx="${r1(p.x)}" cy="${r1(p.y + 3)}" r="${r1(r)}" ${fill(shade(COL.sea, 60))}/><circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r)}" ${fill(COL.sea, `stroke:${shade(COL.sea, 60)};stroke-width:2`)}/>`
      + `<path d="M${r1(p.x - r * 0.5)} ${r1(p.y - r * 0.3)}q${r1(r * 0.4)} ${r1(-r * 0.4)} ${r1(r * 0.8)} ${r1(-r * 0.1)}q${r1(-r * 0.1)} ${r1(r * 0.5)} ${r1(-r * 0.5)} ${r1(r * 0.6)}z" ${fill(COL.land)}/>`
      + `<circle cx="${r1(p.x - r * 0.35)}" cy="${r1(p.y - r * 0.4)}" r="${r1(r * 0.25)}" ${fill(glossOf(COL.sea, 40), 'opacity:0.7')}/></g>`;
  }

  /** b5 boxes: v valley, w wave strip, m map. */
  b5(W, H, P) {
    return P ? { v: { x: 8, y: 8, w: W - 16, h: H * 0.42 }, w: { x: W * 0.74, y: H * 0.5, w: W * 0.2, h: H * 0.42 }, m: { x: 8, y: H * 0.46, w: W * 0.66, h: H * 0.52 } }
      : { v: { x: 8, y: 8, w: W * 0.5 - 12, h: H - 16 }, w: { x: W * 0.5 + 4, y: 10, w: W * 0.5 - 12, h: H * 0.2 }, m: { x: W * 0.62, y: H * 0.3, w: W * 0.37, h: H * 0.68 } };
  }

  animate(st, t) {
    const { W, H, P, hy, sunAt } = this.lay(st), s = this.stepIndex, L = this.live;
    if (s === 0) {
      sunBand(L, 'sb', [sunAt[0] + 20, sunAt[1] + 30], [W * (P ? 0.3 : 0.4), hy], { reflect: 0.3, w: P ? 70 : 96, n: P ? 4 : 6, reflectLen: P ? 300 : 260, reflectDir: P ? [1, -2] : undefined });
      const ry = H * (P ? 0.72 : 0.52);
      rainFall(L, 'rn', { x: W * 0.77, y: ry, w: W * 0.15, h: hy - ry });
    } else if (s === 1) {
      const box = P ? { x: W * 0.14, y: H * 0.27, w: W * 0.72, h: hy - H * 0.27 - 26 } : { x: W * 0.13, y: H * 0.2, w: W * 0.6, h: hy - H * 0.2 - 26 };
      heatOut(L, 'ho', box.x - 40, hy, 80, { strength: 1, h: 70, n: 3 });
      loopCell(L, 'lc', box, { dir: 1, size: P ? 0.8 : 1 });
    } else if (s === 3) {
      const pts = P
        ? [[W * 0.14, hy - 20], [W * 0.1, H * 0.35], [W * 0.3, H * 0.13], [W * 0.62, H * 0.2], [W * 0.56, H * 0.5], [W * 0.46, hy - 14]]
        : [[W * 0.1, hy - 20], [W * 0.07, H * 0.4], [W * 0.18, H * 0.2], [W * 0.44, H * 0.18], [W * 0.5, H * 0.45], [W * 0.38, hy - 16]];
      riseUp(L, 'vp', W * (P ? 0.27 : 0.2), hy - 10, { w: W * (P ? 0.3 : 0.2), h: 70 });
      tokenLoop(L, 'wl', pts, 'drop', 6, { period: 9, labels: [{ at: 0.08, text: 'Evaporation', size: P ? 18 : 22 }, { at: 0.6, text: 'Rain', size: P ? 18 : 22, out: P ? -44 : 34 }], size: P ? 0.9 : 1.1, W });
      const sx = P ? W * 0.84 : W * 0.87, sy = P ? H * 0.07 : H * 0.1;
      energyStream(L, 'es', [[sx - 14, sy + 34], [W * (P ? 0.72 : 0.72), hy - 6]], P ? [[W * 0.8, hy - 10], [W * 0.93, H * 0.55], [W * 1.03, H * 0.3]] : [[W * 0.8, hy - 10], [W * 0.9, H * 0.42], [W * 0.98, H * 0.02]], { w: P ? 30 : 34 });
    } else if (s === 6 && this.C6) {
      const C = this.C6, b = C.box;
      uvRays(L, 'uv', [b.x + b.w * 0.18, b.y + 6], [b.x + b.w * 0.36, C.yAt(0)], { stopY: (C.ozoneY0 + C.ozoneY1) / 2, pass: 0.2, n: 5, w: b.w * 0.34, band: { y0: C.ozoneY0, y1: C.ozoneY1 } });
    } else if (s === 7) {
      parcelRise(L, 'pr', [[W * 0.13, hy - 40], [W * 0.13, H * 0.45], [W * 0.14, H * 0.36], [W * 0.19, H * 0.32]], { r: P ? 24 : 30, spread: true, temp: (u) => `${Math.round(30 - 16 * u)} &#176;C`, tone: (u) => 1 - 0.8 * u, dur: 4 });
      warmFront(L, 'wf', { x: W * 0.36, y: H * 0.34, w: W * 0.27, h: hy - H * 0.34 }, { top: true, grow: 1, growPx: H * 0.14, rise: 2.5 });
      irRelay(L, 'ir', [W * 0.8, hy + 8], [W * 0.8, H * 0.38], { gas: 'CO2', n: 3, escape: 0.34, gap: P ? 22 : 30, space: [W * 0.98, H * 0.2], out: [W * 0.66, H * 0.24], back: [W * 0.66, hy - 2] });
    } else if (s === 8) {
      soundRings(L, 'sr', W * 0.6, H * 0.18, { r: P ? 50 : 64, arc: [-60, 60] });
      puffs(L, 'pf', W * 0.6, H * 0.42, { d: W * 0.2, s: P ? 0.8 : 1 });
      const gy = H * 0.86;
      sunBand(L, 'sa', [W * 0.58, H * 0.52], [W * 0.6, gy], { n: 5, w: 50, reflect: 0.2, glow: 'share', reflectLen: 60 });
      sunBand(L, 'sb', [W * 0.72, H * 0.52], [W * 0.74, gy], { n: 5, w: 50, reflect: 0.8, glow: 'share', reflectLen: 60 });
      heatOut(L, 'hs', W * 0.84, H * 0.56, H * 0.22, { dir: 'left', h: W * 0.12, n: 2, strength: 0.7 });
    } else if (s === 5 && this.L5) {
      const b = this.b5(W, H, P);
      Cast.gullyLines(this.L5, { portrait: P }).forEach((ln, i) => stream(L, `st${i}`, ln, { delay: i * 0.25, w0: 2.5, w1: P ? 9 : 11, upto: i === 0 ? 0.55 : 1 }));
      if (P) wave(L, 'wv', b.w.x + b.w.w / 2, b.w.y + 12, b.w.h - 24, { vertical: true, l0: 70, l1: 10, amp: 14, grad: ['var(--sim-series-6)', 'var(--sim-series-5)'] });
      else wave(L, 'wv', b.w.x + 14, b.w.y + b.w.h / 2, b.w.w - 28, { l0: 10, l1: 80, amp: 18, grad: ['var(--sim-series-5)', 'var(--sim-series-6)'] });
    } else if (s >= 21) {
      this.animateW5(L, W, H, P, s, t);
    } else if (s >= 13) {
      this.animateW4(L, W, H, P, s);
    } else if (s >= 9) {
      this.animateW3(L, W, H, P, s);
    } else if (s === 4) {
      gyre(L, 'gy', [W * (P ? 0.36 : 0.3), H * 0.78], W * (P ? 0.26 : 0.2), { dir: 1 });
      current(L, 'cw', [[W * 0.62, H * 0.97], [W * 0.68, H * 0.82], [W * 0.8, H * 0.74]], 'warm');
      current(L, 'cc', [[W * 0.94, H * 0.62], [W * 0.92, H * 0.8], [W * 0.84, H * 0.96]], 'cold');
    }
  }
}
