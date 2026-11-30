/**
 * EmlCastShowcaseScene - the cast sample sheet (not on a slide): one board per beat.
 * b0 valley in full snow with the shepherd and flock; b1 the same valley after dry winters;
 * b2 land kinds; b3 places; b4 plants; b5 animals and people; b6 wave 1 parts (thermometer, solar panels, road,
 * paved path, AC unit with heat, soil); b7 wave 2 parts (road lane along and across, city blocks with parapets,
 * tanks and lit windows, cut-away concrete and mud houses); wave 3: b8 Himalayan slope by day (grass, terraces),
 * b9 the same at night (mixed surface, stars), b10 harbours (Bergen open, half and fully frozen; Nain; sea ice),
 * b11 sea equator to pole with plume and salt patches, aspect-safe peak, walker with cap and sunglasses.
 * Wave 4: b12 section (sea, peak, lake, ground water); b13 fossil strata + coal / oil icons; b14 two field
 * sections (flat vs slope); b15 fire + goat sheet; b16 nodule lens + moong; b17 decomposers, field tiles, sack, loaf;
 * b18 wells at three levels. Wave 4 fix (FC): b19 glacier tongue at three sizes (220, 160, 120 wide; length 1, 0.6,
 * 0.3) + adult and child (school bag); b20 section with a snow peak, strataH 0.22, split fossil (coal lumps, gas over oil)
 * and a lake from S.lakeAt(). Wave 4 fix (F10w4): b21 field tiles, a row per kind (wheat, moong, bare, fallow) at
 * stage 0.2 / 0.6 / 1 plus a 90 x 70 one (portrait: 2 x 2 at 150 x 110 below), and a ghost (empty plot) tile. ASCII only.
 */
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from './EmlCast.js';
import { heatOut, RUN } from './EmlFlow.js';

const MAP = Array.from({ length: 29 }, (_, i) => [{ idx: i, dwellMs: null }]);
// Wave 5 (L10) boards: b22 lake bloom 0 / 0.6; b23 lake bloom 1 with dead algae and dead fish (300 x 220 and 360 x 230);
// b24 coral bleach 0 / 0.5 / 1 + forest; b25 forest cleared 0.5 / 1 with ghost crowns + root cuts; b26 power station
// day / night + cow lying (len 90, 130); b27 action pictures; b28 fridge, spray can, soda bottles, meal, rusty plough.
const ACTIONS = [
  { name: 'wind', fn: (a, s, ph) => Cast.windTurbine(a.x + a.w * 0.4, a.gy, s * 0.95, { phase: ph }) + Cast.windTurbine(a.x + a.w * 0.76, a.gy - 6 * s, s * 0.7, { phase: ph + 0.2 }) },
  { name: 'plant a tree', fn: (a, s, ph, at) => Cast.treePlanting(a.x + a.w * 0.58, a.gy, s, { at }) },
  { name: 'save water', fn: (a, s) => Cast.tapBucket(a.x + a.w / 2, a.gy, s) },
  { name: 'recycle', fn: (a, s) => Cast.recycleBins(a.x + a.w / 2, a.gy, s) },
  { name: 'switch off', fn: (a, s) => Cast.switchOff(a.x + a.w / 2, a.gy, s) },
  { name: 'farming', fn: (a) => Cast.fieldTile(a.x + 2, a.y + a.h * 0.35, a.w / 2 - 4, a.h * 0.62, { crop: 'moong', stage: 0.9, id: 'act-m' }) + Cast.fieldTile(a.x + a.w / 2 + 2, a.y + a.h * 0.35, a.w / 2 - 4, a.h * 0.62, { crop: 'wheat', stage: 1, id: 'act-w' }) },
  { name: 'solar', fn: (a) => Cast.panelRows(a.x + 2, a.gy - a.h * 0.55, a.w - 4, a.h * 0.55 + 4, { rows: 3, cols: 3 }) },
];
const THINGS = [
  { name: 'old fridge', fn: (a, s) => Cast.fridge(a.x + a.w / 2, a.gy, s * 0.85) },
  { name: 'spray can', fn: (a, s) => Cast.sprayCan(a.x + a.w * 0.4, a.gy, s * 1.3) },
  { name: 'cold soda', fn: (a, s) => Cast.sodaBottle(a.x + a.w / 2, a.gy, s * 0.85, { tone: 'cold', id: 'sc' }) },
  { name: 'warm soda', fn: (a, s) => Cast.sodaBottle(a.x + a.w / 2, a.gy, s * 0.85, { tone: 'warm', id: 'sw' }) },
  { name: 'roti and dal', fn: (a, s) => Cast.meal(a.x + a.w / 2, a.gy - a.h * 0.42, Math.min(a.w / 200, a.h / 120) * 0.95) },
  { name: 'rust', fn: (a) => Cast.rustPlough(a.x + a.w / 2, a.gy - 4, Math.min(1.2, a.w / 175)) },
];
const NO_TAG = new Set();

function sky(id, x, y, w, h) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sim-set-sky-top)"/><stop offset="1" style="stop-color:var(--sim-set-sky-low)"/></linearGradient></defs>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" style="fill:url(#${id})"/>`;
}
function grid(W, H, n, cols) {
  const rows = Math.ceil(n / cols), g = 8, cw = (W - g * (cols + 1)) / cols, ch = (H - g * (rows + 1)) / rows;
  return Array.from({ length: n }, (_, i) => ({ x: g + (i % cols) * (cw + g), y: g + Math.floor(i / cols) * (ch + g), w: cw, h: ch }));
}
function cellPanel(c, i) {
  return `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:2.5"/>`
    + `<rect x="${c.x + 3}" y="${c.y + c.h - 52}" width="${c.w - 6}" height="49" rx="11" style="fill:${Cast.mixc(Cast.LAND.grass, 'var(--sim-bg-surface)', 30)}"/>`;
}

