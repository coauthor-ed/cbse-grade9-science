// TwoPlacesScene - one Sun, one beam, two places on one curve.
//
// blk-l04-s01, three beats, the hook of L04: the same beam reaches Chennai and Leh, and what
// differs is the angle it strikes each patch of ground at. Everything the panel prints is
// measured off the drawing: the two marks are 21 degrees of ONE circle apart, exactly as
// 13 N and 34 N are 21 degrees apart on the Earth, and the rays are parallel, so the drawn
// angle and the printed number cannot disagree.
//
// House rules this file follows (briefs/reference/scene-rules.md):
//   - colours only from `c` (this.colors) and mix/alpha/lighten/darken of them, never a hex
//   - busy() is true only while the beam is easing or a drag is live; CONTINUOUS = false
//   - nothing the lesson has not taught: no footprint, no area, no energy, no day length,
//     no air column, and no wind/breeze/current/monsoon word anywhere
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, ZONES, alpha, mix, lighten, pill, drawBackdrop, popAt, font,
} from 'simulations/base/kit/SimLook.js';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// -- the drawn slice of the globe ------------------------------------------------------
const CX = 300, CY = 700, R = 470;        // the circle's own numbers: its apex is (300, 230)
const FRAME_B = 444;                      // the ground's foot
const ARC_A = -55, ARC_B = 55;            // the drawn window, in degrees of that circle
const PLACES = [
  { lat: 13, name: 'Chennai' },
  { lat: 34, name: 'Leh' },
];
const MID_LAT = (PLACES[0].lat + PLACES[1].lat) / 2;   // 23.5 - where the beam's line is anchored
const SUN_R = 140;                        // the Sun's own travel radius about that anchor
const BEAM_HW = 120;                      // half of the ONE band's width, across the beam
const PATCH_HALF = 32;                    // half of a patch's length along the surface
const WEDGE_R = 44;                       // the angle mark's radius
const OPEN_DEG = 65;                      // beat 0: sun low and to the right

/** A point on the drawn circle, in degrees of arc from the apex. */
const point = (phiDeg) => {
  const a = phiDeg * D2R;
  return { x: CX + R * Math.sin(a), y: CY - R * Math.cos(a) };
};
/** The outward surface normal there: straight up at the apex, leaning as the arc turns. */
const normal = (phiDeg) => {
  const a = phiDeg * D2R;
  return { x: Math.sin(a), y: -Math.cos(a) };
};
/** The ground's own direction along the arc, toward the rising side. */
const tangent = (phiDeg) => {
  const a = phiDeg * D2R;
  return { x: Math.cos(a), y: Math.sin(a) };
};

const ANCHOR = point(MID_LAT);            // (487, 307) - the beam's centre line and the Sun's

/** Where the Sun is for a given dial value: on ANCHOR's own radius, so it is always on the
 *  beam's centre line and the two can never disagree. */
const sunAt = (deg) => {
  const a = deg * D2R;
  return { x: ANCHOR.x + SUN_R * Math.sin(a), y: ANCHOR.y - SUN_R * Math.cos(a) };
};
/** The direction the light travels, down and to the left (the Sun is up and to the right). */
const rayAt = (deg) => {
  const a = deg * D2R;
  return { x: -Math.sin(a), y: Math.cos(a) };
};
/** The angle the beam strikes the ground at: 90 deg - the angle from the surface normal. */
function tiltAt(phiDeg, deg) {
  const u = { x: Math.sin(deg * D2R), y: -Math.cos(deg * D2R) };
  const n = normal(phiDeg);
  const cos = clamp(u.x * n.x + u.y * n.y, -1, 1);
  return 90 - Math.acos(cos) / D2R;
}
/** The two rays that bound the angle mark at one patch: the beam, and whichever of the two
 *  ground directions actually makes the tilt with it (the other one makes 180 - tilt). */
function wedgeRays(phiDeg, deg) {
  const u = { x: Math.sin(deg * D2R), y: -Math.cos(deg * D2R) };
  const t = tangent(phiDeg);
  const a1 = Math.acos(clamp(u.x * t.x + u.y * t.y, -1, 1)) / D2R;
  return { u, t: a1 <= 90 ? t : { x: -t.x, y: -t.y } };
}

// One entry per beat: the panel is the same drawing on all three; only the difference chip
// and the hint chip change, and both are driven by stage and by whether the learner has moved.
const MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }], [{ idx: 2, dwellMs: null }]];

