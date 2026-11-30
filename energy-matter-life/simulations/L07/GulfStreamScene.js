// GulfStreamScene - blk-l07-s05, 3 beats (bridged to the cast, wave 3). The same North Atlantic land map and the
// two harbour pictures as FrozenPortScene (shared L07/PortMap.js).
//   step 0 the warm North Atlantic Drift reaches Norway and gives up heat there (wisps over the water at the coast);
//          Bergen open with a ship moving; the cold Labrador Current runs down to Nain; Nain frozen
//   step 1 chip "Imagine no Drift" (rest: drift on). Pressed: the warm path becomes a dashed ghost and the Bergen
//          harbour freezes over 1.2 s, ship stuck; tag "imagined". focus.all = the whole picture (data-narr all)
//   step 2 the warm water loses heat all the way (wisps along it), a warm tint on the coast it passes, an open port
//          with a moving ship, plankton in the water: "warms the coast", "open ports", "nutrients"
// What-if (thinking contract): param drift (1 | 0); WORLDS onDrift / noDrift; outcome({ drift }) -> { harbourOpen };
// applyWorldParams({ drift: 0 }) = the "Imagine no Drift" chip pressed (ghost path, Bergen harbour frozen at the end frame).
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, tag, loadGlobe, current, plankton } from '../shared/EmlFlow.js';
import { BERGEN, NAIN, TAG, WARM_SEA, portLayout, baseMap, pin, harbourPic, harbourFrame, harbourRim, movingShip, nameTag, seaClip, onSea, heatLines } from './PortMap.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const HB = 'gsB', HN = 'gsN', FREEZE = 1.2;
// plankton in the warm water, south of the path (clear of its dashes and glow), cast diatoms and cells 14-18 px
const PLANKTON = [[-63, 34.4, 8.5], [-54, 37.6, 7], [-45, 40.8, 8.5], [-35, 44, 7], [-25, 47.2, 8.5]];
// the Labrador Current ends east of Newfoundland, before it meets the Drift (a gap between the two)
const LAB_END = [[-60, 65], [-57.5, 61], [-55, 57.5], [-54, 55], [-52.6, 52.6]];
// the Norway coast the Drift warms (south to north), and the spots where heat leaves the water along the way
const NORWAY = [[5.4, 58.2], [5.2, 60], [5.6, 61.6], [8, 63.2], [11, 64.8], [13.6, 66.8], [16.4, 68.6]];
const HEAT = [[-72, 38.6], [-58, 44.6], [-44, 49.4], [-30, 53.6], [-17, 57.6]];

const CSS = Cast.CAST_CSS + `
.gs-btn { position: absolute; transform: translate(-50%, -50%); min-height: 60px; min-width: 150px; padding: 4px 18px; white-space: nowrap; pointer-events: auto; cursor: pointer;
  touch-action: manipulation; font: 700 22px/1.1 var(--sim-font-display, var(--sim-font)); color: var(--sim-label); text-align: center;
  background: var(--sim-bg-surface); border: calc(3px * var(--look-rim, 1)) solid var(--gs-tone); border-radius: 18px;
  box-shadow: 0 calc(5px * var(--look-lip, 1)) 0 color-mix(in oklab, var(--gs-tone) 60%, black); }
.gs-btn[aria-pressed="true"] { background: color-mix(in oklab, var(--gs-tone) 24%, var(--sim-bg-surface)); }
.gs-btn:active { transform: translate(-50%, calc(-50% + 3px)); }
.gs-btn:focus-visible { outline: 3px solid var(--sim-accent); outline-offset: 3px; }
`;

