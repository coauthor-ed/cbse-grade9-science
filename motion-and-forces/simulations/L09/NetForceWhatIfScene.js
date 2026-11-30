/**
 * NetForceWhatIfScene - what-if grid g-l09-net on blk-l09-w01 (1 beat), after blk-l10-s4; also the
 * detour slide blk-l09-d01 (world 'detour').
 * NetForceBlockScene in 'whatif' mode: one wooden block on a table, as on the predict setup.
 * Params (P-144): R = the force to the right (N), L = the other force (N, signed: + pushes to the
 * left, - pushes to the right). Forces to scale (S px per N). Build: the forces grow on, the
 * working line writes on (opposite: subtract, same way: add), the net arrow grows above the
 * block, then the block slides a little in the net direction (only when the net is not 0; slide
 * in proportion to the net). Pure static outcome() gives size (N, 1 decimal) and dir (1 right,
 * -1 left, 0 none). Everything drawn comes from the params; aria follows the world.
 */
import { NetForceBlockScene } from './NetForceBlockScene.js';
import { drawBackdrop, clamp01, inOutSine, font, darken } from 'simulations/base/kit/SimLook.js';
import { drawForce, drawNet, drawBoxOn } from '../shared/ForceCast.js';

const BOOK = { R: 10, L: 6 };
const S = 12, BXC = 340, BW = 170, BH = 110, TY = 360, KS = 4;   // slide: dx = KS * net px at the end
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => String(r1(n));
const SAY = (n) => fmt(n).replace('.', ' point ');
const ease = (a, t0, d) => inOutSine(clamp01((a - t0) / d));
const DIRW = { 1: 'to the right', '-1': 'to the left', 0: '' };

export class NetForceWhatIfScene extends NetForceBlockScene {
  static MODE = 'whatif';
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static BEAT_MAPS = {};

  /** Pure: net = R - L (+ to the right). size in N to 1 decimal, dir 1 right, -1 left, 0 none. */
  static outcome({ R = BOOK.R, L = BOOK.L } = {}) {
    const net = r1(Number(R) - Number(L));
    return { size: Math.abs(net), dir: Math.sign(net) };
  }

  static WORLDS = {
    book: { label: { en: '10 N right, 6 N left' }, params: { R: 10, L: 6 } },
    equal: { label: { en: 'left force 10 N' }, params: { R: 10, L: 10 } },
    bigger: { label: { en: 'left force 14 N' }, params: { R: 10, L: 14 } },
    turned: { label: { en: 'left force turned round, 8 N' }, params: { R: 10, L: -8 } },
    detour: { label: { en: '5 N each way' }, params: { R: 5, L: 5 } },
  };

  /** The working the board writes, from the params. */
  static working(p = BOOK) {
    const R = Number(p.R), L = Number(p.L), o = NetForceWhatIfScene.outcome(p);
    if (L < 0) return { eq: fmt(R) + ' N + ' + fmt(-L) + ' N = ' + fmt(o.size) + ' N', same: true, o };
    const big = Math.max(R, L), small = Math.min(R, L);
    return { eq: fmt(big) + ' N - ' + fmt(small) + ' N = ' + fmt(o.size) + ' N', same: false, o };
  }

  static ariaFor(p = BOOK) {
    if (p === true || p === false) p = BOOK;
    const P = { ...BOOK, ...p }, R = Number(P.R), L = Number(P.L), o = NetForceWhatIfScene.outcome(P);
    const other = L < 0 ? SAY(-L) + ' newtons, also to the right' : SAY(L) + ' newtons to the left';
    const how = L < 0 ? 'Both forces act the same way, so they add: ' + SAY(R) + ' plus ' + SAY(-L)
      : 'The forces act in opposite directions, so the smaller one is taken from the larger one: ' + SAY(Math.max(R, L)) + ' minus ' + SAY(Math.min(R, L));
    const res = o.dir === 0 ? 'The net force is zero, and the block stays still.'
      : 'The net force is ' + SAY(o.size) + ' newtons ' + DIRW[o.dir] + ', and the block slides a little that way.';
    return 'A wooden block on a table. One force of ' + SAY(R) + ' newtons pushes it to the right, and another of ' + other + '. ' + how + ', which is ' + SAY(o.size) + '. ' + res;
  }
  static ARIA_LABEL = NetForceWhatIfScene.ariaFor(BOOK);

