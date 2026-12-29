/**
 * Somebody of today between eighteen and twenty-five who is seen from near by, told by what is their own: how tall they are, their face, hair and clothes. What the young
 * share is laid under it: soft cheeks, clear skin, hair that grows low at the brow, fingers that bend.
 *
 * ```js
 * import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
 * import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const words = youngToday({ seed: 31, fem: true, tall: 1.68, age: 21, hairStyle: 'wavy', wears: [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x5f7896), wear('jersey', 0x7d2f34)] });
 * scene.add(createPerson(words, todaysPeople()).group);
 * ```
 *
 * People of a street, of whom there are many, are drawn from a look instead (persons-today.js).
 *
 * @level part
 * @need a student or another young person of today who is seen from near by
 * @module
 */
import { HAIR_TODAY } from './hair-today.js';
import { todaysGarments } from './wardrobe-today.js';

const COMMON = 1.8, // metres of whom `size` is 1
  FRESH = { eyeWhites: 0.8, weather: 0.05 },
  // a young woman's: a full, narrow face on a slender neck, and the line her hair begins at
  HERS = { full: 0.9, hollow: 0, neckW: 0.88, chin: 0.6, jaw: 0.3, fold: 0.3, noseW: 0.84 },
  HER_LINE = { peak: -8, temples: -10, lean: 0.03, phase: 1 };

/**
 * What the bodies, the clothes and the hair of people of today are made by: the options `kinds` and `kit` of `createPerson`.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {{ kinds: import('../../runtime/kinds/kinds.js').KindList, kit: object }}
 */
export const todaysPeople = list => ({ kinds: todaysGarments(list), kit: { hairCuts: HAIR_TODAY, profile: true, softHairline: true } });

/**
 * The words of somebody young.
 *
 * @param {object} words Those of `createPerson`, and:
 * @param {number} [words.tall=1.75] Metres from sole to crown.
 * @param {boolean} [words.fem=false] Whether it is a woman.
 * @param {object} [words.traits] What is their own in the face (head-traits.js), over what the young share.
 * @param {object} [words.hairline] What is a woman's own in the line her hair begins at: `peak`, `temples`, `lean`, `phase`.
 * @returns {object} For `createPerson`, with `todaysPeople` as its options.
 */
export function youngToday({ tall = 1.75, fem = false, traits, hairline, ...words }) {
  const shared = { size: tall / COMMON, grip: true, leftGrip: true };
  if (!fem) return { ...shared, ...words, person: { ...FRESH, traits: { ...traits }, ...words.person } };
  return {
    ...{ ...shared, fem, waist: 0.013, features: { spread: 0.55 } },
    ...words,
    person: { ...FRESH, lipRed: -0.1, traits: { ...HERS, ...traits }, hair: { hairline: { ...HER_LINE, ...hairline } }, ...words.person },
  };
}
