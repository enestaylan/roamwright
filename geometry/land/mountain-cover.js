/**
 * Tells, from the finished heights, where broken rock lies on a mountain and how far a point is a hollow or a ridge, so that scree, old
 * snow and bare rock lie where they would. Worker-safe.
 *
 * ```js
 * import { createMountainCover } from 'roamwright/geometry/land/mountain-cover.js';
 *
 * const stride = 65; // points a side, 8 m apart: here a valley between two slopes
 * const heights = Float32Array.from({ length: stride * stride }, (_, k) => 5 * Math.abs((k % stride) - 32));
 * const coverAt = createMountainCover();
 * const { scree, hollow } = coverAt({ heights, spacing: 8, stride }, 32 * stride + 34, 5 / 8, 0); // near its foot, where the ground rises 5 in 8
 * ```
 *
 * @level part
 * @need where scree and old snow lie on a mountain
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/** The figures of {@link createMountainCover}: metres, and slopes in metres to a metre. */
export const MOUNTAIN_COVER = Object.freeze({
  /** Slopes from which broken rock lies on a mountain, and those over which it rolls off again. */
  lies: Object.freeze([0.26, 0.42]),
  rolls: Object.freeze([0.82, 1.12]),
  /** Metres uphill at which a face is looked for, and how steep the ground up to there is for one to have shed the rock. */
  uphill: Object.freeze([28, 64]),
  sheds: Object.freeze([0.62, 1.05]),
  /** Metres to either side of the way down at which a gully's walls stand, and how steep they rise. */
  beside: 24,
  gully: Object.freeze([0.1, 0.42]),
  /** Metres up and down the way of the slope between which a ledge or a face's foot is looked for, and how far the ground is bent there. */
  along: 18,
  ledge: Object.freeze([0.2, 0.7]),
});

/**
 * Makes the reader of what lies loose on a heightfield's mountains: `cover(sheet, k, dx, dz)` for point k of a sheet whose heights are
 * finished, where the ground rises `dx` and `dz` metres to a metre along +X and +Z. It answers with one record, written over by the next
 * call: `scree`, how far broken rock lies there, and `hollow`, how far it is a gully, a ledge or a face's foot that gathers snow (above 0)
 * or a ridge the wind sweeps (below 0), each within 1 of nought.
 * @param {Partial<typeof MOUNTAIN_COVER>} [changes] - Replaces any of {@link MOUNTAIN_COVER}'s figures.
 * @returns {(sheet: {heights: ArrayLike<number>, stride: number, spacing: number}, k: number, dx: number, dz: number) => {scree: number, hollow: number}}
 *   The reader.
 */
export function createMountainCover(changes) {
  const { lies, rolls, uphill, sheds, beside, gully, along, ledge } = { ...MOUNTAIN_COVER, ...changes },
    found = { scree: 0, hollow: 0 };
  return function cover({ heights, stride, spacing }, k, dx, dz) {
    const slope = Math.hypot(dx, dz);
    found.scree = found.hollow = 0;
    if (slope < 1e-4) return found;
    const column = k % stride,
      row = (k / stride) | 0,
      rows = heights.length / stride,
      here = heights[k],
      east = dx / slope,
      south = dz / slope,
      // how far the ground stands over this place `metres` along a heading, at the sheet's nearest point and never past its edge
      rise = (x, z, metres) => {
        const i = Math.min(stride - 1, Math.max(0, Math.round(column + (x * metres) / spacing))),
          j = Math.min(rows - 1, Math.max(0, Math.round(row + (z * metres) / spacing)));
        return (heights[j * stride + i] - here) / metres;
      },
      walls = (rise(-south, east, beside) + rise(south, -east, beside)) / 2;
    found.hollow = walls < 0 ? -sstep(gully[0], gully[1], -walls) : sstep(gully[0], gully[1], walls);
    // the ground bends up out of a ledge and out of the foot of a face; on a ridge the wind takes it all the same
    if (walls > -gully[0])
      found.hollow = Math.max(found.hollow, sstep(ledge[0], ledge[1], (rise(east, south, along) + rise(-east, -south, along)) / 2));
    const holds = sstep(lies[0], lies[1], slope) * sstep(rolls[1], rolls[0], slope);
    if (holds > 0) {
      let shed = Math.max(0, found.hollow);
      for (const metres of uphill) shed = Math.max(shed, sstep(sheds[0], sheds[1], rise(east, south, metres)));
      found.scree = holds * shed * (1 + Math.min(0, found.hollow));
    }
    return found;
  };
}
