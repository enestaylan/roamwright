/**
 * A floor laid in more stuffs than one: in bands of two by turns, stone or boards, counted from the plan's own middle, so that they run on from room to room; and with strips and shapes of
 * others let into it at any slant: black granite across a court, pebbles along a wall, brass in a hall. Worker-safe.
 *
 * ```js
 * import { laidFloor, stripedFloor } from 'roamwright/geometry/premises/floor-stripes.js';
 *
 * const { own, other } = stripedFloor([[[0, 0], [0, 3], [4, 3], [4, 0]]], { wide: [0.9, 0.3], along: 'x' });
 * other.length; // 2: bands 0.3 m broad that run along x, each after 0.9 m of the floor's own
 * const court = laidFloor([[[0, 0], [0, 9], [9, 9], [9, 0]]], { surface: 'flags', inlays: [{ line: [[0, 0], [9, 9]], wide: 0.5, surface: 'granite', colour: 0x2b2d2f }] });
 * court.map(({ stuff }) => stuff.surface); // ['flags', 'granite']
 * ```
 *
 * @level part
 * @need a floor in stripes of two colours, a band of black stone or pebbles let into a floor
 * @module
 */
import { convexParts, cutBy, splitByLine, wayGround } from '../../math/plane/polygon-cut.js';

import { stuffOver } from '../builder/stuff-seeds.js';
import { patchedFloor } from './floor-patches.js';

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

// The convex pieces an inlay covers, of its outline or of its line and breadth.
function shapeOf({ outline, line, wide = 0.3 }) {
  if (Boolean(outline) === Boolean(line)) throw new TypeError('an inlay of a floor has either an `outline` or a `line`');
  return outline ? convexParts(outline) : wayGround(line, wide).parts;
}

/**
 * A floor as it is told, cut into the parts of each of its stuffs.
 *
 * @param {number[][][]} parts Its convex parts in the plan, `[x, z]` metres.
 * @param {object} floor Its own stuff (`surface`, `colour`, `wear`) and
 * @param {object} [floor.stripes] Every other band of another: `wide` and `along` as `stripedFloor` takes them, and what is otherwise in its stuff.
 * @param {object[]} [floor.patches] Fields of another material with their own outline, over the bands and under any inlays.
 * @param {object[]} [floor.inlays=[]] What is let into it: each an `outline`, or a `line` of `[x, z]` points and how `wide` it is (0.3 m), and what is otherwise in its stuff. A later one
 *   lies over an earlier one; what reaches past the floor is cut off.
 * @returns {{ stuff: object, parts: number[][][] }[]} Those that have any part.
 */
export function laidFloor(parts, { stripes, patches, inlays = [], ...own }) {
  const fields = patches?.length ? patchedFloor(parts, patches) : null,
    base = fields?.own ?? parts,
    bands = stripes ? stripedFloor(base, stripes) : { own: base, other: [] };
  let laid = [
    { stuff: own, parts: bands.own },
    { stuff: stuffOver(own, stripes), parts: bands.other },
  ];
  if (fields) for (const { patch, parts } of fields.laid) laid.push({ stuff: { seed: 0, ...patch }, parts });
  for (const { outline, line, wide, ...told } of inlays) {
    const inlaid = { stuff: stuffOver(own, told), parts: [] };
    for (const shape of shapeOf({ outline, line, wide }))
      laid = laid.map(each => ({
        ...each,
        parts: each.parts.flatMap(part => {
          const { inside, outside } = cutBy(part, shape);
          if (inside) inlaid.parts.push(inside);
          return outside;
        }),
      }));
    laid.push(inlaid);
  }
  return laid.filter(each => each.parts.length);
}
