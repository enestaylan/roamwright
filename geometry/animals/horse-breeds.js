/**
 * The breeds of horses, mules and asses, as numbers on one skeleton (animal-horse-body.js).
 *
 * ```js
 * const cob = horseBuild({ like: 'draughtHorse', size: 0.9 });
 * ```
 *
 * @level part
 * @need a pony, a draught horse, a mule or an ass, or a breed of my own between them
 * @module
 */
import { NO_ANIMAL_OPTIONS, numbersOf } from './animal-options.js';

/** How high a riding horse stands at its withers, metres: a build's `size` is against it. */
export const WITHERS = 1.5;

// Lengths in withers heights. size: against a riding horse, or `high`, metres to its withers, in place of it; girth, bone: the barrel's and the legs' thickness; neck: [length,
// thickness, carriage 0 level to 1 upright]; head, ear: their size; mane, tail: the hair's length; feather: hair at the heels; a mule
// also has chest: the breast's width against a horse's; upright: a short mane standing up off the crest; tuft: a thin tail with its
// long hair only below; mealy: pale points (muzzle, eyes, belly); face: how its skull differs from a riding horse's (horse-skull.js).
/** The horse builds the kit knows, by name: `horse` (a riding horse), `fineHorse`, `draughtHorse`, `mule`, `pack mule` and `ass`; a world tells its own
 * with `defineKind('creature', …)`, each `like` one of these. A build may give the mane and tail
 * an sRGB `hairColour`, omit the saddle and cloth with `seatless`, and hang the stirrups on `leathers` longer or shorter than a
 * person's (1). One that is `packed` carries a load on a wooden saddle (cattle-pack.js). These trappings are only built when requested. `withered`, 0 to 1, is a horse long dead: its
 * ribs, spine and hips stand out of a split hide, sinew shows on its legs and its eye sockets are empty. */
export const HORSE_BUILDS = {
  horse: { size: 1, girth: 1, bone: 1, neck: [1, 1, 0.52], head: 1, ear: 1.15, mane: 1, tail: 1, feather: 0 },
  fineHorse: {
    ...{ size: 1.05, girth: 0.94, bone: 0.9, neck: [1.08, 0.9, 0.72], head: 0.95, ear: 1.1, mane: 0.9, tail: 1.1, feather: 0 },
    face: { profile: -0.55, muzzle: -0.08, brow: 0.05, dry: 0.7 },
  },
  draughtHorse: {
    ...{ size: 1.08, girth: 1.22, bone: 1.4, neck: [0.95, 1.32, 0.48], head: 1.1, ear: 1.1, mane: 1.25, tail: 1, feather: 1.3 },
    face: { profile: 1, jowl: 0.12, muzzle: 0.12, dry: -0.5 },
  },
  mule: {
    ...{ size: 0.9, girth: 0.94, bone: 0.92, neck: [0.95, 0.92, 0.42], head: 1.12, ear: 2.1, mane: 1, tail: 0.85, feather: 0 },
    ...{ chest: 0.84, upright: 1, tuft: 1, mealy: 1 },
    face: { profile: 0.45, jowl: -0.08, muzzle: 0.04, brow: -0.04, dry: 0 },
  },
  ass: {
    ...{ size: 0.76, girth: 0.93, bone: 0.86, neck: [0.9, 0.88, 0.38], head: 1.12, ear: 2.6, mane: 0.85, tail: 0.75, feather: 0 },
    ...{ chest: 0.84, upright: 1, tuft: 1, mealy: 1 },
    face: { profile: 0.15, jowl: 0.08, muzzle: 0.1, brow: 0.06, dry: -0.3 },
  },
};
HORSE_BUILDS['pack mule'] = { ...HORSE_BUILDS.mule, packed: true };

/** What a build may say of itself. */
export const HORSE_WORDS = [...Object.keys(HORSE_BUILDS.mule), 'hairColour', 'seatless', 'leathers', 'withered', 'packed', 'high'];

/** The coat of each build where none is asked for, sRGB hex. */
export const HORSE_COATS = {
  horse: 0x6a4630,
  fineHorse: 0x5c3420,
  draughtHorse: 0x4a3628,
  mule: 0x5a4636,
  'pack mule': 0x5a4636,
  ass: 0x8a8076,
};

/**
 * The numbers of a horse's build, whole (`numbersOf`): for a name nobody knows, a riding horse's.
 * @param {string | object} build Its name, or an object `like` a build that says how this one differs.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @returns {object} The numbers, not to be written to.
 */
export function horseBuild(build, options = NO_ANIMAL_OPTIONS) {
  const numbers = numbersOf(build, HORSE_BUILDS, options, 'horse');
  return numbers.high ? { ...numbers, size: numbers.high / WITHERS, high: undefined } : numbers;
}
