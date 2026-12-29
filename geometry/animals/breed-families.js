/**
 * The families of beasts that are bred from numbers on one body, and what a breed of one comes to: horses (horse-breeds.js) and cattle in the old sense of the
 * word, sheep, goats and camels with them (cattle-breeds.js). Dogs and their kin are a third (breeds.js), apart so that a page with a herd of cows need not load them.
 *
 * ```js
 * const { family, high } = breedIn(HOOFED, 'horse');
 * ```
 *
 * @level part
 * @need to know whether a name is a horse, a cow or a dog, and how tall it is
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { NO_ANIMAL_OPTIONS, lineOf } from './animal-options.js';
import { CATTLE_BUILDS, CATTLE_WORDS, cattleBuild } from './cattle-breeds.js';
import { KINDS } from './cattle-kinds.js';
import { HORSE_BUILDS, HORSE_COATS, HORSE_WORDS, WITHERS, horseBuild } from './horse-breeds.js';

/**
 * @typedef {object} BreedFamily
 * @property {Object<string, object>} kit The kit's own rows.
 * @property {string[]} words What a breed may say of itself.
 * @property {(breed: string | object, options: object) => object} numbers A breed's numbers, whole.
 * @property {(numbers: object, root: string) => number} high Metres to the withers of such numbers, of a breed that comes from the row `root`.
 * @property {(root: string) => object | undefined} [coat] The coat of the row `root`, where none is asked for.
 * @property {(numbers: object, coat?: object) => object} [wear] Those numbers in a coat of its own, where its colours are among them.
 * @property {boolean} [plain] Whether numbers that are like no breed are of this family.
 */

/** The hoofed ones, by name. @type {Object<string, BreedFamily>} */
export const HOOFED = {
  horse: {
    kit: HORSE_BUILDS,
    words: HORSE_WORDS,
    numbers: horseBuild,
    high: ({ size }) => WITHERS * size,
    coat: root => ({ color: HORSE_COATS[root] }),
  },
  cattle: { kit: CATTLE_BUILDS, words: CATTLE_WORDS, numbers: cattleBuild, high: ({ kind, size }) => KINDS[kind].metres * size },
};

/**
 * What a breed comes to, by its name and what this one is told.
 *
 * @param {Object<string, BreedFamily>} families The families it may be of, by name.
 * @param {string} name Its name: a kit's row, or a kind told by `defineKind('creature', …)`.
 * @param {object} [options]
 * @param {{ breed?: string | object, high?: number, coat?: object }} [options.told] What this one is told over its kind: numbers, metres to the withers, coat.
 * @param {number} [options.size=1] Its size against its kind's.
 * @param {import('./animal-options.js').AnimalKitOptions} [options.kit] What the world tells the kit.
 * @returns {{ family: string, build: string | object, numbers: object, high: number, coat: object } | null} `family`, its name; `build`, what the kit's builders take:
 *   the name itself where nothing is told over it; `numbers`, whole; null if it is of none of these families. Throws at a word its family does not know.
 */
export function breedIn(families, name, { told, size = 1, kit = NO_ANIMAL_OPTIONS } = {}) {
  const asked = typeof told?.breed === 'string' ? { like: told.breed } : told?.breed,
    breed = asked || told?.high ? { like: name, ...asked, ...(told.high && { high: told.high }) } : name,
    { root, rows } = lineOf(breed, kit),
    found = Object.entries(families).find(([, { kit: known, plain }]) =>
      root === null ? plain && rows.at(-1)?.breed : Object.hasOwn(known, root),
    );
  if (!found) return null;
  const [family, { words, numbers: wholeOf, high, coat }] = found;
  for (const { breed: own } of rows)
    if (typeof own === 'object')
      for (const word in own)
        if (word !== 'like' && !words.includes(word))
          throw new Error(`A breed has no "${word}". Did you mean "${nearestWord(word, words)}"?`);
  const plain = wholeOf(breed, kit),
    numbers = size === 1 ? plain : { ...plain, size: (plain.size ?? 1) * size };
  return {
    family,
    build: breed === name && size === 1 ? name : numbers,
    numbers,
    high: high(numbers, root),
    coat: Object.assign({}, coat?.(root), ...rows.map(row => row.coat).reverse(), told?.coat),
  };
}
