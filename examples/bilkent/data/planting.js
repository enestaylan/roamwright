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
  silverPoplar: { park: 'poplar' },
  birch: { park: 'birch' },
  willow: { tree: 'willow', forms: 1 },
  locust: { tree: 'locust', forms: 2 },
  plum: { tree: 'plum', forms: 1 },
  redPlum: { park: 'plum' },
};
/** Those that are bushes, and how far from the stem of one nothing else grows, metres. */
export const BUSHES = { juniper: 1.6, privet: 0.9 };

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
};

/** Measured separately from the rows along the roads. Each group shares a size relative to its mature tree. */
export const RESEARCH_TREES = [
  // The west verge and the planted pocket below the pylon.
  ['blackPine', 0.67, '-193.8,139.1'],
  ['ash', 0.56, '-193,145.7 -192.1,152.6 -191.2,159.1 -190.35,165.8 -189.6,171.6'],
  ['privet', 0.68, '-189.25,174.2 -182.5,176.5 -180.8,178.5 -181.2,181.9 -180.35,192.3 -178.3,194.8'],
  ['standingJuniper', 0.86, '-182.7,180.8 -183.6,195.2'],
  ['crimson', 0.23, '-177.6,183.3 -176.9,190.6'],
  ['maple', 0.65, '-181.1,197.6 -172,201.9'],
  ['plane', 0.53, '-180.9,220.4 -179.9,228.1 -178.3,234.7'],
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
