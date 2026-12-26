/**
 * One limbed beast made from the numbers of another (limbed-body.js): its trunk and flesh broader or deeper, a limb heavier, moved, or built a second time elsewhere.
 *
 * ```js
 * import { SIX_HANDED } from 'roamwright/geometry/animals/limbed-builds.js';
 * import { reshapeFlesh, reshapeLimb, reshapeTrunk } from 'roamwright/geometry/animals/limbed-reshape.js';
 *
 * const heavier = {
 *   ...SIX_HANDED,
 *   trunk: reshapeTrunk(SIX_HANDED.trunk, { wide: 1.2, deep: 1.1 }),
 *   limbs: SIX_HANDED.limbs.map(limb => reshapeLimb(limb, { girth: 1.3, out: 0.05 })),
 * };
 * ```
 *
 * Its head is made from another's by `reshapeHead` (saurian-head.js).
 *
 * @level part
 * @need a monster like one there is, but heavier, leaner or with more arms
 * @module
 */

/**
 * A trunk broader and deeper.
 *
 * @param {Array[]} rows A build's `trunk`: `[up, along, above, below, half-width, …]` …
 * @param {object} [by]
 * @param {number} [by.wide=1] Times as broad.
 * @param {number} [by.deep=1] Times as deep, over the bones and under them.
 * @returns {Array[]}
 */
export const reshapeTrunk = (rows, { wide = 1, deep = 1 } = {}) =>
  rows.map(([up, along, above, below, half, ...rest]) => [up, along, above * deep, below * deep, half * wide, ...rest]);

/**
 * The muscles laid on it, farther apart and as much thicker.
 *
 * @param {Array<{ points: number[][] }>} flesh A build's `flesh`.
 * @param {number} wide Times.
 * @returns {object[]}
 */
export const reshapeFlesh = (flesh, wide) =>
  flesh.map(muscle => ({ ...muscle, points: muscle.points.map(([x, y, z, r]) => [x * wide, y, z, r * wide]) }));

/**
 * A limb heavier or lighter, and moved.
 *
 * @param {{ flesh: number[], at: number[][] }} limb One of a build's `limbs`, on the right.
 * @param {object} [by] Any other word is the limb's own, in the place of what it was: `name`, `on`, `blade`, `digits`.
 * @param {number} [by.girth=1] Times as thick.
 * @param {number} [by.out=0] How much farther to its side each joint is, metres,
 * @param {number} [by.up=0] how much higher,
 * @param {number | number[]} [by.ahead=0] and farther forward: one number for all, or one for each joint from the root.
 * @returns {object}
 */
export const reshapeLimb = (limb, { girth = 1, out = 0, up = 0, ahead = 0, ...own } = {}) => ({
  ...limb,
  ...own,
  flesh: limb.flesh.map(r => r * girth),
  at: limb.at.map(([x, y, z], i) => [x + out, y + up, z + (Array.isArray(ahead) ? (ahead[i] ?? ahead.at(-1)) : ahead)]),
});
