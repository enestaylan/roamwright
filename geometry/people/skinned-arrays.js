/**
 * Work on a skinned body's arrays (geometry/builder/builder.js, `parts`) once it is built: how much of a point follows some bones, and one body's points
 * put after another's. Plain arithmetic, for the workers.
 *
 * ```js
 * import { HEAD } from 'roamwright/geometry/bodies/figure-bones.js';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { appended, shareOn } from 'roamwright/geometry/people/skinned-arrays.js';
 *
 * const { buildBody } = createFigureBuilder(),
 *   [rider, child] = [buildBody({ garb: 'tunic' }, 7, 2).parts, buildBody({ garb: 'tunic', child: true }, 8, 2).parts];
 * const both = appended(rider, child); // one mesh, whose last points are the child's
 * const onHead = shareOn(both, 0, new Set([HEAD])); // 0 to 1: how much of its first point goes with the head
 * ```
 *
 * @level matter
 * @need one skinned body from two, or what of it goes with a bone
 * @module
 */
const SLOTS = 4; // bones a point may have

/**
 * How much of a point follows the bones of a set, 0 to 1.
 * @param {{ skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number> }} arrays Weights in bytes.
 * @param {number} i The point.
 * @param {Set<number>} bones
 * @returns {number}
 */
export function shareOn({ skinIndex, skinWeight }, i, bones) {
  let share = 0;
  for (let k = i * SLOTS; k < i * SLOTS + SLOTS; k++) if (skinWeight[k] && bones.has(skinIndex[k])) share += skinWeight[k];
  return share / 255;
}

/**
 * The corners of a body's triangles, three to one.
 * @param {{ position: ArrayLike<number>, index?: ArrayLike<number> }} arrays Without an `index`, each point is one corner.
 * @returns {ArrayLike<number>}
 */
export const cornersOf = ({ position, index }) => index ?? Uint32Array.from({ length: position.length / 3 }, (_, i) => i);

/**
 * One body's arrays with another's after them. What only one of them has is nought for the other's points.
 * @param {Object<string, ArrayLike<number>>} body
 * @param {Object<string, ArrayLike<number>>} more
 * @returns {Object<string, ArrayLike<number>>} New arrays of the body's own kinds, with an `index`.
 */
export function appended(body, more) {
  const count = body.position.length / 3,
    added = more.position.length / 3,
    out = {};
  for (const name of new Set([...Object.keys(body), ...Object.keys(more)])) {
    if (name === 'index') continue;
    const own = body[name]?.length > 0, // (a bare body near by has no points but its flesh's)
      has = own ? body[name] : more[name],
      size = has.length / (own ? count : added),
      whole = (out[name] = new has.constructor((count + added) * size));
    if (own) whole.set(body[name]);
    if (more[name]) whole.set(more[name], count * size);
  }
  const first = cornersOf(body),
    second = cornersOf(more),
    index = (out.index = new (count + added > 65535 ? Uint32Array : Uint16Array)(first.length + second.length));
  index.set(first);
  for (let i = 0; i < second.length; i++) index[first.length + i] = second[i] + count;
  return out;
}
