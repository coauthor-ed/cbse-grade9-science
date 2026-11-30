import { NameDecoderScene } from 'simulations/base/kit/NameDecoderScene.js';

// Building the five sphere names from their pieces (blk-l01-s04): two decode rounds on the kit's board.
// Roots and plain lines come from the course glossary. Faces are switched off: no face on a part of the Earth.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const BEATS = [
  {
    ariaLabel: 'Sphere names, the three compounds: read the pieces and pick the one they make',
    title: 'Three names, from their pieces',
    mode: 'decode',
    noun: 'sphere',
    terms: ['geosphere', 'hydrosphere', 'cryosphere'],
    pool: ['atmosphere', 'biosphere'],
  },
  {
    ariaLabel: 'Sphere names, the last two: read the pieces and pick the one they make',
    title: 'Two more, the same way',
    mode: 'decode',
    noun: 'sphere',
    terms: ['atmosphere', 'biosphere'],
    pool: ['cryosphere', 'geosphere', 'hydrosphere'],
  },
];

// Every word on the board at least 26 design px on the 680 frame; on the 380 portrait frame at least 18 px
// (12 px on screen when a phone shows the frame 274 px wide). Only the size tokens change.
const SIZE_CSS = `
.sim-dom-root.ek-root { --sim-text-sm: 26px; --sim-text-md: 26px; --sim-text-lg: 28px; --sim-text-xl: 32px; }
.sim-dom-root.ek-root.sim-dom-root--portrait { --sim-text-sm: 18px; --sim-text-md: 18px; --sim-text-lg: 20px; --sim-text-xl: 24px; }
.sim-dom-root.ek-root .nd-board { gap: var(--sim-space-2); }
.sim-dom-root.ek-root .nd-piece { padding: 4px var(--sim-space-3); }
.sim-dom-root.ek-root .nd-opt.nd-text { min-height: 56px; line-height: 1.2; }
.sim-dom-root.ek-root .nd-msg { padding: 4px var(--sim-space-3); line-height: 1.25; }
`;

export class SphereNamesScene extends NameDecoderScene {
  async setup() { await super.setup(); this.injectStyle(SIZE_CSS); }

  _color(n) { return `var(--sim-series-${((n - 1) % 8) + 1}-ink)`; }   // The -ink tones clear 4.5:1 on a white card.
  static CONFIG = BEATS[0];
  static WIDTH = 620;    // at 1280 the right-hand column has about 452 px of height: wide, so 26 px choices wrap less
  static HEIGHT = 470;   // the board at 26 px needs 488 at its tallest
  static ARIA_LABEL = BEATS[0].ariaLabel;

  onBeatChange(beatIndex) {
    const cfg = BEATS[Math.min(beatIndex, BEATS.length - 1)];
    // The host syncs to the current beat right after mount; re-queueing there
    // would wipe a board the learner has already answered.
    if (this.cfg === cfg && this.board) return;
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.root?.setAttribute('aria-label', cfg.ariaLabel);
    this._start();
  }

  _av() { return ''; }

  // No answer is focused at rest (a focus ring on the first card reads as already picked); Tab still reaches them.
  _optButtons(term, kind) { return super._optButtons(term, kind).replace(/ data-focus="1"/g, ''); }

  // Focus ids: the pieces the sentence names. The base draws them; this only adds data-narr="piece-N".
  // Every name shows its "+ sphere" piece (the glossary gives atmosphere only "atmo"), so both rounds read alike.
  _pieces(t) {
    const ids = ['piece-1', 'piece-2', 'piece-3'];
    let i = 0;
    const roots = t.roots || [];
    if (roots.length && !roots.some((r) => r.part === 'sphere')) {
      const m = roots[0].means;
      t = { ...t, roots: [...roots, { part: 'sphere', means: typeof m === 'string' ? 'ball' : { en: 'ball' } }] };
    }
    return super._pieces(t).replace(/<span class="nd-piece"/g, () => `<span class="nd-piece" data-narr="${ids[i++]}"`);
  }

  // The assembled name and its plain line; the longer glossary sentence stays out of the board.
  _revealCard(t) {
    const segs = this._segments(t)
      .map((s) => (s.root === null ? esc(s.text) : `<i style="--c:${this._color(this._tone(t) + s.root)}">${esc(s.text)}</i>`))
      .join('');
    return `<div class="nd-name" style="--c:${this._color(this._tone(t))}">${this._av(t)}<div><div class="nd-word">${segs}</div>${t.plain ? `<div class="nd-plain">${esc(t.plain)}</div>` : ''}</div></div>`;
  }

  // No score screen at the end: the piece reminder and Go again.
  _end() {
    const first = this.items?.[0];
    return {
      stage: first?.roots?.length ? this._hintChips(first) : '',
      foot: '<button type="button" class="ek-btn" data-act="again">Go again</button>',
    };
  }
}