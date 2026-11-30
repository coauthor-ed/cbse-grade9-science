// FourQuestionsScene - blk-l10-s12, 6 beats: one small picture per question, each the module's own cast look.
// Step 0 a warm Arabian Sea gives off vapour; a tower cloud moves over India (Survey of India layer, credit shown);
//        one region tinted flood blue, one dry brown.
// Step 1 a hill with its forest cleared to stumps: rain runs off the bare slope, brown with soil, and the river rises
//        (focus ids hill, river from the block text).
// Step 2 a glacier melts and shrinks up its valley; at a coast the sea level rises up to the town.
// Step 3 CO2 pills drop into the sea and dissolve; the strip marker slides to more acidic; plankton and coral fade.
// Step 4 the globe: sunlight flows in and heat flows out (one way); water, carbon, nitrogen and oxygen tokens go round.
// Step 5 a meal of roti and dal: CO2 from the air into a wheat ear into the roti; nitrogen from the air into moong
//        root nodules into the dal; then a gas stove puffs CO2 and a fertiliser sack is tagged extra.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import {
  RUN, COL, sky, sun, cloud, tag, pill, globe, loadGlobe, loadIndia, indiaInset, riseUp, rainFall, flowDown,
  energyStream, tokenLoop, tokenRun, co2Out, acidStrip, school, easeOut, clamp01,
} from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3, 4, 5].map((i) => [{ idx: i, dwellMs: null }]);
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;
const f1 = (v) => (+v).toFixed(1);
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
// a flood region in the east (Bihar to Assam) and the Thar for drought (outlines [lon, lat])
const FLOOD = [[83.6, 27.2], [86.5, 27.0], [89.5, 26.6], [92.5, 27.2], [95.6, 27.9], [95.4, 26.0], [92.0, 25.3], [89.0, 25.4], [86.0, 25.0], [84.0, 25.6]];
const CLIP = (W, H, id) => `<defs><clipPath id="${id}"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs>`;

