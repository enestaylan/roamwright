/**
 * The barrel's recipe, and the call that builds a thing from a few recipes. A house kit stands barrels by its walls and is in a page's first
 * load: it takes these two, and the furniture, vessels and lamps of `thing-kinds.js` are fetched with the first place that has any.
 *
 * ```js
 * buildFrom({ ...BARREL, tun: { title: 'Tun', usual: { wide: 1.4, high: 1.7 }, recipe: BARREL.barrel.recipe } }, into, 'tun');
 * ```
 *
 * @level whole
 * @need a thing built from a few recipes, in a page that is not to load all of them
 * @module
 */
import { Matrix4 } from 'three';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { assembleFitted } from '../builder/assemble.js';
import { kegTap } from './chamber-parts.js';
import { staveBody } from './vessel-parts.js';

/**
 * What `buildFrom` is given where nothing but a cask of staves and hoops is wanted; `THINGS` holds the same row among all the others.
 * @type {Object<string, { title: string, recipe: object }>}
 */
export const BARREL = {
  barrel: { title: 'Barrel', recipe: { body: { part: staveBody } } },
  keg: {
    title: 'Keg on its side, tapped',
    usual: { wide: 0.42, high: 0.62 },
    recipe: { body: { part: staveBody, lying: true }, tap: { part: kegTap, on: 'body.rim' } },
  },
};

/**
 * Builds a thing by its name out of the recipes given, or a world's own of that name.
 *
 * @param {Object<string, { title: string, usual?: object, recipe: object }>} recipes The recipes to look in: `BARREL`, or all the `THINGS`.
 * @param {object} into As `buildThing` takes it.
 * @param {string} name Which thing.
 * @param {object} [told] As `assemble` takes them: `at`, `seed`, `detail`, a word such as `wide`, or the name of a part. And:
 * @param {number} [told.size=1] How many times as large the whole of it is, about the point it stands on.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts, by which more can be set on it.
 */
export function buildFrom(recipes, into, name, told = {}, list) {
  const { recipe, usual } = kindOf('thing', name, { builtIn: recipes, list }),
    { size = 1, ...options } = { ...usual, ...told };
  if (size !== 1) options.at = (options.at ?? new Matrix4()).clone().multiply(new Matrix4().makeScale(size, size, size));
  return assembleFitted(into, recipe, options);
}
