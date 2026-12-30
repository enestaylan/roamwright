/**
 * The wings of a house: the rectangles its outline is made of, each as long and as broad as goes into it, lying into each other as wings do. A roof hipped over each of
 * them meets the others in valleys. The house may be turned any way. Worker-safe.
 *
 * ```js
 * import { wingsOf } from 'roamwright/math/plane/wings.js';
 *
 * export const wings = wingsOf([[0, 0], [0, 20], [8, 20], [8, 8], [24, 8], [24, 0]]); // two: 8 x 20 and 24 x 8, both over the corner
 * ```
 *
 * @level matter
 * @need the wings of an outline with many corners, for a roof over each
 * @module
 */
import { polygonArea, insidePolygon } from './polygon.js';

const SAME = 0.35; // metres between two lines that are one

// The way most of an outline's walls run, radians, a quarter turn being the same.
function mainWay(outline) {
  let [sin, cos] = [0, 0];
  outline.forEach(([bx, bz], i) => {
    const [ax, az] = outline.at(i - 1),
      long = Math.hypot(bx - ax, bz - az),
      turn = Math.atan2(bz - az, bx - ax) * 4;
    sin += Math.sin(turn) * long;
    cos += Math.cos(turn) * long;
  });
  const way = Math.atan2(sin, cos) / 4;
  return Math.abs(way) < 1e-6 ? 0 : way;
}

const linesOf = values => values.sort((a, b) => a - b).filter((value, i, all) => !i || value - all[i - 1] > SAME);

/**
 * @param {number[][]} outline `[[x, z], ...]`, its walls mostly at right angles; where one goes aslant the wing reaches as far as the middle of its fields lies within.
 * @param {object} [options]
 * @param {number} [options.least=2] Metres: a wing is no narrower, unless there is no other.
 * @returns {number[][][]} An outline of four corners for each, those that cover most first, turned the way `outline` is after `cleanOutline`.
 */
export function wingsOf(outline, { least = 2 } = {}) {
  const way = mainWay(outline),
    [cos, sin] = [Math.cos(way), Math.sin(way)],
    own = outline.map(([x, z]) => [x * cos + z * sin, z * cos - x * sin]), // turned so that its walls run along x and z
    [across, down] = [0, 1].map(axis => linesOf(own.map(point => point[axis]))),
    isIn = across.slice(1).map((x, i) => down.slice(1).map((z, k) => insidePolygon(own, (x + across[i]) / 2, (z + down[k]) / 2))),
    size = (i, k) => (across[i + 1] - across[i]) * (down[k + 1] - down[k]),
    open = isIn.map(row => [...row]),
    all = [];
  // every rectangle of whole fields
  for (let i = 0; i < isIn.length; i++)
    for (let k = 0; k < down.length - 1; k++) {
      let high = down.length - 1;
      for (let right = i; right < isIn.length && isIn[right][k]; right++) {
        let up = k;
        while (up < high && isIn[right][up]) up++;
        high = up;
        if (across[right + 1] - across[i] >= least && down[high] - down[k] >= least) all.push([i, k, right + 1, high]);
      }
    }
  const covers = ([i0, k0, i1, k1]) => {
      let sum = 0;
      for (let i = i0; i < i1; i++) for (let k = k0; k < k1; k++) if (open[i][k]) sum += size(i, k);
      return sum;
    },
    areaOf = ([i0, k0, i1, k1]) => (across[i1] - across[i0]) * (down[k1] - down[k0]),
    wings = [];
  for (;;) {
    let best = null;
    for (const each of all) {
      const sum = covers(each);
      // of two that cover as much the larger goes further into the house, as a wing's roof does
      if (sum > least * least && (!best || sum > best.sum + 0.01 || (sum > best.sum - 0.01 && areaOf(each) > areaOf(best.each))))
        best = { each, sum };
    }
    if (!best) break;
    const [i0, k0, i1, k1] = best.each;
    for (let i = i0; i < i1; i++) open[i].fill(false, k0, k1);
    wings.push([[across[i0], down[k0]], [across[i0], down[k1]], [across[i1], down[k1]], [across[i1], down[k0]]]); // prettier-ignore
  }
  if (!wings.length) return [outline];
  return wings
    .map(wing => wing.map(([x, z]) => [x * cos - z * sin, x * sin + z * cos]))
    .map(wing => (polygonArea(wing) < 0 ? wing.reverse() : wing));
}
