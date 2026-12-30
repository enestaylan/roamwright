/**
 * Dogs and their kin, cats and bears with them, as kinds of creature: numbers over the bodies of animal-canine-breeds.js.
 *
 * ```js
 * const families = Object.keys(BREEDS);
 * const [far, near] = atOnce(breedSkins(breedKind('wolf', undefined, undefined, BREEDS)));
 * ```
 *
 * @level whole
 * @need which dogs, cats and bears the engine can make
 * @module
 */
import { CANINE_BASE, CANINE_BREEDS } from './animal-canine-breeds.js';
import { numbersOf } from './animal-options.js';
import { WITHERS, canineWork } from './canine-body.js';

/** Those that stand in a scene by their name alone. `high` is metres to the withers. */
const ROWS = {
  wolf: { title: 'wolf', breed: 'wolf', high: 0.8, coat: { color: 0x8a7a64, back: 0x3a322a, belly: 0xc8bca4 } },
  jackal: { title: 'jackal', breed: 'jackal', high: 0.42, coat: { color: 0xa8875a, back: 0x4a3c2c, belly: 0xd8c8a8 } },
  arcticFox: { title: 'arctic fox', breed: 'arcticFox', high: 0.28, coat: { color: 0xe4e0d6, back: 0xb8b2a6, belly: 0xf0ece4 } },
  redFox: { title: 'red fox', breed: 'redFox', high: 0.38, coat: { color: 0xa8562a, back: 0x5a3018, belly: 0xe8dccc } },
  hound: { title: 'scent hound', breed: 'hound', high: 0.62, coat: { color: 0x9a6438, back: 0x2c2420, belly: 0xe0d0b4 } },
  mastiff: { title: 'mastiff', breed: 'mastiff', high: 0.76, coat: { color: 0x9c7a4e, back: 0x4a3a28, belly: 0xc4a87c } },
  lapdog: { title: 'lapdog', breed: 'lapdog', high: 0.26, coat: { color: 0xc8b498, back: 0x8a745c, belly: 0xe0d4c0 } },
  streetDog: { title: 'street dog', breed: 'streetDog', high: 0.52, coat: { color: 0x8c6e4c, back: 0x3e3024, belly: 0xc8b494 } },
  terrier: { title: 'terrier', breed: 'terrier', high: 0.34, coat: { color: 0x9a7c58, back: 0x3c3228, belly: 0xc8b498 } },
  cat: { title: 'house cat', breed: 'cat', high: 0.25, coat: { color: 0x8a7258, back: 0x2e2620, belly: 0xc4b49c } },
  panther: { title: 'black leopard', breed: 'panther', high: 0.62, coat: { color: 0x1c1a1a, back: 0x100f0f, belly: 0x282524 } },
  tiger: { title: 'tiger', breed: 'tiger', high: 0.95, coat: { color: 0xb8702c, back: 0x1a1410, belly: 0xe8dcc8 } },
  lioness: { title: 'lioness', breed: 'lioness', high: 1.0, coat: { color: 0xb08a56, back: 0x7a5c38, belly: 0xd8c4a0 } },
  bear: { title: 'brown bear', breed: 'bear', high: 1.05, coat: { color: 0x5a4028, back: 0x33241a, belly: 0x6a5038 } },
};

/** What a breed of them may say of itself, and what its numbers come to. @type {Object<string, import('./breed-families.js').BreedFamily>} */
export const BREEDS = {
  canine: {
    kit: CANINE_BREEDS,
    words: Object.keys(CANINE_BASE),
    numbers: (breed, options) => numbersOf(breed, CANINE_BREEDS, options, 'streetDog'),
    high: ({ high }, root) => high ?? ROWS[root]?.high ?? 0.5,
    coat: root => ROWS[root]?.coat,
    plain: true,
    // its look, as `canineWork` takes it
    body({ numbers, high, coat }) {
      if (typeof numbers.ear === 'string')
        throw new Error(`A breed's ear is a row of CANINE_EARS (geometry/animals/canine-ears.js), not the name "${numbers.ear}".`);
      return { look: { breed: numbers, h: high / WITHERS, c1: coat.color, c2: coat.back, c3: coat.belly } };
    },
  },
};

/**
 * Its far and its near skin, in steps.
 *
 * @param {object} beast What `breedKind` (breeds.js) gives of one of them.
 * @param {object} beast.look What `canineWork` takes. @param {object} beast.options The world's kit.
 * @returns {Generator<undefined, [object, object]>} [far, near], as arrays for `geometryOf`.
 */
export const breedSkins = ({ look, options }) => canineWork(look, undefined, options);
