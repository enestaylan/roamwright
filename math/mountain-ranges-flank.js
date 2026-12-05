/**
 * A flank of rock: its slope from the crest down to its foot (a range's, and an escarpment's cliff over its bank of talus), and
 * the hard beds that step it into cliffs and benches.
 * @module
 */
import { sstep } from './scalar.js';

/**
 * The flank arithmetic of one mountain field.
 * @typedef {object} RangeFlank
 * @property {(s: number, scarp: number, bow: number) => number} slope - A flank's rock slope at s flank widths from the crest, as
 *   a share of the crest's height: `scarp` is 1 on an escarpment's face, -1 on its dip slope and 0 on a range's flank; `bow` is
 *   how far the slope is bowed out (under 1) or hollowed (over 1).
 * @property {(h: number, x: number, z: number, hold: number) => number} bedded - A flank of rock h metres high at (x, z), stepped
 *   by its beds `hold` of the way, in metres.
 */

/**
 * Make the flank arithmetic of one mountain field.
 * @param {import('./mountain-ranges-shape.js').RangeShape} shape - The field's shape figures.
 * @param {ReturnType<import('./noise.js').createNoise>} noise - The field's seeded noise samplers.
 * @returns {RangeFlank}
 */
export function createRangeFlank(shape, noise) {
  const { foot: FOOT, scarp: SCARP, beds: BEDS } = shape,
    { vnoise } = noise;

  // A flank's rock slope at s flank widths from the crest, as a share of the crest's height: a slope down to its foot, bowed out
  // into a shoulder (`bow` under 1) or hollowed under a steep head (over 1); an escarpment's face a cliff over a bank of talus,
  // its back a dip slope.
  function slope(s, scarp, bow) {
    if (scarp > 0) {
      const [reach, drop] = SCARP.cliff;
      return s < reach ? 1 - drop * sstep(0.02, reach, s) : (1 - drop) * Math.max(0, 1 - (s - reach) / (FOOT - reach)) ** 1.25;
    }
    return Math.max(0, 1 - s / FOOT) ** (scarp < 0 ? 0.9 : bow);
  }
  // A flank of rock h metres high at (x, z), stepped by its beds `hold` of the way: a cliff where a hard bed crops out, a bench
  // on the softer rock over it. The beds dip, so the steps do not follow the flank's own level lines; they are thick and thin by
  // turns, and a bed that stands as a cliff on one spur is lost under scree on the next.
  function bedded(h, x, z, hold) {
    const level = (h + BEDS.dip[0] * x + BEDS.dip[1] * z + BEDS.warp * vnoise(x * 0.004, z * 0.004, 347)) / BEDS.thick,
      uneven = level + 0.3 * Math.sin(level * 2.4),
      f = uneven - Math.floor(uneven),
      shown = sstep(0.3, 0.7, vnoise(x * 0.006, z * 0.006, 349) + 0.25 * Math.sin(level * 1.7));
    return h + hold * shown * sstep(0, BEDS.thick, h) * BEDS.thick * (sstep(0.3, 0.8, f) - f);
  }
  return { slope, bedded };
}
