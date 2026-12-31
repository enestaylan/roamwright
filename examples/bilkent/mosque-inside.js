/**
 * What stands in the rooms of the mosque (`mosque.js`), a list of things for each: metres in its plan's frame, z towards Mecca, so that one who prays has the west on
 * the right hand. No holy word is written anywhere: a star of lines stands where one would hang.
 *
 * @module
 */
import { mirrorPlaces } from 'roamwright/math/plane/turned.js';

/** The entry and prayer rooms stand three risers above the court. The dome and its fittings stay at their roof height. */
export const RISE = 0.36;

/** Wood, gilt and enamel finishes shared by the hall and the adjoining rooms. */
const OAK = 0x9c6b3c,
  CARVED = 0x8a5a30,
  LIGHT_OAK = 0xb58a58,
  CREAM = 0xe6dfcf,
  GILT = 0xb8923e,
  STEEL = 0xa9adb0;

/** Headings in the prayer hall frame, south along the prayer axis. */
const [SOUTH, NORTH, EAST, WEST] = [0, Math.PI, Math.PI / 2, -Math.PI / 2]; // the way a thing looks

/** Returns a recipe for the named thing at the positions and headings in places, with the options in told. */
const at = (thing, places, told = {}) => ({ thing, ...told, places });

export { at, CARVED, CREAM, EAST, GILT, LIGHT_OAK, NORTH, OAK, WEST };

