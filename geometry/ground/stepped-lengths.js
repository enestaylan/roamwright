/**
 * What stands over uneven ground in pieces: a straight run cut into lengths that each step with the ground under it, a wall, a fence, a row of palings;
 * and how far the ground rises and falls under something with a level foot, to bed it by or to leave it out.
 *
 * ```js
 * import { groundSpan, steppedLengths } from 'roamwright/geometry/ground/stepped-lengths.js';
 *
 * const groundAt = (x, z) => 0.1 * x + 0.02 * z;
 * const rows = steppedLengths([0, 0], [30, 8], 4).map(({ x, z, turn, long }) => ({ kind: 'fieldWall', x, z, turn, parts: { wall: { long } } }));
 * const [low, high] = groundSpan(groundAt, { x: 12, z: 3, wide: 2, deep: 1.2, turn: 0.4 });
 * const isLevel = high - low < 0.3;
 * ```
 *
 * @level part
 * @need a wall or a fence that steps with the ground, or how uneven the ground is under something
 * @module
 */

/**
 * Cuts a straight run into equal lengths.
 * @param {number[]} from Where it begins, `[x, z]`, metres.
 * @param {number[]} to Where it ends, likewise.
 * @param {number} most How long a length may be.
 * @returns {{ x: number, z: number, turn: number, long: number }[]} The middle of each, and its turn: its own x runs along the way.
 */
export function steppedLengths(from, to, most) {
  const [x0, z0] = from,
    [x1, z1] = to,
    whole = Math.hypot(x1 - x0, z1 - z0),
    count = Math.max(1, Math.ceil(whole / most)),
    turn = Math.atan2(z0 - z1, x1 - x0);
  return Array.from({ length: count }, (_, i) => {
    const share = (i + 0.5) / count;
    return { x: x0 + (x1 - x0) * share, z: z0 + (z1 - z0) * share, turn, long: whole / count };
  });
}

/**
 * The lowest and the highest ground under a rectangle, by its corners, the middles of its sides and its middle.
 * @param {(x: number, z: number) => number} groundAt Metres.
 * @param {{ x: number, z: number, wide: number, deep: number, turn?: number }} foot
 * @returns {number[]} `[low, high]`
 */
export function groundSpan(groundAt, { x, z, wide, deep, turn = 0 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    heights = [-0.5, 0, 0.5].flatMap(a =>
      [-0.5, 0, 0.5].map(b => groundAt(x + a * wide * cos + b * deep * sin, z - a * wide * sin + b * deep * cos)),
    );
  return [Math.min(...heights), Math.max(...heights)];
}
