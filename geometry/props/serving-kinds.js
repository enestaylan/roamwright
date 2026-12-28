/**
 * The recipes of a serving line and of what is carried away from it: warm, cold and plain counters that join end to end, the till, the stand of
 * cutlery, a tray with a meal on it, a pile of trays, and the trolley for the used ones.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { counterCase, glassGuard, heatLamps, sunkPans, trayRail } from './serving-parts.js';
import { cutlery, looseCutlery, tray, trayTrolley } from './tray-parts.js';
import { roundFood } from './round-food.js';
import { vessel } from './vessel-parts.js';

const CHINA = 0xe6e4dc,
  BREAD = 0xb07a3c,
  ICE = 0xc3d4d6;

const DEEP_PLATE = [
    [0.45, 0],
    [0.62, 0.25],
    [0.72, 0.62],
    [1, 1],
  ],
  FLAT_PLATE = [
    [0.6, 0],
    [0.72, 0.4],
    [1, 1],
  ],
  TUMBLER = [
    [0.78, 0],
    [0.84, 0.1],
    [1, 1],
  ];

const line = { case: { part: counterCase, opened: 0.68 }, pans: { part: sunkPans, on: 'case.opening', ...FITTED } },
  guard = { part: glassGuard, on: 'case.top', ...FITTED, high: 0.42 },
  rail = { part: trayRail, on: 'case.front', wide: null, high: 0.86 },
  dish = (on, outline, wide, high, drink, full) => ({
    part: vessel,
    on,
    outline,
    wide,
    high,
    drink,
    full,
    thick: 0.004,
    wear: 0.05,
    color: CHINA,
  });

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const SERVING = {
  warmCounter: {
    takesRoom: ({ wide = 2.4, deep = 0.8, high = 0.9 }) => ({ wide, deep: deep + 0.35, high, back: deep / 2 + 0.02 }),
    title: 'Counter with warm food',
    usual: { wide: 2.4, deep: 0.8, high: 0.9 },
    recipe: { ...line, guard, lamps: { part: heatLamps, on: 'guard.under', wide: null }, rail },
  },
  coldCounter: {
    takesRoom: ({ wide = 2.4, deep = 0.8, high = 0.9 }) => ({ wide, deep: deep + 0.35, high, back: deep / 2 + 0.02 }),
    title: 'Counter with cold food',
    usual: { wide: 2.4, deep: 0.8, high: 0.9 },
    recipe: {
      ...line,
      pans: { ...line.pans, food: [0x5c8a3a, 0xb23a28, 0xe2dccb, 0x86a04c, 0xd7a23a, 0x5a2a3c], color: ICE, lumps: 0.02, full: 0.95 },
      guard,
      rail,
    },
  },
  plainCounter: {
    takesRoom: ({ wide = 1.6, deep = 0.8, high = 0.9 }) => ({ wide, deep: deep + 0.35, high, back: deep / 2 + 0.02 }),
    title: 'Counter with a tray rail',
    usual: { wide: 1.6, deep: 0.8, high: 0.9 },
    recipe: { case: { part: counterCase }, rail },
  },
  // where one takes them in passing, each kind in a well of its own
  cutleryStand: {
    title: 'Stand of cutlery',
    usual: { wide: 1.1, deep: 0.55, high: 0.95 },
    recipe: {
      case: { part: counterCase, opened: 0.7 },
      wells: { part: sunkPans, on: 'case.opening', ...FITTED, pans: 5, full: 0, sunk: 0.09, spoons: false },
      forks: { part: looseCutlery, on: 'wells.pans.0', ...FITTED, of: 'fork' },
      knives: { part: looseCutlery, on: 'wells.pans.1', ...FITTED, of: 'knife' },
      spoons: { part: looseCutlery, on: 'wells.pans.2', ...FITTED, of: 'spoon' },
      smallForks: { part: looseCutlery, on: 'wells.pans.3', ...FITTED, of: 'fork', long: 0.15 },
      smallSpoons: { part: looseCutlery, on: 'wells.pans.4', ...FITTED, of: 'spoon', long: 0.14 },
    },
  },
  trayPile: { title: 'Pile of trays', recipe: { trays: { part: tray, count: 24 } } },
  mealTray: {
    title: 'Tray with a meal',
    recipe: {
      tray: { part: tray },
      plate: dish('tray.places.0', DEEP_PLATE, 0.23, 0.032, 0x9a5a2a, 0.62),
      soup: dish('tray.places.1', DEEP_PLATE, 0.135, 0.05, 0xc07a34, 0.8),
      salad: dish('tray.places.2', DEEP_PLATE, 0.13, 0.045, 0x6d8f3f, 0.85),
      cutlery: { part: cutlery, on: 'tray.places.3' },
      glass: { part: vessel, on: 'tray.places.4', outline: TUMBLER, wide: 0.066, high: 0.105, thick: 0.002, wear: 0, of: 'clear', color: 0xd3e2e2, drink: 0xbfd2d4, full: 0.8 },
      bread: { part: roundFood, on: 'tray.places.5', wide: 0.085, high: 0.045, hollow: 0, stalk: false, blush: 1.2, color: BREAD },
    }, // prettier-ignore
  },
  usedTray: {
    title: 'Tray after the meal',
    recipe: {
      tray: { part: tray },
      plate: dish('tray.places.0', DEEP_PLATE, 0.23, 0.032, 0x9a5a2a, 0),
      soup: dish('tray.places.1', DEEP_PLATE, 0.135, 0.05, 0xc07a34, 0.2),
      saucer: dish('tray.places.2', FLAT_PLATE, 0.13, 0.018, 0x6d8f3f, 0),
      cutlery: { part: cutlery, on: 'tray.places.3', napkin: false },
    },
  },
  trayTrolley: {
    takesRoom: ({ wide = 0.52, deep = 0.62, high = 1.65 }) => ({ wide: wide + 0.02, deep: deep + 0.07, high, back: deep / 2 }),
    title: 'Trolley for trays',
    recipe: { trolley: { part: trayTrolley }, trays: { part: tray, on: 'trolley.trays' } },
  },
};