export class TwoPlacesScene extends SimScene {
  static BEAT_STEP_MAP = MAP;
  static NOTE_STAGE = 0;                  // one muted line at the foot, on every beat
  static ARIA_LABEL =
    'A curved slice of the Earth seen from the side, with Chennai and Leh marked on it and one '
    + 'wide parallel beam of sunlight from the Sun landing on both patches of ground. Each patch '
    + 'carries the angle the beam strikes it at, and the two angles stay 21 degrees apart. A '
    + 'slider swings the Sun from overhead to the horizon.';
  static CONTROLS = [
    {
      type: 'slider', id: 'sun-direction', label: 'Sun direction',
      min: 0, max: 90, step: 1, value: OPEN_DEG, suffix: '\u00b0',
    },
  ];

  constructor(container, config) {
    super(container, config);
    // A cold mount every time: both places, the beam and the dial are live from the first
    // frame, and nothing here remembers any other slide.
    this._deg = OPEN_DEG;
    this._degTo = OPEN_DEG;
    this._drag = false;
    this._swung = false;
    this._rings = [];
  }

  noteRows() {
    return [{ text: 'a true-scale slice of the globe; the Sun\'s rays drawn as a flat parallel band' }];
  }

  // -- state --------------------------------------------------------------------------
  /** Nothing is reset here: the beam, the dial and the pulse all carry across a beat change,
   *  which is what lets a swing begun on beat 0 still be swinging on beat 1. */
  enter() {}

