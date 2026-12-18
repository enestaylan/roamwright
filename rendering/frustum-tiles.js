/**
 * A large static mesh drawn in tiles that the frustum test culls one by one (`geometry/triangle-tiles.js` splits it). Every tile
 * is its own geometry with its own bounds, but all of them read the source's attribute buffers and one reordered index, each
 * through its own draw range: the card holds the vertices and the triangles once, as before the split.
 *
 * The tiles share their buffers, so they are made, drawn and let go of together: disposing one disposes the buffers of all.
 * @module
 */

import * as THREE from 'three';
import { TILE_TRIANGLES, tileTriangles } from '../geometry/triangle-tiles.js';

export { TILE_TRIANGLES };

/**
 * An indexed geometry's triangles as tile geometries sharing its attributes (the same `BufferAttribute`s, uploaded once) and
 * one new index, each with its draw range and its own bounding box and sphere. Call it before the geometry's arrays are let go
 * (`cardOnly` releases them on upload). A geometry with no index, or with no more triangles than a tile holds, comes back alone.
 * @param {THREE.BufferGeometry} geometry - Indexed, static.
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @returns {THREE.BufferGeometry[]}
 */
export function tileGeometry(geometry, { maxTriangles = TILE_TRIANGLES } = {}) {
  const source = geometry.index,
    position = geometry.attributes.position;
  if (!source || source.count / 3 <= maxTriangles) return [geometry];
  const range = geometry.drawRange,
    { index, tiles } = tileTriangles(source.array, position.array, {
      maxTriangles,
      start: range.start,
      count: Math.min(range.count, source.count - range.start),
    }),
    shared = new THREE.BufferAttribute(index, 1);
  shared.onUploadCallback = source.onUploadCallback; // a source made card-only lets go of the new index on upload, as of its own
  return tiles.map(tile => {
    const part = new THREE.BufferGeometry();
    for (const name in geometry.attributes) part.setAttribute(name, geometry.attributes[name]);
    part.setIndex(shared);
    part.setDrawRange(tile.start, tile.count);
    part.boundingBox = new THREE.Box3(new THREE.Vector3(...tile.min), new THREE.Vector3(...tile.max));
    part.boundingSphere = part.boundingBox.getBoundingSphere(new THREE.Sphere());
    return part;
  });
}

/**
 * A mesh in tiles: a group of meshes, one to each of {@link tileGeometry}'s tiles, all in `material` and never moving
 * (`matrixAutoUpdate` off). Set the group's place before adding it, or move the tiles together through it.
 * @param {THREE.BufferGeometry} geometry - Indexed, static.
 * @param {THREE.Material | THREE.Material[]} material
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @param {(mesh: THREE.Mesh) => void} [options.each] - Called with each tile's mesh as it is made (layers, render order, shadows).
 * @returns {THREE.Group}
 */
export function tiledMesh(geometry, material, { maxTriangles = TILE_TRIANGLES, each = null } = {}) {
  const group = new THREE.Group();
  for (const part of tileGeometry(geometry, { maxTriangles })) {
    const mesh = new THREE.Mesh(part, material);
    mesh.matrixAutoUpdate = false;
    each?.(mesh);
    group.add(mesh);
  }
  return group;
}
