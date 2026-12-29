/**
 * Open water filling a closed shoreline.
 *
 * ```js
 * const lake = new THREE.Mesh(waterShape([[0, 0], [30, 4], [24, 28], [-6, 20]]), material);
 * ```
 *
 * @level place
 * @need a sheet of water that fills a shore I drew
 * @module
 */

import * as THREE from 'three';

/**
 * Horizontal open water filling a closed shoreline, for a lake or sea whose shore wanders: a rectangle's edge reads as a
 * ruled line wherever the ground beside it dips under the water's level. Run the outline a little inland of the ground's
 * own waterline and the visible shore is where the ground meets the water. Like waterPlane (water-material.js) it has no normal
 * attribute, so it shares the one water program.
 * @param {[number, number][]} outline - The shore as ordered [x, z] points in the mesh's own frame, either winding; the last
 *   point joins the first.
 * @returns {THREE.BufferGeometry} One flat sheet at y = 0, every face looking up.
 * @example
 * ```js
 * import { waterShape } from 'roamwright/rendering/water/water-shape.js';
 *
 * // a bay: open water to the north, a shore that bends south into a cove
 * const bay = waterShape([[-500, 0], [-100, 0], [0, 60], [100, 0], [500, 0], [500, -2000], [-500, -2000]]);
 * ```
 */
export function waterShape(outline) {
  const triangles = THREE.ShapeUtils.triangulateShape(
      outline.map(([x, z]) => new THREE.Vector2(x, z)),
      [],
    ),
    position = new Float32Array(outline.length * 3),
    index = [];
  outline.forEach(([x, z], i) => position.set([x, 0, z], i * 3));
  for (const [a, b, c] of triangles) {
    const [ax, az] = outline[a],
      [bx, bz] = outline[b],
      [cx, cz] = outline[c];
    // the face looks up when the y of (b - a) x (c - a) is positive; the triangulation's own winding follows the outline's
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) >= 0) index.push(a, b, c);
    else index.push(a, c, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
