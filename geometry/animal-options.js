import { createNoise } from '../math/noise.js';

/**
 * What a world tells the animal kit about itself, passed as the last argument of the kit's builders, casts and poses. Every
 * field is optional: with none the kit draws its own generic animals.
 * @typedef {object} AnimalKitOptions
 * @property {{ fbm: Function, vnoise: Function }} [noise] Seeded noise (`createNoise` of math/noise.js) for dappled, mottled and
 *   woolly coats; pass the world's own to repeat its look. Defaults to `createNoise()` (seed 0).
 * @property {Object<string, object>} [horseBuilds] Horse builds of the world's own by name, beside `HORSE_BUILDS`.
 * @property {Object<string, object>} [cattleBuilds] Cattle builds of the world's own by name, beside `CATTLE_BUILDS`; a row may
 *   carry its own coat, fur and grazing bend (see `CATTLE_BUILDS`).
 * @property {Object<string, object>} [canineBreeds] Canine breeds of the world's own by name, beside `CANINE_BREEDS`.
 * @property {string} [canineFallback] The breed a look whose breed is unknown takes. Defaults to `'cur'`.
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
 * A row of a table of presets by name: the world's own row if it has one, else the kit's; for a name neither knows, the
 * `fallback` row, again the world's before the kit's.
 * @param {string} name The preset asked for.
 * @param {Object<string, object> | undefined} own The world's own rows.
 * @param {Object<string, object>} kit The kit's rows.
 * @param {string} fallback The row for a name neither knows.
 */
export function presetOf(name, own, kit, fallback) {
  return own?.[name] || kit[name] || own?.[fallback] || kit[fallback];
}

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
