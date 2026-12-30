/**
 * The true wall behind what hangs in a room that is no plain box: a room is furnished in the largest box within it (`boxesOfRoom`), and where a wall runs askew or has a corner,
 * the side of that box is not the wall. This lays a place on the wall behind it, turned as the wall is, or tells that there is none. Worker-safe.
 *
 * ```js
 * import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { boxesOfRoom } from 'roamwright/geometry/premises/room-boxes.js';
 * import { wallsBehind } from 'roamwright/geometry/premises/walls-behind.js';
 *
 * const building = readBuilding({ name: 'Askew', outline: [[0, 0], [0, 8], [12, 8], [10, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] }),
 *   [room] = building.rooms,
 *   [box] = boxesOfRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id));
 * const onWall = wallsBehind(building, room, { ...box, y: room.y });
 * onWall({ x: 0, z: -box.deep / 2, yaw: 0 }, { gap: 0, wide: 1 }); // `{ x, z, yaw }` on the wall in the frame of the box, or null
 * ```
 *
 * @level part
 * @need a picture, a board or an extinguisher on the wall of a room with slanting walls or a corner in it, and not in the air before it
 * @module
 */
import { stretchesOf } from './room-dressing.js';

const REACH = 2, // metres it is moved at most: what lies farther back is a bay with a box of its own
  INTO = 0.5, // metres the place may lie inside the wall
  ASKEW = 0.9, // the cosine of the widest turn between the side of the box and its wall
  JOINED = 0.3, // metres between two pieces of one face, as where another room's wall meets it from behind
  OVER = 0.02;

/**
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`.
 * @param {{ x: number, z: number, yaw: number }} box The frame the places are told in, as `boxesOfRoom` gives it.
 * @returns {(place: { x: number, z: number, yaw: number }, size: { gap?: number, wide: number, orGlass?: boolean }) => { x: number, z: number, yaw: number } | null} The place with its back `gap` metres before
 *   the wall behind it; null where no wall, whole over its breadth, stands within two metres behind. `orGlass` takes a glazed wall too, as for the whiteboard of a room that has nothing else.
 */
export function wallsBehind(building, room, { x, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    faces = [];
  for (const { frame, offset, u0, u1, isSolid } of stretchesOf(building, room)) {
    const turned = (u, v) => [u * cos - v * sin, u * sin + v * cos],
      [px, pz] = turned(frame.x - x, frame.z - z),
      [ax, az] = turned(frame.ax, frame.az),
      [nx, nz] = turned(frame.nx, frame.nz),
      begins = px * ax + pz * az;
    faces.push({ ax, az, nx, nz, out: px * nx + pz * nz + offset, from: begins + u0, to: begins + u1, isSolid });
  }
  // what is one face to whoever stands in the room is one, whatever rooms lie behind it
  const whole = [];
  for (const face of faces.sort((a, b) => a.from - b.from)) {
    const before = whole.find(
      each =>
        each.isSolid === face.isSolid &&
        each.nx * face.nx + each.nz * face.nz > 0.9999 &&
        Math.abs(each.out - face.out) < OVER &&
        face.from - each.to < JOINED,
    );
    if (before) before.to = Math.max(before.to, face.to);
    else whole.push(face);
  }
  return ({ x: px, z: pz, yaw: turn }, { gap = 0, wide, orGlass = false }) => {
    const [lookX, lookZ] = [Math.sin(turn), Math.cos(turn)];
    let near = null;
    for (const { ax, az, nx, nz, out, from, to, isSolid } of whole) {
      if ((!isSolid && !orGlass) || nx * lookX + nz * lookZ < ASKEW) continue;
      const along = px * ax + pz * az,
        far = px * nx + pz * nz - out - gap;
      if (far > REACH || far < -INTO || along - wide / 2 < from - OVER || along + wide / 2 > to + OVER) continue;
      if (!near || Math.abs(far) < Math.abs(near.far)) near = { far, nx, nz };
    }
    if (!near) return null;
    return { x: px - near.nx * near.far, z: pz - near.nz * near.far, yaw: Math.atan2(near.nx, near.nz) };
  };
}
