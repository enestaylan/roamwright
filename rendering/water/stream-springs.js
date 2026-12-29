/**
 * Where a stream comes out of the ground: the water and the wet earth round it.
 *
 * ```js
 * const stream = { fine: Array.from({ length: 16 }, (_, i) => [0, i * 4]), level: new Float32Array(16).fill(0.2), w: 5 };
 * const plans = planSprings({ rivers: [stream], ground: groundAt, noise: createNoise(3).vnoise, random: mulberry32(11) });
 * meshSprings({ plans, parent: scene });
 * ```
 *
 * @level place
 * @need a spring at the head of a stream, with wet earth and stones about it
 * @module
 */

import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { TRS, createUnitShapes } from '../../geometry/builder/primitives.js';

/**
 * Put planned springheads and their soaked ground sheets (`planSprings`) into a scene group: for each spring, adds the
 * transparent wet-ground mesh (`renderOrder` 3 by default so it lies over ground and roads and under water) and one merged
 * mesh of its cleft slabs, ring boulders and strewn stones.
 *
 * @param {object} options
 * @param {{ wetGround: { position: Float32Array, normal: Float32Array, color: Float32Array, index: number[] }, rocks: number[] }[]} options.plans - Planned springs from `planSprings`.
 * @param {THREE.Object3D} options.parent - Scene or group that receives the meshes.
 * @param {(fineness: number) => THREE.BufferGeometry} [options.crag] - Returns rock geometry for fineness level `1 | 2 | 3`; defaults to a unit broken stone.
 * @param {THREE.Material} [options.rockMaterial] - Vertex-coloured material for springhead rocks.
 * @param {THREE.Material} [options.groundMaterial] - Transparent RGBA vertex-coloured material for the soaked-ground sheet.
 * @param {number} [options.renderOrder=3] - Render order applied to each wet-ground mesh.
 * @returns {{ wetMeshes: THREE.Mesh[], rockMeshes: THREE.Mesh[] }} Added meshes, in spring order.
 */
export function meshSprings({ plans, parent, crag, rockMaterial, groundMaterial, renderOrder = 3 }) {
  let defaultRock = null;
  const rockFor =
    crag ??
    (() => {
      defaultRock ??= createUnitShapes().rock;
      return defaultRock;
    });
  const rockMat = rockMaterial ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const groundMat =
    groundMaterial ??
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  const wetMeshes = [],
    rockMeshes = [];
  for (const { wetGround, rocks } of plans) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(wetGround.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(wetGround.normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(wetGround.color, 4));
    geometry.setIndex(wetGround.index);
    const wetMesh = new THREE.Mesh(geometry, groundMat);
    wetMesh.receiveShadow = true;
    wetMesh.renderOrder = renderOrder;
    wetMesh.matrixAutoUpdate = false;
    parent.add(wetMesh);
    wetMeshes.push(wetMesh);

    const builder = new GB();
    for (let i = 0; i < rocks.length; i += 13) {
      builder.add(
        rockFor(rocks[i + 9]),
        [rocks[i + 10], rocks[i + 11], rocks[i + 12]],
        TRS(rocks[i], rocks[i + 1], rocks[i + 2], rocks[i + 3], rocks[i + 4], rocks[i + 5], rocks[i + 6], rocks[i + 7], rocks[i + 8]),
      );
    }
    const rockMesh = builder.mesh(rockMat, parent);
    if (rockMesh) rockMeshes.push(rockMesh);
  }
  return { wetMeshes, rockMeshes };
}
