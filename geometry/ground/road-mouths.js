/**
 * Where the lesser roads of a map come out on a greater one. A road that is laid with kerbs leaves every other that ends on it either to be laid with it, so that `roadSurface` rounds
 * the corners of the mouth, or to stay a strip on the land behind a kerb that is lowered for it. Worker-safe.
 *
 * ```js
 * import { mouthKerbs, roadsEndingOn } from 'roamwright/geometry/ground/road-mouths.js';
 *
 * const avenue = { line: [[-60, 0], [60, 0]], width: 7 },
 *   drives = [{ line: [[0, 0], [0, 40]], width: 5 }, { line: [[30, 20], [30, 40]], width: 5 }];
 * roadsEndingOn(drives, [avenue]); // the first alone: lay it in one sheet with the avenue
 * const areas = mouthKerbs(drives, (x, z) => Math.abs(z) < 3.5, { paving: { surface: 'asphalt', colour: 0xb0ada6 } }); // or lower the kerb before it
 * ```
 *
 * @level part
 * @need side roads and drives that come out on a road with kerbs, by round corners or over a lowered kerb
 * @module
 */
import { nearestOnLine } from '../../math/plane/along-line.js';
import { pathAprons } from './path-aprons.js';

const ends = ({ line }) => [line[0], line.at(-1)];

/**
 * @template {{ line: number[][] }} R
 * @param {R[]} roads Those that may end there, `line` as `[x, z]` points in metres.
 * @param {{ line: number[][] }[]} trunks The roads they may end on.
 * @param {object} [options]
 * @param {number} [options.reach=1] Metres an end may lie off a trunk's middle.
 * @param {(x: number, z: number) => boolean} [options.include] Which ends count, told by their place.
 * @returns {R[]} The roads of which either end lies on a trunk, in their own order.
 */
export function roadsEndingOn(roads, trunks, { reach = 1, include = () => true } = {}) {
  const isOnTrunk = ([x, z]) => include(x, z) && trunks.some(({ line }) => nearestOnLine(line, x, z).away <= reach);
  return roads.filter(road => ends(road).some(isOnTrunk));
}

// The last metres of a line from one of its ends, that end first.
function headOf(line, long) {
  const head = [line[0]];
  let left = long;
  for (let i = 1; i < line.length && left > 0; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      step = Math.hypot(bx - ax, bz - az),
      share = Math.min(1, left / (step || 1));
    head.push([ax + (bx - ax) * share, az + (bz - az) * share]);
    left -= step;
  }
  return head;
}

/**
 * Lowers the kerb before each road that ends on a laid one and is not laid with it.
 *
 * @param {{ line: number[][], width: number }[]} roads The strips, metres.
 * @param {(x: number, z: number) => boolean} isOnRoad Whether a place lies within the kerbs of the laid roads, as `coveredBy` gives it.
 * @param {object} [options] `run`, `rise`, `flare`, `paving` and `include` as `pathAprons` takes them.
 * @param {number} [options.head=16] Metres of the strip from its end in which the kerb is looked for: past half the breadth of the widest road it ends on.
 * @returns {object[]} Areas for `layGround`, to be told after the strips.
 */
export const mouthKerbs = (roads, isOnRoad, { head = 16, ...options } = {}) =>
  roads.flatMap(({ line, width }) =>
    [line, line.toReversed()]
      .filter(([[x, z]]) => isOnRoad(x, z))
      .flatMap(from => pathAprons({ line: headOf(from, head), width }, isOnRoad, options)),
  );
