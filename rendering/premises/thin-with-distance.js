/**
 * Draws less of a thing made of many alike pieces the farther one stands from it: a wall of plants with half its leaves from across a hall. Its pieces must lie in the
 * geometry so that every first part of them is spread over the whole, as `plantWall` lays its leaves.
 *
 * ```js
 * import { BoxGeometry, Mesh } from 'three';
 * import { shareAt, thinWithDistance } from 'roamwright/rendering/premises/thin-with-distance.js';
 *
 * const leaves = new BoxGeometry(4, 3, 0.2, 40, 30); // in its place what `plantWall` lays
 * thinWithDistance(new Mesh(leaves)); // all of it up to 6 m, a third of it from 30 m
 * ```
 *
 * @level part
 * @need a hedge, a green wall or a heap of leaves that costs less from afar
 * @module
 */
import { Box3, Vector3 } from 'three';

const NEAR = 6, // metres up to which all of it is drawn
  FAR = 30, // and from which on the least
  LEAST = 0.34, // the share drawn from there on
  PIECE = 15; // corners of one leaf of `plantWall`: none is cut in half

/**
 * @param {number} metres How far off one stands.
 * @returns {number} What share of it is drawn, 1 down to 0.34.
 */
export const shareAt = metres => 1 - (1 - LEAST) * Math.min(1, Math.max(0, (metres - NEAR) / (FAR - NEAR))) ** 0.6;

/**
 * @param {import('three').Mesh} mesh Its geometry without an index, in the world's frame or laid there by the mesh.
 * @param {object} [options]
 * @param {boolean} [options.whole=false] Leave the mesh and its shadow at full detail.
 * @returns {import('three').Mesh} The same. A mirror or a second eye draws it by its own distance; its shadow is that of the least share.
 */
export function thinWithDistance(mesh, { whole = false } = {}) {
  if (whole) return mesh;
  const { geometry } = mesh,
    { count } = geometry.getAttribute('position'),
    eye = new Vector3(),
    bounds = new Box3();
  geometry.computeBoundingBox();
  const drawn = share => geometry.setDrawRange(0, share >= 1 ? count : Math.floor((count * share) / PIECE) * PIECE);
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    bounds.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    drawn(shareAt(bounds.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld))));
  };
  mesh.onBeforeShadow = () => drawn(LEAST);
  return mesh;
}
