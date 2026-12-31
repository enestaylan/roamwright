/**
 * Library A over the entrance: the stone landing of the first and second floors, the study hall, the stacks that turn with
 * the drum, the librarian's lobby and the silent reading gallery. From the university's tour, stands 19 to 30.
 * @module
 */
import { facingSeats } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRUM_CENTRE } from './library.js';
import { clearOf, COLUMNS, LANDING, onLanding, round } from './library-curves.js';
import { CHAIR, COLUMN, hall, MAPLE, STEEL, study, TALL, upper } from './reference-hall.js';

const AXIS = DRUM_CENTRE[1],
  EAST = Math.PI / 2,
  BROWN = 0x4b2a1c,
  IVORY = 0xf2ece0,
  BLACK = 0x1f2022,
  ORANGE = 0xa8542c;

/** Double doors in brown timber with a light over them. */
const LIGHT = { windows: { wide: 0, over: 0.5, frame: { colour: 0x8a5230 } } };
const columns = { ...COLUMN, colour: 0xf4f0e4, at: COLUMNS };
const bins = places => ({ thing: 'wasteBin', color: BLACK, places });
/** Books of many colours, as on the open shelves; those of the reference hall are bound in sets. */
const STACK = { ...TALL, wood: 0xca9142, metal: 0x3a3e3d, full: 0.93 };

/** The board beside the door, Turkish to its left. */
const floorPlate = (chord, turkish, english) =>
  [turkish, english].map(([name, holds], i) => {
    const [x, z, yaw] = onLanding(chord),
      off = (i ? 1 : -1) * 0.47;
    return {
      thing: 'roomSign',
      plate: { from: 1.62, wide: 0.92, high: 0.27, band: 0.42, color: BROWN, second: 0xe9e3d6 },
      name: { text: name, high: 0.062, color: IVORY, fit: 0.84 },
      under: { text: holds, high: 0.03, color: 0x2a211c, fit: 0.84 },
      places: [[x + Math.cos(yaw) * off, z - Math.sin(yaw) * off, yaw]],
    };
  });

/**
 * The half ring of upright travertine before the doors of a floor.
 * @param {string[][]} turkish Name of the floor and what stands on it. @param {string[][]} english
 * @returns {object} Words over those of the ground landing.
 */
export const landingOf = (turkish, english) => ({
  floor: { surface: 'marble', slab: [0.6, 0.3], colour: 0xb8ac98, wear: 0.1 },
  lamps: { bounce: 1.7, every: 2.6, size: 0.2, colour: 0xfff0d4, power: 1.7, rim: { out: 0.025, deep: 0.018, colour: 0xd4c7b1 } },
  things: [
    ...floorPlate(6, turkish, english),
    { thing: 'framedPicture', wide: 0.5, high: 0.7, y: 1.35, places: [8, 11].map(onLanding) },
    { thing: 'paddedBench', places: [[-8.8, 9.85, Math.PI]] },
    { thing: 'pottedPlant', places: [[-14.6, 10.9]] },
  ],
});

const strip = { line: [[LANDING[7][0], AXIS], [-35.6, AXIS]], wide: 1.5, colour: 0xb96850 }; // prettier-ignore
const pods = [
  [-23.3, 17.3],
  [-20.3, 20.1],
];
/** The first floor, from the door to the windows: journals, stacks, tables, desks with screens. */
export const studyHall = {
  ...upper,
  floor: { ...upper.floor, inlays: [strip] },
  wall: hall.wall,
  sides: { landing: LIGHT },
  columns,
  things: [
    {
      thing: 'journalRack',
      wide: 3.2,
      high: 2.05,
      places: round(17, { from: 0.21, to: 0.21, many: 1, turn: EAST }).map(([x, z, yaw], i) => [x, z, i ? yaw + Math.PI : yaw]),
    },
    { ...STACK, places: round(17.8, { from: 0.36, to: 0.9, many: 6, turn: EAST }) },
    ...study(
      clearOf(clearOf(round(24.6, { from: 0.16, to: 0.86, many: 5 }), COLUMNS, 1.35), pods, 2.7),
      round(30.2, { from: 0.13, to: 0.97, many: 8 }),
    ),
    { thing: 'computerPlace', top: MAPLE, places: pods.flatMap(([x, z]) => [[x - 0.42, z, -EAST], [x + 0.42, z, EAST]]) }, // prettier-ignore
    {
      thing: 'lowWall',
      wide: 1.3,
      high: 1.12,
      deep: 0.04,
      of: 'wood',
      color: ORANGE,
      cap: ORANGE,
      places: pods.map(([x, z]) => [x, z, EAST]),
    },
    { thing: 'swivelChair', places: pods.flatMap(([x, z]) => [[x - 1.15, z, EAST], [x + 1.15, z, -EAST]]) }, // prettier-ignore
    bins(COLUMNS.slice(0, 6).map(([x, z]) => [x, z + 0.46])),
    { thing: 'ceilingCassette', y: 3.36, places: round(23, { from: 0, to: 0.62, many: 2 }) },
    { thing: 'openBook', y: 0.74, places: round(29.9, { from: 0.13, to: 0.61, many: 3 }) },
    { thing: 'papers', y: 0.74, places: round(30.5, { from: 0.25, to: 0.73, many: 3 }) },
  ],
};

