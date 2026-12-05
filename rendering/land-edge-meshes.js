/**
 * A land-edge grid (`geometry/land-edge.js`) drawn: the land past a land's edge, and the sea's sheet over it. The grid is plain
 * arrays; this module makes what a mesh is drawn from, its arrays let go once they are on the card (`cardOnly`), for a mesh that
 * never moves.
 * @module
 */

import * as THREE from 'three';
import { landEdgeArrays } from '../geometry/land-edge.js';
import { cardOnly } from '../geometry/card-only.js';
import { sheetDepths } from './water-material.js';

/** Metres of ground to one unit of the texture coordinates of the land past the edge, as `landEdgeRings` has them by default. */
export const LAND_EDGE_GRAIN = 9;

/**
 * A geometry over a grid's points: `position`, each point at its height `y(k)`, and two triangles to every cell `keep` says is
 * drawn, facing up.
 * @param {{ axis: number[], n: number, x0: number, z0: number }} grid - `landEdgeGrid`'s.
 * @param {(k: number) => number} y - The height of point `k`.
 * @param {(i: number, j: number) => boolean} keep - Whether cell (i, j) is drawn.
 * @returns {THREE.BufferGeometry}
 */
export function landEdgeGeometry(grid, y, keep) {
  const { position, index } = landEdgeArrays(grid, y, keep),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The land past a land's edge: a mesh over the grid's points outside the land's own square, where its own mesh lies, drawn in
 * `material`. Its texture coordinates are its own mesh's (a unit to `grain` metres of ground) and its normals are worked out from
 * its triangles. Its positions are world coordinates and it never moves.
 * @param {{ axis: number[], n: number, first: number, last: number, height: Float32Array, x0: number, z0: number }} grid - `landEdgeGrid`'s.
 * @param {THREE.Material} material - The land's own ground material.
 * @param {{ grain?: number }} [options]
 * @param {number} [options.grain=LAND_EDGE_GRAIN] - Metres of ground to one unit of the texture coordinates.
 * @returns {THREE.Mesh}
 */
export function landEdgeMesh(grid, material, { grain = LAND_EDGE_GRAIN } = {}) {
  const inside = value => value >= grid.first && value < grid.last,
    geometry = landEdgeGeometry(
      grid,
      k => grid.height[k] || 0,
      (i, j) => !(inside(i) && inside(j)),
    ),
    position = geometry.attributes.position.array,
    uv = new Float32Array((position.length / 3) * 2);
  for (let k = 0; k < uv.length / 2; k++) {
    uv[k * 2] = position[k * 3] / grain;
    uv[k * 2 + 1] = position[k * 3 + 2] / grain;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(cardOnly(geometry), material);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * The sea's sheet over the whole grid, level (the mesh made of it is raised to the sea's level). Each point where the grid has a
 * height knows how deep the land lies under the sea there, as the depth map tells the water within the land, so a beach past the
 * edge has its shallows; where the grid has none (under the land's own mesh) the water is taken as deep. For the open-water material.
 * @param {{ axis: number[], n: number, height: Float32Array, x0: number, z0: number }} grid - `landEdgeGrid`'s.
 * @param {number} level - The sea's level, in metres.
 * @returns {THREE.BufferGeometry}
 */
export function landEdgeSea(grid, level) {
  return cardOnly(
    sheetDepths(
      landEdgeGeometry(
        grid,
        () => 0,
        () => true,
      ),
      k => (Number.isNaN(grid.height[k]) ? null : level - grid.height[k]),
    ),
  );
}
