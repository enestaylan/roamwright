/**
 * The recipes of what gives a hall of several storeys its shape: a wall with round heads in tiers, a tall window, a skylight, the edge of a gallery and a round
 * stair, the relief on its wall and the green that stands and hangs in it; each may be set down by its name in a plan.
 *
 * @level whole
 * @module
 */
import { bole, bough } from './growth-parts.js';
import { leafClump } from './leaf-parts.js';
import { barrelSkylight, edgeRail, piercedWall } from './hall-parts.js';
import { archingLeaves, hangingStems } from './house-plant.js';
import { roundRelief } from './ornament-parts.js';
import { plantWall } from './plant-wall.js';
import { wallCreeper } from './wall-creeper.js';
import { roundStair } from './round-stair.js';
import { vessel } from './vessel-parts.js';

const POT = [
  [0.68, 0, 0.85],
  [0.92, 0.82],
  [1, 0.84, 1.05],
  [1, 1, 1.05],
]; // from its foot to its rim // prettier-ignore

/**
 * The recipes of what gives a hall of several storeys its shape, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean, takesRoom?: Function }>}
 */
export const HALL_SHAPES = {
  piercedWall: {
    takesRoom: ({ wide = 6, high = 4, thick = 0.25 }) => ({ wide, deep: thick, high }),
    title: 'Wall with openings in tiers',
    barsBy: 'wall.solids',
    recipe: { wall: { part: piercedWall } },
  },
  tallWindow: {
    takesRoom: ({ wide = 3, high = 6, thick = 0.35 }) => ({ wide, deep: thick, high }),
    title: 'Tall window with a round head',
    usual: { wide: 3, high: 6 },
    recipe: { wall: { part: piercedWall, across: 1, thick: 0.35, tiers: [{ foot: 0.6, high: 5, wide: 2.2 }], bars: [4, 8] } },
  },
  barrelSkylight: {
    takesRoom: ({ wide = 6, long = 12, kerb = 0.25 }) => ({ wide: wide + kerb, deep: long + kerb, high: wide / 2 }),
    title: 'Skylight',
    bars: false,
    recipe: { roof: { part: barrelSkylight } },
  },
  wallRelief: {
    takesRoom: ({ wide = 1.2 }) => ({ wide, deep: wide / 14, high: wide, back: 0 }),
    title: 'Round relief on a wall',
    bars: false,
    recipe: { relief: { part: roundRelief } },
  },
  galleryEdge: { title: 'Edge of a gallery', recipe: { edge: { part: edgeRail, handOf: 'wood' } } },
  roundStair: {
    title: 'Round stair with solid sides',
    takesRoom: ({ well = 0.6, wide = 1.2, high = 3.5 }) => ({ wide: (well + wide) * 2 + 0.2, deep: (well + wide) * 2 + 0.2, high }),
    recipe: { stair: { part: roundStair } },
  },
  weepingFig: {
    title: 'Weeping fig in a clay pot',
    takesRoom: ({ high = 2.1 }) => ({ wide: 1.6, deep: 1.6, high: high + 0.6 }),
    barsBy: ['pot.inside', 'trunk.body'],
    usual: { high: 2.1, boughs: 17, bark: 0x705238, leaf: [0x617435, 0x526729, 0x788640] },
    recipe: {
      saucer: { part: vessel, outline: [[0.84, 0], [1, 1]], wide: 0.54, high: 0.065, thick: 0.014, color: 0x934c2b, wear: 0.06 }, // prettier-ignore
      pot: {
        part: vessel,
        on: 'saucer.inside',
        outline: POT,
        wide: 0.56,
        high: 0.44,
        thick: 0.02,
        full: 0.86,
        color: 0xac6337,
        drink: 0x36271c,
        wear: 0.08,
      },
      trunk: { part: bole, on: 'pot.surface', thick: 0.052, bends: 0.1, lean: 0.045, clear: 0.06, reach: 0.58, sunk: 0.02, top: 'whole' },
      limbs: { part: bough, on: 'trunk.boughs', thick: null, long: null, forks: 2, bends: 0.45, rise: 0.68 },
      leaves: { part: leafClump, on: 'limbs.tips', wide: 0.37, high: 0.39, long: 0.096, full: 0.64, droops: 0.69 },
      crown: { part: leafClump, on: 'trunk.top', wide: 0.45, high: 0.44, long: 0.1, full: 0.67 },
    },
  },
  pottedPlant: {
    takesRoom: ({ wide = 0.5 }) => ({ wide: Math.max(1.3, wide), deep: Math.max(1.3, wide), high: 1.9 }), // its leaves arch out over the pot
    title: 'Plant in a pot',
    usual: { wide: 0.5 },
    barsBy: 'pot.inside', // one brushes past its leaves
    recipe: {
      pot: { part: vessel, outline: POT, high: 0.44, thick: 0.02, full: 0.86, color: 0xb9b4aa, drink: 0x33281e, wear: 0.1 },
      plant: { part: archingLeaves, on: 'pot.inside', wide: null, high: 1.5 },
    },
  },
  // broad dark leaves that stand up, nearly from the ground
  rubberPlant: {
    takesRoom: ({ wide = 0.42 }) => ({ wide: Math.max(0.9, wide), deep: Math.max(0.9, wide), high: 1.7 }),
    title: 'Rubber plant in a pot',
    usual: { wide: 0.42 },
    barsBy: 'pot.inside',
    recipe: {
      pot: { part: vessel, outline: POT, high: 0.36, thick: 0.02, full: 0.86, color: 0x8a5a44, drink: 0x33281e, wear: 0.12 },
      plant: { part: archingLeaves, on: 'pot.inside', wide: 0.8, high: 1.35, leaves: 26, stalk: 0.14, broad: 0.23, trunk: 0.8, bows: 0.7, leaf: [0x23402a, 0x2b4a30, 0x35502f], stem: 0x4a3a2a, foot: 0.03 }, // prettier-ignore
    },
  },
  // stiff blades, straight from the earth
  bladePlant: {
    takesRoom: ({ wide = 0.34 }) => ({ wide: Math.max(0.5, wide), deep: Math.max(0.5, wide), high: 1.05 }),
    title: 'Blades in a pot',
    usual: { wide: 0.34 },
    barsBy: 'pot.inside',
    recipe: {
      pot: { part: vessel, outline: POT, high: 0.3, thick: 0.016, full: 0.86, color: 0xd9d6cd, drink: 0x33281e, wear: 0.08 },
      plant: { part: archingLeaves, on: 'pot.inside', wide: 0.3, high: 0.8, leaves: 16, stalk: 0, broad: 0.05, bows: 0, leaf: [0x4f6b45, 0x6d8455, 0x3c5a3e], foot: 0.06 }, // prettier-ignore
    },
  },
  // many narrow leaves on long stalks that bow out
  parlourPalm: {
    takesRoom: ({ wide = 0.46 }) => ({ wide: Math.max(1.6, wide), deep: Math.max(1.6, wide), high: 2.1 }),
    title: 'Palm in a pot',
    usual: { wide: 0.46 },
    barsBy: 'pot.inside',
    recipe: {
      pot: { part: vessel, outline: POT, high: 0.4, thick: 0.02, full: 0.86, color: 0x4a4f52, drink: 0x33281e, wear: 0.1 },
      plant: { part: archingLeaves, on: 'pot.inside', wide: 1.5, high: 1.75, leaves: 60, stalk: 0.62, broad: 0.11, leaf: [0x4b7a3c, 0x5c8a45, 0x3d6a35], foot: 0.05 }, // prettier-ignore
    },
  },
  plantWall: {
    takesRoom: ({ wide = 3, high = 2.4 }) => ({ wide, deep: 0.4, high, back: 0 }),
    title: 'Wall of living plants',
    bars: false,
    thins: true,
    recipe: { wall: { part: plantWall } },
  },
  hangingIvy: { title: 'Ivy over an edge', hangs: true, bars: false, recipe: { ivy: { part: hangingStems } } },
  climber: { title: 'Creeper up a wall', hangs: true, bars: false, recipe: { green: { part: wallCreeper } } },
};
