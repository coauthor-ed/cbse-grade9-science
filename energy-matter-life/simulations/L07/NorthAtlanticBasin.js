/**
 * NorthAtlanticBasin - L07's one plate, drawn three ways.
 *
 * Fig. 13.10(b) of the source is a regional schematic: five generalised land
 * masses, the Gulf of Mexico, the North Atlantic, the Tropic of Cancer dashed
 * across the lower mid-latitudes, a thick warm path out of the Gulf that rounds
 * Florida and runs up the eastern seaboard as the North Atlantic Drift, and a
 * faint dashed cold loop back down north-west Africa. This file redraws that
 * schematic from scratch - no map data, no `GeoMap`, no `SimGeo` layer and no
 * political boundary anywhere - and exports it as DATA plus two painters, so
 * the three L07 scenes that draw it are one drawing:
 *
 *   FrozenPortScene      canvas  - `drawBasin(ctx, ...)` + the two ports + ice
 *   GulfStreamScene      canvas  - `drawBasin(ctx, ...)` + the CURRENT switch
 *   CurrentRouteGameScene  SVG   - `basinSvg({ ... })`, the plate's data only
 *
 * GEOMETRY. Everything is in "plate units" inside `BASIN_BOX` (1000 x 720, north
 * up, y down). Nothing outside this file may hard-code plate coordinates: use
 * `basinFit` to map them into a canvas or an SVG stage.
 *
 * COLOURS. This file prints none. `drawBasin` needs `o.c` = { ocean, land,
 * coast, warm, cold, ink, muted } and `basinSvg` accepts the same keys as CSS
 * `var()` strings. (An SVG fill attribute cannot take `var()`; the SVG helper
 * puts colours in `style=` for that reason.)
 *
 * NOTHING HERE IS A MEASUREMENT. No latitude, no temperature and no date is
 * stored or printed: the source prints none for this basin, and the plate's only
 * quantitative statement is that `PORTS.A.y === PORTS.B.y` - the two ports sit at
 * the same height on the plate, which is the whole of the lesson's comparison.
 */
import { esc } from 'simulations/base/SimUi.js';
import { fill, stroke } from 'simulations/base/kit/SimSvg.js';

/** The drawing box, in plate units. */
export const BASIN_BOX = { w: 1000, h: 740 };

/**
 * Land is drawn with a gentler spline than the currents (`COAST_TENSION`), so a
 * generalised coast reads as a coast and not as a loop: the Catmull-Rom control
 * points overshoot hard at a sharp corner, and a coast has sharp corners.
 */
export const COAST_TENSION = 0.55;

/**
 * The five land masses of Fig. 13.10(b), generalised, plus Britain (the Drift's
 * branches reach the British Isles) as an unnamed island. `label` is the source's
 * own map label; a name is placed only where the source prints one, and no
 * political outline or country fill exists anywhere in this file.
 */
