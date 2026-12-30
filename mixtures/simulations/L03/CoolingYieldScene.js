/**
 * CoolingYieldScene - q-l03-p01, cooling crystallization yield of copper sulfate.
 * A hot saturated copper sulfate solution is prepared in mWater g of water at tHot (solubility sHot g per 100 g water),
 * then cooled to tCold (solubility sCold g per 100 g water).
 *   s1  hot solute dissolved: scaleHotSolubility ((sHot / ref) * mWater).
 *       Traps: useHotPer100Directly (sHot) and addWaterAndHotS (mWater + sHot).
 *   s2  solute staying dissolved when cold: scaleColdSolubility ((sCold / ref) * mWater).
 *       Traps: useColdPer100Directly (sCold) and zeroStaysDissolved (0).
 *   s3  pure crystals formed on cooling: subtractColdFromHot (max(0, mHot - mCold)).
 *       Traps: unscaledDiff (max(0, sHot - sCold)) and addHotAndCold (mHot + mCold).
 * Hero: "cooling dish and solubility curve" — a graduated glass crystallizing beaker on a warm pad / ice bath
 * beside a solubility-vs-temperature curve and mass-drop gauge, paired with a rimmed lab working card (right)
 * and a crystal-yield split bar (bottom).
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  drawBackdrop, pill, chipSize, rr, font, alpha, inkOn,
  darken, lighten, mix, outBack, drawBadge, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const TIMES = ' ' + String.fromCharCode(215) + ' ';
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const ARROW = ' ' + String.fromCharCode(8594) + ' ';
const DEG = String.fromCharCode(176) + 'C';
const NB = String.fromCharCode(160);
const UNIT_G = NB + 'g';
const UNIT_SOL = NB + 'g/100g';
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'scaleHotSolubility', s2: 'scaleColdSolubility', s3: 'subtractColdFromHot', end: 'subtractColdFromHot' };
const RIGHT_SET = new Set(['scaleHotSolubility', 'scaleColdSolubility', 'subtractColdFromHot']);

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => {
  if (x == null) return '?';
  const r = Math.round(Number(x) * 1e2) / 1e2;
  return String(Object.is(r, -0) ? 0 : r);
};
const fmtTick = (x) => {
  const n = Math.round(Number(x) * 1e2) / 1e2;
  if (Math.abs(n) >= 1000) {
    const k = Math.round((n / 1000) * 10) / 10;
    return String(k) + 'k';
  }
  return String(Object.is(n, -0) ? 0 : n);
};
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

export class CoolingYieldScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A graduated glass crystallizing beaker resting on a heating pad or ice bath beside a solubility-versus-temperature curve and mass gauge on graph paper. The beaker shows dissolved solute particles in the liquid and pure crystal prisms settling at the bottom as the solution cools. The chart compares hot dissolved capacity, cold dissolved capacity, and the vertical cooling drop that forms crystals. On the right, a lab working card lists the chosen calculation step by step. When a method differs from the truth, hatched mismatch regions and dashed ghost outlines marked really show the true value beside it. A split bar at the bottom divides the initial hot dissolved solute into what stays dissolved and what crystallizes out. A what-if choice redraws the beaker, curve, and split bar in the what-if colour with the original given world shown as dashed outlines.';

  static METHODS = {
    useHotPer100Directly: { step: 's1' },
    scaleHotSolubility: { step: 's1' },
    addWaterAndHotS: { step: 's1' },
    scaleColdSolubility: { step: 's2' },
    useColdPer100Directly: { step: 's2' },
    zeroStaysDissolved: { step: 's2' },
    unscaledDiff: { step: 's3' },
    addHotAndCold: { step: 's3' },
    subtractColdFromHot: { step: 's3' },
  };

  static PARAMS = { mWater: 250, tHot: 80, sHot: 60, tCold: 20, sCold: 20, ref: 100 };

  static UNITS = {
    mHot: 'g',
    mCold: 'g',
    mCryst: 'g',
    sDiff: 'g/100g',
  };

  static LABELS = {
    mHot: 'dissolved when hot',
    mCold: 'stays dissolved when cold',
    mCryst: 'pure crystals formed',
    sDiff: 'solubility drop per 100 g',
  };

  /**
   * Pure. No method: true hot dissolved mass, cold dissolved mass, and crystal yield.
   * Supports from: { mHot, mCold } for error-carried-forward (ECF) from parts (a) and (b) into part (c).
   */
  static outcome(params = {}) {
    const p = { ...CoolingYieldScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('cooling yield outcome: param ' + k + ' is not a number');
      return v;
    };
    const mWater = n('mWater'), tHot = n('tHot'), sHot = n('sHot'), tCold = n('tCold'), sCold = n('sCold'), ref = n('ref');
    if (!(mWater > 0) || !(sHot > 0) || !(sCold >= 0) || !(ref > 0) || !(tHot >= tCold)) {
      throw new Error('cooling yield outcome: require mWater > 0, sHot > 0, sCold >= 0, ref > 0, tHot >= tCold');
    }
    if (method && !CoolingYieldScene.METHODS[method]) {
      throw new Error('cooling yield outcome: unknown method ' + method);
    }
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) && Number(from[k]) >= 0 ? Number(from[k]) : null);

    const tr = {};
    tr.mHot = (sHot / ref) * mWater;
    tr.mCold = (sCold / ref) * mWater;
    tr.sDiff = Math.max(0, sHot - sCold);

    const fHot = fin('mHot');
    const fCold = fin('mCold');
    if (fHot != null) tr.mHot = fHot;
    if (fCold != null) tr.mCold = fCold;

    tr.mCryst = Math.max(0, tr.mHot - tr.mCold);
    tr.crystalsForm = tr.mHot > tr.mCold + 1e-9;
    tr.noCrystals = !tr.crystalsForm;

    const c = { ...tr };
    if (method === 'useHotPer100Directly') {
      c.mHot = sHot;
    } else if (method === 'addWaterAndHotS') {
      c.mHot = mWater + sHot;
    } else if (method === 'useColdPer100Directly') {
      c.mCold = sCold;
    } else if (method === 'zeroStaysDissolved') {
      c.mCold = 0;
    } else if (method === 'unscaledDiff') {
      c.mCryst = Math.max(0, sHot - sCold);
    } else if (method === 'addHotAndCold') {
      c.mCryst = tr.mHot + tr.mCold;
    }

    const out = {};
    for (const key of Object.keys(c)) out[key] = r9(c[key]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._cyView = buildView(null);
    this._cyT = this._cyView.dur;
    this._cyKey = null;
    this._cySent = true;
    this._cyLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._cyView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._cyT = play ? 0 : v.dur;
    this._cyKey = stateKey(state || {});
    this._cySent = false;
    if (!play) this._cySettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._cyView && this._cyT < this._cyView.dur; }

  heroPoint() {
    const l = this._cyLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 240, y: 240 };
  }

  update(d) {
    if (!this._cyView || this._cyT >= this._cyView.dur) return;
    this._cyT = Math.min(this._cyView.dur, this._cyT + d);
    if (this._cyT >= this._cyView.dur) this._cySettle();
  }

  _cySettle() {
    if (this._cySent || this._cyKey == null) return;
    this._cySent = true;
    emitState(this, this._cyKey);
  }

  _cyLayout(v) {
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
    const v = this._cyView;
    const u = v.dur > 0 ? Math.min(1, this._cyT / v.dur) : 1;
    const Ly = this._cyLayout(v);
    this._cyLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._cyBoard(ctx, c, v, Ly, u);
    this._cyColumn(ctx, c, v, Ly, u);
    this._cyStrip(ctx, c, v, Ly, u);
  }

  /** Hero board: legend pills + cooling beaker on bath (left) + solubility curve / yield chart (right). */
  _cyBoard(ctx, c, v, Ly, u) {
    const { P } = v;
    const B = Ly.board;
    const size = Ly.px;
    const playing = v.dur > 0 && u < 1;
    const anim = playing ? easeOut(clamp01((u - 0.12) / 0.52)) : 1;
    const ghostK = v.wrong ? (playing ? outBack(clamp01((u - 0.58) / 0.25)) : 1) : 1;
    const chg = v.changed || {};
    const gh = v.ghost;

    sheet(ctx, c, B.x, B.y, B.w, B.h, 16, c.bgSurface);

    // Top legend pills
    const legItems = [
      { text: 'water = ' + fmt(P.mWater) + UNIT_G, col: chg.mWater ? c.s5ink : c.s2 },
      { text: 'S hot = ' + fmt(P.sHot), col: chg.sHot ? c.s5ink : c.s1 },
      { text: 'S cold = ' + fmt(P.sCold), col: chg.sCold ? c.s5ink : c.s3 },
    ];
    if (gh) legItems.push({ text: 'given', col: c.labelMuted, outline: true });

    const chipPx = Ly.narrow && Ly.hasCol ? Math.max(15, size - 5) : Math.max(14, size - 2);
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

    // Recessed graph-paper instrument mat
    const matX = B.x + 10, matW = B.w - 20;
    const matY = hy + ch / 2 + 12;
    const matH = B.y + B.h - 10 - matY;

    ctx.save();
    rr(ctx, matX, matY, matW, matH, 12);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = alpha(c.stroke, 0.18);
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

    // Split mat into Cooling Beaker on bath (left ~41%) and Solubility Curve / Yield Gauge (right ~59%)
    const bkZoneW = Math.round(matW * (Ly.narrow && Ly.hasCol ? 0.41 : 0.40));
    const bkBox = { x: matX + 6, y: matY + 8, w: bkZoneW - 10, h: matH - 16 };
    const chartBox = { x: matX + bkZoneW + 4, y: matY + 8, w: matW - bkZoneW - 10, h: matH - 16 };

    ctx.save();
    ctx.strokeStyle = alpha(c.stroke, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(matX + bkZoneW, matY + 12);
    ctx.lineTo(matX + bkZoneW, matY + matH - 12);
    ctx.stroke();
    ctx.restore();

    this._cyBeaker(ctx, c, v, Ly, bkBox, anim, ghostK);
    const pt = this._cyChart(ctx, c, v, Ly, chartBox, anim, ghostK);
    Ly.heroX = pt.heroX;
    Ly.heroY = pt.heroY;
  }

  /** Left sub-zone: graduated crystallizing beaker sitting on a warm pad (setup/s1) or ice bath (s2/s3/end). */
  _cyBeaker(ctx, c, v, Ly, box, anim, ghostK) {
    const { P, truth: t, claim: cl, wrong, ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');
    const isS3 = !isSetup && !isS1 && !isS2;
    const isCool = isS2 || isS3;

    const lblPx = Math.max(14, Ly.px - 2);
    const topPad = Math.ceil(lblPx * 1.45) + 12;
    const bathH = 22;
    const botPad = bathH + 22;
    const bkW = Math.min(Ly.hasCol ? 104 : 154, Math.max(58, box.w - 22));
    const bkX = box.x + Math.round((box.w - bkW) / 2);
    const bkY = box.y + topPad;
    const bkH = Math.max(74, box.h - topPad - botPad);

    const maxWater = Math.max(320, P.mWater, gh ? gh.P.mWater : 0);
    const liqFrac = Math.max(0.36, Math.min(0.84, P.mWater / maxWater));

    const whatIfAny = !!(gh && (chg.mWater || chg.sHot || chg.sCold));
    const liqCol = whatIfAny ? c.s5ink : c.s2;
    const hotCol = whatIfAny ? c.s5ink : c.s1;
    const crystCol = whatIfAny ? c.s5ink : c.s3;

    let topTag = fmt(P.tHot) + DEG + ARROW + fmt(P.tCold) + DEG;
    let topBad = false;
    let botTxt = isCool ? 'ice bath ' + fmt(P.tCold) + DEG : 'hot bath ' + fmt(P.tHot) + DEG;
    let botBad = false;
    let badBeaker = wrong;

    if (isSetup) {
      topTag = fmt(P.tHot) + DEG + ARROW + fmt(P.tCold) + DEG;
      botTxt = fmt(P.mWater) + UNIT_G + ' water';
    } else if (isS1) {
      const val = wrong ? cl.mHot : t.mHot;
      topTag = 'hot ' + fmt(val) + UNIT_G;
      topBad = wrong;
      botTxt = wrong ? 'claimed hot' : 'hot ' + fmt(P.tHot) + DEG;
      botBad = wrong;
    } else if (isS2) {
      const val = wrong ? cl.mCold : t.mCold;
      topTag = 'cold ' + fmt(val) + UNIT_G;
      topBad = wrong;
      botTxt = wrong ? 'claimed cold' : 'ice ' + fmt(P.tCold) + DEG;
      botBad = wrong;
    } else {
      const val = wrong ? cl.mCryst : t.mCryst;
      topTag = fmt(val) + UNIT_G + ' cryst';
      topBad = wrong;
      botTxt = wrong ? 'claimed yield' : (t.noCrystals ? 'no crystals' : 'ice ' + fmt(P.tCold) + DEG);
      botBad = wrong;
    }

    // Bath base under beaker (warm pad for hot, ice bath tray with cubes for cool)
    const trayX = bkX - 10;
    const trayW = bkW + 20;
    const trayY = bkY + bkH - 4;
    ctx.save();
    rr(ctx, trayX, trayY + 3, trayW, bathH, 8);
    ctx.fillStyle = alpha(c.stroke, 0.35);
    ctx.fill();
    rr(ctx, trayX, trayY, trayW, bathH, 8);
    ctx.fillStyle = isCool ? mix(c.bgSurface, c.s2, 0.28) : mix(c.bgSurface, c.s1, 0.28);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isCool ? darken(c.s2, 0.25) : darken(c.s1, 0.25);
    ctx.stroke();

    if (isCool) {
      // Ice cubes floating in tray
      const cubeW = 10, cubeH = 8;
      const xs = [trayX + 8, trayX + trayW - 18, trayX + trayW * 0.36, trayX + trayW * 0.62];
      ctx.fillStyle = lighten(c.s2, 0.72);
      ctx.strokeStyle = darken(c.s2, 0.2);
      ctx.lineWidth = 2;
      for (const cxp of xs) {
        rr(ctx, cxp, trayY + 7, cubeW, cubeH, 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Warm heater coil dashes
      ctx.strokeStyle = darken(c.s1, 0.15);
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trayX + 14, trayY + bathH / 2);
      ctx.lineTo(trayX + trayW - 14, trayY + bathH / 2);
      ctx.stroke();
    }
    ctx.restore();

    // Beaker glass body
    ctx.save();
    rr(ctx, bkX, bkY + 3, bkW, bkH, 10);
    ctx.fillStyle = alpha(c.stroke, 0.3);
    ctx.fill();
    rr(ctx, bkX, bkY, bkW, bkH, 10);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.restore();

    // Clipped beaker interior
    ctx.save();
    rr(ctx, bkX + 2, bkY + 2, bkW - 4, bkH - 4, 8);
    ctx.clip();

    const liqH = Math.max(24, (bkH - 4) * liqFrac);
    const liqY = bkY + bkH - 2 - liqH;
    const fillC = badBeaker ? c.bad : liqCol;

    ctx.fillStyle = alpha(fillC, isCool ? 0.52 : 0.72);
    ctx.fillRect(bkX + 2, liqY, bkW - 4, liqH);
    ctx.fillStyle = lighten(fillC, 0.45);
    ctx.fillRect(bkX + 2, liqY, bkW - 4, 4);

    if (badBeaker) {
      hatch(ctx, darken(c.bad, 0.25), bkX + 2, liqY, bkW - 4, liqH, 9);
    }

    // Dissolved solute particles inside liquid
    const refHot = Math.max(1, t.mHot);
    const shownDissolved = isSetup ? t.mHot : (isS1 ? t.mHot : (isS2 ? (wrong ? cl.mCold : t.mCold) : t.mCold));
    const density = clamp01(shownDissolved / Math.max(100, refHot));
    const dotCount = shownDissolved <= 1e-6 ? 0 : Math.max(5, Math.round(5 + density * 20));
    const showCrystals = isS3 && (wrong ? cl.mCryst > 0 : t.mCryst > 0);
    const crystMass = wrong ? cl.mCryst : t.mCryst;
    const pileH = showCrystals ? Math.min(liqH * 0.46, Math.max(10, (crystMass / Math.max(60, refHot)) * liqH * 0.55)) * anim : 0;
    const dotZoneH = Math.max(10, liqH - pileH - 10);

    ctx.fillStyle = badBeaker ? alpha(c.bgSurface, 0.75) : lighten(isCool ? liqCol : hotCol, 0.55);
    for (let i = 0; i < dotCount; i++) {
      const fx = ((i * 37 + 13) % 86 + 7) / 100;
      const fy = ((i * 53 + 19) % 84 + 8) / 100;
      const dx = bkX + 6 + fx * (bkW - 12);
      const dy = liqY + 7 + fy * dotZoneH;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faceted blue crystal prisms at the bottom on cooling (s3 / end / what-if)
    if (showCrystals && pileH > 2) {
      const pyBot = bkY + bkH - 2;
      const crFill = wrong ? c.bad : crystCol;
      ctx.fillStyle = lighten(crFill, 0.22);
      ctx.beginPath();
      ctx.moveTo(bkX + 4, pyBot);
      ctx.lineTo(bkX + bkW * 0.22, pyBot - pileH * 0.72);
      ctx.lineTo(bkX + bkW * 0.38, pyBot - pileH * 0.52);
      ctx.lineTo(bkX + bkW * 0.52, pyBot - pileH);
      ctx.lineTo(bkX + bkW * 0.68, pyBot - pileH * 0.62);
      ctx.lineTo(bkX + bkW * 0.82, pyBot - pileH * 0.78);
      ctx.lineTo(bkX + bkW - 4, pyBot);
      ctx.closePath();
      ctx.fill();
      if (wrong) {
        hatch(ctx, darken(c.bad, 0.3), bkX + 4, pyBot - pileH, bkW - 8, pileH, 7);
      }
      ctx.beginPath();
      ctx.moveTo(bkX + 4, pyBot);
      ctx.lineTo(bkX + bkW * 0.22, pyBot - pileH * 0.72);
      ctx.lineTo(bkX + bkW * 0.38, pyBot - pileH * 0.52);
      ctx.lineTo(bkX + bkW * 0.52, pyBot - pileH);
      ctx.lineTo(bkX + bkW * 0.68, pyBot - pileH * 0.62);
      ctx.lineTo(bkX + bkW * 0.82, pyBot - pileH * 0.78);
      ctx.lineTo(bkX + bkW - 4, pyBot);
      ctx.closePath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = darken(crFill, 0.38);
      ctx.stroke();

      // Crystal glint diamonds
      ctx.fillStyle = lighten(crFill, 0.82);
      for (const cf of [0.28, 0.52, 0.74]) {
        const cxp = bkX + bkW * cf;
        const cyp = pyBot - pileH * (cf === 0.52 ? 0.58 : 0.38);
        ctx.beginPath();
        ctx.moveTo(cxp, cyp - 3.5);
        ctx.lineTo(cxp + 3.5, cyp);
        ctx.lineTo(cxp, cyp + 3.5);
        ctx.lineTo(cxp - 3.5, cyp);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Specular glass highlight
    ctx.fillStyle = alpha(c.bgSurface, 0.32);
    ctx.fillRect(bkX + 7, bkY + 8, 6, bkH - 16);
    ctx.restore();

    // Beaker rim & outer border
    ctx.save();
    rr(ctx, bkX, bkY, bkW, bkH, 10);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = badBeaker ? c.bad : c.stroke;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bkX - 4, bkY + 2);
    ctx.lineTo(bkX + bkW + 4, bkY + 2);
    ctx.stroke();
    ctx.restore();

    // Graduation ticks
    ctx.save();
    ctx.strokeStyle = alpha(c.label, 0.55);
    ctx.lineWidth = 2;
    for (const frac of [0.25, 0.5, 0.75]) {
      const ty = bkY + bkH * (1 - frac);
      ctx.beginPath();
      ctx.moveTo(bkX + 2, ty);
      ctx.lineTo(bkX + (frac === 0.5 ? 12 : 8), ty);
      ctx.stroke();
    }
    ctx.restore();

    // Ghost true crystal pile outline on s3 trap
    if (isS3 && wrong && ghostK > 0.05 && t.mCryst > 0) {
      const pyBot = bkY + bkH - 2;
      const truePileH = Math.min(liqH * 0.46, Math.max(10, (t.mCryst / Math.max(60, refHot)) * liqH * 0.55));
      ctx.save();
      ctx.globalAlpha *= ghostK;
      ctx.strokeStyle = c.label;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(bkX - 3, pyBot - truePileH);
      ctx.lineTo(bkX + bkW + 3, pyBot - truePileH);
      ctx.stroke();
      ctx.restore();
    }

    // Top and bottom captions
    ctx.save();
    ctx.font = font(c, 800, lblPx, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = topBad ? c.bad : c.label;
    ctx.fillText(topTag, bkX + bkW / 2, box.y + Math.ceil(lblPx * 0.75));

    ctx.font = font(c, 700, lblPx);
    ctx.fillStyle = botBad ? c.bad : c.labelMuted;
    ctx.fillText(botTxt, bkX + bkW / 2, trayY + bathH + 13);
    ctx.restore();
  }

  /** Right sub-zone: S-vs-T solubility curve (setup & s3/end/what-if) or scaled mass comparison (s1 & s2). */
  _cyChart(ctx, c, v, Ly, box, anim, ghostK) {
    const { P, truth: t, claim: cl, wrong, ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');
    const isS3 = !isSetup && !isS1 && !isS2;

    const tickPx = 14;
    const whatIfCol = c.s5ink;
    const whatIfAny = !!(gh && (chg.mWater || chg.sHot || chg.sCold));

    let yMaxRaw = 100;
    let chartTitle = 'S (g/100g) vs T';
    if (isSetup) {
      yMaxRaw = Math.max(P.sHot, P.sCold, 20) * 1.25;
      chartTitle = 'S (g/100g) vs T';
    } else if (isS1) {
      yMaxRaw = Math.max(t.mHot, wrong ? cl.mHot : 0, P.sHot, gh ? gh.t.mHot : 0) * 1.18;
      chartTitle = 'Hot dissolved (g)';
    } else if (isS2) {
      yMaxRaw = Math.max(t.mHot, t.mCold, wrong ? cl.mCold : 0, gh ? gh.t.mHot : 0) * 1.18;
      chartTitle = 'Cold dissolved (g)';
    } else {
      yMaxRaw = Math.max(t.mHot, t.mCold, t.mCryst, wrong ? cl.mCryst : 0, gh ? gh.t.mHot : 0) * 1.2;
      chartTitle = 'Solute in ' + fmt(P.mWater) + 'g water';
    }
    const yMax = niceMax(yMaxRaw);
    const yTicks = makeTicks(0, yMax, 4);

    // Measure tick widths for zero left clipping on 390px mobile
    ctx.save();
    ctx.font = font(c, 700, tickPx);
    let maxTickW = 24;
    for (const yv of yTicks) maxTickW = Math.max(maxTickW, ctx.measureText(fmtTick(yv)).width);
    ctx.restore();

    const padT = Math.ceil(tickPx * 1.45) + 14;
    const cx0 = box.x + Math.ceil(maxTickW) + 12;
    const cx1 = box.x + box.w - 10;
    const cy0 = box.y + padT;
    const cy1 = box.y + box.h - 28;
    const pw = Math.max(56, cx1 - cx0);
    const ph = Math.max(56, cy1 - cy0);
    const sy = (yv) => cy1 - (Math.max(0, yv) / yMax) * ph;

    // Gridlines & Y ticks
    ctx.save();
    ctx.font = font(c, 700, tickPx);
    ctx.textBaseline = 'middle';
    for (const yv of yTicks) {
      const py = sy(yv);
      ctx.strokeStyle = alpha(c.stroke, Math.abs(yv) < 1e-6 ? 0.72 : 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx0, py);
      ctx.lineTo(cx1, py);
      ctx.stroke();
      ctx.fillStyle = c.labelMuted;
      ctx.textAlign = 'right';
      ctx.fillText(fmtTick(yv), cx0 - 6, py);
    }
    // Chart title
    ctx.font = font(c, 800, tickPx);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.fillText(chartTitle, cx0 + 2, box.y + Math.ceil(tickPx * 0.7));
    ctx.restore();

    let heroX = cx0 + pw / 2;
    let heroY = cy0 + ph / 2;

    if (isSetup) {
      // Setup: S vs T solubility curve with hot and cold given points (no computed masses!)
      const xCold = cx0 + pw * 0.24;
      const xHot = cx0 + pw * 0.78;
      const yCold = sy(P.sCold);
      const yHot = sy(P.sHot);

      // Smooth upward-curving solubility curve with shaded area under curve
      const midX = (xCold + xHot) * 0.5;
      const midY = yCold + (yHot - yCold) * 0.36;
      ctx.save();
      ctx.fillStyle = alpha(c.s2, 0.16);
      ctx.beginPath();
      ctx.moveTo(xCold, cy1);
      ctx.lineTo(xCold, yCold);
      ctx.quadraticCurveTo(midX, midY, xHot, yHot);
      ctx.lineTo(xHot, cy1);
      ctx.closePath();
      ctx.fill();

      // Highlighted cooling-drop band between sCold and sHot
      ctx.fillStyle = alpha(c.s3, 0.16);
      ctx.fillRect(xCold, yHot, xHot - xCold, Math.max(0, yCold - yHot));

      ctx.strokeStyle = c.s2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx0 + 6, Math.min(cy1 - 4, yCold + 10));
      ctx.quadraticCurveTo(midX, midY, Math.min(cx1 - 4, xHot + 12), Math.max(cy0 + 4, yHot - 8));
      ctx.stroke();

      // Cooling arrow along the drop
      drawDropArrow(ctx, c, xHot, yHot, xHot, yCold, c.s3);

      // Horizontal dashed guide from cold point to drop arrow
      ctx.strokeStyle = alpha(c.s3, 0.75);
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(xCold, yCold);
      ctx.lineTo(xHot, yCold);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints
      dot(ctx, c, xHot, yHot, 6, c.s1);
      dot(ctx, c, xCold, yCold, 6, c.s3);
      ctx.restore();

      barCaption(ctx, c, xHot, yHot - 13, fmt(P.sHot), tickPx, c.s1);
      barCaption(ctx, c, xCold, yCold - 13, fmt(P.sCold), tickPx, c.s3);
      barCaption(ctx, c, xCold, cy1 + 14, fmt(P.tCold) + DEG, tickPx, c.labelMuted);
      barCaption(ctx, c, xHot, cy1 + 14, fmt(P.tHot) + DEG, tickPx, c.labelMuted);

      heroX = xHot;
      heroY = (yHot + yCold) / 2;
    } else if (isS1) {
      // s1: hot dissolved mass mHot
      const barW = Math.min(54, Math.floor(pw * 0.38));
      const bx = cx0 + Math.round(pw / 2) - barW / 2;

      // Reference line at per-100g sHot (line behind bar, label pill drawn after bar)
      const pyRef = sy(P.sHot);
      ctx.save();
      ctx.strokeStyle = alpha(c.labelMuted, 0.7);
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx0, pyRef);
      ctx.lineTo(cx1, pyRef);
      ctx.stroke();
      ctx.restore();

      const val = wrong ? cl.mHot : t.mHot;
      const bH = (cy1 - sy(val)) * anim;
      const barTop = cy1 - bH;
      const col = wrong ? c.bad : (whatIfAny ? whatIfCol : c.s1);
      drawBar(ctx, c, bx, barTop, barW, bH, col, wrong);
      barCaption(ctx, c, bx + barW / 2, barTop - 11, fmt(val) + 'g', tickPx, wrong ? c.bad : c.label);
      barCaption(ctx, c, bx + barW / 2, cy1 + 14, wrong ? 'claimed' : 'hot ' + fmt(P.tHot) + DEG, tickPx, wrong ? c.bad : c.labelMuted);

      // Solid-backed per-100g pill drawn AFTER bar; offset below line when bar top sits near pyRef
      const refNearBarTop = Math.abs(pyRef - barTop) < 26;
      const refTagY = refNearBarTop ? Math.min(cy1 - 12, pyRef + 13) : Math.max(cy0 + 11, pyRef - 12);
      drawTag(ctx, c, cx1 - 2, refTagY, 'per 100g: ' + fmt(P.sHot), tickPx - 1, c.labelMuted, false, 'right', cx0 + 2, cx1 - 2);

      if (wrong && ghostK > 0.05) {
        const tTop = sy(t.mHot);
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, bx - 4, tTop, barW + 8, cy1 - tTop);
        const ly = Math.abs(tTop - barTop) < 24 ? Math.min(cy1 - 12, tTop + 14) : Math.max(cy0 + 11, tTop - 12);
        drawTag(ctx, c, bx + barW / 2, ly, 'really ' + fmt(t.mHot) + 'g', tickPx - 1, c.label, true, 'center', cx0 + 2, cx1 - 2);
        ctx.restore();
      }
      heroX = bx + barW / 2;
      heroY = barTop;
    } else if (isS2) {
      // s2: hot dissolved bar (left) vs cold dissolved bar (right) with cooling drop arrow
      const barW = Math.min(46, Math.floor(pw * 0.30));
      const x1 = cx0 + Math.round(pw * 0.28) - barW / 2;
      const x2 = cx0 + Math.round(pw * 0.72) - barW / 2;

      const hotH = cy1 - sy(t.mHot);
      drawBar(ctx, c, x1, cy1 - hotH, barW, hotH, alpha(c.s1, 0.55), false);
      barCaption(ctx, c, x1 + barW / 2, cy1 - hotH - 11, fmt(t.mHot) + 'g', tickPx, c.labelMuted);
      barCaption(ctx, c, x1 + barW / 2, cy1 + 14, 'hot', tickPx, c.labelMuted);

      const val = wrong ? cl.mCold : t.mCold;
      const cH = (cy1 - sy(val)) * anim;
      const col = wrong ? c.bad : (whatIfAny ? whatIfCol : c.s2);
      if (cH >= 2) {
        drawBar(ctx, c, x2, cy1 - cH, barW, cH, col, wrong);
      } else {
        // 0 g bar baseline marker
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x2, cy1 - 2);
        ctx.lineTo(x2 + barW, cy1 - 2);
        ctx.stroke();
        ctx.restore();
      }
      barCaption(ctx, c, x2 + barW / 2, Math.min(cy1 - 12, cy1 - cH - 11), fmt(val) + 'g', tickPx, wrong ? c.bad : c.label);
      barCaption(ctx, c, x2 + barW / 2, cy1 + 14, wrong ? 'claimed' : 'cold', tickPx, wrong ? c.bad : c.labelMuted);

      if (wrong && ghostK > 0.05) {
        const tTop = sy(t.mCold);
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, x2 - 4, tTop, barW + 8, cy1 - tTop);
        const ly = Math.abs(tTop - (cy1 - cH)) < 24 ? Math.max(cy0 + 11, tTop - 22) : Math.max(cy0 + 11, tTop - 12);
        drawTag(ctx, c, x2 + barW / 2, ly, 'really ' + fmt(t.mCold) + 'g', tickPx - 1, c.label, true, 'center', cx0 + 2, cx1 - 2);
        ctx.restore();
      }
      heroX = x2 + barW / 2;
      heroY = cy1 - cH;
    } else {
      // s3 / end / what-if: scaled solubility curve (mCold -> mHot) with cooling drop arrow + crystal bar!
      const xCold = cx0 + pw * (Ly.narrow ? 0.14 : 0.20);
      const xHot = cx0 + pw * (Ly.narrow ? 0.48 : 0.58);
      const yCold = sy(t.mCold);
      const yHot = sy(t.mHot);
      const curveCol = whatIfAny ? whatIfCol : c.s2;

      // Ghost original curve in What-If
      if (gh) {
        const gyCold = sy(gh.t.mCold);
        const gyHot = sy(gh.t.mHot);
        const gMidX = (xCold + xHot) * 0.5;
        const gMidY = gyCold + (gyHot - gyCold) * 0.36;
        ctx.save();
        ctx.strokeStyle = c.labelMuted;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(xCold, gyCold);
        ctx.quadraticCurveTo(gMidX, gMidY, xHot, gyHot);
        ctx.stroke();
        ctx.restore();
      }

      // Active scaled solubility curve
      const midX = (xCold + xHot) * 0.5;
      const midY = yCold + (yHot - yCold) * 0.36;
      ctx.save();
      ctx.strokeStyle = curveCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xCold, yCold);
      ctx.quadraticCurveTo(midX, midY, xHot, yHot);
      ctx.stroke();

      // Horizontal guide at cold capacity
      ctx.strokeStyle = alpha(curveCol, 0.55);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xCold, yCold);
      ctx.lineTo(xHot, yCold);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints
      dot(ctx, c, xHot, yHot, 5.5, whatIfAny ? whatIfCol : c.s1);
      dot(ctx, c, xCold, yCold, 5.5, curveCol);

      // Vertical cooling drop arrow at xHot
      if (t.crystalsForm) {
        const dropEnd = yHot + (yCold - yHot) * anim;
        drawDropArrow(ctx, c, xHot, yHot, xHot, dropEnd, whatIfAny ? whatIfCol : c.s3);
      }
      ctx.restore();

      // Crystal yield bar at right side of plot
      const barW = Math.min(34, Math.max(20, Math.floor(pw * (Ly.narrow ? 0.20 : 0.22))));
      const bx = cx1 - barW - 2;
      const showVal = wrong ? cl.mCryst : t.mCryst;
      const bH = (cy1 - sy(showVal)) * anim;
      const barCol = wrong ? c.bad : (whatIfAny ? whatIfCol : c.s3);

      if (bH >= 2) {
        drawBar(ctx, c, bx, cy1 - bH, barW, bH, barCol, wrong);
      } else {
        ctx.save();
        ctx.strokeStyle = barCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx, cy1 - 2);
        ctx.lineTo(bx + barW, cy1 - 2);
        ctx.stroke();
        ctx.restore();
      }

      const xLblPx = Ly.narrow ? tickPx - 1 : tickPx;
      barCaption(ctx, c, bx + barW / 2, Math.min(cy1 - 12, cy1 - bH - 10), fmt(showVal) + 'g', tickPx, wrong ? c.bad : c.label);
      barCaption(ctx, c, bx + barW / 2, cy1 + 14, wrong ? 'claim' : 'cryst', xLblPx, wrong ? c.bad : c.labelMuted);
      barCaption(ctx, c, xCold, cy1 + 14, fmt(P.tCold) + DEG, xLblPx, c.labelMuted);
      barCaption(ctx, c, xHot, cy1 + 14, fmt(P.tHot) + DEG, xLblPx, c.labelMuted);

      // Ghost true crystal bar on s3 trap — solid-backed pill drawn AFTER bar
      if (wrong && ghostK > 0.05) {
        const tTop = sy(t.mCryst);
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, bx - 3, tTop, barW + 6, Math.max(4, cy1 - tTop));
        const ly = Math.abs(tTop - (cy1 - bH)) < 24 ? Math.max(cy0 + 11, tTop - 24) : Math.max(cy0 + 11, tTop - 12);
        drawTag(ctx, c, cx1 - 2, ly, 'really ' + fmt(t.mCryst), tickPx - 1, c.label, true, 'right', cx0 + 2, cx1 - 2);
        ctx.restore();
      }

      heroX = bx + barW / 2;
      heroY = cy1 - bH;
    }

    return { heroX, heroY };
  }

  /** Working card (right): rimmed lab notebook sheet with numbered 3D badges. */
  _cyColumn(ctx, c, v, Ly, u) {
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

  /** Bottom strip: setup shows 3 given tiles; active steps show a rimmed crystal-yield split bar. */
  _cyStrip(ctx, c, v, Ly, u) {
    const S = Ly.strip;
    const size = Ly.px;
    const { P } = v;

    if (!v.method && v.solved === 0) {
      const gap = 10;
      const tileW = Math.floor((S.w - gap * 2) / 3);
      const tileH = S.h - 6;
      const cards = [
        { title: 'Hot water', val: fmt(P.mWater) + UNIT_G, col: c.s2 },
        { title: 'Hot (' + fmt(P.tHot) + DEG + ')', val: fmt(P.sHot) + UNIT_SOL, col: c.s1 },
        { title: 'Cold (' + fmt(P.tCold) + DEG + ')', val: fmt(P.sCold) + UNIT_SOL, col: c.s3 },
      ];
      cards.forEach((cd, i) => {
        const cx0 = S.x + i * (tileW + gap);
        sheet(ctx, c, cx0, S.y, tileW, tileH, 14, mix(c.bgSurface, cd.col, 0.14));
        ctx.font = font(c, 700, Math.max(14, size - 2));
        ctx.fillStyle = c.labelMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cd.title, cx0 + tileW / 2, S.y + tileH * 0.33);
        ctx.font = font(c, 800, size + 1, true);
        ctx.fillStyle = c.label;
        ctx.fillText(cd.val, cx0 + tileW / 2, S.y + tileH * 0.72);
      });
      return;
    }

    const L = meterOf(v, c);
    const playing = v.dur > 0 && u < 1;
    const grow = playing ? easeOut(clamp01((u - 0.36) / 0.42)) : 1;
    const ghostA = playing ? clamp01((u - 0.62) / 0.24) : 1;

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
    const hasGhost = !!(L.trueSegs && L.trueSegs.length);
    const by = S.y + (hasGhost ? 43 : 48);
    const bh = hasGhost ? 23 : 27;

    const sum = L.segs.reduce((s, q) => s + Math.max(0, q.val), 0);
    const tsum = hasGhost ? L.trueSegs.reduce((s, q) => s + Math.max(0, q.val), 0) : 0;
    const denom = Math.max(L.cap, sum, tsum, 1);
    const k = bw / denom;

    // Recessed track
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.stroke();

    // Active segments
    let curX = bx;
    for (const q of L.segs) {
      const sw = Math.max(0, q.val) * k * grow;
      if (sw < 1) continue;
      ctx.save();
      rr(ctx, curX, by + 2, sw, bh, 7);
      ctx.fillStyle = darken(q.col, 0.35);
      ctx.fill();
      rr(ctx, curX, by, sw, bh - 2, 7);
      ctx.fillStyle = q.col;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = darken(q.col, 0.35);
      ctx.stroke();
      ctx.restore();
      curX += sw;
    }

    // Overflow past cap hatched in --sim-bad
    if (L.capMark && sum * grow > L.cap + 1e-9) {
      const xo = bx + L.cap * k;
      const xe = bx + sum * grow * k;
      if (xe - xo > 2) {
        ctx.save();
        rr(ctx, xo, by, xe - xo, bh - 2, 6);
        ctx.clip();
        ctx.fillStyle = alpha(c.bad, 0.38);
        ctx.fillRect(xo, by, xe - xo, bh);
        hatch(ctx, darken(c.bad, 0.25), xo, by, xe - xo, bh, 8);
        ctx.restore();
      }
    }

    // Dashed ghost track underneath
    if (hasGhost && ghostA > 0.02) {
      ctx.save();
      ctx.globalAlpha *= ghostA;
      let tx0 = bx;
      const gy = by + bh + 4, ghH = 10;
      for (const q of L.trueSegs) {
        const sw = Math.max(0, q.val) * k;
        if (sw >= 2) dashRect(ctx, L.ghostMuted ? c.labelMuted : c.label, tx0, gy, sw, ghH);
        tx0 += sw;
      }
      ctx.restore();
    }

    // Goalpost pin at cap
    if (L.capMark) {
      const xm = Math.min(bx + bw, Math.max(bx, bx + L.cap * k));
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
      if (sum * grow > L.cap + 1e-9 && grow > 0.7) {
        drawBadge(ctx, c, 'cross', xm, by + bh / 2, 10, c.bad);
      }
    }
  }
}

