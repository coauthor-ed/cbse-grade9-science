// InsolationKit.js - the numbers and the four fates the whole bundle shares.
//
// One file so that the beam cannot split two different ways between the slides: the ledger
// (InsolationBudgetScene), the counter (OneSquareMetreScene), the two surfaces
// (TwoSurfacesScene), the allocating game (InsolationBudgetGameScene), this lesson's India map
// (IndiaSunScene) and, in L03, the bench (AlbedoBenchScene) and the ledger (AlbedoLedgerScene).
//
// Six scenes import this file. It is data and arithmetic only - no drawing, no scene, no base
// class - and it must not import any scene. Do not edit it from a scene that imports it: add a
// new export, or ask for the change.
//
// The two figures are the chapter's own (Fig. 13.5's split, and the solar constant named on
// blk-l02-s03): what the Sun offers at the top of the atmosphere, and what reaches the ground
// under a clear sky.

/** The solar constant: watts per square metre facing the Sun squarely, top of the atmosphere (about 1.4 kW m-2, about 1400 J s-1 m-2). */
export const SOLAR_CONSTANT_W = 1400;

/** What reaches the surface under a clear sky: about 1 kW per square metre (the slide's ground row). */
export const CLEAR_SKY_SURFACE_W = 1000;

/** The same 1000 under the name the SpectrumRunScene stub uses. One number, two spellings. */
export const SURFACE_INSOLATION_W = CLEAR_SKY_SURFACE_W;

/**
 * The four fates of the beam, in the source's own order (Fig. 13.5 and the ledger on
 * blk-l02-s03). Nothing may be added, merged, renamed or reordered.
 *
 * `layer` is 'air' (it happens above the ground) or 'ground' (it happens at the ground).
 * `albedo` marks the surface's share of reflected light, which is the third of the four.
 */
export const FATES = [
  { key: 'reflectedByAir', label: 'Reflected by the atmosphere and clouds', short: 'air reflects', layer: 'air', albedo: false },
  { key: 'absorbedByAir', label: 'Absorbed by the atmosphere and clouds', short: 'air absorbs', layer: 'air', albedo: false },
  { key: 'reflectedByGround', label: "Reflected by the Earth's surface", short: 'surface reflects', layer: 'ground', albedo: true },
  { key: 'absorbedByGround', label: "Absorbed by the Earth's surface", short: 'surface absorbs', layer: 'ground', albedo: false },
];

/** The one fate that is the surface's albedo: the third of the four, and nothing else. */
export const ALBEDO_FATE = FATES.find((f) => f.albedo);

/**
 * Energy delivered, in joules: intensity x area x time. The multiplication every scene in this
 * bundle runs, in one place. Called as energyFor({ intensityW, areaM2, seconds }).
 *
 * Any argument may be left out or arrive as a string (the host sends slider values as strings);
 * a missing factor counts as zero, so an area of 0 delivers nothing however long the panels run.
 * The result is always a finite number of joules, never NaN.
 */
export function energyFor({ intensityW = CLEAR_SKY_SURFACE_W, areaM2 = 0, seconds = 0 } = {}) {
  const w = num(intensityW) * num(areaM2) * num(seconds);
  return Number.isFinite(w) ? w : 0;
}

function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}