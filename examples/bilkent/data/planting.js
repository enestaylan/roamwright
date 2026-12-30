/**
 * What grows on the campus and where, read off the photographs and Street View: the kinds of tree, what each class of road (`road-looks.js`) and each part of the campus is planted with, what
 * stands at the walls of its houses, and the single trees. Rows as `plantWays` takes them. @module
 */

/**
 * The kinds: `park` by the name of one of the engine's trees of a park (`PARK_TREES`), all of whose forms stand here; `tree` by the name of any other it grows, and how many of its `forms`.
 */
export const KINDS = {
  blackPine: { park: 'blackPine' },
  cedar: { park: 'cedar' },
  greenCedar: { park: 'greenCedar' },
  spruce: { tree: 'spruce', forms: 1 },
  blueSpruce: { park: 'blueSpruce' },
  juniper: { park: 'juniper' }, // a bush that lies over the rim of its bed
  standingJuniper: { tree: 'juniper', forms: 1 },
  privet: { park: 'privet' },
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
  willow: { tree: 'willow', forms: 1 },
  locust: { tree: 'locust', forms: 2 },
  plum: { tree: 'plum', forms: 1 },
  // broad and golden, as the two before UNICEF's house
  goldenCypress: {
    tree: 'cypress',
    forms: 1,
    whorls: { foot: 0.28, reach: 3.65, pitch: [0.38, 1.02], profile: [0.84, 1, 0.92, 0.74, 0.55, 0.36, 0.1] },
    greens: [0x6e763a, 0x898c4d, 0x555e30, 0x757e41, 0x626b34],
  },
  redPlum: { park: 'plum' },
};
/** Those that are bushes, and how far from the stem of one nothing else grows, metres. */
export const BUSHES = { creepingJuniper: 1, juniper: 1.6, privet: 0.9 };

/** What is no tree, by a name of its own: the engine's plant, how large, and its colours, linear, one of which each takes. */
export const LOW = {
  // what grows by itself between the trees of the staff's quarter; linear colours
  underwood: { plant: 'bush', size: 1, tones: [[0.075, 0.115, 0.04], [0.1, 0.13, 0.05], [0.065, 0.095, 0.055], [0.13, 0.13, 0.06]] }, // prettier-ignore
  privet: { plant: 'clipped', size: 0.95, tones: [[0.075, 0.13, 0.04], [0.085, 0.14, 0.045], [0.07, 0.12, 0.042]] }, // prettier-ignore
  tallHedge: { plant: 'clipped', size: 1.35, tones: [[0.1, 0.155, 0.045], [0.115, 0.17, 0.05], [0.09, 0.14, 0.045]] }, // prettier-ignore
  barberry: { plant: 'bush', size: 1.15, tones: [[0.19, 0.045, 0.05], [0.16, 0.05, 0.045]] }, // prettier-ignore
  lowJuniper: { plant: 'bush', size: 1.35, tones: [[0.07, 0.115, 0.07], [0.08, 0.125, 0.085], [0.06, 0.1, 0.058]] }, // prettier-ignore
  ball: { plant: 'bush', size: 1.2, tones: [[0.09, 0.15, 0.045], [0.11, 0.17, 0.055], [0.08, 0.125, 0.05]] }, // prettier-ignore
  lilac: { plant: 'thicket', size: 1.45 },
  thicket: { plant: 'thicket', size: 1.2 },
  wildHedge: { plant: 'hedge', size: 1.05 },
  ivyBank: { plant: 'ivyBank', size: 1.05, room: 0.35 },
  ivy: { plant: 'ivyMat', size: 1.05, room: 0.5 },
  bramble: { plant: 'bramble', size: 0.9 },
  oleaster: { plant: 'saltbush', size: 1.5 },
  santolina: { plant: 'saltbush', size: 0.8 },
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

/** What stands in a bed: the kinds that mix there, metres between them, and how tall, times a common tree. */
export const STANDS = [
  {
    beds: ['-58,-21', '-10,-50', '21,-41'],
    kinds: ['blueSpruce', 'cedar', 'blackPine', 'blueSpruce', 'birch'],
    apart: 5.6,
    size: [0.7, 1.05],
  },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'lime', 'plane', 'ash'], apart: 7.8, size: [0.75, 1.05] },
  // the junipers that lie over the rims of the beds, and the bushes before T
  { beds: ['-58,-21', '-10,-50', '21,-41'], kinds: ['juniper'], apart: 2.3, size: [0.8, 1.2] },
  { beds: ['11,154'], kinds: ['privet', 'privet', 'juniper'], apart: 3.6, size: [0.8, 1.15] },
];

