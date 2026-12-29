/**
 * The heads a creature of parts may be given by name (`head` of creature-parts.js): each a table whose lines are shares of its length, so that any size and any
 * proportions come from one of them.
 *
 * @level part
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { DRAKE } from './drake-build.js';
import { GRAZER_HEAD } from './grazer-head.js';
import { SAURIAN_HEAD } from './saurian-builds.js';
import { reshapeHead } from './saurian-head.js';

/**
 * A grazer's soft muzzle, and the jaws of reptiles, from the heavy skull of a great hunter to a snake's.
 * @type {Readonly<Object<string, import('./beast-skull.js').BeastHead>>}
 */
export const HEADS = Object.freeze({
  grazer: GRAZER_HEAD,
  reptile: SAURIAN_HEAD,
  dragon: DRAKE.head,
  crocodile: reshapeHead(SAURIAN_HEAD, {
    wide: 0.86,
    deep: 0.6,
    snout: 1.35,
    eye: 0.8,
    slope: 0.03,
    fangs: { upper: 18, lower: 16, long: 0.075, thick: 0.014, uneven: 0.8, bared: 0.75 },
  }),
  snake: reshapeHead(SAURIAN_HEAD, {
    wide: 0.98,
    deep: 0.72,
    snout: 0.82,
    eye: 1.15,
    slope: 0.04,
    fangs: { upper: 3, lower: 0, long: 0.075, thick: 0.009, uneven: 0, from: 0.8, bared: 0 },
  }),
  lizard: reshapeHead(SAURIAN_HEAD, {
    wide: 0.84,
    deep: 0.74,
    snout: 0.95,
    eye: 1.1,
    slope: 0.08,
    fangs: { upper: 14, lower: 12, long: 0.04, thick: 0.008, uneven: 0.3, bared: 0 },
  }),
});

/**
 * The table of a head.
 *
 * @param {string | import('./beast-skull.js').BeastHead} head A name of `HEADS`, or a table of a world's own.
 * @returns {import('./beast-skull.js').BeastHead} The table.
 */
export function headTable(head) {
  if (typeof head !== 'string') return head;
  if (!Object.hasOwn(HEADS, head)) throw new Error(`There is no head "${head}". Did you mean "${nearestWord(head, Object.keys(HEADS))}"?`);
  return HEADS[head];
}
