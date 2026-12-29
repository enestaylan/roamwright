/**
 * What stands in the rooms of the mosque (`mosque.js`), a list of things for each: metres in its plan's frame, z towards Mecca, so that one who prays has the west on
 * the right hand. No holy word is written anywhere: a star of lines stands where one would hang.
 *
 * @module
 */
const OAK = 0x9c6b3c,
  CARVED = 0x8a5a30,
  LIGHT_OAK = 0xb58a58,
  TRAVERTINE = 0xd9ccb2,
  CREAM = 0xe6dfcf,
  GILT = 0xb8923e,
  STEEL = 0xa9adb0,
  [SOUTH, NORTH, EAST, WEST] = [0, Math.PI, Math.PI / 2, -Math.PI / 2]; // the way a thing looks

const both = places => places.flatMap(([x, z, turn = 0]) => [[x, z, turn], [-x, z, -turn]]), // prettier-ignore
  row = (from, to, count) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / Math.max(1, count - 1)),
  at = (thing, places, told = {}) => ({ thing, ...told, places });

/** The middle of the hall, under its dome, and the eight piers that carry the ring of beams over it. */
const MIDDLE = 1.9,
  PIERS = Array.from({ length: 8 }, (_, i) => {
    const angle = ((i + 0.5) * Math.PI) / 4;
    return { out: [Math.sin(angle), Math.cos(angle)], yaw: angle + Math.PI };
  }),
  onPiers = far => PIERS.map(({ out: [x, z], yaw }) => [x * far, MIDDLE + z * far, yaw]);

/** What stands under the dome: the folded piers, the ring chandelier, the niche, the steps of the speaker and what those who pray use. */
export const HALL = [
  at('foldedPier', onPiers(11.15), { wide: 1.7, deep: 0.62, high: 8, folds: 5, fold: 0.15, course: 1.33, color: 0xa8763f }),
  at('ringChandelier', [[0, MIDDLE, Math.PI / 24]], { y: 19.2, wide: 10, rings: 3, apart: 0.95, narrows: 0.22, drop: 12.9, gather: 0.42, hangers: 8, color: 0x8f9294, light: 12, siteLight: 2.6 }), // prettier-ignore
  at('wallSconce', onPiers(10.72), { y: 2.7, color: GILT, light: 1.4 }),
  // the niche: a tall frame of stone, and in it one of wood that narrows upwards, its head of small cells
  at('wallNiche', [[0, 13.6, NORTH]], { wide: 2.3, high: 4.7, hollow: 0.2, margin: 0.45, arch: 'flat', of: 'stone', color: TRAVERTINE, inner: 0xcbbd9f, band: 0xc6b48c }), // prettier-ignore
  at('wallNiche', [[0, 13.6, NORTH]], { wide: 1.15, high: 3.2, hollow: 0.42, margin: 0.42, tiers: 6, taper: 0.14, of: 'wood', color: CARVED, inner: OAK, band: GILT }), // prettier-ignore
  at('rug', [[0, 12.35, EAST]], { wide: 1.35, deep: 0.8, cloth: 0x6e2a2a, border: 0x3a2420, yarn: 0xcdb27c }),
  at('frettedScreen', both([[6.6, 13.42]]), { wide: 2.6, high: 0.95, each: 0.26, foot: 0.08, wood: CARVED }),
  at('starRoundel', both([[6.6, 13.6, NORTH]]), { y: 4.6, wide: 1.4, color: 0x23423c, figure: GILT }),
  at('speakingSteps', [[-2.62, 11.6, NORTH]], { steps: 12, canopy: 2.1, cap: 'dome', gate: 2.3, figure: GILT, wood: CARVED }),
  at('lectern', [[2.6, 12.2, NORTH]], { wide: 0.85, deep: 0.6, high: 1.25, wood: CARVED }),
  at('microphone', [[2.6, 12.25, 0]], { y: 1.2, high: 0.3 }),
  at('microphone', [[0.75, 12.7, NORTH]], { high: 1.1, reach: 0.35 }),
  at('elbowChair', [[2.6, 13.2, NORTH]], { wood: CARVED }),
  // under the slots of the side walls: low cases of books, rests for reading, beads
  at('bookcase', both([[13.4, 11.4, WEST], [13.4, 6.6, WEST], [13.4, -2.3, WEST]]), { wide: 1.7, deep: 0.3, high: 1.05, shelves: 2, wood: OAK, leathers: [0x3b2a20, 0x27443a, 0x5a2a26, 0x2c3a4e, 0x6b5130] }), // prettier-ignore
  at(
    'bookRest',
    both([
      [12.6, 10.3, WEST],
      [12.5, 9.4, WEST],
      [12.6, 5.4, -1.4],
      [12.6, -3.7, WEST],
    ]),
    { wood: LIGHT_OAK },
  ),
  at(
    'beadRow',
    both([
      [13.58, 9, WEST],
      [13.58, 0.2, WEST],
    ]),
    { y: 1.5, wood: OAK },
  ),
  at(
    'radiator',
    both([
      [13.6, 9, WEST],
      [13.6, 4.4, WEST],
      [13.6, 0.2, WEST],
    ]),
    { wide: 1.5, high: 0.5, color: CREAM },
  ),
  at('foldedCloth', both([[13.4, 6.4]]), { y: 1.06, wide: 0.42, deep: 0.26, high: 0.16, colors: [0x6e2a2a, 0x31503f, 0x8b7446] }),
  at(
    'starRoundel',
    both([
      [13.58, 11.2, WEST],
      [13.58, -7.6, WEST],
    ]),
    { y: 5.2, wide: 1.1, points: 12, skip: 5, color: 0x6b4526, figure: GILT },
  ),
  // for those who cannot kneel, a row of chairs before the back wall
  at(
    'chair',
    [-13, -12.3, -11.6, -10.9].map((x, i) => [x, -9.3, i % 2 ? 0.05 : -0.04]),
    { wood: LIGHT_OAK },
  ),
];

