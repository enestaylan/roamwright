/**
 * The engine's things by name, and the one call that builds one of them, or a world's own. Their recipes are in furniture-kinds.js,
 * gathering-kinds.js, stall-kinds.js, vessel-kinds.js, small-kinds.js, goods-kinds.js, light-kinds.js, camp-kinds.js, carried-kinds.js, cookshop-kinds.js, hall-kinds.js, street-kinds.js,
 * cloth-kinds.js, remains-kinds.js, ruin-kinds.js, rock-kinds.js, growth-kinds.js, tube-kinds.js, desk-kinds.js, dining-kinds.js, door-kinds.js, corridor-kinds.js, service-kinds.js, lab-kinds.js, sickroom-kinds.js, hall-room-kinds.js, left-kinds.js, devotion-kinds.js and premises-kinds.js, made of the parts in the `-parts.js` modules beside them.
 *
 * All stand with the foot at the origin, y up, their front to +z; a bed's head is to -z.
 *
 * ```js
 * const into = new GeometryBuilder();
 * buildThing(into, 'table', { wide: 1.6, wood: 0x6b4a2c, legs: { shape: 'turned' } });
 * const table = into.build();
 * buildThing(new GeometryBuilder(), 'slattedBench', { wide: 2, stone: 0xbfbcb2, board: { wood: 0x845233, planks: 6 } });
 * ```
 *
 * @level whole
 * @need a table, a chest, a jug: any furniture or small thing, as it is or with a part changed
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { buildFrom } from './barrel-kind.js';
import { CAFE } from './cafe-kinds.js';
import { CAMP } from './camp-kinds.js';
import { CARRIED } from './carried-kinds.js';
import { CLOTH } from './cloth-kinds.js';
import { COOKSHOP } from './cookshop-kinds.js';
import { CORRIDOR } from './corridor-kinds.js';
import { SERVICES } from './service-kinds.js';
import { DESK_WORK } from './desk-kinds.js';
import { DINING } from './dining-kinds.js';
import { DOORS } from './door-kinds.js';
import { FACADE } from './facade-kinds.js';
import { FARMYARD } from './farmyard-kinds.js';
import { FURNITURE } from './furniture-kinds.js';
import { GATHERING } from './gathering-kinds.js';
import { STOCKED } from './goods-kinds.js';
import { GROWTH } from './growth-kinds.js';
import { HALL } from './hall-kinds.js';
import { HALL_SHAPES } from './hall-room-kinds.js';
import { LABORATORY } from './lab-kinds.js';
import { LEFT } from './left-kinds.js';
import { LIGHTS } from './light-kinds.js';
import { PREMISES } from './premises-kinds.js';
import { REMAINS } from './remains-kinds.js';
import { RUINS } from './ruin-kinds.js';
import { ROCK } from './rock-kinds.js';
import { SICKROOM } from './sickroom-kinds.js';
import { SMALL } from './small-kinds.js';
import { STALLS } from './stall-kinds.js';
import { STREET } from './street-kinds.js';
import { TUBE } from './tube-kinds.js';
import { VESSELS } from './vessel-kinds.js';

/**
 * The engine's own things by name. `recipe` is what each is made of, and `usual` what the whole of it is told unless a caller says otherwise.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const THINGS = {
  ...FURNITURE,
  ...TUBE,
  ...DESK_WORK,
  ...DOORS,
  ...CORRIDOR,
  ...SERVICES,
  ...FACADE,
  ...LABORATORY,
  ...LEFT,
  ...SICKROOM,
  ...HALL_SHAPES,
  ...GATHERING,
  ...STALLS,
  ...VESSELS,
  ...SMALL,
  ...STOCKED,
  stall: STREET.stall,
  ...LIGHTS,
  ...CAFE,
  ...DINING,
  ...CAMP,
  ...CARRIED,
  ...COOKSHOP,
  ...FARMYARD,
  ...HALL,
  ...CLOTH,
  ...REMAINS,
  ...ROCK,
  ...RUINS,
  ...GROWTH,
  ...PREMISES,
};

/**
 * Builds a thing by its name: one of the engine's, or one told with `defineKind('thing', name, { title, usual, recipe })`.
 *
 * @param {object} into One builder for all of it, or a table of them by stuff (`wood`, `metal`, `cloth`, ...), as a room and a house kit have.
 * @param {string} name Which thing.
 * @param {object} [options] As `assemble` takes them: `at`, `seed`, `detail`, a word such as `wide` or `wood`, or the name of a part. And:
 * @param {number} [options.size=1] The whole of it larger or smaller, times.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts, by which more can be set on it.
 */
export const buildThing = (into, name, options, list) => buildFrom(THINGS, into, name, options, list);

/**
 * Of what a whole place is told, a style, what one of its things takes: the words of its parts, and what is said of it by its own name.
 *
 * @param {string} name Which thing.
 * @param {object} style `{ wood: 0x3a2a20, wear: 0.8, chair: { arms: null } }`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list.
 * @param {number} [seed=1] Picks one finish where the style lists several for this name, all the same size. For example, `{ paddedChair: [{ cloth: 0x633528 }, { cloth: 0x314565 }] }`.
 * @returns {object} Options for `buildThing`.
 */
export function styled(name, style, list, seed = 1) {
  const { recipe } = kindOf('thing', name, { builtIn: THINGS, list }),
    taken = Object.values(recipe).flatMap(({ part }) => Object.keys(part.takes)),
    words = Object.entries(style).filter(([word]) => taken.includes(word)),
    finishes = style[name],
    finish = Array.isArray(finishes) ? finishes[Math.floor(mulberry32(seed)() * finishes.length)] : finishes;
  return { ...Object.fromEntries(words), ...finish };
}
