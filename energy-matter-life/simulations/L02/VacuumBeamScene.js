// VacuumBeamScene - predict setup blk-l02-s01 and blk-l02-s02 (2 beats). A bench with a glass bell jar on a
// base plate, an electric bell inside, a hand pump joined by a hose, a lamp on the right shining through the
// jar on to a screen on the left.
// Setup: air in the jar, the bell rings (sound arcs leave the jar), the beam reaches the screen: no answer.
// Beat 0: the pump takes the air out (the air leaves through the hose); the hammer still strikes, the sound
// arcs shrink to none, the beam still reaches the screen. Let air in / Pump air out compare.
// Beat 1: space between the Sun and the Earth; a light pulse crosses while a clock counts to about 8 minutes.
import { SvgScene, glossOf, shade } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { sky, sun, loadGlobe, globe, keep, track, smooth, COL } from '../shared/EmlFlow.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
const SETUP = [[{ idx: 2, dwellMs: null }]];
const PUMP = 2.6, FLY = 4, N = 40;
const f = (v) => (Math.round(v * 10) / 10).toString();
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const METAL = 'var(--sim-shape)', GOLD = 'var(--sim-gold)', GLASS = 'var(--sim-glass)', WOOD = 'var(--sim-set-desk)';

const CSS = Cast.CAST_CSS + `
.vb-btn { position: absolute; transform: translate(-50%, -50%); min-height: 56px; padding: 6px 22px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 25px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim, 1)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill, 999px); box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.vb-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.vb-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.vb-read { position: absolute; transform: translateY(-50%); pointer-events: none; font: 600 21px/1.2 var(--sim-font); color: var(--sim-ice); }
.vb-read b { display: block; font: 700 30px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-ice); margin-bottom: 2px; }
.vb-km { position: absolute; transform: translate(-50%, -50%); pointer-events: none; font: 700 23px/1.2 var(--sim-font-display, var(--sim-font)); color: var(--sim-ice); white-space: nowrap; }
`;

