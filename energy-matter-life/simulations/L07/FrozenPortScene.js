// FrozenPortScene - blk-l07-s01, 3 beats (bridged to the cast, wave 3). The North Atlantic land map (cast worldMap,
// no country lines) with pins for Bergen (60 N) and Nain (56.5 N); the two ports as cast harbour pictures beside the
// map (right of it in landscape, below it in portrait), never on it.
//   step 0 two dashed latitude lines with their numbers; Bergen open (a ship sails in and out), Nain frozen
//   step 1 the warm Gulf Stream and North Atlantic Drift moving to Norway (cast driftPath, warm only); near Nain
//          nothing moves: "no warm water"
//   step 2 the warm water is part of one clockwise ring round the North Atlantic (warm path + cool return): "one huge circle"
//          focus.warm = the warm path (data-narr warm), focus.all = the ring (data-narr all)
import { SvgScene } from 'simulations/base/kit/SimSvg.js';
import * as Cast from '../shared/EmlCast.js';
import { COL, RUN, tag, loadGlobe, current } from '../shared/EmlFlow.js';
import { BERGEN, NAIN, TAG, WARM_SEA, portLayout, baseMap, pin, harbourPic, harbourFrame, harbourRim, movingShip, nameTag, seaClip, onSea } from './PortMap.js';

const one = (i) => [{ idx: i, dwellMs: null }];
const MAP = [one(0), one(1), one(2)];
const r1 = (v) => Math.round(v * 10) / 10;
const WARM = WARM_SEA;
const HB = 'fpB', HN = 'fpN';
// the cool return of the ring (all on the sea at both map scales; checked with F3w-tools/pixcheck)
const RETURN = [[-15, 51.5], [-14, 47], [-13.5, 43], [-15.5, 37], [-18.5, 29], [-21, 23], [-27, 18.6], [-36, 16.4], [-46, 16.4], [-56, 18], [-63.5, 21], [-69.5, 24.4]];

export class FrozenPortScene extends SvgScene {
  static WIDTH = 580;
  static HEIGHT = 382;
  static PORTRAIT_HEIGHT = 428;
  static BEAT_STEP_MAP = MAP;
  static BEAT_MAPS = { 3: MAP, [Number.MAX_SAFE_INTEGER]: [one(0)] };
  static CONTROLS = [];
  static ARIA_LABEL = 'A map of the North Atlantic. Bergen in Norway, at 60 degrees north, keeps an open harbour in winter. Nain on the Labrador coast, at 56.5 degrees north, further south, has a frozen harbour. A warm current, the Gulf Stream and the North Atlantic Drift, flows from the Gulf of Mexico to the coast of Norway and is part of one huge circle of moving water.';

  css() { return Cast.CAST_CSS; }
  stageHeight(st) { return st.portrait ? 404 : 358; }

  async setup() {
    this.geo = null;
    await super.setup();
    this.geo = await loadGlobe().catch(() => null);
    if (this.sv) { this.repaint(); this.play(RUN); }
  }
  onBeatChange(beat, count) {
    if (this.hostRole === 'setup' || beat === Number.MAX_SAFE_INTEGER) return super.onBeatChange(0, count);
    return super.onBeatChange(beat, count);
  }
  enter() { this.play(RUN); }
  busy() { return false; }

