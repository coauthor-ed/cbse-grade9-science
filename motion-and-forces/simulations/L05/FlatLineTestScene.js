/**
 * FlatLineTestScene - detour slide blk-l05-d01 "Suppose the height gave the velocity" (1 beat).
 * The FlatLineScene car parked on the 40 m mark, its true flat line traced at 40 m, but on a
 * taller graph (0-160 m, one small square = 20 m) so the idea under test can be drawn too: a dashed line "if 40 m were
 * 40 m/s" rising from 40 m at 0 s through 80 m at 1 s, 120 m at 2 s and 160 m at 3 s
 * (40 + 40 t), traced by the same stopwatch; its dots sit on the 80, 120, 160 axis lines; tag "if 40 m/s". The true line stays flat; the dashed line runs away.
 * Rest: both lines whole, the stopwatch at 3 s.
 */
import { FlatLineScene } from './FlatLineScene.js';
import { clamp01 } from 'simulations/base/kit/SimLook.js';
import { graphFrame, drawPoint, drawTag } from '../shared/MotionGraph.js';

const X = 40, V = 40, T_END = 3, RUN = 3.0;   // m, m/s (the idea under test), book s, s on screen
const ifPos = (t) => X + V * t;

export class FlatLineTestScene extends FlatLineScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static ARIA_LABEL = 'A car is parked on a straight road with its middle at the 40 metre mark. A stopwatch runs from 0 to 3 seconds. The real position-time line stays flat at 40 metres. A dashed line shows the idea that 40 metres means 40 metres per second: it would rise to 80 metres at 1 second, 120 metres at 2 seconds and 160 metres at 3 seconds. The car stays on the 40 metre mark, so the real line stays flat.';

  constructor(container, config) {
    super(container, config);
    this.lineTagPrefer = [[190, 0]];   // the 40 m tag sits late on the flat line, clear of the dashed line's start
    this.f = graphFrame({ x: 110, y: 214, w: 400, h: 292 }, { x: { max: T_END, step: 1, title: 'time (s)' }, y: { max: 160, step: 40, minor: 2, title: 'position (m)' } });
  }

  draw(ctx, c) {
    super.draw(ctx, c);
    const f = this.f, t = T_END * clamp01((this.age - 0.3) / RUN), col = c.annot;
    const pts = [[0, X]];
    for (let s = 1; s < t; s++) pts.push([s, ifPos(s)]);
    pts.push([t, ifPos(t)]);
    ctx.save();
    ctx.setLineDash([12, 9]); ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.strokeStyle = col;
    ctx.beginPath();
    pts.map(f.at).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
    // Whole seconds the text names: 80 m, 120 m, 160 m. Each dot lands on the Y-axis line of that
    // number (80, 120, 160 are the axis labels), so no extra tags crowd the small graph.
    for (let s = 1; s <= T_END; s++) if (t >= s - 0.001) drawPoint(ctx, c, f, [s, ifPos(s)], (t - s) * 2 + 0.35, { r: 8, col });
    // The dashed line's name, in the empty top-left corner above it.
    const segs = [[0, X], [T_END, ifPos(T_END)]].map(f.at);
    if (t > 0.4) drawTag(ctx, c, 'if 40 m/s', f.plot.x + 14, f.py(146), { align: 'left', col, segs, prefer: [[0, 0], [0, 12]] });
  }
}