export class VacuumBeamScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 0: SETUP, [Number.MAX_SAFE_INTEGER]: SETUP, 1: SETUP, 2: MAP };
  static ARIA_LABEL = 'A ringing electric bell inside a glass bell jar joined to a pump, with a lamp shining through the jar on to a screen; then light crossing the empty space from the Sun to the Earth.';
  static CONTROLS = [];
  static WIDTH = 540;
  static HEIGHT = 420;

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 470 : 390; }

  async setup() {
    try { this.geo = await loadGlobe(); } catch (_) { this.geo = null; }
    this._air = 1; this._from = 1;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act]');
      if (!b || !this.root.contains(b)) return;
      if (b.dataset.act === 'air' && this._step() === 0) {
        this._from = this._lvl ?? this._air; this._air = this._air > 0.5 ? 0 : 1;
      } else if (b.dataset.act !== 'fly' || this._step() !== 1) return;
      this.clockReset?.(); this.play(16); this.repaint();
      this.root.querySelector(`[data-act="${b.dataset.act}"]`)?.focus?.({ preventScroll: true });
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  _step() { return this.hostRole === 'setup' ? 2 : this.stepIndex; }
  enter() {
    const s = this._step();
    // beat 0 arrives with the air going out; the setup keeps the air in
    this._from = 1; this._air = s === 0 ? 0 : 1; this._lvl = this._from;
    this._doneAt = null;
    this.play(16);
  }
  busy() { return false; }

  // ---------------------------------------------------------------- the bench
  _geo(st) {
    const W = st.W, H = st.H, p = st.portrait;
    const ty = p ? H - 74 : H - 66, py = ty - 14, cx = p ? W * 0.52 : W * 0.5, jw = p ? 176 : 196, jh = p ? 250 : 216;
    const r = jw / 2, top = py - jh, gc = [cx - 6, py - 116], by = py - (p ? 182 : 168);
    const lampX = W - (p ? 46 : 70), scrX = p ? 6 : 30, pumpX = p ? 62 : 104;
    const hose = track(smooth([[cx - 34, py - 2], [cx - r - 12, py + 4], [cx - r - 34, ty - 3], [pumpX + 44, ty - 4], [pumpX + 22, ty - 26], [pumpX + 14, ty - 34]]));
    return { W, H, p, ty, py, cx, jw, jh, r, top, gc, by, lampX, scrX, pumpX, hose };
  }

  _bench(G) {
    const { W, H, ty, py, cx, r, top, gc, by, lampX, scrX, pumpX, p } = G;
    let s = '';
    // bench: lit top edge, front face in shade
    s += `<rect x="-10" y="${ty}" width="${W + 20}" height="${H - ty + 10}" style="fill:color-mix(in oklab, ${WOOD} 70%, var(--sim-bg-surface))"/>`
      + `<rect x="-10" y="${ty}" width="${W + 20}" height="16" style="fill:color-mix(in oklab, ${WOOD} 82%, var(--sim-bg-surface))"/>`
      + `<path d="M-10 ${ty + 2}H${W + 10}" style="stroke:${glossOf(WOOD, 45)};stroke-width:3"/>`
      + `<path d="M-10 ${ty + 16}H${W + 10}" style="stroke:${shade(WOOD, 55)};stroke-width:3"/>`;
    // the screen on the left, on a foot
    const sh = p ? 130 : 130;
    s += `<g data-narr="screen"><rect x="${scrX + 8}" y="${by + sh / 2 - 6}" width="8" height="${ty - by - sh / 2 + 6}" style="fill:${shade(METAL, 70)}"/>`
      + `<rect x="${scrX - 6}" y="${ty - 8}" width="36" height="10" rx="4" style="fill:${shade(METAL, 60)}"/>`
      + `<rect x="${scrX}" y="${by - sh / 2}" width="24" height="${sh}" rx="6" style="fill:var(--sim-set-paper);stroke:${shade(METAL, 55)};stroke-width:3.5"/>`
      + `<rect x="${scrX + 4}" y="${by - sh / 2 + 6}" width="6" height="${sh - 12}" rx="3" style="fill:${glossOf('var(--sim-set-paper)', 50)}"/></g>`;
    // the lamp on the right: pole, head pointing left, glass face
    const hx = lampX - 30;
    s += `<g data-narr="lamp"><rect x="${lampX - 4}" y="${by}" width="9" height="${ty - by}" style="fill:${shade(METAL, 70)}"/>`
      + `<rect x="${lampX - 24}" y="${ty - 9}" width="50" height="11" rx="5" style="fill:${shade(METAL, 60)}"/>`
      + `<path d="M${hx} ${by - 22}L${lampX + 26} ${by - 15}V${by + 15}L${hx} ${by + 22}Z" style="fill:${METAL};stroke:${shade(METAL, 50)};stroke-width:3;stroke-linejoin:round"/>`
      + `<path d="M${hx + 6} ${by - 15}L${lampX + 22} ${by - 10}" style="stroke:${glossOf(METAL, 50)};stroke-width:4;stroke-linecap:round"/>`
      + `<ellipse cx="${hx}" cy="${by}" rx="8" ry="23" style="fill:${COL.sunLit};stroke:${shade(METAL, 50)};stroke-width:3"/></g>`;
    // hose from the base plate to the pump
    const hd = 'M' + G.hose.pts.map((q) => `${f(q[0])} ${f(q[1])}`).join('L');
    s += `<g data-narr="pump"><path d="${hd}" style="fill:none;stroke:${shade(METAL, 35)};stroke-width:12;stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path d="${hd}" style="fill:none;stroke:${shade(METAL, 62)};stroke-width:8;stroke-linecap:round;stroke-linejoin:round"/>`
      + `<path d="${hd}" transform="translate(-1 -2)" style="fill:none;stroke:${glossOf(METAL, 30)};stroke-width:2;stroke-linecap:round;opacity:0.6"/>`;
    // the pump barrel
    const bt = ty - 96;
    s += `<rect x="${pumpX - 26}" y="${ty - 10}" width="52" height="12" rx="5" style="fill:${shade(METAL, 55)}"/>`
      + `<rect x="${pumpX - 15}" y="${bt}" width="30" height="${ty - bt - 6}" rx="7" style="fill:${METAL};stroke:${shade(METAL, 50)};stroke-width:3"/>`
      + `<rect x="${pumpX - 9}" y="${bt + 6}" width="7" height="${ty - bt - 20}" rx="3.5" style="fill:${glossOf(METAL, 45)}"/>`
      + `<rect x="${pumpX - 18}" y="${bt - 6}" width="36" height="10" rx="4" style="fill:${shade(METAL, 60)}"/></g>`;
    // base plate under the jar
    s += `<ellipse cx="${cx}" cy="${py + 8}" rx="${r + 26}" ry="12" style="fill:${shade(METAL, 50)}"/>`
      + `<ellipse cx="${cx}" cy="${py + 2}" rx="${r + 24}" ry="11" style="fill:${METAL};stroke:${shade(METAL, 50)};stroke-width:3"/>`
      + `<ellipse cx="${cx - 10}" cy="${py}" rx="${r}" ry="5" style="fill:${glossOf(METAL, 40)};opacity:0.6"/>`;
    // the electric bell: coil box on a post, gong on its stem (the hammer moves on the live layer)
    const bx = gc[0] + 10, bb = py - 6;
    s += `<g data-narr="bell"><path d="M${bx - 30} ${bb}C${bx - 30} ${bb + 6} ${bx - 60} ${bb + 6} ${cx - r + 10} ${bb + 2}" style="fill:none;stroke:var(--sim-series-6);stroke-width:3"/>`
      + `<path d="M${bx + 30} ${bb}C${bx + 34} ${bb + 6} ${bx + 60} ${bb + 6} ${cx + r - 14} ${bb + 2}" style="fill:none;stroke:var(--sim-series-1);stroke-width:3"/>`
      + `<rect x="${bx - 34}" y="${bb - 46}" width="68" height="46" rx="8" style="fill:${shade('var(--sim-series-5)', 85)};stroke:${shade('var(--sim-series-5)', 55)};stroke-width:3"/>`
      + `<rect x="${bx - 28}" y="${bb - 41}" width="56" height="7" rx="3.5" style="fill:${glossOf('var(--sim-series-5)', 45)}"/>`
      + `<circle cx="${bx - 14}" cy="${bb - 20}" r="9" style="fill:${shade(GOLD, 70)};stroke:${shade(GOLD, 45)};stroke-width:2.5"/><circle cx="${bx + 12}" cy="${bb - 20}" r="9" style="fill:${shade(GOLD, 70)};stroke:${shade(GOLD, 45)};stroke-width:2.5"/>`
      + `<rect x="${gc[0] - 4}" y="${gc[1]}" width="8" height="${bb - 46 - gc[1]}" style="fill:${shade(METAL, 55)}"/>`
      + `<path d="M${gc[0] - 38} ${gc[1] + 12}A38 34 0 0 1 ${gc[0] + 38} ${gc[1] + 12}Z" style="fill:${GOLD};stroke:${shade(GOLD, 45)};stroke-width:3.5;stroke-linejoin:round"/>`
      + `<path d="M${gc[0] + 4} ${gc[1] + 12}A38 34 0 0 1 ${gc[0] + 38} ${gc[1] + 12}Z" style="fill:${shade(GOLD, 80)}"/>`
      + `<path d="M${gc[0] - 34} ${gc[1] + 12}A38 34 0 0 1 ${gc[0] - 6} ${gc[1] - 21}L${gc[0] - 6} ${gc[1] + 12}Z" style="fill:${glossOf(GOLD, 22)};opacity:0.8"/>`
      + `<path d="M${gc[0] - 26} ${gc[1] - 2}A28 24 0 0 1 ${gc[0] - 4} ${gc[1] - 18}" style="fill:none;stroke:${glossOf(GOLD, 55)};stroke-width:5;stroke-linecap:round"/>`
      + `<path d="M${gc[0] - 40} ${gc[1] + 13}H${gc[0] + 40}" style="stroke:${shade(GOLD, 45)};stroke-width:5;stroke-linecap:round"/>`
      + `<circle cx="${gc[0]}" cy="${gc[1] - 22}" r="5" style="fill:${shade(GOLD, 60)}"/></g>`;
    return s;
  }

  /** The glass dome over everything inside (drawn on top, see-through). */
  _dome(G) {
    const { cx, py, r, top } = G, L = cx - r, R = cx + r;
    const d = `M${L} ${py}V${top + r}A${r} ${r} 0 0 1 ${R} ${top + r}V${py}Z`;
    return `<g data-narr="jar"><path d="${d}" style="fill:${GLASS};opacity:0.16"/>`
      + `<path d="M${R - 22} ${py - 8}V${top + r}A${r - 22} ${r - 22} 0 0 0 ${cx + 14} ${top + 22}" style="fill:none;stroke:${shade(GLASS, 75)};stroke-width:10;opacity:0.18"/>`
      + `<path d="${d}" style="fill:none;stroke:${shade(GLASS, 55)};stroke-width:5;opacity:0.85"/>`
      + `<path d="${d}" style="fill:none;stroke:${glossOf(GLASS, 55)};stroke-width:1.8;opacity:0.9"/>`
      + `<path d="M${L + 16} ${py - 26}V${top + r}A${r - 16} ${r - 16} 0 0 1 ${cx - 18} ${top + 17}" style="fill:none;stroke:var(--sim-bg-surface);stroke-width:7;stroke-linecap:round;opacity:0.75"/>`
      + `<path d="M${R - 14} ${top + r + 10}V${top + r + 60}" style="stroke:var(--sim-bg-surface);stroke-width:4;stroke-linecap:round;opacity:0.6"/>`
      + `<rect x="${L - 6}" y="${py - 12}" width="${2 * r + 12}" height="14" rx="6" style="fill:${GLASS};opacity:0.45;stroke:${shade(GLASS, 55)};stroke-width:3"/>`
      + `<circle cx="${cx}" cy="${top - 8}" r="11" style="fill:${GLASS};opacity:0.7;stroke:${shade(GLASS, 55)};stroke-width:3.5"/>`
      + `<circle cx="${cx - 4}" cy="${top - 12}" r="4" style="fill:var(--sim-bg-surface);opacity:0.8"/></g>`;
  }

  // ---------------------------------------------------------------- space
  _space(st) {
    const W = st.W, H = st.H, p = st.portrait, y = p ? 230 : 182;
    const S = { x: p ? -36 : -40, y, r: p ? 92 : 104 }, E = { x: W - (p ? 52 : 70), y, r: p ? 30 : 38 };
    let s = `<defs><clipPath id="vbC"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs><g clip-path="url(#vbC)" data-narr="all">`
      + `<rect width="${W}" height="${H}" style="fill:${COL.night}"/>`;
    for (let i = 0; i < 40; i++) s += `<circle cx="${f(hash(i) * W)}" cy="${f(hash(i + 70) * H)}" r="${f(1 + hash(i + 9) * 1.8)}" style="fill:var(--sim-ice);opacity:${f(0.35 + 0.5 * hash(i + 3))}"/>`;
    s += sky({ W: 1, horizon: 1, id: 'vbs', stars: false }) + sun(S.x, S.y, S.r, { id: 'vbs', W });
    if (this.geo) s += globe(this.geo, { cx: E.x, cy: E.y, r: E.r, lon: 78, lat: 10, sun: [-12, 0] }).svg;
    else s += `<circle cx="${E.x}" cy="${E.y}" r="${E.r}" style="fill:${COL.sea};stroke:${shade(COL.sea, 55)};stroke-width:3"/>`;
    s += '</g>';
    const x0 = S.x + S.r + 18, x1 = E.x - E.r - 12, yy = y + (p ? 74 : 80);
    s += `<path d="M${x0} ${yy}H${x1}M${x0} ${yy - 10}v20M${x1} ${yy - 10}v20" style="fill:none;stroke:var(--sim-ice);stroke-width:3.5;stroke-linecap:round;opacity:0.85"/>`;
    this._sp = { S, E, x0, x1, y, yy };
    return s;
  }

  paint(st) {
    const step = this._step(), W = st.W, H = st.H, p = st.portrait;
    if (step === 1) {
      const svg = this._space(st), sp = this._sp;
      let over = `<div class="vb-km" style="left:${(sp.x0 + sp.x1) / 2}px;top:${sp.yy + 26}px">about 150 million km</div>`;
      over += Cast.tagBeside((sp.x0 + sp.x1) / 2, sp.yy + 52, 'not to scale', 'below', { gap: 0 });
      over += `<button type="button" class="vb-btn tap btn" data-act="fly" style="left:${p ? 104 : W - 110}px;top:${H - 36}px">Send light</button>`;
      return { svg, over };
    }
    const G = this._geo(st);
    this.G = G;
    const svg = this._bench(G) + this._dome(G);
    let over = '';
    // 'air pumped out' only once the dots have left (the pump run ends with a repaint, see animate)
    const lbl = step === 2 || this._air > 0.5 ? 'air in the jar' : this._doneAt === this._air ? 'air pumped out' : 'air going out';
    over += Cast.tagBeside(p ? 10 : 16, p ? 92 : 30, lbl, 'right', { gap: 0 });
    if (step === 0) over += `<button type="button" class="vb-btn tap btn" data-act="air" style="left:${p ? W / 2 + 40 : W - 120}px;top:${p ? 38 : 40}px">${esc(this._air > 0.5 ? 'Pump air out' : 'Let air in')}</button>`;
    return { svg, over };
  }

  animate(st) {
    st = st && st.W ? st : this.sv;
    const L = this.live;
    if (!st || !L) return;
    keep(L, { run: 16 });
    const t = L.t, step = this._step();
    if (step === 1) return this._fly(L, t, st);
    const G = this.G;
    if (!G) return;
    const u = step === 0 ? ease((t - 0.3) / PUMP) : 1, lvl = this._from + (this._air - this._from) * u, moving = step === 0 && u < 1 && this._from !== this._air;
    this._lvl = lvl;
    // the beam: a soft cone and travelling dashes from the lamp face to the screen
    const hx = G.lampX - 36, sx = G.scrX + 24, by = G.by;
    const bg = L.shape('beam', 'g');
    L.attrs(bg, { 'data-narr': 'beam' });
    L.attrs(L.shape('cone', 'path', { parent: bg }), { d: `M${hx} ${by - 18}L${sx} ${by - 40}L${sx} ${by + 40}L${hx} ${by + 18}Z`, style: `fill:${COL.band}` });
    [-24, 0, 24].forEach((k, i) => {
      const d = `M${hx} ${by + k * 0.7}L${sx} ${by + k * 1.5}`, off = f(-t * 110 - i * 30);
      L.attrs(L.shape(`bm${i}g`, 'path', { parent: bg }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:6;stroke-dasharray:46 26;stroke-dashoffset:${off};stroke-linecap:round;opacity:0.5` });
      L.attrs(L.shape(`bm${i}c`, 'path', { parent: bg }), { d, style: `fill:none;stroke:${COL.ray};stroke-width:3.5;stroke-dasharray:46 26;stroke-dashoffset:${off};stroke-linecap:round` });
    });
    L.attrs(L.shape('spot', 'ellipse', { parent: bg }), { cx: sx - 8, cy: by, rx: 10, ry: 36, style: `fill:${COL.rayGlow};opacity:${f(0.75 + 0.15 * Math.sin(t * 5))}` });
    // the hammer keeps striking the gong, air or no air
    const bx = G.gc[0] + 10, bb = G.py - 6, piv = [bx + 30, bb - 30], ang = -8 + 8 * Math.abs(Math.sin(t * 14));
    const hg = L.shape('hammer', 'g');
    L.attrs(hg, { 'data-narr': 'bell', transform: `rotate(${f(ang)} ${piv[0]} ${piv[1]})` });
    L.attrs(L.shape('arm', 'path', { parent: hg }), { d: `M${piv[0]} ${piv[1]}L${G.gc[0] + 44} ${G.gc[1] + 8}`, style: `fill:none;stroke:${shade(METAL, 45)};stroke-width:5;stroke-linecap:round` });
    L.attrs(L.shape('ball', 'circle', { parent: hg }), { cx: G.gc[0] + 44, cy: G.gc[1] + 8, r: 8, style: `fill:${shade(METAL, 60)};stroke:${shade(METAL, 40)};stroke-width:2.5` });
    // sound arcs from the gong, as strong as the air in the jar
    const ag = L.shape('arcs', 'g');
    L.attrs(ag, { 'data-narr': 'bell' });
    for (let k = 0; k < 4; k++) {
      const ph = ((t * 0.7 + k / 4) % 1), R = 46 + ph * (G.p ? 150 : 170), a = Math.max(0, lvl) * (1 - ph) ** 1.2;
      for (const side of [-1, 1]) {
        const c = G.gc, a0 = (side < 0 ? 180 : 0) - 34, a1 = (side < 0 ? 180 : 0) + 34;
        const P = (deg) => [c[0] + Math.cos(deg * Math.PI / 180) * R, c[1] + 6 + Math.sin(deg * Math.PI / 180) * R * 0.8];
        const A = P(a0), B = P(a1);
        L.attrs(L.shape(`arc${k}${side}`, 'path', { parent: ag }), { d: `M${f(A[0])} ${f(A[1])}A${f(R)} ${f(R * 0.8)} 0 0 1 ${f(B[0])} ${f(B[1])}`, style: `fill:none;stroke:var(--sim-accent);stroke-width:${f(3 + 3 * lvl)};stroke-linecap:round;opacity:${f(a)}` });
      }
    }
    // air dots: at home in the jar, or on their way out through the hose (a function of the air level)
    const dg = L.shape('air', 'g');
    const gone = 1 - lvl, hose = G.hose, inlet = [G.cx - 34, G.py - 4];
    for (let i = 0; i < N; i++) {
      const rk = i / N, q = Math.max(0, Math.min(1, (gone - rk * 0.72) / 0.28));
      const hu = hash(i + 1), hv = hash(i + 41);
      const hy = G.py - 20 - hv * (G.jh - 50), maxw = hy < G.top + G.r ? Math.sqrt(Math.max(0, (G.r - 14) ** 2 - (G.top + G.r - hy) ** 2)) : G.r - 14;
      const home = [G.cx - maxw + hu * 2 * maxw + Math.sin(t * 2 + i) * 3, hy + Math.cos(t * 1.7 + i) * 3];
      let x, y;
      if (q <= 0) [x, y] = home;
      else if (q < 0.35) { const v = q / 0.35; x = home[0] + (inlet[0] - home[0]) * v; y = home[1] + (inlet[1] - home[1]) * v; }
      else { const pt = hose.at(hose.L * Math.min(1, (q - 0.35) / 0.6)); x = pt.x; y = pt.y; }
      const vis = q < 0.97 ? 1 : 0;
      L.attrs(L.shape(`d${i}`, 'circle', { parent: dg }), { cx: f(x), cy: f(y), r: 5, style: `fill:${COL.water};stroke:${shade(COL.water, 60)};stroke-width:1.5;opacity:${vis * 0.85}` });
    }
    // the pump handle works while air moves
    const hy0 = G.ty - 104 - (moving ? 16 + 16 * Math.sin(t * 9) : 20);
    const pg = L.shape('handle', 'g');
    L.attrs(L.shape('rod', 'path', { parent: pg }), { d: `M${G.pumpX} ${G.ty - 100}V${f(hy0)}`, style: `fill:none;stroke:${shade(METAL, 45)};stroke-width:6;stroke-linecap:round` });
    L.attrs(L.shape('grip', 'path', { parent: pg }), { d: `M${G.pumpX - 24} ${f(hy0)}H${G.pumpX + 24}`, style: `fill:none;stroke:${shade(WOOD, 60)};stroke-width:12;stroke-linecap:round` });
    // the glass over the moving parts
    L.shape('glass', 'g', { html: this._dome(G) });
    if (step === 0 && u >= 1 && this._doneAt !== this._air) {
      this._doneAt = this._air;
      queueMicrotask(() => { this.repaint(); this.requestUiUpdate?.(); });
    }
  }

  _fly(L, t, st) {
    const sp = this._sp;
    if (!sp) return;
    const p = st.portrait, u = Math.max(0, Math.min(1, (t - 0.3) / FLY)), x0 = sp.x0 - 10, x1 = sp.E.x - sp.E.r - 2, head = x0 + (x1 - x0) * u, y = sp.y;
    const g = L.shape('ray', 'g');
    L.attrs(g, { 'data-narr': 'ray' });
    if (head > x0 + 2) {
      const d = `M${x0} ${y}L${f(head)} ${y}`, off = f(-t * 120);
      L.attrs(L.shape('rg', 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.rayGlow};stroke-width:16;stroke-linecap:round;opacity:0.25` });
      L.attrs(L.shape('rr', 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.rayRim};stroke-width:8;stroke-dasharray:60 26;stroke-dashoffset:${off};stroke-linecap:round;opacity:0.7` });
      L.attrs(L.shape('rc', 'path', { parent: g }), { d, style: `fill:none;stroke:${COL.ray};stroke-width:4.5;stroke-dasharray:60 26;stroke-dashoffset:${off};stroke-linecap:round` });
    }
    if (u < 1) {
      L.attrs(L.shape('pulse', 'circle', { parent: g }), { cx: f(head), cy: y, r: 16, style: `fill:${COL.rayGlow};opacity:0.5` });
      L.attrs(L.shape('pcore', 'circle', { parent: g }), { cx: f(head), cy: y, r: 8, style: `fill:${COL.sunLit}` });
    } else {
      L.attrs(L.shape('lit', 'circle', { parent: g }), { cx: x1 + 2, cy: y, r: f(14 + 3 * Math.sin(t * 4)), style: `fill:${COL.rayGlow};opacity:0.55` });
    }
    // the clock: a face with a minute hand and the minutes counted beside it
    const m = 8 * u, cx = p ? 52 : 70, cy = p ? 70 : 64, R = p ? 30 : 32, a = (m / 60) * 2 * Math.PI - Math.PI / 2;
    const cg = L.shape('clock', 'g');
    if (!this._face || this._face !== `${cx}:${cy}`) {
      this._face = `${cx}:${cy}`;
      let h = `<circle cx="${cx}" cy="${cy + 3}" r="${R + 3}" style="fill:${shade('var(--sim-bg-surface)', 60)}"/><circle cx="${cx}" cy="${cy}" r="${R + 3}" style="fill:var(--sim-bg-surface);stroke:${shade('var(--sim-bg-surface)', 45)};stroke-width:3.5"/>`;
      for (let k = 0; k < 12; k++) { const b = k * Math.PI / 6; h += `<path d="M${f(cx + Math.cos(b) * (R - 6))} ${f(cy + Math.sin(b) * (R - 6))}L${f(cx + Math.cos(b) * R)} ${f(cy + Math.sin(b) * R)}" style="stroke:var(--sim-label);stroke-width:${k % 3 ? 2 : 3.5};stroke-linecap:round"/>`; }
      L.shape('face', 'g', { parent: cg, html: h });
    } else L.shape('face', 'g', { parent: cg });
    L.attrs(L.shape('sweep', 'path', { parent: cg }), { d: `M${cx} ${cy}L${cx} ${cy - R + 4}A${R - 4} ${R - 4} 0 0 1 ${f(cx + Math.cos(a) * (R - 4))} ${f(cy + Math.sin(a) * (R - 4))}Z`, style: `fill:${COL.rayGlow};opacity:0.8` });
    L.attrs(L.shape('hand', 'path', { parent: cg }), { d: `M${cx} ${cy}L${f(cx + Math.cos(a) * (R - 7))} ${f(cy + Math.sin(a) * (R - 7))}`, style: 'stroke:var(--sim-label);stroke-width:4;stroke-linecap:round' });
    const txt = u >= 1 ? 'about 8 minutes' : `${Math.floor(m)} min`;
    const tg = L.el('mins', { cls: 'vb-read', html: `<b>${txt}</b>${u >= 1 ? 'from the Sun to the Earth' : 'light on the way'}` });
    L.css(tg, { left: `${cx + R + 14}px`, top: `${cy}px` });
    if (u < 1) L.more();
  }
}
