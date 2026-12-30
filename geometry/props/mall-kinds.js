/**
 * The recipes of what a shopping centre has before it and along its streets: the glass gable over its doors, a screen of mesh, its sign on the roof, its lamps, its water and the boxes with its makers' names.
 *
 * @level whole
 * @module
 */
import { archFrame, archSize, piercedBadge, radialLetters } from './arch-sign.js';
import { archingLeaves } from './house-plant.js';
import { lanternBody } from './light-parts.js';
import { castPost, forkedLamp, litBox, waterRun } from './mall-street-parts.js';
import { gableCanopy, meshScreen, petalBadge, roofSignFrame } from './steel-front-parts.js';
import { letterRow } from './stroke-letters.js';

const letters = (on, more) => ({ part: letterRow, on, text: 'A', stroke: 0.2, out: 0.06, ...more });

/**
 * The recipes of a shopping centre's front and streets, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, bars?: boolean, barsBy?: string | string[], takesRoom?: Function, flame?: object, recipe: object }>}
 */
export const MALL = {
  archSign: {
    title: 'Name on a steel arch',
    takesRoom: options => {
      const { wide, high, deep } = archSize(options);
      return {
        wide,
        high,
        deep: deep + Math.max(options.name?.out ?? options.out ?? 0.06, options.badge?.thick ?? options.thick ?? 0.045),
        back: 0,
      };
    },
    bars: false,
    recipe: { frame: { part: archFrame }, name: { part: radialLetters, on: 'frame.name' }, badge: { part: piercedBadge, on: 'frame.hub' } },
  },
  gableCanopy: {
    title: 'Glass gable over an entrance',
    takesRoom: ({ wide = 14, deep = 6, eaves = 8, rise = 2.6, post = 0.42 }) => ({ wide: wide + post, deep, high: eaves + rise, back: 0 }),
    barsBy: ['canopy.bars'],
    recipe: { canopy: { part: gableCanopy } },
  },
  meshScreen: {
    title: 'Screen of steel mesh',
    takesRoom: ({ wide = 24, out = 0.9, high = 5 }) => ({ wide: wide + 0.08, deep: out + 0.2, high, back: 0 }),
    bars: false,
    recipe: { screen: { part: meshScreen } },
  },
  roofSign: {
    title: 'Sign on a roof',
    takesRoom: ({ wide = 18, deep = 1.4, high = 2.6, legs = 1.2 }) => ({ wide, deep: deep + 0.2, back: deep + 0.05, high: high + legs }),
    bars: false,
    recipe: {
      frame: { part: roofSignFrame },
      first: letters('frame.first', { high: 1.35, fit: 8.6, color: 0xe8c23a, of: 'polished' }),
      second: letters('frame.second', { high: 1.35, fit: 7.4, color: 0x4f9a48, of: 'polished' }),
    },
  },
  petalBadge: { title: 'Badge of petals', hangs: true, bars: false, recipe: { badge: { part: petalBadge } } },
  forkedLamp: {
    title: 'Pair of leaning lamps',
    takesRoom: ({ foot = 0.5, high = 5 }) => ({ wide: foot, deep: foot * 0.72, high }),
    flame: { size: 0.02, light: 0.8, tint: [0.94, 0.97, 1] },
    recipe: { poles: { part: forkedLamp } },
  },
  castLamp: {
    title: 'Street lamp of cast iron',
    takesRoom: ({ high = 3 }) => ({ wide: 0.5, deep: 0.5, high: high + 0.8 }),
    flame: { size: 0.02, light: 0.7, tint: [1, 0.74, 0.42] },
    recipe: {
      post: { part: castPost },
      lantern: { part: lanternBody, on: 'post.top', wide: 0.34, high: 0.72, sides: 6, color: 0x1f2422 },
    },
  },
  waterRun: {
    title: 'Channel of water with islands',
    takesRoom: ({ wide = 2.4 }) => ({ wide: 1, deep: wide, high: 0.4 }),
    barsBy: ['run.bars'],
    recipe: {
      run: { part: waterRun },
      tufts: { part: archingLeaves, on: 'run.plants', wide: 0.8, high: 0.5, leaves: 14 },
    },
  },
  litBox: {
    title: 'Lit box with a name',
    takesRoom: ({ wide = 1.6, deep = 0.14, high = 0.7 }) => ({ wide, deep, high, back: 0 }),
    bars: false,
    recipe: {
      box: { part: litBox },
      name: letters('box.face', { high: 0.3, fit: 1.36, stroke: 0.17, out: 0, of: 'cloth', color: 0x202224 }),
    },
  },
};
