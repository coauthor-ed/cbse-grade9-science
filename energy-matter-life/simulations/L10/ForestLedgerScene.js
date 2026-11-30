// ForestLedgerScene - blk-l10-s06 (4 beats) and the perspective pair blk-l10-s06b (3 beats, BEAT_MAPS[3]).
// One side view: a forested hill top (Cast.forest) with its soil cut in front (Cast.rootCut), a slope down to a river
// (s06) or to a village (s06b), a far range behind, a cloud. s06: b0 CO2 in / O2 out of the crowns (tokenRun), vapour
// rising (transpiration), roots; b1 cleared to stumps, one thin pill each way, little vapour, the cloud shrinks, a
// sunlight band with a bigger share turning back off the bare soil; b2 rain runs off the bare slope brown, the river
// rises (chip After rain) or runs low (chip Dry months); b3 the deer walk away out of the picture, dashed old crowns.
// s06b (neutral): b0 forested hill above a growing village; b1 the hill as fields, more houses; b2 the hill as forest
// with its flows.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, keep, grow, easeOut, clamp01, sky, sun, cloud, tag, tokenRun, riseUp, sunBand, rainFall, runOff } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const PAIR = [10, 11, 12].map((i) => [{ idx: i, dwellMs: null }]);
const CHIPS = [
  { id: 'rain', label: 'After rain', targets: ['rain'], tone: 1 },
  { id: 'dry', label: 'Dry months', targets: ['dry'], tone: 6 },
];
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;
const L = Cast.LAND;
const WATER = L.water, MUD = Cast.mixc(L.soil, L.water, 72);
const r1 = (v) => Math.round(v * 10) / 10;
const poly = (P) => 'M' + P.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L') + 'Z';