/** The second floor: two rings of stacks that part at the axis, then the desks by the windows. */
export const stackHall = {
  ...upper,
  columns: { ...columns, dado: upper.wall.dado },
  sides: { landing: LIGHT },
  things: [
    { ...STACK, text: 'PR  PS', places: round(17.7, { from: 0.19, to: 0.91, many: 8, turn: EAST }) },
    { ...STACK, text: 'PT  SK', places: clearOf(round(24, { from: 0.13, to: 0.9, many: 9, turn: EAST }), COLUMNS, 1.6) },
    ...study([], round(30.2, { from: 0.2, to: 0.95, many: 5 })),
    { thing: 'tubeTable', wide: 1.5, deep: 0.8, top: MAPLE, frame: STEEL, places: [[-37.6, AXIS, EAST]] },
    bins(COLUMNS.slice(2, 4).map(([x, z]) => [x, z + 0.46])),
    { thing: 'ceilingCassette', y: 3.36, places: round(27, { from: 0.3, to: 0.8, many: 2 }) },
  ],
};

/**
 * One of the two rooms of stacks beside the drum, its rows across the wing and an aisle along their ends.
 * @param {-1|1} side North or south. @param {string} text The marks on the ends of the rows.
 * @returns {object}
 */
export const wingStacks = (side, text) => ({
  ...upper,
  things: [
    { thing: 'wallClock', y: 2.2, places: [[-10.8, side < 0 ? -32.22 : 36.22, side < 0 ? 0 : Math.PI]] },
    { ...STACK, text, places: [14.6, 16.15, 17.7, 19.25, 20.8, 22.35, 23.9, 25.45, 27, 28.55].map(d => [-13.25, AXIS + side * d]) },
    { ...STACK, text, wide: 2.7, places: [25.45, 27, 28.55].map(d => [-17.45, AXIS + side * d]) },
    bins([[-10.35, AXIS + side * 13.2]]),
  ],
});

/** The lobby of the librarian's office: marble, white walls, prints, a tall ficus and a mat before the brown door. */
export const administration = {
  floor: { surface: 'marble', slab: [0.6, 0.3], colour: 0xc2b397, wear: 0.06 },
  wall: { surface: 'paint', colour: 0xece9e4, wear: 0.1, dado: null, skirting: { surface: 'stone', colour: 0xb5aa9b } },
  lamps: { bounce: 1.7, every: 2.8, size: 0.2, colour: 0xfff0d4, power: 1.9 },
  serves: 'corridor',
  things: [
    { thing: 'rubberPlant', high: 2, places: [[-16.2, 21.4]] },
    { thing: 'framedPicture', wide: 0.55, high: 0.7, y: 1.3, places: [[-16.7, 22.9, Math.PI]] },
    { thing: 'framedPicture', wide: 0.8, high: 0.8, y: 1.25, places: [[-14.2, 22.9, Math.PI]] },
    { thing: 'doormat', wide: 1.2, deep: 0.7, cloth: 0x35322f, places: [[-16, 22.3]] },
  ],
};

/** A low square armchair of smooth hide: broad arms that rise to the back, a rolled head, on short wooden feet. */
const CLUB = { thing: 'clubChair' };
const table = [[-5.95, 6.4, EAST], [-5.95, 0.1, EAST]]; // prettier-ignore
/** The narrow room over the entrance, with a view of Block B: armchairs in blue and red, small tables, today's papers. */
export const silent = {
  floor: { surface: 'marble', slab: [1.2, 0.6], colour: 0xc6b59d, wear: 0.4 },
  wall: { surface: 'honedTravertine', slab: [1.2, 0.6], colour: 0xd8c8aa, wear: 0.12, dado: null },
  // the wall with the windows is white, straight parts and bay
  walls: [[-4, 10], [-3.1, 6], [-2.2, 4.8], [-1.8, 2], [-2.2, -0.6], [-3.1, -1.8]].map(near => ({ near, surface: 'paint', colour: 0xf1efeb })), // prettier-ignore
  lamps: { bounce: 1.7, size: [0.18, 1.3], every: 2.6, colour: 0xfff4e2, power: 2 },
  serves: 'readingRoom',
  things: [
    ...[[0x1f7fa6, [[-6.4, 11.6, 2.4], [-6.5, 1.6, 1.45]]], [0xb3202c, [[-6.45, 10.2, 1.8], [-6.5, 3.2, 1.5], [-6.5, 4.4, 1.62]]]].map(([cloth, places]) => ({ ...CLUB, cloth, places })), // prettier-ignore
    { thing: 'tubeTable', wide: 1.2, deep: 0.7, top: MAPLE, frame: { color: 0x2c2d2f }, places: table },
    { ...CHAIR, places: facingSeats(table, [-0.28, 0.28], 0.6) },
    { thing: 'journalRack', wide: 1.3, high: 1.75, places: [[-6.88, 8, EAST]] },
    { thing: 'radiator', places: [[-5.5, 13.2, Math.PI]] },
  ],
};
