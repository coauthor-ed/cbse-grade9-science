// Energy, Matter and Life - the chapter's arcade deck file (one file per chapter).
// A deck is plain data; the engine (`simulations/base/kit/Arcade*.js`) draws everything else.
// Every `why` is the one line the why card shows after a mix-up, so it is written as
// evidence - what the thing is made of - never as the answer restated. `myth: true` marks
// what a learner commonly gets wrong: it is worth double in the boss round.
// Later games ADD an export here and never edit an existing item. SPHERE_SORT is the first
// one written, by L01's `SphereSortScene`.

// Which of the five spheres is it? Bins carry one plain word each (rock, water, ice, air, life). - for ArcadeSortScene, skin 'sky'.
export const SPHERE_SORT = {
  groups: [
    { id: 'geo', label: 'rock', tone: 1, why: 'rock, soil and landforms: the solid ground' },
    { id: 'hydro', label: 'water', tone: 3, why: 'liquid water: oceans, rivers, lakes and groundwater' },
    { id: 'cryo', label: 'ice', tone: 5, why: 'water in solid form: ice and snow' },
    { id: 'atmo', label: 'air', tone: 6, why: 'the air around the Earth' },
    { id: 'bio', label: 'life', tone: 8, why: 'living organisms and their habitats' },
  ],
  items: [
    { art: false, name: 'The Deccan plateau', is: 'geo', why: 'a landform of solid rock' },
    { art: false, name: 'The Thar desert', is: 'geo', why: 'sand and rock: dry solid ground' },
    { art: false, name: 'Sheep on a hillside', is: 'bio', why: 'living animals' },
    { art: false, name: 'Mangroves', is: 'bio', why: 'living trees and their habitat' },
    { art: false, name: 'Coral reef', is: 'bio', myth: true, why: 'it feels like rock, but a coral reef is a living habitat' },
    { art: false, name: 'The Ganga river', is: 'hydro', why: 'flowing liquid water' },
    { art: false, name: 'Groundwater', is: 'hydro', myth: true, why: 'it lies inside rock, but it is liquid water' },
    { art: false, name: 'Himalayan glaciers', is: 'cryo', why: 'water in solid form' },
    { art: false, name: 'Snow in Ladakh', is: 'cryo', why: 'the same substance as lake water, in solid form' },
    { art: false, name: 'The air we breathe', is: 'atmo', why: 'the air around the Earth' },
  ],
};

// Name and rule or place - L05's five layers. `title` and `rounds` are the ones the L05
// stub names inside the export. - for ArcadeMatchScene, skins 'bubbles' / 'range'.
export const ATMOSPHERE_LAYERS = {
  title: 'Layer match',
  rounds: 8,
  pairs: [
    { prompt: 'Troposphere', answer: 'Nearly all weather is here', group: 'layer', why: 'the lowest layer holds nearly all weather' },
    { prompt: 'Stratosphere', answer: 'The ozone layer is here', group: 'layer', why: 'the ozone layer is between 12 km and 50 km' },
    { prompt: 'Mesosphere', answer: 'Just above the stratosphere', group: 'layer', why: 'meso means middle: the middle one of the five' },
    { prompt: 'Thermosphere', answer: 'Just below the exosphere', group: 'layer', why: 'the order going up ends thermosphere, exosphere' },
    { prompt: 'Exosphere', answer: 'The outermost layer', group: 'layer', why: 'exo means outside' },
    { prompt: 'Outer space', answer: 'Starts at about 100 km', group: 'where', why: 'at about 100 km above the Earth begins what we call outer space' },
    { prompt: 'Temperature in the troposphere', answer: 'Falls with height', group: 'temp', myth: true, why: 'this layer is heated from the surface, so it is warmest near the ground' },
    { prompt: 'Temperature in the stratosphere', answer: 'Rises with height', group: 'temp', myth: true, why: 'ozone absorbs UV rays and heats the air there' },
  ],
};

