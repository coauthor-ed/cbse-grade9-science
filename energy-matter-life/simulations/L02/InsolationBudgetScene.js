// InsolationBudgetScene - blk-l02-s03 (3 beats), the book's figure of sunlight and warming (Fig 13.5).
// A broad band of sunlight comes down from the Sun at the top right, through the top of the atmosphere and
// the clouds, to farmland. Beat 0: a square metre facing the rays at the top of the atmosphere, about 1.4 kW
// per square metre; the air and ground below are dimmed. Beat 1: the four things that happen to sunlight, all
// four animated; a chip lights one path. Beat 2: a clear sky; a square metre of ground is lit and warms,
// about 1 kW per square metre. The ray counts are a picture: the book gives no shares, so none are printed.
import { SvgScene, glossOf } from 'simulations/base/kit/SimSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, cloud, heatOut, keep, grow, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
// beat 1: a ray that meets a cloud is turned back (ra) or taken in (aa) there; FREE sets the ray count
const FREE = ['as', 'rs', 'as', 'aa', 'as', 'rs', 'as', 'as', 'as', 'as'];
const CLEAR = ['as', 'as', 'as', 'as', 'aa', 'as', 'as', 'as', 'aa', 'as'];
const CHIPS = [
  { id: 'ra', label: 'Reflected by atmosphere and clouds', targets: ['ra'], tone: 1 },
  { id: 'aa', label: 'Absorbed by atmosphere and clouds', targets: ['aa'], tone: 6 },
  { id: 'rs', label: "Reflected by the Earth's surface", targets: ['rs'], tone: 2 },
  { id: 'as', label: "Absorbed by the Earth's surface", targets: ['as'], tone: 8 },
];
const TONE = { ra: 1, aa: 6, rs: 2, as: 8 };
const f = (v) => (Math.round(v * 10) / 10).toString();
const DA = 'stroke-dasharray:64 30';

const CSS = Cast.CAST_CSS + `
.svs:not([data-step="1"]) .tl-row { display: none; }
.svs .tl-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ib-read { position: absolute; line-height: 1.3; transform: translateY(-50%); padding: 6px 16px 8px; border-radius: 18px; pointer-events: none;
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--sim-accent);
  box-shadow: 0 calc(4px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-accent) 55%, black);
  font: 600 22px/1.2 var(--sim-font); color: var(--sim-label); white-space: nowrap; transition: opacity 0.35s ease; }
.ib-read b { display: block; margin-bottom: 4px; font: 700 32px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); }
.ib-read--dim { opacity: 0.45; border-color: var(--sim-stroke); box-shadow: none; }
.ib-read--p { font-size: 20px; } .ib-read--p b { font-size: 28px; }
.ib-word { position: absolute; transform: translateY(-50%); pointer-events: none; font: 700 22px/1.15 var(--sim-font-display, var(--sim-font));
  color: var(--sim-label); background: color-mix(in oklab, var(--sim-bg-surface) 88%, transparent); padding: 2px 10px; border-radius: 12px; }
`;

