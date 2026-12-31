/**
 * Library A, ground floor. The reference sets flank the red strip. Beyond them two ranks of tables give way
 * to divided desks beside the windows. The shorter banks follow the curve of the drum.
 * @module
 */
import { facingSeats } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRUM_CENTRE } from './library.js';

const AXIS = DRUM_CENTRE[1];

/** The pale top of every table and desk in both blocks. */
export const MAPLE = { of: 'wood', color: 0xe2cfa9 };
/** Their grey legs. */
export const STEEL = { color: 0x888885 };
/** The grey back and the red seat, with a gap between them, of every reading floor. */
export const CHAIR = { thing: 'shellChair', shell: { shell: 0x3b3b39, pad: 0xa32634, parted: true, bare: true }, frame: STEEL };
/** A stack as high as one reaches, between oak ends. */
export const TALL = { thing: 'bookStack', wide: 3.6, wood: 0xc58f45, full: 0.91 };
/** The square cream columns of the drum. */
export const COLUMN = { wide: 0.56, colour: 0xf2ead4, surface: 'paint' };

const LOW = {
  thing: 'bookStack',
  high: 1.16,
  wide: 2.7,
  shelves: 3,
  metal: 0xd0974d,
  full: 0.98,
  labels: 0.3,
  colors: [0x202326, 0x24282b, 0x9c2f33, 0x2b3a5c, 0x202326, 0x5a2a26, 0x24473a, 0x8d7f62],
  goods: 'volumes',
};

const TABLE = { thing: 'tubeTable', wide: 1.46, deep: 0.94, top: MAPLE, frame: STEEL };
const CARREL = {
  thing: 'readingTable',
  top: MAPLE,
  frame: STEEL,
  divider: {
    high: 0.46,
    stations: 3,
    wing: 0.5,
    power: true,
    over: 0.09,
    coping: 0.024,
    cap: 0xc8c8bf,
    color: 0xbcbdb6,
    glass: 0xa7c6c3,
  },
};

/**
 * Tables and divided desks with their chairs.
 * @param {number[][]} tables Middles `[x, z, yaw]` of tables for four.
 * @param {number[][]} carrels Middles of desks for six, three on either side of the screen.
 * @returns {object[]} Rows for a room's `things`.
 */
export function study(tables, carrels) {
  return [
    { ...TABLE, places: tables },
    { ...CARREL, places: carrels },
    { ...CHAIR, places: [...facingSeats(tables, [-0.36, 0.36], 0.715), ...facingSeats(carrels, [-0.8, 0, 0.8], 0.89)] },
  ];
}

/** Pale vinyl, warm battens and cream walls, on every reading floor. */
export const hall = {
  serves: 'readingRoom',
  use: undefined,
  floor: { surface: 'paint', colour: 0xf0ebda, wear: 0.14 },
  lamps: { bounce: 1.9, size: [1.22, 0.18], every: 2.55, colour: 0xfff3d6, power: 1.8 },
  wall: { surface: 'paint', colour: 0xece6d9, dado: null },
};

/** The upper floors are lower than the ground floor and their lamps nearer, so these are weaker and whiter. */
export const upper = {
  ...hall,
  floor: { ...hall.floor, colour: 0xeeeadb },
  lamps: { ...hall.lamps, colour: 0xfff3d2, bounce: 1.7, power: 1.45 },
  wall: { ...hall.wall, dado: { surface: 'paint', high: 1.25, colour: 0xcac4b4 } },
};

/** The open centre of the hall. The east-west aisle stays clear through the doors to the entrance. */
export const reference = {
  ...hall,
  floor: {
    ...hall.floor,
    inlays: [
      {
        line: [
          [-20.5, AXIS],
          [-35, AXIS],
        ],
        wide: 1.55,
        colour: 0xc0865f,
      },
    ],
  },
  columns: {
    ...COLUMN,
    at: [
      [-27, -3.5],
      [-27, 7.8],
      [-34.4, -3.5],
      [-34.4, 7.8],
    ],
  },
  things: [
    { ...LOW, colors: [0x403a31, 0x645039, 0x3b2f23, 0x654027], places: [[-29.5, 0.4]] },
    { ...LOW, colors: [0xd94332, 0xbc352e, 0x604037, 0xe0ba75], places: [[-29.5, 3.4]] },
    { ...TALL, places: [-6.05, -4.2, -2.35, -0.5, 4.3, 6.15, 8, 9.85].map(z => [-24.25, z]) },
    ...study(
      [-4.6, -1.42, 5.22, 8.4].flatMap(z => [
        [-29.5, z],
        [-32.3, z],
      ]),
      [-4.6, -1.42, 5.22, 8.4].map(z => [-36.65, z]),
    ),
    {
      thing: 'computerPlace',
      top: MAPLE,
      places: [
        [-36.8, 1.25, Math.PI / 2],
        [-36.8, 2.55, Math.PI / 2],
      ],
    },
    {
      ...CHAIR,
      places: [
        [-36.17, 1.25, -Math.PI / 2],
        [-36.17, 2.55, -Math.PI / 2],
      ],
    },
    {
      thing: 'openBook',
      y: 0.74,
      places: [
        [-29.83, -1.64, 0.12],
        [-32, 8.64, 3.05],
        [-36.65, -4.9, 0.05],
      ],
    },
    {
      thing: 'papers',
      y: 0.74,
      places: [
        [-32.63, -4.38, 3.21],
        [-35.85, 5.52, 3.15],
      ],
    },
  ],
};

/**
 * Each end keeps its side entrance and a cross aisle from there to the windows.
 * @param {-1|1} side North (-1) or south (1) of the reference aisle.
 * @returns {object} The open wall, columns and furnishings of that end of the hall.
 */
export function referenceEnd(side) {
  const at = (x, d) => [x, AXIS + side * d];
  return {
    ...hall,
    sides: { reference: 'open' },
    columns: { ...COLUMN, at: [at(-27, 12), at(-27, 18), at(-32.8, 12)] },
    things: [
      { ...TALL, places: [10, 11.85, 13.7, 16.5, 18.35, 20.2, 22.05].map(d => at(-24.25, d)) },
      ...study(
        [at(-29.45, 10), at(-31.85, 10), at(-29.45, 13.15), at(-31.6, 13.15), at(-29.45, 16.7)],
        [at(-35.3, 10.2), at(-34.3, 13.15), at(-32.25, 16.7), at(-29.8, 19.95)],
      ),
      { thing: 'bookCart', places: [at(-22.7, 24.45)] },
      { thing: 'journalRack', places: [[...at(-21.12, 26), -Math.PI / 2]] },
      { thing: 'openBook', y: 0.74, places: [at(-29.8, 10.2), at(-34.5, 10.5), at(-29.8, 20.23)] },
    ],
  };
}