export const LAND = [
  {
    id: 'northAmerica',
    name: 'NORTH AMERICA',
    label: { x: 150, y: 150, size: 15, anchor: 'middle' },
    pts: [
      [0, 0], [292, 0], [392, 0], [408, 36], [398, 74], [382, 110], [360, 144],
      [336, 170], [312, 192], [292, 214], [304, 240], [322, 262], [316, 290],
      [312, 320], [316, 352], [312, 384], [304, 414], [296, 446], [288, 472],
      [282, 492], [276, 508], [268, 522], [256, 532], [240, 530], [228, 512],
      [218, 486], [210, 458], [204, 432], [192, 414], [166, 404], [136, 402],
      [108, 408], [86, 432], [76, 466], [80, 506], [94, 546], [106, 578],
      [98, 600], [82, 618], [60, 634], [36, 652], [0, 672],
    ],
  },
  {
    id: 'southAmerica',
    name: 'SOUTH AMERICA',
    label: { x: 76, y: 690, size: 15, anchor: 'middle' },
    pts: [[0, 640], [44, 654], [84, 672], [120, 694], [152, 718], [172, 740], [0, 740]],
  },
  {
    id: 'greenland',
    name: 'GREENLAND',
    label: { x: 508, y: 108, size: 15, anchor: 'middle' },
    pts: [
      [428, 26], [496, 16], [548, 40], [578, 80], [588, 124], [574, 160],
      [544, 182], [504, 190], [466, 178], [438, 148], [420, 108], [414, 62],
    ],
  },
  {
    id: 'europe',
    name: 'EUROPE',
    label: { x: 912, y: 240, size: 15, anchor: 'middle' },
    pts: [
      [1000, 10], [948, 18], [902, 40], [868, 70], [844, 104], [828, 138],
      [818, 172], [812, 206], [808, 240], [806, 272], [806, 300], [802, 330],
      [792, 352], [776, 366], [748, 376], [722, 382], [704, 392], [706, 406],
      [730, 416], [758, 420], [786, 418], [814, 416], [842, 420], [872, 426],
      [902, 434], [934, 442], [966, 448], [1000, 452],
    ],
  },
  {
    id: 'britain',
    name: '',
    pts: [
      [652, 214], [668, 198], [688, 190], [708, 194], [722, 206], [724, 226],
      [712, 244], [692, 252], [670, 246], [658, 232],
    ],
  },
  {
    id: 'africa',
    name: 'AFRICA',
    label: { x: 908, y: 600, size: 15, anchor: 'middle' },
    pts: [
      [716, 436], [704, 470], [700, 504], [706, 540], [718, 574], [734, 608],
      [754, 640], [774, 668], [792, 696], [806, 722], [816, 740],
      [1000, 740], [1000, 470], [952, 468], [920, 464], [888, 460], [858, 456],
      [828, 454], [800, 458], [772, 458], [744, 452],
    ],
  },
];

/** The source's own ocean label, plus the dashed Tropic of Cancer and its name. */
export const TROPIC = {
  y: 566,
  x0: 110,
  x1: 690,
  label: { text: 'TROPIC OF CANCER', x: 470, y: 548, size: 14, anchor: 'middle' },
};

export const OCEAN_LABELS = [
  { text: 'NORTH ATLANTIC OCEAN', x: 452, y: 400, size: 15, anchor: 'middle', kind: 'ocean' },
  // two lines, because the Gulf is narrower than one line of text
  { text: 'GULF OF\nMEXICO', x: 148, y: 470, size: 13, anchor: 'middle', kind: 'ocean' },
];

/**
 * The warm limb: out of the Gulf of Mexico, round Florida, up the eastern
 * seaboard, across the Atlantic as the Drift, to the corner where it turns back
 * down the eastern side. `names` are the source's own two map labels, which
 * FrozenPortScene and GulfStreamScene print and the routing game does not.
 */
export const WARM = {
  limb: [
    [140, 516], [166, 548], [196, 578], [226, 600], [250, 606], [266, 586],
    [278, 552], [288, 514], [298, 478], [320, 442], [330, 410], [342, 380],
    [358, 352], [378, 328], [402, 308], [430, 292], [462, 280], [496, 270],
    [532, 264], [570, 260], [606, 260], [640, 266], [668, 274], [690, 286],
    [710, 298],
  ],
  branches: [
    { id: 'britishIsles', pts: [[652, 270], [650, 256], [648, 246]] },
    { id: 'northWestEurope', pts: [[672, 272], [694, 226], [718, 196], [742, 166]] },
    { id: 'norwegianSea', pts: [[710, 298], [752, 262], [784, 214], [804, 166], [818, 122]] },
  ],
  names: [
    { text: 'GULF STREAM', x: 372, y: 476, size: 14, anchor: 'start' },
    { text: 'NORTH ATLANTIC DRIFT', x: 452, y: 330, size: 14, anchor: 'start' },
  ],
};