export class FourQuestionsScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 360;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 340;
  static CONTROLS = [];
  static ARIA_LABEL = 'Six small pictures, one per question. A warm Arabian Sea gives off vapour and a tall cloud moves over India, with floods in one region and drought in another. A hill cleared of forest sheds brown run off and the river rises. A glacier melts and the sea rises up a coast to a town. Carbon dioxide dissolves in the sea, the water turns more acidic and plankton and coral fade. The globe with sunlight flowing in, heat flowing out and water, carbon, nitrogen and oxygen going round. A meal of roti and dal with carbon from the air reaching the roti through wheat and nitrogen reaching the dal through moong root nodules, a gas stove and a fertiliser sack as extra sources.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 340 : 360; }

  async setup() {
    this.india = null; this.geo = null;
    const late = new Promise((r) => setTimeout(() => r(null), 3000));
    try { this.india = await Promise.race([loadIndia(), late]); } catch (_) { this.india = null; }
    await super.setup();
    loadGlobe().then((g) => { this.geo = g; if (this._step() === 4 && this.sv) { this.repaint(); this.play(RUN); } }).catch(() => {});
    if (!this.india) this._retry(0);
  }
  _retry(i) {
    if (i > 6 || this.india) return;
    setTimeout(async () => {
      try { this.india = await loadIndia(); } catch (_) { this.india = null; }
      if (this.india && this.root?.isConnected !== false) { if (this._step() === 0) { this.repaint(); this.play(RUN); } } else this._retry(i + 1);
    }, 600 * (i + 1));
  }
  enter() { this.play(RUN); }
  busy() { return false; }
  _step() { return Math.max(0, Math.min(5, this.stepIndex | 0)); }

  paint(st) {
    const s = this._step(), W = st.W, H = st.H;
    const body = [this._monsoon, this._hill, this._ice, this._reef, this._globe, this._meal][s].call(this, st);
    return { svg: CLIP(W, H, `fqClip${s}`) + `<g clip-path="url(#fqClip${s})">${body}</g>` };
  }

  // ---- 0 monsoon ---------------------------------------------------------------------------------------
  _monsoon(st) {
    const W = st.W, H = st.H, box = { x: 0, y: 0, w: W, h: H };
    this.v = null;
    const inner = (v) => {
      this.v = v;
      const c = v.at([64.5, 15]), c2 = v.at([71, 11]);
      const rx = Math.abs(v.at([73, 15])[0] - c[0]), ry = Math.abs(v.at([64.5, 21])[1] - c[1]);
      return `<defs><radialGradient id="fqWarm"><stop offset="0" style="stop-color:${COL.warm};stop-opacity:0.5"/><stop offset="1" style="stop-color:${COL.warm};stop-opacity:0"/></radialGradient></defs>`
        + `<g data-narr="sea"><ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(rx)}" ry="${f1(ry)}" style="fill:url(#fqWarm)"/>`
        + `<ellipse cx="${f1(c2[0])}" cy="${f1(c2[1])}" rx="${f1(rx * 0.6)}" ry="${f1(ry * 0.5)}" style="fill:url(#fqWarm);opacity:0.7"/></g>`;
    };
    return indiaInset(this.india, box, {
      extent: [[56, 6], [97, 33]], inner,
      regions: [{ points: FLOOD, tone: 'var(--sim-series-1)', alpha: 0.7, narr: 'monsoon', id: 'fl' }, { name: 'thar', tone: 'var(--sim-strata-2)', alpha: 0.8, narr: 'monsoon', id: 'dr' }],
    });
  }

  // ---- 1 cleared hill, river ---------------------------------------------------------------------------------
  _hill(st) {
    // the ForestLedger hill (one world): far green range behind, the hill top with its forest cleared to stumps and
    // its soil cut in front, a bare slope down to the river bank at the right
    const W = st.W, H = st.H, p = st.portrait, LD = Cast.LAND;
    const gy = Math.round(H * (p ? 0.5 : 0.52)), xp = Math.round(W * 0.5), xf = Math.round(W * (p ? 0.68 : 0.7)), fy = Math.round(H * 0.8), bed = H - 12, trH = p ? 86 : 96;
    const bank = [[xf, fy], [xf + 16, fy + 22], [xf + 32, bed], [W + 12, bed]];
    this.R = { W, H, gy, xp, xf, fy, bed, bank };
    const hc = Cast.mixc(LD.pine, COL.skyLow, 58), P = (pts) => 'M' + pts.map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L');
    let q = `<defs><linearGradient id="fqHill" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" style="stop-color:${glossOf(hc, 70)}"/><stop offset="0.45" style="stop-color:${hc}"/><stop offset="1" style="stop-color:${shade(hc, 78)}"/></linearGradient>`
      + `<linearGradient id="fqSoil1" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" style="stop-color:${glossOf(LD.soil, 80)}"/><stop offset="0.5" style="stop-color:${LD.soil}"/><stop offset="1" style="stop-color:${shade(LD.soil, 72)}"/></linearGradient></defs>`;
    q += sky({ W, horizon: H, id: 'fqs1' });
    const hp = [[-12, gy + 2], [W * 0.06, gy - trH * 0.7], [W * 0.2, gy - trH * 1.18], [W * 0.34, gy - trH * 0.86], [W * 0.46, gy - trH * 1.02], [W * 0.64, gy - trH * 0.5], [W * 0.8, fy - 30], [W + 12, fy - 18], [W + 12, gy + 4]];
    q += `<g class="ec-land" data-narr="hill"><path d="${Cast.smooth(hp, true)}" style="fill:url(#fqHill);stroke:${shade(hc, 62)};stroke-width:2.4"/>`
      + `<path d="M${f1(W * 0.46)} ${f1(gy - trH * 1.02)}L${f1(W * 0.64)} ${f1(gy - trH * 0.5)}L${f1(W * 0.8)} ${f1(fy - 30)}L${f1(W + 12)} ${f1(fy - 18)}L${f1(W + 12)} ${f1(gy + 4)}L${f1(W * 0.6)} ${f1(gy + 4)}Q${f1(W * 0.52)} ${f1(gy - trH * 0.5)} ${f1(W * 0.46)} ${f1(gy - trH * 1.02)}Z" style="fill:${shade(hc, 84)};opacity:0.75"/>`
      + `<path d="M${f1(W * 0.06)} ${f1(gy - trH * 0.7)}L${f1(W * 0.2)} ${f1(gy - trH * 1.18)}M${f1(W * 0.34)} ${f1(gy - trH * 0.86)}L${f1(W * 0.46)} ${f1(gy - trH * 1.02)}" style="fill:none;stroke:${glossOf(hc, 45)};stroke-width:3.2;stroke-linecap:round;opacity:0.9"/></g>`;
    // the bare slope from the hill top to the river bank, soil below
    const slope = [[xp - 2, gy], [(xp + xf) / 2, (gy + fy) / 2 + 6], [xf, fy]], bare = Cast.mixc(LD.soil, LD.sand, 70);
    q += `<g class="ec-land" data-narr="hill"><path d="${P([[xp - 2, gy - 2], ...slope, ...bank, [W + 12, H + 4], [xp - 2, H + 4]])}Z" style="fill:url(#fqSoil1);stroke:${shade(LD.soil, 60)};stroke-width:2.4"/>`
      + `<path d="${P(slope)}" style="fill:none;stroke:${bare};stroke-width:8;stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path d="${P(slope.map((q2) => [q2[0], q2[1] - 3]))}" style="fill:none;stroke:${glossOf(LD.sand, 60)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`
      + `<path d="${P(bank)}" style="fill:none;stroke:${shade(LD.soil, 55)};stroke-width:3;stroke-linejoin:round"/></g>`;
    // the hill top: a few trees left at the back, the rest cut to stumps; its soil cut with roots in front
    const at = {};
    const fo = Cast.forest(4, gy, xp - 10, trH, { seed: 3, cleared: 0.75, at });
    const xs = [...(at.trees ?? []), ...(at.stumps ?? [])].map((q2) => q2.x).filter((x, i, a) => a.indexOf(x) === i);
    q += Cast.rootCut(-12, gy + 4, xp + 10, H - gy, { cleared: 0.75, xs, id: 'fqr', narr: 'hill' });
    q += `<rect x="-12" y="${gy - 3}" width="${xp + 10}" height="9" rx="4" style="fill:${bare};stroke:${shade(LD.soil, 65)};stroke-width:2"/>`;
    q += `<g data-narr="hill">${fo}</g>`;
    this.R.stumps = at.stumps ?? [];
    return q;
  }

  // ---- 2 glacier and coast ----------------------------------------------------------------------------------
  _ice(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const gw = p ? W * 0.44 : W * 0.38;
    this.I = { gw, gh: H * 0.7, cx: p ? W * 0.3 : W * 0.34, cw: W - (p ? W * 0.3 : W * 0.34) };
    let q = sky({ W, horizon: H, id: 'fqs2' });
    // a sea strip under the glacier valley, its meltwater runs into it
    const sy = H * 0.8;
    q += `<defs><linearGradient id="fqSea2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${COL.sea}"/></linearGradient></defs>`
      + `<rect data-narr="ice" x="0" y="${f1(sy)}" width="${f1(this.I.cx + 20)}" height="${f1(H - sy)}" style="fill:url(#fqSea2)"/>`
      + `<path d="M0 ${f1(sy)}Q${f1(gw * 0.3)} ${f1(sy - 4)} ${f1(gw * 0.6)} ${f1(sy)}T${f1(this.I.cx + 20)} ${f1(sy)}" style="fill:none;stroke:${glossOf(COL.seaLit, 35)};stroke-width:4;stroke-linecap:round"/>`;
    this.I.sy = sy;
    // the mountain the glacier lies on: lit left face, shade right face, rim, rock lines; snow cap on the top
    const LD = Cast.LAND, rock = Cast.mixc(LD.rock, LD.stone, 45), pk = [W * (p ? 0.22 : 0.19), H * 0.07], x1 = this.I.cx + (p ? 24 : 34);
    const base = [[-14, sy + 2], [-14, H * 0.34], [W * 0.05, H * 0.27], [pk[0] - W * 0.06, H * 0.16], pk, [pk[0] + W * 0.07, H * 0.19], [x1 - W * 0.06, H * 0.42], [x1, sy + 2]];
    const ridge = [pk, [pk[0] + W * 0.03, H * 0.32], [pk[0] + W * 0.09, H * 0.55], [pk[0] + W * 0.12, sy + 2]];
    const pl = (A) => A.map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L');
    this.I.pk = pk;
    // drawn on the live layer over the coast's left edge (see _iceLive)
    let m = `<g class="ec-land" data-narr="ice"><path d="M${pl(base)}Z" style="fill:${glossOf(rock, 82)};stroke:${shade(rock, 55)};stroke-width:3;stroke-linejoin:round"/>`
      + `<path d="M${pl([...ridge, ...base.slice(5).reverse()])}Z" style="fill:${shade(rock, 78)}"/>`
      + `<path d="M${f1(W * 0.03)} ${f1(H * 0.4)}l${f1(W * 0.04)} ${f1(H * 0.12)}M${f1(W * 0.27)} ${f1(H * 0.5)}l${f1(W * 0.02)} ${f1(H * 0.14)}M${f1(W * 0.06)} ${f1(H * 0.62)}l${f1(W * 0.05)} ${f1(H * 0.08)}" style="fill:none;stroke:${shade(rock, 62)};stroke-width:2.4;stroke-linecap:round;opacity:0.7"/>`
      + `<path d="M${pl([[W * 0.05, H * 0.27], [pk[0] - W * 0.06, H * 0.16], pk])}" style="fill:none;stroke:${glossOf(rock, 55)};stroke-width:3.4;stroke-linecap:round"/>`;
    // snow cap: lumpy lower edge, blue shade side right of the ridge
    const cap = [[W * 0.03, H * 0.29], [pk[0] - W * 0.06, H * 0.16], pk, [pk[0] + W * 0.07, H * 0.19], [pk[0] + W * 0.1, H * 0.25], [pk[0] + W * 0.06, H * 0.27], [pk[0] + W * 0.02, H * 0.24], [pk[0] - W * 0.03, H * 0.29], [pk[0] - W * 0.09, H * 0.27], [W * 0.05, H * 0.33]];
    m += '</g>';
    // the snow cap goes on over the ice tongue's head (live layer, after the tongue)
    this.I.cap = `<g class="ec-land" data-narr="ice"><path d="${Cast.smooth(cap, true)}" style="fill:${LD.snow};stroke:${shade(LD.snowShade, 70)};stroke-width:2.4"/>`
      + `<path d="M${pl([pk, [pk[0] + W * 0.07, H * 0.19], [pk[0] + W * 0.1, H * 0.25], [pk[0] + W * 0.06, H * 0.27], [pk[0] + W * 0.025, H * 0.23]])}Z" style="fill:${LD.snowShade};opacity:0.85"/></g>`;
    this.I.mtn = m;
    // the sea level at the start (the dashed mark the water rises above)
    this.I.sea0 = Cast.landscape({ kind: 'coast', x: this.I.cx, y: H * 0.28, w: this.I.cw + 10, h: H * 0.72 + 4, id: 'fqc0', level: 0.1, seed: 2 }).seaY;
    return q;
  }

  // ---- 3 the sea turns acidic ----------------------------------------------------------------------------------
  _reef(st) {
    const W = st.W, H = st.H, p = st.portrait, sy = p ? 120 : 112, fl = H - 22;
    this.F = { sy, fl };
    let s = `<defs><linearGradient id="fqW3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="0.55" style="stop-color:color-mix(in oklab, ${COL.seaLit} 45%, ${COL.sea})"/><stop offset="1" style="stop-color:${COL.sea}"/></linearGradient></defs>`
      + sky({ W, horizon: sy + 4, id: 'fqs3' }) + `<rect x="0" y="${sy}" width="${W}" height="${H - sy}" style="fill:url(#fqW3)"/>`;
    let sh = '';
    for (let i = 0; i < 5; i++) { const x = W * (0.06 + i * 0.2); sh += `M${f1(x)} ${sy}L${f1(x + 30)} ${sy}L${f1(x + 74)} ${f1(fl - 30)}L${f1(x + 38)} ${f1(fl - 30)}Z`; }
    s += `<path d="${sh}" style="fill:${glossOf(COL.seaLit, 40)};opacity:0.18"/>`;
    let wv = `M0 ${sy}`; for (let x = 0; x <= W; x += 20) wv += `Q${x + 10} ${sy - 5} ${x + 20} ${sy}`;
    s += `<path d="${wv}" style="fill:none;stroke:${glossOf(COL.seaLit, 30)};stroke-width:4;stroke-linecap:round"/>`;
    const sand = 'var(--sim-strata-1)';
    s += `<path d="M0 ${fl}Q${W * 0.3} ${fl - 10} ${W * 0.6} ${fl - 2}T${W} ${fl - 4}L${W} ${H}L0 ${H}Z" style="fill:${sand};stroke:${shade(sand, 60)};stroke-width:2.5"/>`;
    // portrait: the strip sits right, so the CO2 lane (left) never passes between its two end tags
    // (252 wide: the two two-line end tags, 118 each, sit side by side without touching)
    this.F.strip = p ? { x: W - 268, y: 58, w: 252 } : { x: W * 0.46, y: 56, w: W * 0.5 };
    s += acidStrip(this.F.strip.x, this.F.strip.y, this.F.strip.w, { part: 'strip', id: 'fqac', narr: 'plankton' });
    return s;
  }

  // ---- 4 one Earth system ----------------------------------------------------------------------------------------
  _globe(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const O = { cx: W * 0.5, cy: H * (p ? 0.56 : 0.55), r: p ? 92 : 104 };
    this.O = O;
    let q = `<defs><radialGradient id="fqSpace" cx="0.3" cy="0.3" r="0.9"><stop offset="0" style="stop-color:color-mix(in oklab, ${COL.night} 78%, ${COL.skyTop})"/><stop offset="1" style="stop-color:${shade(COL.night, 70)}"/></radialGradient>`
      + `<radialGradient id="fqSea4" cx="0.36" cy="0.32" r="0.8"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${COL.sea}"/></radialGradient></defs>`
      + `<rect width="${W}" height="${H}" style="fill:url(#fqSpace)"/>` + Cast.stars(0, 0, W, H, 30, 4);
    q += sun(p ? 34 : 44, p ? 34 : 44, p ? 22 : 28, { glow: false });
    q += this.geo ? `<g data-narr="globe">${globe(this.geo, { cx: O.cx, cy: O.cy, r: O.r, lat: 12, lon: 60 }).svg}</g>`
      : `<circle data-narr="globe" cx="${f1(O.cx)}" cy="${f1(O.cy)}" r="${O.r}" style="fill:url(#fqSea4);stroke:${COL.rim};stroke-width:3"/>`;
    return q;
  }

  // ---- 5 your meal --------------------------------------------------------------------------------------------------
  _meal(st) {
    // above ground: wheat (left), a kitchen counter with the stove at the back and the meal in front (middle), moong
    // (right); the soil below holds only the roots. The sack stands on the ground at the left edge.
    const W = st.W, H = st.H, p = st.portrait, G = Math.round(H * (p ? 0.7 : 0.68)), TT = G - (p ? 34 : 40), B = TT - (p ? 62 : 78);
    const M = { G, T: TT, B, wx: W * (p ? 0.2 : 0.17), wh: p ? 96 : 112, mx: W * (p ? 0.89 : 0.88), mh: p ? 54 : 62, px: W * 0.47, py: TT - (p ? 24 : 30), ps: p ? 0.56 : 0.8,
      cx0: W * 0.27, cx1: W * (p ? 0.79 : 0.8), sx: W * 0.7, sy: B + (p ? 18 : 22), ss: p ? 0.82 : 1.15, kx: W * 0.055, ky: G + 1, ks: p ? 0.46 : 0.58 };
    this.M = M;
    let q = sky({ W, horizon: G + 4, id: 'fqs5' });
    q += `<g data-narr="soil">${Cast.soilBox(-4, G, W + 8, H - G + 4, { id: 'fqsoil' })}</g>`;
    q += `<g data-narr="carbon">${Cast.wheat(M.wx, G + 2, M.wh, { ripe: 1 })}${Cast.wheat(M.wx + (p ? 18 : 22), G + 3, M.wh * 0.86, { ripe: 1 })}</g>`;
    const at = {};
    q += `<g data-narr="nitrogen">${Cast.moong(M.mx, G + 2, M.mh, { nodules: 5, nodSize: 1.3, at })}</g>`;
    this.nod = at.nodules && at.nodules[0] ? at.nodules[0] : { x: M.mx, y: G + 30 };
    // the kitchen counter on the ground: a stone top seen a little from above (lit back, shade front lip), a front
    // face of plaster with a shelf line, its own ground shadow
    const top = 'var(--sim-strata-1)', face = Cast.mixc('var(--sim-strata-1)', 'var(--sim-strata-3)', 55), d = (p ? 10 : 14);
    q += `<g class="ec-land" data-narr="kitchen">${Cast.shadow((M.cx0 + M.cx1) / 2, G + 2, M.cx1 - M.cx0 + 30)}`
      + `<path d="M${f1(M.cx0)} ${f1(TT)}L${f1(M.cx0 + d)} ${f1(B)}L${f1(M.cx1 - d)} ${f1(B)}L${f1(M.cx1)} ${f1(TT)}Z" style="fill:${glossOf(top, 80)};stroke:${shade(top, 55)};stroke-width:2.4;stroke-linejoin:round"/>`
      + `<path d="M${f1(M.cx0 + d)} ${f1(B + 2)}H${f1(M.cx1 - d)}" style="fill:none;stroke:${glossOf(top, 50)};stroke-width:3;stroke-linecap:round"/>`
      + `<rect x="${f1(M.cx0)}" y="${f1(TT)}" width="${f1(M.cx1 - M.cx0)}" height="${f1(G - TT + 2)}" style="fill:${face};stroke:${shade(face, 55)};stroke-width:2.4"/>`
      + `<rect x="${f1(M.cx0)}" y="${f1(TT)}" width="${f1(M.cx1 - M.cx0)}" height="6" style="fill:${shade(top, 78)}"/>`
      + `<rect x="${f1(M.cx1 - (M.cx1 - M.cx0) * 0.22)}" y="${f1(TT + 6)}" width="${f1((M.cx1 - M.cx0) * 0.22)}" height="${f1(G - TT - 4)}" style="fill:${shade(face, 86)}"/>`
      + `<path d="M${f1(M.cx0 + 12)} ${f1((TT + G) / 2 + 3)}H${f1(M.cx1 - 12)}" style="fill:none;stroke:${shade(face, 68)};stroke-width:2.4;stroke-linecap:round;opacity:0.7"/></g>`;
    q += `<g data-narr="meal">${Cast.meal(M.px, M.py, M.ps)}</g>`;
    this.dal = { x: M.px + 46 * M.ps, y: M.py - 2 * M.ps };
    this.roti = { x: M.px - 40 * M.ps, y: M.py };
    return q;
  }

  // ---- motion --------------------------------------------------------------------------------------------------------
  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const live = this.live;
    if (!st || !live) return;
    const s = this._step(), tt = live.skipping ? 99 : live.t;
    [this._monsoonLive, this._hillLive, this._iceLive, this._reefLive, this._globeLive, this._mealLive][s].call(this, live, st, tt);
    if (!live.skipping && live.t < RUN) live.more();
  }

  _monsoonLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, v = this.v, sz = p ? 20 : 22;
    const at = (ll, fb) => (v ? v.at(ll) : fb);
    const sea = at([64.5, 15], [W * 0.25, H * 0.6]), coast = at([75, 17], [W * 0.5, H * 0.55]);
    riseUp(live, 'fq:vap', sea[0], sea[1] - 6, { w: p ? 70 : 90, h: p ? 60 : 74, n: 3, narr: 'sea' });
    // the tower cloud drifts from over the sea to over the land, then a new one forms (rest: over the coast)
    const u = live.skipping ? 0.7 : ((tt / 6) % 1), k = easeOut(clamp01(u / 0.8));
    const cx = sea[0] + (coast[0] + (p ? 20 : 40) - sea[0]) * k, cy = sea[1] - (p ? 74 : 92) + (coast[1] - sea[1]) * 0.4 * k;
    const a = u < 0.1 ? u / 0.1 : u > 0.9 ? (1 - u) / 0.1 : 1, cs = p ? 0.5 : 0.62;
    live.attrs(live.shape('fq:cl', 'g', { html: cloud(cx, cy, cs, { kind: 'tower', narr: 'monsoon' }) }), { style: `opacity:${a.toFixed(2)}` });
    if (k > 0.6) rainFall(live, 'fq:rain', { x: cx - 40 * cs, y: cy + 2, w: 80 * cs, h: p ? 44 : 56 }, { n: 8, narr: 'monsoon' });
    const fl = at([89, 26.4], [W * 0.8, H * 0.3]), dr = at([71.6, 26.8], [W * 0.5, H * 0.3]);
    let tg = tag(Math.max(64, sea[0] - (p ? 4 : 10)), sea[1] + (p ? 46 : 56), ['warmer', 'sea'], { size: sz, narr: 'sea' });
    tg += tag(Math.min(W - 56, fl[0] + (p ? 4 : 10)), fl[1] - (p ? 46 : 50), 'floods', { size: sz, narr: 'monsoon' });
    tg += tag(Math.max(60, dr[0] - (p ? 30 : 50)), dr[1] - (p ? 52 : 58), 'drought', { size: sz, narr: 'monsoon' });
    live.attrs(live.shape('fq:tags0', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _hillLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, R = this.R, sz = p ? 20 : 22;
    if (!R) return;
    // rain on the bare hill top, a muddy sheet of run off down the slope into the river (as ForestLedger)
    const { gy, xp, xf, fy, bed, bank } = R, cy = p ? 40 : 44;
    live.attrs(live.shape('fq:rc', 'g', { html: cloud(W * (p ? 0.3 : 0.34), cy, p ? 0.7 : 0.82) }), { 'data-narr': 'hill' });
    rainFall(live, 'fq:rain', { x: W * (p ? 0.16 : 0.22), y: cy + 6, w: W * 0.3, h: gy - cy - 20 }, { n: 14, narr: 'hill' });
    this._sheet(live, tt, [[W * 0.3, gy - 3], [xp - 4, gy - 2], [(xp + xf) / 2, (gy + fy) / 2 + 6], [xf, fy], [xf + 14, fy + 14]]);
    // the river: rises fast after the rain, brown with soil; ripples drift downstream (to the right)
    const norm = fy + 22, high = fy + 3, lv = Math.round(norm + (high - norm) * easeOut(clamp01((tt - 0.8) / 2.6)));
    let xl = bank[0][0];
    for (let i = 0; i < bank.length - 1; i++) { const a = bank[i], b = bank[i + 1]; if (lv >= a[1] && lv <= b[1]) { xl = a[0] + (b[0] - a[0]) * ((lv - a[1]) / Math.max(1, b[1] - a[1])); break; } }
    const RP = [[xl, lv], ...bank.filter((q2) => q2[1] > lv), [W + 12, lv]], col = Cast.mixc(Cast.LAND.soil, Cast.LAND.water, 72);
    let rv = `<defs><linearGradient id="fqRv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(col, 70)}"/><stop offset="0.35" style="stop-color:${col}"/><stop offset="1" style="stop-color:${shade(col, 70)}"/></linearGradient></defs>`
      + `<path d="M${RP.map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L')}Z" style="fill:url(#fqRv);stroke:${shade(col, 60)};stroke-width:2"/>`
      + `<path d="M${f1(xl + 4)} ${f1(lv + 1.5)}H${W}" style="fill:none;stroke:${glossOf(col, 40)};stroke-width:3;stroke-linecap:round;opacity:0.9"/>`;
    let rp = '';
    for (let k = 0; k < 6; k++) {
      const span = W - xl - 30, x = xl + 18 + (((tt * 26 + k * span / 6) % span) + span) % span, yy = lv + 8 + (k % 3) * 7;
      rp += `M${f1(x)} ${f1(yy)}q8 -3 16 0t16 0`;
    }
    rv += `<path d="${rp}" style="fill:none;stroke:${glossOf(col, 55)};stroke-width:2.2;stroke-linecap:round;opacity:0.8"/>`;
    live.attrs(live.shape('fq:riv', 'g', { html: rv }), { 'data-narr': 'river' });
    void bed;
    // tags: beside the stumps (above the hill top, right of the cloud) and above the river
    let tg = tag(W * (p ? 0.74 : 0.7), gy - (p ? 70 : 66), ['forest', 'cleared'], { size: sz, narr: 'hill' });
    tg += tag(Math.min(W - 58, (xf + W) / 2 + 10), fy - (p ? 44 : 40), ['river', 'rising'], { size: sz, narr: 'river' });
    live.attrs(live.shape('fq:tags1', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  /** run off: a sheet of muddy water on the bare slope, thin at the top, thicker down; ripples slide down it and the
   *  foot splashes into the river (the ForestLedgerScene look, no centre line, so it never reads as a pipe). */
  _sheet(live, t, P) {
    const seg = [], N = 28, LD = Cast.LAND;
    let tot = 0;
    for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); seg.push(l); tot += l; }
    const at = (s) => { let k = 0; while (k < seg.length - 1 && s > seg[k]) { s -= seg[k]; k++; } const u = Math.min(1, s / seg[k]); return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u]; };
    const reach = 0.06 + 0.94 * easeOut(clamp01((t - 0.5) / 1.6)), top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * reach, [x, y] = at(u * tot), th = 7 + 15 * u + 2.2 * Math.sin(u * 64 - t * 9);
      top.push([x, y - th]); bot.push([x, y + 3]);
    }
    const col = Cast.mixc(LD.soil, LD.water, 84), pl = (A) => A.map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L');
    let html = `<defs><linearGradient id="fqSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${glossOf(col, 82)}"/><stop offset="0.5" style="stop-color:${col}"/><stop offset="1" style="stop-color:${shade(col, 74)}"/></linearGradient></defs>`
      + `<path d="M${pl([...top, ...[...bot].reverse()])}Z" style="fill:url(#fqSh);stroke:${shade(col, 60)};stroke-width:2;stroke-linejoin:round;opacity:0.94"/>`
      + `<path d="M${pl(top)}" style="fill:none;stroke:${glossOf(col, 62)};stroke-width:2;stroke-linecap:round;opacity:0.9"/>`;
    let rp = '';
    for (let s = (t * 70) % 22; s < tot * reach - 8; s += 22) {
      const k = s / tot, [x, y] = at(s), [x2, y2] = at(Math.min(tot, s + 12)), th = 7 + 15 * k, yy = y - th * (0.35 + 0.3 * (Math.round(s / 22) % 2));
      rp += `M${f1(x)} ${f1(yy)}Q${f1((x + x2) / 2)} ${f1(yy - 3 + (y2 - y) / 2)} ${f1(x2)} ${f1(yy + (y2 - y))}`;
    }
    html += `<path d="${rp}" style="fill:none;stroke:${glossOf(col, 45)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/>`;
    if (reach > 0.95) {
      const [fx, fy] = P[P.length - 1];
      for (let k = 0; k < 2; k++) {
        const ph = ((t * 0.9) + k * 0.5) % 1;
        html += `<ellipse cx="${f1(fx + 10)}" cy="${f1(fy - 6)}" rx="${f1(8 + ph * 22)}" ry="${f1(3 + ph * 5)}" style="fill:none;stroke:${glossOf(col, 45)};stroke-width:2.2;opacity:${(Math.round((1 - ph) * 90) / 100).toFixed(2)}"/>`;
      }
    }
    live.attrs(live.shape('fq:sheet', 'g', { html: `<g data-narr="hill">${html}</g>` }), {});
  }

  _iceLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, I = this.I, sz = p ? 20 : 22;
    if (!I) return;
    const u = easeOut(clamp01((tt - 0.5) / 5)), len = Math.round((1 - 0.45 * u) * 50) / 50, lev = Math.round((0.1 + 0.8 * u) * 50) / 50;
    // the coast first (behind), then the glacier valley over its left edge
    const L = Cast.landscape({ kind: 'coast', x: I.cx, y: H * 0.28, w: I.cw + 10, h: H * 0.72 + 4, id: 'fqco', level: lev, seed: 2 });
    live.attrs(live.shape('fq:coast', 'g', { html: L.svg }), { 'data-narr': 'coast' });
    // the sea-level mark: a dashed line at the old level and a striped gauge post the water climbs
    const s0 = I.sea0 ?? L.seaY, gpx = W - (p ? 34 : 44), ink = COL.ink;
    let gm = `<path d="M${f1((L.shoreX ?? I.cx + I.cw * 0.6) - 6)} ${f1(s0)}H${W}" style="fill:none;stroke:${glossOf(COL.seaLit, 25)};stroke-width:3;stroke-dasharray:10 7;stroke-linecap:round"/>`
      + `<rect x="${f1(gpx - 5)}" y="${f1(s0 - 62)}" width="10" height="${f1(H - s0 + 70)}" rx="4" style="fill:var(--sim-bg-surface);stroke:${ink};stroke-width:2.4"/>`;
    for (let k = 0; k < 7; k++) gm += `<rect x="${f1(gpx - 5)}" y="${f1(s0 - 62 + k * 18)}" width="10" height="9" style="fill:var(--sim-bad);opacity:0.85"/>`;
    for (let k = 0; k < 4; k++) gm += `<path d="M${f1(gpx - 11)} ${f1(s0 - k * 18)}h22" style="fill:none;stroke:${ink};stroke-width:${k ? 2 : 3}"/>`;
    // the water in front of the post, so the post shows how high it has risen
    gm += `<rect x="${f1(gpx - 16)}" y="${f1(L.seaY)}" width="32" height="${f1(H - L.seaY)}" style="fill:${COL.sea};opacity:0.55"/>`;
    live.attrs(live.shape('fq:gauge', 'g', { html: gm }), { 'data-narr': 'coast' });
    // the mountain over the coast's left edge, then the ice tongue down its face: white top, blue shade side,
    // crevasses; it shrinks up the mountain and leaves bare rock under a dashed old-ice line
    live.attrs(live.shape('fq:mtn', 'g', { html: I.mtn ?? '' }), { 'data-narr': 'ice' });
    // the head starts under the snow cap (the cap is drawn over it); the tongue bends and its edges bulge in lobes
    const pk = I.pk, top = H * 0.2, low = I.sy - 22, snoutY = top + 30 + (low - top - 30) * len;
    const C = (y) => pk[0] - W * 0.01 + Math.sin((y - top) / (low - top) * 3.4 - 0.4) * W * 0.06;
    const hw = (y) => W * (0.04 + 0.055 * (y - top) / (low - top)) * (1 + 0.1 * Math.sin((y - top) / 11));
    const tongue = (yE) => {
      const N = 24, Lp = [], Rp = [];
      for (let i = 0; i <= N; i++) { const y = top + (yE - top) * i / N; Lp.push([C(y) - hw(y), y]); Rp.push([C(y) + hw(y), y]); }
      const e = Rp[N], b = Lp[N];
      return `M${Lp.map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L')}Q${f1(C(yE))} ${f1(yE + hw(yE) * 0.9)} ${f1(e[0])} ${f1(e[1])}L${[...Rp].reverse().map((q2) => `${f1(q2[0])} ${f1(q2[1])}`).join('L')}Z` + (b ? '' : '');
    };
    const LD = Cast.LAND, iceTop = Cast.mixc(LD.ice, LD.snow, 45), iceSh = Cast.mixc(LD.ice, 'var(--sim-sea-shallow)', 45);
    let gl = `<path d="${tongue(low)}" style="fill:${shade(Cast.mixc(LD.rock, LD.stone, 45), 88)};stroke:${glossOf(LD.ice, 40)};stroke-width:2.4;stroke-dasharray:7 6;opacity:0.9"/>`
      + `<defs><linearGradient id="fqIce" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:${glossOf(iceTop, 70)}"/><stop offset="0.55" style="stop-color:${iceTop}"/><stop offset="1" style="stop-color:${iceSh}"/></linearGradient></defs>`
      + `<path d="${tongue(snoutY)}" style="fill:url(#fqIce);stroke:${shade(iceSh, 62)};stroke-width:2.6;stroke-linejoin:round"/>`;
    let cr = '';
    for (let y = top + 18; y < snoutY - 8; y += 20) { const c = C(y), w = hw(y); cr += `M${f1(c - w * 0.6)} ${f1(y)}q${f1(w * 0.6)} ${f1(5)} ${f1(w * 1.1)} ${f1(-2)}`; }
    gl += `<path d="${cr}" style="fill:none;stroke:${shade(iceSh, 70)};stroke-width:2.2;stroke-linecap:round;opacity:0.8"/>`
      + `<path d="M${f1(C(top + 6) - hw(top + 6) + 4)} ${f1(top + 6)}Q${f1(C((top + snoutY) / 2) - hw((top + snoutY) / 2) + 4)} ${f1((top + snoutY) / 2)} ${f1(C(snoutY) - hw(snoutY) + 6)} ${f1(snoutY - 4)}" style="fill:none;stroke:${glossOf(iceTop, 40)};stroke-width:3;stroke-linecap:round"/>`;
    live.attrs(live.shape('fq:gl', 'g', { html: gl + (I.cap ?? '') }), { 'data-narr': 'ice' });
    const sn = [C(snoutY), snoutY + hw(snoutY) * 0.6];
    flowDown(live, 'fq:melt', [sn, [sn[0] + 8, (sn[1] + I.sy) / 2], [sn[0] + 2, I.sy + 6]], { w: 9, narr: 'ice' });
    let tg = tag(Math.min(W - 62, gpx - (p ? 34 : 40)), s0 - (p ? 96 : 100), ['sea level', 'rising'], { size: sz, narr: 'coast' });
    tg += tag(p ? W * 0.17 : W * 0.15, I.sy + (H - I.sy) / 2 + 2, 'ice melting', { size: sz, narr: 'ice' });
    live.attrs(live.shape('fq:tags2', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _reefLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, F = this.F, sz = p ? 20 : 22;
    if (!F) return;
    const { sy, fl } = F, k = easeOut(clamp01((tt - 1) / 4.5));
    const cx = p ? W * 0.26 : W * 0.24;
    live.attrs(live.shape('fq:coral', 'g', { html: Cast.coral(cx, fl + 4, p ? 0.9 : 1.15, { bleach: Math.round(k * 0.8 * 20) / 20 }) }), { 'data-narr': 'plankton' });
    const pk = live.shape('fq:pk', 'g', { html: school(p ? W * 0.5 : W * 0.5, sy + (p ? 74 : 70), p ? W * 0.46 : W * 0.44, p ? 70 : 80, p ? 5 : 7, 7, { r: [15, 20] }) });
    live.attrs(pk, { 'data-narr': 'plankton', style: `opacity:${f1(1 - 0.45 * k)}` });
    // CO2 pills drop in from the air and dissolve under the surface
    // portrait: one lane at the left, clear of the strip and its end tags
    const lanes = p ? [W * 0.14] : [W * 0.14, W * 0.36];
    let h = '';
    lanes.forEach((x, j) => {
      for (let i = 0; i < 2; i++) {
        const u = live.skipping ? 0.3 + 0.4 * i : (((tt / 3.2 + i * 0.5 + j * 0.25) % 1) + 1) % 1;
        const y = sy - (p ? 50 : 70) + (p ? 120 : 140) * u, a = y < sy ? 1 : clamp01(1 - (y - sy) / 46);
        h += pill('CO2', x + Math.sin(tt + i) * 3, y, { size: 26, alpha: a.toFixed(2) });
      }
    });
    live.attrs(live.shape('fq:dis', 'g', { html: h }), { 'data-narr': 'plankton' });
    const s = F.strip;
    live.attrs(live.shape('fq:mark', 'g', { html: acidStrip(s.x, s.y, s.w, { part: 'pointer', level: 0.3 + 0.45 * k, id: 'fqac', narr: 'plankton' }) }), {});
    let tg = tag(p ? W * 0.8 : W * 0.82, sy + (p ? 138 : 166), 'plankton', { size: sz, narr: 'plankton' });
    tg += tag(cx + (p ? 70 : 96), fl - (p ? 30 : 34), ['coral', 'reef'], { size: sz, narr: 'plankton' });
    live.attrs(live.shape('fq:tags3', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _globeLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, O = this.O, sz = p ? 20 : 22;
    if (!O) return;
    const { cx, cy, r } = O, c45 = Math.SQRT1_2;
    const sx = p ? 34 : 44, sy = p ? 34 : 44;
    energyStream(live, 'fq:en', [[sx + 22, sy + 20], [cx - r * c45 * 0.96, cy - r * c45 * 0.96]], [[cx + r * c45, cy - r * c45], [W - 24, 18]], { w: p ? 26 : 32, narr: { in: 'energy', out: 'energy' } });
    // four loops round the limb: water, carbon, nitrogen, oxygen, each comes back where it started
    const loops = [[180, 'drop'], [128, 'CO2'], [52, 'N2'], [0, 'O2']];
    loops.forEach(([deg, kind], i) => {
      const a = deg * Math.PI / 180, lx = cx + (r + 4) * Math.cos(a), ly = cy + (r + 4) * Math.sin(a), rx = p ? 40 : 48, ry = p ? 28 : 32;
      const pts = []; for (let j = 0; j < 8; j++) { const b = (j / 8) * Math.PI * 2; pts.push([lx + rx * Math.cos(b) * Math.cos(a) - ry * Math.sin(b) * Math.sin(a), ly + rx * Math.cos(b) * Math.sin(a) + ry * Math.sin(b) * Math.cos(a)]); }
      tokenLoop(live, `fq:lp${i}`, pts, kind, 2, { period: 6 + i * 0.7, size: kind === 'drop' || p ? 1 : 0.9, narr: 'cycles', mark: false });
    });
    let tg = p ? tag(W * 0.5, 26, 'sunlight in', { size: sz, narr: 'energy' }) : tag(sx + 150, sy - 6, ['sunlight', 'in'], { size: sz, narr: 'energy' });
    tg += p ? tag(W - 60, 100, 'heat out', { size: sz, narr: 'energy' }) : tag(W - 80, 132, ['heat out', 'to space'], { size: sz, narr: 'energy' });
    const wl = [cx - r - (p ? 50 : 60), cy + (p ? 48 : 56)];
    tg += tag(Math.max(46, wl[0]), wl[1], 'water', { size: sz, narr: 'cycles' });
    live.attrs(live.shape('fq:tags4', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _mealLive(live, st, tt) {
    const W = st.W, H = st.H, p = st.portrait, M = this.M, sz = p ? 20 : 22;
    if (!M) return;
    const ear = [M.wx + M.wh * 0.06, M.G - M.wh * 0.84];
    // CO2: down into the wheat ear, then over to the roti (one smooth path, 2 pills, so none pile up)
    tokenRun(live, 'fq:c', [[M.wx + (p ? 46 : 60), 22], [ear[0] + 10, ear[1] - 12], [ear[0] + 54, ear[1] + 2], [this.roti.x - 30, this.roti.y - 42], [this.roti.x, this.roti.y - 4]], 'CO2', 2, { period: 7, focus: true, narr: 'carbon', W });
    const nd = this.nod;
    tokenRun(live, 'fq:n', [[W - (p ? 40 : 30), 22], [M.mx + (p ? 8 : 30), M.G - 50], [nd.x + 4, nd.y]], 'N2', 2, { period: 5, focus: true, narr: 'nitrogen', W });
    tokenRun(live, 'fq:n2', [[nd.x - 6, nd.y + 4], [nd.x - 40, M.G - 16], [this.dal.x + 40, this.dal.y + 18], [this.dal.x + 4, this.dal.y]], 'NH3', 2, { period: 5, focus: true, narr: 'nitrogen', W });
    // then the extras: a gas stove at the back of the counter puffs CO2; a fertiliser sack on the ground
    const g = easeOut(clamp01((tt - 2.4) / 0.7));
    const fx = M.sx, fy = M.sy, s = M.ss;
    if (g > 0.01) {
      const steel = 'var(--sim-strata-6)', ph = tt * 6;
      let st2 = `<rect x="${f1(fx - 44 * s)}" y="${f1(fy - 22 * s)}" width="${f1(88 * s)}" height="${f1(22 * s)}" rx="${f1(5 * s)}" style="fill:${steel};stroke:${shade(steel, 60)};stroke-width:2.5"/>`
        + `<rect x="${f1(fx - 40 * s)}" y="${f1(fy - 20 * s)}" width="${f1(80 * s)}" height="${f1(4 * s)}" rx="2" style="fill:${glossOf(steel, 50)}"/>`
        + `<ellipse cx="${f1(fx)}" cy="${f1(fy - 24 * s)}" rx="${f1(20 * s)}" ry="${f1(5 * s)}" style="fill:${shade(steel, 80)};stroke:${shade(steel, 55)};stroke-width:2"/>`;
      for (let i = 0; i < 5; i++) {
        const x = fx - 14 * s + i * 7 * s, hgt = (9 + 3 * Math.sin(ph + i * 1.3)) * s;
        st2 += `<path d="M${f1(x - 3 * s)} ${f1(fy - 25 * s)}Q${f1(x)} ${f1(fy - 25 * s - hgt * 1.4)} ${f1(x + 3 * s)} ${f1(fy - 25 * s)}Z" style="fill:var(--sim-series-1);stroke:${shade('var(--sim-series-1)', 60)};stroke-width:1.2"/>`;
      }
      live.attrs(live.shape('fq:stove', 'g', { html: st2 }), { 'data-narr': 'extra', style: `opacity:${g.toFixed(2)}` });
      live.attrs(live.shape('fq:sack', 'g', { html: Cast.sack(M.kx, M.ky, M.ks) }), { 'data-narr': 'extra', transform: `translate(${f1(M.kx)} ${f1(M.ky)}) scale(${g.toFixed(3)}) translate(${f1(-M.kx)} ${f1(-M.ky)})` });
      if (g > 0.9) co2Out(live, 'fq:puff', fx + 6, fy - 40 * s, { n: 1, h: p ? 40 : 46, dir: [0.5, -1], period: 2.8, narr: 'extra' });
    }
    let tg = '';
    if (g > 0.5) {
      // above the sack, left of the wheat and the CO2 lane
      tg += tag(p ? 44 : 46, M.ky - 84 * M.ks - 16, 'extra', { size: sz, narr: 'extra' });
    }
    live.attrs(live.shape('fq:tags5', 'g', { html: tg }), { 'data-narr': 'tags' });
  }
}
