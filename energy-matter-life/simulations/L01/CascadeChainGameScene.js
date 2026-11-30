// CascadeChainGameScene - blk-l01-s07. Three chains. The links arrive out of order, each a card with
// the same picture as SphereCascadeScene (CascadePics.js); tap them in the order they happen. A wrong tap
// costs nothing and says why. Every link is true, so there are no decoys. The chain row fills with the
// pictures as the learner finds them. Rounds are the scene's own; ok when all three are done.
import { GameBoard, mountGame, finishGame } from 'simulations/base/kit/GameFrame.js';
import { esc } from 'simulations/base/SimUi.js';
import { loadIndia, CREDIT } from '../shared/EmlFlow.js';
import * as Cast from '../shared/EmlCast.js';
import { pic, paintLife, PW, PH } from './CascadePics.js';

const CHAINS = [
  { start: 'In a mountain valley', links: ['Less snow in winter', 'Less meltwater in summer', 'The lake level falls', 'Thinner grass'], show: [2, 0, 3, 1], tip: 'What has to happen before this one can happen?' },
  { start: 'Over the Arabian Sea', links: ['The sea water gets warmer', 'More water evaporates', 'The monsoon changes', 'Floods in some places, drought in others'], show: [1, 3, 0, 2], tip: 'Start in the sea, then follow the water into the air.' },
  { start: 'When the air gets warmer', links: ['Glaciers melt faster', 'The sea level rises', 'Coastal cities flood', 'Mangroves go under'], show: [3, 1, 2, 0], tip: 'The ice has to melt before the sea can rise.' },
];
const CSS = `
.cc .lk span.pic { position: relative; display: block; padding: 0; min-height: 0; }
.cc .slot span.pic { position: relative; display: block; width: 100%; }
/* 1280: the board fills the stage; text 26 design px, the bubble the same */
.sim-dom-root:not(.sim-dom-root--portrait) .cc .gm-head h2 { font-size: 28px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .lk { font-size: 26px; line-height: 1.1; gap: 6px; padding: 6px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .lk svg { aspect-ratio: 480 / 190; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .lk span:not(.pic) { min-height: 2em; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .chain-t { display: none; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .slots { max-width: none; margin-top: 12px; gap: 12px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .slot { min-height: 80px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .slot svg { aspect-ratio: 480 / 150; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .num { width: 40px; height: 40px; font-size: 24px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .slot[data-on="1"] .num { width: 34px; height: 34px; font-size: 20px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .why { font-size: 24px; min-height: 26px; margin-top: 4px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .credit { font-size: 18px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .btn.next { font-size: 26px; min-height: 64px; }
.sim-dom-root:not(.sim-dom-root--portrait) .q-mascot .q-bubble { font-size: 26px; max-width: 460px; }
.gm.cc { background: var(--sim-bg-deep); border-radius: 14px; }
.cc .gm-head h2 { font-size: 20px; }
.sim-dom-root:not(.sim-dom-root--portrait) .cc .kicker { display: none; }
.sim-dom-root--portrait .cc .kicker { display: none; }
.cc .pile { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.sim-dom-root--portrait .cc .pile { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.cc .lk { display: flex; flex-direction: column; align-items: stretch; gap: 4px; min-height: 44px; width: 100%; padding: 4px; text-align: left; cursor: pointer;
  font-size: 16px; font-weight: 800; line-height: 1.15; color: var(--sim-label); border-radius: var(--sim-radius-md); border: var(--sim-border); background: var(--sim-bg-surface); }
.cc .lk svg, .cc .slot svg { display: block; width: 100%; height: auto; border-radius: 10px; }
.cc .lk svg { aspect-ratio: 480 / 170; }
.sim-dom-root--portrait .cc .lk svg { aspect-ratio: 480 / 140; }
.cc .slot svg { aspect-ratio: 480 / 220; }
.sim-dom-root--portrait .cc .chain-t { display: none; }
.sim-dom-root--portrait .cc .slots { margin-top: 8px; }
.sim-dom-root--portrait .cc .lk { font-size: 15px; }
.cc .lk span { padding: 0 4px 2px; min-height: 2.3em; }
.sim-dom-root--portrait .cc .lk { gap: 2px; padding: 3px; }
.cc .lk[data-state="bad"] { border-color: var(--sim-bad); box-shadow: 0 0 0 3px color-mix(in oklab, var(--sim-bad) 40%, transparent); }
.cc .lk[data-state="done"] { opacity: 0.35; cursor: default; }
.cc .chain-t { font-size: 15px; font-weight: 800; color: var(--sim-label-muted); margin: 10px 0 4px; }
.cc .slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.cc .slot { position: relative; display: grid; place-items: center; min-height: 48px; padding: 3px; border-radius: var(--sim-radius-md); border: 2px dashed var(--sim-label-muted); background: transparent; }
.cc .slot[data-on="1"] { border-style: solid; border-color: var(--sim-good); background: color-mix(in oklab, var(--sim-good) 18%, var(--sim-bg-surface)); }
.cc .num { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; background: var(--sim-accent); color: var(--sim-bg-deep);
  font: 700 15px/1 var(--sim-font-display, var(--sim-font)); }
.cc .slot[data-on="1"] .num { position: absolute; left: -6px; top: -6px; width: 24px; height: 24px; font-size: 14px; }
.cc .why { margin: 6px 0 0; min-height: 20px; font-size: 15px; font-weight: 700; color: var(--sim-label); }
.cc .why[data-bad="1"] { color: var(--sim-bad); }
.cc .credit { margin: 4px 0 0; font-size: 14px; color: var(--sim-label-muted); }
.cc .btn.next { grid-column: 1 / -1; min-height: 52px; background: var(--sim-bg-surface); color: var(--sim-label); border: 3px solid var(--sim-accent); width: 100%; font-size: 18px; font-weight: 800; }
`;

