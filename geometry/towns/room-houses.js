/**
 * Raises a kind of house, or any piece of building told as one, in a room: a gate over a throne, a row of columns with gilt feet, a shaft with its
 * ladder. The parts are those of houses, temples and palaces (docs/make-a-house.md); what is written into the room is what `furnish` writes for a
 * thing: its shapes, and what stops whoever walks there. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { raiseInRoom } from 'roamwright/geometry/towns/room-houses.js';
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { archStones } from 'roamwright/geometry/towns/front-parts.js';
 * import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('house', 'throneGate', {
 *   title: 'Gate over a throne',
 *   usual: { stuff: 'polished', stone: 0xc99c50 },
 *   recipe: {
 *     posts: { part: pillar, aside: 2.5, pair: true, high: 4, color: 0x4f8a79 },
 *     arch: { part: archStones, up: 4, wide: 4.6, count: 21 },
 *   },
 * });
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const room = startRoom('hall', { x: 0, z: 0 });
 * raiseInRoom(room, [{ kind: 'throneGate', z: -10, y: 0.5 }], houses);
 * console.log(room.solid.length); // its two pillars
 * ```
 *
 * @level place
 * @need a gate, a row of columns or another piece of building inside a room
 * @module
 */
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { standingGround } from '../ground/standing-ground.js';
import { HOUSES, buildHouse } from './house-kinds.js';

/**
 * Where one stands in its room.
 *
 * @typedef {object} RoomHouse
 * @property {string} kind Which one: a kind of house with a recipe.
 * @property {number} [x=0] Metres from the room's middle; `z` likewise, and `y` over its floor.
 * @property {number} [y=0]
 * @property {number} [z=0]
 * @property {number} [turn=0] Radians about the upright; at 0 its front looks to +z.
 * @property {number} [seed=1] Which chance its stones and boards are drawn by.
 * @property {boolean} [bars=true] Whether what is solid of it stops whoever walks in the room.
 * @property {number[][]} [stops] What else of it stops them, in its own frame: `[aside, ahead, half its breadth, half its depth]`.
 * @property {number[][]} [shades] The boxes of it that keep the room's baked light off: `[aside, up, ahead, wide, high, deep]`, likewise.
 * @property {object} [parts] What is different here, by the names of its parts.
 */

/** What a row may hold: any of these and no other word. */
const ROW = Object.freeze({
  kind: 'text',
  'x?': 'number',
  'y?': 'number',
  'z?': 'number',
  'turn?': 'number',
  'seed?': 'number',
  'bars?': 'boolean',
  'stops?': 'any',
  'shades?': 'any',
  'parts?': 'object',
});

// The stuffs of a house by the surfaces of a room; a part may name any surface of the room itself as its `stuff` too.
const SURFACES = { wall: 'plaster', trim: 'metal', lit: 'flame', rubble: 'stone', timber: 'wood', roof: 'stone' };

const builtInto = room => ({
  ...Object.fromEntries(Object.entries(SURFACES).map(([stuff, surface]) => [stuff, room.B[surface]])),
  ...room.B,
});

// From the house's own frame to the room's place in the world.
function placeIn(room, { x, z, turn }, aside, ahead) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  return { x: room.O.x + x + cos * aside + sin * ahead, z: room.O.z + z - sin * aside + cos * ahead };
}

// What stops a walker.
function barIn(room, row, { x, z, halfWide, halfDeep, turn = 0, round }) {
  const at = placeIn(room, row, x, z);
  room.solid.push(round ? { ...at, r: halfWide } : { ...at, hx: halfWide, hz: halfDeep, rot: row.turn + turn });
}

// What keeps the baked light off, `up` its foot.
function shadeIn(room, row, [aside, up, ahead, wide, high, deep]) {
  const half = { hx: wide / 2, hy: high / 2, hz: deep / 2 };
  room.occluders.push({ ...placeIn(room, row, aside, ahead), y: row.y + up + half.hy, ...half, ry: row.turn });
}

/**
 * Raises them in a room, one after another.
 *
 * @param {object} room The room (`startRoom`).
 * @param {RoomHouse[]} rows
 * @param {object} houses The world's house kit (`createHouseKit`): its `site`, and its frame `kitFrame` with `kitPush` and `kitPop`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The joints of each one's parts, by their names, in the world's metres.
 * @throws {TypeError} Before anything is built, for a row with a word that is not one of these: which row, the word, and all there are.
 */
export function raiseInRoom(room, rows, houses, list) {
  checkWholeRows('raiseInRoom', 'rows', rows, ROW);
  const { kitFrame, kitPush, kitPop, site } = houses;
  const builders = Object.values(room.B),
    frames = builders.map(({ M }) => M),
    made = [];
  for (const builder of builders) builder.M = kitFrame;
  for (const told of rows) {
    const row = { x: 0, y: 0, z: 0, turn: 0, seed: 1, bars: true, stops: [], shades: [], ...told },
      { recipe, usual } = kindOf('house', row.kind, { builtIn: HOUSES, list }),
      { seed, parts } = row;
    kitPush(room.O.x + row.x, row.y, room.O.z + row.z, row.turn);
    const joints = buildHouse(site(builtInto(room), { seed }), recipe, { seed, parts }, { usual });
    kitPop();
    if (row.bars) for (const solid of standingGround(joints).solids) barIn(room, row, solid);
    for (const [x, z, halfWide, halfDeep] of row.stops) barIn(room, row, { x, z, halfWide, halfDeep });
    for (const shade of row.shades) shadeIn(room, row, shade);
    made.push(joints);
  }
  for (const [i, builder] of builders.entries()) builder.M = frames[i];
  return made;
}
