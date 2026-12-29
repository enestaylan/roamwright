/**
 * Smooth vertex normals for a mesh re-laid every frame (a wave's front, a cloth): the same sums as Three.js's
 * `computeVertexNormals` (each triangle's unnormalised face normal added to its three corners, then each normalised), written
 * straight into the geometry's typed arrays, with no vector objects and no per-vertex calls, several times faster.
 *
 * ```js
 * const cloth = new THREE.PlaneGeometry(2, 2, 12, 12);
 * cloth.attributes.position.setZ(40, 0.3);
 * writeSmoothNormals(cloth); // after each change
 * ```
 *
 * @level matter
 * @need right light on a cloth or a wave whose points move each frame
 * @module
 */

import * as THREE from 'three';

/**
 * Writes smooth vertex normals into `geometry` (adding a `normal` attribute on first use), as Three.js's
 * `computeVertexNormals` would, and marks them to be sent. Indexed or not; positions as plain floats, three to a vertex.
 * @param {THREE.BufferGeometry} geometry
 * @returns {THREE.BufferGeometry} `geometry`.
 */
export function writeSmoothNormals(geometry) {
  const position = geometry.attributes.position,
    places = position.array,
    index = geometry.index ? geometry.index.array : null,
    corners = index ? index.length : position.count;
  let normal = geometry.attributes.normal;
  if (!normal || normal.count !== position.count) {
    normal = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute('normal', normal);
  }
  const n = normal.array;
  n.fill(0);
  for (let t = 0; t + 2 < corners; t += 3) {
    const a = (index ? index[t] : t) * 3,
      second = (index ? index[t + 1] : t + 1) * 3,
      third = (index ? index[t + 2] : t + 2) * 3,
      cbx = places[third] - places[second],
      cby = places[third + 1] - places[second + 1],
      cbz = places[third + 2] - places[second + 2],
      abx = places[a] - places[second],
      aby = places[a + 1] - places[second + 1],
      abz = places[a + 2] - places[second + 2],
      x = cby * abz - cbz * aby,
      y = cbz * abx - cbx * abz,
      z = cbx * aby - cby * abx;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[second] += x;
    n[second + 1] += y;
    n[second + 2] += z;
    n[third] += x;
    n[third + 1] += y;
    n[third + 2] += z;
  }
  for (let k = 0; k < n.length; k += 3) {
    const length = Math.sqrt(n[k] * n[k] + n[k + 1] * n[k + 1] + n[k + 2] * n[k + 2]) || 1;
    n[k] /= length;
    n[k + 1] /= length;
    n[k + 2] /= length;
  }
  normal.needsUpdate = true;
  return geometry;
}
