/**
 * The broken stone at the foot of a cliff, copied from a few shapes.
 *
 * ```js
 * const stone = new THREE.DodecahedronGeometry(1),
 *   shapes = { stone: [stone, stone], block: [stone, stone] }; // each near and far
 * const cover = new Uint8Array(33 * 33).fill(200); // how deep the fan lies at each point of the land's grid
 * const plan = planTalusStones({ size: 64, grid: { x0: -32, z0: -32, spacing: 2, stride: 33 }, cover, ground: groundAt, random: mulberry32(3) });
 * meshTalusStones({ plan, shapes, material, parent: scene, cells: [], groundTint: (cell, out) => out.splice(0, 3, 120, 110, 100) });
 * ```
 *
 * @level place
 * @need fallen stones and blocks at the foot of a cliff
 * @module
 */

import * as THREE from 'three';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { TRS } from '../../geometry/builder/primitives.js';

/** Broken stone weathered grey, in linear light (0.25 read near white in the sun, 0.17 near black). */
export const TALUS_STONE = [0.22, 0.203, 0.182];

/**
 * Put a talus in the world: the stones `planTalusStones` planned, each cell and kind as a near and a far copy of one
 * shape that share their places, tints and bounds, for a level of detail that swaps between them (`cells`).
 *
 * @param {object} options
 * @param {Map<string, number[]>} options.plan - `planTalusStones`'s.
 * @param {{ stone: [import('three').BufferGeometry, import('three').BufferGeometry], block: [import('three').BufferGeometry, import('three').BufferGeometry] }} options.shapes -
 *   Each kind's stone, near and far (a coarse copy for afar).
 * @param {import('three').Material} options.material - What draws them, with room for each copy's own colour.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {object[]} options.cells - The list a level of detail reads; a cell `{ mesh, lo, full, cx, cz, r, until }` is added
 *   to it for each pair of meshes.
 * @param {(cell: number, out: number[]) => number[]} options.groundTint - Writes the ground's sRGB colour of the grid's cell
 *   `cell` into `out`: a stone takes a little of the ground's colour.
 * @param {number[]} [options.stone=TALUS_STONE] - The stone's own colour, linear.
 * @param {number} [options.until=320] - Metres from the eye beyond which the near copies are not drawn.
 */
export function meshTalusStones({ plan, shapes, material, parent, cells, groundTint, stone = TALUS_STONE, until = 320 }) {
  const colour = new THREE.Color(), // scratch value of this call
    tint = [0, 0, 0];
  for (const [key, list] of plan) {
    const [near, far] = shapes[key.endsWith('block') ? 'block' : 'stone'];
    const mesh = new THREE.InstancedMesh(near, material, list.length),
      farMesh = new THREE.InstancedMesh(far, material, list.length);
    for (let i = 0; i < list.length; i++) {
      const [x, y, z, s, turn, tiltX, tiltZ, shade, cell] = list[i];
      mesh.setMatrixAt(i, TRS(x, y, z, s, s * (0.62 + 0.3 * shade), s * (0.75 + 0.3 * tiltX + 0.3), turn, tiltX, tiltZ));
      groundTint(cell, tint);
      // the grey of the cliff, a little of the ground's colour in it
      mesh.setColorAt(
        i,
        colour.setRGB(
          (0.75 * stone[0] + 0.25 * SRGB2LIN[tint[0]]) * shade,
          (0.75 * stone[1] + 0.25 * SRGB2LIN[tint[1]]) * shade,
          (0.75 * stone[2] + 0.25 * SRGB2LIN[tint[2]]) * shade,
        ),
      );
    }
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    mesh.castShadow = mesh.receiveShadow = true;
    farMesh.instanceMatrix = mesh.instanceMatrix;
    farMesh.instanceColor = mesh.instanceColor;
    farMesh.boundingSphere = mesh.boundingSphere;
    if (mesh.boundingBox) farMesh.boundingBox = mesh.boundingBox;
    farMesh.receiveShadow = true;
    farMesh.visible = false;
    mesh.matrixAutoUpdate = farMesh.matrixAutoUpdate = false;
    parent.add(mesh, farMesh);
    const { center, radius } = mesh.boundingSphere;
    cells.push({ mesh, lo: farMesh, full: list.length, cx: center.x, cz: center.z, r: radius, until });
  }
}
