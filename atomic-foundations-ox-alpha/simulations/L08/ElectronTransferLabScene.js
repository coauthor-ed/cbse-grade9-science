// ElectronTransferLabScene.js — compact interactive Socratic episode lab for L08.
// Matches ElectronTransferScene.js + AtomBoard.js + SimAtom.js art system inside 680x336.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawCard, clamp01, vectorArrow, alpha } from 'simulations/base/kit/SimLook.js';
import { reducedMotion, ease } from 'simulations/base/kit/SimAnim.js';
import { drawAtom, drawDepthField, drawElectron, drawShell, atomLayout } from 'simulations/base/kit/SimAtom.js';
import { say, tag, formula, chipInk, popIn, button, hit } from '../L07/AtomBoard.js';

const STAGES = ['Before move', 'After move', 'Compare Neon'];
const ANIM_DUR = 1.65;

export class ElectronTransferLabScene extends SimScene {
  static WIDTH = 680;
  static HEIGHT = 336;
  static CONTINUOUS = true; // gentle continuous orbital motion of electron shells
  static CONTROLS_IN_SIGHT = true;

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'stage',
      label: 'View',
      options: [
        { value: 'Before move', label: 'Before move' },
        { value: 'After move', label: 'After move' },
        { value: 'Compare Neon', label: 'Compare Neon' },
      ],
    },
  ];

  static EPISODE_STATES = {
    setup: {
      ariaLabel: 'Neutral sodium atom with 11 protons and 11 electrons beside neutral chlorine atom with 17 protons and 17 electrons, before one electron moves.',
      interactiveControls: [],
      params: { stage: 'Before move', focus: 'setup' },
    },
    'observe-lab': {
      ariaLabel: 'Interactive electron transfer lab. Switch between Before move, After move, and Compare Neon to count protons, electrons, and net charge.',
      interactiveControls: ['stage'],
      params: { stage: 'Before move', focus: 'both' },
      observations: {
        stage: {
          'Before move': { en: 'Checked Before move: neutral sodium (11 protons, 11 electrons, charge 0) and chlorine (17 protons, 17 electrons, charge 0).' },
          'After move': { en: 'Tested After move: sodium has 11 protons and 10 electrons (+1, Na+) while chlorine has 17 protons and 18 electrons (-1, Cl-).' },
          'Compare Neon': { en: 'Checked Compare Neon: Na+ has 11 protons and 10 electrons (+1), while Ne has 10 protons and 10 electrons (0).' },
        },
      },
    },
    'coach-na': {
      ariaLabel: 'Sodium after losing one electron: 11 protons remain and 10 electrons are left, giving a net charge of plus 1 (Na+).',
      interactiveControls: [],
      params: { stage: 'After move', focus: 'na' },
    },
    'coach-cl': {
      ariaLabel: 'Chlorine after gaining one electron: 17 protons remain and 18 electrons are present, giving a net charge of minus 1 (Cl-).',
      interactiveControls: [],
      params: { stage: 'After move', focus: 'cl' },
    },
    'coach-after': {
      ariaLabel: 'Sodium and chlorine after one electron moves: Na+ has 11 protons and 10 electrons (+1), and Cl- has 17 protons and 18 electrons (-1).',
      interactiveControls: [],
      params: { stage: 'After move', focus: 'both' },
    },
    'coach-neon': {
      ariaLabel: 'Side-by-side comparison of Na+ (11 protons, 10 electrons, charge +1) and Neon (10 protons, 10 electrons, charge 0).',
      interactiveControls: [],
      params: { stage: 'Compare Neon', focus: 'neon' },
    },
    'summary-all': {
      ariaLabel: 'Summary of electron transfer: Na+ (11 protons, 10 electrons, +1, still sodium) and Cl- (17 protons, 18 electrons, -1, still chlorine).',
      interactiveControls: [],
      params: { stage: 'After move', focus: 'summary' },
    },
  };

  static ARIA_LABEL = 'Interactive electron transfer lab showing proton and electron counts for sodium, chlorine, and neon.';

  constructor(container, config) {
    super(container, config);
    this._stage = 'Before move';
    this._focus = 'setup';
    this._animT = 1;
    this._orbit = 0;
    this._replayBox = null;
  }

  getControlValue(id) {
    if (id === 'stage') return this._stage;
    return undefined;
  }

  _startTransferAnim() {
    this._animT = reducedMotion() ? 1 : 0;
    if (this._animT < 1) this.animateFor?.(2100);
  }

  applyWorldParams(params) {
    if (params && 'focus' in params) {
      this._focus = String(params.focus || 'both');
      if (this._stage === 'After move') {
        this._startTransferAnim();
      } else {
        this._animT = 1;
      }
      this.requestUiUpdate?.();
    }
  }

  onControlChange(id, v) {
    if (!this._applyingEpisodeState && !this._guard(id)) return;
    if (id === 'stage') {
      const next = STAGES.includes(v) ? v : 'Before move';
      this._stage = next;
      if (next === 'After move') {
        this._startTransferAnim();
      } else {
        this._animT = 1;
      }
      if (!this._applyingEpisodeState) {
        this._focus = 'both';
        this.recordObservation('stage', this._stage);
      }
    } else if (id === 'focus') {
      this._focus = String(v || 'both');
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    if (this._stage === 'After move' && this._replayBox && hit([this._replayBox], p, 6)) {
      this._startTransferAnim();
      return;
    }
    if (!this._guard('stage')) return;
    if (p.y < 6 || p.y > 330) return;
    const idx = STAGES.indexOf(this._stage);
    const next = STAGES[(idx + 1) % STAGES.length];
    this.onControlChange('stage', next);
  }

  update(d) {
    if (!reducedMotion()) {
      this._orbit += d;
    }
    if (this._animT < 1) {
      this._animT = reducedMotion() ? 1 : Math.min(1, this._animT + d / ANIM_DUR);
    }
  }

  busy() {
    return this._animT < 1 && !reducedMotion();
  }

  draw(ctx, c) {
    this._replayBox = null;
    drawDepthField(ctx, c, { x: 340, y: 168, seed: 8, n: 8 });
    if (this._stage === 'Compare Neon') {
      this._drawCompareNeon(ctx, c);
    } else if (this._stage === 'Before move') {
      this._drawBefore(ctx, c);
    } else {
      this._drawAfter(ctx, c);
    }

    if (this._guard('stage')) {
      tag(ctx, c, 'Tap stage or pick a view', 340, 314, {
        bg: c.raised,
        ink: c.label,
        size: 15,
      });
    }
  }

  _drawBefore(ctx, c) {
    const naX = 166, clX = 514, atomY = 128;
    const isSetup = this._focus === 'setup';
    const sway = reducedMotion() ? 0 : Math.sin(this._orbit * 1.35) * 0.12;
    const pulse = reducedMotion() ? 0 : Math.sin(this._orbit * 2.4) * 3;

    // Cards
    drawCard(ctx, c, 18, 14, 302, 276, 1, { accent: c.electron });
    drawCard(ctx, c, 360, 14, 302, 276, 1, { accent: c.electron });

    // Atoms with subtle breathing orbital motion
    drawAtom(ctx, c, naX, atomY, {
      p: 11, n: 12, shells: [2, 8, 1], radius: 80, er: 6, nucleusR: 22, phase: sway, seed: 3,
      focusShell: 'outer',
    });
    drawAtom(ctx, c, clX, atomY, {
      p: 17, n: 18, shells: [2, 8, 7], seats: [2, 8, 8], radius: 80, er: 6, nucleusR: 22, phase: -2.52 - sway, seed: 5,
      focusShell: 'outer',
    });

    // Arrow showing 1 electron ready to move (no outcome revealed!)
    vectorArrow(ctx, c, 304 + pulse * 0.5, 128, { length: 72, col: c.warning, width: 6, head: 16 });
    tag(ctx, c, '1 e\u2212', 340, 96, { bg: c.warning, ink: chipInk(c, c.warning), size: 15 });

    // Titles
    say(ctx, c, 'Sodium (Na)', naX, 34, { size: 18 });
    say(ctx, c, 'Chlorine (Cl)', clX, 34, { size: 18 });

    // Ledgers
    this._drawLedger(ctx, c, 169, 246, {
      p: 11, e: 11, charge: isSetup ? '0 \u2192 ?' : '0', chargeCol: isSetup ? c.warning : c.label,
    });
    this._drawLedger(ctx, c, 511, 246, {
      p: 17, e: 17, charge: isSetup ? '0 \u2192 ?' : '0', chargeCol: isSetup ? c.warning : c.label,
    });
  }

  _drawAfter(ctx, c) {
    const t = this._animT;
    const uFly = ease.inOutCubic(clamp01(t / 0.48));
    const uShrink = ease.inOutCubic(clamp01((t - 0.36) / 0.34));
    const uPull = ease.inOutCubic(clamp01((t - 0.62) / 0.38));
    const landed = t >= 0.48;
    const orbit = reducedMotion() ? 0 : this._orbit * 0.3;

    // Ions gently pull together after charge transfer (inspired by ElectronTransferScene._attract)
    const pullShift = 22 * uPull;
    const naX = 166 + pullShift;
    const clX = 514 - pullShift;
    const atomY = 128;

    const naHighlight = this._focus === 'na' || this._focus === 'both' || this._focus === 'summary';
    const clHighlight = this._focus === 'cl' || this._focus === 'both' || this._focus === 'summary';

    drawCard(ctx, c, 18, 14, 302, 276, naHighlight ? 1 : 0.45, { accent: c.cation });
    drawCard(ctx, c, 360, 14, 302, 276, clHighlight ? 1 : 0.45, { accent: c.anion });

    // Smoothly shrink Na outer radius 80 -> 66 while fading out the emptied M-shell
    const naCoreR = 61 + 5 * uShrink; // L-shell glides smoothly from r=55 (3-shell pos) to r=60 (2-shell pos, radius=66)
    const naBase = { p: 11, n: 12, er: 6, nucleusR: 22, seed: 3 };
    const naLaunchLay = atomLayout({ ...naBase, shells: [2, 8, 1], radius: 80, phase: 0 });
    if (uShrink < 0.99) {
      const mRingR = 74 - 14 * uShrink; // outer M-shell collapses smoothly from 80-6=74 down to 66-6=60
      ctx.save();
      ctx.globalAlpha = (1 - uShrink) * 0.85;
      drawShell(ctx, c, naX, atomY, mRingR, { active: true, dim: 0.25 + 0.65 * uShrink, fill: 0.04 });
      ctx.restore();
    }
    drawAtom(ctx, c, naX, atomY, {
      ...naBase,
      shells: [2, 8],
      radius: naCoreR,
      solid: false,
      phase: orbit * uShrink,
      focusShell: 'outer',
    });

    // Chlorine atom / ion receiving electron into 8th outer seat
    const clBase = { p: 17, n: 18, radius: 80, er: 6, nucleusR: 22, seed: 5 };
    const clLandLay = atomLayout({ ...clBase, shells: [2, 8, 7], seats: [2, 8, 8], phase: -2.52 });
    drawAtom(ctx, c, clX, atomY, {
      ...clBase,
      shells: landed ? [2, 8, 8] : [2, 8, 7],
      seats: [2, 8, 8],
      phase: -2.52 + orbit * uShrink,
      focusShell: 'outer',
    });

    // Flying electron in transit along arc from Na's M-shell to Cl's open seat
    if (!landed) {
      const q0 = naLaunchLay.shells[2].pts[0];
      const q1 = clLandLay.shells[2].pts[7];
      const sx = 166 + q0.x, sy = atomY + q0.y;
      const ex0 = 514 + q1.x, ey0 = atomY + q1.y;
      const arcH = 44;

      // Subtle dashed flight path
      ctx.save();
      ctx.strokeStyle = alpha(c.warning, 0.55);
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex0) / 2, Math.min(sy, ey0) - arcH * 1.4, ex0, ey0);
      ctx.stroke();
      ctx.restore();

      const ex = sx + (ex0 - sx) * uFly;
      const ey = sy + (ey0 - sy) * uFly - Math.sin(uFly * Math.PI) * arcH;
      drawElectron(ctx, c, ex, ey, 8, { focus: 1 });
    } else {
      // Electrostatic attraction arrows pulling Na+ and Cl- together
      const arrowLen = 22 + 12 * (1 - uPull);
      const bob = reducedMotion() ? 0 : Math.sin(this._orbit * 2.5) * 2 * uPull;
      vectorArrow(ctx, c, 304 + bob, atomY, { angle: 0, length: arrowLen, col: c.warning, width: 5, head: 13 });
      vectorArrow(ctx, c, 376 - bob, atomY, { angle: Math.PI, length: arrowLen, col: c.warning, width: 5, head: 13 });
      tag(ctx, c, uPull > 0.7 ? 'ions attract' : '1 e\u2212 moved', 340, 96, { bg: c.raised, ink: c.label, size: 15 });
    }

    // Header formulas
    formula(ctx, c, 'Na^+', 122, 34, { size: 22, col: c.cation });
    say(ctx, c, 'Sodium ion', 192, 34, { size: 16, col: c.label });
    formula(ctx, c, 'Cl^-', 466, 34, { size: 22, col: c.anion });
    say(ctx, c, 'Chloride ion', 540, 34, { size: 16, col: c.label });

    // Ledgers with spring pop-in on charge change
    const pop = landed ? Math.min(1.12, Math.max(0.8, popIn((t - 0.48) * ANIM_DUR, 0, 0.35))) : 1;
    this._drawLedger(ctx, c, 169, 244, {
      p: 11, e: landed ? 10 : 11, charge: landed ? '+1' : '0', chargeCol: landed ? c.cation : c.label, chargeScale: pop,
    });
    this._drawLedger(ctx, c, 511, 244, {
      p: 17, e: landed ? 18 : 17, charge: landed ? '\u22121' : '0', chargeCol: landed ? c.anion : c.label, chargeScale: pop,
    });

    // Bottom note on summary / coaching states
    if (this._focus === 'summary') {
      tag(ctx, c, 'Protons unchanged: still Sodium & Chlorine', 300, 314, {
        bg: c.good,
        ink: chipInk(c, c.good),
        size: 15,
      });
    } else if (this._focus === 'na') {
      tag(ctx, c, '11p+ and 10e\u2212 = +1 (lost a minus)', 300, 314, {
        bg: c.cation,
        ink: chipInk(c, c.cation),
        size: 15,
      });
    } else if (this._focus === 'cl') {
      tag(ctx, c, '17p+ and 18e\u2212 = \u22121 (gained a minus)', 300, 314, {
        bg: c.anion,
        ink: chipInk(c, c.anion),
        size: 15,
      });
    }

    // Compact Replay button so learners can re-watch the transfer + shrink + pull-together
    this._replayBox = button(ctx, c, 'Replay', 572, 297, 92, 30, { size: 15 });
  }

  _drawCompareNeon(ctx, c) {
    const naX = 166, neX = 514, atomY = 126;
    const orbit = reducedMotion() ? 0 : this._orbit * 0.28;

    drawCard(ctx, c, 18, 14, 302, 276, 1, { accent: c.cation });
    drawCard(ctx, c, 360, 14, 302, 276, 1, { accent: c.good });

    // Both have [2, 8] electrons in synced subtle orbital motion, but different nuclei (11p vs 10p)!
    drawAtom(ctx, c, naX, atomY, {
      p: 11, n: 12, shells: [2, 8], radius: 68, er: 6, nucleusR: 22, phase: 1.2 + orbit, seed: 3, focusShell: 'outer',
    });
    drawAtom(ctx, c, neX, atomY, {
      p: 10, n: 10, shells: [2, 8], radius: 68, er: 6, nucleusR: 22, phase: 1.2 + orbit, seed: 9, focusShell: 'outer',
    });

    formula(ctx, c, 'Na^+', naX - 46, 34, { size: 22, col: c.cation });
    say(ctx, c, '11 protons', naX + 26, 34, { size: 16, col: c.proton });

    say(ctx, c, 'Neon (Ne)', neX - 42, 34, { size: 18, col: c.good });
    say(ctx, c, '10 protons', neX + 46, 34, { size: 16, col: c.proton });

    tag(ctx, c, 'Same 10 e\u2212', 340, 110, { bg: c.raised, ink: c.label, size: 15 });
    tag(ctx, c, 'Different p+', 340, 146, { bg: c.warning, ink: chipInk(c, c.warning), size: 15 });

    this._drawLedger(ctx, c, 169, 244, {
      p: 11, e: 10, charge: '+1', chargeCol: c.cation,
    });
    this._drawLedger(ctx, c, 511, 244, {
      p: 10, e: 10, charge: '0', chargeCol: c.good,
    });

    if (!this._guard('stage')) {
      tag(ctx, c, 'Protons name the element: 11p+ is always Sodium', 340, 314, {
        bg: c.good,
        ink: chipInk(c, c.good),
        size: 15,
      });
    }
  }

  _drawLedger(ctx, c, cx, y, { p, e, charge, chargeCol, chargeScale = 1 }) {
    // 3 compact columns inside card width (280px)
    say(ctx, c, 'protons', cx - 94, y - 12, { size: 15, col: c.labelMuted });
    say(ctx, c, `${p}+`, cx - 94, y + 14, { size: 22, col: c.proton });

    say(ctx, c, 'electrons', cx, y - 12, { size: 15, col: c.labelMuted });
    say(ctx, c, `${e}\u2212`, cx, y + 14, { size: 22, col: c.electron });

    say(ctx, c, 'charge', cx + 92, y - 12, { size: 15, col: c.labelMuted });
    say(ctx, c, charge, cx + 92, y + 14, { size: Math.round(24 * chargeScale), col: chargeCol });
  }
}