export class InsolationBudgetScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A broad band of sunlight coming down from the Sun through the top of the atmosphere and the clouds to farmland: part is reflected and part is absorbed on the way.';
  static CONTROLS = [];
  static WIDTH = 540;
  static HEIGHT = 440;
  tl = tapLight({ label: 'What happens to sunlight', chips: CHIPS, onChange: () => { this.repaint(); this.wake?.(); } });

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 480 : this.stepIndex === 1 ? 282 : 400; }
  async setup() { await super.setup(); this.tl.mount(this.root, this); }
  destroy() { this.tl.destroy(); super.destroy(); }
  enter() { this.tl.reset(); this.sv?.measure?.(); this.play(16); }
  busy() { return false; }

  /** Layout and the 10 parallel rays for this stage (beat-independent). */
  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait, low = !p && H < 320;
    const sun = p ? { x: W - 50, y: 44, r: 28 } : low ? { x: W - 64, y: 36, r: 26 } : { x: W - 82, y: 48, r: 32 };
    const toa = p ? 128 : low ? 76 : 112, landY = p ? H - (this.stepIndex === 2 ? 170 : 140) : low ? H - 92 : H - 122, surf = p ? H - (this.stepIndex === 2 ? 96 : 52) : low ? H - 36 : H - 46;
    const target = [W * (p ? 0.3 : 0.5), surf];
    let ux = target[0] - sun.x, uy = target[1] - sun.y;
    const len = Math.hypot(ux, uy); ux /= len; uy /= len;
    const px = -uy, py = ux, bw = p ? 130 : 190, n = FREE.length, rays = [];
    for (let i = 0; i < n; i++) {
      const off = (0.5 - i / (n - 1)) * bw;
      const s = [sun.x + ux * sun.r * 1.1 + px * off, sun.y + uy * sun.r * 1.1 + py * off];
      rays.push({ s, at: (y) => [s[0] + ux * (y - s[1]) / uy, y] });
    }
    const cloudY = p ? toa + 128 : low ? landY - 4 : toa + 112, airY = toa + (cloudY - toa) * 0.42;
    const sA = p ? 0.62 : low ? 0.6 : 0.72, sB = p ? 0.5 : low ? 0.5 : 0.58;
    const xA = (rays[1].at(cloudY)[0] + rays[2].at(cloudY)[0]) / 2, xB = rays[8].at(cloudY - 18)[0];
    const cA = { x: xA, y: cloudY, s: sA }, cB = { x: xB, y: cloudY - 18, s: sB };
    // what each ray meets: a cloud it crosses decides its fate there (no ray goes through a cloud untouched)
    const hits = (r, c) => Math.abs(r.at(c.y - 34 * c.s)[0] - c.x) < 66 * c.s;
    let ka = 0;
    const paths = rays.map((r) => (hits(r, cA) ? (ka++ % 2 ? 'aa' : 'ra') : hits(r, cB) ? 'aaB' : 'as'));
    // ground reflections only where the way back up is clear of every cloud; one free ray ends in the air
    const cC0 = p ? null : low ? { x: 56, y: cloudY + 20, s: 0.55 } : { x: 70, y: cloudY + 26, s: 0.7 };
    const clear = (r) => [cA, cB, cC0].filter(Boolean).every((c) => { const yy = c.y - 34 * c.s, gx = r.at(surf)[0] + ux * (surf - yy) / uy; return Math.abs(gx - c.x) > 80 * c.s; });
    const free = paths.map((v, i) => (v === 'as' ? i : -1)).filter((i) => i >= 0);
    let nr = 0;
    for (const i of free) if (nr < 2 && clear(rays[i]) && i !== free[free.length - 1]) { paths[i] = 'rs'; nr++; }
    if (!nr && free.length > 1) paths[free[0]] = 'rs';
    const mid = free.filter((i) => paths[i] === 'as');
    if (mid.length > 2) paths[mid[Math.floor(mid.length / 2)]] = 'aa';
    return { W, H, p, sun, toa, landY, surf, u: [ux, uy], rays, cloudY, airY, cA, cB, paths,
      cC: cC0 };
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, toa } = G, step = this.stepIndex;
    this.G = G;
    const land = Cast.landscape({ kind: 'plain', x: -20, y: G.landY, w: W + 40, h: H - G.landY + 6, id: 'ibl', seed: 3 });
    let svg = `<defs><clipPath id="ibClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#ibClip)">`
      + sky({ W, horizon: G.landY + 24, sun: { x: G.sun.x, y: G.sun.y, r: G.sun.r }, id: 'ibs' })
      + land.svg
      // the top of the atmosphere: a dashed line across the sky
      + `<g data-narr="toa"><path d="M0 ${toa}H${W}" style="fill:none;stroke:var(--sim-bg-surface);stroke-width:7;opacity:0.55"/>`
      + `<path d="M0 ${toa}H${W}" style="fill:none;stroke:var(--sim-accent);stroke-width:3.5;stroke-dasharray:14 10;stroke-linecap:round"/></g></g>`;
    let over = '';
    const pc = p ? ' ib-read--p' : '';
    if (step === 0) {
      over += `<div class="ib-read${pc}" style="left:${p ? 10 : 18}px;top:${p ? 52 : 50}px"><b>about 1.4 kW</b>per square metre</div>`;
      over += `<div class="ib-word" style="left:${p ? 8 : 14}px;top:${toa + (p ? 40 : 30)}px">top of the${p ? '<br>' : ' '}atmosphere</div>`;
    } else if (step === 2) {
      over += `<div class="ib-read ib-read--dim${pc}" style="left:${p ? 10 : 18}px;top:${p ? 52 : 50}px"><b>about 1.4 kW</b>per square metre</div>`;
      const ry = p ? G.landY - 70 : G.landY - 62;
      over += `<div class="ib-read${pc}" style="left:${p ? 8 : 14}px;top:${ry}px"><b>about 1 kW</b>per square metre<br>clear sky</div>`;
      const P = this._patch(G);
      over += p ? Cast.tagBeside(P.x, G.surf + 20, 'insolation', 'below', { gap: 4, tone: 'accent' }) : Cast.tagBeside(P.q[3][0] - 4, G.surf - 2, 'insolation', 'left', { gap: 6, tone: 'accent' });
    }
    return { svg, over };
  }

  /** A square facing the rays just above the top of the atmosphere, seen a little from the side. */
  _frame(G) {
    const r = G.rays[4], c = r.at(G.toa - (G.p ? 16 : 18)), [ux, uy] = G.u, h = G.p ? 54 : 66;
    const a1 = [-uy * h, ux * h], a2 = [h * 0.5, -h * 0.5];
    return { c, a1, a2 };
  }
  /** The square metre of ground in beat 2, in the field's perspective. */
  _patch(G) {
    const x = G.rays[5].at(G.surf)[0], w = G.p ? 62 : 74, d = G.p ? 18 : 20;
    return { x, x0: x - w - 8, q: [[x - w * 0.82, G.surf - d], [x + w * 0.82, G.surf - d], [x + w, G.surf + d], [x - w, G.surf + d]] };
  }

  animate(st) {
    const G = this.G, L = this.live;
    if (!G || !L) return;
    keep(L, { run: 16 });
    const t = L.t, step = this.stepIndex, p = G.p, [ux, uy] = G.u, g1 = grow(t, 0.05, 0.9), g2 = grow(t, 0.85, 0.8);
    const types = step === 1 ? G.paths : step === 2 ? CLEAR : null;
    const lit = step === 1 && this.tl.any();
    const dim = (id) => (step === 1 && this.tl.off(id) ? 0.12 : 1);
    const grp = {};
    for (const id of ['band', 'as', 'rs', 'aa', 'ra', 'pass']) { grp[id] = L.shape(`grp-${id}`, 'g'); L.attrs(grp[id], { 'clip-path': 'url(#ibClip)' }); }
    for (const id of ['as', 'rs', 'aa', 'ra']) L.css(grp[id], { opacity: String(dim(id)) });
    L.css(grp.band, { opacity: String(lit ? 0.35 : 1) });
    const dw = p ? 4.2 : 5, off = -t * 90;

    // the soft beam under the rays, from the Sun to the ground
    const R0 = G.rays[0], R9 = G.rays[G.rays.length - 1], yEnd = (y0) => y0 + (G.surf - y0) * g1;
    const a0 = R0.s, a1 = R0.at(yEnd(R0.s[1])), b0 = R9.s, b1 = R9.at(yEnd(R9.s[1]));
    L.attrs(L.shape('beam', 'path', { parent: grp.band }), { d: `M${f(a0[0] + 14)} ${f(a0[1])}L${f(a1[0] + 14)} ${f(a1[1])}L${f(b1[0] - 14)} ${f(b1[1])}L${f(b0[0] - 14)} ${f(b0[1])}Z`, style: `fill:${COL.band}` });

    const ray = (parent, k, a, b, w, o2 = 0) => {
      const d = `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`, oo = f(off + o2);
      L.attrs(L.shape(`${k}h`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:${f(w + 6)};stroke-linecap:round;opacity:0.22` });
      L.attrs(L.shape(`${k}r`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:${f(w + 2)};stroke-linecap:round;${DA};stroke-dashoffset:${oo};opacity:0.55` });
      L.attrs(L.shape(`${k}g`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:${f(w)};stroke-linecap:round;${DA};stroke-dashoffset:${oo}` });
      L.attrs(L.shape(`${k}c`, 'path', { parent }), { d, style: `fill:none;stroke:${COL.ray};stroke-width:${f(w * 0.45)};stroke-linecap:round;${DA};stroke-dashoffset:${oo}` });
    };
    const head = (parent, k, x, y, ang) => L.attrs(L.shape(k, 'path', { parent }), {
      d: 'M-9 -8L3 0L-9 8', transform: `translate(${f(x)} ${f(y)}) rotate(${f(ang)})`,
      style: `fill:none;stroke:${COL.rayRim};stroke-width:${f(dw + 1)};stroke-linecap:round;stroke-linejoin:round` });
    const back = [ux, -uy], backAng = Math.atan2(-uy, ux) * 180 / Math.PI, topOut = G.toa - (p ? 40 : 34);
    const ends = [];

    G.rays.forEach((r, i) => {
      const t0 = types ? types[i] : 'pass', inB = t0 === 'aaB', ty = inB ? 'aa' : t0;
      const inA = step === 1 && G.cA && Math.abs(r.at(G.cA.y - 34 * G.cA.s)[0] - G.cA.x) < 66 * G.cA.s;
      let ey = G.surf;
      if (ty === 'ra') ey = G.cA.y - 56 * G.cA.s;
      else if (ty === 'aa') ey = inB ? G.cB.y - 30 * G.cB.s : inA ? G.cA.y - 30 * G.cA.s : G.airY + 20;
      const e = r.at(ey), a = r.s, b = [a[0] + (e[0] - a[0]) * g1, a[1] + (e[1] - a[1]) * g1];
      ray(grp[ty], `r${i}`, a, b, dw);
      ends.push({ ty, e, i, cl: inA || inB, a });
    });

    // clouds over the rays (rays that go on pass behind them); a cloud that takes a ray in glows warm
    const cg = L.shape('clouds', 'g');
    L.css(cg, { opacity: String(step === 2 ? 0 : 1) });
    const cloudsHtml = step === 2 ? '' : cloud(G.cA.x, G.cA.y, G.cA.s) + cloud(G.cB.x, G.cB.y, G.cB.s) + (G.cC ? cloud(G.cC.x, G.cC.y, G.cC.s) : '');
    L.shape('cloudArt', 'g', { parent: cg, html: cloudsHtml });

    // turned-back rays fly off above the clouds, thinner, with heads (drawn over the cloud tops)
    const bk = { ra: L.shape('grp-bra', 'g'), rs: L.shape('grp-brs', 'g') };
    for (const id of ['ra', 'rs']) { L.attrs(bk[id], { 'clip-path': 'url(#ibClip)' }); L.css(bk[id], { opacity: String(dim(id)) }); }
    for (const { ty, e, i, a } of ends) {
      if ((ty !== 'ra' && ty !== 'rs') || g1 < 0.9) continue;
      const Lb = Math.max(0, (e[1] - topOut) / uy) * Math.max(0, g2), z = [e[0] + back[0] * Lb, e[1] + back[1] * Lb];
      ray(bk[ty], `b${i}`, e, z, dw * 0.8, Math.hypot(e[0] - a[0], e[1] - a[1]));
      if (g2 > 0.85) head(bk[ty], `bh${i}`, z[0], z[1], backAng);
    }
    const pulse = 0.8 + 0.2 * Math.sin(t * 3.2), gg = Math.max(0, Math.min(1, (g1 - 0.9) * 10));
    const glow = L.shape('grp-aa2', 'g');
    L.css(glow, { opacity: String(dim('aa')) });
    const ground = L.shape('grp-as2', 'g');
    L.css(ground, { opacity: String(dim('as')) });
    for (const { ty, e, i } of ends) {
      if (ty === 'aa') {
        const inCloud = step === 1 && ends.find((x) => x.i === i).cl, rr = inCloud ? 22 : 15;
        L.attrs(L.shape(`ag${i}`, 'ellipse', { parent: glow }), { cx: f(e[0]), cy: f(e[1] + (inCloud ? 4 : 0)), rx: f(rr * 1.3), ry: f(rr * 0.8), style: `fill:${COL.heat};opacity:${f(0.26 * pulse * gg)}` });
        L.attrs(L.shape(`ah${i}`, 'ellipse', { parent: glow }), { cx: f(e[0]), cy: f(e[1] + (inCloud ? 4 : 0)), rx: f(rr * 0.6), ry: f(rr * 0.4), style: `fill:${glossOf(COL.heat, 40)};opacity:${f(0.6 * pulse * gg)}` });
      } else if (ty === 'as' || ty === 'pass') {
        if (ty === 'pass') continue;
        L.attrs(L.shape(`gg${i}`, 'ellipse', { parent: ground }), { cx: f(e[0]), cy: f(e[1] + 3), rx: 20, ry: 8, style: `fill:${COL.heat};opacity:${f(0.5 * pulse * gg)}` });
        L.attrs(L.shape(`gh${i}`, 'ellipse', { parent: ground }), { cx: f(e[0]), cy: f(e[1] + 2), rx: 9, ry: 3.5, style: `fill:${glossOf(COL.heat, 40)};opacity:${f(0.8 * gg)}` });
      }
    }
    // a lit chip rings the ends of its path in the chip's colour
    const ring = L.shape('rings', 'g');
    for (const g of [cg, glow, ground, ring]) L.attrs(g, { 'clip-path': 'url(#ibClip)' });
    if (lit) {
      const id = this.tl.chip()?.id;
      ends.filter((x) => x.ty === id).forEach((x, k) => L.attrs(L.shape(`ring${k}`, 'circle', { parent: ring }), { cx: f(x.e[0]), cy: f(x.e[1]), r: 15 + 2 * Math.sin(t * 4), style: `fill:none;stroke:var(--sim-series-${TONE[id]});stroke-width:4.5` }));
    }

    if (step === 0) {
      // everything below the top of the atmosphere waits, dimmed
      L.attrs(L.shape('veil', 'rect'), { x: 0, y: G.toa + 4, width: G.W, height: G.H - G.toa, style: 'fill:var(--sim-bg-surface);opacity:0.62' });
      const F = this._frame(G), gs = grow(t, 0.5, 0.7), c = F.c;
      const P = (s1, s2) => [c[0] + (F.a1[0] * s1 + F.a2[0] * s2) * gs, c[1] + (F.a1[1] * s1 + F.a2[1] * s2) * gs];
      const q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], d = 'M' + q.map((v) => `${f(v[0])} ${f(v[1])}`).join('L') + 'Z';
      const fg = L.shape('frame', 'g');
      L.attrs(L.shape('fFill', 'path', { parent: fg }), { d, style: `fill:${COL.rayGlow};opacity:0.35` });
      L.attrs(L.shape('fRim', 'path', { parent: fg }), { d, style: 'fill:none;stroke:color-mix(in oklab, var(--sim-accent) 60%, black);stroke-width:9;stroke-linejoin:round' });
      L.attrs(L.shape('fLit', 'path', { parent: fg }), { d, style: 'fill:none;stroke:var(--sim-accent);stroke-width:5;stroke-linejoin:round' });
      // a leader from the reading to the square it is about
      const rx = G.p ? 196 : 262, ry2 = G.p ? 66 : 62, tip = P(1, 0);
      L.attrs(L.shape('fLead', 'path', { parent: fg }), { d: `M${rx} ${ry2}L${f(tip[0] - 8)} ${f(tip[1])}`, style: 'fill:none;stroke:var(--sim-accent);stroke-width:4;stroke-linecap:round;stroke-dasharray:2 9' });
      L.attrs(L.shape('fHi', 'path', { parent: fg }), { d: `M${f(q[0][0])} ${f(q[0][1])}L${f(q[1][0])} ${f(q[1][1])}`, style: `fill:none;stroke:${glossOf('var(--sim-accent)', 50)};stroke-width:2;stroke-linecap:round` });
    }
    if (step === 2 && g1 > 0.9) {
      const P = this._patch(G), d = 'M' + P.q.map((v) => `${f(v[0])} ${f(v[1])}`).join('L') + 'Z', gp = grow(t, 1.0, 0.6);
      const pg = L.shape('patch', 'g');
      L.css(pg, { opacity: String(Math.min(1, gp)) });
      L.attrs(L.shape('pFill', 'path', { parent: pg }), { d, style: `fill:${COL.heat};opacity:${f(0.3 + 0.12 * pulse)}` });
      L.attrs(L.shape('pRim', 'path', { parent: pg }), { d, style: 'fill:none;stroke:var(--sim-accent);stroke-width:5;stroke-linejoin:round' });
      heatOut(L, 'warm', P.q[3][0] + 12, G.surf - 6, P.q[2][0] - P.q[3][0] - 24, { h: p ? 64 : 80, strength: 0.45, n: 3, delay: 1.3 });
    }
  }
}
