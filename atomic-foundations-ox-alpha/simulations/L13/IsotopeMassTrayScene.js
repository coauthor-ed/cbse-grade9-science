/**
 * IsotopeMassTrayScene - q-l13-p01, mass-spectrometer 100-atom isotope sample tray
 * and weighted atomic mass balance beam (Isotopes & Weighted Average Atomic Mass):
 *   Given lighter isotope mass A1 (u), heavier isotope mass A2 (u), and lighter percentage
 *   abundance p1 (%) in a 100-atom sample (so heavier share p2 = 100 - p1).
 *   s1  heavier-isotope mass in 100 atoms (mHeavy): complementTimesMass ((100 - p1) * A2).
 *       Traps: useLighterShare (p1 * A2) and assumeHalfShare (50 * A2).
 *   s2  total mass of all 100 atoms (totalMass): addBothIsotopeMasses (p1 * A1 + mHeavy).
 *       Traps: swapAbundances (p2 * A1 + p1 * A2) and addSingleLighter (A1 + mHeavy).
 *   s3  weighted average atomic mass (avgMass): divideByHundred (totalMass / 100).
 *       Traps: simpleMean ((A1 + A2) / 2) and divideByTwoIsotopes (totalMass / 2).
 * Hero: "100-atom mass-spectrometer sample tray and weighted atomic mass balance beam".
 * Colour map: --sim-series-1 lighter isotope A1 & share p1; --sim-series-2 heavier isotope
 * A2 & share p2; --sim-series-3 100-atom combined mass & weighted average; --sim-bad hatched
 * error regions; --sim-series-5-ink what-if changed world. Dashed outlines mark true / orig.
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
  s1: 'complementTimesMass',
  s2: 'addBothIsotopeMasses',
  s3: 'divideByHundred',
  end: 'divideByHundred',
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => {
  if (x == null) return '?';
  const r = Math.round(Number(x) * 1e4) / 1e4;
  return String(Object.is(r, -0) ? 0 : r);
};
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

export class IsotopeMassTrayScene extends SimScene {
  static SETTING = 'lab';
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A laboratory mass-spectrometer workspace showing a sample tray of isotope atoms and a weighted balance beam. In setup, only the starting isotope mass labels, the lighter abundance share on the tray, and an unmarked balance beam are shown. Active steps animate counting the remaining heavier atoms on the tray to find their combined mass, adding both isotope masses into the sample total, and sliding the balance fulcrum toward the more abundant isotope to read the weighted average atomic mass. On the right, a working card lists the chosen method with numbered badges. When a method differs from the truth, hatched error regions and dashed outlines show the true value beside it. A bottom comparison strip checks the active result against the reference range. A what-if choice redraws the active world in purple with the original world shown as dashed outlines.';

  static METHODS = {
    useLighterShare: { step: 's1' },
    complementTimesMass: { step: 's1' },
    assumeHalfShare: { step: 's1' },
    swapAbundances: { step: 's2' },
    addSingleLighter: { step: 's2' },
    addBothIsotopeMasses: { step: 's2' },
    divideByHundred: { step: 's3' },
    simpleMean: { step: 's3' },
    divideByTwoIsotopes: { step: 's3' },
  };

  static PARAMS = { A1: 10, A2: 11, p1: 20 };

  static UNITS = {
    p2: '%',
    mLight: 'u',
    mHeavy: 'u',
    totalMass: 'u',
    avgMass: 'u',
    midpoint: 'u',
  };

  static LABELS = {
    p2: 'heavier isotope abundance p_2',
    mLight: 'lighter isotope mass in sample',
    mHeavy: 'heavier isotope mass in sample',
    totalMass: 'total mass of 100 atoms',
    avgMass: 'weighted average atomic mass',
    midpoint: 'unweighted midpoint mass',
  };

  /**
   * Pure. No method: true p2, mLight, mHeavy, totalMass, avgMass.
   * method: what that method claims.
   * from: { mHeavy, totalMass } supports error-carried-forward (ECF) across parts (a) -> (b) -> (c).
   */
  static outcome(params = {}) {
    const pObj = { ...IsotopeMassTrayScene.PARAMS, ...(params || {}) };
    const method = typeof pObj.method === 'string' ? pObj.method : null;
    const from = isObj(pObj.from) ? pObj.from : {};
    const num = (k) => {
      const v = Number(pObj[k]);
      if (!Number.isFinite(v)) throw new Error('isotope-mass-tray outcome: param ' + k + ' is not a number');
      return v;
    };
    const A1 = num('A1'), A2 = num('A2'), p1 = num('p1');
    if (!(A1 > 0) || !(A2 > A1) || !(p1 > 0 && p1 < 100)) {
      throw new Error('isotope-mass-tray outcome: invalid mass or abundance bounds');
    }
    if (method && !IsotopeMassTrayScene.METHODS[method]) {
      throw new Error('isotope-mass-tray outcome: unknown method ' + method);
    }
    const fin = (k) => (
      from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k]))
        ? Number(from[k])
        : null
    );

    const tr = {};
    tr.sample = 100;
    tr.half = 50;
    tr.two = 2;
    tr.p2 = 100 - p1;
    tr.mLight = p1 * A1;
    tr.midpoint = (A1 + A2) / 2;

    const trueMHeavy = tr.p2 * A2;
    const fMHeavy = fin('mHeavy');
    tr.mHeavy = fMHeavy != null ? fMHeavy : trueMHeavy;

    const trueTotalMass = tr.mLight + tr.mHeavy;
    const fTotalMass = fin('totalMass');
    tr.totalMass = fTotalMass != null ? fTotalMass : trueTotalMass;

    tr.avgMass = tr.totalMass / 100;

    const c = { ...tr };
    if (method === 'useLighterShare') {
      c.mHeavy = p1 * A2;
    } else if (method === 'assumeHalfShare') {
      c.mHeavy = 50 * A2;
    } else if (method === 'swapAbundances') {
      c.totalMass = tr.p2 * A1 + p1 * A2;
    } else if (method === 'addSingleLighter') {
      c.totalMass = A1 + tr.mHeavy;
    } else if (method === 'simpleMean') {
      c.avgMass = (A1 + A2) / 2;
    } else if (method === 'divideByTwoIsotopes') {
      c.avgMass = tr.totalMass / 2;
    }

    const out = {};
    for (const key of Object.keys(c)) out[key] = r9(c[key]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._imView = buildView(null);
    this._imT = this._imView.dur;
    this._imKey = null;
    this._imSent = true;
    this._imLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._imView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._imT = play ? 0 : v.dur;
    this._imKey = stateKey(state || {});
    this._imSent = false;
    if (!play) this._imSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._imView && this._imT < this._imView.dur; }

  heroPoint() {
    const l = this._imLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 220, y: 210 };
  }

  update(d) {
    if (!this._imView || this._imT >= this._imView.dur) return;
    this._imT = Math.min(this._imView.dur, this._imT + d);
    if (this._imT >= this._imView.dur) this._imSettle();
  }

  _imSettle() {
    if (this._imSent || this._imKey == null) return;
    this._imSent = true;
    emitState(this, this._imKey);
  }

  _imLayout(v) {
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
    const v = this._imView;
    const u = v.dur > 0 ? Math.min(1, this._imT / v.dur) : 1;
    const Ly = this._imLayout(v);
    this._imLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._imBoard(ctx, c, v, Ly, u);
    this._imColumn(ctx, c, v, Ly, u);
    this._imStrip(ctx, c, v, Ly, u);
  }

  /** Hero board: top legend chips + gridded lab mat with isotope tray & balance. */
  _imBoard(ctx, c, v, Ly, u) {
    const { P, ghost: gh, changed: chg } = v;
    const B = Ly.board;
    const size = Ly.px;
    const playing = v.dur > 0 && u < 1;
    const anim = playing ? easeOut(clamp01((u - 0.10) / 0.55)) : 1;
    const ghostK = v.wrong ? (playing ? outBack(clamp01((u - 0.58) / 0.25)) : 1) : 1;

    sheet(ctx, c, B.x, B.y, B.w, B.h, 16, c.bgSurface);

    const legItems = [
      { text: 'A1=' + fmt(P.A1) + 'u', col: chg.A1 ? c.s5ink : c.s1 },
      { text: 'A2=' + fmt(P.A2) + 'u', col: chg.A2 ? c.s5ink : c.s2 },
      { text: 'p1=' + fmt(P.p1) + '%', col: chg.p1 ? c.s5ink : c.s3 },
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
    const pt = this._imPlot(ctx, c, v, Ly, plotBox, anim, ghostK);
    Ly.heroX = pt.heroX;
    Ly.heroY = pt.heroY;
  }

  /** Step-specific mass-spectrometer tray & weighted balance visual. */
  _imPlot(ctx, c, v, Ly, box, anim, ghostK) {
    const { ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');

    const anyChg = !!(gh && (chg.A1 || chg.A2 || chg.p1));
    const s1Col = (gh && (chg.A1 || chg.p1)) ? c.s5ink : c.s1;
    const s2Col = (gh && (chg.A2 || chg.p1)) ? c.s5ink : c.s2;
    const s3Col = anyChg ? c.s5ink : c.s3;

    if (isSetup) return this._imSetupTray(ctx, c, v, box);
    if (isS1) return this._imHeavierShare(ctx, c, v, box, anim, ghostK, s1Col, s2Col);
    if (isS2) return this._imTotalMass(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
    return this._imBalanceBeam(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
  }

  /** Setup: 100-atom tray showing lighter share + mystery remaining atoms & balance — ZERO leaks. */
  _imSetupTray(ctx, c, v, box) {
    const { P } = v;
    const narrowCard = box.w < 360;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? '100-atom sample tray' : '100-atom mass-spec sample tray',
      box.x + 8, titleY
    );
    ctx.restore();

    const trayW = Math.min(230, Math.max(150, box.w * 0.44));
    const trayH = Math.min(180, box.h - 62);
    const trayX = box.x + 14;
    const trayY = box.y + 36;

    drawAtomTray(ctx, c, trayX, trayY, trayW, trayH, Math.round(P.p1), c.s1, alpha(c.s2, 0.28), {
      setupMystery: true,
    });

    // Right side: isotope legend cards + mystery balance
    const rx = trayX + trayW + 16;
    const rw = box.x + box.w - rx - 10;
    const cardH = 54;

    drawIsoCard(ctx, c, rx, trayY, rw, cardH, 'Lighter (' + fmt(P.A1) + ' u)', fmt(P.p1) + ' atoms', c.s1);
    drawIsoCard(ctx, c, rx, trayY + cardH + 10, rw, cardH, 'Heavier (' + fmt(P.A2) + ' u)', 'rest of 100', c.s2, { dashed: true });

    // Mystery balance icon card
    const by = trayY + (cardH + 10) * 2;
    const bh = Math.max(46, trayY + trayH - by);
    ctx.save();
    rr(ctx, rx, by, rw, bh, 10);
    ctx.fillStyle = alpha(c.s3, 0.14);
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.s3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Avg mass = ? u', rx + rw / 2, by + bh / 2);
    ctx.restore();

    // Tray caption pill
    barTopTag(ctx, c, fmt(P.p1) + ' lighter + rest heavier = 100', trayX + trayW / 2, trayY + trayH + 16, c.s3, box);

    return { heroX: trayX + trayW / 2, heroY: trayY + trayH / 2 };
  }

  /** Step 1: Heavier-isotope count p2 = 100 - p1 on 100-atom tray and heavier mass mHeavy. */
  _imHeavierShare(ctx, c, v, box, anim, ghostK, s1Col, s2Col) {
    const { P, truth: t, claim: cl, draw: dr, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Heavier share (100 atoms)' : 'Heavier isotope atoms in 100-atom sample',
      box.x + 8, titleY
    );
    ctx.restore();

    const trayW = Math.min(170, Math.max(126, box.w * 0.44));
    const trayH = 112;
    const trayX = box.x + 12;
    const trayY = box.y + 32;

    const claimedCount = dr === 'useLighterShare' ? P.p1 : (dr === 'assumeHalfShare' ? 50 : t.p2);
    drawAtomTray(ctx, c, trayX, trayY, trayW, trayH, Math.round(P.p1), alpha(s1Col, 0.35), wrong ? c.bad : s2Col, {
      highlightHeavy: true,
      claimedHeavy: wrong ? Math.round(claimedCount) : null,
      trueHeavy: Math.round(t.p2),
      anim,
      ghostK,
    });

    // Right side multiplier card
    const rx = trayX + trayW + 12;
    const rw = box.x + box.w - rx - 10;
    ctx.save();
    rr(ctx, rx, trayY, rw, trayH, 10);
    ctx.fillStyle = alpha(c.bgSurface, 0.9);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = wrong ? c.bad : alpha(s2Col, 0.8);
    ctx.stroke();

    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Heavier atoms', rx + rw / 2, trayY + 20);

    ctx.font = font(c, 800, 16, true);
    ctx.fillStyle = wrong ? c.bad : c.label;
    ctx.fillText(fmt(claimedCount) + TIMES + fmt(P.A2) + ' u', rx + rw / 2, trayY + 54);

    const resVal = wrong ? cl.mHeavy : t.mHeavy;
    ctx.fillStyle = wrong ? c.bad : s2Col;
    ctx.fillText('= ' + fmt(resVal) + ' u', rx + rw / 2, trayY + 86);
    ctx.restore();

    // Lower bar: Heavier-isotope mass gauge (0 .. 100 * A2)
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = trayY + trayH + 34;
    const barH = 32;
    const maxV = Math.max(100 * P.A2, t.mHeavy, wrong ? cl.mHeavy : 0, gh ? gh.t.mHeavy : 0, 1);
    const wOf = (val) => Math.max(6, (Math.max(0, val) / maxV) * barW);

    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Heavier-isotope mass (of ' + fmt(100 * P.A2) + ' u max)', barX, barY - 4);
    ctx.restore();

    ctx.save();
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.78);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    if (!wrong) {
      drawBar(ctx, c, barX, barY, wOf(t.mHeavy * anim), barH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, wOf(gh.t.mHeavy), barH + 6);
    } else {
      drawBar(ctx, c, barX, barY, wOf(cl.mHeavy * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, barY - 3, wOf(t.mHeavy), barH + 6);
        ctx.restore();
      }
    }

    const pillTxt = !wrong
      ? 'M2 = ' + fmt(t.p2) + TIMES + fmt(P.A2) + ' = ' + fmt(t.mHeavy) + ' u'
      : 'claimed ' + fmt(cl.mHeavy) + ' u (really ' + fmt(t.mHeavy) + ' u)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 22, wrong ? c.bad : s2Col, box);

    return { heroX: trayX + trayW / 2, heroY: trayY + trayH / 2 };
  }

  /** Step 2: Total mass of all 100 atoms (M1 + M2 = totalMass). */
  _imTotalMass(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Total mass (100 atoms)' : 'Combine both isotope masses (100 atoms)',
      box.x + 8, titleY
    );
    ctx.restore();

    // Top row: 3 mass-spec pans (Lighter + Heavier = Total 100)
    const rowY = box.y + 36;
    const panH = 72;
    const slotW = (box.w - 20) / 3;
    const x1 = box.x + 10 + slotW * 0.5;
    const x2 = box.x + 10 + slotW * 1.5;
    const x3 = box.x + 10 + slotW * 2.5;
    const pw = Math.min(92, Math.max(66, slotW * 0.78));

    drawMassPan(ctx, c, x1 - pw / 2, rowY, pw, panH, s1Col, fmt(P.p1) + 'x' + fmt(P.A1), fmt(t.mLight) + 'u');
    drawMassPan(ctx, c, x2 - pw / 2, rowY, pw, panH, s2Col, fmt(t.p2) + 'x' + fmt(P.A2), fmt(t.mHeavy) + 'u');
    drawMassPan(
      ctx, c, x3 - pw / 2, rowY, pw, panH,
      wrong ? c.bad : s3Col,
      '100 atoms',
      fmt(wrong ? cl.totalMass : t.totalMass) + 'u',
      { hatched: wrong }
    );

    ctx.save();
    ctx.font = font(c, 800, 17);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', (x1 + x2) / 2, rowY + panH * 0.52);
    ctx.fillText('=', (x2 + x3) / 2, rowY + panH * 0.52);
    ctx.restore();

    // Lower stacked bar: mLight + mHeavy = totalMass
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = rowY + panH + 40;
    const barH = 34;
    const maxV = Math.max(100 * P.A2, t.totalMass, wrong ? cl.totalMass : 0, gh ? gh.t.totalMass : 0, 1) * 1.05;
    const wOf = (val) => Math.max(5, (Math.max(0, val) / maxV) * barW);

    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Combined mass of 100 atoms', barX, barY - 5);
    ctx.restore();

    ctx.save();
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.75);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    const wL = wOf(t.mLight);
    const wH = wOf(t.mHeavy);
    const wTrue = wOf(t.totalMass);

    if (!wrong) {
      drawBar(ctx, c, barX, barY, wL * anim, barH, s1Col);
      drawBar(ctx, c, barX + wL * anim, barY, wH * anim, barH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, wOf(gh.t.totalMass), barH + 6);
    } else {
      drawBar(ctx, c, barX, barY, wOf(cl.totalMass * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX - 2, barY - 3, wTrue + 4, barH + 6);
        ctx.restore();
      }
    }

    const pillTxt = !wrong
      ? 'Total = ' + fmt(t.mLight) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(t.totalMass) + ' u'
      : 'claimed ' + fmt(cl.totalMass) + ' u (really ' + fmt(t.totalMass) + ' u)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 24, wrong ? c.bad : s3Col, box);

    return { heroX: x3, heroY: rowY + panH / 2 };
  }

  /** Step 3 / end / what-if: Weighted balance beam from A1 to A2 showing avgMass fulcrum. */
  _imBalanceBeam(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, draw: dr, wrong, ghost: gh } = v;
    const narrowCard = box.w < 350;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Balance: average mass' : 'Weighted balance: average atomic mass',
      box.x + 8, titleY
    );
    ctx.restore();

    // Scale spans [minA, maxA] covering active and ghost A1..A2
    const minA = gh ? Math.min(P.A1, gh.P.A1) : P.A1;
    const maxA = gh ? Math.max(P.A2, gh.P.A2) : P.A2;
    const span = Math.max(1e-6, maxA - minA);

    const beamX0 = box.x + 28;
    const beamX1 = box.x + box.w - 28;
    const beamW = beamX1 - beamX0;
    const xOfA = (aVal) => beamX0 + ((aVal - minA) / span) * beamW;

    const xA1 = xOfA(P.A1);
    const xA2 = xOfA(P.A2);
    const xMid = xOfA(t.midpoint);
    const xTrue = xOfA(t.avgMass);
    const beamY = box.y + 108;

    // Stacked mass weights sitting at A1 and A2 proportional to p1 and p2
    const maxStackH = 44;
    const h1 = Math.max(12, (P.p1 / 100) * maxStackH);
    const h2 = Math.max(12, (t.p2 / 100) * maxStackH);
    const blkW = Math.min(46, Math.max(30, beamW * 0.16));

    drawBar(ctx, c, xA1 - blkW / 2, beamY - 6 - h1, blkW, h1, s1Col);
    drawBar(ctx, c, xA2 - blkW / 2, beamY - 6 - h2, blkW, h2, s2Col);

    // Weight share labels above blocks
    barTopTag(ctx, c, fmt(P.p1) + '%', xA1, beamY - 18 - h1, s1Col, box);
    barTopTag(ctx, c, fmt(t.p2) + '%', xA2, beamY - 18 - h2, s2Col, box);

    // Beam bar between xA1 and xA2
    ctx.save();
    rr(ctx, xA1 - 10, beamY - 5, (xA2 - xA1) + 20, 10, 5);
    ctx.fillStyle = mix(c.stroke, c.bgSurface, 0.35);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.8);
    ctx.stroke();

    // Midpoint tick (unweighted mean)
    ctx.strokeStyle = c.labelMuted;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(xMid, beamY - 14);
    ctx.lineTo(xMid, beamY + 18);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Ghost fulcrum (orig world) drawn BEFORE active fulcrum
    if (gh && !wrong) {
      const xGh = xOfA(gh.t.avgMass);
      drawFulcrum(ctx, c, xGh, beamY + 5, 22, c.labelMuted, { dashed: true });
    }

    // Active fulcrum
    const isOffScale = wrong && dr === 'divideByTwoIsotopes';
    if (!wrong) {
      const fx = xMid + (xTrue - xMid) * anim;
      drawFulcrum(ctx, c, fx, beamY + 5, 24, s3Col);
    } else if (!isOffScale) {
      // simpleMean: claimed fulcrum at midpoint in hatched bad + dashed true fulcrum
      const fx = xOfA(cl.avgMass);
      drawFulcrum(ctx, c, fx, beamY + 5, 24, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        drawFulcrum(ctx, c, xTrue, beamY + 5, 24, c.label, { dashed: true });
        ctx.restore();
      }
    } else {
      // divideByTwoIsotopes: off-scale hatched error pill centered cleanly above beam + dashed true fulcrum
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        drawFulcrum(ctx, c, xTrue, beamY + 5, 24, c.label, { dashed: true });
        ctx.restore();
      }
      const errTxt = fmt(cl.avgMass) + ' u >> ' + fmt(P.A2) + ' u!';
      ctx.save();
      ctx.font = font(c, 800, 15, true);
      const errW = Math.min(beamW - blkW - 12, Math.max(128, ctx.measureText(errTxt).width + 18));
      const errX = xMid - errW / 2;
      const errY = beamY - 44;
      ctx.restore();
      drawBar(ctx, c, errX, errY, errW, 24, c.bad, { hatched: true });
      ctx.save();
      ctx.font = font(c, 800, 15, true);
      ctx.fillStyle = inkOn(c, c.bad);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(errTxt, errX + errW / 2, errY + 11);
      ctx.restore();
    }

    // Endpoint mass labels below beam
    ctx.save();
    ctx.font = font(c, 700, 15, true);
    ctx.fillStyle = c.labelMuted;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillText(fmt(P.A1) + ' u', xA1, beamY + 34);
    ctx.fillText(fmt(P.A2) + ' u', xA2, beamY + 34);
    ctx.restore();

    // Lower summary bar: position between A1 and A2
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = box.y + box.h - 62;
    const barH = 26;

    ctx.save();
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.78);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    const trueFrac = clamp01((t.avgMass - minA) / span);
    if (!wrong) {
      drawBar(ctx, c, barX, barY, Math.max(8, trueFrac * barW * anim), barH, s3Col);
      if (gh) {
        const ghFrac = clamp01((gh.t.avgMass - minA) / span);
        dashRect(ctx, c.labelMuted, barX, barY - 3, Math.max(8, ghFrac * barW), barH + 6);
      }
    } else {
      const clFrac = isOffScale ? 1 : clamp01((cl.avgMass - minA) / span);
      drawBar(ctx, c, barX, barY, Math.max(8, clFrac * barW * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, barY - 3, Math.max(8, trueFrac * barW), barH + 6);
        ctx.restore();
      }
    }

    const pillTxt = !wrong
      ? 'Avg = ' + fmt(t.totalMass) + DIV + '100 = ' + fmt(t.avgMass) + ' u'
      : 'claimed ' + fmt(cl.avgMass) + ' u (really ' + fmt(t.avgMass) + ' u)';
    barTopTag(ctx, c, pillTxt, barX + barW / 2, barY + barH + 18, wrong ? c.bad : s3Col, box);

    return { heroX: xTrue, heroY: beamY };
  }

  /** Working card (right): rimmed notebook sheet with numbered 3D badges. */
  _imColumn(ctx, c, v, Ly, u) {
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
  _imStrip(ctx, c, v, Ly, u) {
    const S = Ly.strip;
    const size = Ly.px;
    const { P } = v;

    if (!v.method && v.solved === 0) {
      const gap = 10;
      const tileW = Math.floor((S.w - gap * 2) / 3);
      const tileH = S.h - 6;
      const cards = [
        { title: 'Lighter mass A1', val: fmt(P.A1) + ' u', col: c.s1 },
        { title: 'Heavier mass A2', val: fmt(P.A2) + ' u', col: c.s2 },
        { title: 'Lighter share p1', val: fmt(P.p1) + '%', col: c.s3 },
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

    const dMin = L.minVal != null ? L.minVal : 0;
    const vals = [dMin, L.activeVal];
    if (L.ghostVal != null) vals.push(L.ghostVal);
    if (L.refVal != null) vals.push(L.refVal);
    const dMax = L.maxVal != null ? L.maxVal : Math.max(...vals, dMin + 1) * 1.08;
    const dSpan = Math.max(1e-6, dMax - dMin);
    const pxOf = (val) => bx + clamp01((val - dMin) / dSpan) * bw;

    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.7);
    ctx.stroke();

    const activeSpan = pxOf(dMin + (L.activeVal - dMin) * grow) - bx;
    const segW = Math.max(0, activeSpan);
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
      const gw = Math.max(2, pxOf(L.ghostVal) - bx);
      ctx.save();
      ctx.globalAlpha *= ghostA;
      dashRect(ctx, L.ghostMuted ? c.labelMuted : c.label, bx, by + bh + 4, gw, 10);
      ctx.restore();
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
        drawBadge(ctx, c, 'cross', Math.max(bx + 12, Math.min(bx + bw - 12, bx + segW)), by + bh / 2, 10, c.bad);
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

function drawAtomTray(ctx, c, x, y, w, h, lightCount, lightCol, heavyCol, opt = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = alpha(c.bgSurface, 0.9);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(c.stroke, 0.65);
  ctx.stroke();

  const pad = 8;
  const cols = 10, rows = 10;
  const cw = (w - pad * 2) / cols;
  const ch = (h - pad * 2) / rows;
  const rad = Math.max(2.5, Math.min(cw, ch) * 0.36);

  const anim = opt.anim != null ? opt.anim : 1;
  const claimedHeavy = opt.claimedHeavy;
  const trueHeavy = opt.trueHeavy != null ? opt.trueHeavy : (100 - lightCount);
  const activeHeavy = claimedHeavy != null ? claimedHeavy : trueHeavy;
  const heavyShown = Math.round(activeHeavy * anim);

  for (let i = 0; i < 100; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = x + pad + (col + 0.5) * cw;
    const cy = y + pad + (row + 0.5) * ch;

    const isLight = i < lightCount;
    const isClaimedHeavy = !isLight && (i - lightCount) < heavyShown;

    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    if (isLight) {
      ctx.fillStyle = lightCol;
      ctx.fill();
    } else if (opt.setupMystery) {
      ctx.fillStyle = heavyCol;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = alpha(c.s2, 0.65);
      ctx.stroke();
    } else if (isClaimedHeavy) {
      ctx.fillStyle = heavyCol;
      ctx.fill();
    } else {
      ctx.fillStyle = alpha(c.stroke, 0.14);
      ctx.fill();
    }
  }

  // If wrong on s1, hatch the claimed heavier region and draw dashed border around true heavier rows
  if (claimedHeavy != null && opt.ghostK > 0.05) {
    const startRow = Math.floor(lightCount / 10);
    const trueEndRow = Math.ceil((lightCount + trueHeavy) / 10);
    const gy = y + pad + startRow * ch - 1;
    const gh = Math.max(ch, (trueEndRow - startRow) * ch + 2);
    ctx.save();
    ctx.globalAlpha *= opt.ghostK;
    dashRect(ctx, c.label, x + pad - 2, gy, w - pad * 2 + 4, gh);
    ctx.restore();
  }
  ctx.restore();
}

function drawIsoCard(ctx, c, x, y, w, h, title, sub, col, opt = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = mix(c.bgSurface, col, 0.14);
  ctx.fill();
  if (opt.dashed) ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = font(c, 800, 15);
  ctx.fillStyle = c.label;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + w / 2, y + h * 0.34);

  ctx.font = font(c, 700, 15, true);
  ctx.fillStyle = c.labelMuted;
  ctx.fillText(sub, x + w / 2, y + h * 0.70);
  ctx.restore();
}

function drawMassPan(ctx, c, x, y, w, h, col, topTxt, botTxt, opt = {}) {
  ctx.save();
  rr(ctx, x, y + 2, w, h, 10);
  ctx.fillStyle = darken(col, 0.35);
  ctx.fill();
  rr(ctx, x, y, w, h - 2, 10);
  ctx.fillStyle = col;
  ctx.fill();
  if (opt.hatched) {
    hatch(ctx, darken(col, 0.28), x, y, w, h - 2, 8);
    rr(ctx, x, y, w, h - 2, 10);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();

  const ink = inkOn(c, col);
  ctx.font = font(c, 700, 15, true);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topTxt, x + w / 2, y + h * 0.34);

  ctx.font = font(c, 800, 15, true);
  ctx.fillText(botTxt, x + w / 2, y + h * 0.68);
  ctx.restore();
}

function drawFulcrum(ctx, c, cx, topY, h, col, opt = {}) {
  const halfW = h * 0.65;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, topY + h);
  ctx.lineTo(cx - halfW, topY + h);
  ctx.closePath();
  if (opt.dashed) {
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = col;
    ctx.fill();
    if (opt.hatched) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = darken(col, 0.3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = -h; s < halfW * 2; s += 6) {
        ctx.moveTo(cx - halfW + s, topY + h);
        ctx.lineTo(cx - halfW + s + h, topY);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + halfW, topY + h);
      ctx.lineTo(cx - halfW, topY + h);
      ctx.closePath();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = darken(col, 0.35);
    ctx.stroke();
  }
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
  const anyChg = !!(gh && (chg.A1 || chg.A2 || chg.p1));

  if ((method && mstep === 's1') || (!method && solved === 1)) {
    if (!v.wrong) {
      return {
        activeVal: t.mHeavy,
        refVal: 100 * P.A2,
        ghostVal: gh ? gh.t.mHeavy : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s2,
        leftText: 'Heavier M2 = ' + fmt(t.p2) + TIMES + fmt(P.A2) + ' = ' + fmt(t.mHeavy) + ' u',
        leftShort: 'M2 = ' + fmt(t.mHeavy) + ' u',
        rightText: 'max ' + fmt(100 * P.A2) + ' u',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.mHeavy,
      refVal: t.mHeavy,
      ghostVal: t.mHeavy,
      col: c.bad,
      leftText: 'claimed M2 = ' + fmt(cl.mHeavy) + ' u',
      leftShort: 'M2 = ' + fmt(cl.mHeavy) + ' u',
      leftBad: true,
      rightText: 'really ' + fmt(t.mHeavy) + ' u',
      rightBad: true,
    };
  }

  if ((method && mstep === 's2') || (!method && solved === 2)) {
    if (!v.wrong) {
      return {
        activeVal: t.totalMass,
        refVal: 100 * P.A2,
        ghostVal: gh ? gh.t.totalMass : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s3,
        leftText: 'Total = ' + fmt(t.mLight) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(t.totalMass) + ' u',
        leftShort: 'Total = ' + fmt(t.totalMass) + ' u',
        rightText: '100 atoms',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.totalMass,
      refVal: t.totalMass,
      ghostVal: t.totalMass,
      col: c.bad,
      leftText: 'claimed total = ' + fmt(cl.totalMass) + ' u',
      leftShort: 'total = ' + fmt(cl.totalMass) + ' u',
      leftBad: true,
      rightText: 'really ' + fmt(t.totalMass) + ' u',
      rightBad: true,
    };
  }

  // s3 / end / what-if
  const minA = gh ? Math.min(P.A1, gh.P.A1) : P.A1;
  const maxA = gh ? Math.max(P.A2, gh.P.A2) : P.A2;
  if (!v.wrong) {
    return {
      minVal: minA,
      maxVal: maxA,
      activeVal: t.avgMass,
      refVal: t.midpoint,
      ghostVal: gh ? gh.t.avgMass : null,
      ghostMuted: true,
      col: anyChg ? c.s5ink : c.s3,
      leftText: 'Avg = ' + fmt(t.totalMass) + DIV + '100 = ' + fmt(t.avgMass) + ' u',
      leftShort: 'Avg = ' + fmt(t.avgMass) + ' u',
      rightText: gh ? 'orig: ' + fmt(gh.t.avgMass) + ' u' : 'mid ' + fmt(t.midpoint) + ' u',
      rightCmp: anyChg,
    };
  }
  const offScale = cl.avgMass > maxA;
  return {
    minVal: offScale ? 0 : minA,
    maxVal: offScale ? Math.max(cl.avgMass, maxA) * 1.08 : maxA,
    activeVal: cl.avgMass,
    refVal: t.avgMass,
    ghostVal: t.avgMass,
    col: c.bad,
    leftText: 'claimed avg = ' + fmt(cl.avgMass) + ' u',
    leftShort: 'avg = ' + fmt(cl.avgMass) + ' u',
    leftBad: true,
    rightText: 'really ' + fmt(t.avgMass) + ' u',
    rightBad: true,
  };
}

function pillsFor(v) {
  const { P, truth: t, claim: cl, draw: dr } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('what if: M2 = ' + fmt(t.mHeavy) + ' u', 'cmp', 9);
    add('what if: total = ' + fmt(t.totalMass) + ' u', 'cmp', 9);
    add('what if: avg = ' + fmt(t.avgMass) + ' u', 'cmp', 9);
  }

  switch (dr) {
    case 'complementTimesMass':
      add('100' + MINUS + fmt(P.p1) + ' = ' + fmt(t.p2) + ' heavier atoms', 'muted');
      add(fmt(t.p2) + TIMES + fmt(P.A2) + ' = ' + fmt(t.mHeavy) + ' u', 's2');
      add('M2 = ' + fmt(t.mHeavy) + ' u', 'lawn', 3);
      break;
    case 'useLighterShare':
      add(fmt(P.p1) + TIMES + fmt(P.A2) + ' = ' + fmt(cl.mHeavy) + ' u', 'bad');
      add('used lighter share p1', 'bad');
      add('really ' + fmt(t.p2) + TIMES + fmt(P.A2) + ' = ' + fmt(t.mHeavy) + ' u', 'really', 2);
      break;
    case 'assumeHalfShare':
      add('50' + TIMES + fmt(P.A2) + ' = ' + fmt(cl.mHeavy) + ' u', 'bad');
      add('assumed 50-50 split', 'bad');
      add('really ' + fmt(t.p2) + ' heavier: ' + fmt(t.mHeavy) + ' u', 'really', 2);
      break;
    case 'addBothIsotopeMasses':
      add('lighter: ' + fmt(P.p1) + TIMES + fmt(P.A1) + ' = ' + fmt(t.mLight) + ' u', 's1');
      add(fmt(t.mLight) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(t.totalMass) + ' u', 's2');
      add('total = ' + fmt(t.totalMass) + ' u', 'lawn', 3);
      break;
    case 'swapAbundances':
      add(fmt(t.p2) + TIMES + fmt(P.A1) + ' + ' + fmt(P.p1) + TIMES + fmt(P.A2) + ' = ' + fmt(cl.totalMass) + ' u', 'bad');
      add('swapped the two shares', 'bad');
      add('really ' + fmt(t.mLight) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(t.totalMass) + ' u', 'really', 2);
      break;
    case 'addSingleLighter':
      add(fmt(P.A1) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(cl.totalMass) + ' u', 'bad');
      add('counted only 1 lighter atom', 'bad');
      add('really ' + fmt(t.mLight) + ' + ' + fmt(t.mHeavy) + ' = ' + fmt(t.totalMass) + ' u', 'really', 2);
      break;
    case 'divideByHundred':
      add('sample has 100 atoms', 'muted');
      add(fmt(t.totalMass) + DIV + '100 = ' + fmt(t.avgMass) + ' u', 's3');
      add('avg = ' + fmt(t.avgMass) + ' u', 'lawn', 3);
      break;
    case 'simpleMean':
      add('(' + fmt(P.A1) + ' + ' + fmt(P.A2) + ')' + DIV + '2 = ' + fmt(cl.avgMass) + ' u', 'bad');
      add('ignores ' + fmt(P.p1) + '% / ' + fmt(t.p2) + '% mix', 'bad');
      add('really ' + fmt(t.avgMass) + ' u', 'really', 2);
      break;
    case 'divideByTwoIsotopes':
      add(fmt(t.totalMass) + DIV + '2 = ' + fmt(cl.avgMass) + ' u', 'bad');
      add('divided 100 atoms by 2', 'bad');
      add('really divide by 100: ' + fmt(t.avgMass) + ' u', 'really', 2);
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
  const P = { ...IsotopeMassTrayScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(IsotopeMassTrayScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return IsotopeMassTrayScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && IsotopeMassTrayScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? IsotopeMassTrayScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !['complementTimesMass', 'addBothIsotopeMasses', 'divideByHundred'].includes(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && IsotopeMassTrayScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: IsotopeMassTrayScene.METHODS[cs.method].step };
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
