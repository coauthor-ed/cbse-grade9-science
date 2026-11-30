// OxygenCycleScene - blk-l10-s04, 3 beats (ask a1 after beat 0: no scene change). Fig 13.16 as a picture: a snowy range
// behind, a factory with its chimney (left), a cow lying on the grass (centre), a broadleaf tree (right), the O2 store in
// the sky at the top. Four open arcs (tokenRun pairs: O2 one way, CO2 back beside it, 48 px apart):
// industrial combustion (air -> chimney), animal respiration (air -> cow), plant respiration (air -> tree), photosynthesis
// (tree -> air). Beat 0: the two taking arcs + rust on an old plough; tree arcs dim. Beat 1: plant respiration, a sun and
// a moon lit in turn (by day and by night). Beat 2: sunlight on the crown, photosynthesis carries more O2 up than plant
// respiration takes down; then all four arcs run together (balance). Every frame comes from the beat and the clock only.
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import { solveAnimal } from 'simulations/base/kit/SimAnimal.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, sky, sun, tag, pill, formula, keep, tokenRun, sunBand, smoke, co2Out, clamp01 } from '../shared/EmlFlow.js';

const RUN = 16;
const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const OFF = 24;
const f = (v) => (Math.round(v * 10) / 10).toString();
const OX = 'var(--sim-oxygen)';
const RUST = Cast.mixc('var(--sim-flame)', Cast.T('strata-3'), 45);

const CSS = Cast.CAST_CSS + `
.sv-stage > svg.sv-live { overflow: hidden; clip-path: inset(0 round 16px); }
.oc-part { transition: opacity 0.4s ease; }
`;