  paint(st) {
    const W = st.W, H = st.H, step = this.stepIndex, lay = portLayout(st);
    this.lay = lay;
    const M = baseMap(this.geo, lay, 'fpm');
    this.M = M;
    const at = M.at, b = at(BERGEN), n = at(NAIN), hb = lay.hb, hn = lay.hn;
    let s = M.svg + seaClip(M, 'fpm');
    // the two latitudes (step 0 only): dashed across the map, numbers beside the lines, in open sea
    if (step === 0) {
      let ln = '';
      for (const [lat, txt, dy] of [[60.4, '60&#176; N', -22], [56.5, '56.5&#176; N', 22]]) {
        const a = at([-100, lat]), c = at([22, lat]), m = at([-33, lat]);
        ln += `<path d="M${r1(a[0])} ${r1(a[1])}L${r1(c[0])} ${r1(c[1])}" style="fill:none;stroke:${COL.ink};stroke-width:2.5;stroke-dasharray:9 7;opacity:0.75"/>`
          + tag(m[0], m[1] + dy, txt, { size: TAG });
      }
      s += `<g data-narr="lats">${ln}</g>`;
    }
    // pins and their names on the map
    const pa = step === 0 ? 1 : 0.85;
    // Bergen's name: up-left at rest (b0); below the pin, over Norway, once the drift's arrowhead arrives from the west
    const bt = step === 0 ? [b[0] - 26, b[1] - 34] : [b[0] + 2, b[1] + 32];
    s += `<g data-narr="bergen" style="opacity:${pa}">${pin(b, step === 1 ? COL.warm : 'var(--sim-good)')}${tag(bt[0], bt[1], 'Bergen', { size: TAG })}</g>`;
    s += `<g data-narr="nain" style="opacity:${pa}">${pin(n, COL.cool)}${tag(n[0] - 44, n[1] - 30, 'Nain', { size: TAG })}</g>`;
    if (step === 1) {
      const q = at([-37, 63]);
      s += tag(q[0], q[1], ['no warm', 'water'], { size: TAG, tone: COL.cool });
      // portrait: both tags low in the open sea, side by side with a gap (18 px design = 15 px on a phone)
      const g = at(lay.P ? [-63, 21] : [-58, 26]), d = at(lay.P ? [-12, 24] : [-12, 33]), ts = TAG; // 20: the phone slide can show this stage at 0.6, 12 px floor
      s += `<g data-narr="warm">${tag(g[0], g[1], ['Gulf', 'Stream'], { size: ts, tone: COL.warm })}${tag(d[0], d[1], ['North Atlantic', 'Drift'], { size: ts, tone: COL.warm })}</g>`;
    }
    if (step === 2) {
      const c = at([-41, 31.5]);
      s += `<g data-narr="all">${tag(c[0], c[1], ['one huge', 'circle'], { size: TAG })}</g>`;
    }
    // the two harbour pictures beside the map; dimmed when the beat is about the sea
    const ha = step === 0 ? 1 : 0.4;
    s += `<g data-narr="bergen" style="opacity:${ha}">${harbourFrame(hb, HB)}<g clip-path="url(#${HB}-cl)">${Cast.harbour(hb.x, hb.y, hb.w, hb.h, { id: HB, ship: false })}</g>${harbourRim(hb)}`
      + nameTag(lay, hb, 'Bergen: open', 'var(--sim-good)') + '</g>';
    s += `<g data-narr="nain" style="opacity:${ha}">${harbourPic(hn, HN, { frozen: 1, few: true })}${nameTag(lay, hn, 'Nain: frozen', COL.cool)}</g>`;
    return { svg: s, floor: H };
  }

  animate(st, t) {
    const L = this.live, M = this.M, lay = this.lay, step = this.stepIndex;
    if (!L || !M || !lay) return;
    movingShip(L, 'ship', lay.hb, HB, t, { narr: 'bergen', alpha: step === 0 ? 1 : 0.4 });
    if (step >= 1) { current(L, 'warm', WARM.map(M.at), 'warm', { w: 12, speed: 48, narr: 'warm' }); onSea(L, 'fpm', ['warm']); }
    if (step === 2) {
      // one ring: its west side IS the warm path above (one path, not two side by side); the cool water comes back
      // down past Europe and Africa, west across the tropics and north of the islands into the Gulf Stream
      current(L, 'ret', RETURN.map(M.at), 'cold', { w: 11, speed: 40, narr: 'all' });
      onSea(L, 'fpm', ['ret']);
    }
  }
}
