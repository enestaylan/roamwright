/**
 * The heads and bodies of a whole cast at once: everybody who can have one gets a face of their own from their seed and the words of their look, and whoever a world knows more
 * of has that in every guise, the same person in each.
 *
 * ```js
 * import { giveKnownPeople } from 'roamwright/geometry/people/known-people.js';
 *
 * const cast = { ada: { name: 'Ada', look: { garb: 'robe', skin: 0xb98f6e, h: 1 } }, ada_old: { name: 'Ada', look: { garb: 'fur', skin: 0xb98f6e, h: 0.97 } } };
 * giveKnownPeople(cast, { rows: { ada: { age: 0.6, traits: { nose: 1.3 } } }, called: { Ada: 'ada' } });
 * cast.ada_old.look.person.age; // 0.6, and her `faceSeed` is that of `ada`
 * ```
 *
 * @level place
 * @need the same face for somebody in all their clothes and years, and faces for everybody else
 * @module
 */
import { actorNameSeed } from '../../motion/films/cast-actors.js';

const ANYONE = {}, // a person of whom nothing more is known than their look and their seed
  GARBS = new Set(['tunic', 'leather', 'armor', 'robe', 'gown', 'fur', 'skin']),
  // Who has no such face as a person's (a mask, a bare skull, tusks, horns), and who has on them what a person's body does not show yet.
  WITHOUT = [
    ...['mask', 'skull', 'tusks', 'horns', 'antler'],
    ...['wound', 'healed', 'bandage', 'limbFolds', 'legEnd', 'bodyFur', 'skinPaint', 'skinFront', 'laid', 'pupil', 'hairy', 'helmHair'],
  ],
  plain = look => GARBS.has(look.garb) && !WITHOUT.some(word => look[word]);

/**
 * Gives them out. Whoever has a row is right-handed unless their look says otherwise; of all others about one in ten is left-handed by their seed (motion/bodies/body-side.js).
 *
 * @param {Record<string, { name: string, look?: object }>} cast The people by id; their looks are changed in place.
 * @param {object} [known]
 * @param {Record<string, object>} [known.rows] What is known of some, by the id of their first guise: a look's `person` (person-of.js).
 * @param {Record<string, string>} [known.called] The id of a row for a name, or for the id of somebody by whose name all guises go: for guises whose look has no
 *   `faceSeed` of that row.
 * @param {[number, number]} [known.child=[0.4, 0.74]] Between these heights, of a common person's, someone is a child whatever else their look says.
 * @returns {Record<string, object>} The same cast.
 */
export function giveKnownPeople(cast, { rows = {}, called = {}, child: [least, most] = [0.4, 0.74] } = {}) {
  const bySeed = new Map(Object.keys(rows).map(id => [actorNameSeed(id), id])),
    byName = new Map(Object.entries(called).map(([name, id]) => [cast[name]?.name ?? name, id]));
  for (const [id, character] of Object.entries(cast)) {
    const { name, look: given } = character;
    if (given && !given.kind && given.h > least && given.h < most) character.look = { ...given, child: true };
    const { look } = character;
    // (a led horse is a look with no skin of its own: nobody is seen on it)
    if (!look || look.kind || look.skin === undefined) continue;
    const base = bySeed.get(look.faceSeed ?? actorNameSeed(id)) ?? byName.get(name);
    if (!base) {
      if (plain(look)) character.look = { ...look, person: ANYONE };
      continue;
    }
    // (as a child nobody has yet the years, the scars or the beard of their row; the seed of a first guise is its id's own)
    character.look = {
      hand: 'right',
      ...look,
      person: look.child ? ANYONE : rows[base],
      ...(id === base ? {} : { faceSeed: actorNameSeed(base) }),
    };
  }
  return cast;
}
