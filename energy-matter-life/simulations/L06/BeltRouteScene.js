import { ArcadeRouteScene } from 'simulations/base/kit/ArcadeRouteScene.js';
import { PLANETARY_BELTS } from '../L01/EnergyMatterLifeDeck.js';

// L06 a01: one yes/no key run as a railway of signal gates. Is the air moving along the ground, then which
// hemisphere; otherwise is it rising, and where. Words only: no faces on air.
export class BeltRouteScene extends ArcadeRouteScene {
  static ARIA_LABEL = 'Ride the parcel: each parcel of air runs down the track through yes or no signals, to a pressure belt or to a turn right or left.';
  static CONFIG = {
    ...PLANETARY_BELTS,
    title: 'Ride the parcel',
    how: 'At each signal, tap yes or no before the parcel gets there.',
    skin: 'rail',
    rounds: 8,
  };

  menuSample() { return [{ name: 'Rising air', art: false }, { name: 'Sinking air', art: false }, { name: 'Air on the ground', art: false }]; }
}
