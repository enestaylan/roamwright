/**
 * Draws wide things of one stuff, all the walls, kerbs and fences of a campus, as one: in one draw, and of them only the squares that are in view. As a mesh they would be drawn whole for
 * every picture, for the shadows and for a pool.
 *
 * ```js
 * const walls = new CityFaces(),
 *   fences = new CityFaces(); // … with all that the place has of them
 * scene.add(cityBatch([walls, fences], createCityMaterial(uniforms), { renderer, camera }));
 * ```
 *
 * @level place
 * @need the walls and fences of a whole place, built at once, without drawing them where nobody looks
 * @cost one draw, and the boxes of its squares looked through for each picture
 * @module
 */
import { facesInSquares } from '../../geometry/builder/faces-in-squares.js';
import { createPieceBatch, TIGHT } from '../batches/piece-batch.js';
import { cityGeometry } from './city-mesh.js';

/**
 * @param {import('../../geometry/builder/city-surface.js').CityFaces[]} lots What it is made of.
 * @param {THREE.Material} material One of the town's own (`createCityMaterial`).
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Camera} o.camera The one it is seen by: what is nearest to it is drawn first.
 * @param {number} [o.square=120] Metres a side of its squares.
 * @returns {THREE.Mesh} It throws a shadow and takes one. Its `free()` gives the card its memory back.
 */
export function cityBatch(lots, material, { renderer, camera, square = 120 }) {
  const squares = lots.filter(({ faces }) => faces).flatMap(lot => facesInSquares(lot.parts(), square)),
    Batch = createPieceBatch({ renderer, camera }),
    corners = squares.reduce((sum, { faces }) => sum + faces * 4, 0),
    batch = new Batch(material, corners, 0, TIGHT, true);
  for (const each of squares) batch.add(cityGeometry(each));
  batch.castShadow = batch.receiveShadow = true;
  return batch;
}