// Which belt is this parcel in? Every group is a leaf of the yes/no key.
// The L06 stub calls this "the planetary-belt export" without naming it.
// - for ArcadeRouteScene, skins 'road' / 'rail'.
export const PLANETARY_BELTS = {
  groups: [
    { id: 'equatorial-low', label: 'Equatorial low', tone: 3, why: 'warm air rises at the equator, so pressure there is low' },
    { id: 'subtropical-high', label: 'Sub-tropical high', tone: 5, why: 'air cooled at height sinks around 30 degrees, so pressure there is high' },
    { id: 'subpolar-low', label: 'Sub-polar low', tone: 4, why: 'air rises around 60 degrees, so pressure there is low' },
    { id: 'polar-high', label: 'Polar high', tone: 6, why: 'cold, dense air sinks at the poles, so pressure there is high' },
    { id: 'turned-right', label: 'Turned right', tone: 2, why: 'winds are deflected to the right in the Northern Hemisphere' },
    { id: 'turned-left', label: 'Turned left', tone: 1, why: 'winds are deflected to the left in the Southern Hemisphere' },
  ],
  key: {
    ask: 'Is the air moving along the ground?',
    yes: {
      ask: 'Is it north of the equator?',
      yes: 'turned-right',
      no: 'turned-left',
    },
    no: {
      ask: 'Is the air rising?',
      yes: {
        ask: 'Is it at the equator?',
        yes: 'equatorial-low',
        no: 'subpolar-low',
      },
      no: {
        ask: 'Is it at a pole?',
        yes: 'polar-high',
        no: 'subtropical-high',
      },
    },
  },
  items: [
    { name: 'Warm air going up at the equator', art: false, is: 'equatorial-low', why: 'intense heating at the equator makes warm air rise' },
    { name: 'Air going down near 30 degrees north', art: false, is: 'subtropical-high', why: 'it cooled at height, became denser and sank' },
    { name: 'Air flowing along the ground from 30 degrees north', art: false, is: 'turned-right', myth: true, why: 'north of the equator, moving air is deflected to the right' },
    { name: 'Air flowing along the ground from 30 degrees south', art: false, is: 'turned-left', myth: true, why: 'south of the equator, moving air is deflected to the left' },
    { name: 'Air going up near 60 degrees north', art: false, is: 'subpolar-low', why: 'air from 30 degrees meets cold polar air here and rises' },
    { name: 'Cold air going down at the South Pole', art: false, is: 'polar-high', why: 'very low temperature makes the air cold and dense, so it sinks' },
    { name: 'Air going down near 30 degrees south', art: false, is: 'subtropical-high', why: 'the pattern is the same on both sides of the equator' },
    { name: 'Air flowing along the ground from the North Pole', art: false, is: 'turned-right', why: 'it is north of the equator, so it is deflected to the right' },
  ],
};

// Three paths, each one real order. Pieces carry their own `why`, so a wrong placement shows
// the evidence for the piece that comes next. Transpiration and run off are left out: they
// run alongside other steps, so they have no place in a single line. - for ArcadeOrderScene.
export const CYCLE_STEPS = {
  sequences: [
    {
      title: 'Water: from the sea to under the ground',
      why: 'water rises as vapour, forms clouds, falls, and some of it soaks into the ground',
      items: [
        { name: 'Evaporation', why: 'water leaves the sea as vapour' },
        { name: 'Condensation', why: 'the vapour cools and forms tiny drops' },
        { name: 'Clouds', why: 'the drops gather as clouds' },
        { name: 'Precipitation', why: 'clouds give rain, hail or snow' },
        { name: 'Infiltration', why: 'some of the rain seeps through soil and rocks' },
        { name: 'Ground water', why: 'the water that seeped down collects under the ground' },
      ],
    },
    {
      title: 'Fast carbon: from the air and back',
      why: 'air to plant to animal, and back to the air',
      items: [
        { name: 'CO2 in the air', why: 'the carbon starts as a gas in the air' },
        { name: 'Photosynthesis', why: 'a plant uses sunlight to take in CO2' },
        { name: 'Glucose in a plant', why: 'the carbon is now in the plant' },
        { name: 'An animal eats it', why: 'the animal gets its carbon by eating the plant' },
        { name: 'The animal dies', why: 'its body still holds the carbon' },
        { name: 'Decomposition', why: 'decomposition returns CO2 to the air' },
      ],
    },
    {
      title: 'Slow carbon: from plants to coal and back',
      why: 'buried remains become fuel over millions of years, and burning releases the carbon',
      items: [
        { name: 'Plants die', why: 'the carbon starts in dead plants' },
        { name: 'They get buried', why: 'layers of mud and rock cover the dead plants' },
        { name: 'Millions of years', why: 'the change to coal is very slow' },
        { name: 'Coal forms', why: 'the remains are converted to fossil fuel' },
        { name: 'Coal is burnt', why: 'people burn it for energy' },
        { name: 'CO2 in the air', why: 'burning releases the carbon as CO2' },
      ],
    },
  ],
};

