/**
 * Library B, room by room: the long halls of stacks, the art room, and the multimedia hall with its glazed rooms along the
 * west and south walls. From the university's tour, stands 31 to 37 and 45, and its cutaway of the second floor.
 * @module
 */
import { facingSeats } from 'roamwright/geometry/rooms/furniture-groups.js';
import { CHAIR, MAPLE, STEEL, TALL, upper } from './reference-hall.js';

const EAST = Math.PI / 2,
  BLACK = 0x1f2022,
  WOOD = 0x8f4f28,
  OAK = 0xb98a45,
  // the lower half of a column is painted darker, as the walls are
  LOWER = 0xb4b39c;

/** Two rows of columns between the stacks. */
const columns = {
  at: [17, 23.4, 29.8, 36.2].flatMap(x => [-22.1, -27.9].map(z => [x, z])),
  wide: 0.5,
  surface: 'paint',
  colour: 0xf2ecd2,
  dado: { high: 1.25, colour: LOWER },
};
const STACK = { ...TALL, metal: 0x3a3e3d, full: 0.93, wood: 0xca9142 };
const columnsBy = (xs, z) => xs.map(x => [x, z]);
const bins = places => ({ thing: 'wasteBin', color: BLACK, places });

/**
 * A hall of stacks on either side of one long aisle.
 * @param {string} text The marks on the ends of the rows. @param {{ from?: number, to?: number, power?: number }} [look] Where the rows begin and end, metres of x, and how strong the lamps are.
 * @returns {object}
 */
export const longStacks = (text, { from = 12.2, to = 37.6, power = 1.55 } = {}) => {
  const rows = Array.from({ length: Math.floor((to - from) / 1.6) + 1 }, (_, i) => from + i * 1.6);
  return {
    ...upper,
    lamps: { ...upper.lamps, size: [0.18, 1.22], every: [1.6, 3.4], power },
    columns,
    things: [
      { ...STACK, text, wide: 5.4, places: rows.flatMap(x => [-28.4, -21.4].map(z => [x, z, EAST])).filter(([x, z]) => columns.at.every(([u, v]) => Math.abs(x - u) > 0.62 || Math.abs(z - v) > 3.1)) }, // prettier-ignore
      bins([[10.4, -17.9]]),
    ],
  };
};

const long = [16.5, 19.6, 22.7, 25.8, 28.9, 32].map(x => [x, -25]);
/** The art room: a double desk by the door, tables down the middle, large books at the sides. */
export const artRoom = {
  ...upper,
  columns,
  things: [
    { thing: 'officeDesk', wide: 1.6, deep: 0.8, color: 0xd4a45a, places: [[12.2, -20.4, EAST], [13.05, -20.4, -EAST]] }, // prettier-ignore
    { thing: 'monitor', y: 0.74, places: [[12.3, -20.2, -EAST]] },
    { thing: 'keyboard', y: 0.74, places: [[12.05, -20.2, -EAST]] },
    { thing: 'swivelChair', places: [[11.3, -20.3, EAST]] },
    { thing: 'openShelves', wide: 2.4, high: 2, wood: OAK, places: [[17.6, -15.42, Math.PI], [20.2, -15.42, Math.PI]] }, // prettier-ignore
    { thing: 'tubeTable', wide: 2.2, deep: 1, top: MAPLE, frame: STEEL, places: long },
    { ...CHAIR, places: facingSeats(long, [-0.6, 0.6], 0.76) },
    { ...STACK, places: [19.2, 22, 24.8, 27.6, 30.4].map(x => [x, -30.2, EAST]) },
    { ...STACK, places: [25, 27.8, 31.4, 34].map(x => [x, -18.9, EAST]) },
    { thing: 'sortingBins', places: [[14.6, -16.4, Math.PI]] },
    bins([[15.6, -21.9]]),
  ],
};

