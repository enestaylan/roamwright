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
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { standingGround } from '../ground/standing-ground.js';
import { standing } from './craft.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { THINGS, buildThing } from './thing-kinds.js';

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
 * @property {number} [turn=0] Radians about the upright, as a house's row says it; at 0 its front looks to +z, and a quarter turn on to +x.
 * @property {number} [tip=0] How far it leans to its front, radians: a log down a slope; and `roll` to its left: a wagon with a broken wheel.
 * @property {number} [roll=0]
 * @property {number} [lies] How far it reaches along its own x from where it stands, metres, for what lies there: a felled trunk, a beam, a wall that
 *   came down. It is tipped so that its far end is on the ground too.
 * @property {[number, number] | true} [stops] Half the breadth and half the depth of what one walks round, or `true` for what its own parts say
 *   stops one (their `solids`: a ruin's walls, not its doorway); none if not said.
 * @property {object} [told] What `buildThing` is told of it.
 */

/** What a row may hold: any of these and no other word. */
const ROW = Object.freeze({
  kind: 'text',
  'x?': 'number',
  'z?': 'number',
  'up?': 'number',
  'level?': 'number',
  'onGround?': 'boolean',
  'turn?': 'number',
  'tip?': 'number',
  'roll?': 'number',
  'lies?': 'number',
  'stops?': 'any',
  'told?': 'object',
});

/**
 * Stands things on a set, one after another, each with a chance of its own from the set's.
 *
 * @param {object} set Its ground `Y(x, z)`, `build((kit, random) => ...)` and `block(solid)`.
 * @param {ThingRow[]} rows
 * @param {object} [options]
 * @param {number} [options.detail=1] How finely they are made: 0 at hand, 1 across a street, 2 from afar.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The joints of each one's parts, by their names.
 * @throws {TypeError} Before anything is built, for a row with a word that is not one of a thing's (which row, the word, and all there are), or one that is to follow the ground and has no
 *   part that can.
 */
export function standThings(set, rows, { detail = 1, list } = {}) {
  const made = [];
  checkWholeRows('standThings', 'rows', rows, ROW);
  checkGround(rows, list);
  set.build((kit, random) => {
    for (const { kind, x = 0, z = 0, up = 0, level, onGround, lies, turn = 0, tip = 0, roll = 0, stops, told } of rows) {
      const at = standing(x, (level ?? set.Y(x, z)) + up, z, turn, tip),
        leans = lies ? slopeUnder(set, x, z, turn, lies) : roll;
      if (leans) at.multiply(new Matrix4().makeRotationZ(leans));
      made.push(buildThing(kit, kind, { at, detail, seed: 1 + random() * 1e6, ...(onGround && { groundAt: set.Y }), ...told }, list));
      if (stops === true) for (const solid of standingGround(made.at(-1)).solids) set.block(blocks(solid));
      else if (stops) set.block({ x, z, hx: stops[0], hz: stops[1], ...(turn && { rot: turn }) });
    }
  });
  return made;
}

// A row that is to follow the ground, of a kind with no part that can, is refused by its number and its kind.
function checkGround(rows, list) {
  for (const [i, { kind, onGround, told = {} }] of rows.entries()) {
    if (!onGround) continue;
    const { recipe } = kindOf('thing', kind, { builtIn: THINGS, list }),
      // what is said by a part's name may put another part in its place; it may as well be a colour
      parts = Object.entries(recipe).map(([name, row]) => told[name]?.part ?? row?.part);
    if (!parts.some(part => part && 'groundAt' in part.takes))
      throw new TypeError(
        `standThings: rows[${i}]: no part of "${kind}" follows the ground: leave \`onGround\` out, and it stands at its place`,
      );
  }
}

// How far the ground rises from a place to another so far along a thing's own x, radians.
const slopeUnder = ({ Y }, x, z, turn, far) => Math.atan2(Y(x + Math.cos(turn) * far, z - Math.sin(turn) * far) - Y(x, z), far);
const blocks = ({ x, z, halfWide, halfDeep, turn, round }) =>
  round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, ...(turn && { rot: turn }) };
