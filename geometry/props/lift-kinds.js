/**
 * The recipes of lifts as one sees them from a floor, with the plate one calls them by and the number over the door.
 *
 * @level whole
 * @module
 */
import { liftButtons, liftFront } from './lift-parts.js';
import { letterRow } from './stroke-letters.js';

const LAMP = 0xffa63d;

const PLATE = 0.42; // metres: the plate with its buttons hangs beside the frame, and as much is kept free at the other side

/**
 * The recipes of lifts as one sees them from a floor, with the plate one calls them by and the number over the door, by name, as `buildThing`
 * takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const LIFTS = {
  liftDoor: {
    title: 'Lift door with its button',
    bars: false,
    takesRoom: ({ front: { wide = 0.9, high = 2.1, frame = 0.09 } = {} }) => ({
      wide: wide + frame * 2 + PLATE,
      deep: 0.03,
      high: high + frame,
      back: 0,
    }),
    recipe: {
      front: { part: liftFront },
      call: { part: liftButtons, on: 'front.plate', ways: 2, lit: [1] },
      floor: { part: letterRow, on: 'front.head', text: '1', high: 0.12, of: 'glow', color: LAMP },
    },
  },
  goodsLift: {
    title: 'Goods lift with four leaves',
    bars: false,
    takesRoom: ({ front: { wide = 2.2, high = 2.4, frame = 0.14 } = {} }) => ({
      wide: wide + frame * 2 + PLATE,
      deep: 0.05,
      high: high + frame,
      back: 0,
    }),
    recipe: {
      front: { part: liftFront, wide: 2.2, high: 2.4, leaves: 4, frame: 0.14, out: 0.04, color: 0x7f8a86, edge: 0x5d6663 },
      call: { part: liftButtons, on: 'front.plate', ways: 3, round: 0.05, step: 0.09, button: 0x2f8a4a },
    },
  },
  cageLift: {
    title: 'Old lift behind a lattice',
    bars: false,
    takesRoom: ({ front: { wide = 0.85, high = 2.05, frame = 0.14 } = {} }) => ({
      wide: wide + frame * 2 + PLATE,
      deep: 0.08,
      high: high + frame,
      back: 0,
    }),
    recipe: {
      front: {
        part: liftFront,
        wide: 0.85,
        high: 2.05,
        fill: 'lattice',
        aside: true,
        leaves: 1,
        frame: 0.14,
        out: 0.07,
        sunk: 0.02,
        color: 0x2d2a26,
        edge: 0x6b4526,
      },
      call: { part: liftButtons, on: 'front.plate', color: 0xb08a3e, button: 0xf0ead8 },
    },
  },
};
