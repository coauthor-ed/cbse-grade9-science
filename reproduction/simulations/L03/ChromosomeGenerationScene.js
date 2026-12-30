/**
 * ChromosomeGenerationScene - q-l03-p01, meiosis gamete halving & chromosome doubling without meiosis (decision-problem@1).
 * A species has a diploid body-cell count `body` (2n) tracked across `gens` sexual generations.
 * The decision-problem@1 plugin drives it by plain state: applyState({ params, upTo, run, compare, play }).
 *   stage (left/top)    rimmed cell-lab tray showing:
 *                       - setup / s1: diploid body cell with paired chromosomes splitting into a haploid gamete
 *                         (traps show bloated/overloaded --sim-bad hatched cells beside a dashed true outline)
 *                       - s2: generation-by-generation chromosome columns from G0 to G{gens} without meiosis,
 *                         with x2 doubling arcs (traps show linear/flat --sim-bad hatched bars under a dashed
 *                         true tower outline)
 *                       - s3: side-by-side No-meiosis (G{gens}) vs Normal with-meiosis (restored diploid) columns,
 *                         with excess bracket and backed callout pill (traps hatch the mis-referenced region in
 *                         --sim-bad beside a dashed true bracket)
 *   working (right/mid) rimmed lab-notebook card with warm header tab, 3D numbered step badges, and dashed true row.
 *   strip (bottom)      rimmed comparison bar contrasting active claim vs baseline, with clipped --sim-bad hatch
 *                       on error regions and a dashed orig ghost track during what-if parameter comparison.
 * Colour map (one concept = one colour):
 *   --sim-series-1      diploid body-cell count (normal baseline)
 *   --sim-series-2      unhalved / doubling generation layers
 *   --sim-series-3      haploid gamete & valid excess / answer highlights
 *   --sim-series-5-ink  what-if changed numbers and method-comparison outlines
 *   --sim-bad           trap / mismatch regions, hatched overlays and trap step badges
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  drawBackdrop, drawShadow, pill, chipSize, rr, font, alpha, inkOn,
  darken, lighten, mix, sparkle, outBack, clamp, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const TIMES = ' ' + String.fromCharCode(215) + ' ';
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const PLUS = ' + ';
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = {
  s1: 'halveBodyCell',
  s2: 'doubleEachGen',
  s3: 'subtractRestoredDiploid',
  end: 'subtractRestoredDiploid',
};
const RIGHT_SET = new Set(['halveBodyCell', 'doubleEachGen', 'subtractRestoredDiploid']);
const S1M = new Set(['keepFullSet', 'halveBodyCell', 'doubleBodyCell']);
const S2M = new Set(['addBodyEachGen', 'doubleOnceThenStay', 'doubleEachGen']);
const S3M = new Set(['subtractRestoredDiploid', 'subtractOneGamete', 'subtractPreviousGen']);

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const fmt = (x) => {
  if (x == null) return '?';
  const r = Math.round(Number(x) * 1e4) / 1e4;
  return String(Object.is(r, -0) ? 0 : r);
};
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

export class ChromosomeGenerationScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static VISUAL_PROFILE = 'rich';
  static ARIA_LABEL = 'A cell-lab diagram comparing diploid body-cell chromosome counts, haploid gametes formed by meiosis, and multi-generation chromosome stacks when meiosis fails. On the right is a rimmed lab working card with numbered calculation steps, and at the bottom is a horizontal comparison strip. When a chosen method disagrees with the true biology, hatched error regions and dashed true outlines highlight the mismatch. What-if parameter changes redraw the active world in the highlight colour with dashed outlines marking the original world.';

  static METHODS = {
    keepFullSet: { step: 's1' },
    halveBodyCell: { step: 's1' },
    doubleBodyCell: { step: 's1' },
    addBodyEachGen: { step: 's2' },
    doubleOnceThenStay: { step: 's2' },
    doubleEachGen: { step: 's2' },
    subtractRestoredDiploid: { step: 's3' },
    subtractOneGamete: { step: 's3' },
    subtractPreviousGen: { step: 's3' },
  };

  static PARAMS = { body: 14, gens: 3 };

  static UNITS = {
    gamete: 'chromosomes',
    g1: 'chromosomes',
    g2: 'chromosomes',
    powFactor: 'none',
    prevGen: 'chromosomes',
    noMeiosis: 'chromosomes',
    normalDiploid: 'chromosomes',
    extra: 'chromosomes',
    addedLinear: 'chromosomes',
    linearNoMeiosis: 'chromosomes',
    onceDouble: 'chromosomes',
  };

  static LABELS = {
    gamete: 'haploid gamete',
    noMeiosis: 'no-meiosis body cell',
    normalDiploid: 'normal diploid cell',
    extra: 'extra chromosomes',
  };

  /**
   * Pure. No method: true meiosis & failed-meiosis chromosome counts.
   * method: what that method claims (same keys; untouched keys copy truth).
   * from: { gamete, noMeiosis } supports error carried forward across parts.
   */
  static outcome(params = {}) {
    const p = { ...ChromosomeGenerationScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('chromosome outcome: param ' + k + ' is not a number');
      return v;
    };
    const body = n('body');
    const gens = n('gens');
    if (!(body >= 2) || body % 2 !== 0 || !(gens >= 2) || Math.floor(gens) !== gens) {
      throw new Error('chromosome outcome: body must be positive even integer and gens >= 2 integer');
    }
    if (method && !ChromosomeGenerationScene.METHODS[method]) {
      throw new Error('chromosome outcome: unknown method ' + method);
    }
    const fin = (k) => (
      from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k]))
        ? Number(from[k])
        : null
    );

    const t = {};
    t.gamete = body / 2;
    const fGam = fin('gamete');
    if (fGam != null) t.gamete = fGam;

    t.g1 = body * 2;
    t.g2 = body * 4;
    t.powFactor = Math.pow(2, gens);
    t.prevGen = body * Math.pow(2, gens - 1);
    t.noMeiosis = body * t.powFactor;
    const fNoM = fin('noMeiosis');
    if (fNoM != null) {
      t.noMeiosis = fNoM;
      t.prevGen = fNoM / 2;
    }

    t.normalDiploid = 2 * t.gamete;
    t.extra = t.noMeiosis - t.normalDiploid;
    t.addedLinear = gens * body;
    t.linearNoMeiosis = body + t.addedLinear;
    t.onceDouble = 2 * body;

    const c = { ...t };
    if (method === 'keepFullSet') {
      c.gamete = body;
    } else if (method === 'doubleBodyCell') {
      c.gamete = 2 * body;
    } else if (method === 'addBodyEachGen') {
      c.noMeiosis = t.linearNoMeiosis;
    } else if (method === 'doubleOnceThenStay') {
      c.noMeiosis = t.onceDouble;
    } else if (method === 'subtractOneGamete') {
      c.extra = t.noMeiosis - t.gamete;
    } else if (method === 'subtractPreviousGen') {
      c.extra = t.noMeiosis - t.prevGen;
    }

    const out = {};
    for (const k of Object.keys(c)) out[k] = c[k] === null ? null : r9(c[k]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._cgView = buildView(null);
    this._cgT = this._cgView.dur;
    this._cgKey = null;
    this._cgSent = true;
    this._cgLay = null;
  }

  applyState(state) {
    const v = buildView(state);
    this._cgView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._cgT = play ? 0 : v.dur;
    this._cgKey = stateKey(state || {});
    this._cgSent = false;
    if (!play) this._cgSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() {
    return !!this._cgView && this._cgT < this._cgView.dur;
  }

  heroPoint() {
    const h = this._cgLay && this._cgLay.hero;
    return h ? { x: h.x, y: h.y } : { x: 210, y: 200 };
  }

  update(d) {
    if (!this._cgView || this._cgT >= this._cgView.dur) return;
    this._cgT = Math.min(this._cgView.dur, this._cgT + d);
    if (this._cgT >= this._cgView.dur) this._cgSettle();
  }

  _cgSettle() {
    if (this._cgSent || this._cgKey == null) return;
    this._cgSent = true;
    emitState(this, this._cgKey);
  }

  _cgLayout() {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const need = Math.ceil((13.5 * 680) / Math.max(200, shownW));
    if (narrow) {
      const px = Math.min(24, Math.max(20, need));
      return {
        narrow,
        px,
        workPx: Math.min(22, Math.max(19, need - 1)),
        stage: { x: 12, y: 10, w: 656, h: 256 },
        work: { x: 12, y: 274, w: 656, h: 146 },
        strip: { x: 12, y: 428, w: 656, h: 82 },
        hero: null,
      };
    }
    const px = Math.min(18, Math.max(15, need));
    return {
      narrow,
      px,
      workPx: Math.min(17, Math.max(15, need)),
      stage: { x: 14, y: 12, w: 386, h: 386 },
      work: { x: 410, y: 12, w: 256, h: 386 },
      strip: { x: 14, y: 408, w: 652, h: 100 },
      hero: null,
    };
  }

  draw(ctx, c) {
    const v = this._cgView;
    const u = v.dur > 0 ? Math.min(1, this._cgT / v.dur) : 1;
    const Ly = this._cgLayout();
    this._cgLay = Ly;

    drawBackdrop(ctx, c, 'dots');
    this._drawStage(ctx, c, v, Ly, u);
    this._drawWorkCard(ctx, c, v, Ly, u);
    this._drawStrip(ctx, c, v, Ly, u);
  }

  // -- Zone 1: Concrete tactile hero stage ---------------------------------------------------

  _drawStage(ctx, c, v, Ly, u) {
    const { stage } = Ly;
    drawSheetCard(ctx, c, stage.x, stage.y, stage.w, stage.h, 16, c.bgSurface);

    if (v.ghost) {
      ctx.save();
      rr(ctx, stage.x + 1, stage.y + 1, stage.w - 2, stage.h - 5, 16);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = alpha(c.s5ink, 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // Top parameter chips (measure widths; stack vertically if narrow).
    const chipTopY = stage.y + (Ly.narrow ? 26 : 26);
    const chipSz = Ly.narrow ? Math.max(18, Ly.px - 2) : Math.max(15, Ly.px - 1);
    const p1 = 'Body cell: ' + fmt(v.P.body);
    const p2 = 'Gens: ' + fmt(v.P.gens);
    const w1 = chipSize(ctx, c, p1, chipSz).w;
    const w2 = chipSize(ctx, c, p2, chipSz).w;
    const availW = stage.w - 24;
    const x0 = stage.x + 12;
    let bodyTop;
    if (w1 + w2 + 8 <= availW) {
      pill(ctx, c, p1, x0, chipTopY, { bg: v.changed?.body ? c.s5ink : c.s1, size: chipSz, align: 'left' });
      pill(ctx, c, p2, x0 + w1 + 8, chipTopY, { bg: v.changed?.gens ? c.s5ink : c.s2, size: chipSz, align: 'left' });
      bodyTop = chipTopY + chipSz + 10;
    } else {
      pill(ctx, c, p1, x0, chipTopY, { bg: v.changed?.body ? c.s5ink : c.s1, size: chipSz, align: 'left' });
      pill(ctx, c, p2, x0, chipTopY + chipSz + 10, { bg: v.changed?.gens ? c.s5ink : c.s2, size: chipSz, align: 'left' });
      bodyTop = chipTopY + (chipSz + 10) * 2 + 4;
    }

    // Recessed lab bay inside the stage.
    const bay = {
      x: stage.x + 10,
      y: bodyTop,
      w: stage.w - 20,
      h: stage.y + stage.h - 14 - bodyTop,
    };
    ctx.save();
    rr(ctx, bay.x, bay.y, bay.w, bay.h, 12);
    ctx.fillStyle = mix(c.bgSurface, c.raised, 0.55);
    ctx.fill();
    ctx.restore();

    // Dispatch stage diagram by active step.
    if (!v.draw) {
      this._drawSetupCells(ctx, c, v, Ly, bay);
    } else if (S1M.has(v.draw)) {
      this._drawMeiosisStage(ctx, c, v, Ly, bay, u);
    } else if (S2M.has(v.draw)) {
      this._drawGenerationsStage(ctx, c, v, Ly, bay, u);
    } else {
      this._drawCompareStage(ctx, c, v, Ly, bay, u);
    }
  }

  /** Setup-only stage (start / s1 with no method): diploid body cell + dashed empty gamete ring (zero answer leak). */
  _drawSetupCells(ctx, c, v, Ly, bay) {
    const cy = bay.y + bay.h * 0.5;
    const rMain = Math.min(bay.h * 0.34, bay.w * 0.19, 68);
    const leftX = bay.x + bay.w * 0.28;
    const rightX = bay.x + bay.w * 0.72;
    const colBody = v.ghost ? c.s5ink : c.s1;

    drawShadow(ctx, c, leftX, cy + rMain + 8, rMain * 0.85, 6, 0.7);
    drawCellDish(ctx, c, leftX, cy, rMain, colBody, false, Math.min(7, v.P.body / 2), true);

    // Arrow from diploid body cell to unknown gamete.
    drawFlowArrow(ctx, c, leftX + rMain + 12, rightX - rMain - 12, cy, c.label, 'meiosis', Ly.narrow ? 17 : 14, 1);

    // Dashed empty gamete placeholder.
    ctx.save();
    ctx.beginPath();
    ctx.arc(rightX, cy, rMain * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = alpha(c.s3, 0.1);
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = alpha(c.stroke, 0.85);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = font(c, 800, Math.round(rMain * 0.75), true);
    ctx.fillStyle = alpha(c.label, 0.55);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', rightX, cy + 2);
    ctx.restore();

    // Backed caption pills below each cell.
    const capY = Math.min(bay.y + bay.h - 16, cy + rMain + 22);
    const lblSz = Ly.narrow ? Math.max(18, Ly.px - 3) : Math.max(14, Ly.px - 2);
    drawPillLabel(ctx, c, 'diploid ' + fmt(v.P.body), leftX, capY, lblSz, colBody, bay.x + 6, bay.x + bay.w - 6);
    drawPillLabel(ctx, c, 'gamete ?', rightX, capY, lblSz, c.label, bay.x + 6, bay.x + bay.w - 6, true);
    Ly.hero = { x: rightX, y: cy };
  }

  /** Step 1 stage: diploid body cell dividing by meiosis into haploid gamete (or trap claim + dashed true outline). */
  _drawMeiosisStage(ctx, c, v, Ly, bay, u) {
    const pSplit = v.dur > 0 ? clamp01((u - 0.08) / 0.52) : 1;
    const pLate = v.dur > 0 ? clamp01((u - 0.68) / 0.24) : 1;
    const cy = bay.y + bay.h * 0.52;
    const rBase = Math.min(bay.h * 0.30, bay.w * 0.17, 58);
    const leftX = bay.x + bay.w * 0.25;
    const rightX = bay.x + bay.w * 0.72;
    const wif = !!v.ghost;
    const colBody = wif ? c.s5ink : c.s1;
    const colRight = wif ? c.s5ink : c.s3;

    // Left: diploid body cell.
    drawShadow(ctx, c, leftX, cy + rBase + 7, rBase * 0.85, 5, 0.7);
    drawCellDish(ctx, c, leftX, cy, rBase, colBody, false, Math.min(7, v.P.body / 2), true);

    // Arrow between body cell and gamete.
    drawFlowArrow(ctx, c, leftX + rBase + 10, rightX - rBase - 14, cy, v.wrong ? c.bad : colRight, 'meiosis', Ly.narrow ? 16 : 14, pSplit);

    // Right: claimed gamete radius scales proportionally to claim.gamete vs body.
    const ratio = clamp(v.claim.gamete / v.P.body, 0.45, 1.38);
    const rClaim = rBase * Math.sqrt(ratio) * outBack(pSplit);
    const rTrue = rBase * Math.sqrt(0.5);

    // What-if original ghost outline (drawn BEFORE active bars/labels).
    if (v.ghost) {
      const gR = rBase * Math.sqrt(clamp(v.ghost.t.gamete / v.P.body, 0.3, 1.25));
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = alpha(c.label, 0.8);
      ctx.beginPath();
      ctx.arc(rightX, cy, gR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (pSplit > 0.02) {
      drawShadow(ctx, c, rightX, cy + Math.max(rClaim, rTrue) + 7, Math.max(rClaim, rTrue) * 0.85, 5, 0.65);
      if (v.wrong) {
        // Draw bloated/overloaded trap cell with strictly clipped hatched error region.
        drawCellDish(ctx, c, rightX, cy, rClaim, c.bad, true, Math.min(8, Math.round(v.claim.gamete / 2)), false);
        // Overlay dashed true haploid cell outline inside it.
        if (pLate > 0) {
          ctx.save();
          ctx.globalAlpha *= pLate;
          ctx.beginPath();
          ctx.arc(rightX, cy, rTrue, 0, Math.PI * 2);
          ctx.fillStyle = alpha(c.bgSurface, 0.55);
          ctx.fill();
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = c.label;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        drawCellDish(ctx, c, rightX, cy, rClaim, colRight, false, Math.min(7, v.truth.gamete), false);
        if (!wif && pLate >= 1) {
          sparkle(ctx, rightX + rClaim + 6, cy - rClaim * 0.6, 8, c.s2);
          sparkle(ctx, rightX - rClaim - 4, cy - rClaim * 0.8, 6, c.s3);
        }
      }
    }

    // What-if method comparison outline.
    if (v.cmp && v.cmp.method && v.cmp.step === 's1') {
      const cmR = rBase * Math.sqrt(clamp(v.cmp.t.gamete / v.P.body, 0.45, 1.38));
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = c.s5ink;
      ctx.beginPath();
      ctx.arc(rightX, cy, cmR + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Labels drawn LAST with solid backing pills.
    const lblSz = Ly.narrow ? Math.max(17, Ly.px - 3) : Math.max(14, Ly.px - 2);
    const topY = bay.y + 18;
    const botY = bay.y + bay.h - 16;
    drawPillLabel(ctx, c, 'body: ' + fmt(v.P.body), leftX, botY, lblSz, colBody, bay.x + 6, bay.x + bay.w - 6);
    if (pLate > 0) {
      ctx.save();
      ctx.globalAlpha *= pLate;
      if (v.wrong) {
        drawPillLabel(ctx, c, 'claim: ' + fmt(v.claim.gamete), rightX, botY, lblSz, c.bad, bay.x + 6, bay.x + bay.w - 6);
        drawPillLabel(ctx, c, 'true ' + fmt(v.truth.gamete), rightX, topY, lblSz, c.label, bay.x + 6, bay.x + bay.w - 6, true);
      } else {
        drawPillLabel(ctx, c, 'gamete: ' + fmt(v.truth.gamete), rightX, botY, lblSz, colRight, bay.x + 6, bay.x + bay.w - 6);
        if (v.ghost) {
          const origLbl = Ly.narrow ? 'orig ' + fmt(v.ghost.t.gamete) : 'orig (dashed) ' + fmt(v.ghost.t.gamete);
          drawPillLabel(ctx, c, origLbl, rightX, topY, lblSz - 1, c.label, bay.x + 6, bay.x + bay.w - 6, true);
        }
      }
      ctx.restore();
    }
    Ly.hero = { x: rightX, y: cy };
  }

  /** Step 2 stage: generation columns G0..G{gens} without meiosis (dynamic y-scale, hatched trap bars, dashed true outline). */
  _drawGenerationsStage(ctx, c, v, Ly, bay, u) {
    const gens = v.P.gens;
    const count = gens + 1; // G0 .. G{gens}
    const trueVals = [];
    const claimVals = [];
    for (let g = 0; g <= gens; g++) {
      trueVals.push(v.P.body * Math.pow(2, g));
      if (v.draw === 'addBodyEachGen') {
        claimVals.push(v.P.body + g * v.P.body);
      } else if (v.draw === 'doubleOnceThenStay') {
        claimVals.push(g === 0 ? v.P.body : 2 * v.P.body);
      } else {
        claimVals.push(v.P.body * Math.pow(2, g));
      }
    }
    const ghostVals = [];
    if (v.ghost) {
      for (let g = 0; g <= v.ghost.P.gens; g++) {
        ghostVals.push(v.ghost.P.body * Math.pow(2, g));
      }
    }
    const maxVal = Math.max(
      1,
      ...trueVals,
      ...claimVals,
      ...(ghostVals.length ? ghostVals : [0]),
    );

    const floorY = bay.y + bay.h - (Ly.narrow ? 30 : 32);
    const topLim = bay.y + (v.wrong || v.ghost ? (Ly.narrow ? 54 : 58) : 28);
    const chartH = Math.max(48, floorY - topLim);
    const padL = 16;
    const padR = 16;
    const usableW = bay.w - padL - padR;
    const stepX = usableW / count;
    const barW = clamp(stepX * 0.56, 26, Ly.narrow ? 68 : 48);
    const wif = !!v.ghost;

    // Subtle floor line.
    ctx.save();
    ctx.fillStyle = c.stroke;
    ctx.fillRect(bay.x + 10, floorY, bay.w - 20, 2.5);
    ctx.restore();

    const pLate = v.dur > 0 ? clamp01((u - 0.72) / 0.22) : 1;

    // Draw dashed ghost bars for what-if original world BEFORE active bars/labels.
    if (v.ghost) {
      const gCount = Math.min(count, ghostVals.length);
      for (let g = 0; g < gCount; g++) {
        const cx = bay.x + padL + stepX * (g + 0.5);
        const h = Math.max(8, (ghostVals[g] / maxVal) * chartH);
        drawDashedBar(ctx, c, cx - barW / 2 - 3, floorY - h, barW + 6, h, alpha(c.label, 0.75));
      }
    }

    // Draw active generation bars.
    for (let g = 0; g < count; g++) {
      const cx = bay.x + padL + stepX * (g + 0.5);
      const val = claimVals[g];
      const pBar = v.dur > 0
        ? clamp01((u - (0.06 + (0.6 * g) / count)) / (0.6 / count + 0.12))
        : 1;
      const h = Math.max(10, (val / maxVal) * chartH) * easeOut(pBar);
      const isTrapBar = v.wrong && g > 0;
      const col = g === 0
        ? (wif ? c.s5ink : c.s1)
        : isTrapBar
          ? c.bad
          : (wif ? c.s5ink : (g === gens ? c.s3 : c.s2));

      drawShadow(ctx, c, cx, floorY + 2, barW * 0.52, 4, 0.55);
      if (h > 2) {
        drawSolidBar(ctx, c, cx - barW / 2, floorY - h, barW, h, col, isTrapBar);
      }

      // If trap, draw dashed true height outline above the final bar (and intermediate mismatched bars).
      if (v.wrong && g > 0 && trueVals[g] > val && pLate > 0) {
        const hTrue = Math.max(10, (trueVals[g] / maxVal) * chartH);
        ctx.save();
        ctx.globalAlpha *= pLate;
        drawDashedBar(ctx, c, cx - barW / 2, floorY - hTrue, barW, hTrue - h, c.label);
        ctx.restore();
      }

      // Generation tick label on floor (skip if crowded, though count <= 5 so always >= 50px).
      ctx.save();
      ctx.font = font(c, 800, Ly.narrow ? Math.max(17, Ly.px - 4) : Math.max(14, Ly.px - 2), true);
      ctx.fillStyle = c.label;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('G' + g, cx, floorY + 6);
      ctx.restore();

      // Top value label with solid backing pill (drawn last for this column).
      if (pBar > 0.75) {
        const valSz = Ly.narrow ? Math.max(16, Ly.px - 5) : Math.max(13, Ly.px - 3);
        const hFull = Math.max(10, (val / maxVal) * chartH);
        drawPillLabel(
          ctx, c, fmt(val), cx, floorY - hFull - 12, valSz,
          isTrapBar ? c.bad : (wif ? c.s5ink : c.label),
          bay.x + 6, bay.x + bay.w - 6, false, true,
        );
      }
    }

    // Highlight final generation truth badge if trap, or sparkle if right.
    const lastCx = bay.x + padL + stepX * (gens + 0.5);
    const lastTrueH = Math.max(10, (trueVals[gens] / maxVal) * chartH);
    const badgeSz = Ly.narrow ? Math.max(16, Ly.px - 4) : Math.max(13, Ly.px - 2);
    if (v.wrong && pLate > 0) {
      ctx.save();
      ctx.globalAlpha *= pLate;
      drawPillLabel(
        ctx, c, 'true ' + fmt(v.truth.noMeiosis), lastCx, Math.max(bay.y + 15, floorY - lastTrueH - 14),
        badgeSz, c.label, bay.x + 6, bay.x + bay.w - 6, true,
      );
      ctx.restore();
    } else if (!wif && RIGHT_SET.has(v.draw) && pLate >= 1) {
      sparkle(ctx, lastCx + barW / 2 + 5, floorY - lastTrueH - 4, 8, c.s2);
    } else if (v.ghost) {
      const origLbl = Ly.narrow ? 'orig ' + fmt(v.ghost.t.noMeiosis) : 'orig (dashed) ' + fmt(v.ghost.t.noMeiosis);
      drawPillLabel(ctx, c, origLbl, bay.x + bay.w * 0.5, bay.y + 15, badgeSz, c.label, bay.x + 6, bay.x + bay.w - 6, true);
    }

    // What-if method comparison outline on final bar.
    if (v.cmp && v.cmp.method && v.cmp.step === 's2') {
      const cmH = Math.max(10, (v.cmp.t.noMeiosis / maxVal) * chartH);
      drawDashedBar(ctx, c, lastCx - barW / 2 - 4, floorY - cmH, barW + 8, cmH, c.s5ink);
    }

    Ly.hero = { x: lastCx, y: floorY - lastTrueH };
  }

  /** Step 3 stage: side-by-side No-meiosis (G{gens}) vs With-meiosis (normal diploid) with excess bracket. */
  _drawCompareStage(ctx, c, v, Ly, bay, u) {
    const t = v.truth;
    const cl = v.claim;
    const wif = !!v.ghost;
    const maxVal = Math.max(1, t.noMeiosis, v.ghost ? v.ghost.t.noMeiosis : 0);

    const floorY = bay.y + bay.h - (Ly.narrow ? 30 : 32);
    const topLim = bay.y + (v.ghost ? (Ly.narrow ? 56 : 58) : 28);
    const chartH = Math.max(48, floorY - topLim);
    const barW = Ly.narrow ? 72 : 58;
    const leftX = bay.x + bay.w * 0.30;
    const rightX = bay.x + bay.w * 0.72;

    const pL = v.dur > 0 ? clamp01((u - 0.08) / 0.34) : 1;
    const pB = v.dur > 0 ? clamp01((u - 0.44) / 0.30) : 1;
    const pT = v.dur > 0 ? clamp01((u - 0.76) / 0.18) : 1;

    ctx.save();
    ctx.fillStyle = c.stroke;
    ctx.fillRect(bay.x + 10, floorY, bay.w - 20, 2.5);
    ctx.restore();

    const hNoM = Math.max(24, (t.noMeiosis / maxVal) * chartH);
    const hNorm = Math.max(14, (t.normalDiploid / maxVal) * chartH);
    const topNoM = floorY - hNoM;
    const topNorm = floorY - hNorm;

    // Ghost original outlines first (before active bars/labels).
    if (v.ghost) {
      const ghNoM = Math.max(12, (v.ghost.t.noMeiosis / maxVal) * chartH);
      const ghNorm = Math.max(10, (v.ghost.t.normalDiploid / maxVal) * chartH);
      drawDashedBar(ctx, c, leftX - barW / 2 - 4, floorY - ghNoM, barW + 8, ghNoM, alpha(c.label, 0.78));
      drawDashedBar(ctx, c, rightX - barW / 2 - 4, floorY - ghNorm, barW + 8, ghNorm, alpha(c.label, 0.78));
    }

    // Active bars.
    drawShadow(ctx, c, leftX, floorY + 2, barW * 0.55, 4, 0.6);
    drawShadow(ctx, c, rightX, floorY + 2, barW * 0.55, 4, 0.6);
    drawSolidBar(ctx, c, leftX - barW / 2, topNoM, barW, hNoM, wif ? c.s5ink : c.s2, false);
    drawSolidBar(ctx, c, rightX - barW / 2, topNorm, barW, hNorm, wif ? c.s5ink : c.s1, false);

    // Reference dashed line from normal diploid top across the corridor to the No-meiosis bar.
    const corrL = leftX + barW / 2 + 4;
    const corrR = rightX - barW / 2 - 4;
    const corrCx = (corrL + corrR) / 2;
    drawDashLine(ctx, corrR, corrL, topNorm, c.label, pL);

    const isRight = v.draw === 'subtractRestoredDiploid';
    const lblSz = Ly.narrow ? Math.max(16, Ly.px - 4) : Math.max(13, Ly.px - 2);

    if (isRight) {
      // Green excess bracket on the right edge of the No-meiosis bar.
      const brX = leftX + barW / 2 + 10;
      drawBracket(ctx, brX, topNorm, topNoM, 1, wif ? c.s5ink : c.s3, false, pB);
      if (pT > 0) {
        ctx.save();
        ctx.globalAlpha *= pT;
        drawPillLabel(
          ctx, c, 'extra ' + fmt(t.extra), corrCx, (topNoM + topNorm) / 2,
          lblSz, wif ? c.s5ink : c.s3, bay.x + 6, bay.x + bay.w - 6,
        );
        ctx.restore();
      }
      if (!wif && pT >= 1) {
        sparkle(ctx, brX + 8, topNoM + 4, 8, c.s2);
      }
      Ly.hero = { x: brX, y: (topNoM + topNorm) / 2 };
    } else {
      // Trap reference level on No-meiosis bar (gamete level or previous-gen level).
      const refVal = v.draw === 'subtractOneGamete' ? t.gamete : t.prevGen;
      const refY = floorY - Math.max(8, (refVal / maxVal) * chartH);
      const yA = refY - (refY - topNoM) * pB;

      // Strictly clipped hatched --sim-bad region on the No-meiosis bar showing claimed excess.
      if (pB > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(leftX - barW / 2, yA, barW, refY - yA);
        ctx.clip();
        ctx.fillStyle = alpha(c.bad, 0.35);
        ctx.fillRect(leftX - barW / 2, yA, barW, refY - yA);
        hatch(ctx, c.bad, leftX - barW / 2, yA, barW, refY - yA, 8);
        ctx.restore();
      }

      // Red claimed bracket on left of No-meiosis bar + dashed true bracket on right.
      const lBrX = leftX - barW / 2 - 10;
      const rBrX = leftX + barW / 2 + 10;
      drawBracket(ctx, lBrX, refY, topNoM, -1, c.bad, false, pB);
      drawBracket(ctx, rBrX, topNorm, topNoM, 1, c.label, true, pT);

      if (pT > 0) {
        ctx.save();
        ctx.globalAlpha *= pT;
        drawPillLabel(
          ctx, c, 'claim ' + fmt(cl.extra), corrCx, topNoM + 16,
          lblSz, c.bad, bay.x + 6, bay.x + bay.w - 6,
        );
        drawPillLabel(
          ctx, c, 'true ' + fmt(t.extra), corrCx, Math.min(topNorm - 14, (topNoM + topNorm) / 2 + 24),
          lblSz, c.label, bay.x + 6, bay.x + bay.w - 6, true,
        );
        ctx.restore();
      }
      Ly.hero = { x: lBrX, y: (refY + topNoM) / 2 };
    }

    // What-if orig label at top if ghost active.
    if (v.ghost) {
      const origLbl = Ly.narrow ? 'orig ' + fmt(v.ghost.t.extra) : 'orig (dashed) ' + fmt(v.ghost.t.extra);
      drawPillLabel(ctx, c, origLbl, bay.x + bay.w * 0.5, bay.y + 15, lblSz, c.label, bay.x + 6, bay.x + bay.w - 6, true);
    }

    // Bar value labels & floor names (drawn LAST).
    drawPillLabel(ctx, c, fmt(t.noMeiosis), leftX, topNoM - 12, lblSz, wif ? c.s5ink : c.label, bay.x + 6, bay.x + bay.w - 6, false, true);
    drawPillLabel(ctx, c, fmt(t.normalDiploid), rightX, topNorm - 12, lblSz, wif ? c.s5ink : c.label, bay.x + 6, bay.x + bay.w - 6, false, true);

    ctx.save();
    ctx.font = font(c, 800, Ly.narrow ? Math.max(16, Ly.px - 4) : Math.max(13, Ly.px - 2), true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('No meiosis', leftX, floorY + 6);
    ctx.fillText('With meiosis', rightX, floorY + 6);
    ctx.restore();
  }

  // -- Zone 2: Rimmed lab working card with 3D numbered step badges --------------------------

  _drawWorkCard(ctx, c, v, Ly, u) {
    const { x, y, w, h } = Ly.work;
    const accent = v.ghost ? c.s5ink : v.wrong ? c.bad : v.method ? c.s3 : c.s1;
    drawSheetCard(ctx, c, x, y, w, h, 16, c.bgSurface);

    const headH = Ly.narrow ? 28 : 28;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, headH);
    ctx.clip();
    rr(ctx, x + 2, y + 2, w - 4, headH + 12, 14);
    ctx.fillStyle = mix(c.bgSurface, accent, 0.2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = darken(accent, 0.12);
    ctx.fillRect(x + 12, y + headH, w - 24, 2.5);

    ctx.font = font(c, 800, Math.max(14, Ly.workPx - 2), true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const title = w < 200 ? 'working' : 'lab working';
    ctx.fillText(title, x + 14, y + headH / 2 + 1);

    let rows = rowsOf(v);
    const size = Ly.workPx;
    const bub = Ly.narrow ? 14 : 13;
    const padX = 10 + bub * 2 + 18;
    const maxW = w - padX - 14;
    const bodyTop = y + headH + 8;
    const avail = y + h - 10 - bodyTop;

    ctx.save();
    ctx.font = font(c, 800, size);
    const lineH = size + 4;
    let rowPad = Ly.narrow ? 4 : 6;
    let gap = Ly.narrow ? 4 : 6;
    const measure = () => {
      for (const r of rows) {
        r.lines = wrap(ctx, r.t, maxW);
        r.h = r.lines.length * lineH + rowPad;
      }
    };
    measure();
    const total = (list) => list.reduce((s, r) => s + r.h + gap, 0) - gap;
    if (total(rows) > avail) {
      rowPad = 2;
      gap = 3;
      measure();
    }
    while (rows.length > 1 && total(rows) > avail) {
      const low = Math.min(...rows.map((r) => r.prio));
      let j = rows.length - 1;
      while (rows[j].prio !== low) j--;
      rows = rows.filter((_, i) => i !== j);
    }

    let yy = bodyTop + Math.max(0, (avail - total(rows)) / 2);
    const n = rows.length;
    const playing = v.dur > 0 && u < 1;
    let stepNum = 1;
    rows.forEach((r, i) => {
      const a = playing ? clamp01((u - (0.16 + (0.62 * i) / n)) / 0.14) : 1;
      const num = r.k === 'true' ? null : stepNum++;
      if (a > 0) {
        drawWorkRow(ctx, c, r, num, x + 10, yy, w - 20, x + padX, size, lineH, rowPad, bub, !!v.ghost, a);
      }
      yy += r.h + gap;
    });
    ctx.restore();
  }

  // -- Zone 3: Bottom comparison strip -------------------------------------------------------

  _drawStrip(ctx, c, v, Ly, u) {
    const { x, y, w, h } = Ly.strip;
    drawSheetCard(ctx, c, x, y, w, h, 14, c.bgSurface);

    const lblSz = Ly.narrow ? Math.max(17, Ly.px - 4) : Math.max(14, Ly.px - 2);
    const trackX = x + 16;
    const trackW = w - 32;
    const trackH = Ly.narrow ? 24 : 28;
    const trackY = y + h - trackH - 14;
    const wif = !!v.ghost;
    const pBar = v.dur > 0 ? easeOut(clamp01((u - 0.15) / 0.65)) : 1;

    // Header text for the comparison strip.
    let stripTitle = 'Chromosome scale (diploid body cell)';
    let activeVal = v.P.body;
    let trueVal = v.P.body;
    let baseVal = v.P.body;
    let ghostVal = v.ghost ? v.ghost.P.body : null;

    if (S1M.has(v.draw)) {
      stripTitle = 'Gamete vs diploid body cell';
      activeVal = v.claim.gamete;
      trueVal = v.truth.gamete;
      baseVal = v.P.body;
      ghostVal = v.ghost ? v.ghost.t.gamete : null;
    } else if (S2M.has(v.draw)) {
      stripTitle = 'After ' + v.P.gens + ' gens without meiosis';
      activeVal = v.claim.noMeiosis;
      trueVal = v.truth.noMeiosis;
      baseVal = v.P.body;
      ghostVal = v.ghost ? v.ghost.t.noMeiosis : null;
    } else if (S3M.has(v.draw)) {
      stripTitle = 'Extra chromosomes above normal diploid';
      activeVal = v.claim.extra;
      trueVal = v.truth.extra;
      baseVal = v.truth.normalDiploid;
      ghostVal = v.ghost ? v.ghost.t.extra : null;
    }

    ctx.save();
    ctx.font = font(c, 800, lblSz, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(stripTitle, trackX, y + 10);
    ctx.restore();

    // Recessed track background.
    ctx.save();
    rr(ctx, trackX, trackY, trackW, trackH, 9);
    ctx.fillStyle = mix(c.bgSurface, c.raised, 0.7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    ctx.restore();

    const maxScale = Math.max(1, activeVal, trueVal, baseVal, ghostVal || 0);
    const wOf = (val) => clamp((val / maxScale) * trackW, 8, trackW);

    // Dashed original world ghost track (drawn BEFORE active fill & text).
    if (ghostVal != null) {
      const gw = wOf(ghostVal);
      ctx.save();
      rr(ctx, trackX, trackY - 3, gw, trackH + 6, 9);
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = alpha(c.label, 0.85);
      ctx.stroke();
      ctx.restore();
    }

    // Active bar fill.
    const actW = wOf(activeVal) * pBar;
    const fillCol = !v.draw
      ? (wif ? c.s5ink : c.s1)
      : v.wrong
        ? c.bad
        : (wif ? c.s5ink : c.s3);

    if (actW > 2) {
      ctx.save();
      rr(ctx, trackX, trackY, actW, trackH, 9);
      ctx.fillStyle = fillCol;
      ctx.fill();
      if (v.wrong) {
        ctx.save();
        rr(ctx, trackX, trackY, actW, trackH, 9);
        ctx.clip();
        hatch(ctx, darken(c.bad, 0.35), trackX, trackY, actW, trackH, 8);
        ctx.restore();
      }
      rr(ctx, trackX, trackY, actW, trackH, 9);
      ctx.lineWidth = 2;
      ctx.strokeStyle = darken(fillCol, 0.32);
      ctx.stroke();
      ctx.restore();
    }

    // If trap, draw dashed true target marker on the strip.
    if (v.wrong && pBar > 0.5) {
      const tw = wOf(trueVal);
      ctx.save();
      rr(ctx, trackX, trackY, tw, trackH, 9);
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = c.label;
      ctx.stroke();
      ctx.restore();
    }

    // Right-clamped summary pill in strip header (strictly inside boxRight - 6).
    const rightTxt = !v.draw
      ? 'body ' + fmt(v.P.body)
      : v.wrong
        ? 'claim ' + fmt(activeVal) + '  |  true ' + fmt(trueVal)
        : v.ghost
          ? (Ly.narrow ? 'now ' + fmt(activeVal) + ' (orig ' + fmt(ghostVal) + ')' : 'now ' + fmt(activeVal) + ' | orig (dashed) ' + fmt(ghostVal))
          : 'result ' + fmt(trueVal);
    ctx.save();
    ctx.font = font(c, 800, lblSz - 1, true);
    const rtw = ctx.measureText(rightTxt).width;
    const titleW = ctx.measureText(stripTitle).width;
    const boxRight = x + w - 12;
    if (trackX + titleW + 14 + rtw <= boxRight) {
      ctx.fillStyle = v.wrong ? c.bad : (wif ? c.s5ink : c.label);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(rightTxt, boxRight, y + 10);
    }
    ctx.restore();
  }
}

// -- Drawing helpers -------------------------------------------------------------------------

function drawSheetCard(ctx, c, x, y, w, h, r, fill) {
  ctx.save();
  rr(ctx, x, y + 4, w, h - 2, r);
  ctx.fillStyle = mix(fill, c.stroke, 0.52);
  ctx.fill();
  rr(ctx, x, y, w, h - 3, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = c.stroke;
  ctx.stroke();
  ctx.restore();
}

/** Tactile cell dish with nucleus ring and stylized chromosome rods (paired if diploid, single if haploid). */
function drawCellDish(ctx, c, cx, cy, r, col, isBad, rodPairs, paired) {
  if (r < 4) return;
  const rim = darken(col, 0.36);
  ctx.save();
  // Outer cell membrane.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = mix(c.bgSurface, col, 0.24);
  ctx.fill();

  if (isBad) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    hatch(ctx, alpha(c.bad, 0.45), cx - r, cy - r, r * 2, r * 2, 9);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = rim;
  ctx.stroke();

  // Inner nucleus ring.
  const rn = r * 0.66;
  ctx.beginPath();
  ctx.arc(cx, cy, rn, 0, Math.PI * 2);
  ctx.fillStyle = mix(c.bgSurface, col, 0.12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(rim, 0.55);
  ctx.stroke();

  // Chromosome rods arranged neatly inside nucleus.
  const nRods = clamp(Math.round(rodPairs), 2, 7);
  const rodLen = clamp(rn * 0.42, 7, 16);
  const spread = rn * 0.52;
  for (let i = 0; i < nRods; i++) {
    const ang = (Math.PI * 2 * i) / nRods - Math.PI / 2;
    const rx = cx + Math.cos(ang) * spread;
    const ry = cy + Math.sin(ang) * spread;
    drawRod(ctx, rx, ry, rodLen, ang + 0.5, col, rim);
    if (paired) {
      drawRod(ctx, rx + Math.cos(ang + 1.57) * 5, ry + Math.sin(ang + 1.57) * 5, rodLen, ang + 0.5, lighten(col, 0.18), rim);
    }
  }
  ctx.restore();
}

function drawRod(ctx, x, y, len, ang, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  rr(ctx, -2.5, -len / 2, 5, len, 2.5);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawFlowArrow(ctx, c, x0, x1, y, col, label, sz, p) {
  if (p <= 0 || x1 <= x0 + 8) return;
  const xm = x0 + (x1 - x0) * easeOut(p);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(xm, y);
  ctx.stroke();
  if (p > 0.3) {
    ctx.beginPath();
    ctx.moveTo(xm, y);
    ctx.lineTo(xm - 9, y - 6);
    ctx.lineTo(xm - 9, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  if (label) {
    ctx.font = font(c, 800, sz, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, (x0 + x1) / 2, y - 9);
  }
  ctx.restore();
}

function drawSolidBar(ctx, c, x, y, w, h, col, isBad) {
  const rim = darken(col, 0.36);
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.fillStyle = darken(col, 0.16);
  ctx.fillRect(x + w * 0.65, y, w * 0.35, h);
  if (isBad) {
    hatch(ctx, rim, x, y, w, h, 8);
  }
  ctx.restore();
  rr(ctx, x, y, w, h, 8);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.restore();
}

function drawDashedBar(ctx, c, x, y, w, h, col) {
  if (h <= 1) return;
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = alpha(col, 0.08);
  ctx.fill();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.restore();
}

function drawDashLine(ctx, x0, x1, y, col, p) {
  if (p <= 0) return;
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + (x1 - x0) * p, y);
  ctx.stroke();
  ctx.restore();
}

function drawBracket(ctx, x, y0, y1, dir, col, dashed, p) {
  if (p <= 0) return;
  const yt = y0 + (y1 - y0) * p;
  const tick = 7 * -dir;
  ctx.save();
  if (dashed) ctx.setLineDash([6, 4]);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + tick, y0);
  ctx.lineTo(x, y0);
  ctx.lineTo(x, yt);
  ctx.lineTo(x + tick, yt);
  ctx.stroke();
  ctx.restore();
}

/** Backed overlay pill label, clamped strictly within [minX, maxX]. */
function drawPillLabel(ctx, c, text, cx, cy, size, col, minX, maxX, dashed = false, plainBg = false) {
  ctx.save();
  ctx.font = font(c, 800, size, true);
  const tw = ctx.measureText(text).width;
  const padX = 8;
  const w = tw + padX * 2;
  const h = size + 8;
  const x0 = clamp(cx - w / 2, minX, maxX - w);
  const y0 = cy - h / 2;

  rr(ctx, x0, y0, w, h, h / 2);
  ctx.fillStyle = plainBg ? alpha(c.bgSurface, 0.92) : (dashed ? alpha(c.bgSurface, 0.94) : mix(c.bgSurface, col, 0.2));
  ctx.fill();
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = plainBg ? alpha(c.stroke, 0.25) : col;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x0 + w / 2, y0 + h / 2 + 1);
  ctx.restore();
}

function drawWorkRow(ctx, c, r, num, x, y, w, textX, size, lineH, rowPad, bub, wif, a) {
  const badgeCol = {
    body: c.s1, gen: c.s1, good: c.s3, bad: c.bad, cmp: c.s5ink, given: c.s1,
  }[r.k] || c.s1;
  ctx.save();
  ctx.globalAlpha *= a;

  if (r.k === 'true') {
    rr(ctx, x, y, w, r.h, 10);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.label;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (r.hi || r.k === 'cmp') {
    const hc = wif ? c.s5ink : badgeCol;
    rr(ctx, x, y, w, r.h, 10);
    ctx.fillStyle = mix(c.bgSurface, hc, 0.18);
    ctx.fill();
  }

  const bx = x + 6 + bub;
  const by = y + rowPad / 2 + lineH / 2;
  if (r.k === 'true') {
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.label;
    ctx.beginPath();
    ctx.arc(bx, by, bub - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const bc = wif && r.k !== 'bad' ? c.s5ink : badgeCol;
    ctx.beginPath();
    ctx.arc(bx, by + 2, bub, 0, Math.PI * 2);
    ctx.fillStyle = darken(bc, 0.36);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, bub, 0, Math.PI * 2);
    ctx.fillStyle = bc;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = darken(bc, 0.36);
    ctx.stroke();
    ctx.font = font(c, 800, Math.max(13, size - 3), true);
    ctx.fillStyle = inkOn(c, bc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), bx, by + 1);
  }

  ctx.font = font(c, 800, size);
  ctx.fillStyle = wif ? c.s5ink : c.label;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  r.lines.forEach((l, k) => ctx.fillText(l, textX, by + k * lineH + 1));
  ctx.restore();
}

/** Strictly clipped diagonal hatch helper with mandatory trailing ctx.beginPath() before ctx.restore(). */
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

function rowsOf(v) {
  const { P, truth: t, claim: c, draw } = v;
  const out = [];
  const add = (text, k, prio = 2, hi = false) => out.push({ t: text, k, prio, hi });
  if (v.cmp && v.cmp.method) {
    const tc = v.cmp.t;
    const s = v.cmp.step;
    add(
      'what if: ' + (s === 's1' ? 'gamete ' + fmt(tc.gamete) : s === 's2' ? 'G' + P.gens + ' ' + fmt(tc.noMeiosis) : 'extra ' + fmt(tc.extra)),
      'cmp', 4, true,
    );
  }
  switch (draw) {
    case 'halveBodyCell':
      add('diploid body = ' + fmt(P.body), 'body', 2);
      add('meiosis: ' + fmt(P.body) + DIV + '2 = ' + fmt(t.gamete), 'good', 3, true);
      break;
    case 'keepFullSet':
      add('claimed gamete = ' + fmt(c.gamete), 'bad', 3);
      add('true: ' + fmt(P.body) + DIV + '2 = ' + fmt(t.gamete), 'true', 3);
      break;
    case 'doubleBodyCell':
      add('claimed: ' + fmt(P.body) + TIMES + '2 = ' + fmt(c.gamete), 'bad', 3);
      add('true: ' + fmt(P.body) + DIV + '2 = ' + fmt(t.gamete), 'true', 3);
      break;
    case 'doubleEachGen':
      add('start G0 = ' + fmt(P.body), 'body', 2);
      add('double ' + P.gens + ' times: ' + fmt(P.body) + TIMES + Math.pow(2, P.gens), 'gen', 3);
      add('G' + P.gens + ' = ' + fmt(t.noMeiosis) + ' chr', 'good', 3, true);
      break;
    case 'addBodyEachGen':
      add('claimed: ' + fmt(P.body) + PLUS + P.gens + TIMES + fmt(P.body) + ' = ' + fmt(c.noMeiosis), 'bad', 3);
      add('true G' + P.gens + ': ' + fmt(P.body) + TIMES + Math.pow(2, P.gens) + ' = ' + fmt(t.noMeiosis), 'true', 3);
      break;
    case 'doubleOnceThenStay':
      add('claimed G' + P.gens + ' = ' + fmt(c.noMeiosis), 'bad', 3);
      add('true G' + P.gens + ': ' + fmt(P.body) + TIMES + Math.pow(2, P.gens) + ' = ' + fmt(t.noMeiosis), 'true', 3);
      break;
    case 'subtractRestoredDiploid':
      add('normal: ' + fmt(t.gamete) + PLUS + fmt(t.gamete) + ' = ' + fmt(t.normalDiploid), 'body', 2);
      add('no meiosis G' + P.gens + ' = ' + fmt(t.noMeiosis), 'gen', 2);
      add('extra = ' + fmt(t.noMeiosis) + MINUS + fmt(t.normalDiploid) + ' = ' + fmt(t.extra), 'good', 3, true);
      break;
    case 'subtractOneGamete':
      add('claimed: ' + fmt(t.noMeiosis) + MINUS + fmt(t.gamete) + ' = ' + fmt(c.extra), 'bad', 3);
      add('true: ' + fmt(t.noMeiosis) + MINUS + fmt(t.normalDiploid) + ' = ' + fmt(t.extra), 'true', 3);
      break;
    case 'subtractPreviousGen':
      add('claimed: ' + fmt(t.noMeiosis) + MINUS + fmt(t.prevGen) + ' = ' + fmt(c.extra), 'bad', 3);
      add('true: ' + fmt(t.noMeiosis) + MINUS + fmt(t.normalDiploid) + ' = ' + fmt(t.extra), 'true', 3);
      break;
    default:
      add('diploid body cell: ' + fmt(P.body) + ' chr', 'given', 3);
      add('track ' + P.gens + ' sexual generations', 'gen', 3);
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
    if (cur && ctx.measureText(tryL).width > maxW) {
      lines.push(cur);
      cur = wd;
    } else {
      cur = tryL;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// -- Pure view builder -----------------------------------------------------------------------

function worldOf(params) {
  const P = { ...ChromosomeGenerationScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(ChromosomeGenerationScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) {
  try {
    return ChromosomeGenerationScene.outcome(p);
  } catch {
    return null;
  }
}

const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) {
    P = worldOf(null);
    truth = safe(P);
  }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && ChromosomeGenerationScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? ChromosomeGenerationScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !RIGHT_SET.has(method);

  let cmp = null;
  let ghost = null;
  const changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && ChromosomeGenerationScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: ChromosomeGenerationScene.METHODS[cs.method].step };
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc) {
      ghost = { P, t: truth };
      for (const k of Object.keys(Pc)) {
        if (Pc[k] !== P[k]) changed[k] = true;
      }
      P = Pc;
      truth = tc;
      cmp = { method: null, P: Pc, t: tc, step: cstep };
    }
  }
  const claim = method ? safe({ ...P, method }) || truth : truth;
  const dur = method ? 2.2 : 0;
  return { P, truth, upTo, method, mstep, shown, solved, draw, claim, wrong, cmp, ghost, changed, dur };
}
