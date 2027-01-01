/**
 * What grows on the campus and where, read off the photographs and Street View: the kinds of tree, what each class of road (`road-looks.js`) and each part of the campus is planted with, what
 * stands at the walls of its houses, and the single trees. Rows as `plantWays` takes them. @module
 */

import { WEDGE } from './gate-circle.js';

/**
 * The kinds: `park` by the name of one of the engine's trees of a park (`PARK_TREES`), all of whose forms stand here; `tree` by the name of any other it grows, and how many of its `forms`.
 */
export const KINDS = {
  blackPine: { park: 'blackPine' },
  cedar: { park: 'cedar' },
  greenCedar: { park: 'greenCedar' },
  spruce: { tree: 'spruce', forms: 1 },
  blueSpruce: { park: 'blueSpruce' },
  juniper: { park: 'juniper' }, // a bush of level boughs, in the gardens of the staff's quarter
  standingJuniper: { tree: 'juniper', forms: 1 },
  ash: { park: 'ash' },
  maple: { park: 'maple' },
  rowMaple: { park: 'rowMaple' }, // those of the main walk
  rowAsh: { park: 'rowAsh' },
  crimson: { park: 'crimson' },
  lime: { park: 'linden' },
  plane: { park: 'plane' },
  chestnut: { tree: 'chestnut', forms: 1 },
  poplar: { tree: 'poplar', forms: 3 },
  youngPoplar: { tree: 'youngPoplar', forms: 1 },
  whitePoplar: { tree: 'whitePoplar', forms: 2 },
  creepingJuniper: { tree: 'creepingJuniper', forms: 1 },
  cypress: { tree: 'cypress', forms: 1 },
  silverPoplar: { park: 'poplar' },
  birch: { park: 'birch' },
  youngBirch: { park: 'youngBirch' },
  willow: { tree: 'willow', forms: 1 },
  locust: { tree: 'locust', forms: 2 },
  plum: { tree: 'plum', forms: 1 },
  // broad and golden, as the two before UNICEF's house
  // low, broad and dense: a spruce grafted to stay a mound, its needles silver blue, and a pine of the mountains (north/88)
  blueMound: {
    tree: 'blueSpruce',
    forms: 1,
    whorls: { foot: 0.25, reach: 5.6, profile: [0.92, 1, 0.97, 0.88, 0.74, 0.54, 0.28] },
    greens: [0x8c9fa3, 0x7e9298, 0x9badb0, 0x70858c, 0x90a3a4],
  },
  mountainPine: {
    tree: 'blueSpruce',
    forms: 1,
    whorls: { foot: 0.2, reach: 4.6, profile: [0.8, 0.96, 1, 0.94, 0.8, 0.6, 0.32] },
    greens: [0x677c44, 0x708748, 0x576c3a, 0x799050, 0x607540],
  },
  darkPlum: { tree: 'plum', forms: 1, greens: [0x4a3038, 0x3f2830, 0x563840, 0x36232b, 0x4d2f33] },
  goldenCypress: {
    tree: 'cypress',
    forms: 1,
    whorls: { foot: 0.28, reach: 3.65, pitch: [0.38, 1.02], profile: [0.84, 1, 0.92, 0.74, 0.55, 0.36, 0.1] },
    greens: [0x6e763a, 0x898c4d, 0x555e30, 0x757e41, 0x626b34],
  },
  redPlum: { park: 'plum' },
  privet: { park: 'privet' }, // grown out by itself, at the ends of the market's terrace
  // Young, sunlit trees above the bare rock on 1598 (north/32 and around/96).
  ridgeSpruce: { tree: 'spruce', forms: 1, greens: [0x6c7f3a, 0x77883f, 0x5f7234, 0x71823c, 0x667a38] },
  // Cooler than the yellow-green street trees, with pale sprays above a dark crown (around/42,93).
  valleyLocust: { tree: 'locust', forms: 1, greens: [0x566c24, 0x50651a, 0x698130, 0x45591c, 0x849043] },
};
/** How far the lowest boughs of each kind reach at size 1, metres. */
export const BOUGHS = {
  cedar: 6.4,
  greenCedar: 6.2,
  blackPine: 4.1,
  blueSpruce: 4,
  ash: 3.6,
  locust: 3.5,
  valleyLocust: 3.5,
  maple: 4,
  lime: 4.1,
  plane: 5,
  redPlum: 3.5,
  blueMound: 0, // lower than any sign, as the pine is
  mountainPine: 0,
};

