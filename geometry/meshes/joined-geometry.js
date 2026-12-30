/**
 * Several geometries as one, so that what is always seen together is one draw: the parts of a wall that stand until it falls, the pieces of a cart.
 *
 * ```js
 * import { BoxGeometry } from 'three';
 * import { joinGeometries } from 'roamwright/geometry/meshes/joined-geometry.js';
 *
 * const post = new BoxGeometry(0.2, 2, 0.2),
 *   gate = joinGeometries([post, post.clone().translate(1.6, 0, 0)]);
 * ```
 *
 * @level part
 * @need several geometries of one material as one mesh
 * @module
 */
import { numbersOf } from './dropped-arrays.js';
import * as THREE from 'three';
import { attributeOver, attributeStore } from './geometry-view.js';

/**
 * Joins geometries that hold the same attributes in the same way. Typed arrays retain their exact representation; only the index width grows
 * when the combined vertex count needs it. Geometries of one builder, or of one material's kind, are such.
 *
 * @param {THREE.BufferGeometry[]} geometries The geometries, each where it is to stand.
 * @returns {THREE.BufferGeometry} A new geometry sharing no source arrays.
 */
export function joinGeometries(geometries) {
  const first = geometries[0],
    merged = new THREE.BufferGeometry(),
    vertices = geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
  for (const [name, firstAttribute] of Object.entries(first.attributes)) {
    const stored = geometry => numbersOf(attributeStore(geometry.getAttribute(name)).store),
      length = geometries.reduce((sum, geometry) => sum + stored(geometry).length, 0),
      array = new (stored(first).constructor)(length);
    let offset = 0;
    for (const geometry of geometries) {
      const source = stored(geometry);
      array.set(source, offset);
      offset += source.length;
    }
    merged.setAttribute(
      name,
      attributeOver(array, attributeStore(firstAttribute).width, firstAttribute.itemSize, firstAttribute.normalized),
    );
  }
  if (first.index) {
    const length = geometries.reduce((sum, geometry) => sum + geometry.index.count, 0),
      IndexArray = vertices > 65535 ? Uint32Array : numbersOf(first.index).constructor,
      index = new IndexArray(length);
    let offset = 0,
      vertexOffset = 0;
    for (const geometry of geometries) {
      for (let at = 0; at < geometry.index.count; at++) index[offset++] = geometry.index.array[at] + vertexOffset;
      vertexOffset += geometry.getAttribute('position').count;
    }
    merged.setIndex(new THREE.BufferAttribute(index, 1));
  }
  return merged;
}
