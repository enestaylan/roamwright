/**
 * Puts a planned farm into the world: its walls stone by stone, and what the season has left lying in its fields.
 *
 * ```js
 * const cover = []; // for a page's `createCellLod`
 * const sheaf = { near: new THREE.ConeGeometry(0.4, 1.2, 12), far: new THREE.ConeGeometry(0.4, 1.2, 4) };
 * const lots = new Map([['0,0', { id: 'stook', near: 60, sites: [[4, 7, 0.2, 1, 0xffffff], [9, 7, 1.1, 1, 0xffffff]] }]]);
 * scatterFarmLots({ lots, shapes: { stook: sheaf }, material, ground: groundAt, parent: scene, cover });
 * ```
 *
 * @level place
 * @need field walls, sheaves and haycocks set out over farmland
 * @module
 */

import * as THREE from 'three';
import { instancedMesh } from '../../geometry/builder/instances.js';
import { TRS } from '../../geometry/builder/primitives.js';

const _tint = new THREE.Color(); // scratch: each scattered copy's instance colour

/**
 * Put a farm's cells in the world (`planFieldBoundaries`'s): to each cell with wall stones, one instanced mesh of the one
 * stone at every copy's place and tint, and the box its walls are drawn as from afar (sharing nothing but the cell); to each cell
 * with drains, one mesh of their strips. The near meshes are drawn within `near` metres of the eye and the far ones beyond it,
 * for a level of detail (`cover`); a line of field walls is culled against the tighter enclosure of its stones rather than the
 * cell's.
 *
 * @param {object} options
 * @param {Map<string, { stones: number[], tints: number[], far: object, ditches: object }>} options.cells - The plan's cells.
 * @param {import('three').BufferGeometry} options.stone - The one stone (`drystoneStone`).
 * @param {import('three').Material} options.stoneMaterial - What draws the stones, with room for each copy's own colour.
 * @param {import('three').Material} options.farMaterial - What draws a cell's walls from afar.
 * @param {import('three').Material} options.ditchMaterial - What draws the drains' strips.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {object[]} options.cover - The list a level of detail reads; a cell `{ mesh, lo, cx, cy, cz, r, near, box }` is added to it.
 * @param {number} [options.near=84] - Metres within which the stones are drawn and beyond which the far boxes are.
 */
export function meshFarmCells({ cells, stone, stoneMaterial, farMaterial, ditchMaterial, parent, cover, near = 84 }) {
  const wallBounds = new THREE.Sphere(); // scratch: the tighter enclosure of a line of walls
  for (const { stones, tints, far, ditches } of cells.values()) {
    if (stones.length) {
      const mesh = instancedMesh(stone, stoneMaterial, { matrices: new Float32Array(stones), colours: new Float32Array(tints) }),
        farMesh = far.mesh(farMaterial, parent, false);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.computeBoundingSphere();
      parent.add(mesh);
      const { center, radius } = mesh.boundingSphere;
      // The distance switch uses the original cell. Cull its stones against the tighter enclosure of a line of field walls.
      mesh.computeBoundingBox();
      mesh.boundingBox.getBoundingSphere(wallBounds);
      if (wallBounds.radius < radius) mesh.boundingSphere.copy(wallBounds);
      cover.push({ mesh, lo: farMesh, cx: center.x, cy: center.y, cz: center.z, r: radius, near, box: mesh.boundingBox });
    }
    if (ditches.p.length) ditches.mesh(ditchMaterial, parent, false).layers.set(1);
  }
}

/**
 * Put the planned lots of a farm's seasonal life into the world (`planFarmLife`'s): to each lot, a near and a far
 * instanced mesh sharing their matrices, colours and bounds, drawn in full within the lot's `near` metres and as its far copy
 * beyond.
 *
 * @param {object} options
 * @param {Map<string, { id: string, near: number, sites: number[][] }>} options.lots - Planned lots from `planFarmLife`.
 * @param {Record<string, { near: import('three').BufferGeometry, far: import('three').BufferGeometry, name?: string }>} options.shapes -
 *   Near and far geometries for each lot `id` (with an optional mesh name, defaulting to `id`).
 * @param {import('three').Material | ((id: string) => import('three').Material)} options.material - Shared material or factory per mesh.
 * @param {(x: number, z: number) => number} options.ground - Terrain height at `(x, z)`, metres.
 * @param {import('three').Object3D} options.parent - Group the meshes join.
 * @param {object[]} options.cover - Level-of-detail list; each lot adds `{ mesh, lo, cx, cz, r, near }`.
 * @param {number} [options.sink=0.02] - Metres each copy is sunk into the ground so sloped footings do not float.
 * @param {number} [options.layer=1] - Render layer set on both meshes.
 */
export function scatterFarmLots({ lots, shapes, material, ground, parent, cover, sink = 0.02, layer = 1 }) {
  const matOf = typeof material === 'function' ? material : () => material;
  for (const { id, near, sites } of lots.values()) {
    const shape = shapes[id],
      mesh = new THREE.InstancedMesh(shape.near, matOf(id), sites.length),
      farMesh = new THREE.InstancedMesh(shape.far, matOf(id), sites.length);
    mesh.name = farMesh.name = shape.name ?? id;
    for (let i = 0; i < sites.length; i++) {
      const [x, z, yaw, size, tint] = sites[i];
      mesh.setMatrixAt(i, TRS(x, ground(x, z) - sink, z, size, size, size, yaw));
      mesh.setColorAt(i, _tint.setHex(tint));
    }
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    farMesh.instanceMatrix = mesh.instanceMatrix;
    farMesh.instanceColor = mesh.instanceColor;
    farMesh.boundingSphere = mesh.boundingSphere;
    if (mesh.boundingBox) farMesh.boundingBox = mesh.boundingBox;
    farMesh.visible = false;
    mesh.castShadow = true;
    mesh.receiveShadow = farMesh.receiveShadow = true;
    mesh.matrixAutoUpdate = farMesh.matrixAutoUpdate = false;
    mesh.layers.set(layer);
    farMesh.layers.set(layer);
    parent.add(mesh, farMesh);
    const { center, radius } = mesh.boundingSphere;
    cover.push({ mesh, lo: farMesh, cx: center.x, cz: center.z, r: radius, near });
  }
}
