/**
 * The outline of open water whose shore wanders: a lake or a sea that goes on out of sight on one side of a line, finely drawn where somebody walks and
 * coarsely far along. Worker-safe.
 *
 * ```js
 * import { openShore } from 'roamwright/geometry/land/open-shore.js';
 *
 * // the water lies north (-z) of a shore with bays of some thirty metres
 * const outline = openShore(x => 30 * Math.sin(x / 90), { out: 4000 });
 * console.log(outline.length, outline.at(-1)); // a sheet of water laid within it, by `createSimpleWater` for one
 * ```
 *
 * @level part
 * @need the outline of a lake or a sea that goes on to the horizon from a wandering shore
 * @module
 */

/** How finely the shore is drawn: out to so many metres either side of the middle, a point every so many metres; then to the sheet's end every 500. */
export const SHORE_STEPS = Object.freeze([
  [1000, 6],
  [4000, 50],
]);

/**
 * Draws it.
 *
 * @param {(x: number) => number} shoreAt The waterline's z at a place along it, metres.
 * @param {object} [options] Metres.
 * @param {number} [options.inland=12] How far the sheet runs on under the land, so that where the ground meets the water is the shore that is seen.
 * @param {number} [options.out=20000] How far the water reaches: so far out from the middle, and half as far to either side.
 * @param {readonly (readonly [number, number])[]} [options.steps=SHORE_STEPS] `[to, every]`, from the middle outwards.
 * @returns {[number, number][]} Its corners as `[x, z]`, along the shore from -x to +x and back far out at -z.
 */
export function openShore(shoreAt, { inland = 12, out = 20000, steps = SHORE_STEPS } = {}) {
  const half = out / 2,
    xs = [];
  for (const [to, every] of [...steps.filter(([to]) => to < half), [half, 500]])
    for (let x = xs.at(-1) ?? 0; x < to; ) xs.push((x = Math.min(to, x + every)));
  const along = [...xs.map(x => -x).toReversed(), 0, ...xs];
  return [...along.map(x => [x, shoreAt(x) + inland]), [half, -out], [-half, -out]];
}
