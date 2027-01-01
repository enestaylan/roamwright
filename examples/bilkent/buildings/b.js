/**
 * B, the Faculty of Law with the computer centre on its third floor: a long wing to the west, a half-round end towards the square with a round well through
 * its floors, and a low arm to the south with the public door.
 *
 * The plan lies along the house's own walls, `[0, 0]` at the door in the south wall. Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 * Known: the outline, the door, the round well with its white parapet and wooden rail, the round white columns, the laboratory behind a glazed wall beside it,
 * the café in the round end, the numbers of the rooms by floors. How the rooms lie, and the stairs between them, are inferred.
 *
 * @module
 */
import { roundEnd, steppedLine } from 'roamwright/geometry/premises/plan-lines.js';
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, lounge, seatedRound, studyTables, terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { FACULTY_WALL } from '../data/houses.js';
import { SHALLOW_HALL } from '../data/law-halls.js';
import { board, dressedAs, hose, picture, pots, seats, standing } from '../dress.js';
import { USES } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { COMPUTING, LAW } from '../notices.js';

const TRAVERTINE = 0xe2d9cf,
  RENDER = FACULTY_WALL.B,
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

// The round end is an arc of seventeen bays about one middle, seen from the lawn east of it: its corners by number, from the south round to the north. The two low
// floors have a bay for two of those over them.
const END = roundEnd({ x: -9.7, z: -13.3, radius: 19.43, first: 87.97, bay: 5, bays: 17 }),
  { all: FINE, corner: onArc, corners } = END,
  BROAD = END.every(2),
  // the corners where the rooms to the south of it end, and where the low glass room before it does
  PARTED = 7,
  GLASS_ENDS = 11;

// The four piers of the front to the road, from the round end westward: `[from, to]` along x, and how far they stand out.
const FACE = -34.45,
  PIER_FACE = -35.05,
  ROAD_PIERS = [[-12.3, -16], [-22.17, -25.87], [-32, -35.7], [-41.9, -45.6]], // prettier-ignore
  // the line of that front between two places, round the piers
  roadFront = (east, west) => steppedLine({ face: FACE, out: PIER_FACE, piers: ROAD_PIERS, from: east, to: west });

// Where one sits between two lectures, in the middle of the hall of each upper floor.
const BETWEEN_LECTURES = [
  ...studyTables(0x5d7a66, [-2.6, -6.9], [-2.6, -3.3]),
  standing(LAW, [0.5, -8.4, 0]),
  { thing: 'sortingBins', places: [[-4.95, -0.9, Math.PI / 2]] },
];