/** What is no tree, by a name of its own: the engine's plant, how large, and its colours, linear, one of which each takes. */
export const LOW = {
  // what grows by itself between the trees of the staff's quarter; linear colours
  underwood: { plant: 'bush', size: 1, tones: [[0.075, 0.115, 0.04], [0.1, 0.13, 0.05], [0.065, 0.095, 0.055], [0.13, 0.13, 0.06]] }, // prettier-ignore
  privet: { plant: 'clipped', size: 0.95, tones: [[0.075, 0.13, 0.04], [0.085, 0.14, 0.045], [0.07, 0.12, 0.042]] }, // prettier-ignore
  // The yellow-green flush on the clipped border along 8. Cadde in spring (south-middle/117).
  springPrivet: { plant: 'clipped', size: 0.95, tones: [[0.23, 0.30, 0.072], [0.21, 0.27, 0.067], [0.20, 0.25, 0.062]] }, // prettier-ignore
  tallHedge: { plant: 'clipped', size: 1.35, tones: [[0.1, 0.155, 0.045], [0.115, 0.17, 0.05], [0.09, 0.14, 0.045]] }, // prettier-ignore
  barberry: { plant: 'bush', size: 1.15, tones: [[0.075, 0.027, 0.028], [0.06, 0.029, 0.025]] }, // prettier-ignore
  lowJuniper: { plant: 'bush', size: 1.35, tones: [[0.07, 0.115, 0.07], [0.08, 0.125, 0.085], [0.06, 0.1, 0.058]] }, // prettier-ignore
  // the one that lies over the rim of its bed, wide and in tiers
  spreadingJuniper: { plant: 'spreadingJuniper', size: 1, room: 0.3 },
  blueJuniper: { plant: 'bush', size: 0.9, tones: [[0.13, 0.19, 0.18], [0.15, 0.21, 0.2]] }, // prettier-ignore
  goldShrub: { plant: 'bush', size: 1.1, tones: [[0.25, 0.305, 0.105], [0.22, 0.28, 0.095]] }, // prettier-ignore
  paleShrub: { plant: 'thicket', size: 1.2, tones: [[1.5, 1.6, 1.3], [1.35, 1.5, 1.15]] }, // prettier-ignore
  goldThuja: { plant: 'thuja', size: 1, tones: [[0.17, 0.21, 0.05], [0.2, 0.22, 0.06]] }, // prettier-ignore
  yucca: { plant: 'yucca', size: 1, room: 0.4 },
  rose: { plant: 'rose', size: 1, room: 0.3 },
  ball: { plant: 'bush', size: 1.2, tones: [[0.09, 0.15, 0.045], [0.11, 0.17, 0.055], [0.08, 0.125, 0.05]] }, // prettier-ignore
  // The yellow-green leaf at the back of the bays on 1598 (around/96).
  dryBrush: { plant: 'thicket', size: 1.32, tones: [[3.34, 2.8, 1.4], [3.28, 2.71, 1.43], [3.52, 2.88, 1.21]] }, // prettier-ignore
  dryBramble: { plant: 'bramble', size: 0.9, tones: [[2.79, 2.51, 1.3], [2.67, 2.42, 1.25]] }, // prettier-ignore
  lilac: { plant: 'thicket', size: 1.45 },
  laneLilac: { plant: 'thicket', size: 1.45, room: 0.3 }, // in a bed so narrow that it leans on the wall behind
  thicket: { plant: 'thicket', size: 1.2 },
  wildHedge: { plant: 'hedge', size: 1.05 },
  // Broad ivy in the shade of the boulevard trees.
  ivyScreen: { plant: 'hedge', size: 1.05, tones: [[0.54, 0.72, 0.64], [0.45, 0.58, 0.56], [0.54, 0.67, 0.67]] }, // prettier-ignore
  ivyBank: { plant: 'ivyBank', size: 1.05, room: 0.35 },
  ivy: { plant: 'ivyMat', size: 1.05, room: 0.5 },
  bramble: { plant: 'bramble', size: 0.9 },
  // the brush before the southern faculties, silver among the green
  silverBrush: { plant: 'thicket', size: 1.9, tones: [[2.9, 2.6, 2.8], [2.5, 2.3, 2.2], [2.1, 2, 1.7]] }, // prettier-ignore
  // Loose thorn and grey-green foliage above the dry northern walks (north/60, 83, 121).
  greyThicket: { plant: 'thicket', size: 1.9, tones: [[1.24, 1.02, 1.94], [1.17, 0.94, 1.83]] }, // prettier-ignore
  greyOleaster: {
    plant: 'saltbush',
    size: 1.5,
    tones: [
      [0.56, 0.57, 0.6],
      [0.5, 0.52, 0.55],
    ],
  },
  thorn: { plant: 'thorn', size: 1.25 },
  bankBrush: {
    plant: 'thicket',
    size: 1.2,
    tones: [
      [2.15, 1.95, 2.12],
      [1.9, 1.78, 1.95],
      [2.28, 2.02, 2.35],
    ],
  },
  oleaster: { plant: 'saltbush', size: 1.5 },
  santolina: { plant: 'saltbush', size: 0.8 },
  broom: { plant: 'broom', size: 1.05 },
  ailanthus: { plant: 'ailanthusShoot', size: 0.94 },
  bunchGrass: { plant: 'bunchGrass', size: 0.62 },
  // the same on the open slopes in July: bleached, but as dull as the earth it stands in (around/42, 96)
  dryGrass: {
    plant: 'bunchGrass',
    size: 0.5,
    tones: [
      [0.62, 0.56, 0.46],
      [0.72, 0.64, 0.5],
      [0.54, 0.5, 0.4],
    ],
  },
  thistle: { plant: 'thistle', size: 0.6 },
  yarrow: { plant: 'yarrow', size: 0.8 },
};

// the first row stands behind the pavement, two metres broad with its edge
const PINES = ['blackPine', 'blackPine', 'blackPine', 'cedar', 'spruce'],
  LEAFY = ['silverPoplar', 'birch', 'ash', 'plum', 'willow', 'lime', 'locust'];

/** By class of road: a first row close behind the pavement, then looser belts of other kinds that hide what lies behind. */
export const TREES_BY_ROADS = {
  // a belt thirty metres deep: tall leafy trees hard by the walk, what sprang up under them, the pines of the planted hill behind
  west: [
    { kinds: ['poplar', 'chestnut', 'silverPoplar', 'lime', 'silverPoplar'], every: 6.2, run: 110, back: 3.3, side: 1, size: [0.75, 1.1] },
    { kinds: LEAFY, every: 6.4, run: 26, mixed: 0.35, back: 8, deep: 6.5, side: 1, loose: 0.8, chance: 0.85, size: [0.6, 1.05] },
    { kinds: [...PINES, 'ash'], every: 6.2, run: 40, back: 20, deep: 12, side: 1, loose: 0.7, chance: 0.85, size: [0.65, 1.1] },
  ],
  southWest: [
    { kinds: ['ash', 'silverPoplar', 'locust', 'ash'], every: 7, run: 80, back: 3.4, side: 1, chance: 0.9, size: [0.6, 0.95] },
    { kinds: ['blackPine', 'plum', 'ash', 'cedar', 'locust'], every: 8, run: 30, mixed: 0.3, back: 10, deep: 8, side: 1, loose: 0.8, chance: 0.6, size: [0.5, 0.9] }, // prettier-ignore
  ],
  // young locusts on the dry slope, maples, limes and red plums on the campus's side
  eighth: [
    { kinds: ['maple', 'lime', 'redPlum', 'ash', 'maple'], every: 6.5, run: 45, back: 3.6, side: 1, chance: 0.88, size: [0.5, 0.8] },
    { kinds: ['locust', 'locust', 'blackPine', 'plum'], every: 7, run: 40, mixed: 0.25, back: 10, deep: 7, loose: 0.8, chance: 0.55, size: [0.45, 0.8] }, // prettier-ignore
  ],
  ridge: [
    { kinds: ['ash', 'willow', 'lime', 'plane', 'poplar'], every: 7.5, run: 42, back: 3.4, side: -1, chance: 0.9, size: [0.65, 1] },
    { kinds: ['lime', 'chestnut', 'ash', 'redPlum'], every: 7, run: 50, back: 3.2, side: 1, chance: 0.85, size: [0.6, 0.95] },
    { kinds: [...PINES, 'birch'], every: 7, run: 24, mixed: 0.3, back: 10.5, deep: 7, loose: 0.8, chance: 0.5, size: [0.6, 1.05] },
  ],
  grove: [{ kinds: [...PINES, 'ash'], every: 6, run: 30, back: 2.6, deep: 13, loose: 0.7, chance: 0.85, size: [0.7, 1.1] }],
  // thin ashes four metres apart, whose heads nearly meet over the road
  homes: [
    { kinds: ['ash', 'lime', 'ash', 'maple'], every: 4.6, run: 60, back: 3, chance: 0.9, size: [0.55, 0.9], needs: 2 },
    { kinds: ['blackPine', 'plum', 'blackPine', 'cedar', 'ash'], every: 7, run: 26, mixed: 0.3, back: 9, deep: 7, loose: 0.8, chance: 0.5, size: [0.6, 1] }, // prettier-ignore
  ],
  inner: [
    { kinds: ['poplar', 'maple', 'ash', 'cedar', 'plane'], every: 7, run: 38, back: 3.2, chance: 0.8, size: [0.55, 0.95] },
    { kinds: ['plum', 'ash', 'blueSpruce', 'redPlum'], every: 9, run: 0, back: 10, side: 1, loose: 0.7, chance: 0.6, size: [0.5, 0.9] },
  ],
  outer: [
    { kinds: ['ash', 'locust', 'plum', 'blackPine'], every: 7, run: 55, back: 3, chance: 0.75, size: [0.5, 0.85] },
    { kinds: ['blackPine', 'locust', 'plum'], every: 9, run: 40, back: 10, deep: 9, loose: 0.9, chance: 0.4, size: [0.45, 0.85] },
  ],
};

