/**
 * Which room of which house a place of the world lies in, and what of one house stands in a room of another: the roof of a wing that was told too long, a porch, a wall. Houses that lean on one
 * another are told apart from it, for what only touches a wall is no fault. A world asks it of all its houses in its tests, and of whatever it plants or sets up. Worker-safe.
 *
 * ```js
 * const hut = (name, x, roof) => readBuilding({ name, at: [x, 0], outline: [[0, 0], [0, 8], [8, 8], [8, 0]], roof, storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2, 0] }] } }] }),
 *   rooms = roomsOfHouses([hut('west', 0), hut('east', 8)]);
 * console.log(rooms.at(4, 4, 1).house, rooms.at(12, 4, 1).house, rooms.at(4, 20, 1)); // west east null
 * console.log(strangersInRooms([hut('west', 0), hut('east', 8)]).length); // 0
 * ```
 *
 * @level part
 * @need to know that no roof, tree or creeper of one house comes into a room of the next
 * @module
 */
import { lineDistance } from '../ground/path-field.js';
import { lerp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { buildOutside } from './building-outside.js';

const TOUCHES = 0.25, // metres into a room that what leans on its wall may reach
  APART = 0.7, // metres from one place of a face that is looked at to the next
  MOST = 60; // places along a side of a face

/**
 * @typedef {object} RoomFound
 * @property {string} house The house's name.
 * @property {string} room Its room's.
 * @property {number} storey
 */

const boxOf = points => {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  },
  isInBox = ([x0, x1, z0, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

/**
 * The rooms of all houses, to be asked by place.
 *
 * @param {ReturnType<typeof import('./building-plan.js').readBuilding>[]} buildings Read of each: `name`, `at`, `y`, `turn` and `rooms`; its courts are open and no rooms.
 * @returns {{ at: (x: number, z: number, low: number, high?: number, spare?: number) => RoomFound | null }} `at`: the room which a place `[x, z]` of the world lies in with any height from `low` to `high`,
 *   by default that one height, at least `spare` metres (0) within its walls, over its floor and under its ceiling.
 */
export function roomsOfHouses(buildings) {
  const houses = buildings.map(({ name, at, y, turn, rooms }) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      own = rooms
        .filter(({ isSky }) => !isSky)
        .map(room => ({
          found: { house: name, room: room.name, storey: room.storey },
          ...{ low: y + room.y, high: y + room.y + room.height },
          parts: room.parts,
          round: room.round.map(ring => [...ring, ring[0]]),
          box: boxOf(room.parts.flat()),
        })),
      corners = own.flatMap(({ parts }) => parts.flat());
    return { name, at, cos, sin, rooms: own, box: boxOf(corners) };
  });
  return {
    at(x, z, low, high = low, spare = 0) {
      for (const { at, cos, sin, rooms, box } of houses) {
        const [dx, dz] = [x - at[0], z - at[1]],
          [px, pz] = [dx * cos - dz * sin, dx * sin + dz * cos];
        if (!isInBox(box, px, pz)) continue;
        for (const room of rooms) {
          if (high < room.low + spare || low > room.high - spare || !isInBox(room.box, px, pz)) continue;
          if (!room.parts.some(part => insidePolygon(part, px, pz))) continue;
          if (!spare || room.round.every(ring => lineDistance(ring, px, pz) > spare)) return room.found;
        }
      }
      return null;
    },
  };
}

/**
 * What of each house, as it is built from outside with its roof, stands in a room of another.
 *
 * @param {ReturnType<typeof import('./building-plan.js').readBuilding>[]} buildings
 * @param {object} [options]
 * @param {number} [options.touches=0.25] Metres into a room that what leans on its wall may reach.
 * @returns {(RoomFound & { of: string, at: number[] })[]} One for each pair of a house and a room: whose it is that stands there, `of`, and a place of it `[x, y, z]`.
 */
export function strangersInRooms(buildings, { touches = TOUCHES } = {}) {
  const found = new Map(),
    boxes = buildings.map(building => {
      const [cos, sin] = [Math.cos(building.turn), Math.sin(building.turn)],
        put = ([x, z]) => [building.at[0] + x * cos + z * sin, building.at[1] - x * sin + z * cos];
      return { put, box: boxOf(building.storeys.flatMap(({ outline }) => outline ?? building.outline).map(put)) };
    }),
    meets = ([a0, a1, b0, b1], [c0, c1, d0, d1]) => a0 < c1 + 3 && a1 > c0 - 3 && b0 < d1 + 3 && b1 > d0 - 3;
  buildings.forEach((building, i) => {
    const near = buildings.filter((_, k) => k !== i && meets(boxes[i].box, boxes[k].box));
    if (!near.length) return;
    const theirs = boxes.filter((_, k) => near.includes(buildings[k])).map(({ box }) => box);
    const rooms = roomsOfHouses(near),
      { faces, position } = buildOutside(building).faces,
      corner = (face, k) => position.subarray((face * 4 + k) * 3, (face * 4 + k) * 3 + 3);
    for (let face = 0; face < faces; face++) {
      const [a, b, c, d] = [0, 1, 2, 3].map(k => corner(face, k)),
        [x0, x1, z0, z1] = boxOf([a, b, c, d].map(([x, , z]) => boxes[i].put([x, z])));
      if (!theirs.some(([a0, a1, b0, b1]) => x1 > a0 && x0 < a1 && z1 > b0 && z0 < b1)) continue;
      const counted = (from, to) => Math.min(MOST, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / APART) + 1),
        [across, up] = [Math.max(counted(a, b), counted(d, c)), Math.max(counted(a, d), counted(b, c))];
      for (let u = 0; u < across; u++)
        for (let v = 0; v < up; v++) {
          const [s, t] = [(u + 0.5) / across, (v + 0.5) / up],
            [x, y, z] = [0, 1, 2].map(k => lerp(lerp(a[k], b[k], s), lerp(d[k], c[k], s), t)),
            [wx, wz] = boxes[i].put([x, z]),
            room = rooms.at(wx, wz, building.y + y, building.y + y, touches);
          if (!room) continue;
          const key = `${building.name} ${room.house} ${room.storey} ${room.room}`;
          if (!found.has(key)) found.set(key, { ...room, of: building.name, at: [wx, building.y + y, wz] });
        }
    }
  });
  return [...found.values()];
}
