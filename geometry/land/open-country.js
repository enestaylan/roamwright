/**
 * What the lie of a land makes of its open country: where woods stand and where the ground is lush or parched. A wood keeps to
 * the hollows, the foot of slopes, the shaded side of a hill and the banks of streams, on ground too steep or too wet to plough,
 * and leaves the crowns bare; so a land seen from the air reads as country and not as one noise. Worked out once, on a coarse
 * grid over the land's finished heights (`layOpenCountry`), and read between its points with a ragged edge of its own
 * (`createOpenCountry`): the ground's colour and whatever is planted ask the same reader, so a wood seen from two
 * thousand metres is the wood one lands beside. Pure arithmetic over a noise the world passes in: worker-safe, and the same place
 * always gives the same land.
 *
 * ```js
 * import { createOpenCountry, layOpenCountry } from 'roamwright/geometry/land/open-country.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const { vnoise } = createNoise(7),
 *   grid = { x0: -600, z0: -600, spacing: 25, stride: 49 },
 *   hill = (x, z) => 30 * Math.sin(x / 170) * Math.cos(z / 140),
 *   heights = Float32Array.from({ length: 49 * 49 }, (_, k) => hill(-600 + (k % 49) * 25, -600 + Math.floor(k / 49) * 25));
 * const country = layOpenCountry({ grid, heights, noise: vnoise, free: (k, x) => (Math.abs(x) < 20 ? 0 : 1) }); // no wood on the road at x = 0
 * const open = createOpenCountry({ country, noise: vnoise });
 * const { wood, lush } = open.at(120, -80, {}); // plant a tree where `wood` is high, and tint the grass by `lush`
 * ```
 * @level place
 * @need woods and patches of lush or parched grass that follow my hills and streams
 * @cost Some 20 to 50 ms for a land 4 km across (161 points a side), once, and a worker may do it; two bytes to a point of a coarse grid. Reading a place costs two noises.
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/** How the lie of the land is read. A land changes any of it in its own look. */
export const OPEN_COUNTRY = Object.freeze({
  /** The share of the free ground that is wooded, 0 to 1. */
  woods: 0.12,
  /** Metres across which a small hollow and a broad one are told from the ground about them, and how much each counts. */
  hollows: Object.freeze([Object.freeze([110, 0.7]), Object.freeze([330, 0.75])]),
  /** Metres across the region a hollow is measured against, and how deep the ground lies at the least, as a share of its breadth, to be one. */
  region: 1100,
  flat: 0.003,
  /** How much counts where water gathers, */
  wet: 0.7,
  /** a slope that lies away from the noon sun, */
  shade: 0.45,
  /** a slope too steep to plough, */
  steep: 0.3,
  /** a stream's bank, */
  bank: 1.5,
  /** and chance: woods of all sizes, some hollows left open and some level ground wooded. */
  chance: 1.35,
  /** Metres to a patch of that chance, and to the smaller patches within it. */
  patches: Object.freeze([540, 170]),
  /** Metres from a stream's bank within which its trees stand, whole and gone. */
  bankReach: Object.freeze([22, 85]),
  /** Metres to the lobes and to the tatters of a wood's edge, and how far they move it (in the plan's own measure). */
  edge: Object.freeze([Object.freeze([74, 0.62]), Object.freeze([23, 0.34])]),
  /** The way the noon sun lies, as the sign of z: 1 where it stands in the south. */
  sun: 1,
});

const SEED = 1231, // the plan's noises, one after the other
  BANDS = 32, // the plan's bytes to one of its measures (a spread of the land's own hollows)
  MIDDLE = 128,
  SMOOTHED = 3; // passes of a box over the heights: three lie close to a bell

// The heights `values` (n points a side) averaged over `reach` points either way, SMOOTHED times.
function smoothed(values, n, reach) {
  let from = values,
    to = new Float32Array(n * n);
  const width = 2 * reach + 1;
  for (let pass = 0; pass < SMOOTHED * 2; pass++) {
    // along a row, and written down a column: two passes turn the grid back
    for (let j = 0; j < n; j++) {
      const row = j * n;
      let sum = from[row] * (reach + 1);
      for (let i = 1; i <= reach; i++) sum += from[row + Math.min(i, n - 1)];
      for (let i = 0; i < n; i++) {
        to[i * n + j] = sum / width;
        sum += from[row + Math.min(i + reach + 1, n - 1)] - from[row + Math.max(i - reach, 0)];
      }
    }
    if (pass === 0) {
      from = to;
      to = new Float32Array(n * n);
    } else [from, to] = [to, from];
  }
  return from;
}

