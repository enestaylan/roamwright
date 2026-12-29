/**
 * The recipes of what is built, soldered and cut where people learn to make things: boards of circuits, a place to solder at, small drawers, a lens on
 * its arm, robots and a craft on rotors, a lathe, a mill and a grinder.
 *
 * @level whole
 * @module
 */
import { circuitBoard, magnifierLamp, multicopter, smallDrawers, solderStation, wheeledRobot } from './electronics-parts.js';
import { plinth, vitrine } from './exhibit-parts.js';
import { instrumentCase } from './instrument-parts.js';
import { postGrinder, turningLathe, uprightMill } from './machine-tool-parts.js';

/**
 * The recipes of what is built, soldered and cut where people learn to make things, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const MAKERS = {
  circuitBoard: { title: 'Board of a circuit', recipe: { board: { part: circuitBoard } } },
  tryingBoard: {
    title: 'Board to try circuits on',
    usual: { wide: 0.17, deep: 0.06, color: 0xe9e6dc, chips: 3, wires: 11 },
    recipe: { board: { part: circuitBoard } },
  },
  solderStation: {
    takesRoom: ({ wide = 0.34, deep = 0.17 }) => ({ wide, deep: deep * 1.9, high: 0.2, back: deep / 2 }),
    title: 'Place to solder at',
    recipe: { station: { part: solderStation } },
  },
  smallDrawers: {
    takesRoom: ({ wide = 0.38, deep = 0.16, high = 0.52 }) => ({ wide, deep: deep * 1.42, high, back: deep / 2 }),
    title: 'Cabinet of small drawers',
    recipe: { cabinet: { part: smallDrawers } },
  },
  magnifierLamp: {
    takesRoom: ({ high = 0.42, reach = 0.36, foot = 0.16, lens = 0.15 }) => ({
      wide: Math.max(foot, lens + 0.03),
      deep: foot / 2 + reach + lens / 2 + 0.02,
      high: high + 0.03,
      back: foot / 2,
    }),
    title: 'Lens on an arm',
    recipe: { lamp: { part: magnifierLamp } },
  },
  wheeledRobot: {
    takesRoom: ({ wide = 0.24, deep = 0.3, wheel = 0.085, mast = 0.2 }) => ({ wide, deep: deep + 0.03, high: wheel + mast + 0.04 }),
    title: 'Robot on wheels',
    recipe: { robot: { part: wheeledRobot } },
  },
  multicopter: {
    takesRoom: ({ wide = 0.46, blade = 0.24, high = 0.14 }) => ({ wide: wide + blade, deep: wide + blade, high: high + 0.06 }),
    title: 'Craft on rotors',
    recipe: { craft: { part: multicopter } },
  },
  turningLathe: {
    takesRoom: ({ wide = 1.7, deep = 0.62, high = 1.28 }) => ({
      wide: wide + 0.02,
      deep: deep + 0.08,
      high: high + 0.08,
      back: deep / 2 + 0.02,
    }),
    title: 'Lathe',
    recipe: { lathe: { part: turningLathe } },
  },
  uprightMill: {
    takesRoom: ({ wide = 0.6, table = 1.05, deep = 0.85, high = 1.95 }) => ({
      wide: Math.max(wide, table + 0.16),
      deep: deep + 0.04,
      high,
    }),
    title: 'Upright mill',
    recipe: { mill: { part: uprightMill } },
  },
  postGrinder: {
    takesRoom: ({ wide = 0.52, high = 1.12, wheel = 0.2 }) => ({ wide, deep: 0.36, high: high + wheel / 2 + 0.03 }),
    title: 'Grinder on its post',
    recipe: { grinder: { part: postGrinder } },
  },
  instrumentCabinet: {
    title: 'Glass case of instruments',
    usual: { wide: 1.1, deep: 0.5 },
    recipe: {
      block: { part: plinth, high: 0.42 },
      glass: { part: vitrine, on: 'block.top', high: 1.55, shelves: 2, edge: 0.02, wide: null, deep: null },
      below: { part: instrumentCase, on: 'glass.inside', wide: 0.6, high: 0.34, deep: 0.36, color: 0x5d6258 },
      above: {
        part: instrumentCase,
        on: 'glass.shelves',
        wide: 0.42,
        high: 0.26,
        deep: 0.3,
        shows: 'figures',
        screen: 0.4,
        knobs: [3, 2],
        color: 0x8a7a5a,
      },
    },
  },
};
