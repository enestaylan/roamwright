/**
 * The recipes of what an audience and whoever speaks to it have: seats that fold, the desk before them, a floor that rises with both, a board to write on, and the
 * bags they put down beside them.
 *
 * @level whole
 * @module
 */
import { carriedBag } from './carried-bags.js';
import { rowDesk, tipSeats } from './hall-seat-parts.js';
import { raisedRows } from './raised-rows.js';
import { shellSeats } from './shell-seats.js';
import { standShell } from './stand-shell.js';
import { writingBoard } from './writing-board.js';
import { onWall } from './spread.js';

// Leave the standing room at the nose of the tread. The hips rest near the hinge, with the book within reach on the desk.
const OF_ITS_ROW = { wide: null, radius: null },
  AT_DESK = { part: tipSeats, deep: 0.4, high: 0.44, back: -0.255, sit: 0.08, tipped: 0 },
  WRITING = { part: rowDesk, deep: 0.4, high: 0.75, out: 0.335 };

/**
 * The recipes of what an audience and whoever speaks to it have, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const AUDIENCE = {
  foldingSeats: {
    takesRoom: ({ wide = 2.2 }) => ({ wide: wide + 0.08, deep: 0.56, high: 0.85 }),
    title: 'Row of folding seats',
    usual: { wide: 2.2 },
    recipe: { seats: { part: tipSeats } },
  },
  deskRow: {
    takesRoom: ({ wide = 2.8 }) => ({ wide: wide + 0.08, deep: 0.92, high: 0.86, back: 0.38 }),
    title: 'Row of seats at a long desk',
    usual: { wide: 2.8 },
    recipe: { desk: WRITING, seats: AT_DESK },
  },
  lectureRows: {
    title: 'Lecture hall’s rising rows',
    bars: false, // one walks up its aisles: `rowsPlan` tells how high its floor is
    usual: {
      wide: 10,
      rows: 8,
      deep: 0.95,
      aisles: [
        [-1, 2.2],
        [1, 2.2],
      ],
    },
    recipe: {
      floor: { part: raisedRows },
      desks: { ...WRITING, on: 'floor.rows', ...OF_ITS_ROW },
      seats: { ...AT_DESK, on: 'floor.rows', ...OF_ITS_ROW },
    },
  },
  auditorium: {
    title: 'Auditorium of stuffed seats',
    bars: false,
    usual: { wide: 9, rows: 7, deep: 0.92, rise: 0.22, radius: 9, aisles: [[0, 1.2]], cloth: 0x7a2430 },
    recipe: {
      floor: { part: raisedRows, floor: 0x4a4648, edge: 0xb8a878 },
      seats: {
        part: tipSeats,
        on: 'floor.rows',
        deep: 0.44,
        high: 0.44,
        tall: 0.6,
        back: -0.12,
        tipped: 0,
        filled: 'padded',
        arms: true,
        foot: 'posts',
        ...OF_ITS_ROW,
      },
    },
  },
  openStand: {
    title: 'Stand of boards to sit on',
    bars: false,
    usual: { wide: 10, rows: 5, deep: 0.75, rise: 0.4, base: 0.4, aisles: [] },
    recipe: { floor: { part: raisedRows, open: true, thick: 0.05, floor: 0xa9835a } },
  },
  // one walks up its aisles and under its high end: `shellPlan` tells how much room is there
  grandstand: {
    title: 'Raked stand of concrete',
    bars: false,
    usual: { wide: 12, rows: 8, deep: 0.85, rise: 0.4, base: 0.6, aisles: [[0, 1.2]] },
    recipe: {
      floor: { part: raisedRows, open: 'shell', floor: 0x9d9b95, edge: 0x7d7b76 },
      shell: { part: standShell },
      seats: { part: shellSeats, on: 'floor.rows', wide: null, deep: 0.4 }, // (its own depth: without one it takes that of the whole, a row's)
    },
  },
  shellSeats: {
    takesRoom: ({ wide = 2 }) => ({ wide, deep: 0.55, high: 0.8 }),
    title: 'Row of plastic seats',
    usual: { wide: 2 },
    recipe: { seats: { part: shellSeats } },
  },
  whiteboard: { takesRoom: onWall(2.4, 0.19, 1.2), title: 'Whiteboard', bars: false, recipe: { board: { part: writingBoard } } },
  slidingBoards: {
    takesRoom: onWall(2.4, 0.19, 1.2),
    title: 'Sliding boards',
    bars: false,
    usual: { wide: 4.8 },
    recipe: { board: { part: writingBoard, across: 2, sliding: 2 } },
  },
  standingBoard: {
    takesRoom: ({ wide = 2.4, high = 1.2 }) => ({ wide: wide + 0.08, deep: 0.74, high: high + 0.9 }),
    title: 'Board on castors',
    usual: { wide: 1.8 },
    recipe: { board: { part: writingBoard, stand: 'castors' } },
  },
  blackboard: {
    takesRoom: onWall(2.4, 0.19, 1.2),
    title: 'Blackboard',
    bars: false,
    usual: { wide: 3 },
    recipe: { board: { part: writingBoard, surface: 0x2b463b, ink: [0xe9e6d8, 0xe9e6d8, 0xd8c26a], frame: 0x6a4a30, rim: 0.05 } },
  },
  dayPack: {
    takesRoom: ({ wide = 0.31, deep = 0.19, high = 0.45 }) => ({ wide: wide + 0.03, deep: deep * 1.7, high: high * 1.15 }),
    title: 'Pack for the day',
    bars: false,
    recipe: { bag: { part: carriedBag } },
  },
  sportsBag: {
    takesRoom: ({ wide = 0.58, deep = 0.27, high = 0.29 }) => ({ wide: wide + 0.03, deep: deep * 1.35, high: high * 1.7 }),
    title: 'Bag for sport',
    bars: false,
    usual: { wide: 0.58, high: 0.29, deep: 0.27, color: 0x24262b },
    recipe: { bag: { part: carriedBag, pocket: 0, zip: 'along', straps: 0, handles: 0.15 } },
  },
  clothBag: {
    takesRoom: ({ wide = 0.38, deep = 0.12, high = 0.36 }) => ({ wide: wide + 0.03, deep: deep * 3.6, high: high * 1.8 }),
    title: 'Bag of cloth',
    bars: false,
    usual: { wide: 0.38, high: 0.36, deep: 0.12, color: 0xd8cfb8 },
    recipe: { bag: { part: carriedBag, slack: 0.8, pocket: 0, zip: 'none', straps: 0, handles: 0.24, webbing: 0xcabf9f } },
  },
};