// Things drawn at the origin (ground centre); top / bot: their extent above / below the ground.
const PLACES = [
  { name: 'mud house', w: 165, top: 106, bot: 4, fn: () => Cast.mudHouse(-12, 0, 1) },
  { name: 'flat roof', w: 140, top: 160, bot: 4, fn: () => Cast.concreteHouse(-10, 0, 1) },
  { name: 'city', w: 410, top: 216, bot: 2, fn: () => Cast.city(-205, 0, 410, { green: 'right' }) },
  { name: 'factory', w: 230, top: 180, bot: 4, fn: () => Cast.factory(-2, 0, 1) },
  { name: 'oil pump', w: 200, top: 110, bot: 4, live: true, fn: (ph) => Cast.oilPump(0, 0, 1, { phase: ph }) },
  { name: 'car', w: 150, top: 62, bot: 4, fn: () => Cast.car(0, 0, 1) },
  { name: 'plane', w: 255, top: 92, bot: 0, fn: () => Cast.aircraft(0, -40, 1) },
  { name: 'glacier', w: 165, top: 205, bot: 2, fn: () => Cast.glacier(-80, -200, 160, 200, { length: 0.55 }) },
  { name: 'peak', w: 225, top: 205, bot: 2, fn: () => Cast.everest(0, 0, 220, 200) },
  { name: 'roofs', w: 265, top: 165, bot: 2, fn: () => Cast.rooftops(-130, -162, 260, 160, { cols: 3 }).svg },
];
const PLANTS = [
  { name: 'broadleaf', w: 125, top: 165, bot: 6, fn: () => Cast.tree(0, 0, 160, { kind: 'broadleaf', seed: 2 }) },
  { name: 'conifer', w: 105, top: 165, bot: 6, fn: () => Cast.tree(0, 0, 160, { kind: 'conifer' }) },
  { name: 'mangrove', w: 150, top: 150, bot: 6, fn: () => Cast.tree(0, 0, 150, { kind: 'mangrove', seed: 3 }) + `<rect x="-75" y="-14" width="150" height="18" rx="4" style="fill:${Cast.LAND.water};opacity:0.85"/>` },
  { name: 'grass', w: 95, top: 64, bot: 4, fn: () => Cast.grassClump(-20, 0, 60) + Cast.grassClump(22, 0, 48) },
  { name: 'wheat', w: 215, top: 112, bot: 10, fn: () => Cast.wheatField(-105, 0, 210, 110) },
  { name: 'moong', w: 150, top: 96, bot: 82, fn: () => Cast.moong(0, 0, 100, { soil: true }) },
  { name: 'coral', w: 190, top: 108, bot: 6, fn: () => Cast.coral(0, 0, 1.3) },
  { name: 'algae', w: 205, top: 142, bot: 2, fn: () => Cast.algaeBloom(-100, -140, 200, 140) },
];
// b6: each fn(a) draws in the cell's picture area a {x, y, w, h} (sky and ground already painted, ground line a.gy).
const PARTS = [
  { name: 'thermometer', fn: (a) => Cast.thermometer(a.x + a.w * 0.3, a.y + 12, Math.min(120, a.h - 20), 0.3) + Cast.thermometer(a.x + a.w * 0.7, a.y + 12, Math.min(120, a.h - 20), 0.85) },
  { name: 'solar farm', fn: (a) => Cast.panelRows(a.x + 2, a.gy - a.h * 0.55, a.w - 4, a.h * 0.55 + 8, { rows: 3, cols: 3 }) },
  { name: 'roof panels', fn: (a) => { const R = Cast.rooftops(a.x + 4, a.y + 6, a.w - 8, a.h - 8, { cols: 2, kinds: ['flat', 'tile', 'tin', 'flat'] }); return R.svg + Cast.roofPanels(R.roofs[0]) + Cast.roofPanels(R.roofs[3]); } },
  { name: 'road', fn: (a) => Cast.road(a.x - 2, a.gy - a.h * 0.32, a.w + 4, a.h * 0.42) },
  { name: 'paved path', fn: (a) => Cast.pavedPath(a.x - 2, a.gy - a.h * 0.32, a.w + 4, a.h * 0.42) },
  { name: 'AC unit', live: true, fn: () => '' },
  { name: 'soil', fn: (a) => Cast.soilBox(a.x + 6, a.gy - a.h * 0.18, a.w - 12, a.h * 0.6, { id: 'sbx' }) },
  { name: 'moong in soil', fn: (a) => Cast.moong(a.x + a.w / 2, a.y + a.h * 0.5, a.h * 0.5, { soil: true }) },
];
// b7: wave 2 cast parts, same cell frame as b6.
const PARTS2 = [
  { name: 'road along', fn: (a) => Cast.road(a.x + a.w * 0.14, a.y + a.h * 0.22, a.w * 0.72, a.h * 0.78 + 8, { lane: 'along' }) },
  { name: 'road across', fn: (a) => Cast.road(a.x - 2, a.gy - a.h * 0.16, a.w + 4, a.h * 0.26) },
  { name: 'city blocks', fn: (a) => Cast.city(a.x + 2, a.gy + 22, a.w - 4, { blocks: true, maxH: a.h * 0.62, lit: 0.5 }) },
  { name: 'cut-away', fn: (a) => { const s1 = Math.min(a.w * 0.42 / 110, a.h * 0.62 / 150), s2 = Math.min(a.w * 0.4 / 120, a.h * 0.6 / 100);
    return Cast.houseCutaway(a.x + a.w * 0.25, a.gy, s1, { kind: 'concrete', level: 0.8 }) + Cast.houseCutaway(a.x + a.w * 0.73, a.gy, s2, { kind: 'mud', level: 0.3 }); } },
];
const LIVING = [
  { name: 'sheep', kind: 'sheep', len: 100 }, { name: 'goat', kind: 'goat', coat: 'brown', len: 95 }, { name: 'white goat', kind: 'goat', coat: 'white', len: 95 },
  { name: 'cow', kind: 'cow', len: 125 }, { name: 'deer', kind: 'deer', len: 100 },
  { name: 'shepherd', who: 'shepherd' }, { name: 'farmer', who: 'farmer' }, { name: 'climber', who: 'climber' },
];

