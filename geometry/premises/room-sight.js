/**
 * Which rooms of a building can be seen: from the room the eye is in through every doorway, window and open side, and on from there, each time only by
 * what is left of the picture; from out of doors through the windows and doors near enough. Pure arithmetic.
 *
 * ```js
 * const sight = createRoomSight(readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * }));
 * sight.look({ eye: [4, 1.7, 3], matrix, reach: 40 }); // `matrix`: the camera's projection times its view; a Set of the numbers of the cells that are seen
 * ```
 *
 * @level part
 * @need only the rooms drawn that can be seen, through doors and windows
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const NEAR = 0.05, // of the depth of the picture: what is nearer to the eye's plane is cut
  AT_IT = 0.6, // metres from an opening at which it fills the picture
  DEEPEST = 12, // rooms behind one another
  LEAST = 0.004; // of the picture's breadth: a smaller glimpse is none

/**
 * The openings between the cells of a building and out of doors.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Of it are read `walls`, `rooms`, `stairs`, `storeys` and `roof`.
 * @returns {{ a: number, b: number | null, court: number | null, corners: number[][], n: number[], door: object | null, isWide?: boolean }[]} `corners` round the opening, `n` the way from a to b, `isWide` a whole side that is open or of glass. One that leads out
 *   of doors has no `b`, and the cell of the court it leads into, if it is one, as `court`.
 */