/**
 * The cold limb: the same circle the other way - south down the eastern side,
 * west along the bottom of the plate, and back into the Gulf. Drawn thin and
 * dashed by every caller, as the source draws it.
 */
export const COLD = {
  limb: [
    [710, 298], [718, 334], [706, 370], [670, 402], [666, 436], [660, 470],
    [646, 502], [630, 532], [608, 558], [582, 582], [550, 604], [512, 622],
    [472, 636], [430, 648], [388, 656], [346, 658], [304, 654], [262, 644],
    [226, 628], [192, 608], [160, 586], [140, 552], [132, 520], [140, 516],
  ],
};

/**
 * The whole ring, one closed loop: the warm limb polewards up the western side and
 * across the top, then the cold limb south down the eastern side and west along
 * the bottom. Clockwise, northern hemisphere - the handedness GyreSpinScene draws.
 * `at` are the indices of the waypoints the routing game taps, so no node in that
 * scene has to hard-code a number.
 */
export const RING = {
  pts: [...WARM.limb, ...COLD.limb.slice(1)],
  at: { gulf: 0, florida: 6, easternCoast: 9, midOcean: 19, corner: 24, eastern: 27, south: 39 },
};

/**
 * The two ports. `PORTS.A.y === PORTS.B.y` on purpose: the lesson's whole
 * comparison is two coasts at the same height on the map, and the plate says so
 * by geometry alone. Each sits on its own coast.
 */
export const PORTS = {
  A: { x: 742, y: 166, label: 'PORT A', name: 'north-west European coast' },
  B: { x: 312, y: 166, label: 'PORT B', name: 'the other coast' },
};

/**
 * The two coasts the ice can advance down, north to south, plus the fraction of
 * each at which the edge reaches that port's quay - so a caller's season dial can
 * be lined up with the quay instead of guessing. `centre` is the open water the
 * band is measured away from; `width` is the band's depth inland.
 */
export const ICE = {
  atlantic: {
    coast: [
      [408, 36], [398, 74], [382, 110], [360, 144], [336, 170], [312, 192],
      [292, 214], [304, 240], [322, 262], [316, 290], [312, 320], [316, 352],
      [312, 384],
    ],
    width: 24,
  },
  europe: {
    coast: [
      [868, 70], [844, 104], [828, 138], [818, 172], [812, 206], [808, 240],
      [806, 272], [806, 300], [802, 330], [792, 352],
    ],
    width: 22,
  },
  centre: { x: 470, y: 420 },
  /**
   * The edge fraction at which each port's quay is inside the band - measured, not
   * guessed: the quay sits at the coast point this index names, so a caller's
   * season dial can line MIDWINTER (or a `CURRENT OFF` walk) up with the quay.
   */
  portT: { B: 0.33, A: 0.33 },
};

/** Smooth (Catmull-Rom) path data through `pts`; `closed` for a ring or a coast.
 *  `tension` scales the control arms: 1 is a true Catmull-Rom, `COAST_TENSION`
 *  keeps a sharp coast corner from looping. */
export function smooth(pts, closed = false, tension = 1) {
  const p = pts.map((q) => [Number(q[0]), Number(q[1])]);
  const n = p.length;
  if (n < 2) return '';
  const at = (i) => (closed ? p[((i % n) + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  const k = tension / 6;
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  const legs = closed ? n : n - 1;
  for (let i = 0; i < legs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}`
      + ` ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return closed ? `${d}Z` : d;
}

/** The point at fraction `t` along a polyline (0..1 by length), and its tangent. */
export function polyPoint(pts, t) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    seg.push(d);
    total += d;
  }
  if (!total) return { x: pts[0][0], y: pts[0][1], angle: 0 };
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const u = seg[i] ? want / seg[i] : 0;
      const a = pts[i], b = pts[i + 1];
      return {
        x: a[0] + (b[0] - a[0]) * u,
        y: a[1] + (b[1] - a[1]) * u,
        angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      };
    }
    want -= seg[i];
  }
  return { x: pts[0][0], y: pts[0][1], angle: 0 };
}

