// SphereCascadeScene - blk-l01-s05 (3 beats). One chain per beat, drawn as pictures joined by moving
// arrows. Beat 0, the valley: less snow, less meltwater, a lower lake, thinner grass. Beat 1, a warmer
// Arabian Sea: warm sea, more evaporation, monsoon clouds over India, flood in one region and drought in
// another. Beat 2, warmer air: a shrinking glacier, the sea rising at a low coast, a city at the water
// line, mangroves going under. Next link brings the next picture up big; earlier links stay as a row of
// small pictures and later ones wait faint. The beat decides the chain; every beat opens on link 1.
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { loadIndia, COL, RUN, keep, flowDown, heatOut, riseUp, rainFall } from '../shared/EmlFlow.js';
import { pic, paintLife, PW, PH, CHAINS, CHANGES } from './CascadePics.js';

const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];
const CH = 2.2;          // seconds the change of a link plays (lake falling, glacier shrinking, sea rising)
const r1 = (v) => Math.round(v * 10) / 10;
const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

const CSS = Cast.CAST_CSS + `
.cs-btn { position: absolute; transform: translate(-50%, -50%); min-height: 60px; padding: 6px 24px; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 800 28px/1.1 var(--sim-font-display, var(--sim-font)); white-space: nowrap;
  color: var(--sim-ink-on-2, var(--sim-label)); background: var(--sim-series-2); border: calc(3px * var(--look-rim)) solid color-mix(in oklab, var(--sim-series-2) 60%, black);
  border-radius: var(--look-pill); box-shadow: 0 calc(5px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.cs-btn:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 calc(2px * var(--look-lip)) 0 color-mix(in oklab, var(--sim-series-2) 55%, black); }
.cs-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
.cs-btn--ready { animation: cs-nudge 1.8s ease-in-out 3; }
@keyframes cs-nudge { 50% { transform: translate(-50%, -50%) scale(1.06); } }
svg .cs-arrive { transform-box: fill-box; transform-origin: 0% 50%; animation: cs-arrive 0.6s var(--look-spring-soft, ease-out) both; }
@keyframes cs-arrive { from { transform: scale(0.55); opacity: 0.2; } to { transform: none; opacity: 1; } }
.cs-count { font: 700 30px var(--sim-font-display, var(--sim-font)); fill: var(--sim-label); }
.cs-credit { font: 600 16px var(--sim-font); fill: var(--sim-label-muted); }
`;

export class SphereCascadeScene extends SvgScene {
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'A chain of changes drawn as pictures. Next link brings up each change in turn.';
  static CONTROLS = [];

