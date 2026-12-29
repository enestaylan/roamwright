/**
 * What grows on the campus and where, read off the photographs and Street View: the kinds of tree, what each class of road (`road-looks.js`) and each part of the campus is planted with, what
 * stands at the walls of its houses, and the single trees. Rows as `plantWays` takes them. @module
 */

/** The kinds, by the engine's name for the tree, how many of its forms stand here, and the colours of its leaves where they are its own. */
export const KINDS = {
  blackPine: { forms: 3 },
  cedar: { forms: 2 },
  spruce: { forms: 1 },
  blueSpruce: { forms: 2 },
  juniper: { forms: 1 },
  ash: { forms: 3 },
  maple: { forms: 2 },
  copper: { tree: 'maple', forms: 2, greens: [0x7d3034, 0x853536, 0x752c31, 0x883a37, 0x702a30] },
  lime: { forms: 2 },
  plane: { forms: 2 },
  chestnut: { forms: 1 },
  poplar: { forms: 3 },
  silverPoplar: { forms: 2 },
  birch: { forms: 1 },
  willow: { forms: 1 },
  locust: { forms: 2 },
  plum: { forms: 1 },
  redPlum: { tree: 'plum', forms: 1, greens: [0x6a3038, 0x74363a, 0x5d2a34, 0x7d4040, 0x633a36] },
};

/** What is no tree, by a name of its own: the engine's plant, how large, and its colours, linear, one of which each takes. */
export const LOW = {
  privet: { plant: 'clipped', size: 0.95, tones: [[0.075, 0.13, 0.04], [0.085, 0.14, 0.045], [0.07, 0.12, 0.042]] }, // prettier-ignore
  barberry: { plant: 'bush', size: 1.15, tones: [[0.19, 0.045, 0.05], [0.16, 0.05, 0.045]] }, // prettier-ignore
  lowJuniper: { plant: 'bush', size: 1.35, tones: [[0.07, 0.115, 0.07], [0.08, 0.125, 0.085], [0.06, 0.1, 0.058]] }, // prettier-ignore
  ball: { plant: 'bush', size: 1.2, tones: [[0.09, 0.15, 0.045], [0.11, 0.17, 0.055], [0.08, 0.125, 0.05]] }, // prettier-ignore
  lilac: { plant: 'thicket', size: 1.45 },
  thicket: { plant: 'thicket', size: 1.2 },
  wildHedge: { plant: 'hedge', size: 1.05 },
  bramble: { plant: 'bramble', size: 0.9 },
  oleaster: { plant: 'saltbush', size: 1.5 },
  broom: { plant: 'broom', size: 1.05 },
  bunchGrass: { plant: 'bunchGrass', size: 0.62 },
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

/** Where nobody mows beside them: metres from the road's edge to where the long grass begins (`back`) and how far it goes, right (1) or left (-1), and how `tall` of what it could be. */
export const VERGES = {
  west: [{ side: 1, back: 2.2, deep: 26, tall: 0.95 }],
  southWest: [{ side: 1, back: 2.2, deep: 11, tall: 0.75 }],
  eighth: [{ side: 1, back: 2.5, deep: 12, tall: 0.6 }],
  ridge: [{ side: -1, back: 2, deep: 3, tall: 0.45 }],
  grove: [{ side: -1, back: 1.9, deep: 4, tall: 0.5 }],
  homes: [
    { side: 1, back: 1.9, deep: 3.5, tall: 0.55 },
    { side: -1, back: 1.9, deep: 3.5, tall: 0.55 },
  ],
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
  trees: [{ kinds: ['plum', 'redPlum', 'birch', 'blueSpruce', 'ash', 'juniper'], every: 11, back: 5.4, side: 1, loose: 0.8, chance: 0.7, size: [0.45, 0.75], needs: 4 }], // prettier-ignore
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
    ['maple', 'copper', 'plum'],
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

/** What stands in a bed: the kinds that mix there, metres between them, and how tall, times a common tree. */
export const STANDS = [
  {
    beds: ['-58,-21', '-10,-50', '21,-41'],
    kinds: ['blueSpruce', 'cedar', 'blackPine', 'blueSpruce', 'spruce'],
    apart: 5.2,
    size: [0.8, 1.15],
  },
  { beds: ['-17,236', '-15,173', '-23,301'], kinds: ['maple', 'maple', 'blackPine', 'ash'], apart: 7, size: [0.5, 0.75] },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'ash', 'blueSpruce'], apart: 8.5, size: [0.5, 0.8] },
];

/** Single trees, `x,z` each: four copper maples behind the pool, more along the planted walk, a row of maples before A. */
export const SINGLES = {
  copper: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8 -40.8,72 -41,88 -24,71 -23.6,89', 0.62],
  maple: ['-10.6,79 -10.8,86 -11,93 -12.4,104 -12.6,109 24,-88 31,-91.5 60,-84 70,-79 82,-81 92,-84', 0.56],
  blueSpruce: ['-61,20 -60,29 52,-150 7,-107', 0.85],
};

/** The young trees of the car parks. */
export const LOT_KINDS = ['maple', 'ash', 'lime', 'maple', 'plane'];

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
