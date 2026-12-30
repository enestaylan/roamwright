/**
 * The boxes a room is furnished in: the largest that lies within its walls, turned to its door, and then what a bay or a cut corner leaves beside it. Worker-safe.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { boxesOfRoom, wallLessOf } from 'roamwright/geometry/premises/room-boxes.js';
 * import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
 *
 * const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
 *   building = readBuilding(plan),
 *   [room] = building.rooms,
 *   { floors } = buildCell(building, building.cells[0]);
 * const [main, ...bays] = boxesOfRoom(building, room, floors.get(room.id));
 * wallLessOf(main, floors.get(room.id)); // [] here: each of its sides stands before a wall
 * ```
 *
 * @level part
 * @need the largest box in a room of any outline, and its bays
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const FIELD = 0.2, // metres: how finely a room that is no box is measured
  LEAST_BAY = 2, // metres: a bay narrower than this is left empty
  MOST = 4, // boxes to a room
  PAST = 0.3, // metres: a side with floor so far beyond it stands before no wall
  REACH = 4, // metres: the farthest a wall is looked for beyond a side
  LEVEL = 0.05, // metres: a wall no more uneven than this is one stretch
  HAND = 0.1, // metres before and behind a side that are its opening's
  WAYS = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };

const spanOf = values => [Math.min(...values), Math.max(...values)];

// The largest box of free fields: `[column, row, columns, rows]`.
function largestBox(free, across, down) {
  const high = new Int32Array(across + 1); // free fields over each column, down to this row
  let best = [0, 0, 0, 0];
  for (let row = 0; row < down; row++) {
    const open = []; // columns whose height still goes on, lower to higher
    for (let i = 0; i <= across; i++) {
      high[i] = i < across && free[row * across + i] ? high[i] + 1 : 0;
      let from = i;
      while (open.length && open.at(-1).high >= high[i]) {
        const last = open.pop();
        from = last.from;
        if (last.high * (i - from) > best[2] * best[3]) best = [from, row - last.high + 1, i - from, last.high];
      }
      open.push({ from, high: high[i] });
    }
  }
  return best;
}

/**
 * @param {{ doors: object[] }} building Of `readBuilding`.
 * @param {object} room One of its `rooms`.
 * @param {number[][][]} within Its floor within the walls, as convex pieces.
 * @returns {{ x: number, z: number, yaw: number, wide: number, deep: number, doors: number[][] }[]} The largest first; the others are at least two metres each way. `yaw` turns a box's +z to the
 *   wall of the room's first door; the `doors` in its own frame.
 */
export function boxesOfRoom({ doors }, room, within) {
  const own = doors.filter(door => door.a === room.id || door.b === room.id),
    first = own.find(door => door.teller === room.id) ?? own[0],
    side = first?.b === room.id ? -1 : 1,
    looks = WAYS[room.told.towards] ?? null,
    yaw = looks ? Math.atan2(-looks[0], -looks[1]) : first ? Math.atan2(first.nx * side, first.nz * side) : 0,
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    into = ([x, z]) => [x * cos - z * sin, x * sin + z * cos],
    parts = within.map(part => part.map(into)),
    all = parts.flat(),
    [[x0, x1], [z0, z1]] = [spanOf(all.map(([x]) => x)), spanOf(all.map(([, z]) => z))],
    boxOf = (left, back, right, front) => {
      const [u, v] = [(left + right) / 2, (back + front) / 2];
      return {
        ...{ x: u * cos + v * sin, z: -u * sin + v * cos, yaw, wide: right - left, deep: front - back },
        doors: own.map(door => into([door.x, door.z])).map(([x, z]) => [x - u, z - v]),
      };
    },
    isIn = (x, z) => parts.some(part => insidePolygon(part, x, z)),
    [across, down] = [Math.max(1, Math.round((x1 - x0) / FIELD)), Math.max(1, Math.round((z1 - z0) / FIELD))],
    [stepX, stepZ] = [(x1 - x0) / across, (z1 - z0) / down],
    free = new Uint8Array(across * down),
    boxes = [];
  for (let k = 0; k < down; k++)
    for (let i = 0; i < across; i++)
      free[k * across + i] = [[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98]].every(([u, v]) => isIn(x0 + (i + u) * stepX, z0 + (k + v) * stepZ)) ? 1 : 0; // prettier-ignore
  while (boxes.length < MOST) {
    const [i, k, wide, deep] = largestBox(free, across, down);
    if (!wide || (boxes.length && Math.min(wide * stepX, deep * stepZ) < LEAST_BAY)) break;
    boxes.push(boxOf(x0 + i * stepX, z0 + k * stepZ, x0 + (i + wide) * stepX, z0 + (k + deep) * stepZ));
    for (let row = k; row < k + deep; row++) free.fill(0, row * across + i, row * across + i + wide);
  }
  return boxes.length ? boxes : [boxOf((x0 + x1) / 2, (z0 + z1) / 2, (x0 + x1) / 2, (z0 + z1) / 2)];
}

/**
 * Where a box of a room has no wall behind its side, for the room goes on there: nothing hangs on it, but it may on the wall `on` metres further.
 *
 * @param {{ x: number, z: number, yaw: number, wide: number, deep: number }} box One of `boxesOfRoom`.
 * @param {number[][][]} within The floor of its room within the walls, as convex pieces.
 * @returns {{ x: number, z: number, hx: number, hz: number, on: number }[]} Boxes a hand deep in the frame of the box, as `furnishRoom` takes its `openings`, without their heights; `on`: how many
 *   metres on the room ends at a wall, level all along the stretch, Infinity where that is more than four.
 */
export function wallLessOf({ x, z, yaw, wide, deep }, within) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    isIn = (u, v) => within.some(part => insidePolygon(part, x + u * cos + v * sin, z - u * sin + v * cos)),
    found = [];
  for (const [long, out, isAcross] of [
    [wide, deep / 2, true],
    [wide, -deep / 2, true],
    [deep, wide / 2, false],
    [deep, -wide / 2, false],
  ]) {
    // prettier-ignore
    const count = Math.max(1, Math.round(long / FIELD)),
      step = long / count,
      isFloor = (i, on) => {
        const along = (i + 0.5) * step - long / 2,
          beyond = out + Math.sign(out) * on;
        return isAcross ? isIn(along, beyond) : isIn(beyond, along);
      },
      // how far the floor goes on beyond the side; 0 where it stands before a wall
      onFrom = i => {
        if (!isFloor(i, PAST)) return 0;
        let [from, to] = [PAST, PAST + FIELD];
        while (to < REACH && isFloor(i, to)) [from, to] = [to, to + FIELD];
        if (to >= REACH) return Infinity;
        while (to - from > 0.002) [from, to] = isFloor(i, (from + to) / 2) ? [(from + to) / 2, to] : [from, (from + to) / 2];
        return from;
      },
      ways = Array.from({ length: count }, (_, i) => onFrom(i)),
      isLevel = (a, b) => a === b || Math.abs(a - b) < LEVEL;
    for (let i = 0; i < count; i++) {
      const [from, on] = [i, ways[i]];
      if (!on) continue;
      while (ways[i + 1] && isLevel(ways[i + 1], on)) i++;
      const [along, half] = [((from + i + 1) / 2) * step - long / 2, ((i + 1 - from) / 2) * step];
      found.push(isAcross ? { x: along, z: out, hx: half, hz: HAND, on } : { x: out, z: along, hx: HAND, hz: half, on });
    }
  }
  return found;
}