  // 580 wide: the host's column under the text is about 591 px at 1280, so the scene keeps its size
  static WIDTH = 580;
  static HEIGHT = 400;

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 336 : 376; }

  async setup() {
    this._n = 1; this._arr = false; this._cel = false;
    try { this.geo = await loadIndia(); } catch (_) { this.geo = null; }
    this.sprites = Cast.spriteLayer(this);
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="next"]');
      if (!b || !this.root.contains(b)) return;
      const max = CHAINS[this.stepIndex].length;
      this._n = this._n >= max ? 1 : this._n + 1;
      this._arr = true;
      this.clockReset?.(); this.play(RUN);
      this.repaint();
      if (this._n === max && !this._cel) { this._cel = true; const h = this._hero; this.celebrate(h.x + h.w / 2, h.y + h.h / 2); }
      this.after(0.8, () => { this._arr = false; this.repaint(); });
      this.root.querySelector('[data-act="next"]')?.focus?.({ preventScroll: true });
    };
    this.root.addEventListener('click', this._onClick);
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); this.sprites?.remove(); super.destroy(); }
  repaint() {
    super.repaint();
    // the grazing sheep of the thinner-grass picture, on the hero and on its small copy
    this.sprites?.paint((ctx, c) => {
      const Lay = this._lay0;
      if (!Lay || this.stepIndex !== 0) return;
      const boxes = [];
      if (this._n === 4) boxes.push(Lay.hero);
      if (Lay.thumbs[3]) boxes.push(Lay.thumbs[3]);
      for (const b of boxes) {
        const P = pic(0, 3, { id: 'csx', still: true });
        ctx.save(); ctx.beginPath(); ctx.roundRect?.(b.x, b.y, b.w, b.h, 16 * b.w / PW); ctx.clip();
        ctx.translate(b.x, b.y); ctx.scale(b.w / PW, b.w / PW);
        if (b !== Lay.hero) ctx.globalAlpha = this._n >= 4 ? 1 : 0.32;
        paintLife(ctx, c, P.fx);
        ctx.restore();
      }
    });
  }
  enter() { this._n = 1; this._arr = false; this._cel = false; this.play(RUN); }
  busy() { return false; }

  /** Boxes: thumbs [{x, y, w, h}], hero {x, y, w, h}, counter and button points. */
  _lay(st) {
    const W = st.W, p = st.portrait;
    if (p) {
      // phone: no strip of small pictures; the current link big, then "Link n of 4"
      const hw = W - 8, hero = { x: 4, y: 4, w: hw, h: hw * PH / PW };
      return { thumbs: [], hero, count: [10, hero.y + hero.h + 44], btn: [W - 88, hero.y + hero.h + 36], dir: 'x' };
    }
    const tw = 96, th = tw * PH / PW, gap = 24;
    const thumbs = [0, 1, 2, 3].map((i) => ({ x: 8, y: 8 + i * (th + gap), w: tw, h: th }));
    const hx = tw + 26, hw = W - hx - 6, hh = hw * PH / PW, hero = { x: hx, y: 6, w: hw, h: hh };
    return { thumbs, hero, count: [hx + 6, hero.y + hero.h + 42], btn: [hx + hw - 100, hero.y + hero.h + 32], dir: 'y' };
  }
  _arrow(a, b, dir) {
    return dir === 'y'
      ? [[a.x + a.w / 2, a.y + a.h + 3], [b.x + b.w / 2, b.y - 3]]
      : [[a.x + a.w + 3, a.y + a.h / 2], [b.x - 3, b.y + b.h / 2]];
  }

  paint(st) {
    const W = st.W, H = st.H, c = this.stepIndex, n = this._n, Lay = this._lay(st), h = Lay.hero, s = h.w / PW;
    this._lay0 = Lay; this._hero = h;
    let svg = '';
    // the row of small pictures: earlier links full, the current one rimmed, later ones faint
    Lay.thumbs.forEach((b, i) => {
      const k = b.w / PW, P = pic(c, i, { id: `cst${i}`, still: true, geo: this.geo });
      svg += `<g data-narr="link-${i + 1}" style="opacity:${i < n ? 1 : 0.32}" transform="translate(${r1(b.x)} ${r1(b.y)}) scale(${k.toFixed(4)})">${P.svg}`
        + (i === n - 1 ? `<rect x="-6" y="-6" width="${PW + 12}" height="${PH + 12}" rx="24" style="fill:none;stroke:var(--sim-accent);stroke-width:${r1(5 / k)}"/>` : '') + '</g>';
    });
    // later arrows wait faint; the walked ones move on the live layer
    for (let i = n - 1; i < 3 && Lay.thumbs.length; i++) {
      const [a, b] = this._arrow(Lay.thumbs[i], Lay.thumbs[i + 1], Lay.dir);
      svg += `<path d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}" style="fill:none;stroke:${COL.ink};stroke-width:4;stroke-linecap:round;stroke-dasharray:4 7;opacity:0.3"/>`;
    }
    // the current link, big
    const P = pic(c, n - 1, { id: 'csh', geo: this.geo });
    this._P = P;
    svg += `<g data-narr="link-current"${this._arr ? ' class="cs-arrive"' : ''}><g transform="translate(${r1(h.x)} ${r1(h.y)}) scale(${s.toFixed(4)})">${P.svg}</g></g>`;
    svg += `<text class="cs-count" x="${r1(Lay.count[0])}" y="${r1(Lay.count[1])}">Link ${n} of ${CHAINS[c].length}</text>`;

    let over = '';
    if (!this._arr) for (const [x, y, side, text] of P.tags) over += Cast.tagBeside(h.x + x * s, h.y + y * s, text, side, { gap: 6, tone: 'accent' });
    const last = n >= CHAINS[c].length;
    over += `<button type="button" class="cs-btn" data-act="next" style="left:${r1(Lay.btn[0])}px;top:${r1(Lay.btn[1])}px${st.portrait ? ';font-size:24px;padding:6px 16px' : ';min-height:52px'}">${last ? 'Start again' : 'Next link'}</button>`;
    return { svg, over };
  }

  animate(st, t) {
    st = st && st.W ? st : this.sv;
    if (!st || !this._lay0 || !this._P) return;
    const live = this.live, Lay = this._lay0, h = Lay.hero, s = h.w / PW, c = this.stepIndex, n = this._n, l = n - 1, fx = this._P.fx;
    t = Number.isFinite(t) ? t : live.t;
    keep(live);
    const X = (x) => h.x + x * s, Y = (y) => h.y + y * s, M = ([x, y]) => [X(x), Y(y)];
    // the walked arrows: dashes flowing from one link to the next
    for (let i = 0; i < l && Lay.thumbs.length; i++) {
      const [a, b] = this._arrow(Lay.thumbs[i], Lay.thumbs[i + 1], Lay.dir);
      live.attrs(live.shape(`ar${i}`, 'path'), { d: `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`, style: `fill:none;stroke:var(--sim-accent);stroke-width:6;stroke-linecap:round;stroke-dasharray:9 7;stroke-dashoffset:${r1(-t * 30)}` });
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hx = b[0], hy = b[1];
      live.attrs(live.shape(`ah${i}`, 'path'), { d: `M${r1(hx)} ${r1(hy)}l${r1(-10 * Math.cos(ang) + 7 * Math.sin(ang))} ${r1(-10 * Math.sin(ang) - 7 * Math.cos(ang))}M${r1(hx)} ${r1(hy)}l${r1(-10 * Math.cos(ang) - 7 * Math.sin(ang))} ${r1(-10 * Math.sin(ang) + 7 * Math.cos(ang))}`, style: 'fill:none;stroke:var(--sim-accent);stroke-width:6;stroke-linecap:round' });
    }
    // the change this link names, played on a copy of the picture over the hero
    if (CHANGES[`${c}:${l}`] && t < CH && !live.skipping) {
      const u = ease(t / CH), q = Math.round(u * 24) / 24;
      const g = live.shape('chg', 'g');
      live.attrs(g, { transform: `translate(${r1(h.x)} ${r1(h.y)}) scale(${s.toFixed(4)})` });
      if (g.dataset.k !== String(q)) { g.innerHTML = pic(c, l, { id: 'csm', u: q, geo: this.geo }).svg; g.dataset.k = String(q); }
      live.more();
      return;
    }
    // what keeps moving in the picture
    const o = { run: RUN };
    if (c === 0 && l === 0) { const [px, py] = M(fx.peak); rainFall(live, 'snow', { x: px - 70 * s, y: Y(12), w: 140 * s, h: py - Y(12) + 40 * s }, { snow: true, n: 6, speed: 60, narr: 'snow', ...o }); }
    if (c === 0 && l === 1) fx.gullies.forEach((g, i) => flowDown(live, `m${i}`, g.map(M), { w: 4, delay: i * 0.2, ...o }));
    if (c === 1 && l === 0) heatOut(live, 'heat', X(PW * 0.18), Y(fx.sy - 4), PW * 0.7 * s, { strength: 0.9, h: 120 * s, narr: 'heat', ...o });
    if (c === 1 && l === 1) for (const [i, x] of [0.36, 0.56, 0.76].entries()) riseUp(live, `v${i}`, X(PW * x), Y(fx.sy - 6), { w: 60 * s, h: 120 * s, n: 3, ...o });
    if (c === 1 && l === 2 && fx.clouds) fx.clouds.forEach(([x, y], i) => rainFall(live, `r${i}`, { x: X(x - 26), y: Y(y + 4), w: 52 * s, h: 40 * s }, { n: 5, ...o }));
    if (c === 1 && l === 3 && fx.fb) {
      rainFall(live, 'fr', { x: X(fx.fb.x + 6), y: Y(fx.fb.y + 4), w: (fx.fb.w - 12) * s, h: 50 * s }, { n: 8, ...o });
    }
  }
}