const ROUGH = { kinds: ['bunchGrass', 'thistle', 'yarrow', 'thicket'], every: 2.4, apart: 1.2, deep: 1.6, loose: 1.2, chance: 0.22, needs: 0.25, size: [0.5, 0.95] }, // prettier-ignore
  UNDER = { every: 2.6, loose: 0.9, needs: 1.1, size: [0.7, 1.35] };

/** Where nobody mows beside them: metres from the road's edge to where the long grass begins (`back`) and how far it goes, right (1) or left (-1), and how `tall` of what it could be; `isOutside`: only on the side away from the campus, whose own lawns are mown. */
export const VERGES = {
  west: [{ side: 1, back: 2.2, deep: 26, tall: 0.95 }],
  southWest: [{ side: 1, back: 2.2, deep: 11, tall: 0.75 }],
  eighth: [{ side: 1, back: 2.5, deep: 12, tall: 0.6, isOutside: true }],
  outer: [
    { side: 1, back: 1.9, deep: 9, tall: 0.85 },
    { side: -1, back: 0.1, deep: 9, tall: 0.85 },
  ],
};

/** Hedges, shrubs and tall weeds along them. */
export const LOW_BY_ROADS = {
  west: [
    {
      ...UNDER,
      kinds: ['lilac', 'wildHedge', 'bramble', 'oleaster', 'thicket'],
      run: 18,
      mixed: 0.3,
      back: 4.4,
      deep: 5,
      side: 1,
      chance: 0.6,
    },
    { ...ROUGH, back: 2.35, side: 1 },
  ],
  southWest: [
    { ...UNDER, kinds: ['broom', 'thicket', 'oleaster'], run: 14, back: 5, deep: 3, side: 1, chance: 0.3 },
    { ...ROUGH, back: 2.35, side: 1 },
  ],
  eighth: [
    { kinds: ['ball', 'barberry', 'lowJuniper', 'lilac'], every: 1.9, run: 22, back: 4.8, side: 1, chance: 0.55, needs: 0.9, loose: 0.4 },
    { ...ROUGH, back: 2.7, side: 1, deep: 0.8 },
  ],
  ridge: [
    { kinds: ['privet'], every: 2.05, back: 2.7, side: 1, loose: 0.01, needs: 0.9, isHedge: true, size: [0.94, 1.06], chance: 0.98 },
    { ...UNDER, kinds: ['lowJuniper', 'ball', 'lilac', 'barberry'], run: 12, back: 4.6, deep: 2.6, side: -1, chance: 0.4 },
    { ...ROUGH, back: 2.3, side: -1, deep: 0.8, chance: 0.4 },
  ],
  grove: [
    { ...UNDER, kinds: ['thicket', 'bramble', 'lowJuniper', 'broom'], run: 12, back: 2.6, deep: 5, chance: 0.3 },
    { ...ROUGH, back: 0.5, side: 1 },
    { ...ROUGH, back: 2.3, side: -1 },
  ],
  homes: [
    { ...UNDER, kinds: ['lilac', 'wildHedge', 'lowJuniper', 'ball'], run: 16, back: 4, deep: 2.6, chance: 0.45 },
    { ...ROUGH, back: 2.2, deep: 0.8, chance: 0.5 },
  ],
  inner: [
    { kinds: ['ball', 'barberry', 'lilac', 'lowJuniper'], every: 2, run: 18, back: 4.6, chance: 0.4, needs: 0.9, loose: 0.4 },
    { ...ROUGH, back: 0.5, side: -1, deep: 0.8, chance: 0.5 },
  ],
  outer: [
    { ...UNDER, kinds: ['broom', 'oleaster', 'thicket', 'bramble'], run: 14, back: 4, deep: 5, chance: 0.22 },
    { ...ROUGH, back: 0.5, side: -1 },
    { ...ROUGH, back: 2.35, side: 1 },
  ],
};

/** At the walls of the campus's houses, metres out from them: a hedge with gaps under the windows, shrubs before it, a tree now and then. */
export const BY_WALLS = {
  low: [
    { kinds: ['privet', 'ball', 'lowJuniper', 'barberry', 'privet'], every: 2.05, run: 15, mixed: 0.08, back: 1.15, side: 1, loose: 0.03, chance: 0.8, isHedge: true, needs: 0.9, size: [0.85, 1.1] }, // prettier-ignore
    {
      kinds: ['ball', 'lowJuniper', 'lilac', 'barberry'],
      every: 3.4,
      run: 9,
      back: 3.1,
      side: 1,
      loose: 0.8,
      chance: 0.4,
      needs: 1.1,
      size: [0.7, 1.2],
    },
  ],
  trees: [{ kinds: ['plum', 'redPlum', 'birch', 'blueSpruce', 'ash', 'standingJuniper'], every: 11, back: 5.4, side: 1, loose: 0.8, chance: 0.7, size: [0.45, 0.75], needs: 4 }], // prettier-ignore
};

/** On the greens and banks between the houses: one tree in every square of so many metres, but for clearings. */
export const GREENS = {
  apart: 9.5,
  chance: 0.82,
  size: [0.5, 0.9],
  // from the faculties' lawns to the dry slope east of the ridge: the kinds of each clump
  clumps: [
    ['plane', 'maple', 'ash'],
    ['ash', 'lime', 'redPlum'],
    ['blueSpruce', 'cedar', 'birch'],
    ['blackPine', 'cedar', 'blackPine'],
    ['silverPoplar', 'birch', 'willow'],
    ['maple', 'crimson', 'plum'],
    ['chestnut', 'lime', 'ash'],
  ],
  dry: [['blackPine', 'blackPine', 'locust'], ['blackPine', 'ash', 'plum'], ['locust', 'ash', 'plum']], // prettier-ignore
};

/** The woods of the map, clump by clump: mostly pines, with leafy trees among them. */
export const WOOD = {
  apart: 6.2,
  chance: 0.8,
  size: [0.65, 1.2],
  clumps: [
    ['blackPine', 'blackPine', 'blackPine', 'cedar'],
    ['blackPine', 'blackPine', 'ash'],
    ['blackPine', 'spruce', 'cedar'],
    ['ash', 'silverPoplar', 'plum'],
    ['blackPine', 'cedar', 'birch', 'ash'],
  ],
};

/**
 * What stands in a bed of the map, told by a place near its middle: the kinds that mix there, metres between them, how tall, times a common tree, and how far `inside` its rim the first of them.
 */
