/**
 * The sets of a dining room, told as one sees them on the way in: a bar with its stools, a bench along a wall with tables before it, tables with their chairs, a row of lamps. Each gives rows of things in the
 * room's own measure, metres from the left and metres in from the open front; `fromFront` lays them all in the plan, whichever way the room looks.
 *
 * ```js
 * import { barLine, fromFront, lampRow, tables, wallBench } from 'roamwright/geometry/rooms/dining-sets.js';
 *
 * const things = fromFront({ area: [0, 0, 12, 14], towards: '-z' }, [
 *   ...barLine({ at: [6, 12], long: 6, stools: { thing: 'highStool', high: 0.76 }, rack: { y: 4, drop: 1.9 } }),
 *   ...wallBench({ at: [0.4, 6], turn: Math.PI / 2, long: 6, bench: { cloth: 0x6b4426 } }),
 *   ...tables({ places: [[6, 4], [8.5, 4.2]], wide: 1.2, deep: 0.8, chairs: 4, chair: { thing: 'paddedChair', cloth: 0x5a6a4a } }),
 *   ...lampRow({ from: [3.5, 12], to: [8.5, 12], y: 4, lamp: { thing: 'shadeLamp', wide: 0.3, drop: 1.6 } }),
 * ]);
 * const room = { name: 'dining', things, towards: '-z' }; // a room of a plan, x from 0 to 12 and z from 0 to 14, open at z = 14
 * ```
 *
 * @level part
 * @need a restaurant or a bar laid out as I remember it, not in even rows
 * @module
 */
import { tableWithChairs } from './cafe-tables.js';

const RIGHT = Math.PI / 2,
  // which way a thing with its back to the far wall looks, by the way one goes in
  LOOKS = { '-z': 0, '+z': Math.PI, '-x': RIGHT, '+x': -RIGHT };

/**
 * Lays rows told round a middle of their own, their front to +z, into a room's measure, as `fromFront` takes them.
 *
 * @param {{ thing: string, places: number[][] }[]} rows @param {number[]} at The middle, `[across, in]`. @param {number} [turn=0] Radians, as a thing there is turned.
 * @returns {{ thing: string, places: number[][] }[]} The same rows with their places in the room.
 */
export const laid = (rows, at, turn = 0) => {
  const [u, v] = at,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return rows.map(row => ({
    ...row,
    places: row.places.map(([x, z, yaw = 0]) => [u + x * cos + z * sin, v + x * sin - z * cos, yaw + turn]),
  }));
};

/**
 * Lays rows told from a room's front into the plan.
 *
 * @param {object} room
 * @param {number[]} room.area `[x0, z0, x1, z1]`, the room's corners in the plan, metres.
 * @param {'-z' | '+z' | '-x' | '+x'} room.towards The way one goes in: away from its open front.
 * @param {{ thing: string, places: number[][] }[]} rows Places are `[across, in, turn]`: metres from the left wall as one comes in, metres from the front, and radians. At a turn of 0 a thing looks back at
 *   whoever comes in; at a quarter turn, `Math.PI / 2`, from the left wall to the right.
 * @returns {{ thing: string, places: number[][] }[]} The same rows with their places in the plan, `[x, z, yaw]`.
 */
export function fromFront({ area: [x0, z0, x1, z1], towards }, rows) {
  const looks = LOOKS[towards];
  if (looks === undefined)
    throw new RangeError(`fromFront: a room looks towards one of ${Object.keys(LOOKS).join(', ')}, not "${towards}"`);
  const [cos, sin] = [Math.round(Math.cos(looks)), Math.round(Math.sin(looks))],
    // the left end of the front
    [x, z] = { '-z': [x0, z1], '+z': [x1, z0], '-x': [x1, z1], '+x': [x0, z0] }[towards];
  return rows.map(row => ({
    ...row,
    places: row.places.map(([u, v, turn = 0]) => [x + u * cos - v * sin, z - u * sin - v * cos, looks + turn]),
  }));
}

/**
 * Middles of what stands every so often along a stretch, about its own middle.
 *
 * @param {number} long Metres. @param {number} every From one to the next, at least.
 * @returns {number[]} Metres from the middle, from left to right; never none.
 */
export const evenly = (long, every) => {
  const many = Math.max(1, Math.floor(long / every + 1e-6));
  return Array.from({ length: many }, (_, i) => ((i + 0.5) / many - 0.5) * long);
};

