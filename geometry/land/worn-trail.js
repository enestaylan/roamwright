/**
 * A footpath as feet have worn it: where its tread wanders and how broad it is.
 *
 * ```js
 * const [tread] = trailTreads([{ pts: [[0, 0], [40, 6], [90, 0]], w: 3, foot: true }]);
 * const share = wornTrailWidth(12); // of `tread.w`, twelve metres along it
 * ```
 *
 * @level matter
 * @need a footpath that wanders and narrows as feet have worn it
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { spacedCurve } from '../../math/plane/curve.js';

/**
 * A foot trail as feet and hooves wear it, rather than as it was surveyed: its tread wanders off the surveyed line in bends of
 * a few metres (where walkers stepped round a trunk or a stone and the others followed), narrows and widens, and keeps to the
 * surveyed line only at its two ends and where it is a street or a ford (`keep`). Metres.
 *
 * - `step`: the tread line's spacing.
 * - `wander`: its bends, as `[wavelength, amplitude]` pairs summed: long swings, shorter kinks, the last a step or two aside.
 * - `settle`: how far from an end or a kept place the wander comes on in full.
 * - `width`: the least and greatest share of the trail's width, and the wavelength over which it changes.
 */
export const WORN_TRAIL = Object.freeze({
  step: 3,
  wander: Object.freeze([
    [64, 4.4],
    [24, 1.7],
    [8, 0.4],
  ]),
  settle: 26,
  width: Object.freeze([0.55, 1.3, 17]),
});

const hash = createHash();

// Smooth value noise along one axis, -1..1: the hashes of the whole numbers either side of `s`, eased between.
function along(s, seed) {
  const i = Math.floor(s),
    f = s - i,
    e = f * f * (3 - 2 * f);
  return (hash(i, 0, seed) + (hash(i + 1, 0, seed) - hash(i, 0, seed)) * e) * 2 - 1;
}

/**
 * The line a foot trail's tread actually takes: the surveyed line, smoothed and spaced `step` apart, each point pushed aside
 * along the line's normal by the summed wander, which eases in over `settle` from both ends and from every kept circle.
 * @param {number[][]} pts - The surveyed line, `[x, z]` points.
 * @param {object} [options]
 * @param {number} [options.seed=0] - Which wander, an integer.
 * @param {{ x: number, z: number, r: number }[]} [options.keep] - Circles inside which the tread keeps the surveyed line.
 * @param {Partial<typeof WORN_TRAIL>} [options.shape] - Changes to {@link WORN_TRAIL}.
 * @returns {number[][]} The tread's line, `[x, z]` points, its first and last on the surveyed ends.
 */
export function wornTrailLine(pts, { seed = 0, keep = [], shape = {} } = {}) {
  const { step, wander, settle } = { ...WORN_TRAIL, ...shape },
    line = spacedCurve(pts, step),
    n = line.length,
    out = new Array(n),
    run = new Float64Array(n); // metres along the line to each point
  for (let i = 1; i < n; i++) run[i] = run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  const total = run[n - 1];
  for (let i = 0; i < n; i++) {
    const s = run[i],
      [x, z] = line[i],
      a = line[Math.max(0, i - 1)],
      b = line[Math.min(n - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let free = Math.min(sstep(0, settle, s), sstep(0, settle, total - s));
    for (const c of keep) free = Math.min(free, sstep(c.r, c.r + settle, Math.hypot(x - c.x, z - c.z)));
    let off = 0;
    if (free > 0) for (let k = 0; k < wander.length; k++) off += along(s / wander[k][0], seed * 7 + k) * wander[k][1];
    off *= free;
    out[i] = [x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off];
  }
  return out;
}

/**
 * The share of a foot trail's width it is worn to at `s` metres along it: narrow where few stray from the line, wide where
 * they spread round a wet patch or a fallen stone.
 * @param {number} s - Metres along the trail.
 * @param {number} [seed=0] - Which trail, an integer (the same as {@link wornTrailLine}'s).
 * @param {Partial<typeof WORN_TRAIL>} [shape] - Changes to {@link WORN_TRAIL}.
 * @returns {number} Between `width[0]` and `width[1]`.
 */
export function wornTrailWidth(s, seed = 0, shape = {}) {
  const [least, most, wavelength] = shape.width ?? WORN_TRAIL.width,
    t = (along(s / wavelength, seed * 7 + 5) + along(s / (wavelength * 0.37), seed * 7 + 6) * 0.35) / 1.35;
  return least + (most - least) * (t * 0.5 + 0.5);
}

const treads = new WeakMap(); // each road's, worked out once
/**
 * A land's foot trails as their treads lie, for what keeps off them (trees, stones, a meadow's tufts): the line {@link wornTrailLine}
 * wears off the surveyed one, and the trail's width where it is worn widest.
 * @param {{ pts: number[][], w: number, foot?: boolean | object }[]} roads - The land's roads; one with `foot` is a trail, its value `true` or the options of `wornTrailLine`.
 * @returns {{ pts: number[][], w: number }[]} Each trail's line and width in metres, the same objects each time it is asked.
 */
export function trailTreads(roads) {
  return roads
    .filter(road => road.foot)
    .map(road => {
      let tread = treads.get(road);
      if (!tread)
        treads.set(road, (tread = { pts: wornTrailLine(road.pts, road.foot === true ? {} : road.foot), w: road.w * WORN_TRAIL.width[1] }));
      return tread;
    });
}
