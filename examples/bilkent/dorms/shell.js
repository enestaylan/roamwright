/**
 * How a dormitory is told: its walls as a rhythm of bays, its storeys from the cellars up, and what stands at its doors. Each house is told in a frame of its own, its front to +z, x to the right of
 * who stands before it.
 * @module
 */
import { bayedOutline } from 'roamwright/geometry/premises/wall-bays.js';

const FOOT = 4, // metres its walls go down into the slope under its lowest floor
  SHUT = { wide: 1.8, leaves: 2, barred: true };

/** The colours the dormitories share. */
export const TRAVERTINE = 0xd9c8a6,
  WHITE = 0xe9e7df,
  RUST = 0x7b3d2c,
  GREEN = 0x1f5a4a;

/**
 * Bays of one look after another along a wall.
 * @param {number} side Which wall. @param {[string, number, number, number][]} rows Each `[look, from, to, deep]`, metres.
 * @returns {object[]} As `shellPlan` takes them.
 */
export const baysOf = (side, rows) => rows.map(([look, from, to, deep]) => ({ side, look, from, to, deep }));

/**
 * @param {object} house
 * @param {string} house.name What it is called. @param {number[]} house.at Where its own `[0, 0]` stands. @param {number} house.turn @param {number} house.y Its ground floor, metres.
 * @param {number[][]} house.outline Before its bays are cut, counter-clockwise. @param {object[]} [house.bays] Of `baysOf`. @param {Record<string, object | object[]>} [house.looks] The rows of `fronts` of each look.
 * @param {{ height: number, outline?: number[][], front?: object }[]} house.storeys From the lowest. @param {number} [house.cellars=0] How many of them are under the ground floor.
 * @param {(number[] | object)[]} house.doors Where one goes in: a place by the walls of the ground floor, or a row of a room's `doors` with the `storey` it is on. @param {object} house.front What all its walls are. @param {object[]} [house.fronts] Those of single walls, over that.
 * @param {object} [house.roof] @param {object} [house.around] What stands and lies before it.
 * @returns {object} A plan for `readBuilding`, its doors shut. A storey's number in `fronts` counts from the ground floor, 0, less for its cellars.
 */
export function shellPlan({
  name,
  at,
  turn,
  y,
  outline,
  bays = [],
  looks = {},
  storeys,
  cellars = 0,
  doors,
  front,
  fronts = [],
  roof,
  around,
  ...more
}) {
  const cut = bayedOutline(outline, bays),
    ways = doors.map(row => ({ ...SHUT, storey: 0, ...(Array.isArray(row) ? { at: row } : row) })),
    doorsOf = i => ways.filter(({ storey }) => storey === i - cellars - 1).map(({ storey, ...door }) => door),
    counted = ({ storeys: named, ...row }) => ({ ...row, ...(named && { storeys: named.map(i => i + cellars + 1) }) }),
    rows = [...cut.bays.flatMap(({ look, near }) => [looks[look]].flat().map(row => ({ near, ...row }))), ...fronts];
  return {
    ...{ name, at, turn, y, outline: cut.outline, cellars: cellars + 1, roof, front, around, ...more },
    fronts: rows.map(counted),
    storeys: [{ height: FOOT, front: null }, ...storeys].map(({ height, outline: own, front: words }, i) => ({
      ...{ height, ...(own && { outline: own }), ...(words !== undefined && { front: words }) },
      rooms: { name: 'rooms', doors: doorsOf(i) },
    })),
  };
}

/**
 * The walls of an outline one after another, each with what the rows of `fronts` ask of it.
 * @param {number[][]} outline @returns {{ near: number[], long: number, way: number[] }[]} The middle of each, its length, and which way it looks, `[x, z]`.
 */
export const wallsOf = outline =>
  outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      long = Math.hypot(bx - ax, bz - az);
    return { near: [(ax + bx) / 2, (az + bz) / 2], long, way: [-(bz - az) / long, (bx - ax) / long] };
  });

/**
 * A place before a wall, in the house's frame.
 * @param {number[]} from Where the wall begins, its outside to the right of who goes on to `to`. @param {number[]} to
 * @returns {{ at: (u: number, out?: number) => number[], place: (u: number, out?: number) => number[], turn: number, long: number }} `at` is `[x, z]`, `u` metres along it from its left end as seen from
 *   outside and `out` before it; `place` the same with the way out of the wall, as `things` take it.
 */
export function wallOf([ax, az], [bx, bz]) {
  const long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    at = (u, out = 0) => [ax + ux * u - uz * out, az + uz * u + ux * out],
    turn = Math.atan2(-uz, ux);
  return { at, turn, long, place: (u, out = 0) => [...at(u, out), turn] };
}

/** A name in solid letters on a wall. @param {string} text @param {number[]} place @param {number} y @param {object} more @returns {object} */
export const letters = (text, place, y, more) => ({ thing: 'wallName', letters: { text, out: 0.06, ...more }, y, places: [place] });

/**
 * The glass and the leaves in a doorway, shut.
 * @param {number[]} place In the face of the wall. @param {object} [o] @param {number} [o.y=0] @param {number} [o.wide=1.8] @param {number} [o.high=2.4] @param {number} [o.color] Its frames.
 * @param {number} [o.side=0] Panes to each side of its two leaves.
 * @returns {object} A row of `things`.
 */
export function leavesAt(place, { y = 0, wide = 1.8, high = 2.4, color = 0x2c2f31, side = 0 } = {}) {
  const over = high > 2.35 ? high - 2.15 : 0;
  return {
    thing: 'glazedEntrance',
    front: {
      wide: wide - 0.02,
      high: high - 0.02,
      across: 2 + side * 2,
      up: over ? [2.15, over - 0.02] : 1,
      doors: [{ column: side, columns: 2, high: Math.min(high - 0.04, 2.15), leaves: 2 }],
    },
    ...{ color, y, bars: false, places: [place] },
  };
}
