/**
 * B, the Faculty of Law with the computer centre on its third floor: a long wing to the west, a half-round end towards the square with a round well through
 * its floors, and a low arm to the south with the public door.
 *
 * The plan lies along the house's own walls, `[0, 0]` at the door in the south wall. Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 * Known: the outline, the door, the round well with its white parapet and wooden rail, the round white columns, the laboratory behind a glazed wall beside it,
 * the café in the round end, the numbers of the rooms by floors. How the rooms lie, and both stairs, are a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, lounge, studyTables, terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { board, dressedAs, hose, picture, pots, seats, standing } from '../dress.js';
import { USES, forUse } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { COMPUTING, LAW } from '../notices.js';

const TRAVERTINE = 0xcfc4ac,
  RENDER = 0xb9b1a0,
  OAK = 0x9a6b3c,
  CREAM = 0xe6dfcd,
  GREY = 0xa9a79f,
  DARK = 0x2a2c2e,
  SMOOTH = { surface: 'stone', colour: 0xd6ccb6, wear: 0.2 },
  WELL = { x: -6.9, z: -18.75, radius: 2.7 };

const round = (from, to) =>
  Array.from({ length: 13 }, (_, i) => {
    // prettier-ignore
    const turn = from + ((to - from) * i) / 12;
    return [WELL.x + Math.sin(turn) * WELL.radius, WELL.z + Math.cos(turn) * WELL.radius];
  });
const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore

// Where one sits between two lectures, in the middle of the hall of each upper floor.
const BETWEEN_LECTURES = [
  ...studyTables(0x5d7a66, [-2.6, -6.9], [-2.6, -3.3]),
  standing(LAW, [0.5, -8.4, 0]),
  { thing: 'sortingBins', places: [[-4.95, -0.9, Math.PI / 2]] },
];

// Where the rooms lie, the same on every floor.
const GROUND = {
  north: [
    [[-45.6, -34.45], [-45.5, -27.7], [-49.1, -27.6], [-49.1, -25], [-37, -25], [-37, -34.45]], // prettier-ignore
    ...[[-37, -29], [-29, -20.7], [-20.7, -12.3]].map(([x0, x1]) => box(x0, -34.45, x1, -25)), // prettier-ignore
  ],
  corridorWest: box(-49.1, -25, -12.3, -22),
  south: [
    [[-49.1, -22], [-49.1, -14.8], [-46.1, -14.7], [-46.1, -12.5], [-37, -12.5], [-37, -22]], // prettier-ignore
    box(-37, -22, -29, -12.5),
    box(-24.7, -22, -12.3, -12.5),
  ],
  stairWest: box(-29, -22, -24.7, -12.5),
  galleryWest: [[-12.3, -25], [-12.3, -12.5], [WELL.x, -12.5], ...round(0, -Math.PI), [WELL.x, -25]], // prettier-ignore
  galleryEast: [[-1.5, -25], [WELL.x, -25], ...round(Math.PI, 0), [WELL.x, -12.5], [-1.5, -12.5]], // prettier-ignore
  well: [...round(0, Math.PI), ...round(Math.PI, 2 * Math.PI).slice(1, -1)],
  roundNorth: [[-12.3, -25], [5.9, -25], [5.7, -25.4], [0.9, -29.3], [-5.5, -32.3], [-8.8, -32.8], [-10.6, -32.8], [-10.5, -30.9], [-12.3, -30.8]], // prettier-ignore
  roundEast: [[-1.5, -25], [-1.5, -12.5], [9.9, -12.5], [9.6, -14.1], [9, -18.9], [5.9, -25]], // prettier-ignore
  corridorSouth: box(-24.7, -12.5, 8, -9.7),
  arm: [box(-26.5, -9.7, -16, 0), box(-16, -9.7, -5.5, 0)],
  armEast: [box(5.5, -9.7, 16.7, 0)],
  hall: box(-5.5, -9.7, 5.5, 0),
};

// What hangs and stands along the corridors of every storey, where no door is in any of them.
const HOSES = { west: hose([-25.6, -24.89, 0]), south: hose([-11.6, -9.81, Math.PI]) },
  SEATS = { west: seats([-43.6, -24.66, 0], [-43.4, -22.34, Math.PI], [-15.8, -24.66, 0]), south: seats([-17.6, -12.16, 0]) },
  POTS = { west: pots([-48.5, -24.5, 0], [-48.5, -22.6, 2]), south: pots([7.4, -10.4, 1]) };
const dress = texts => ({
  corridorWest: { things: [board(texts, [-34, -24.89, 0], [-32.6, -22.11, Math.PI]), HOSES.west, SEATS.west, POTS.west] },
  corridorSouth: { things: [board(texts, [-20.4, -12.39, 0]), HOSES.south, SEATS.south, POTS.south] },
});

const terrazzo = { floor: { surface: 'granite', colour: 0xc4b698, wear: 0.15 } },
  STAIRS = [
    { area: [2.2, -8.2, 5.2, -2.4], up: '-z', turns: 1, surface: 'granite', colour: 0x8f8a80 },
    { area: [-28.6, -20.6, -25.1, -14.6], up: '+z', turns: 1, surface: 'granite', colour: 0x8f8a80 },
  ];

// How the rooms of this house are furnished, where the engine's own uses are not it: long tables in rows for those who read along, one to argue cases before a
// bench of three, one of books, and the café.
const WOODEN = { top: { color: OAK } },
  LECTURE = [
    { thing: 'tubeTable', told: { wide: 1.8, deep: 0.5, ...WOODEN }, along: [0.5, 0.7], rows: [4, 6], beside: 0.3, aisle: 0.85, seats: ['shellChair', { shell: 0x34506b }], sides: 1, many: 3 }, // prettier-ignore
    { thing: 'whiteboard', against: 'back', anyway: true, along: 0.6, off: 0, up: 0.9 },
    { thing: 'officeDesk', against: 'back', along: 0.8, off: 0.9 },
    { thing: 'rollScreen', against: 'back', along: 0.14, off: 0 },
  ],
  COURT = [
    { thing: 'officeDesk', against: 'back', along: 0.5, off: 1.1, told: { wide: 3.6, color: OAK } },
    ...[0.42, 0.5, 0.58].map(along => ({ thing: 'swivelChair', against: 'back', along, off: 0.35 })),
    ...[0.25, 0.75].map(along => ({
      thing: 'tubeTable',
      told: { wide: 1.8, ...WOODEN },
      along: [along, 0.45],
      seats: 'shellChair',
      sides: 1,
      many: 2,
    })),
    { thing: 'shellChair', along: [0.5, 0.78], rows: [10, 3], yaw: Math.PI, beside: 0.08, aisle: 0.4 },
    { thing: 'standard', against: 'back', along: 0.24, off: 0.3 },
    // where one speaks from, a rail between those who argue and those who listen, and what lies on the bench
    { thing: 'lectern', along: [0.5, 0.36], yaw: 0 },
    { thing: 'wallPanel', against: 'back', along: 0.5, off: 0, up: 0, told: { wide: 5, high: 2.6 } },
    { thing: 'glassCabinet', against: 'left', along: 0.55 },
    { thing: 'bookcase', against: 'left', along: 0.75 },
  ],
  BOOKS = [
    { thing: 'tubeTable', told: { wide: 2.4, deep: 1, ...WOODEN }, along: [0.5, 0.5], rows: [3, 3], beside: 1, aisle: 1.5, seats: 'shellChair', sides: 2, many: 3, bears: [['shadeLamp', 0, 0], ['openBook', 0.5, 0.4], ['books', -0.6, -0.3]] }, // prettier-ignore
    ...['left', 'back'].flatMap(against => [0.12, 0.31, 0.5, 0.69, 0.88].map(along => ({ thing: 'bookcase', against, along }))),
  ],
  CAFE = [
    { thing: 'cakeCounter', against: 'back', along: 0.36, off: 1.1 },
    { thing: 'coffeeCounter', against: 'back', along: 0.55, off: 1.1 },
    { thing: 'menuBoard', against: 'back', along: 0.46, off: 0, up: 1.9 },
    { thing: 'drinksCabinet', against: 'back', along: 0.12 },
    { thing: 'tubeTable', told: { wide: 2.2, deep: 0.8, ...WOODEN }, along: [0.5, 0.75], rows: [3, 4], beside: 1.1, aisle: 1.3, seats: ['shellChair', { shell: 0xf2f1ec }], sides: 2, many: 3, bears: [['cup', -0.5, 0.3], ['cup', 0.4, -0.4]] }, // prettier-ignore
    { thing: 'sortingBins', against: 'left', along: 0.95 },
  ];

// One floor: the rooms along the west wing's north side, its south side and in the arm; `roundNorth` and `roundEast` stand before the well's gallery, behind glass
// or walls.
const WHITE_COLUMN = { wide: 0.45, round: true, surface: 'paint', colour: 0xf0eee8 };
const FLOOR = [
  { slot: 'north', to: 'corridorWest', outlines: GROUND.north },
  { slot: 'south', to: 'corridorWest', outlines: GROUND.south },
  { slot: 'arm', to: 'corridorSouth', outlines: GROUND.arm },
  { slot: 'armEast', to: 'hall', outlines: GROUND.armEast }, // beyond the foot of the stair, which stands before its wall
  { name: 'corridorWest', ...terrazzo, outline: GROUND.corridorWest, sides: { galleryWest: 'open', stairWest: 'open' } },
  { name: 'stairWest', outline: GROUND.stairWest },
  {
    ...{ name: 'galleryWest', ...terrazzo, outline: GROUND.galleryWest },
    sides: { galleryEast: 'open', corridorSouth: 'open', well: 'open' },
    columns: { at: [[-11.2, -23.8], [-11.2, -13.7]], ...WHITE_COLUMN }, // prettier-ignore
  },
  {
    ...{ name: 'galleryEast', ...terrazzo, outline: GROUND.galleryEast },
    sides: { corridorSouth: 'open', well: 'open' },
    columns: { at: [[-2.6, -23.8], [-2.6, -13.7]], ...WHITE_COLUMN }, // prettier-ignore
  },
  { name: 'well', ...terrazzo, outline: GROUND.well },
  { slot: 'roundNorth', outline: GROUND.roundNorth },
  { slot: 'roundEast', outline: GROUND.roundEast },
  { name: 'corridorSouth', ...terrazzo, outline: GROUND.corridorSouth, sides: { hall: 'open' } },
  { name: 'hall', ...terrazzo, outline: GROUND.hall, things: BETWEEN_LECTURES },
];

// The free laboratory behind its glazed wall, on either side of the well.
const FREE_LAB = { use: 'computerRoom', sign: 'FREE LAB' },
  WEST_LAB = { ...FREE_LAB, sides: { galleryWest: 'glass' }, doors: [{ to: 'galleryWest', along: 0.8 }] },
  EAST_LAB = { ...FREE_LAB, sides: { galleryEast: 'glass' }, doors: [{ to: 'galleryEast', along: 0.8 }] };
const ROOMS = { ...USES, classroom: { ...USES.classroom, use: LECTURE, serves: 'classroom' } },
  floor = (told, texts = LAW) => storeyRooms(FLOOR, { ...dress(texts), ...told }, { uses: ROOMS, use: 'classroom' });
const OPEN_WELL = { well: { over: 'well' } };

/** The house as `readBuilding` takes it: a cellar and four storeys, whole inside. */
export default {
  name: 'Hukuk Fakültesi (B)',
  ...{ at: [-78.2, 53.1], y: 2, turn: -0.056 },
  cellars: 1,
  outline: [
    ...[[-26.5, 0], [5.5, 0], [16.7, 0], [16.7, -9.7], [8, -9.7], [8, -12.5], [9.9, -12.5], [9.6, -14.1], [9, -18.9], [5.7, -25.4]], // prettier-ignore
    ...[[0.9, -29.3], [-5.5, -32.3], [-8.8, -32.8], [-10.6, -32.8], [-10.5, -30.9], [-12.3, -30.8], [-12.3, -34.45], [-45.6, -34.45]], // prettier-ignore
    ...[[-45.5, -27.7], [-49.1, -27.6], [-49.1, -14.8], [-46.1, -14.7], [-46.1, -12.5], [-24.7, -12.5], [-24.7, -9.7], [-26.5, -9.7]], // prettier-ignore
  ],
  style: {
    ...dressedAs(LAW, ['book', 'openBook', 'wonCup', 'books', 'scroll']),
    wall: {
      surface: 'paint',
      colour: CREAM,
      wear: 0.2,
      dado: { high: 1.1, surface: 'paint', colour: GREY },
      skirting: { colour: 0x9a9184, surface: 'granite' },
    },
    floor: { surface: 'tile', colour: 0xc6beab, wear: 0.2 },
    rail: { high: 1, colour: 0xa9a499, hand: OAK, filled: true },
    door: { color: CREAM },
    things: { beamSeats: { shell: 0x7a4a2c }, shellChair: { shell: 0x5b3a2a } }, // brown, where nothing else is told
  },
  front: {
    wall: { surface: 'render', colour: RENDER, wear: 0.06 },
    // upright windows in threes, two storeys high over a low floor of smooth stone
    windows: { every: 4.7, width: 0.85, group: 3, gap: 0.35, sill: 0.8, head: 2.6, panes: [1, 2], frame: DARK },
    piers: { every: 4.7, width: 0.9, out: 0.12, surface: 'stone', colour: TRAVERTINE },
    crown: { kind: 'parapet', high: 0.7, surface: 'stone', colour: TRAVERTINE },
  },
  // the half round: tall windows between flat piers
  fronts: [[9.5, -16.5], [7.4, -22.2], [3.3, -27.4], [-2.3, -30.8], [-7.2, -32.6]].map(near => ({ near, windows: { every: 1.9, width: 1.1, sill: 0.5, head: 2.9, panes: [1, 3], frame: DARK }, piers: { every: 1.9, width: 0.5, out: 0.1, surface: 'render', colour: RENDER } })), // prettier-ignore
  // of steel, in a surround of oak, beside the round well
  lifts: [{ area: [-14.5, -22, -12.3, -19.8], door: '+x', look: { case: { of: 'wood', color: OAK, trim: 0.12 } } }],
  storeys: [
    {
      ...{ height: 3.4, stairs: STAIRS, front: { wall: SMOOTH, windows: { group: 2, sill: 1.6, head: 2.6, panes: [1, 1] } } },
      rooms: floor({
        north: ['B10', 'B11', ['archive', 'store'], ['plant', 'plant']],
        south: [['women', 'washroom'], ['men', 'washroom'], ['storeC', 'store']], // prettier-ignore
        arm: [['storeD', 'store'], ['boilers', 'plant']], // prettier-ignore
        armEast: [['storeF', 'store', 0.87]],
        roundNorth: { name: 'lawBooks', use: BOOKS, serves: 'library', doors: ['galleryWest'], sign: 'HUKUK KİTAPLIĞI' },
        roundEast: { name: 'storeG', ...forUse('store'), doors: ['galleryEast'] },
      }),
    },
    {
      ...{ height: 3.6, stairs: STAIRS, front: { wall: SMOOTH, windows: { group: 2, sill: 0.9, head: 2.4, panes: [1, 1] } } },
      rooms: floor({
        north: ['Z01', 'Z02', 'Z03', 'Z04'],
        south: ['Z05', 'Z06', 'Z07'],
        arm: ['Z08', ['studentAffairs', 'office']],
        armEast: [['porter', 'office', 0.87]],
        roundNorth: { name: 'freeLab', ...WEST_LAB },
        roundEast: {
          ...{ name: 'cafe', floor: { surface: 'wood', colour: 0x9a7448 }, wall: { surface: 'paint', colour: 0xe9dcc0 } },
          ...{ use: CAFE, serves: 'café', towards: '+z', lamps: { every: 3.2, power: 0.8 } },
          doors: [{ to: 'galleryEast', along: 0.35, wide: 1.7, leaves: 2, high: 2.3, look: { panes: true, color: 0xa8602c } }],
        },
        hall: {
          doors: [{ at: [0, 0], wide: 1.7, high: 2.3, leaves: 2, name: 'main', look: { panes: true, color: DARK, of: 'iron' } }],
          things: [
            board(LAW, [-5.39, -5, Math.PI / 2]),
            seats([-5.16, -2, Math.PI / 2]),
            pots([-4.9, -0.7, 0], [2, -0.8, 3]),
            standing(LAW, [-3, -7.6, 0]),
            ...lounge(0xa8602c, [-1.6, -4.6]),
            picture([-5.47, -7.4, Math.PI / 2]),
            { thing: 'doormat', wide: 2.2, deep: 1.4, places: [[0, -1.1, 0]] },
          ],
        },
      }),
    },
    {
      ...{ height: 3.6, stairs: STAIRS, front: { windows: { head: 3.58 } } }, // with those above it, windows two storeys high
      rooms: floor({
        ...OPEN_WELL,
        north: ['101', '102', '103', '104'],
        south: ['105', '106', '107'],
        arm: ['108', '109'],
        armEast: [['officeA', 'office', 0.87]],
        roundNorth: { name: 'practiceCourt', use: COURT, serves: 'court', towards: '-x', doors: ['galleryWest'], sign: 'KURGUSAL DURUŞMA' },
        roundEast: { name: 'seminarB', use: 'seminarRoom', doors: ['galleryEast'] },
      }),
    },
    {
      ...{ height: 3.6, stairs: STAIRS, front: { windows: { sill: 0.02 } } },
      rooms: floor({
        ...OPEN_WELL,
        north: ['201', '202', '203', '204'],
        south: ['205', '206', '207'],
        arm: [['officeA', 'office'], ['officeB', 'office']], // prettier-ignore
        armEast: [['officeC', 'office', 0.87]],
        roundNorth: { name: 'seminarA', use: 'seminarRoom', doors: ['galleryWest'] },
        roundEast: { name: 'dean', use: 'office', doors: ['galleryEast'] },
      }),
    },
    {
      height: 3.6,
      rooms: floor(
        {
          ...OPEN_WELL,
          north: ['302', '303', '304', '305'],
          south: ['306', '307', ['officeA', 'office']],
          arm: [['officeB', 'office'], ['officeC', 'office']], // prettier-ignore
          armEast: [['officeD', 'office', 0.87]],
          roundNorth: { name: '310', ...WEST_LAB },
          roundEast: { name: 'freeLab', ...EAST_LAB },
        },
        COMPUTING,
      ),
    },
  ],
  // low, and purple-red: over the long wing, the arm to the south and the half round
  roof: {
    ...{ kind: 'pitched', slope: 0.16, eave: 0.35, surface: 'metal', colour: 0x6d4148 },
    parts: [
      [
        [-49.1, -34.45],
        [-12.3, -34.45],
        [-12.3, -9.7],
        [-49.1, -12.5],
      ],
      [
        [-26.5, -12.5],
        [16.7, -9.7],
        [16.7, 0],
        [-26.5, 0],
      ],
      [[-12.3, -32.6], [-8.8, -32.8], [-5.5, -32.3], [0.9, -29.3], [5.7, -25.4], [9, -18.9], [9.9, -12.5], [8, -9.7], [-12.3, -9.7]], // prettier-ignore
    ],
  },
};