export const STANDS = [
  // the wood north of the square: pines, firs and cedars, and between them what is light and leafy
  {
    beds: ['-58,-21', '-10,-50', '21,-41'],
    kinds: ['blackPine', 'spruce', 'cedar', 'blackPine', 'silverPoplar', 'birch', 'lime', 'blueSpruce', 'plane', 'greenCedar', 'ash'],
    ...{ apart: 5.2, inside: 2.4, size: [0.6, 1.15] },
  },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'lime', 'plane', 'ash'], apart: 7.8, inside: 1, size: [0.75, 1.05] },
  // the long strip behind the round planter
  { beds: ['-21,303'], kinds: ['ash', 'birch', 'maple'], apart: 4.6, inside: 1.2, size: [0.5, 0.7] },
];

/** The shrubs that fill one: all of it or only so far as `rim` metres from its edge, whose outermost hang over it; `isBare`: no tree stands in it. */
export const BANKS = [
  { beds: ['-43,-1', '-16,-1'], kinds: ['spreadingJuniper'], isBare: true, apart: 1.5, size: [1.3, 1.85] },
  { beds: ['-58,-21', '-10,-50', '21,-41'], rim: 4, kinds: ['spreadingJuniper', 'spreadingJuniper', 'spreadingJuniper', 'ivyBank'], apart: 1.75, size: [1, 1.6] },
  { beds: ['-58,-21', '-10,-50', '21,-41'], kinds: ['underwood', 'thicket', 'lilac', 'spreadingJuniper', 'ivy'], apart: 3.6, chance: 0.6, size: [0.7, 1.2] },
  { beds: ['-21,303'], kinds: ['spreadingJuniper'], apart: 1.5, size: [0.8, 1.15] },
  { beds: ['-78,27'], kinds: ['ball', 'lilac', 'bunchGrass', 'underwood'], isBare: true, apart: 4, chance: 0.14, size: [0.7, 1.1] }, // the lawn before B
  { beds: ['11,154'], kinds: ['lilac', 'underwood', 'ball', 'spreadingJuniper', 'ivy'], apart: 3, chance: 0.75, size: [0.8, 1.25] },
]; // prettier-ignore

const ROW = { every: 4.7, back: 0.3, loose: 0.1, needs: 3.4 }, // of tall trees hard by the walk, whose heads meet over it
  IN_PITS = { kinds: ['rowMaple', 'rowAsh', 'plane'], every: 5, back: 1.7, side: 1, loose: 0.03, size: [0.98, 1.16], needs: 3.4 }, // where the paving goes on behind them
  BEHIND = { every: 5.2, back: 4.7, loose: 0.25, needs: 3.2 };

/**
 * The main walk from the arts faculties down to the fountain, a green tunnel: slender maples and ashes every four to six metres on both sides whose heads meet over it, a second and a third
 * row of other kinds behind. Below, by stretches: a bank of ivy and privet on the east that hangs over the walk, then a lawn with a tall clipped hedge at its back; ivy under the western
 * trees; junipers at the stairs. Right (1) is its western side. `seek`, because its paving is wider than the way of the map, by another measure at every place; a row in `pits` stands in the paving itself.
 */
export const MAIN_WALK = [
  {
    line: '-23.6,155 -25,168 -25.1,184.9 -25.7,198.3',
    pits: [IN_PITS],
    trees: [
      { ...ROW, kinds: ['rowMaple', 'rowAsh', 'rowMaple', 'plane'], back: 0.8, seek: 7, side: -1, size: [1, 1.2] },
      { ...BEHIND, kinds: ['ash', 'maple', 'cedar', 'lime'], back: 6.2, seek: 7, side: -1, size: [0.85, 1.15] },
      { ...ROW, kinds: ['rowAsh', 'rowMaple', 'cedar'], seek: 8, side: 1, size: [0.95, 1.12] },
    ],
    low: [
      { kinds: ['ivyBank'], every: 1.45, back: 0.1, deep: 2.6, apart: 1.3, seek: 7, side: -1, loose: 0.12, needs: 0.9, size: [0.9, 1.15] },
      { kinds: ['ivy', 'ivyBank', 'ivy'], run: 9, every: 1.6, back: 0, deep: 1.6, apart: 1.5, seek: 8, side: 1, loose: 0.2, needs: 1, size: [0.7, 1] },
      { kinds: ['lowJuniper', 'lilac', 'thicket'], every: 2, run: 8, back: 4.6, deep: 4, seek: 8, loose: 0.8, needs: 1, chance: 0.5, size: [0.7, 1.15] },
    ],
  },
  {
    line: '-25.9,203 -26.4,214 -27.2,233.2 -28.2,259.8 -28.4,266',
    pits: [IN_PITS],
    trees: [
      { ...ROW, kinds: ['rowMaple', 'rowMaple', 'rowAsh'], back: 0.7, seek: 7, side: -1, size: [1, 1.2] },
      { ...ROW, kinds: ['rowAsh', 'plane', 'rowMaple', 'silverPoplar'], seek: 13, side: 1, size: [1, 1.18] },
      { ...BEHIND, kinds: ['rowAsh', 'maple', 'birch', 'lime'], back: 5.6, seek: 7, side: -1, size: [0.75, 1] },
      { ...BEHIND, kinds: ['birch', 'ash', 'birch', 'maple', 'cedar'], deep: 5, seek: 13, side: 1, loose: 0.4, size: [0.85, 1.15] },
    ],
    low: [
      { kinds: ['privet'], every: 2.7, back: 4.3, seek: 7, side: -1, loose: 0.01, needs: 1.1, isHedge: true, size: [0.95, 1.08] },
      { kinds: ['ivy', 'ivy', 'ivyBank', 'ivy'], run: 7, every: 1.6, back: 0, deep: 3.2, apart: 1.5, seek: 13, side: 1, loose: 0.25, needs: 1, size: [0.7, 1.05], chance: 0.92 },
      { kinds: ['lowJuniper', 'lilac', 'thicket', 'ball'], every: 2, run: 8, back: 4.4, deep: 6, seek: 13, side: 1, loose: 0.8, needs: 1, chance: 0.5, size: [0.7, 1.15] },
      { kinds: ['lilac', 'thicket', 'lowJuniper'], every: 2.1, run: 9, back: 6, deep: 3, seek: 7, side: -1, loose: 0.7, needs: 1, chance: 0.6, size: [0.8, 1.15] },
    ],
  },
  {
    line: '-28.8,281 -29.4,322',
    trees: [
      { ...ROW, kinds: ['rowMaple'], back: 0.9, seek: 7, side: -1, size: [0.8, 1] },
      { ...BEHIND, kinds: ['rowMaple', 'ash', 'birch'], back: 5, seek: 7, side: -1, size: [0.7, 0.95] },
    ],
    low: [{ kinds: ['ivyBank', 'lilac', 'thicket'], every: 1.7, run: 10, back: 3.6, deep: 1.4, apart: 1.4, seek: 7, side: -1, loose: 0.3, needs: 0.9, chance: 0.85, size: [0.75, 1.05] }],
  },
]; // prettier-ignore

/** Single trees in the paving, each in its square of earth: the cedar on the left where the main walk opens to the fountain, and the planes whose shade covers the east of that place. */
export const SINGLES_IN_PITS = {
  cedar: ['-31,156.4 36,-111.7', 0.95], // the second in the court of the library, before its bridge
  plane: ['-12.4,128.6 -11.7,135.6 -12.9,121.3 -5.2,124.4 -12.2,142.9 -4.6,146.8 -19.4,142.2 -19.8,120.6 -5.9,117.3', 0.98],
};

