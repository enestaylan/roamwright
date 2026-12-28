/**
 * A ramp of earth as slides and feet leave it: heaped over the ground it runs down, coming to its height from under the brow it leans on, its edges
 * and its toe ragged where they slump into the bed.
 *
 * ```js
 * import { createNoise } from 'roamwright';
 * import { slumpedRampRows } from 'roamwright/geometry/land/slumped-ramp.js';
 *
 * const ground = x => Math.max(0, 12 - x * 0.2);
 * const rows = slumpedRampRows({ from: [0, 0], to: [70, 0], wide: [10, 24], level: [12, 0], ground, noise: createNoise(7).vnoise });
 * ```
 *
 * @level part
 * @need a ramp of heaped earth down from a height, a landslide one can walk
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { EARTH_FORM, rampRows } from './earth-rows.js';

/** How a slumped ramp lies, metres and shares. */
export const SLUMPED_RAMP = Object.freeze({
  /** How far it stands over the brow as it begins, and how far its very edge is under it. */
  head: 0.25,
  tuck: 0.2,
  /** The share of its run in which it comes to its height. */
  swells: 0.3,
  /** Its crown over the ground at its head, and at its foot. */
  crown: 1.8,
  toe: 0.25,
  /** How far under the bed its foot runs out, so that it ends in the ground and not on it. */
  runout: 0.35,
  /** How far its last rows may be pushed on down the run. */
  spill: 7,
});

/**
 * @param {object} ramp As `rampRows` takes it: `level` is the ground's height at its head and at its foot.
 * @param {(x: number, z: number, seed: number) => number} ramp.noise Smooth noise in 0..1.
 * @param {Partial<typeof SLUMPED_RAMP>} [ramp.lies]
 * @returns {number[][][]}
 */
export function slumpedRampRows({ noise, lies, level: [top, bottom], ...ramp }) {
  const own = { ...SLUMPED_RAMP, ...lies },
    rows = rampRows({ ...ramp, level: [top + own.head, bottom - own.runout] });
  heap(rows, ramp.ground, own);
  fray(rows, ramp.ground, own, noise);
  return rows;
}

// Its crown over the ground under it, falling away to its edges and settling at its foot. It begins under the brow: no open end to see under.
function heap(rows, ground, { head, tuck, swells, crown, toe }) {
  rows.forEach((row, i) => {
    const along = i / (rows.length - 1),
      high = lerp(crown, toe, along ** 1.5),
      grown = sstep(0, swells, along);
    for (let j = 1; j < row.length - 1; j++) {
      const across = ((j - 1) / (row.length - 3)) * 2 - 1,
        p = row[j],
        land = ground(p[0], p[2]),
        full = Math.max(p[1], land + high * (1 - 0.45 * across * across));
      p[1] = i ? land + lerp(head, full - land, grown) : land - tuck;
    }
  });
}

// Each flank's sunk edge pushed out or drawn in row by row, and the last rows staggered down the run.
function fray(rows, ground, { spill }, noise) {
  const last = rows.length - 1,
    sunk = p => ground(p[0], p[2]) - EARTH_FORM.sink;
  for (const row of rows) {
    const [a, b] = [row[1], row.at(-2)],
      [mx, mz] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
    for (const j of [0, row.length - 1]) {
      const p = row[j],
        out = 0.82 + 0.3 * (0.45 + 1.1 * noise(p[0] * 0.09 + j, p[2] * 0.09, 967));
      p[0] = mx + (p[0] - mx) * out;
      p[2] = mz + (p[2] - mz) * out;
      p[1] = sunk(p);
    }
  }
  const [hx, , hz] = rows[0][1],
    [tx, , tz] = rows[last][1],
    run = Math.hypot(tx - hx, tz - hz) || 1,
    reach = Math.max(1, Math.round((spill * last) / run));
  for (let i = last - reach; i <= last; i++)
    for (const [j, p] of rows[i].entries()) {
      const push = spill * ((i - (last - reach)) / reach) ** 2.5 * noise(p[0] * 0.11 + j * 0.7, p[2] * 0.11, 969);
      p[0] += ((tx - hx) / run) * push;
      p[2] += ((tz - hz) / run) * push;
      if (i === last || j === 0 || j === rows[i].length - 1) p[1] = Math.min(p[1], sunk(p));
    }
}