// Which job does this one do in the nitrogen cycle? The two nitrifiers carry `myth`, so the swap comes back.
// - for ArcadeMatchScene, skins 'bubbles' / 'range'.
export const NITROGEN_NAMES = {
  pairs: [
    { prompt: 'Rhizobium', answer: 'Fixes nitrogen in root nodules', group: 'fixes', why: 'it lives in the root nodules of legumes' },
    { prompt: 'Azotobacter', answer: 'Fixes nitrogen free in the soil', group: 'fixes', why: 'it needs no root' },
    { prompt: 'Nitrosomonas', answer: 'Turns ammonia into nitrite', group: 'nitrification', myth: true, why: 'it does the first change of nitrification' },
    { prompt: 'Nitrobacter', answer: 'Turns nitrite into nitrate', group: 'nitrification', myth: true, why: 'it does the second change of nitrification' },
    { prompt: 'Pseudomonas', answer: 'Turns nitrate into nitrogen gas', group: 'denitrification', why: 'this is denitrification, which returns nitrogen to the air' },
    { prompt: 'Decomposers', answer: 'Return ammonia from dead matter', group: 'returns', why: 'this is ammonification' },
    { prompt: 'Lightning', answer: 'Fixes a tiny amount as nitrogen oxides', group: 'fixes', why: 'a strike fixes only a tiny amount' },
    { prompt: 'Haber-Bosch', answer: 'Makes ammonia in a factory', group: 'fixes', why: 'it makes most fertilisers used today' },
  ],
};

// True or false across the closing lesson. Eight statements, four true. `boss: true` marks the two carbon sink
// mix-ups as the double-point round; OzoneJudgeScene's bossPool() reads it. No art, no numbers.
// - for ArcadeJudgeScene, skins 'cards' / 'doors'.
export const OZONE_JUDGE = {
  statements: [
    { text: 'Countries cut the use of CFCs.', truth: true, why: 'and the ozone layer has started to recover' },
    { text: 'Clearing a forest leaves photosynthesis unchanged.', truth: false, myth: true, why: 'fewer trees means less photosynthesis' },
    { text: 'Plants respire as well as photosynthesise.', truth: true, why: 'all their living cells respire, by day and by night' },
    { text: 'CO2 absorbed by the sea makes the water more acidic.', truth: true, why: 'this could threaten plankton and coral reefs' },
    { text: 'Ozone in the street has fallen from the ozone layer.', truth: false, myth: true, why: 'it forms at ground level from vehicle exhaust and sunlight' },
    { text: 'Warmer sea water takes up more CO2.', truth: false, myth: true, boss: true, why: 'warmer water has less capacity to absorb CO2' },
    { text: 'Ozone at street level is harmful for health.', truth: true, why: 'it is part of what makes city air unhealthy' },
    { text: 'The sea can take up all our CO2 with no change.', truth: false, myth: true, boss: true, why: 'the water turns more acidic, and warm water takes up less' },
  ],
};
