/**
 * SolarArrayProblemScene - q-l02-p01, rooftop solar array: sunlight to daily electricity (decision-problem@1).
 * Sunlight of insolation I W/m² falls on an A m² rooftop solar panel array for h hours a day;
 * the panels convert e% of the incoming sunlight energy into electrical energy.
 * The decision-problem@1 plugin drives it by plain state: applyState({ params, upTo, run, compare, play }).
 *
 * Hero: "Rooftop Solar Array & Energy Flow Stage". Inside a rimmed stage card:
 *   - Top header chips show insolation, panel area, sunlit hours, and efficiency (plus orig dashed chip in what-if).
 *   - Left/center: a radiant Sun beaming angled sunlight rays onto a tilted rooftop array of A distinct 1 m²
 *     photovoltaic tiles mounted on a roof rack.
 *   - Right of the array: a daily energy accumulator column (hourly MJ blocks in s2) feeding into a lab
 *     electrical-output battery / conversion meter in s3.
 * Working card (right): rimmed passbook card with 3D numbered step badges and dashed "really ..." truth box.
 * Comparison card (bottom): 3 setup tiles on start/s1 (zero answer leaks); zoomed power bar in s1;
 *   zoomed daily sunlight MJ bar in s2; head-to-head Sunlight In vs Electricity Out checkout bar in s3 / what-if.
 *
 * Colour map (one concept = one colour, <= 4 meaning colours):
 *   --sim-series-2     sunlight insolation & incoming daily sunlight energy (I, sunEnergy)
 *   --sim-series-1     solar panel array area & collected power (A, arrayPower)
 *   --sim-series-3     converted electrical energy output (e%, elecEnergy)
 *   --sim-bad          trap claim mismatch / uncounted area / wasted share / energy-ceiling violation
 *   --sim-series-5-ink what-if changed givens and changed world results
 *   --sim-label        dashed outlines for true result beside a trap or original-world ghost in what-if
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  drawBackdrop, pill, chipSize, rr, ellipse, font,
  alpha, inkOn, darken, lighten, mix, outBack, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const TIMES = ' ' + String.fromCharCode(215) + ' ';
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const PLUS = ' + ';
const SQ = String.fromCharCode(178);
const NB = String.fromCharCode(160);
const WM2 = 'W/m' + SQ;
const M2 = 'm' + SQ;
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'powerFromArea', s2: 'powerTimesSec', s3: 'applyEfficiency', end: 'applyEfficiency' };
const RIGHT_SET = new Set(['powerFromArea', 'powerTimesSec', 'applyEfficiency']);

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

function fmtNum(x) {
  const n = Math.round(Number(x) * 1e4) / 1e4;
  const neg = n < 0;
  const s = String(Object.is(n, -0) ? 0 : Math.abs(n));
  const [intPart, decPart] = s.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + grouped + (decPart ? '.' + decPart : '');
}

const fmtW = (x) => fmtNum(x) + NB + 'W';
const fmtMJ = (x) => fmtNum(x) + NB + 'MJ';

export class SolarArrayProblemScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A rooftop solar energy stage showing the Sun beaming rays onto a grid of square solar panel tiles mounted on a roof frame, beside a daily sunlight energy column and an electrical output battery. Badges at the top show sunlight intensity, panel area, sunlit hours, and conversion efficiency. On the right, a working card lists each calculation step with numbered badges and dashed outlines when a method misses the mark. At the bottom, a comparison card shows the starting givens before a method runs, or compares claimed versus true power, daily sunlight energy, and electrical output. A what-if choice redraws the world in the what-if colour with the original levels shown dashed.';

  static METHODS = {
    divByArea: { step: 's1' }, powerFromArea: { step: 's1' }, singleSqmOnly: { step: 's1' },
    oneHourOnly: { step: 's2' }, useMinutes: { step: 's2' }, powerTimesSec: { step: 's2' },
    applyEfficiency: { step: 's3' }, complementPct: { step: 's3' }, addEffPct: { step: 's3' },
  };

  static PARAMS = { I: 1000, A: 5, h: 5, e: 20 };

  static UNITS = {
    arrayPower: 'W', seconds: 's', minutes: 'min',
    secPerHr: 's', minPerHr: 'min', jPerMJ: 'J',
    sunEnergyJ: 'J', sunEnergy: 'MJ', oneHourMJ: 'MJ',
    elecEnergy: 'MJ', lostEnergy: 'MJ',
  };

  static LABELS = {
    arrayPower: 'array power',
    sunEnergy: 'daily sunlight energy',
    elecEnergy: 'daily electrical energy',
  };

  /**
   * Pure. No method: true rooftop solar power, daily sunlight energy, and electrical energy.
   * method: what that method claims (same keys; untouched keys copy truth).
   * from: { arrayPower, sunEnergy } supports error carried forward in parts (b) and (c).
   */
  static outcome(params = {}) {
    const p = { ...SolarArrayProblemScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('solar array outcome: param ' + k + ' is not a number');
      return v;
    };
    const I = n('I'), A = n('A'), h = n('h'), e = n('e');
    if (!(I > 0) || !(A > 0) || !(h > 0) || !(e > 0) || !(e <= 100)) {
      throw new Error('solar array outcome: invalid parameters');
    }
    if (method && !SolarArrayProblemScene.METHODS[method]) {
      throw new Error('solar array outcome: unknown method ' + method);
    }
    const fin = (k) => (
      from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k]))
        ? Number(from[k])
        : null
    );

    const t = {};
    t.arrayPower = I * A;
    const fPow = fin('arrayPower');
    if (fPow != null) t.arrayPower = fPow;

    t.secPerHr = 3600;
    t.minPerHr = 60;
    t.jPerMJ = 1000000;
    t.seconds = h * 3600;
    t.minutes = h * 60;
    t.oneHourMJ = (t.arrayPower * 3600) / 1e6;
    t.sunEnergyJ = t.arrayPower * t.seconds;
    t.sunEnergy = t.sunEnergyJ / 1e6;
    const fSun = fin('sunEnergy');
    if (fSun != null) t.sunEnergy = fSun;

    t.elecEnergy = (t.sunEnergy * e) / 100;
    t.lostEnergy = t.sunEnergy - t.elecEnergy;

    const c = { ...t };
    if (method === 'divByArea') {
      c.arrayPower = I / A;
    } else if (method === 'singleSqmOnly') {
      c.arrayPower = I;
    } else if (method === 'oneHourOnly') {
      c.sunEnergy = t.oneHourMJ;
    } else if (method === 'useMinutes') {
      c.sunEnergy = (t.arrayPower * t.minutes) / 1e6;
    } else if (method === 'complementPct') {
      c.elecEnergy = t.lostEnergy;
    } else if (method === 'addEffPct') {
      c.elecEnergy = t.sunEnergy + t.elecEnergy;
    }

    const out = {};
    for (const k of Object.keys(c)) out[k] = c[k] === null ? null : r9(c[k]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._saView = buildView(null);
    this._saT = this._saView.dur;
    this._saKey = null;
    this._saSent = true;
    this._saLay = null;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._saView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._saT = play ? 0 : v.dur;
    this._saKey = stateKey(state || {});
    this._saSent = false;
    if (!play) this._saSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._saView && this._saT < this._saView.dur; }

  heroPoint() {
    const l = this._saLay;
    if (l && l.heroX != null && l.heroY != null) return { x: l.heroX, y: l.heroY };
    return { x: 220, y: 220 };
  }

  update(d) {
    if (!this._saView || this._saT >= this._saView.dur) return;
    this._saT = Math.min(this._saView.dur, this._saT + d);
    if (this._saT >= this._saView.dur) this._saSettle();
  }

  _saSettle() {
    if (this._saSent || this._saKey == null) return;
    this._saSent = true;
    emitState(this, this._saKey);
  }

  // -- layout & drawing ------------------------------------------------------------------

  _saLayout(v) {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const need = Math.ceil((13.6 * 680) / Math.max(200, shownW));
    const hasCol = pillsFor(v).length > 0;
    if (narrow) {
      const px = Math.min(26, Math.max(22, need));
      return {
        narrow, px, hasCol,
        stage: { x: 12, y: 10, w: hasCol ? 350 : 656, h: 374 },
        col: { x: 372, y: 10, w: 296, h: 374 },
        strip: { x: 12, y: 396, w: 656, h: 114 },
      };
    }
    const px = Math.min(20, Math.max(17, need));
    return {
      narrow, px, hasCol,
      stage: { x: 16, y: 12, w: hasCol ? 404 : 648, h: 382 },
      col: { x: 432, y: 12, w: 232, h: 382 },
      strip: { x: 16, y: 406, w: 648, h: 102 },
    };
  }

  draw(ctx, c) {
    const v = this._saView;
    const u = v.dur > 0 ? Math.min(1, this._saT / v.dur) : 1;
    const Ly = this._saLayout(v);
    this._saLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    this._saStage(ctx, c, v, Ly, u);
    this._saColumn(ctx, c, v, Ly, u);
    this._saStrip(ctx, c, v, Ly, u);
  }

  /** Hero stage: Sun + Rooftop Solar Array + Daily Energy Column + Electrical Output Battery. */
  _saStage(ctx, c, v, Ly, u) {
    const { P, truth: t, claim: cl, draw, solved, changed: chg } = v;
    const G = Ly.stage;
    const size = Ly.px;
    const playing = v.dur > 0 && u < 1;
    const grow = playing ? easeOut(clamp01(u / 0.56)) : 1;
    const popCap = playing ? outBack(clamp01(u / 0.58)) : 1;
    const popGhost = playing ? clamp01((u - 0.54) / 0.24) : 1;

    sheet(ctx, c, G.x, G.y, G.w, G.h, 16, c.bgSurface);

    // 1) Header given chips (auto-wrapped, never clips at 390 or 1280).
    const chips = [
      { text: fmtNum(P.I) + NB + WM2, col: chg.I ? c.s5ink : c.s2 },
      { text: fmtNum(P.A) + NB + M2, col: chg.A ? c.s5ink : c.s1 },
      { text: fmtNum(P.e) + '%', col: chg.e ? c.s5ink : c.s3 },
    ];
    if (!Ly.narrow || !Ly.hasCol) {
      chips.splice(2, 0, { text: P.h + ' h/day', col: c.s2 });
    }
    if (v.ghost) {
      chips.push({ text: Ly.narrow ? 'orig' : 'orig (dashed)', col: c.labelMuted, outline: true });
    }
    const ch = chipSize(ctx, c, 'Xy', size).h;
    let hx = G.x + 12, hy = G.y + 11 + ch / 2;
    for (const it of chips) {
      const w = chipSize(ctx, c, it.text, size).w;
      if (hx > G.x + 12 && hx + w > G.x + G.w - 12) {
        hx = G.x + 12;
        hy += ch + 6;
      }
      if (it.outline) outlineChip(ctx, c, it.text, hx, hy, size, it.col);
      else pill(ctx, c, it.text, hx, hy, { bg: it.col, size, align: 'left' });
      hx += w + 8;
    }

    // 2) Recessed sky-and-rooftop viewport.
    const px0 = G.x + 10, pw = G.w - 20;
    const py0 = hy + ch / 2 + 8;
    const ph = G.y + G.h - 10 - py0;
    const phase = phaseOf(v);

    ctx.save();
    rr(ctx, px0, py0, pw, ph, 12);
    ctx.fillStyle = c.raised;
    ctx.fill();
    ctx.clip();

    // Subtle rooftop horizon ledge near the bottom of the stage.
    const yRoof = py0 + ph - (Ly.narrow ? 34 : 30);
    ctx.fillStyle = alpha(c.stroke, 0.12);
    ctx.fillRect(px0, yRoof, pw, ph - (yRoof - py0) + 4);
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px0 + 8, yRoof);
    ctx.lineTo(px0 + pw - 8, yRoof);
    ctx.stroke();

    const colSun = chg.I ? c.s5ink : c.s2;
    const colPanel = chg.A ? c.s5ink : c.s1;
    const colElec = (chg.e || chg.I || chg.A) ? c.s5ink : c.s3;

    // 3) Glowing Sun in top-left corner + angled rays falling onto the solar panels.
    const sunR = Ly.narrow ? 19 : 22;
    const sunX = px0 + sunR + 14;
    const sunY = py0 + sunR + 12;
    drawSun(ctx, c, sunX, sunY, sunR, colSun);

    // Split stage horizontally: Left = Rooftop Solar Panel Array; Right = Energy/Power Meter Column.
    const showEnergyCol = phase === 's2' || phase === 's3';
    const arrLeft = px0 + 14;
    const arrRight = showEnergyCol ? px0 + Math.round(pw * 0.50) : px0 + pw - 16;
    const arrW = arrRight - arrLeft;
    const arrTop = py0 + (Ly.narrow ? 54 : 52);
    const arrBot = yRoof - 16;
    const arrH = Math.max(76, arrBot - arrTop);

    // Draw angled sunlight rays from sun toward the array.
    drawSunRays(ctx, c, sunX, sunY, sunR, arrLeft + 10, arrLeft + arrW - 10, arrTop + 12, colSun, grow);

    // 4) Rooftop solar panel array (A discrete 1 m² tiles on a mounted rack).
    const tileCount = Math.max(1, Math.min(10, Math.round(P.A)));
    const cols = tileCount <= 5 ? tileCount : Math.ceil(tileCount / 2);
    const rows = tileCount <= 5 ? 1 : 2;
    const padX = 8, padY = 8, tGap = 5;
    const frameW = Math.min(arrW - 6, Math.max(110, arrW - 8));
    const frameH = Math.min(arrH - 12, rows === 1 ? 82 : 114);
    const frameX = arrLeft + Math.round((arrW - frameW) / 2);
    const frameY = arrBot - frameH - 8;

    // Support rack legs resting on roof line.
    ctx.strokeStyle = c.stroke;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frameX + 18, frameY + frameH);
    ctx.lineTo(frameX + 12, yRoof);
    ctx.moveTo(frameX + frameW - 18, frameY + frameH);
    ctx.lineTo(frameX + frameW - 12, yRoof);
    ctx.stroke();

    // What-if original panel ghost frame (drawn BEFORE foreground panels and labels).
    if (v.ghost && chg.A) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = alpha(c.label, 0.8);
      const ratio = clamp01(v.ghost.P.A / Math.max(P.A, v.ghost.P.A));
      const gw = Math.max(40, Math.round(frameW * ratio));
      rr(ctx, frameX - 4, frameY - 4, gw + 8, frameH + 8, 10);
      ctx.stroke();
      ctx.restore();
    }

    // Panel outer metallic frame.
    rr(ctx, frameX, frameY, frameW, frameH, 9);
    ctx.fillStyle = mix(c.bgDeep, c.stroke, 0.35);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.stroke;
    ctx.stroke();

    // Individual 1 m² photovoltaic tiles.
    const tileW = (frameW - padX * 2 - tGap * (cols - 1)) / cols;
    const tileH = (frameH - padY * 2 - tGap * (rows - 1)) / rows;
    const panelActiveCol = (chg.A || chg.I) ? c.s5ink : colPanel;

    for (let idxTile = 0; idxTile < tileCount; idxTile++) {
      const rIdx = Math.floor(idxTile / cols);
      const cIdx = idxTile % cols;
      const tx = frameX + padX + cIdx * (tileW + tGap);
      const ty = frameY + padY + rIdx * (tileH + tGap);

      let mode = 'setup';
      if (draw === 'powerFromArea' || solved >= 1 || phase === 's2' || phase === 's3') {
        const litProgress = draw === 'powerFromArea' ? clamp01((grow * tileCount) - idxTile) : 1;
        mode = litProgress > 0.05 ? 'lit' : 'setup';
      } else if (draw === 'singleSqmOnly') {
        mode = idxTile === 0 ? 'bad' : 'dim';
      } else if (draw === 'divByArea') {
        mode = idxTile === 0 ? 'sliver' : 'dim';
      }

      drawSolarTile(ctx, c, tx, ty, tileW, tileH, panelActiveCol, mode, P.A, grow);
    }

    // Dashed truth outline around whole array when s1 trap misses area.
    if ((draw === 'divByArea' || draw === 'singleSqmOnly') && popGhost > 0) {
      ctx.save();
      ctx.globalAlpha *= popGhost;
      dashCap(ctx, c.label, frameX - 4, frameY - 4, frameW + 8, frameH + 8, 11);
      ctx.restore();
    }

    // Array caption under roof line.
    ctx.font = font(c, 800, Math.max(14, size - 2));
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const roofMidY = yRoof + (py0 + ph - yRoof) / 2;
    ctx.fillText(P.A + NB + M2 + ' array', frameX + frameW / 2, roofMidY);

    // Default hero point on array center.
    Ly.heroX = frameX + frameW / 2;
    Ly.heroY = frameY + frameH / 2;

    // 5) Right side of stage: Daily Energy Column (s2) or Sunlight-to-Electricity Flow (s3 / end).
    if (showEnergyCol) {
      const colLeft = arrRight + 10;
      const colW = px0 + pw - 10 - colLeft;
      const meterTop = py0 + (Ly.narrow ? 28 : 26);
      const meterBot = yRoof - 6;
      const meterH = Math.max(90, meterBot - meterTop);

      if (phase === 's2') {
        // Daily sunlight energy tower: h stacked hourly MJ blocks.
        const barW = Math.min(82, Math.max(48, Math.round(colW * 0.54)));
        const barX = colLeft + Math.round((colW - barW) / 2);
        const maxMJ = Math.max(
          t.sunEnergy, cl.sunEnergy || 0,
          v.ghost ? v.ghost.t.sunEnergy : 0,
        ) * 1.12;
        const Ym = (val) => meterBot - (meterH * clamp01(val / maxMJ));

        // Background empty tower.
        rr(ctx, barX, meterTop, barW, meterH, 8);
        ctx.fillStyle = alpha(c.bgSurface, 0.72);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = alpha(c.stroke, 0.55);
        ctx.stroke();

        // What-if ghost outline drawn BEFORE bars & labels.
        if (v.ghost) {
          dashCap(ctx, alpha(c.label, 0.8), barX - 3, Ym(v.ghost.t.sunEnergy), barW + 6, meterBot - Ym(v.ghost.t.sunEnergy), 9);
        }

        const sunCol = (chg.I || chg.A) ? c.s5ink : c.s2;
        if (draw === 'oneHourOnly') {
          const h1 = Math.max(10, (meterBot - Ym(t.oneHourMJ)) * grow);
          drawHatchedBlock(ctx, c, barX, meterBot - h1, barW, h1, 6);
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            dashCap(ctx, c.label, barX - 4, Ym(t.sunEnergy), barW + 8, meterBot - Ym(t.sunEnergy), 9);
            ctx.restore();
          }
          Ly.heroX = barX + barW / 2;
          Ly.heroY = Ym(t.sunEnergy);
        } else if (draw === 'useMinutes') {
          const hMin = Math.max(6, (meterBot - Ym(cl.sunEnergy)) * grow);
          drawHatchedBlock(ctx, c, barX, meterBot - hMin, barW, hMin, 3);
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            dashCap(ctx, c.label, barX - 4, Ym(t.sunEnergy), barW + 8, meterBot - Ym(t.sunEnergy), 9);
            ctx.restore();
          }
          Ly.heroX = barX + barW / 2;
          Ly.heroY = Ym(t.sunEnergy);
        } else {
          // True daily sunlight energy: h stacked hourly blocks.
          const filledH = (meterBot - Ym(t.sunEnergy)) * clamp01(popCap);
          drawHourlyStack(ctx, c, barX, meterBot - filledH, barW, filledH, P.h, sunCol);
          Ly.heroX = barX + barW / 2;
          Ly.heroY = Ym(t.sunEnergy) + 8;
        }

        // Caption below roof line.
        ctx.font = font(c, 800, Math.max(14, size - 2));
        ctx.fillStyle = c.label;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(P.h + ' h sun', barX + barW / 2, roofMidY);

        // Top numeric readout pills (drawn LAST, solid backed, strictly clamped inside stage).
        const pillSz = Math.max(14, size - 2);
        if (draw === 'oneHourOnly' || draw === 'useMinutes') {
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            backedBadge(ctx, c, fmtMJ(t.sunEnergy), barX + barW / 2, Math.max(py0 + 16, Ym(t.sunEnergy) - 14), pillSz, c.label, px0 + 6, px0 + pw - 6);
            ctx.restore();
          }
          const badY = Math.min(meterBot - 16, Math.max(Ym(t.sunEnergy) + 22, meterBot - Math.max(24, (meterBot - Ym(cl.sunEnergy)) / 2)));
          clampedPill(ctx, c, fmtMJ(cl.sunEnergy), barX + barW / 2, badY, c.bad, pillSz, px0 + 6, px0 + pw - 6);
        } else {
          backedBadge(ctx, c, fmtMJ(t.sunEnergy), barX + barW / 2, Math.max(py0 + 16, Ym(t.sunEnergy) - 14), pillSz, sunCol, px0 + 6, px0 + pw - 6);
        }
      } else {
        // Phase s3 / end / what-if: Two side-by-side energy towers (Sun In vs Elec Out).
        const colGap = 10;
        const barW = Math.min(62, Math.max(36, Math.floor((colW - colGap - 8) / 2)));
        const xSun = colLeft + Math.round((colW - (barW * 2 + colGap)) / 2);
        const xElec = xSun + barW + colGap;

        const maxMJ = Math.max(
          t.sunEnergy, t.elecEnergy,
          cl.elecEnergy || 0,
          v.ghost ? Math.max(v.ghost.t.sunEnergy, v.ghost.t.elecEnergy) : 0,
        ) * 1.14;
        const Ym = (val) => meterBot - (meterH * clamp01(val / maxMJ));

        // What-if ghost outlines drawn BEFORE foreground bars & text.
        if (v.ghost) {
          dashCap(ctx, alpha(c.label, 0.8), xSun - 3, Ym(v.ghost.t.sunEnergy), barW + 6, meterBot - Ym(v.ghost.t.sunEnergy), 8);
          dashCap(ctx, alpha(c.label, 0.8), xElec - 3, Ym(v.ghost.t.elecEnergy), barW + 6, meterBot - Ym(v.ghost.t.elecEnergy), 8);
        }

        // Left tower: incoming daily sunlight energy (sunEnergy).
        const sunCol = (chg.I || chg.A) ? c.s5ink : c.s2;
        const ySunTop = Ym(t.sunEnergy);
        drawEnergyBar(ctx, c, xSun, ySunTop, barW, meterBot - ySunTop, sunCol);

        // Right tower: electrical output (elecEnergy) or trap claim.
        if (draw === 'complementPct') {
          const yCl = Ym(cl.elecEnergy * grow);
          drawHatchedBlock(ctx, c, xElec, yCl, barW, Math.max(6, meterBot - yCl), 7);
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            dashCap(ctx, c.label, xElec - 3, Ym(t.elecEnergy), barW + 6, Math.max(8, meterBot - Ym(t.elecEnergy)), 8);
            ctx.restore();
          }
          Ly.heroX = xElec + barW / 2;
          Ly.heroY = Ym(t.elecEnergy);
        } else if (draw === 'addEffPct') {
          // Base up to sunEnergy + hatched illegal overflow above 100% sunlight ceiling!
          drawEnergyBar(ctx, c, xElec, ySunTop, barW, meterBot - ySunTop, mix(c.bgSurface, sunCol, 0.45));
          const yOver = Ym(t.sunEnergy + t.elecEnergy * grow);
          drawHatchedBlock(ctx, c, xElec, yOver, barW, Math.max(6, ySunTop - yOver), 6);
          // Horizontal 100% sunlight ceiling line.
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 2;
          ctx.strokeStyle = c.bad;
          ctx.beginPath();
          ctx.moveTo(xSun - 4, ySunTop);
          ctx.lineTo(xElec + barW + 4, ySunTop);
          ctx.stroke();
          ctx.restore();
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            dashCap(ctx, c.label, xElec - 3, Ym(t.elecEnergy), barW + 6, Math.max(8, meterBot - Ym(t.elecEnergy)), 8);
            ctx.restore();
          }
          Ly.heroX = xElec + barW / 2;
          Ly.heroY = Ym(t.elecEnergy);
        } else {
          // True electrical output bar (e% of sunEnergy).
          const eH = Math.max(8, (meterBot - Ym(t.elecEnergy)) * clamp01(popCap));
          drawEnergyBar(ctx, c, xElec, meterBot - eH, barW, eH, colElec);
          Ly.heroX = xElec + barW / 2;
          Ly.heroY = meterBot - eH;
        }

        // Captions below roof line.
        ctx.font = font(c, 800, Math.max(13, size - 3));
        ctx.fillStyle = c.label;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Sun', xSun + barW / 2, roofMidY);
        ctx.fillText('Elec', xElec + barW / 2, roofMidY);

        // Top numeric readout pills (drawn LAST, solid backed, right-clamped).
        const pillSz = Math.max(13, size - 3);
        backedBadge(ctx, c, fmtNum(t.sunEnergy), xSun + barW / 2, Math.max(py0 + 15, ySunTop - 13), pillSz, sunCol, px0 + 6, px0 + pw - 6);
        if (draw === 'complementPct' || draw === 'addEffPct') {
          const yBad = Math.max(py0 + 15, Ym(cl.elecEnergy) - 13);
          clampedPill(ctx, c, fmtNum(cl.elecEnergy), xElec + barW / 2, yBad, c.bad, pillSz, px0 + 6, px0 + pw - 6);
          if (popGhost > 0) {
            ctx.save();
            ctx.globalAlpha *= popGhost;
            const yTru = Math.min(meterBot - 14, Math.max(yBad + pillSz + 10, Ym(t.elecEnergy) - 2));
            backedBadge(ctx, c, fmtNum(t.elecEnergy), xElec + barW / 2, yTru, pillSz, c.label, px0 + 6, px0 + pw - 6);
            ctx.restore();
          }
        } else {
          backedBadge(ctx, c, fmtNum(t.elecEnergy), xElec + barW / 2, Math.max(py0 + 15, Ym(t.elecEnergy) - 13), pillSz, colElec, px0 + 6, px0 + pw - 6);
        }
      }
    }

    // 6) Overlay readout on the solar array itself (NEVER leak answer on setup!).
    const badgeSz = Math.max(14, size - 1);
    const arrCx = frameX + frameW / 2;
    if (!phase) {
      // Setup-only: show per-m² insolation given, zero derived totals!
      backedBadge(ctx, c, fmtNum(P.I) + ' ' + WM2 + ' / tile', arrCx, frameY - 14, badgeSz, colSun, px0 + 6, px0 + pw - 6);
    } else if (phase === 's1') {
      if (draw === 'divByArea' || draw === 'singleSqmOnly') {
        if (popGhost > 0) {
          ctx.save();
          ctx.globalAlpha *= popGhost;
          backedBadge(ctx, c, 'really ' + fmtW(t.arrayPower), arrCx, Math.max(py0 + 16, frameY - 16), badgeSz, c.label, px0 + 6, px0 + pw - 6);
          ctx.restore();
        }
        clampedPill(ctx, c, fmtW(cl.arrayPower), arrCx, frameY + frameH / 2, c.bad, badgeSz, px0 + 6, px0 + pw - 6);
      } else {
        backedBadge(ctx, c, fmtW(t.arrayPower), arrCx, Math.max(py0 + 16, frameY - 16), badgeSz, panelActiveCol, px0 + 6, px0 + pw - 6);
      }
    } else {
      // Steps s2/s3: remind of solved array power above the array.
      backedBadge(ctx, c, fmtW(t.arrayPower), arrCx, Math.max(py0 + 16, frameY - 14), Math.max(13, size - 2), panelActiveCol, px0 + 6, px0 + pw - 6);
    }

    ctx.restore();
  }

  /** Right passbook card: numbered working lines with dashed "really ..." truth box. */
  _saColumn(ctx, c, v, Ly, u) {
    let items = pillsFor(v);
    if (!items.length) return;
    const { x, y: cy0, w: cw, h: chh } = Ly.col;
    const size = Ly.px;
    const lineH = size + 5;
    const gap = 8;
    const tabH = size + 16;
    const stepAccent = v.shown === 's1' ? c.s1 : (v.shown === 's2' ? c.s2 : c.s3);
    const accent = v.cmp && !v.cmp.method ? c.s5ink : (v.wrong ? c.bad : stepAccent);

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
    ctx.fillText(cw < 200 ? 'steps' : 'working', x + 16, cy0 + tabH / 2);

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

    const y0 = cy0 + tabH + 10;
    const lim = cy0 + chh - 10;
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
      const a = playing ? clamp01((u - (0.18 + (0.58 * i) / n)) / 0.16) : 1;
      if (it.k !== 'really') num += 1;
      if (a > 0) workLine(ctx, c, it, num, x + 8, y, cw - 16, textX, size, lineH, bub, a);
      y += it.h + gap;
    });
  }

  /** Bottom card: 3 starting tiles on setup; zoomed power/energy bar on s1/s2; Sun-vs-Elec bar on s3. */
  _saStrip(ctx, c, v, Ly, u) {
    const { P, truth: t, claim: cl, changed: chg } = v;
    const S = Ly.strip;
    const size = Ly.px;
    const phase = phaseOf(v);
    const playing = v.dur > 0 && u < 1;
    const kAnim = playing ? easeOut(clamp01((u - 0.35) / 0.4)) : 1;
    const kGhost = playing ? clamp01((u - 0.56) / 0.25) : 1;

    // Setup / Answer-form (no method, solved === 0): three bold starting tiles (no answer leaks!).
    if (!phase) {
      const gap = 12;
      const tw = Math.floor((S.w - gap * 2) / 3);
      const tiles = [
        { title: 'Insolation', val: fmtNum(P.I) + NB + WM2, col: chg.I ? c.s5ink : c.s2 },
        { title: 'Area & Time', val: P.A + NB + M2 + ' · ' + P.h + ' h', col: chg.A ? c.s5ink : c.s1 },
        { title: 'Efficiency', val: P.e + '%', col: chg.e ? c.s5ink : c.s3 },
      ];
      tiles.forEach((tl, i) => {
        startTile(ctx, c, S.x + i * (tw + gap), S.y, tw, S.h - 6, tl, size);
      });
      return;
    }

    sheet(ctx, c, S.x, S.y, S.w, S.h - 4, 14, c.bgSurface);
    const padX = 16;
    const bx = S.x + padX;
    const bw = S.w - padX * 2;
    const headY = S.y + (Ly.narrow ? 22 : 20);

    // Step 1: Zoomed Array Power meter.
    if (phase === 's1') {
      const col = (chg.I || chg.A) ? c.s5ink : c.s1;
      const barY = S.y + (Ly.narrow ? 50 : 44);
      const barH = Ly.narrow ? 38 : 34;

      if (v.draw === 'divByArea' || v.draw === 'singleSqmOnly') {
        drawStripHeader(ctx, c, bx, bw, headY, size, 'array power',
          'claim ' + fmtW(cl.arrayPower) + ' (really ' + fmtW(t.arrayPower) + ')', c.bad);
        const fullW = Math.round(bw * 0.94);
        const clW = Math.max(14, Math.round((cl.arrayPower / Math.max(1, t.arrayPower)) * fullW * kAnim));
        rr(ctx, bx, barY, fullW, barH, 10);
        ctx.fillStyle = c.raised;
        ctx.fill();
        drawBarSeg(ctx, bx, barY, clW, barH, c.bad);
        if (kGhost > 0) {
          ctx.save();
          ctx.globalAlpha *= kGhost;
          dashCap(ctx, c.label, bx, barY, fullW, barH, 10);
          if (fullW - clW > 180) {
            ctx.font = font(c, 800, size);
            ctx.fillStyle = c.label;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('really ' + fmtW(t.arrayPower), bx + clW + (fullW - clW) / 2, barY + barH / 2 + 1);
          }
          ctx.restore();
        }
      } else {
        drawStripHeader(ctx, c, bx, bw, headY, size, 'array power', fmtW(t.arrayPower), col);
        const fullW = Math.round(bw * 0.92 * kAnim);
        rr(ctx, bx, barY, bw, barH, 10);
        ctx.fillStyle = c.raised;
        ctx.fill();
        if (fullW > 8) {
          drawBarSeg(ctx, bx, barY, fullW, barH, col);
          if (fullW > 220) {
            ctx.font = font(c, 800, size);
            ctx.fillStyle = inkOn(c, col);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(fmtNum(P.I) + TIMES + P.A + ' = ' + fmtW(t.arrayPower), bx + fullW / 2, barY + barH / 2 + 1);
          }
        }
      }
      return;
    }

    // Step 2: Zoomed Daily Sunlight Energy meter.
    if (phase === 's2') {
      const col = (chg.I || chg.A) ? c.s5ink : c.s2;
      const barY = S.y + (Ly.narrow ? 50 : 44);
      const barH = Ly.narrow ? 38 : 34;

      if (v.draw === 'oneHourOnly' || v.draw === 'useMinutes') {
        drawStripHeader(ctx, c, bx, bw, headY, size, 'daily sunlight',
          'claim ' + fmtMJ(cl.sunEnergy) + ' (really ' + fmtMJ(t.sunEnergy) + ')', c.bad);
        const fullW = Math.round(bw * 0.94);
        const clW = Math.max(12, Math.round((cl.sunEnergy / Math.max(1, t.sunEnergy)) * fullW * kAnim));
        rr(ctx, bx, barY, fullW, barH, 10);
        ctx.fillStyle = c.raised;
        ctx.fill();
        drawBarSeg(ctx, bx, barY, clW, barH, c.bad);
        if (kGhost > 0) {
          ctx.save();
          ctx.globalAlpha *= kGhost;
          dashCap(ctx, c.label, bx, barY, fullW, barH, 10);
          if (fullW - clW > 180) {
            ctx.font = font(c, 800, size);
            ctx.fillStyle = c.label;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('really ' + fmtMJ(t.sunEnergy), bx + clW + (fullW - clW) / 2, barY + barH / 2 + 1);
          }
          ctx.restore();
        }
      } else {
        drawStripHeader(ctx, c, bx, bw, headY, size, 'daily sunlight', fmtMJ(t.sunEnergy), col);
        const fullW = Math.round(bw * 0.92 * kAnim);
        rr(ctx, bx, barY, bw, barH, 10);
        ctx.fillStyle = c.raised;
        ctx.fill();
        if (fullW > 8) {
          drawBarSeg(ctx, bx, barY, fullW, barH, col);
          if (fullW > 240) {
            ctx.font = font(c, 800, size);
            ctx.fillStyle = inkOn(c, col);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(fmtW(t.arrayPower) + TIMES + fmtNum(t.seconds) + ' s = ' + fmtMJ(t.sunEnergy), bx + fullW / 2, barY + barH / 2 + 1);
          }
        }
      }
      return;
    }

    // Step 3 / End / What-If: Head-to-head Sunlight In vs Electricity Out comparison.
    let rightTxt = fmtMJ(t.elecEnergy) + ' (' + P.e + '% of ' + fmtMJ(t.sunEnergy) + ')';
    let rightCol = (chg.I || chg.A || chg.e) ? c.s5ink : c.s3;
    if (v.draw === 'complementPct' || v.draw === 'addEffPct') {
      rightTxt = 'claim ' + fmtMJ(cl.elecEnergy) + ' (really ' + fmtMJ(t.elecEnergy) + ')';
      rightCol = c.bad;
    }
    drawStripHeader(ctx, c, bx, bw, headY, size, v.ghost ? 'What-if output' : 'Daily output', rightTxt, rightCol);

    ctx.font = font(c, 800, size);
    const labW = Math.ceil(Math.max(ctx.measureText('Sunlight').width, ctx.measureText('Elec').width)) + 12;
    const trackX = bx + labW;
    const trackW = bw - labW - 4;
    const row1Y = S.y + (Ly.narrow ? 53 : 48);
    const row2Y = S.y + (Ly.narrow ? 87 : 78);
    const bh = Ly.narrow ? 18 : 16;

    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Sunlight', bx, row1Y);
    ctx.fillText('Elec', bx, row2Y);

    const maxV = Math.max(
      1, t.sunEnergy, cl.elecEnergy || 0,
      v.ghost ? Math.max(v.ghost.t.sunEnergy, v.ghost.t.elecEnergy) : 0,
    );
    const K = (trackW * 0.96) / maxV;

    rr(ctx, trackX, row1Y - bh / 2, trackW, bh, 6);
    ctx.fillStyle = c.raised;
    ctx.fill();
    rr(ctx, trackX, row2Y - bh / 2, trackW, bh, 6);
    ctx.fill();

    // What-if dashed ghost markers drawn BEFORE bars.
    if (v.ghost) {
      dashCap(ctx, alpha(c.label, 0.8), trackX, row1Y - bh / 2 - 1, v.ghost.t.sunEnergy * K, bh + 2, 6);
      dashCap(ctx, alpha(c.label, 0.8), trackX, row2Y - bh / 2 - 1, v.ghost.t.elecEnergy * K, bh + 2, 6);
    }

    const sunCol = (chg.I || chg.A) ? c.s5ink : c.s2;
    const elecCol = (chg.I || chg.A || chg.e) ? c.s5ink : c.s3;
    const wSun = Math.max(6, t.sunEnergy * K * kAnim);
    const wElec = Math.max(6, t.elecEnergy * K * kAnim);

    drawBarSeg(ctx, trackX, row1Y - bh / 2, wSun, bh, sunCol, 6);
    if (v.draw === 'complementPct') {
      drawHatchedBlock(ctx, c, trackX, row2Y - bh / 2, Math.max(6, cl.elecEnergy * K * kAnim), bh, 6);
      if (kGhost > 0) {
        ctx.save();
        ctx.globalAlpha *= kGhost;
        dashCap(ctx, c.label, trackX, row2Y - bh / 2 - 2, t.elecEnergy * K, bh + 4, 6);
        ctx.restore();
      }
    } else if (v.draw === 'addEffPct') {
      drawBarSeg(ctx, trackX, row2Y - bh / 2, wSun, bh, mix(c.bgSurface, sunCol, 0.45), 6);
      drawHatchedBlock(ctx, c, trackX + wSun, row2Y - bh / 2, Math.max(6, t.elecEnergy * K * kAnim), bh, 6);
      if (kGhost > 0) {
        ctx.save();
        ctx.globalAlpha *= kGhost;
        dashCap(ctx, c.label, trackX, row2Y - bh / 2 - 2, t.elecEnergy * K, bh + 4, 6);
        ctx.restore();
      }
    } else {
      drawBarSeg(ctx, trackX, row2Y - bh / 2, wElec, bh, elecCol, 6);
    }
  }
}

