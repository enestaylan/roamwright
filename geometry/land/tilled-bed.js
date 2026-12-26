/**
 * A tilled bed: low ridges side by side over a piece of ground, planted rows between bare earth, for a field, a garden or what is left of one. It stays
 * to be seen where the plants on it are too small to draw. One surface, laid on the ground. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { tilledBed } from 'roamwright/geometry/land/tilled-bed.js';
 *
 * tilledBed(new GeometryBuilder(), { x: 0, z: 0, wide: 30, deep: 20, ground: () => 0 });
 * ```
 *
 * @level part
 * @need a ploughed field or a kitchen garden close by, with its ridges
 * @module
 */
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Lays it.
 *
 * @param {object} builder A geometry builder.
 * @param {object} options Metres.
 * @param {number} options.x Its middle.
 * @param {number} options.z
 * @param {number} options.wide Across its rows, along x.
 * @param {number} options.deep Along them.
 * @param {(x: number, z: number) => number} options.ground The ground's height.
 * @param {number} [options.rows=30] How many ridges.
 * @param {number} [options.high=0.1] A ridge's, over the furrow beside it.
 * @param {number} [options.lift=0.075] How far the furrows' floor lies over the ground.
 * @param {number} [options.bend=0.25] How far a row wanders from a straight line.
 * @param {number} [options.soil=0x72603e] sRGB hex.
 * @param {number} [options.planted=0x84904e] What grows on the ridges.
 */
export function tilledBed(
  builder,
  { x, z, wide, deep, ground, rows = 30, high = 0.1, lift = 0.075, bend = 0.25, soil = 0x72603e, planted = 0x84904e },
) {
  const [bare, green] = [C(soil), C(planted)];
  sampleSurface(
    builder,
    rows * 2,
    18,
    (u, v) => {
      const wx = x + (u - 0.5) * wide + bend * Math.sin(v * 5),
        wz = z + (v - 0.5) * deep + bend * 1.4 * Math.sin(9 * u);
      return [wx, ground(wx, wz) + lift + (Math.round(u * rows * 2) % 2) * high, wz];
    },
    (u, v) => (Math.sin(u * rows * Math.PI * 2 + 0.15 * Math.sin(v * 6)) > 0 ? green : bare),
  );
}
