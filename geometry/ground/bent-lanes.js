/**
 * Lanes that wind through a quarter nobody planned: families of them, each on its own bearing, as far apart as told and bent by slow waves. Asked at a place it says
 * how far the nearest lane is and which way a door there looks out onto it.
 *
 * ```js
 * import { bentLanes } from 'roamwright/geometry/ground/bent-lanes.js';
 *
 * const lanes = bentLanes([{ every: 23, half: 1.5, turn: 0.3, seed: 1.3 }, { every: 37, half: 1.4, turn: 1.87, seed: 4.1 }]);
 * lanes(12, -40); // null in a lane; else the bearing a house there faces, to the first family's nearest
 * ```
 *
 * @level place
 * @need lanes that wind between huts or tents, and which way each door faces
 * @module
 */

// `[metres aside, metres of x and of z to a radian, by how much of the seed]`
const BEND = [
  [9, 41, 0, 1],
  [7, 0, 31, -1.7],
  [3.5, 17, 17, 2.3],
];

/**
 * Where a place lies to the lanes of one family.
 *
 * @param {{ every: number, turn: number, seed: number, bend?: number }} family Metres from one lane to the next, the bearing they are counted across, their own bend,
 *   and how strong that is, 1 if not said.
 * @param {number} x
 * @param {number} z
 * @returns {{ off: number, yaw: number }} Metres to the middle of the nearest, and the turn a door there has to look out onto it.
 */
export function toLane({ every, turn, seed, bend = 1 }, x, z) {
  const across = (u, v) =>
      u * Math.cos(turn) +
      v * Math.sin(turn) +
      bend * BEND.reduce((sum, [far, wx, wz, by]) => sum + far * Math.sin((wx && wz ? (u + v) / wx : wx ? u / wx : v / wz) + by * seed), 0),
    past = ((across(x, z) % every) + every) % every,
    slope = [across(x + 0.5, z) - across(x - 0.5, z), across(x, z + 0.5) - across(x, z - 0.5)],
    way = past < every / 2 ? -1 : 1;
  return { off: Math.min(past, every - past), yaw: Math.atan2(way * slope[0], way * slope[1]) };
}

/**
 * Several families of them together.
 *
 * @param {{ every: number, half: number, turn: number, seed: number, bend?: number }[]} families As `toLane` takes one, and `half` its lanes' breadth, metres.
 * @returns {(x: number, z: number) => number | null} The turn of a door there, onto the first family's nearest; null in any of the lanes.
 */
export const bentLanes = families => (x, z) => {
  const places = families.map(family => toLane(family, x, z));
  return places.some(({ off }, i) => off < families[i].half) ? null : places[0].yaw;
};