// The café's tables at the foot of the half round.
const TERRACE = -2.1; // metres its paving lies over the ground floor
const TABLES = terrace([[4, -33.6], [9.1, -29.8], [6, -36], [8.7, -34.2], [11, -32.2]], { y: TERRACE, color: 0x8a6a48, cloth: [0xe9e2d2, 0x5c2f2c] }); // prettier-ignore

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.05, colour: 0x6d4148, seed: 3 },
  parasols: [TABLES.parasols],
  things: [
    ...TABLES.things,
    ...atDoor([0, 0.02, 0], { bins: 3.4 }),
    // fields of nine small holes on the piers of the front to the road
    {
      thing: 'piercedWall',
      bars: false,
      wide: 0.86,
      high: 0.86,
      thick: 0.1,
      across: 3,
      head: 'flat',
      tiers: [0.12, 0.38, 0.64].map(foot => ({ foot, high: 0.12, wide: 0.12, rise: 0 })),
      color: TRAVERTINE,
      y: 7.9,
      places: Array.from({ length: 6 }, (_, i) => [-40.84 + i * 4.757, -34.62, Math.PI]),
    },
    // the café's winter garden at the foot of the half round, its roof an awning; it stands on the land, lower than the floor within
    { thing: 'domeAwning', wide: 9.2, deep: 3.5, high: 2.6, rise: 0.7, color: 0x5c2f2c, y: -2, places: [[3.3, -27.4, 2.5]] },
    {
      thing: 'glazedEntrance',
      front: { wide: 9, high: 2.6, across: 7, up: [2.2, 0.4], doors: [{ column: 3, columns: 1, high: 2.2, leaves: 1 }] },
      color: 0x4a4038,
      y: -2,
      places: [[5.2, -30, 2.5]],
    },
    { thing: 'glazedEntrance', front: { wide: 3.2, high: 2.6, across: 3, up: [2.2, 0.4], doors: [] }, color: 0x4a4038, y: -2, places: [[7.78, -26.05, 0.93], [0.74, -31.31, -2.21]] }, // prettier-ignore
    { thing: 'wallName', letters: { text: 'B', high: 0.6, out: 0.05, color: 0x4a4642 }, y: 2.8, places: [[-2.2, 0.02, 0]] },
  ],
  // the paving under the parasols, from the winter garden out
  aprons: [{ outline: [[9.1, -27.4], [1.7, -33], [5.9, -38.6], [13.3, -33]], y: TERRACE }], // prettier-ignore
  flights: [{ from: [0, 1.9], to: [0, 0.9], y0: -0.48, y1: 0, width: 3.4, steps: 3, colour: 0xa39d92, rail: { at: [0, 1] } }], // prettier-ignore
};

