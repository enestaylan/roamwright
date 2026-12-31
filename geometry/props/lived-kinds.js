/**
 * The recipes of what makes a room somebody's own: boxes, shoes put off, a rack of clothes to dry, small lights and prints on a wall, a soft toy.
 *
 * @level whole
 * @module
 */
import { bedThrow, clothesHorse, pinnedPrints, shoePair, softToy, storageBox, wallLights } from './lived-parts.js';

/**
 * The recipes of the things of one who lives there, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, bars?: boolean, recipe: object, takesRoom?: Function }>}
 */
export const LIVED = {
  storageBox: {
    title: 'Box with a lid',
    bars: false,
    takesRoom: ({ wide = 0.38, deep = 0.27, high = 0.24 }) => ({ wide, deep, high }),
    recipe: { box: { part: storageBox } },
  },
  shoePair: {
    title: 'Pair of shoes',
    bars: false,
    takesRoom: ({ long = 0.28, high = 0.1 }) => ({ wide: 0.3, deep: long + 0.12, high }),
    recipe: { shoes: { part: shoePair } },
  },
  clothesHorse: {
    title: 'Rack with clothes to dry',
    takesRoom: ({ wide = 1.05, deep = 0.52, high = 0.95 }) => ({ wide: wide + 0.03, deep: deep + 0.05, high }),
    recipe: { rack: { part: clothesHorse } },
  },
  wallLights: {
    title: 'Line of small lights on a wall',
    hangs: true,
    bars: false,
    takesRoom: ({ wide = 1.9, sag = 0.09 }) => ({ wide, deep: 0.02, high: sag + 0.03, back: 0 }),
    recipe: { lights: { part: wallLights } },
  },
  pinnedPrints: {
    title: 'Prints pinned to a wall',
    bars: false,
    takesRoom: ({ wide = 0.8, high = 0.5 }) => ({ wide, deep: 0.01, high, back: 0 }),
    recipe: { prints: { part: pinnedPrints } },
  },
  bedThrow: {
    title: 'Blanket across a bed',
    bars: false,
    takesRoom: ({ wide = 0.88, deep = 0.58, lifts = 0.03 }) => ({ wide, deep, high: lifts + 0.01 }),
    recipe: { cloth: { part: bedThrow } },
  },
  softToy: {
    title: 'Soft toy',
    bars: false,
    takesRoom: ({ high = 0.26 }) => ({ wide: high * 0.7, deep: high * 0.75, high }),
    recipe: { toy: { part: softToy } },
  },
};