export class ForestLedgerScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 4: MAP, 3: PAIR };
  static WIDTH = 580;
  static HEIGHT = 400;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 378;
  static CONTROLS = [];
  static ARIA_LABEL = 'A forested hill with its soil cut open in front, a slope down to a river and a cloud above. With forest, the leaves take in carbon dioxide and give out oxygen and water vapour, and the roots hold the soil. When the forest is cleared to stumps, less carbon dioxide goes in and less oxygen and vapour come out, the cloud shrinks, and the bare soil reflects a different share of sunlight. Rain runs off the bare slope with soil, so the river rises fast after rain and runs low in the dry months. The deer walk away. In the second picture, a village grows at the foot of the hill, and the hill is shown as fields and then as forest.';

  tl = tapLight({ label: 'River', chips: CHIPS, onChange: () => { this.clockReset?.(); this.play(RUN); this.repaint(); } });
  css() { return CSS; }
  // portrait b2 adds the River chip row (68 px): its stage is shorter so the panel stays inside PORTRAIT_HEIGHT
  stageHeight(st) { return st.portrait ? (this.stepIndex === 2 ? 286 : 330) : 308; }

  async setup() {
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
  }
  destroy() { this.sprites?.remove(); this.tl.destroy(); super.destroy(); }
  enter(step) {
    this.tl?.set({ lit: step === 2 ? ['rain'] : null, disabled: step !== 2 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = step !== 2;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }

  _dry() { return this.stepIndex === 2 && (this.tl?.lit?.() ?? []).includes('dry'); }

  /** Geometry for this stage; village = the s06b pair (houses at the foot instead of the river). */
  _geo(W, H, p, village) {
    const gy = Math.round(H * (p ? 0.56 : 0.6)), xp = Math.round(W * (village ? 0.5 : 0.62)), xf = Math.round(W * (village ? 0.6 : 0.76));
    const fy = Math.round(H * 0.8), bed = H - 12, trH = p ? 100 : 104;
    return { W, H, p, village, gy, xp, xf, fy, bed, trH, bank: [[xf, fy], [xf + 18, fy + 22], [xf + 36, bed], [W + 12, bed]] };
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex, pair = step >= 10, b = pair ? step - 10 : step;
    const g = this.g = this._geo(W, H, p, pair);
    const { gy, xp, xf, fy, bed, trH } = g;
    const cleared = pair ? b === 1 : b >= 1, dry = this._dry();
    let s = `<defs><clipPath id="flClip"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<linearGradient id="flHill" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" style="stop-color:${glossOf(Cast.mixc(L.pine, COL.skyLow, 58), 70)}"/><stop offset="0.45" style="stop-color:${Cast.mixc(L.pine, COL.skyLow, 58)}"/><stop offset="1" style="stop-color:${shade(Cast.mixc(L.pine, COL.skyLow, 58), 78)}"/></linearGradient>`
      + `<linearGradient id="flSoil" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" style="stop-color:${glossOf(L.soil, 80)}"/><stop offset="0.5" style="stop-color:${L.soil}"/><stop offset="1" style="stop-color:${shade(L.soil, 72)}"/></linearGradient>`
      + `</defs><g clip-path="url(#flClip)">`;
    s += sky({ W, horizon: H, id: 'fl' });
    const sunOn = (!pair && b === 1) || dry;
    if (sunOn) s += `<g data-narr="sun">${sun(p ? 44 : 38, p ? 44 : 36, p ? 28 : 24, { id: 'fl', W })}</g>`;
    // far range behind the hill top: lit left face, shade right face, rim, a few ridge lines
    const hp = [[-12, gy + 2], [W * 0.06, gy - trH * 0.7], [W * 0.2, gy - trH * 1.18], [W * 0.34, gy - trH * 0.86], [W * 0.46, gy - trH * 1.02], [W * 0.64, gy - trH * 0.5], [W * 0.8, fy - 30], [W + 12, fy - 18], [W + 12, gy + 4]];
    s += `<g class="ec-land"><path d="${Cast.smooth(hp, true)}" style="fill:url(#flHill);stroke:${shade(Cast.mixc(L.pine, COL.skyLow, 58), 62)};stroke-width:2.4"/>`
      // shade faces right of each peak (key light top left), a lit rim on the left ridges, far tree clumps on the lower slopes
      + `<path d="M${r1(W * 0.2)} ${r1(gy - trH * 1.18)}L${r1(W * 0.34)} ${r1(gy - trH * 0.86)}L${r1(W * 0.38)} ${r1(gy + 4)}L${r1(W * 0.3)} ${r1(gy + 4)}Q${r1(W * 0.25)} ${r1(gy - trH * 0.6)} ${r1(W * 0.2)} ${r1(gy - trH * 1.18)}Z`
      + `M${r1(W * 0.46)} ${r1(gy - trH * 1.02)}L${r1(W * 0.64)} ${r1(gy - trH * 0.5)}L${r1(W * 0.8)} ${r1(fy - 30)}L${r1(W + 12)} ${r1(fy - 18)}L${r1(W + 12)} ${r1(gy + 4)}L${r1(W * 0.6)} ${r1(gy + 4)}Q${r1(W * 0.52)} ${r1(gy - trH * 0.5)} ${r1(W * 0.46)} ${r1(gy - trH * 1.02)}Z" style="fill:${shade(Cast.mixc(L.pine, COL.skyLow, 58), 84)};opacity:0.75"/>`
      + `<path d="M${r1(W * 0.06)} ${r1(gy - trH * 0.7)}L${r1(W * 0.2)} ${r1(gy - trH * 1.18)}M${r1(W * 0.34)} ${r1(gy - trH * 0.86)}L${r1(W * 0.46)} ${r1(gy - trH * 1.02)}" style="fill:none;stroke:${glossOf(Cast.mixc(L.pine, COL.skyLow, 58), 45)};stroke-width:3.2;stroke-linecap:round;opacity:0.9"/>`
      + `<path d="M${r1(W * 0.2)} ${r1(gy - trH * 1.18)}Q${r1(W * 0.25)} ${r1(gy - trH * 0.6)} ${r1(W * 0.3)} ${r1(gy - 8)}M${r1(W * 0.46)} ${r1(gy - trH * 1.02)}Q${r1(W * 0.52)} ${r1(gy - trH * 0.5)} ${r1(W * 0.6)} ${r1(gy - 4)}" style="fill:none;stroke:${shade(Cast.mixc(L.pine, COL.skyLow, 58), 70)};stroke-width:2;opacity:0.7"/></g>`;
    // slope from the hill top down to the foot, soil below, its surface grassy (forest) or bare
    const slope = [[xp - 2, gy], [(xp + xf) / 2, (gy + fy) / 2 + 6], [xf, fy]];
    const bareTop = cleared && !(pair && b === 1);
    s += `<g class="ec-land"><path d="${poly([[xp - 2, gy - 2], ...slope, ...(pair ? [[W + 12, fy]] : g.bank), [W + 12, H + 4], [xp - 2, H + 4]])}" style="fill:url(#flSoil);stroke:${shade(L.soil, 60)};stroke-width:2.4"/>`;
    s += `<path d="M${slope.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L')}${pair ? `L${W + 12} ${fy}` : ''}" style="fill:none;stroke:${bareTop ? Cast.mixc(L.soil, L.sand, 70) : L.grass};stroke-width:8;stroke-linecap:round;stroke-linejoin:round"/>`;
    s += `<path d="M${slope.map((q) => `${r1(q[0])} ${r1(q[1] - 3)}`).join('L')}" style="fill:none;stroke:${glossOf(bareTop ? L.sand : L.grass, 60)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`;
    if (!pair) s += `<path d="M${g.bank.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L')}" style="fill:none;stroke:${shade(L.soil, 55)};stroke-width:3;stroke-linejoin:round"/>`;
    s += '</g>';
    // the hill top: forest (or fields in the pair b1), soil cut with roots in front
    const at = {};
    const fields = pair && b === 1, bareCut = cleared && !fields;
    const forestSvg = Cast.forest(4, gy, xp - 10, trH, { seed: 3, cleared: bareCut ? 1 : 0, ghost: !pair && b === 3, at });
    const xs = fields ? [] : [...(at.trees ?? []), ...(at.stumps ?? [])].map((q) => q.x).filter((x, i, a) => a.indexOf(x) === i);
    // portrait: a shorter cut, so the roots tag sits on plain deep soil under the root tips (never on the roots)
    const cutH = p && ((!pair && b === 0) || (pair && b === 2)) ? Math.round((H - gy) * 0.62) : H - gy;
    if (cutH < H - gy) s += `<rect x="-12" y="${gy}" width="${xp + 10}" height="${H - gy + 4}" style="fill:url(#flSoil);stroke:${shade(L.soil, 60)};stroke-width:2"/><path d="M-12 ${gy + cutH + 4}H${xp - 2}" style="fill:none;stroke:${shade(L.soil, 64)};stroke-width:2;stroke-dasharray:3 6;opacity:0.7"/>`;
    s += Cast.rootCut(-12, gy + 4, xp + 10, cutH, { cleared: bareCut ? 1 : 0, xs, id: 'flr', narr: 'roots' });
    s += `<rect x="-12" y="${gy - 3}" width="${xp + 10}" height="9" rx="4" style="fill:${bareCut ? Cast.mixc(L.soil, L.sand, 70) : L.grass};stroke:${shade(bareCut ? L.soil : L.grass, 65)};stroke-width:2"/>`;
    if (pair && b === 1) {
      const tw = (xp - 22) / 2;
      s += `<g data-narr="fields"><g class="sv-grow">${Cast.fieldTile(6, gy - 58, tw, 66, { crop: 'wheat', stage: 0.5, id: 'flf1' })}</g><g class="sv-grow" style="--d:0.25s">${Cast.fieldTile(14 + tw, gy - 58, tw, 66, { crop: 'moong', stage: 0.5, id: 'flf2' })}</g></g>`;
    } else s += `<g data-narr="hill">${forestSvg}</g>`;
    this.at = at;
    // the village at the foot (pair): houses on the plain, new ones grow in
    if (pair) {
      // flat village ground seen a little from above: lit far edge, shade towards the viewer, a lane
      const gx0 = xf - 6, gcol = Cast.mixc(L.grass, L.dryGrass, 60);
      s += `<g class="ec-land"><defs><linearGradient id="flVg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(gcol, 70)}"/><stop offset="1" style="stop-color:${shade(gcol, 80)}"/></linearGradient></defs>`
        + `<path d="${poly([[gx0, fy], [W + 12, fy], [W + 12, H + 4], [gx0 - 30, H + 4]])}" style="fill:url(#flVg);stroke:${shade(gcol, 62)};stroke-width:2.2"/>`
        + `<path d="M${r1(gx0 + 10)} ${r1(fy + 3)}H${W}" style="fill:none;stroke:${glossOf(gcol, 45)};stroke-width:3;opacity:0.85"/>`
        + `<path d="M${r1(gx0 + 40)} ${r1(fy + 2)}Q${r1(gx0 + 70)} ${r1(fy + (H - fy) * 0.5)} ${r1(gx0 + 20)} ${r1(H + 4)}" style="fill:none;stroke:${Cast.mixc(L.sand, L.soil, 70)};stroke-width:${p ? 16 : 13};stroke-linecap:round;opacity:0.9"/></g>`;
      const plain = W - xf, fr = fy + (H - fy) * 0.72;
      // [u, kind, scale, ground]; back row first, then the front row (bigger, nearer)
      const hs = [[0.12, 'mud', 0.56, fy + 8], [0.5, 'concrete', 0.46, fy + 8], [0.86, 'mud', 0.54, fy + 8], [0.34, 'mud', 0.74, fr], [0.78, 'concrete', 0.6, fr], [1.08, 'mud', 0.7, fr]];
      let v = '';
      // b0: a fourth house grows in (the village is growing); b1: two more grow in; b2: the four houses stand
      hs.slice(0, b === 1 ? 6 : 4).forEach(([u, kind, sc, hy], i) => {
        // the rightmost house (u 1.08) ends inside the stage edge; portrait houses a little smaller
        sc *= p ? 0.82 : 1;
        const x = xf + 18 + (u / 1.08) * (W - xf - 24 - 60 * sc - 18), mk = kind === 'mud' ? Cast.mudHouse(x, hy, sc) : Cast.concreteHouse(x, hy, sc);
        const grows = (b === 0 && i === 3) || (b === 1 && i >= 4);
        v += grows ? `<g class="sv-grow" style="--d:${0.5 + Math.max(0, i - 4) * 0.6}s">${mk}</g>` : mk;
      });
      s += `<g data-narr="village">${v}</g>`;
    }
    // static tags beside their things (the moving parts are on the live layer)
    // portrait: the frame is about 350 design px shown at 274-354 px, so 20 design px stays 16+ px on screen
    const z = p ? 20 : 24, R = W - 8;
    const lead = (x0, y0, x1, y1) => `<path d="M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}" style="fill:none;stroke:var(--sim-label);stroke-width:2.2;stroke-dasharray:5 4;stroke-linecap:round"/>`;
    const right = (y, text) => tag(R, y, text, { size: z, align: 'right' });
    const tagY = p ? 0.3 * H : 136;
    const forestFlows = (!pair && b === 0) || (pair && b === 2);
    if (forestFlows) {
      s += tag(8, p ? 22 : 20, 'Transpiration', { size: z, align: 'left' });
      // portrait: under the root tips, in the soil cut; landscape: in the sky right of the hill with a leader
      if (p) s += tag(8, H - 18, 'Roots hold the soil', { size: z, align: 'left' });
      else s += right(150, ['Roots hold', 'the soil']) + lead(R - 150, 174, xp - 18, gy + 44);
    }
    if (!pair && b === 1) {
      s += p ? right(0.36 * H + 50, ['May cut', 'rain']) : tag(W * 0.84, 118, 'May cut rain', { size: z });
      // beside the bare soil where the sunlight lands, under its surface (clear of the CO2 / O2 lane ends at the crowns)
      s += tag(W * 0.3, gy + (p ? 34 : 38), 'Albedo changes', { size: z });
    }
    if (!pair && b === 2) {
      if (dry) s += right(p ? 0.4 * H : fy - 40, ['River runs', 'low']) + (p ? lead(W - 40, 0.4 * H + 26, W - 40, bed - 12) : '');
      else if (p) {
        // portrait: river tag top right with its leader down the right edge; soil tag below it beside the muddy sheet
        s += right(40, ['River rises', 'fast']) + lead(W - 12, 66, W - 12, fy) + tag(R - 22, 118, ['Soil washes', 'away'], { size: z, align: 'right' });
      } else {
        // river tag top right, its leader down the right edge to the river; soil tag beside it, above the muddy sheet
        s += right(40, ['River rises', 'fast']) + lead(W - 14, 70, W - 14, fy + 1);
        s += tag(R - 26, 128, ['Soil washes', 'away'], { size: z, align: 'right' }) + lead(R - 160, 160, xp + 14, gy + 2);
      }
    }
    if (!pair && b === 3) s += right(tagY, ['Habitats', 'lost']);
    if (pair && b === 0) s += tag(xf + (W - xf) / 2, fy - (p ? 110 : 96), ['Growing', 'village'], { size: z });
    if (pair && b === 1) s += tag((xp - 4) / 2, gy - (p ? 114 : 84), 'Fields', { size: z }) + tag(xf + (W - xf) / 2, fy - (p ? 110 : 96), ['More', 'homes'], { size: z });
    const fo = pair
      ? (b === 0 ? ['sky', 'hill', 'village', 'mudHouse', 'concreteHouse'] : b === 1 ? ['sky', 'roots', 'fields', 'field', 'flf1', 'flf2', 'village', 'mudHouse', 'concreteHouse'] : ['sky', 'hill', 'roots', 'co2-o2', 'vapour', 'cloud', 'village', 'mudHouse', 'concreteHouse'])
      : [['sky', 'hill', 'roots', 'co2-o2', 'vapour'], ['sky', 'sun', 'hill', 'co2-o2', 'vapour', 'cloud', 'albedo'], ['sky', 'sun', 'hill', 'roots', 'rain', 'runoff', 'river', 'cloud'], ['sky', 'hill']][b];
    s += Cast.focusCss(fo, 0.4) + '</g>';
    return { svg: s };
  }

  repaint() {
    super.repaint();
    this._life(this.live?.t ?? 0);
  }

  /** Deer: grazing among the trees (b0, pair b0 and b2); in b3 two deer walk away out of the picture. */
  _life(t) {
    const g = this.g, at = this.at, step = this.stepIndex;
    if (!g || !this.sprites) return;
    const len = g.p ? 92 : 82;
    this.sprites.paint((ctx, c) => {
      // the grazing deer stands left, under the crowns, clear of the CO2 / O2 lanes that end at the crowns
      if (step === 0 || step === 10 || step === 12) Cast.deer(ctx, c, { x: g.xp * 0.3, y: g.gy + 2 }, { len, facing: -1, pose: 'graze' });
      if (step === 3) {
        // one deer, then a second, walk left out of the picture and do not come back (both gone by about 3 s)
        for (const [x0, d0] of [[g.xp * 0.45, 0.1], [g.xp * 0.62, 0.5]]) {
          const u = Math.max(0, t - d0), x = x0 - u * 120;
          if (x < -len) continue;
          Cast.deer(ctx, c, { x, y: g.gy + 2 }, { len, facing: -1, pose: u > 0 ? 'walk' : 'stand', phase: (u * 2.2) % 1 });
        }
      }
      if (step === 11) {
        // the fields at work: two farmers in the crops; a family on the village lane
        const tw = (g.xp - 22) / 2, h = g.p ? 84 : 92;
        Cast.person(ctx, c, { x: 14 + tw * 1.5, y: g.gy - 6 }, 'farmer', { h, facing: -1 });
        Cast.person(ctx, c, { x: 6 + tw * 0.4, y: g.gy - 14 }, 'farmer', { h: h * 0.88, facing: 1, i: 1 });
        Cast.person(ctx, c, { x: g.xf + (g.p ? 22 : 30), y: g.H - 8 }, 'adult', { h, facing: 1 });
        Cast.person(ctx, c, { x: g.xf + (g.p ? 46 : 56), y: g.H - 8 }, 'child', { h: Math.max(62, h * 0.66), facing: 1, bag: true });
      }
    });
  }

  _river(live, level, muddy) {
    const g = this.g, B = g.bank;
    let xl = B[0][0];
    for (let i = 0; i < B.length - 1; i++) { const [a, b] = [B[i], B[i + 1]]; if (level >= a[1] && level <= b[1]) { xl = a[0] + (b[0] - a[0]) * ((level - a[1]) / Math.max(1, b[1] - a[1])); break; } }
    const P = [[xl, level], ...B.filter((q) => q[1] > level), [g.W + 12, level]];
    const col = muddy ? MUD : WATER;
    const html = `<defs><linearGradient id="flRv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(col, 70)}"/><stop offset="0.35" style="stop-color:${col}"/><stop offset="1" style="stop-color:${shade(col, 70)}"/></linearGradient></defs>`
      + `<path d="${poly(P)}" style="fill:url(#flRv);stroke:${shade(col, 60)};stroke-width:2"/>`
      + `<path d="M${r1(xl + 4)} ${r1(level + 1.5)}H${g.W}" style="fill:none;stroke:${glossOf(col, 40)};stroke-width:3;stroke-linecap:round;opacity:0.9"/>`
      + `<path d="M${r1(xl + 30)} ${r1(level + 9)}h26M${r1(xl + 80)} ${r1(level + 14)}h34" style="fill:none;stroke:${glossOf(col, 55)};stroke-width:2;stroke-linecap:round;opacity:0.7"/>`;
    live.attrs(live.shape('fl:river', 'g', { html: `<g data-narr="river">${html}</g>` }), {});
  }

  animate(st) {
    const live = this.live, g = this.g;
    if (!live || !g) return;
    keep(live, { run: RUN });
    const t = live.t, W = st.W, step = this.stepIndex, pair = step >= 10, b = pair ? step - 10 : step, dry = this._dry();
    const { gy, xp, fy, bed, trH, p } = g;
    const ps = 26;
    // river (s06 only): normal; b2 after rain rises brown, dry months falls low
    if (!pair) {
      const norm = fy + 22, high = fy + 3, low = bed - 9;
      let lv = norm, mud = false;
      if (b === 2 && !dry) { lv = norm + (high - norm) * easeOut((t - 0.8) / 2.6); mud = true; }
      if (b === 2 && dry) lv = norm + (low - norm) * easeOut((t - 0.4) / 2.6);
      this._river(live, Math.round(lv), mud);
    }
    // cloud: full in b0; shrinks in b1; dark rain cloud over the hill in b2 rain; gone in dry months
    // portrait: the cloud sits lower right, so the CO2 / O2 lanes (moved right) pass above it
    const cx = W * 0.84, cy = p ? 0.36 * g.H : 78;
    let cl = '';
    if ((!pair && b <= 1) || (pair && b === 2)) {
      const k = !pair && b === 1 ? 1 - 0.45 * easeOut((t - 0.4) / 2.4) : 1, s0 = p ? 0.55 : 0.66;
      cl = `<g transform="translate(${r1(cx)} ${r1(cy)}) scale(${(k).toFixed(3)}) translate(${r1(-cx)} ${r1(-cy)})">${cloud(cx, cy, s0)}</g>`;
    }
    if (!pair && b === 2 && !dry) cl = cloud(W * (p ? 0.36 : 0.44), p ? 0.15 * g.H : 78, p ? 0.8 : 0.95);
    live.attrs(live.shape('fl:cloud', 'g', { html: `<g data-narr="cloud">${cl}</g>` }), {});
    // forest flows: CO2 into the crowns, O2 out (same arc, 48 px apart), vapour rising from the crowns
    const flows = (!pair && b <= 1) || (pair && b === 2);
    const arc = [[W * (p ? 0.8 : 0.66), p ? 14 : 22], [W * (p ? 0.68 : 0.6), p ? 58 : 66], [W * (pair ? 0.4 : 0.46), gy - trH * 0.68]];
    const thin = !pair && b === 1;
    if (flows) {
      tokenRun(live, 'fl:co2', arc, 'CO2', thin ? 1 : 2, { narr: 'co2-o2', W, size: ps, offset: 34, period: 5, focus: true, alpha: thin ? 0.55 : 1 });
      tokenRun(live, 'fl:o2', [...arc].reverse(), 'O2', thin ? 1 : 2, { narr: 'co2-o2', W, size: ps, offset: 34, period: 5, delay: -2.5, focus: true, alpha: thin ? 0.55 : 1 });
      riseUp(live, 'fl:vap', W * (pair ? 0.15 : 0.2), gy - trH * 0.98, { narr: 'vapour', w: thin ? 30 : 90, n: thin ? 1 : 3, h: thin ? 30 : (p ? 40 : 50) });
    }
    // b1: sunlight on the bare soil, a bigger share turning back
    if (!pair && b === 1) {
      sunBand(live, 'fl:sun', [p ? 60 : 52, p ? 60 : 50], [W * 0.3, gy - 2], { n: 8, w: p ? 70 : 60, reflect: 0.5, surfaceY: gy - 2, glow: 'share', narr: { band: 'albedo', reflected: 'albedo', absorbed: 'albedo' } });
    }
    // b2 after rain: rain on the bare hill, brown run off down the slope into the river
    if (!pair && b === 2 && !dry) {
      rainFall(live, 'fl:rain', { x: W * (p ? 0.2 : 0.3), y: (p ? 0.15 * g.H : 78) + 8, w: W * (p ? 0.22 : 0.3), h: gy - (p ? 0.15 * g.H : 78) - 14 }, { n: 16, narr: 'rain' });
      this._sheet(live, t, [[W * 0.3, gy - 3], [xp - 4, gy - 2], [(xp + g.xf) / 2, (gy + fy) / 2 + 6], [g.xf, fy], [g.xf + 14, fy + 14]]);
    }
    if (step === 3) this._life(t);
    void runOff; void clamp01; void grow;
  }

  /** b2 run off: a sheet of muddy water lying on the bare slope, thin at the top and thicker down the slope, its head
   *  spreading down to the river; light streaks slide downhill and the foot splashes into the river. */
  _sheet(live, t, P) {
    const seg = [], N = 28;
    let tot = 0;
    for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); seg.push(l); tot += l; }
    const at = (s) => { let k = 0; while (k < seg.length - 1 && s > seg[k]) { s -= seg[k]; k++; } const u = Math.min(1, s / seg[k]); return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u]; };
    const reach = 0.06 + 0.94 * easeOut((t - 0.5) / 1.6), top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * reach, [x, y] = at(u * tot), th = 7 + 15 * u + 2.2 * Math.sin(u * 64 - t * 9);
      top.push([x, y - th]); bot.push([x, y + 3]);
    }
    // a wide brown sheet hugging the slope: wavy rippled top, no centre line (a centre line made it read as a pipe)
    const col = Cast.mixc(L.soil, L.water, 84), edge = top.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L');
    let html = `<defs><linearGradient id="flSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(col, 82)}"/><stop offset="0.5" style="stop-color:${col}"/><stop offset="1" style="stop-color:${shade(col, 74)}"/></linearGradient></defs>`
      + `<path d="${poly([...top, ...[...bot].reverse()])}" style="fill:url(#flSh);stroke:${shade(col, 60)};stroke-width:2;stroke-linejoin:round;opacity:0.94"/>`
      + `<path d="M${edge}" style="fill:none;stroke:${glossOf(col, 62)};stroke-width:2;stroke-linecap:round;opacity:0.9"/>`;
    // ripples: short curved flow lines that slide down the sheet (spacing 22 px along the slope)
    let rp = '';
    for (let s = (t * 70) % 22; s < tot * reach - 8; s += 22) {
      const k = s / tot, [x, y] = at(s), [x2, y2] = at(Math.min(tot, s + 12)), th = 7 + 15 * k, yy = y - th * (0.35 + 0.3 * ((Math.round(s / 22) % 2)));
      rp += `M${r1(x)} ${r1(yy)}Q${r1((x + x2) / 2)} ${r1(yy - 3 + (y2 - y) / 2)} ${r1(x2)} ${r1(yy + (y2 - y))}`;
    }
    html += `<path d="${rp}" style="fill:none;stroke:${glossOf(col, 45)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`;
    if (reach > 0.95) {
      // the foot pours into the river: two splash rings that widen and fade
      const [fx, fy] = P[P.length - 1];
      for (let k = 0; k < 2; k++) {
        const ph = ((t * 0.9) + k * 0.5) % 1;
        html += `<ellipse cx="${r1(fx + 10)}" cy="${r1(fy - 6)}" rx="${r1(8 + ph * 22)}" ry="${r1(3 + ph * 5)}" style="fill:none;stroke:${glossOf(col, 45)};stroke-width:2.2;opacity:${r1((1 - ph) * 90) / 100}"/>`;
      }
    }
    live.attrs(live.shape('fl:sheet', 'g', { html: `<g data-narr="runoff">${html}</g>` }), {});
  }
}
