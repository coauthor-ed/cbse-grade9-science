// WarmingWaterCycleScene - blk-l08-s04 (4 beats), the answer to the rain predict. Drawn from the cast.
// Beat 0: the two fields of the predict: the burst runs off and carries soil away, the slow rain soaks in and
// the ground water under it rises further. Beat 1: a thermometer rises; heavy rain floods one field, the other
// dries and cracks. Beat 2: a glacier shrinks, its river runs to the coast, the sea rises to the first houses.
// Beat 3: one small figure with all five spheres; tap a sphere to light its part.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { deepSea, seaLife } from './SeaLife.js';
import { RUN, COL, sky, sun, cloud, tag, track, rainFall, runOff, seep, riseUp, flowDown, easeOut } from '../shared/EmlFlow.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const CHIPS = [
  { id: 'cryo', label: 'Cryosphere', targets: ['cryo'], tone: 5 },
  { id: 'hydro', label: 'Hydrosphere', targets: ['hydro'], tone: 7 },
  { id: 'atmo', label: 'Atmosphere', targets: ['atmo'], tone: 1 },
  { id: 'geo', label: 'Geosphere', targets: ['geo'], tone: 8 },
  { id: 'bio', label: 'Biosphere', targets: ['bio'], tone: 3 },
];
const SPHERE_TAG = { cryo: 'glaciers', hydro: ['rivers and', 'oceans'], atmo: 'moisture', geo: ['soil', 'erosion'], bio: ['crops and', 'fisheries'] };
const GW0 = 0.4, GW = [0.5, 0.82];      // ground water level before and after the rain (left burst, right slow)
const RISE = 3.2;                        // seconds for the ground water / glacier / sea changes
const f1 = (v) => (+v).toFixed(1);

/** A plain sea strip: lit top, deeper bottom, ripples (b1, behind the cards). */
function seaStrip(x, y, w, h, id) {
  const wat = Cast.LAND.water, dp = Cast.mixc(Cast.LAND.deep, Cast.T('strata-6'), 82);
  let rp = ''; for (let i = 0; i < 12; i++) rp += `M${f1(x + 10 + i * w / 12)} ${f1(y + 10 + (i % 2) * 9)}q8 -4 16 0q8 4 16 0`;
  return `<g data-narr="sea"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(y)}" x2="0" y2="${f1(y + h)}"><stop offset="0" style="stop-color:${glossOf(wat, 80)}"/><stop offset="0.4" style="stop-color:${wat}"/><stop offset="1" style="stop-color:${dp}"/></linearGradient></defs>`
    + `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" style="fill:url(#${id})"/>`
    + `<path d="M${f1(x)} ${f1(y + 1.5)}H${f1(x + w)}" style="fill:none;stroke:${glossOf(wat, 40)};stroke-width:3.5"/>`
    + `<path d="${rp}" style="fill:none;stroke:${glossOf(wat, 35)};stroke-width:2.2;stroke-linecap:round;opacity:0.85"/></g>`;
}

function dimCss(ids) {
  const not = ids.map((i) => `:not([data-narr="${i}"])`).join('');
  return `<style>svg [data-narr]${not} { filter: grayscale(0.85) contrast(0.6) brightness(1.08); opacity: 0.5; }</style>`;
}