export class OxygenCycleScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [[{ idx: 0, dwellMs: null }]] };
  static WIDTH = 580;
  static HEIGHT = 410;
  static PORTRAIT_WIDTH = 380;
  static PORTRAIT_HEIGHT = 410;
  static CONTROLS = [];
  static ARIA_LABEL = 'The oxygen cycle over a meadow with snowy mountains behind. Oxygen from the air goes down into a factory chimney (industrial combustion) and into a lying cow (animal respiration), and carbon dioxide comes back up from both. A little oxygen goes into rust on an old iron plough. The tree also takes oxygen in and gives carbon dioxide out, by day and by night. In sunlight the tree takes in carbon dioxide and sends more oxygen back up to the air by photosynthesis.';

  css() { return CSS; }
  stageHeight() { return 410; }
  async setup() { this.sprites = Cast.spriteLayer(this); await super.setup(); }
  destroy() { this.sprites?.remove(); super.destroy(); }
  enter() { this.play(RUN); }
  busy() { return false; }
  repaint() { super.repaint(); this.sprites?.paint((ctx, c) => this._life(ctx, c)); }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const gy = H - (p ? 62 : 66), TS = p ? 18 : 20;
    const G = { W, H, p, gy, TS };
    // fix F1w5: one O2 lane per arc (offset 0) that starts under the store and ends AT its subject (chimney mouth, the
    // cow's nose, the crown edge); CO2 leaves each user as a short local puff (co2Out), so no lane pairs crowd the sky.
    // Lane starts sit about 50 px apart under the store; the tree and the Sun stay wholly inside the stage.
    G.store = p ? { x: 230, y: 66, w: 180, h: 44 } : { x: 260, y: 64, w: 280, h: 44 };
    G.fac = p ? { x: 44, s: 0.55 } : { x: 70, s: 0.8 };
    G.plough = p ? { x: W - 44, s: 0.42 } : { x: W - 74, s: 0.64 };
    G.cow = p ? { x: 220, len: 112 } : { x: 336, len: 140 };
    G.tree = p ? { x: 300, h: 160 } : { x: 470, h: 196 };
    const th = G.tree.h;
    G.crown = { x: G.tree.x, y: gy - th * 0.78, rx: th * 0.44, ry: th * 0.3, top: gy - th * 1.06 };
    const sk = solveAnimal({ x: G.cow.x, y: gy + 6, length: G.cow.len, facing: -1, kind: 'cow', pose: 'lie' });
    G.nose = sk?.anchors?.nose ?? { x: G.cow.x - G.cow.len * 0.5, y: gy - 10 };
    G.chim = { x: G.fac.x + 52 * G.fac.s, y: gy - 170 * G.fac.s };
    const S = G.store, c = G.crown, sb = S.y + S.h / 2 + 18, n = G.nose, ch = G.chim;
    // O2 direction for every arc (from the air down, or from the tree up)
    G.arcs = p ? {
      // O2 for burning goes into the furnace shed beside the chimney; the chimney top is left to the smoke and CO2
      comb: [[S.x - 90, sb], [ch.x + 40, (sb + ch.y) / 2], [ch.x + 26, ch.y + 42]],
      anim: [[S.x - 26, sb], [n.x + 4, (sb + n.y) / 2 + 20], [n.x - 2, n.y - 26]],
      pres: [[S.x + 8, sb], [c.x - c.rx * 0.75, (sb + c.top) / 2 + 6], [c.x - c.rx * 0.9, c.y - 18]],
      phot: [[c.x - 4, c.top + 6], [c.x - 2, (sb + c.top) / 2], [S.x + 62, sb]],
      photCo2: [[c.x - c.rx * 1.25, c.y + 30], [c.x - c.rx * 0.88, c.y + 14]],
    } : {
      comb: [[S.x - 104, sb], [ch.x + 66, (sb + ch.y) / 2 + 10], [ch.x + 44, ch.y + 62]],
      anim: [[S.x - 24, sb], [n.x + 2, (sb + n.y) / 2 + 10], [n.x - 2, n.y - 26]],
      pres: [[S.x + 78, sb], [c.x - c.rx * 1.25, c.y - c.ry * 0.95], [c.x - c.rx * 0.9, c.y - c.ry * 0.5]],
      phot: [[c.x - 2, c.top + 10], [c.x, c.top - 26], [c.x - 22, S.y + 18], [S.x + S.w / 2 + 14, S.y + 6]],
      photCo2: [[c.x - c.rx * 1.95, c.y - 40], [c.x - c.rx * 1.45, c.y - 14], [c.x - c.rx * 0.98, c.y + 6]],
    };
    G.sunAt = p ? { x: W - 24, y: 150, r: 14 } : { x: W - 32, y: 112, r: 19 };
    // beat 1 Sun / Moon in turn: top left (key light side), its 'by day' / 'by night' tag under it
    G.dnAt = p ? { x: 30, y: 70, r: 15 } : { x: 40, y: 62, r: 18 };
    return G;
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, gy, TS } = G, s0 = Math.min(2, Math.max(0, this.stepIndex));
    this.G = G;
    const part = (op, svg, narr) => `<g class="oc-part"${narr ? ` data-narr="${narr}"` : ''} style="opacity:${op}">${svg}</g>`;
    let s = `<defs><clipPath id="ocClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#ocClip)">`;
    s += sky({ W, horizon: gy + 8, id: 'ocs' });
    // dark theme = night: the beat that needs the Sun (photosynthesis) first lifts the night sky to day, so the Sun never
    // sits in a night sky (beat 1 does the same per frame while it is day)
    let dk = false;
    try { dk = /00$/.test(getComputedStyle(this.root).getPropertyValue('--sim-set-sun').trim()); } catch (e) { dk = false; }
    this._dark = dk;
    if (s0 === 2 && dk) s += `<rect x="0" y="0" width="${W}" height="${f(gy + 8)}" style="fill:var(--sim-set-shaft);opacity:0.62"/>`;
    if (s0 === 1) {
      s += `<rect data-oc="night" x="0" y="0" width="${W}" height="${f(gy + 8)}" style="fill:${COL.night};opacity:0"/>`;
      if (dk) s += `<rect data-oc="day" x="0" y="0" width="${W}" height="${f(gy + 8)}" style="fill:var(--sim-set-shaft);opacity:0.5"/>`;
    }
    if (s0 === 2) s += sun(G.sunAt.x, G.sunAt.y, G.sunAt.r, { id: 'ocs', W });
    // snowy range behind (Fig 13.16)
    const R = p
      ? [[W * 0.16, 150, 170], [W * 0.5, 190, 210], [W * 0.84, 140, 160]]
      : [[W * 0.12, 160, 210], [W * 0.42, 214, 270], [W * 0.7, 170, 220], [W * 0.96, 130, 180]];
    let rng = '';
    for (const [x, h, w] of R) rng += Cast.everest(x, gy + 6, w, h, { snow: 0.55 });
    s += `<g data-narr="mountains" style="opacity:0.92">${rng}</g>`;
    // meadow + a thin cut of soil under it
    s += Cast.section({ x: -8, y: gy, w: W + 16, h: 360, strataH: (H - gy) / 360, id: 'ocsec', sea: false, mountain: 0, lake: false, trees: false, seed: 4 }).svg;
    for (let i = 0; i < (p ? 7 : 10); i++) s += Cast.grassClump(W * (0.03 + i * (p ? 0.15 : 0.1)) + (i % 3) * 7, gy + 3, 12 + (i % 4) * 3);
    // the O2 store in the sky
    s += part(1, this._store(G, s0), 'air');
    // factory (left), old plough (rust), tree (right)
    const lit0 = s0 === 0, lit1 = s0 === 1;
    s += part(lit0 || s0 === 2 ? 1 : 0.4, Cast.factory(G.fac.x, gy + 2, G.fac.s), 'combustion');
    if (lit0) s += `<ellipse cx="${f(G.plough.x)}" cy="${f(gy - 12)}" rx="${f(110 * G.plough.s)}" ry="${f(34 * G.plough.s)}" style="fill:${RUST};opacity:0.28"/>`;
    s += part(lit0 ? 1 : 0.4, Cast.rustPlough(G.plough.x, gy + 4, G.plough.s), 'rust');
    s += part(lit0 ? 0.45 : 1, Cast.tree(G.tree.x, gy + 4, G.tree.h, { kind: 'broadleaf', seed: 3 }), lit1 ? 'plant-respiration' : 'photosynthesis');
    s += this._tags(G, s0);
    s += '</g>';
    return { svg: s };
  }

  _store(G, s0) {
    const S = G.store, x0 = S.x - S.w / 2, y0 = S.y - S.h / 2, band = Cast.mixc(COL.cloud, OX, 82);
    let q = `<rect x="${f(x0)}" y="${f(y0 + 4)}" width="${f(S.w)}" height="${f(S.h)}" rx="${f(S.h / 2)}" style="fill:${shade(band, 70)};opacity:0.6"/>`
      + `<rect x="${f(x0)}" y="${f(y0)}" width="${f(S.w)}" height="${f(S.h)}" rx="${f(S.h / 2)}" style="fill:${band};stroke:${shade(band, 62)};stroke-width:2.5"/>`
      + `<rect x="${f(x0 + 14)}" y="${f(y0 + 5)}" width="${f(S.w - 28)}" height="6" rx="3" style="fill:${glossOf(band, 40)};opacity:0.7"/>`;
    const n = G.p ? 3 : 3, gap = S.w / n;
    for (let i = 0; i < n; i++) q += pill('O2', x0 + gap * (i + 0.5), S.y + 2, { size: 26, narr: 'pill-o2' });
    const fm = formula('O2', G.p ? 25 : G.TS), tw = G.TS * 0.6 * 11 + fm.w; // portrait: the slide shows it at about 0.7, subscript 12 px+
    q += G.p ? tag(4, 22, fm.html + ' in the air', { size: G.TS, w: tw, align: 'left' }) : tag(S.x, y0 - G.TS * 0.9 - 4, fm.html + ' in the air', { size: G.TS, w: tw });
    return q;
  }

  _tags(G, s0) {
    const { p, gy, TS } = G, out = [];
    const tg = (x, y, text, align, o = {}) => out.push(tag(x, y, text, { size: TS, align, tone: 'var(--sim-accent)', ...o }));
    const over = (x, text) => tg(x, gy - (p ? 84 : 96), text, undefined); // above the cow's back, under the crown
    void over;
    if (s0 === 0) {
      tg(4, p ? 68 : 36, ['Industrial', 'combustion'], 'left', { narr: 'combustion' });
      // beside the animal lane, right of it, above the cow's back and clear of the crown
      if (p) tg(G.W - 2, 146, ['Animal', 'respiration'], 'right', { narr: 'animal' });
      else tg(380, 272, ['Animal', 'respiration'], undefined, { narr: 'animal' });
      // rust: on the soil just under the plough (beside it, never on it)
      tg(G.plough.x, gy + (p ? 30 : 32), 'rust', undefined, { narr: 'rust', tone: RUST });
    }
    if (s0 === 1) {
      // beside the plant-respiration lane, on its left
      if (p) tg(108, 150, ['Plant', 'respiration'], undefined, { narr: 'plant-respiration' });
      else tg(262, 156, ['Plant', 'respiration'], undefined, { narr: 'plant-respiration' });
    }
    if (s0 === 2) {
      if (p) tg(G.W - 4, 22, 'Photosynthesis', 'right', { narr: 'photosynthesis', size: 17 });
      else tg(G.W - 6, 26, ['Photosynthesis', 'puts more back'], 'right', { narr: 'photosynthesis', size: 18 });
      tg(4, p ? 68 : 36, 'balance', 'left', { narr: 'balance' });
    }
    return out.join('');
  }

  _life(ctx, c) {
    const G = this.G;
    if (!G) return;
    Cast.cow(ctx, c, { x: G.cow.x, y: G.gy + 6 }, { len: G.cow.len, pose: 'lie', facing: -1 });
    this.sprites.dim(false); // the cow is never greyed
  }

  animate() {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: RUN });
    const s0 = Math.min(2, Math.max(0, this.stepIndex)), t = L.t, W = G.W, A = G.arcs, p = G.p;
    // each beat shows only the arcs it names; beat 2 lets the two taking arcs join as faint lanes (the balance), no pills
    const join = s0 === 2 ? 0.42 * clamp01((t - 3) / 1.6) : 0;
    const al = { comb: s0 === 0 ? 1 : join, anim: s0 === 0 ? 1 : join, pres: s0 === 1 ? 1 : s0 === 2 ? 0.62 : 0, phot: s0 === 2 ? 1 : 0 };
    const nm = { comb: 'combustion', anim: 'animal', pres: 'plant-respiration', phot: 'photosynthesis' };
    const run = (k, P, n, per, kind = 'O2', key = k) => {
      if (al[k] <= 0) return;
      tokenRun(L, key, P, kind, n, { period: per, offset: 0, alpha: al[k], focus: al[k] === 1, run: RUN, W, narr: nm[k] });
    };
    if (s0 === 1) {
      // by day and by night in turn (6 s): the Sun, then the sky darkens and the Moon takes its place; the tree
      // keeps taking O2 in and giving CO2 out the whole time
      const u = ((t / 6) % 1 + 1) % 1, night = u < 0.5 ? clamp01((u - 0.42) / 0.08) : clamp01((1 - u) / 0.08), day = 1 - night;
      // the sky-only veils painted under the mountains (paint): night darkens, the dark theme's day lifts the night sky
      const nv = this.root?.querySelector('[data-oc="night"]'), dv = this.root?.querySelector('[data-oc="day"]');
      if (nv) nv.style.opacity = f(night * 0.55);
      if (dv) dv.style.opacity = f(day * 0.62);
      const S = G.dnAt, [sv, mv] = this._sunMoon(S.x, S.y, S.r);
      L.attrs(L.shape('psun', 'g', { html: sv }), { 'data-narr': 'plant-respiration', style: `opacity:${f(day)}` });
      L.attrs(L.shape('pmoon', 'g', { html: mv }), { 'data-narr': 'plant-respiration', style: `opacity:${f(night)}` });
      const dn = night > 0.5 ? 'by night' : 'by day';
      L.attrs(L.shape('dn', 'g', { html: tag(6, S.y + S.r + 26, dn, { size: G.TS, align: 'left', tone: 'var(--sim-accent)' }) }), { 'data-narr': 'plant-respiration' });
    }
    if (s0 === 2) {
      const c = G.crown, S = G.sunAt;
      sunBand(L, 'sb', [S.x - S.r * 0.9, S.y + S.r * 1.1], [c.x + c.rx * 0.55, c.y - c.ry * 0.45], { n: 5, w: p ? 40 : 54, glow: 0.6, narr: { band: 'photosynthesis', reflected: 'photosynthesis', absorbed: 'photosynthesis' } });
    }
    // beat 0: O2 down into the chimney and to the cow's nose; CO2 leaves each as a short rising puff
    run('comb', A.comb, s0 === 0 ? 1 : 0, 4.2);
    run('anim', A.anim, s0 === 0 ? 2 : 0, 5.6);
    if (s0 === 0) {
      const ch = G.chim, n = G.nose;
      // smoke drifts low to the left; the CO2 pill rises straight up above it, clear of the puffs
      smoke(L, 'sm', ch.x, ch.y, { strength: 0.26, h: p ? 30 : 40, dir: [-1, -0.15], run: RUN });
      co2Out(L, 'cc', ch.x + 2, ch.y - 34, { n: 1, dir: [-0.15, -1], h: p ? 50 : 66, period: 4.2, narr: 'combustion', run: RUN });
      // the cow breathes CO2 out low and to the left, away from the O2 coming down to its nose (landscape only: no room at 380)
      if (!p) co2Out(L, 'ca', n.x - 30, n.y + 8, { n: 1, dir: [-1, -0.25], h: 16, period: 5.6, narr: 'animal', run: RUN });
      // a little O2 sinks into the iron and makes rust
      const x = G.plough.x, y = G.gy - 6;
      tokenRun(L, 'rust', p ? [[W - 30, y - 64], [W - 32, y - 40], [x + 8, y - 12]] : [[W - 34, y - 84], [W - 38, y - 52], [x + 12, y - 12]], 'O2', 1, { period: 4.5, focus: true, run: RUN, W, narr: 'rust' });
      const g = 0.5 + 0.5 * Math.sin(t * 2.4);
      L.attrs(L.shape('rglow', 'ellipse'), { cx: f(x - 6), cy: f(y - 6), rx: f(80 * G.plough.s), ry: f(22 * G.plough.s), style: `fill:${RUST};opacity:${f(0.15 + 0.25 * g)}`, 'data-narr': 'rust' });
    }
    // plant respiration: one slow O2 pill in (beat 1 lit; beat 2 dimmer); its CO2 puffs out of the crown in beat 1
    run('pres', A.pres, 1, 6);
    if (s0 === 1) co2Out(L, 'cp', G.crown.x - G.crown.rx * 0.95, G.crown.y + 18, { n: 1, dir: [-1, -0.2], h: p ? 44 : 64, period: 6, narr: 'plant-respiration', run: RUN });
    // photosynthesis: CO2 in from the air, and three O2 pills on a faster run back up (more out than respiration takes)
    run('phot', A.photCo2, 1, 4, 'CO2', 'photc');
    // portrait: the lane is short (about 80 px), so one O2 pill on a fast run (no stacked pills)
    run('phot', A.phot, p ? 1 : 2, p ? 2.6 : 3.4);
  }

  _sunMoon(x, y, r) {
    const moon = Cast.mixc(COL.cloud, COL.sun, 72);
    return [sun(x, y, r, { glow: false }),
      `<path d="M${f(x + r * 0.2)} ${f(y - r)}A${f(r)} ${f(r)} 0 1 0 ${f(x + r * 0.2)} ${f(y + r)}A${f(r * 0.42)} ${f(r * 0.98)} 0 1 1 ${f(x + r * 0.2)} ${f(y - r)}Z" style="fill:${moon};stroke:${shade(moon, 60)};stroke-width:2.2"/>`
      + `<ellipse cx="${f(x - r * 0.5)}" cy="${f(y - r * 0.3)}" rx="${f(r * 0.18)}" ry="${f(r * 0.32)}" style="fill:${glossOf(moon, 40)};opacity:0.8"/>`];
  }
}
