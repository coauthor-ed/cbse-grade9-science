import { NameDecoderScene } from 'simulations/base/kit/NameDecoderScene.js';
import { layerColumn, tag } from '../shared/EmlFlow.js';

// Taking the five layer names apart (blk-l05-s04). Two decode rounds on the
// kit's board: beat 0 the two single-piece names, beat 1 the other three. Every
// root and plain line below comes from the course glossary through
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
// No faces: these are layers of air. _av is empty, so the kit draws no critter.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The five layers on the mini column, bottom to top. The cast column (layerColumn) has
// bands up to outer space; its upper band is split here into mesosphere and thermosphere,
// and the outermost band, where the air thins into space, is the exosphere. NOT to
// scale and no numbers: the slide gives none.
const NAMES = { troposphere: 'Troposphere', stratosphere: 'Stratosphere', mesosphere: 'Mesosphere', thermosphere: 'Thermosphere', exosphere: 'Exosphere' };

const COL_CSS = `
.lnd-grid { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:var(--sim-space-3); align-items:start; }
.lnd-top { grid-column:1; grid-row:1; display:flex; flex-direction:column; gap:var(--sim-space-3); min-width:0; }
.lnd-fig { grid-column:2; grid-row:1 / span 2; margin:0; }
.lnd-wide { grid-column:1; grid-row:2; display:flex; flex-direction:column; gap:var(--sim-space-3); }
.lnd-fig svg { display:block; overflow:visible; }
.lnd-wide .nd-opt { min-height:52px; }
.sim-dom-root:not(.sim-dom-root--portrait) .lnd-wide .nd-opts { grid-template-columns:minmax(0,1fr); }
.sim-dom-root--portrait .lnd-wide { grid-column:1 / -1; }
.sim-dom-root:not(.sim-dom-root--portrait) .lnd-top .nd-wrap { grid-template-columns:minmax(0,1fr); }
.sim-dom-root--portrait .lnd-fig { grid-row:1; }
.lnd-fig .lnd-p { display:none; }
.sim-dom-root--portrait .lnd-fig .lnd-l { display:none; }
.sim-dom-root--portrait .lnd-fig .lnd-p { display:block; }
.sim-dom-root--portrait .lnd-named { grid-template-columns:minmax(0,1fr); }
.sim-dom-root--portrait .lnd-named .lnd-fig { grid-column:1; grid-row:2; justify-self:center; }
`;

const r1 = (v) => Math.round(v * 10) / 10;

const BEATS = [
  {
    // Beat 0: the two the slide meets first, one Greek/Latin piece each.
    ariaLabel: 'Layer names, the first two: read the pieces and pick the one they make',
    title: 'Two names, from their pieces',
    mode: 'decode',
    noun: 'layer',
    terms: ['troposphere', 'stratosphere'],
    // troposphere draws stratosphere + ozone, stratosphere draws infrared +
    // albedo. All five are glossary terms the stub names as decoys.
    pool: ['ozone', 'infrared', 'albedo', 'ultraviolet', 'insolation'],
  },
  {
    // Beat 1: the three that finish the set, in the order the slide meets them.
    // No layer name is a pool member, so beat 0's two names are not on this
    // board and all five are never shown together.
    ariaLabel: 'Layer names, the other three: read the pieces and pick the one they make',
    title: 'Meso, thermo, exo',
    mode: 'decode',
    noun: 'layer',
    terms: ['mesosphere', 'thermosphere', 'exosphere'],
    // mesosphere draws thermosphere + exosphere (its two siblings),
    // thermosphere draws infrared + albedo (the heat-carrying light is the
    // honest distractor for heat), exosphere draws ozone + ultraviolet.
    pool: ['infrared', 'albedo', 'ozone', 'ultraviolet', 'insolation'],
  },
];

export class LayerNamesDecodeScene extends NameDecoderScene {
  _color(n) { return `var(--sim-series-${((n - 1) % 8) + 1}-ink)`; }   // The -ink tones clear 4.5:1 on a white card.
  static HEIGHT = 450;
  static PORTRAIT_HEIGHT = 620;
  static CONFIG = BEATS[0];
  static ARIA_LABEL = BEATS[0].ariaLabel;

  _av() { return ''; }

  async setup() {
    await super.setup();
    this.injectStyle(COL_CSS);
  }

  // The decode card on the left, the column of air beside it. Before the pick the
  // beat's own layers are clear and the rest veiled, with no names (a lit layer would
  // point at the "lowest" / "middle" option) and the options run full width under
  // both; after the pick only that layer glows, its name beside it. In portrait the
  // named column goes under the card. Same parts as the kit's _decode, laid out here.
  _decode() {
    const { term } = this.queue[this.pos];
    const noun = this.cfg.noun || 'animal';
    const first = term.roots[0];
    const msg = this.wrong.size && !this.solved ? `<p class="nd-msg">Not quite. Look at the pieces again: <b>${esc(first.part)}</b> means ${esc(first.means)}. Which one fits?</p>` : '';
    if (this.solved) {
      return { stage: this._grid(`<p class="nd-prompt">The pieces join up:</p>${this._revealCard(term)}`, '', [term], []), foot: this._nextBtn() };
    }
    const top = `<p class="nd-prompt">Read the pieces. What kind of ${esc(noun)} do you expect?</p><div class="nd-pieces">${this._pieces(term)}</div>`;
    return { stage: this._grid(top, this._optButtons(term, 'face') + msg, [], this.cfg.terms), foot: '' };
  }

  _end() {
    const r = super._end();
    return { stage: this._grid(r.stage, '', this.items, []), foot: r.foot };
  }