/** A room for four to work together: a white wall with a framed window on either side of its door. */
export const booth = {
  use: 'seminarRoom',
  floor: { surface: 'paint', colour: 0xd9d0cb, wear: 0.12 },
  wall: { surface: 'paint', colour: 0xe9ddd6, wear: 0.12, dado: null },
};
/** What stands between a booth and the hall. */
export const FRAMED = { windows: { sill: 0.95, head: 2.12, wide: 1.15, apart: 0.3, frame: { colour: WOOD, wide: 0.09 } } };
/** Its door, of one pane in the same dark wood. */
export const boothDoor = { wide: 0.88, high: 2.08, look: { of: 'wood', color: WOOD, panes: [1, 1] } };

/** The closed rooms in the middle of the hall. */
export const CORE = [[19.6, -2], [19.6, 6.6], [31, 6.6], [31, -2]]; // prettier-ignore

const desks = [
  ...[-7, -3.2, 0.6, 4.4].flatMap(z => [[34.2, z], [37.6, z]]), // prettier-ignore
  ...[9.8, 12.6, 15.4].flatMap(z => [18.4, 21.6, 24.8, 31.4, 37.6].map(x => [x, z])),
  ...[2.6, 5.4, 8.2, 11, 13.8].map(z => [12.4, z, EAST]),
];
/** Tables with a low screen across them, films on shelves by the closed rooms in the middle, posters of operas. */
export const multimedia = {
  floor: { surface: 'paint', colour: 0xd9d0cb, wear: 0.14 },
  wall: { surface: 'paint', colour: 0xe9ddd6, wear: 0.12, dado: null, skirting: { surface: 'paint', colour: 0xa58a80 } },
  lamps: { bounce: 1.7, size: [1.22, 0.22], every: 2.9, colour: 0xfff4ea, power: 1.9 },
  serves: 'readingRoom',
  columns: { at: [16, 28, 34.6].flatMap(x => [8, 17.6].map(z => [x, z])), wide: 0.5, surface: 'paint', colour: 0xe9ddd6 },
  things: [
    {
      thing: 'readingTable',
      wide: 1.5,
      deep: 1.3,
      top: MAPLE,
      frame: STEEL,
      divider: { high: 0.36, color: 0xc4c8c4, coping: 0.03, cap: 0xd2d3ce },
      places: desks,
    },
    { ...CHAIR, shell: { shell: 0x3a3b3c, pad: 0x9c1f2a }, places: facingSeats(desks, [-0.38, 0.38], 0.9) },
    { thing: 'receptionDesk', wide: 3.2, places: [[18, 2.2, -EAST]] },
    { thing: 'swivelChair', places: [[18.95, 2.2, -EAST]] },
    { thing: 'openShelves', wide: 2.4, high: 1.9, wood: OAK, places: [[24, -2.26, Math.PI], [26.6, -2.26, Math.PI], [31.26, 0.4, EAST], [31.26, 3, EAST]] }, // prettier-ignore
    { thing: 'framedPicture', wide: 0.62, high: 0.88, y: 1.35, places: [[19.5, 5.4, -EAST], [29.4, 6.7, 0], [23.6, 6.7, 0]] }, // prettier-ignore
    // the covers of the radiators under the windows, and films between them
    ...[[10.4, -4.1], [11.6, 13.2]].map(([wide, z]) => ({ thing: 'slatPanel', wide, high: 0.84, wood: 0x5d3c28, board: 0x2c211a, places: [[40.44, z, -EAST]] })), // prettier-ignore
    { thing: 'openShelves', wide: 2.4, high: 1.9, wood: OAK, places: [[40.32, 2.6, -EAST], [40.32, 5.2, -EAST]] }, // prettier-ignore
    { thing: 'framedPicture', wide: 0.62, high: 0.88, y: 2.1, places: [[40.425, 5.87, -EAST]] },
    { thing: 'sortingBins', places: [[29.6, -2.3, Math.PI]] },
    bins(columnsBy([16, 28, 34.6], 8.46)),
  ],
};
