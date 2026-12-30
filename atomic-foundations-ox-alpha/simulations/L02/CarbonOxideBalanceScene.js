/**
 * CarbonOxideBalanceScene - q-l02-p01, burning carbon in oxygen inside a sealed lab flask
 * on a digital balance (Law of Constant Proportions + Law of Conservation of Mass):
 *   Given mC g of carbon, mO g of oxygen supplied, and fixed mass ratio rC : rO.
 *   s1  oxygen that actually reacts (reactedO): scaleByRatio (mC * rO / rC).
 *       Traps: invertRatio (mC * rC / rO) and allOxygenReacts (mO).
 *   s2  carbon dioxide formed (product): addReactedMasses (mC + reactedO).
 *       Traps: addAllSupplied (mC + mO) and subtractReacted (reactedO - mC).
 *   s3  unreacted oxygen left over (leftover): subtractUsedOxygen (mO - reactedO).
 *       Traps: subtractCarbonFromOxygen (mO - mC) and zeroLeftover (0).
 * Hero: "Sealed lab balance with reactant vessels, product flask, and excess dish".
 * Colour map: --sim-series-1 carbon mC; --sim-series-2 oxygen mO & reacted/leftover O;
 * --sim-series-3 product CO2 & fixed ratio; --sim-bad hatched error regions; --sim-series-5-ink
 * what-if changed world. Dashed outlines mark true / original given-world references.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  drawBackdrop, pill, chipSize, rr, font, alpha, inkOn,
  darken, lighten, mix, outBack, drawBadge, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const TIMES = ' ' + String.fromCharCode(215) + ' ';
const TIMES_TIGHT = String.fromCharCode(215);
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = {
  s1: 'scaleByRatio',
  s2: 'addReactedMasses',
  s3: 'subtractUsedOxygen',
  end: 'subtractUsedOxygen',
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => {
  if (x == null) return '?';
  const r = Math.round(Number(x) * 1e4) / 1e4;
  return String(Object.is(r, -0) ? 0 : r);
};
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

export class CarbonOxideBalanceScene extends SimScene {
  static SETTING = 'lab';
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A sealed laboratory balance diagram showing carbon and oxygen vessels combining in a fixed mass ratio to form carbon dioxide. In setup, only the starting reactant vessels, the fixed ratio badge, and unknown product and leftover dishes are shown. Active steps animate scaling the fixed ratio to find the mass of oxygen that reacts, combining only the reacted masses into the product flask, and checking the product plus unreacted leftover oxygen on a digital balance against the starting mass. On the right, a working card lists the chosen method with numbered badges. When a method differs from the truth, hatched error regions and dashed outlines show the true mass beside it. A bottom comparison strip checks the active result against the true or starting mass. A what-if choice redraws the active world in purple with the original world shown as dashed outlines.';

  static METHODS = {
    invertRatio: { step: 's1' },
    scaleByRatio: { step: 's1' },
    allOxygenReacts: { step: 's1' },
    addAllSupplied: { step: 's2' },
    subtractReacted: { step: 's2' },
    addReactedMasses: { step: 's2' },
    subtractUsedOxygen: { step: 's3' },
    subtractCarbonFromOxygen: { step: 's3' },
    zeroLeftover: { step: 's3' },
  };

  static PARAMS = { mC: 6, mO: 25, rC: 3, rO: 8 };

  static UNITS = {
    scale: 'none',
    totalStart: 'g',
    reactedO: 'g',
    product: 'g',
    leftover: 'g',
    totalEnd: 'g',
  };

  static LABELS = {
    scale: 'ratio batches m_C / r_C',
    totalStart: 'total starting mass',
    reactedO: 'oxygen that reacts',
    product: 'carbon dioxide formed',
    leftover: 'unreacted oxygen left over',
    totalEnd: 'total mass after reaction',
  };

  /**
   * Pure. No method: true reactedO, product, and leftover.
   * method: what that method claims.
   * from: { reactedO, product } supports error-carried-forward (ECF) across parts (a) -> (b) -> (c).
   */
  static outcome(params = {}) {
    const pObj = { ...CarbonOxideBalanceScene.PARAMS, ...(params || {}) };
    const method = typeof pObj.method === 'string' ? pObj.method : null;
    const from = isObj(pObj.from) ? pObj.from : {};
    const num = (k) => {
      const v = Number(pObj[k]);
      if (!Number.isFinite(v)) throw new Error('carbon-oxide-balance outcome: param ' + k + ' is not a number');
      return v;
    };
    const mC = num('mC'), mO = num('mO'), rC = num('rC'), rO = num('rO');
    if (!(mC > 0) || !(mO > 0) || !(rC > 0) || !(rO > 0)) {
      throw new Error('carbon-oxide-balance outcome: invalid mass or ratio bounds');
    }
    if (method && !CarbonOxideBalanceScene.METHODS[method]) {
      throw new Error('carbon-oxide-balance outcome: unknown method ' + method);
    }
    const fin = (k) => (
      from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k]))
        ? Number(from[k])
        : null
    );

    const tr = {};
    tr.zero = 0;
    tr.scale = mC / rC;
    tr.totalStart = mC + mO;

    const trueReactedO = (mC * rO) / rC;
    const fReactedO = fin('reactedO');
    tr.reactedO = fReactedO != null ? fReactedO : trueReactedO;

    const trueProduct = mC + tr.reactedO;
    const fProduct = fin('product');
    tr.product = fProduct != null ? fProduct : trueProduct;

    tr.leftover = mO - tr.reactedO;
    tr.totalEnd = tr.product + tr.leftover;

    const c = { ...tr };
    if (method === 'invertRatio') {
      c.reactedO = (mC * rC) / rO;
    } else if (method === 'allOxygenReacts') {
      c.reactedO = mO;
    } else if (method === 'addAllSupplied') {
      c.product = mC + mO;
    } else if (method === 'subtractReacted') {
      c.product = Math.abs(tr.reactedO - mC);
    } else if (method === 'subtractCarbonFromOxygen') {
      c.leftover = mO - mC;
      c.totalEnd = tr.product + c.leftover;
    } else if (method === 'zeroLeftover') {
      c.leftover = 0;
      c.totalEnd = tr.product;
    }

    const out = {};
    for (const key of Object.keys(c)) out[key] = r9(c[key]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._cbView = buildView(null);
    this._cbT = this._cbView.dur;
    this._cbKey = null;
    this._cbSent = true;
    this._cbLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._cbView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._cbT = play ? 0 : v.dur;
    this._cbKey = stateKey(state || {});
    this._cbSent = false;
    if (!play) this._cbSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._cbView && this._cbT < this._cbView.dur; }

  heroPoint() {
    const l = this._cbLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 220, y: 210 };
  }

  update(d) {
    if (!this._cbView || this._cbT >= this._cbView.dur) return;
    this._cbT = Math.min(this._cbView.dur, this._cbT + d);
    if (this._cbT >= this._cbView.dur) this._cbSettle();
  }

  _cbSettle() {
    if (this._cbSent || this._cbKey == null) return;
    this._cbSent = true;
    emitState(this, this._cbKey);
  }

  _cbLayout(v) {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const need = Math.ceil((13.0 * 680) / Math.max(200, shownW));
    const hasCol = pillsFor(v).length > 0;
    if (narrow) {
      const px = Math.min(24, Math.max(22, need));
      return {
        narrow, px, hasCol,
        board: { x: 10, y: 10, w: hasCol ? 364 : 660, h: 388 },
        col: { x: 382, y: 10, w: 288, h: 388 },
        strip: { x: 10, y: 408, w: 660, h: 100 },
      };
    }
    const px = Math.min(19, Math.max(15, need));
    return {
      narrow, px, hasCol,
      board: { x: 14, y: 12, w: hasCol ? 414 : 652, h: 386 },
      col: { x: 438, y: 12, w: 228, h: 386 },
      strip: { x: 14, y: 408, w: 652, h: 98 },
    };
  }

  draw(ctx, c) {
    const v = this._cbView;
    const u = v.dur > 0 ? Math.min(1, this._cbT / v.dur) : 1;
    const Ly = this._cbLayout(v);
    this._cbLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._cbBoard(ctx, c, v, Ly, u);
    this._cbColumn(ctx, c, v, Ly, u);
    this._cbStrip(ctx, c, v, Ly, u);
  }

  /** Hero board: top legend chips + tactile lab balance and vessel workspace. */
  _cbBoard(ctx, c, v, Ly, u) {
    const { P, ghost: gh, changed: chg } = v;
    const B = Ly.board;
    const size = Ly.px;
    const playing = v.dur > 0 && u < 1;
    const anim = playing ? easeOut(clamp01((u - 0.10) / 0.55)) : 1;
    const ghostK = v.wrong ? (playing ? outBack(clamp01((u - 0.58) / 0.25)) : 1) : 1;

    sheet(ctx, c, B.x, B.y, B.w, B.h, 16, c.bgSurface);

    const legItems = [
      { text: 'C=' + fmt(P.mC) + 'g', col: chg.mC ? c.s5ink : c.s1 },
      { text: 'O=' + fmt(P.mO) + 'g', col: chg.mO ? c.s5ink : c.s2 },
      { text: fmt(P.rC) + ':' + fmt(P.rO), col: (chg.rC || chg.rO) ? c.s5ink : c.s3 },
    ];
    if (gh) {
      legItems.push({ text: Ly.narrow ? 'orig' : 'orig (dashed)', col: c.labelMuted, outline: true });
    }

    const chipPx = Ly.narrow && Ly.hasCol ? Math.max(15, size - 5) : Math.max(15, size - 2);
    const ch = chipSize(ctx, c, 'Xy', chipPx).h;
    let hx = B.x + 10, hy = B.y + 8 + ch / 2;
    for (const it of legItems) {
      const w = chipSize(ctx, c, it.text, chipPx).w;
      if (hx > B.x + 10 && hx + w > B.x + B.w - 10) {
        hx = B.x + 10;
        hy += ch + 5;
      }
      if (it.outline) outlineChip(ctx, c, it.text, hx, hy, chipPx, it.col);
      else pill(ctx, c, it.text, hx, hy, { bg: it.col, size: chipPx, align: 'left' });
      hx += w + 7;
    }

    const matX = B.x + 10, matW = B.w - 20;
    const matY = hy + ch / 2 + 8;
    const matH = B.y + B.h - 10 - matY;

    ctx.save();
    rr(ctx, matX, matY, matW, matH, 12);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = alpha(c.stroke, 0.12);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let gx = matX + 22; gx < matX + matW; gx += 22) { ctx.moveTo(gx, matY); ctx.lineTo(gx, matY + matH); }
    for (let gy = matY + 22; gy < matY + matH; gy += 22) { ctx.moveTo(matX, gy); ctx.lineTo(matX + matW, gy); }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    rr(ctx, matX, matY, matW, matH, 12);
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.65);
    ctx.stroke();
    ctx.restore();

    const plotBox = { x: matX + 6, y: matY + 6, w: matW - 12, h: matH - 12 };
    const pt = this._cbPlot(ctx, c, v, Ly, plotBox, anim, ghostK);
    Ly.heroX = pt.heroX;
    Ly.heroY = pt.heroY;
  }

  /** Step-specific laboratory balance & vessel visual. */
  _cbPlot(ctx, c, v, Ly, box, anim, ghostK) {
    const { ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');

    const anyChg = !!(gh && (chg.mC || chg.mO || chg.rC || chg.rO));
    const s1Col = (gh && chg.mC) ? c.s5ink : c.s1;
    const s2Col = (gh && (chg.mO || chg.rO || chg.mC)) ? c.s5ink : c.s2;
    const s3Col = anyChg ? c.s5ink : c.s3;

    if (isSetup) return this._cbSetupBench(ctx, c, v, box);
    if (isS1) return this._cbRatioScale(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
    if (isS2) return this._cbProductFlask(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
    return this._cbBalanceCheck(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
  }

  /** Setup: Carbon dish + Oxygen jar + mystery sealed flask on bench — ZERO answer leaks. */
  _cbSetupBench(ctx, c, v, box) {
    const { P } = v;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Sealed reaction bench (ratio ' + fmt(P.rC) + ':' + fmt(P.rO) + ')', box.x + 8, titleY);
    ctx.restore();

    const benchY = box.y + box.h - 46;
    drawBenchBar(ctx, c, box.x + 8, benchY, box.w - 16);

    const w3 = (box.w - 28) / 3;
    const c1x = box.x + 14 + w3 * 0.5;
    const c2x = box.x + 14 + w3 * 1.5;
    const c3x = box.x + 14 + w3 * 2.5;
    const vesW = Math.min(82, Math.max(54, w3 * 0.68));
    const vesH = 104;
    const vesTop = benchY - vesH;

    // Carbon beaker (filled proportionally)
    const maxStart = Math.max(P.mC, P.mO, 10);
    drawBeaker(ctx, c, c1x - vesW / 2, vesTop, vesW, vesH, c.s1, Math.max(0.24, P.mC / maxStart), 'C');
    // Oxygen cylinder
    drawBeaker(ctx, c, c2x - vesW / 2, vesTop, vesW, vesH, c.s2, Math.max(0.32, P.mO / maxStart), 'O');
    // Mystery product + leftover sealed flask
    drawMysteryFlask(ctx, c, c3x - vesW / 2, vesTop, vesW, vesH, c.s3);

    // Plus and arrow symbols
    ctx.save();
    ctx.font = font(c, 800, 18);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', (c1x + c2x) / 2, vesTop + vesH * 0.52);
    ctx.fillText('->', (c2x + c3x) / 2, vesTop + vesH * 0.52);
    ctx.restore();

    // Solid-backed pills drawn LAST
    barTopTag(ctx, c, fmt(P.mC) + ' g C', c1x, vesTop - 16, c.s1, box);
    barTopTag(ctx, c, fmt(P.mO) + ' g O', c2x, vesTop - 16, c.s2, box);
    barTopTag(ctx, c, '? CO2 + ? O', c3x, vesTop - 16, c.s3, box);

    // Sub-captions on bench
    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('carbon', c1x, benchY + 22);
    ctx.fillText('oxygen', c2x, benchY + 22);
    ctx.fillText('after burn', c3x, benchY + 22);
    ctx.restore();

    return { heroX: c3x, heroY: vesTop + vesH / 2 };
  }

  /** Step 1: Scaling the fixed mass ratio rC : rO to find oxygen that reacts (reactedO). */
  _cbRatioScale(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const title = narrowCard
      ? 'Scale ratio ' + fmt(P.rC) + ':' + fmt(P.rO)
      : 'Scale fixed ratio ' + fmt(P.rC) + ' g C : ' + fmt(P.rO) + ' g O';
    ctx.fillText(title, box.x + 8, titleY);
    ctx.restore();

    // Upper panel: 1 recipe unit vs scaled reaction batches
    const leftX = box.x + 8;
    const gapW = 36;
    const halfW = (box.w - 16 - gapW) / 2;
    const cardY = box.y + 34;
    const cardH = 92;

    // Recipe unit box
    drawRatioPairCard(ctx, c, leftX, cardY, halfW, cardH, '1 batch', fmt(P.rC) + 'g C', fmt(P.rO) + 'g O', s1Col, s3Col);

    // Scaled box
    const rightX = leftX + halfW + gapW;
    const rightOVal = wrong ? fmt(cl.reactedO) + 'g O' : fmt(t.reactedO) + 'g O';
    drawRatioPairCard(
      ctx, c, rightX, cardY, halfW, cardH,
      fmt(t.scale) + ' batches',
      fmt(P.mC) + 'g C',
      rightOVal,
      s1Col,
      wrong ? c.bad : s2Col,
      { hatchedRight: wrong }
    );

    // Centered multiplier pill between the two cards (clean breathing room, highest z-order)
    const midX = leftX + halfW + gapW / 2;
    barTopTag(ctx, c, TIMES_TIGHT + fmt(t.scale), midX, cardY + cardH / 2, wrong ? c.bad : s2Col, box);

    // Lower panel: Oxygen supply gauge (0 .. mO) showing reactedO vs supplied mO
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = cardY + cardH + 40;
    const barH = 34;
    const maxV = Math.max(P.mO, t.reactedO, wrong ? cl.reactedO : 0, gh ? gh.t.reactedO : 0, 1) * 1.1;
    const wOf = (val) => Math.max(6, (Math.max(0, val) / maxV) * barW);

    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Oxygen supply (' + fmt(P.mO) + ' g available)', barX, barY - 5);
    ctx.restore();

    // Full supply track
    ctx.save();
    rr(ctx, barX, barY, wOf(P.mO), barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.78);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.5);
    ctx.stroke();
    ctx.restore();

    if (!wrong) {
      drawBar(ctx, c, barX, barY, wOf(t.reactedO * anim), barH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, wOf(gh.t.reactedO), barH + 6);
    } else {
      drawBar(ctx, c, barX, barY, wOf(cl.reactedO * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, barY - 3, wOf(t.reactedO), barH + 6);
        ctx.restore();
      }
    }

    // Supply limit pin at mO
    const limX = barX + wOf(P.mO);
    ctx.save();
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(limX, barY - 5);
    ctx.lineTo(limX, barY + barH + 5);
    ctx.stroke();
    ctx.restore();

    // Solid-backed pill drawn LAST
    const pillTxt = !wrong
      ? 'Used O = ' + fmt(t.reactedO) + ' g of ' + fmt(P.mO) + ' g'
      : 'claimed ' + fmt(cl.reactedO) + ' g (really ' + fmt(t.reactedO) + ' g)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 24, wrong ? c.bad : s2Col, box);

    return { heroX: rightX + halfW / 2, heroY: cardY + cardH / 2 };
  }

  /** Step 2: Combining reacted carbon + reacted oxygen into the product flask (product). */
  _cbProductFlask(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, draw: dr, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const title = narrowCard
      ? 'Combine reacted C + O'
      : 'Conservation: combine only reacted C + O';
    ctx.fillText(title, box.x + 8, titleY);
    ctx.restore();

    // Top diagram: C beaker + used O beaker -> CO2 flask (with unused O sidelined)
    const rowY = box.y + 34;
    const vesH = 74;
    const slotW = (box.w - 20) / 3;
    const x1 = box.x + 10 + slotW * 0.5;
    const x2 = box.x + 10 + slotW * 1.5;
    const x3 = box.x + 10 + slotW * 2.5;
    const bw = Math.min(68, Math.max(46, slotW * 0.62));

    drawBeaker(ctx, c, x1 - bw / 2, rowY, bw, vesH, s1Col, 0.42, fmt(P.mC) + 'g');
    drawBeaker(ctx, c, x2 - bw / 2, rowY, bw, vesH, s2Col, 0.72, fmt(t.reactedO) + 'g');
    drawBeaker(
      ctx, c, x3 - bw / 2, rowY, bw, vesH,
      wrong ? c.bad : s3Col,
      Math.max(0.25, Math.min(0.95, (wrong ? cl.product : t.product) / Math.max(t.totalStart, 1))) * anim,
      wrong ? fmt(cl.product) + 'g' : fmt(t.product) + 'g',
      { hatched: wrong }
    );

    ctx.save();
    ctx.font = font(c, 800, 17);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', (x1 + x2) / 2, rowY + vesH * 0.52);
    ctx.fillText('=', (x2 + x3) / 2, rowY + vesH * 0.52);
    ctx.restore();

    // Stacked mass bar below showing mC + reactedO vs totalStart
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = rowY + vesH + 40;
    const barH = 34;
    const maxV = Math.max(t.totalStart, t.product, wrong ? cl.product : 0, gh ? gh.t.product : 0, 1) * 1.12;
    const wOf = (val) => Math.max(5, (Math.max(0, val) / maxV) * barW);

    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Product mass formed (CO2)', barX, barY - 5);
    ctx.restore();

    ctx.save();
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.75);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    const wC = wOf(P.mC);
    const wUsedO = wOf(t.reactedO);
    const wTrue = wOf(t.product);

    if (!wrong) {
      drawBar(ctx, c, barX, barY, wC * anim, barH, s1Col);
      drawBar(ctx, c, barX + wC * anim, barY, wUsedO * anim, barH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, wOf(gh.t.product), barH + 6);
    } else if (dr === 'addAllSupplied') {
      drawBar(ctx, c, barX, barY, wTrue, barH, s3Col);
      const extraW = Math.max(8, wOf(cl.product) - wTrue);
      drawBar(ctx, c, barX + wTrue, barY, extraW * anim, barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX - 2, barY - 3, wTrue + 4, barH + 6);
        ctx.restore();
      }
    } else {
      drawBar(ctx, c, barX, barY, wOf(cl.product * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX - 2, barY - 3, wTrue + 4, barH + 6);
        ctx.restore();
      }
    }

    // Solid-backed pill drawn LAST
    const pillTxt = !wrong
      ? 'CO2 = ' + fmt(P.mC) + ' + ' + fmt(t.reactedO) + ' = ' + fmt(t.product) + ' g'
      : 'claimed ' + fmt(cl.product) + ' g (really ' + fmt(t.product) + ' g)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 24, wrong ? c.bad : s3Col, box);

    return { heroX: x3, heroY: rowY + vesH / 2 };
  }

  /** Step 3 / end / what-if: Digital lab balance holding CO2 + leftover dish + oxygen split bar. */
  _cbBalanceCheck(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const title = narrowCard
      ? 'Balance: CO2 + leftover O'
      : 'Sealed balance: CO2 + unreacted O = ' + fmt(t.totalStart) + ' g';
    ctx.fillText(title, box.x + 8, titleY);
    ctx.restore();

    // Digital balance pan holding Product Flask (left) and Leftover Oxygen Dish (right)
    const panX = box.x + 18;
    const panW = box.w - 36;
    const panY = box.y + 92;
    const vesH = 56;
    const vesW = Math.min(78, Math.max(54, panW * 0.34));
    const leftCx = panX + panW * 0.28;
    const rightCx = panX + panW * 0.72;

    // Product flask on pan
    drawBeaker(ctx, c, leftCx - vesW / 2, panY - vesH, vesW, vesH, s3Col, 0.72, fmt(t.product) + 'g');

    // Leftover oxygen dish on pan
    const showLeft = wrong ? cl.leftover : t.leftover;
    const leftFrac = showLeft > 0 ? Math.max(0.22, Math.min(0.88, showLeft / Math.max(P.mO, 1))) : 0;
    drawBeaker(
      ctx, c, rightCx - vesW / 2, panY - vesH, vesW, vesH,
      wrong ? c.bad : s2Col,
      leftFrac * anim,
      fmt(showLeft) + 'g',
      { hatched: wrong }
    );

    // Digital balance body & readout
    const balW = panW * 0.92;
    const balX = box.x + (box.w - balW) / 2;
    const balH = 34;
    ctx.save();
    rr(ctx, panX, panY, panW, 6, 3);
    ctx.fillStyle = mix(c.stroke, c.bgSurface, 0.35);
    ctx.fill();
    rr(ctx, balX, panY + 6, balW, balH, 9);
    ctx.fillStyle = mix(c.bgSurface, c.stroke, 0.16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = wrong ? c.bad : alpha(c.stroke, 0.75);
    ctx.stroke();

    // Digital screen readout
    const scrW = Math.min(balW - 20, 210);
    const scrX = balX + (balW - scrW) / 2;
    rr(ctx, scrX, panY + 11, scrW, balH - 10, 5);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = wrong ? c.bad : alpha(s3Col, 0.8);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = wrong ? c.bad : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sumVal = wrong ? cl.totalEnd : t.totalEnd;
    const readTxt = wrong
      ? fmt(sumVal) + ' g (not ' + fmt(t.totalStart) + ' g)'
      : 'Balance: ' + fmt(sumVal) + ' g';
    ctx.fillText(readTxt, balX + balW / 2, panY + 6 + balH / 2);
    ctx.restore();

    // Lower bar: Oxygen split (used O + leftover O = mO)
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = panY + balH + 34;
    const barH = 30;
    const maxV = Math.max(P.mO, wrong ? cl.leftover : 0, gh ? gh.P.mO : 0, 1) * 1.1;
    const wOf = (val) => Math.max(0, (Math.max(0, val) / maxV) * barW);

    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Unreacted oxygen left over (of ' + fmt(P.mO) + ' g)', barX, barY - 4);
    ctx.restore();

    ctx.save();
    rr(ctx, barX, barY, wOf(P.mO), barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.78);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    if (!wrong) {
      drawBar(ctx, c, barX, barY, Math.max(6, wOf(t.leftover * anim)), barH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, Math.max(6, wOf(gh.t.leftover)), barH + 6);
    } else {
      if (cl.leftover > 0) {
        drawBar(ctx, c, barX, barY, Math.max(6, wOf(cl.leftover * anim)), barH, c.bad, { hatched: true });
      } else {
        // zeroLeftover: small hatched zero-marker strip at left edge
        drawBar(ctx, c, barX, barY, 10, barH, c.bad, { hatched: true });
      }
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, barY - 3, Math.max(8, wOf(t.leftover)), barH + 6);
        ctx.restore();
      }
    }

    // Solid-backed pill drawn LAST
    const pillTxt = !wrong
      ? 'Leftover O = ' + fmt(P.mO) + MINUS + fmt(t.reactedO) + ' = ' + fmt(t.leftover) + ' g'
      : 'claimed ' + fmt(cl.leftover) + ' g (really ' + fmt(t.leftover) + ' g)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 22, wrong ? c.bad : s2Col, box);

    return { heroX: rightCx, heroY: panY - vesH / 2 };
  }

  /** Working card (right): rimmed notebook sheet with numbered 3D badges. */
  _cbColumn(ctx, c, v, Ly, u) {
    let items = pillsFor(v);
    if (!items.length) return;
    const { x, y: cy0, w: cw, h: chh } = Ly.col;
    const size = Ly.px, lineH = size + 5, gap = 8;
    const tabH = size + 16;
    const accent = v.cmp && !v.cmp.method ? c.s5ink : (v.wrong ? c.bad : c.s3);
    sheet(ctx, c, x, cy0, cw, chh, 16, c.bgSurface);

    ctx.save();
    rr(ctx, x, cy0, cw, tabH, 16);
    ctx.clip();
    ctx.fillStyle = mix(c.bgSurface, accent, 0.22);
    ctx.fillRect(x, cy0, cw, tabH);
    ctx.fillStyle = accent;
    ctx.fillRect(x, cy0 + tabH - 4, cw, 4);
    ctx.restore();
    ctx.font = font(c, 800, size, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('working', x + 14, cy0 + tabH / 2);

    const bub = Math.round(size * 0.56);
    const textX = x + 12 + bub * 2 + 8;
    const textW = x + cw - 10 - textX;
    ctx.save();
    ctx.font = font(c, 700, size);
    for (const it of items) {
      it.lines = wrap(ctx, it.t, textW);
      it.h = (it.lines.length - 1) * lineH + size + 12;
    }
    ctx.restore();

    const y0 = cy0 + tabH + 10, lim = cy0 + chh - 10;
    const total = (list) => list.reduce((s, it) => s + it.h + gap, 0) - gap;
    while (items.length > 1 && total(items) > lim - y0) {
      const low = Math.min(...items.map((it) => it.prio));
      let idxDrop = -1;
      for (let j = items.length - 1; j >= 0; j--) if (items[j].prio === low) { idxDrop = j; break; }
      items = items.filter((_, j) => j !== idxDrop);
    }
    let y = y0, num = 0;
    const n = items.length, playing = v.dur > 0 && u < 1;
    items.forEach((it, i) => {
      const a = playing ? clamp01((u - (0.16 + (0.58 * i) / n)) / 0.14) : 1;
      if (it.k !== 'really') num += 1;
      if (a > 0) workLine(ctx, c, it, num, x + 8, y, cw - 16, textX, size, lineH, bub, a);
      y += it.h + gap;
    });
  }

  /** Bottom strip: setup shows 3 given tiles; active steps show a comparison meter bar. */
  _cbStrip(ctx, c, v, Ly, u) {
    const S = Ly.strip;
    const size = Ly.px;
    const { P } = v;

    if (!v.method && v.solved === 0) {
      const gap = 10;
      const tileW = Math.floor((S.w - gap * 2) / 3);
      const tileH = S.h - 6;
      const cards = [
        { title: 'Carbon mass', val: fmt(P.mC) + ' g', col: c.s1 },
        { title: 'Oxygen supplied', val: fmt(P.mO) + ' g', col: c.s2 },
        { title: 'Fixed ratio C:O', val: fmt(P.rC) + ' : ' + fmt(P.rO), col: c.s3 },
      ];
      cards.forEach((cd, i) => {
        const cx0 = S.x + i * (tileW + gap);
        sheet(ctx, c, cx0, S.y, tileW, tileH, 14, mix(c.bgSurface, cd.col, 0.14));
        ctx.font = font(c, 700, Math.max(15, size - 2));
        ctx.fillStyle = c.labelMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cd.title, cx0 + tileW / 2, S.y + tileH * 0.33);
        ctx.font = font(c, 800, Math.max(15, size - 1), true);
        ctx.fillStyle = c.label;
        ctx.fillText(cd.val, cx0 + tileW / 2, S.y + tileH * 0.72);
      });
      return;
    }

    const L = meterOf(v, c);
    const playing = v.dur > 0 && u < 1;
    const grow = playing ? easeOut(clamp01((u - 0.32) / 0.44)) : 1;
    const ghostA = playing ? clamp01((u - 0.60) / 0.25) : 1;

    sheet(ctx, c, S.x, S.y, S.w, S.h - 6, 14, c.bgSurface);

    const hy = S.y + 8 + size * 0.55;
    ctx.font = font(c, 800, size);
    ctx.textBaseline = 'middle';
    const rightCol = L.rightBad ? c.bad : (L.rightCmp ? c.s5ink : c.label);
    const rw = L.rightText ? ctx.measureText(L.rightText).width : 0;
    if (L.rightText) {
      ctx.fillStyle = rightCol;
      ctx.textAlign = 'right';
      ctx.fillText(L.rightText, S.x + S.w - 14, hy);
    }
    const maxLeftW = S.w - 28 - (rw ? rw + 14 : 0);
    let leftTxt = L.leftText;
    if (ctx.measureText(leftTxt).width > maxLeftW && L.leftShort) leftTxt = L.leftShort;
    ctx.fillStyle = L.leftBad ? c.bad : c.label;
    ctx.textAlign = 'left';
    ctx.fillText(leftTxt, S.x + 14, hy);

    const bx = S.x + 14, bw = S.w - 28;
    const hasGhost = L.ghostVal != null;
    const by = S.y + (hasGhost ? 43 : 48);
    const bh = hasGhost ? 22 : 26;

    const vals = [0, L.activeVal];
    if (L.ghostVal != null) vals.push(L.ghostVal);
    if (L.refVal != null) vals.push(L.refVal);
    const dMax = Math.max(...vals, 1) * 1.12;
    const pxOf = (val) => bx + (Math.max(0, val) / dMax) * bw;

    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.stroke();

    const segW = Math.max(0, pxOf(L.activeVal * grow) - bx);
    if (segW >= 2) {
      ctx.save();
      rr(ctx, bx, by + 2, segW, bh, 7);
      ctx.fillStyle = darken(L.col, 0.35);
      ctx.fill();
      rr(ctx, bx, by, segW, bh - 2, 7);
      ctx.fillStyle = L.col;
      ctx.fill();
      if (L.leftBad) {
        hatch(ctx, darken(c.bad, 0.25), bx, by, segW, bh - 2, 8);
        rr(ctx, bx, by, segW, bh - 2, 7);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = darken(L.col, 0.35);
      ctx.stroke();
      ctx.restore();
    }

    if (hasGhost && ghostA > 0.02) {
      const gw = Math.max(0, pxOf(L.ghostVal) - bx);
      if (gw >= 2) {
        ctx.save();
        ctx.globalAlpha *= ghostA;
        dashRect(ctx, L.ghostMuted ? c.labelMuted : c.label, bx, by + bh + 4, gw, 10);
        ctx.restore();
      }
    }

    if (L.refVal != null) {
      const xm = pxOf(L.refVal);
      ctx.save();
      ctx.strokeStyle = c.label;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xm, by - 4);
      ctx.lineTo(xm, by + bh + (hasGhost ? 15 : 4));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(xm, by - 5, 4, 0, Math.PI * 2);
      ctx.fillStyle = c.label;
      ctx.fill();
      ctx.restore();
      if (L.leftBad && grow > 0.7) {
        drawBadge(ctx, c, 'cross', Math.max(bx + 12, bx + segW), by + bh / 2, 10, c.bad);
      }
    }
  }
}

