/**
 * The recipes of what stands planted before a door or on a sill, and what is kept clipped in a garden's own earth.
 *
 * @level whole
 * @module
 */
import { clippedPlant, planter } from './planter-parts.js';

/**
 * The recipes of what stands planted before a door or on a sill, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const PLANTED = {
  clippedBush: {
    // wider by what it has grown out since it was clipped, on every side
    takesRoom: ({ wide = 0.6, deep = wide, high = 0.8, shaggy = 0.04 }) => ({ wide: wide + 2 * shaggy, deep: deep + 2 * shaggy, high }),
    title: 'Clipped bush in the ground',
    recipe: { plant: { part: clippedPlant } },
  },
  planter: {
    title: 'Stone planter with a clipped spiral',
    usual: { wide: 0.9, high: 0.7 },
    recipe: { box: { part: planter }, plant: { part: clippedPlant, on: 'box.soil', shape: 'spiral', wide: 0.62, high: 1.3 } },
  },
  plantTub: {
    title: 'Wooden tub with a clipped bush',
    recipe: {
      box: { part: planter, wide: 0.55, high: 0.45, round: true, foot: 0.8, of: 'wood', color: 0x6d5138, wall: 0.03 },
      plant: { part: clippedPlant, on: 'box.soil', shape: 'cone', high: 1.2, wide: 0.6 },
    },
  },
  plantBowl: {
    title: 'Stone bowl of earth',
    recipe: {
      box: { part: planter, wide: 1, high: 0.7, round: true, foot: 0.45, rim: 0.03, wall: 0.08 },
      plant: { part: clippedPlant, on: 'box.soil', shape: 'ball', high: 0.45, wide: 0.7, stem: 0, long: 0.07, shaggy: 0.14 },
    },
  },
  windowBox: {
    takesRoom: ({ wide = 1.1, deep = 0.22, high = 0.2 }) => ({ wide: wide + 0.04, deep: deep + 0.08, high: high + 0.3 }), // its leaves hang over
    title: 'Window box with a low hedge',
    hangs: true,
    recipe: {
      box: { part: planter, wide: 1.1, deep: 0.22, high: 0.2, wall: 0.015, of: 'wood', color: 0x7d8c6a },
      plant: { part: clippedPlant, on: 'box.soil', shape: 'box', high: 0.22, wide: 1, deep: 0.17, stem: 0, long: 0.05, shaggy: 0.12 },
    },
  },
};
