/**
 * The recipes of what a camp is pitched from: tents, a hearth, a cookfire with its pot, a log to sit on, a woodpile, each a row of parts.
 * `pitchCamp` (camp.js) lays a whole one out.
 *
 * @level whole
 * @module
 */
import { stoneHearth, trunk } from './hearth-parts.js';
import { firewood } from './small-parts.js';
import { FIRE, STREET } from './street-kinds.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object, flame?: object }>} Tents, the fire with what it burns and cooks on, logs to sit on and to chop on: whatever `pitchCamp` sets out. */
export const CAMP = {
  ridgeTent: STREET.ridgeTent,
  wallTent: STREET.wallTent,
  hearth: { title: 'Hearth', flame: FIRE, recipe: { hearth: { part: stoneHearth } } },
  cookfire: STREET.cookfire,
  logSeat: STREET.logSeat,
  choppingBlock: { title: 'Chopping block', usual: { long: 0.5, thick: 0.55 }, recipe: { block: { part: trunk, upright: true } } },
  woodpile: { title: 'Woodpile', usual: { wide: 1.1, deep: 1.7 }, recipe: { logs: { part: firewood, count: 26, thick: 0.2 } } },
};
