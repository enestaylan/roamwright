/**
 * The land of a height file held to what is known better: levels measured at single spots or along lines, as those of a terrace, a road or a car park that a file
 * with a height every thirty metres has smoothed away. The land goes exactly through each of them, and back to the file's own heights away from them. Worker-safe.
 *
 * ```js
 * import { holdHeights } from 'roamwright/geometry/maps/held-heights.js';
 *
 * const heightAt = holdHeights((x, z) => 0.1 * x, [{ line: [[20, -30], [20, 30]], y: [-4, -3] }, { x: 60, z: 0, y: 6 }], { reach: 25 }); // prettier-ignore
 * console.log(heightAt(20, -30), heightAt(60, 0), heightAt(-40, 0)); // -4, 6 and the file's own -4
 * ```
 *
 * @level part
 * @need terraces, banks and cuttings that a coarse height file has smoothed away
 * @module
 */

const EVERY = 10; // metres between two spots of a line

const spotsOf = ({ x, z, y, line }) => {
  if (!line) return [{ x, z, y }];
  const [from, to] = Array.isArray(y) ? y : [y, y],
    along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const whole = along.at(-1) || 1;
  return line.flatMap(([ax, az], i) => {
    const next = line[i + 1],
      n = next ? Math.max(1, Math.round((along[i + 1] - along[i]) / EVERY)) : 1;
    return Array.from({ length: n }, (_, k) => {
      const t = k / n,
        far = along[i] + (next ? (along[i + 1] - along[i]) * t : 0);
      return { x: ax + (next ? (next[0] - ax) * t : 0), z: az + (next ? (next[1] - az) * t : 0), y: from + ((to - from) * far) / whole };
    });
  });
};

/**
 * @param {(x: number, z: number) => number} heightAt The land as the file has it, metres.
 * @param {({ x: number, z: number, y: number } | { line: number[][], y: number | number[] })[]} known What is known: a spot, or a line `[x, z]` that is level (`y`) or
 *   goes evenly from one height to another (`[from, to]`).
 * @param {object} [o]
 * @param {number} [o.reach=30] How far each of them is felt, metres.
 * @returns {(x: number, z: number) => number} The land's height, metres.
 */
export function holdHeights(heightAt, known, { reach = 30 } = {}) {
  const spots = known.flatMap(spotsOf).map(({ x, z, y }) => ({ x, z, off: y - heightAt(x, z) })),
    xs = spots.map(({ x }) => x),
    zs = spots.map(({ z }) => z),
    [x0, x1, z0, z1] = [Math.min(...xs) - reach, Math.max(...xs) + reach, Math.min(...zs) - reach, Math.max(...zs) + reach],
    rest = 0.25 / reach ** 2; // what the file's own height weighs against them
  // for every square as wide as they reach, the spots felt in it
  const columns = Math.ceil((x1 - x0) / reach),
    felt = Array.from({ length: columns * Math.ceil((z1 - z0) / reach) }, () => []);
  for (const spot of spots) {
    const [column, row] = [Math.floor((spot.x - x0) / reach), Math.floor((spot.z - z0) / reach)];
    for (const nextRow of [row - 1, row, row + 1])
      for (const next of [column - 1, column, column + 1]) if (next >= 0 && next < columns) felt[nextRow * columns + next]?.push(spot);
  }
  return (x, z) => {
    const y = heightAt(x, z);
    if (!(x > x0 && x < x1 && z > z0 && z < z1)) return y;
    let [sum, all] = [0, 0];
    for (const spot of felt[Math.floor((z - z0) / reach) * columns + Math.floor((x - x0) / reach)]) {
      const dx = spot.x - x,
        dz = spot.z - z,
        square = dx * dx + dz * dz;
      if (square >= reach * reach) continue;
      if (square < 1e-12) return y + spot.off;
      const weight = (1 / Math.sqrt(square) - 1 / reach) ** 2;
      sum += weight * spot.off;
      all += weight;
    }
    return all ? y + sum / (all + rest) : y;
  };
}
