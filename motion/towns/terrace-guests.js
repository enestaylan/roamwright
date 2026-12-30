/**
 * Seats and approaches for `createPlacePeople` from the very furniture that stands on a terrace. Each party approaches by the nearest corner of a footway.
 *
 * ```js
 * import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
 * import { terraceGuests } from 'roamwright/motion/towns/terrace-guests.js';
 *
 * const tables = [tableWithChairs([1, 3], { chairs: 2 })];
 * const court = terraceGuests({
 *   tables, benches: [[6, 2, Math.PI]], table: { stay: { at: { eat: 2, chat: 3 } } },
 *   ways: [{ line: [[0, 0], [6, 0]] }], doors: [{ at: [0, 0] }, { at: [6, 0] }],
 * });
 * ```
 *
 * @level whole
 * @need people who sit at a terrace's tables and on its benches, and walk round them
 * @module
 */
import { onBench } from './place-spots.js';

const approach = (corners, [x, z]) => {
  let nearest,
    distance = Infinity;
  for (const corner of corners) {
    const away = Math.hypot(corner[0] - x, corner[1] - z);
    if (away < distance) {
      nearest = corner;
      distance = away;
    }
  }
  return nearest;
};

const ROOM = 0.45; // metres between a box and the middle of whoever goes by

// Rounds about a metre apart from one end of a box to the other.
function* alongBox({ wide, deep }, [x, z], yaw) {
  const count = Math.ceil(wide);
  for (let i = 0; i < count; i++) {
    const along = (wide * (i + 0.5)) / count - wide / 2;
    yield { x: x + along * Math.cos(yaw), z: z - along * Math.sin(yaw), r: deep / 2 + ROOM };
  }
}

/**
 * @param {object} [o] All positions in the plan's metres, angles in radians from +z towards +x.
 * @param {object[][]} [o.tables=[]] One group of rows per table from `tableWithChairs`.
 * @param {number[][]} [o.benches=[]] Each bench's [x, z, yaw].
 * @param {{ line: number[][], width?: number }[]} [o.ways=[]] Footways through the terrace.
 * @param {{ at: number[], yaw?: number, busy?: number }[]} [o.doors=[]] Doors of the place, each at [x, z].
 * @param {{ box: { wide: number, deep: number }, places: number[][] }[]} [o.boxes=[]] Rows of boxes of green on the paving, as the thing `windowBox` has them,
 *   each at `[x, z, yaw]`: people go round them along their whole length.
 * @param {(x: number, z: number) => number[]} [o.onMap] From plan to map, the same coordinates if left out.
 * @param {number} [o.turn=0] How far the plan turns on the map.
 * @param {number} [o.y] Height of the paving, the ground's if left out.
 * @param {object} [o.table] Metres to the top (high, 0.74), to sit back (back, 0.1), to approach from the side (aside, 0.45), to keep clear (radius, 0.9), what its guests do and when (stay, a `Stay`).
 * @param {object} [o.bench] Seat spacing as for `onBench`, radius to keep clear (0.8 metres), and `stay` as for the tables.
 * @returns {{ways: object[], doors: object[], stays: object[], blocks: object[]}} Options for `createPlacePeople`.
 */
export function terraceGuests({
  tables = [],
  benches = [],
  ways = [],
  doors = [],
  boxes = [],
  onMap = (x, z) => [x, z],
  turn = 0,
  y,
  table = {},
  bench = {},
} = {}) {
  const corners = ways.flatMap(({ line }) => line),
    point = ([x, z]) => onMap(x, z),
    put = ({ x, z, yaw, ...more }) => {
      const [east, south] = onMap(x, z);
      return { x: east, z: south, ...(yaw !== undefined && { yaw: yaw + turn }), ...more };
    },
    blocks = [],
    seats = ([x, z], radius, spots, stay) => {
      blocks.push(put({ x, z, r: radius }));
      const via = approach(corners, [x, z]);
      return { spots: spots.map(put), rest: 'sit', ...(via && { by: [point(via)] }), ...stay };
    },
    { back = 0.1, high = 0.74, aside = 0.45 } = table,
    chair = ([x, z, yaw]) => ({
      x: x - Math.sin(yaw) * back,
      z: z - Math.cos(yaw) * back,
      yaw,
      ...(y !== undefined && { y }),
      table: high,
      aside,
    }),
    stays = tables.map(([top, chairs]) => seats(top.places[0], table.radius ?? 0.9, chairs.places.map(chair), table.stay));
  for (const at of benches) {
    const [x, z, yaw = 0] = at,
      { count, apart, offsets, back } = bench,
      { spots } = onBench({ x, z, yaw, count, apart, offsets, back, y });
    stays.push(seats(at, bench.radius ?? 0.8, spots, bench.stay));
  }
  for (const { box, places } of boxes)
    for (const [x, z, yaw = 0] of places) for (const at of alongBox(box, [x, z], yaw)) blocks.push(put(at));
  return {
    ways: ways.map(({ line, ...way }) => ({ ...way, line: line.map(point) })),
    doors: doors.map(({ at: [x, z], ...door }) => put({ x, z, ...door })),
    stays,
    blocks,
  };
}