/**
 * Shrubs in groups, `at` the middle of each, how far from it they stand (`reach`) and how many: on a lawn, or, told by `half`, in the paving over a square of earth so large that nobody sees.
 */
export const GROUPS = [
  { at: '-6.8,132.6 -5.4,139.6', kind: 'spreadingJuniper', half: 0.8, reach: 0.85, count: 5, size: [0.8, 1.05] },
  // in the shade of the trees west of the long stair, against its steps
  { at: '-32.4,223.2 -32.6,228.7 -32.8,231.4 -33.3,238.8', kind: 'spreadingJuniper', reach: 0.7, count: 3, size: [0.95, 1.25] },
  // in the small park east of A, in the courts of A and H, on their slope to 8. Cadde and in its roundabout
  { at: '99.5,146.5 104,152.5 91,148 86,144 96,168 104.5,166', kind: 'spreadingJuniper', reach: 1.6, count: 6, size: [0.95, 1.4] },
  { at: '64,150.5 55.5,170.5 70,169 60,178', kind: 'spreadingJuniper', reach: 1.2, count: 4, size: [0.85, 1.2] },
  { at: '127.6,147.2', kind: 'spreadingJuniper', reach: 3.2, count: 13, size: [0.9, 1.3] },
  // the bank north of the road between H and G, grown over up to the bays: tall brush before the walls, junipers over the slope, blossom beside the stair (south-middle/61)
  { at: '24.4,67 30.6,65.4 34.2,66.2 38.6,66 42.6,65.6 57,66.6', kind: 'lilac', reach: 1.3, count: 3, size: [1.15, 1.6] },
  { at: '36.6,69.4 40.4,69.6 43.6,71.6 47,72.4 53.4,72 57.4,74.4', kind: 'spreadingJuniper', reach: 1.5, count: 4, size: [1.1, 1.5] },
  { at: '35,71.6 38.4,73.4 41.6,75.2 45,75.8', kind: 'thicket', reach: 1.1, count: 4, size: [1.05, 1.45] },
  { at: '42,77.4 45,77.2 48,77 51,76.8', kind: 'rose', reach: 0.7, count: 4, size: [0.8, 1.1] },
  { at: '39.5,67.5 60,88.5 47,86.5 70,93', kind: 'silverBrush', reach: 1.4, count: 4, size: [0.8, 1.15] },
  // low before the spruces of the Faculty of Law
  { at: '-91.1,9.9 -96.6,10.2 -102,9.3 -107.5,9.6 -113,8.7 -118.5,9', kind: 'spreadingJuniper', reach: 1.5, count: 5, size: [1, 1.45] },
  // clipped to one broad mound at the point of the wedge of lawn across from the monument in the gate circle, 6 m long and as high as a child (road/44)
  { at: '416.9,-1272.2 417.6,-1272.0 418.3,-1271.9 418.9,-1271.7 419.6,-1271.6 420.3,-1271.5 420.9,-1271.3 421.6,-1271.2 422.3,-1271.0', kind: 'tallHedge', reach: 0.05, count: 1, size: [1.02, 1.08] },
  { at: '418.0,-1272.7 417.7,-1271.3 418.7,-1272.5 418.4,-1271.1 419.4,-1272.4 419.1,-1271.0 420.0,-1272.2 419.7,-1270.8 420.7,-1272.1 420.4,-1270.7 421.4,-1272.0 421.1,-1270.6', kind: 'tallHedge', reach: 0.05, count: 1, size: [0.8, 0.9] },
  // one by one along the drive west of NANOTAM, on its verge south of the crossing and north of its bed: none within the 7 m a crossing keeps
  { at: '-180.5,175 -178.9,175.6 -182.2,192.8 -180.35,192.3 -179.7,194.2', kind: 'ball', reach: 0.15, count: 1, size: [1.1, 1.3] },
]; // prettier-ignore

/**
 * As `GROUPS`, where a picture shows them: box balls, barberries and roses in the bed before the west door of EE (north/25), the long dark hedge at the foot of the slope behind its eastern bays
 * (north/90), and the dense one behind the walk of 1598 above the Faculty of Law (south-middle/116).
 */
export const PICTURED_SHRUBS = [
  { at: '-206.4,46.0 -206.1,46.9 -205.9,47.8 -205.6,48.7 -205.3,49.6 -205.0,50.5 -204.8,51.5 -204.6,52.4 -204.4,53.3 -204.3,54.3 -204.2,55.2 -204.1,56.2 -204.0,57.1 -203.8,58.0 -203.7,59.0 -203.6,59.9 -203.6,60.9 -203.6,61.8 -203.5,62.8 -203.5,63.7 -203.5,64.7 -203.5,65.6 -203.5,66.6 -203.5,67.5 -203.4,68.5 -203.4,69.4 -203.4,70.4 -203.4,71.3 -203.4,72.3 -203.4,73.2 -203.3,74.2 -203.3,75.1', kind: 'wildHedge', reach: 0.12, count: 1, size: [1, 1.3] },
  { at: '-205.3,46.4 -204.9,47.8 -204.4,49.3 -204.0,50.7 -203.6,52.1 -203.3,53.6 -203.2,55.1 -203.0,56.6 -202.8,58.1 -202.6,59.6 -202.5,61.1 -202.5,62.6 -202.4,64.1 -202.4,65.6 -202.4,67.1 -202.3,68.6 -202.3,70.1 -202.3,71.6 -202.3,73.1 -202.2,74.6 -202.2,76.1', kind: 'thicket', reach: 0.3, count: 1, size: [1.1, 1.5] },
  { at: '110.4,-337.2 110.8,-335.6 111.1,-334 111.4,-332.5', kind: 'ball', reach: 0.1, count: 1, size: [0.55, 0.7] },
  { at: '110.2,-338.2 111.6,-331.7', kind: 'barberry', reach: 0.1, count: 1, size: [0.45, 0.55] },
  { at: '110.2,-336.4 111.3,-334.8 110.9,-333.2 111.8,-332', kind: 'rose', reach: 0.3, count: 2, size: [0.4, 0.55] },
  { at: '180.8,-318.4 180.8,-317.4 180.8,-316.5 180.8,-315.5 180.8,-314.6 180.8,-313.6 180.8,-312.7 180.8,-311.8 180.8,-310.8 180.8,-309.8 180.8,-308.9 180.8,-307.9 180.8,-307.0 180.8,-306.0 180.8,-305.1 180.8,-304.1 180.8,-303.2 180.8,-302.2 180.8,-301.3 180.8,-300.3 180.8,-299.4', kind: 'ivyScreen', reach: 0.08, count: 1, size: [0.85, 1.05] },
  // The two beds beside AB’s red screen, away from the coping (south-middle/107).
  { at: '-182.59,123.50 -182.48,124.45 -182.37,125.44 -182.28,126.29 -181.54,132.95 -181.44,133.89 -181.34,134.83 -180.70,132.81 -180.51,134.73', kind: 'ball', reach: 0.12, count: 1, size: [0.77, 0.95] },
  // Behind the two-legged bin on the grass triangle (north/120).
  { at: '106.8,-309.6 106.9,-310.45 107.15,-311.33', kind: 'ball', reach: 0.05, count: 1, size: [0.87, 1.05] },
]; // prettier-ignore

