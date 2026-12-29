/**
 * The peoples: what each kind of person is, as one table a world adds its own to with one call. Its row says what its people wear, who
 * bears their standard, their skin and hair, what sets their bodies apart, whether they stand to arms, how they walk and how they
 * answer what happens near them. A crowd, a host and a street name a people and read its row here; the looks it names are in the table of looks (geometry/people/crowd-looks.js).
 *
 * ```js
 * defineKind('people', 'rangers', { title: 'Rangers', looks: ['soldier'], armed: true });
 * const { looks } = peopleOf('rangers'); // and any crowd may name them
 * ```
 *
 * @level part
 * @need a people of my own in a crowd: what they wear, carry and do
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';

/**
 * @typedef {string | object} LookName A look by its name in the crowd's table of looks, or a look of the people's own, written out in the
 *   words of that table's rows; `item` is a tool in the hand.
 */

/**
 * @typedef {object} People
 * @property {string} [title] What a reader is told it is.
 * @property {string[]} [also] Other words a search finds it by.
 * @property {LookName[]} [looks] What its people are picked from; one named twice is worn twice as often. A people without looks are
 *   civilians, dressed by the part each of them plays.
 * @property {Record<string, LookName[]>} [roles] Its civilians' looks by the part they play, with `other`, in place of the crowd's own.
 * @property {object} [look] Words of a look that hold for all of them, whatever they wear: their `build` and `size` (times a person's),
 *   `skin` and `hair`, `proportions`, `filedTeeth`, and `hands: { skin, fingers, joints }` where those are of another colour, or have
 *   another number of fingers or bones in a finger; people of today are told so too.
 * @property {{ man?: object, woman?: object }} [face] The heads of its men and its women: strengths of geometry/people/head-traits.js that
 *   differ from the head it is drawn from (`from`: a name of head-presets.js, or another people), and `eyes`, the colours theirs may be,
 *   `hair`, what theirs has, `years`, how old they look (0 to 1), and `spread`, the share of other people's differences they have.
 * @property {Record<string, null | { part?: Function, on?: string }>} [parts] What they are made of that no common person is: another head, hands
 *   or feet, horns, a tail (geometry/people/person-parts.js).
 * @property {number[]} [shoulders] The heights of their shoulders, metres of somebody 1.8 m high, a pair of arms at each: [1.43, 1.2] for people with
 *   four arms. The first is every person's.
 * @property {number} [wind=1] How much the wind does to their hanging hair and their cloaks, times; 0 for none.
 * @property {LookName} [bearer] The look of whoever holds its standard. Left out, it is the first of its looks if that is one of its own,
 *   else the crowd's bearer.
 * @property {{ skins?: number[], hair?: number[], second?: number[] }} [palette] Skins, hair and second cloth colours (sRGB hex) in place of
 *   the crowds' own; the second is worn by whatever a look marks with `CROWD_SECOND` (geometry/people/crowd-weld.js).
 * @property {boolean} [armed] Whether its troops at rest stand `'ready'` rather than `'wait'`.
 * @property {import('./crowd-attention.js').CrowdBearing} [bearing] How they mind what happens near them. Left out, they look on calmly,
 *   and brace as the armed do while they stand ready.
 * @property {string | Partial<import('../walking/gait-styles.js').Gait>} [gait='plain'] How they walk: a style by its name (gait-styles.js,
 *   `GAIT_STYLES`) or one of their own, which each of them varies a little. Its `stride` is not read: that is set as each is registered.
 * @property {number | ((member: object) => number)} [pace=1] How many times as fast as they are sent they go about, 0.3 to 3; a function is
 *   asked once for each, and once for those who go together. Whoever keeps a timetable (`legs`) keeps to it.
 * @property {number | ((member: object) => number)} [apart=0.68] Metres they keep, middle to middle, from whoever they step round, 0.4 to 1.3.
 */

/** The peoples every world has. @type {Readonly<Record<string, People>>} */
export const PEOPLES = Object.freeze({
  city: { title: 'Townspeople', also: ['citizen', 'crowd', 'civilian'] },
  plain: { title: 'Country people', also: ['villager', 'peasant', 'civilian'] },
  camp: { title: 'Soldiers in camp', also: ['soldier', 'army'], looks: ['soldier'], bearing: 'armed' },
  guard: {
    title: 'Guards',
    also: ['soldier', 'watch', 'sentry'],
    looks: ['soldier'],
    armed: true,
    bearing: 'cordon',
    gait: 'march',
  },
  mob: {
    title: 'A mob',
    also: ['crowd', 'riot'],
    looks: ['walker', 'apron', 'hood', 'basket', 'sack', 'cap'],
    bearer: 'raider bearer',
    bearing: 'unruly',
  },
  trooper: { title: 'Troopers', also: ['soldier', 'army'], looks: ['trooper'], armed: true, bearing: 'armed', gait: 'march' },
  raider: { title: 'Raiders', also: ['bandit', 'horde'], looks: ['raider'], bearer: 'raider bearer', armed: true, bearing: 'armed' },
});

/**
 * A people by its name: the world's own, or one of the engine's.
 * @param {string} name One that is not known is refused, and the nearest that is known is named.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {People}
 */
export const peopleOf = (name, kinds) => kindOf('people', name, { builtIn: PEOPLES, list: kinds });

/** The looks civilians are picked from by the part they play; `other` dresses those of every other part. */
export const DEFAULT_CROWD_ROLES = Object.freeze({
  well: ['apron', 'hood', 'basket', 'cap'],
  sell: ['apron', 'apron', 'apron', 'cap'],
  buy: ['basket', 'basket', 'apron', 'hood'],
  talk: ['walker', 'hood', 'basket', 'cap'],
  wait: ['walker', 'hood', 'cap'],
  carry: ['sack'],
  other: ['walker', 'hood', 'basket', 'cap'],
});

/** Name of the look that bears a standard for a people with no bearer of its own. */
export const DEFAULT_CROWD_BEARER = 'soldier bearer';
