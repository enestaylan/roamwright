/**
 * A tile of rock for a shader to weather a surface with: its grain, its cracks and where it has worn, one in each colour channel.
 *
 * ```js
 * const fill = createRockTexture(71);
 * const pixel = [0, 0, 0];
 * fill(0.25, 0.75, pixel); // grain, cracks, wear
 * ```
 *
 * @level matter
 * @need grain, cracks and worn edges for a stone shader, in one small texture
 * @module
 */

import { createNoise } from '../numbers/noise.js';
import { createHash } from '../numbers/random.js';
import { cellEdge } from './cell-edge.js';
import { clamp, sstep } from '../numbers/scalar.js';

// A family of roughly parallel traces. Whole cycles across U and V keep the tile seamless.
// The offset belongs to the joint along its entire length, so spacing varies without crossing its neighbours.
function fractureLine(coordinate, count, hash, salt, width) {
  const id = Math.round(coordinate);
  const wrapped = ((id % count) + count) % count;
  const gap = Math.abs(coordinate - id - (hash(wrapped, 0, salt) - 0.5) * 0.63);
  return 1 - sstep(width * 0.28, width, gap);
}

/**
 * R grain, G fractures, B weathering.
 *
 * @param {number} [seed=0] Another seed gives another rock.
 * @param {object} [options]
 * @param {'cells' | 'joints'} [options.fractures='cells'] Cracks between rounded blocks, or the straight upright joints of bedded
 *   rock.
 * @returns {(u: number, v: number, output: number[]) => void} A fill for a texture maker: writes bytes for R, G and B at (u, v).
 */
export function createRockTexture(seed = 0, { fractures = 'cells' } = {}) {
  const hash2 = createHash(seed);
  const { tfbm } = createNoise(seed);
  const jointed = fractures === 'joints';
  if (!jointed && fractures !== 'cells') throw new TypeError('Unknown rock fracture pattern: ' + fractures);
  return (u, v, output) => {
    const grainNoise = tfbm(u, v, 6, 6, 81),
      wander = tfbm(u, v, 4, 3, 82) - 0.5;
    output[0] = clamp(255 * (grainNoise * 1.25 - 0.12), 0, 255);
    if (jointed) {
      const warp = wander * 0.22 + (grainNoise - 0.5) * 0.08;
      // Independently spaced vertical joints stop in competent beds; the oblique set only opens in patches.
      const trace = u * 7 + 0.17 * Math.sin(v * Math.PI * 2) + warp;
      const joint = ((Math.round(trace) % 7) + 7) % 7;
      const bedCoordinate = v * 6 + 0.34 * Math.sin(u * Math.PI * 2) + wander * 0.46;
      const lower = Math.floor(bedCoordinate),
        bed = ((lower % 6) + 6) % 6;
      const fraction = bedCoordinate - lower;
      const intact = hash2(joint, bed, 90);
      const previous = hash2(joint, (bed + 5) % 6, 90);
      const opening = sstep(0.22, 0.56, previous + (intact - previous) * sstep(0.0, 0.19, fraction));
      const steep = fractureLine(trace, 7, hash2, 83, 0.055);
      const cross = fractureLine(u * 3 - v * 3 - warp, 3, hash2, 84, 0.044);
      const seam = fractureLine(bedCoordinate, 6, hash2, 85, 0.065);
      const open = tfbm(u, v, 4, 2, 86);
      const crossOpen = tfbm(u, v, 3, 2, 87);
      output[1] =
        255 *
        Math.max(
          steep * opening * sstep(0.37, 0.61, open),
          cross * sstep(0.53, 0.76, crossOpen) * 0.64,
          seam * sstep(0.36, 0.72, crossOpen) * 0.6,
        );
    } else {
      const e1 = cellEdge(hash2, u + wander * 0.05, v - wander * 0.03, 5, 83);
      const e2 = cellEdge(hash2, u - wander * 0.03, v + wander * 0.05, 13, 84);
      output[1] =
        255 *
        Math.max(
          sstep(0.014, 0.003, e1) * sstep(0.55, 0.66, tfbm(u, v, 5, 2, 86)),
          0.5 * sstep(0.009, 0.002, e2) * sstep(0.66, 0.74, tfbm(u, v, 7, 2, 87)),
        );
    }
    output[2] = 255 * tfbm(u, v, 4, 5, 85);
  };
}
