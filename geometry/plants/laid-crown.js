/**
 * Where the crown of a standing tree lies once the tree has fallen: the same boughs, laid along the slope from its foot, crushed flat under their own
 * weight and rolled any way. So a wood blown down is made of the wood that stands (`plant-trees.js`), with a trunk and a torn-up plate of its own.
 *
 * ```js
 * import { laidCrown } from 'roamwright/geometry/plants/laid-crown.js';
 *
 * const at = laidCrown({ x: 4, z: 0, away: Math.PI, high: 11, thick: 0.9, tall: 10.4, groundAt, random: Math.random });
 * const firs = [at]; // among the matrices of the standing ones
 * ```
 *
 * @level matter
 * @need trees blown down, with the boughs of those that stand
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Lays one.
 *
 * @param {object} tree Metres, radians.
 * @param {number} tree.x Where it stood.
 * @param {number} tree.z
 * @param {number} tree.away The way it fell, about the upright: 0 towards +x, a quarter turn towards −z.
 * @param {number} tree.high How long it is.
 * @param {number} tree.thick How thick its trunk is at the foot.
 * @param {number} tree.tall How high the model of the standing tree is.
 * @param {number} [tree.broad=0.6] How broad its boughs lie, beside the model's.
 * @param {number} [tree.crushed=0.6] And how high, beside that.
 * @param {(x: number, z: number) => number} tree.groundAt The height of the ground.
 * @param {() => number} tree.random How it rolled.
 * @returns {Matrix4} Where the model goes.
 */
export function laidCrown({ x, z, away, high, thick, tall, broad = 0.6, crushed = 0.6, groundAt, random }) {
  const [u, v] = [x + high * Math.cos(away), z - high * Math.sin(away)],
    foot = new Vector3(x, groundAt(x, z) + thick / 2, z),
    along = new Vector3(u, groundAt(u, v) + thick * 0.3, v).sub(foot),
    long = along.length(),
    aside = new Vector3(Math.sin(away), 0, Math.cos(away)),
    over = new Vector3().crossVectors(aside, along.divideScalar(long));
  return new Matrix4()
    .makeBasis(aside, along, over)
    .setPosition(foot)
    .scale(new Vector3(broad, long / tall, broad * crushed))
    .multiply(new Matrix4().makeRotationY(random() * TAU));
}
