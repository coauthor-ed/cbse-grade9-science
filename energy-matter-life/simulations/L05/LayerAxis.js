// LayerAxis.js - the L05 altitude column, shared by the four L05 scenes that draw the same
// axis: LayerColumnScene (authors it), LayerTemperatureScene, InversionTrapScene and
// OzoneShieldScene. It carries the axis geometry only - band heights, ticks, dashed
// boundaries, the `space` tag at about 100 km and the part-tag vocabulary - so the four
// panels cannot drift apart. A scene draws its own weather, trace or beam on top of it.
//
// Usage (every scene, the same two lines):
//   drawLayerAxis(ctx, c, { x: 66, y: 88, w: 574, h: 360 }, { names: 'low' });
//   const geo = layerRect({ x: 66, y: 88, w: 574, h: 360 });
//   const y12 = geo.kmToY(12);                       // the chapter's boundary line
//
// The rect is a plain one: (x, y) is the TOP LEFT of the column and y + h is the GROUND line.
// Only the three chapter-printed altitudes appear: 0, 12 and 50 km, with a marked scale
// break before the compressed 50-100 km strip. The upper three bands carry names only - the
// chapter prints no altitude for them, so none is drawn or labelled here.
import { alpha, mix, pill } from 'simulations/base/kit/SimLook.js';

export const SPACE_KM = 100;                 // the `space` tag's height (never printed as a figure)
export const BOUNDARY_KM = 12;               // tropopause: the chapter's printed boundary line
export const OZONE_SLAB = { fromKm: 12, toKm: 50 };   // the slab lives inside the stratosphere

export const AXIS_TICKS = [
  { km: 0, label: '0 km' },
  { km: 12, label: '12 km' },
  { km: 50, label: '50 km' },
];

// Share of the drawn height given to each part of the scale. 0-50 km is linear; 50-100 km is
// compressed into the rest with a marked break, because a true 0-100 km scale leaves the
// troposphere a 24 px sliver and the whole lesson lives in the bottom two layers.
export const LAYER_SCALE = { lowFrac: 0.74, breakFrac: 0.03 };

export const LAYER_BANDS = [
  { id: 'troposphere', name: 'troposphere', tag: 'weather', km0: 0, km1: 12, tint: 'water', k: 0.18 },
  { id: 'stratosphere', name: 'stratosphere', tag: 'ozone', km0: 12, km1: 50, tint: 'accent', k: 0.12 },
  { id: 'mesosphere', name: 'mesosphere', tag: null, km0: 50, km1: null, tint: 'glass', k: 0.07 },
  { id: 'thermosphere', name: 'thermosphere', tag: null, km0: null, km1: null, tint: 'glass', k: 0.07 },
  { id: 'exosphere', name: 'exosphere', tag: null, km0: null, km1: null, tint: 'glass', k: 0.07 },
];

// The part-tag vocabulary, so `ozone layer`, `space` and `ground` read the same everywhere.
export const LAYER_TAGS = {
  ozone: 'ozone layer',
  space: 'space',
  ground: 'ground',
  weather: 'weather',
};

const UPPER_SPLIT = 3;                       // the 50-100 km strip is three equal schematic bands

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

/** Fraction of the drawn height (0 at the ground, 1 at the top) for an altitude in km. */
export function layerFraction(km) {
  const { lowFrac, breakFrac } = LAYER_SCALE;
  const highFrac = 1 - lowFrac - breakFrac;
  if (km <= 0) return 0;
  if (km <= 50) return (km / 50) * lowFrac;
  if (km >= SPACE_KM) return 1;
  return lowFrac + breakFrac + ((km - 50) / (SPACE_KM - 50)) * highFrac;
}

/**
 * Geometry for one altitude column. rect = { x, y, w, h }, y + h is the ground line.
 * Returns the coordinate mapping every L05 scene needs.
 */
