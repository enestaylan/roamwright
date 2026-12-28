/**
 * A building told as data (its outline, storeys, rooms, doors, stairs and front) read into what is built, walked through and seen: each room with its
 * walls, each wall with its openings, and which rooms see one another by them. The whole form is in docs/walk-in-buildings.md. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8, leaves: 2 }] } }],
 * });
 * building.rooms.map(room => room.name); // ['hall']
 * building.doors[0].b; // null: it leads out of doors
 * ```
 *
 * @level part
 * @need a building of several storeys whose rooms one walks into, out of a plan as data
 * @module
 */
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { cutRooms } from './plan-rooms.js';
import { frontsOf, wallsOf } from './plan-walls.js';

/** The thickness of a floor with the ceiling's slab under it, metres. */
export const SLAB = 0.3;

/** What a room has that says nothing of it. */
export const ROOM_STYLE = Object.freeze({
  floor: Object.freeze({ surface: 'tile', colour: 0xb4ada0, wear: 0.2, seed: 60 }),
  wall: Object.freeze({ surface: 'paint', colour: 0xe6e2d8, wear: 0.03 }),
  ceiling: Object.freeze({ surface: 'paint', colour: 0xefede6, wear: 0.03 }),
  door: Object.freeze({}),
  lamps: Object.freeze({ every: 3.2, colour: 0xfff4e2, power: 1 }),
  rail: Object.freeze({ high: 1, colour: 0x55585c, hand: 0x7a5534 }),
  thick: 0.15,
});

const ROOF = Object.freeze({ kind: 'flat', slope: 0.5, eave: 0.5, surface: 'felt', colour: 0x77736b, wear: 0.5 }), // what it has that says nothing of it
  WAYS = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] },
  CLEAR = 1.1, // metres kept free before a stair
  LEAST_TREAD = 0.2; // metres: on less nobody walks

const boxOf = ([x0, z0, x1, z1]) => {
  const [a, b, c, d] = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
  return [[a, b], [a, d], [c, d], [c, b]]; // prettier-ignore
};
const isIn = (room, [x, z]) => room.parts.some(part => insidePolygon(part, x, z));

// One stair of a storey: its flights from the foot up, with the hole it needs over it.
function readStair(told, { storey, where, style }) {
  const { area, up = '-z', turns = 0, hand = 1, rise = 0.165, surface = 'granite', colour = 0x9d988f, rail = {} } = told,
    way = WAYS[up];
  if (!way) throw new TypeError(`${where}: a stair goes up by ${Object.keys(WAYS).join(', ')} (it is ${JSON.stringify(up)})`);
  if (!(area?.length === 4)) throw new TypeError(`${where}: a stair needs its \`area\`, [x0, z0, x1, z1]`);
  const hole = boxOf(area),
    [[x0, z0], , [x1, z1]] = hole,
    middle = [(x0 + x1) / 2, (z0 + z1) / 2],
    along = way[0] ? x1 - x0 : z1 - z0,
    across = way[0] ? z1 - z0 : x1 - x0,
    left = [way[1], -way[0]], // of one who goes up it
    count = Math.max(turns ? 4 : 2, Math.round(storey.height / rise)),
    at = (u, v) => [middle[0] + way[0] * (u - along / 2) + left[0] * v, middle[1] + way[1] * (u - along / 2) + left[1] * v],
    look = { surface, colour, rail: rail && { ...style.rail, ...rail } };
  const flights = [];
  let landing = null;
  if (turns) {
    const wide = Math.min(told.wide ?? across / 2 - 0.05, across / 2),
      deep = Math.max(told.landing ?? wide, 0.8),
      first = Math.ceil(count / 2),
      half = storey.y + (storey.height * first) / count,
      side = hand * (across / 2 - wide / 2),
      run = along - deep;
    if (run / first < LEAST_TREAD)
      throw new RangeError(`${where}: a stair of ${count} steps in two flights needs more than ${along.toFixed(1)} m of length`);
    flights.push(
      { ...look, from: at(0, -side), to: at(run, -side), y0: storey.y, y1: half, width: wide, steps: first },
      { ...look, from: at(run, side), to: at(0, side), y0: half, y1: storey.y + storey.height, width: wide, steps: count - first },
    );
    const [a, b] = [at(run, -across / 2), at(along, across / 2)];
    landing = { points: boxOf([...a, ...b]), y: half };
  } else {
    const wide = Math.min(told.wide ?? across, across);
    if (along / count < LEAST_TREAD)
      throw new RangeError(`${where}: a stair of ${count} steps needs more than ${along.toFixed(1)} m of length`);
    flights.push({ ...look, from: at(0, 0), to: at(along, 0), y0: storey.y, y1: storey.y + storey.height, width: wide, steps: count });
  }
  // the side one arrives over, as the middle of that edge of the hole
  return { ...look, hole, middle, flights, landing, way, arrives: turns ? at(0, 0) : at(along, 0), storey: storey.index };
}

// The ground a stair takes with what must be free before one of its ends, as an outline.
function beforeIt({ hole: [[x0, z0], , [x1, z1]], way: [wx, wz] }, end) {
  const [ox, oz] = [wx * end * CLEAR, wz * end * CLEAR];
  return boxOf([x0 + Math.min(0, ox), z0 + Math.min(0, oz), x1 + Math.max(0, ox), z1 + Math.max(0, oz)]);
}

