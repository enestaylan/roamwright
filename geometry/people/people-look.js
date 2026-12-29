/**
 * What the row of a people (motion/crowds/crowd-kinds.js) says of the bodies of its people: the words all of them share, and the heads they have.
 * Whoever builds, stands up or moves somebody of theirs asks here, so that a people is told once and is the same in a crowd and in a film.
 *
 * ```js
 * import { ofPeople } from 'roamwright/geometry/people/people-look.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('people', 'fullers', { title: 'Fullers', look: { build: 1.1, hands: { skin: 0x3f6fae } }, face: { man: { nose: 1.3 } } });
 * const look = ofPeople({ people: 'fullers', garb: 'tunic' }); // `w: 1.1` and blue hands, and the tunic it was told
 * ```
 *
 * @level part
 * @need the look of one of my people, with what their row says of all of them
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { peopleOf } from '../../motion/crowds/crowd-kinds.js';
import { HEAD_PRESETS } from './head-presets.js';

const AGES = [20, 80], // the years a look's age goes through from 0 to 1
  // how high a child of so many years stands, beside itself grown: years, share
  GROWS = [
    [1, 0.42],
    [4, 0.58],
    [8, 0.73],
    [12, 0.86],
    [16, 0.98],
    [18, 1],
  ],
  CHILD = 14; // the years up to which somebody has a child's face
const PARTED = ['hands', 'head', 'neck', 'person', 'proportions'], // the words that are tables themselves: each takes what the other lacks
  ALIKE = { build: 'w', size: 'h' }; // a people's words by the names every level has for them, and a look's own

/**
 * What is said of a person in the words that every level has for it, as the look their body is built from.
 * @param {object} words `age` in years, `build` and `size` in times a common person's, and any word of a look (figure-body.js, createFigureBuilder).
 * @returns {object} The look: somebody of so few years is as small as such a child is.
 */
export function lookOf({ age, build, size, ...look }) {
  const next = GROWS.findIndex(([years]) => years > age),
    [from, to] = [GROWS[Math.max(0, next - 1)], GROWS[Math.max(0, next)]],
    grown = age === undefined || next < 0 ? 1 : lerp(from[1], to[1], sstep(from[0], to[0], age));
  return {
    ...look,
    ...(age !== undefined && { age: clamp((age - AGES[0]) / (AGES[1] - AGES[0]), 0, 1) }),
    ...(age < CHILD && { child: 1 }),
    ...(build !== undefined && { w: build }),
    ...((size !== undefined || grown < 1) && { h: (size ?? 1) * grown }),
  };
}

/**
 * The words a people's row has for all of its people, as a look has them.
 * @param {string} name The people.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object} Theirs alone; empty where the row says none.
 */
export function wordsOfPeople(name, kinds) {
  const words = {};
  for (const [word, value] of Object.entries(peopleOf(name, kinds).look ?? {})) words[ALIKE[word] ?? word] = value;
  return words;
}

// The head a people's row gives its men or its women, whole: the head it is drawn from, with what differs from it. A people that says
// nothing of its women's has them as its men's; none of a people with no head of its own.
function headOfPeople(name, woman, kinds) {
  const { face } = peopleOf(name, kinds),
    own = (woman && face?.woman) || face?.man;
  if (!own) return null;
  const hers = own === face.woman,
    { from = hers ? 'woman' : 'man', ...differs } = own;
  return { ...(HEAD_PRESETS[from] ?? headOfPeople(from, hers, kinds)), ...differs };
}

/**
 * Whether somebody of a look is made of parts that no common person has: arms like the first two are none of them.
 * @param {object} look
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {boolean}
 */
export function madeOfOthers(look, kinds) {
  return !!(look.parts || (look.people && peopleOf(look.people, kinds).parts));
}

/**
 * A look with what the row of its people says of all of them, the head they have (`features`), the parts they are made of and the heights of their
 * shoulders. What the look says itself stands.
 * @param {object} look One that names no people is given back as it is.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object}
 */
export function ofPeople(look, kinds) {
  if (!look.people) return look;
  const words = wordsOfPeople(look.people, kinds),
    whole = { ...words, ...look },
    features = look.features ?? headOfPeople(look.people, !whole.child && !!(whole.fem ?? whole.garb === 'gown'), kinds);
  if (features) whole.features = features;
  const { parts, shoulders, wind } = peopleOf(look.people, kinds);
  if (parts) whole.parts = { ...parts, ...look.parts };
  if (shoulders) whole.shoulders ??= shoulders;
  if (wind !== undefined) whole.wind ??= wind;
  for (const name of PARTED) if (words[name] && look[name]) whole[name] = { ...words[name], ...look[name] };
  return whole;
}

/**
 * A look as a worker can be sent it, which knows no people but those its own modules tell: all that their row says is in it, and not their name.
 * Where they have parts that are functions, which cannot be sent, it is as it was: a worker that imports the world's kinds makes these too, and
 * without one the page does.
 * @param {object} look
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object}
 */
export function toBeSent(look, kinds) {
  const { people, ...whole } = ofPeople(look, kinds),
    made = Object.values(whole.parts ?? {}).some(row => row && Object.values(row).some(word => typeof word === 'function'));
  return people && !made ? whole : look;
}
