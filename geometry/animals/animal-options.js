/**
 * What a world may change in the kit's animals: their noise, their coats and what stands for a breed that is not known. Its own breeds are kinds of
 * creature (`defineKind('creature', …)`).
 *
 * ```js
 * const { vnoise } = animalNoise({ seed: 7 });
 * const share = vnoise(1.5, 2.5, 3); // 0 to 1
 * ```
 *
 * @level part
 * @need the beasts of my world shaded by its own noise, or its own breeds given to a builder
 * @module
 */

import { createNoise } from '../../math/numbers/noise.js';
import { toldKind } from '../../runtime/kinds/kinds.js';

/**
 * What a world tells the animal kit about itself, passed as the last argument of the kit's builders, casts and poses. Every
 * field is optional: with none the kit draws its own generic animals.
 * @typedef {object} AnimalKitOptions
 * @property {{ fbm: Function, vnoise: Function }} [noise] Seeded noise (`createNoise` of math/numbers/noise.js) for dappled, mottled and
 *   woolly coats; pass the world's own to repeat its look. Defaults to `createNoise()` (seed 0).
 * @property {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own kinds of creature, where a page has more than one world. Defaults to
 *   those told by `defineKind('creature', …)`.
 * @property {string} [canineFallback] The breed a look whose breed is unknown takes. Defaults to `'streetDog'`.
 * @property {number} [canineGirth] How much a canine figure is scaled up beyond its look's height. Defaults to 1.
 * @property {{ blanket?: number[], rugs?: number[][] }} [camelPack] The colours of a pack camel's blanket and of its rugs, linear
 *   [r, g, b]. Defaults to undyed wool.
 * @property {{ saddleCloth?: number, coat?: number }} [troop] A column's horses: their saddle cloth and their coat (sRGB hex),
 *   which each instance's colour tints. Defaults to a brown cloth on a pale coat.
 */

/** The options of the kit's generic animals: nothing of any world. */
export const NO_ANIMAL_OPTIONS = Object.freeze({});

let generic = null; // the default noise, made the first time an animal without a world's noise needs it

/**
 * The noise an animal's coat is shaded with: the world's, or the generic default.
 * @param {AnimalKitOptions} options
 * @returns {{ fbm: Function, vnoise: Function }}
 */
export function animalNoise(options) {
  return options.noise ?? (generic ??= createNoise());
}

/**
 * The numbers of a breed, whole: a horse's build, an ox's, a dog's. A breed is a name, or an object that is `like` one and says how it differs. A
 * world's own kinds of creature (`defineKind`) are taken by their names, as the kit's rows are.
 *
 * @param {string | { like?: string } | undefined} breed The breed asked for. An object without `like` is whole as it stands.
 * @param {Object<string, object>} kit The kit's rows of that family.
 * @param {AnimalKitOptions} options What the world tells the kit: here its `kinds`.
 * @param {string} fallback The breed for a name neither knows.
 * @param {string[]} [above] The names that led here, so that a kind told in place of the kit's may still be like it.
 * @returns {object} The numbers: the kit's own row, not to be written to, or a new object.
 */
export function numbersOf(breed, kit, options, fallback, above = []) {
  if (typeof breed === 'object') {
    const { like, ...own } = breed;
    // whichever is said last stands, `size` or `high`
    return like ? { ...numbersOf(like, kit, options, fallback, above), ...(own.size && { high: undefined }), ...own } : own;
  }
  const told = above.includes(breed) ? null : toldKind('creature', breed, options.kinds);
  if (told?.breed) {
    const numbers = numbersOf(told.breed, kit, options, fallback, [...above, breed]);
    return told.high ? { ...numbers, high: told.high } : numbers;
  }
  return kit[breed] ?? (breed === fallback ? {} : numbersOf(fallback, kit, options, fallback, above));
}

/**
 * Whether a kind's row says what its body is. One with a cast's or a street's words alone (motion/bodies/cast-kinds.js) leaves the kit's breed of that name as it is.
 *
 * @param {object} [row] The row, as `defineKind` was told it.
 * @returns {boolean} Whether it has a `breed`, a `recipe` or a `build`, or is `like` one that has.
 */
export const hasBody = row => !!(row?.breed || row?.recipe || row?.build || row?.like);

/**
 * What a breed comes from, through all the kinds it is `like`.
 *
 * @param {string | object | undefined} breed The breed, as `numbersOf` takes it.
 * @param {AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ root: string | null, rows: object[] }} `root`, the last name on the way, which no world told: the kit's own row, or a wrong word; null for
 *   numbers that are like none, and for one that comes from a creature of parts the world told. `rows`, those passed on the way, the nearest first: each with a `breed`, a kind's with its `high`
 *   and `coat` too, or what a creature of parts is told by.
 */
export function lineOf(breed, options = NO_ANIMAL_OPTIONS) {
  const rows = [],
    passed = [];
  for (let at = breed; at; ) {
    if (typeof at === 'object') {
      rows.push({ breed: at });
      at = at.like;
      continue;
    }
    const told = passed.includes(at) ? null : toldKind('creature', at, options.kinds);
    if (!hasBody(told)) return { root: at, rows };
    passed.push(at);
    rows.push(told);
    at = told.breed ?? told.like;
  }
  return { root: null, rows };
}

/**
 * What the kits of animals are told of a world that has a list of kinds of its own.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The list.
 * @returns {AnimalKitOptions} The options.
 */
export const kitOf = list => (list ? { kinds: list } : NO_ANIMAL_OPTIONS);

/**
 * A cache of things the kit makes once for each world's options (a model posed for casting, say), so that two worlds on one
 * page never share one: a map from the options to the world's own entries by key.
 * @returns {(options: AnimalKitOptions) => Object<string, any>}
 */
export function cachePerOptions() {
  const caches = new WeakMap();
  return options => {
    let cache = caches.get(options);
    if (!cache) caches.set(options, (cache = {}));
    return cache;
  };
}
