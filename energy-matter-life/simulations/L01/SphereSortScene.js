import { ArcadeSortScene } from 'simulations/base/kit/ArcadeSortScene.js';
import { SPHERE_SORT } from './EnergyMatterLifeDeck.js';

// L01 a01: which sphere is it? Catch and sort. Bins carry plain words, not the five names.
export class SphereSortScene extends ArcadeSortScene {
  static ARIA_LABEL = 'Sort the valley: things fall one at a time past five open bins - rock, water, ice, air, life; tap the bin each one belongs in before it lands.';
  static CONFIG = { ...SPHERE_SORT, title: 'Sort the valley', skin: 'sky', rounds: 8 };
}