// How much ground drains through each point, in points, as the base-2 logarithm: each hands its water on to its lower neighbours,
// more to the steeper.
function gathered(heights, n) {
  const order = new Uint32Array(n * n).map((_, k) => k).sort((a, b) => heights[b] - heights[a]),
    water = new Float32Array(n * n).fill(1),
    fall = new Float32Array(8),
    step = [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1];
  for (const k of order) {
    const i = k % n,
      j = (k - i) / n;
    if (i === 0 || j === 0 || i === n - 1 || j === n - 1) continue;
    let sum = 0;
    for (let d = 0; d < 8; d++) {
      const drop = Math.max(0, heights[k] - heights[k + step[d]]) * (d === 1 || d === 3 || d === 4 || d === 6 ? 1 : Math.SQRT1_2);
      sum += fall[d] = drop * drop;
    }
    if (sum > 0) for (let d = 0; d < 8; d++) if (fall[d] > 0) water[k + step[d]] += (water[k] * fall[d]) / sum;
  }
  for (let k = 0; k < water.length; k++) water[k] = Math.log2(water[k]);
  return water;
}

// Makes each of `values` a share of how much they stray round about it on the free ground (`open`), within `reach` points: a plain's
// swell of two metres is as much a hollow there as a valley is among hills. Ground flatter than `least` metres has none.
function asLocalShares(values, open, n, reach, least) {
  const strays = values.map((v, k) => v * v * open[k]),
    about = smoothed(strays, n, reach),
    free = smoothed(open, n, reach);
  for (let k = 0; k < values.length; k++)
    values[k] = clamp(values[k] / Math.max(least, Math.sqrt(about[k] / Math.max(free[k], 0.02))), -2, 2);
  return values;
}

/**
 * Lays out a land's open country.
 * @param {object} land
 * @param {{ x0: number, z0: number, spacing: number, stride: number }} land.grid - The plan's grid, square: its corner, the metres between its
 *   points and the points in a row (some 25 m apart is fine enough: the reader puts in the ragged edges).
 * @param {Float32Array} land.heights - The finished height of each of its points.
 * @param {(x: number, z: number, seed: number) => number} land.noise - The world's value noise.
 * @param {(k: number, x: number, z: number) => number} land.free - How free point k is for a wood, 0 (a town, a road, a field, a scene's ground, water) to 1.
 * @param {(k: number, x: number, z: number) => number} [land.bank] - Metres from point k to the nearest stream's bank.
 * @param {Partial<typeof OPEN_COUNTRY>} [land.look] - The land's own changes to {@link OPEN_COUNTRY}.
 * @returns {{ x0: number, z0: number, spacing: number, stride: number, plan: Uint8Array }} The plan, plain data: two bytes to a point,
 *   how far it is a wood's ground and how lush it lies, each about the middle of its range.
 */
