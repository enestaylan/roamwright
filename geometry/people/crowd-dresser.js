/**
 * Who wears what in a crowd: for each people (motion/crowds/crowd-kinds.js) in its dress or another's, the looks its members are picked from, and
 * its skin, hair and cloth. Looks a people brings with it, and those it changes, join the crowd's table of looks after the ones that are
 * there, so that no look that stands is given another seed.
 *
 * ```js
 * import { createCrowdDresser } from 'roamwright/geometry/people/crowd-dresser.js';
 * import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('people', 'pilots', { title: 'Pilots', looks: [{ garb: 'tunic', item: 'torch' }] });
 * const { looks, dress } = createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS });
 * const place = dress({ kind: 'pilots' }).lookOf({}, 0, (index, salt, list) => list[index % list.length]);
 * looks[place][1].gear; // ['torch']
 * ```
 *
 * @level whole
 * @need the looks a crowd's people are picked from, by their kind
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { seedOfText } from '../../math/numbers/random.js';
import { DEFAULT_CROWD_BEARER, DEFAULT_CROWD_ROLES, peopleOf } from '../../motion/crowds/crowd-kinds.js';
import { BEARER_POLE } from '../bodies/figure-bones.js';
import { wordsOfPeople } from './people-look.js';

const SEEDS = 1 << 20; // as many bodies as differ by their seed

/**
 * The one who bears a standard in a look: the first of its choices, whose hands hold the pole and nothing else.
 * @param {object} look A look of the crowd's table.
 * @param {object[][]} [look.either] Its choices, each a list of which the bearer has the first.
 * @param {string[]} [look.gear] What its people carry; the bearer carries none of it.
 * @returns {object} The bearer's look.
 */
export function bearerIn({ either = [], gear: _, ...look }) {
  return Object.assign(look, ...either.map(([first]) => first), { fist: BEARER_POLE });
}

// A look written out by a people, as the table's rows are: a tool in the hand is part of the gear, and the skin and hair are the palette's.
function crowdLook({ item, gear = [], skin: _skin, hair: _hair, ...look }) {
  return { person: {}, ...look, gear: item ? [...gear, item] : gear };
}

// A look with a people's own words over it, which its choices do not change back.
function withWords(look, { item, gear = [], ...words }) {
  const kept = choice => Object.fromEntries(Object.entries(choice).filter(([word]) => !Object.hasOwn(words, word))),
    carried = [...(look.gear ?? []), ...gear, ...(item && !look.fist ? [item] : [])]; // (a fist that has a hold keeps it)
  return {
    ...look,
    ...words,
    ...(words.hands && { hands: { ...look.hands, ...words.hands } }), // of another skin, they hold what they held
    ...(look.either && { either: look.either.map(group => group.map(kept)) }),
    ...(carried.length && { gear: carried }),
  };
}

// Who holds a people's standard: the one its row names, or the first of its looks if that is one of its own.
const holderOf = ({ bearer, looks: [first] = [] }) => bearer ?? (typeof first === 'object' ? bearerIn(crowdLook(first)) : undefined);

// Whether who wears a row of the table has more than two arms.
const isManyArmed = row => row?.[1].shoulders?.length > 1;

/**
 * The seed a look's people are built by, from its place in the table.
 * @param {number} index
 * @returns {number}
 */
export const lookSeed = index => 481 + index * 29;

/**
 * What a crowd's members are dressed by.
 * @typedef {object} CrowdDress
 * @property {(member: { role?: string, dressedFor?: string, held?: any, play?: { grip?: number[] }, inRoom?: boolean }, index: number, pick: (index: number, salt: number, list: number[]) => number) => number} lookOf
 *   A member's look, by its place in the table: of those for what it is `dressedFor`, where there are any, whatever its role is meanwhile. A player whose game supplies the grip keeps this look while holding the ball.
 * @property {{ skins?: number[], hair?: number[], second?: number[] }} palette Its people's own colours; what is left out is the crowd's.
 * @property {boolean} [manyArmed] Whether they have more than two arms, whose bones take a second row of the pose texture.
 */

