/**
 * CellCultureGrowthScene - q-l08-p01, mitotic cell culture growth in a warm nutrient dish:
 *   Starter onion root-tip cells n0 (each with chrom chromosomes) divide by mitosis every tDiv
 *   hours for a total incubation time of T hours.
 *   s1  complete division rounds k: divideTimeByCycle (T / tDiv).
 *       Traps: multiplyTimeByCycle (T * tDiv) and subtractCycleFromTime (T - tDiv).
 *   s2  total cells after k rounds N: exponentialDoubling (n0 * 2^k).
 *       Traps: linearDoubling (n0 * 2 * k) and addPowerOfTwo (n0 + 2^k).
 *   s3  chromosomes per daughter cell c_out: mitosisKeepsFullSet (chrom).
 *       Traps: mitosisHalvesOnce (chrom / 2) and mitosisDoublesCount (2 * chrom).
 * Hero: "Mitotic cell culture dish and division tracker" - setup shows the starter cells in a
 * petri dish with a mystery final dish; s1 partitions the T-hour incubation timeline into k equal
 * cycle blocks; s2 plots doubling generations across rounds; s3 inspects DNA copying and daughter
 * nuclei to verify the chromosome count stays equal to the parent cell.
 * Colour map: --sim-series-1 starter cells & parent nucleus; --sim-series-2 cycle timeline &
 * doubling steps; --sim-series-3 final cells & daughter nuclei; --sim-bad hatched error regions;
 * --sim-series-5-ink what-if changed world. Dashed outlines mark true / original references.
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
const ARROW = ' ' + String.fromCharCode(8594) + ' ';
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = {
  s1: 'divideTimeByCycle',
  s2: 'exponentialDoubling',
  s3: 'mitosisKeepsFullSet',
  end: 'mitosisKeepsFullSet',
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => {
  if (x == null) return '?';
  const r = Math.round(Number(x) * 1e4) / 1e4;
  return String(Object.is(r, -0) ? 0 : r);
};
const fmtTick = (x) => {
  const n = Math.round(Number(x) * 1e3) / 1e3;
  if (Math.abs(n) >= 1000) {
    const k = Math.round((n / 1000) * 10) / 10;
    return String(k) + 'k';
  }
  return String(Object.is(n, -0) ? 0 : n);
};
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

export class CellCultureGrowthScene extends SimScene {
  static SETTING = 'lab';
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A biology lab cell culture workspace showing a starter petri dish of onion root-tip cells and a mitotic division tracker. In setup, only the starter cells, incubation clock, and parent nucleus are shown with an unknown final dish. Active steps partition the incubation timeline into equal division rounds, show the colony doubling across successive rounds, and trace DNA copying before mitosis so each daughter nucleus keeps a full set of chromosomes. On the right, a working card lists the chosen method with numbered badges. When a method differs from the truth, hatched error regions and dashed outlines marked really show the true quantity beside it. A bottom comparison strip checks the active result against the true value. A what-if choice redraws the active world in purple with the original world shown as dashed outlines.';

  static METHODS = {
    multiplyTimeByCycle: { step: 's1' },
    divideTimeByCycle: { step: 's1' },
    subtractCycleFromTime: { step: 's1' },
    linearDoubling: { step: 's2' },
    addPowerOfTwo: { step: 's2' },
    exponentialDoubling: { step: 's2' },
    mitosisKeepsFullSet: { step: 's3' },
    mitosisHalvesOnce: { step: 's3' },
    mitosisDoublesCount: { step: 's3' },
  };

  static PARAMS = { n0: 3, tDiv: 2, T: 8, chrom: 16 };

  static UNITS = {
    rounds: 'rounds',
    growthFactor: 'none',
    totalCells: 'cells',
    daughterChrom: 'chromosomes',
  };

  static LABELS = {
    rounds: 'division rounds',
    growthFactor: 'doubling factor',
    totalCells: 'total cells',
    daughterChrom: 'chromosomes per daughter',
  };

  /**
   * Pure. No method: true division rounds k, doubling factor 2^k, total cells N, and daughter
   * chromosome count.
   * method: what that method claims.
   * from: { rounds } supports error-carried-forward (ECF) from part (a) -> part (b).
   */
  static outcome(params = {}) {
    const pObj = { ...CellCultureGrowthScene.PARAMS, ...(params || {}) };
    const method = typeof pObj.method === 'string' ? pObj.method : null;
    const from = isObj(pObj.from) ? pObj.from : {};
    const num = (k) => {
      const v = Number(pObj[k]);
      if (!Number.isFinite(v)) throw new Error('cell-culture outcome: param ' + k + ' is not a number');
      return v;
    };
    const n0 = num('n0'), tDiv = num('tDiv'), T = num('T'), chrom = num('chrom');
    if (!(n0 >= 1) || !(tDiv > 0) || !(T >= tDiv) || !(chrom >= 2)) {
      throw new Error('cell-culture outcome: invalid culture bounds');
    }
    if (method && !CellCultureGrowthScene.METHODS[method]) {
      throw new Error('cell-culture outcome: unknown method ' + method);
    }
    const fin = (k) => (
      from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k]))
        ? Number(from[k])
        : null
    );

    const tr = {};
    tr.two = 2;
    const trueRounds = T / tDiv;
    const fRounds = fin('rounds');
    tr.rounds = fRounds != null ? fRounds : trueRounds;
    tr.growthFactor = Math.pow(2, tr.rounds);
    tr.linearFactor = 2 * tr.rounds;
    tr.totalCells = n0 * tr.growthFactor;
    tr.copiedChrom = 2 * chrom;
    tr.daughterChrom = chrom;

    const c = { ...tr };
    if (method === 'multiplyTimeByCycle') {
      c.rounds = T * tDiv;
    } else if (method === 'subtractCycleFromTime') {
      c.rounds = T - tDiv;
    } else if (method === 'linearDoubling') {
      c.totalCells = n0 * 2 * tr.rounds;
    } else if (method === 'addPowerOfTwo') {
      c.totalCells = n0 + tr.growthFactor;
    } else if (method === 'mitosisHalvesOnce') {
      c.daughterChrom = chrom / 2;
    } else if (method === 'mitosisDoublesCount') {
      c.daughterChrom = 2 * chrom;
    }

    const out = {};
    for (const key of Object.keys(c)) out[key] = r9(c[key]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._ccView = buildView(null);
    this._ccT = this._ccView.dur;
    this._ccKey = null;
    this._ccSent = true;
    this._ccLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._ccView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._ccT = play ? 0 : v.dur;
    this._ccKey = stateKey(state || {});
    this._ccSent = false;
    if (!play) this._ccSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._ccView && this._ccT < this._ccView.dur; }

  heroPoint() {
    const l = this._ccLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 220, y: 210 };
  }

  update(d) {
    if (!this._ccView || this._ccT >= this._ccView.dur) return;
    this._ccT = Math.min(this._ccView.dur, this._ccT + d);
    if (this._ccT >= this._ccView.dur) this._ccSettle();
  }

  _ccSettle() {
    if (this._ccSent || this._ccKey == null) return;
    this._ccSent = true;
    emitState(this, this._ccKey);
  }

  _ccLayout(v) {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const need = Math.ceil((13.0 * 680) / Math.max(200, shownW));
    const hasCol = pillsFor(v).length > 0;
    if (narrow) {
      const px = Math.min(24, Math.max(21, need));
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
    const v = this._ccView;
    const u = v.dur > 0 ? Math.min(1, this._ccT / v.dur) : 1;
    const Ly = this._ccLayout(v);
    this._ccLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._ccBoard(ctx, c, v, Ly, u);
    this._ccColumn(ctx, c, v, Ly, u);
    this._ccStrip(ctx, c, v, Ly, u);
  }

  /** Hero board: top legend chips + lab-bench cell culture diagram. */
  _ccBoard(ctx, c, v, Ly, u) {
    const { P, ghost: gh, changed: chg } = v;
    const B = Ly.board;
    const size = Ly.px;
    const playing = v.dur > 0 && u < 1;
    const anim = playing ? easeOut(clamp01((u - 0.10) / 0.55)) : 1;
    const ghostK = v.wrong ? (playing ? outBack(clamp01((u - 0.58) / 0.25)) : 1) : 1;

    sheet(ctx, c, B.x, B.y, B.w, B.h, 16, c.bgSurface);

    const legItems = [
      { text: 'start ' + fmt(P.n0), col: chg.n0 ? c.s5ink : c.s1 },
      { text: fmt(P.tDiv) + 'h/round', col: chg.tDiv ? c.s5ink : c.s2 },
      { text: 'T=' + fmt(P.T) + 'h', col: chg.T ? c.s5ink : c.s2 },
      { text: fmt(P.chrom) + ' chr', col: chg.chrom ? c.s5ink : c.s3 },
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
      hx += w + 6;
    }

    const matX = B.x + 10, matW = B.w - 20;
    const matY = hy + ch / 2 + 8;
    const matH = B.y + B.h - 10 - matY;

    ctx.save();
    rr(ctx, matX, matY, matW, matH, 12);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = alpha(c.stroke, 0.14);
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
    const pt = this._ccPlot(ctx, c, v, Ly, plotBox, anim, ghostK);
    Ly.heroX = pt.heroX;
    Ly.heroY = pt.heroY;
  }

  /** Step-specific mitotic cell culture visual. */
  _ccPlot(ctx, c, v, Ly, box, anim, ghostK) {
    const { ghost: gh, changed: chg } = v;
    const isSetup = !v.method && v.solved === 0;
    const isS1 = (v.method && v.mstep === 's1') || (!v.method && v.shown === 's1');
    const isS2 = (v.method && v.mstep === 's2') || (!v.method && v.shown === 's2');

    const s1Col = (gh && chg.n0) ? c.s5ink : c.s1;
    const s2Col = (gh && (chg.T || chg.tDiv)) ? c.s5ink : c.s2;
    const s3Col = (gh && (chg.T || chg.tDiv || chg.n0 || chg.chrom)) ? c.s5ink : c.s3;

    if (isSetup) {
      return this._ccSetupDish(ctx, c, v, box);
    }
    if (isS1) {
      return this._ccTimeline(ctx, c, v, box, anim, ghostK, s2Col);
    }
    if (isS2) {
      return this._ccDoublingBars(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col);
    }
    return this._ccNucleusSplit(ctx, c, v, box, anim, ghostK, s1Col, s3Col);
  }

  /** Setup state: Starter petri dish with n0 cells -> mystery dish after T h. Zero answer leaks. */
  _ccSetupDish(ctx, c, v, box) {
    const { P } = v;
    const narrowCard = box.w < 360;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Starter culture dish' : 'Onion root-tip cell culture (mitosis)',
      box.x + 8,
      titleY
    );
    ctx.restore();

    const midY = box.y + box.h * 0.54;
    const dishR = Math.min(72, Math.max(46, Math.min(box.w * 0.19, box.h * 0.31)));
    const leftX = box.x + box.w * 0.25;
    const rightX = box.x + box.w * 0.75;

    // Left glass petri dish (starter cells)
    drawPetriDish(ctx, c, leftX, midY, dishR, c.s1, false);
    const count = Math.min(8, Math.max(1, Math.round(P.n0)));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
      const rad = count === 1 ? 0 : dishR * 0.46;
      const cx = leftX + Math.cos(ang) * rad;
      const cy = midY + Math.sin(ang) * rad;
      drawCellDot(ctx, c, cx, cy, Math.max(10, dishR * 0.21), c.s1);
    }

    // Incubation arrow between dishes
    const arrX1 = leftX + dishR + 10;
    const arrX2 = rightX - dishR - 10;
    if (arrX2 > arrX1 + 14) {
      ctx.save();
      ctx.strokeStyle = c.s2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(arrX1, midY);
      ctx.lineTo(arrX2 - 6, midY);
      ctx.stroke();
      ctx.fillStyle = c.s2;
      ctx.beginPath();
      ctx.moveTo(arrX2, midY);
      ctx.lineTo(arrX2 - 10, midY - 6);
      ctx.lineTo(arrX2 - 10, midY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Right dashed mystery dish (after T hours)
    drawPetriDish(ctx, c, rightX, midY, dishR, c.s3, true);
    ctx.save();
    ctx.font = font(c, 800, 26, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', rightX, midY - 4);
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.fillText('cells?', rightX, midY + 20);
    ctx.restore();

    // Solid-backed labels drawn LAST and clamped inside box
    clampedTag(ctx, c, fmt(P.n0) + ' cells (' + fmt(P.chrom) + ' chr)', leftX, Math.min(box.y + box.h - 14, midY + dishR + 18), c.s1, box);
    clampedTag(ctx, c, 'after ' + fmt(P.T) + ' h', rightX, Math.min(box.y + box.h - 14, midY + dishR + 18), c.s3, box);
    clampedTag(ctx, c, '1 round / ' + fmt(P.tDiv) + ' h', (leftX + rightX) / 2, Math.max(box.y + 38, midY - dishR * 0.55), c.s2, box);

    return { heroX: leftX, heroY: midY };
  }

  /** Step 1: Incubation timeline 0..T h split into equal tDiv-hour division rounds. */
  _ccTimeline(ctx, c, v, box, anim, ghostK, s2Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const narrowCard = box.w < 340;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Split ' + fmt(P.T) + ' h into ' + fmt(P.tDiv) + ' h rounds' : 'Partition ' + fmt(P.T) + ' h incubation into ' + fmt(P.tDiv) + ' h cycles',
      box.x + 8,
      titleY
    );
    ctx.restore();

    const barX = box.x + 12;
    const barW = box.w - 24;
    const tlY = box.y + 46;
    const tlH = 44;
    const kTrue = Math.max(1, Math.round(t.rounds));
    const gap = 5;
    const segW = (barW - gap * (kTrue - 1)) / kTrue;

    // Upper band: True incubation clock partitioned into k equal tDiv-hour rounds
    for (let i = 0; i < kTrue; i++) {
      const sx = barX + i * (segW + gap);
      const frac = clamp01(anim * kTrue - i);
      if (frac > 0.02) {
        drawBar(ctx, c, sx, tlY, segW * frac, tlH, wrong ? alpha(s2Col, 0.35) : s2Col);
      }
      if (!wrong && segW >= 34 && frac > 0.7) {
        ctx.save();
        ctx.font = font(c, 800, 15, true);
        ctx.fillStyle = inkOn(c, s2Col);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('R' + (i + 1), sx + segW / 2, tlY + tlH / 2 - 1);
        ctx.restore();
      }
    }

    // Time ticks under timeline
    ctx.save();
    ctx.font = font(c, 700, 15, true);
    ctx.fillStyle = c.labelMuted;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('0 h', barX, tlY + tlH + 6);
    ctx.textAlign = 'right';
    ctx.fillText(fmt(P.T) + ' h', barX + barW, tlY + tlH + 6);
    if (kTrue >= 2) {
      ctx.textAlign = 'center';
      ctx.fillText(fmt(P.tDiv) + ' h', barX + segW, tlY + tlH + 6);
    }
    ctx.restore();

    // Lower band: Rounds count comparison bar (shows hatched error vs dashed true outline)
    const compY = tlY + tlH + 40;
    const compH = 34;
    const maxR = Math.max(t.rounds, wrong ? cl.rounds : 0, gh ? gh.t.rounds : 0, 1) * 1.15;
    const wOf = (val) => Math.max(8, (Math.max(0, val) / maxR) * barW);

    ctx.save();
    rr(ctx, barX, compY, barW, compH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.72);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    if (!wrong) {
      drawBar(ctx, c, barX, compY, wOf(t.rounds * anim), compH, s2Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, compY - 3, wOf(gh.t.rounds), compH + 6);
    } else {
      drawBar(ctx, c, barX, compY, wOf(cl.rounds * anim), compH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, compY - 3, wOf(t.rounds), compH + 6);
        ctx.restore();
      }
    }

    const tagTxt = !wrong
      ? 'k = ' + fmt(P.T) + DIV + fmt(P.tDiv) + ' = ' + fmt(t.rounds) + ' rounds'
      : 'claimed ' + fmt(cl.rounds) + ' (really ' + fmt(t.rounds) + ')';
    clampedTag(ctx, c, tagTxt, barX + barW / 2, Math.min(box.y + box.h - 14, compY + compH + 22), wrong ? c.bad : s2Col, box);

    return { heroX: barX + barW * 0.5, heroY: tlY + tlH / 2 };
  }

  /** Step 2: Generation bars doubling each round (R0..Rk) vs hatched linear/additive traps. */
  _ccDoublingBars(ctx, c, v, box, anim, ghostK, s1Col, s2Col, s3Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const k = Math.max(1, Math.min(6, Math.round(t.rounds)));
    const tickPx = 15;
    const padT = Math.ceil(tickPx * 1.45) + 18;
    const yMax = niceCeil(Math.max(t.totalCells, wrong ? cl.totalCells : 0, gh ? gh.t.totalCells : 0, 12) * 1.18);
    const yTicks = makeTicks(0, yMax, 4);

    ctx.save();
    ctx.font = font(c, 700, tickPx);
    let maxTickW = 24;
    for (const yv of yTicks) maxTickW = Math.max(maxTickW, ctx.measureText(fmtTick(yv)).width);
    ctx.restore();

    const cx0 = box.x + Math.ceil(maxTickW) + 12;
    const cx1 = box.x + box.w - 10;
    const cy0 = box.y + padT;
    const cy1 = box.y + box.h - 28;
    const pw = Math.max(80, cx1 - cx0);
    const ph = Math.max(70, cy1 - cy0);
    const sy = (val) => cy1 - (Math.max(0, Math.min(yMax, val)) / yMax) * ph;

    // Grid and y-axis ticks
    ctx.save();
    ctx.font = font(c, 700, tickPx);
    ctx.textBaseline = 'middle';
    for (const yv of yTicks) {
      const py = sy(yv);
      const isZero = Math.abs(yv) < 1e-6;
      ctx.strokeStyle = alpha(c.stroke, isZero ? 0.85 : 0.2);
      ctx.lineWidth = isZero ? 2.5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx0, py);
      ctx.lineTo(cx1, py);
      ctx.stroke();
      ctx.fillStyle = isZero ? c.label : c.labelMuted;
      ctx.textAlign = 'right';
      ctx.fillText(fmtTick(yv), cx0 - 6, py);
    }
    ctx.font = font(c, 800, tickPx);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.fillText('cells', cx0 + 2, box.y + 10);
    ctx.restore();

    const cols = [];
    for (let r = 0; r <= k; r++) {
      const trueV = P.n0 * Math.pow(2, r);
      const isLast = r === k;
      cols.push({
        lbl: 'R' + r,
        val: isLast && wrong ? cl.totalCells : trueV,
        trueV,
        isLast,
        col: r === 0 ? s1Col : (isLast ? (wrong ? c.bad : s3Col) : s2Col),
      });
    }

    const slotW = pw / cols.length;
    const barW = Math.min(46, Math.max(18, slotW * 0.62));
    let lastCx = cx0 + pw * 0.85, lastTopY = cy0 + 20;

    // Draw bars and dashed ghost outlines BEFORE text pills
    cols.forEach((col, i) => {
      const bx = cx0 + slotW * (i + 0.5) - barW / 2;
      const shownVal = col.isLast ? col.val * anim : col.val;
      const by = sy(shownVal);
      const bh = Math.max(6, cy1 - by);
      drawBar(ctx, c, bx, by, barW, bh, col.col, { hatched: col.isLast && wrong });

      if (col.isLast && wrong && ghostK > 0.05) {
        const ty = sy(col.trueV);
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, bx - 3, ty, barW + 6, Math.max(6, cy1 - ty));
        ctx.restore();
      }
      if (col.isLast && !wrong && gh) {
        const gy = sy(gh.t.totalCells);
        dashRect(ctx, c.labelMuted, bx - 3, gy, barW + 6, Math.max(6, cy1 - gy));
      }

      axisLabel(ctx, c, col.lbl, bx + barW / 2, cy1 + 14, col.isLast ? (wrong ? c.bad : c.label) : c.labelMuted);
      if (col.isLast) {
        lastCx = bx + barW / 2;
        lastTopY = Math.min(by, wrong ? sy(col.trueV) : by);
      }
    });

    // Doubling arch between R0 and R1
    if (cols.length >= 2) {
      const x0 = cx0 + slotW * 0.5;
      const x1 = cx0 + slotW * 1.5;
      const y0 = Math.max(cy0 + 22, sy(cols[0].val) - 10);
      const y1 = Math.max(cy0 + 22, sy(cols[1].val) - 10);
      drawJumpArch(ctx, c, x0, y0, x1, y1, TIMES_TIGHT + '2', s2Col, anim, true);
    }

    // Solid-backed value pill drawn LAST and clamped inside box
    const pillTxt = !wrong
      ? 'N = ' + fmt(t.totalCells)
      : fmt(cl.totalCells) + ' (really ' + fmt(t.totalCells) + ')';
    clampedTag(ctx, c, pillTxt, lastCx, Math.max(cy0 + 10, lastTopY - 14), wrong ? c.bad : s3Col, box);

    return { heroX: lastCx, heroY: lastTopY };
  }

  /** Step 3 / end / what-if: DNA copy -> mitotic split -> daughter nucleus chromosome check. */
  _ccNucleusSplit(ctx, c, v, box, anim, ghostK, s1Col, s3Col) {
    const { P, truth: t, claim: cl, wrong, ghost: gh } = v;
    const narrowCard = box.w < 340;
    const titleY = box.y + 14;
    ctx.save();
    ctx.font = font(c, 800, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      narrowCard ? 'Mitosis: copy then share' : 'Mitosis copies DNA first, then splits equally',
      box.x + 8,
      titleY
    );
    ctx.restore();

    const rowY = box.y + 92;
    const cellR = Math.min(30, Math.max(22, box.w * 0.082));
    const xParent = box.x + box.w * 0.17;
    const xCopy = box.x + box.w * 0.48;
    const xDaught = box.x + box.w * 0.81;

    // 1) Parent cell (chrom)
    drawNucleusCell(ctx, c, xParent, rowY, cellR, s1Col, fmt(P.chrom), false);

    // Arrow Parent -> Copied
    drawSimpleArrow(ctx, c, xParent + cellR + 6, rowY, xCopy - cellR - 6, rowY, c.labelMuted);

    // 2) DNA-copied cell (2 * chrom)
    drawNucleusCell(ctx, c, xCopy, rowY, cellR * (1 + 0.06 * anim), c.s2, fmt(t.copiedChrom), false);

    // Branch arrows Copied -> 2 Daughter cells
    const dOff = Math.min(30, cellR * 0.94);
    const dR = cellR * 0.80;
    drawSimpleArrow(ctx, c, xCopy + cellR + 5, rowY - 8, xDaught - dR - 5, rowY - dOff, wrong ? c.bad : s3Col);
    drawSimpleArrow(ctx, c, xCopy + cellR + 5, rowY + 8, xDaught - dR - 5, rowY + dOff, wrong ? c.bad : s3Col);

    // 3) Two daughter cells
    const dVal = wrong ? cl.daughterChrom : t.daughterChrom;
    const dCol = wrong ? c.bad : s3Col;
    drawNucleusCell(ctx, c, xDaught, rowY - dOff, dR, dCol, fmt(dVal), wrong);
    drawNucleusCell(ctx, c, xDaught, rowY + dOff, dR, dCol, fmt(dVal), wrong);

    // Stage captions under cells (clamped)
    ctx.save();
    ctx.font = font(c, 700, 15);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('parent', xParent, rowY + cellR + 8);
    ctx.fillText('copied', xCopy, rowY + cellR + 8);
    ctx.restore();

    // Lower band: Daughter chromosome count comparison bar
    const barX = box.x + 12;
    const barW = box.w - 24;
    const barY = Math.max(rowY + dOff + dR + 22, box.y + box.h - 68);
    const barH = 30;
    const maxC = Math.max(t.daughterChrom, wrong ? cl.daughterChrom : 0, gh ? gh.t.daughterChrom : 0, 8) * 1.18;
    const wOf = (val) => Math.max(8, (Math.max(0, val) / maxC) * barW);

    ctx.save();
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = alpha(c.bgSurface, 0.72);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    if (!wrong) {
      drawBar(ctx, c, barX, barY, wOf(t.daughterChrom * anim), barH, s3Col);
      if (gh) dashRect(ctx, c.labelMuted, barX, barY - 3, wOf(gh.t.daughterChrom), barH + 6);
    } else {
      drawBar(ctx, c, barX, barY, wOf(cl.daughterChrom * anim), barH, c.bad, { hatched: true });
      if (ghostK > 0.05) {
        ctx.save();
        ctx.globalAlpha *= ghostK;
        dashRect(ctx, c.label, barX, barY - 3, wOf(t.daughterChrom), barH + 6);
        ctx.restore();
      }
    }

    const tagTxt = !wrong
      ? 'each daughter: ' + fmt(t.daughterChrom) + ' chr (full set)'
      : 'claimed ' + fmt(cl.daughterChrom) + ' (really ' + fmt(t.daughterChrom) + ')';
    clampedTag(ctx, c, tagTxt, barX + barW / 2, Math.min(box.y + box.h - 12, barY + barH + 20), wrong ? c.bad : s3Col, box);

    return { heroX: xDaught, heroY: rowY };
  }

  /** Working card (right): rimmed notebook sheet with numbered 3D badges. */
  _ccColumn(ctx, c, v, Ly, u) {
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
  _ccStrip(ctx, c, v, Ly, u) {
    const S = Ly.strip;
    const size = Ly.px;
    const { P } = v;

    if (!v.method && v.solved === 0) {
      const gap = 10;
      const tileW = Math.floor((S.w - gap * 2) / 3);
      const tileH = S.h - 6;
      const cards = [
        { title: 'Starter cells', val: fmt(P.n0) + ' cells', col: c.s1 },
        { title: 'Cycle & time', val: fmt(P.tDiv) + ' h | ' + fmt(P.T) + ' h', col: c.s2 },
        { title: 'Parent nucleus', val: fmt(P.chrom) + ' chr', col: c.s3 },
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
        drawBadge(ctx, c, 'cross', bx + segW, by + bh / 2, 10, c.bad);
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

function drawPetriDish(ctx, c, cx, cy, r, col, dashed) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 3, r, 0, Math.PI * 2);
  ctx.fillStyle = alpha(c.stroke, 0.16);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = dashed ? alpha(col, 0.1) : alpha(c.bgSurface, 0.92);
  ctx.fill();
  if (dashed) ctx.setLineDash([7, 5]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = dashed ? col : alpha(col, 0.85);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!dashed) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(col, 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCellDot(ctx, c, cx, cy, r, col) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = alpha(col, 0.28);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}

function drawNucleusCell(ctx, c, cx, cy, r, col, label, hatched) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
  ctx.fillStyle = darken(col, 0.35);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  if (hatched) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    hatch(ctx, darken(col, 0.28), cx - r, cy - r, r * 2, r * 2, 7);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();

  ctx.font = font(c, 800, 15, true);
  ctx.fillStyle = inkOn(c, col);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5);
  ctx.restore();
}

function drawSimpleArrow(ctx, c, x1, y1, x2, y2, col) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const ux = dx / len, uy = dy / len;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - ux * 5, y2 - uy * 5);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - ux * 9 - uy * 4.5, y2 - uy * 9 + ux * 4.5);
  ctx.lineTo(x2 - ux * 9 + uy * 4.5, y2 - uy * 9 - ux * 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBar(ctx, c, x, y, w, h, col, opt = {}) {
  ctx.save();
  rr(ctx, x, y + 2, Math.max(4, w), Math.max(3, h), 7);
  ctx.fillStyle = darken(col, 0.35);
  ctx.fill();
  rr(ctx, x, y, Math.max(4, w), Math.max(3, h - 2), 7);
  ctx.fillStyle = col;
  ctx.fill();
  if (opt.hatched) {
    hatch(ctx, darken(col, 0.28), x, y, Math.max(4, w), Math.max(3, h - 2), 8);
    rr(ctx, x, y, Math.max(4, w), Math.max(3, h - 2), 7);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  if (w > 16 && h > 14 && !opt.hatched) {
    ctx.strokeStyle = alpha(lighten(col, 0.55), 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 4);
    ctx.lineTo(x + Math.min(w - 5, 28), y + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJumpArch(ctx, c, x1, y1, x2, y2, label, col, a, showLabel) {
  ctx.save();
  ctx.globalAlpha *= a;
  const mx = (x1 + x2) / 2;
  const my = Math.min(y1, y2) - 14;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x2, y2, 3, 0, Math.PI * 2);
  ctx.fill();
  if (showLabel) {
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, mx, my + 4);
  }
  ctx.restore();
}

function clampedTag(ctx, c, text, x, y, col, box) {
  ctx.save();
  ctx.font = font(c, 800, 15, true);
  const w = ctx.measureText(text).width + 12;
  const h = 22;
  const cx = Math.max(box.x + w / 2 + 4, Math.min(box.x + box.w - w / 2 - 4, x));
  const cy = Math.max(box.y + h / 2 + 2, Math.min(box.y + box.h - h / 2 - 2, y));
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 6);
  ctx.fillStyle = alpha(c.bgSurface, 0.94);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(col, 0.85);
  ctx.stroke();
  ctx.fillStyle = c.label;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

function axisLabel(ctx, c, text, x, y, col) {
  ctx.save();
  ctx.font = font(c, 800, 15, true);
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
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
  const anyChg = !!(gh && (chg.n0 || chg.tDiv || chg.T || chg.chrom));

  if ((method && mstep === 's1') || (!method && solved === 1)) {
    if (!v.wrong) {
      return {
        activeVal: t.rounds,
        refVal: t.rounds,
        ghostVal: gh ? gh.t.rounds : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s2,
        leftText: 'Rounds k = ' + fmt(P.T) + DIV + fmt(P.tDiv) + ' = ' + fmt(t.rounds),
        leftShort: 'k = ' + fmt(t.rounds) + ' rounds',
        rightText: fmt(P.T) + ' h total',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.rounds,
      refVal: t.rounds,
      ghostVal: t.rounds,
      col: c.bad,
      leftText: 'claimed k = ' + fmt(cl.rounds) + ' rounds',
      leftShort: 'k = ' + fmt(cl.rounds),
      leftBad: true,
      rightText: 'really ' + fmt(t.rounds),
      rightBad: true,
    };
  }

  if ((method && mstep === 's2') || (!method && solved === 2)) {
    if (!v.wrong) {
      return {
        activeVal: t.totalCells,
        refVal: t.totalCells,
        ghostVal: gh ? gh.t.totalCells : null,
        ghostMuted: true,
        col: anyChg ? c.s5ink : c.s3,
        leftText: 'Total N = ' + fmt(P.n0) + TIMES + '2^' + fmt(t.rounds) + ' = ' + fmt(t.totalCells) + ' cells',
        leftShort: 'N = ' + fmt(t.totalCells) + ' cells',
        rightText: TIMES_TIGHT + fmt(t.growthFactor) + ' fold',
        rightCmp: anyChg,
      };
    }
    return {
      activeVal: cl.totalCells,
      refVal: t.totalCells,
      ghostVal: t.totalCells,
      col: c.bad,
      leftText: 'claimed N = ' + fmt(cl.totalCells) + ' cells',
      leftShort: 'N = ' + fmt(cl.totalCells),
      leftBad: true,
      rightText: 'really ' + fmt(t.totalCells),
      rightBad: true,
    };
  }

  // s3 / end / what-if
  if (!v.wrong) {
    return {
      activeVal: t.daughterChrom,
      refVal: P.chrom,
      ghostVal: gh ? gh.t.daughterChrom : null,
      ghostMuted: true,
      col: anyChg ? c.s5ink : c.s3,
      leftText: 'Daughter cell = ' + fmt(t.daughterChrom) + ' chromosomes',
      leftShort: fmt(t.daughterChrom) + ' chr',
      rightText: gh ? 'orig: ' + fmt(gh.t.daughterChrom) + ' chr' : 'matches parent',
      rightCmp: anyChg,
    };
  }
  return {
    activeVal: cl.daughterChrom,
    refVal: t.daughterChrom,
    ghostVal: t.daughterChrom,
    col: c.bad,
    leftText: 'claimed ' + fmt(cl.daughterChrom) + ' chr',
    leftShort: fmt(cl.daughterChrom) + ' chr',
    leftBad: true,
    rightText: 'really ' + fmt(t.daughterChrom),
    rightBad: true,
  };
}

function pillsFor(v) {
  const { P, truth: t, claim: cl, draw: dr } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('what if: k = ' + fmt(t.rounds) + ' rounds', 'cmp', 9);
    add('what if: N = ' + fmt(t.totalCells) + ' cells', 'cmp', 9);
    add('what if: ' + fmt(t.daughterChrom) + ' chr/cell', 'cmp', 9);
  }

  switch (dr) {
    case 'divideTimeByCycle':
      add('total time = ' + fmt(P.T) + ' h', 'muted');
      add(fmt(P.T) + DIV + fmt(P.tDiv) + ' = ' + fmt(t.rounds), 's2');
      add('k = ' + fmt(t.rounds) + ' rounds', 'lawn', 3);
      break;
    case 'multiplyTimeByCycle':
      add(fmt(P.T) + TIMES + fmt(P.tDiv) + ' = ' + fmt(cl.rounds), 'bad');
      add('multiplied instead of dividing', 'bad');
      add('really ' + fmt(P.T) + DIV + fmt(P.tDiv) + ' = ' + fmt(t.rounds), 'really', 2);
      break;
    case 'subtractCycleFromTime':
      add(fmt(P.T) + MINUS + fmt(P.tDiv) + ' = ' + fmt(cl.rounds), 'bad');
      add('subtracted hours, not rounds', 'bad');
      add('really ' + fmt(P.T) + DIV + fmt(P.tDiv) + ' = ' + fmt(t.rounds), 'really', 2);
      break;
    case 'exponentialDoubling':
      add('factor = 2^' + fmt(t.rounds) + ' = ' + fmt(t.growthFactor), 'muted');
      add(fmt(P.n0) + TIMES + fmt(t.growthFactor) + ' = ' + fmt(t.totalCells), 's2');
      add('N = ' + fmt(t.totalCells) + ' cells', 'lawn', 3);
      break;
    case 'linearDoubling':
      add(fmt(P.n0) + TIMES + '2' + TIMES + fmt(t.rounds) + ' = ' + fmt(cl.totalCells), 'bad');
      add('linear, not doubling each round', 'bad');
      add('really ' + fmt(P.n0) + TIMES + fmt(t.growthFactor) + ' = ' + fmt(t.totalCells), 'really', 2);
      break;
    case 'addPowerOfTwo':
      add(fmt(P.n0) + ' + ' + fmt(t.growthFactor) + ' = ' + fmt(cl.totalCells), 'bad');
      add('added instead of multiplying', 'bad');
      add('really ' + fmt(P.n0) + TIMES + fmt(t.growthFactor) + ' = ' + fmt(t.totalCells), 'really', 2);
      break;
    case 'mitosisKeepsFullSet':
      add('DNA copies: ' + fmt(P.chrom) + ARROW + fmt(t.copiedChrom), 'muted');
      add('split equally: ' + fmt(t.copiedChrom) + DIV + '2', 's2');
      add(fmt(t.daughterChrom) + ' chr per cell', 'lawn', 3);
      break;
    case 'mitosisHalvesOnce':
      add(fmt(P.chrom) + DIV + '2 = ' + fmt(cl.daughterChrom) + ' chr', 'bad');
      add('meiosis halves, not mitosis', 'bad');
      add('really keeps ' + fmt(t.daughterChrom) + ' chr', 'really', 2);
      break;
    case 'mitosisDoublesCount':
      add(fmt(P.chrom) + TIMES + '2 = ' + fmt(cl.daughterChrom) + ' chr', 'bad');
      add('copies split between 2 cells', 'bad');
      add('really keeps ' + fmt(t.daughterChrom) + ' chr', 'really', 2);
      break;
    default:
      break;
  }
  return out;
}

function niceCeil(val) {
  if (val <= 10) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(val)));
  const n = val / pow;
  const mult = n <= 1.2 ? 1.2 : (n <= 1.5 ? 1.5 : (n <= 2 ? 2 : (n <= 2.5 ? 2.5 : (n <= 3 ? 3 : (n <= 4 ? 4 : (n <= 5 ? 5 : (n <= 6 ? 6 : (n <= 8 ? 8 : 10))))))));
  return Math.ceil(mult * pow);
}

function makeTicks(min, max, approxCount) {
  const span = Math.max(1, max - min);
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
  const P = { ...CellCultureGrowthScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(CellCultureGrowthScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return CellCultureGrowthScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && CellCultureGrowthScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? CellCultureGrowthScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !['divideTimeByCycle', 'exponentialDoubling', 'mitosisKeepsFullSet'].includes(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && CellCultureGrowthScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: CellCultureGrowthScene.METHODS[cs.method].step };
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
