/**
 * Where a builder puts what is added to it: a stack of frames one inside another, the frame of a part, and the four faces of a box.
 *
 * ```js
 * const frame = createBuilderFrame();
 * frame.push(new THREE.Matrix4().makeTranslation(4, 0, 2)); // from here on all is told from there
 * frame.pop();
 * ```
 *
 * @level matter
 * @need a part put in place with everything on it, turned as one
 * @module
 */

import { Matrix4 } from 'three';
import { TRS } from './primitives.js';

/**
 * Builders can share the stable matrix reference. Stack entries are reused on subsequent pushes.
 *
 * @returns {{ matrix: Matrix4, push: Function, pop: Function }} The frame in force, and what enters one and leaves it.
 */
export function createBuilderFrame() {
  const matrix = new Matrix4(),
    stack = [];
  let depth = 0;
  function push(local) {
    (stack[depth] ??= new Matrix4()).copy(matrix);
    depth++;
    matrix.multiply(local);
  }
  function pop() {
    if (!depth) throw new RangeError('Builder frame stack is empty');
    matrix.copy(stack[--depth]);
  }
  return { matrix, push, pop };
}

/**
 * Lays a part's frame over the one a builder has (`M`). A builder with an origin of its own (`ox`, `oy`, `oz`) takes it into the frame for that while: whole
 * shapes have it added and single corners (`raw`) do not, so that a part of both would come apart.
 *
 * @param {import('./builder.js').GB} builder The builder.
 * @param {Matrix4 | null} [at] The part's frame; none where it is the builder's own.
 * @returns {() => void} Takes it off again.
 */
export function layFrame(builder, at) {
  const { M: before, ox, oy, oz } = builder;
  if (at) builder.M = before ? before.clone().multiply(at) : at.clone();
  if (!ox && !oy && !oz) return () => void (builder.M = before);
  builder.M = new Matrix4().makeTranslation(ox, oy, oz).multiply(builder.M ?? new Matrix4());
  builder.ox = builder.oy = builder.oz = 0;
  return () => void Object.assign(builder, { M: before, ox, oy, oz });
}

const FACE_NORMAL = [
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
].map(Object.freeze);
const FACE_RY = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
/**
 * Number faces +Z, -Z, +X, -X. Dimensions and offsets are in world units. put(builder, shape, color, along, height, outward, sx, sy,
 * sz, roll, pitch) adds geometry. put.frame(along, height, outward) is the frame of what stands there, its front to the street;
 * put.point(along, height, outward) and the read-only put.normal describe the same face.
 *
 * @param {number} halfWidth Half the box along x.
 * @param {number} halfDepth Half of it along z.
 * @param {number} [offsetX=0] Where its middle is.
 * @param {number} [offsetZ=0] As `offsetX`.
 */
export function boxFacePlacer(face, halfWidth, halfDepth, offsetX = 0, offsetZ = 0) {
  const faceYaw = FACE_RY[face],
    normal = FACE_NORMAL[face],
    nx = normal[0],
    nz = normal[2],
    wallX = offsetX + nx * halfWidth,
    wallZ = offsetZ + nz * halfDepth;
  const xAt = (u, out) => wallX + nz * u + nx * out;
  const zAt = (u, out) => wallZ - nx * u + nz * out;
  const put = (builder, geometry, color, u, y, out, sx, sy, sz, roll = 0, pitch = 0) =>
    builder.add(geometry, color, TRS(xAt(u, out), y, zAt(u, out), sx, sy, sz, faceYaw, pitch, roll));
  put.frame = (u, y, out) => new Matrix4().copy(TRS(xAt(u, out), y, zAt(u, out), 1, 1, 1, faceYaw));
  put.point = (u, y, out) => [xAt(u, out), y, zAt(u, out)];
  put.normal = normal;
  put.face = face;
  put.halfWidth = halfWidth;
  put.halfDepth = halfDepth;
  return put;
}
