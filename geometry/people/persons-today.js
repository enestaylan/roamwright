/**
 * The persons one look of today is worn by: the same clothes on up to four people, each with a face, an age, a cut of hair and a beard of
 * their own, so that nobody stands beside their double. They are the look's choices (`either`, crowd-either.js): one body for the graphics card,
 * of which each person's row says whose head it wears, near and far.
 *
 * ```js
 * import { TODAY_CUTS, personsOf, wornBy } from 'roamwright/geometry/people/persons-today.js';
 *
 * const student = { name: 'student', hairStyle: 'curls', age: 0.1, wears: [], does: ['walk'] };
 * personsOf(student, 7); // four of them: { faceSeed, hairStyle, beard, stubble, has, person }, the first as the look has it
 * personsOf(student, 7, { count: 2, cuts: { ...TODAY_CUTS, man: { young: ['crew', 'fade'] } } }); // two, shorn as a barber near by does it
 * personsOf(student, 7, { cuts: null }); // four faces and ages, all with the hair and the beard the look says, as in another time
 * wornBy({ ...student, hairStyle: 'bald' }, 7); // the look with its choices: under a headscarf no hair is told, only four faces and ages
 * ```
 *
 * @level part
 * @need people in the same clothes who are not each other's doubles
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { EITHER_CHOICES } from './crowd-own.js';
import { personOf } from './person-of.js';

/**
 * The cuts of hair met today, by who wears them (`man`, `woman`, `child` with a boy's, `girl`) and at what age: names of hair-today.js.
 * @type {Readonly<Record<string, Record<string, readonly string[]>>>}
 */
export const TODAY_CUTS = Object.freeze({
  man: {
    young: ['fade', 'curls', 'crew', 'combed', 'close curls', 'pushed back', 'crop with a fringe'],
    grown: ['crew', 'combed', 'short', 'fade', 'receding', 'combed back', 'close curls'],
    old: ['balding', 'receding', 'short', 'combed', 'crew'],
  },
  woman: {
    young: ['long straight', 'ponytail', 'long curls', 'fringe', 'half up', 'bun', 'lob', 'plait'],
    grown: ['lob', 'wavy', 'ponytail', 'bun', 'fringe', 'pixie', 'long curls'],
    old: ['pixie', 'bun', 'lob', 'curls', 'wavy'],
  },
  boy: { young: ['short', 'crop with a fringe', 'curls', 'crew'] },
  girl: { young: ['ponytail', 'plait', 'fringe', 'long curls'] },
});

/** What a man may have on his chin, by age: `days` is a beard of some days (stubble), null a shaven one. */
const BEARDS = {
  young: [null, 'days', null, 'short', null, 'days'],
  grown: ['days', null, 'short', null, 'full', 'days'],
  old: [null, 'moustache', 'days', null, 'full'],
};
const SHAVEN = 0.12, // the shade of a chin shaven this morning, and of one some days ago (person-of.js, `stubble`)
  DAYS = 1,
  LIPS = { fem: [-0.35, 0.14], other: [-0.3, 0.05] }, // how red the lips are, by person (person-of.js, `lipRed`), a woman's and a man's or a boy's,
  WHITES = 0.8, //   and how bright the whites of their eyes are: under a street's own light any more would glow
  AGES = [0, 0.16, -0.1, 0.3], // how much older or younger than the look says the others are, of the span from young to old (18 to 80 years),
  WITHIN = { young: [0, 0.45], grown: [0.2, 0.72], old: [0.68, 1] }, //   and what they stay within, for the clothes to suit them
  DRAWN = 0x3f29b1, // what sets the draw of a person's own things apart from their look's
  GLASSES = 0.2, // the share of the others that wears glasses,
  RIMS = [0x1d1a18, 0x5a4632, 0x8a8880, 0x3a2028],
  COVERS_EYES = ['glasses', 'helmet', 'headphones']; //   where nothing is in their way

const phaseOf = (age = 0.3) => (age < 0.25 ? 'young' : age < 0.7 ? 'grown' : 'old');
const kindOf = ({ child, fem }) => (child ? (fem ? 'girl' : 'boy') : fem ? 'woman' : 'man');

// The first of a list from a place on that nobody has yet, or the one there.
function unlike(list, from, taken) {
  for (let i = 0; i < list.length; i++) {
    const one = list[(from + i) % list.length];
    if (!taken.includes(one)) return one;
  }
  return list[from % list.length];
}

