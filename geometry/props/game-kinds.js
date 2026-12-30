/**
 * Indoor games by name. A bowling alley has one ball return between the two approaches.
 *
 * @level whole
 * @module
 */
import { bowlingBall, returnRails } from './ball-return.js';
import { bowlingSize, laneNumbers, lanePair, pinMural, tenpin } from './bowling-lanes.js';

/** Recipes for a games room, as `buildThing` takes them.
 * @type {Object<string, {title:string, takesRoom:Function, barsBy?:string[], recipe:object}>}
 */
export const GAMES = {
  bowlingPair: {
    title: 'Pair of bowling lanes',
    takesRoom: bowlingSize,
    barsBy: ['bed.bars'],
    recipe: {
      bed: { part: lanePair },
      pins: { part: tenpin, on: 'bed.spots' },
      numbers: { part: laneNumbers, on: 'bed.mask' },
      mural: { part: pinMural, on: 'bed.screens' },
    },
  },
  ballReturn: {
    title: 'Twin bowling ball return',
    takesRoom: ({ deep = 2.3 }) => ({ wide: 0.62, deep, high: 0.786 }),
    recipe: { frame: { part: returnRails }, balls: { part: bowlingBall, on: 'frame.cradles' } },
  },
};
