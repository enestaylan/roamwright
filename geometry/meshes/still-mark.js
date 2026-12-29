/**
 * The mark of a thing that stands still: a layer of its mesh, by which the cached shadows take it once and leave it out after.
 *
 * ```js
 * const house = new THREE.Mesh(geometry, material);
 * markStill(house); // the shadows keep it until something is built or taken away
 * ```
 *
 * @level matter
 * @need shadows that are drawn once for what never moves
 * @module
 */

/** The layer number of what stands still. */
export const STILL_LAYER = 2;

/**
 * Marks an object as one that stands still.
 * @param {import('three').Object3D} object - Changed.
 */
export const markStill = object => object.layers.enable(STILL_LAYER);
