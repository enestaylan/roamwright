/**
 * Houses stood on a set from rows of data: each a kind told with `defineKind('house', ...)`, on the ground where its row says, with what
 * stops a visitor, and the steps and floors that carry one, handed to the set. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js).
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { raiseHouses } from 'roamwright/geometry/towns/raised-houses.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 * import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('house', 'tollHouse', { title: 'Toll house', recipe: { walls: { part: wallMass, wide: 6, deep: 5, high: 7 } } });
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const space = { ground: () => 0, group: null };
 * const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
 * raiseHouses(set, [{ kind: 'tollHouse', x: 8, turn: Math.PI / 2 }], houses);
 * console.log(set.solid); // for the colliders
 * ```
 *
 * @level place
 * @need buildings of my own kinds on a stage, from a list, with what stops a visitor
 * @module
 */
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { tagGround } from '../builder/house-kit-palette.js';
import { standingGround } from '../ground/standing-ground.js';
import { HOUSES, buildHouse } from './house-kinds.js';

/**
 * Where a house stands on its set.
 *
 * @typedef {object} HouseRow
 * @property {string} kind Which one: a kind of house with a recipe.
 * @property {number} [x=0] Metres from the set's origin; `z` likewise.
 * @property {number} [z=0]
 * @property {number} [turn=0] Radians about the upright; at 0 its front looks to +z.
 * @property {number} [up=0] Metres its floor lies over the ground.
 * @property {number} [heel=0] Radians it leans over to its left, for what has foundered, been thrown down or run aground.
 * @property {[number, number]} [ground] The spot whose ground its floor is level with, where that is not its own.
 * @property {number} [level] The height of that ground itself, for what stands over water or carries the ground on it, a jetty or a stair.
 * @property {boolean} [fresh=false] It has only just been broken or laid: no damp and dirt has come up from the ground into its foot.
 * @property {number} [seed=1] Which chance its stones, lamps and boards are drawn by.
 * @property {[number, number, number, number][]} [stops] What else stops a visitor, in the house's own frame: a stall, a heap, a plot kept
 *   clear; its middle x and z, half its width and half its depth.
 * @property {object} [parts] What is different here, by the names of its parts.
 */

/** What a row may hold: any of these and no other word. */
const ROW = Object.freeze({
  kind: 'text',
  'x?': 'number',
  'z?': 'number',
  'turn?': 'number',
  'up?': 'number',
  'heel?': 'number',
  'ground?': 'numbers',
  'level?': 'number',
  'fresh?': 'boolean',
  'seed?': 'number',
  'stops?': 'any',
  'parts?': 'object',
});

const CLEAR = 40; // metres over the ground at which nothing of its damp is seen

// What stops a visitor, from the house's own frame to the set's.
function onSet({ x, z, halfWide, halfDeep, turn = 0, round }, row) {
  const cos = Math.cos(row.turn),
    sin = Math.sin(row.turn),
    at = { x: row.x + cos * x + sin * z, z: row.z - sin * x + cos * z };
  if (round) return { ...at, r: halfWide };
  const rot = row.turn + turn;
  return { ...at, hx: halfWide, hz: halfDeep, ...(rot && { rot }) };
}

/**
 * Builds one house by itself, at the origin of a kit of its own whatever is being built around it: a door that swings, a bridge that is let down,
 * a tower that is shown and hidden. Its meshes go into a group, and the group is moved.
 *
 * @param {ReturnType<typeof import('./house-kit.js').createHouseKit>} houses The house kit.
 * @param {string} kind Which one: a kind of house with a recipe.
 * @param {object} [options]
 * @param {number} [options.seed=1] Which chance it is drawn by.
 * @param {object} [options.parts] What is different of this one, by the names of its parts.
 * @param {Object<string, import('../builder/builder.js').GB>} [options.stuffs] Builders of stuffs the kit has none for, by their names.
 * @returns {object} The kit's builders, filled.
 */
export function houseAlone({ kitNew, site }, kind, { seed = 1, parts = {}, stuffs = {} } = {}) {
  const kit = kitNew(),
    { recipe, usual } = kindOf('house', kind, { builtIn: HOUSES }),
    frame = kit.wood.M, // one for every kit: while a set is being built, it stands at that set's origin
    around = frame.clone();
  for (const builder of Object.values(stuffs)) builder.M = frame;
  Object.assign(kit, stuffs);
  frame.identity();
  try {
    buildHouse(site(kit, { x: 0, z: 0, seed }), recipe, { seed, parts }, { usual });
  } finally {
    frame.copy(around);
  }
  return kit;
}

