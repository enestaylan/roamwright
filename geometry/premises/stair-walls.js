/**
 * The walls beside a building's stairs, and how high its treads and landings are along them: for what hangs there, which climbs with them. Worker-safe.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { stretchesOf } from 'roamwright/geometry/premises/room-dressing.js';
 * import { climbsAlong } from 'roamwright/geometry/premises/stair-walls.js';
 *
 * const storey = { height: 3.2, rooms: { name: 'hall', doors: [{ at: [1.6, 0] }] } },
 *   outline = [[0, 0], [0, 7], [3.2, 7], [3.2, 0]],
 *   house = readBuilding({ name: 'House', outline, storeys: [{ ...storey, stairs: [{ area: [0.4, 1, 1.4, 6], up: '+z' }] }, storey] }),
 *   [hall] = house.rooms,
 *   climbs = stretchesOf(house, hall).flatMap(stretch => climbsAlong(house, hall, stretch));
 * console.log(climbs[0].part, climbs[0].footAt(climbs[0].u0)); // flight, and how high one stands at that end
 * ```
 *
 * @level part
 * @need pictures that climb with a stair, something on the wall of a landing
 * @module
 */

const NEAR = 0.3; // metres from the edge of a flight to a wall that is beside it

/**
 * Where a stair goes along a wall.
 *
 * @typedef {object} Climb
 * @property {'flight' | 'landing'} part What of the stair is there.
 * @property {number} above The room it goes up to: the wall goes on there, for no floor parts the two over a stair.
 * @property {number} u0 Metres along the wall's frame, from here
 * @property {number} u1 to here.
 * @property {(u: number) => number} footAt How high one stands there, over the plan's ground floor: the line through the edges of the treads.
 */

/**
 * Where the stairs that go up from a room go along one of its walls.
 *
 * @param {{ stairs: object[] }} building Of `readBuilding`.
 * @param {{ id: number }} room One of its rooms.
 * @param {{ frame: object, offset: number, u0: number, u1: number }} stretch One of its walls (`stretchesOf`).
 * @returns {Climb[]} Round stairs have none.
 */
export function climbsAlong(building, room, { frame, offset, u0: begins, u1: ends }) {
  const place = ([x, z]) => {
      const [dx, dz] = [x - frame.x, z - frame.z];
      return [dx * frame.ax + dz * frame.az, dx * frame.nx + dz * frame.nz - offset];
    },
    found = [];
  // one side of a stair, where it lies along this wall
  const add = (stair, part, from, to, y0, y1) => {
    const [[a, outA], [b, outB]] = [place(from), place(to)];
    if (Math.max(Math.abs(outA), Math.abs(outB)) > NEAR || Math.abs(b - a) < NEAR) return;
    const [u0, u1] = [Math.max(begins, Math.min(a, b)), Math.min(ends, Math.max(a, b))];
    if (u1 > u0) found.push({ part, above: stair.above, u0, u1, footAt: u => y0 + ((y1 - y0) * (u - a)) / (b - a) });
  };
  for (const stair of building.stairs) {
    const { flights, landing } = stair;
    if (stair.room !== room.id) continue;
    for (const { from, to, y0, y1, width } of flights) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        aside = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long].map(value => (value * width) / 2);
      for (const side of [-1, 1])
        add(stair, 'flight', ...[from, to].map(point => point.map((value, axis) => value + aside[axis] * side)), y0, y1);
    }
    landing?.points.forEach((point, i, { length }) => add(stair, 'landing', point, landing.points[(i + 1) % length], landing.y, landing.y));
  }
  return found;
}