// Where the rooms lie, the same on every floor.
const GROUND = {
  north: [
    [...roadFront(-37.24, -45.6), [-45.5, -27.7], [-49.1, -27.6], [-49.1, -25], [-37.24, -25]], // prettier-ignore
    ...[[-28.94, -37.24], [-20.7, -28.94], [-12.3, -20.7]].map(([east, west]) => [...roadFront(east, west), [west, -25], [east, -25]]), // prettier-ignore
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
  roundNorth: [[-12.3, -25], ...corners(FINE, PARTED), [-10.6, -32.8], [-10.5, -30.9], [-12.3, -30.8]], // prettier-ignore
  roundEast: [[-1.5, -25], [-1.5, -12.5], [9.9, -12.5], ...corners(FINE, 0, PARTED)], // prettier-ignore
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
  corridorWest: { things: [board(texts, [-34, -24.89, 0], [-33.2, -22.11, Math.PI]), HOSES.west, SEATS.west, POTS.west] },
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
    { thing: 'whiteboard', against: 'back', anyway: true, along: 0.6, off: 0, up: 0.9, once: true },
    { thing: 'officeDesk', against: 'back', along: 0.8, off: 0.9, once: true },
    { thing: 'rollScreen', against: 'back', along: 0.14, off: 0, up: 0, once: true },
  ],
  // (one court: a bay of its room holds only those who listen)
  COURT = [
    { thing: 'officeDesk', against: 'back', along: 0.5, off: 1.1, told: { wide: 3.6, color: OAK }, once: true },
    ...[0.42, 0.5, 0.58].map(along => ({ thing: 'swivelChair', against: 'back', along, off: 0.35, once: true })),
    ...[0.25, 0.75].map(along => ({
      thing: 'tubeTable',
      told: { wide: 1.8, ...WOODEN },
      along: [along, 0.45],
      seats: 'shellChair',
      sides: 1,
      many: 2,
      once: true,
    })),
    { thing: 'shellChair', along: [0.5, 0.78], rows: [10, 3], yaw: Math.PI, beside: 0.08, aisle: 0.4 },
    { thing: 'standard', against: 'back', along: 0.24, off: 0.3, once: true },
    // where one speaks from, a rail between those who argue and those who listen, and what lies on the bench
    { thing: 'lectern', along: [0.5, 0.36], yaw: 0, once: true },
    { thing: 'wallPanel', against: 'back', along: 0.5, off: 0, up: 0, told: { wide: 5, high: 2.6 }, once: true },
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

// The steep hall, two storeys high in the two west rooms of the north side: its stage at the east end before the boards, its eleven rows of long cream
// desks climbing west to a landing at the door from the ground floor's corridor. Ochre panels hang along its walls, square and far apart.
const STYLE = dressedAs(LAW, ['book', 'openBook', 'wonCup', 'books', 'scroll']),
  HALL_OUTLINE = [...roadFront(-28.94, -45.6), [-45.5, -27.7], [-49.1, -27.6], [-49.1, -25], [-28.94, -25]],
  AMPHITHEATRE = {
    name: 'amphitheatre',
    outline: HALL_OUTLINE,
    serves: 'lectureRoom',
    ...{ floor: { surface: 'granite', colour: 0xbab2a5, wear: 0.2 }, wall: { surface: 'paint', colour: 0xeae4d6, wear: 0.1 } },
    hall: {
      ...{ foot: [-30.5, -29.72], yaw: Math.PI / 2, gap: 2.2, stage: { deep: 2.4, high: 0.15, wood: 0xb3a58c } },
      ...{ rows: 11, deep: 0.92, rise: 0.34, wide: 8.8, aisles: [[-1, 1.2], [0.1, 1]] }, // the top row as high as the storey, 3.4 m
      desks: { wood: 0xd8d2bc, paint: 0x1e1e20 },
      seats: { wood: 0x2a2a2c, metal: 0x2a2a2c },
    },
    dressing: STYLE.dressing.map(rule =>
      rule.thing === 'paddedPanel' ? { ...rule, every: 3.6, up: 1.1, told: { wide: 2, high: 2.2, thick: 0.04, round: 0.01, soft: 0.004, cloth: 0x9a6a2a } } : rule, // prettier-ignore
    ),
    // on the stage the teacher's white desk with its computer, at the left as one looks down, and the black case of the sound at the right
    things: [
      { thing: 'computerPlace', places: [[-30.9, -32.6, -Math.PI / 2]], y: 0.15, wide: 1.6, color: 0xe6e2d8 },
      { thing: 'equipmentRack', places: [[-29.7, -25.75, -Math.PI / 2]], y: 0.15 },
    ],
    doors: [{ to: 'corridorWest', at: [-32.25, -25], wide: 1, sign: 'B10' }],
  },
  AMPHITHEATRE_ABOVE = { name: 'amphitheatreAbove', over: 'amphitheatre', outline: HALL_OUTLINE, doors: [{ to: 'corridorWest', at: [-47.3, -25], wide: 1.1 }] }; // prettier-ignore
// The two low floors, whose north side has the hall in place of its two west rooms.
const LOW_FLOOR = FLOOR.map(part => (part.slot === 'north' ? { ...part, outlines: [HALL_OUTLINE, ...GROUND.north.slice(2)] } : part)),
  lowFloor = (told, texts = LAW) => storeyRooms(LOW_FLOOR, { ...dress(texts), ...told }, { uses: ROOMS, use: 'classroom' });

const outlineWith = roundEnd => [
  ...[[-26.5, 0], [5.5, 0], [16.7, 0], [16.7, -9.7], [8, -9.7], [8, -12.5], [9.9, -12.5]], // prettier-ignore
  ...roundEnd,
  ...[[-10.6, -32.8], [-10.5, -30.9], [-12.3, -30.8]], // prettier-ignore
  ...roadFront(-12.3, -45.6),
  ...[[-45.5, -27.7], [-49.1, -27.6], [-49.1, -14.8], [-46.1, -14.7], [-46.1, -12.5], [-24.7, -12.5], [-24.7, -9.7], [-26.5, -9.7]], // prettier-ignore
];
// The two low floors, whose bays are twice as broad.
const LOW_NORTH = [[-12.3, -25], ...corners(BROAD, PARTED), ...GROUND.roundNorth.slice(-3)], // prettier-ignore
  LOW_EAST = [...GROUND.roundEast.slice(0, 3), ...corners(BROAD, 0, PARTED)];

// Only the lowest floor reaches out under the awning. The two glass doors face one another, from the parasols through to the counter.
const TERRACE = -3.4,
  GARDEN_FACE = [[9.776, -27.629], [2.247, -33.746]], // prettier-ignore
  THRESHOLD = [6.012, -30.687],
  GLASS_CORNERS = [onArc(PARTED), onArc(GLASS_ENDS)],
  BACK = END.middle(PARTED, GLASS_ENDS),
  TABLE_TOPS = [[6.69, -27.59], [2.79, -30.62]], // prettier-ignore
  OCHRE = 0xaa632e,
  GARDEN = {
    name: 'winterGarden',
    outline: [GLASS_CORNERS[0], ...GARDEN_FACE, GLASS_CORNERS[1]],
    serves: 'café',
    floor: { surface: 'tile', colour: 0xcab89f, wear: 0.42 },
    wall: { surface: 'stone', colour: 0xcfc4ac, dado: { high: 0.78, surface: 'wood', colour: 0x956441 } },
    lamps: { every: 2.5, power: 0.78, colour: 0xffe3ba },
    dressing: null,
    doors: [
      {
        at: THRESHOLD,
        name: 'terrace',
        wide: 1.2,
        high: 2.3,
        leaves: 1,
        // Seven equal bays leave 65 cm of stone at each acute corner, clear of the side window heads.
        glazed: { wide: 8.4, high: 2.97, across: 7, up: [0.78, 1.52, 0.67], blind: [0], board: 0x855836, frame: DARK },
        look: { of: 'iron', color: DARK, panes: true, closer: true },
      },
      {
        at: BACK,
        name: 'pastryHall',
        to: 'lowerCafe',
        wide: 1.15,
        high: 2.25,
        // Leave a full pier where the slanting east wall returns behind the glass.
        glazed: { wide: 3.45, high: 2.8, across: 3, up: [0.9, 1.35, 0.55], blind: [0], board: 0x87522f, frame: 0x4a3427, of: 'wood' },
        look: { of: 'wood', color: OCHRE, panes: true, handle: 'pull', closer: true },
      },
    ],
    things: [
      { thing: 'footTable', wide: 0.8, of: 'polished', top: 0xb3aaa0, places: TABLE_TOPS },
      ...TABLE_TOPS.map((middle, i) =>
        seatedRound('wovenChair', middle, i ? 3 : 4, 0.82, { chair: { cane: i ? 0xaa702e : 0xb98241, cushion: 0x674563 } }),
      ),
      { thing: 'cup', y: 0.74, places: [[6.55, -27.71], [6.84, -27.45], [2.57, -30.51]] }, // prettier-ignore
      { thing: 'papers', y: 0.74, places: [[2.92, -30.7, 0.6]] },
      pots([2.86, -32.48, 1], [8.41, -27.96, 2]),
      { thing: 'doormat', wide: 1.6, deep: 1, places: [[5.48, -30.03, -0.682]] },
      { thing: 'windowBlind', wide: 3.78, high: 2.1, drawn: 0.36, y: 2.96, places: [[3.83, -32.19, -0.682]] },
      { thing: 'windowBlind', wide: 3.78, high: 2.1, drawn: 0.22, y: 2.96, places: [[7.83, -28.94, -0.682]] },
    ],
  };

// The book room stops at the gallery wall below the laboratory. The stairs are inside the stone hall, leaving the low glass room free.
const BOOK_CORNER = (([ax, az], [bx, bz]) => [-1.5, az + ((bz - az) * (-1.5 - ax)) / (bx - ax)])(onArc(GLASS_ENDS), onArc(GLASS_ENDS + 2)),
  CAFE_STAIR = {
    area: [4.1, -22.55, 5.94, -16.95],
    up: '+z',
    surface: 'granite',
    colour: 0xab9c85,
    rail: { filled: false, bars: 5, colour: DARK, hand: OAK },
  },
  LOWER_CAFE = {
    name: 'lowerCafe',
    outline: [...LOW_EAST.slice(1), GLASS_CORNERS[1], BOOK_CORNER],
    serves: 'café',
    wall: { surface: 'paint', colour: 0xeee3cd, dado: { high: 0.92, surface: 'wood', colour: 0x986640 } },
    floor: { surface: 'tile', colour: 0xd9cdb9, wear: 0.35 },
    lamps: { every: 2.9, colour: 0xffe8c8, power: 0.85 },
    doors: [{ to: 'galleryEast', at: [-1.5, -22.62], wide: 1.5, leaves: 2, look: { color: OCHRE, panes: true } }],
    things: [
      { thing: 'cakeCounter', wide: 1.8, places: [[0, -26.77, Math.PI / 2]] },
      { thing: 'coffeeCounter', wide: 1.8, places: [[0, -24.92, Math.PI / 2]] },
      { thing: 'menuBoard', y: 1.93, places: [[-1.38, -26.35, Math.PI / 2]] },
      { thing: 'drinksCabinet', places: [[-0.91, -28.4, Math.PI / 2]] },
      { thing: 'tubeTable', wide: 2.3, deep: 0.82, top: { color: 0xcbad83 }, places: [[1.28, -20.45], [1.28, -17.48], [1.28, -14.52]] }, // prettier-ignore
      {
        thing: 'shellChair',
        shell: 0xf2f1ec,
        places: [-20.45, -17.48, -14.52].flatMap(z =>
          [0.54, 1.28, 2.02].flatMap(x => [
            [x, z - 0.77, 0],
            [x, z + 0.77, Math.PI],
          ]),
        ),
      },
      { thing: 'cup', y: 0.74, places: [[0.6, -20.27], [0.76, -17.68], [1.17, -14.74], [2.09, -14.36]] }, // prettier-ignore
      { thing: 'openBook', y: 0.74, places: [[1.42, -17.37, 0.04]] },
      { thing: 'sortingBins', places: [[7.9, -13.04, Math.PI]] },
      pots([8.28, -17.1, 0], [-0.93, -13.1, 2]),
    ],
  };

const OLIVE = { surface: 'render', colour: 0x787362, wear: 0.24 },
  ASHLAR = { surface: 'travertinePanels', colour: TRAVERTINE, wear: 0.2 },
  LOUVRES = { surface: 'panel', colour: 0x4c4a42 },
  RIBBON = { band: true, every: 1.18, group: 1, sill: 0.8, head: 2.97, panes: [1, 1], frame: DARK },
  // The wall goes up plain before the roof, under a thin edge of stone.
  PARAPET = { kind: 'parapet', high: 1.1, out: 0.1, overRoof: true },
  // one deep window for each narrow bay, panels of louvres under it, and none under the highest
  DEEP = { band: false, group: 1, width: 1.12, sill: 0.62, head: 2.9, panes: [1, 2], frame: DARK, sunk: 0.3, under: LOUVRES },
  HIGHEST = { ...DEEP, sill: 0.62, head: 2.45, under: null },
  // the belt of stone between the low floors and the deep windows, on a wall that begins with either
  belt = first => ({ bands: [{ low: -0.62, high: 0.04, out: 0.18, storeys: [first], ...SMOOTH }] }),
  bayRow = (near, storeys, more) => ({ near, storeys, wall: OLIVE, piers: null, margin: 0.1, ...more }),
  // The four windows between two piers.
  FOUR = [0.77, 2.31, 3.86, 5.4];

// The round end, bay by bay: plain stone with a small square window between flat piers, and three floors of deep windows in olive render over it.
const ROUND_END = [
  ...BROAD.slice(1).map((i, k) => {
    const near = END.middle(BROAD[k], i);
    return {
      near,
      storeys: [1],
      ...{ wall: OLIVE, margin: 0.1 },
      windows: k ? { band: false, group: 1, width: 1.2, sill: 1.5, head: 2.75, panes: [1, 1], frame: DARK, sunk: 0.2 } : null,
    };
  }),
  ...BROAD.slice(1).map((i, k) => ({
    near: END.middle(BROAD[k], i),
    piers: { every: 9, width: 0.46, out: 0.16, ...SMOOTH },
    crown: PARAPET,
  })),
  ...FINE.slice(1).flatMap(i => {
    const near = END.middle(i - 1);
    return [
      { near, ...belt(i === 1 ? 1 : 0) },
      bayRow(near, [2, 3], { windows: { every: 9, ...DEEP } }),
      bayRow(near, [4], { windows: { every: 9, ...HIGHEST } }),
    ];
  }),
  // blind where it turns back to the piers and to the arm in the south, and a strip of glass from floor to floor in the corner there
  ...[[9.81, -13.24], [-9.65, -32.75], [-10.55, -31.85], [-11.4, -30.85]].flatMap(near => [{ near, ...belt(1), piers: null }, bayRow(near, [2, 3, 4], { windows: null }), { near, storeys: [1], wall: SMOOTH, windows: null }]), // prettier-ignore
  {
    near: [8, -11.1],
    piers: null,
    margin: 0.2,
    windows: { band: false, group: 1, every: 9, width: 2.3, sill: 0.12, head: 3.5, panes: [2, 3], frame: DARK },
  },
];

// On the road the piers stand against the house's warm render. The olive bays stop at the bend (south-middle 101 and 23).
const SLOTS = { band: false, at: [0.62, -0.62], group: 1, width: 0.26, sill: 0.02, head: 3.58, panes: [1, 1], bar: 0.08, frame: 0x7b6a55, sunk: 0.12 },
  NINE = { band: false, at: [1.85], group: 3, width: 0.3, gap: 0.3, sill: 0.95, head: 1.25, rows: [{ sill: 1.55, head: 1.85 }, { sill: 2.15, head: 2.45 }], panes: [1, 1], bar: 0.02, frame: DARK, sunk: 0.3 }; // prettier-ignore
const ROAD_FRONT = [
  ...ROAD_PIERS.flatMap(([a, b]) => {
    const middle = [(a + b) / 2, PIER_FACE],
      plain = { wall: ASHLAR, piers: null, margin: 0.2, crown: { ...PARAPET, high: 1.5 } };
    return [
      { near: middle, ...plain, windows: null },
      { near: middle, storeys: [2, 3], windows: SLOTS },
      { near: middle, storeys: [4], windows: NINE },
      ...[a, b].map(x => ({ near: [x, (FACE + PIER_FACE) / 2], ...plain, windows: null })),
    ];
  }),
  { near: [-45.55, -31], wall: OLIVE },
  { near: [-45.55, -31], storeys: [2, 3], windows: { ...DEEP, every: 1.54 } },
  { near: [-45.55, -31], storeys: [4], windows: { ...HIGHEST, every: 1.54 } },
  ...ROAD_PIERS.slice(1).flatMap(([a], i) => {
    const near = [(ROAD_PIERS[i][1] + a) / 2, FACE];
    return [
      {
        near,
        piers: null,
        margin: 0.1,
        crown: PARAPET,
        bands: [
          { low: -0.62, high: 0, out: 0.12, storeys: [1], ...ASHLAR },
          { low: 0.02, high: 0.5, out: 0.12, storeys: [3], ...ASHLAR },
        ],
      },
      {
        near,
        storeys: [1],
        windows: { band: false, at: FOUR, group: 1, width: 1.3, sill: 1.1, head: 2.6, panes: [1, 1], frame: DARK, sunk: 0.25 },
      },
      { near, storeys: [2, 3], windows: { ...DEEP, at: FOUR } },
      { near, storeys: [4], windows: { ...HIGHEST, at: FOUR } },
    ];
  }),
];

/** The house as `readBuilding` takes it: a cellar and four storeys, whole inside. */
export default {
  name: 'Hukuk Fakültesi (B)',
  ...{ at: [-78.2, 53.1], y: 2, turn: -0.056 },
  cellars: 1,
  outline: outlineWith([...corners(BROAD, 0, PARTED), ...GARDEN_FACE, ...corners(BROAD, GLASS_ENDS)]),
  style: {
    ...STYLE,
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
    crown: PARAPET,
  },
  fronts: [
    ...ROUND_END,
    ...ROAD_FRONT,
    // the end of the arm towards the square is blind, of the same pale render
    ...[[16.7, -4.8], [12.3, -9.7]].map(near => ({ near, windows: null, piers: null })), // prettier-ignore
    ...[[7.74, -26.51], [1.57, -31.52], THRESHOLD].map(near => ({
      near,
      wall: SMOOTH,
      windows: near === THRESHOLD ? null : RIBBON,
      piers: null,
      crown: null,
      margin: 0.65,
    })),
  ],
  // of steel, in a surround of oak, beside the round well
  lifts: [{ area: [-14.5, -22, -12.3, -19.8], door: '+x', look: { case: { of: 'wood', color: OAK, trim: 0.12 } } }],
  storeys: [
    {
      ...{
        height: -TERRACE,
        stairs: [...STAIRS, CAFE_STAIR],
        front: { wall: SMOOTH, windows: { group: 2, sill: 1.6, head: 2.6, panes: [1, 1] } },
      },
      rooms: lowFloor({
        north: [AMPHITHEATRE, ['archive', 'store'], ['plant', 'plant']],
        south: [['women', 'washroom'], ['men', 'washroom'], ['storeC', 'store']], // prettier-ignore
        arm: [['storeD', 'store'], ['boilers', 'plant']], // prettier-ignore
        armEast: [['storeF', 'store', 0.87]],
        roundNorth: {
          outline: [
            GROUND.roundNorth[0],
            GROUND.galleryEast[0],
            BOOK_CORNER,
            ...corners(BROAD, GLASS_ENDS + 2),
            ...GROUND.roundNorth.slice(-3),
          ],
          name: 'lawBooks',
          use: BOOKS,
          serves: 'library',
          doors: ['galleryWest'],
          sign: 'HUKUK KİTAPLIĞI',
        },
        roundEast: [LOWER_CAFE, GARDEN],
      }),
    },
    {
      outline: outlineWith(corners(BROAD)),
      ...{ height: 3.6, stairs: STAIRS, front: { wall: SMOOTH, windows: { group: 2, sill: 0.9, head: 2.4, panes: [1, 1] } } },
      rooms: lowFloor({
        north: [AMPHITHEATRE_ABOVE, SHALLOW_HALL, 'Z04'],
        south: ['Z05', 'Z06', 'Z07'],
        arm: ['Z08', ['studentAffairs', 'office']],
        armEast: [['porter', 'office', 0.87]],
        roundNorth: { name: 'freeLab', outline: LOW_NORTH, ...WEST_LAB },
        roundEast: {
          outline: LOW_EAST,
          ...{ name: 'cafe', floor: { surface: 'wood', colour: 0x9a7448 }, wall: { surface: 'paint', colour: 0xe9dcc0 } },
          ...{ use: CAFE, serves: 'café', sign: 'MOZART CAFE', towards: '+z', lamps: { every: 3.2, power: 0.8 } },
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
      outline: outlineWith(corners(FINE)),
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
      outline: outlineWith(corners(FINE)),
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
      outline: outlineWith(corners(FINE)),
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
        [-49.1, PIER_FACE],
        [-12.3, PIER_FACE],
        [-12.3, -9.7],
        [-49.1, -12.5],
      ],
      [
        [-26.5, -12.5],
        [16.7, -9.7],
        [16.7, 0],
        [-26.5, 0],
      ],
      [[-12.3, -32.6], ...corners(BROAD).reverse(), [9.9, -12.5], [8, -9.7], [-12.3, -9.7]], // prettier-ignore
    ],
  },
};

// The café's tables at the foot of the half round.
const WHITE = terrace([[5.15, -33.9], [9.32, -30.48], [7.56, -36.39]], { y: TERRACE, color: 0x906942, cloth: [0xe9e4da] }); // prettier-ignore
const RED = terrace([[11.23, -33.49]], { y: TERRACE, color: 0x845c38, cloth: [0xa33732] });
/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.05, colour: 0x6d4148, seed: 3, bare: [...ROUND_END, ...ROAD_FRONT].map(({ near }) => near) },
  parasols: [WHITE.parasols, RED.parasols],
  things: [
    ...WHITE.things,
    ...RED.things,
    ...atDoor([0, 0.02, 0], { bins: 3.4 }),
    // The curved cloth lies over the garden roof and turns down beyond the frame.
    { thing: 'domeAwning', wide: 10, deep: 4.72, high: 3, rise: 0.74, color: 0x744347, y: TERRACE, places: [[...BACK, 2.4593]] },
    { thing: 'wallName', letters: { text: 'B', high: 0.6, out: 0.05, color: 0x4a4642 }, y: 2.8, places: [[-2.2, 0.02, 0]] },
  ],
  // the paving under the parasols, from the winter garden out
  aprons: [{ outline: [[10.35, -26.52], [1.04, -34.08], [6.15, -40.37], [15.46, -32.8]], y: TERRACE, surface: 'granite', colour: 0xb6a89e, wear: 0.54, edge: { width: 0.18, colour: 0xd8cbbc } }], // prettier-ignore
  // The walk skirts the top of the lawn and widens into the square.
  ways: [{ line: [[10.68, -36.41], [12.39, -38.03], [14.43, -39.11], [16.52, -39.49], [22.76, -39.84]], width: 2.25, surface: 'granite', colour: 0xb6a89e, wear: 0.55 }], // prettier-ignore
  flights: [{ from: [0, 1.9], to: [0, 0.9], y0: -0.48, y1: 0, width: 3.4, steps: 3, colour: 0xa39d92, rail: { at: [0, 1] } }], // prettier-ignore
};

// The rooms where law is taught.
const TAUGHT = [
  ...Array.from({ length: 5 }, (_, i) => `Z0${i + 4}`),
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
  { rooms: ['winterGarden'], use: 'wovenChair', does: 'sit', with: ['coffee', 'phone'], share: 0.7, hours: DAY },
  { rooms: ['lawBooks'], use: 'shellChair', does: 'read', share: 0.4, hours: [...DAY, ...EVENING] },
  { rooms: ['cafe', 'lowerCafe'], use: 'shellChair', does: 'sit', with: ['coffee', 'phone', 'laptop'], share: 0.45, hours: DAY },
  { rooms: ['cafe', 'lowerCafe'], use: 'coffeeCounter', does: 'serve', many: 2, hours: DAY },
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
  { name: 'amphitheatre', eye: [-44.2, 1.6, -26.1], look: [-31, -2.4, -31.5], fov: 68 },
  { name: 'classroom', eye: [-21.5, 1.7, -25.6], look: [-27.8, 1.2, -33], fov: 68 },
  { name: 'cafe', eye: [0.8, 1.7, -21.2], look: [6, 1.1, -14], fov: 68 },
  { name: 'court', eye: [4.2, 5.3, -25.5], look: [-9, 4.6, -29], fov: 68 },
  { name: 'books', eye: [-2.2, -1.7, -25.7], look: [-9, -2.3, -29.5], fov: 68 },
  { name: 'laboratory', eye: [4.2, 1.7, -25.5], look: [-8, 1.2, -29], fov: 68 },
];
