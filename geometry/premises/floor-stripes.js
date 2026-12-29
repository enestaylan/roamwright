/**
 * A floor laid in bands of two stuffs by turns, stone or boards: which of its parts are of the one, and which of the other. The bands are counted from the plan's own middle, so that they run on from
 * room to room. Worker-safe.
 *
 * ```js
 * import { stripedFloor } from 'roamwright/geometry/premises/floor-stripes.js';
 *
 * const { own, other } = stripedFloor([[[0, 0], [0, 3], [4, 3], [4, 0]]], { wide: [0.9, 0.3], along: 'x' });
 * other.length; // 2: bands 0.3 m broad that run along x, each after 0.9 m of the floor's own
 * ```
 *
 * @level part
 * @need a floor in stripes of two colours
 * @module
 */
import { splitByLine } from '../../math/plane/polygon-cut.js';

const FAR = 1e4;

/**
 * Cuts it.
 *
 * @param {number[][][]} parts Its convex parts in the plan, `[x, z]` metres.
 * @param {object} [stripes]
 * @param {number | number[]} [stripes.wide=0.6] How broad a band is, metres; two numbers, the floor's own and the other one.
 * @param {'x' | 'z'} [stripes.along='x'] Which way they run.
 * @returns {{ own: number[][][], other: number[][][] }} Convex parts again.
 */
export function stripedFloor(parts, { wide = 0.6, along = 'x' } = {}) {
  const [one, two] = [wide].flat(),
    pitch = one + (two ?? one),
    axis = along === 'x' ? 1 : 0,
    found = { own: [], other: [] };
  for (const part of parts) {
    const values = part.map(point => point[axis]),
      [low, high] = [Math.min(...values), Math.max(...values)];
    let rest = part;
    for (let i = Math.floor(low / pitch) * 2; rest; i++) {
      const isOther = i % 2 !== 0,
        end = Math.floor(i / 2) * pitch + (isOther ? pitch : one),
        list = isOther ? found.other : found.own;
      if (end <= low + 1e-6) continue;
      if (end >= high - 1e-6) {
        list.push(rest);
        break;
      }
      const { left, right } = splitByLine(rest, ...(axis ? [[-FAR, end], [FAR, end]] : [[end, FAR], [end, -FAR]])); // prettier-ignore
      if (left) list.push(left);
      rest = right;
    }
  }
  return found;
}