export class EmlCastShowcaseScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Sample sheet of land, places, plants, animals and people for the energy and matter lessons.';
  static CONTROLS = [];

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 690 : 496; }
  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter(step) { if (step === 3) this.play(12); if (step === 6 || step === 15 || step === 27) this.play(RUN); }

  repaint() {
    super.repaint();
    this.sprites?.paint((ctx, c) => this._paintSprites(ctx, c));
  }

  _place(it, c, ph) {
    const room = c.w - 16, tall = c.h - 70, s = Math.min(room / it.w, tall / (it.top + it.bot), 1.25);
    const gy = c.y + c.h - 56 - it.bot * s;
    return `<g transform="translate(${(c.x + c.w / 2).toFixed(1)} ${gy.toFixed(1)}) scale(${s.toFixed(3)})">${it.fn(ph)}</g>`;
  }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, k = this.stepIndex;
    this._lay = { k, W, H, p };
    let svg = '', over = '';
    if (k <= 1) {
      const y0 = H * (p ? 0.2 : 0.1);
      const L = Cast.landscape({ kind: 'valley', x: p ? -W * 0.32 : 0, y: y0, w: p ? W * 1.64 : W, h: H - y0, id: `v${k}`, snow: k ? 0.22 : 1, lake: k ? 0.3 : 1, grass: k ? 0.1 : 1, oldShore: k === 1 });
      svg = `<defs><clipPath id="vc${k}"><rect width="${W}" height="${H}" rx="14"/></clipPath></defs><g clip-path="url(#vc${k})">${sky(`vs${k}`, 0, 0, W, H)}${L.svg}</g>`;
      this._lay.L = L;
      const lk = L.lake;
      if (k === 0) over = Cast.tagBeside(L.peaks[0][0] + 50, L.peaks[0][1] + 40, 'snow', 'right') + Cast.tagBeside(lk.x + lk.rx * 0.55, lk.y - lk.ry, 'lake', 'above', { gap: 4 });
      else { const os = L.oldShore; over = Cast.tagBeside(Math.min(W - 90, os.x + os.rx * 0.62), os.y - os.ry, 'old shore', 'above', { gap: 2 }); }
    } else if (k === 2) {
      const cells = grid(W, H, 8, p ? 2 : 4), names = ['valley slopes', 'farmland', 'low sea', 'high sea', 'sea layers', 'dry field', 'flood', 'small glacier'];
      cells.forEach((c, i) => {
        const id = `ld${i}`, inner = { x: c.x, y: c.y + 6, w: c.w, h: c.h - 52 };
        let body = '';
        if (i < 5) body = Cast.landscape({ kind: ['slope', 'plain', 'coast', 'coast', 'sea'][i], x: inner.x, y: inner.y + inner.h * 0.18, w: inner.w, h: inner.h * 0.82, id, cut: true, level: i === 3 ? 1 : 0.1 }).svg;
        else if (i === 5) body = Cast.dryField(c.x, c.y + 8, c.w, c.h - 60);
        else if (i === 6) body = Cast.floodField(c.x, c.y + 8, c.w, c.h - 60);
        else body = Cast.glacier(c.x + 6, c.y + 8, c.w - 12, c.h - 60, { length: 0.2, id: 'gs' });
        svg += `<defs><clipPath id="${id}c"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14"/></clipPath></defs>`
          + `<g clip-path="url(#${id}c)">${sky(`${id}s`, c.x, c.y, c.w, c.h)}${body}</g>`
          + `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
        over += Cast.tagBeside(c.x + c.w / 2, c.y + c.h - 52, names[i], 'below', { gap: 4 });
      });
    } else if (k === 8 || k === 9) {
      const bw = p ? Math.min(W - 8, 340) : 590, bh = p ? 370 : 324, bx = (W - bw) / 2, by = H - bh - (p ? 120 : 60), nt = k === 9;
      const L = Cast.landscape({ kind: 'slope', himalaya: true, x: bx, y: by, w: bw, h: bh, id: `hs${k}`, terraces: !nt, surface: nt ? 'mixed' : 'grass', night: nt ? 1 : 0 });
      const skyN = `<defs><linearGradient id="hn${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${Cast.mixc('var(--sim-bg-deep)', 'var(--sim-nucleus)', 80)}"/><stop offset="1" style="stop-color:${Cast.mixc('var(--sim-sea-deep)', 'var(--sim-bg-deep)', 60)}"/></linearGradient></defs><rect width="${W}" height="${H}" rx="14" style="fill:url(#hn${k})"/>`;
      svg = `<defs><clipPath id="hc${k}"><rect width="${W}" height="${H}" rx="14"/></clipPath></defs><g clip-path="url(#hc${k})">${nt ? skyN + Cast.stars(0, 0, W, by + bh * 0.3, 40, 3) : sky(`hk${k}`, 0, 0, W, H)}`
        + `<rect x="0" y="${(by + bh).toFixed(1)}" width="${W}" height="${(H - by - bh).toFixed(1)}" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.dryGrass, 62)}"/>${L.svg}</g>`;
      const v = L.houses[L.houses.length - 1];
      const lt = L.leftLine[1];
      over = Cast.tagBeside(Math.max(70, lt[0] + 10), lt[1] - 6, nt ? 'grass' : 'forest', 'above', { gap: 4 }) + Cast.tagBeside(L.rightSlope.x, L.rightSlope.y - bh * 0.15, nt ? 'rock' : 'lit slope', 'above')
        + Cast.tagBeside(v.x + v.w * 0.6, v.y - v.w * 0.4, 'village', 'right', { gap: 6 });
      if (L.fields) over += Cast.tagBeside(Math.max(70, L.fields.x + L.fields.w * 0.4), L.fields.y + L.fields.h, 'terraces', 'below', { gap: 4 });
    } else if (k === 10) {
      const cells = grid(W, H, 6, p ? 2 : 3), conf = [[0, 'Bergen open'], [0.5, 'Bergen half'], [1, 'Bergen frozen'], [0, 'Nain', true], [1, 'Nain frozen', true], [-1, 'sea ice 0.6']];
      cells.forEach((c, i) => {
        const [fz, name, few] = conf[i], id = `hb${i}`, small = i >= 3, aw = small ? 150 : 200, ah = small ? 100 : 130;
        const ax = c.x + (c.w - aw) / 2, ay = c.y + (c.h - 52 - ah) / 2 + 4;
        let body = '';
        if (fz >= 0) body = Cast.harbour(ax, ay, aw, ah, { frozen: fz, few, id });
        else body = `<rect x="${ax}" y="${ay}" width="${aw}" height="${ah}" style="fill:${Cast.LAND.water}"/>` + Cast.seaIce(ax, ay, aw, ah, { level: 0.6, id: 'si' });
        svg += cellPanel(c, i) + `<defs><clipPath id="${id}c"><rect x="${ax}" y="${ay}" width="${aw}" height="${ah}" rx="8"/></clipPath></defs><g clip-path="url(#${id}c)">${sky(`${id}s`, ax, ay, aw, ah)}${body}</g>`
          + `<rect x="${ax}" y="${ay}" width="${aw}" height="${ah}" rx="8" style="fill:none;stroke:var(--sim-stroke);stroke-width:2"/>`;
        over += Cast.tagBeside(c.x + c.w / 2, c.y + c.h - 52, name, 'below', { gap: 6 });
      });
    } else if (k === 11) {
      const sw = p ? W - 16 : W * 0.66, sh = p ? H * 0.5 : H - 16, sx = 8, sy = 8;
      const S = Cast.landscape({ kind: 'sea', cut: true, toPole: true, x: sx, y: sy, w: sw, h: sh, id: 'sp', plume: { x: sx + sw * 0.84 } });
      svg = `<defs><clipPath id="spc"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="14"/></clipPath></defs><g clip-path="url(#spc)">${sky('sps', sx, sy, sw, sh)}${S.svg}`
        + Cast.saltPatch(sx + sw * 0.08, S.deepFlow.y + 20, 70, 54, { salt: 0.2, id: 'salt-lo' }) + Cast.saltPatch(sx + sw * 0.3, S.deepFlow.y + 20, 70, 54, { salt: 1 }) + '</g>'
        + `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
      over = Cast.tagBeside(sx + sw * 0.12, S.surfaceY(sx) - 2, 'equator', 'above', { gap: 4 }) + Cast.tagBeside(sx + sw * 0.9, S.surfaceY(sx) - 12, 'pole', 'above', { gap: 4 });
      const r = p ? { x: 8, y: sh + 16, w: W - 16, h: H - sh - 24 } : { x: sw + 16, y: 8, w: W - sw - 24, h: H - 16 };
      svg += cellPanel(r, 0);
      const cw = p ? r.w * 0.3 : r.w * 0.36, gy = r.y + r.h - 56;
      svg += `<defs><clipPath id="evc"><rect x="${r.x + 10}" y="${r.y + 10}" width="${cw + 20}" height="${gy - r.y - 8}" rx="8"/></clipPath></defs><g clip-path="url(#evc)"><rect x="${r.x + 10}" y="${r.y + 10}" width="${cw + 20}" height="${gy - r.y - 10}" style="fill:var(--sim-set-sky-low);opacity:0.6"/>` + Cast.everest(r.x + 20 + cw / 2, gy, cw, gy - r.y - 40, { id: 'evn', snow: 0.8 }) + '</g>';
      this._lay.walker = { x: r.x + r.w * (p ? 0.7 : 0.72), y: gy, h: Math.min(170, r.h - 90) };
      over += Cast.tagBeside(r.x + r.w / 2, gy, 'peak + walker', 'below', { gap: 6 });
    } else if (k >= 22) {
      const r = this._wave5(st, k); svg = r.svg; over = r.over;
    } else if (k >= 12) {
      const r = this._wave4(st, k); svg = r.svg; over = r.over;
    } else if (k === 6 || k === 7) {
      const PL = k === 6 ? PARTS : PARTS2, cells = grid(W, H, PL.length, p || k === 7 ? 2 : 4);
      this._lay.cells = cells;
      cells.forEach((c, i) => {
        const a = this._area(c), id = `np${i}`;
        svg += `<defs><clipPath id="${id}c"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14"/></clipPath></defs>`
          + `<g clip-path="url(#${id}c)">${sky(`${id}s`, c.x, c.y, c.w, c.h)}`
          + `<rect class="ec-land" x="${c.x}" y="${a.gy.toFixed(1)}" width="${c.w}" height="${(c.y + c.h - a.gy).toFixed(1)}" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.dryGrass, 70)}"/>`
          + (k === 6 && i === 5 ? `<rect x="${(a.x + a.w * 0.12).toFixed(1)}" y="${a.y}" width="${(a.w * 0.76).toFixed(1)}" height="${(a.gy - a.y).toFixed(1)}" style="fill:${Cast.LAND.concrete};stroke:${Cast.LAND.stone};stroke-width:2"/>` : '')
          + `${PL[i].fn(a)}</g><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
        over += Cast.tagBeside(c.x + c.w / 2, c.y + c.h - 52, PL[i].name, 'below', { gap: 6 });
      });
    } else {
      const list = k === 3 ? PLACES : k === 4 ? PLANTS : LIVING, cols = p ? 2 : 4, cells = grid(W, H, list.length, cols);
      this._lay.cells = cells;
      cells.forEach((c, i) => {
        const it = list[i];
        svg += cellPanel(c, i);
        if (it.fn && !it.live) svg += this._place(it, c, 0);
        if (!NO_TAG.has(it.name)) over += Cast.tagBeside(c.x + c.w / 2, c.y + c.h - 52, it.name, 'below', { gap: 6 });
      });
    }
    return { svg, over };
  }

  /** Wave 4 boards (b12-b18). */
  _wave4(st, k) {
    const W = st.W, H = st.H, p = st.portrait;
    let svg = '', over = '';
    const box = (id, x, y, w, h, body) => `<defs><clipPath id="${id}c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/></clipPath></defs><g clip-path="url(#${id}c)">${sky(`${id}s`, x, y, w, h)}${body}</g>`
      + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
    if (k === 12 || k === 13) {
      const bw = p ? Math.min(W - 8, 340) : 590, bh = p ? 330 : 360, bx = (W - bw) / 2, by = 12, sh = bh * (k === 12 ? 0.66 : 0.8);
      const S = Cast.section({ x: bx, y: by + bh - sh, w: bw, h: sh, id: `sc${k}`, mountain: k === 12 ? 0.8 : 0.5, lake: k === 12, groundwater: k === 12 ? 0.7 : 0, fossil: k === 13, snow: 0.5 });
      svg = box(`sb${k}`, bx, by, bw, bh, S.svg);
      if (k === 12) {
        over = Cast.tagBeside(S.peak.x + (p ? -24 : 0), S.peak.y + 30, 'snow', p ? 'left' : 'right') + Cast.tagBeside(bx + bw * 0.62, S.groundY + 8, 'ground water', 'below', { gap: 2 })
          + Cast.tagBeside(S.seaSurface.x0 + 40, S.seaSurface.y + 30, 'sea', 'below') + Cast.tagBeside(S.lake.x, S.lake.y - 22, 'lake', 'above');
        svg += `<path d="${Cast.smooth(S.runLine)}" style="fill:none;stroke:var(--sim-series-1);stroke-width:3;stroke-dasharray:6 5"/>`;
      } else {
        const F = S.fossil;
        over = Cast.tagBeside(F.coal.x + F.coal.w / 2, F.coal.y, 'coal', 'above', { gap: 4 }) + Cast.tagBeside(F.oil.x, F.oil.y + F.oil.h * 0.6, 'oil', 'left') + Cast.tagBeside(p ? F.gas.x : F.gas.x + F.gas.w, F.gas.y, 'gas', p ? 'left' : 'right');
        const iy = by + bh + (p ? 70 : 60);
        svg += Cast.coal(W * 0.3, iy, 1) + Cast.oilDrop(W * 0.55, iy, 1) + Cast.coal(W * 0.75, iy, 0.5) + Cast.oilDrop(W * 0.85, iy, 0.5);
      }
    } else if (k === 14) {
      const bw = p ? 170 : 280, bh = p ? 220 : 300, g = p ? 10 : 30, bx = (W - 2 * bw - g) / 2, by = 20;
      [0, 1].forEach((i) => {
        const x = bx + i * (bw + g), S = Cast.section({ x, y: by + bh * 0.3, w: bw, h: bh * 0.7, id: `fs${i}`, sea: false, mountain: 0, slope: i, lake: false, trees: i ? 1 : 2, groundwater: i ? 0.25 : 0.75 });
        svg += box(`fb${i}`, x, by, bw, bh, S.svg + (i ? '' : S.lakeAt(x + bw * 0.5, bw * 0.16).svg)) + `<path d="${Cast.smooth(S.runLine)}" style="fill:none;stroke:var(--sim-series-1);stroke-width:3;stroke-dasharray:6 5"/>`;
        S.seepX.forEach((sx) => { svg += `<circle cx="${sx}" cy="${S.groundAt(sx) + 8}" r="3" style="fill:var(--sim-series-1)"/>`; });
        over += Cast.tagBeside(x + bw / 2, by + bh, i ? 'slope' : 'flat', 'below', { gap: 6 });
      });
    } else if (k === 15) {
      const gy = p ? 170 : H * 0.44;
      svg = cellPanel({ x: 8, y: 8, w: W - 16, h: H - 16 }, 0);
      svg += `<rect class="ec-land" x="12" y="${gy}" width="${p ? W - 24 : W * 0.3}" height="10" rx="4" style="fill:${Cast.LAND.soil}"/>`;
      svg += Cast.fire(p ? W * 0.74 : W * 0.15, p ? gy : H - 70, p ? 0.8 : 0.9, { kind: 'bush' });
      const rows = p ? [[260, 60], [430, 90], [640, 140]] : [[H * 0.46, 0], [H - 40, 1]];
      rows.forEach(([y]) => { svg += `<rect class="ec-land" x="${p ? 12 : W * 0.32}" y="${y}" width="${p ? W - 24 : W * 0.66}" height="10" rx="4" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 60)}"/>`; });
      this._lay.goats = p
        ? rows.flatMap(([y, len], i) => [{ x: W * 0.27, y, len, coat: 'brown', facing: 1, pose: i === 1 ? 'graze' : 'stand' }, { x: W * 0.73, y, len, coat: 'white', facing: -1, pose: i === 2 ? 'graze' : 'stand' }])
        : rows.flatMap(([y, r]) => [[0.38, 60], [0.55, 90], [0.82, 140]].map(([u, len], j) => ({ x: W * u, y, len, coat: r ? 'white' : 'brown', facing: (j + r) % 2 ? -1 : 1, pose: j === 1 + r ? 'graze' : 'stand' })));
      this._lay.fire = { x: p ? W * 0.3 : W * 0.15, gy, s: p ? 0.9 : 1 };
    } else if (k === 16) {
      const gy = p ? 140 : 150, mx = p ? W * 0.3 : W * 0.28, mh = p ? 110 : 150, at = {};
      svg = box('nzb', 8, 8, W - 16, H - 16, Cast.moong(mx, gy, mh, { soil: true, at, nodSize: 1.3 }));
      const n = at.nodules[3], r = p ? 110 : 140, lx = p ? W * 0.5 : W * 0.68, ly = p ? H - r - 40 : H * 0.55;
      svg += Cast.noduleZoom(lx, ly, r, { at: n });
      over = Cast.tagBeside(lx + r * 0.7, ly - r - 10, 'nodule', 'above') ;
    } else if (k === 17) {
      const gy = p ? 150 : 170;
      svg = box('dcb', 8, 8, W - 16, H - 16, `<rect class="ec-land" x="8" y="${gy}" width="${W - 16}" height="20" style="fill:${Cast.LAND.soil}"/>`
        + Cast.rottingLog(W * (p ? 0.3 : 0.2), gy, p ? 0.8 : 1) + Cast.mushrooms(W * (p ? 0.75 : 0.45), gy, p ? 0.9 : 1.1) + Cast.leafLitter(W * (p ? 0.05 : 0.55), gy + 6, p ? W * 0.9 : W * 0.4));
      const crops = [['bare', 0], ['wheat', 0.5], ['wheat', 1], ['moong', 1], ['fallow', 0.6]];
      const n = p ? 4 : 5, tw = (W - 40) / (p ? 2 : 5) - 6, th = p ? 130 : 150, ty = gy + 50;
      crops.slice(0, n).forEach(([c, stg], i) => { const x = 20 + (p ? i % 2 : i) * (tw + 6), y = ty + (p ? Math.floor(i / 2) * (th + 10) : 0); svg += Cast.fieldTile(x, y, tw, th, { crop: c, stage: stg, id: `ft${i}` }); });
      const ly = p ? ty + 2 * (th + 10) + 90 : H - 40;
      svg += Cast.sack(W * (p ? 0.3 : 0.75), ly, 1) + Cast.loaf(W * (p ? 0.7 : 0.9), ly, 0.9);
    } else if (k === 19) {
      const G3 = p ? [{ x: (W - 220) / 2, y: 12, w: 220, h: 230, len: 1 }, { x: W / 2 - 150, y: 254, w: 160, h: 170, len: 0.6 }, { x: W / 2 + 22, y: 284, w: 120, h: 140, len: 0.3 }]
        : [{ x: 16, y: 12, w: 220, h: 240, len: 1 }, { x: 256, y: 72, w: 160, h: 180, len: 0.6 }, { x: 436, y: 112, w: 120, h: 140, len: 0.3 }];
      G3.forEach((b, i) => { svg += box(`gz${i}`, b.x, b.y, b.w, b.h, Cast.glacier(b.x, b.y, b.w, b.h, { length: b.len, id: `gz${i}` })); });
      const gy = p ? H - 30 : H - 36;
      svg += `<rect class="ec-land" x="8" y="${gy}" width="${W - 16}" height="12" rx="5" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 60)}"/>`;
      this._lay.people = { adult: { x: p ? W * 0.35 : W * 0.66, y: gy, h: p ? 200 : 190 }, child: { x: p ? W * 0.6 : W * 0.76, y: gy } };
      const A = this._lay.people.adult;
      over = (p ? Cast.tagBeside(A.x, gy - A.h - 8, 'adult', 'above') : Cast.tagBeside(A.x - 50, gy - A.h * 0.6, 'adult', 'left')) + Cast.tagBeside(this._lay.people.child.x + 26, gy - A.h * 0.45, 'child', 'right');
    } else if (k === 20) {
      const bw = p ? Math.min(W - 8, 340) : 590, bh = p ? 470 : 470, bx = (W - bw) / 2, by = 12, sh = p ? 380 : 420, D = sh * 0.22, sy = by + bh - D - 4;
      const S = Cast.section({ x: bx, y: sy, w: bw, h: sh, id: 'sc20', strataH: 0.22, mountain: 1.2, fossil: true, groundwater: 0.6, seed: 4, lake: { u: p ? 0.42 : 0.44, rx: 0.07 } });
      const Lk = S.lake;
      svg = box('sb20', bx, by, bw, bh, S.svg);
      over = (p ? Cast.tagBeside(S.peak.x - 10, S.peak.y - 6, 'snow', 'above') : Cast.tagBeside(S.peak.x + 30, S.peak.y + 40, 'snow', 'right')) + Cast.tagBeside(Lk.x, Lk.y - (p ? 96 : 112), 'lake', 'above');
    } else if (k === 18) {
      const lv = [0, 0.5, 1], gy = p ? 180 : 170, s = p ? 0.72 : 1;
      svg = cellPanel({ x: 8, y: 8, w: W - 16, h: H - 16 }, 0);
      lv.forEach((l, i) => { const x = W * (0.2 + 0.3 * i); svg += Cast.wellHead(x, gy, s, { level: l, id: `w${i}` }); over += Cast.tagBeside(x, gy - 100 * s, `level ${l}`, 'above'); });
    } else if (k === 21) {
      const kinds = ['wheat', 'moong', 'bare', 'fallow'];
      svg = cellPanel({ x: 8, y: 8, w: W - 16, h: H - 16 }, 0);
      if (p) {
        const tw = (W - 40) / 3, th = tw * 0.74;
        kinds.forEach((c, r) => [0.2, 0.6, 1].forEach((sg, i) => { svg += Cast.fieldTile(16 + i * (tw + 4), 16 + r * (th + 6), tw, th, { crop: c, stage: sg, id: `fq${r}${i}` }); }));
        const by = 16 + 4 * (th + 6) + 8, bw = Math.min(150, (W - 40) / 2);
        kinds.forEach((c, i) => { svg += Cast.fieldTile(W / 2 - bw - 4 + (i % 2) * (bw + 8), by + Math.floor(i / 2) * 116, bw, 110, { crop: c, stage: 1, id: `fb${i}` }); });
      } else {
        kinds.forEach((c, r) => {
          const y = 14 + r * 118;
          [0.2, 0.6, 1].forEach((sg, i) => { svg += Cast.fieldTile(24 + i * 160, y, 150, 110, { crop: c, stage: sg, id: `fq${r}${i}` }); });
          svg += Cast.fieldTile(504, y + 20, 90, 70, { crop: c, stage: 1, id: `fs${r}` });
        });
        svg += Cast.fieldTile(W - 76, 200, 64, 50, { crop: 'bare', ghost: true, id: 'fg' });
      }
    }
    return { svg, over };
  }

  /** Wave 5 boards (b22-b28). */
  _wave5(st, k) {
    const W = st.W, H = st.H, p = st.portrait;
    let svg = '', over = '';
    const box = (id, x, y, w, h, body) => `<defs><clipPath id="${id}c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/></clipPath></defs><g clip-path="url(#${id}c)">${sky(`${id}s`, x, y, w, h)}${body}</g>`
      + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
    if (k === 22 || k === 23) {
      const conf = k === 22 ? [[360, 230, { bloom: 0 }, 'clear lake'], [360, 230, { bloom: 0.6, plants: 0.45, dead: 0.25 }, 'bloom 0.6']]
        : [[300, 220, { bloom: 1, plants: 0, dead: 1, fishDead: 1 }, 'bloom, dead'], [360, 230, { bloom: 1, plants: 0.3, dead: 0.5, fishDead: 0.5 }, 'half way']];
      let y = 8;
      conf.forEach(([w0, h0, o, name], i) => {
        const sc = Math.min(1, (W - 16) / w0), w = w0 * sc, h = h0 * sc, x = p ? (W - w) / 2 : 12, id = `lk${k}${i}`;
        const Lk = Cast.lakeSection(x, y, w, h, { ...o, id, t: 0 });
        svg += box(`${id}b`, x, y, w, h, Lk.svg);
        over += p ? Cast.tagBeside(x + w / 2, y + h, name, 'below', { gap: 2 }) : Cast.tagBeside(x + w + 8, y + h / 2, name, 'right');
        y += h + (p ? 64 : 16);
      });
    } else if (k === 24) {
      const top = p ? 250 : 220, cw = (W - 24) / 3, s = Math.min(1.25, cw / 150);
      svg += `<rect x="8" y="8" width="${W - 16}" height="${top}" rx="14" style="fill:${Cast.mixc(Cast.LAND.water, Cast.LAND.deep, 50)}"/>`;
      [0, 0.5, 1].forEach((b, i) => { const x = 12 + cw * (i + 0.5); svg += Cast.coral(x, top - 14, s, { bleach: b, id: `cr${i}` }); over += Cast.tagBeside(x, top + 4, `bleach ${b}`, 'below', { gap: 0 }); });
      const gy = H - 30;
      svg += `<rect class="ec-land" x="8" y="${gy - 4}" width="${W - 16}" height="26" rx="6" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.soil, 60)}"/>` + Cast.forest(20, gy, W - 40, p ? 200 : 150, { seed: 2 });
    } else if (k === 25) {
      const cols = p ? 1 : 2, cw = (W - 24) / cols, fh = p ? 120 : 160, rh = p ? 100 : 150;
      [0.5, 1].forEach((cl, i) => {
        const x = 8 + (p ? 0 : i * (cw + 8)), y0 = p ? 8 + i * (fh + rh + 70) : 8, gy = y0 + fh + 20, at = {};
        const F = Cast.forest(x + 8, gy, cw - 16, fh * 0.78, { cleared: cl, ghost: true, seed: 3, at });
        const xs = [...at.trees, ...at.stumps].map((q) => q.x).sort((a, b) => a - b).filter((_, j) => j % 2 === 0);
        svg += box(`fr${i}`, x, y0, cw, fh + 30, F) + Cast.rootCut(x, gy + 10, cw, rh, { cleared: cl, xs, id: `rc${i}` });
        over += Cast.tagBeside(x + cw / 2, gy + 10 + rh, `cleared ${cl}`, 'below', { gap: 4 });
      });
    } else if (k === 26) {
      const s = p ? Math.min(0.95, (W - 30) / 300) : 0.95, gy1 = p ? 250 : 270, gy2 = p ? 520 : 270;
      const x1 = p ? W / 2 + 10 : W * 0.28, x2 = p ? W / 2 + 10 : W * 0.75, at = {};
      svg += box('pwd', 8, 8, p ? W - 16 : W / 2 - 12, gy1 + 8, `<rect class="ec-land" x="0" y="${gy1}" width="${W}" height="30" style="fill:${Cast.LAND.grass}"/>` + Cast.powerStation(x1, gy1, s, { at, id: 'pw1' }));
      const nx = p ? 8 : W / 2 + 4, ny = p ? gy1 + 24 : 8, nw = p ? W - 16 : W / 2 - 12, nh = gy2 + 8 - ny;
      svg += `<defs><clipPath id="pwnc"><rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" rx="14"/></clipPath></defs><g clip-path="url(#pwnc)"><rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" style="fill:${Cast.mixc('var(--sim-bg-deep)', 'var(--sim-nucleus)', 80)}"/>`
        + Cast.stars(nx, ny, nw, nh * 0.4, 18, 5) + `<rect class="ec-land" x="${nx}" y="${gy2}" width="${nw}" height="30" style="fill:${Cast.mixc(Cast.LAND.grass, 'var(--sim-bg-deep)', 50)}"/>` + Cast.powerStation(x2, gy2, s, { night: true, id: 'pw2' }) + '</g>'
        + `<rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" rx="14" style="fill:none;stroke:var(--sim-stroke);stroke-width:2.5"/>`;
      over += Cast.tagBeside(at.chimney.x + 10, at.chimney.y + 10, 'chimney', 'right');
      const cy = H - 30;
      svg += `<rect class="ec-land" x="8" y="${cy - 6}" width="${W - 16}" height="30" rx="6" style="fill:${Cast.mixc(Cast.LAND.grass, Cast.LAND.dryGrass, 70)}"/>`;
      this._lay.cows = [{ x: W * 0.25, y: cy, len: 90 }, { x: W * 0.68, y: cy, len: 130 }];
      over += Cast.tagBeside(W * 0.25, cy - 70, 'cow lie 90', 'above', { gap: 0 }) + Cast.tagBeside(W * 0.68, cy - 100, 'lie 130', 'above', { gap: 0 });
    } else {
      const list = k === 27 ? ACTIONS : THINGS, cells = grid(W, H, list.length, p ? 2 : k === 27 ? 4 : 3);
      this._lay.cells = cells;
      cells.forEach((c, i) => {
        const a = this._area(c); a.gy = a.y + a.h - 4;
        const s = Math.min(a.w / 130, a.h / 118), at = {};
        svg += cellPanel(c, i) + `<g data-cell="${i}">${list[i].fn(a, s, 0.08, at)}</g>`;
        if (at.child) this._lay.child = { x: Math.max(c.x + 22 * s, at.child.x + 8 * s), y: a.gy, h: 76 * s };
        over += Cast.tagBeside(c.x + c.w / 2, c.y + c.h - 52, list[i].name, 'below', { gap: 6 });
      });
    }
    return { svg, over };
  }

  /** b6: the picture area of a cell (above its tag) and its ground line. */
  _area(c) { const a = { x: c.x + 6, y: c.y + 6, w: c.w - 12, h: c.h - 64 }; a.gy = a.y + a.h * 0.72; return a; }

  animate() {
    if (this.stepIndex === 27 && this._lay?.cells) {
      const c = this._lay.cells[0], a = this._area(c); a.gy = a.y + a.h - 4;
      const s = Math.min(a.w / 130, a.h / 118), g = this.live.shape('wind', 'g');
      g.innerHTML = `<rect x="${c.x + 3}" y="${c.y + 3}" width="${c.w - 6}" height="${a.gy - c.y + 2}" rx="12" style="fill:var(--sim-bg-surface)"/>` + ACTIONS[0].fn(a, s, 0.08 + (this.clock ?? 0) * 0.35);
      return;
    }
    if (this.stepIndex === 15 && this._lay?.fire) { const F = this._lay.fire; this.live.shape('fire', 'g').innerHTML = Cast.fire(F.x, F.gy, F.s, { kind: 'log', phase: (this.clock ?? 0) * 1.3 }); return; }
    if (this.stepIndex === 6 && this._lay?.cells) {
      const c = this._lay.cells[5], a = this._area(c), s = Math.min(1.1, a.w / 150, a.h / 120), at = {};
      const x = a.x + a.w / 2 - 48 * s, y = a.y + a.h * 0.42;
      this.live.shape('ac', 'g').innerHTML = Cast.acUnit(x, y, s, { phase: (this.clock ?? 0) * 1.6, at });
      heatOut(this.live, 'acheat', at.vent.x + at.vent.w * 0.2, at.vent.y, at.vent.w * 0.6, { strength: 0.9, h: Math.min(70, a.h * 0.4), n: 3, run: RUN });
      return;
    }
    if (this.stepIndex !== 3 || !this._lay?.cells) return;
    const i = PLACES.findIndex((q) => q.live), g = this.live.shape('pump', 'g');
    g.innerHTML = this._place(PLACES[i], this._lay.cells[i], (this.clock ?? 0) / 2.4);
  }

  _paintSprites(ctx, c) {
    const Lay = this._lay;
    if (!Lay) return;
    if (Lay.k <= 1 && Lay.L) {
      const L = Lay.L, hh = Math.min(150, Lay.H * 0.3, Lay.W * 0.36), W = Lay.W;
      const fb = { ...L.flock }, x0 = Math.max(fb.x, W * 0.3), x1 = Math.min(fb.x + fb.w, W - 8);
      fb.x = x0; fb.w = x1 - x0;
      Cast.flock(ctx, c, fb, Lay.k ? 4 : 7, { len: hh * 0.66 });
      Cast.shepherd(ctx, c, { x: Math.max(W * 0.12, L.shepherd.x), y: L.shepherd.y }, { h: hh });
      return;
    }
    if (Lay.k === 26 && Lay.cows) { Lay.cows.forEach((q, i) => Cast.cow(ctx, c, q, { len: q.len, pose: 'lie', facing: i ? -1 : 1 })); return; }
    if (Lay.k === 27 && Lay.child) { Cast.person(ctx, c, Lay.child, 'child', { h: Lay.child.h, facing: 1 }); return; }
    if (Lay.k === 15 && Lay.goats) { Lay.goats.forEach((g) => Cast.goat(ctx, c, { x: g.x, y: g.y }, g.coat, { len: g.len, facing: g.facing, pose: g.pose })); return; }
    if (Lay.k === 19 && Lay.people) { const Pp = Lay.people; Cast.person(ctx, c, Pp.adult, 'adult', { h: Pp.adult.h, facing: 1 }); Cast.person(ctx, c, Pp.child, 'child', { h: Pp.adult.h * 0.6, facing: -1, bag: true }); return; }
    if (Lay.k === 11 && Lay.walker) { Cast.person(ctx, c, Lay.walker, 'walker', { h: Lay.walker.h, facing: -1 }); return; }
    if (Lay.k !== 5 || !Lay.cells) return;
    Lay.cells.forEach((cell, i) => {
      const it = LIVING[i], gy = cell.y + cell.h - 60, x = cell.x + cell.w / 2, room = cell.h - 80;
      if (it.kind) Cast.animal(ctx, c, it.kind, { x, y: gy }, { len: Math.min(it.len * 1.3, cell.w * 0.8, room * 1.3), coat: it.coat, pose: 'stand' });
      else if (it.who === 'shepherd') Cast.shepherd(ctx, c, { x: x - 10, y: gy }, { h: Math.min(140, room) });
      else Cast.person(ctx, c, { x, y: gy }, it.who, { h: Math.min(140, room) });
    });
  }
}
