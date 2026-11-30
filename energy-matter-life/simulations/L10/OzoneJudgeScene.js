import { ArcadeJudgeScene } from 'simulations/base/kit/ArcadeJudgeScene.js';
import { OZONE_JUDGE } from '../L01/EnergyMatterLifeDeck.js';

// L10 a01: true or false across the lesson. Doors skin, words only. The boss round is the two carbon sink mix-ups.
export class OzoneJudgeScene extends ArcadeJudgeScene {
  static ATTRACT_S = 0;   // No attract demo: its tilted card ran off the right edge at this stage size.
  static ARIA_LABEL = 'True or false: one statement at a time above two doors; open the true door or the false door.';
  static CONFIG = { ...OZONE_JUDGE, title: 'True or false', skin: 'doors', rounds: 8 };

  bossPool() { return this.cfg.statements.filter((s) => s.boss); }
}
