/**
 * The wall over an arch struck from two centres: its two faces and its soffit follow the curve, and a ring of cut stones stands a little proud of it.
 * With `rise` half the opening it is a round arch; with more, a pointed one (less it cannot be). It is laid in the frame the builder stands in, the wall along x and its
 * thickness about z = 0, the middle of the opening at x = 0. Worker-safe.
 *
 * ```js
 * archWall(kit.stone, { clear: 2.4, rise: 1.7, spring: 2.2, half: 1.5, top: 4.4, thick: 0.46 }, [0.6, 0.55, 0.45]);
 * ```
 *
 * @level part
 * @need the arches of a porch, a cloister or a bridge whose curve is seen from near by
 * @cost some 520 triangles with 9 stones
 * @module
 */
import { dim } from '../../math/numbers/color.js';

const PROUD = 0.018, // metres the ring stands out of the wall
  LINES = 4, // pieces of the curve to a stone of the ring; even, so that two of them meet in the crown
  JOINT = 0.93, // how light every second stone of the ring is beside its neighbours
  UNDER = 0.86; // and the soffit beside the faces

/**
 * A point of such an arch.
 *
 * @param {number} clear How wide the opening is, metres.
 * @param {number} rise How high its crown is over its springing.
 * @param {number} share 0 at the left foot, 1 at the right.
 * @param {number} [out=0] How far outside the curve, square to it.
 * @returns {number[]} `[x, y]` from the middle of the springing.
 */
export function onArch(clear, rise, share, out = 0) {
  const foot = clear / 2,
    radius = (foot * foot + rise * rise) / (2 * foot),
    side = share < 0.5 ? -1 : 1,
    reach = radius + out,
    turn = (1 - Math.abs(share * 2 - 1)) * Math.acos((radius - foot) / reach); // to where the two sides meet
  return [side * (foot - radius + reach * Math.cos(turn)), reach * Math.sin(turn)];
}

/**
 * Lays it.
 *
 * @param {{ raw: Function }} builder Whose stuff it is of.
 * @param {object} own
 * @param {number} own.clear The opening, metres.
 * @param {number} own.rise From the springing to the crown, half of `clear` at least.
 * @param {number} own.spring How high it springs.
 * @param {number} own.half From the middle of the opening to the wall's ends.
 * @param {number} own.top How high the wall goes.
 * @param {number} own.thick The wall's thickness.
 * @param {number} [own.stones=9] In the ring, odd for a keystone.
 * @param {number} [own.ring=0.24] How deep they are, metres; 0 for none.
 * @param {number[]} color Linear.
 */
export function archWall(builder, { clear, rise, spring, half, top, thick, stones = 9, ring = 0.24 }, color) {
  const front = thick / 2,
    // four corners in turn, seen from the side the normal points to
    face = (corners, [nx, ny, nz], tone) => {
      for (const k of [0, 1, 2, 0, 2, 3]) builder.raw(...corners[k], nx, ny, nz, ...tone);
    },
    // a piece of either face, its corners `[x, y]` in turn as seen from the front
    faces = (corners, away, tone) => {
      face(
        corners.map(([x, y]) => [x, y, away]),
        [0, 0, 1],
        tone,
      );
      face(
        corners.toReversed().map(([x, y]) => [x, y, -away]),
        [0, 0, -1],
        tone,
      );
    },
    at = (share, out) => {
      const [x, y] = onArch(clear, rise, share, out);
      return [Math.max(-half, Math.min(half, x)), Math.min(top, spring + y)];
    },
    pieces = stones * LINES;
  for (const side of [-1, 1]) {
    const [near, far] = side < 0 ? [-half, -clear / 2] : [clear / 2, half];
    face([[near, spring, -front], [far, spring, -front], [far, spring, front], [near, spring, front]], [0, -1, 0], dim(color, UNDER)); // prettier-ignore
    const end = side * half,
      upright = [[end, spring, side * front], [end, spring, -side * front], [end, top, -side * front], [end, top, side * front]]; // prettier-ignore
    face(upright, [side, 0, 0], color);
  }
  for (let k = 0; k < pieces; k++) {
    const [from, to] = [k / pieces, (k + 1) / pieces],
      [start, end] = [at(from, 0), at(to, 0)],
      long = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1,
      inward = [(end[1] - start[1]) / long, (start[0] - end[0]) / long, 0];
    faces([start, end, [end[0], top], [start[0], top]], front, color);
    face([[...start, front], [...start, -front], [...end, -front], [...end, front]], inward, dim(color, UNDER)); // prettier-ignore
    if (!ring) continue;
    const tone = dim(color, Math.floor(k / LINES) % 2 ? JOINT : 1.04),
      [outer, next] = [at(from, ring), at(to, ring)];
    faces([start, end, next, outer], front + PROUD, tone);
    for (const away of [1, -1]) {
      // the edge that stands out over the wall
      const edge = [[...outer, away * front], [...outer, away * (front + PROUD)], [...next, away * (front + PROUD)], [...next, away * front]]; // prettier-ignore
      face(away > 0 ? edge : edge.toReversed(), [-inward[0], -inward[1], 0], tone);
    }
  }
  // the wall between the foot of the curve and its ends
  for (const [left, right] of [[-half, -clear / 2], [clear / 2, half]]) faces([[left, spring], [right, spring], [right, top], [left, top]], front, color); // prettier-ignore
  face([[-half, top, front], [half, top, front], [half, top, -front], [-half, top, -front]], [0, 1, 0], color); // prettier-ignore
}
