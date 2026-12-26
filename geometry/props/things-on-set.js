/**
 * Things stood on a set from rows of data, each on the ground under it, with what stops a visitor handed to the set: the furniture of a
 * hawker's place, what lies about a yard. A set is any stage that knows its ground and holds a kit (`createSetFrame`,
 * runtime/loading/lazy-sets.js); `raiseHouses` does the same for houses.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { standThings } from 'roamwright/geometry/props/things-on-set.js';
 * import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const space = { ground: () => 0, group: null };
 * const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
 * standThings(set, [
 *   { kind: 'marketShade' },
 *   { kind: 'table', x: 1.6, z: -0.5, stops: [0.8, 0.45], told: { wide: 1.5, wood: 0x614436 } },
 *   { kind: 'jug', x: 1.4, up: 0.76, z: -0.5 },
 * ]);
 * console.log(set.solid); // for the colliders
 * ```
 *
 * @level place
 * @need furniture and small things on a stage, from a list, with what stops a visitor
 * @module
 */
import { Matrix4 } from 'three';
import { standingGround } from '../ground/standing-ground.js';
import { standing } from './craft.js';
import { buildThing } from './thing-kinds.js';

/**
 * Where a thing stands on its set.
 *
 * @typedef {object} ThingRow
 * @property {string} kind Which one: the engine's, or one told with `defineKind('thing', ...)`.
 * @property {number} [x=0] Metres from the set's origin; `z` likewise.
 * @property {number} [z=0]
 * @property {number} [up=0] Metres over the ground, on a table for one.
 * @property {number} [level] The height it stands or hangs at itself, where that is not told from the ground: under a bough, over water.
 * @property {boolean} [onGround] It follows the set's ground all over: stones strewn over a slope, a nest's runs. Its parts take `groundAt`.
 * @property {number} [lies] How far it reaches along its own x from where it stands, metres, for what lies there: a felled trunk, a beam, a wall that
 *   came down. It is tipped so that its far end is on the ground too.
 * @property {number} [yaw=0] Which way its front looks, radians from +z towards +x.
 * @property {[number, number] | true} [stops] Half the breadth and half the depth of what one walks round, or `true` for what its own parts say
 *   stops one (their `solids`: a ruin's walls, not its doorway); none if not said.
 * @property {object} [told] What `buildThing` is told of it.
 */

/**
 * Stands things on a set, one after another, each with a chance of its own from the set's.
 *
 * @param {object} set Its ground `Y(x, z)`, `build((kit, random) => ...)` and `block(solid)`.
 * @param {ThingRow[]} rows
 * @param {object} [options]
 * @param {number} [options.detail=1] How finely they are made: 0 at hand, 1 across a street, 2 from afar.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The joints of each one's parts, by their names.
 */
export function standThings(set, rows, { detail = 1, list } = {}) {
  const made = [];
  set.build((kit, random) => {
    for (const { kind, x = 0, z = 0, up = 0, level, onGround, lies, yaw = 0, stops, told } of rows) {
      const at = standing(x, (level ?? set.Y(x, z)) + up, z, yaw);
      if (lies) at.multiply(new Matrix4().makeRotationZ(slopeUnder(set, x, z, yaw, lies)));
      made.push(buildThing(kit, kind, { at, detail, seed: 1 + random() * 1e6, ...(onGround && { groundAt: set.Y }), ...told }, list));
      if (stops === true) for (const solid of standingGround(made.at(-1)).solids) set.block(blocks(solid));
      else if (stops) set.block({ x, z, hx: stops[0], hz: stops[1], ...(yaw && { rot: yaw }) });
    }
  });
  return made;
}

// How far the ground rises from a place to another so far along a thing's own x, radians.
const slopeUnder = ({ Y }, x, z, yaw, far) => Math.atan2(Y(x + Math.cos(yaw) * far, z - Math.sin(yaw) * far) - Y(x, z), far);
const blocks = ({ x, z, halfWide, halfDeep, turn, round }) =>
  round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, ...(turn && { rot: turn }) };
