/**
 * Lets the page forget a shape once the graphics card has it.
 *
 * ```js
 * cardOnly(geometry); // for a shape that nobody reads or changes again
 * ```
 *
 * @level matter
 * @need the page to use less memory once a shape is on the graphics card
 * @module
 */

import { releaseArray, releaseIndexArray, releasePositionArray } from '../meshes/geometry-view.js';

/**
 * The same for several geometries that are drawn together: each array that one of them alone has gives its memory back at once, also where somebody still
 * holds what it was made from.
 * @param {THREE.BufferGeometry[]} geometries
 * @returns {THREE.BufferGeometry[]} The same.
 */
export function allCardOnly(geometries) {
  const holders = new Map(),
    attributesOf = ({ index, attributes }) => [index, ...Object.values(attributes)].filter(attribute => attribute?.array);
  for (const attribute of new Set(geometries.flatMap(attributesOf)))
    holders.set(attribute.array.buffer, (holders.get(attribute.array.buffer) ?? 0) + 1);
  for (const geometry of geometries) {
    for (const attribute of attributesOf(geometry)) attribute.isOwn = holders.get(attribute.array.buffer) === 1;
    cardOnly(geometry);
  }
  return geometries;
}
/**
 * Marks a static geometry's index and every attribute to let go of its CPU copy once uploaded, after its bounding sphere
 * is known (three.js reads the positions for it). For geometry that nothing reads back on the CPU.
 * @param {THREE.BufferGeometry} geometry
 * @param {object} [o]
 * @param {boolean} [o.isOwn=false] Whether nobody else holds any of its arrays: their memory is then given back at once, and whoever did hold one would find it empty.
 * @returns {THREE.BufferGeometry} the same geometry
 */
export function cardOnly(geometry, { isOwn = false } = {}) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingBox && geometry.attributes?.position?.array) geometry.computeBoundingBox();
  if (isOwn) for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) if (attribute) attribute.isOwn = true;
  if (geometry.index) geometry.index.onUpload(releaseIndexArray);
  for (const [name, attribute] of Object.entries(geometry.attributes))
    attribute.onUpload(name === 'position' ? releasePositionArray : releaseArray);
  return geometry;
}
