/**
 * How a thing with a broad foot lies on uneven ground: a waggon, a siege engine or a beached boat rests on the slope under all of it, not on the
 * height at its middle. Plain arithmetic, for a page, a worker or Node.
 *
 * ```js
 * import { lieOnGround } from 'roamwright/geometry/land/ground-lie.js';
 *
 * const hillside = (x, z) => 0.2 * x;
 * const { y, tip, roll } = lieOnGround(hillside, 10, 0, 0, { wide: 2.4, deep: 4.6 });
 * // y 2, tip 0, roll 0.197: level along its length, tipped with the hill across it
 * ```
 *
 * @level part
 * @need a thing with a broad foot on a slope
 * @module
 */
import { TRS } from '../builder/primitives.js';

const TRIED = 5; // places tried along each side of the foot

/**
 * The plane that lies best on the ground under a rectangle, as the turns that lay a thing on it.
 *
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @param {number} x The middle of the foot, metres.
 * @param {number} z As `x`.
 * @param {number} turn The thing's turn about the upright, radians.
 * @param {object} foot What it stands on.
 * @param {number} foot.wide Metres across the thing, along its own x.
 * @param {number} foot.deep Metres along it, its own z.
 * @returns {{ y: number, tip: number, roll: number }} The ground's height under its middle, metres; its tip about its own x and its roll about its
 *   own z, radians, in the order `TRS` takes them.
 */
export function lieOnGround(groundAt, x, z, turn, { wide, deep }) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  let y = 0,
    across = 0,
    along = 0,
    squares = 0;
  for (let i = 0; i < TRIED; i++)
    for (let j = 0; j < TRIED; j++) {
      const a = i / (TRIED - 1) - 0.5,
        b = j / (TRIED - 1) - 0.5,
        u = a * wide,
        v = b * deep,
        height = groundAt(x + u * cos + v * sin, z + v * cos - u * sin);
      y += height;
      across += height * a;
      along += height * b;
      squares += a * a;
    }
  // the slopes of the least-squares plane: the places are even about the middle, so each comes out on its own
  const slopeAcross = across / squares / wide,
    slopeAlong = along / squares / deep;
  return { y: y / TRIED ** 2, tip: -Math.atan(slopeAlong), roll: Math.atan(slopeAcross * Math.cos(Math.atan(slopeAlong))) };
}

/**
 * A kit's prop that is built tipped: it takes the turns `lieOnGround` gives, near and far alike.
 *
 * @param {(kit: object, ...told: any[]) => any} prop Builds it into a house kit at the kit's frame (geometry/towns/house-kit-frame.js).
 * @param {{ tip: number, roll: number }} lie Radians.
 * @returns {(kit: object, ...told: any[]) => any} The same prop, lying so.
 */
export function lyingProp(prop, { tip, roll }) {
  return (kit, ...told) => {
    const frame = kit.stone.M, // one matrix for every builder of the kit
      upright = frame.clone();
    frame.multiply(TRS(0, 0, 0, 1, 1, 1, 0, tip, roll));
    const made = prop(kit, ...told);
    frame.copy(upright);
    return made;
  };
}
