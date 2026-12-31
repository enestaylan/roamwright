/**
 * The corners of a surface's faces, each once: where faces of one stuff lie side by side they meet in the same corners, and the card then holds, and moves, less than half of them. What is drawn is the
 * same to the last bit, for only corners that are alike in everything are taken as one.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { sharedCorners } from 'roamwright/geometry/builder/shared-corners.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 *
 * const faces = new CityFaces(); // … with what is built into it
 * scene.add(cityMesh(sharedCorners(faces.parts()), material));
 * ```
 *
 * @level matter
 * @need a wide surface of many small faces that weighs less on the card
 * @module
 */
import { indexQuadParts } from '../meshes/quad-parts.js';

/**
 * For a worker: it takes a moment for each thousand faces.
 *
 * @param {ReturnType<import('./city-surface.js').CityFaces['parts']>} parts The faces, four corners to each.
 * @returns {object} The same with every corner once and an `index`, as `cityMesh` takes it. The face count `faces`, the `panes` flag
 *   and the enclosing `box` and `sphere` stay as they were.
 */
export function sharedCorners(parts) {
  const { faces, panes, box, sphere, ...attributes } = parts;
  return { ...indexQuadParts(attributes), faces, panes, box, sphere };
}