  getControlValue(id) {
    if (id === 'sun-direction') return this._deg;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'sun-direction') {
      this._aim(Number(v));
      this.animateFor(600);
    }
    this.requestUiUpdate?.();
  }

  /** The one place a Sun direction is set. `live` is the pointer drag: there the beam is
   *  under the finger, so it moves with no easing at all. */
  _aim(deg, live = false) {
    const to = clamp(deg, 0, 90);
    if (Math.abs(to - this._degTo) < 0.01 && !live) return;
    this._degTo = to;
    if (live) this._deg = to;
    if (!this._swung) {
      this._swung = true;
      this._rings = PLACES.map((p, i) => ({ ...point(p.lat), t: i * 0.16 }));
      this.animateFor(1100);
    }
  }

  update(d) {
    if (this._drag) { this._deg = this._degTo; return; }
    const diff = this._degTo - this._deg;
    if (Math.abs(diff) < 0.05) this._deg = this._degTo;
    else this._deg += diff * Math.min(1, d * 8);
    for (const r of this._rings) r.t += d;
    this._rings = this._rings.filter((r) => r.t < 0.9);
  }

  busy() {
    return this._drag
      || Math.abs(this._degTo - this._deg) >= 0.05
      || this._rings.length > 0;
  }

  // -- drawing ------------------------------------------------------------------------
  draw(ctx, c) {
    const deg = this._deg;
    drawBackdrop(ctx, c, 'dots');
    this._sky(ctx, c);
    this._beam(ctx, c, deg);
    this._sun(ctx, c, sunAt(deg));
    this._ground(ctx, c);
    this._equator(ctx, c);
    this._patches(ctx, c, deg);
    this._wedges(ctx, c, deg);
    this._ringsDraw(ctx, c);
    this._tags(ctx, c, deg);
    this._hint(ctx, c);
  }

  _sky(ctx, c) {
    const g = ctx.createLinearGradient(0, 0, 0, FRAME_B);
    g.addColorStop(0, mix(c.bgDeep, c.bgSurface, 0.5));
    g.addColorStop(1, c.bgDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FRAME_B);
  }

  /** ONE band of light, the same width end to end. Its gradient runs ACROSS the beam and not
   *  along it, so nothing on the way down is dimmer than anything else - the panel's whole
   *  claim. (The kit's drawSunbeam fades along its length, which is the opposite of this slide.) */
  _beam(ctx, c, deg) {
    const dir = rayAt(deg);                       // the way the light travels
    const perp = { x: -dir.y, y: dir.x };
    const FAR = 900, NEAR = 70;                   // NEAR runs past the surface: the ground covers it
    const at = (t, s) => ({
      x: ANCHOR.x + dir.x * t + perp.x * s,
      y: ANCHOR.y + dir.y * t + perp.y * s,
    });
    const a = at(-FAR, BEAM_HW), b = at(-FAR, -BEAM_HW);
    const c2 = at(NEAR, -BEAM_HW), d2 = at(NEAR, BEAM_HW);

    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, alpha(c.gold, 0.06));
    g.addColorStop(0.5, alpha(c.gold, 0.4));
    g.addColorStop(1, alpha(c.gold, 0.06));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d2.x, d2.y);
    ctx.closePath();
    ctx.fill();

    // the two long edges, so the band's width is plainly the same at both ends
    ctx.strokeStyle = alpha(c.gold, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(d2.x, d2.y);
    ctx.moveTo(b.x, b.y); ctx.lineTo(c2.x, c2.y);
    ctx.stroke();
  }

  _sun(ctx, c, s) {
    const glow = ctx.createRadialGradient(s.x, s.y, 6, s.x, s.y, 96);
    glow.addColorStop(0, alpha(lighten(c.gold, 0.35), 0.24));
    glow.addColorStop(1, alpha(c.gold, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - 96, s.y - 96, 192, 192);

    ctx.strokeStyle = mix(c.gold, c.label, 0.2);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.15;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * 38, s.y + Math.sin(a) * 38);
      ctx.lineTo(s.x + Math.cos(a) * 50, s.y + Math.sin(a) * 50);
      ctx.stroke();
    }
    ctx.fillStyle = mix(c.gold, c.label, 0.35);
    ctx.beginPath();
    ctx.arc(s.x, s.y, 30, 0, TAU);
    ctx.fill();
    ctx.fillStyle = alpha(lighten(c.gold, 0.5), 0.6);
    ctx.beginPath();
    ctx.arc(s.x - 8, s.y - 9, 12, 0, TAU);
    ctx.fill();
  }

  /** The ground: the arc itself and the body under it, drawn over the beam's lower end so the
   *  beam lands ON the silhouette instead of washing across it. */
  _ground(ctx, c) {
    const pts = [];
    for (let a = ARC_A; a <= ARC_B + 0.01; a += 2.5) { const p = point(a); pts.push([p.x, p.y]); }
    const body = [...pts, [W + 20, FRAME_B], [-20, FRAME_B]];

    ctx.beginPath();
    ctx.moveTo(body[0][0], body[0][1]);
    for (const p of body.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    // the rock body: a real tone, not a shade of the backdrop, so the slice reads as solid
    ctx.fillStyle = mix(c.bgDeep, c.waste, 0.62);
    ctx.fill();
    // a deeper stratum in the lower part, clipped to the body so it never domes above the arc
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(body[0][0], body[0][1]);
    for (const p of body.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = mix(c.bgDeep, c.waste, 0.24);
    ctx.fillRect(-20, 352, W + 40, FRAME_B - 352 + 4);
    ctx.restore();

    // the surface strip: land, in the surface's own tone, with a lit lip along the arc
    // a band, not a zigzag: down the offset chain, then back along the arc
    const outer = [], inner = [];
    for (let a = ARC_A; a <= ARC_B + 0.01; a += 2.5) {
      const p = point(a), n = normal(a);
      outer.push([p.x + n.x * 13, p.y + n.y * 13]);
      inner.push([p.x, p.y]);
    }
    ctx.beginPath();
    ctx.moveTo(outer[0][0], outer[0][1]);
    for (const p of outer.slice(1)) ctx.lineTo(p[0], p[1]);
    for (const p of inner.reverse()) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = mix(c.good, c.bgDeep, 0.52);
    ctx.fill();

    ctx.strokeStyle = alpha(lighten(mix(c.good, c.bgDeep, 0.3), 0.35), 0.95);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
  }

  /** One dashed tick at the apex: the word that says why 13 and 34 differ at all. */
  _equator(ctx, c) {
    const p = point(0), n = normal(0);
    ctx.strokeStyle = alpha(c.label, 0.55);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + n.x * 26, p.y + n.y * 26);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = font(c, 600, 13);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = alpha(c.label, 0.8);
    ctx.fillText('equator', p.x, p.y - 40);
  }

  /** The two patches of ground the beam lands on. They never move - it is the beam that swings. */
  _patches(ctx, c, deg) {
    for (const pl of PLACES) {
      const half = PATCH_HALF / R / D2R;         // the patch's half length, in degrees of arc
      const outer = [], inner = [];
      for (let a = pl.lat - half; a <= pl.lat + half + 0.001; a += 1.5) {
        const p = point(a), n = normal(a);
        outer.push([p.x + n.x * 17, p.y + n.y * 17]);
        inner.push([p.x, p.y]);
      }
      ctx.beginPath();
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (const p of outer.slice(1)) ctx.lineTo(p[0], p[1]);
      for (const p of inner.reverse()) ctx.lineTo(p[0], p[1]);
      ctx.closePath();
      ctx.fillStyle = mix(c.accent, c.bgDeep, 0.42);
      ctx.fill();
      ctx.strokeStyle = lighten(c.accent, 0.3);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(inner[inner.length - 1][0], inner[inner.length - 1][1]);
      for (const p of inner.slice(0, -1).reverse()) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
  }

  /** The angle the beam strikes each patch at, drawn: the beam's own direction against the
   *  ground's own, with the sector between them. Two of these side by side are the comparison. */
  _wedges(ctx, c, deg) {
    for (const pl of PLACES) {
      const p = point(pl.lat);
      const { u, t } = wedgeRays(pl.lat, deg);
      const a1 = Math.atan2(t.y, t.x);
      const a2 = Math.atan2(u.y, u.x);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, WEDGE_R, a1, a2, (a2 - a1 + TAU) % TAU > Math.PI);
      ctx.closePath();
      ctx.fillStyle = alpha(c.gold, 0.34);
      ctx.fill();
      // the sector's own arc, so the angle reads as an angle and not as a pie slice
      ctx.strokeStyle = alpha(lighten(c.gold, 0.3), 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, WEDGE_R, a1, a2, (a2 - a1 + TAU) % TAU > Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + t.x * WEDGE_R, p.y + t.y * WEDGE_R);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + u.x * WEDGE_R, p.y + u.y * WEDGE_R);
      ctx.stroke();
    }
  }

  /** The first swing: one quiet ring at each patch, in turn. Nothing celebrates twice. */
  _ringsDraw(ctx, c) {
    for (const r of this._rings) {
      const k = r.t / 0.9;
      ctx.strokeStyle = alpha(c.accent, (1 - k) * 0.8);
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 16 + k * 40, 0, TAU);
      ctx.stroke();
    }
  }

  /** Two tags on the ground under each patch (the place and the angle the beam strikes it at),
   *  and the one chip that names their standing difference. Labels only. */
  _tags(ctx, c, deg) {
    for (const pl of PLACES) {
      const p = point(pl.lat);
      const n = normal(pl.lat);
      pill(ctx, c, `${pl.name} ${pl.lat}\u00b0 N`, p.x - n.x * 30, p.y - n.y * 30,
        { bg: mix(c.raised, c.bgDeep, 0.15), size: 15 });
      pill(ctx, c, `${Math.round(tiltAt(pl.lat, deg))}\u00b0`,
        p.x - n.x * 62, p.y - n.y * 62, { bg: c.gold, size: 17 });
    }
    // the difference, only once the learner has swung and only from beat 1
    if (this.stage >= 1 && this._swung) {
      const n = normal(MID_LAT);
      const pop = popAt(this.age, 0.15);
      pill(ctx, c, '21\u00b0 apart', ANCHOR.x - n.x * 16, ANCHOR.y - n.y * 16,
        { bg: mix(c.good, c.bgDeep, 0.25), size: 15, scale: pop?.scale ?? 1, alpha: pop?.alpha ?? 1 });
    }
  }

  _hint(ctx, c) {
    if (this.stage >= 2) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.age * 3.4);
    pill(ctx, c, this._swung ? 'swing it again' : 'drag to swing the Sun',
      ZONES.bottom.x + ZONES.bottom.w / 2, ZONES.bottom.y + 24,
      { bg: mix(c.accent, c.bgDeep, 0.5 - 0.3 * pulse), size: 16 });
  }

  // -- the Sun is draggable, for phones -------------------------------------------------
  pointerDown(p) {
    const s = sunAt(this._deg);
    if (Math.hypot(p.x - s.x, p.y - s.y) > 46) return;
    this._drag = true;
    this._aim(this._degFromPoint(p), true);
    this.animateFor(400);
    this.requestUiUpdate?.();
  }

  pointerMove(p) {
    if (!this._drag) return false;
    this._aim(this._degFromPoint(p), true);
    this.animateFor(400);
    return true;                            // the slider follows the drag
  }

  pointerUp() {
    if (!this._drag) return;
    this._drag = false;
    this.animateFor(600);
  }

  /** The pointer's own bearing about the beam's anchor IS the dial value: the drag and the
   *  slider are one model, not two. */
  _degFromPoint(p) {
    return Math.atan2(p.x - ANCHOR.x, ANCHOR.y - p.y) / D2R;
  }
}
