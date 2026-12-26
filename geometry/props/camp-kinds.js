/**
 * The recipes of what a camp is pitched from: tents, up and down, a tipi and a yurt, a hearth, meat drying, a cookfire with its pot, a log to sit on, a woodpile, each a row of parts.
 * `pitchCamp` (camp.js) lays a whole one out.
 *
 * @level whole
 * @module
 */
import { cover } from './bound-cloth.js';
import { splayedLegs } from './fire-parts.js';
import { hanging } from './hanging-parts.js';
import { stoneHearth, trunk } from './hearth-parts.js';
import { feltTent, poleTent } from './plains-tents.js';
import { stones } from './rock-parts.js';
import { strayRopes } from './rope-parts.js';
import { beamHeap } from './ruin-parts.js';
import { firewood } from './small-parts.js';
import { FIRE, STREET } from './street-kinds.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object, flame?: object }>} Tents, the fire with what it burns and cooks on, logs to sit on and to chop on: whatever `pitchCamp` sets out. */
export const CAMP = {
  ridgeTent: STREET.ridgeTent,
  tipi: STREET.tipi,
  domeTent: STREET.domeTent,
  wallTent: STREET.wallTent,
  fallenTent: {
    title: 'Tent knocked flat',
    usual: { wide: 2.1, deep: 1.6, cloth: 0xb1a083, wood: 0x6b5137 },
    recipe: {
      poles: { part: beamHeap, count: 3, long: 2.6, thick: 0.065, raised: 0.55, charred: 0 },
      canvas: { part: cover, over: 0.12, hangs: 0.12, splay: 3, lumps: 0.42, folds: 1.4, uneven: 0.5 },
      ropes: { part: strayRopes },
    },
  },
  tipi: {
    title: 'Tent of hides on long poles',
    usual: { wide: 5.4 },
    recipe: {
      tent: { part: poleTent },
      stones: { part: stones, lay: 'ring', count: 13, least: 0.35, most: 0.7, sunk: 0.15, stone: 0x8a7e6a },
    },
  },
  yurt: { title: 'Round tent of felt', recipe: { tent: { part: feltTent } } },
  poleTripod: {
    title: 'Three poles tied at their heads',
    usual: { wide: 1.9, high: 2.3 },
    recipe: { legs: { part: splayedLegs, head: 0.12, thick: 0.06, tie: 0, of: 'wood', color: 0x5a4630, hangs: 0.3 } },
  },
  meatTripod: {
    title: 'Meat hung to dry from three poles',
    usual: { wide: 1.9, high: 2.3 },
    recipe: {
      legs: { part: splayedLegs, head: 0.12, thick: 0.06, tie: 0, of: 'wood', color: 0x5a4630, hangs: 0.3 },
      meat: {
        part: hanging,
        on: 'legs.hung',
        wide: 0.55,
        long: 0.85,
        hem: 'tongued',
        cut: 0.88,
        tongues: 6,
        folds: 2,
        deep: 0.12,
        cloth: 0x6f3024,
        weight: 0.1,
      },
    },
  },
  hearth: { title: 'Hearth', flame: FIRE, recipe: { hearth: { part: stoneHearth } } },
  cookfire: STREET.cookfire,
  logSeat: STREET.logSeat,
  choppingBlock: { title: 'Chopping block', usual: { long: 0.5, thick: 0.55 }, recipe: { block: { part: trunk, upright: true } } },
  woodpile: { title: 'Woodpile', usual: { wide: 1.1, deep: 1.7 }, recipe: { logs: { part: firewood, count: 26, thick: 0.2 } } },
};
