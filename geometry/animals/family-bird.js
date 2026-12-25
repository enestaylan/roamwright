/**
 * Birds as kinds of creature: numbers over the birds of bird-kinds.js and bird-breeds.js.
 *
 * @level whole
 * @module
 */
import { birdWork } from './bird-body.js';
import { BIRD_BREEDS, BIRD_WORDS, birdInCoat, birdKind } from './bird-breeds.js';
import { birdFrame } from './bird-frame.js';
import { BIRD_KINDS } from './bird-kinds.js';

/** What a breed of them may say of itself, and what its numbers come to. @type {Object<string, import('./breed-families.js').BreedFamily>} */
export const BREEDS = {
  bird: {
    kit: { ...BIRD_KINDS, ...BIRD_BREEDS },
    words: [...BIRD_WORDS, 'high', 'coat'],
    numbers: birdKind,
    high: numbers => birdFrame(numbers).stands.height,
    wear: birdInCoat,
  },
};

/**
 * Its lighter and its feathered skin, in steps.
 *
 * @param {object} beast What `breedKind` (breeds.js) gives of one of them.
 * @param {object} beast.numbers Its measures.
 * @returns {Generator<undefined, [object, object]>} [far, near], as arrays for `geometryOf`.
 */
export function* breedSkins({ numbers }) {
  const near = yield* birdWork(numbers, 2);
  return [yield* birdWork(numbers, 1), near];
}
