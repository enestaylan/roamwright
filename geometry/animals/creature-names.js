/**
 * The names of the engine's own creatures by their family, and which family a kind is of that a world told: all that has to be known of a creature before the body of its
 * family is loaded (creature-families.js), so that a page with a horse has no fish in it.
 *
 * ```js
 * import { familyOf } from 'roamwright/geometry/animals/creature-names.js';
 *
 * familyOf('hawk'); // 'bird'; null for a name that is nobody's
 * ```
 *
 * @level part
 * @need which kind of body a creature's name stands for
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { kindOf, toldKind } from '../../runtime/kinds/kinds.js';
import { NO_ANIMAL_OPTIONS, hasBody, lineOf } from './animal-options.js';

/** The engine's own kinds, by the family each is made as. */
export const CREATURE_NAMES = Object.freeze({
  canine: [
    'wolf',
    'jackal',
    'arcticFox',
    'redFox',
    'hound',
    'mastiff',
    'lapdog',
    'streetDog',
    'terrier',
    'cat',
    'panther',
    'tiger',
    'lioness',
    'bear',
  ],
  hoofed: [
    ...['horse', 'fineHorse', 'draughtHorse', 'mule', 'pack mule', 'ass'],
    ...['cow', 'ox', 'sheep', 'goat', 'reindeer', 'bison', 'camel', 'pack camel'],
  ],
  bird: [
    'raven',
    'crow',
    'hooded crow',
    'gull',
    'vulture',
    'condor',
    'pigeon',
    'starling',
    'hen',
    'sparrow',
    'swallow',
    'duck',
    'goose',
    'hawk',
    'stork',
    'owl',
    'bonelli',
    'eagle',
  ],
  fish: ['catfish', 'shark', 'herring', 'trout', 'carp', 'eelCatfish'],
  insect: ['fly', 'wasp', 'moth', 'butterfly', 'dragonfly', 'ant', 'beetle', 'spider', 'crab', 'bee', 'horsefly'],
  limbed: [
    ...['grazer', 'prowler', 'sixHanded'],
    ...['drake', 'dragon', 'wyvern', 'fourWinged', 'wingedSerpent', 'snake', 'cobra', 'lizard', 'crocodile', 'raptor'],
  ],
  saurian: ['theropod', 'wingedHunter'],
});

const OF_PARTS = ['limbed', 'saurian']; // the families whose kinds are told part by part, or whole

// Bodies of the kits that a breed may be `like`, and that have no size and no coat of their own to stand in a scene with.
const BODIES = { canine: ['plainCat', 'patchedCat', 'rat', 'ape', 'boar'] };

const tableOf = names => Object.fromEntries(Object.entries(names).flatMap(([family, all]) => all.map(name => [name, family]))),
  OWN = Object.freeze(tableOf(CREATURE_NAMES)),
  BRED_ON = Object.freeze({ ...OWN, ...tableOf(BODIES) });

/**
 * The family of a creature: which body it is made on. Loads no body.
 *
 * @param {string} kind Its name, the engine's own or one told by `defineKind('creature', …)`.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {string | null} `'canine'`, `'hoofed'`, `'bird'`, `'fish'`, `'insect'`, `'saurian'`, or `'limbed'` for one of parts; null if it comes from no body that is known.
 */
export function familyOf(kind, options = NO_ANIMAL_OPTIONS) {
  const row = toldKind('creature', kind, options.kinds);
  if (!hasBody(row)) return Object.hasOwn(OWN, kind) ? OWN[kind] : null;
  const { root, rows } = lineOf(kind, options),
    { breed, build } = rows.at(-1);
  if (root !== null) return Object.hasOwn(BRED_ON, root) ? BRED_ON[root] : null;
  if (breed) return 'canine'; // numbers that are like nothing are a dog's
  if (rows.some(one => one.breed)) return null;
  // a body told whole has a list of limbs; one on two legs as a saurian's has their thickness by name
  return build && !Array.isArray(build.limbs) ? 'saurian' : 'limbed';
}

/**
 * The family of a creature that must be there: a name that is not, or that is like none, is refused, and the nearest that is known is named.
 *
 * @param {string} kind Its name.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {string} The family, as `familyOf` gives it.
 */
export function familyFor(kind, options = NO_ANIMAL_OPTIONS) {
  const found = familyOf(kind, options);
  // refuses a name that is nobody's, and one of the engine's own that is told anew without saying so
  if (!found || hasBody(toldKind('creature', kind, options.kinds))) kindOf('creature', kind, { builtIn: OWN, list: options.kinds });
  const { root, rows } = lineOf(kind, options);
  if (found && !OF_PARTS.includes(found) && rows.some(row => row.like))
    throw new Error(`The creature "${kind}" is like a breed, which is told in numbers: breed: { like: '${root}' }`);
  if (found) return found;
  if (rows.length && hasBody(toldKind('creature', root, options.kinds))) throw new Error(`The creature "${root}" is like itself`);
  throw new Error(
    root === null
      ? `The breed "${kind}" is like a creature of parts, which has no numbers`
      : `There is no breed "${root}". Did you mean "${nearestWord(root, Object.keys(BRED_ON))}"?`,
  );
}