// The colours of a face seen from two steps off, by the person: lips that are no skin, whites of the eyes that are no lamp.
const living = (person, seed, fem) => ({
  eyeWhites: WHITES,
  lipRed: lerp(...LIPS[fem ? 'fem' : 'other'], mulberry32(seed ^ 0x6b1d)()),
  ...person,
});

// What a face says of its years, on a neck of this breadth. (Their hands have the look's age: `handAge`.)
function asOld(look, neckW) {
  return { ...living(null, look.faceSeed, look.fem), age: personOf(look, look.faceSeed).age, traits: { neckW } };
}

/**
 * Who wears a look.
 *
 * @param {import('./looks-today.js').TodayLook} look The look, whose own hair, age and beard the first of them has.
 * @param {number} seed Which people: the same seed, the same persons.
 * @param {object} [options]
 * @param {number} [options.count=4] How many, 1 to 4.
 * @param {?typeof TODAY_CUTS} [options.cuts=TODAY_CUTS] The cuts they choose from; null where all have the look's own hair and beard, and no glasses.
 * @returns {object[]} What each has over the look: `faceSeed` (person-of.js), `hairStyle`, `beard`, `stubble`, `has`, and as `person` how old the face is and how
 *   broad its neck, which is one for all of them: the same collar goes round it.
 */
export function personsOf(look, seed, { count = EITHER_CHOICES, cuts = TODAY_CUTS } = {}) {
  const chance = mulberry32(seed ^ DRAWN),
    { hairStyle, age = look.child ? 0 : 0.3, beard, has = [] } = look,
    kind = kindOf(look),
    phase = look.child ? 'young' : phaseOf(age),
    list = cuts?.[kind][phase] ?? cuts?.[kind].young ?? [],
    kept = !cuts || hairStyle === 'bald', // (hidden under a cloth, or none)
    face = personOf({ ...look, profile: true }, seed), // (as crowd-today.js builds them)
    first = {
      faceSeed: seed,
      hairStyle,
      beard,
      stubble: look.stubble ?? (beard ? DAYS : SHAVEN),
      has,
      person: living(look.person, seed, look.fem),
    },
    persons = [first],
    neck = face.traits.neckW;
  const from = Math.floor(chance() * list.length),
    chin = Math.floor(chance() * 6);
  while (persons.length < Math.min(count, EITHER_CHOICES)) {
    const i = persons.length,
      grows = kind === 'man' ? BEARDS[phase][(chin + i) % BEARDS[phase].length] : null,
      sees = chance() < GLASSES && !!cuts && !has.some(([thing]) => COVERS_EYES.includes(thing));
    const faceSeed = (seed + i * 7919) >>> 0,
      // Draw from successive thirds of a narrow age range. Clamping the street's offsets would give almost everyone the same two ages.
      years = look.child
        ? 0
        : look.ageRange
          ? lerp(...look.ageRange, (i - 1 + mulberry32(faceSeed ^ DRAWN)()) / (EITHER_CHOICES - 1))
          : clamp(age + AGES[i], ...WITHIN[phase]);
    persons.push({
      faceSeed,
      hairStyle: kept
        ? hairStyle
        : unlike(
            list,
            from + i,
            persons.map(one => one.hairStyle),
          ),
      person: { ...look.person, ...asOld({ ...look, faceSeed, age: years }, neck) },
      beard: !cuts ? beard : grows && grows !== 'days' ? grows : undefined,
      stubble: !cuts ? first.stubble : grows ? DAYS : SHAVEN,
      has: sees ? [...has, ['glasses', RIMS[Math.floor(chance() * RIMS.length)]]] : has,
    });
  }
  return persons;
}

/**
 * A look with the persons it is worn by as its choices.
 *
 * @param {import('./looks-today.js').TodayLook} look
 * @param {number} seed Which people.
 * @param {{ count?: number, cuts?: ?typeof TODAY_CUTS }} [options] As `personsOf` takes them.
 * @returns {object} The look; as it was, where it has choices already.
 */
export function wornBy(look, seed, options) {
  if (look.either) return look;
  const either = personsOf(look, seed, options);
  return { dressSeed: seed, handAge: personOf(look, seed).age, ...look, ...(either.length > 1 ? { either: [either] } : either[0]) };
}
