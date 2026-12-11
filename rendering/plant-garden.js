/**
 * Instanced garden plant cell renderer: binds cached multi-lobe garden plant shapes (`createGardenPlantShapes`) to a
 * foliage material across spatial cells so each pass can frustum-cull cells independently.
 * @module
 */

import * as THREE from 'three';
import { instancedMesh } from '../geometry/instances.js';
import { createGardenPlantShapes } from '../geometry/plant-garden.js';
import { markSharedGeometry } from './dispose-meshes.js';

/**
 * Creates a garden plant mesh builder bound to a foliage material and shared cached plant geometries.
 * @param {object} [options] - Geometry and material options.
 * @param {(seed: number, detail?: number) => THREE.BufferGeometry} [options.crownBlob] - Displaced crown lump helper (`createPlantTints().crownBlob`).
 * @param {(hex: number) => (x: number, y: number, z: number, out: number[]) => void} [options.crownTint] - Foliage vertex tint helper (`createPlantTints().crownTint`).
 * @param {THREE.Material | (() => THREE.Material)} [options.material] - Foliage material (or lazy factory called on mesh build).
 * @param {Record<string, number[][]>} [options.lobes] - Lobe definitions per plant kind (`GARDEN_PLANT_LOBES`).
 * @param {number} [options.detail=1] - Icosahedron subdivision detail per lobe.
 * @param {number} [options.color=0xffffff] - Base sRGB hex colour before per-instance tinting.
 * @returns {{
 *   plantShape: (kind: string) => THREE.BufferGeometry,
 *   plantsMesh: (order: { shape: string, cells: Array<{ matrices: Float32Array, colours: Float32Array }> }) => THREE.Group,
 *   geometries: WeakSet<THREE.BufferGeometry>,
 * }} Cached shape builder, cell group builder, and shared-geometry membership set (to protect cached geometries on unload).
 */
export function createGardenPlants(options = {}) {
  const { plantShape, geometries } = createGardenPlantShapes(options);
  let fallbackMaterial = null;
  const resolveMaterial =
    typeof options.material === 'function'
      ? options.material
      : options.material
        ? () => options.material
        : () => (fallbackMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));

  function plantsMesh({ shape, cells }) {
    const group = new THREE.Group();
    const geometry = markSharedGeometry(plantShape(shape));
    const material = resolveMaterial();
    for (const cell of cells) {
      const mesh = instancedMesh(geometry, material, cell);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
      group.add(mesh);
    }
    return group;
  }

  return { plantShape, plantsMesh, geometries };
}
