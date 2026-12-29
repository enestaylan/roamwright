/**
 * The recipes of what a camp is pitched from: tents, up and down, a tipi and a yurt, a hearth, meat drying, a cookfire with its pot, a log to sit on, a woodpile, each a row of parts.
 * `pitchCamp` (camp.js) lays a whole one out.
 *
 * @level whole
 * @module
 */
import { cover } from './bound-cloth.js';
import { heapedCloth } from './cloth-parts.js';
import { coals, splayedLegs } from './fire-parts.js';
import { hanging } from './hanging-parts.js';
import { stoneHearth, trunk } from './hearth-parts.js';
import { feltTent } from './plains-tents.js';
import { stones } from './rock-parts.js';
import { strayRopes } from './rope-parts.js';
import { beamHeap } from './ruin-parts.js';
import { firewood } from './small-parts.js';
import { FIRE, STREET } from './street-kinds.js';

/**
 * Tents, the fire with what it burns and cooks on, logs to sit on and to chop on: whatever `pitchCamp` sets out.
 * @type {Object<string, { title: string, usual?: object, recipe: object, flame?: object }>}
 */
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
  // what a camp leaves that burnt what it could not carry: a rag of canvas, the stubs of its poles, black clods about them
  burntTent: {
    title: 'What is left of a burnt tent',
    usual: { wide: 1.5, deep: 1.1 },
    recipe: {
      canvas: { part: heapedCloth, high: 0.16, full: 1.2, cloth: 0x695644 },
      poles: { part: beamHeap, count: 3, long: 1.3, thick: 0.08, wide: 1.6, raised: 0.34, charred: 0.7, wood: 0x5a4632 },
      clods: { part: stones, wide: 4.2, deep: 4.2, count: 7, least: 0.08, most: 0.3, made: 'field', stone: 0x493c32, tall: 0.5 },
    },
  },
  hearth: { title: 'Hearth', flame: FIRE, recipe: { hearth: { part: stoneHearth } } },
  cookfire: STREET.cookfire,
  logSeat: STREET.logSeat,
  choppingBlock: { title: 'Chopping block', usual: { long: 0.5, thick: 0.55 }, recipe: { block: { part: trunk, upright: true } } },
  ashes: { title: 'Ashes of a fire', recipe: { heap: { part: coals, wide: 1, heap: 0.05, count: 16, lit: false } } },
  woodpile: { title: 'Woodpile', usual: { wide: 1.1, deep: 1.7 }, recipe: { logs: { part: firewood, count: 26, thick: 0.2 } } },
};
