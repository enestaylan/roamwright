/**
 * The batch a land's ground is drawn from (`terrain-chunks.js`): one mesh for all the chunks of a material, that casts and takes shadows.
 *
 * ```js
 * import { groundBatches } from 'roamwright/rendering/batches/ground-batch.js';
 * import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
 *
 * const PieceBatch = createPieceBatch({ renderer, camera });
 * const createBatch = groundBatches(PieceBatch, { renderOrder: 3 }); // for terrainChunks: drawn after the houses that cover it
 * ```
 *
 * @level part
 * @need the ground's chunks drawn as one mesh, late in the frame where houses and trees cover much of it
 * @module
 */

/**
 * Says how a land's batches are made.
 * @param {new (material: *) => import('three').Mesh} PieceBatch - The world's batch class (`createPieceBatch`).
 * @param {object} [options]
 * @param {string} [options.name='ground'] - What the batch is called in a list of the scene.
 * @param {number} [options.renderOrder=0] - Its place in the frame's order: a late one shades no ground that a house or a tree then covers.
 * @param {boolean} [options.pointShadow=true] - Whether it is drawn in the shadows of lamps and fires; ground lies under what casts them.
 * @returns {(material: *) => import('three').Mesh} Makes a material's batch, as `terrainChunks` takes it.
 */
export const groundBatches =
  (PieceBatch, { name = 'ground', renderOrder = 0, pointShadow = true } = {}) =>
  material =>
    Object.assign(new PieceBatch(material), {
      ...{ name, renderOrder, castShadow: true, receiveShadow: true },
      ...(!pointShadow && { pointShadow }),
    });