/** The sub-polyline between two indices of `pts` (inclusive), forward or back. */
export function slicePath(pts, from, to) {
  if (from === to) return [pts[from]];
  const step = to > from ? 1 : -1;
  const out = [];
  for (let i = from; step > 0 ? i <= to : i >= to; i += step) out.push(pts[i]);
  return out;
}

/**
 * Fit the plate into a box, centred (or top-aligned with `o.top`), never scaled
 * past `o.max`. Returns a mapper: X/Y for a plate point, L for a pixel length at
 * that scale, and `g` the transform string an SVG `<g>` needs.
 */
export function basinFit(w, h, o = {}) {
  const pad = o.pad ?? 0;
  const bw = Math.max(40, w - pad * 2), bh = Math.max(40, h - pad * 2);
  let k = Math.min(bw / BASIN_BOX.w, bh / BASIN_BOX.h);
  if (o.max) k = Math.min(k, o.max);
  const ox = pad + (bw - BASIN_BOX.w * k) / 2;
  const oy = o.top ? pad : pad + (bh - BASIN_BOX.h * k) / 2;
  return {
    k,
    ox,
    oy,
    X: (x) => ox + x * k,
    Y: (y) => oy + y * k,
    L: (px) => px / k,
    g: `translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${k.toFixed(4)})`,
  };
}

/** The ice band over one of `ICE`'s coasts at edge fraction `t` (0..1), as path data. */
export function iceBandD(key, t) {
  const band = ICE[key];
  if (!band) return '';
  const pts = band.coast;
  const n = pts.length;
  const reach = Math.max(1, Math.min(n - 1, Math.round(t * (n - 1))));
  const inner = pts.slice(0, reach + 1).map(([x, y]) => {
    const dx = x - ICE.centre.x, dy = y - ICE.centre.y;
    const m = Math.hypot(dx, dy) || 1;
    return [x + (dx / m) * band.width, y + (dy / m) * band.width];
  });
  return smooth(inner.concat(pts.slice(0, reach + 1).reverse()), true, COAST_TENSION);
}

/* ---- the plate, as canvas (FrozenPortScene, GulfStreamScene) --------------------------- */

/**
 * Draw the plate on a canvas: ocean, land, the Tropic line, the warm path with its
 * branches and arrowheads, and the dashed cold loop.
 * @o { w, h, c: { ocean, land, coast, warm, cold, ink, muted }, fit?, tropic?, warm?,
 *      cold?, arrows?, names?, ports?, ice?: { key, t } }
 */
