/**
 * How far a stair reaches in its room: where a wall stands a little beside it, its flights and its landing go on to the wall, and so does the hole over it. A gap one could step into
 * is left nowhere, and no strip of floor that leads nowhere. Worker-safe.
 *
 * @level part
 * @module
 */
import { innerWalls } from './inner-walls.js';

const BESIDE = 0.95, // metres to a wall at a stair's side that its flights take in
  BEHIND = 1.7, // and that its landing takes in
  INTO = 0.45, // metres a stair may be told into its wall: it ends at the wall
  EVEN = 0.03,
  LOOKS = 7;

/**
 * The frame of a stair: `u` metres along it from its foot, `v` to the left of who goes up.
 *
 * @param {number[]} area `[x0, z0, x1, z1]`
 * @param {number[]} way `[1, 0]` and the like: its first flight's.
 * @returns {{ way: number[], left: number[], foot: number[], along: number, across: number }} Its two ways, where `u` and `v` are 0, and how long and broad the stair is, metres.
 */
export function stairFrame([x0, z0, x1, z1], way) {
  const [along, across] = way[0] ? [Math.abs(x1 - x0), Math.abs(z1 - z0)] : [Math.abs(z1 - z0), Math.abs(x1 - x0)],
    left = [way[1], -way[0]],
    middle = [(x0 + x1) / 2, (z0 + z1) / 2],
    foot = [middle[0] - (way[0] * along) / 2, middle[1] - (way[1] * along) / 2];
  return { way, left, foot, along, across };
}

/**
 * A place of a stair's frame in the plan.
 *
 * @param {ReturnType<typeof stairFrame>} frame
 * @param {number} u Metres along it. @param {number} v And to the left.
 * @returns {number[]} `[x, z]`
 */
export const inStair = (frame, u, v) => [0, 1].map(axis => frame.foot[axis] + frame.way[axis] * u + frame.left[axis] * v);

/**
 * How far it is from a point to the faces of a room's walls.
 *
 * @param {object[]} faces Of `facesRound`. @param {number[]} from `[x, z]` @param {number[]} way `[dx, dz]`, of one metre.
 * @returns {number} Metres; Infinity where none stands.
 */
export function wallFrom(faces, [x, z], [dx, dz]) {
  let best = Infinity;
  for (const [[ax, az], [bx, bz]] of faces) {
    const [ex, ez] = [bx - ax, bz - az],
      turn = dx * ez - dz * ex;
    if (Math.abs(turn) < 1e-9) continue;
    const dist = ((ax - x) * ez - (az - z) * ex) / turn,
      share = ((ax - x) * dz - (az - z) * dx) / turn;
    if (dist > -1e-9 && share > -0.002 && share < 1.002) best = Math.min(best, dist);
  }
  return best;
}

/**
 * The faces of all walls of a room, from corner to corner; an open side has none.
 *
 * @param {{ walls: object[] }} building
 * @param {object} room One of its rooms.
 * @returns {number[][][]} `[from, to]` of each.
 */
export const facesRound = (building, room) =>
  innerWalls(building, room)
    .flat()
    .filter(({ wall }) => wall.kind !== 'open' && wall.kind !== 'arches')
    .map(({ inner }) => inner);

/**
 * How much farther than told a stair reaches to the walls beside it.
 *
 * @param {ReturnType<typeof stairFrame>} frame
 * @param {{ building: { walls: object[] }, below: object, above: object, doors: object[], turns: boolean }} o The room it stands in, and the one it goes up to; a side with a door in its wall stays as told.
 * @returns {{ left: number[], right: number[], back: number[] }} Metres at the two ends of each side: from its foot to its back, and from its right to its left.
 */
export function toWalls(frame, { building, below, above, doors, turns }) {
  const { way, left, along, across } = frame,
    half = across / 2,
    right = left.map(value => -value),
    rooms = [below, above].map(room => facesRound(building, room)),
    // the place of a door in the frame
    near = doors
      .filter(({ a, b }) => [below.id, above.id].some(id => id === a || id === b))
      .map(({ x, z }) => [x - frame.foot[0], z - frame.foot[1]])
      .map(([dx, dz]) => ({ u: dx * way[0] + dz * way[1], v: dx * left[0] + dz * left[1] }));
  const side = (from, to, out, most, hasDoor) => {
    if (near.some(hasDoor)) return [0, 0];
    const gaps = Array.from({ length: LOOKS }, (_, i) => {
      const share = 0.02 + (0.96 * i) / (LOOKS - 1),
        [u, v] = [0, 1].map(axis => from[axis] + (to[axis] - from[axis]) * share),
        [x, z] = inStair(frame, u, v);
      return Math.min(...rooms.map(faces => wallFrom(faces, [x - out[0] * INTO, z - out[1] * INTO], out))) - INTO;
    });
    if (Math.max(...gaps) > most) return [0, 0];
    const [first, last] = [gaps[0], gaps.at(-1)],
      lean = (last - first) / 0.96,
      isEven = gaps.every((gap, i) => Math.abs(gap - first - ((last - first) * i) / (LOOKS - 1)) < EVEN);
    return isEven ? [first - lean * 0.02, last + lean * 0.02] : [Math.min(...gaps), Math.min(...gaps)];
  };
  const beside = ({ u }) => u > -0.4 && u < along + 0.4;
  return {
    left: side([0, half], [along, half], left, BESIDE, door => beside(door) && door.v > half - INTO && door.v < half + BESIDE + 0.3),
    right: side([0, -half], [along, -half], right, BESIDE, door => beside(door) && door.v < INTO - half && door.v > -half - BESIDE - 0.3),
    back: turns
      ? side(
          [along, -half],
          [along, half],
          way,
          BEHIND,
          ({ u, v }) => Math.abs(v) < half + 0.4 && u > along - INTO && u < along + BEHIND + 0.3,
        )
      : [0, 0],
  };
}

/**
 * The ground of a stair with what it takes in beside it.
 *
 * @param {ReturnType<typeof stairFrame>} frame
 * @param {ReturnType<typeof toWalls>} [more]
 * @returns {{ outer: number[], between: (u0: number) => number[][] }} `outer` is how far its flights reach to its right and left, `between` its ground from `u0` metres on, its four corners from its right foot round by
 *   its back.
 */
export function groundOf({ along, across, ...frame }, more = { left: [0, 0], right: [0, 0], back: [0, 0] }) {
  const half = across / 2,
    at = ([from, to], share) => from + (to - from) * share,
    leftAt = u => half + at(more.left, u / along),
    rightAt = u => -half - at(more.right, u / along),
    backAt = v => along + at(more.back, (v + half) / across),
    corner = sideAt => {
      let u = along;
      for (let i = 0; i < 4; i++) u = backAt(sideAt(u));
      return [u, sideAt(u)];
    },
    [behindRight, behindLeft] = [rightAt, leftAt].map(corner);
  return {
    outer: [Math.min(-rightAt(0), -behindRight[1]), Math.min(leftAt(0), behindLeft[1])],
    between: u0 => [[u0, rightAt(u0)], behindRight, behindLeft, [u0, leftAt(u0)]].map(([u, v]) => inStair(frame, u, v)),
  };
}
