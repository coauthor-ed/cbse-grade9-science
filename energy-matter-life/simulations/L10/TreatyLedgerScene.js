// TreatyLedgerScene - blk-l10-s08, 3 beats.
// Step 0 the Earth seen from below the south pole: the ozone layer as a pale violet shell, the thin patch over
//        Antarctica closing slowly; an old fridge and a spray can (CFC sources) dim out. Montreal Protocol.
// Step 1 the town of the ocean slide: CO2 pills rise from many sources at once (power station, factory, cars, a
//        kitchen fire, a wheat field) against the two small dim CFC sources at the side. Kyoto, Paris: less successful.
// Step 2 six drawn action pictures (solar and wind, planting a tree, a closed tap, moong and wheat fields, recycling
//        bins, a switched-off fan) light in turn; one Mission LiFE tag.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { RUN, COL, sky, tag, globe, ozoneShell, loadGlobe, co2Out, smoke, easeOut, clamp01 } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
`;
const f1 = (v) => (+v).toFixed(1);
const DIMSTYLE = 'filter:grayscale(0.85) contrast(0.7);opacity:0.45';
// the six action pictures: label and what to draw (local tile frame 186 x 164, ground at 132)
const ACTS = [
  ['Solar and wind', 'solar'], ['Plant trees', 'plant'], ['Save water', 'water'],
  [['Sustainable', 'farming'], 'farm'], ['Recycle', 'recycle'], ['Save energy', 'switch'],
];
const TW = 186, TH = 164, TG = 132;
// portrait tile labels: two words, one line, fit a 119 px tile at 16.5 px
const PSHORT = ['Sun, wind', 'Plant trees', 'Save water', 'Good farming', 'Recycle', 'Switch off'];

export class TreatyLedgerScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static WIDTH = 580;
  static HEIGHT = 380;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 420;
  static CONTROLS = [];
  static ARIA_LABEL = 'The Earth seen from below the south pole with its ozone layer: the thin patch over Antarctica slowly closes while an old fridge and a spray can, sources of CFCs, fade out (the Montreal Protocol). A town where carbon dioxide rises from a power station, a factory, cars, a kitchen fire and a field at once, beside two small CFC sources (the Kyoto Protocol and the Paris Agreement, less successful). Six things people can do light up in turn: solar and wind, planting trees, saving water, sustainable farming, recycling and switching off.';

  css() { return CSS; }
  // portrait: b0 has the longest text above it, so its stage is the shortest (the host fits it under the text)
  stageHeight(st) { return st.portrait ? [350, 372, 262][this._step()] : 380; }

  async setup() {
    this.sprites = Cast.spriteLayer(this);
    this.geo = null;
    await super.setup();
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }
  repaint() {
    super.repaint();
    if (!this.sprites) return;
    if (this._step() === 2 && this.kids) this.sprites.paint((ctx, c) => this.kids.forEach((k) => Cast.person(ctx, c, { x: k.x, y: k.y }, 'child', { h: k.h, facing: 1 })));
    else this.sprites.clear();
  }
  _step() { return Math.max(0, Math.min(2, this.stepIndex | 0)); }

  paint(st) {
    const s = this._step();
    this.kids = null;
    if (s === 0) return { svg: this._ozone(st) };
    if (s === 1) return { svg: this._town(st) };
    return { svg: this._actions(st) };
  }

  // ---- step 0: the globe from below the south pole --------------------------------------------------
  _ozone(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const O = p ? { cx: W / 2, cy: 102, r: 84 } : { cx: 196, cy: H / 2 + 2, r: 140 };
    this.O = O;
    let q = `<defs><clipPath id="tlClip0"><rect width="${W}" height="${H}" rx="16"/></clipPath>`
      + `<radialGradient id="tlSpace" cx="0.32" cy="0.3" r="0.9"><stop offset="0" style="stop-color:color-mix(in oklab, ${COL.night} 78%, ${COL.skyTop})"/><stop offset="1" style="stop-color:${shade(COL.night, 70)}"/></radialGradient>`
      + `<radialGradient id="tlSea0" cx="0.36" cy="0.32" r="0.8"><stop offset="0" style="stop-color:${COL.seaLit}"/><stop offset="1" style="stop-color:${COL.sea}"/></radialGradient></defs>`
      + `<g clip-path="url(#tlClip0)"><rect data-narr="space" width="${W}" height="${H}" style="fill:url(#tlSpace)"/>` + Cast.stars(0, 0, W, H, 34, 7);
    if (this.geo) {
      const G = globe(this.geo, { cx: O.cx, cy: O.cy, r: O.r, lat: -90, lon: 0 });
      this.G = G;
      q += `<g data-narr="globe">${G.svg}</g>`;
      // Antarctica is ice, not green: repaint the land south of 60 S in snow white with a blue shade side and a rim
      if (G._oz && this.geo.land) {
        const { d3, d } = G._oz, LD = Cast.LAND, land = d(this.geo.land), cap = d(d3.geoCircle().center([0, -90]).radius(30).precision(2)());
        q += `<defs><clipPath id="tlAnt"><path d="${cap}"/></clipPath><radialGradient id="tlIce" cx="0.4" cy="0.38" r="0.6"><stop offset="0" style="stop-color:${LD.snow}"/><stop offset="0.7" style="stop-color:${Cast.mixc(LD.snow, LD.ice, 60)}"/><stop offset="1" style="stop-color:${LD.snowShade}"/></radialGradient></defs>`
          + `<g data-narr="antarctica" clip-path="url(#tlAnt)"><path d="${land}" transform="translate(0 3)" style="fill:${shade(LD.snowShade, 70)}"/>`
          + `<path d="${land}" style="fill:url(#tlIce);stroke:${shade(LD.snowShade, 62)};stroke-width:1.8;stroke-linejoin:round"/>`
          + `<path d="${land}" transform="translate(-1.4 -1.4)" style="fill:none;stroke:${glossOf(LD.snow, 40)};stroke-width:1.4;opacity:0.8"/></g>`;
      }
    } else {
      this.G = null;
      q += `<circle data-narr="globe" cx="${O.cx}" cy="${O.cy}" r="${O.r}" style="fill:url(#tlSea0);stroke:${COL.rim};stroke-width:3"/>`;
    }
    return q + '</g>';
  }

  // ---- step 1: the town, CO2 from many sources ------------------------------------------------------
  _townLay(st) {
    const W = st.W, p = st.portrait;
    // x as shares of W (the host gives about 544-590, portrait 340-380); powerStation and car take a centre x
    return p
      ? { P: 296, rise: 1.15, station: [W * 0.17, 0.46], factory: [W * 0.45, 0.37], cars: [[W * 0.7, 0.38]], house: [W * 0.85, 0.34], fire: [W * 0.95, 0.24], field: [W * 0.74, 296 - 62, W * 0.26 - 4, 50], inset: [W - 96, 8, 88, 88], tg: [W * 0.36, 52], sz: 18 }
      : { P: 300, rise: 1, station: [W * 0.15, 0.6], factory: [W * 0.37, 0.5], cars: [[W * 0.56, 0.48]], house: [W * 0.68, 0.46], fire: [W * 0.755, 0.32], field: [W * 0.8, 300 - 60, W * 0.2 - 6, 68], inset: [W - 112, 8, 104, 96], tg: [W * 0.42, 52], sz: 22 };
  }
  _town(st) {
    const W = st.W, H = st.H, A = this._townLay(st), P = A.P;
    this.T = A;
    let q = `<defs><clipPath id="tlClip1"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#tlClip1)">`
      + sky({ W, horizon: P + 4, sun: st.portrait ? { x: 26, y: 26, r: 15 } : { x: 30, y: 30, r: 17 }, id: 'tls' });
    const S = Cast.section({ x: -10, y: P, w: W + 20, h: 400, id: 'tlsx', sea: false, mountain: 0, trees: 1, lake: false, groundwater: 0, seed: 3 });
    q += S.svg;
    const at = {}, fa = {}, src = [];
    q += `<g data-narr="co2-sources">`;
    q += Cast.powerStation(A.station[0], P + 2, A.station[1], { at, id: 'tlps' });
    if (at.chimney) src.push({ x: at.chimney.x, y: at.chimney.y, h: Math.max(50, at.chimney.y - (st.portrait ? 110 : 96)), smoke: true, n: 1, dir: [0.05, -1] });
    q += Cast.factory(A.factory[0], P + 2, A.factory[1], { at: fa });
    if (fa.chimney) src.push({ x: fa.chimney.x, y: fa.chimney.y, h: Math.max(50, fa.chimney.y - (st.portrait ? 120 : 110)), smoke: true, n: st.portrait ? 1 : 2, dir: [0.12, -1] });
    A.cars.forEach(([cx, s], i) => {
      const ca = {};
      q += Cast.car(cx, P + 3, s, { at: ca, col: `var(--sim-series-${i ? 3 : 1})` });
      const e = ca.exhaust ?? { x: cx - 60 * s, y: P - 8 };
      src.push({ x: e.x, y: e.y - 6, h: st.portrait ? 64 : 120, dir: [-0.08, -1] });
    });
    // the field sits behind the house (portrait overlaps them)
    const [fx, fy, fw, fh] = A.field;
    q += Cast.fieldTile(fx, fy, fw, fh, { crop: 'wheat', stage: 1, id: 'tlfield' });
    // portrait: the field gives no pill of its own (no room between the fire's pill and the CFC panel)
    if (!st.portrait) src.push({ x: fx + fw * 0.55, y: fy + fh * 0.3, h: 64, dir: [0.1, -1] });
    q += Cast.mudHouse(A.house[0], P + 2, A.house[1]);
    const fi = {};
    q += Cast.fire(A.fire[0], P + 3, A.fire[1], { at: fi });
    this.fireXY = [A.fire[0], P + 3];
    // the pill starts a pill-half inside the right edge (it was cut there in portrait)
    src.push({ x: Math.min(W - 34, fi.top ? fi.top.x : A.fire[0]), y: fi.top ? fi.top.y : P - 30, h: st.portrait ? 120 : 100, dir: st.portrait ? [-0.25, -1] : [-0.1, -1] });
    q += '</g>';
    this.src = src;
    // the CFC sources: small and dim at the side, on a rimmed panel
    const [ix, iy, iw, ih] = A.inset;
    q += `<g data-narr="cfc" style="${DIMSTYLE}"><rect x="${ix}" y="${iy + 4}" width="${iw}" height="${ih}" rx="14" style="fill:${shade('var(--sim-bg-surface)', 70)}"/>`
      + `<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="14" style="fill:var(--sim-bg-surface);stroke:${COL.rim};stroke-width:3"/>`
      + Cast.fridge(ix + iw * 0.34, iy + ih - 14, st.portrait ? 0.56 : 0.62) + Cast.sprayCan(ix + iw * 0.76, iy + ih - 14, st.portrait ? 0.68 : 0.78) + '</g>';
    return q + '</g>';
  }

  // ---- step 2: six action pictures --------------------------------------------------------------------
  _grid(st) {
    // 3 x 2 in both layouts: portrait keeps the stage short (the phone panel is short) and drops the tile labels
    const W = st.W, H = st.H, p = st.portrait, top = p ? 40 : 40, gap = 6, cols = 3, rows = 2;
    const cw = (W - 10 - gap * (cols - 1)) / cols, ch = (H - top - 4 - gap * (rows - 1)) / rows, k = Math.min(cw / TW, (ch - (p ? 16 : 0)) / TH);
    return ACTS.map((a, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = 5 + c * (cw + gap), y = top + r * (ch + gap);
      // portrait: the art is a little smaller (k), so a one-line label fits the ground strip below it
      return { i, x, y, w: cw, h: ch, k, ox: x + (cw - TW * k) / 2, oy: y, label: a[0], short: PSHORT[i], kind: a[1] };
    });
  }
  _tileBack(t) {
    const { x, y, w, h, k, i } = t, gy = t.oy + TG * k, grass = Cast.LAND.grass, soil = Cast.LAND.soil;
    return `<defs><clipPath id="tlc${i}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="14"/></clipPath>`
      + `<linearGradient id="tlsk${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${COL.skyTop}"/><stop offset="1" style="stop-color:${COL.skyLow}"/></linearGradient></defs>`
      + `<rect x="${f1(x)}" y="${f1(y + 4)}" width="${f1(w)}" height="${f1(h)}" rx="14" style="fill:${shade(grass, 60)}"/>`
      + `<g clip-path="url(#tlc${i})"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" style="fill:url(#tlsk${i})"/>`
      + `<path d="M${f1(x)} ${f1(gy + 4)}Q${f1(x + w * 0.3)} ${f1(gy - 6)} ${f1(x + w * 0.6)} ${f1(gy - 1)}T${f1(x + w)} ${f1(gy - 3)}V${f1(y + h)}H${f1(x)}Z" style="fill:${grass}"/>`
      + `<path d="M${f1(x)} ${f1(gy + 4)}Q${f1(x + w * 0.3)} ${f1(gy - 6)} ${f1(x + w * 0.6)} ${f1(gy - 1)}T${f1(x + w)} ${f1(gy - 3)}" style="fill:none;stroke:${glossOf(grass, 55)};stroke-width:3"/>`
      + `<rect x="${f1(x)}" y="${f1(y + h - Math.max(14, 20 * k))}" width="${f1(w)}" height="${f1(Math.max(14, 20 * k))}" style="fill:${shade(soil, 85)};opacity:0.55"/></g>`
      + `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="14" style="fill:none;stroke:${shade(grass, 50)};stroke-width:3"/>`;
  }
  _tileArt(t) {
    // local frame: 186 x 164, ground line at 132
    const g = TG;
    switch (t.kind) {
      case 'solar': return Cast.panelRows(8, g - 52, 108, 54, { rows: 2, cols: 3 });
      case 'plant': { const at = {}; const s = Cast.treePlanting(116, g, 1.05, { at }); this._kid = at.child ?? { x: 64, y: g }; return s; }
      case 'water': return Cast.tapBucket(93, g, 1.12);
      case 'farm': return Cast.fieldTile(6, 66, 86, 72, { crop: 'moong', stage: 0.9, id: 'tlmo' }) + Cast.fieldTile(94, 66, 86, 72, { crop: 'wheat', stage: 1, id: 'tlwh' });
      case 'recycle': return Cast.recycleBins(93, g, 1.2);
      default: return Cast.switchOff(93, g, 1.08);
    }
  }
  _actions(st) {
    const W = st.W, H = st.H, T = this._grid(st);
    this.tiles = T;
    this.kids = [];
    let q = `<defs><clipPath id="tlClip2"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#tlClip2)">`
      + `<rect width="${W}" height="${H}" style="fill:color-mix(in oklab, ${COL.skyLow} 60%, var(--sim-bg-surface))"/>`;
    T.forEach((t) => {
      this._kid = null;
      const art = this._tileArt(t);
      q += `<g data-narr="actions">${this._tileBack(t)}<g clip-path="url(#tlc${t.i})"><g transform="translate(${f1(t.ox)} ${f1(t.oy)}) scale(${(+t.k).toFixed(3)})">${art}</g></g></g>`;
      if (this._kid) this.kids.push({ x: t.ox + this._kid.x * t.k, y: t.oy + this._kid.y * t.k, h: 76 * t.k });
    });
    return q + '</g>';
  }

  // ---- motion -------------------------------------------------------------------------------------------
  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const live = this.live;
    if (!st || !live) return;
    const s = this._step(), tt = live.skipping ? 99 : live.t, W = st.W, H = st.H, p = st.portrait, sz = p ? 18 : 22;
    if (s === 0) this._ozoneLive(live, st, tt, sz);
    else if (s === 1) this._townLive(live, st, tt, sz);
    else this._actionsLive(live, st, tt);
    if (!live.skipping && live.t < RUN) live.more();
  }

  _ozoneLive(live, st, tt, sz) {
    const W = st.W, H = st.H, p = st.portrait, O = this.O;
    if (!O) return;
    // the hole closes slowly: from a wide thin patch to a small one (it has started to recover, not gone)
    const u = easeOut(clamp01((tt - 0.4) / 6)), hole = Math.round((0.95 - 0.6 * u) * 50) / 50;
    if (this.G) live.attrs(live.shape('tl:oz', 'g', { html: ozoneShell(this.G, { hole }) }), {});
    else live.attrs(live.shape('tl:oz', 'g', { html: `<circle cx="${O.cx}" cy="${O.cy}" r="${f1(O.r * 1.06)}" style="fill:none;stroke:var(--sim-series-4);stroke-width:9;opacity:0.5"/>` }), { 'data-narr': 'ozone' });
    // the CFC sources fade out as their use is cut back
    const fade = easeOut(clamp01((tt - 0.6) / 3.2));
    const fx = p ? W * 0.78 : W - 128, gy = p ? H - 12 : H - 34, k = p ? 0.55 : 0.7;
    const mist = 0.8 * (1 - fade);
    const html = Cast.fridge(fx, gy, k) + Cast.sprayCan(fx + (p ? 50 : 84), gy, k * 1.15)
      + (mist > 0.05 ? `<g style="opacity:${f1(mist)}">${[0, 1, 2].map((i) => { const d = ((tt * 0.8 + i / 3) % 1); return `<circle cx="${f1(fx + (p ? 62 : 108) + d * (p ? 20 : 40))}" cy="${f1(gy - 66 * k * 1.15 - d * 18)}" r="${f1(4 + d * 8)}" style="fill:${COL.cloud};opacity:${f1(1 - d)}"/>`; }).join('')}</g>` : '');
    live.attrs(live.shape('tl:cfc', 'g', { html }), { 'data-narr': 'cfc', style: `opacity:${f1(1 - 0.62 * fade)};filter:grayscale(${f1(fade * 0.85)})` });
    // tags beside things, never on the globe
    let tg = '';
    const R = O.r * 1.1;
    if (p) {
      // two tags only (no room for three under the globe): the treaty with what it cut, the layer's recovery
      // leader starts outside the ozone shell (never across the globe)
      tg += `<path d="M${f1(O.cx - O.r * 0.74)} ${f1(O.cy + O.r * 0.96)}L${f1(W * 0.25)} ${f1(O.cy + O.r + 24)}" style="fill:none;stroke:${COL.ink};stroke-width:2.5;stroke-linecap:round;opacity:0.7"/>`;
      tg += tag(Math.max(88, W * 0.25), O.cy + O.r + 54, ['ozone layer:', 'has started', 'to recover'], { size: 20, narr: 'ozone' });
      tg += tag(124, H - 32, ['Montreal Protocol:', 'fewer CFCs'], { size: 20, narr: 'montreal' });
    } else {
      const lx = O.cx + R + 14;
      tg += tag(W - 112, 44, ['Montreal', 'Protocol'], { size: sz, narr: 'montreal' });
      tg += `<path d="M${f1(O.cx + O.r * 1.06)} ${f1(O.cy - 30)}L${f1(lx + 4)} ${f1(O.cy - 50)}" style="fill:none;stroke:${COL.ink};stroke-width:2.5;stroke-linecap:round;opacity:0.7"/>`;
      tg += tag(lx + 6, O.cy - 64, ['ozone layer:', 'has started', 'to recover'], { size: sz - 2, align: 'left', narr: 'ozone' });
      tg += tag(fx + 40, gy - 124, ['CFCs', 'cut back'], { size: sz, narr: 'cfc' });
    }
    live.attrs(live.shape('tl:tags0', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _townLive(live, st, tt, sz) {
    const A = this.T, p = st.portrait;
    if (!A || !this.src) return;
    // many sources at once: smoke and CO2 from both chimneys, the car exhausts, the kitchen fire and the field
    const g = live.shape('tl:co2', 'g');
    g.setAttribute('data-narr', 'co2-sources');
    this.src.forEach((s, i) => {
      if (s.smoke) smoke(live, `tl:sm${i}`, s.x, s.y, { strength: 0.5, h: 60, narr: 'smoke' });
      co2Out(live, `tl:c${i}`, s.x + 2, s.y - 8, { n: s.n ?? 1, h: s.h, dir: s.dir, period: 3.4 + (i % 3) * 0.5, narr: 'co2-sources' });
    });
    const [x, y] = this.fireXY;
    live.attrs(live.shape('tl:fire', 'g', { html: Cast.fire(x, y, A.fire[1], { phase: (tt * 1.7) % 1 }) }), { 'data-narr': 'co2-sources' });
    const [ix, iy, iw, ih] = A.inset;
    let tg = tag(A.tg[0], A.tg[1], ['Kyoto Protocol', 'Paris Agreement:', 'less successful'], { size: sz, narr: 'treaties' });
    tg += tag(ix + iw / 2, iy + ih + (p ? 24 : 26), ['CFCs:', 'few uses'], { size: p ? 16 : 18, alpha: 0.8, narr: 'cfc' });
    live.attrs(live.shape('tl:tags1', 'g', { html: tg }), { 'data-narr': 'tags' });
  }

  _actionsLive(live, st, tt) {
    const T = this.tiles, p = st.portrait, W = st.W;
    if (!T) return;
    const lit = (i) => clamp01((tt - 0.3 - i * 0.6) / 0.5);
    // the turbine turns (tile 0)
    const t0 = T[0], ph = (tt * 0.45) % 1;
    live.attrs(live.shape('tl:wind', 'g', { html: `<g clip-path="url(#tlc0)"><g transform="translate(${f1(t0.ox)} ${f1(t0.oy)}) scale(${(+t0.k).toFixed(3)})">${Cast.windTurbine(140, TG, 1.15, { phase: ph })}</g></g>` }), { 'data-narr': 'actions' });
    // each picture lights in turn: a veil lifts from it
    let v = '';
    T.forEach((t) => {
      const a = 0.62 * (1 - lit(t.i));
      if (a > 0.01) v += `<rect x="${f1(t.x)}" y="${f1(t.y)}" width="${f1(t.w)}" height="${f1(t.h)}" rx="14" style="fill:var(--sim-bg-surface);opacity:${a.toFixed(2)}"/>`;
    });
    live.attrs(live.shape('tl:veil', 'g', { html: v }), {});
    // once all are lit, an accent rim walks round them
    let r = '';
    if (tt > 4.2 && !live.skipping) {
      const j = Math.floor((tt - 4.2) / 1.4) % 6, t = T[j];
      r = `<rect x="${f1(t.x + 2)}" y="${f1(t.y + 2)}" width="${f1(t.w - 4)}" height="${f1(t.h - 4)}" rx="13" style="fill:none;stroke:var(--sim-accent);stroke-width:5;opacity:0.85"/>`;
    }
    live.attrs(live.shape('tl:ring', 'g', { html: r }), {});
    // labels in the ground strip of each picture; Mission LiFE once, at the top
    let tg = '';
    T.forEach((t) => {
      const a = 0.45 + 0.55 * lit(t.i);
      if (p) {
        // phone: a full-width label band at the tile foot (a pill plate does not fit 16.5 px words in a 119 px tile)
        const bh = 23, by = t.y + t.h - bh;
        tg += `<g data-narr="actions" style="opacity:${a.toFixed(2)}"><path d="M${f1(t.x)} ${f1(by)}H${f1(t.x + t.w)}V${f1(t.y + t.h - 14)}A14 14 0 0 1 ${f1(t.x + t.w - 14)} ${f1(t.y + t.h)}H${f1(t.x + 14)}A14 14 0 0 1 ${f1(t.x)} ${f1(t.y + t.h - 14)}Z" style="fill:color-mix(in oklab, var(--sim-bg-surface) 94%, transparent);stroke:${COL.rim};stroke-width:2"/>`
          + `<text x="${f1(t.x + t.w / 2)}" y="${f1(by + bh / 2 + 6)}" text-anchor="middle" style="font:600 16.5px var(--sim-font-display, var(--sim-font));fill:${COL.ink}">${t.short}</text></g>`;
        return;
      }
      const lab = t.label, two = Array.isArray(lab), sz = 18;
      const ty = two ? t.y + 26 : t.y + t.h - 16;
      tg += tag(t.x + t.w / 2, ty, lab, { size: sz, alpha: a.toFixed(2), narr: 'actions' });
    });
    const m = clamp01((tt - 3.8) / 0.5);
    if (m > 0) tg += tag(W / 2, 20, 'Mission LiFE', { size: p ? 20 : 22, tone: 'var(--sim-accent)', alpha: m.toFixed(2), narr: 'mission' });
    live.attrs(live.shape('tl:tags2', 'g', { html: tg }), { 'data-narr': 'tags' });
    this.sprites?.dim(lit(1) < 0.5 ? 0.45 : false);
  }
}
