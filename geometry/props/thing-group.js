/**
 * Several things and tools as one: what somebody carries in their arms or on their back, a laid table, what is thrown into a pit. Each is a row
 * of data that names it, says where it is and what differs of it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildGroup } from 'roamwright/geometry/props/thing-group.js';
 *
 * const into = new GeometryBuilder();
 * const [plate, bread, sword] = buildGroup(into, [
 *   { thing: 'plate', wide: 0.28 },
 *   { thing: 'loaf', at: [0.02, 0.03, 0], turn: 0.4, size: 0.7 },
 *   { tool: 'sword', at: [0.4, 0.9, 0], towards: [0, -1, 0], sheathed: true }, // hanging by its hilt, in its scabbard
 * ]);
 * ```
 *
 * @level whole
 * @need several things as one: an armful, a load on a back, a laid table, a hoard
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { layFrame } from '../builder/builder-frame.js';
import { TRS } from '../builder/primitives.js';
import { builderOf } from './craft.js';
import { buildThing } from './thing-kinds.js';
import { buildSheath, buildTool, lyingFlat, toolOf } from './build-tool.js';

const _along = new Vector3(),
  _across = new Vector3(),
  _up = new Vector3();

// A frame whose z runs `towards` a way, its y as near to upright as that allows, turned by `roll` about the way itself.
function runningTo([x, y, z], towards, roll) {
  _along.set(...towards).normalize();
  _up.set(0, 1, 0);
  if (Math.abs(_along.y) > 0.999) _up.set(0, 0, 1);
  _across.crossVectors(_up, _along).normalize();
  _up.crossVectors(_along, _across);
  return new Matrix4().makeBasis(_across, _up, _along).setPosition(x, y, z).multiply(new Matrix4().makeRotationZ(roll));
}

/**
 * One of them.
 *
 * @typedef {object} GroupRow
 * @property {string} [thing] The name of a thing (thing-kinds.js), or `tool`, the name of a tool (tool-kinds.js).
 * @property {string} [tool]
 * @property {string} [house] The name of a kind of house, or of a part of one made as a kind, where the group is given `houses`: a wall, a doorway, a roof.
 * @property {number[]} [at=[0, 0, 0]] Where its foot stands, or the middle of a tool's grip: `[x, y, z]` metres.
 * @property {number} [turn=0] About the upright, radians; then `tip`, its head forward, and `roll`, its head to the left.
 * @property {number} [tip=0]
 * @property {number} [roll=0]
 * @property {number[]} [towards] In place of `turn` and `tip`, the way its front or a tool's working end points; `roll` is then about that way.
 * @property {number} [size=1] How many times its own size it is.
 * @property {boolean} [flat] A blade that lies loose: the breadth of it and of its guard are level.
 * @property {boolean} [sheathed] A tool in what it is put into: its blade is not built, only its hilt.
 * What else a row says is told to the thing or the tool as `buildThing` and `buildTool` take it: a size, a color, a part by its name.
 */

/**
 * Builds them all.
 *
 * @param {object} into A builder, or a table of builders by stuff.
 * @param {GroupRow[]} rows
 * @param {object} [options]
 * @param {Matrix4} [options.at] Where the group stands.
 * @param {number} [options.seed=1] A row without a `seed` of its own takes one from this, each another.
 * @param {number} [options.detail] 0 near, 1 and 2 farther off, for those that say none.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @param {{ buildInto: Function }} [options.houses] A house kit (`createHouseKit`), for rows that name a `house`.
 * @returns {object[]} The joints of each one's parts, by their names, in the rows' order.
 */
export function buildGroup(into, rows, { at: standsAt, seed = 1, detail, list, houses } = {}) {
  return rows.map((row, i) => {
    const { thing, tool, house, at = [0, 0, 0], turn = 0, tip = 0, roll = 0, towards, flat, sheathed, ...words } = row,
      frame = towards ? runningTo(at, towards, roll) : TRS(...at, 1, 1, 1, turn, tip, roll).clone(),
      told = { seed: seed + i, ...(detail !== undefined && { detail }), ...words, at: standsAt ? frame.premultiply(standsAt) : frame };
    if (thing) return buildThing(into, thing, told, list);
    if (!tool && !house) throw new Error(`Row ${i} of a group names no thing, no tool and no house`);
    const { size = 1, ...own } = told;
    if (flat) own.at = own.at.clone().multiply(lyingFlat());
    if (size !== 1) own.at = own.at.clone().multiply(new Matrix4().makeScale(size, size, size));
    if (house) {
      if (!houses) throw new Error(`Row ${i} of a group is the house "${house}": give the kit that builds it as "houses"`);
      const { at: stands, detail: _near, ...words } = own,
        builder = builderOf(into, 'stone'),
        takeOff = layFrame(builder, stands),
        joints = houses.buildInto(builder, house, words);
      takeOff();
      return joints;
    }
    const whole = builderOf(into, 'wood'); // a tool is one piece, whatever it is made of
    if (!sheathed) return buildTool(whole, tool, own, { list });
    const kind = toolOf(tool, list),
      { blade: hidden, ...hilt } = kind.recipe,
      { blade, ...seen } = own;
    if (!kind.sheath || !hidden) throw new Error(`A ${tool} has nothing to be put into`);
    const worn = { ...kind, recipe: { ...kind.recipe, blade: { ...hidden, ...blade } } }; // the sheath is of the row's own blade
    buildSheath(whole, worn, { at: own.at, ...(own.leather && { leather: own.leather }), ...(detail !== undefined && { detail }) });
    return buildTool(whole, { ...kind, recipe: hilt }, seen, { list });
  });
}