/**
 * Creates the dresser of the crowds that share a table of looks.
 *
 * @param {object} options
 * @param {Array<[string, object]>} options.looks The looks, each `[name, figureLookSpec]`; it is copied, and the copy grows.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {Record<string, string[]>} [options.byRole=DEFAULT_CROWD_ROLES] Civilians' looks by the part they play, with `other`; `'sit indoors'` and the like for whoever is in a room, where those differ.
 * @param {string} [options.bearer=DEFAULT_CROWD_BEARER] The bearer's look where a people has none of its own.
 * @param {((group: object, member: object, index: number, pick: Function) => number) | null} [options.pickLook=null] Picks a member's look in
 *   place of the peoples' rows.
 * @returns {{ looks: Array<[string, object, number?]>, dress: (group: { kind: string, uniform?: string, without?: string[] }) => CrowdDress }} `looks` is the table,
 *   a seed after the look of each that joined it; `dress` gives what a crowd is dressed by, and is asked before a crowd's rows are planned.
 *   A crowd with a `uniform` wears the looks of the people so named, and stays its own people in the words of its row's `look`.
 *   Of the looks named in `without` nobody in it is given one by chance; whose row names one has it still.
 */
export function createCrowdDresser({ looks, kinds, byRole = DEFAULT_CROWD_ROLES, bearer = DEFAULT_CROWD_BEARER, pickLook = null }) {
  const table = looks.slice(),
    at = new Map(table.map(([name], index) => [name, index])),
    dressed = new Map();
  const indexOf = name => {
    const index = at.get(name);
    if (index === undefined) throw new Error(`No crowd look is named "${name}". Did you mean "${nearestWord(name, [...at.keys()])}"?`);
    return index;
  };
  const join = (name, look, seed) => {
    if (!at.has(name)) at.set(name, table.push([name, look(), seed]) - 1);
    return name;
  };

  const colours = (own, worn) => {
    const { skin, hair } = own.look ?? {};
    return {
      ...(worn.palette ?? own.palette),
      ...(skin !== undefined && { skins: [skin] }),
      ...(hair !== undefined && { hair: [hair] }),
    };
  };

  function dressOf(kind, uniform, without) {
    const own = peopleOf(kind, kinds),
      worn = peopleOf(uniform, kinds),
      { skin: _skin, hair: _hair, ...words } = wordsOfPeople(kind, kinds);
    if (own.face || own.parts || own.shoulders) words.people = kind; // the body's builder reads the rest in their row
    if (own.shoulders) words.shoulders = own.shoulders;
    const changes = look => Object.entries(words).some(([word, value]) => look[word] !== value);
    // the name in the table of a look they wear: one that is written out joins it, and so does one that their own words change
    const nameOf = (look, which) => {
      const text = `${uniform}: ${which}`,
        name = typeof look === 'string' ? look : join(text, () => crowdLook(look), seedOfText(text) % SEEDS),
        from = at.get(name);
      if (from === undefined || !changes(table[from][1])) return name;
      return join(`${name}, ${kind}`, () => withWords(table[from][1], words), table[from][2] ?? lookSeed(from));
    };
    let manyArmed = false;
    // a list's places in the table, looked up when it is first picked from: a table need not hold looks that nobody wears
    const picked = (list, which) => {
      const all = list.map((look, n) => nameOf(look, `${which} ${n + 1}`)),
        others = all.filter(name => !without.includes(name)),
        names = others.length ? others : all;
      manyArmed ||= names.some(name => isManyArmed(table[at.get(name)]));
      let places = null;
      return () => (places ??= names.map(indexOf));
    };
    const looks = worn.looks ?? own.looks,
      roles = looks ? { other: looks } : (worn.roles ?? own.roles ?? byRole),
      byPart = new Map(Object.entries(roles).map(([role, list]) => [role, picked(list, role)])),
      bearing = nameOf(holderOf(worn) ?? holderOf(own) ?? bearer, 'bearer');
    return {
      // (one of whom a look is told has that, where there is such a one)
      lookOf: (member, index, pick) => {
        if (member.held && !member.play?.grip) return indexOf(bearing);
        if (at.has(member.look)) return indexOf(member.look);
        const listOf = role => (member.inRoom ? byPart.get(`${role} indoors`) : undefined) ?? byPart.get(role);
        return pick(index, 38, (listOf(member.dressedFor) ?? listOf(member.role) ?? listOf('other'))());
      },
      palette: colours(own, worn),
      manyArmed,
    };
  }

  function dress(group) {
    const { kind, uniform = kind, without = [] } = group;
    if (pickLook)
      return {
        lookOf: (member, index, pick) => pickLook(group, member, index, pick),
        palette: colours(peopleOf(kind, kinds), peopleOf(uniform, kinds)),
        manyArmed: table.some(isManyArmed),
      };
    const key = [kind, uniform, ...without].join(' | ');
    if (!dressed.has(key)) dressed.set(key, dressOf(kind, uniform, without));
    return dressed.get(key);
  }

  return { looks: table, dress };
}