// -- Hero vector shapes (Quill look: flat fill, cushion shade, highlight, darker rim) -----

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
  ctx.strokeStyle = alpha(lighten(fill, 0.6), 0.7);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x + r + 2, y + r + 2, Math.max(2, r - 4), Math.PI * 1.05, Math.PI * 1.5);
  ctx.lineTo(x + Math.min(w * 0.32, 110), y + 6);
  ctx.stroke();
  ctx.restore();
}

function drawSun(ctx, c, cx, cy, r, col) {
  ctx.save();
  // Outer glow halo
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
  ctx.fillStyle = alpha(col, 0.22);
  ctx.fill();
  // Short radial spokes
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
    ctx.lineTo(cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
  // Core disc
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.3);
  ctx.stroke();
  // Specular crescent
  ellipse(ctx, cx - r * 0.26, cy - r * 0.28, r * 0.34, r * 0.2, -0.5);
  ctx.fillStyle = alpha(lighten(col, 0.65), 0.75);
  ctx.fill();
  ctx.restore();
}

function drawSunRays(ctx, c, sx, sy, sr, xMin, xMax, yTarget, col, grow) {
  ctx.save();
  ctx.strokeStyle = alpha(col, 0.45);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  for (let k = 0; k < 3; k++) {
    const tx = xMin + ((xMax - xMin) * k) / 2;
    const dx = tx - sx, dy = yTarget - sy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const startX = sx + ux * (sr + 8);
    const startY = sy + uy * (sr + 8);
    const endX = startX + (tx - startX) * Math.max(0.2, grow);
    const endY = startY + (yTarget - startY) * Math.max(0.2, grow);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSolarTile(ctx, c, x, y, w, h, col, mode, A, grow) {
  const r = 4;
  ctx.save();
  if (mode === 'bad') {
    drawHatchedBlock(ctx, c, x, y, w, h, r);
    ctx.restore();
    return;
  }
  if (mode === 'sliver') {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = alpha(c.stroke, 0.16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = alpha(c.stroke, 0.45);
    ctx.stroke();
    const sw = Math.max(6, (w / Math.max(1, A)) * Math.max(0.2, grow));
    drawHatchedBlock(ctx, c, x, y, sw, h, 2);
    ctx.restore();
    return;
  }

  const baseFill = mode === 'lit'
    ? col
    : (mode === 'dim' ? alpha(c.stroke, 0.14) : mix(c.bgSurface, col, 0.52));
  const rimCol = mode === 'dim' ? alpha(c.stroke, 0.4) : darken(col, 0.35);

  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = baseFill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (mode !== 'dim') {
    // Silicon cell grid lines
    ctx.strokeStyle = alpha(lighten(col, 0.55), 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
    // Glass diagonal sheen
    ctx.fillStyle = alpha(lighten(col, 0.65), 0.25);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.55, y);
    ctx.lineTo(x, y + h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rimCol;
  ctx.stroke();
  ctx.restore();
}

function drawHourlyStack(ctx, c, x, y, w, h, hours, col) {
  if (h <= 1) return;
  const r = Math.min(8, h / 2);
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = alpha(darken(col, 0.25), 0.38);
  ctx.fillRect(x + w - Math.max(7, w * 0.16), y, Math.max(7, w * 0.16), h);
  ctx.fillStyle = alpha(lighten(col, 0.55), 0.5);
  ctx.fillRect(x + 4, y + 3, 4, Math.max(0, h - 6));
  // Horizontal hour seams
  ctx.strokeStyle = alpha(darken(col, 0.4), 0.55);
  ctx.lineWidth = 2;
  const nH = Math.max(1, Math.round(hours));
  for (let k = 1; k < nH; k++) {
    const sy = Math.round(y + (h * k) / nH);
    ctx.beginPath();
    ctx.moveTo(x + 3, sy);
    ctx.lineTo(x + w - 3, sy);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawEnergyBar(ctx, c, x, y, w, h, col) {
  if (h <= 1) return;
  const r = Math.min(8, h / 2, w / 2);
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = alpha(darken(col, 0.25), 0.4);
  ctx.fillRect(x + w - Math.max(6, w * 0.16), y, Math.max(6, w * 0.16), h);
  ctx.fillStyle = alpha(lighten(col, 0.55), 0.55);
  ctx.fillRect(x + 4, y + 3, 4, Math.max(0, h - 6));
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  ctx.restore();
}

/** Hatched mismatch block in --sim-bad. Always ends clip with ctx.beginPath(); ctx.restore(). */
function drawHatchedBlock(ctx, c, x, y, w, h, rad = 8) {
  if (w <= 1 || h <= 1) return;
  const r = Math.min(rad, h / 2, w / 2);
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = alpha(c.bad, 0.28);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = c.bad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let s = -h; s < w + h; s += 9) {
    ctx.moveTo(x + s, y + h);
    ctx.lineTo(x + s + h, y);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.bad;
  ctx.stroke();
  ctx.restore();
}

function dashCap(ctx, col, x, y, w, h, rad = 9) {
  if (w <= 1 || h <= 1) return;
  const r = Math.min(rad, h / 2, w / 2);
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = col;
  rr(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/** Solid-backed overlay label pill (clamped strictly inside [minX, maxX]). */
function backedBadge(ctx, c, text, cx, cy, size, textCol, minX, maxX) {
  ctx.save();
  ctx.font = font(c, 800, size, true);
  const tw = ctx.measureText(text).width + 12;
  const th = size + 6;
  let bx = Math.round(cx - tw / 2);
  if (bx < minX) bx = minX;
  if (bx + tw > maxX) bx = Math.max(minX, maxX - tw);
  rr(ctx, bx, cy - th / 2, tw, th, th / 2);
  ctx.fillStyle = alpha(c.bgSurface, 0.92);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha(textCol, 0.6);
  ctx.stroke();
  ctx.fillStyle = textCol;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + tw / 2, cy + 1);
  ctx.restore();
}

function clampedPill(ctx, c, text, cx, cy, bg, size, minX, maxX) {
  const { w } = chipSize(ctx, c, text, size);
  let px = cx;
  if (px - w / 2 < minX) px = minX + w / 2;
  if (px + w / 2 > maxX) px = maxX - w / 2;
  pill(ctx, c, text, px, cy, { bg, size });
}

// -- Working & Strip UI Helpers --------------------------------------------------------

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
  const kc = {
    s1: c.s1, s2: c.s2, s3: c.s3, ans1: c.s1, ans2: c.s2, ans3: c.s3,
    bad: c.bad, muted: c.stroke, cmp: c.s5ink,
  }[it.k] || c.stroke;
  ctx.save();
  ctx.globalAlpha *= a;
  if (it.k === 'ans1' || it.k === 'ans2' || it.k === 'ans3' || it.k === 'cmp') {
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

function startTile(ctx, c, x, y, w, h, tl, size) {
  const fillCol = mix(c.bgSurface, tl.col, 0.18);
  const rimCol = darken(tl.col, 0.18);
  ctx.save();
  rr(ctx, x, y + 4, w, h, 12);
  ctx.fillStyle = mix(fillCol, rimCol, 0.6);
  ctx.fill();
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rimCol;
  ctx.stroke();

  ctx.strokeStyle = alpha(lighten(fillCol, 0.6), 0.75);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 5);
  ctx.lineTo(x + w * 0.38, y + 5);
  ctx.stroke();

  ctx.font = font(c, 700, size);
  ctx.fillStyle = c.labelMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tl.title, x + w / 2, y + h * 0.32);

  ctx.font = font(c, 800, size + 1, true);
  ctx.fillStyle = c.label;
  ctx.fillText(tl.val, x + w / 2, y + h * 0.71);
  ctx.restore();
}

function drawStripHeader(ctx, c, x, w, y, size, leftTxt, rightTxt, rightCol) {
  ctx.save();
  ctx.font = font(c, 800, size, true);
  const rw = ctx.measureText(rightTxt).width;
  ctx.font = font(c, 700, size);
  const lw = ctx.measureText(leftTxt).width;
  ctx.textBaseline = 'middle';
  if (lw + 18 + rw <= w) {
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.fillText(leftTxt, x, y);
  }
  ctx.font = font(c, 800, size, true);
  ctx.fillStyle = rightCol;
  ctx.textAlign = 'right';
  ctx.fillText(rightTxt, x + w, y);
  ctx.restore();
}

function drawBarSeg(ctx, x, y, w, h, col, rad = 10) {
  if (w <= 1 || h <= 1) return;
  const r = Math.min(rad, w / 2, h / 2);
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = alpha(darken(col, 0.32), 0.45);
  ctx.fillRect(x, y + Math.max(0, h - 4), w, 4);
  ctx.fillStyle = alpha(lighten(col, 0.55), 0.6);
  ctx.fillRect(x + 4, y + 2, Math.max(6, w * 0.4), 3);
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(col, 0.35);
  ctx.stroke();
  ctx.restore();
}

function phaseOf(v) {
  const s = v.method ? v.mstep : v.shown;
  if (s === 's1' || s === 's2') return s;
  if (s === 's3' || s === 'end') return 's3';
  return null;
}

function pillsFor(v) {
  const { P, truth: t, claim: c, draw, changed: chg } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });

  // What-if lever world at final/end: show all 3 steps cleanly with changed steps in s5ink.
  if (v.cmp && !v.cmp.method && v.shown === 'end') {
    add('power: ' + fmtNum(P.I) + TIMES + P.A + ' = ' + fmtW(t.arrayPower), (chg.I || chg.A) ? 'cmp' : 's1', 9);
    add('sun: ' + fmtW(t.arrayPower) + TIMES + fmtNum(t.seconds) + ' s = ' + fmtMJ(t.sunEnergy), (chg.I || chg.A) ? 'cmp' : 's2', 9);
    add('elec: ' + P.e + '% of ' + fmtMJ(t.sunEnergy) + ' = ' + fmtMJ(t.elecEnergy), 'cmp', 9);
    return out;
  }

  if (v.cmp && v.cmp.method) {
    const cm = v.cmp, tc = cm.t;
    const s = cm.step === 'end' ? 's3' : cm.step;
    if (s === 's1') add('what if: ' + fmtW(tc.arrayPower), 'cmp', 9);
    else if (s === 's2') add('what if: ' + fmtMJ(tc.sunEnergy), 'cmp', 9);
    else add('what if: ' + fmtMJ(tc.elecEnergy), 'cmp', 9);
  }

  switch (draw) {
    case 'powerFromArea':
      add(fmtNum(P.I) + ' ' + WM2 + ' on each 1 ' + M2, 's2');
      add(fmtNum(P.I) + TIMES + P.A + ' = ' + fmtW(t.arrayPower), 'ans1', 3);
      break;
    case 'divByArea':
      add(fmtNum(P.I) + DIV + P.A + ' = ' + fmtW(c.arrayPower), 'bad');
      add('larger area collects more power', 'bad');
      add('really ' + fmtNum(P.I) + TIMES + P.A + ' = ' + fmtW(t.arrayPower), 'really', 1);
      break;
    case 'singleSqmOnly':
      add('counts only 1 ' + M2 + ': ' + fmtW(c.arrayPower), 'bad');
      add('ignores other ' + (P.A - 1) + ' ' + M2, 'bad');
      add('really ' + fmtNum(P.I) + TIMES + P.A + ' = ' + fmtW(t.arrayPower), 'really', 1);
      break;
    case 'powerTimesSec':
      add(P.h + ' h' + TIMES + '3600 = ' + fmtNum(t.seconds) + ' s', 's2');
      add(fmtW(t.arrayPower) + TIMES + fmtNum(t.seconds) + ' s', 's1');
      add('daily sun = ' + fmtMJ(t.sunEnergy), 'ans2', 3);
      break;
    case 'oneHourOnly':
      add(fmtW(t.arrayPower) + TIMES + '3600 s = ' + fmtMJ(c.sunEnergy), 'bad');
      add('that is only 1 h, not ' + P.h + ' h', 'bad');
      add('really ' + P.h + ' h = ' + fmtMJ(t.sunEnergy), 'really', 1);
      break;
    case 'useMinutes':
      add(P.h + ' h = ' + fmtNum(t.minutes) + ' min, gives ' + fmtMJ(c.sunEnergy), 'bad');
      add('watts are J/s, not J/min', 'bad');
      add('really ' + fmtNum(t.seconds) + ' s gives ' + fmtMJ(t.sunEnergy), 'really', 1);
      break;
    case 'applyEfficiency':
      add('sunlight in: ' + fmtMJ(t.sunEnergy), 's2');
      add(P.e + '%' + TIMES + fmtMJ(t.sunEnergy) + ' = ' + fmtMJ(t.elecEnergy), 'ans3', 3);
      add('rest (' + fmtMJ(t.lostEnergy) + ') is heat/reflected', 'muted');
      break;
    case 'complementPct':
      add(fmtMJ(t.sunEnergy) + MINUS + fmtMJ(t.elecEnergy) + ' = ' + fmtMJ(c.elecEnergy), 'bad');
      add('that is the lost share, not output', 'bad');
      add('really ' + P.e + '% = ' + fmtMJ(t.elecEnergy), 'really', 1);
      break;
    case 'addEffPct':
      add(fmtMJ(t.sunEnergy) + PLUS + fmtMJ(t.elecEnergy) + ' = ' + fmtMJ(c.elecEnergy), 'bad');
      add('exceeds incoming sunlight!', 'bad');
      add('really ' + P.e + '% = ' + fmtMJ(t.elecEnergy), 'really', 1);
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

// -- pure helpers ----------------------------------------------------------------------

function worldOf(params) {
  const P = { ...SolarArrayProblemScene.PARAMS };
  if (isObj(params)) {
    for (const k of Object.keys(SolarArrayProblemScene.PARAMS)) {
      if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
    }
  }
  return P;
}

function safe(p) { try { return SolarArrayProblemScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && SolarArrayProblemScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? SolarArrayProblemScene.METHODS[method].step : null;
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);
  const wrong = !!method && !RIGHT_SET.has(method);

  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && SolarArrayProblemScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: SolarArrayProblemScene.METHODS[cs.method].step };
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
  const claim = method ? (safe({ ...P, method }) || truth) : truth;
  const dur = method ? (wrong ? 1.75 : 1.45) : (cmp ? 1.0 : 0);
  return { P, truth, claim, upTo, method, mstep, shown, solved, draw, wrong, cmp, ghost, changed, dur };
}
