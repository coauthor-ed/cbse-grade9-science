/**
 * SaltSolutionScene - q-l02-p01, salt solution concentration (% m/m) and saturation headroom.
 * A lab student adds mSol g of salt to mWater g of water where the solubility limit is S g per 100 g water.
 *   s1  total solution mass: addSoluteAndWater (mDissolved + mWater).
 *       Traps: useWaterOnly (mWater) and subtractSolute (mWater - mSol).
 *   s2  mass-by-mass concentration: soluteOverSolution ((mDissolved / solMass) * 100).
 *       Traps: divideBySolvent ((mDissolved / mWater) * 100) and useSoluteAsPercent (mSol).
 *   s3  extra salt before saturation: scaleAndSubSolute (max(0, mMax - mSol)) where mMax = (S / 100) * mWater.
 *       Traps: useSolubilityPer100Directly (S - mSol) and addInsteadOfSub (mMax + mSol).
 * Hero: "beaker and mass gauge" — a graduated glass lab beaker (with dissolved solute dots and undissolved
 * crystal pile when over-saturated) beside a mass-composition & saturation bar gauge, paired with a rimmed
 * working card (right) and a composition/saturation meter strip (bottom).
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
const NB = String.fromCharCode(160);
const UNIT_G = NB + 'g';
const UNIT_PCT = NB + '%';
const UNIT_SOL = NB + 'g/100g';
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'addSoluteAndWater', s2: 'soluteOverSolution', s3: 'scaleAndSubSolute', end: 'scaleAndSubSolute' };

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

export class SaltSolutionScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A graduated glass lab beaker beside a mass-composition and saturation bar gauge on graph paper. The beaker shows dissolved salt suspended in water and an undissolved crystal pile at the bottom whenever the saturation limit is exceeded. The bar gauge compares water, dissolved salt, solution mass, percentage concentration, and saturation capacity. On the right, a working card lists the chosen method step by step. When a method differs from the truth, hatched mismatch regions and dashed ghost outlines marked really show the true value beside it. A meter bar at the bottom tracks solution composition or saturation headroom. A what-if choice redraws the beaker and gauge in the what-if colour with the original given world shown as dashed outlines.';

  static METHODS = {
    useWaterOnly: { step: 's1' },
    subtractSolute: { step: 's1' },
    addSoluteAndWater: { step: 's1' },
    divideBySolvent: { step: 's2' },
    soluteOverSolution: { step: 's2' },
    useSoluteAsPercent: { step: 's2' },
    scaleAndSubSolute: { step: 's3' },
    useSolubilityPer100Directly: { step: 's3' },
    addInsteadOfSub: { step: 's3' },
  };

  static PARAMS = { mSol: 50, mWater: 200, S: 60, ref: 100 };

  static UNITS = {
    mMax: 'g',
    mDissolved: 'g',
    mUndissolved: 'g',
    solMass: 'g',
    conc: '%',
    extra: 'g',
    satConc: '%',
  };

  static LABELS = {
    mMax: 'saturation limit',
    mDissolved: 'dissolved salt',
    mUndissolved: 'undissolved crystals',
    solMass: 'solution mass',
    conc: 'concentration (% m/m)',
    extra: 'extra salt to saturate',
  };

  /**
   * Pure. No method: true solution mass, concentration, and saturation headroom.
   * Over-saturation caps dissolved salt at mMax = (S/100)*mWater; excess settles as undissolved crystals.
   * from: { solMass } supports error-carried-forward (ECF) from part (a) into part (b).
   */
  static outcome(params = {}) {
    const p = { ...SaltSolutionScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('salt solution outcome: param ' + k + ' is not a number');
      return v;
    };
    const mSol = n('mSol'), mWater = n('mWater'), S = n('S'), ref = n('ref');
    if (!(mSol > 0) || !(mWater > 0) || !(S > 0) || !(ref > 0)) {
      throw new Error('salt solution outcome: require mSol > 0, mWater > 0, S > 0, ref > 0');
    }
    if (method && !SaltSolutionScene.METHODS[method]) {
      throw new Error('salt solution outcome: unknown method ' + method);
    }
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) && Number(from[k]) > 0 ? Number(from[k]) : null);

    const tr = {};
    tr.mMax = (S / ref) * mWater;
    tr.oversaturated = mSol > tr.mMax + 1e-9;
    tr.exactSat = Math.abs(mSol - tr.mMax) <= 1e-9;
    tr.unsaturated = !tr.oversaturated && !tr.exactSat;
    tr.mDissolved = tr.oversaturated ? tr.mMax : mSol;
    tr.mUndissolved = tr.oversaturated ? (mSol - tr.mMax) : 0;

    tr.solMass = tr.mDissolved + mWater;
    const fSolMass = fin('solMass');
    const effSolMass = fSolMass != null ? fSolMass : tr.solMass;
    if (fSolMass != null) tr.solMass = fSolMass;

    tr.conc = (tr.mDissolved / effSolMass) * ref;
    tr.satConc = (S / (ref + S)) * ref;
    tr.extra = tr.unsaturated ? (tr.mMax - mSol) : 0;

    const c = { ...tr };
    if (method === 'useWaterOnly') {
      c.solMass = mWater;
    } else if (method === 'subtractSolute') {
      c.solMass = mWater - mSol;
    } else if (method === 'divideBySolvent') {
      c.conc = (tr.mDissolved / mWater) * ref;
    } else if (method === 'useSoluteAsPercent') {
      c.conc = mSol;
    } else if (method === 'useSolubilityPer100Directly') {
      c.extra = S - mSol;
    } else if (method === 'addInsteadOfSub') {
      c.extra = tr.mMax + mSol;
    }

    const out = {};
    for (const key of Object.keys(c)) out[key] = r9(c[key]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._ssView = buildView(null);
    this._ssT = this._ssView.dur;
    this._ssKey = null;
    this._ssSent = true;
    this._ssLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._ssView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._ssT = play ? 0 : v.dur;
    this._ssKey = stateKey(state || {});
    this._ssSent = false;
    if (!play) this._ssSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._ssView && this._ssT < this._ssView.dur; }

  heroPoint() {
    const l = this._ssLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 240, y: 240 };
  }

  update(d) {
    if (!this._ssView || this._ssT >= this._ssView.dur) return;
    this._ssT = Math.min(this._ssView.dur, this._ssT + d);
    if (this._ssT >= this._ssView.dur) this._ssSettle();
  }

  _ssSettle() {
    if (this._ssSent || this._ssKey == null) return;
    this._ssSent = true;
    emitState(this, this._ssKey);
  }

  _ssLayout(v) {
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
    const v = this._ssView;
    const u = v.dur > 0 ? Math.min(1, this._ssT / v.dur) : 1;
    const Ly = this._ssLayout(v);
    this._ssLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._ssBoard(ctx, c, v, Ly, u);
    this._ssColumn(ctx, c, v, Ly, u);
    this._ssStrip(ctx, c, v, Ly, u);
  }

  /** Hero board: legend chips + graduated lab beaker (left) + mass/saturation gauge (right). */
  _ssBoard(ctx, c, v, Ly, u) {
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
      { text: 'salt = ' + fmt(P.mSol) + UNIT_G, col: chg.mSol ? c.s5ink : c.s1 },
      { text: 'water = ' + fmt(P.mWater) + UNIT_G, col: chg.mWater ? c.s5ink : c.s2 },
      { text: 'S = ' + fmt(P.S) + UNIT_SOL, col: chg.S ? c.s5ink : c.s3 },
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

    // Split mat into Lab Beaker (left ~41%) and Mass/Saturation Gauge (right ~59%)
    const bkZoneW = Math.round(matW * (Ly.narrow && Ly.hasCol ? 0.41 : 0.40));
    const bkBox = { x: matX + 6, y: matY + 8, w: bkZoneW - 10, h: matH - 16 };
    const gaugeBox = { x: matX + bkZoneW + 4, y: matY + 8, w: matW - bkZoneW - 10, h: matH - 16 };

    ctx.save();
    ctx.strokeStyle = alpha(c.stroke, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(matX + bkZoneW, matY + 12);
    ctx.lineTo(matX + bkZoneW, matY + matH - 12);
    ctx.stroke();
    ctx.restore();

    this._ssBeaker(ctx, c, v, Ly, bkBox, anim, ghostK);
    const pt = this._ssGauge(ctx, c, v, Ly, gaugeBox, anim, ghostK);
    Ly.heroX = pt.heroX;
    Ly.heroY = pt.heroY;
  }

  /** Left sub-zone: graduated glass lab beaker with swirling solute dots and crystal pile when over-saturated. */
  _ssBeaker(ctx, c, v, Ly, box, anim, ghostK) {
    const { P, truth: t, claim: cl, draw: dr, wrong, ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');
    const isS3 = !isSetup && !isS1 && !isS2;

    const lblPx = Math.max(14, Ly.px - 2);
    const topPad = 32;
    const botPad = 24;
    const bkW = Math.min(Ly.hasCol ? 104 : 156, Math.max(58, box.w - 22));
    const bkX = box.x + Math.round((box.w - bkW) / 2);
    const bkY = box.y + topPad;
    const bkH = Math.max(82, box.h - topPad - botPad);

    // Liquid level scaled cleanly to a beaker reference capacity
    const maxMass = Math.max(360, P.mWater + P.mSol, gh ? gh.P.mWater + gh.P.mSol : 0);
    let liqFrac = clamp01((P.mWater + (isSetup ? 0 : t.mDissolved)) / maxMass);
    liqFrac = Math.max(0.24, Math.min(0.88, liqFrac));

    let activeFrac = liqFrac;
    let badBeaker = false;
    let ghostFrac = null;
    let topTag = fmt(P.mWater) + 'g + ' + fmt(P.mSol) + 'g';
    let topBad = false;
    let botTxt = 'beaker';
    let botBad = false;

    if (isSetup) {
      activeFrac = Math.max(0.24, Math.min(0.82, P.mWater / maxMass));
      topTag = fmt(P.mWater) + 'g + ' + fmt(P.mSol) + 'g';
      botTxt = 'unmixed';
    } else if (isS1) {
      const targetMass = wrong ? cl.solMass : t.solMass;
      activeFrac = Math.max(0.18, Math.min(0.88, (targetMass / maxMass) * anim + (P.mWater / maxMass) * (1 - anim)));
      badBeaker = wrong;
      if (wrong) ghostFrac = Math.max(0.22, Math.min(0.88, t.solMass / maxMass));
      topTag = fmt(targetMass) + UNIT_G;
      topBad = wrong;
      botTxt = wrong ? 'claimed M' : (t.oversaturated ? '+' + fmt(t.mUndissolved) + 'g solid' : 'solution');
      botBad = wrong || t.oversaturated;
    } else if (isS2) {
      badBeaker = wrong;
      const showConc = wrong ? cl.conc : t.conc;
      topTag = fmt(showConc) + UNIT_PCT;
      topBad = wrong;
      botTxt = wrong ? 'claimed %' : (t.oversaturated ? 'saturated!' : 'm/m conc');
      botBad = wrong;
    } else {
      badBeaker = wrong;
      const showExtra = wrong ? cl.extra : t.extra;
      topTag = (!wrong && (t.oversaturated || t.exactSat))
        ? '0 g room'
        : ((showExtra > 0 ? '+' : '') + fmt(showExtra) + UNIT_G);
      topBad = wrong;
      botTxt = t.oversaturated
        ? fmt(t.mUndissolved) + 'g crystals'
        : (t.exactSat ? 'saturated' : (wrong ? 'claimed' : 'unsaturated'));
      botBad = wrong || t.oversaturated;
    }

    const liqCol = (gh && (chg.mSol || chg.mWater || chg.S)) ? c.s5ink : c.s2;
    const saltCol = (gh && (chg.mSol || chg.S)) ? c.s5ink : c.s1;

    // Beaker shadow & glass body
    ctx.save();
    rr(ctx, bkX, bkY + 4, bkW, bkH, 10);
    ctx.fillStyle = alpha(c.stroke, 0.35);
    ctx.fill();
    rr(ctx, bkX, bkY, bkW, bkH, 10);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.restore();

    // Clipped interior: liquid, swirling solute dots, crystal pile
    ctx.save();
    rr(ctx, bkX + 2, bkY + 2, bkW - 4, bkH - 4, 8);
    ctx.clip();

    const liqH = Math.max(16, (bkH - 4) * activeFrac);
    const liqY = bkY + bkH - 2 - liqH;
    const fillC = badBeaker ? c.bad : liqCol;

    // Liquid body
    ctx.fillStyle = alpha(fillC, 0.68);
    ctx.fillRect(bkX + 2, liqY, bkW - 4, liqH);
    // Meniscus highlight
    ctx.fillStyle = lighten(fillC, 0.45);
    ctx.fillRect(bkX + 2, liqY, bkW - 4, 4);

    if (badBeaker) {
      hatch(ctx, darken(c.bad, 0.25), bkX + 2, liqY, bkW - 4, liqH, 9);
    }

    // Dissolved solute particles suspended inside liquid
    if (!isSetup) {
      const satRatio = clamp01(t.mDissolved / Math.max(1, t.mMax));
      const dotCount = Math.max(8, Math.round(8 + satRatio * 22));
      const pileH = t.oversaturated ? Math.min(26, 8 + (t.mUndissolved / Math.max(1, t.mMax)) * 28) : 0;
      const dotZoneH = Math.max(12, liqH - pileH - 10);
      ctx.fillStyle = badBeaker ? alpha(c.bgSurface, 0.72) : lighten(saltCol, 0.45);
      for (let i = 0; i < dotCount; i++) {
        // Deterministic well-spaced positions inside liquid
        const fx = ((i * 37 + 13) % 86 + 7) / 100;
        const fy = ((i * 53 + 19) % 84 + 8) / 100;
        const dx = bkX + 6 + fx * (bkW - 12);
        const dy = liqY + 7 + fy * dotZoneH;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Undissolved crystal pile at the bottom when over-saturated
      if (t.oversaturated && !wrong) {
        const pyBot = bkY + bkH - 2;
        const pH = Math.min(28, 10 + (t.mUndissolved / Math.max(1, t.mMax)) * 26) * anim;
        ctx.fillStyle = lighten(saltCol, 0.3);
        ctx.beginPath();
        ctx.moveTo(bkX + 4, pyBot);
        ctx.lineTo(bkX + bkW * 0.26, pyBot - pH * 0.72);
        ctx.lineTo(bkX + bkW * 0.50, pyBot - pH);
        ctx.lineTo(bkX + bkW * 0.74, pyBot - pH * 0.75);
        ctx.lineTo(bkX + bkW - 4, pyBot);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = darken(saltCol, 0.35);
        ctx.stroke();

        // Faceted crystal squares on top of mound
        ctx.fillStyle = lighten(saltCol, 0.8);
        const cPts = [0.34, 0.48, 0.62];
        for (const cf of cPts) {
          const cxp = bkX + bkW * cf;
          const cyp = pyBot - pH * (cf === 0.48 ? 0.65 : 0.42);
          ctx.fillRect(cxp - 2.5, cyp - 2.5, 5, 5);
        }
      }
    } else {
      // Setup: small salt scoop sitting at the rim ready to pour
      const sx0 = bkX + bkW * 0.5;
      ctx.fillStyle = lighten(saltCol, 0.35);
      ctx.beginPath();
      ctx.arc(sx0, bkY + 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = darken(saltCol, 0.35);
      ctx.stroke();
    }

    // Specular glass highlight on left wall
    ctx.fillStyle = alpha(c.bgSurface, 0.32);
    ctx.fillRect(bkX + 7, bkY + 8, 6, bkH - 16);
    ctx.restore();

    // Beaker pouring rim lip & outer border
    ctx.save();
    rr(ctx, bkX, bkY, bkW, bkH, 10);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = badBeaker ? c.bad : c.stroke;
    ctx.stroke();
    // Top rim flange
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bkX - 4, bkY + 2);
    ctx.lineTo(bkX + bkW + 4, bkY + 2);
    ctx.stroke();
    ctx.restore();

    // Graduation ticks on left wall
    ctx.save();
    ctx.strokeStyle = alpha(c.label, 0.55);
    ctx.lineWidth = 2;
    for (const frac of [0.25, 0.5, 0.75]) {
      const ty = bkY + bkH * (1 - frac);
      ctx.beginPath();
      ctx.moveTo(bkX + 2, ty);
      ctx.lineTo(bkX + (frac === 0.5 ? 13 : 9), ty);
      ctx.stroke();
    }
    ctx.restore();

    // Ghost true liquid line on s1 traps
    if (ghostFrac != null && ghostK > 0.05) {
      const gy = bkY + bkH - 2 - (bkH - 4) * ghostFrac;
      ctx.save();
      ctx.globalAlpha *= ghostK;
      ctx.strokeStyle = c.label;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(bkX - 5, gy);
      ctx.lineTo(bkX + bkW + 5, gy);
      ctx.stroke();
      ctx.restore();
    }

    // Top and bottom captions
    ctx.save();
    ctx.font = font(c, 800, lblPx, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = topBad ? c.bad : c.label;
    ctx.fillText(topTag, bkX + bkW / 2, box.y + 10);

    ctx.font = font(c, 700, lblPx);
    ctx.fillStyle = botBad ? c.bad : c.labelMuted;
    ctx.fillText(botTxt, bkX + bkW / 2, bkY + bkH + 14);
    ctx.restore();
  }

  /** Right sub-zone: mass-composition, % concentration, or saturation capacity bar gauge. */
  _ssGauge(ctx, c, v, Ly, box, anim, ghostK) {
    const { P, truth: t, claim: cl, draw: dr, wrong, ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');
    const isS3 = !isSetup && !isS1 && !isS2;

    const tickPx = 14;
    const whatIfCol = c.s5ink;

    // Determine Y-axis domain & unit by active step
    let yMaxRaw = 100;
    let yUnit = 'g';
    let chartTitle = 'Mass (g)';
    if (isSetup) {
      yMaxRaw = Math.max(P.mWater, P.mSol) * 1.15;
      chartTitle = 'Givens (g)';
    } else if (isS1) {
      yMaxRaw = Math.max(t.solMass, wrong ? cl.solMass : 0, gh ? gh.t.solMass : 0) * 1.15;
      chartTitle = 'Solution mass (g)';
    } else if (isS2) {
      yMaxRaw = Math.max(50, t.conc * 1.35, wrong ? cl.conc * 1.18 : 0, gh ? gh.t.conc * 1.35 : 0);
      yMaxRaw = Math.min(100, Math.max(yMaxRaw, 40));
      yUnit = '%';
      chartTitle = 'Conc (% m/m)';
    } else {
      yMaxRaw = Math.max(t.mMax, P.mSol, wrong ? Math.max(cl.extra, P.mSol + Math.max(0, cl.extra)) : 0, gh ? Math.max(gh.t.mMax, gh.P.mSol) : 0) * 1.15;
      chartTitle = 'Salt capacity (g)';
    }
    const yMax = niceMax(yMaxRaw);
    const yTicks = makeTicks(0, yMax, 4);

    // Measure tick widths for zero left clipping on 390px mobile
    ctx.save();
    ctx.font = font(c, 700, tickPx);
    let maxTickW = 24;
    for (const yv of yTicks) maxTickW = Math.max(maxTickW, ctx.measureText(fmtTick(yv)).width);
    ctx.restore();

    const cx0 = box.x + Math.ceil(maxTickW) + 12;
    const cx1 = box.x + box.w - 10;
    const cy0 = box.y + 24;
    const cy1 = box.y + box.h - 26;
    const pw = Math.max(56, cx1 - cx0);
    const ph = Math.max(60, cy1 - cy0);
    const sy = (yv) => cy1 - (Math.max(0, yv) / yMax) * ph;

    // Gridlines & Y ticks
    ctx.save();
    ctx.font = font(c, 700, tickPx);
    ctx.textBaseline = 'middle';
    for (const yv of yTicks) {
      const py = sy(yv);
      ctx.strokeStyle = alpha(c.stroke, Math.abs(yv) < 1e-6 ? 0.7 : 0.2);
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
    ctx.fillText(chartTitle, cx0 + 2, box.y + 9);
    ctx.restore();

    let heroX = cx0 + pw / 2;
    let heroY = cy0 + ph / 2;

    if (isSetup) {
      // Setup: two separate given bars (water, salt) — no computed totals!
      const barW = Math.min(Ly.hasCol ? 44 : 84, Math.floor(pw * 0.34));
      const x1 = cx0 + Math.round(pw * 0.28) - barW / 2;
      const x2 = cx0 + Math.round(pw * 0.72) - barW / 2;
      drawBar(ctx, c, x1, sy(P.mWater), barW, cy1 - sy(P.mWater), c.s2, false);
      drawBar(ctx, c, x2, sy(P.mSol), barW, cy1 - sy(P.mSol), c.s1, false);
      barCaption(ctx, c, x1 + barW / 2, cy1 + 14, 'water', tickPx, c.labelMuted);
      barCaption(ctx, c, x2 + barW / 2, cy1 + 14, 'salt', tickPx, c.labelMuted);
      barCaption(ctx, c, x1 + barW / 2, sy(P.mWater) - 10, fmt(P.mWater), tickPx, c.label);
      barCaption(ctx, c, x2 + barW / 2, sy(P.mSol) - 10, fmt(P.mSol), tickPx, c.label);
      heroX = x1 + barW / 2;
      heroY = sy(P.mWater);
    } else if (isS1) {
      // s1: stacked water + dissolved salt vs claimed solution mass
      const barW = Math.min(54, Math.floor(pw * 0.38));
      const bx = cx0 + Math.round(pw / 2) - barW / 2;
      if (!wrong) {
        const wH = (cy1 - sy(P.mWater)) * anim;
        const sH = (cy1 - sy(t.mDissolved)) * anim;
        drawBar(ctx, c, bx, cy1 - wH, barW, wH, chg.mWater ? whatIfCol : c.s2, false);
        drawBar(ctx, c, bx, cy1 - wH - sH, barW, sH, chg.mSol ? whatIfCol : c.s1, false);
        barCaption(ctx, c, bx + barW / 2, cy1 - wH - sH - 10, fmt(t.solMass) + 'g', tickPx, c.label);
        barCaption(ctx, c, bx + barW / 2, cy1 + 14, 'solution', tickPx, c.labelMuted);
        heroX = bx + barW / 2;
        heroY = cy1 - wH - sH;
      } else {
        const cH = (cy1 - sy(cl.solMass)) * anim;
        drawBar(ctx, c, bx, cy1 - cH, barW, cH, c.bad, true);
        barCaption(ctx, c, bx + barW / 2, cy1 - cH - 10, fmt(cl.solMass) + 'g', tickPx, c.bad);
        barCaption(ctx, c, bx + barW / 2, cy1 + 14, 'claimed', tickPx, c.bad);
        if (ghostK > 0.05) {
          const tTop = sy(t.solMass);
          ctx.save();
          ctx.globalAlpha *= ghostK;
          dashRect(ctx, c.label, bx - 4, tTop, barW + 8, cy1 - tTop);
          drawGhostTag(ctx, c, 'really ' + fmt(t.solMass) + 'g', bx + barW / 2, Math.max(cy0 + 10, tTop - 13), tickPx, cx0 + 2, cx1 - 2);
          ctx.restore();
        }
        heroX = bx + barW / 2;
        heroY = cy1 - cH;
      }
    } else if (isS2) {
      // s2: concentration % bar (with ghost reference on traps or what-if)
      const barW = Math.min(54, Math.floor(pw * 0.38));
      const bx = cx0 + Math.round(pw / 2) - barW / 2;
      const val = wrong ? cl.conc : t.conc;
      const bH = (cy1 - sy(val)) * anim;
      const col = wrong ? c.bad : ((gh && (chg.mSol || chg.mWater || chg.S)) ? whatIfCol : c.s1);
      drawBar(ctx, c, bx, cy1 - bH, barW, bH, col, wrong);
      barCaption(ctx, c, bx + barW / 2, cy1 - bH - 10, fmt(val) + '%', tickPx, wrong ? c.bad : c.label);
      barCaption(ctx, c, bx + barW / 2, cy1 + 14, wrong ? 'claimed' : '% m/m', tickPx, wrong ? c.bad : c.labelMuted);
      if (wrong && ghostK > 0.05) {
        const tTop = sy(t.conc);
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, bx - 4, tTop, barW + 8, cy1 - tTop);
        const tagY = Math.min(cy1 - 14, Math.max(cy0 + 14, tTop + (tTop - (cy1 - bH) < 24 ? 16 : -14)));
        drawGhostTag(ctx, c, 'really ' + fmt(t.conc) + '%', bx + barW / 2, tagY, tickPx, cx0 + 2, cx1 - 2);
        ctx.restore();
      } else if (gh) {
        const gTop = sy(gh.t.conc);
        ctx.save();
        dashRect(ctx, c.labelMuted, bx - 4, gTop, barW + 8, cy1 - gTop);
        ctx.restore();
      }
      heroX = bx + barW / 2;
      heroY = cy1 - bH;
    } else {
      // s3 / end / what-if: salt added vs saturation limit mMax
      const barW = Math.min(54, Math.floor(pw * 0.38));
      const bx = cx0 + Math.round(pw / 2) - barW / 2;

      // Dashed saturation ceiling line at mMax
      const pyMax = sy(t.mMax);
      ctx.save();
      ctx.strokeStyle = chg.S || chg.mWater ? whatIfCol : c.s3;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(cx0, pyMax);
      ctx.lineTo(cx1, pyMax);
      ctx.stroke();
      ctx.font = font(c, 700, tickPx);
      ctx.fillStyle = chg.S || chg.mWater ? whatIfCol : c.s3;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('max ' + fmt(t.mMax) + 'g', cx1 - 2, pyMax - 3);
      ctx.restore();

      // Ghost original ceiling in What-If
      if (gh && Math.abs(gh.t.mMax - t.mMax) > 1e-6) {
        const pyGh = sy(gh.t.mMax);
        ctx.save();
        ctx.strokeStyle = c.labelMuted;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cx0, pyGh);
        ctx.lineTo(cx1, pyGh);
        ctx.stroke();
        ctx.restore();
      }

      if (!wrong) {
        const disH = (cy1 - sy(t.mDissolved)) * anim;
        const disCol = (gh && (chg.mSol || chg.mWater || chg.S)) ? whatIfCol : c.s1;
        drawBar(ctx, c, bx, cy1 - disH, barW, disH, disCol, false);

        if (t.unsaturated && t.extra > 0) {
          const exH = (cy1 - sy(t.extra)) * anim;
          drawBar(ctx, c, bx, cy1 - disH - exH, barW, exH, c.s3, false);
          barCaption(ctx, c, bx + barW / 2, cy1 - disH - exH / 2, '+' + fmt(t.extra) + 'g', tickPx, inkOn(c, c.s3));
        } else if (t.oversaturated && t.mUndissolved > 0) {
          const unH = (cy1 - sy(t.mUndissolved)) * anim;
          drawBar(ctx, c, bx, cy1 - disH - unH, barW, unH, c.bad, true);
          barCaption(ctx, c, bx + barW / 2, cy1 - disH - unH - 10, '+' + fmt(t.mUndissolved) + 'g solid', tickPx, c.bad);
        }
        barCaption(ctx, c, bx + barW / 2, cy1 + 14, t.oversaturated ? 'over max' : 'salt', tickPx, t.oversaturated ? c.bad : c.labelMuted);
        heroX = bx + barW / 2;
        heroY = pyMax;
      } else {
        // Trap in s3
        const disH = (cy1 - sy(t.mDissolved)) * anim;
        drawBar(ctx, c, bx, cy1 - disH, barW, disH, c.s1, false);
        const claimedTop = Math.max(0, t.mDissolved + Math.max(0, cl.extra));
        const clH = Math.max(6, (cy1 - sy(Math.max(0, cl.extra))) * anim);
        drawBar(ctx, c, bx, cy1 - disH - clH, barW, clH, c.bad, true);
        barCaption(ctx, c, bx + barW / 2, cy1 - disH - clH - 10, '+' + fmt(cl.extra) + 'g', tickPx, c.bad);
        barCaption(ctx, c, bx + barW / 2, cy1 + 14, 'claimed', tickPx, c.bad);
        if (ghostK > 0.05) {
          ctx.save();
          ctx.globalAlpha *= ghostK;
          dashRect(ctx, c.label, bx - 4, pyMax, barW + 8, Math.max(6, cy1 - disH - pyMax));
          ctx.restore();
        }
        heroX = bx + barW / 2;
        heroY = sy(claimedTop);
      }
    }

    return { heroX, heroY };
  }

  /** Working card (right): rimmed lab notebook sheet with numbered 3D badges. */
  _ssColumn(ctx, c, v, Ly, u) {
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
    const textW = x + cw - 16 - textX;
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

  /** Bottom strip: setup shows 3 given tiles; active steps show a rimmed composition/saturation meter bar. */
  _ssStrip(ctx, c, v, Ly, u) {
    const S = Ly.strip;
    const size = Ly.px;
    const { P } = v;

    if (!v.method && v.solved === 0) {
      const gap = 10;
      const tileW = Math.floor((S.w - gap * 2) / 3);
      const tileH = S.h - 6;
      const cards = [
        { title: 'Salt added', val: fmt(P.mSol) + UNIT_G, col: c.s1 },
        { title: 'Water mass', val: fmt(P.mWater) + UNIT_G, col: c.s2 },
        { title: 'Solubility', val: fmt(P.S) + UNIT_SOL, col: c.s3 },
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

function drawGhostTag(ctx, c, text, cx, cy, px, minX, maxX) {
  ctx.save();
  ctx.font = font(c, 800, Math.max(13, px - 1), true);
  const tw = ctx.measureText(text).width;
  const padX = 7, padY = 4;
  const w = tw + padX * 2;
  const h = Math.max(13, px - 1) + padY * 2;
  const rx = Math.max(minX, Math.min(maxX - w, cx - w / 2));
  const ry = cy - h / 2;
  rr(ctx, rx, ry, w, h, h / 2);
  ctx.fillStyle = c.bgSurface;
  ctx.fill();
  ctx.setLineDash([5, 3]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.label;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = c.label;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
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

  // Step 1: solution mass = dissolved salt + water
  if ((method && mstep === 's1') || (!method && solved === 1)) {
    const trueSegs = [seg(P.mWater, c.s2), seg(t.mDissolved, c.s1)];
    if (!v.wrong) {
      return {
        cap: t.solMass, capMark: true, segs: trueSegs, trueSegs: null,
        leftText: 'water ' + fmt(P.mWater) + UNIT_G + ' + salt ' + fmt(t.mDissolved) + UNIT_G,
        leftShort: 'M = ' + fmt(t.solMass) + UNIT_G,
        rightText: 'solution = ' + fmt(t.solMass) + UNIT_G,
      };
    }
    return {
      cap: t.solMass, capMark: true,
      segs: [seg(Math.max(0, cl.solMass), c.bad)],
      trueSegs,
      leftText: 'claimed M = ' + fmt(cl.solMass) + UNIT_G,
      leftShort: fmt(cl.solMass) + UNIT_G,
      leftBad: true,
      rightText: 'really ' + fmt(t.solMass) + UNIT_G,
    };
  }

  // Step 2: concentration % out of 100%
  if ((method && mstep === 's2') || (!method && solved === 2)) {
    const trueSegs = [seg(t.conc, c.s1), seg(Math.max(0, 100 - t.conc), c.s2)];
    if (!v.wrong) {
      return {
        cap: 100, capMark: false, segs: trueSegs, trueSegs: null,
        leftText: 'salt ' + fmt(t.conc) + UNIT_PCT + ' + water ' + fmt(100 - t.conc) + UNIT_PCT,
        leftShort: 'c = ' + fmt(t.conc) + UNIT_PCT,
        rightText: 'conc = ' + fmt(t.conc) + UNIT_PCT,
      };
    }
    return {
      cap: 100, capMark: true,
      segs: [seg(cl.conc, c.bad)],
      trueSegs: [seg(t.conc, c.s1)],
      leftText: 'claimed c = ' + fmt(cl.conc) + UNIT_PCT,
      leftShort: fmt(cl.conc) + UNIT_PCT,
      leftBad: true,
      rightText: 'really ' + fmt(t.conc) + UNIT_PCT,
    };
  }

  // Step 3 / end / what-if: dissolved salt + headroom vs saturation limit mMax
  const changedAny = !!(gh && (chg.mSol || chg.mWater || chg.S));
  const givenGhost = gh ? [seg(gh.t.mDissolved, c.labelMuted), seg(gh.t.extra, c.labelMuted)] : null;
  if (!v.wrong) {
    const segs = t.oversaturated
      ? [seg(t.mDissolved, changedAny ? c.s5ink : c.s1), seg(t.mUndissolved, c.bad)]
      : [seg(t.mDissolved, changedAny ? c.s5ink : c.s1), seg(t.extra, c.s3)];
    return {
      cap: t.mMax, capMark: true, segs, trueSegs: givenGhost, ghostMuted: true,
      leftText: t.oversaturated
        ? 'saturated at ' + fmt(t.mMax) + UNIT_G + ' (+' + fmt(t.mUndissolved) + UNIT_G + ' crystals)'
        : 'salt ' + fmt(t.mDissolved) + UNIT_G + ' + room ' + fmt(t.extra) + UNIT_G,
      leftShort: t.oversaturated ? 'crystals ' + fmt(t.mUndissolved) + UNIT_G : 'room ' + fmt(t.extra) + UNIT_G,
      leftBad: t.oversaturated,
      rightText: 'limit = ' + fmt(t.mMax) + UNIT_G,
      rightCmp: changedAny,
    };
  }
  const claimedTotal = Math.max(0, t.mDissolved + Math.max(0, cl.extra));
  return {
    cap: t.mMax, capMark: true,
    segs: [seg(t.mDissolved, c.s1), seg(Math.max(0, cl.extra), c.bad)],
    trueSegs: [seg(t.mDissolved, c.s1), seg(t.extra, c.s3)],
    leftText: 'claimed extra = ' + fmt(cl.extra) + UNIT_G,
    leftShort: fmt(cl.extra) + UNIT_G,
    leftBad: true,
    rightText: claimedTotal > t.mMax + 1e-9 ? 'exceeds ' + fmt(t.mMax) + UNIT_G + '!' : 'really ' + fmt(t.extra) + UNIT_G,
    rightBad: claimedTotal > t.mMax + 1e-9,
  };
}

function pillsFor(v) {
  const { P, truth: t, claim: cl, draw: dr } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('what if: c = ' + fmt(t.conc) + UNIT_PCT, 'cmp', 9);
    add(t.oversaturated
      ? 'what if: ' + fmt(t.mUndissolved) + UNIT_G + ' solid'
      : 'what if: extra = ' + fmt(t.extra) + UNIT_G, 'cmp', 9);
  }

  switch (dr) {
    case 'addSoluteAndWater':
      if (t.oversaturated) {
        add('max salt = ' + fmt(t.mMax) + UNIT_G, 'muted');
        add('crystals = ' + fmt(t.mUndissolved) + UNIT_G, 's1');
        add('M = ' + fmt(t.mDissolved) + ' + ' + fmt(P.mWater) + ' = ' + fmt(t.solMass) + UNIT_G, 'lawn', 3);
      } else {
        add('solute + solvent', 'muted');
        add(fmt(t.mDissolved) + ' + ' + fmt(P.mWater) + ' = ' + fmt(t.solMass) + UNIT_G, 'lawn', 3);
      }
      break;
    case 'useWaterOnly':
      add('M = water = ' + fmt(cl.solMass) + UNIT_G, 'bad');
      add('ignores ' + fmt(t.mDissolved) + UNIT_G + ' of salt', 'bad');
      add('really ' + fmt(t.mDissolved) + ' + ' + fmt(P.mWater) + ' = ' + fmt(t.solMass) + UNIT_G, 'really', 2);
      break;
    case 'subtractSolute':
      add(fmt(P.mWater) + MINUS + fmt(P.mSol) + ' = ' + fmt(cl.solMass) + UNIT_G, 'bad');
      add('lighter than water alone!', 'bad');
      add('really: ' + fmt(t.solMass) + UNIT_G, 'really', 2);
      break;
    case 'soluteOverSolution':
      add('M = ' + fmt(t.solMass) + UNIT_G, 's2');
      add('(' + fmt(t.mDissolved) + DIV + fmt(t.solMass) + ')' + TIMES + '100', 'muted');
      add('c = ' + fmt(t.conc) + UNIT_PCT, 'lawn', 3);
      break;
    case 'divideBySolvent':
      add('(' + fmt(t.mDissolved) + DIV + fmt(P.mWater) + ')' + TIMES + '100 = ' + fmt(cl.conc) + '%', 'bad');
      add('used water, not solution', 'bad');
      add('really ' + fmt(t.mDissolved) + DIV + fmt(t.solMass) + ' = ' + fmt(t.conc) + '%', 'really', 2);
      break;
    case 'useSoluteAsPercent':
      add(fmt(P.mSol) + UNIT_G + ' read as ' + fmt(cl.conc) + '%', 'bad');
      add('solution is ' + fmt(t.solMass) + UNIT_G + ', not 100 g', 'bad');
      add('really ' + fmt(t.conc) + UNIT_PCT, 'really', 2);
      break;
    case 'scaleAndSubSolute':
      add('max = (' + fmt(P.S) + '/100)' + TIMES + fmt(P.mWater) + ' = ' + fmt(t.mMax) + UNIT_G, 's2');
      if (t.oversaturated) {
        add('past max by ' + fmt(t.mUndissolved) + UNIT_G, 'bad');
        add('extra = 0' + UNIT_G + ' (saturated)', 'lawn', 3);
      } else {
        add(fmt(t.mMax) + MINUS + fmt(P.mSol) + ' = ' + fmt(t.extra) + UNIT_G, 'lawn', 3);
      }
      break;
    case 'useSolubilityPer100Directly':
      add(fmt(P.S) + MINUS + fmt(P.mSol) + ' = ' + fmt(cl.extra) + UNIT_G, 'bad');
      add(fmt(P.S) + UNIT_G + ' is per 100 g, not ' + fmt(P.mWater) + ' g', 'bad');
      add('really ' + fmt(t.mMax) + MINUS + fmt(P.mSol) + ' = ' + fmt(t.extra) + UNIT_G, 'really', 2);
      break;
    case 'addInsteadOfSub':
      add('max = ' + fmt(t.mMax) + UNIT_G, 's2');
      add(fmt(t.mMax) + ' + ' + fmt(P.mSol) + ' = ' + fmt(cl.extra) + UNIT_G, 'bad');
      add('really: ' + fmt(t.extra) + UNIT_G, 'really', 2);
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
  const P = { ...SaltSolutionScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(SaltSolutionScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return SaltSolutionScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && SaltSolutionScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? SaltSolutionScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !['addSoluteAndWater', 'soluteOverSolution', 'scaleAndSubSolute'].includes(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && SaltSolutionScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: SaltSolutionScene.METHODS[cs.method].step };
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