function dot(ctx, c, x, y, r, col) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.bgSurface;
  ctx.stroke();
  ctx.restore();
}

function drawDropArrow(ctx, c, x1, y1, x2, y2, col) {
  if (Math.abs(y2 - y1) < 8) return;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 6);
  ctx.lineTo(x2, y2 - 6);
  ctx.stroke();
  // Arrowhead pointing down
  const dir = y2 > y1 ? 1 : -1;
  const tipY = y2 - 4 * dir;
  ctx.beginPath();
  ctx.moveTo(x2, tipY);
  ctx.lineTo(x2 - 5, tipY - 8 * dir);
  ctx.lineTo(x2 + 5, tipY - 8 * dir);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBar(ctx, c, x, y, w, h, col, hatched) {
  if (h < 1) return;
  ctx.save();
  rr(ctx, x, y, w, h, 6);
  ctx.fillStyle = col;
  ctx.fill();
  if (hatched) {
    hatch(ctx, darken(col, 0.28), x, y, w, h, 8);
  }
  rr(ctx, x, y, w, h, 6);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  ctx.restore();
}

function barCaption(ctx, c, x, y, text, px, col) {
  ctx.save();
  ctx.font = font(c, 800, px, true);
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawTag(ctx, c, ax, cy, text, px, col, dashed, align, minX, maxX) {
  ctx.save();
  ctx.font = font(c, 800, px, true);
  const tw = ctx.measureText(text).width;
  const padX = 6;
  const w = Math.ceil(tw + padX * 2);
  const h = Math.ceil(px + 6);
  let x = align === 'right' ? ax - w : (align === 'left' ? ax : ax - w / 2);
  if (minX != null && x < minX) x = minX;
  if (maxX != null && x + w > maxX) x = maxX - w;
  const y = cy - h / 2;
  rr(ctx, x, y, w, h, 6);
  ctx.fillStyle = alpha(c.bgSurface, 0.94);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = dashed ? col : alpha(col, 0.55);
  if (dashed) ctx.setLineDash([5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, cy + 0.5);
  ctx.restore();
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
  const seg = (val, col) => ({ val, col });
  const changedAny = !!(gh && (chg.mWater || chg.sHot || chg.sCold));

  // Step 1: hot dissolved solute mHot
  if ((method && mstep === 's1') || (!method && solved === 1)) {
    if (!v.wrong) {
      return {
        cap: t.mHot, capMark: true,
        segs: [seg(t.mHot, changedAny ? c.s5ink : c.s1)],
        trueSegs: null,
        leftText: 'hot solute = (' + fmt(P.sHot) + '/100)' + TIMES + fmt(P.mWater) + UNIT_G,
        leftShort: 'hot = ' + fmt(t.mHot) + UNIT_G,
        rightText: fmt(t.mHot) + UNIT_G + ' dissolved',
      };
    }
    return {
      cap: t.mHot, capMark: true,
      segs: [seg(Math.max(0, cl.mHot), c.bad)],
      trueSegs: [seg(t.mHot, c.s1)],
      leftText: 'claimed hot = ' + fmt(cl.mHot) + UNIT_G,
      leftShort: fmt(cl.mHot) + UNIT_G,
      leftBad: true,
      rightText: 'really ' + fmt(t.mHot) + UNIT_G,
    };
  }

  // Step 2: stays dissolved when cold (mCold) out of hot dissolved (mHot)
  if ((method && mstep === 's2') || (!method && solved === 2)) {
    if (!v.wrong) {
      return {
        cap: t.mHot, capMark: true,
        segs: [seg(t.mCold, changedAny ? c.s5ink : c.s2), seg(t.mCryst, alpha(c.s3, 0.35))],
        trueSegs: null,
        leftText: 'stays dissolved = ' + fmt(t.mCold) + UNIT_G,
        leftShort: 'cold = ' + fmt(t.mCold) + UNIT_G,
        rightText: 'of ' + fmt(t.mHot) + UNIT_G + ' hot',
      };
    }
    return {
      cap: t.mHot, capMark: true,
      segs: [seg(Math.max(0, cl.mCold), c.bad)],
      trueSegs: [seg(t.mCold, c.s2)],
      leftText: 'claimed cold = ' + fmt(cl.mCold) + UNIT_G,
      leftShort: fmt(cl.mCold) + UNIT_G,
      leftBad: true,
      rightText: 'really ' + fmt(t.mCold) + UNIT_G,
    };
  }

  // Step 3 / end / what-if: crystal-yield split bar (stays dissolved + pure crystals = hot dissolved)
  const givenGhost = gh ? [seg(gh.t.mCold, c.labelMuted), seg(gh.t.mCryst, c.labelMuted)] : null;
  if (!v.wrong) {
    const segs = [
      seg(t.mCold, changedAny ? mix(c.s5ink, c.s2, 0.5) : c.s2),
      seg(t.mCryst, changedAny ? c.s5ink : c.s3),
    ];
    return {
      cap: Math.max(t.mHot, t.mCold), capMark: true, segs, trueSegs: givenGhost, ghostMuted: true,
      leftText: t.noCrystals
        ? 'stays dissolved ' + fmt(t.mCold) + UNIT_G + ' (0 g crystals)'
        : 'dissolved ' + fmt(t.mCold) + UNIT_G + ' + crystals ' + fmt(t.mCryst) + UNIT_G,
      leftShort: 'crystals ' + fmt(t.mCryst) + UNIT_G,
      rightText: 'hot = ' + fmt(t.mHot) + UNIT_G,
      rightCmp: changedAny,
    };
  }
  return {
    cap: t.mHot, capMark: true,
    segs: [seg(t.mCold, c.s2), seg(Math.max(0, cl.mCryst), c.bad)],
    trueSegs: [seg(t.mCold, c.s2), seg(t.mCryst, c.s3)],
    leftText: 'claimed crystals = ' + fmt(cl.mCryst) + UNIT_G,
    leftShort: fmt(cl.mCryst) + UNIT_G,
    leftBad: true,
    rightText: t.mCold + cl.mCryst > t.mHot + 1e-9 ? 'exceeds ' + fmt(t.mHot) + UNIT_G + '!' : 'really ' + fmt(t.mCryst) + UNIT_G,
    rightBad: t.mCold + cl.mCryst > t.mHot + 1e-9,
  };
}

function pillsFor(v) {
  const { P, truth: t, claim: cl, draw: dr } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('what if: hot = ' + fmt(t.mHot) + UNIT_G, 'cmp', 9);
    add(t.noCrystals
      ? 'what if: 0' + UNIT_G + ' crystals'
      : 'what if: ' + fmt(t.mCryst) + UNIT_G + ' crystals', 'cmp', 9);
  }

  switch (dr) {
    case 'scaleHotSolubility':
      add('factor = ' + fmt(P.mWater) + DIV + fmt(P.ref), 'muted');
      add(fmt(P.sHot) + TIMES + fmt(P.mWater / P.ref) + ' = ' + fmt(t.mHot) + UNIT_G, 'lawn', 3);
      break;
    case 'useHotPer100Directly':
      add('hot = ' + fmt(cl.mHot) + UNIT_G + ' (per 100 g)', 'bad');
      add('not scaled to ' + fmt(P.mWater) + UNIT_G + ' water', 'bad');
      add('really ' + fmt(t.mHot) + UNIT_G, 'really', 2);
      break;
    case 'addWaterAndHotS':
      add(fmt(P.mWater) + ' + ' + fmt(P.sHot) + ' = ' + fmt(cl.mHot) + UNIT_G, 'bad');
      add('adds water to solubility', 'bad');
      add('really multiply: ' + fmt(t.mHot) + UNIT_G, 'really', 2);
      break;
    case 'scaleColdSolubility':
      add('factor = ' + fmt(P.mWater) + DIV + fmt(P.ref), 'muted');
      add(fmt(P.sCold) + TIMES + fmt(P.mWater / P.ref) + ' = ' + fmt(t.mCold) + UNIT_G, 'lawn', 3);
      break;
    case 'useColdPer100Directly':
      add('cold = ' + fmt(cl.mCold) + UNIT_G + ' (per 100 g)', 'bad');
      add('not scaled to ' + fmt(P.mWater) + UNIT_G + ' water', 'bad');
      add('really ' + fmt(t.mCold) + UNIT_G, 'really', 2);
      break;
    case 'zeroStaysDissolved':
      add('cold dissolved = 0' + UNIT_G, 'bad');
      add('cold liquid still saturated!', 'bad');
      add('really ' + fmt(t.mCold) + UNIT_G + ' stays', 'really', 2);
      break;
    case 'subtractColdFromHot':
      add('hot = ' + fmt(t.mHot) + UNIT_G + ', cold = ' + fmt(t.mCold) + UNIT_G, 's2');
      if (t.noCrystals) {
        add('no drop' + ARROW + '0' + UNIT_G, 'lawn', 3);
      } else {
        add(fmt(t.mHot) + MINUS + fmt(t.mCold) + ' = ' + fmt(t.mCryst) + UNIT_G, 'lawn', 3);
      }
      break;
    case 'unscaledDiff':
      add(fmt(P.sHot) + MINUS + fmt(P.sCold) + ' = ' + fmt(cl.mCryst) + UNIT_G, 'bad');
      add('per 100 g, not ' + fmt(P.mWater) + UNIT_G, 'bad');
      add('really ' + fmt(t.mHot) + MINUS + fmt(t.mCold) + ' = ' + fmt(t.mCryst) + UNIT_G, 'really', 2);
      break;
    case 'addHotAndCold':
      add(fmt(t.mHot) + ' + ' + fmt(t.mCold) + ' = ' + fmt(cl.mCryst) + UNIT_G, 'bad');
      add('more than started with!', 'bad');
      add('really subtract: ' + fmt(t.mCryst) + UNIT_G, 'really', 2);
      break;
    default:
      break;
  }
  return out;
}

function niceMax(v) {
  if (!(v > 0)) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const norm = v / pow;
  const step = norm <= 1 ? 1 : (norm <= 1.2 ? 1.2 : (norm <= 1.5 ? 1.5 : (norm <= 2 ? 2 : (norm <= 2.5 ? 2.5 : (norm <= 3 ? 3 : (norm <= 4 ? 4 : (norm <= 5 ? 5 : (norm <= 6 ? 6 : (norm <= 8 ? 8 : 10)))))))));
  return step * pow;
}

function makeTicks(min, max, approxCount) {
  const span = max - min;
  const raw = span / Math.max(2, approxCount);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = (n <= 1 ? 1 : (n <= 2 ? 2 : (n <= 2.5 ? 2.5 : (n <= 5 ? 5 : 10)))) * pow;
  const out = [];
  const start = Math.ceil(min / step) * step;
  for (let v = start; v <= max + step * 0.01; v += step) {
    out.push(Math.round(v * 1e6) / 1e6);
  }
  if (!out.some((x) => Math.abs(x) < 1e-6) && min <= 0 && max >= 0) out.push(0);
  return out.sort((a, b) => a - b);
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
  const P = { ...CoolingYieldScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(CoolingYieldScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return CoolingYieldScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CoolingYieldScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? CoolingYieldScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !RIGHT_SET.has(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && CoolingYieldScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: CoolingYieldScene.METHODS[cs.method].step };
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
