/**
 * Fishes as kinds of creature: numbers over the forms of fish-kinds.js.
 *
 * @level whole
 * @module
 */
import { fishWork } from './fish-body.js';
import { FISH_BREEDS, FISH_WORDS, fishColours, fishKind } from './fish-kinds.js';

/** What a breed of them may say of itself, and what its numbers come to. @type {Object<string, import('./breed-families.js').BreedFamily>} */
export const BREEDS = {
  fish: {
    kit: FISH_BREEDS,
    words: [...FISH_WORDS, 'coat'],
    numbers: fishKind,
    high: ({ form, long }) => 0.5 * long * Math.max(...form.sections.map(([, , up, down]) => up + down)),
    wear: (numbers, coat) => ({ ...numbers, colours: { ...numbers.colours, ...fishColours(coat) } }),
  },
};

/**
 * Its far and its near skin, in steps; null for a small one, which is bent as it is drawn and has no skin on bones.
 *
 * @param {object} beast What `breedKind` (breeds.js) gives of one of them.
 * @param {object} beast.numbers Its form, its colours, and whether it is `small`.
 * @returns {Generator<undefined, [object, object] | null>} [far, near], as arrays for `geometryOf`.
 */
export function* breedSkins({ numbers: { form, colours, small } }) {
  return small ? null : yield* fishWork(form, colours);
}
