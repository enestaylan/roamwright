/**
 * What a creature told as a breed comes to: numbers over a body that was measured in life, so that a new one says only how it differs from one that is there. Which bodies
 * there are, and what each may be told, is in the modules of the families (creature-families.js).
 *
 * ```js
 * const { family, high, coat } = breedKind('cow', { high: 1.2 }, undefined, HOOFED);
 * ```
 *
 * @level whole
 * @need a breed of horse, dog or bird told as what differs from one that is there
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { NO_ANIMAL_OPTIONS } from './animal-options.js';
import { breedIn } from './breed-families.js';
import { familyFor } from './creature-names.js';

/** What one of a breed may be told, beside its kind. */
const TOLD = ['breed', 'high', 'coat', 'tack'];

/**
 * What the kits of animals take to build one of a breed.
 *
 * @param {string} kind The kind's name: a row of the family's, or one told with a `breed`: a breed's name, or numbers over the one that `like` names; `high`, metres to
 *   the withers; and its `coat`, sRGB hex: `color`, and for a dog and its kin `back` and `belly`.
 * @param {object | undefined} told What this one is told: the same three; for a bird its `coat` by the parts of its plumage (`birdInCoat`), for a fish by `fishColours`, for an
 *   insect by `insectInCoat`; for a horse or cattle `coat.seed`, a number that picks its markings and its shade; and for a horse `tack`, its saddle and bridle:
 *   `{ cloth: 0x6a2a26 }`, the colour of the saddle cloth.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit, its `kinds` with it.
 * @param {Object<string, import('./breed-families.js').BreedFamily>} families The families it may be of: `CANINES`, `HOOFED`, `BIRDS`, `FISHES`, `INSECTS`.
 * @returns {{ family: string, numbers: object, high: number, coat: object, tack: object | null, options: import('./animal-options.js').AnimalKitOptions }} `family`, its name
 *   in `families`; its `numbers`, whole; and what its family's `body` makes of them.
 */
export function breedKind(kind, told, options = NO_ANIMAL_OPTIONS, families) {
  for (const word in told)
    if (!TOLD.includes(word)) throw new Error(`A breed is told no "${word}". Did you mean "${nearestWord(word, TOLD)}"?`);
  const found = breedIn(families, kind, { told, kit: options });
  if (!found)
    throw new Error(`"${kind}" is ${familyFor(kind, options)}, and here a breed of ${Object.keys(families).join(', ')} was asked for`);
  const { family, high, coat } = found,
    { wear, body } = families[family],
    { high: _, ...numbers } = wear ? wear(found.numbers, told?.coat) : found.numbers;
  return { family, numbers, high, coat, tack: told?.tack ?? null, options, ...body?.({ numbers, high, coat }) };
}
