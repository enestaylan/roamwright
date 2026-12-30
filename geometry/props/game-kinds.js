/**
 * Indoor games by name. A bowling alley has one ball return between the two approaches.
 *
 * @level whole
 * @module
 */
import { bowlingBall, returnRails } from './ball-return.js';
import { BALL_DIAMETER, billiardBalls, billiardBed, cueStick } from './billiards.js';
import { bowlingSize, laneNumbers, lanePair, pinMural, tenpin } from './bowling-lanes.js';
import { legs } from './furniture-parts.js';

const WALNUT = 0x4b281e;

const table = (title, game, wide, deep, high, count, felt) => ({
  title,
  usual: { wide, deep, high, felt, wood: WALNUT },
  takesRoom: ({ wide, deep, high, balls, shots }) => ({
    wide,
    deep,
    high: high + (balls === null || shots?.length === 0 ? 0.048 : BALL_DIAMETER[game]),
  }),
  recipe: {
    base: { part: legs, shape: 'turned', leg: 0.176, legs: count, rails: 'none', inset: 0.09, apron: 0.14, thick: 0.12 },
    bed: { part: billiardBed, on: 'base.top', pockets: game !== 'carom' },
    balls: { part: billiardBalls, on: 'bed.cloth', game },
    cue: { part: cueStick, on: 'bed.rest' },
  },
});

/** Recipes for a games room, as `buildThing` takes them.
 * @type {Object<string, {title:string, takesRoom:Function, barsBy?:string[], recipe:object}>}
 */
export const GAMES = {
  poolTable: table('Pool table', 'pool', 2.84, 1.57, 0.78, 6, 0x146947),
  snookerTable: table('Snooker table', 'snooker', 3.869, 2.078, 0.81, 8, 0x248232),
  caromTable: table('Carom table', 'carom', 3.14, 1.72, 0.78, 6, 0x456396),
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
