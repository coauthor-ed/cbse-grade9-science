import { NameDecoderScene } from 'simulations/base/kit/NameDecoderScene.js';

// The six names, one last time (blk-l10-s11). Two recall rounds on the kit's
// board: beat 0 the first three, beat 1 the last three. Every face, root, plain
// line and meaning below comes from the course glossary through
// config.glossaryTerm(id) - this file names ids, titles and a prompt noun and
// nothing else, so a later pass that edits a root in glossary.json changes this
// scene with no code change here.
//
// The kit draws the right chip plus two wrong ones: `at` is the item's place in
// the round plus its index in `terms`, the two wrong chips are `others[at]` and
// `others[at+1]` of the pool with the current term removed, and `pool` is always
// this beat's own terms first and the pool list after. Every pool below is
// ordered from that one formula (see the design note, which works each out), not
// chosen by eye.
//
// `plainCue: false` on both beats: the everyday name under a face is hidden
// until the learner asks for the pieces or answers, which is the fade the slide
// wants at the end of the course.
//
// Nothing here says what any of the six means in the world - no sphere contents,
// no grams per kilogram, no ozone at two heights, no gyre direction, no
// eutrophication chain, no altitude. That content belongs to earlier slides, and
// the success line below drops the glossary's `means` sentence for that reason.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const BEATS = [
  {
    // Beat 0: the first three, in the order the slide meets them - earth, salty,
    // well-fed. eu + trophein on the last one puts `trophein` on the board for
    // the second time in beat 1.
    ariaLabel: 'The six names, the first three: which name goes with this one, and which one is this name',
    title: 'Three of them, one last time',
    mode: 'recall',
    noun: 'one',
    plainCue: false,
    terms: ['geosphere', 'salinity', 'eutrophication'],
    // eutrophication draws gyre + troposphere - the two words that share
    // trophein, which is the confusion the slide's closing line is about - and
    // salinity draws biosphere + ozone. The five are glossary terms this lesson
    // has already met.
    pool: ['biosphere', 'ozone', 'gyre', 'troposphere', 'hydrosphere'],
  },
  {
    // Beat 1: the last three, same round. trophein comes back on troposphere,
    // the piece the learner read on eutrophication, and sphere comes back on it
    // too, the piece they read on geosphere - the slide's closing line.
    ariaLabel: 'The six names, the last three: which name goes with this one, and which one is this name',
    title: 'And the other three',
    mode: 'recall',
    noun: 'one',
    plainCue: false,
    terms: ['ozone', 'gyre', 'troposphere'],
    // troposphere draws eutrophication + stratosphere - eutrophication is the
    // other trophein word, so the two pieces the learner just met on beat 0 come
    // back as the trap - and gyre draws albedo + salinity. No sphere name is a
    // pool member, so beat 0's geosphere is not on this board.
    pool: ['albedo', 'salinity', 'eutrophication', 'stratosphere'],
  },
];

export class RecallNamesScene extends NameDecoderScene {
  _color(n) { return `var(--sim-series-${((n - 1) % 8) + 1}-ink)`; }   // The -ink tones clear 4.5:1 on a white card.
  static CONFIG = BEATS[0];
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

  // The kit's recall board, with one thing left out: the success line ends
  // "... - <plain>. <means>", and `means` is the glossary's sentence about the
  // world - the ground from the sea floor to the highest peak, warm water
  // travelling poleward, a body of water over-fed with nutrients. This board is
  // recall, not content: the learner supplies the name and the pieces are the
  // cue, so a paragraph of meaning after every correct answer is a re-read. The
  // name, its everyday line and the kit's own piece cue stay. Prompt, chips,
  // `Show the pieces`, the miss line and the Next button are the kit's, with
  // their own markup and classes, unchanged.
  _recall() {
    const { term, kind } = this.queue[this.pos];
    const noun = this.cfg.noun || 'animal';
    // plainCue: false - the everyday name under a face is hidden until the
    // learner asks for the pieces or answers.
    const showPlain = this.cfg.plainCue !== false || this.hint || this.solved;
    const prompt = kind === 'name'
      ? `<p class="nd-prompt">Which name goes with this ${esc(noun)}?</p><div class="nd-name" style="--c:${this._color(this._tone(term))}">${this._av(term)}${showPlain ? `<div class="nd-plain">${esc(term.plain || '')}</div>` : ''}</div>`
      : `<p class="nd-prompt">Which one is <b>${esc(term.term)}</b>?</p>`;
    const cue = term.roots.length && !this.solved
      ? (this.hint ? this._hintChips(term) : `<button type="button" class="ek-btn nd-hintbtn" data-act="hint">Show the pieces</button>`)
      : '';
    const miss = this.wrong.size && !this.solved ? `<p class="nd-msg">Not quite - try another.</p>` : '';
    const opts = this._optButtons(term, kind === 'name' ? 'name' : 'face');
    const win = this.solved ? `<p class="nd-msg nd-good"><b>${esc(term.term)}</b>${term.plain ? ` - ${esc(term.plain)}` : ''}</p>` : '';
    return { stage: `${prompt}${opts}${cue}${miss}${win}`, foot: this.solved ? this._nextBtn() : '' };
  }

  // The stub asks for no score screen, no summary sentence and no celebration
  // beyond the kit's own per-item feedback - the slide's closing line is the
  // prose's, and a results grid would take it away. The kit's recall end card
  // opens with a count ("3 of 3 first time"), a sentence and a card for every
  // name; all three go. What is left is the kit's own piece reminder for the
  // round's first word, read straight out of the glossary (nothing named here,
  // and no name shown, so it cannot answer a later item), the lit pips, and the
  // kit's own Go again button. L01's look round 1 left this stage empty, which
  // read as a board that had stopped working.
  _end() {
    const first = this.items?.[0];
    return {
      stage: first?.roots?.length ? this._hintChips(first) : '',
      foot: '<button type="button" class="ek-btn" data-act="again">Go again</button>',
    };
  }
}