/**
 * Raises houses on a set, one after another. What is told `onGround` in one of them follows the set's own ground.
 *
 * @param {object} set Its ground `Y(x, z)`, `build(kit => ...)` and `block(solid)`; and, where a visitor goes up on them, `floor(deck)`, told
 *   each step and floor as a visit keeps them: `{ x, z, y, hx, hz, c, s }`, its height, its half sizes and the cosine and sine of its turn, and
 *   `k`, how much it rises for each metre towards its front, where it slopes.
 * @param {HouseRow[]} rows
 * @param {object} houses The house kit (`createHouseKit`), of which it takes:
 * @param {(x: number, y: number, z: number, turn: number, heel: number) => void} houses.kitPush Moves what is built next to a place, metres and radians.
 * @param {() => void} houses.kitPop Moves it back.
 * @param {(kit: object, told: {x: number, z: number, seed: number}) => object} houses.site Begins the site a house is built into.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The joints of each one's parts, by their names.
 * @throws {TypeError} Before anything is built, for a row with a word that is not one of a house's: which row, the word, and all there are.
 */
export function raiseHouses(set, rows, { kitPush, kitPop, site }, list) {
  return checkWholeRows('raiseHouses', 'rows', rows, ROW).map(told => {
    const row = { x: 0, z: 0, turn: 0, up: 0, heel: 0, seed: 1, stops: [], ...told },
      { recipe, usual } = kindOf('house', row.kind, { builtIn: HOUSES, list }),
      { x, z, seed, parts } = row;
    const ground = row.level ?? set.Y(...(row.ground ?? [x, z])),
      // the ground under what stands `onGround` in it, metres over its own floor
      groundAt = (aside, ahead) => {
        const at = onSet({ x: aside, z: ahead }, row);
        return set.Y(at.x, at.z) - ground - row.up;
      };
    let made;
    set.build(kit => {
      tagGround(kit, ground - 1000 - (row.fresh ? CLEAR : 0)); // a wall weathers from the ground up; tagged so far down, no street's lamps light it
      kitPush(x, ground + row.up, z, row.turn, row.heel);
      made = buildHouse(site({ ...kit, groundAt }, { x, z, seed }), recipe, { seed, parts }, { usual });
      kitPop();
    });
    const kept = row.stops.map(([sx, sz, halfWide, halfDeep]) => ({ x: sx, z: sz, halfWide, halfDeep }));
    const { solids, treads } = standingGround(made);
    for (const solid of [...solids, ...kept]) set.block(onSet(solid, row));
    if (set.floor)
      for (const { x: aside, z: ahead, y, halfWide, halfDeep, turn, slope } of treads) {
        const way = row.turn + turn;
        set.floor({
          ...onSet({ x: aside, z: ahead }, row),
          y: ground + row.up + y,
          ...{ hx: halfWide, hz: halfDeep, c: Math.cos(way), s: Math.sin(way) },
          ...(slope && { k: slope }),
        });
      }
    return made;
  });
}

/**
 * A stage in a town's own frame, for `raiseHouses` and `standThings`: x runs along the town's front as its `u`, and z out of the town, against its `v`,
 * so that a row stands where the town's plan says, whatever way the town looks.
 *
 * @param {import('./town-frame.js').TownFrame} town Its frame (`townFrame`).
 * @param {object} options
 * @param {object} options.kit What is built into.
 * @param {(x: number, z: number) => number} options.ground The land's height at a place of the world, metres.
 * @param {Function} options.kitAt The house kit's (`createHouseKit`).
 * @param {() => number} options.random Its numbers.
 * @param {(solid: object) => void} [options.addSolid] Told each thing that stops a walker, in the world: `{ x, z, r }`, or `{ x, z, hx, hz, rot, c, s }`.
 * @returns {{ rng: Function, solids: object[], Y: Function, build: Function, block: Function }} The stage; `solids` are those told so far.
 */
export function townStage(town, { kit, ground, kitAt, random, addSolid = () => {} }) {
  const solids = [];
  return {
    rng: random,
    solids,
    Y: (x, z) => ground(...town.world(x, -z)),
    build: work => kitAt(kit, town.x, 0, town.z, town.yaw, false, work, random),
    block({ x: u, z: v, rot = 0, ...size }) {
      const [x, z] = town.world(u, -v),
        turn = town.yaw + rot,
        solid = 'r' in size ? { x, z, ...size } : { x, z, ...size, rot: turn, c: Math.cos(turn), s: Math.sin(turn) };
      solids.push(solid);
      addSolid(solid);
    },
  };
}