function sheet(ctx, c, x, y, w, h, r, fill) {
  ctx.save();
  rr(ctx, x, y + 4, w, h, r);
  ctx.fillStyle = mix(fill, c.stroke, 0.55);
  ctx.fill();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = mix(fill, c.stroke, 0.85);
  ctx.stroke();
  ctx.restore();
}

function outlineChip(ctx, c, text, x, y, size, col) {
  const { w, h } = chipSize(ctx, c, text, size);
  ctx.save();
  rr(ctx, x, y - h / 2, w, h, h / 2);
  ctx.fillStyle = c.bgSurface;
  ctx.fill();
  ctx.setLineDash([7, 4]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(c, 800, size);
  ctx.fillStyle = c.label;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 1);
  ctx.restore();
}

function drawBenchBar(ctx, c, x, y, w) {
  ctx.save();
  rr(ctx, x, y, w, 10, 5);
  ctx.fillStyle = mix(c.stroke, c.bgSurface, 0.45);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(c.stroke, 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawBeaker(ctx, c, x, y, w, h, col, frac, label, opt = {}) {
  ctx.save();
  // Glass body
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = alpha(c.bgSurface, 0.82);
  ctx.fill();

  // Fill level
  const fh = Math.max(0, Math.min(h - 8, (h - 8) * frac));
  if (fh > 2) {
    const fy = y + h - 4 - fh;
    rr(ctx, x + 3, fy, w - 6, fh, 5);
    ctx.fillStyle = col;
    ctx.fill();
    if (opt.hatched) {
      hatch(ctx, darken(col, 0.28), x + 3, fy, w - 6, fh, 7);
      rr(ctx, x + 3, fy, w - 6, fh, 5);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = darken(col, 0.35);
    ctx.stroke();
    // Meniscus highlight
    if (!opt.hatched && w > 24) {
      ctx.strokeStyle = alpha(lighten(col, 0.55), 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, fy + 3);
      ctx.lineTo(x + w - 8, fy + 3);
      ctx.stroke();
    }
  }

  // Outer glass rim
  rr(ctx, x, y, w, h, 8);
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(c.stroke, 0.8);
  ctx.stroke();
  // Top lip
  ctx.strokeStyle = alpha(c.stroke, 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 3, y);
  ctx.lineTo(x + w + 3, y);
  ctx.stroke();

  if (label) {
    const insideLiquid = fh >= Math.max(24, h * 0.36);
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = insideLiquid ? inkOn(c, col) : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ly = insideLiquid ? (y + h - 4 - fh / 2) : (y + Math.max(16, (h - 4 - fh) / 2));
    ctx.fillText(label, x + w / 2, ly);
  }
  ctx.restore();
}

function drawMysteryFlask(ctx, c, x, y, w, h, col) {
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = alpha(col, 0.14);
  ctx.fill();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(c, 800, 22, true);
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', x + w / 2, y + h / 2);
  ctx.restore();
}

function drawRatioPairCard(ctx, c, x, y, w, h, header, leftVal, rightVal, leftCol, rightCol, opt = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = alpha(c.bgSurface, 0.88);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(c.stroke, 0.55);
  ctx.stroke();

  ctx.font = font(c, 700, 15);
  ctx.fillStyle = c.labelMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(header, x + w / 2, y + 16);

  const bw = (w - 18) / 2;
  const by = y + 32;
  const bh = h - 42;
  drawBar(ctx, c, x + 6, by, bw, bh, leftCol);
  drawBar(ctx, c, x + 12 + bw, by, bw, bh, rightCol, { hatched: !!opt.hatchedRight });

  ctx.font = font(c, 800, 15, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkOn(c, leftCol);
  ctx.fillText(leftVal, x + 6 + bw / 2, by + bh / 2);
  ctx.fillStyle = inkOn(c, rightCol);
  ctx.fillText(rightVal, x + 12 + bw + bw / 2, by + bh / 2);
  ctx.restore();
}

function drawBar(ctx, c, x, y, w, h, col, opt = {}) {
  ctx.save();
  const rw = Math.max(4, w), rh = Math.max(3, h);
  rr(ctx, x, y + 2, rw, rh, 7);
  ctx.fillStyle = darken(col, 0.35);
  ctx.fill();
  rr(ctx, x, y, rw, Math.max(3, rh - 2), 7);
  ctx.fillStyle = col;
  ctx.fill();
  if (opt.hatched) {
    hatch(ctx, darken(col, 0.28), x, y, rw, Math.max(3, rh - 2), 8);
    rr(ctx, x, y, rw, Math.max(3, rh - 2), 7);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  if (rw > 16 && rh > 14 && !opt.hatched) {
    ctx.strokeStyle = alpha(lighten(col, 0.55), 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 4);
    ctx.lineTo(x + Math.min(rw - 5, 28), y + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function barTopTag(ctx, c, text, x, y, col, clampBox) {
  ctx.save();
  ctx.font = font(c, 800, 15, true);
  const w = ctx.measureText(text).width + 12;
  const h = 22;
  let cx = x;
  if (clampBox) {
    cx = Math.max(clampBox.x + w / 2 + 2, Math.min(clampBox.x + clampBox.w - w / 2 - 2, cx));
  }
  rr(ctx, cx - w / 2, y - h / 2, w, h, 6);
  ctx.fillStyle = alpha(c.bgSurface, 0.94);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(col, 0.85);
  ctx.stroke();
  ctx.fillStyle = c.label;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 0.5);
  ctx.restore();
}

function workLine(ctx, c, it, num, x, y, w, textX, size, lineH, bub, a) {
  const kc = { s1: c.s1, s2: c.s2, lawn: c.s3, bad: c.bad, muted: c.stroke, cmp: c.s5ink }[it.k] || c.stroke;
  ctx.save();
  ctx.globalAlpha *= a;
  if (it.k === 'lawn' || it.k === 'cmp') {
    rr(ctx, x, y, w, it.h, 10);
    ctx.fillStyle = mix(c.bgSurface, kc, 0.2);
    ctx.fill();
  } else if (it.k === 'really') {
    rr(ctx, x, y, w, it.h, 10);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.setLineDash([7, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.label;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const bx = x + 4 + bub, by = y + 6 + size / 2;
  if (it.k === 'really') {
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.label;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(4, bub - 2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.beginPath();
    ctx.arc(bx, by + 2.5, bub, 0, Math.PI * 2);
    ctx.fillStyle = darken(kc, 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, bub, 0, Math.PI * 2);
    ctx.fillStyle = kc;
    ctx.fill();
    ctx.font = font(c, 800, size, true);
    ctx.fillStyle = inkOn(c, kc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), bx, by + 1);
  }
  ctx.font = font(c, 700, size);
  ctx.fillStyle = c.label;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  it.lines.forEach((l, i) => ctx.fillText(l, textX, by + i * lineH + 1));
  ctx.restore();
}

function meterOf(v, c) {
  const { P, truth: t, claim: cl, method, mstep, solved, ghost: gh, changed: chg } = v;
  const anyChg = !!(gh && (chg.mC || chg.mO || chg.rC || chg.rO));

  if ((method && mstep === 's1') || (!method && solved === 1)) {
    if (!v.wrong) {
      return {
        activeVal: t.reactedO,
        refVal: P.mO,
        ghostVal: gh ? gh.t.reactedO : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s2,
        leftText: 'Used O = ' + fmt(P.mC) + TIMES + fmt(P.rO) + DIV + fmt(P.rC) + ' = ' + fmt(t.reactedO) + ' g',
        leftShort: 'Used O = ' + fmt(t.reactedO) + ' g',
        rightText: 'supply ' + fmt(P.mO) + ' g',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.reactedO,
      refVal: t.reactedO,
      ghostVal: t.reactedO,
      col: c.bad,
      leftText: 'claimed O = ' + fmt(cl.reactedO) + ' g',
      leftShort: 'O = ' + fmt(cl.reactedO) + ' g',
      leftBad: true,
      rightText: 'really ' + fmt(t.reactedO) + ' g',
      rightBad: true,
    };
  }

  if ((method && mstep === 's2') || (!method && solved === 2)) {
    if (!v.wrong) {
      return {
        activeVal: t.product,
        refVal: t.totalStart,
        ghostVal: gh ? gh.t.product : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s3,
        leftText: 'CO2 = ' + fmt(P.mC) + ' + ' + fmt(t.reactedO) + ' = ' + fmt(t.product) + ' g',
        leftShort: 'CO2 = ' + fmt(t.product) + ' g',
        rightText: 'start ' + fmt(t.totalStart) + ' g',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.product,
      refVal: t.product,
      ghostVal: t.product,
      col: c.bad,
      leftText: 'claimed CO2 = ' + fmt(cl.product) + ' g',
      leftShort: 'CO2 = ' + fmt(cl.product) + ' g',
      leftBad: true,
      rightText: 'really ' + fmt(t.product) + ' g',
      rightBad: true,
    };
  }

  // s3 / end / what-if
  if (!v.wrong) {
    return {
      activeVal: t.leftover,
      refVal: P.mO,
      ghostVal: gh ? gh.t.leftover : null,
      ghostMuted: true,
      col: anyChg ? c.s5ink : c.s2,
      leftText: 'Leftover O = ' + fmt(P.mO) + MINUS + fmt(t.reactedO) + ' = ' + fmt(t.leftover) + ' g',
      leftShort: 'Leftover = ' + fmt(t.leftover) + ' g',
      rightText: gh ? 'orig: ' + fmt(gh.t.leftover) + ' g' : 'total ' + fmt(t.totalEnd) + ' g',
      rightCmp: anyChg,
    };
  }
  return {
    activeVal: cl.leftover,
    refVal: t.leftover,
    ghostVal: t.leftover,
    col: c.bad,
    leftText: 'claimed left = ' + fmt(cl.leftover) + ' g',
    leftShort: 'left = ' + fmt(cl.leftover) + ' g',
    leftBad: true,
    rightText: 'really ' + fmt(t.leftover) + ' g',
    rightBad: true,
  };
}

function pillsFor(v) {
  const { P, truth: t, claim: cl, draw: dr } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('what if: O used = ' + fmt(t.reactedO) + ' g', 'cmp', 9);
    add('what if: CO2 = ' + fmt(t.product) + ' g', 'cmp', 9);
    add('what if: left = ' + fmt(t.leftover) + ' g', 'cmp', 9);
  }

  switch (dr) {
    case 'scaleByRatio':
      add(fmt(P.mC) + DIV + fmt(P.rC) + ' = ' + fmt(t.scale) + ' batches', 'muted');
      add(fmt(t.scale) + TIMES + fmt(P.rO) + ' = ' + fmt(t.reactedO) + ' g', 's2');
      add('used O = ' + fmt(t.reactedO) + ' g', 'lawn', 3);
      break;
    case 'invertRatio':
      add(fmt(P.mC) + TIMES + fmt(P.rC) + DIV + fmt(P.rO) + ' = ' + fmt(cl.reactedO) + ' g', 'bad');
      add('inverted the ' + fmt(P.rC) + ':' + fmt(P.rO) + ' ratio', 'bad');
      add('really ' + fmt(P.rO) + '/' + fmt(P.rC) + ': ' + fmt(t.reactedO) + ' g', 'really', 2);
      break;
    case 'allOxygenReacts':
      add('used all O = ' + fmt(cl.reactedO) + ' g', 'bad');
      add('breaks fixed ' + fmt(P.rC) + ':' + fmt(P.rO) + ' ratio', 'bad');
      add('really ' + fmt(t.reactedO) + ' g reacts', 'really', 2);
      break;
    case 'addReactedMasses':
      add('C = ' + fmt(P.mC) + ' g, O used = ' + fmt(t.reactedO) + ' g', 'muted');
      add(fmt(P.mC) + ' + ' + fmt(t.reactedO) + ' = ' + fmt(t.product) + ' g', 's1');
      add('CO2 = ' + fmt(t.product) + ' g', 'lawn', 3);
      break;
    case 'addAllSupplied':
      add(fmt(P.mC) + ' + ' + fmt(P.mO) + ' = ' + fmt(cl.product) + ' g', 'bad');
      add('counts unreacted excess O', 'bad');
      add('really ' + fmt(P.mC) + ' + ' + fmt(t.reactedO) + ' = ' + fmt(t.product) + ' g', 'really', 2);
      break;
    case 'subtractReacted':
      add(fmt(t.reactedO) + MINUS + fmt(P.mC) + ' = ' + fmt(cl.product) + ' g', 'bad');
      add('mass adds, not lost in burn', 'bad');
      add('really ' + fmt(t.product) + ' g CO2', 'really', 2);
      break;
    case 'subtractUsedOxygen':
      add('supplied O = ' + fmt(P.mO) + ' g', 'muted');
      add(fmt(P.mO) + MINUS + fmt(t.reactedO) + ' = ' + fmt(t.leftover) + ' g', 's2');
      add('leftover = ' + fmt(t.leftover) + ' g', 'lawn', 3);
      break;
    case 'subtractCarbonFromOxygen':
      add(fmt(P.mO) + MINUS + fmt(P.mC) + ' = ' + fmt(cl.leftover) + ' g', 'bad');
      add('subtracted C, not used O', 'bad');
      add('really ' + fmt(P.mO) + MINUS + fmt(t.reactedO) + ' = ' + fmt(t.leftover) + ' g', 'really', 2);
      break;
    case 'zeroLeftover':
      add('claimed 0 g left over', 'bad');
      add('only ' + fmt(t.reactedO) + ' g of ' + fmt(P.mO) + ' g reacted', 'bad');
      add('really ' + fmt(t.leftover) + ' g remains', 'really', 2);
      break;
    default:
      break;
  }
  return out;
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const tryL = cur ? cur + ' ' + wd : wd;
    if (cur && ctx.measureText(tryL).width > maxW) { lines.push(cur); cur = wd; } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

function hatch(ctx, col, x, y, w, h, gap = 8) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let s = -h; s < w; s += gap) {
    ctx.moveTo(x + s, y + h);
    ctx.lineTo(x + s + h, y);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.restore();
}

function dashRect(ctx, col, x, y, w, h) {
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = col;
  rr(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.restore();
}

function worldOf(params) {
  const P = { ...CarbonOxideBalanceScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(CarbonOxideBalanceScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return CarbonOxideBalanceScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CarbonOxideBalanceScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? CarbonOxideBalanceScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !['scaleByRatio', 'addReactedMasses', 'subtractUsedOxygen'].includes(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && CarbonOxideBalanceScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: CarbonOxideBalanceScene.METHODS[cs.method].step };
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc) {
      ghost = { P, t: truth };
      for (const k of Object.keys(Pc)) if (Pc[k] !== P[k]) changed[k] = true;
      P = Pc; truth = tc;
      cmp = { method: null, P: Pc, t: tc, step: cstep };
    }
  }
  const claim = method ? safe({ ...P, method }) || truth : truth;
  const dur = method ? 1.4 : 0;
  return { P, truth, upTo, method, mstep, shown, solved, draw, claim, wrong, cmp, ghost, changed, dur };
}