const ROW = { every: 4.7, back: 0.3, loose: 0.1, needs: 3.4 }, // of tall trees hard by the walk, whose heads meet over it
  IN_PITS = { kinds: ['rowMaple', 'rowAsh', 'plane'], every: 5, back: 1.7, side: 1, loose: 0.03, size: [0.85, 1.05], needs: 3.4 }, // where the paving goes on behind them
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
      { ...ROW, kinds: ['rowMaple', 'rowAsh', 'rowMaple', 'plane'], back: 0.8, seek: 7, side: -1, size: [0.85, 1.05] },
      { ...BEHIND, kinds: ['ash', 'maple', 'cedar', 'lime'], back: 6.2, seek: 7, side: -1, size: [0.85, 1.15] },
      { ...ROW, kinds: ['rowAsh', 'rowMaple', 'cedar'], seek: 8, side: 1, size: [0.8, 1] },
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
      { ...ROW, kinds: ['rowMaple', 'rowMaple', 'rowAsh'], back: 0.7, seek: 7, side: -1, size: [0.85, 1.05] },
      { ...ROW, kinds: ['rowAsh', 'plane', 'rowMaple', 'silverPoplar'], seek: 13, side: 1, size: [0.9, 1.08] },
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

/** Single trees in the paving, each in its square of earth: the cedar on the left where the main walk opens to the fountain. */
export const SINGLES_IN_PITS = { cedar: ['-31,156.4', 0.95] };

/** Single trees, `x,z` each: the junipers beside the long stair of the main walk, four crimson maples behind the pool, purple plums along the planted walk, planes before A, maples and limes on the library's lawn. */
export const SINGLES = {
  juniper: ['-19.2,225 -18.9,229.5 -19,234 -37.6,224.5 -37.8,229 -38,238', 1.15],
  crimson: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8', 0.95],
  redPlum: ['-40.8,72 -41,88 -24,71 -23.6,89', 0.95],
  silverPoplar: ['88,-96 96,-98 101,-108 80,-90', 0.8],
  plane: ['-10.6,79 -10.8,86 -11,93 -12.4,104 -12.6,109', 0.8],
  maple: ['24,-88 60,-84 82,-81', 0.95],
  lime: ['31,-91.5 70,-79 92,-84', 0.85],
  blueSpruce: ['-61,20 -60,29 52,-150 7,-107', 0.95],
  cypress: ['563.6,-1339.4 641.5,-1377.6 684.3,-1398.1', 0.55],
};

/** By the Odeon: spruces like a dark wall over its forecourt's far edge, birches at its corner, and a purple plum at each end of its front. */
export const BY_ODEON = {
  blueSpruce: ['332.5,-741 334,-735 332,-729.5 334.6,-724 333,-700 331.8,-694 334.2,-688.5 332.4,-683 333.6,-676 332,-670', 1.05],
  cedar: ['336.5,-738 337,-727 336.8,-705 337.4,-691 336.2,-679.5', 1.05],
  birch: ['331,-764.5 332.6,-768.5 330.4,-772 334,-761', 1],
  redPlum: ['281.4,-762.4 281.2,-662.9', 1.05],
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
  ['out', 512, 742, { ...HILL_WOOD, aside: 7.8, apart: 5, loose: 0.8, kinds: ['blackPine', 'blackPine', 'blackPine', 'maple', 'cedar'] }],
  ['out', 512, 742, { ...HILL_WOOD, aside: 12.6, apart: 5, kinds: ['blackPine', 'blackPine', 'blackPine', 'blackPine', 'cedar'] }],
  ['out', 512, 742, { ...HILL_WOOD, aside: 18, kinds: ['blackPine'] }],
  ['out', 512, 742, { ...HILL_WOOD, aside: 24.5, kinds: ['blackPine', 'blackPine', 'ash'], kept: 0.8 }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 8.6, apart: 9, kinds: ['maple', 'ash', 'blackPine', 'ash'], size: [0.8, 1.15] }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 14.5, apart: 6.6, kinds: ['blackPine', 'blackPine', 'cedar'] }],
  ['back', 500, 722, { ...HILL_WOOD, aside: 21, apart: 6.6, kinds: ['blackPine'] }],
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