// The rooms where law is taught.
const TAUGHT = [
  'B10',
  'B11',
  ...Array.from({ length: 8 }, (_, i) => `Z0${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `10${i + 1}`),
  ...Array.from({ length: 7 }, (_, i) => `20${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `30${i + 2}`),
];

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tubeTable', rooms: TAUGHT, does: 'listen', with: ['book', 'laptop'], share: 0.55, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 22, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 4, hours: DAY },
  { use: 'stair', does: 'walk', many: 8, hours: CHANGES },
  { rooms: ['galleryWest', 'galleryEast'], use: 'rail', does: 'talk', many: 4, hours: DAY },
  { rooms: ['practiceCourt'], does: 'argue', many: 7, hours: [[17.5, 19.5]] },
  { rooms: ['lawBooks'], use: 'shellChair', does: 'read', share: 0.4, hours: [...DAY, ...EVENING] },
  { rooms: ['cafe'], use: 'shellChair', does: 'sit', with: ['coffee', 'phone', 'laptop'], share: 0.45, hours: DAY },
  { rooms: ['cafe'], use: 'coffeeCounter', does: 'serve', many: 2, hours: DAY },
  { use: 'beamSeats', does: 'sit', with: ['book', 'phone'], share: 0.4, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { use: 'computerPlace', does: 'type', share: 0.6, hours: DAY },
  { use: 'computerPlace', does: 'type', share: 0.35, hours: [...EVENING, [22.5, 24], [0, 2]] }, // the free rooms are open all night
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [21.6, 2.2, 9.2], look: [-2, 5, -6] },
  { name: 'round', eye: [24, -0.6, -48], look: [0, 5, -20] },
  { name: 'hall', eye: [-3.7, 1.7, -0.9], look: [3, 1.5, -9], fov: 68 },
  { name: 'well', eye: [-2.6, 5.3, -14.3], look: [-9, 4, -21.5], fov: 68 },
  { name: 'corridor', eye: [-13.2, 1.7, -23.6], look: [-40, 1.4, -23.5] },
  { name: 'classroom', eye: [-29.7, 1.7, -25.6], look: [-36, 1.2, -33], fov: 68 },
  { name: 'cafe', eye: [0.8, 1.7, -21.2], look: [6, 1.1, -14], fov: 68 },
  { name: 'court', eye: [4.2, 5.3, -25.5], look: [-9, 4.6, -29], fov: 68 },
  { name: 'books', eye: [3.8, -1.7, -25.7], look: [-9, -2.3, -29.5], fov: 68 },
  { name: 'laboratory', eye: [4.2, 1.7, -25.5], look: [-8, 1.2, -29], fov: 68 },
];
