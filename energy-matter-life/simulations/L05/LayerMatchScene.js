import { ArcadeMatchScene } from 'simulations/base/kit/ArcadeMatchScene.js';
import { ATMOSPHERE_LAYERS } from '../L01/EnergyMatterLifeDeck.js';
import { COL, cloud, rain } from '../shared/EmlFlow.js';

// L05 a01: tap the line that fits each layer, thing or kind of radiation. Bubbles skin.
// Three answers carry a small real picture on a badge at the bubble's left end (cast
// parts, so it is the same cloud and the same ozone band as the lesson): the weather,
// the ozone layer and the edge of space. The prompt card stays words only, so a
// picture never repeats on both sides of a match.

const r1 = (v) => Math.round(v * 10) / 10;
const SKY = (id, top, low) => `<defs><clipPath id="${id}c"><circle cx="60" cy="60" r="58"/></clipPath>`
  + `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${top}"/><stop offset="1" style="stop-color:${low}"/></linearGradient></defs>`
  + `<circle cx="60" cy="60" r="58" style="fill:url(#${id}g)"/>`;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">${body}</svg>`;

// Weather: a cumulus with rain under it, in a day sky.
const WEATHER = wrap(`${SKY('w', COL.skyTop, COL.skyLow)}<g clip-path="url(#wc)">${rain({ x: 34, y: 76, w: 52, h: 30 }, { n: 7 })}${cloud(60, 76, 0.6)}</g>`);

// The ozone layer: a pale violet band across a darkening sky, UV rays from above ending in it.
const OZONE = (() => {
  const uv = 'color-mix(in oklch, var(--sim-series-5) 62%, white)', rim = 'color-mix(in oklch, var(--sim-series-5) 82%, var(--sim-label))';
  let b = `${SKY('o', 'color-mix(in oklab, var(--sim-set-sky-top) 30%, black)', COL.skyTop)}<g clip-path="url(#oc)">`;
  b += `<rect x="0" y="58" width="120" height="30" style="fill:var(--sim-series-5);opacity:0.55"/>`;
  for (let k = 0; k < 2; k++) { const yy = 66 + k * 12; let d = `M0 ${yy}`; for (let j = 1; j <= 6; j++) d += `Q${r1((j - 0.5) * 20)} ${yy + (j % 2 ? -4 : 4)} ${j * 20} ${yy}`; b += `<path d="${d}" style="fill:none;stroke:${uv};stroke-width:3;opacity:0.9"/>`; }
  for (const x of [36, 60, 84]) b += `<path d="M${x - 14} 8L${x} 60" style="fill:none;stroke:${rim};stroke-width:7;stroke-linecap:round"/><path d="M${x - 14} 8L${x} 60" style="fill:none;stroke:${uv};stroke-width:4;stroke-linecap:round;stroke-dasharray:14 8"/><circle cx="${x}" cy="61" r="5" style="fill:${COL.warm}"/>`;
  return wrap(b + '</g>');
})();

// The edge of space: a thin blue rim of air over the curved Earth, stars above, the dashed line where space begins.
const SPACE = (() => {
  let b = `${SKY('s', 'color-mix(in oklab, var(--sim-set-sky-top) 12%, black)', 'color-mix(in oklab, var(--sim-set-sky-top) 30%, black)')}<g clip-path="url(#sc)">`;
  [[22, 24], [48, 14], [80, 26], [98, 46], [30, 50], [64, 40]].forEach(([x, y], i) => { b += `<circle cx="${x}" cy="${y}" r="${i % 2 ? 2 : 2.8}" style="fill:var(--sim-set-star)"/>`; });
  b += `<circle cx="60" cy="210" r="128" style="fill:${COL.skyLow};opacity:0.9"/><circle cx="60" cy="214" r="118" style="fill:${COL.sea}"/><circle cx="46" cy="214" r="108" style="fill:${COL.seaLit};opacity:0.5"/>`;
  b += `<path d="M0 74Q60 62 120 74" style="fill:none;stroke:var(--sim-ice);stroke-width:3;stroke-dasharray:8 6"/>`;
  return wrap(b + '</g>');
})();

const PICS = { 'Nearly all weather is here': WEATHER, 'The ozone layer is here': OZONE, 'Starts at about 100 km': SPACE };

export class LayerMatchScene extends ArcadeMatchScene {
  static ARIA_LABEL = 'Layer match: bubbles drift past carrying a layer or a thing; tap the line that belongs to each one before it drifts away.';
  static CONFIG = { ...ATMOSPHERE_LAYERS, title: 'Layer match', skin: 'bubbles', rounds: 8 };

  // The menu shows three prompts, words only, in no stacking order (three layers in a
  // row would spell out the order the game asks about).
  menuSample() {
    const p = this.cfg.pairs || [];
    return ['Outer space', 'Troposphere', 'Temperature in the stratosphere'].map((n) => p.find((x) => x.prompt === n)).filter(Boolean).map((x) => ({ name: x.prompt, art: false }));
  }

  _drawBubble(ctx, c, s, pos, a, t) {
    super._drawBubble(ctx, c, s, pos, a, t);
    const pic = PICS[s.text];
    if (!pic) return;
    const phone = this.phoneUi(), r = phone ? 32 : 24, h = phone ? 72 : 58, w = phone ? 244 : 176;
    ctx.save();
    ctx.globalAlpha *= a;
    this._drawArt(ctx, c, { svg: pic }, pos.x - w / 2 - r * 0.35, pos.y, r, c.bgSurface, t);
    ctx.restore();
  }
}