  constructor(container, config) {
    super(container, config);
    this.params = { ...BOOK };
  }

  applyWorldParams(rest) {
    const p = {};
    for (const k of Object.keys(BOOK)) if (rest && rest[k] != null && Number.isFinite(Number(rest[k]))) p[k] = Number(rest[k]);
    this.params = { ...BOOK, ...this.params, ...p };
    this._k.age = 0;                       // replay the build in the new world
    this.syncAria();
    this.animateFor?.(4000);
  }
  worldValues() { return { ...super.worldValues(), ...this.params, ...NetForceWhatIfScene.outcome(this.params) }; }
  syncAria() {
    const cv = this._canvas;
    if (!cv) return;
    const txt = NetForceWhatIfScene.ariaFor(this.params);
    if (cv.getAttribute('aria-label') === txt) return;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', txt);
  }

  isSetup() { return false; }
  get key() { return 0; }
  busy() { return this.age < 3.6; }

  draw(ctx, c) {
    this.syncAria();
    drawBackdrop(ctx, c, 'dots');
    const a = this.age, P = this.params, R = Number(P.R), L = Number(P.L);
    const w = NetForceWhatIfScene.working(P), o = w.o, net = R - L;
    const kf = ease(a, 0.1, 0.6), kw = ease(a, 0.9, 0.4), kn = ease(a, 1.4, 0.5);
    const ts = clamp01((a - 2.0) / 0.9), dx = o.dir === 0 ? 0 : KS * net * ts * ts;
    this.table(ctx, c, 40, 640, TY, 500);
    const b = drawBoxOn(ctx, c, { x: BXC + dx, y: TY, w: BW, h: BH, kind: 'block' });
    // The forces: tails on the face each one leaves from; two forces the same way stack on the right face.
    const top = TY - BH;
    if (w.same) {
      drawForce(ctx, c, b.front.x, top + 22, { length: R * S * kf, label: fmt(R) + ' N', fit: false, alpha: kf });
      drawForce(ctx, c, b.front.x, top + 68, { length: -L * S * kf, label: fmt(-L) + ' N', side: -1, fit: false, alpha: kf });
    } else {
      drawForce(ctx, c, b.front.x, b.centre.y, { length: R * S * kf, label: fmt(R) + ' N', fit: false, alpha: kf });
      drawForce(ctx, c, b.back.x, b.centre.y, { length: L * S * kf, angle: Math.PI, label: fmt(L) + ' N', side: -1, fit: false, alpha: kf });
    }
    // The working, then the net force arrow above the block.
    const ink = c.s3ink ?? darken(c.s3, 0.3);
    if (kw > 0) {
      ctx.save(); ctx.globalAlpha *= kw; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = font(c, 700, 24, true); ctx.fillStyle = c.label;
      ctx.fillText(w.same ? 'Same direction: add' : 'Opposite directions: subtract', 340, 30);
      ctx.font = font(c, 800, 30, true); ctx.fillStyle = ink;
      ctx.fillText(w.eq, 340, 76);
      ctx.restore();
    }
    if (kn > 0) {
      const forces = w.same ? [{ newtons: R * kn, dir: 1 }, { newtons: -L * kn, dir: 1 }] : [{ newtons: R * kn, dir: 1 }, { newtons: L * kn, dir: -1 }];
      drawNet(ctx, c, BXC + dx, 205, forces, { scale: S, label: o.dir === 0 ? 'net force = 0' : 'net ' + fmt(o.size) + ' N', alpha: kn, fit: false });
      ctx.save(); ctx.globalAlpha *= kn; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(c, 700, 24, true); ctx.fillStyle = c.label;
      ctx.fillText(o.dir === 0 ? 'The block stays still.' : 'Net force ' + DIRW[o.dir] + ': the block slides that way.', 340, 130);
      ctx.restore();
    }
  }
}
