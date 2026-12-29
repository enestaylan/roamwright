/**
 * A block as a mason leaves it and as years wear it: its edges knocked off, no two of its corners quite alike. It has the corners of a plain box and
 * stands where a box would, for whatever is near enough for its outline to be seen against something else: a door's jambs, a sill, a kerb, a step.
 *
 * ```js
 * const blocks = new GB();
 * workedStone(blocks, [0, 0, 0], [0.5, 0.3, 0.25], { chance: mulberry32(4) }, [0.34, 0.29, 0.21]);
 * ```
 *
 * @level matter
 * @need a single squared stone that is not a perfect box
 * @module
 */
import { writeShared } from './shared-corners.js';

const EASE = 0.014, // metres its edges are taken off by, where nothing is said
  UNEVEN = 0.012; // and how far a corner may lie inside the box it was cut from

// The three corners that a box's corner becomes, one on each of its faces, and the triangles between them all.
const SIGNS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z]))),
  cornerAt = signs => signs.reduce((at, sign) => at * 2 + (sign > 0 ? 1 : 0), 0),
  TRIANGLES = blockTriangles();

function blockTriangles() {
  const out = [],
    // turned so that it is seen from outside
    lay = (...points) => {
      const [a, b, c] = points.map(([corner, axis]) => SIGNS[corner].map((sign, k) => sign * (k === axis ? 1 : 0.9))),
        [u, v] = [b, c].map(p => p.map((value, k) => value - a[k])),
        facing = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        numbers = points.map(([corner, axis]) => corner * 3 + axis);
      if (facing.reduce((sum, value, k) => sum + value * (a[k] + b[k] + c[k]), 0) < 0) numbers.reverse();
      out.push(...numbers);
    },
    sheet = (a, b, c, d) => {
      lay(a, b, c);
      lay(b, d, c);
    };
  for (let axis = 0; axis < 3; axis++) {
    const [one, other] = [0, 1, 2].filter(k => k !== axis),
      at = (along, first, second) => {
        const signs = [];
        [signs[axis], signs[one], signs[other]] = [along, first, second];
        return cornerAt(signs);
      };
    for (const side of [-1, 1]) sheet([at(side, -1, -1), axis], [at(side, 1, -1), axis], [at(side, -1, 1), axis], [at(side, 1, 1), axis]);
    // the four edges that run along it, each between the two faces that meet there
    for (const first of [-1, 1])
      for (const second of [-1, 1]) sheet([at(-1, first, second), one], [at(1, first, second), one], [at(-1, first, second), other], [at(1, first, second), other]); // prettier-ignore
  }
  for (const corner of SIGNS.keys()) lay([corner, 0], [corner, 1], [corner, 2]);
  return out;
}

/**
 * Lays one block, its base centred at a place, as `builder.box`.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[]} at The middle of its foot, `[x, y, z]` metres.
 * @param {number[]} size `[wide, high, deep]`, metres.
 * @param {object} [how]
 * @param {number} [how.ease] Metres its edges are taken off by; a thin slab has less.
 * @param {number} [how.uneven] Metres that a corner may lie inside the box it was cut from.
 * @param {() => number} [how.chance] Tells how uneven each corner is; without it all are alike.
 * @param {number} [how.turn=0] About the upright, radians.
 * @param {number[]} color Linear colour.
 */
export function workedStone(builder, [x, y, z], size, { ease = EASE, uneven = UNEVEN, chance = null, turn = 0 } = {}, color) {
  const half = size.map(metres => metres / 2),
    soft = Math.min(ease, ...half.map(metres => metres * 0.35)),
    stray = Math.min(uneven, ...half.map(metres => metres * 0.2)),
    [sine, cosine] = [Math.sin(turn), Math.cos(turn)],
    corners = [];
  for (const signs of SIGNS) {
    const spot = signs.map((sign, k) => sign * (half[k] - (chance ? chance() * stray : 0)));
    for (let axis = 0; axis < 3; axis++) {
      const [across, up, out] = spot.map((value, k) => (k === axis ? value : value - signs[k] * soft)),
        [nx, ny, nz] = signs.map((sign, k) => (k === axis ? sign : 0));
      corners.push([x + across * cosine + out * sine, y + half[1] + up, z - across * sine + out * cosine, nx * cosine + nz * sine, ny, nz * cosine - nx * sine, 1]); // prettier-ignore
    }
  }
  // of wood it is a beam: where it lies, its grain runs along it, as a plain box's does
  const [wide, high, deep] = size,
    own = builder.tv;
  if (Math.max(wide, deep) > high * 1.5) builder.tv = builder.tagAlong?.(wide >= deep ? [cosine, 0, -sine] : [sine, 0, cosine]) ?? own;
  writeShared(builder, corners, TRIANGLES, color);
  builder.tv = own;
}
