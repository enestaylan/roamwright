/**
 * A line with the points it can do without: what is drawn along a finely cut curve seldom needs every point of it.
 *
 * ```js
 * import { leanLine } from 'roamwright/math/plane/lean-line.js';
 *
 * leanLine([[0, 0], [5, 0.01], [10, 0]], 0.02); // [[0, 0], [10, 0]]
 * ```
 *
 * @level matter
 * @need a line or an outline with fewer points
 * @module
 */

/**
 * @param {number[][]} line `[x, z]` points.
 * @param {number} loose How far the line may come to lie from where it was, in the units of its points.
 * @returns {number[][]} Points of the line, its two ends among them.
 */
export function leanLine(line, loose) {
  if (line.length < 3) return line;
  const kept = new Uint8Array(line.length),
    open = [[0, line.length - 1]];
  kept[0] = kept[line.length - 1] = 1;
  while (open.length) {
    const [from, to] = open.pop(),
      [ax, az] = line[from],
      [dx, dz] = [line[to][0] - ax, line[to][1] - az],
      square = dx * dx + dz * dz;
    let [far, most] = [loose, -1];
    for (let i = from + 1; i < to; i++) {
      const [px, pz] = [line[i][0] - ax, line[i][1] - az],
        along = square ? Math.max(0, Math.min(1, (px * dx + pz * dz) / square)) : 0,
        off = Math.hypot(px - dx * along, pz - dz * along);
      if (off > far) [far, most] = [off, i];
    }
    if (most < 0) continue;
    kept[most] = 1;
    open.push([from, most], [most, to]);
  }
  return line.filter((_, i) => kept[i]);
}