/** Single trees, `x,z` each: the birches on the lawn before B, four crimson maples behind the pool, purple plums along the planted walk, planes before A, maples and limes on the library's lawn. */
export const SINGLES = {
  youngBirch: ['-55.1,28.4 -55.6,33.9 -54.6,38.4 -57.9,43.2', 1.02],
  crimson: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8', 0.95],
  redPlum: ['-39.8,72 -41,88 -24,71 -23.6,89', 0.95],
  plane: ['-10.6,79 -12.4,89 -11,93 -12.4,104 -12.6,109 64.3,-671.2', 0.8], // the last on the island before the long house of the staff
  // young ones between the walk of 8. Cadde and the long shed (south-middle/105)
  maple: ['131.8,186.6 129.9,195 129.6,198.4', 0.56],
  blueSpruce: ['-61,20 -60,29', 0.95],
  cypress: ['563.6,-1339.4 641.5,-1377.6 684.3,-1398.1', 0.55],
};

/** Before EE's east door: a spruce on either hand of the broad stair, and three slight young trees by the wall to its right. */
export const BY_EE = {
  spruce: ['181.6,-324.6 182,-337.4', 0.6],
  youngBirch: ['178.3,-342 178.1,-344.7 178.4,-347.2', 0.5],
};

/** Measured separately from the rows along the roads. Each group shares a size relative to its mature tree. */
export const RESEARCH_TREES = [
  // Three broad dark conifers and a small tree before the blind east wall of V.
  ['spruce', 0.62, '102.9,243.3 102.9,239.4 102.8,235.4'],
  ['ash', 0.4, '102.8,231.9'],
  // the dark plum between MA's green wall and the bank (south-middle/49)
  ['redPlum', 0.5, '97.2,205.2'],
  // The west verge and the planted pocket below the pylon; south of them stands the row of `DRY_GROUND`.
  ['blackPine', 0.67, '-193.8,139.1'],
  ['ash', 0.62, '-193.5,125 -193.4,120.2 -193.5,115.2'], // before the red wall of AB (south-middle/107, nanotam-unam/06)
  ['cypress', 0.36, '-180.65,133.75 -181.63,124.91'],
  ['ash', 0.56, '-193,145.7 -192.1,152.6 -191.2,159.1 -190.35,165.8 -189.6,171.6'],
  // two golden ones: on the lawn before the steps, and beside the wall with the name, whose letters it leaves free
  ['goldenCypress', 0.52, '-182.7,180.8 -178.2,196'],
  ['crimson', 0.23, '-177.6,183.3 -176.9,190.6'],
  ['maple', 0.65, '-181.1,197.6 -172,201.9'],
  // Young conifers on the slope, with the taller cedars below the bend.
  ['cedar', 0.63, '-153.2,171.8 -143.8,176.3 -138.4,192.7 -161.2,138.9'],
  ['blackPine', 0.56, '-156.3,149.2 -149.6,166.3 -135.5,176.3 -146.4,198.1 -121.7,171.5'],
  ['blueSpruce', 0.46, '-147.5,180.1 -128.1,183.7 -160.6,145.1 -135.7,160.2'],
  ['ash', 0.49, '-155.2,155 -154.7,178 -151.7,191.5 -141.2,182.5 -132.8,188.2 -118,191.8 -147.1,133.5 -142,124.9'],
  [
    'standingJuniper',
    0.25,
    '-157.6,162.7 -157.1,168.5 -156.8,175 -154.8,185.1 -150.6,182.6 -143.6,188 -137.1,186.2 -131,190.2 -123.8,192.9',
  ],
  ['juniper', 0.78, '-139.1,171.3 -134.9,181.7 -127.5,188.2 -155.7,145.9 -145.5,125.7 -137.1,158.9'],
];

/** By the Odeon: spruces like a dark wall over its forecourt's far edge, birches at its corner, and a purple plum at each end of its front. */
export const BY_ODEON = {
  blueSpruce: ['332.5,-741 334,-735 332,-729.5 334.6,-724 333,-700 331.8,-694 334.2,-688.5 332.4,-683 333.6,-676 332,-670', 1.05],
  cedar: ['336.5,-738 337,-727 336.8,-705 337.4,-691 336.2,-679.5', 1.05],
  birch: ['331,-764.5 332.6,-768.5 330.4,-772 334,-761', 1],
  redPlum: ['281.4,-762.4 282.1,-665.6', 1.05],
  // over the wall of its northern bank (16), whose earth lies up to three metres over the ground they stand on
  spruce: ['269.7,-762.6 276.6,-766.6 266.4,-766.4', 0.62],
  maple: ['272.4,-765.2', 0.9],
  cypress: ['275,-764.6 278,-767.4', 0.85],
};

/** Before the pierced piers of the Faculty of Law: dark spruces as tall as its first floor, one at each bay and pier. */
export const BY_LAW = {
  spruce: ['-88.5,12.9 -94,13.1 -99.4,12.2 -105,12.4 -110.4,11.6 -115.9,11.8 -121.3,11', 0.7],
};

/**
 * Lines of the campus that are planted by themselves, `low` and `trees` on their right as they run: junipers against the cheek of the long stair and over its coping; before the southern faculties
 * the brush along 8. Cadde, higher than a man, with plums and young locusts in it, and the barberry by the kerb of their car park; then the courts and the lane of A, H and T.
 */
