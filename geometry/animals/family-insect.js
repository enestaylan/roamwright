/**
 * Insects, spiders and crabs as kinds of creature: numbers over the bodies of insect-kinds.js.
 *
 * @level whole
 * @module
 */
import { INSECT_BREEDS, INSECT_WORDS, insectInCoat, insectKind } from './insect-kinds.js';

/** What a breed of them may say of itself, and what its numbers come to. @type {Object<string, import('./breed-families.js').BreedFamily>} */
export const BREEDS = {
  insect: { kit: INSECT_BREEDS, words: [...INSECT_WORDS, 'coat'], numbers: insectKind, high: ({ long }) => 0.4 * long, wear: insectInCoat },
};

/**
 * None: it is moved as it is drawn and has no bones.
 *
 * @param {object} _beast What `breedKind` (breeds.js) gives of one of them.
 * @returns {Generator<undefined, [object, object] | null>} [far, near], as arrays for `geometryOf`.
 */
export function* breedSkins(_beast) {
  return null;
}
