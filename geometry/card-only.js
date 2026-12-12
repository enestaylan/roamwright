import { releaseArray } from './builder.js';

/**
 * Marks a static geometry's index and every attribute to let go of its CPU copy once uploaded, after its bounding sphere
 * is known (three.js reads the positions for it). For geometry that nothing reads back on the CPU.
 * @param {THREE.BufferGeometry} geometry
 * @returns {THREE.BufferGeometry} the same geometry
 */
export function cardOnly(geometry) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingBox && geometry.attributes?.position?.array) geometry.computeBoundingBox();
  if (geometry.index) geometry.index.onUpload(releaseArray);
  for (const attribute of Object.values(geometry.attributes)) attribute.onUpload(releaseArray);
  return geometry;
}