export function openingsOf({ walls, rooms, stairs, storeys, roof }) {
  const openings = [];
  for (const wall of walls) {
    const { from, to, length, kind, y, height, holes } = wall,
      a = rooms[wall.a],
      other = wall.b === null ? null : rooms[wall.b],
      b = !other || other.isSky ? null : other.cell,
      court = other?.isSky ? other.cell : null,
      [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
      add = ({ u0, u1, v0, v1, door = null, isWide = false }) => {
        const [p, q] = [u0, u1].map(u => [from[0] + ax * u, from[1] + az * u]);
        openings.push({ a: a.cell, b, court, n: [-az, 0, ax], door, isWide, corners: [[p[0], v0, p[1]], [q[0], v0, q[1]], [q[0], v1, q[1]], [p[0], v1, p[1]]] }); // prettier-ignore
      };
    if (b === a.cell) continue;
    if (kind === 'open' || kind === 'glass' || kind === 'arches') add({ u0: 0, u1: length, v0: y, v1: y + height, isWide: true });
    else holes.forEach(add);
  }
  for (const { room, above, hole } of stairs) {
    if (rooms[above].cell === rooms[room].cell) continue;
    const y = rooms[above].y;
    openings.push({
      a: rooms[room].cell,
      b: rooms[above].cell,
      court: null,
      n: [0, 1, 0],
      door: null,
      corners: hole.map(([x, z]) => [x, y, z]),
    });
  }
  // by a light in its roof
  for (const { rooflights, cell, y, height } of rooms)
    for (const { hole, high } of rooflights)
      openings.push({ a: cell, b: null, court: null, n: [0, 1, 0], door: null, corners: hole.map(([x, z]) => [x, y + height + high, z]) });
  // by the lantern of a sloped roof
  if (roof.lantern) {
    const { outline, middle, edge } = roof.lantern,
      room = rooms
        .filter(({ storey }) => storey === storeys.length - 1)
        .find(({ parts }) => parts.some(part => insidePolygon(part, ...middle)));
    if (room) {
      const [[x0, x1], [z0, z1]] = [0, 1].map(axis => [Math.min, Math.max].map(most => most(...outline.map(point => point[axis]))));
      openings.push({ a: room.cell, b: null, court: null, n: [0, 1, 0], door: null, corners: [[x0, edge, z0], [x1, edge, z0], [x1, edge, z1], [x0, edge, z1]] }); // prettier-ignore
    }
  }
  // by the hole in a roof one sees in from above
  for (const room of rooms) {
    if (!room.isOpenAbove) continue;
    const [xs, zs] = [0, 1].map(axis => room.parts.flat().map(point => point[axis])),
      y = room.y + room.height,
      [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    openings.push({ a: room.cell, b: null, court: null, n: [0, 1, 0], door: null, corners: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] }); // prettier-ignore
  }
  return openings;
}

// The part of a doorway one sees through while its leaves are shut, where they have a small pane; null where they have none.
function paneOf({ door, corners: [p, q] }) {
  const { peep, panes } = door?.look ?? {};
  if (!peep || panes) return null;
  const [wide, high, middle] = peep,
    long = Math.hypot(q[0] - p[0], q[2] - p[2]),
    half = Math.min(0.5, (long / 2 - long / (door.leaves ?? 1) / 2 + wide / 2) / long), // from the pane of one leaf to that of the other
    at = (share, y) => [p[0] + (q[0] - p[0]) * share, y, p[2] + (q[2] - p[2]) * share],
    [low, top] = [p[1] + middle - high / 2, p[1] + middle + high / 2];
  return [at(0.5 - half, low), at(0.5 + half, low), at(0.5 + half, top), at(0.5 - half, top)];
}

/**
 * Starts looking.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @returns {{ look: (o: { eye: number[], matrix: ArrayLike<number>, reach?: number, isShut?: (door: object) => boolean, isClosed?: (door: object) => boolean }) => Set<number>, cellAt: (x: number, y: number, z: number) => number | null,
 *   next: Map<number, Set<number>>, wide: Map<number, Set<number>>, openings: object[] }} `look` takes the eye in the plan's frame, the matrix from that frame to the picture (sixteen numbers, column by column), how far
 *   off a window is still looked through from outside (40 metres), which doors are shut and not seen through, and which are closed and seen through only by the pane in their leaves (`look.peep`); its set is its own and changes with the next look. `cellAt`
 *   is the cell a point is in, null out of doors. `next` has the cells beside each, `wide` those of them that lie behind an open side.
 */
export function createRoomSight(building) {
  const openings = openingsOf(building),
    byCell = new Map(building.cells.map(({ id }) => [id, []])),
    outer = [],
    next = new Map(building.cells.map(({ id }) => [id, new Set()])),
    wide = new Map(building.cells.map(({ id }) => [id, new Set()])),
    seen = new Set(),
    rects = Array.from({ length: DEEPEST + 2 }, () => new Float64Array(4)),
    clip = [new Float64Array(24), new Float64Array(24)],
    eye = [0, 0, 0],
    path = [];
  let matrix = null,
    shut = null,
    closed = null;
  for (const opening of openings) {
    const [p, , r] = opening.corners;
    opening.pane = paneOf(opening);
    opening.middle = p.map((value, i) => (value + r[i]) / 2);
    opening.half = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) / 2;
    byCell.get(opening.a).push(opening);
    if (opening.b === null) {
      outer.push(opening);
      if (opening.court !== null) byCell.get(opening.court).push(opening); // over the court one sees into the rooms across
    } else {
      byCell.get(opening.b).push(opening);
      next.get(opening.a).add(opening.b);
      next.get(opening.b).add(opening.a);
      if (opening.isWide) {
        wide.get(opening.a).add(opening.b);
        wide.get(opening.b).add(opening.a);
      }
    }
  }

  function cellAt(x, y, z) {
    for (const room of building.rooms) {
      if (room.isSky || y < room.y - 0.05 || y >= room.y + room.height - 0.05) continue;
      if (room.parts.some(part => insidePolygon(part, x, z))) return room.cell;
    }
    return null;
  }

  // The box an opening takes in the picture, within another; whether anything of it is left.
  function boxOf(corners, from, into) {
    const [points, cut] = clip;
    let count = 0;
    for (const [x, y, z] of corners) {
      points[count * 3] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
      points[count * 3 + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
      points[count * 3 + 2] = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
      count++;
    }
    let left = 0;
    for (let i = 0; i < count; i++) {
      const k = ((i + 1) % count) * 3,
        [w, v] = [points[i * 3 + 2], points[k + 2]];
      if (w > NEAR) {
        for (let j = 0; j < 3; j++) cut[left * 3 + j] = points[i * 3 + j];
        left++;
      }
      if (w > NEAR !== v > NEAR) {
        const share = (w - NEAR) / (w - v);
        for (let j = 0; j < 3; j++) cut[left * 3 + j] = points[i * 3 + j] + (points[k + j] - points[i * 3 + j]) * share;
        left++;
      }
    }
    if (left < 3) return false;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < left; i++) {
      const w = cut[i * 3 + 2],
        [x, y] = [cut[i * 3] / w, cut[i * 3 + 1] / w];
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    into[0] = Math.max(x0, from[0]);
    into[1] = Math.max(y0, from[1]);
    into[2] = Math.min(x1, from[2]);
    into[3] = Math.min(y1, from[3]);
    return into[2] - into[0] > LEAST && into[3] - into[1] > LEAST;
  }

  const cornersOf = opening => (opening.pane && closed?.(opening.door) ? opening.pane : opening.corners);

  function goThrough(opening, cell, depth) {
    const other = opening.a === cell ? (opening.b ?? opening.court) : opening.a,
      from = rects[depth],
      into = rects[depth + 1];
    if (other === null || path.includes(other) || (opening.door && shut?.(opening.door))) return;
    const { n, middle, half } = opening,
      off = (eye[0] - middle[0]) * n[0] + (eye[1] - middle[1]) * n[1] + (eye[2] - middle[2]) * n[2],
      before = opening.a === cell ? -off : off; // metres the eye is before it, on the side one looks from
    if (before < -AT_IT) return;
    const isAt = Math.abs(off) < AT_IT && Math.hypot(eye[0] - middle[0], eye[1] - middle[1], eye[2] - middle[2]) < half + AT_IT;
    if (isAt) into.set(from);
    else if (before <= 0 || !boxOf(cornersOf(opening), from, into)) return;
    if (other !== opening.court) seen.add(other);
    if (depth + 1 >= DEEPEST) return;
    path.push(other);
    for (const each of byCell.get(other)) if (each !== opening) goThrough(each, other, depth + 1);
    path.pop();
  }

  function look({ eye: at, matrix: picture, reach = 40, isShut = null, isClosed = null }) {
    [eye[0], eye[1], eye[2]] = at;
    matrix = picture;
    shut = isShut;
    closed = isClosed;
    seen.clear();
    path.length = 0;
    rects[0].set([-1, -1, 1, 1]);
    const home = cellAt(eye[0], eye[1], eye[2]);
    if (home !== null) {
      seen.add(home);
      path.push(home);
      for (const opening of byCell.get(home)) goThrough(opening, home, 0);
    }
    // one near the threshold sees in by it from either side
    if (home !== null) return seen;
    for (const opening of outer) {
      const { middle, half } = opening;
      if (Math.hypot(eye[0] - middle[0], eye[1] - middle[1], eye[2] - middle[2]) > reach + half || (opening.door && shut?.(opening.door)))
        continue;
      const off = (eye[0] - middle[0]) * opening.n[0] + (eye[1] - middle[1]) * opening.n[1] + (eye[2] - middle[2]) * opening.n[2];
      if (off < -AT_IT) continue;
      if (off > 0.02 && !boxOf(cornersOf(opening), rects[0], rects[1])) continue;
      if (off <= 0.02) rects[1].set(rects[0]);
      seen.add(opening.a);
      path.push(opening.a);
      for (const each of byCell.get(opening.a)) if (each !== opening) goThrough(each, opening.a, 1);
      path.pop();
    }
    return seen;
  }
  return { look, cellAt, next, wide, openings };
}
