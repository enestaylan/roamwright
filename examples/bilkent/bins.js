/**
 * How large the bins for litter are on the campus, out of doors and in its halls: half as large as such bins mostly are, so that they do not catch the eye.
 * @module
 */

/** Of its usual size, for the rows of `buildFitting`. */
export const BIN_SCALE = 0.5;

/** The same for the bins in halls and before doors, as a house's `style.things` takes them, metres. */
export const HALL_BINS = {
  sortingBins: { each: 0.38 * BIN_SCALE, deep: 0.36 * BIN_SCALE, high: 0.9 * BIN_SCALE },
  roundBin: { wide: 0.5 * BIN_SCALE, high: 0.68 * BIN_SCALE },
};