export function layerRect(rect, o = {}) {
  const x = rect.x, y = rect.y, w = rect.w, h = rect.h;
  const groundY = y + h, topY = y;
  const kmToY = (km) => groundY - layerFraction(km) * h;
  const yToKm = (py) => {
    const { lowFrac, breakFrac } = LAYER_SCALE;
    const highFrac = 1 - lowFrac - breakFrac;
    const f = clamp01((groundY - py) / h);
    if (f <= lowFrac) return (f / lowFrac) * 50;
    if (f <= lowFrac + breakFrac) return 50;
    return 50 + ((f - lowFrac - breakFrac) / highFrac) * 50;
  };
  // The three upper bands share the compressed 50-100 km strip in equal schematic thirds:
  // the chapter prints no altitude for them, so only their order and their names are drawn.
  const upperSpan = (1 - LAYER_SCALE.lowFrac - LAYER_SCALE.breakFrac) * h;
  const upperEdge = (k) => topY + upperSpan * (1 - k / UPPER_SPLIT);
  const bands = LAYER_BANDS.map((b, i) => {
    const k = i - 2;
    const yTop = i === 0 ? groundY : i === 1 ? kmToY(50) : upperEdge(k + 1);
    const yBot = i < 2 ? kmToY(12) : upperEdge(k);
    return { ...b, index: i, yTop, yBot, h: yBot - yTop };
  });
  return {
    x, y, w, h, topY, groundY, bands,
    kmToY, yToKm,
    pxPerKm: (groundY - kmToY(50)) / 50,
    boundaryY: kmToY(BOUNDARY_KM),
    breakY1: kmToY(50),
    breakY2: kmToY(50) - LAYER_SCALE.breakFrac * h,
    topKm: o.topKm ?? SPACE_KM,
  };
}

/** The drawn rect of one band, by id or index. */
export function layerBandRect(geo, which) {
  const b = typeof which === 'number' ? geo.bands[which] : geo.bands.find((x) => x.id === which);
  return b ? { x: geo.x, y: b.yTop, w: geo.w, h: b.h, band: b } : null;
}

/**
 * The altitude column: five tinted bands, the axis rule, the km ticks and labels, the dashed
 * boundary lines at 12 and 50 km, the scale break, the upward arrow and the `space` tag.
 * o: { names: 'low'|'all'|false, tags: bool, ticks: bool, axis: bool, bands: bool,
 *      space: bool, arrow: bool, ozone: bool, boundaryLine: bool, selected: band id|null, dim: 0..1 }
 */