export function drawBasin(ctx, o = {}) {
  const c = o.c || {};
  const w = o.w ?? ctx.canvas.width;
  const h = o.h ?? ctx.canvas.height;
  const f = basinFit(w, h, o.fit || {});
  ctx.save();
  ctx.translate(f.ox, f.oy);
  ctx.scale(f.k, f.k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (c.ocean) {
    ctx.fillStyle = c.ocean;
    ctx.fillRect(0, 0, BASIN_BOX.w, BASIN_BOX.h);
  }
  if (c.land) {
    ctx.fillStyle = c.land;
    for (const l of LAND) {
      ctx.beginPath();
      const p = new Path2D(smooth(l.pts, true, COAST_TENSION));
      ctx.fill(p);
    }
  }
  if (c.coast) {
    ctx.strokeStyle = c.coast;
    ctx.lineWidth = f.L(1.6);
    for (const l of LAND) {
      const p = new Path2D(smooth(l.pts, true, COAST_TENSION));
      ctx.stroke(p);
    }
  }
  if (o.tropic !== false && TROPIC) {
    ctx.save();
    ctx.strokeStyle = c.muted || c.ink;
    ctx.lineWidth = f.L(1.6);
    ctx.setLineDash([f.L(7), f.L(6)]);
    ctx.beginPath();
    ctx.moveTo(TROPIC.x0, TROPIC.y);
    ctx.lineTo(TROPIC.x1, TROPIC.y);
    ctx.stroke();
    ctx.restore();
  }

  const limbD = smooth(WARM.limb);
  if (o.warm !== false && c.warm) {
    ctx.strokeStyle = c.warm;
    ctx.lineWidth = f.L(7);
    ctx.beginPath();
    ctx.stroke(new Path2D(limbD));
    for (const b of WARM.branches) {
      ctx.lineWidth = f.L(4.5);
      ctx.beginPath();
      ctx.stroke(new Path2D(smooth(b.pts)));
    }
    if (o.arrows !== false) {
      for (const t of [0.12, 0.3, 0.62, 0.86]) {
        const pt = polyPoint(WARM.limb, t);
        arrowHead(ctx, pt, f.L(11), c.warm);
      }
      for (const b of WARM.branches) {
        const pt = polyPoint(b.pts, 0.82);
        arrowHead(ctx, pt, f.L(9), c.warm);
      }
    }
  }
  if (o.cold !== false && c.cold) {
    ctx.save();
    ctx.strokeStyle = c.cold;
    ctx.lineWidth = f.L(3.4);
    ctx.setLineDash([f.L(11), f.L(8)]);
    ctx.beginPath();
    ctx.stroke(new Path2D(smooth(COLD.limb)));
    ctx.restore();
    if (o.arrows !== false) {
      for (const t of [0.2, 0.5]) {
        const pt = polyPoint(COLD.limb, t);
        arrowHead(ctx, pt, f.L(8), c.cold);
      }
    }
  }
  if (o.ice && c.ice) {
    ctx.fillStyle = c.ice;
    ctx.fill(new Path2D(iceBandD(o.ice.key, o.ice.t)));
  }
  ctx.restore();

  if (o.labels) {
    drawBasinLabels(ctx, f, o);
  }
  return f;
}

/** The plate's text, drawn unscaled so it stays legible at any canvas size. */
export function drawBasinLabels(ctx, f, o = {}) {
  const c = o.c || {};
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const put = (text, at, size, col) => {
    ctx.font = `800 ${size}px ${o.font || 'system-ui, sans-serif'}`;
    ctx.fillStyle = col;
    ctx.fillText(text, f.X(at.x), f.Y(at.y));
  };
  if (c.land) {
    for (const l of LAND) {
      if (l.label && l.name && !o.hideLabels?.includes(l.name)) put(l.name, l.label, l.label.size, c.ink);
    }
  }
  if (c.ink) {
    for (const l of OCEAN_LABELS) {
      if (o.hideLabels?.includes(l.text.replace('\n', ' '))) continue;
      String(l.text).split('\n').forEach((ln, i) => put(ln, { x: l.x, y: l.y + i * l.size * 1.16 }, l.size, c.ink));
    }
    const t = TROPIC.label;
    String(t.text).split('\n').forEach((ln, i) => put(ln, { x: t.x, y: t.y + i * t.size * 1.16 }, t.size, c.muted || c.ink));
  }
  if (o.names !== false && c.warm) for (const nm of WARM.names) put(nm.text, nm, nm.size, c.ink);
  if (o.ports) {
    for (const key of o.ports) {
      const p = PORTS[key];
      if (!p) continue;
      ctx.textAlign = 'center';
      put(p.label, { x: p.x, y: p.y + 26 }, 14, c.ink);
    }
  }
  ctx.restore();
}

function arrowHead(ctx, pt, size, col) {
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.angle);
  ctx.beginPath();
  ctx.moveTo(size * 0.6, 0);
  ctx.lineTo(-size * 0.5, size * 0.42);
  ctx.lineTo(-size * 0.22, 0);
  ctx.lineTo(-size * 0.5, -size * 0.42);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}

/* ---- the plate, as SVG data (CurrentRouteGameScene) ---------------------------------- */