/**
 * A bar one sits or orders at: its counter, stools before it, what hangs over it and what stands on it.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the counter, `[across, in]`. @param {number} [o.turn=0] Which way its front looks.
 * @param {number} o.long Metres. @param {number} [o.deep=0.7] @param {number} [o.high=1.06]
 * @param {object} [o.counter] What else its counter is told, or another `thing` for it.
 * @param {{ thing?: string, every?: number, off?: number }} [o.stools] What stands before it, `every` so many metres, `off` from its edge to the middle of a seat; none without it.
 * @param {object} [o.rack] What hangs over it, `barRack` or another `thing`: its `y`, the ceiling's height, and its own words.
 * @param {Array<{ thing: string, along: number, across?: number, turn?: number, up?: number }>} [o.bears=[]] What stands on it: `along` metres from its middle, `across` metres to the front.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function barLine({ at, turn = 0, long, deep = 0.7, high = 1.06, counter = {}, stools, rack, bears = [] }) {
  const rows = [{ thing: 'barCounter', wide: long, deep, high, ...counter, places: [[0, 0]] }];
  if (stools) {
    const { thing = 'highStool', every = 0.62, off = 0.24, ...told } = stools;
    // none is as straight as the next
    rows.push({ thing, ...told, places: evenly(long - 0.3, every).map((x, i) => [x, deep / 2 + off + 0.05 * Math.sin(i * 5.3), Math.PI + 0.2 * Math.sin(i * 3.1)]) }); // prettier-ignore
  }
  if (rack) rows.push({ thing: 'barRack', wide: long - 0.3, ...rack, places: [[0, 0]] });
  for (const { along, across = 0, turn: yaw = 0, up = 0, ...told } of bears)
    rows.push({ ...told, y: high + up, places: [[along, across, yaw]] });
  return laid(rows, at, turn);
}

/**
 * A bench along a wall with a table before every so many metres of it, and a chair or two across from whoever sits on the bench.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the bench. @param {number} [o.turn=0] Which way it looks: away from its wall.
 * @param {number} o.long Metres. @param {number} [o.every=1.5] From one table to the next. @param {number} [o.deep=0.6] Of the bench.
 * @param {object} [o.bench] What else that is told, or another `thing` for it. @param {{ thing: string, wide?: number, deep?: number }} [o.table] @param {{ thing: string }} [o.chair]
 * @param {number} [o.chairs=1] At each table. @param {Array<{ thing: string, y: number }>} [o.bears=[]] What stands on the tables, in turn, one on each.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function wallBench({
  at,
  turn = 0,
  long,
  every = 1.5,
  deep = 0.6,
  bench = {},
  table: { wide = 0.75, deep: broad = 0.7, ...table } = { thing: 'footTable', round: false },
  chair = { thing: 'chair' },
  chairs = 1,
  bears = [],
}) {
  const spots = evenly(long, every),
    middle = deep / 2 + broad / 2 - 0.06; // the table's edge comes over the edge of the bench
  return laid(
    [
      { thing: 'paddedBench', wide: long, deep, ...bench, places: [[0, 0]] },
      { ...table, wide, deep: broad, places: spots.map(x => [x, middle]) },
      {
        ...chair,
        places: spots.flatMap((x, i) =>
          Array.from({ length: chairs }, (_, k) => [
            x + ((k + 0.5) / chairs - 0.5) * wide,
            middle + broad / 2 + 0.2 + 0.06 * Math.sin(i * 7 + k),
            Math.PI + 0.16 * Math.sin(i * 5 + k * 2),
          ]),
        ),
      },
      ...bears.map((thing, i) => ({
        ...thing,
        places: spots.filter((_, k) => k % bears.length === i).map(x => [x + 0.12, middle + 0.05]),
      })),
    ].filter(({ places }) => places.length),
    at,
    turn,
  );
}

/**
 * Several tables of one kind, each with its chairs, as `tableWithChairs` sets one.
 *
 * @param {object} o Its words, and
 * @param {number[][]} o.places Where they stand, `[across, in, turn]`.
 * @param {number[]} [o.short=[]] Which of them have a chair less. @param {{ thing: string, y: number }[][]} [o.bears=[]] What stands on them: a list for each table in turn, over and over.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function tables({ places, short = [], bears = [], chairs = 4, ...told }) {
  return places.flatMap(([u, v, turn = 0], i) =>
    laid(
      tableWithChairs([0, 0], { ...told, chairs: chairs - (short.includes(i) ? 1 : 0), bears: bears[i % (bears.length || 1)] ?? [] }),
      [u, v],
      turn,
    ),
  );
}

/**
 * Lamps, or anything else that hangs, in a line.
 *
 * @param {object} o
 * @param {number[]} o.from `[across, in]` @param {number[]} o.to The line's two ends; the first and the last hang half a step within.
 * @param {number} [o.every=1.2] Metres. @param {number} o.y The ceiling's height. @param {object} o.lamp The thing and its words.
 * @param {number} [o.turn=0]
 * @returns {{ thing: string, places: number[][] }[]} One row for `fromFront`.
 */
export function lampRow({ from, to, every = 1.2, y, lamp, turn = 0 }) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    many = Math.max(1, Math.round(long / every));
  return [{ ...lamp, y, places: Array.from({ length: many }, (_, i) => [0, 1].map(axis => from[axis] + ((to[axis] - from[axis]) * (i + 0.5)) / many)).map(place => [...place, turn]) }]; // prettier-ignore
}
