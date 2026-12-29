/**
 * Where most feet go on a floor: from door to door, to the foot of the stairs, down the middle of a corridor and up to what stands or hangs along its walls. For what is worn there
 * (`wornWays`), a carpet, or a crowd's own ways. Worker-safe.
 *
 * ```js
 * import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { walkedLines } from 'roamwright/geometry/premises/walked-lines.js';
 *
 * const building = readBuilding({
 *     name: 'Hall',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }, { at: [0, 3] }, { at: [12, 5] }] } }],
 *   }),
 *   [hall] = building.rooms;
 * walkedLines(building, hall, buildCell(building, building.cells[0]).floors.get(hall.id)); // [{ points: [[6, 7.9], ...], share: 1, width: 1.8 }, ...]
 * ```
 *
 * @level part
 * @need the worn paths on a floor from its doors to its stairs
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxesOfRoom } from './room-boxes.js';

const STEP = 0.5, // metres from one point of a line to the next
  LONG = 1.6, // how many times as long as it is broad a room without a use is a corridor
  MOST = 9, // the ways of a hall: more doors than these share theirs
  INTO = 2.4, // metres one is seen to go into a room with a use, where the ways part
  WIDE = 1.1; // metres a corridor's own way is broad

const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length),
  far = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz);

// The places one comes to a room by, each with how many do: out of doors most.
function mouthsOf({ doors, stairs, walls }, room) {
  const own = ({ a, b }) => a === room.id || b === room.id;
  return [
    ...doors
      .filter(door => own(door) && !door.barred)
      .map(({ x, z, isOuter, wide = 0.9 }) => ({ at: [x, z], share: isOuter ? 1 : wide > 1.3 ? 0.8 : 0.4, wide })),
    ...stairs
      .filter(({ room: foot, mouth }) => foot === room.id && Array.isArray(mouth) && mouth.length)
      .map(({ mouth }) => ({ at: typeof mouth[0] === 'number' ? mouth : middleOf(mouth), share: 0.9, wide: 1.4 })),
    ...walls
      .filter(wall => wall.kind === 'open' && !wall.falls && own(wall))
      .map(({ from, to }) => ({ at: middleOf([from, to]), share: 0.8, wide: Math.min(2, far(from, to)) })),
  ];
}

// The stretches of a line that lie on the floor: a well or a corner of the wall parts it.
function onFloor([from, to], within, taken) {
  const steps = Math.max(1, Math.ceil(far(from, to) / STEP)),
    pieces = [[]];
  for (let i = 0; i <= steps; i++) {
    const point = [0, 1].map(axis => from[axis] + ((to[axis] - from[axis]) * i) / steps),
      isFree = within.some(part => insidePolygon(part, ...point)) && !taken.some(part => insidePolygon(part, ...point));
    if (isFree) pieces.at(-1).push(point);
    else if (pieces.at(-1).length) pieces.push([]);
  }
  return pieces.filter(piece => piece.length > 1);
}

/**
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`.
 * @param {number[][][]} within Its floor within its walls (`buildCell`).
 * @returns {{ points: number[][], share: number, width: number }[]} In the plan's frame: `points` half a metre apart, how many go there against the busiest (`share`), and how broad the way is.
 */
export function walkedLines(building, room, within) {
  if (room.isSky || room.told.hall) return []; // the floor of a hall in rows climbs
  const mouths = mouthsOf(building, room),
    taken = [...room.taken, ...room.wells.flatMap(({ pieces }) => pieces)],
    lines = [],
    add = (from, to, share, width) => {
      for (const points of onFloor([from, to], within, taken)) lines.push({ points, share, width });
    };
  if (room.told.use) {
    // in at the door, and there everybody goes to a place of their own
    const middle = middleOf(within.flat());
    for (const { at, share, wide } of mouths) {
      const off = far(at, middle) || 1,
        on = Math.min(INTO, off) / off;
      add(at, [0, 1].map(axis => at[axis] + (middle[axis] - at[axis]) * on), share, Math.min(1.2, wide)); // prettier-ignore
    }
    return lines;
  }
  const boxes = boxesOfRoom(building, room, within),
    [{ x, z, yaw, wide, deep }] = boxes,
    isAcross = wide >= deep,
    [long, broad] = isAcross ? [wide, deep] : [deep, wide];
  if (long > broad * LONG && broad < 5) {
    for (const box of boxes) {
      const own = box.wide >= box.deep,
        half = Math.max(box.wide, box.deep) / 2 - 0.3,
        [cos, sin] = [Math.cos(box.yaw), Math.sin(box.yaw)],
        end = side =>
          own ? [box.x + side * half * cos, box.z - side * half * sin] : [box.x + side * half * sin, box.z + side * half * cos];
      add(end(-1), end(1), 1, Math.min(WIDE, Math.min(box.wide, box.deep) * 0.6));
    }
    const [cos, sin] = isAcross ? [Math.cos(yaw), -Math.sin(yaw)] : [Math.sin(yaw), Math.cos(yaw)];
    for (const { at, share, wide: door } of mouths) {
      const along = (at[0] - x) * cos + (at[1] - z) * sin;
      add(at, [x + along * cos, z + along * sin], share * 0.8, Math.min(1.2, door));
    }
    return lines;
  }
  const pairs = mouths.flatMap((one, i) => mouths.slice(i + 1).map(other => ({ one, other, share: one.share * other.share }))),
    first = pairs.sort((a, b) => b.share - a.share).slice(0, MOST);
  for (const { one, other, share } of first) add(one.at, other.at, share, Math.min(1.8, Math.max(0.9, Math.min(one.wide, other.wide))));
  return lines;
}
