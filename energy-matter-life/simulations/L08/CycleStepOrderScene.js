import { ArcadeOrderScene } from 'simulations/base/kit/ArcadeOrderScene.js';
import { CYCLE_STEPS } from '../L01/EnergyMatterLifeDeck.js';

// blk-l08-a01: put each path in order. The menu shows pieces from different paths, so it gives no order away.
export class CycleStepOrderScene extends ArcadeOrderScene {
  static ARIA_LABEL = 'Three paths of water and carbon: pieces float in the field; tap them in the order they happen to build the tower.';
  static CONFIG = { ...CYCLE_STEPS, title: 'Water and carbon in order', skin: 'stack', rounds: 3, relaxed: true };
  menuSample() { return [{ name: 'Coal forms', art: false }, { name: 'Clouds', art: false }, { name: 'Photosynthesis', art: false }]; }
}