/** The rear of the hall under the gallery: seats, books, shoes, and screens that fold. */
export const BACK = [
  // seats along the rear wall, shelves between them
  at(
    'settle',
    both([
      [3.1, -18.55],
      [5.1, -18.55],
      [9.3, -18.55],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at('bookcase', both([[7.2, -18.75]]), { wide: 1.9, deep: 0.3, high: 2.1, wood: OAK }),
  at('shoeRack', both([[11.6, -18.93]]), { across: 9, down: 7, full: 0.35 }),
  at('pegRail', both([[11.6, -18.95]]), { y: 1.75, wide: 2.2, wood: OAK }),
  at(
    'bookRest',
    [
      [8.2, -17.4, 0.2],
      [9.1, -17.2, -0.1],
      [-8, -17.3, 0.1],
      [-9.6, -16.9, -0.3],
    ],
    { wood: LIGHT_OAK },
  ),
  at(
    'frettedScreen',
    [
      [11.6, -11.2],
      [6.8, -11.2],
    ],
    { wide: 3.2, high: 1.7, leaves: 4, fold: 0.3, wood: OAK },
  ),
  at('frettedScreen', [[-10.6, -14]], { wide: 3.4, high: 1.7, leaves: 4, fold: 0.3, wood: OAK }),
  at('wallClock', [[-7.23, -11.8, EAST]], { y: 2.3, wide: 0.42, of: 'wood', color: CARVED, hour: 10.15 }),
  at(
    'exitSign',
    [
      [0, -18.95, SOUTH],
      [13.58, -16, WEST],
    ],
    { y: 2.95 },
  ),
  at('starRoundel', [[-13.58, -16, EAST]], { y: 2, wide: 1, points: 12, skip: 5, color: 0x23423c, figure: GILT }),
  at(
    'radiator',
    [
      [13.6, -12.6, WEST],
      [-13.6, -16, EAST],
    ],
    { wide: 1.4, high: 0.5, color: CREAM },
  ),
  at('foldedCloth', both([[7, -18.75]]), { y: 2.11, wide: 0.44, deep: 0.28, colors: [0x6e2a2a, 0x31503f, 0x8b7446] }),
  at('doormat', [[13, -16, EAST]], { wide: 1.5, deep: 0.8 }),
  at('shoeRack', [[13.6, -14.1, WEST]], { across: 4, down: 4 }),
  at('beadRow', [[-7.23, -10.9, EAST]], { y: 1.5, wood: OAK }),
  at('extinguisher', [[13.6, -18.2, WEST]]),
];

const SLANT = Math.atan2(4.95, 4.5), // the walls of the entrance that come together towards the hall
  slanted = (share, off) => both([[6 + 4.5 * share - 0.74 * off, -24 - 4.95 * share - 0.673 * off, SLANT - Math.PI]]);

/** The room behind the main door, where shoes come off. */
export const ENTRY = [
  at(
    'shoeRack',
    both([
      [2.95, -19.02, NORTH],
      [4.75, -19.02, NORTH],
    ]),
    { across: 7, down: 8, full: 0.45 },
  ),
  at('shoeRack', slanted(0.55, 0.08), { across: 10, down: 5, full: 0.25 }),
  at('changingBench', slanted(0.4, 1.15), { wide: 2.4, pegs: 0 }),
  at('bench', both([[5.2, -28.05]]), { wide: 2, wood: OAK }),
  at('doormat', [[0, -27.6]], { wide: 2.8, deep: 1.5 }),
  at('doormat', [[0, -20]], { wide: 3, deep: 0.9, cloth: 0x4c4238 }),
  at('rug', [[0, -23.7, EAST]], { wide: 4.2, deep: 2.6, cloth: 0x6e2a2a, border: 0x2c2a33, yarn: 0xcdb27c, lozenges: 3 }),
  at('noticeBoard', [[-6, -23.05, EAST]], { y: 1.05, wide: 1.2, high: 0.9, texts: ['OPEN DAY', 'CHOIR', 'KEYS FOUND'] }),
  at('noticeBoard', [[6, -23.05, WEST]], { y: 1.05, wide: 1.2, high: 0.9, texts: ['FRIDAY', 'LECTURE', 'LIBRARY'] }),
  at('wallClock', [[0, -18.95, NORTH]], { y: 3.15, wide: 0.44, of: 'wood', color: CARVED }),
  at('hoseCabinet', [[6, -20.1, WEST]], { from: 0, y: 0.8 }),
  at('extinguisher', [[-5.95, -20.1, EAST]]),
  at(
    'pottedPlant',
    both([
      [3.2, -28],
      [5.3, -24.3],
    ]),
  ),
  at('wasteBin', both([[2.4, -28.2]]), { of: 'polished' }),
  at('exitSign', [[0, -28.48, SOUTH]], { y: 3.42 }),
  at(
    'hangingGlobe',
    both([
      [2.6, -22],
      [2.6, -25.4],
    ]),
    { y: 2.75, long: 0.8, wide: 0.34 },
  ),
  at('footTable', [[-3.4, -24.6, 0]], { wide: 0.8 }),
  at('papers', [[-3.4, -24.6, 0.4]], { y: 0.75 }),
  at('radiator', both([[5.6, -28.45]]), { wide: 1.2, high: 0.45, color: CREAM }),
];

/** The women's gallery over the rear of the hall, behind its lattice. */
export const GALLERY = [
  // the lattice before the hall, in leaves that fold: open a hand's breadth at each pier
  at('frettedScreen', [[-4.9, -10.75], [-1.65, -10.75], [1.65, -10.75], [4.9, -10.75], [8.15, -10.75], [11.4, -10.75]], { wide: 3.1, high: 2.05, leaves: 5, fold: 0.26, wood: CARVED }), // prettier-ignore
  at(
    'bookcase',
    both([
      [4.2, -18.75],
      [6.4, -18.75],
    ]),
    { wide: 1.9, deep: 0.3, high: 1.5, shelves: 3, wood: OAK },
  ),
  at('settle', both([[9.2, -18.55]]), { wide: 1.8, wood: OAK }),
  at(
    'chair',
    [10.9, 11.7, 12.5].map(x => [x, -18.3, 0]),
    { wood: LIGHT_OAK },
  ),
  at(
    'bookRest',
    [
      [3.2, -13.2, 0.1],
      [5.4, -13.5, -0.2],
      [-3, -13.1, 0],
      [9.8, -13.4, 0.15],
      [-5.6, -14.2, 0.2],
    ],
    { wood: LIGHT_OAK },
  ),
  at(
    'beadRow',
    [
      [13.58, -13, WEST],
      [-13.58, -15, EAST],
    ],
    { y: 1.5, wood: OAK },
  ),
  at(
    'radiator',
    [
      [13.6, -14.8, WEST],
      [-13.6, -17, EAST],
    ],
    { wide: 1.6, high: 0.5, color: CREAM },
  ),
  at(
    'starRoundel',
    [
      [13.58, -16.8, WEST],
      [-10.8, -13.82, NORTH],
    ],
    { y: 2.1, wide: 0.95, points: 12, skip: 5, color: 0x6b4526, figure: GILT },
  ),
  at(
    'foldedCloth',
    both([
      [4, -18.75],
      [6.7, -18.75],
    ]),
    { y: 1.51, wide: 0.44, deep: 0.28, colors: [0xcfc6b8, 0x7b8a86, 0xa98c9a] },
  ),
  at('wallClock', [[2.4, -18.95, SOUTH]], { y: 2.2, wide: 0.36, of: 'wood', color: CARVED }),
  at('exitSign', [[0, -18.95, SOUTH]], { y: 2.35 }),
  at(
    'hangingGlobe',
    [-9.5, -4.5, 0, 4.5, 9.5].map(x => [x, -15.6]),
    { y: 3.2, long: 0.5, wide: 0.28 },
  ),
];

/** The women's room before their gallery: shoes, scarves to borrow, a corner for children. */
export const WOMEN = [
  at(
    'shoeRack',
    both([
      [2.9, -19.02, NORTH],
      [4.7, -19.02, NORTH],
    ]),
    { across: 7, down: 7, full: 0.4 },
  ),
  at('pegRail', both([[3.8, -18.95, NORTH]]), { y: 1.75, wide: 3, wood: OAK }),
  at('openShelves', slanted(0.3, 0.2), { wide: 1.4, high: 1.6, wood: OAK }),
  // scarves and long skirts to borrow, folded
  ...[0.09, 0.5, 0.9, 1.3].map((y, i) => at('foldedCloth', slanted(0.24 + (i % 2) * 0.1, 0.2), { y, wide: 0.4, deep: 0.26, high: 0.16, colors: [0xcfc6b8, 0x7b8a86, 0xa98c9a, 0x5d6d83] })), // prettier-ignore
  at('wallMirror', slanted(0.72, 0), { y: 0.5, wide: 1.4, high: 1.5, panes: 1, frame: 0.04, color: CARVED }),
  at('settle', both([[5.4, -28]]), { wide: 1.8, wood: OAK }),
  at('rug', [[0, -26, EAST]], { wide: 3, deep: 2, cloth: 0x31503f, border: 0x2c2a33, yarn: 0xcdb27c, lozenges: 3 }),
  at('footTable', [[2.6, -26.3, 0]], { wide: 0.7, high: 0.45 }),
  at('book', [[2.6, -26.3, 0.5]], { y: 0.46 }),
  at('bookcase', [[0, -28.2]], { wide: 2.2, high: 1.1, shelves: 2, wood: OAK }),
  at('playBall', [[-3.1, -26.2]], { wide: 0.2 }),
  at('bench', [[-2.6, -25.4, 0.4]], { wide: 0.9, high: 0.3 }),
  at('pottedPlant', [
    [3.5, -28],
    [-3.5, -28],
  ]),
  at('noticeBoard', [[-6, -23.05, EAST]], { y: 1.05, wide: 1.1, high: 0.8 }),
  at('extinguisher', [[5.95, -20.1, WEST]]),
  at(
    'exitSign',
    [
      [-6, -21.4, EAST],
      [6, -21.4, WEST],
    ],
    { y: 2.35 },
  ),
];

/**
 * The washing wing.
 *
 * @param {(along: number, across: number) => number[]} wing puts a place of the wing's own frame into the plan's, metres
 * @returns {object[]} its things
 */
export const ablutions = wing => {
  const IN = Math.atan2(-0.72487, -0.68888), // from its outer wall towards the court
    OUT = IN + Math.PI,
    DOWN = IN - Math.PI / 2, // along it, away from the garden
    put = (along, across, yaw = IN) => [...wing(along, across), yaw],
    taps = { taps: 6, each: 0.8, high: 1.2, stools: true, of: 'stone', color: 0xcfc4ad },
    LOW = 0.46, // the faces of its walls
    HIGH = 7.44;
  return [
    at('tapRow', [put(3.75, LOW), put(9.35, LOW), put(6.5, 3.95, IN), put(6.5, 3.95, OUT)], taps),
    at('floorDrain', [put(3.5, 1.75), put(9.5, 1.75), put(4.8, 5.25), put(8.2, 5.25), put(4.8, 2.65), put(8.2, 2.65)], {
      long: 2.6,
      wide: 0.16,
    }),
    at(
      'soapBox',
      [2.15, 3.75, 5.35, 7.75, 9.35, 10.95].map(u => put(u, LOW + 0.05)),
      { y: 0.35 },
    ),
    at('towelBox', [
      put(0.85, LOW + 0.06),
      put(6.55, LOW + 0.06),
      put(12.4, LOW + 0.06),
      put(6.4, HIGH - 0.06, OUT),
      put(10.2, HIGH - 0.06, OUT),
    ]),
    at('wasteBin', [put(0.8, 0.8), put(12.5, 0.8), put(6.4, 7.2)], { wide: 0.32, high: 0.5 }),
    at('shoeRack', [put(2.6, HIGH, OUT), put(4.4, HIGH, OUT)], { across: 7, down: 5, full: 0.3 }),
    at('pegRail', [put(3.5, HIGH, OUT), put(11.4, HIGH, OUT)], { y: 1.65, wide: 3, wood: OAK }),
    at('changingBench', [put(11.4, HIGH, OUT)], { wide: 2.4, pegs: 0 }),
    at('wallMirror', [put(5.75, HIGH, OUT)], { y: 0.95, wide: 0.8, high: 1, panes: 1 }),
    at('handDryer', [put(9.75, HIGH - 0.06, OUT)]),
    at('foldedCloth', [put(0.9, 6.9, DOWN)], { y: 0.46, wide: 0.4, deep: 0.3, colors: [0xf0ece2, 0xe3ddd0] }),
    at('bench', [put(0.9, 6.7, DOWN)], { wide: 1.2, wood: OAK }),
    at('pottedPlant', [put(12.3, 5.7)], { wide: 0.45 }),
    at('noticeBoard', [put(LOW, 5.95, DOWN)], { y: 1.15, wide: 0.9, high: 0.7 }),
    at('wetFloorSign', [put(7.4, 6.3, 0.7)]),
    at('exitSign', [put(LOW, 3.95, DOWN)], { y: 2.8 }),
    at('extinguisher', [put(LOW, 2.2, DOWN)]),
  ];
};

/** The stair towers beside the entrance, on both floors: the east as here, the west its mirror. */
export const TOWER = [
  at('noticeBoard', [[8.3, -18.95, NORTH]], { y: 1.05, wide: 1.4, high: 0.9 }),
  at('bench', [[8.3, -19.3, NORTH]], { wide: 1.6, wood: OAK }),
  at('pottedPlant', [[6.8, -23.6]]),
  at('extinguisher', [[6.05, -22.6, EAST]]),
  at('exitSign', [[6, -21.4, EAST]], { y: 2.35 }),
  at('framedPicture', [[8.4, -26.64, SLANT]], { y: 1.55, wide: 0.9, high: 0.65, shows: 'sketch' }),
  at('radiator', [[9.95, -19.02, NORTH]], { wide: 0.9, high: 0.5, color: CREAM }),
  at('wasteBin', [[7.2, -19.35]]),
];
/**
 * The same things on the other side of the axis; for what is told by its places alone.
 *
 * @param {object[]} things rows as above
 * @returns {object[]} the mirrored rows
 */
export const mirroredThings = things =>
  things.map(({ places, ...told }) => ({ ...told, places: places.map(([x, z, yaw = 0]) => [-x, z, -yaw]) }));

/** The way from the north portal into the court. */
export const PASSAGE = [
  at(
    'bench',
    both([
      [3.65, -54.6, WEST],
      [3.65, -56.6, WEST],
      [3.65, -61.5, WEST],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at(
    'framedPicture',
    both([
      [4, -54.7, WEST],
      [4, -56.6, WEST],
    ]),
    { y: 1.65, wide: 1.1, high: 0.75, shows: 'sketch' },
  ),
  at('noticeBoard', [[4, -61.8, WEST]], { y: 1.05, wide: 1.6, high: 0.95, texts: ['CONCERT', 'SEMINAR', 'EXHIBITION'] }),
  at('noticeBoard', [[-4, -61.8, EAST]], { y: 1.05, wide: 1.6, high: 0.95, texts: ['OPEN DAY', 'LECTURE'] }),
  at(
    'pottedPlant',
    both([
      [3.3, -63.3],
      [3.3, -53],
    ]),
  ),
  at('glassCase', both([[2.2, -55.3]]), { wide: 0.9 }),
  at(
    'hangingGlobe',
    [-50.4, -53.4, -56.4, -59.4, -62.2].map(z => [0, z]),
    { y: 2.8, long: 0.8, wide: 0.42 },
  ),
  at('doormat', [[0, -62.9]], { wide: 3, deep: 1.2 }),
  at('radiator', both([[3.9, -49.3, WEST]]), { wide: 0.8, high: 0.5, color: CREAM }),
  at('extinguisher', both([[3.92, -49.95, WEST]])),
  at('exitSign', [[0, -63.9, SOUTH]], { y: 3.35 }),
  at('wasteBin', both([[3.65, -60.4]])),
];

/** The room the synagogue has: benches towards the cupboard of the scrolls, the table they are read at in the midst of them. */
export const SYNAGOGUE = [
  at('cupboard', [[-10, -54.35, NORTH]], { wide: 1.7, deep: 0.55, high: 2.4, wood: CARVED }),
  at('curtain', [[-10, -54.68, NORTH]], { y: 2.3, wide: 1.5, long: 1.9, cloth: 0x2c3f63, trim: GILT, drawn: 0 }),
  at('hangingLamp', [[-10, -55.6]], { y: 2.75, long: 1 }),
  at('trestleTable', [[-10, -59, 0]], { wide: 1.6, deep: 0.9, high: 0.95, wood: CARVED }),
  at('tableCloth', [[-10, -59, 0]], { y: 0.955, wide: 1.6, deep: 0.9, cloth: 0x2c3f63 }),
  at(
    'settle',
    [
      [-13.6, -57.2],
      [-13.6, -58.7],
      [-13.6, -60.2],
      [-13.6, -61.7],
      [-6.9, -61.7],
      [-10.2, -61.7],
    ],
    { wide: 2.6, wood: OAK },
  ),
  at(
    'bookcase',
    [
      [-7.4, -54.2, NORTH],
      [-12.6, -54.2, NORTH],
    ],
    { wide: 1.8, high: 1.2, shelves: 2, wood: OAK },
  ),
  at(
    'candelabra',
    [
      [-7.4, -54.2, NORTH],
      [-12.6, -54.2, NORTH],
    ],
    { y: 1.21, arms: 7, wide: 0.5, high: 0.45 },
  ),
  at('lectern', [[-8.3, -56.2, NORTH]], { wood: CARVED }),
  at(
    'radiator',
    [
      [-15.6, -63.42],
      [-8, -63.8],
    ],
    { wide: 1.6, high: 0.5, color: CREAM },
  ),
  at('wallClock', [[-10, -63.9]], { y: 2.2, of: 'wood', color: CARVED }),
  at('pottedPlant', [
    [-5, -63],
    [-17.6, -62.9],
  ]),
  at('pegRail', [[-4, -61.6, WEST]], { y: 1.7, wide: 2, wood: OAK }),
  at('exitSign', [[-4, -58.92, WEST]], { y: 2.35 }),
  at('extinguisher', [[-4.08, -57.4, WEST]]),
];

/** The room the church has: rows of benches on both sides of a way to the table with its candles, in the east. */
export const CHURCH = [
  at(
    'settle',
    [8.4, 9.8, 11.2, 12.6].flatMap(x => [-56.6, -61.2].map(z => [x, z, EAST])),
    { wide: 3, wood: OAK },
  ),
  at('rug', [[10.6, -58.92, 0]], { wide: 8, deep: 1.1, cloth: 0x6e2a2a, border: 0x3a2420, yarn: 0xcdb27c }),
  at('trestleTable', [[16.8, -58.92, EAST]], { wide: 2.2, deep: 0.8, high: 0.95, wood: CARVED }),
  at('tableCloth', [[16.8, -58.92, EAST]], { y: 0.955, wide: 2.2, deep: 0.8, cloth: 0xf0ece2 }),
  at('openBook', [[16.7, -58.92, WEST]], { y: 0.965 }),
  at('lectern', [[15.2, -56.4, WEST]], { wood: CARVED }),
  at(
    'candelabra',
    [
      [16.8, -58.1],
      [16.8, -59.74],
    ],
    { y: 0.965, arms: 3, high: 0.4 },
  ),
  at(
    'elbowChair',
    [
      [17.6, -58.4, WEST],
      [17.6, -59.5, WEST],
    ],
    { wood: CARVED },
  ),
  at('bookcase', [[5.6, -54.2, NORTH]], { wide: 1.8, high: 1.5, shelves: 3, wood: OAK }),
  at('framedPicture', [[10, -53.95, NORTH], [13, -53.95, NORTH], [10, -63.9, 0], [13, -63.9, 0]], { y: 1.75, wide: 0.7, high: 0.9, shows: 'land', frame: GILT }), // prettier-ignore
  at(
    'radiator',
    [
      [7.6, -63.8],
      [15.6, -63.42],
    ],
    { wide: 1.6, high: 0.5, color: CREAM },
  ),
  at('pottedPlant', [
    [5, -63],
    [15.4, -61.9],
  ]),
  at('wallClock', [[4, -56.6, EAST]], { y: 2.3, of: 'wood', color: CARVED }),
  at('exitSign', [[4, -58.92, EAST]], { y: 2.35 }),
  at('extinguisher', [[4.08, -57.4, EAST]]),
];

/** The floor over that passage, between the seminar rooms. */
export const LANDING = [
  at(
    'bench',
    both([
      [3.65, -54.3, WEST],
      [3.65, -56.4, WEST],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at('noticeBoard', both([[4, -54.95, WEST]]), { y: 1.05, wide: 1.6, high: 0.95, texts: ['SEMINAR', 'LECTURE'] }),
  at('framedPicture', both([[4, -61.8, WEST]]), { y: 1.6, wide: 1.1, high: 0.75, shows: 'fields' }),
  at('footTable', both([[1.6, -55]]), { wide: 0.8 }),
  at(
    'tubChair',
    both([
      [1.6, -53.9, NORTH],
      [1.6, -56.1],
    ]),
  ),
  at(
    'pottedPlant',
    both([
      [3.3, -63.2],
      [3.3, -49.6],
    ]),
  ),
  at(
    'teaGlass',
    [
      [1.7, -55.1],
      [-1.5, -54.9],
    ],
    { y: 0.76 },
  ),
  at('radiator', [[0, -48.8, NORTH]], { wide: 2, high: 0.5, color: CREAM }),
  at('extinguisher', both([[3.92, -52.4, WEST]])),
  at('wasteBin', both([[3.65, -60.4]])),
  at('exitSign', both([[4, -51.1, WEST]]), { y: 2.35 }),
];

/** The covered walks round the court: seats of stone between the piers, and at the wall what a walk has. */
export const WALK = [
  at(
    'stoneBench',
    row(-32.3, -44.9, 4).map(z => [10.75, z, EAST]),
    { wide: 1.8, deep: 0.45, stone: TRAVERTINE },
  ),
  at('wasteBin', [[13.6, -29.6]], { wide: 0.34, high: 0.6, color: STEEL }),
];
/** The western walk has a wall behind it, open to the way from outside half along it; the eastern one is open to the garden. */
export const WEST_WALK = [
  ...mirroredThings(WALK).map(each => ({ ...each, places: each.places.filter(([, z]) => Math.abs(z + 38.6) > 2.4) })),
  at(
    'framedPicture',
    [-31.2, -34.95, -42.45, -46.2].map(z => [-13.58, z, EAST]),
    { y: 1.65, wide: 1.2, high: 0.8, shows: 'plan', frame: 0x3a3632 },
  ),
];