export const STRIPS = [
  // behind the low wall on the lane, higher than a man (south-middle/60)
  {
    line: '79,105.2 90.5,105.6',
    low: [{ kinds: ['laneLilac'], every: 1.35, back: 0.3, deep: 0.45, apart: 0.45, loose: 0.2, needs: 0.9, size: [0.95, 1.35] }],
  },
  {
    line: '-22.5,243 -21.5,214',
    low: [{ kinds: ['spreadingJuniper'], every: 1.35, back: 0.2, deep: 1.7, apart: 1.6, loose: 0.3, needs: 0.9, size: [1.05, 1.5] }],
  },
  {
    line: '94.5,340 99.5,328 101,312 101.5,298',
    trees: [{ kinds: ['redPlum', 'maple', 'redPlum', 'locust', 'redPlum', 'silverPoplar'], every: 4.2, back: 2, deep: 3, loose: 0.4, needs: 2.6, size: [0.75, 1.1] }],
    low: [{ kinds: ['silverBrush', 'lilac', 'silverBrush', 'thicket', 'silverBrush'], every: 1.7, run: 5, back: 0.4, deep: 4.5, apart: 1.5, loose: 0.4, needs: 1.2, size: [1.1, 1.75] }],
  },
  {
    line: '90,345 82,341.8 52,341.8',
    trees: [{ kinds: ['locust', 'blackPine', 'redPlum', 'maple', 'birch'], every: 6.5, back: 5.5, deep: 4, loose: 0.3, chance: 0.8, needs: 3, size: [0.6, 0.95] }],
    low: [{ kinds: ['barberry'], every: 1.25, back: 1, deep: 1.1, apart: 1, loose: 0.45, chance: 0.8, needs: 0.7, size: [0.85, 1.3] }],
  },
  {
    line: '45,341 45,357',
    trees: [{ kinds: ['youngBirch', 'locust', 'redPlum', 'youngBirch'], every: 3.8, back: 1, deep: 7, apart: 3.4, loose: 0.4, seek: 4, chance: 0.8, needs: 2.5, size: [0.8, 1.05] }],
    low: [{ kinds: ['ball', 'lilac', 'underwood', 'barberry'], every: 1.6, run: 5, back: 8, deep: 5, loose: 0.4, seek: 4, chance: 0.7, needs: 0.9, size: [0.9, 1.4] }],
  },
  // round the two courts of A and H: planes, limes and maples along their walks, a clipped hedge beside the way in and the way to the crossing
  {
    line: '56.5,143 76.8,143 76.8,159 56.5,159 56.5,143',
    trees: [{ kinds: ['lime', 'plane', 'maple', 'lime'], every: 6.6, back: 3.4, side: 1, chance: 0.9, needs: 4, size: [0.6, 0.9] }],
  },
  {
    line: '50.5,162 77,162 77,180 50.5,180 50.5,162',
    trees: [{ kinds: ['plane', 'maple', 'plane', 'lime'], every: 6.6, back: 2.2, side: 1, chance: 0.9, needs: 4, size: [0.65, 0.95] }],
  },
  {
    line: '80,136.2 113,137.8',
    trees: [{ kinds: ['maple', 'lime', 'maple', 'ash'], every: 7, back: 4.2, chance: 0.85, needs: 4, size: [0.6, 0.85] }],
    low: [{ kinds: ['privet'], every: 2.05, back: 2.5, loose: 0.01, needs: 0.9, isHedge: true, size: [0.92, 1.06] }],
  },
  {
    line: '92,160.6 113,161',
    trees: [{ kinds: ['maple', 'birch', 'locust', 'maple'], every: 6, back: 4.4, chance: 0.9, needs: 3.5, size: [0.55, 0.85] }],
    low: [{ kinds: ['privet'], every: 2.05, back: 2.5, loose: 0.01, needs: 0.9, isHedge: true, size: [0.92, 1.06] }],
  },
  // the clipped hedge behind the green railing along FF (south-middle/117)
  {
    line: '-31,410.35 -36,412.1 -40,413.45 -44,414.1 -49.5,415',
    low: [{ kinds: ['springPrivet'], every: 1.15, back: 1.55, loose: 0.03, needs: 0.8, isHedge: true, size: [1.05, 1.2] }],
  },
  // to both hands of MA's steps, between the pavement and the wall: rounded hedges with green maples and ashes over them (south-middle 49)
  ...['111.3,182 109.7,193.4', '110,202 107.4,214'].map(line => ({
    line,
    trees: [{ kinds: ['ash', 'maple', 'lime'], every: 5.2, back: 2.2, side: 1, loose: 0.2, needs: 2, size: [0.7, 0.9] }],
    low: [{ kinds: ['privet'], every: 1.3, back: 0.7, side: 1, loose: 0.1, needs: 0.7, isHedge: true, size: [1, 1.25] }],
  })),
  // what grew over the walls of the lane between H and T
  {
    line: '50,101.6 82,103.4 104,107.4',
    low: [{ kinds: ['lilac', 'thicket', 'ivyBank', 'lilac', 'underwood'], every: 1.7, run: 6, back: 0, deep: 2.4, apart: 1.6, seek: 4, side: 1, loose: 0.35, needs: 1, chance: 0.92, size: [1, 1.5] }],
  },
  {
    line: '46,97 82,99 100,103',
    trees: [{ kinds: ['ash', 'maple', 'ash', 'lime'], every: 6.4, back: 2.4, seek: 4, side: -1, loose: 0.3, needs: 3.5, size: [0.7, 1] }],
    low: [{ kinds: ['thicket', 'lilac', 'spreadingJuniper', 'ivyBank'], every: 1.7, run: 7, back: 0, deep: 1.6, apart: 1.6, seek: 4, side: -1, loose: 0.35, needs: 1, chance: 0.75, size: [0.9, 1.35] }],
  },
]; // prettier-ignore

const MARIGOLDS = [0xf0bd17, 0xf4cc2c, 0xeeb410, 0xd9701a],
  BEDDING = [0xb3202a, 0xe8e4dc, 0x7a3f96, 0xc2303a];
/** Dark red leaves clipped low, before the travertine screen of the science faculty and north of the way into the bowl. */
export const RED_LEAVES = [0x7a2436, 0x8c2f42, 0x6a1f30];
/** The flowers in the wall round the bowl of the science fountain, the same every summer, by the `ends` of each bed as `BOWL` tells its own: marigolds, red, white and violet ones between, and dark red leaves north of the way in. */
export const BOWL_FLOWERS = [
  { ends: [0.15, 0.46], blossoms: MARIGOLDS },
  { ends: [0.465, 0.84], blossoms: BEDDING },
  { ends: [0.845, 1.01], blossoms: MARIGOLDS },
  { ends: [1.09, 1.165], blossoms: RED_LEAVES },
];

/** Along the walks: a tree on one side or the other, and now and then a shrub. */
export const TREES_BY_WALKS = [
  {
    kinds: ['ash', 'plane', 'redPlum', 'maple', 'birch', 'lime'],
    every: 8.5,
    run: 34,
    back: 2.3,
    chance: 0.6,
    size: [0.5, 0.85],
    needs: 4,
  },
];
/** Shrubs a visitor passes at arm's length, sparse enough that the lawns stay in sight. */
export const LOW_BY_WALKS = [
  {
    kinds: ['ball', 'lowJuniper', 'lilac', 'barberry'],
    every: 3.2,
    run: 13,
    back: 1.5,
    loose: 0.5,
    chance: 0.28,
    needs: 1,
    size: [0.7, 1.1],
  },
];

const VERGE = { apart: 4.8, loose: 0.38, clear: 1.9, size: [0.85, 1.1] },
  SCRUB = { apart: 2.15, loose: 0.38, clear: 0.95, size: [0.76, 1.25], kinds: ['creepingJuniper'] },
  HILL_WOOD = { apart: 6.4, loose: 2.1, clear: 3.2, size: [0.87, 1.31], kinds: ['blackPine', 'blackPine', 'blackPine', 'cedar', 'ash'] },
  FOOT = -194, // where the hill above the library begins
  TOP = -1140;

/**
 * The rows on the two banks of the long hill: the walk they stand by, from which `z` to which, and the rest as `treeRows` takes them.
 * Across from the tallest poplars, the dry bank shows through between the willows and the higher pine wood.
 */
