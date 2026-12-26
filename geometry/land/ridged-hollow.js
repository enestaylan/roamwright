/**
 * A sheltered hollow in open country with a broken ridge along one side: ground for a ruin, a camp or a shrine that the wind passes
 * over. It eases the land's own height into a rough floor, and lets the ridge rise and its crags break out on the way to the rim.
 *
 * ```js
 * import { createRidgedHollow } from 'roamwright/geometry/land/ridged-hollow.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const groundAt = createRidgedHollow({ noise: createNoise(7) });
 * groundAt({ x: 100, z: 40 }, 130, 60, 34); // the ground at (130, 60) in the hollow about (100, 40), 34 m without it
 * ```
 *
 * @level part
 * @need a hollow with a ridge at its back, to camp or to build in
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

/** The figures of {@link createRidgedHollow}: metres, unless they say otherwise. */
export const RIDGED_HOLLOW = Object.freeze({
  /** From its middle: the floor is whole within the first, the land's own ground from the second. */
  reach: Object.freeze([130, 240]),
  /** The level of its floor, how far that rolls (`high`) in swells of `long`, and level about the middle `within`. */
  floor: Object.freeze({ level: 22, high: 9, long: 1 / 0.012, within: Object.freeze([14, 60]), seed: 71 }),
  /** The ridge along its -X side: how high, between which metres out it rises, how much of it falls away again past which, the wander of its crest. */
  ridge: Object.freeze({ high: 16, rises: Object.freeze([60, 112]), falls: 9, past: Object.freeze([120, 170]), long: 100, seed: 72 }),
  /** And the crags that break out of it. */
  crags: Object.freeze({ high: 1.6, from: Object.freeze([50, 100]), long: 20, seed: 73 }),
});

/**
 * Makes the ground of such a hollow.
 * @param {object} options
 * @param {{ fbm: (x: number, z: number, octaves: number, seed: number) => number, ridged: (x: number, z: number, octaves: number, seed: number) => number }} options.noise - Seeded noise (`createNoise`).
 * @param {Partial<typeof RIDGED_HOLLOW>} [options.shape] - Changes to {@link RIDGED_HOLLOW}.
 * @returns {(middle: { x: number, z: number }, x: number, z: number, height: number) => number} The ground at (x, z) eased into the hollow about `middle`, `height` its own without it, in metres.
 */
export function createRidgedHollow({ noise: { fbm, ridged }, shape = {} }) {
  const { reach, floor, ridge, crags } = { ...RIDGED_HOLLOW, ...shape };
  return function groundAt(middle, x, z, height) {
    const dx = x - middle.x,
      dz = z - middle.z,
      out = Math.hypot(dx, dz),
      share = 1 - sstep(reach[0], reach[1], out);
    if (share <= 0) return height;
    let ground =
      floor.level +
      (fbm(dx / floor.long, dz / floor.long, 4, floor.seed) - 0.5) * floor.high * sstep(floor.within[0], floor.within[1], out);
    ground +=
      ridge.high * sstep(-ridge.rises[0], -ridge.rises[1], dx) * (0.75 + 0.5 * fbm(dz / ridge.long, 3.1, 2, ridge.seed)) -
      ridge.falls * sstep(-ridge.past[0], -ridge.past[1], dx);
    ground += (ridged(dx / crags.long, dz / crags.long, 3, crags.seed) - 0.45) * crags.high * sstep(-crags.from[0], -crags.from[1], dx);
    return lerp(height, ground, share);
  };
}
