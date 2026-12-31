/**
 * A ceiling of coffers: beams both ways whose undersides lie in one plane, and square hollows between them, as over a loggia, a porch or a great hall. Each hollow is a little darker than the beams, for
 * it sees less light. Worker-safe.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { cofferedCeiling } from 'roamwright/geometry/premises/coffered-ceiling.js';
 *
 * const faces = new CityFaces().use(SURFACE.render, [0.85, 0.85, 0.82], 0.2);
 * cofferedCeiling(faces, { from: [0, 0], to: [7, 28], y: 9, across: 3 });
 * ```
 *
 * @level part
 * @need a coffered ceiling over a loggia, a porch or a hall, beams both ways seen from below
 * @module
 */
import { OPEN_SKY } from '../builder/city-surface.js';

/** Where a ceiling does not say: the beams' breadth and the hollows' depth, metres, and how much of the light of the open reaches the beams, the hollows' sides and their ground. */
export const COFFERS = Object.freeze({ beam: 0.42, deep: 0.8, light: Object.freeze([0.9, 0.66, 0.52]) });

const PLACE = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is laid into, its stuff set.
 * @param {object} o
 * @param {number[]} o.from `[x, z]`, its least corner. @param {number[]} o.to Its greatest.
 * @param {number} o.y The height of the beams' undersides, metres.
 * @param {number} [o.across=3] How many hollows from `from` to `to` in x. @param {number} [o.along] And in z: as many as keep them square, unless told.
 * @param {number} [o.beam=0.42] @param {number} [o.deep=0.8] As {@link COFFERS}.
 * @param {number[]} [o.light=[0.9, 0.66, 0.52]] The shares of the sky seen by the beams, the sides and the ground of each hollow.
 * @returns {{ across: number, along: number, hollow: number[] }} How many hollows there are each way, and the size of one.
 */
export function cofferedCeiling(
  faces,
  { from: [x0, z0], to: [x1, z1], y, across = 3, along, beam = COFFERS.beam, deep = COFFERS.deep, light = COFFERS.light },
) {
  const wide = (x1 - x0 - beam) / across - beam,
    count = along ?? Math.max(1, Math.round((z1 - z0 - beam) / (wide + beam))),
    long = (z1 - z0 - beam) / count - beam;
  faces.place(PLACE, OPEN_SKY);
  const face = (points, normal, flat, share) => {
    const first = faces.claim();
    points.forEach((point, i) => faces.corner(first + i, point, normal, flat[i], [0, share]));
  };
  // seen from below: x runs the one way, z the other
  const under = (xa, za, xb, zb, high, share) => {
    const points = [[xa, high, za], [xb, high, za], [xa, high, zb], [xb, high, zb]]; // prettier-ignore
    face(
      points,
      [0, -1, 0],
      points.map(([x, , z]) => [x, z]),
      share,
    );
  };
  const side = ([xa, za], [xb, zb], normal) => {
    const points = [[xa, y, za], [xb, y, zb], [xa, y + deep, za], [xb, y + deep, zb]]; // prettier-ignore
    face(
      points,
      normal,
      points.map(([x, high, z]) => [x + z, high]),
      light[1],
    );
  };
  const [pitchX, pitchZ] = [wide + beam, long + beam];
  // the beams along z whole, those across in the pieces between them, so that no two lie over each other
  for (let i = 0; i <= across; i++) under(x0 + i * pitchX, z0, x0 + i * pitchX + beam, z1, y, light[0]);
  for (let i = 0; i < across; i++) {
    const [xa, xb] = [x0 + i * pitchX + beam, x0 + (i + 1) * pitchX];
    for (let k = 0; k <= count; k++) under(xa, z0 + k * pitchZ, xb, z0 + k * pitchZ + beam, y, light[0]);
    for (let k = 0; k < count; k++) {
      const [za, zb] = [z0 + k * pitchZ + beam, z0 + (k + 1) * pitchZ];
      under(xa, za, xb, zb, y + deep, light[2]);
      side([xa, za], [xb, za], [0, 0, 1]);
      side([xb, zb], [xa, zb], [0, 0, -1]);
      side([xa, zb], [xa, za], [1, 0, 0]);
      side([xb, za], [xb, zb], [-1, 0, 0]);
    }
  }
  return { across, along: count, hollow: [wide, long] };
}
