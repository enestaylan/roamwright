/**
 * Rounded bodies of a town's faces: a skin drawn over rings along a line, for what is neither a box nor turned on a lathe: a scooter's tail, a sack, a seat, a
 * boat's fender; and a ring of round section, for a tyre or a hoop. Shaded as one round surface. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * faces.use(SURFACE.paint, C(0x9fc4c0), 0.2);
 * loftFaces(faces, [{ at: [-0.5, 0.6], wide: 0.02, high: 0.04 }, { at: [-0.2, 0.6], wide: 0.16, high: 0.2 }, { at: [0.3, 0.5], wide: 0.1, high: 0.08 }]);
 * hoop(faces, [0.7, 0.24, 0], { radius: 0.19, thick: 0.05 }); // a small wheel's tyre
 * ```
 *
 * @level matter
 * @need a rounded thing among a street's boxes: a sack, a scooter, a lamp's shade
 * @module
 */

/**
 * @typedef {object} LoftRing
 * @property {number[]} at `[u, v]` of its middle in the frame, metres; a third number, how far out it lies.
 * @property {number} wide Half its breadth out of the frame. @property {number} high Half its height.
 * @property {number} [tilt=0] How far it leans, radians: 0 stands across a line that runs along the frame, half pi across one that runs up.
 * @property {number} [square=0] From 0, an ellipse, to 1, all but a rectangle.
 */

const TAU = Math.PI * 2;
const bent = (value, square) => Math.sign(value) * Math.abs(value) ** (1 - 0.8 * square);
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Lays a grid of points `at(i, k)` that closes in k, smooth, its faces looking away from `middle(i)`.
function skin(faces, at, middle, [rows, sides]) {
  const look = (i, k) => {
    const along = less(at(Math.min(rows, i + 1), k), at(Math.max(0, i - 1), k)),
      round = less(at(i, k + 1), at(i, k - 1)),
      way = cross(round, along);
    // where a ring has shrunk to a point it looks along the line
    if (Math.hypot(...way) < 1e-9) return i ? along : along.map(value => -value);
    return way;
  };
  const [a, b, c] = [at(0, 0), at(0, 1), at(1, 0)],
    normal = cross(less(b, a), less(c, a)),
    isOut = normal.reduce((sum, value, i) => sum + value * (a[i] + b[i] + c[i] - 3 * middle(0)[i]), 0) >= 0,
    // of either order one looks out; the smooth looks follow it
    sign = (i, k) => {
      const way = look(i, k),
        out = less(at(i, k), middle(i)),
        turned = way[0] * out[0] + way[1] * out[1] + way[2] * out[2] < 0;
      return turned ? way.map(value => -value) : way;
    };
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < sides; k++) {
      const [first, second] = isOut ? [k, k + 1] : [k + 1, k],
        corners = [[i, first], [i, second], [i + 1, first], [i + 1, second]]; // prettier-ignore
      faces.face(corners.map(corner => at(...corner)), null, corners.map(corner => sign(...corner))); // prettier-ignore
    }
}

/**
 * Lays a skin over rings, closed at both ends if the last ones are small.
 * @param {import('./city-surface.js').CityFaces} faces Its frame and its surface set.
 * @param {LoftRing[]} rings From one end to the other, two or more.
 * @param {{ sides?: number }} [o] How many faces go round it, 10 unless told.
 */
export function loftFaces(faces, rings, { sides = 10 } = {}) {
  const at = (i, k) => {
    const { at: [u, v, out = 0], wide, high, tilt = 0, square = 0 } = rings[i], // prettier-ignore
      turn = ((k + 0.5) / sides) * TAU,
      up = bent(Math.sin(turn), square) * high;
    return [u - Math.sin(tilt) * up, v + Math.cos(tilt) * up, out + bent(Math.cos(turn), square) * wide];
  };
  skin(faces, at, i => [rings[i].at[0], rings[i].at[1], rings[i].at[2] ?? 0], [rings.length - 1, sides]);
}

/**
 * Lays a ring of round section standing along the frame, like a wheel's tyre seen from its side.
 * @param {import('./city-surface.js').CityFaces} faces Its frame and its surface set.
 * @param {number[]} middle `[u, v, out]`, metres.
 * @param {{ radius: number, thick: number, wide?: number, sides?: number, round?: number }} o `radius` to the middle of its section and `thick` half of that, metres; `wide` half its breadth, as thick
 *   unless told; `sides` faces round the wheel (18), `round` round its section (6).
 */
export function hoop(faces, [u, v, out], { radius, thick, wide = thick, sides = 18, round = 6 }) {
  const core = i => [u + Math.cos((i / sides) * TAU) * radius, v + Math.sin((i / sides) * TAU) * radius, out],
    at = (i, k) => {
      const [turn, own] = [(i / sides) * TAU, (k / round) * TAU],
        far = radius + Math.cos(own) * thick;
      return [u + Math.cos(turn) * far, v + Math.sin(turn) * far, out + Math.sin(own) * wide];
    };
  // it runs on past its end, so that no seam shows where it meets itself
  skin(faces, (i, k) => at(i, k), core, [sides, round]);
}
