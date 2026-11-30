import { LeverClassesScene } from './LeverClassesScene.js';

// LeverTongsScene - blk-l08-s10b, Two Kinds of Tongs (P-144 fix1).
// The tongs beat of LeverClassesScene on its own slide, after q-l08-s04: tongs crossed
// at a pivot (L F E, class I) and tongs joined at one end (F E L, class III), both
// closing on what they hold; the middle parts' rings grow.

export class LeverTongsScene extends LeverClassesScene {
  static TONGS_ONLY = true;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static ARIA_LABEL = 'Two tongs, each with a lever schematic above it: tongs crossed at a pivot, with the fulcrum in the middle (class I), and tongs joined at one end, with the effort in the middle (class III). Both close on what they hold, and the middle part of each is ringed.';
}
