/**
 * The red steel tables of the design studios. The screen by the door, plain white boards and short windows can be seen in several rooms.
 * Which groups have papers hanging overhead, and which have cleared the tables after a jury, are inferred.
 * @module
 */
import { STUDIOS } from '../dress.js';

const RED = 0x983e34;
const TABLE = { metal: RED, wood: 0xe8e4dc, tilt: 0, sideSpace: 0.52, inUse: 0.68, rule: false, lamp: null };
const PINNED = {
  sizes: [
    [0.594, 0.841],
    [0.594, 0.841],
    [0.42, 0.594],
  ],
  high: 1.56,
  full: 1,
  surface: 0xdbd8d0,
  shows: ['plan', 'elevation', 'axonometric', 'poster'],
};

/** A working studio with cream tops, red stools and a wall for large presentation sheets. */
export const DRAWING = {
  use: 'drawingStudio',
  style: { drawingPlace: TABLE, highStool: { high: 0.55, frame: { color: RED } }, pinUpWall: PINNED },
};

/** After a jury, most tables are clear of models and belongings. The wall still holds the drawings. */
export const CLEARED = {
  ...DRAWING,
  style: {
    ...DRAWING.style,
    drawingPlace: { ...TABLE, inUse: 0.12 },
    highStool: { ...DRAWING.style.highStool, seat: { color: 0x383434 } },
  },
};

/** Studio with exhibition prints hung between the lights, over warmer cream tables. */
export const DISPLAY = {
  ...DRAWING,
  style: { ...DRAWING.style, drawingPlace: { ...TABLE, wood: 0xddd3bc } },
  dressing: [
    ...STUDIOS.dressing,
    {
      at: 'ceiling',
      thing: 'framedPicture',
      every: 2.9,
      told: {
        ceiling: true,
        wireDrop: 0.24,
        thick: 0.006,
        high: 0.89,
        wide: 0.5,
        broad: 0,
        mount: 0,
        shows: ['poster', 'poster', 'fields', 'axonometric'],
      },
      varies: { wireDrop: [0.06, 0.24], high: [0.71, 0.89], wide: [0.34, 0.5] },
    },
  ],
};

// One exercise per room, with a different study on each easel. The colours of the paper and the subjects are inferred.
const STOCK = {
  charcoal: { paper: 0xe3daca, inks: [0x362f29, 0x765e4b, 0x4b4241, 0xbb966c] },
  ochre: { paper: 0xe9dcb6, inks: [0x574033, 0xad5339, 0x4c685b, 0xe1b552] },
  slate: { paper: 0xd6dbdd, inks: [0x243848, 0x964536, 0x356570, 0xc0884a] },
  linen: { paper: 0xebe6dd, inks: [0x392e35, 0x924435, 0x4c6045, 0xc6a370] },
};

/** A painting class and the paper and palette its students have been given.
 * @param {string} shows The subject to draw, as accepted by `drawnSheet`.
 * @param {keyof typeof STOCK} stock The combination of inks and paper.
 * @returns {object} The room description with the exercise on each easel.
 */
export function paintingStudio(shows, stock) {
  return { use: 'paintingStudio', style: { easelWithCanvas: { canvas: { shows, ...STOCK[stock] } } } };
}

// Assignments are illustrative. Keep the same subject on the tables and on the critique wall.
const SUBJECTS = {
  site: ['plan', 'plan', 'elevation'],
  section: ['elevation', 'axonometric'],
  mass: ['axonometric', 'axonometric', 'plan'],
  layout: ['poster', 'fields', 'words'],
  colour: ['fields', 'poster', 'fields'],
  line: ['sketch', 'sketch', 'stillLife'],
  landscape: ['land', 'sketch', 'elevation'],
};

/** Plans, freehand work or presentation studies for one studio. Building and room seeds vary each sheet.
 * @param {object} room The drawing studio with its own furniture and finishes.
 * @param {keyof typeof SUBJECTS} subject The assignment for this class.
 * @returns {object} The same layout with related work on tables and walls.
 */
export function assignment(room, subject) {
  const shows = SUBJECTS[subject];
  return {
    ...room,
    style: {
      ...room.style,
      drawingPlace: { ...room.style.drawingPlace, table: { shows } },
      pinUpWall: { ...room.style.pinUpWall, shows },
    },
  };
}
