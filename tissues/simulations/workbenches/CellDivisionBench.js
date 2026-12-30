/**
 * CellDivisionBench.js - Botanical Illustrated Plant Meristem & Tree Growth Lab (SimScene + SimLook).
 *
 * Designed for W=680 x H=520 using CoAuthor's illustrated kit helpers (SimScene, SimLook):
 *   - 'meristem-nail' (also default for 'explore' and 'compare') ->
 *     Warm sunlit botanical scene with an organically illustrated tree (flared root buttresses
 *     entering layered soil strata, textured bark trunk with concentric growth-ring cutaway,
 *     multi-layered scalloped foliage canopy, branching roots with glowing root apical meristems,
 *     and a chunky brass nail pinned at 1.5 m beside a wooden meter-stick ruler).
 *   - Magnified circular Microscope Inset on the right (linked by dotted zoom leaders to the
 *     glowing Shoot Apical Meristem tip) shows small dense dividing meristem cells with thick
 *     organic cell walls, purple nuclei, and mitotic chromosomes pushing elongating cells
 *     downward as Years (0 -> 5) advances.
 *
 * Control: `cycleStage` in ['g1-diploid', 's-to-metaphase', 'anaphase-split'].
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, rr, drawFloor, drawShadow, pill, alpha, darken, lighten, mix,
  clamp, clamp01, lerp, font, Burst,
} from 'simulations/base/kit/SimLook.js';
import { emitObservation } from 'simulations/base/SceneWorlds.js';

const BENCH_Y = 404;
const STAGES = ['g1-diploid', 's-to-metaphase', 'anaphase-split'];

// Deterministic pseudo-random helper for organic botanical textures
function hash2(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------------------
// Vector Drawing Helpers (Botanical Illustration Polish, zero tofu glyphs)
// ---------------------------------------------------------------------------

function drawCheckIcon(ctx, x, y, r, col) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y + r * 0.05);
  ctx.lineTo(x - r * 0.12, y + r * 0.48);
  ctx.lineTo(x + r * 0.62, y - r * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawCloud(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.beginPath();
  ctx.arc(-18, 2, 12, 0, Math.PI * 2);
  ctx.arc(-2, -4, 16, 0, Math.PI * 2);
  ctx.arc(17, 2, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-18, 2, 35, 11);
  ctx.restore();
}

function drawUpChevron(ctx, x, y, r, col) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r, y + r * 0.48);
  ctx.lineTo(x, y - r * 0.48);
  ctx.lineTo(x + r, y + r * 0.48);
  ctx.stroke();
  ctx.restore();
}

function drawMeterBar(ctx, c, x, y, w, h, frac, fillCol, label, valueText) {
  const f = clamp01(frac);
  ctx.save();
  ctx.font = font(c, 800, 10.4);
  ctx.fillStyle = c.label;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(label, x, y - 3);
  ctx.textAlign = 'right';
  ctx.fillStyle = darken(fillCol, 0.18);
  ctx.fillText(valueText, x + w, y - 3);

  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = alpha(c.stroke, 0.22);
  ctx.fill();

  const fw = f > 0.01 ? Math.max(h, w * f) : 0;
  if (fw > 0) {
    rr(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.strokeStyle = darken(fillCol, 0.24);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = alpha('#ffffff', 0.45);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + h * 0.55, y + h * 0.32);
    ctx.lineTo(x + Math.max(h * 0.6, fw - h * 0.55), y + h * 0.32);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Botanical Scene Backdrop: Sunlit Sky, Hills, Grass & Layered Soil Strata
// ---------------------------------------------------------------------------

function drawGardenBackdrop(ctx, c, x, y, w, h, groundY, t) {
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.clip();

  // Warm sunlit sky gradient
  const sky = ctx.createLinearGradient(x, y, x, groundY);
  sky.addColorStop(0, '#93c5fd');
  sky.addColorStop(0.5, '#e0f2fe');
  sky.addColorStop(1, '#fef9c3');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, groundY - y);

  // Soft sunlit glow (top-right of garden frame)
  const sunX = x + w - 48, sunY = y + 38;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 52);
  sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  sunGlow.addColorStop(0.45, 'rgba(253, 224, 71, 0.28)');
  sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sunX, sunY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Gently drifting clouds
  const drift = (t * 4.5) % (w + 90);
  drawCloud(ctx, x + ((drift + 42) % (w + 80)) - 40, y + 32, 0.78);
  drawCloud(ctx, x + ((drift * 0.6 + 195) % (w + 80)) - 40, y + 60, 0.58);

  // Far distant forest hills
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.quadraticCurveTo(x + w * 0.28, groundY - 58, x + w * 0.62, groundY - 22);
  ctx.quadraticCurveTo(x + w * 0.85, groundY - 46, x + w, groundY - 16);
  ctx.lineTo(x + w, groundY);
  ctx.closePath();
  ctx.fill();

  // Closer rolling meadow hill
  ctx.fillStyle = '#6ee7b7';
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.quadraticCurveTo(x + w * 0.22, groundY - 32, x + w * 0.50, groundY - 12);
  ctx.quadraticCurveTo(x + w * 0.78, groundY - 38, x + w, groundY - 14);
  ctx.lineTo(x + w, groundY);
  ctx.closePath();
  ctx.fill();

  // Foreground meadow grass band
  const grassGrad = ctx.createLinearGradient(x, groundY - 10, x, groundY + 4);
  grassGrad.addColorStop(0, '#4ade80');
  grassGrad.addColorStop(1, '#16a34a');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(x, groundY - 9, w, 12);

  // Subtle organic grass tufts along the ground line
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let gx = x + 10; gx < x + w - 8; gx += 16) {
    const hTuft = 4 + hash2(gx, 1) * 5;
    const lean = (hash2(gx, 2) - 0.5) * 4;
    ctx.beginPath();
    ctx.moveTo(gx, groundY - 7);
    ctx.quadraticCurveTo(gx + lean * 0.5, groundY - 7 - hTuft * 0.6, gx + lean, groundY - 7 - hTuft);
    ctx.stroke();
  }

  // LAYERED SOIL STRATA (3 distinct botanical soil horizons)
  const soilH = y + h - groundY;
  // Stratum 1: Rich dark humus / topsoil
  const s1Grad = ctx.createLinearGradient(x, groundY, x, groundY + 18);
  s1Grad.addColorStop(0, '#5c3417');
  s1Grad.addColorStop(1, '#4a2710');
  ctx.fillStyle = s1Grad;
  ctx.fillRect(x, groundY, w, soilH);

  // Stratum 2: Warm loam subsoil with wavy upper edge
  ctx.fillStyle = '#6e3d1c';
  ctx.beginPath();
  ctx.moveTo(x, groundY + 16);
  for (let sx = x; sx <= x + w; sx += 24) {
    const wy = groundY + 15 + Math.sin(sx * 0.045) * 3;
    ctx.lineTo(sx, wy);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  // Stratum 3: Deep earthy clay horizon
  ctx.fillStyle = '#47220d';
  ctx.beginPath();
  ctx.moveTo(x, groundY + 38);
  for (let sx = x; sx <= x + w; sx += 28) {
    const wy = groundY + 38 + Math.cos(sx * 0.038 + 1.1) * 3.5;
    ctx.lineTo(sx, wy);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  // Organic soil texture: sand grains, clay crumbs & small pebbles
  for (let i = 0; i < 34; i++) {
    const px = x + 10 + hash2(i, 10) * (w - 20);
    const py = groundY + 6 + hash2(i, 11) * (soilH - 12);
    const pr = 1.6 + hash2(i, 12) * 3.2;
    ctx.fillStyle = i % 3 === 0
      ? 'rgba(217, 180, 143, 0.24)'
      : i % 3 === 1
        ? 'rgba(120, 53, 15, 0.45)'
        : 'rgba(254, 243, 199, 0.16)';
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.35, pr * 0.85, hash2(i, 13) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Clean outer border
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.strokeStyle = alpha(c.stroke, 0.65);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Wooden Meter-Stick Ruler (0m - 5m)
// ---------------------------------------------------------------------------

function drawWoodenRuler(ctx, c, rx, groundY, pxPerMeter, maxM = 5.4) {
  const rulerW = 24;
  const topY = groundY - maxM * pxPerMeter;
  const h = groundY - topY;

  ctx.save();
  drawShadow(ctx, c, rx + rulerW / 2, groundY + 1, 16, 3.5);

  // Wooden plank gradient
  const woodGrad = ctx.createLinearGradient(rx, topY, rx + rulerW, topY);
  woodGrad.addColorStop(0, '#fef08a');
  woodGrad.addColorStop(0.55, '#fde047');
  woodGrad.addColorStop(1, '#eab308');
  rr(ctx, rx, topY - 6, rulerW, h + 8, 4.5);
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Subtle vertical wood grain lines
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx + 6, topY - 2);
  ctx.lineTo(rx + 6, groundY);
  ctx.moveTo(rx + 12, topY - 2);
  ctx.lineTo(rx + 12, groundY);
  ctx.stroke();

  // Brass top cap
  rr(ctx, rx + 0.5, topY - 6, rulerW - 1, 7, 3);
  ctx.fillStyle = '#d97706';
  ctx.fill();

  // Tick marks every 0.5 m
  for (let m = 0; m <= 5; m += 0.5) {
    const ty = groundY - m * pxPerMeter;
    const isWhole = Math.abs(m - Math.round(m)) < 0.01;
    const isNailH = Math.abs(m - 1.5) < 0.01;
    ctx.strokeStyle = isNailH ? '#dc2626' : '#713f12';
    ctx.lineWidth = isNailH ? 2.6 : isWhole ? 1.7 : 1.05;
    ctx.beginPath();
    ctx.moveTo(rx + rulerW, ty);
    ctx.lineTo(rx + rulerW - (isWhole || isNailH ? 11 : 6.5), ty);
    ctx.stroke();

    if (isWhole) {
      ctx.font = font(c, 800, 9.2);
      ctx.fillStyle = '#713f12';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${m}m`, rx - 4, ty);
    } else if (isNailH) {
      ctx.font = font(c, 900, 9.5);
      ctx.fillStyle = '#dc2626';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('1.5m', rx - 4, ty);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Organically Illustrated Tree: Roots, Buttresses, Bark, Growth-Ring Cutaway,
// Multi-Layered Scalloped Foliage Canopy, and Apical Meristem Bud
// ---------------------------------------------------------------------------

function drawBranchingRoots(ctx, treeX, groundY, trunkW, u, t) {
  ctx.save();
  const rootDepth = 24 + u * 28;
  const rootSpread = 36 + u * 44;
  const pulse = Math.sin(t * 4.2) * 0.65;

  // Primary branching roots: [dirX, depthScale, ctrlOffset, branchSide]
  const primaries = [
    [-1.02, 0.72, -0.15, -1],
    [-0.52, 0.98, 0.12, -1],
    [0.04, 1.06, -0.08, 1],
    [0.54, 0.96, -0.12, 1],
    [1.04, 0.70, 0.16, 1],
  ];

  for (const [dirX, dScale, cOff, bSide] of primaries) {
    const startX = treeX + dirX * (trunkW * 0.28);
    const startY = groundY - 2;
    const ctrlX = treeX + dirX * rootSpread * (0.48 + cOff);
    const ctrlY = groundY + rootDepth * dScale * 0.56;
    const endX = treeX + dirX * rootSpread;
    const endY = groundY + rootDepth * dScale;
    const wBase = 4.4 - Math.abs(dirX) * 1.1;

    // Dark outline
    ctx.strokeStyle = '#3f1d0b';
    ctx.lineWidth = wBase + 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Warm root cortex
    ctx.strokeStyle = '#c27832';
    ctx.lineWidth = wBase;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Secondary lateral rootlet branching halfway down
    const midX = (startX + 2 * ctrlX + endX) * 0.25;
    const midY = (startY + 2 * ctrlY + endY) * 0.25;
    const subX = midX + (dirX * 0.65 + bSide * 0.35) * (16 + u * 12);
    const subY = midY + 11 + u * 7;

    ctx.strokeStyle = '#3f1d0b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.quadraticCurveTo((midX + subX) * 0.5, midY + 4, subX, subY);
    ctx.stroke();

    ctx.strokeStyle = '#d98a3c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.quadraticCurveTo((midX + subX) * 0.5, midY + 4, subX, subY);
    ctx.stroke();

    // Glowing green Root Apical Meristem tips (primary + secondary)
    for (const [tx, ty, rad] of [[endX, endY, 3.8], [subX, subY, 2.5]]) {
      const gr = ctx.createRadialGradient(tx, ty, 0.5, tx, ty, rad * 2.5);
      gr.addColorStop(0, 'rgba(74, 222, 128, 0.92)');
      gr.addColorStop(0.55, 'rgba(34, 197, 94, 0.35)');
      gr.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(tx, ty, rad * 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tx, ty, rad + pulse * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#4ade80';
      ctx.fill();
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Kurzgesagt-Style Botanical Tree: Flared Root Collar, Organic Tapered Trunk,
// Visible Y-Forked Wooden Branches, Layered Airy Foliage Crown & Apical Bud
// ---------------------------------------------------------------------------

function getTreeGeometry(treeX, groundY, shootTipY, u) {
  const trunkW = 16 + u * 18; // slender botanical taper: 16 px (Yr 0) -> 34 px (Yr 5)
  const forkY = groundY - lerp(71, 104, u);
  const crownH = Math.max(28, forkY - shootTipY);
  const spread = lerp(34, 72, u);

  // Gentle organic S-curve along the trunk from soil (p=0) to main fork (p=1)
  const centerX = (p) => treeX + Math.sin(p * Math.PI) * -3.0 + p * 1.4;
  const halfW = (p) => {
    const baseHalf = trunkW * 0.5;
    const topHalf = trunkW * 0.31;
    const rootFlare = p < 0.28 ? trunkW * 0.34 * Math.pow(1 - p / 0.28, 2.2) : 0;
    const forkSwell = p > 0.84 ? trunkW * 0.06 * ((p - 0.84) / 0.16) : 0;
    return lerp(baseHalf, topHalf, p) + rootFlare + forkSwell;
  };

  const edgeAtY = (y) => {
    const p = clamp01((groundY - y) / Math.max(1, groundY - forkY));
    const cx = centerX(p);
    const hw = halfW(p);
    return { cx, left: cx - hw, right: cx + hw, hw, p };
  };

  return {
    treeX,
    groundY,
    shootTipY,
    u,
    trunkW,
    forkY,
    forkX: centerX(1),
    crownH,
    spread,
    centerX,
    halfW,
    edgeAtY,
  };
}

function quadPt(x0, y0, cx, cy, x1, y1, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function drawTaperedBranch(ctx, x0, y0, cx, cy, x1, y1, wStart, wEnd) {
  const steps = 10;
  const leftPts = [];
  const rightPts = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const mt = 1 - f;
    const px = mt * mt * x0 + 2 * mt * f * cx + f * f * x1;
    const py = mt * mt * y0 + 2 * mt * f * cy + f * f * y1;
    // Tangent along quadratic bezier
    const tx = 2 * mt * (cx - x0) + 2 * f * (x1 - cx);
    const ty = 2 * mt * (cy - y0) + 2 * f * (y1 - cy);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const hw = lerp(wStart, wEnd, Math.pow(f, 0.82)) * 0.5;
    leftPts.push([px + nx * hw, py + ny * hw]);
    rightPts.push([px - nx * hw, py - ny * hw]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftPts[0][0], leftPts[0][1]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
  ctx.lineTo(x1, y1);
  for (let i = steps; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
  ctx.closePath();

  // Warm multi-tone bark shading (sunlit amber-brown left/top, deeper umber right/bottom)
  const midX = (x0 + x1) * 0.5;
  const midY = (y0 + y1) * 0.5;
  const grad = ctx.createLinearGradient(midX - 10, midY - 6, midX + 10, midY + 6);
  grad.addColorStop(0, '#c87a32');
  grad.addColorStop(0.45, '#8f4a1c');
  grad.addColorStop(1, '#54260d');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = '#3f1c09';
  ctx.lineWidth = 1.25;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Subtle sunlit amber highlight edge along upper-left side of branch
  ctx.strokeStyle = 'rgba(245, 194, 128, 0.34)';
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftPts[1][0], leftPts[1][1]);
  for (let i = 2; i < steps; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
  ctx.stroke();
  ctx.restore();
}

function drawLeafPuff(ctx, x, y, rx, ry, rot, colors, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Main rounded organic botanical puff
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  const grad = ctx.createLinearGradient(-rx * 0.85, -ry * 0.9, rx * 0.75, ry * 0.85);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.58, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft lower-right crescent shadow inside puff for crisp Kurzgesagt volume
  if (opts.shadow) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(rx * 0.16, ry * 0.24, rx * 0.96, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.strokeStyle = opts.shadow;
    ctx.lineWidth = Math.max(3, ry * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle warm sunlit highlight arc along upper-left rim
  if (opts.highlight) {
    ctx.strokeStyle = opts.highlight;
    ctx.lineWidth = Math.max(1.5, Math.min(3.0, ry * 0.13));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.82, ry * 0.78, 0, -Math.PI * 0.88, -Math.PI * 0.26);
    ctx.stroke();
  }

  if (opts.stroke) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = opts.strokeWidth || 1.25;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBotanicalFoliageBack(ctx, geom, sway) {
  const { treeX, groundY, forkX, forkY, crownH, spread, u } = geom;
  const s = lerp(0.58, 1.08, u);
  ctx.save();

  // Soft cast shadow on the meadow beneath the foliage crown
  ctx.fillStyle = 'rgba(20, 83, 45, 0.18)';
  ctx.beginPath();
  ctx.ellipse(treeX + 4, groundY - 2, spread * 0.88 + 14, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep pine back-canopy clusters (drawn BEHIND the Y-forked wooden branches)
  const backCols = ['#166534', '#14532d', '#0f3d22'];
  const backClusters = [
    [forkX - spread * 0.68 + sway * 0.7, forkY - crownH * 0.36, 26 * s, 21 * s, -0.14],
    [forkX + spread * 0.70 + sway * 0.7, forkY - crownH * 0.32, 27 * s, 21 * s, 0.16],
    [forkX - spread * 0.26 + sway * 0.85, forkY - crownH * 0.62, 29 * s, 24 * s, -0.08],
    [forkX + spread * 0.30 + sway * 0.85, forkY - crownH * 0.58, 28 * s, 23 * s, 0.1],
    [forkX + sway * 0.95, forkY - crownH * 0.74, 25 * s, 21 * s, 0],
  ];

  for (const [cx, cy, rx, ry, rot] of backClusters) {
    drawLeafPuff(ctx, cx, cy, rx, ry, rot, backCols, {
      stroke: '#0a2e1a',
      strokeWidth: 1.35,
    });
  }
  ctx.restore();
}

function drawOrganicTrunkAndBranches(ctx, c, geom, sway) {
  const { treeX, groundY, shootTipY, trunkW, forkX, forkY, crownH, spread, centerX, halfW } = geom;
  ctx.save();

  // Soft shadow directly under flared root collar
  drawShadow(ctx, c, treeX, groundY + 1.5, trunkW * 0.86 + 4, 4.8);

  // Sample smooth organic trunk silhouette from soil to fork
  const N = 18;
  const leftPts = [];
  const rightPts = [];
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const y = lerp(groundY + 3, forkY - 2, p);
    const cx = centerX(p);
    const hw = halfW(p);
    leftPts.push([cx - hw, y]);
    rightPts.push([cx + hw, y]);
  }

  const traceTrunkPath = () => {
    ctx.beginPath();
    ctx.moveTo(leftPts[0][0], leftPts[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
    ctx.closePath();
  };

  // --- 1. Graceful Y-forked wooden branches reaching upward into the crown ---
  // Left primary bough + Y-fork sub-branches
  const l0x = forkX - trunkW * 0.08;
  const l0y = forkY + 5;
  const lcx = forkX - spread * 0.28 + sway * 0.35;
  const lcy = forkY - crownH * 0.24;
  const l1x = forkX - spread * 0.62 + sway * 0.75;
  const l1y = forkY - crownH * 0.50;
  drawTaperedBranch(ctx, l0x, l0y, lcx, lcy, l1x, l1y, trunkW * 0.36, trunkW * 0.14);

  const lSplitA = quadPt(l0x, l0y, lcx, lcy, l1x, l1y, 0.56);
  drawTaperedBranch(
    ctx, lSplitA.x, lSplitA.y,
    lSplitA.x - spread * 0.20, lSplitA.y - crownH * 0.04,
    forkX - spread * 0.90 + sway, forkY - crownH * 0.42,
    trunkW * 0.18, 2.6
  );
  const lSplitB = quadPt(l0x, l0y, lcx, lcy, l1x, l1y, 0.72);
  drawTaperedBranch(
    ctx, lSplitB.x, lSplitB.y,
    lSplitB.x + spread * 0.02, lSplitB.y - crownH * 0.16,
    forkX - spread * 0.44 + sway * 0.9, forkY - crownH * 0.78,
    trunkW * 0.16, 2.4
  );

  // Right primary bough + Y-fork sub-branches (slightly staggered height for natural asymmetry)
  const r0x = forkX + trunkW * 0.08;
  const r0y = forkY + 2;
  const rcx = forkX + spread * 0.30 + sway * 0.35;
  const rcy = forkY - crownH * 0.20;
  const r1x = forkX + spread * 0.64 + sway * 0.75;
  const r1y = forkY - crownH * 0.46;
  drawTaperedBranch(ctx, r0x, r0y, rcx, rcy, r1x, r1y, trunkW * 0.34, trunkW * 0.13);

  const rSplitA = quadPt(r0x, r0y, rcx, rcy, r1x, r1y, 0.54);
  drawTaperedBranch(
    ctx, rSplitA.x, rSplitA.y,
    rSplitA.x + spread * 0.20, rSplitA.y - crownH * 0.03,
    forkX + spread * 0.92 + sway, forkY - crownH * 0.38,
    trunkW * 0.17, 2.5
  );
  const rSplitB = quadPt(r0x, r0y, rcx, rcy, r1x, r1y, 0.70);
  drawTaperedBranch(
    ctx, rSplitB.x, rSplitB.y,
    rSplitB.x - spread * 0.02, rSplitB.y - crownH * 0.16,
    forkX + spread * 0.46 + sway * 0.9, forkY - crownH * 0.74,
    trunkW * 0.15, 2.4
  );

  // Central ascending leader reaching gracefully up to the Shoot Apical Meristem tip
  const c0x = forkX;
  const c0y = forkY + 3;
  const ccx = forkX - 3.5 + sway * 0.5;
  const ccy = forkY - crownH * 0.48;
  const c1x = treeX + sway * 1.05;
  const c1y = shootTipY + 9;
  drawTaperedBranch(ctx, c0x, c0y, ccx, ccy, c1x, c1y, trunkW * 0.28, 2.8);

  const cSplitL = quadPt(c0x, c0y, ccx, ccy, c1x, c1y, 0.52);
  drawTaperedBranch(
    ctx, cSplitL.x, cSplitL.y,
    cSplitL.x - spread * 0.14, cSplitL.y - crownH * 0.12,
    forkX - spread * 0.24 + sway * 0.95, forkY - crownH * 0.82,
    trunkW * 0.13, 2.1
  );
  const cSplitR = quadPt(c0x, c0y, ccx, ccy, c1x, c1y, 0.60);
  drawTaperedBranch(
    ctx, cSplitR.x, cSplitR.y,
    cSplitR.x + spread * 0.14, cSplitR.y - crownH * 0.10,
    forkX + spread * 0.25 + sway * 0.95, forkY - crownH * 0.78,
    trunkW * 0.12, 2.0
  );

  // --- 2. Tapered main woody trunk with warm multi-tone bark shading ---
  traceTrunkPath();
  const barkGrad = ctx.createLinearGradient(treeX - trunkW * 0.72, 0, treeX + trunkW * 0.68, 0);
  barkGrad.addColorStop(0, '#d9924c');   // sunlit amber-brown left edge
  barkGrad.addColorStop(0.24, '#b86a2a');
  barkGrad.addColorStop(0.62, '#854318');
  barkGrad.addColorStop(1, '#4c210b');   // deeper umber right edge
  ctx.fillStyle = barkGrad;
  ctx.fill();

  // Clip inside trunk for crisp vertical bark grooves & sunlit ridge highlights
  ctx.save();
  traceTrunkPath();
  ctx.clip();

  // Warm sunlit rim strip along the left edge of the bark
  ctx.strokeStyle = 'rgba(253, 224, 171, 0.34)';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const [lx, ly] = leftPts[i];
    if (i === 0) ctx.moveTo(lx + 1.8, ly);
    else ctx.lineTo(lx + 1.8, ly);
  }
  ctx.stroke();

  // Crisp organic vertical bark grooves curving along the trunk contour
  const nGrooves = Math.max(4, Math.round(trunkW / 4.5));
  for (let i = 0; i < nGrooves; i++) {
    const frac = -0.68 + ((i + 0.5) / nGrooves) * 1.38;
    const isHighlight = i % 3 === 1;
    const pStart = hash2(i, 31) * 0.12;
    const pEnd = 0.86 + hash2(i, 32) * 0.14;
    ctx.strokeStyle = isHighlight
      ? 'rgba(232, 168, 102, 0.32)'
      : 'rgba(54, 21, 7, 0.48)';
    ctx.lineWidth = isHighlight ? 1.05 : 1.35;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const p = lerp(pStart, pEnd, k / 10);
      const y = lerp(groundY + 2, forkY, p);
      const wave = Math.sin(p * 6.5 + i * 1.9) * 0.9;
      const gx = centerX(p) + frac * halfW(p) + wave;
      if (k === 0) ctx.moveTo(gx, y);
      else ctx.lineTo(gx, y);
    }
    ctx.stroke();
  }

  // Subtle shaded root-collar crease at the soil entry
  ctx.strokeStyle = 'rgba(42, 16, 5, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(treeX - trunkW * 0.18, groundY - 12);
  ctx.quadraticCurveTo(treeX - trunkW * 0.24, groundY - 4, treeX - trunkW * 0.36, groundY + 2);
  ctx.moveTo(treeX + trunkW * 0.14, groundY - 10);
  ctx.quadraticCurveTo(treeX + trunkW * 0.22, groundY - 3, treeX + trunkW * 0.34, groundY + 2);
  ctx.stroke();

  ctx.restore(); // end trunk clip

  // Crisp trunk outline (open gently at the top fork so branches merge seamlessly)
  ctx.strokeStyle = '#3f1c09';
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(leftPts[0][0], leftPts[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rightPts[0][0], rightPts[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
  ctx.stroke();

  ctx.restore();
}

function drawBotanicalFoliageFront(ctx, geom, sway) {
  const { forkX, forkY, crownH, spread, u } = geom;
  const s = lerp(0.58, 1.08, u);
  ctx.save();

  // Mid-layer emerald clusters perched around the branch tips
  // (arranged asymmetrically with an airy window over the main Y-fork so branches show through!)
  const midCols = ['#22c55e', '#16a34a', '#15803d'];
  const midClusters = [
    [forkX - spread * 0.90 + sway, forkY - crownH * 0.44, 24 * s, 18.5 * s, -0.18],
    [forkX + spread * 0.92 + sway, forkY - crownH * 0.38, 25 * s, 18.5 * s, 0.16],
    [forkX - spread * 0.52 + sway * 0.88, forkY - crownH * 0.72, 26 * s, 21 * s, -0.12],
    [forkX + spread * 0.54 + sway * 0.88, forkY - crownH * 0.66, 25 * s, 20 * s, 0.14],
    [forkX + spread * 0.22 + sway * 0.95, forkY - crownH * 0.84, 22 * s, 18 * s, 0.08],
    [forkX - spread * 0.18 + sway * 0.95, forkY - crownH * 0.88, 23 * s, 18.5 * s, -0.06],
  ];

  for (const [cx, cy, rx, ry, rot] of midClusters) {
    drawLeafPuff(ctx, cx, cy, rx, ry, rot, midCols, {
      shadow: 'rgba(15, 76, 40, 0.30)',
      highlight: 'rgba(220, 252, 231, 0.42)',
      stroke: '#14532d',
      strokeWidth: 1.2,
    });
  }

  // Sunlit sage/lime upper-left foliage clusters catching warm sunlight
  const sunlitCols = ['#86efac', '#4ade80', '#22c55e'];
  const sunlitClusters = [
    [forkX - spread * 0.78 + sway, forkY - crownH * 0.52, 16.5 * s, 13 * s, -0.22],
    [forkX - spread * 0.44 + sway * 0.92, forkY - crownH * 0.78, 18.5 * s, 14.5 * s, -0.14],
    [forkX - spread * 0.10 + sway * 0.98, forkY - crownH * 0.92, 17 * s, 13.5 * s, -0.08],
    [forkX + spread * 0.40 + sway * 0.9, forkY - crownH * 0.72, 16 * s, 12.5 * s, 0.12],
    [forkX + spread * 0.82 + sway, forkY - crownH * 0.44, 15 * s, 11.5 * s, 0.18],
  ];

  for (const [cx, cy, rx, ry, rot] of sunlitClusters) {
    drawLeafPuff(ctx, cx, cy, rx, ry, rot, sunlitCols, {
      highlight: 'rgba(254, 249, 195, 0.56)',
    });
  }

  // Crisp subtle leaf-tuft accent arcs inside the crown for airy layered texture
  ctx.strokeStyle = 'rgba(20, 83, 45, 0.28)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  const tufts = [
    [forkX - spread * 0.60 + sway * 0.85, forkY - crownH * 0.56, 8.5 * s],
    [forkX + spread * 0.58 + sway * 0.85, forkY - crownH * 0.50, 8.5 * s],
    [forkX + spread * 0.08 + sway * 0.92, forkY - crownH * 0.74, 9 * s],
  ];
  for (const [tx, ty, tr] of tufts) {
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawApicalShootBud(ctx, tipX, shootTipY, t) {
  ctx.save();
  const glowR = 17 + Math.sin(t * 5) * 2.8;
  const tipGr = ctx.createRadialGradient(tipX, shootTipY, 2, tipX, shootTipY, glowR);
  tipGr.addColorStop(0, 'rgba(134, 239, 172, 0.96)');
  tipGr.addColorStop(0.52, 'rgba(34, 197, 94, 0.38)');
  tipGr.addColorStop(1, 'rgba(34, 197, 94, 0)');
  ctx.fillStyle = tipGr;
  ctx.beginPath();
  ctx.arc(tipX, shootTipY, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Pair of tiny unfurling primordial leaves flanking the apical dome
  ctx.fillStyle = '#4ade80';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 1.3;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(tipX, shootTipY + 4);
    ctx.quadraticCurveTo(tipX + sd * 10, shootTipY - 1, tipX + sd * 8.5, shootTipY - 7);
    ctx.quadraticCurveTo(tipX + sd * 3, shootTipY - 3, tipX, shootTipY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Central glowing apical meristem dome
  ctx.beginPath();
  ctx.ellipse(tipX, shootTipY - 1, 4.4, 6.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#bef264';
  ctx.fill();
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle upward growth chevron
  const chevOff = (t * 13) % 9;
  drawUpChevron(ctx, tipX, shootTipY - 13 - chevOff * 0.45, 4.4, '#15803d');
  ctx.restore();
}

function drawBrassNail(ctx, x, y, glow = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Drop shadow on bark & air behind nail
  ctx.fillStyle = 'rgba(28, 12, 4, 0.36)';
  ctx.beginPath();
  ctx.ellipse(12, 5.5, 16, 3.2, 0.04, 0, Math.PI * 2);
  ctx.fill();

  // Subtle highlight glow around nail
  if (glow > 0.02) {
    const gr = ctx.createRadialGradient(14, 0, 2, 14, 0, 20);
    gr.addColorStop(0, `rgba(251, 191, 36, ${(0.5 * glow).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(14, 0, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tapered brass shaft embedded into bark on the left
  const shaftGrad = ctx.createLinearGradient(0, -4, 0, 4);
  shaftGrad.addColorStop(0, '#fef08a');
  shaftGrad.addColorStop(0.35, '#f59e0b');
  shaftGrad.addColorStop(1, '#92400e');
  ctx.beginPath();
  ctx.moveTo(-6, -2.4);
  ctx.lineTo(22, -3.4);
  ctx.lineTo(22, 3.4);
  ctx.lineTo(-6, 2.4);
  ctx.closePath();
  ctx.fillStyle = shaftGrad;
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Chunky beveled brass nail head on the right
  const headGrad = ctx.createLinearGradient(20, -9, 29, 9);
  headGrad.addColorStop(0, '#fef08a');
  headGrad.addColorStop(0.45, '#fbbf24');
  headGrad.addColorStop(1, '#b45309');
  rr(ctx, 20.5, -9, 8.5, 18, 3.2);
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Specular gleam on nail head
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(22.6, -6.2, 2.2, 5.8);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Magnified Circular Microscope Inset: Shoot Apical Meristem Dividing Cells
// ---------------------------------------------------------------------------

function drawMeristemMicroscope(ctx, c, cx, cy, r, tipX, tipY, years, t) {
  ctx.save();

  // Dotted zoom target circle around the Shoot Apical Meristem tip
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(tipX, tipY - 1, 11, 0, Math.PI * 2);
  ctx.stroke();

  // Converging dotted zoom leader lines from Shoot Tip -> Microscope Lens
  ctx.strokeStyle = 'rgba(21, 128, 61, 0.58)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(tipX + 9, tipY - 7);
  ctx.lineTo(cx - r * 0.72, cy - r * 0.68);
  ctx.moveTo(tipX + 9, tipY + 6);
  ctx.lineTo(cx - r * 0.72, cy + r * 0.68);
  ctx.stroke();
  ctx.setLineDash([]);

  // Drop shadow under circular microscope bezel
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 4, r + 5, 0, Math.PI * 2);
  ctx.fill();

  // Clipped circular microscope field of view
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Soft botanical slide illumination background
  const bg = ctx.createRadialGradient(cx - 14, cy - 18, 6, cx, cy, r * 1.15);
  bg.addColorStop(0, '#f0fdf4');
  bg.addColorStop(0.7, '#dcfce7');
  bg.addColorStop(1, '#bbf7d0');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle arching embryonic leaf primordia framing the dome
  ctx.fillStyle = '#86efac';
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + 16);
  ctx.quadraticCurveTo(cx - r * 0.74, cy - r * 0.62, cx - r * 0.34, cy - r * 0.78);
  ctx.quadraticCurveTo(cx - r * 0.42, cy - r * 0.2, cx - r * 0.46, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + r, cy + 16);
  ctx.quadraticCurveTo(cx + r * 0.74, cy - r * 0.62, cx + r * 0.34, cy - r * 0.78);
  ctx.quadraticCurveTo(cx + r * 0.42, cy - r * 0.2, cx + r * 0.46, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoot Apical Meristem tissue body clipped to a smooth botanical dome
  const domeTop = cy - r * 0.66;
  const halfW = r * 0.56;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy + r + 4);
  ctx.lineTo(cx - halfW, domeTop + 26);
  ctx.quadraticCurveTo(cx - halfW, domeTop, cx, domeTop);
  ctx.quadraticCurveTo(cx + halfW, domeTop, cx + halfW, domeTop + 26);
  ctx.lineTo(cx + halfW, cy + r + 4);
  ctx.closePath();
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.clip();

  // Cells in radial files pushed DOWNWARD as years advance!
  // Near top (meristem zone): small dense cells, big purple nuclei, mitotic chromosomes!
  // Further down (elongation zone): cells lengthen and grow a pale-aqua vacuole!
  const cols = 4;
  const colW = (halfW * 2) / cols;
  const flow = years * 2.15; // smooth downward cell progression as Years slider moves 0 -> 5
  const flowFrac = flow - Math.floor(flow);
  const flowInt = Math.floor(flow);

  // Build progressive row boundaries from domeTop downward
  const rowYs = [domeTop];
  let currY = domeTop + flowFrac * 11;
  let rowIdx = 0;
  while (currY < cy + r + 18 && rowIdx < 16) {
    const dist = Math.max(0, currY - domeTop);
    const elong = clamp01((dist - 36) / 60);
    const cellH = lerp(13.5, 29, elong * elong);
    rowYs.push(currY);
    currY += cellH;
    rowIdx++;
  }
  rowYs.push(cy + r + 24);

  for (let ri = 0; ri < rowYs.length - 1; ri++) {
    const y0 = rowYs[ri];
    const y1 = rowYs[ri + 1];
    const ch = y1 - y0;
    if (ch < 4) continue;
    const midY = (y0 + y1) * 0.5;
    const dist = Math.max(0, midY - domeTop);
    const isMeristem = dist < 48;
    const elong = clamp01((dist - 36) / 62);
    const cellId = ri - flowInt;

    for (let ci = 0; ci < cols; ci++) {
      const jitterL = ci > 0 ? (hash2(cellId, ci + 5) - 0.5) * 3.2 : 0;
      const jitterR = ci < cols - 1 ? (hash2(cellId, ci + 6) - 0.5) * 3.2 : 0;
      const x0 = cx - halfW + ci * colW + jitterL;
      const x1 = cx - halfW + (ci + 1) * colW + jitterR;
      const cw = x1 - x0;
      const pad = 1.3;

      // Cell wall & cytoplasm fill (dense golden-green in meristem, paler as vacuole grows)
      rr(ctx, x0 + pad, y0 + pad, Math.max(3, cw - pad * 2), Math.max(3, ch - pad * 2), Math.min(4.5, ch * 0.28));
      ctx.fillStyle = isMeristem ? '#d9f99d' : '#ecfccb';
      ctx.fill();
      ctx.strokeStyle = '#3f6212'; // thick organic plant cell wall
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Inner cell wall highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x0 + pad + 1.5, y1 - pad - 1.5);
      ctx.lineTo(x0 + pad + 1.5, y0 + pad + 1.5);
      ctx.lineTo(x1 - pad - 1.5, y0 + pad + 1.5);
      ctx.stroke();

      const cellCx = (x0 + x1) * 0.5;
      const cellCy = (y0 + y1) * 0.5;

      // Growing central vacuole in elongating cells below the meristem
      if (elong > 0.14 && ch > 14) {
        const vw = cw * (0.28 + 0.32 * elong);
        const vh = (ch - 7) * (0.34 + 0.42 * elong);
        rr(ctx, cellCx - vw * 0.5 - 1.5, cellCy - vh * 0.5, vw, vh, Math.min(vw, vh) * 0.42);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Nucleus or actively dividing Mitotic Chromosomes in meristem!
      const nr = Math.min(cw, 16) * (0.31 - 0.1 * elong);
      const isDividing = isMeristem && hash2(cellId + 31, ci + 17) < 0.34 && ch > 9;
      if (isDividing) {
        // Mitotic metaphase / anaphase chromosomes!
        const sep = 1.6 + 1.2 * Math.sin(t * 3.5 + cellId);
        ctx.strokeStyle = '#6d28d9';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (const dx of [-3, 0, 3]) {
          ctx.beginPath();
          ctx.moveTo(cellCx + dx - 1, cellCy - sep);
          ctx.lineTo(cellCx + dx + 1, cellCy - sep + 2.2);
          ctx.moveTo(cellCx + dx - 1, cellCy + sep);
          ctx.lineTo(cellCx + dx + 1, cellCy + sep - 2.2);
          ctx.stroke();
        }
      } else if (nr > 1.8) {
        const nx = elong > 0.35 ? x1 - nr - 3 : cellCx;
        const ny = elong > 0.35 ? y0 + Math.max(nr + 3, ch * 0.28) : cellCy;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fillStyle = '#7c3aed';
        ctx.fill();
        ctx.strokeStyle = '#4c1d95';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        // Nucleolus highlight
        ctx.beginPath();
        ctx.arc(nx - nr * 0.28, ny - nr * 0.28, nr * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(233, 213, 255, 0.72)';
        ctx.fill();
      }
    }
  }
  ctx.restore(); // end dome clip

  // Crisp botanical dome outline
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy + r + 2);
  ctx.lineTo(cx - halfW, domeTop + 26);
  ctx.quadraticCurveTo(cx - halfW, domeTop, cx, domeTop);
  ctx.quadraticCurveTo(cx + halfW, domeTop, cx + halfW, domeTop + 26);
  ctx.lineTo(cx + halfW, cy + r + 2);
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Subtle downward cell-flow arrow inside right margin of lens
  const ay = cy - 4 + ((t * 14) % 10);
  ctx.strokeStyle = 'rgba(109, 40, 217, 0.65)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + halfW + 10, ay - 10);
  ctx.lineTo(cx + halfW + 10, ay + 10);
  ctx.moveTo(cx + halfW + 6.5, ay + 6.5);
  ctx.lineTo(cx + halfW + 10, ay + 10.5);
  ctx.lineTo(cx + halfW + 13.5, ay + 6.5);
  ctx.stroke();

  // Glass lens specular reflection arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, -Math.PI * 0.82, -Math.PI * 0.45);
  ctx.stroke();

  ctx.restore(); // end circular lens clip

  // Metallic microscope lens bezel
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Top microscope label badge
  pill(
    ctx, c,
    'Shoot Meristem (400x)',
    cx, cy - r + 2,
    { bg: '#6d28d9', ink: '#ffffff', size: 10 }
  );

  // Clean 1-line caption below microscope rim
  ctx.font = font(c, 700, 9.8);
  ctx.fillStyle = '#4c1d95';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Dividing cells push new wood down', cx, cy + r + 8);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main SimScene Class
// ---------------------------------------------------------------------------

export class CellDivisionBench extends SimScene {
  static WORKBENCH_PRESETS = {
    explore: { label: 'explore' },
    compare: { label: 'compare' },
    'meristem-nail': { label: 'meristem-nail' },
  };
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static DRAGGABLE = true;
  static ARIA_LABEL = 'Interactive plant meristem growth workbench showing an organically illustrated tree with a brass nail at 1.5 m height beside a meter ruler and a magnified microscope inset of dividing apical meristem cells as the shoot tip climbs from 2.5 m to 5.0 m.';
  static CONTROLS = [
    {
      type: 'segmented',
      id: 'cycleStage',
      label: 'Growth Stage',
      value: 'g1-diploid',
      options: [
        { value: 'g1-diploid', label: 'Year 0 (Start)' },
        { value: 's-to-metaphase', label: 'Growing' },
        { value: 'anaphase-split', label: 'Year 5 (Tall)' },
      ],
    },
  ];

  enter() {
    this._s = {
      scenarioMode: 'meristem-nail',
      cycleStage: 'g1-diploid',
      hideObsText: false,
      years: 0,
      growing: false,
      celebratedMax: false,
      t: 0,
      burst: null,
    };
    this._hitZones = [];
    this._dragging = null;
    this.animateFor(6000);
  }

  getControlValue(id) {
    if (id === 'cycleStage') return this._s?.cycleStage ?? 'g1-diploid';
    return undefined;
  }

  applyPreset(presetId, preset) {
    if (!this._s) this.enter();
    const p = preset && typeof preset.params === 'object' ? preset.params : (preset || {});
    this._s.scenarioMode = 'meristem-nail';
    this._s.cycleStage = STAGES.includes(p.cycleStage) ? p.cycleStage : 'g1-diploid';
    this._s.hideObsText = Boolean(p.hideObsText || p.hideSpoilers);

    if (typeof p.years === 'number') {
      this._s.years = clamp(p.years, 0, 5);
    } else if (presetId === 'compare' || this._s.cycleStage === 'anaphase-split') {
      this._s.years = 5;
    } else if (presetId === 'meristem-nail') {
      this._s.years = 1;
    } else {
      this._s.years = 0;
    }

    this._s.growing = false;
    this._s.celebratedMax = this._s.years >= 4.9;
    this._s.burst = null;
    this.animateFor(7000);
  }

  onControlChange(id, value) {
    if (!this._s) this.enter();
    if (id !== 'cycleStage' || !STAGES.includes(value)) return;
    this._s.cycleStage = value;
    if (value === 'g1-diploid') {
      this._s.years = 0;
      this._s.growing = false;
      this._s.celebratedMax = false;
    } else if (value === 's-to-metaphase') {
      this._s.years = 2.5;
      this._s.growing = true;
    } else {
      this._s.years = 5;
      this._s.growing = false;
      this._triggerCelebration(224, 126);
    }
    this.animateFor(8000);
    if (!this._applyingEpisodeState) {
      emitObservation(this, { control: id, value, source: 'learner' });
    }
  }

  _emitStage(value) {
    this._s.cycleStage = value;
    if (!this._applyingEpisodeState) {
      emitObservation(this, { control: 'cycleStage', value, source: 'learner' });
    }
  }

  _triggerCelebration(x, y) {
    try {
      this._s.burst = new Burst(x, y, { n: 16 });
    } catch {
      this._s.burst = null;
    }
  }

  update(dt) {
    if (!this._s) return;
    this._s.t += dt;
    if (this._s.growing) {
      this._s.years = Math.min(5, this._s.years + dt * 1.45);
      if (this._s.years >= 5) {
        this._s.growing = false;
        if (!this._s.celebratedMax) {
          this._s.celebratedMax = true;
          this._triggerCelebration(224, 126);
        }
        this._emitStage('anaphase-split');
      }
    }
    if (this._s.burst) {
      this._s.burst.update(dt);
      if (this._s.burst.done) this._s.burst = null;
    }
  }

  busy() {
    if (!this._s) return false;
    return Boolean(this._s.growing || this._s.burst || this._s.t < 6);
  }

  pointerDown(pt) {
    if (this._workbenchReadOnly || !this._s) return;
    for (const z of this._hitZones) {
      if (pt.x >= z.x && pt.x <= z.x + z.w && pt.y >= z.y && pt.y <= z.y + z.h) {
        if (z.kind === 'slider') {
          this._dragging = z;
          this._applySlider(z, pt.x);
          this.animateFor(7000);
          return;
        }
        if (z.kind === 'button') {
          z.onClick();
          this.animateFor(8000);
          this.requestUiUpdate?.();
          return;
        }
      }
    }
  }

  pointerMove(pt) {
    if (!this._dragging || this._workbenchReadOnly) return;
    this._applySlider(this._dragging, pt.x);
    this.animateFor(5000);
  }

  pointerUp() {
    this._dragging = null;
  }

  _applySlider(z, px) {
    const u = clamp01((px - z.x) / Math.max(1, z.w));
    if (z.id === 'years') {
      this._s.growing = false;
      this._s.years = Math.round(u * 50) / 10; // smooth 0.1-year steps from 0.0 to 5.0
      if (this._s.years >= 4.8 && !this._s.celebratedMax) {
        this._s.celebratedMax = true;
        this._triggerCelebration(224, 126);
      } else if (this._s.years < 4.0) {
        this._s.celebratedMax = false;
      }
      this._emitStage(this._s.years < 0.5 ? 'g1-diploid' : this._s.years >= 4.5 ? 'anaphase-split' : 's-to-metaphase');
    }
  }

  // -------------------------------------------------------------------------
  // Shared UI Chrome
  // -------------------------------------------------------------------------

  _drawHeader(ctx, c, title, subtitle) {
    ctx.save();
    rr(ctx, 16, 10, W - 32, 44, 12);
    ctx.fillStyle = alpha(c.bgSurface, 0.95);
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = font(c, 900, 15);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 28, 14);
    if (subtitle) {
      ctx.font = font(c, 600, 11);
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(subtitle, 28, 34);
    }
    ctx.restore();
  }

  _drawButton(ctx, c, x, y, w, h, label, active, onClick, toneCol = null) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'button', x, y, w, h, onClick });
    const col = toneCol || c.accent;
    const bg = active ? col : c.bgSurface;
    ctx.save();
    rr(ctx, x, y + 3.5, w, h, 10);
    ctx.fillStyle = active ? darken(col, 0.28) : darken(c.stroke, 0.16);
    ctx.fill();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = active ? darken(col, 0.2) : c.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = font(c, 800, 12.5);
    ctx.fillStyle = active ? '#ffffff' : c.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  _drawSlider(ctx, c, id, x, y, w, u, label, valueText) {
    if (this._workbenchReadOnly) return;
    this._hitZones.push({ kind: 'slider', id, x, y: y - 16, w, h: 38 });
    ctx.save();
    ctx.font = font(c, 800, 11.5);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, y - 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = darken(c.good, 0.16);
    ctx.fillText(valueText, x + w, y - 8);

    rr(ctx, x, y, w, 10, 5);
    ctx.fillStyle = alpha(c.stroke, 0.42);
    ctx.fill();
    rr(ctx, x, y, Math.max(10, w * clamp01(u)), 10, 5);
    ctx.fillStyle = c.good;
    ctx.fill();

    const kx = x + w * clamp01(u);
    ctx.beginPath();
    ctx.arc(kx, y + 5, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = c.bgSurface;
    ctx.fill();
    ctx.strokeStyle = c.good;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Main Render: Meristem & Brass Nail Experiment + Microscope Inset
  // -------------------------------------------------------------------------

  draw(ctx, c) {
    if (!this._s) this.enter();
    this._hitZones = [];
    const s = this._s;
    const yr = clamp(s.years, 0, 5);
    const u = yr / 5; // 0.0 -> 1.0
    const treeHeightM = 2.5 + u * 2.5; // 2.5 m -> 5.0 m
    const girthCm = Math.round(24 + u * 28); // 24 cm -> 52 cm

    // Neutral lab surface + bench floor
    ctx.save();
    ctx.fillStyle = c.bgSurface;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    drawFloor(ctx, c, BENCH_Y, { seams: true });

    this._drawHeader(
      ctx, c,
      'Plant Meristems: Why the Trunk Nail Stays at 1.5 m',
      'Apical meristem adds new cells at shoot & root tips; lateral cambium widens girth - lower wood stays put!'
    );

    // LEFT BOTANICAL GARDEN SCENE (x = 18..400, y = 62..396)
    const gx = 18, gy = 62, gw = 382, gh = 334;
    const groundY = gy + 272; // y = 334
    const pxPerMeter = 42; // 5.0 m = 210 px -> shootTipY = 124 (62 px headroom!)
    drawGardenBackdrop(ctx, c, gx, gy, gw, gh, groundY, s.t);

    // Crisp wooden meter-stick ruler (0m - 5m)
    const rulerX = gx + 38;
    drawWoodenRuler(ctx, c, rulerX, groundY, pxPerMeter, 5.4);

    // Tree geometry
    const treeX = gx + 206;
    const shootTipY = groundY - treeHeightM * pxPerMeter;
    const nailY = groundY - 1.5 * pxPerMeter; // LOCKED AT 1.5 m!
    const treeGeom = getTreeGeometry(treeX, groundY, shootTipY, u);
    const sway = Math.sin(s.t * 2.1) * 2.2;

    // 1. Branching underground roots with glowing green Root Apical Meristem tips
    drawBranchingRoots(ctx, treeX, groundY, treeGeom.trunkW, u, s.t);

    // 2. Deep-pine back foliage crown & soft ground shadow (behind branches)
    drawBotanicalFoliageBack(ctx, treeGeom, sway);

    // 3. Slender flared woody trunk with warm bark shading & visible Y-forked branches
    drawOrganicTrunkAndBranches(ctx, c, treeGeom, sway);

    // 4. Airy, asymmetric, layered Kurzgesagt foliage clusters perched around branches
    drawBotanicalFoliageFront(ctx, treeGeom, sway);

    // 5. Glowing Shoot Apical Meristem bud at exact top height
    const tipX = treeX + sway * 1.05;
    drawApicalShootBud(ctx, tipX, shootTipY, s.t);

    // Top Height Indicator Pill (positioned cleanly left of tip so zoom leaders to right are clear!)
    pill(
      ctx, c,
      `Tip: ${treeHeightM.toFixed(1)} m`,
      clamp(tipX - 78, gx + 88, gx + 166),
      Math.max(gy + 20, shootTipY + 2),
      { bg: '#16a34a', ink: '#ffffff', size: 10.4 }
    );

    // 6. Horizontal red laser-ruler reference line at 1.5 m -> Brass Nail
    const nailEdge = treeGeom.edgeAtY(nailY);
    const nailAnchorX = nailEdge.right - 1.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.26)';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(rulerX + 24, nailY);
    ctx.lineTo(nailAnchorX + 22, nailY);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(rulerX + 24, nailY);
    ctx.lineTo(nailAnchorX + 22, nailY);
    ctx.stroke();
    ctx.restore();

    // 6. Chunky shiny brass nail with shadow pinned at 1.5 m
    drawBrassNail(ctx, nailAnchorX, nailY, 0.65 + 0.35 * Math.sin(s.t * 4));

    // Crisp Nail Locked Pill to the right of the nail
    pill(
      ctx, c,
      'Nail: 1.5 m',
      Math.min(gx + gw - 46, nailAnchorX + 68),
      nailY,
      { bg: '#dc2626', ink: '#ffffff', size: 10.4 }
    );

    // Subtle root meristem caption inside deep soil
    ctx.save();
    ctx.font = font(c, 800, 9.6);
    ctx.fillStyle = '#bbf7d0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Root Apical Meristem (grows deeper)', treeX, gy + gh - 5);
    ctx.restore();

    // RIGHT PANEL: MICROSCOPE INSET + GROWTH TRACKER + INSIGHT (x = 412..664, y = 62..396)
    const rx = 412, ry = 62, rw = 252, rh = 334;
    rr(ctx, rx, ry, rw, rh, 14);
    ctx.fillStyle = alpha(c.bgSurface, 0.96);
    ctx.fill();
    ctx.strokeStyle = yr >= 4.5 ? c.good : c.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Magnified circular Microscope Inset (connected by dotted zoom leaders to Shoot Tip!)
    const scopeCx = rx + rw * 0.5;
    const scopeCy = ry + 78;
    const scopeR = 64;
    drawMeristemMicroscope(ctx, c, scopeCx, scopeCy, scopeR, tipX, shootTipY, yr, s.t);

    // Subtle divider below microscope caption
    const divY = ry + 166;
    ctx.save();
    ctx.strokeStyle = alpha(c.stroke, 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx + 14, divY);
    ctx.lineTo(rx + rw - 14, divY);
    ctx.stroke();
    ctx.restore();

    // Growth Tracker Header
    ctx.font = font(c, 900, 12.2);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Growth Tracker', rx + 14, divY + 7);

    pill(
      ctx, c,
      `Year ${yr.toFixed(1)} / 5.0`,
      rx + rw - 52, divY + 14,
      { bg: c.accent, ink: '#ffffff', size: 10 }
    );

    // 3 Crisp Growth Tracker Bars
    drawMeterBar(
      ctx, c, rx + 14, divY + 42, rw - 28, 9,
      treeHeightM / 5.0,
      c.good,
      'Shoot Tip (Apical)',
      `${treeHeightM.toFixed(1)} m`
    );
    drawMeterBar(
      ctx, c, rx + 14, divY + 70, rw - 28, 9,
      girthCm / 56,
      '#d97706',
      'Trunk Girth (Cambium)',
      `${girthCm} cm`
    );
    drawMeterBar(
      ctx, c, rx + 14, divY + 98, rw - 28, 9,
      1.5 / 5.0,
      c.bad,
      'Brass Nail Height',
      '1.5 m (Fixed!)'
    );

    // Concise 2-Line Insight Box (y = divY + 116 .. ry + rh - 8)
    const dx = rx + 10, dy = divY + 115, dw = rw - 20, dh = 44;
    rr(ctx, dx, dy, dw, dh, 10);
    ctx.fillStyle = alpha(c.good, 0.13);
    ctx.fill();
    ctx.strokeStyle = alpha(c.good, 0.52);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawCheckIcon(ctx, dx + 14, dy + dh * 0.5, 5.8, c.good);
    ctx.font = font(c, 700, 10);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (s.hideObsText) {
      ctx.fillText('Drag Years (0 to 5) to watch', dx + 26, dy + 8);
      ctx.fillText('which parts grow and which stay put.', dx + 26, dy + 23);
    } else {
      ctx.fillText('Tips add height; cambium widens girth.', dx + 26, dy + 8);
      ctx.fillText('Mature wood at 1.5 m never lifts up!', dx + 26, dy + 23);
    }

    // Dedicated bottom control tray (below BENCH_Y, y = 446..494)
    this._drawSlider(
      ctx, c, 'years', 28, 466, 412, u,
      'Years Grown (drag Year 0 to Year 5)',
      `Year ${yr.toFixed(1)} | Tip ${treeHeightM.toFixed(1)} m`
    );

    const atMax = yr >= 4.95 && !s.growing;
    this._drawButton(
      ctx, c, 462, 448, 194, 40,
      s.growing ? 'Growing...' : atMax ? 'Reset to Year 0' : 'Grow Tree (+5 Years)',
      s.growing || !atMax,
      () => {
        if (atMax) {
          s.years = 0;
          s.growing = false;
          s.celebratedMax = false;
          this._emitStage('g1-diploid');
        } else {
          if (s.years >= 4.9) s.years = 0;
          s.growing = true;
          this._emitStage('s-to-metaphase');
        }
      },
      atMax ? c.accent : c.good
    );

    if (s.burst) s.burst.draw(ctx, c);
  }
}

export default CellDivisionBench;