export function drawLayerAxis(ctx, c, rect, o = {}) {
  const geo = layerRect(rect, o);
  const { x, w, groundY, topY } = geo;
  const dim = o.dim ?? 0;
  const sel = o.selected ?? null;

  if (o.bands !== false) {
    geo.bands.forEach((b) => {
      const on = !sel || sel === b.id;
      const k = b.k * (on ? 1 : 1 - dim * 0.8);
      ctx.fillStyle = alpha(c[b.tint], k);
      ctx.fillRect(x, b.yTop, w, b.h);
      if (sel === b.id) {
        ctx.fillStyle = alpha(c[b.tint], 0.10);
        ctx.fillRect(x, b.yTop, w, b.h);
      }
    });
    ctx.strokeStyle = alpha(c.label, 0.10);
    ctx.lineWidth = 1;
    geo.bands.forEach((b) => {
      if (b.index === 0) return;
      ctx.beginPath(); ctx.moveTo(x, Math.round(b.yTop) + 0.5); ctx.lineTo(x + w, Math.round(b.yTop) + 0.5); ctx.stroke();
    });
  }

  // Dashed boundaries at the two printed altitudes above the ground. A scene that draws its own
  // boundary element there (InversionTrapScene) passes boundaryLine: false.
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = alpha(c.label, 0.42);
  [BOUNDARY_KM, 50].forEach((km) => {
    if (km === BOUNDARY_KM && o.boundaryLine === false) return;
    const ty = Math.round(geo.kmToY(km)) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + w, ty); ctx.stroke();
  });
  ctx.restore();

  if (o.ozone) drawOzoneSlab(ctx, c, geo, o.ozone === true ? {} : o.ozone);

  if (o.axis !== false) {
    ctx.strokeStyle = alpha(c.label, 0.75);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, topY - 2); ctx.lineTo(x, groundY); ctx.stroke();
  }

  if (o.ticks !== false) {
    ctx.font = `600 12px ${c.fontBody}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = alpha(c.label, 0.85);
    AXIS_TICKS.forEach((t) => {
      const ty = Math.round(geo.kmToY(t.km)) + 0.5;
      ctx.strokeStyle = alpha(c.label, 0.75);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 12, ty); ctx.lineTo(x + 4, ty); ctx.stroke();
      ctx.fillText(t.label, x - 20, ty);
    });
    // Scale break: two slanted strokes beside the axis, so the compressed strip is not a lie.
    ctx.strokeStyle = alpha(c.label, 0.7);
    ctx.lineWidth = 2;
    [geo.breakY1, geo.breakY2].forEach((by) => {
      ctx.beginPath(); ctx.moveTo(x - 14, by + 5); ctx.lineTo(x + 2, by - 5); ctx.stroke();
    });
    ctx.font = `600 12px ${c.fontBody}`;
    ctx.fillStyle = alpha(c.labelMuted ?? c.label, 0.9);
    ctx.fillText('km', x - 20, topY - 8);
  }

  if (o.names) {
    const wanted = o.names === 'all' ? geo.bands : geo.bands.filter((b) => b.km1 !== null);
    wanted.forEach((b) => {
      const on = !sel || sel === b.id;
      ctx.font = `700 14px ${c.fontBody}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = alpha(c[b.tint] === 'glass' ? c.label : c[b.tint], on ? 0.95 : 0.35);
      ctx.fillText(b.name, x + 10, b.yTop + b.h / 2 + (o.tags && b.tag ? -11 : 0));
      if (o.tags && b.tag) {
        pill(ctx, c, b.tag, x + 10, b.yTop + b.h / 2 + 9, { align: 'left', size: 11, bg: alpha(c[b.tint], 0.9), alpha: on ? 1 : 0.4 });
      }
    });
  }

  if (o.space !== false) {
    pill(ctx, c, LAYER_TAGS.space, x + w - 42, topY + 16, { align: 'right', size: 12, bg: alpha(c.glass, 0.85) });
  }
  if (o.arrow !== false) {
    const ax = x + w - 16, ay0 = topY + 40, ay1 = topY + 2;
    ctx.strokeStyle = alpha(c.label, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax, ay0); ctx.lineTo(ax, ay1); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay1 - 7); ctx.lineTo(ax - 5, ay1); ctx.lineTo(ax + 5, ay1);
    ctx.closePath(); ctx.fillStyle = alpha(c.label, 0.7); ctx.fill();
  }
  return geo;
}

/** The ground line the column stands on: a lit lip and a soft band under it. */
export function drawLayerGround(ctx, c, geo, o = {}) {
  const y = geo.groundY;
  const col = o.col ?? mix(c.label, c.bgDeep, 0.55);
  ctx.fillStyle = alpha(col, 0.20);
  ctx.fillRect(geo.x, y, geo.w, o.depth ?? 10);
  ctx.strokeStyle = alpha(col, 0.9);
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(geo.x, y + 0.5); ctx.lineTo(geo.x + geo.w, y + 0.5); ctx.stroke();
}

/**
 * The ozone slab, always inside the stratosphere band. o: { thick: 0..1 } thins it downward
 * from the top of the band, so it can reach nothing at full-down and never crosses 12 km.
 */
export function ozoneSlab(geo, o = {}) {
  const thick = o.thick ?? 1;
  const top = geo.kmToY(50);
  const bottom = geo.kmToY(OZONE_SLAB.fromKm);
  const h = (bottom - top) * Math.max(0, Math.min(1, thick));
  return { x: geo.x, y: top, w: geo.w, h, band: layerBandRect(geo, 'stratosphere')?.band ?? null };
}

/** Draw the ozone slab. Off by default: InversionTrapScene's panel carries no ozone. */
export function drawOzoneSlab(ctx, c, geo, o = {}) {
  const r = ozoneSlab(geo, o);
  if (r.h < 1) return r;
  ctx.fillStyle = alpha(c.glass, 0.30);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = alpha(c.label, 0.40);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(r.x, r.y + 0.5); ctx.lineTo(r.x + r.w, r.y + 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h - 0.5); ctx.lineTo(r.x + r.w, r.y + r.h - 0.5); ctx.stroke();
  if (o.tag !== false) pill(ctx, c, LAYER_TAGS.ozone, r.x + 10, r.y + r.h / 2, { align: 'left', size: 11, bg: alpha(c.glass, 0.85) });
  return r;
}
