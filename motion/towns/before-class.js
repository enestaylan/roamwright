/**
 * Where one stands who teaches: before the first row of a room's seats with the face to them, and up at the board on the wall they look at. Found from the seats themselves, whatever the room.
 *
 * ```js
 * const seats = [-1, 0, 1].flatMap(x => [3, 4, 5].map(z => ({ x, z, yaw: Math.PI }))), // three rows that look to -z
 *   floor = [[[-3, 0], [3, 0], [3, 6], [-3, 6]]];
 * beforeClass({ seats, solids: [], floor }); // [[0, 1.4, 0], [-0.4, 0.55, Math.PI, 'board'], ...]: `spots` for `createPosts`
 * ```
 *
 * @level part
 * @need a teacher before a class
 * @module
 */
import { lineDistance } from '../../geometry/ground/path-field.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const AGREE = 0.7, // of the seats' ways of looking, how much they have in common where there is a front
  BEFORE = [1.7, 1.3, 2.2, 1, 2.8], // metres before the first row, by liking
  ASIDE = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1],
  AT_BOARD = 0.42, // metres from the wall at which one writes on it
  FARTHEST = 6, // metres before the first row that is looked for a wall
  ROOM = 0.32, // metres one takes up
  OVER = 0.25; // metres over the floor up to which one steps on a thing

const edgeAway = (points, x, z) => lineDistance([...points, points[0]], x, z);

/**
 * @param {object} o
 * @param {{ x: number, z: number, yaw: number }[]} o.seats @param {{ points: number[][], y0: number, y1: number, floor?: boolean }[]} o.solids What stands in the room.
 * @param {number[][][]} o.floor Its outlines. @param {number} [o.y=0] How high its floor lies, metres.
 * @returns {(number | string)[][]} `[x, z, yaw]` where one speaks to the class, and where one writes, `[x, z, yaw, 'board']`; none where the seats look every way or there is no room before them.
 */
export function beforeClass({ seats, solids, floor, y = 0 }) {
  const sx = seats.reduce((sum, { yaw }) => sum + Math.sin(yaw), 0),
    sz = seats.reduce((sum, { yaw }) => sum + Math.cos(yaw), 0),
    whole = Math.hypot(sx, sz);
  if (!seats.length || whole < AGREE * seats.length) return [];
  const [ax, az] = [sx / whole, sz / whole], // the way they look
    facing = Math.atan2(ax, az),
    rows = seats.filter(({ yaw }) => Math.cos(yaw - facing) > AGREE),
    first = Math.max(...rows.map(({ x, z }) => x * ax + z * az)),
    sides = rows.map(({ x, z }) => x * az - z * ax),
    middle = (Math.min(...sides) + Math.max(...sides)) / 2,
    stands = solids.filter(({ floor: isFloor, y0, y1 }) => !isFloor && y0 < y + 1.9 && y1 > y + OVER),
    at = (ahead, aside) => [ax * (first + ahead) + az * (middle + aside), az * (first + ahead) - ax * (middle + aside)],
    isFree = ([x, z], room) =>
      floor.some(points => insidePolygon(points, x, z) && edgeAway(points, x, z) > room) &&
      !stands.some(({ points }) => insidePolygon(points, x, z) || edgeAway(points, x, z) < ROOM) &&
      !seats.some(seat => Math.hypot(seat.x - x, seat.z - z) < 2 * ROOM),
    isWay = (from, to) =>
      [0.2, 0.4, 0.6, 0.8].every(t => isFree([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], ROOM / 2));
  let speaks = null;
  for (const aside of ASIDE) for (const ahead of BEFORE) if (!speaks && isFree(at(ahead, aside), ROOM)) speaks = { ahead, aside };
  if (!speaks) return [];
  const here = at(speaks.ahead, speaks.aside),
    spots = [[...here, facing + Math.PI]];
  const isNear = to => spots.every(from => isWay(from, to)); // they go from any of them to any other
  // at the wall, as near the middle as one comes to it, and beside where one speaks
  for (const aside of [-0.5, 0.6, -1.2, 1.3, -1.9, 2]) {
    let far = null;
    for (let ahead = speaks.ahead; ahead < FARTHEST; ahead += 0.1) {
      const to = at(ahead, speaks.aside + aside);
      if (isFree(to, AT_BOARD)) far = to;
      else if (far) break;
    }
    if (spots.length < 3 && far && isNear(far)) spots.push([...far, facing, 'board']);
  }
  for (const aside of [1.1, -1.1]) {
    const to = at(speaks.ahead, speaks.aside + aside);
    if (isFree(to, ROOM) && isNear(to)) spots.push([...to, facing + Math.PI + aside * 0.25]);
  }
  return spots;
}
