/**
 * Rises that earth or sand has been left in along a line, given as rows of points (geometry/land/earth-forms.js lays them): a line that wanders
 * off the straight, a line drawn beside another, and a ridge that comes up out of the plain, rises and falls, and dies into it at both its ends.
 *
 * ```js
 * import { createNoise } from 'roamwright';
 * import { besideLine, heapedRidge } from 'roamwright/geometry/land/heaped-ridges.js';
 *
 * const { vnoise } = createNoise(7), ground = () => 0, gully = [[0, 0], [60, 12], [140, 0]];
 * const sides = [-1, 1].map(side => heapedRidge({ line: besideLine(gully, side * 14), ground, height: 3, base: 9, noise: vnoise, seed: 20 + side }));
 * ```
 *
 * @level part
 * @need the two sides of a gully, a riverbank, a low ridge beside a road, a line that is not ruled
 * @module
 */
import { clamp, eased, lerp } from '../../math/numbers/scalar.js';
import { EARTH_FORM, ridgeRows } from './earth-rows.js';

/**
 * Points along a line, a step apart, each pushed to one side by noise, so that what is laid by them is nowhere straight.
 *
 * @param {[number, number][]} line `[x, z]` points.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise Smooth noise in 0..1.
 * @param {number} options.off How far a point may be pushed to either side, metres.
 * @param {number} [options.seed=977]
 * @param {number} [options.step=8] Metres between two points.
 * @returns {[number, number][]}
 */
export function wanderingLine(line, { noise, off, seed = 977, step = 8 }) {
  const out = [];
  for (let k = 1; k < line.length; k++) {
    const [ax, az] = line[k - 1],
      [bx, bz] = line[k],
      len = Math.hypot(bx - ax, bz - az) || 1,
      n = Math.max(1, Math.round(len / step)),
      nx = -(bz - az) / len,
      nz = (bx - ax) / len;
    for (let i = k === 1 ? 0 : 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n,
        z = az + ((bz - az) * i) / n,
        aside = (noise(x * 0.007, z * 0.007, seed) - 0.5) * 2 * off;
      out.push([x + nx * aside, z + nz * aside]);
    }
  }
  return out;
}

/**
 * A line beside another, point for point.
 *
 * @param {[number, number][]} line `[x, z]` points.
 * @param {number} apart How far beside it, metres: to its right as one goes along it (towards +z of a line along +x), less than 0 to its left.
 * @param {(x: number, z: number) => number} [share] By what share of that at a place, for one that comes nearer and goes further off.
 * @returns {[number, number][]}
 */
export function besideLine(line, apart, share = () => 1) {
  return line.map(([x, z], k) => {
    const [px, pz] = line[Math.max(0, k - 1)],
      [nx, nz] = line[Math.min(line.length - 1, k + 1)],
      len = Math.hypot(nx - px, nz - pz) || 1,
      off = apart * share(x, z);
    return [x - ((nz - pz) / len) * off, z + ((nx - px) / len) * off];
  });
}

/**
 * The rows of a ridge heaped along a line: rounded, its crest rising and falling, drawn to a point as it dies into the plain at either end.
 *
 * @param {object} options Metres.
 * @param {[number, number][]} options.line `[x, z]` points; it wanders off them by a share of its breadth.
 * @param {(x: number, z: number) => number} options.ground The ground's height at a place.
 * @param {number} options.height Its crest at most.
 * @param {number} options.base Half its breadth at the foot.
 * @param {(x: number, z: number, seed: number) => number} options.noise Smooth noise in 0..1.
 * @param {number} [options.seed=977]
 * @param {number} [options.rough=0.45] How much of its height the noise moves.
 * @param {number} [options.fade=45] How far from either end it takes to rise.
 * @param {number} [options.least=0.25] It ends where its crest stands no higher than this.
 * @param {number} [options.wander=0.25] How far its line leaves the one it is told, as a share of its breadth.
 * @param {number} [options.across=9] Points across a row, odd.
 * @returns {number[][][]} Its rows; none, if it nowhere stands high enough.
 */
export function heapedRidge({
  line,
  ground,
  height,
  base,
  noise,
  seed = 977,
  rough = 0.45,
  fade = 45,
  least = 0.25,
  wander = 0.25,
  across = 9,
}) {
  const points = wanderingLine(line, { noise, off: base * wander * 2, seed }),
    [fx, fz] = points[0],
    [lx, lz] = points.at(-1),
    middle = (across - 1) / 2,
    // rises out of the plain from each end, and rough along its length between
    swells = (x, z) => {
      const end = Math.min(Math.hypot(x * 20 - fx, z * 20 - fz), Math.hypot(x * 20 - lx, z * 20 - lz)),
        grown = clamp(end / fade, 0, 1);
      return clamp(noise(x, z, seed + 1), 0, 1) * grown - ((1 - grown) * (1 - rough)) / (2 * rough);
    },
    rows = ridgeRows({ line: points, ground, height, base, noise: swells, rough, across }),
    over = row => row[middle][1] - ground(row[middle][0], row[middle][2]);
  let [from, to] = [0, rows.length];
  while (from < to && over(rows[from]) < least) from++;
  while (to > from && over(rows[to - 1]) < least) to--;
  if (to - from < 2) return [];
  return rows.slice(from, to).map(row => drawnIn(row, ground, middle, over(row) / height));
}

// A row drawn in towards its crest where the crest is low, each point as high over the ground as it was: so a ridge ends in a point, not in a cut.
function drawnIn(row, ground, crest, share) {
  const kept = clamp(share * 1.6, 0.12, 1),
    [mx, , mz] = row[crest];
  if (kept >= 1) return row;
  return row.map(([x, y, z]) => {
    const nx = mx + (x - mx) * kept,
      nz = mz + (z - mz) * kept;
    return [nx, ground(nx, nz) + (y - ground(x, z)), nz];
  });
}

/**
 * Brings both ends of a ridge's rows down to the ground, over a few rows each, in place.
 *
 * @param {number[][][]} rows
 * @param {(x: number, z: number) => number} ground
 * @param {number} [over=5] How many rows it takes.
 * @returns {number[][][]} The rows.
 */
export function settleEnds(rows, ground, over = 5) {
  const fade = Math.min(over, (rows.length - 1) >> 1);
  rows.forEach((row, i) => {
    const from = Math.min(i, rows.length - 1 - i);
    if (from >= fade) return;
    for (const p of row.slice(1, -1)) {
      const land = ground(p[0], p[2]);
      p[1] = from ? lerp(land - EARTH_FORM.sink * 0.5, p[1], eased(from / fade)) : land - EARTH_FORM.sink;
    }
  });
  return rows;
}
