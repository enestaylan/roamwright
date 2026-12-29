/**
 * Horses, and cattle in the old sense of the word, as kinds of creature: their skins from the numbers of breed-families.js.
 *
 * ```js
 * const [far, near] = atOnce(breedSkins(breedKind('cow', { high: 1.2 }, undefined, HOOFED)));
 * ```
 *
 * @level whole
 * @need how finely horses and cattle are built, and the cloth under a saddle nobody chose
 * @module
 */
import { horseWork } from './animal-horse-body.js';
import { HOOFED } from './breed-families.js';
import { cattleSkinsWork } from './cattle-body.js';

/** How finely the near and the far skin of a horse or an ox are made. */
export const BREED_DETAIL = Object.freeze([2, 0]);
/** The colour of a saddle cloth that is not told, sRGB hex. */
export const PLAIN_CLOTH = 0x6a2a26;

/** The family's kinds, as every family gives them to `creature-families.js`. */
export const BREEDS = HOOFED;

const SKINS = {
  *horse({ numbers, coat, tack, options }) {
    const skins = [];
    for (const detail of BREED_DETAIL)
      skins.push(
        yield* horseWork(coat.color, {
          ...{ cloth: tack?.cloth ?? PLAIN_CLOTH, tack: !!tack, build: numbers, detail },
          ...{ marked: coat.seed ?? true, kit: options },
        }),
      );
    return skins.reverse();
  },
  *cattle({ numbers, coat, options }) {
    return (yield* cattleSkinsWork(numbers, BREED_DETAIL, options, { seed: coat.seed, colour: coat.color })).reverse();
  },
};

/**
 * Its far and its near skin, in steps.
 *
 * @param {object} beast What `breedKind` (breeds.js) gives of one of them.
 * @returns {Generator<undefined, [object, object]>} [far, near], as arrays for `geometryOf`.
 */
export const breedSkins = beast => SKINS[beast.family](beast);
