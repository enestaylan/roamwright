/**
 * The plainest material: dull, with no texture, in the colours of the builders' corners or in one of its own.
 *
 * ```js
 * const posts = createDullMaterial(),
 *   farTrees = createDullMaterial({ roughness: 1 });
 * ```
 *
 * @level part
 * @need plain painted things, or far stand-ins, with no texture
 * @module
 */
import { MeshStandardMaterial } from 'three';

/**
 * Makes one.
 * @param {object} [o]
 * @param {number} [o.roughness=0.95] 1 gives nothing of the sun back.
 * @param {number} [o.color] sRGB, for a mesh with no colours at its corners; they are read, if it is not said.
 * @returns {MeshStandardMaterial}
 */
export const createDullMaterial = ({ roughness = 0.95, color } = {}) =>
  new MeshStandardMaterial(color === undefined ? { vertexColors: true, roughness } : { color, roughness });