export class CascadeChainGameScene extends GameBoard {
  static OBJECTIVE = { prompt: { en: 'Put the links of each chain in the order they happen.' } };
  // a little taller than the kit's 405 so the 26 px cards and the chain row fit whole
  static HEIGHT = 428;
  static ARIA_LABEL = 'Three chains of change, each link a picture. Tap the links in the order they happen.';

  async setup() {
    await super.setup();
    try { this.geo = await loadIndia(); } catch (_) { this.geo = null; }
    this._reset();
    mountGame(this, {
      css: CSS, check: false,
      html: '<div class="gm cc"><div class="gm-head"><p class="kicker">Follow the chain</p><h2 id="cc-t"></h2></div>'
        + '<div class="pile" id="cc-p"></div><p class="chain-t">The chain</p><div class="slots" id="cc-s"></div>'
        + '<p class="why" id="cc-w" aria-live="polite"></p><p class="credit" id="cc-c"></p></div>',
    });
    this.root.querySelector('.cc')?.addEventListener('click', (e) => this._onClick(e));
    this._draw();
    this.quill?.speak('Find the first link.', 4200);
  }
  _reset() { this._i = 0; this._n = 0; this._wrong = null; this._msg = ''; this._bad = false; this._done = false; this._won = 0; }
  resetChallenge() { super.resetChallenge(); this._reset(); this._draw?.(); }

  _onClick(e) {
    const b = e.target.closest?.('[data-pick]');
    if (!b) return;
    const v = b.dataset.pick, ch = CHAINS[this._i];
    if (v === 'next') {
      this._i += 1; this._n = 0; this._wrong = null; this._msg = ''; this._bad = false;
      if (this._i >= CHAINS.length) { this._i = CHAINS.length - 1; this._n = 4; this._done = true; this._draw(); finishGame(this); return; }
      this._draw(); return;
    }
    const k = Number(v);
    if (k < this._n) return;
    if (k === this._n) {
      this._n += 1; this._wrong = null; this._bad = false; this._msg = '';
      if (this._n === 4) { this._won += 1; this._msg = 'Every link follows from the one before it.'; this.quill?.setExpression?.('happy'); }
    } else { this._wrong = k; this._bad = true; this._msg = ch.tip; }
    this._draw();
  }

  /** One link picture as inline SVG (a wide crop of the 480 x 330 picture for the cards). */
  _svg(c, k, id, crop) {
    const P = pic(c, k, { id, still: true, geo: this.geo });
    // anchor the crop on what the link is about: the peaks for less snow, the middle for the stream and the lake, the foot for the sheep
    const y = c === 0 ? (k === 0 ? 'YMin' : k === 3 ? 'YMax' : 'YMid') : 'YMid';
    return `<span class="pic"${c === 0 && k === 3 ? ' data-sheep="1"' : ''}><svg viewBox="0 0 ${PW} ${PH}" preserveAspectRatio="xMid${y} slice" aria-hidden="true">${P.svg}</svg></span>`;
  }

  _draw() {
    const root = this.root;
    if (!root?.querySelector?.('#cc-p')) return;
    const c = this._i, ch = CHAINS[c];
    root.querySelector('#cc-t').textContent = `${ch.start} (${c + 1} of ${CHAINS.length})`;
    let p = ch.show.map((k) => {
      const st = k < this._n ? 'done' : this._wrong === k ? 'bad' : '';
      return `<button type="button" class="tap lk" data-pick="${k}" data-state="${st}"${st === 'done' ? ' aria-disabled="true"' : ''}>${this._svg(c, k, `g${c}${k}`, true)}<span>${esc(ch.links[k])}</span></button>`;
    }).join('');
    if (this._n === 4 && !this._done) p = `<button type="button" class="tap btn next" data-pick="next">${c + 1 === CHAINS.length ? 'Finish' : 'Next chain'}</button>`;
    if (this._done) p = '';
    root.querySelector('#cc-p').innerHTML = p;
    root.querySelector('#cc-s').innerHTML = ch.links.map((t, k) => `<div class="slot" data-on="${k < this._n ? 1 : 0}" aria-label="${k < this._n ? esc(t) : `link ${k + 1}`}"><span class="num">${k + 1}</span>${k < this._n ? this._svg(c, k, `s${c}${k}`, false) : ''}</div>`).join('');
    const w = root.querySelector('#cc-w');
    w.textContent = this._msg; w.dataset.bad = this._bad ? '1' : '0';
    root.querySelector('#cc-c').textContent = c === 1 ? CREDIT : '';
    // the grazing sheep of the thinner-grass picture: a canvas over that picture, painted by the cast
    for (const el of root.querySelectorAll('[data-sheep]')) {
      const sp = Cast.spriteLayer({ sv: { W: PW, H: PH, wrap: null }, root });
      sp.paint((ctx, cc) => paintLife(ctx, cc, pic(0, 3, { id: 'gx', still: true }).fx));
      Object.assign(sp.canvas.style, { objectFit: 'cover', objectPosition: '50% 100%', borderRadius: '10px' });
      el.appendChild(sp.canvas);
    }
    this.relayout?.();
  }

  checkObjective() {
    if (!this._done) return null;
    return { ok: this._won === CHAINS.length };
  }
}
