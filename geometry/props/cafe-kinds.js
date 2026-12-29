/**
 * The recipes of a coffee house of today, inside and on its terrace: counter and chilled case, cups, sofas, low tables, a stove with a hood; tables of slats,
 * heaters.
 *
 * @level whole
 * @module
 */
import { filterBrewer, orangePress, snackOven } from './bar-machines.js';
import { barCounter, ceilingCassette, chilledCase, cupStacks, mosaicPanel, rimmedTable } from './cafe-parts.js';
import { shelfGoods } from './goods-shelves.js';
import { sofa } from './sofa-parts.js';
import { glowBar, patioHeater, slatTable } from './terrace-parts.js';
import { hoodedStove } from './tiled-stove.js';

/**
 * Recipes for café furniture, counter equipment and terrace fittings, keyed by the names `buildThing` accepts.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const CAFE = {
  barCounter: {
    takesRoom: ({ wide = 2.4, deep = 0.7, high = 1, tongue = 0 }) => ({ wide: wide + tongue * 2, deep: deep + 0.08, high }),
    title: 'Counter to order at',
    recipe: { counter: { part: barCounter } },
  },
  chilledCase: {
    takesRoom: ({ wide = 1.6, deep = 0.78, high = 1.32 }) => ({ wide, deep, high }),
    title: 'Chilled case with cakes and sandwiches',
    flame: { size: 0.01, light: 0.5, tint: [1, 0.92, 0.76] },
    recipe: {
      case: { part: chilledCase },
      goods: {
        part: shelfGoods,
        on: 'case.tiers',
        goods: 'cakes',
        ...{ wide: null, deep: null, high: 0.16, full: 0.86 },
        colors: [0x6a3a22, 0xd9a860, 0xf0e2c8, 0xb0452f, 0x8a5a34, 0xc98a4a],
      },
    },
  },
  cupStacks: {
    takesRoom: ({ stacks = 4, lids = 1, cup = 0.045, high = [0.2, 0.42] }) => ({
      wide: (stacks + lids) * cup * 2.25,
      deep: cup * 2.6,
      high: high[1] + 0.08,
    }),
    title: 'Stacks of paper cups',
    bars: false,
    recipe: { cups: { part: cupStacks } },
  },
  sofa: {
    takesRoom: ({ seats = 2, each = 0.62, arms = 0.17, deep = 0.82, high = 0.43, back = 0.4 }) => ({
      wide: seats * each + arms * 2,
      deep: deep + 0.06,
      high: high + back,
    }),
    title: 'Sofa',
    recipe: { sofa: { part: sofa } },
  },
  rimmedTable: { title: 'Low round table', usual: { wide: 0.75, high: 0.55 }, recipe: { table: { part: rimmedTable } } },
  ceilingCassette: {
    takesRoom: ({ wide = 1.2, deep = 0.62, thick = 0.035 }) => ({ wide, deep, high: thick + 0.02 }),
    title: 'Air conditioner in a ceiling',
    hangs: true,
    bars: false,
    recipe: { panel: { part: ceilingCassette } },
  },
  filterBrewer: {
    takesRoom: ({ urns = 2, each = 0.2, high = 0.78, deep = 0.46 }) => ({ wide: urns * each + 0.04, deep, high }),
    title: 'Brewer of filter coffee',
    recipe: { brewer: { part: filterBrewer } },
  },
  orangePress: { title: 'Orange press', usual: { wide: 0.46, deep: 0.42, high: 0.76 }, recipe: { press: { part: orangePress } } },
  snackOven: { title: 'Quick oven for sandwiches', usual: { wide: 0.42, deep: 0.56, high: 0.56 }, recipe: { oven: { part: snackOven } } },
  mosaicPanel: {
    takesRoom: ({ wide = 2, high = 1 }) => ({ wide, deep: 0.01, high, back: 0 }),
    title: 'Wall of glass mosaic',
    bars: false,
    recipe: { field: { part: mosaicPanel } },
  },
  hoodedStove: {
    takesRoom: ({ wide = 1.1, deep = wide, hearth = 0.22, high = 1.25, hood = 0.8, rise = 0.4, flue = 2 }) => ({
      wide: wide + hearth * 2,
      deep: deep + hearth * 2,
      high: high + hood + rise + flue,
    }),
    title: 'Stove with a hood, free in the room',
    flame: { size: 0.22, light: 0.7, tint: [1, 0.62, 0.3] },
    recipe: { stove: { part: hoodedStove } },
  },
  slatTable: { title: 'Table of slats', usual: { wide: 0.7, deep: 0.7, high: 0.74 }, recipe: { table: { part: slatTable } } },
  patioHeater: {
    takesRoom: ({ hat = 0.8, high = 2.2 }) => ({ wide: hat, deep: hat, high }),
    title: 'Heater for a terrace',
    flame: { size: 0.03, light: 0.35, tint: [1, 0.5, 0.25] },
    recipe: { heater: { part: patioHeater } },
  },
  glowBar: {
    takesRoom: ({ wide = 0.9, drop = 0.12 }) => ({ wide, deep: 0.16, high: drop + 0.1 }),
    title: 'Heater under a roof',
    hangs: true,
    bars: false,
    flame: { size: 0.01, light: 0.3, tint: [1, 0.46, 0.22] },
    recipe: { bar: { part: glowBar } },
  },
};
