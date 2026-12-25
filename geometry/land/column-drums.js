/**
 * Columns of basalt broken off and thrown down: one drum of a column, and a block split off a cliff along its columns, its drums stacked, its top a
 * fracture. For what has fallen; a cliff or a mountain of standing columns is column-rock.js. Worker-safe: no page.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { columnBlock } from 'roamwright/geometry/land/column-drums.js';
 * import { TRS } from 'roamwright/geometry/builder/primitives.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const rock = new GeometryBuilder();
 * columnBlock(rock, { at: TRS(0, -1, 0, 1, 1, 1, 0, 0.2, 0), wide: 4, deep: 3, high: 14, random: mulberry32(7) }); // a shard on end, leaning
 * ```
 *
 * @level matter
 * @need fallen or stacked drums of columnar basalt
 * @module
 */

import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

const CHAMFER = 0.08, // how much of a side is broken off at each corner
  PACKED = 0.866, // from one row of columns to the next, in spacings
  FRESH = 1.25, // how much paler a fracture across a column is than its sides
  JOINT = 0.04; // metres left open between two drums

const towards = (from, to) => [from[0] + (to[0] - from[0]) * CHAMFER, from[1] + (to[1] - from[1]) * CHAMFER];

// The outline of a drum, 1 m across: its corners chamfered, and the brightness of the face that begins at each point.
function drumOutline(random) {
  const sides = random() < 0.7 ? 6 : random() < 0.5 ? 5 : 7,
    first = random() * TAU,
    corners = Array.from({ length: sides }, (_, i) => {
      const angle = first + ((i + (random() - 0.5) * 0.25) * TAU) / sides,
        out = 0.5 * (0.93 + 0.1 * random());
      return [Math.cos(angle) * out, Math.sin(angle) * out];
    });
  return corners.flatMap((corner, i) => [
    [...towards(corner, corners[(i + sides - 1) % sides]), 1.5],
    [...towards(corner, corners[(i + 1) % sides]), 0.78 + 0.4 * random()],
  ]);
}

const [first, second, third, edge, other, outward] = Array.from({ length: 6 }, () => new Vector3());

/**
 * One drum of a column, 1 m across and 1 m high from y 0 before its matrix: five to seven uneven sides, each of its own tone, its corners broken off and
 * paler there, so that it reads as faceted from far off.
 *
 * @param {import('../builder/builder.js').GB} builder Takes it.
 * @param {Matrix4} at Where it lies, as wide and as long as it scales it.
 * @param {number[]} color Linear.
 * @param {() => number} random Deterministic random numbers in [0, 1).
 */
export function columnDrum(builder, at, color, random) {
  const outline = drumOutline(random),
    // wound so that its face looks along `outward`
    triangle = (from, to, last, bright) => {
      edge.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      other.set(last[0] - from[0], last[1] - from[1], last[2] - from[2]);
      if (edge.cross(other).dot(outward) < 0) [to, last] = [last, to];
      first.set(...from).applyMatrix4(at);
      second.set(...to).applyMatrix4(at);
      third.set(...last).applyMatrix4(at);
      edge.subVectors(second, first).cross(other.subVectors(third, first)).normalize();
      for (const { x, y, z } of [first, second, third]) builder.raw(x, y, z, edge.x, edge.y, edge.z, ...dim(color, bright));
    };
  outline.forEach(([x0, z0, bright], i) => {
    const [x1, z1] = outline[(i + 1) % outline.length];
    outward.set(x0 + x1, 0, z0 + z1);
    triangle([x0, 0, z0], [x1, 1, z1], [x1, 0, z1], bright);
    triangle([x0, 0, z0], [x0, 1, z0], [x1, 1, z1], bright);
    outward.set(0, 1, 0);
    triangle([0, 1, 0], [x1, 1, z1], [x0, 1, z0], FRESH);
    outward.set(0, -1, 0);
    triangle([0, 0, 0], [x0, 0, z0], [x1, 0, z1], 0.9);
  });
}

/**
 * A block split off along its columns: they stand shoulder to shoulder within an oval, each a stack of drums, their tops sheared across the block, uneven
 * and lower at its rim, a broken drum here and there knocked askew.
 *
 * @param {import('../builder/builder.js').GB} builder Takes it.
 * @param {object} o
 * @param {Matrix4} o.at Where its foot stands and how it leans.
 * @param {number} o.wide Metres from its middle to its rim, along x.
 * @param {number} o.deep And along z.
 * @param {number} o.high Metres to its highest columns, about.
 * @param {number} [o.across=1.1778] Metres across a column.
 * @param {number[]} [o.color] Linear.
 * @param {(x: number, z: number) => number} [o.noise] Value noise in [0, 1), for how uneven its columns' ends are; 0.5 if not said.
 * @param {() => number} o.random Deterministic random numbers in [0, 1).
 */
export function columnBlock(builder, { at, wide, deep, high, across = 1.1778, color = [0.036, 0.036, 0.041], noise = () => 0.5, random }) {
  const between = (least, most) => least + (most - least) * random(),
    apart = across * PACKED,
    [rows, columns] = [Math.ceil(deep / (apart * PACKED)), Math.ceil(wide / apart) + 1],
    shear = between(-0.5, 0.5),
    frame = at.clone(),
    place = new Matrix4(),
    drum = (matrix, tone) => columnDrum(builder, place.multiplyMatrices(frame, matrix), tone, random);
  for (let j = -rows; j <= rows; j++)
    for (let i = -columns; i <= columns; i++) {
      const x = (i + (j & 1) * 0.5) * apart,
        z = j * apart * PACKED,
        out = (x / wide) ** 2 + (z / deep) ** 2;
      if (out > 1) continue;
      const slope = 0.78 + 0.22 * (x / wide + (shear * z) / deep),
        top = high * (1 - 0.3 * out) * slope * (0.8 + 0.3 * noise(x * 1.3, z * 1.3)) * (random() < 0.1 ? 0.6 : 1),
        tone = dim(color, between(0.8, 1.25)),
        turn = Math.PI / 6 + between(-0.03, 0.03);
      for (let up = 0; up < top - 0.2; ) {
        const long = Math.min(top - up, between(2.2, 4.8)),
          size = across * between(0.97, 1.01),
          [aside, ahead] = [between(-0.025, 0.025), between(-0.025, 0.025)];
        drum(TRS(x + aside, up, z + ahead, size, long - JOINT, size, turn), dim(tone, between(0.9, 1.1)));
        up += long;
      }
      if (random() < 0.3) {
        const [aside, long, tip, roll] = [between(-0.1, 0.1), between(0.3, 0.8), between(-0.3, 0.3), between(-0.3, 0.3)];
        drum(TRS(x + aside, top - JOINT * 2, z, across * 0.95, long, across * 0.95, turn, tip, roll), dim(tone, 1.2));
      }
    }
}
