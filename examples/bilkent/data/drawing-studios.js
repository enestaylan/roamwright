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