/**
 * The same plate as SVG strings. `plate` is one scaled `<g>` (geometry only);
 * `labels` is unscaled text for the same box, so nothing shrinks when the stage
 * narrows. Colours are CSS `var()` strings, passed in `o.c`.
 * @o { w, h, c, fit?, tropic?, warm?, cold?, ring?, labels?, names?, ports? }
 */
export function basinSvg(o = {}) {
  const c = o.c || {};
  const f = basinFit(o.w, o.h, o.fit || {});
  let g = '';
  if (c.ocean) g += `<rect x="0" y="0" width="${BASIN_BOX.w}" height="${BASIN_BOX.h}" ${fill(c.ocean)}/>`;
  if (c.land) {
    for (const l of LAND) g += `<path d="${smooth(l.pts, true, COAST_TENSION)}" ${fill(c.land)}/>`;
  }
  if (c.coast) {
    for (const l of LAND) g += `<path d="${smooth(l.pts, true, COAST_TENSION)}" ${stroke(c.coast, (o.coastWidth ?? 1.4) / f.k)}/>`;
  }
  if (o.tropic !== false && c.muted) {
    g += `<path d="M${TROPIC.x0} ${TROPIC.y}H${TROPIC.x1}" ${stroke(c.muted, 1.6 / f.k, 'stroke-dasharray:7 6')}/>`;
  }
  if (o.warm !== false && c.warm) {
    g += `<path d="${smooth(WARM.limb)}" ${stroke(c.warm, (o.warmWidth ?? 7) / f.k)}/>`;
    for (const b of WARM.branches) g += `<path d="${smooth(b.pts)}" ${stroke(c.warm, 4.5 / f.k)}/>`;
  }
  if (o.cold !== false && c.cold) {
    g += `<path d="${smooth(COLD.limb)}" ${stroke(c.cold, 3.4 / f.k, 'stroke-dasharray:11 8')}/>`;
  }
  if (o.ring && c.ring) {
    g += `<path d="${smooth(RING.pts, true)}" ${stroke(c.ring, 1.6 / f.k, 'stroke-dasharray:5 7;opacity:0.75')}/>`;
  }

  let labels = '';
  const put = (text, at, size, col, extra = '') => {
    const x = at.anchor === 'end' ? f.X(at.x) : at.anchor === 'start' ? f.X(at.x) : f.X(at.x);
    labels += `<text x="${x.toFixed(1)}" y="${(f.Y(at.y) + size * 0.36).toFixed(1)}" font-size="${size}"`
      + `${at.anchor ? ` text-anchor="${at.anchor}"` : ''} style="fill:${col}"${extra}>${esc(text)}</text>`;
  };
  if (o.labels !== false) {
    if (c.ink) {
      for (const l of LAND) {
        if (l.label && l.name && !o.hideLabels?.includes(l.name)) put(l.name, l.label, l.label.size, c.ink);
      }
    }
    if (c.ink) {
      for (const l of OCEAN_LABELS) {
        if (o.hideLabels?.includes(l.text.replace('\n', ' '))) continue;
        String(l.text).split('\n').forEach((ln, i) => put(ln, { x: l.x, y: l.y + i * l.size * 1.16, anchor: l.anchor }, l.size, c.ink));
      }
    }
    if (c.muted) {
      String(TROPIC.label.text).split('\n').forEach((ln, i) => put(ln, { x: TROPIC.label.x, y: TROPIC.label.y + i * TROPIC.label.size * 1.16, anchor: TROPIC.label.anchor }, TROPIC.label.size, c.muted));
    }
    if (o.names && c.warm) for (const nm of WARM.names) put(nm.text, nm, nm.size, c.warm);
  }
  if (o.ports) {
    for (const key of o.ports) {
      const p = PORTS[key];
      if (!p || !c.ink) continue;
      put(p.label, { x: p.x, y: p.y + 26, anchor: 'middle' }, 14, c.ink);
    }
  }
  return { plate: `<g transform="${f.g}">${g}</g>`, labels, fit: f };
}