  _grid(top, wide, lit, soft) {
    const label = lit.length ? `Where ${lit.map((t) => t.term).join(', ')} sits in the column of air` : 'The column of air, ground at the bottom';
    return `<div class="lnd-grid${lit.length ? ' lnd-named' : ''}"><div class="lnd-top">${top}</div><figure class="lnd-fig" role="img" aria-label="${esc(label)}">`
      + this._column(lit, soft, false) + this._column(lit, soft, true) + `</figure>${wide ? `<div class="lnd-wide">${wide}</div>` : ''}</div>`;
  }

  // One mini column as its own svg: (CW, CH) the column in viewBox units, TAG the room
  // for names on its right when something is lit, and the size it shows at.
  _column(lit, soft, portrait) {
    const named = lit.length > 0;
    const CW = portrait && named ? 120 : portrait ? 90 : 100, CH = portrait && named ? 214 : portrait ? 300 : 330;
    const TAG = named ? 190 : 0, vw = CW + 12 + TAG, vh = CH + 12, id = portrait ? 'lndP' : 'lndL';
    const showH = portrait ? (named ? 0 : 210) : 300;
    const size = showH ? `width="${r1((vw * showH) / vh)}" height="${showH}"` : 'width="320" style="width:min(100%, 330px);height:auto"';
    const x = 6, top = 6, w = CW;
    const C = layerColumn({ x, y: top, w, h: CH, id, labels: false, ozone: false, things: true, space: true });
    const y100 = C.yAt(100), y50 = C.yAt(50), y12 = C.yAt(12), y0 = C.yAt(0), mid = (y50 + y100) / 2;
    const B = {
      troposphere: [y12, y0], stratosphere: [y50, y12], mesosphere: [mid, y50],
      thermosphere: [y100, mid], exosphere: [top, y100],
    };
    const litIds = lit.map((t) => t.id);
    let s = C.svg + `<defs><clipPath id="${id}-v"><rect x="${x}" y="${top}" width="${w}" height="${CH}" rx="16"/></clipPath></defs><g clip-path="url(#${id}-v)">`;
    for (const k of Object.keys(B)) {
      if (litIds.includes(k) || soft.includes(k)) continue;
      const [a, b] = B[k];
      s += `<rect x="${x}" y="${r1(a)}" width="${w}" height="${r1(b - a + 0.5)}" style="fill:var(--sim-bg-surface);opacity:0.66"/>`;
    }
    s += '</g>';
    // the split inside the cast's upper band, drawn like its own boundaries
    for (const yy of [mid]) {
      s += `<path d="M${x} ${r1(yy)}H${x + w}" style="fill:none;stroke:var(--sim-ice);stroke-width:2.5;stroke-dasharray:9 7;opacity:0.6"/>`;
    }
    // the lit layers: a glowing rim inside the band, the name beside the column with a short leader
    const want = lit.map((t) => ({ t, y: (B[t.id][0] + B[t.id][1]) / 2, n: this._tone(t) })).sort((a, b) => a.y - b.y);
    const gap = 38, lo = 20, hi = vh - 20;
    want.forEach((q, i) => { q.ty = Math.max(lo, i ? Math.max(q.y, want[i - 1].ty + gap) : q.y); });
    for (let i = want.length - 1; i >= 0; i--) want[i].ty = Math.min(want[i].ty, i === want.length - 1 ? hi : want[i + 1].ty - gap);
    const tx = x + w + 18;
    for (const q of want) {
      const [a, b] = B[q.t.id], col = `var(--sim-series-${((q.n - 1) % 8) + 1})`;
      s += `<rect x="${x + 3}" y="${r1(a + 3)}" width="${w - 6}" height="${r1(Math.max(6, b - a - 6))}" rx="10" style="fill:none;stroke:${col};stroke-width:7;opacity:0.35"/>`
        + `<rect x="${x + 3}" y="${r1(a + 3)}" width="${w - 6}" height="${r1(Math.max(6, b - a - 6))}" rx="10" style="fill:none;stroke:${col};stroke-width:3.5"/>`
        + `<path d="M${x + w - 4} ${r1(q.y)}L${tx - 2} ${r1(q.ty)}" style="fill:none;stroke:${col};stroke-width:3;stroke-linecap:round"/>`
        + tag(tx, q.ty, NAMES[q.t.id] || esc(q.t.term), { size: 24, align: 'left', tone: col });
    }
    return `<svg class="lnd-${portrait ? 'p' : 'l'}" viewBox="0 0 ${vw} ${vh}" ${size} aria-hidden="true" focusable="false">${s}</svg>`;
  }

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

  // The assembled name, the way the slide wants it: the pieces tinted by the
  // kit's own segment split, and the everyday line under it, because a name that
  // is assembled is "the piece, work out what it describes" - meso = middle is
  // answered by "the middle layer". The kit also printed the glossary's `means`
  // sentence here, which for these five ids carries the chapter's numbers
  // ("from the ground to about 12 km", "about 12 km up to about 50 km", "the
  // coldest part of the whole air column") and its behaviour (ozone, weather,
  // satellites). That paragraph is the one thing this board must not show, so it
  // goes; markup and classes are the kit's, unchanged.
  _revealCard(t) {
    const segs = this._segments(t)
      .map((s) => (s.root === null ? esc(s.text) : `<i style="--c:${this._color(this._tone(t) + s.root)}">${esc(s.text)}</i>`))
      .join('');
    return `<div class="nd-name" style="--c:${this._color(this._tone(t))}">${this._av(t)}<div><div class="nd-word">${segs}</div>${t.plain ? `<div class="nd-plain">${esc(t.plain)}</div>` : ''}</div></div>`;
  }
}
