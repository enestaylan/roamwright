/**
 * The recipes of what gives a hall of several storeys its shape: a wall with round heads in tiers, a tall window, a skylight, the edge of a gallery and a round
 * stair; each may be set down by its name in a plan.
 *
 * @level whole
 * @module
 */
import { barrelSkylight, edgeRail, piercedWall } from './hall-parts.js';
import { roundStair } from './round-stair.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean, takesRoom?: Function }>} By name, as `buildThing` takes them. */
export const HALL_SHAPES = {
  piercedWall: { title: 'Wall with openings in tiers', recipe: { wall: { part: piercedWall } } },
  tallWindow: {
    title: 'Tall window with a round head',
    usual: { wide: 3, high: 6 },
    recipe: { wall: { part: piercedWall, across: 1, thick: 0.35, tiers: [{ foot: 0.6, high: 5, wide: 2.2 }], bars: [4, 8] } },
  },
  barrelSkylight: { title: 'Skylight', bars: false, recipe: { roof: { part: barrelSkylight } } },
  galleryEdge: { title: 'Edge of a gallery', recipe: { edge: { part: edgeRail, handOf: 'wood' } } },
  roundStair: {
    title: 'Round stair with solid sides',
    takesRoom: ({ well = 0.6, wide = 1.2, high = 3.5 }) => ({ wide: (well + wide) * 2 + 0.2, deep: (well + wide) * 2 + 0.2, high }),
    recipe: { stair: { part: roundStair } },
  },
};
