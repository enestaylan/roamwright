/**
 * The recipes of what stands and hangs outside a house of today: drainpipes, what airs it from the roof, boards that show the way.
 *
 * @level whole
 * @module
 */
import { downPipe, roofUnit, ventHood } from './facade-parts.js';
import { fireStair, spiralFireStair } from './fire-stair.js';
import { parcelLockers } from './parcel-lockers.js';
import { sunPanels } from './sun-panels.js';
import { wayBoard } from './telling-parts.js';
import { windowGrille } from './window-grille.js';

/**
 * The recipes of what stands and hangs outside a house of today, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, bars?: boolean, recipe: object }>}
 */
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
  spiralFireStair: {
    takesRoom: ({ wide = 2, floors = 4, each = 3, first = each }) => ({
      wide,
      deep: wide,
      high: first + (floors - 1) * each + 1.35,
      back: 0,
    }),
    title: 'Fire stair that winds',
    recipe: { stair: { part: spiralFireStair } },
  },
  windowGrille: {
    takesRoom: ({ wide = 1.8, high = 1.5, off = 0.07, bulge = 0.16 }) => ({ wide, deep: off + bulge + 0.03, high, back: 0 }),
    title: 'Bars before a window',
    bars: false,
    recipe: { grille: { part: windowGrille } },
  },
  parcelLockers: {
    takesRoom: ({ wide = 4.4, high = 2.1, deep = 0.62, roof = 0.7 }) => ({
      wide: wide + (roof ? 0.4 : 0),
      deep: deep + roof,
      high: high + (roof ? 0.25 : 0),
      back: 0,
    }),
    title: 'Parcel lockers',
    recipe: { lockers: { part: parcelLockers } },
  },
  sunPanels: {
    takesRoom: ({ across = 6, rows = 2, wide = 1.05, long = 1.75, tilt = 0.16, apart = 0.35, foot = 0.22 }) => ({
      wide: across * wide,
      deep: rows * (Math.cos(tilt) * long + apart),
      high: foot + Math.sin(tilt) * long + 0.05,
    }),
    title: 'Solar panels',
    recipe: { rows: { part: sunPanels } },
  },
  wayBoard: {
    takesRoom: ({ wide = 1.8, high = 2.6, posts = 2, deep = 0 }) => ({ wide: wide + 0.1, deep: posts ? Math.max(0.14, deep) : 0.14, high }),
    title: 'Board that shows the way',
    recipe: { board: { part: wayBoard } },
  },
};
