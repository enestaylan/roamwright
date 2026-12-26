/**
 * Keeps the ground along a line (a river's banks) in a fine mesh further from the eye than the open country round it.
 *
 * ```js
 * const held = heldAlong(
 *   [
 *     [0, 0],
 *     [400, 60],
 *     [900, 40],
 *   ],
 *   { reach: 40 },
 * ); // `held` of `terrainChunks`
 * ```
 *
 * @level part
 * @need a river's banks kept fine from further off than the open country
 * @module
 */

/**
 * How far off the ground along a river is held, a step to each level of the mesh: `range` metres within which it stands at `level`
 * (0 the finest) or finer. A coarser mesh has points further apart than a river's banks are wide: its shore then jumps by some
 * metres where one level meets the next, and farther off the river falls dry in stretches.
 */
export const RIVER_HOLDS = Object.freeze([Object.freeze({ range: 1300, level: 0 }), Object.freeze({ range: 2600, level: 1 })]);

/**
 * The held ground (`terrainChunks`' `held`) along a line: a row of boxes over it, each held for itself, so only the stretch near
 * the eye is drawn finely.
 * @param {number[][]} line - The line's points as `[x, z]`, in metres.
 * @param {object} options
 * @param {number} options.reach - Metres to each side of the line that are held.
 * @param {number} [options.stretch=250] - Metres of the line, about, to a box.
 * @param {Array<{ range: number, level: number }>} [options.holds] - The levels it is held at and how far off.
 * @returns {Array<{ box: number[], range: number, level: number }>}
 */
export function heldAlong(line, { reach, stretch = 250, holds = RIVER_HOLDS }) {
  const boxes = [];
  let box = null,
    along = 0;
  line.forEach(([x, z], i) => {
    if (box) {
      along += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
      box[0] = Math.min(box[0], x - reach);
      box[1] = Math.min(box[1], z - reach);
      box[2] = Math.max(box[2], x + reach);
      box[3] = Math.max(box[3], z + reach);
    }
    if (box && along < stretch) return;
    // the next box begins where this one ends, so no piece of the line lies between two
    box = [x - reach, z - reach, x + reach, z + reach];
    along = 0;
    if (i < line.length - 1 || !boxes.length) boxes.push(box);
  });
  return boxes.flatMap(place => holds.map(({ range, level }) => ({ box: place, range, level })));
}
