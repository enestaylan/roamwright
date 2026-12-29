/**
 * Many cells of a place in one draw: their geometry side by side in one buffer, each cell still culled by itself.
 *
 * ```js
 * into.pb = []; // it notes where each part begins
 * into.box(0, 0, 0, 4, 3, 4, [0.5, 0.5, 0.5]);
 * into.box(80, 0, 0, 4, 3, 4, [0.5, 0.5, 0.5]);
 * const walls = batchCells(createPieceBatch({ renderer, camera }), material, cutBuilderCells(into, 40, 0, true));
 * scene.add(walls);
 * ```
 *
 * @level matter
 * @need a whole town's stone drawn in one call, the houses out of sight left out
 * @module
 */

import { geometryOf } from '../../geometry/meshes/geometry-view.js';

/**
 * Reserve a batch for one material's cells before a paced upload. The cells
 * must share a vertex layout and be either all indexed or all unindexed.
 *
 * @param {typeof import('./piece-batch.js').PieceBatch} PieceBatch The batch class, handed in so that this module loads without it.
 * @param {THREE.Material} material What they are all drawn with.
 * @param {Array<{ parts: object }>} cells The cells it has to have room for.
 * @returns {object} An empty batch of that size.
 */
export function reserveCellBatch(PieceBatch, material, cells) {
  let vertices = 0,
    indices = 0;
  for (const { parts } of cells) {
    vertices += parts.position.length / 3;
    indices += parts.index?.length ?? 0;
  }
  return new PieceBatch(material, vertices, indices);
}

/**
 * Upload a static cutBuilderCells result at load time, using each cell's own
 * sphere for culling in each render pass. Use reserveCellBatch for streaming.
 *
 * @param {typeof import('./piece-batch.js').PieceBatch} PieceBatch The batch class.
 * @param {THREE.Material} material What they are all drawn with.
 * @param {Array<{ parts: object, sphere: THREE.Sphere }>} cells The cells, each with the sphere it is culled by.
 * @returns {object} The batch, a mesh to add to the scene.
 */
export function batchCells(PieceBatch, material, cells) {
  const batch = reserveCellBatch(PieceBatch, material, cells);
  for (const { parts, sphere } of cells) batch.add(geometryOf(parts, sphere));
  return batch;
}