export const HILL_ROWS = [
  ['west', TOP, FOOT, { ...VERGE, aside: 6.85, loose: 0.65, kinds: ['whitePoplar'], kept: 0.84 }],
  ['east', -730, FOOT, { ...VERGE, aside: 10.4, kinds: ['maple', 'ash', 'maple'], apart: 6 }],
  ['east', TOP, -730, { ...VERGE, aside: 10.9, kinds: ['willow', 'ash', 'willow', 'maple'], apart: 5.45, kept: 0.82 }],
  ['west', TOP, FOOT, { ...VERGE, aside: 10.5, kinds: ['maple', 'ash', 'whitePoplar'], apart: 5.6, loose: 0.82, size: [0.46, 0.79] }],
  ['west', TOP, -444, { ...HILL_WOOD, aside: 16.3, kept: 0.8 }],
  ['west', -800, -466, { ...HILL_WOOD, aside: 20.4 }],
  ['west', -800, -466, { ...HILL_WOOD, aside: 27.2 }],
  ['west', -800, -466, { ...HILL_WOOD, aside: 33.6 }],
  ['east', -770, -444, { ...HILL_WOOD, aside: 14 }],
  ['east', -770, -444, { ...HILL_WOOD, aside: 20.4, kept: 0.78 }],
  ['east', TOP, -444, { ...HILL_WOOD, aside: 27.2 }],
  ['east', TOP, -444, { ...HILL_WOOD, aside: 33.6 }],
  ['west', TOP, FOOT, { ...SCRUB, aside: 7.8, kept: 0.8 }],
  ['east', TOP, -730, { ...SCRUB, aside: 7.95 }],
];

/** Along the road from the main gate to the lights, `x` from where to where: pines on both sides, dense in front of the car parks to the south, an open grove with maples at its edge to the north. */
export const GATE_ROWS = [
  [
    'out',
    512,
    742,
    { ...HILL_WOOD, aside: 7.8, apart: 5, loose: 0.8, kinds: ['blackPine', 'blackPine', 'blackPine', 'locust'], size: [0.76, 1.02] },
  ],
  ['out', 512, 742, { ...HILL_WOOD, aside: 12.6, apart: 5, kinds: ['blackPine', 'blackPine', 'spruce', 'blackPine', 'locust'] }],
  ['out', 512, 742, { ...HILL_WOOD, aside: 18, kinds: ['blackPine', 'blackPine', 'blueSpruce'] }],
  ['out', 512, 742, { ...HILL_WOOD, aside: 24.5, kinds: ['blackPine', 'blackPine', 'ash'], kept: 0.8 }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 8.6, apart: 9, kinds: ['maple', 'ash', 'blackPine', 'ash'], size: [0.8, 1.15] }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 14.5, apart: 6.6, kinds: ['blackPine', 'spruce', 'blackPine'] }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 21, apart: 6.6, kinds: ['blackPine', 'blackPine', 'cedar'] }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 28, apart: 7, kinds: ['blackPine', 'blackPine', 'ash'], kept: 0.85 }],
];

/** The planted strip between the two carriageways there: from where to where, metres east, and its thin grass. */
export const MEDIAN_BED = { from: 508, to: 733, colour: 0x7f8550 };

/** What grows on it: groups of one kind, with grass between them. */
export const MEDIAN_LOW = [
  {
    kinds: ['lowJuniper', 'santolina', 'lowJuniper', 'santolina', 'ball', 'santolina', 'barberry'],
    every: 1.25,
    run: 9,
    mixed: 0.12,
    back: 0.35,
    loose: 0.4,
    chance: 0.62,
    needs: 0.8,
    size: [0.75, 1.15],
  },
  { kinds: ['bunchGrass'], every: 1.1, back: 0.6, loose: 0.8, chance: 0.3, needs: 0.3, size: [0.6, 1] },
];

/** Bushes among the park trees, and how far in metres to keep other plants from them. */
export const BUSHES = { juniper: 1.6, privet: 0.9 };
/** Verges kept mown, a line round each, on which nothing grows but what is named for them (`RESEARCH_TREES`, `GROUPS`): the lawn between the road and NANOTAM, and before AB (south-middle/107). */
export const MOWN = [WEDGE.line, '-200,128 -178.5,128 -176,215 -172,240 -186.5,240', '-201,112 -179,112 -178.5,128 -200,128'];

/** At the head of the long bed on the promenade (south-middle/10). The three stems share a single patch of soil. */
export const DRUM = {
  x: -21.2,
  z: 283,
  r: 2.05,
  stems: [
    { name: 'youngBirch', x: -21.9, z: 282.3, size: 0.68 },
    { name: 'youngPoplar', x: -21.5, z: 283.9, size: 0.58 },
    { name: 'youngBirch', x: -20.25, z: 283.1, size: 0.73 },
  ],
};

/** Blue spruces behind the shelter and up the western edge of the Mayfest lawn (south-middle/106, north/51). */
export const MAYFEST_ROW =
  '185.4,139.6 186.1,132.9 185.6,125.5 186.3,119.4 186.2,113.1 185.3,105.8 185.6,99.2 186,92.7 186.4,86.8 185.9,80.7';

// The broad crowns opposite the field start again beyond the crossing and stop before the drive.
// Trunks estimated from the crowns and pavement edge (north/51, south-middle/119).
export const MESCIT_ROW =
  '221,158.7 226.8,157.6 232.4,156.9 237.5,156 243.3,155 249,153.8 253.8,152.6 258.6,151 264.1,149.2 269,147.9 274.5,146.2 279.1,144 284.7,141 289.2,138.2 293.8,135.3 297.8,132.2';

/** Mown all the way out to the kerb beside the Mescit stop. */
export const MAYFEST_LAWN = '190,77 227,78 259,73 313,65 318,92 300,113 278,130 250,142 221,146 188,146';

// The trees above the return lane stop short of the dusty point between the two rows (around/44, 94).
const RIDGE_TIP = '222.9,-158.1 230.6,-158.6 233.8,-153 227.1,-148.2';

// Mown verges keep the junipers behind the coping and the ends of the rails in view (south-middle 02, 09, 113).
const CLIMB = '-29.9,164 -33.5,262 -21.4,262 -19,164',
  LIBRARY_STEPS = '-33.3,-46 -34.1,-20 -18.3,-20 -17.8,-46';

/** Open grass without beds or trees. */
export const OPEN_GRASS = [MAYFEST_LAWN, RIDGE_TIP, CLIMB, LIBRARY_STEPS];

/** Keep trees off the lawn before G and out of the view of 78. */
export const TREELESS = [
  '33.5,66 47,66 47,80 33.5,80',
  ...OPEN_GRASS,
  // Between the plums at 78 the low junipers leave its numbered canopy in view from the steps.
  '-249,442 -227,439.8 -227,448.4 -249,451.4',
  // From the street one looks in between V and MA.
  '98,203 108.5,203 107.5,229 101,229',
];

/** Only the surveyed trees of BY_EE and those of the forecourt's island (`data/ee-forecourt.js`) stand between the east front and the car park. */
export const EAST_BANK = '174,-352 206,-352 206,-320 196,-320 196,-312 174,-312';
