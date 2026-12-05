import { lerp, sstep, TAU } from '../math/scalar.js';

/**
 * Reed beds along a shore, in metres: where the ground may lie for reeds round the water's level, the steepest slope they
 * stand on, how sheltered and shallow the shore must be, the clumps' sizes and shades, and the like along a slow reach's line.
 */
export const SHORE_REEDS = Object.freeze({
  /** How far under and over the water's level the ground may lie for reeds. */
  depth: [-0.82, 0.94],
  /** The steepest slope (rise over run) reeds stand on. */
  slope: 0.62,
  /** Metres from a road within which no reeds stand. */
  road: 6,
  /** How sheltered and shallow (0..1) a shore must be before reeds take it. */
  shallow: [0.15, 0.78],
  /** How far under the water's level the ground must lie for them. */
  low: [-0.82, -0.31],
  /** A clump's size as a share of its model, the least and the most. */
  size: [0.7, 1.48],
  /** A clump's shade, and how much it may gain. */
  shade: [0.77, 0.35],
  /** Beds are gathered into cells of 2^`cellShift` lattice points to a side (16 by default). */
  cellShift: 4,
  /** Along a slow reach's line: metres either side of it searched for reed ground, the spacing across it, the share planted in a
   *  bed, how far under and over the water's level the ground may lie, the steepest slope, how far a noise reading makes a bed,
   *  and that noise's span in metres and its seed. */
  reach: { metres: 40, step: 1.1, dense: 0.95, depth: [-0.7, 0.45], slope: 0.45, beds: [0.28, 0.48], noise: { span: [17, 15], seed: 377 } },
});

/**
 * Plan reed beds wherever a shore is shallow and gentle: a lattice of candidate places over the shore, and along a slow reach's
 * line, on the shelves at its edge and wherever its bank meets the water gently, in beds with open water between. Pure
 * arithmetic, for the page or a worker; the beds are left for a reed kit to mesh.
 *
 * @param {object} options
 * @param {{ from: [number, number], to: [number, number], step: number }} options.lattice - The candidate places over the shore:
 *   lattice points `i` and `j` from `from` to `to` (both inclusive) at `step` metres, a place at `(i, j) * step`.
 * @param {number} options.waterLevel - The water's level in metres.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number) => number} options.slope - The ground's slope at a place (rise over run).
 * @param {(x: number, z: number) => number} options.road - Metres from a place to the nearest road.
 * @param {(x: number, z: number) => boolean} options.clear - Whether reeds may stand at a place at all: the caller keeps them out
 *   of its towns and off the far side of its waters.
 * @param {(x: number, z: number, slope: number, out: number[]) => number[]} options.shore - Writes a place's shore profile into
 *   `out`; its second value is how sheltered and shallow the shore is there (0..1).
 * @param {{ line: number[][] }} options.reach - The slow reach's line as `[x, z]` points in metres, searched either side.
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, which breaks the reach's reeds into beds.
 * @param {Function} [options.random=Math.random] - A repeatable stream.
 * @param {Partial<typeof SHORE_REEDS>} [options.shape] - Changes to {@link SHORE_REEDS}.
 * @returns {Map<string, number[]>} By cell (`'i:j'`, its place in cells of the lattice), each a list of clumps
 *   `[x, y, z, size, turn, shade]`: where a clump stands in metres, its size as a share of its model, its turn in radians and its shade.
 */
export function planShoreReeds({ lattice, waterLevel, ground, slope, road, clear, shore, reach, noise, random = Math.random, shape = {} }) {
  const {
    depth,
    slope: steepest,
    road: roadClear,
    shallow,
    low,
    size,
    shade,
    cellShift,
    reach: { metres, step, dense, depth: reachDepth, slope: reachSlope, beds, noise: bedNoise },
  } = { ...SHORE_REEDS, ...shape, reach: { ...SHORE_REEDS.reach, ...shape.reach } };
  const rng = random,
    bedsOut = new Map();
  const [i0, j0] = lattice.from,
    [i1, j1] = lattice.to,
    step0 = lattice.step;
  // A clump at (x, h, z) into its cell's bed.
  const clump = (x, h, z, key) => {
    let bed = bedsOut.get(key);
    if (!bed) bedsOut.set(key, (bed = []));
    bed.push([x, h - 0.05, z, lerp(size[0], size[1], rng()), rng() * TAU, shade[0] + rng() * shade[1]]);
  };
  const profile = [0, 0, 0];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const x = (i + rng()) * step0,
        z = (j + rng()) * step0,
        h = ground(x, z),
        steep = slope(x, z);
      if (h < waterLevel + depth[0] || h > waterLevel + depth[1] || steep > steepest || road(x, z) < roadClear || !clear(x, z)) continue;
      shore(x, z, steep, profile);
      if (rng() > sstep(shallow[0], shallow[1], profile[1]) * sstep(low[0], low[1], h - waterLevel)) continue;
      clump(x, h, z, (i >> cellShift) + ':' + (j >> cellShift));
    }
  // and along the slow reach, on the shelves at its edge and wherever its bank meets the water gently
  const line = reach.line;
  for (let p = 2; p < line.length - 2; p += 2) {
    const [px, pz] = line[p],
      dx = line[p + 1][0] - line[p - 1][0],
      dz = line[p + 1][1] - line[p - 1][1],
      len = Math.hypot(dx, dz) || 1;
    for (let across = -metres; across <= metres; across += step) {
      const x = px - (dz / len) * across + (rng() - 0.5) * step0,
        z = pz + (dx / len) * across + (rng() - 0.5) * step0,
        h = ground(x, z);
      if (h < waterLevel + reachDepth[0] || h > waterLevel + reachDepth[1] || slope(x, z) > reachSlope || road(x, z) < roadClear) continue;
      if (rng() > sstep(beds[0], beds[1], noise(x / bedNoise.span[0], z / bedNoise.span[1], bedNoise.seed)) * dense) continue;
      clump(x, h, z, (Math.floor(x / step0) >> cellShift) + ':' + (Math.floor(z / step0) >> cellShift));
    }
  }
  return bedsOut;
}