/** The rear of the hall under the gallery: seats, books, shoes, and screens that fold. */
export const BACK = [
  // seats along the rear wall, shelves between them
  at(
    'settle',
    mirrorPlaces([
      [3.1, -18.55],
      [5.1, -18.55],
      [9.3, -18.55],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at('bookcase', mirrorPlaces([[7.2, -18.75]]), { wide: 1.9, deep: 0.3, high: 2.1, wood: OAK }),
  at('shoeRack', mirrorPlaces([[11.6, -18.93]]), { across: 9, down: 7, full: 0.35 }),
  at('pegRail', mirrorPlaces([[11.6, -18.95]]), { y: 1.75, wide: 2.2, wood: OAK }),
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
      [13.58, -17.15, WEST],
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
  at('foldedCloth', mirrorPlaces([[7, -18.75]]), { y: 2.11, wide: 0.44, deep: 0.28, colors: [0x6e2a2a, 0x31503f, 0x8b7446] }),
  at('doormat', [[13, -17.15, EAST]], { wide: 1.5, deep: 0.8 }),
  at('shoeRack', [[13.6, -14.1, WEST]], { across: 4, down: 4 }),
  at('beadRow', [[-7.23, -10.9, EAST]], { y: 1.5, wood: OAK }),
  at('extinguisher', [[13.6, -18.55, WEST]]),
];

const SLANT = Math.atan2(4.95, 4.5), // the walls of the entrance that come together towards the hall
  slanted = (share, off) => mirrorPlaces([[6 + 4.5 * share - 0.74 * off, -24 - 4.95 * share - 0.673 * off, SLANT - Math.PI]]);

/** The room behind the main door, where shoes come off. */
export const ENTRY = [
  at(
    'shoeRack',
    mirrorPlaces([
      [2.95, -19.02, NORTH],
      [4.75, -19.02, NORTH],
    ]),
    { across: 7, down: 8, full: 0.45 },
  ),
  at('shoeRack', slanted(0.55, 0.08), { across: 10, down: 5, full: 0.25 }),
  at('changingBench', slanted(0.4, 1.15), { wide: 2.4, pegs: 0 }),
  at('bench', mirrorPlaces([[5.2, -28.05]]), { wide: 2, wood: OAK }),
  at('doormat', [[0, -27.6]], { wide: 2.8, deep: 1.5 }),
  at('doormat', [[0, -20]], { wide: 3, deep: 0.9, cloth: 0x4c4238 }),
  at('rug', [[0, -23.7, EAST]], { wide: 4.2, deep: 2.6, cloth: 0x6e2a2a, border: 0x2c2a33, yarn: 0xcdb27c, lozenges: 3 }),
  at('wallClock', [[0, -18.95, NORTH]], { y: 3.15, wide: 0.44, of: 'wood', color: CARVED }),
  at('hoseCabinet', [[6, -20.1, WEST]], { from: 0, y: 0.8 }),
  at('extinguisher', [[-5.95, -20.1, EAST]]),
  at(
    'pottedPlant',
    mirrorPlaces([
      [3.2, -28],
      [5.3, -24.3],
    ]),
  ),
  at('wasteBin', mirrorPlaces([[2.4, -28.2]]), { of: 'polished' }),
  at('exitSign', [[0, -28.48, SOUTH]], { y: 3.42 }),
  at(
    'hangingGlobe',
    mirrorPlaces([
      [2.6, -22],
      [2.6, -25.4],
    ]),
    { y: 2.75, long: 0.8, wide: 0.34 },
  ),
  at('footTable', [[-3.4, -24.6, 0]], { wide: 0.8 }),
  at('papers', [[-3.4, -24.6, 0.4]], { y: 0.75 }),
  at('radiator', mirrorPlaces([[5.6, -28.45]]), { wide: 1.2, high: 0.45, color: CREAM }),
];

/** The women's gallery over the rear of the hall, behind its lattice. */
export const GALLERY = [
  // the lattice before the hall, in leaves that fold: open a hand's breadth at each pier
  at('frettedScreen', [[-4.9, -10.75], [-1.65, -10.75], [1.65, -10.75], [4.9, -10.75], [8.15, -10.75], [11.4, -10.75]], { wide: 3.1, high: 2.05, leaves: 5, fold: 0.26, wood: CARVED }), // prettier-ignore
  at(
    'bookcase',
    mirrorPlaces([
      [4.2, -18.75],
      [6.4, -18.75],
    ]),
    { wide: 1.9, deep: 0.3, high: 1.5, shelves: 3, wood: OAK },
  ),
  at('settle', mirrorPlaces([[9.2, -18.55]]), { wide: 1.8, wood: OAK }),
  at(
    'chair',
    [10.9, 11.7, 12.5].map(x => [x, -18.3, 0]),
    { wood: LIGHT_OAK },
  ),
  at(
    'bookRest',
    [
      [3.2, -16.9, 0.1],
      [5.4, -17.3, -0.2],
      [-3, -17.1, 0],
      [10.8, -13.4, 0.15],
      [-5.6, -16.8, 0.2],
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
    mirrorPlaces([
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
    mirrorPlaces([
      [2.9, -19.02, NORTH],
      [4.7, -19.02, NORTH],
    ]),
    { across: 7, down: 7, full: 0.4 },
  ),
  at('pegRail', mirrorPlaces([[3.8, -18.95, NORTH]]), { y: 1.75, wide: 3, wood: OAK }),
  at('openShelves', slanted(0.3, 0.2), { wide: 1.4, high: 1.6, wood: OAK }),
  // scarves and long skirts to borrow, folded
  ...[0.09, 0.5, 0.9, 1.3].map((y, i) => at('foldedCloth', slanted(0.24 + (i % 2) * 0.1, 0.2), { y, wide: 0.4, deep: 0.26, high: 0.16, colors: [0xcfc6b8, 0x7b8a86, 0xa98c9a, 0x5d6d83] })), // prettier-ignore
  at('wallMirror', slanted(0.72, 0), { y: 0.5, wide: 1.4, high: 1.5, panes: 1, frame: 0.04, color: CARVED }),
  at('settle', mirrorPlaces([[5.4, -28]]), { wide: 1.8, wood: OAK }),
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

/** The washing wing in the plan, measured along the garden wall and across towards the bier court.
 * @param {number} along Metres along the wing.
 * @param {number} across Metres across it.
 * @returns {number[]} The position in the mosque plan.
 */
export const wing = (along, across) => [23.7 + 0.68888 * along - 0.72487 * across, -21.05 - 0.72487 * along - 0.68888 * across];

const IN = Math.atan2(-0.72487, -0.68888), // from its outer wall towards the court
  OUT = IN + Math.PI,
  DOWN = IN - Math.PI / 2, // along it, away from the garden
  put = (along, across, yaw = IN) => [...wing(along, across), yaw],
  taps = { taps: 6, each: 0.8, high: 1.2, stools: true, of: 'stone', color: 0xcfc4ad },
  LOW = 0.46, // the faces of its walls
  HIGH = 7.44;

/** Four washing rows with the drains, towels and changing benches of the east wing. */
export const ABLUTIONS = [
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
  at('exitSign', [put(LOW, 3.95, DOWN)], { y: 2.8 }),
  at('extinguisher', [put(LOW, 2.2, DOWN)]),
];

/** The stair towers beside the entrance, on both floors: the east as here, the west its mirror. */
export const TOWER = [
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
export const mirroredThings = things => things.map(({ places, ...told }) => ({ ...told, places: mirrorPlaces(places, { paired: false }) }));

/** The way from the north portal into the court. */
export const PASSAGE = [
  // Recessed lights wash the returns. The passage stays clear all the way through to the court.
  at(
    'uplight',
    mirrorPlaces([
      [2.22, -49.6],
      [3.64, -55],
      [3.64, -62.1],
    ]),
    { wide: 0.14, light: 0.52 },
  ),
  at(
    'bench',
    mirrorPlaces([
      [3.58, -56.55, WEST],
      [3.58, -60.85, WEST],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at('pottedPlant', mirrorPlaces([[3.3, -63.2]])),
  at('wasteBin', mirrorPlaces([[3.65, -54.48]])),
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
    mirrorPlaces([
      [3.65, -54.3, WEST],
      [3.65, -56.4, WEST],
    ]),
    { wide: 1.8, wood: OAK },
  ),
  at('framedPicture', mirrorPlaces([[4, -61.8, WEST]]), { y: 1.6, wide: 1.1, high: 0.75, shows: 'fields' }),
  at('footTable', mirrorPlaces([[1.6, -55]]), { wide: 0.8 }),
  at(
    'tubChair',
    mirrorPlaces([
      [1.6, -53.9, NORTH],
      [1.6, -56.1],
    ]),
  ),
  at(
    'pottedPlant',
    mirrorPlaces([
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
  at('extinguisher', mirrorPlaces([[3.92, -52.4, WEST]])),
  at('wasteBin', mirrorPlaces([[3.65, -60.4]])),
  at('exitSign', mirrorPlaces([[4, -51.1, WEST]]), { y: 2.35 }),
];

/** The clear eastern walk leads through to the garden. */
export const WALK = [at('wasteBin', [[13.6, -29.6]], { wide: 0.34, high: 0.6, color: STEEL })];
