// NightRadiationScene - blk-l03-s05 (3 beats). A concrete house and a mud-and-wood house side by side (stacked in
// portrait), each cut away to show one room with a thermometer on its back wall. Beat 0: afternoon; a band of
// sunlight lands on both houses and both walls warm up (colour). Beat 1: night (dark sky in both themes, stars); the
// concrete gives out the heat it stored: wavy heat lines move out of its walls into the room and out to the night,
// and up from the roof; the room reads high. Beat 2: the mud house: heat creeps slowly through the thick wall
// (short lines moving inside the wall), few reach the room; the room reads low. The readings are made up (said once).
import { SvgScene, shade, glossOf } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sunBand, heatOut, keep, grow, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const f = (v) => (Math.round(v * 10) / 10).toString();
const hs = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const READ = { concrete: '34\u00b0C', mud: '27\u00b0C' };

export class NightRadiationScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A concrete house and a house with thick mud and wooden walls, each cut away to show a room with a thermometer. In the afternoon the Sun heats both. At night the concrete gives out its stored heat into the room; the thick mud walls let little heat through.';
  static CONTROLS = [];
  static WIDTH = 580;
  static HEIGHT = 444;

  css() { return Cast.CAST_CSS + '.sv-chip.nr-dim { opacity: 0.45; }'; }
  stageHeight(st) { return st.portrait ? 600 : 420; }
  enter() { this.play(16); }
  busy() { return false; }

  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const mk = (kind, cx, gy, s) => Cast.houseGeo(kind, cx, gy, s);
    const C = p ? mk('concrete', W * 0.5, 300, 1.5) : mk('concrete', W * 0.2, H - 64, 1.5);
    const M = p ? mk('mud', W * 0.46, H - 56, 2.0) : mk('mud', W * 0.64, H - 64, 2.05);
    return { W, H, p, C, M, sun: p ? { x: W - 48, y: 48, r: 26 } : { x: 52, y: 54, r: 28 } };
  }

  _ground(W, gy, h) {
    const L = Cast.LAND;
    return `<rect x="0" y="${f(gy)}" width="${W}" height="${f(h)}" style="fill:${L.soil}"/><rect x="0" y="${f(gy + h * 0.5)}" width="${W}" height="${f(h * 0.5)}" style="fill:${L.clay};opacity:0.5"/>`
      + `<rect x="-4" y="${f(gy - 3)}" width="${W + 8}" height="12" rx="4" style="fill:${L.grass};stroke:${Cast.mixc(L.grass, L.dark, 70)};stroke-width:2"/>`
      + Cast.grassClump(W * 0.06, gy, 16) + Cast.grassClump(W * 0.94, gy, 14);
  }

  paint(st) {
    const G = this._geo(st), { W, H, p, C, M } = G, b = this.stepIndex, night = b >= 1 && b !== Number.MAX_SAFE_INTEGER;
    this.G = G;
    let svg = `<defs><clipPath id="nrClip"><rect width="${W}" height="${H}" rx="16"/></clipPath></defs><g clip-path="url(#nrClip)">`;
    if (night) {
      svg += `<rect width="${W}" height="${H}" style="fill:${COL.night}"/><rect y="${f(H * 0.45)}" width="${W}" height="${f(H * 0.55)}" style="fill:color-mix(in oklab, ${COL.night} 70%, ${COL.skyLow});opacity:0.6"/>`;
      let stars = ''; for (let i = 0; i < 30; i++) { const x = W * hs(i, 1), y = (p ? H * 0.45 : H * 0.55) * hs(i, 2); stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.2 + hs(i, 3) * 1.6)}" style="fill:${COL.sunLit}"/>`; }
      svg += `<g data-narr="sky">${stars}</g>`;
    } else svg += sky({ W, horizon: H - 60, sun: G.sun, id: 'nrs' });
    const dimC = b === 2 ? 0.38 : 1, dimM = b === 1 ? 0.38 : 1;
    const lvC = b === 0 || !night ? 0.55 : 0.82, lvM = b === 0 || !night ? 0.55 : 0.32;
    if (p) svg += this._ground(W, C.gy, 26) + this._ground(W, M.gy, H - M.gy);
    else svg += this._ground(W, C.gy, H - C.gy);
    svg += `<g data-narr="concreteHouse" style="opacity:${dimC}">${Cast.houseCutaway(C.cx, C.gy, C.s, { kind: 'concrete', level: lvC })}</g>`;
    svg += `<g data-narr="mudHouse" style="opacity:${dimM}">${Cast.houseCutaway(M.cx, M.gy, M.s, { kind: 'mud', level: lvM })}</g>`;
    svg += '</g>';
    return { svg, over: this._tags(G, b, night) };
  }

  _tags(G, b, night) {
    const { W, p, C, M } = G, t = [];
    const under = (Hs, text) => Cast.tagBeside(Hs.cx, Hs.gy + (p ? 2 : 6), text, 'below', { gap: 0 });
    const read = (Hs, cls) => { const r = Hs.room, th = Math.min(r.h - 16, 96); return Cast.tagBeside(r.x + 42, r.y + r.h / 2 - th * 0.18, READ[Hs.kind], 'right', { gap: 4, cls }); };
    // the Sun reads without a tag; the made-up note never shares a corner with another tag or a heat line
    if (!night) {
      t.push(under(C, 'Concrete'), under(M, 'Mud and wood'));
    } else if (b === 1) {
      if (!p) t.push(under(C, 'Concrete'));
      t.push(read(C));
      t.push(p ? Cast.tagBeside(C.cx, 26, 'Heat given out', 'below', { gap: -16 }) : Cast.tagBeside(C.x0 + C.w + 10, C.roofY - 48, 'Heat given out', 'right', { gap: 0 }));
      t.push(Cast.tagBeside(W - 10, G.H - (p ? 28 : 30), 'Readings made up', 'left', { gap: 0 }));
    } else {
      t.push(under(M, 'Thick mud walls'), read(M), read(C, 'nr-dim'));
      t.push(Cast.tagBeside(W - 10, p ? 24 : 28, 'Readings made up', 'left', { gap: 0 }));
    }
    return t.join('');
  }

  // a few short wavy heat lines moving from x0 to x1 at height y, one way, again and again
  _creep(L, key, x0, x1, ys, period, o = {}) {
    const t = L.t, dir = Math.sign(x1 - x0) || 1, len = o.len ?? 18, a0 = grow(t, o.delay ?? 0, 0.6);
    ys.forEach((y, i) => {
      const u = ((t / period) + hs(i, o.seed ?? 1)) % 1, x = x0 + (x1 - x0) * u, op = Math.sin(Math.PI * u) * a0;
      const el = L.shape(`${key}:${i}`, 'path');
      L.attrs(el, { d: `M${f(x - dir * len)} ${f(y)}q${f(dir * len / 6)} -5 ${f(dir * len / 3)} 0t${f(dir * len / 3)} 0t${f(dir * len / 3)} 0`, style: `fill:none;stroke:${COL.heat};stroke-width:${o.w ?? 4.5};stroke-linecap:round;opacity:${f(op)}` });
    });
  }

  animate() {
    const G = this.G, L = this.live, b = this.stepIndex;
    if (!G || !L) return;
    keep(L, { run: 16 });
    const { C, M } = G, t = L.t;
    if (b === 0 || b === Number.MAX_SAFE_INTEGER) {
      // parallel rays from the Sun's side (upper left), one band landing on each roof
      // in portrait the mud house sits under the concrete one: its band lands on the right of its roof, clear of the other house
      const dx = G.p ? -0.42 : 0.3, k = Math.hypot(dx, 1), ux = dx / k, uy = 1 / k;
      const band = (key, Hs, ax, d0) => {
        const to = [Hs.cx + Hs.w * ax, Hs.roofY], bw = Hs.w * (G.p && Hs.kind === 'mud' ? 0.4 : 0.66), pad = bw / 2 + 6;
        const len = Math.min((Hs.roofY - 30) / uy, ux < 0 ? (G.W - pad - to[0]) / -ux : (to[0] - pad) / ux);
        sunBand(L, key, [to[0] - ux * len, to[1] - uy * len], to, { n: G.p && Hs.kind === 'mud' ? 3 : 5, w: bw, reflect: 0, surfaceY: Hs.roofY, delay: d0 });
      };
      band('sunC', C, 0, 0); band('sunM', M, G.p ? 0.4 : 0, 0.2);
      if (b === 0) for (const Hs of [C, M]) {
        const g = grow(t, 1.0, 1.2), el = L.shape(`warm:${Hs.kind}`, 'rect');
        L.attrs(el, { x: f(Hs.x0), y: f(Hs.top), width: f(Hs.w), height: f(Hs.h), rx: 3, style: `fill:${COL.warm};opacity:${f(0.28 * g)};pointer-events:none` });
      }
      return;
    }
    if (b === 1) {
      const r = C.room, s = C.s, ys = [r.y + r.h * 0.22, r.y + r.h * 0.48, r.y + r.h * 0.72];
      // out of the walls into the room
      this._creep(L, 'inL', r.x, r.x + r.w * 0.32, ys, 1.5, { seed: 1, len: 20 });
      this._creep(L, 'inR', r.x + r.w, r.x + r.w * 0.66, ys, 1.5, { seed: 2, len: 20 });
      // and out to the night
      this._creep(L, 'outL', C.x0, C.x0 - 46 * s / 1.6, [C.top + C.h * 0.2, C.top + C.h * 0.45], 1.7, { seed: 3 });
      this._creep(L, 'outR', C.x0 + C.w + 6, C.x0 + C.w + 44, [C.top + C.h * 0.25, C.top + C.h * 0.55], 1.7, { seed: 4 });
      heatOut(L, 'roofC', C.x0 + 6, C.roofY - 2, C.w - 12, { h: G.p ? 60 : 90, strength: 0.9, n: 4, narr: 'heat' });
      const g = 0.5 + 0.5 * Math.sin(t * 2.4), el = L.shape('room:glow', 'rect');
      L.attrs(el, { x: f(r.x), y: f(r.y), width: f(r.w), height: f(r.h), style: `fill:${COL.warm};opacity:${f(0.12 + 0.1 * g)};pointer-events:none` });
      return;
    }
    // b2: slow creep through the thick mud wall; only one line gets into the room
    const r = M.room, ys = [r.y + r.h * 0.22, r.y + r.h * 0.5, r.y + r.h * 0.78];
    this._creep(L, 'wL', r.x - M.t - 6, r.x + 4, ys, 4.2, { seed: 5, len: 16, w: 5 });
    this._creep(L, 'wR', r.x + r.w + M.t + 6, r.x + r.w - 4, ys, 4.2, { seed: 6, len: 16, w: 5 });
    this._creep(L, 'in', r.x, r.x + r.w * 0.2, [r.y + r.h * 0.4], 4.6, { seed: 7, len: 16, w: 4.5 });
  }
}