export class WarmingWaterCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'How warming changes the water cycle: slow rain soaks in while a burst runs off, heavier rain falls in some areas and drought comes to others, a glacier melts and the sea rises at a coastal city, and all five spheres are linked.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 444;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 560;

  tl = tapLight({ label: 'The five spheres', chips: CHIPS, onChange: () => this.repaint() });
  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return this.stepIndex === 3 ? (st.portrait ? 350 : 300) : (st.portrait ? 400 : 340); }

  async setup() {
    await super.setup();
    this.tl.mount(this.root, this);
    this.enter(this.stepIndex);
    this.repaint();
  }
  destroy() { this.tl.destroy(); super.destroy(); }
  enter(step) {
    if (!this.tl) return;
    this.tl.set({ lit: null, disabled: step !== 3 });
    const r = this.root?.querySelector?.('.tl-row');
    if (r) r.hidden = step !== 3;
    this.relayout?.();
    this.play(RUN);
  }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, p = st.portrait, step = this.stepIndex;
    let svg = `<defs><clipPath id="wwClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#wwClip)">`;
    if (step === 0) svg += this._fields(W, H, p);
    else if (step === 1) svg += this._wetDry(W, H, p);
    else svg += this._coast(W, H, p, step);
    return { svg: svg + '</g>' };
  }

  // ---- beat 0: the two fields with the outcome ---------------------------------------------------
  _boxes(W, H, p) {
    const gap = p ? 10 : 16, pw = (W - gap * 3) / 2, y = p ? 186 : 158, h = p ? 204 : 186;
    return [0, 1].map((i) => ({ x: gap + i * (pw + gap), y, w: pw, h }));
  }
  _field(b, i, g) {
    return Cast.section({ x: b.x - 4, y: b.y, w: b.w + 8, h: b.h, id: `wwf${i}`, sea: false, mountain: 0, lake: false, trees: 1, slope: 1, groundwater: g, seed: 2 });
  }
  _fields(W, H, p) {
    const B = this._boxes(W, H, p), sz = p ? 20 : 26, fy = p ? 136 : 96;
    let s = sky({ W, horizon: H, id: 'wws' });
    this.F = B.map((b, i) => this._field(b, i, GW[i]));
    B.forEach((b, i) => {
      s += `<clipPath id="wwc${i}"><rect x="${f1(b.x)}" y="0" width="${f1(b.w)}" height="${H}" rx="12"/></clipPath>`
        + `<g clip-path="url(#wwc${i})"><g data-narr="${i ? 'slow-land' : 'burst-land'}">${this.F[i].svg}</g></g>`;
      const cx = b.x + b.w * 0.5;
      s += i === 0 ? cloud(cx, fy, p ? 0.62 : 0.8, { narr: 'cloud', tone: shade(COL.cloud, 52) }) : cloud(cx, fy, p ? 0.5 : 0.62, { narr: 'cloud' });
      s += tag(cx, p ? 38 : 30, i === 0 ? ['One hour: run off', 'carries soil away'] : ['One week:', 'soaks in'], { size: p ? 18 : sz, narr: i ? 'slow' : 'burst', tone: i ? 'var(--sim-series-5)' : 'var(--sim-series-1)' });
    });
    return s;
  }
  _fieldsLive(live, W, H, p) {
    const B = this._boxes(W, H, p), fy = p ? 136 : 96, t = live.t;
    if (!this.F) this.F = B.map((b, i) => this._field(b, i, GW[i]));
    B.forEach((b, i) => {
      // the ground water rises over RISE seconds: repaint the field section at the new level
      const u = easeOut((t - 0.8) / RISE), lv = GW0 + (GW[i] - GW0) * u, key = lv.toFixed(2);
      const g = live.shape(`fl${i}`, 'g');
      g.setAttribute('clip-path', `url(#wwc${i})`);
      if (g.dataset.k !== key) { g.innerHTML = `<g data-narr="${i ? 'slow-land' : 'burst-land'}">${this._field(b, i, lv).svg}</g>`; g.dataset.k = key; }
      if (u < 1) live.more();
      const F = this.F[i], cw = i === 0 ? (p ? 120 : 160) : (p ? 90 : 120);
      rainFall(live, `rf${i}`, { x: b.x + b.w * 0.5 - cw / 2, y: fy + 2, w: cw, h: b.y - fy + b.h * 0.06 }, i === 0 ? { n: p ? 24 : 30, speed: 420, narr: 'burst' } : { n: p ? 5 : 6, speed: 150, narr: 'slow' });
      const rl = F.runLine.map(([x, y]) => [Math.max(b.x + 6, Math.min(b.x + b.w - 4, x)), y - 4]);
      runOff(live, `ro${i}`, rl, { strength: i === 0 ? 1 : 0.3, narr: i ? 'slow' : 'burst' });
      if (i === 0) this._soil(live, rl, p);
      const xs = F.seepX.filter((x) => x > b.x + 10 && x < b.x + b.w - 10);
      const mid = xs[Math.floor(xs.length / 2)] ?? b.x + b.w / 2;
      seep(live, `sp${i}`, mid, F.groundAt(mid) + 6, F.groundYAt(mid), { w: b.w * 0.6, strength: i === 0 ? 0.15 : 0.85, narr: i ? 'slow' : 'burst' });
    });
  }
  /** Brown soil specks carried off by the burst run off. */
  _soil(live, pts, p) {
    const tr = track(pts), t = live.t, n = p ? 5 : 7, g = live.shape('soil:g', 'g');
    g.setAttribute('data-narr', 'burst');
    for (let i = 0; i < n; i++) {
      const u = (t / 2.6 + i / n) % 1, a = tr.at(u * tr.L), op = Math.min(1, u * 8, (1 - u) * 6);
      live.attrs(live.shape(`soil:${i}`, 'circle', { parent: g }), { cx: f1(a.x + Math.sin(t * 4 + i) * 3), cy: f1(a.y - 5), r: p ? 4.5 : 5.5, style: `fill:${Cast.LAND.soil};stroke:${shade(Cast.LAND.soil, 60)};stroke-width:1.8;opacity:${op.toFixed(2)}` });
    }
  }

  // ---- beat 1: wet here, dry there -----------------------------------------------------------------
  // Two field cards (flood left, drought right), each with section() hills behind its field; a sea strip along the
  // bottom; vapour rises from the sea up the gap between the cards to the thermometer (warmer air, more moisture).
  _wb(W, H, p) {
    const gap = p ? 24 : 128, pw = (W - 16 - gap) / 2, y = p ? 120 : 84, h = p ? 214 : 202;
    return { L: { x: 8, y, w: pw, h }, R: { x: W - 8 - pw, y, w: pw, h }, tx: W / 2, ty: p ? 58 : 26, th: p ? 52 : 128, seaY: y + h - 10 };
  }
  _card(b, i, kind) {
    const hy = b.y + b.h * 0.2, id = `wwk${i}`;
    const S = Cast.section({ x: b.x - 6, y: hy + 4, w: b.w + 12, h: b.h * 0.62, strataH: 0.3, id: `${id}h`, sea: false, mountain: 0.75, snow: 0, lake: false, trees: kind === 'wet' ? 2 : 1, seed: 3 + i * 4 });
    const fld = kind === 'wet' ? Cast.floodField(b.x, b.y, b.w, b.h, { id: `${id}f`, level: 0.62 }) : Cast.dryField(b.x, b.y, b.w, b.h, { id: `${id}f` });
    return `<defs><clipPath id="${id}c"><rect x="${f1(b.x)}" y="${f1(b.y - 80)}" width="${f1(b.w)}" height="${f1(b.h + 80)}" rx="14"/></clipPath>`
      + `<clipPath id="${id}d"><rect x="${f1(b.x)}" y="${f1(hy - 1)}" width="${f1(b.w)}" height="${f1(b.y + b.h - hy + 1)}"/></clipPath></defs>`
      + `<g data-narr="${kind}"><g clip-path="url(#${id}c)">${S.svg}<g clip-path="url(#${id}d)">${fld}</g></g></g>`;
  }
  _wetDry(W, H, p) {
    const B = this._wb(W, H, p), sz = p ? 18 : 26;
    this.WB = B;
    let s = sky({ W, horizon: H, id: 'wws' });
    s += seaStrip(0, B.seaY, W, H - B.seaY + 4, 'wwsea');
    s += this._card(B.L, 0, 'wet') + this._card(B.R, 1, 'dry');
    s += cloud(B.L.x + B.L.w * 0.5, B.L.y + (p ? 40 : 46), p ? 0.42 : 0.5, { kind: 'tower', narr: 'wet', tone: shade(COL.cloud, 60) });
    s += sun(B.R.x + B.R.w * 0.66, B.R.y + (p ? 4 : 0), p ? 17 : 22, { glow: false, narr: 'dry' });
    s += tag(B.L.x, p ? 26 : 24, p ? ['heavier', 'rain here'] : 'heavier rain here', { size: p ? sz : 24, narr: 'wet', align: 'left' });
    s += tag(B.R.x + B.R.w, p ? 26 : 24, p ? ['drought', 'there'] : 'drought there', { size: sz, narr: 'dry', align: 'right' });
    return s;
  }
  _wetDryLive(live, W, H, p) {
    const B = this.WB ?? this._wb(W, H, p), t = live.t;
    const lv = 0.3 + 0.55 * easeOut(t / RISE);
    const g = live.shape('th', 'g');
    const key = lv.toFixed(2);
    if (g.dataset.k !== key) { g.innerHTML = Cast.thermometer(B.tx, B.ty, B.th, lv, { narr: 'thermometer' }); g.dataset.k = key; }
    if (lv < 0.849) live.more();
    // more vapour as the air warms: the wisps rise from the sea up the gap between the cards
    riseUp(live, 'sv', B.tx, B.seaY + 2, { w: p ? 22 : 90, h: B.seaY - B.ty - B.th - (p ? 14 : 20), n: p ? 2 : 3, narr: 'vapour' });
    const cx = B.L.x + B.L.w * 0.5, cw = B.L.w * 0.5;
    rainFall(live, 'hv', { x: cx - cw / 2, y: B.L.y + (p ? 42 : 48), w: cw, h: B.L.h * 0.42 }, { n: p ? 18 : 26, speed: 420, narr: 'wet' });
  }

  // ---- beats 2-3: glacier valley, plain with the town, sea at the left ------------------------------
  _cb(W, H, p, step) {
    const k = 0.26, h = 300, y = H - h * k, gw = p ? (step === 3 ? 150 : 200) : (step === 3 ? 180 : 214), gh = Math.min(gw * 1.1, y - 8);
    return { sec: { x: p ? -12 : -8, y, w: W + (p ? 24 : 16), h, strataH: k, id: 'wwsec', sea: 'left', seaW: p ? 0.26 : 0.28, mountain: 0.7, snow: 0.6, lake: false, trees: 1, seed: 6 },
      gl: { x: W - 8 - gw, y: y - gh + 4, w: gw, h: gh } };
  }
  _coastState(t, step) {
    if (step === 3) return { len: 0.4, lv: 1 };
    const u = easeOut((t - 0.4) / RISE), v = easeOut((t - 1.4) / RISE);
    return { len: 1 - 0.6 * u, lv: v };
  }
  /** Houses at 1.5 x the old coast town; b3 keeps one fewer house in portrait to make room for crops. */
  _town(S, p, step) {
    // b3 portrait: no hut (the narrow plain is the crops' place; the beat names crops, not houses)
    const x0 = S.seaSurface.x1, gy = S.soilTop + 3, n = step === 3 ? (p ? 0 : 1) : 2;
    if (!n) return { svg: '', front: { x: x0 + 20, y: gy - 50 }, top: { x: x0 + 20, y: gy - 50 }, x1: x0 + 2, stop: x0 + 8, gy };
    const H = [[x0 + (p ? 34 : 48), 'mud', p ? (step === 3 ? 0.42 : 0.5) : 0.62], [x0 + (p ? 80 : 108), 'concrete', p ? 0.44 : 0.56]].slice(0, n);
    const svg = H.map(([x, k, s]) => (k === 'mud' ? Cast.mudHouse(x, gy, s) : Cast.concreteHouse(x, gy, s))).join('');
    const last = H[H.length - 1];
    return { svg: `<g data-narr="town">${svg}</g>`, front: { x: H[0][0], y: gy - 100 * H[0][2] }, top: { x: H[0][0], y: gy - 100 * H[0][2] }, x1: last[0] + 60 * last[2], gy };
  }
  _coastArt(W, H, p, s, step) {
    const b = this._cb(W, H, p, step), S = Cast.section(b.sec), at = {};
    const gl = Cast.glacier(b.gl.x, b.gl.y, b.gl.w, b.gl.h, { length: s.len, at, id: 'wwgl' });
    return { S, at, b, svg: S.svg + deepSea(S, H, 'wwds') + `<g data-narr="glacier">${gl}</g>` };
  }
  /** The risen sea: a sheet of water creeping from the shore over the plain to the front house (lv 0..1). */
  _flood(A, T, lv) {
    const S = A.S, x0 = S.seaSurface.x0 - 6, sx = S.seaSurface.x1, xe = sx + ((T.stop ?? T.front.x - 12) - sx) * lv, top = S.seaSurface.y - (S.seaSurface.y - S.soilTop + 9) * lv;
    if (lv < 0.02) return '';
    const wat = Cast.LAND.water;
    return `<g data-narr="sea"><path d="M${f1(x0)} ${f1(top)}L${f1(xe - 8)} ${f1(top)}q10 0 10 ${f1(S.soilTop + 3 - top)}L${f1(x0)} ${f1(S.soilTop + 14)}Z" style="fill:${glossOf(wat, 88)};stroke:${shade(wat, 62)};stroke-width:2"/>`
      + `<path d="M${f1(x0 + 8)} ${f1(top + 4)}L${f1(xe - 12)} ${f1(top + 4)}" style="fill:none;stroke:${glossOf(wat, 30)};stroke-width:2.4;stroke-linecap:round"/></g>`;
  }
  _coast(W, H, p, step) {
    const sz = p ? 17 : 26, A = this._coastArt(W, H, p, this._coastState(99, step), step), S = A.S, b = A.b, T = this._town(S, p, step);
    this.A = A; this.T = T;
    let s = sky({ W, horizon: H * 0.7, id: 'wws' }) + A.svg + T.svg;
    // the old sea line stays, dashed
    s += `<g data-narr="sea"><path d="M${f1(S.seaSurface.x0)} ${f1(S.seaSurface.y - 1)}H${f1(S.seaSurface.x1 + 6)}" style="fill:none;stroke:${COL.cloud};stroke-width:3;stroke-dasharray:12 9;stroke-linecap:round;opacity:0.9"/></g>`;
    if (step === 2) { this._tags2 = this._coastTags(W, H, p, A, T); return s; }
    // beat 3: every sphere at rest: moisture cloud with rain, eroded soil, crops, fish in the sea
    s += this._flood(A, T, 1);
    const cl = this._cl(W, p, T);
    s += `<g data-narr="atmo">${cloud(cl.x, cl.y, p ? 0.5 : 0.66, { narr: 'atmo' })}</g>`;
    const cx0 = T.x1 + (p ? 4 : 8), cw = Math.max(44, b.gl.x - cx0 - (p ? 2 : 10));   // crops right of the hut, never across it
    s += `<g data-narr="bio">${Cast.wheatField(cx0, T.gy - 1, cw, p ? 34 : 42)}${seaLife(S, H, p)}</g>`;
    this._crop = { x: cx0, w: cw };
    const lit = this.tl.any() ? this.tl.lit() : [];
    const spot = {
      cryo: [b.gl.x - 6, b.gl.y + b.gl.h * 0.22, 'right'],
      hydro: [p ? 6 : 8, S.seaSurface.y - (p ? 74 : 78), 'left'],
      atmo: [cl.x + (p ? 0 : 0), cl.y - (p ? 64 : 76), 'center'],
      geo: [cx0 + cw * 0.5, T.gy + (p ? 36 : 40), 'center'],
      bio: [cx0 + cw * 0.5, T.gy - (p ? 64 : 76), 'center'],
    };
    for (const id of lit) {
      const [x, y, al] = spot[id];
      s += tag(x, y, SPHERE_TAG[id], { size: sz, narr: id, align: al === 'center' ? undefined : al });
    }
    // at rest every sphere is lit; a pressed chip lights its own part and dims the rest
    if (lit.length) {
      const EXTRA = { cryo: ['glacier', 'wwgl', 'bare', 'glacierValley', 'mountain', 'snow'], hydro: ['sea', 'seabed', 'river', 'plankton', 'fish'], geo: ['soil', 'bedrock', 'grass', 'groundwater'], bio: ['town', 'wheat', 'plankton', 'fish'], atmo: ['sky'] };
      s += dimCss(['sky', ...lit, ...lit.flatMap((id) => EXTRA[id])]);
    }
    return s;
  }
  _cl(W, p, T) { return { x: p ? 118 : W * 0.5, y: p ? 112 : 98 }; }
  /** Beat 2 tags: drawn on the live layer after the moving coast, so the coast never covers them. */
  _coastTags(W, H, p, A, T) {
    const b = A.b, S = A.S;
    const city = p ? { x: 4, y: T.top.y - 118, al: 'left', t: ['coastal cities', 'such as Mumbai', 'and Chennai'], sz: 17 }
      : { x: Math.min(T.front.x + 40, b.gl.x - 180), y: T.top.y - 64, al: undefined, t: ['coastal cities such as', 'Mumbai and Chennai'], sz: 22 };
    const ly0 = city.y + (p ? 30 : 30), lx = T.front.x + (p ? 4 : 10);
    const lead = `<path data-narr="city" d="M${f1(lx)} ${f1(ly0)}L${f1(lx)} ${f1(T.top.y - 6)}" style="fill:none;stroke:${COL.ink};stroke-width:3;stroke-linecap:round;opacity:0.8"/>`;
    const glt = p ? tag(b.gl.x + b.gl.w - 4, Math.max(20, b.gl.y - 22), 'glacier', { size: 17, narr: 'glacier', align: 'right' })
      : tag(b.gl.x - 8, b.gl.y + 30, 'glacier', { size: 26, narr: 'glacier', align: 'right' });
    return lead + glt
      + tag(p ? 4 : 8, S.seaSurface.y - (p ? 54 : 50), p ? ['sea', 'rises'] : 'sea rises', { size: p ? 17 : 26, narr: 'sea', align: 'left' })
      + tag(city.x, city.y, city.t, { size: city.sz, narr: 'city', align: city.al });
  }
  _coastLive(live, W, H, p, step) {
    const t = live.t, s = this._coastState(t, step);
    let A = this.A;
    if (step === 2) {
      const key = `${s.len.toFixed(2)}:${s.lv.toFixed(2)}`, g = live.shape('co', 'g');
      g.setAttribute('clip-path', 'url(#wwClip)');
      if (g.dataset.k !== key) {
        A = this._coastArt(W, H, p, s, step); const T = this._town(A.S, p, step);
        g.innerHTML = A.svg + T.svg + this._flood(A, T, s.lv); g.dataset.k = key; this._liveA = A;
      }
      A = this._liveA ?? A;
      if (t < RISE + 1.6) live.more();
      const tg = live.shape('tg', 'g');
      if (this._tags2 && tg.dataset.k !== this._tags2) { tg.innerHTML = this._tags2; tg.dataset.k = this._tags2; }
    }
    if (!A) return;
    const S = A.S, sn = A.at.snout ?? { x: A.b.gl.x + A.b.gl.w / 2, y: A.b.gl.y + A.b.gl.h };
    const sx = S.seaSurface.x1, gy = S.soilTop + 2, xm = this._crop ? this._crop.x + this._crop.w * 0.5 : sn.x - 60;
    // meltwater: from the snout down onto the plain, in front of the town, to the sea
    flowDown(live, 'rv', [[sn.x, sn.y], [sn.x - 16, gy + 6], [(xm + sx) / 2, gy + 9], [sx - 6, S.seaSurface.y + 6]], { w: p ? 8 : 10, narr: step === 3 ? 'hydro' : 'river' });
    if (step === 3) {
      const cl = this._cl(W, p, this.T);
      const on = (id) => !this.tl.any() || this.tl.has(id);
      if (on('atmo')) rainFall(live, 'mr', { x: cl.x - 40, y: cl.y + 2, w: 80, h: gy - cl.y - 50 }, { n: 8, narr: 'atmo' });
      if (on('geo') && this._crop) { const c = this._crop; runOff(live, 'er', [[c.x + 4, gy + 14], [c.x + c.w * 0.5, gy + 20], [c.x + c.w - 4, gy + 16]], { strength: 0.45, narr: 'geo' }); }
    }
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    const live = this.live, step = this.stepIndex;
    if (!st || !live) return;
    const W = st.W, H = st.H, p = st.portrait;
    if (step === 0) this._fieldsLive(live, W, H, p);
    else if (step === 1) this._wetDryLive(live, W, H, p);
    else this._coastLive(live, W, H, p, step);
  }
}
