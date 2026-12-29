/**
 * The recipes of what stands and hangs outside a house of today: drainpipes, what airs it from the roof, boards that show the way.
 *
 * @level whole
 * @module
 */
import { downPipe, roofUnit, ventHood } from './facade-parts.js';
import { fireStair } from './fire-stair.js';
import { wayBoard } from './telling-parts.js';

/** @type {Object<string, { title: string, usual?: object, hangs?: boolean, bars?: boolean, recipe: object }>} By name, as `buildThing` takes them. */
export const FACADE = {
  drainpipe: {
    takesRoom: ({ wide = 0.1, high = 6, off = 0.05, reach = 0 }) => ({ wide: wide * 3.4, deep: off + wide * 2.6 + reach, high, back: 0 }),
    title: 'Drainpipe',
    bars: false,
    recipe: { pipe: { part: downPipe } },
  },
  roofUnit: {
    takesRoom: ({ wide = 2.4, deep = 1.4, high = 1.3, duct = 0 }) => ({
      wide: wide + duct * 2 + (duct ? 1.4 : 0),
      deep: deep + 0.06,
      high: high + 0.32,
    }),
    title: 'Ventilation unit',
    recipe: { unit: { part: roofUnit } },
  },
  ventHood: {
    takesRoom: ({ wide = 0.45, high = 0.7 }) => ({ wide, deep: wide, high }),
    title: 'Vent with its hood',
    recipe: { vent: { part: ventHood } },
  },
  fireStair: {
    takesRoom: ({ wide = 4.4, deep = 2.3, floors = 4, each = 3, first = each }) => ({
      wide,
      deep,
      high: first + (floors - 1) * each + 2.15,
      back: 0,
    }),
    title: 'Fire stair of steel',
    recipe: { stair: { part: fireStair } },
  },
  wayBoard: {
    takesRoom: ({ wide = 1.8, high = 2.6 }) => ({ wide: wide + 0.1, deep: 0.14, high }),
    title: 'Board that shows the way',
    recipe: { board: { part: wayBoard } },
  },
};
