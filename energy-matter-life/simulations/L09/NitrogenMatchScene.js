import { ArcadeMatchScene } from 'simulations/base/kit/ArcadeMatchScene.js';
import { NITROGEN_NAMES } from '../L01/EnergyMatterLifeDeck.js';

// L09 a01: which job does each name do in the nitrogen cycle? Target range skin, words only, no faces.
export class NitrogenMatchScene extends ArcadeMatchScene {
  static ARIA_LABEL = 'Nitrogen match: a name waits at the bottom; hit the target carrying the one job it does before it drops.';
  static CONFIG = { ...NITROGEN_NAMES, title: 'Nitrogen: name and job', how: 'Ask which compound each one starts from.', skin: 'range', rounds: 8 };

  menuSample() { return (this.cfg.pairs || []).slice(0, 3).map((x) => ({ name: x.prompt, art: false })); }
}