export class GulfStreamScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 338;
  static PORTRAIT_HEIGHT = 428;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static CONTROLS = [];
  static WORLDS = {
    onDrift: { label: { en: 'With the Drift' }, params: { drift: 1 } },
    noDrift: { label: { en: 'No Drift' }, params: { drift: 0 } },
  };
  /** Pure: Bergen's harbour stays open only while the warm Drift reaches it. */
  static outcome({ drift = 1 } = {}) { return { harbourOpen: drift ? 1 : 0 }; }
  static ARIA_LABEL = 'A map of the North Atlantic. The warm North Atlantic Drift reaches the coast of Norway and gives up its heat, so the harbour at Bergen stays open. The cold Labrador Current runs down past Nain, whose harbour is frozen. A button imagines the warm water taken away: then Bergen freezes too. The warm water warms the coasts it passes, keeps ports open and carries nutrients.';

  css() { return CSS; }
  stageHeight(st) { return st.portrait ? 404 : 314; }

  async setup() {
    this.geo = null; this._nod = false;
    await super.setup();
    this._onClick = (e) => {
      const b = e.target.closest?.('[data-act="nodrift"]');
      if (!b || !this.root.contains(b)) return;
      this._nod = !this._nod;
      this.repaint(); this.play(RUN);
    };
    this.root.addEventListener('click', this._onClick);
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  destroy() { this.root?.removeEventListener('click', this._onClick); super.destroy(); }
  applyWorldParams(p = {}) {
    if (p.drift === 0 || p.drift === 1) { this._world = p.drift; this._nod = p.drift === 0; }
    this.clockReset?.(); this.repaint(); this.play(RUN);
  }
  worldValues() {
    const drift = this._nod ? 0 : 1;
    return { ...super.worldValues(), drift, ...GulfStreamScene.outcome({ drift }) };
  }
  /** The imagined no-Drift picture: the chip on step 1, or a world with drift 0 on any step. */
  noDrift() { return !!this._nod && (this.stepIndex === 1 || this._world === 0); }
  onBeatChange(beat, count) {
    this._nod = this._world === 0;
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this._nod = this._world === 0; this.play(RUN); }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, step = this.stepIndex, lay = portLayout(st, { compact: true }), nod = this.noDrift();
    this.lay = lay;
    const M = baseMap(this.geo, lay, 'gsm');
    this.M = M;
    const at = M.at, b = at(BERGEN), n = at(NAIN), hb = lay.hb, hn = lay.hn;
    let s = M.svg + seaClip(M, 'gsm'), top = '', over = '';
    if (step === 2 && !nod) {
      // the Norway coast the warm water passes: a soft warm tint on the coastal land (clipped to the land)
      const cd = Cast.smooth(NORWAY.map(at)), lc = M.svg.match(/<clipPath id="([^"]*-land)"/);
      s += `<g data-narr="heat"${lc ? ` clip-path="url(#${lc[1]})"` : ''}><path d="${cd}" style="fill:none;stroke:${COL.heat};stroke-width:34;stroke-linecap:round;stroke-linejoin:round;opacity:0.5"/>`
        + `<path d="${cd}" style="fill:none;stroke:${COL.warm};stroke-width:12;stroke-linecap:round;stroke-linejoin:round;opacity:0.55"/></g>`;
      let pk = '';
      PLANKTON.forEach(([lo, la, r], i) => { const p = at([lo, la]); pk += plankton(p[0], p[1], { kind: i % 2 ? 'cell' : 'diatom', r: lay.P ? r * 0.9 : r, angle: i * 40, narr: 'nutrients' }); });
      s += `<g data-narr="nutrients">${pk}</g>`;
    }
    if (nod) {
      // the imagined case: the warm path is only a dashed ghost
      const d = Cast.smooth(WARM_SEA.map(at));
      s += `<path d="${d}" style="fill:none;stroke:${COL.warm};stroke-width:4;stroke-dasharray:4 12;stroke-linecap:round;opacity:0.55"/>`;
      const q = at([-50, 36]);
      top += tag(q[0], q[1], 'imagined', { size: TAG });
    }
    // pins and names
    // Bergen's name sits up-left with a short leader, clear of the heat rising at the Norwegian coast
    // Bergen's name below the pin, over Norway, clear of the Drift's arrowhead (it comes in from the west); on step 2
    // the coast's own tag takes that place and the harbour picture says "open ports"
    const bt = [Math.min(b[0] + 2, lay.map.x + lay.map.w - 40), b[1] + 32];
    s += `<g data-narr="bergen">${pin(b, nod ? COL.cool : COL.warm)}${step === 2 && !nod ? '' : tag(bt[0], bt[1], 'Bergen', { size: TAG })}</g>`;
    s += `<g data-narr="nain" style="opacity:${step === 2 ? 0.6 : 1}">${pin(n, COL.cool)}${tag(n[0] - 44, n[1] - 30, 'Nain', { size: TAG })}</g>`;
    if (step <= 1 && !nod) {
      const d = at([-12, 33]);
      top += `<g data-narr="drift">${tag(d[0], d[1], ['North Atlantic', 'Drift'], { size: TAG, tone: COL.warm })}</g>`;
      if (step === 0) { const l = at(lay.P ? [-33.6, 61.3] : [-32.5, 67.3]); top += `<g data-narr="labrador">${tag(l[0], l[1], ['Labrador', 'Current'], { size: TAG, tone: COL.cool })}</g>`; }
    }
    if (step === 2 && !nod) {
      // "warms the coast" beside the tinted Norway coast, below it, with a short leader up to the coast
      const c = at([5.4, 58.4]), w0 = at(lay.P ? [6, 42] : [6, 44]), w = [Math.min(w0[0], lay.map.x + lay.map.w - 66), w0[1]];
      const q = at(lay.P ? [-46, 25] : [-46, 30.5]);
      top += `<g data-narr="heat"><path d="M${r1(w[0] + 10)} ${r1(w[1] - TAG * 1.25)}L${r1(c[0])} ${r1(c[1] + 6)}" style="fill:none;stroke:${COL.warm};stroke-width:2.5;stroke-linecap:round;opacity:0.8"/>${tag(w[0], w[1], ['warms', 'the coast'], { size: TAG, tone: COL.warm })}</g>`
        + `<g data-narr="nutrients">${tag(q[0], q[1], 'nutrients', { size: TAG })}</g>`;
    }
    // the harbour pictures; Bergen's sea is drawn on the live layer while it freezes
    const bTxt = step === 2 && !nod ? 'open ports' : nod ? 'Bergen: frozen' : 'Bergen: open', bTone = nod ? COL.cool : 'var(--sim-good)';
    const bPic = nod ? harbourFrame(hb, HB) : harbourFrame(hb, HB) + `<g clip-path="url(#${HB}-cl)">${Cast.harbour(hb.x, hb.y, hb.w, hb.h, { id: HB, ship: false })}</g>` + harbourRim(hb);
    s += `<g data-narr="${step === 2 && !nod ? 'ports' : 'bergen'}">${bPic}${nameTag(lay, hb, bTxt, bTone)}</g>`;
    s += `<g data-narr="nain" style="opacity:${step === 2 ? 0.4 : 1}">${harbourPic(hn, HN, { frozen: 1, few: true })}${nameTag(lay, hn, 'Nain: frozen', COL.cool)}</g>`;
    s += top;
    if (step === 1) {
      const p = lay.P ? [96, 196] : [100, 268];
      over += `<button type="button" class="tap btn gs-btn" data-act="nodrift" aria-pressed="${nod}" style="left:${p[0]}px;top:${p[1]}px;--gs-tone:${COL.cool}">Imagine no Drift</button>`;
      s = `<g data-narr="all">${s}</g>`;
    }
    return { svg: s, over, floor: H };
  }

  animate(st, t) {
    const L = this.live, M = this.M, lay = this.lay, step = this.stepIndex, nod = this.noDrift();
    if (!L || !M || !lay) return;
    const hb = lay.hb, wn = step === 1 ? 'all' : step === 2 ? 'heat' : 'drift';
    if (nod) {
      // Bergen freezes like Nain over FREEZE s (redrawn in 0.05 steps), the ship stuck at the quay
      const u = Math.min(1, t / FREEZE), fz = Math.round(u * 20) / 20;
      const g = L.shape('bfz', 'g', { html: `<g clip-path="url(#${HB}-cl)">${Cast.harbour(hb.x, hb.y, hb.w, hb.h, { id: HB + 'f', frozen: fz })}</g>${harbourRim(hb)}` });
      L.attrs(g, { 'data-narr': 'all' });
      if (u < 1) L.more();
    } else {
      movingShip(L, 'ship', hb, HB, t, { narr: step === 2 ? 'ports' : step === 1 ? 'all' : 'bergen' });
      current(L, 'warm', WARM_SEA.map(M.at), 'warm', { w: 12, speed: 48, narr: wn });
      onSea(L, 'gsm', ['warm']);
    }
    if (step === 0) {
      current(L, 'lab', LAB_END.map(M.at), 'cold', { w: 10, speed: 36, narr: 'labrador' });
      onSea(L, 'gsm', ['lab']);
      // the Drift gives up its heat as it nears Norway: thin wavy lines rising off the water, north of the path
      const a = M.at(lay.P ? [-8, 59.4] : [-11, 59]);
      if (!nod) heatLines(L, 'coast', a[0] - 4, a[1] - 9, lay.P ? 26 : 36, { h: lay.P ? 30 : 40, narr: 'drift' });
    } else if (step === 1 && !nod) {
      current(L, 'lab', LAB_END.map(M.at), 'cold', { w: 10, speed: 36, narr: 'all' });
      onSea(L, 'gsm', ['lab']);
    } else if (step === 2 && !nod) {
      // heat leaves the warm water all the way along it: thin wavy orange lines rising off the water, north of the path
      HEAT.filter((_, i) => !lay.P || i % 2 === 0).forEach((ll, i) => {
        const p = M.at(ll);
        heatLines(L, `h${i}`, p[0] - 21, p[1] - 9, 42, { h: lay.P ? 28 : 36, delay: i * 0.15, narr: 'heat' });
      });
    }
  }
}
