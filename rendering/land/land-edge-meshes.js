/**
 * A land-edge grid (`geometry/land/land-edge.js`) drawn: the land past a land's edge, and the sea's sheet over it. The grid is plain
 * arrays; this module makes what a mesh is drawn from, its arrays let go once they are on the card (`cardOnly`), for a mesh that
 * never moves.
 *
 * ```js
 * const sheet = { x0: -1000, z0: -1000, size: 2000 },
 *   grid = landEdgeGrid({ sheet, groundAt: () => 12, sea: 0 }),
 *   beyond = landEdgeMesh(grid, new THREE.MeshStandardMaterial({ vertexColors: true }));
 * ```
 *
 * @level part
 * @need the country and the sea past a land's edge, as meshes
 * @module
 */

import * as THREE from 'three';
import { landEdgeArrays } from '../../geometry/land/land-edge.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { sheetDepths } from '../water/water-material.js';

/** Metres of ground to one unit of the texture coordinates of the land past the edge, as `landEdgeRings` has them by default. */
export const LAND_EDGE_GRAIN = 9;

/**
 * A geometry over a grid's points: `position`, each point at its height `y(k)`, and the triangles of its squares,
 * facing up.
 * @param {import('../../geometry/land/land-edge.js').LandEdgeGrid} grid - `landEdgeGrid`'s.
 * @param {(k: number) => number} y - The height of point `k`.
 * @param {boolean} [whole=true] - Whether the squares within the land's own are drawn too.
 * @returns {THREE.BufferGeometry}
 */
export function landEdgeGeometry(grid, y, whole = true) {
  const { position, index } = landEdgeArrays(grid, y, whole),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

// How far under the sheet's edge the curtain of the land past it hangs, in metres.
const CURTAIN = 6;

// The geometry with a curtain hung from the grid's border, facing the land's own sheet. The sheet's mesh is coarser far from the
// viewer, and its edge then cuts across the hollows of the border: the curtain, of the same ground, shows there and not a gap.
function withCurtain(geometry, { border }) {
  if (!border.length) return geometry;
  const { position } = geometry.attributes,
    lowered = new Map(), // of each point of the border, the point under it
    source = [];
  for (const k of border)
    if (!lowered.has(k)) {
      lowered.set(k, position.count + source.length);
      source.push(k);
    }
  const hung = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized, count }] of Object.entries(geometry.attributes)) {
    const longer = new array.constructor((count + source.length) * itemSize);
    longer.set(array);
    source.forEach((k, i) => longer.set(array.subarray(k * itemSize, (k + 1) * itemSize), (count + i) * itemSize));
    if (name === 'position') source.forEach((_, i) => (longer[(count + i) * 3 + 1] -= CURTAIN));
    hung.setAttribute(name, new THREE.BufferAttribute(longer, itemSize, normalized));
  }
  const triangles = Array.from(geometry.index.array);
  for (let k = 0; k < border.length; k += 2) {
    const [a, b] = [border[k], border[k + 1]];
    triangles.push(b, a, lowered.get(a), b, lowered.get(a), lowered.get(b));
  }
  hung.setIndex(triangles);
  return hung;
}

/**
 * The land past a land's edge: a mesh over the grid's points outside the land's own square, where its own mesh lies, drawn in
 * `material`. Its texture coordinates are its own mesh's (a unit to `grain` metres of ground) and its normals are worked out from
 * its triangles. Its positions are world coordinates and it never moves.
 * @param {import('../../geometry/land/land-edge.js').LandEdgeGrid} grid - `landEdgeGrid`'s.
 * @param {THREE.Material} material - The land's own ground material.
 * @param {{ grain?: number, tones?: Record<string, Uint8Array> }} [options]
 * @param {object} options
 * @param {number} [options.grain=LAND_EDGE_GRAIN] - Metres of ground to one unit of the texture coordinates.
 * @param {Record<string, Uint8Array>} [options.tones] - What the material reads at each point besides, by the name of its attribute: four bytes a
 * point of the grid, 0 to 1 in the shader. None when omitted.
 * @returns {THREE.Mesh}
 */
export function landEdgeMesh(grid, material, { grain = LAND_EDGE_GRAIN, tones = {} } = {}) {
  const geometry = landEdgeGeometry(grid, k => grid.height[k] || 0, false),
    position = geometry.attributes.position.array,
    uv = new Float32Array((position.length / 3) * 2);
  for (let k = 0; k < uv.length / 2; k++) {
    uv[k * 2] = position[k * 3] / grain;
    uv[k * 2 + 1] = position[k * 3 + 2] / grain;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const name in tones) geometry.setAttribute(name, new THREE.BufferAttribute(tones[name], 4, true));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(cardOnly(withCurtain(geometry, grid)), material);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * The sea's sheet over the whole grid, level (the mesh made of it is raised to the sea's level). Each point where the grid has a
 * height knows how deep the land lies under the sea there, as the depth map tells the water within the land, so a beach past the
 * edge has its shallows; where the grid has none (under the land's own mesh) the water is taken as deep. For the open-water material.
 * @param {import('../../geometry/land/land-edge.js').LandEdgeGrid} grid - `landEdgeGrid`'s.
 * @param {number} level - The sea's level, in metres.
 * @returns {THREE.BufferGeometry}
 */
export function landEdgeSea(grid, level) {
  return cardOnly(
    sheetDepths(
      landEdgeGeometry(grid, () => 0),
      k => (Number.isNaN(grid.height[k]) ? null : level - grid.height[k]),
    ),
  );
}
