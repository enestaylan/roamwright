/**
 * Stands a thing out of doors: one of the engine's kinds, or a world's own, in the builders of a house kit, with the soft shade on the
 * ground under it that a room's own light gives it indoors. `furnish` is the same for a room.
 *
 * ```js
 * standOnGround(kit, 'barrel', { x: 2, z: -1 });
 * standOnGround(kit, 'crate', { x: 2.8, z: -1, yaw: 0.3, wood: 0x6d583f });
 * ```
 *
 * @level place
 * @need a thing stood on open ground, its shade under it
 * @module
 */
import { standFrom } from './stand-from.js';
import { THINGS } from './thing-kinds.js';

/**
 * Stands a thing on the ground.
 *
 * @param {Object<string, import('../builder/builder.js').GB>} kit A house kit's builders, by stuff.
 * @param {string} name Which thing.
 * @param {object} [options] As `buildThing` takes them. And:
 * @param {number} [options.x=0] Metres, in the kit's frame; `y` up and `z` likewise.
 * @param {number} [options.y=0]
 * @param {number} [options.z=0]
 * @param {number} [options.yaw=0] Which way its front looks, radians from +z towards +x.
 * @param {number} [options.tilt=0] How far it leans to its front, radians.
 * @param {number} [options.detail=1] It is seen from across a street, unless you say 0.
 * @param {boolean} [options.shade=true] Its shade is drawn, where the kit stands upright. A thing on another has none.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts.
 */
export const standOnGround = (kit, name, options, list) => standFrom(THINGS, kit, name, options, list);
