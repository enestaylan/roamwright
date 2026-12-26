/**
 * Stands a thing out of doors from a list of recipes: what `standOnGround` (on-ground.js) does with all the `THINGS`, and the builders of towns
 * with the short list of a street (street-kinds.js), so that a page's first load has no more than that.
 *
 * @level whole
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { contactShadowPad } from '../cloth/catenary-canvas.js';
import { buildFrom } from './barrel-kind.js';
import { standing } from './craft.js';
import { roomOf } from './spread.js';

const SHADE_REACH = 1.35, // how far the shade goes beside the thing's own breadth
  OVER_GROUND = 0.016, // metres: no lower, or the ground swallows it
  UPRIGHT = 0.85; // how straight a kit stands for a thing in it to lie flat on the ground

/**
 * Whether what a kit builds stands upright: an overturned wagon's goods have no shade laid flat under them.
 *
 * @param {Object<string, import('../builder/builder.js').GB>} kit The kit's builders.
 * @returns {boolean} True where it stands, or leans a little.
 */
export const standsUpright = kit => !kit.wood.M || kit.wood.M.elements[5] > UPRIGHT;

/**
 * Stands a thing on the ground, its soft shade under it.
 *
 * @param {Object<string, { title: string, usual?: object, recipe: object }>} recipes The recipes to look in: `STREET`, or all the `THINGS`.
 * @param {Object<string, import('../builder/builder.js').GB>} kit As `standOnGround` takes it; `name`, `options` and `list` likewise.
 * @param {string} name Which thing.
 * @param {object} [options] What it is told. And:
 * @param {number} [options.x=0] Metres, in the kit's frame; `y` up and `z` likewise.
 * @param {number} [options.y=0]
 * @param {number} [options.z=0]
 * @param {number} [options.yaw=0] Which way its front looks, radians from +z towards +x.
 * @param {number} [options.tilt=0] How far it leans to its front, radians.
 * @param {number} [options.detail=1] It is seen from across a street, unless you say 0.
 * @param {boolean} [options.shade=true] Its shade is drawn, where the kit stands upright.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list.
 * @returns {object} The joints of its parts.
 */
export function standFrom(recipes, kit, name, { x = 0, y = 0, z = 0, yaw = 0, tilt = 0, detail = 1, shade = true, ...options } = {}, list) {
  if (shade && kit.stain && standsUpright(kit)) {
    const { recipe, usual } = kindOf('thing', name, { builtIn: recipes, list }),
      { wide, deep } = roomOf({ recipe, usual }, options);
    contactShadowPad(kit.stain, {
      x,
      y: Math.max(0, y) + OVER_GROUND,
      z,
      width: wide * SHADE_REACH,
      depth: deep * SHADE_REACH,
      yaw,
      mode: 'uv',
      pattern: 1,
    });
  }
  return buildFrom(recipes, kit, name, { ...options, detail, at: standing(x, y, z, yaw, tilt) }, list);
}
