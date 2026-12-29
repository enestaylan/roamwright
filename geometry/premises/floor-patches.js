/**
 * What is let into a floor flush with it: a carpet under the tables by the window, boards before a hearth, tiles inside a door. Worker-safe.
 *
 * ```js
 * import { patchedFloor } from 'roamwright/geometry/premises/floor-patches.js';
 *
 * const room = [[[0, 0], [0, 6], [8, 6], [8, 0]]],
 *   { own, laid } = patchedFloor(room, [{ outline: [[1, 1], [1, 3], [4, 3], [4, 1]], surface: 'cloth', colour: 0x4e4e4d }]);
 * laid[0].parts; // where the carpet lies; `own` is the floor round it
 * ```
 *
 * @level part
 * @need a carpet or a field of boards in a floor of tiles
 * @module
 */
import { cleanOutline, convexParts, cutBy } from '../../math/plane/polygon-cut.js';

/**
 * Cuts it.
 *
 * @param {number[][][]} parts The floor's convex parts in the plan, `[x, z]` metres.
 * @param {{ outline: number[][] }[]} patches Each with its outline, of any shape, and what it is of; a later one lies over an earlier one.
 * @returns {{ own: number[][][], laid: { patch: object, parts: number[][][] }[] }} Convex parts again.
 */
export function patchedFloor(parts, patches) {
  let own = parts;
  const laid = patches.toReversed().map(patch => {
    const inside = [];
    for (const field of convexParts(cleanOutline(patch.outline)))
      own = own.flatMap(part => {
        const cut = cutBy(part, field);
        if (cut.inside) inside.push(cut.inside);
        return cut.outside;
      });
    return { patch, parts: inside };
  });
  return { own, laid };
}