/**
 * Reads a plan.
 *
 * @param {object} plan As docs/walk-in-buildings.md has it: `name`, `at`, `y`, `turn`, `outline`, `cellars`, `storeys`, `front`, `fronts`, `roof`, `style`.
 * @returns {{ name: string, at: number[], y: number, turn: number, outline: number[][], storeys: object[], rooms: object[], cells: object[], walls: object[], doors: object[],
 *   fronts: object[], stairs: object[], roof: object, base: number, top: number }} All in the plan's own frame, metres, heights counted from its ground floor. A `room` has its `parts`,
 *   its `round`, `y` and `height`, its stuffs and the `cell` it belongs to: rooms with no floor between them are one cell. A `wall` has its two rooms `a` and `b` (null: out of doors),
 *   the line `from` `to` with b to its right, its `kind` ('wall', 'open', 'glass' or 'outer'), and its `holes`.
 * @throws {TypeError | RangeError} What cannot stand, by the names of storey and room.
 */
export function readBuilding(plan) {
  const { name, at = [0, 0], y = 0, turn = 0, cellars = 0, front = {}, fronts = [], roof = {} } = plan,
    who = `The building "${name}"`;
  if (!name) throw new TypeError('A building needs a `name`');
  if (!plan.outline || !plan.storeys?.length) throw new TypeError(`${who} needs an \`outline\` and \`storeys\``);
  const style = { ...ROOM_STYLE, ...plan.style },
    stuffOf = (part, told) => (told === null ? null : { ...ROOM_STYLE[part], ...style[part], ...told }),
    outline = cleanOutline(plan.outline);
  let level = 0;
  for (let i = 0; i < cellars; i++) level -= plan.storeys[i].height;
  const base = level,
    rooms = [],
    storeys = plan.storeys.map((told, index) => {
      const own = told.outline ? cleanOutline(told.outline) : outline,
        where = `${who}, storey ${told.name ?? index}`,
        storey = {
          index,
          name: told.name ?? String(index - cellars),
          y: level,
          height: told.height,
          outline: own,
          told,
          where,
          isCellar: index < cellars,
        };
      if (!(told.height > 1.5)) throw new RangeError(`${where}: its \`height\` is ${told.height}`);
      level += told.height;
      storey.rooms = cutRooms(told.rooms, own, where).map(room => {
        const { told: words } = room;
        return Object.assign(room, {
          ...{ id: rooms.length, storey: index, where: `${where}, room "${room.name}"` },
          ...{ y: storey.y, height: told.height, isSky: words.sky === true, over: words.over ?? null, holes: [], wells: [], taken: [] },
          ...{
            floor: stuffOf('floor', words.floor),
            wall: stuffOf('wall', words.wall),
            ceiling: stuffOf('ceiling', words.ceiling),
            lamps: words.lamps === undefined ? style.lamps : words.lamps && { ...ROOM_STYLE.lamps, ...style.lamps, ...words.lamps },
          },
        });
      });
      for (const room of storey.rooms) rooms.push(Object.assign(room, { id: rooms.length }));
      const floors = storey.rooms.reduce((sum, room) => sum + room.area, 0),
        all = polygonArea(own);
      if (Math.abs(floors - all) > 0.02 * all + 0.5)
        throw new RangeError(`${where}: its rooms take ${floors.toFixed(1)} square metres of ${all.toFixed(1)}`);
      return storey;
    });

  // Rooms with no floor between them are one cell.
  const cellOf = room => {
    if (!room.over) return room.id;
    const under = storeys[room.storey - 1]?.rooms.find(each => each.name === room.over);
    if (!under) throw new TypeError(`${room.where} is over "${room.over}", which is no room of the storey below`);
    room.under = under;
    return cellOf(under);
  };
  for (const room of rooms) room.cell = cellOf(room);

  const stairs = storeys.flatMap(storey =>
    (storey.told.stairs ?? []).map(told => {
      const stair = readStair(told, { storey, where: storey.where, style }),
        room = storey.rooms.find(each => isIn(each, stair.middle)),
        above = storeys[storey.index + 1]?.rooms.find(each => isIn(each, stair.middle));
      if (!room) throw new RangeError(`${storey.where}: a stair stands outside every room, at ${stair.middle}`);
      if (!above) throw new RangeError(`${storey.where}: a stair at ${stair.middle} has no storey over it to lead to`);
      Object.assign(stair, { room: room.id, above: above.id });
      // nothing else stands on it, nor where one sets foot on it or leaves it
      room.taken.push(beforeIt(stair, -1));
      above.taken.push(beforeIt(stair, stair.landing ? -1 : 1));
      if (!above.over) {
        room.wells.push(stair.hole);
        above.holes.push(stair);
      }
      return stair;
    }),
  );
  const outside = frontsOf({ storeys, front, fronts, cellars }),
    { walls, doors } = wallsOf({ storeys, style, fronts: outside, who }),
    cells = [...new Set(rooms.map(room => room.cell))].map(id => {
      const own = rooms.filter(room => room.cell === id);
      return { id, rooms: own, isSky: own[0].isSky, y0: own[0].y, y1: Math.max(...own.map(room => room.y + room.height)) };
    });
  return {
    ...{ name, at, y, turn, outline, storeys, rooms, cells, walls, doors, fronts: outside, stairs, style, base, top: level },
    roof: { ...ROOF, ...roof },
  };
}

/**
 * The ground a building takes out of the land, as a hole of `layGround`: without it grass grows through its floor.
 *
 * @param {object} plan Of it are read `outline`, `at`, `y`, `turn`, `storeys` and `cellars`, how many of them lie under the ground.
 * @returns {import('../ground/laid-ground.js').GroundHole} In the world; `open`, for the building closes it.
 */
export function groundUnder(plan) {
  const { at = [0, 0], y = 0, turn = 0, cellars = 0, storeys } = plan,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    deep = storeys.slice(0, cellars).reduce((sum, { height }) => sum + height, 0);
  return { points: plan.outline.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]), y: y - deep - SLAB, open: true };
}
