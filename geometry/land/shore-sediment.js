/**
 * What the shore of a lake or a quiet sea is made of, place by place: shingle where the waves have a long way to come, mud in the
 * sheltered bays, bare bank where the ground is steep.
 *
 * ```js
 * import { createShoreSediment } from 'roamwright/geometry/land/shore-sediment.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const sedimentAt = createShoreSediment({ noise: createNoise(7) }),
 *   [shingle, mud, bank] = sedimentAt(120, 40, 0.1, [0, 0, 0]);
 * ```
 *
 * @level part
 * @need a lake's shore that changes from shingle to mud to bare bank along its length
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/** The figures of {@link createShoreSediment}: metres to a reach of shore open or sheltered, along x and z, and to a drift of its sediment, with their seeds. */
export const SHORE_SEDIMENT = Object.freeze({
  open: Object.freeze({ across: 99, along: 83, seed: 320 }),
  drift: Object.freeze({ across: 17, along: 21, seed: 321 }),
});

/**
 * Makes what says so.
 * @param {object} options
 * @param {{ fbm: Function, vnoise: Function }} options.noise - Seeded noise (`createNoise`).
 * @param {Partial<typeof SHORE_SEDIMENT>} [options.shape] - Changes to {@link SHORE_SEDIMENT}.
 * @returns {(x: number, z: number, slope: number, out: number[]) => number[]} Writes [shingle, mud, bare bank], 0 to 1 each, into `out` for a place where the ground rises `slope` metres in a metre, and returns it.
 */
export function createShoreSediment({ noise: { fbm, vnoise }, shape = {} }) {
  const { open, drift } = { ...SHORE_SEDIMENT, ...shape };
  return function sedimentAt(x, z, slope, out) {
    const fetch = fbm(x / open.across + 2.4, z / open.along + 3.6, 3, open.seed),
      sheltered = sstep(0.61, 0.39, fetch),
      sediment = vnoise(x / drift.across, z / drift.along, drift.seed);
    out[0] = sstep(0.43, 0.68, fetch) * sstep(0.1, 0.45, sediment + 0.13);
    out[1] = sheltered * sstep(0.62, 0.18, slope) * sstep(0.31, 0.63, sediment + sheltered * 0.21);
    out[2] = sstep(0.35, 0.69, slope + (sediment - 0.5) * 0.22);
    return out;
  };
}