export function layOpenCountry({ grid, heights, noise, free, bank = () => Infinity, look }) {
  const { x0, z0, spacing, stride: n } = grid,
    shape = { ...OPEN_COUNTRY, ...look },
    open = new Float32Array(n * n),
    suits = new Float32Array(n * n),
    lush = new Float32Array(n * n),
    smooth = smoothed(heights, n, 1),
    water = gathered(smooth, n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) open[k] = free(k, x0 + i * spacing, z0 + j * spacing);
  for (const [metres, counts] of shape.hollows) {
    const about = smoothed(heights, n, Math.max(1, Math.round(metres / spacing / SMOOTHED)));
    for (let k = 0; k < about.length; k++) about[k] -= smooth[k];
    asLocalShares(about, open, n, Math.round(shape.region / spacing / SMOOTHED), shape.flat * metres);
    for (let k = 0; k < about.length; k++) lush[k] += counts * about[k];
  }
  for (let j = 0, k = 0; j < n; j++)
    for (let i = 0; i < n; i++, k++) {
      const x = x0 + i * spacing,
        z = z0 + j * spacing,
        gx = (smooth[k + (i < n - 1)] - smooth[k - (i > 0)]) / (2 * spacing),
        gz = (smooth[k + (j < n - 1 ? n : 0)] - smooth[k - (j > 0 ? n : 0)]) / (2 * spacing),
        slope = Math.hypot(gx, gz),
        shade = clamp((shape.sun * gz) / 0.14, -1, 1);
      lush[k] += shape.wet * (2 * sstep(4, 9, water[k]) * sstep(0.4, 0.06, slope) - 0.5) + 0.5 * shape.shade * shade;
      suits[k] =
        lush[k] +
        0.5 * shape.shade * shade +
        shape.steep * sstep(0.1, 0.24, slope) +
        shape.bank * sstep(shape.bankReach[1], shape.bankReach[0], bank(k, x, z)) * sstep(0.34, 0.6, noise(x / 130, z / 130, SEED)) +
        shape.chance *
          (2.3 * (noise(x / shape.patches[0], z / shape.patches[0], SEED + 1) - 0.5) +
            2.1 * (noise(x / shape.patches[1], z / shape.patches[1], SEED + 2) - 0.5));
    }
  // The woods take the ground that suits them best, until the land has its share of them.
  const ranked = suits.filter((_, k) => open[k] > 0.5).sort(),
    least = ranked.length ? ranked[Math.min(ranked.length - 1, Math.floor(ranked.length * (1 - shape.woods)))] : Infinity,
    plan = new Uint8Array(n * n * 2);
  for (let k = 0; k < open.length; k++) {
    plan[k * 2] = clamp(MIDDLE + BANDS * (Math.min(suits[k] - least, 2) - 4 * (1 - open[k])), 0, 255);
    plan[k * 2 + 1] = clamp(MIDDLE + BANDS * lush[k], 0, 255);
  }
  return { x0, z0, spacing, stride: n, plan };
}

/**
 * The reader of a land's open country.
 * @param {object} options
 * @param {{ x0: number, z0: number, spacing: number, stride: number, plan: Uint8Array }} options.country - What {@link layOpenCountry} laid out.
 * @param {(x: number, z: number, seed: number) => number} options.noise - The same noise.
 * @param {Partial<typeof OPEN_COUNTRY>} [options.look] - The same look.
 * @returns {{ at: (x: number, z: number, out: { wood: number, lush: number }) => { wood: number, lush: number } }} `at` fills `out`: `wood`, how
 *   far (x, z) lies in a wood, 0 to 1, thinning over its ragged edge; `lush`, -1 (parched) to 1 (lush), in patches that follow the land.
 */
export function createOpenCountry({ country, noise, look }) {
  const { x0, z0, spacing, stride: n, plan } = country,
    { edge } = { ...OPEN_COUNTRY, ...look },
    [[lobe, lobeBy], [tatter, tatterBy]] = edge;
  function at(x, z, out) {
    const u = clamp((x - x0) / spacing, 0, n - 1.001),
      v = clamp((z - z0) / spacing, 0, n - 1.001),
      i = u | 0,
      j = v | 0,
      s = u - i,
      t = v - j,
      k = (j * n + i) * 2,
      a = (1 - s) * (1 - t),
      b = s * (1 - t),
      c = (1 - s) * t,
      d = s * t,
      suits = (plan[k] * a + plan[k + 2] * b + plan[k + 2 * n] * c + plan[k + 2 * n + 2] * d - MIDDLE) / BANDS;
    out.lush = clamp((plan[k + 1] * a + plan[k + 3] * b + plan[k + 2 * n + 1] * c + plan[k + 2 * n + 3] * d - MIDDLE) / (2 * BANDS), -1, 1);
    out.wood =
      suits < -1.2
        ? 0
        : sstep(
            -0.12,
            0.3,
            suits +
              2 * lobeBy * (noise(x / lobe, z / lobe, SEED + 3) - 0.5) +
              2 * tatterBy * (noise(x / tatter, z / tatter, SEED + 4) - 0.5),
          );
    return out;
  }
  return { at };
}
