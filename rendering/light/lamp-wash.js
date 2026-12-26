/**
 * Lamp light on walls, drawn: the fans of `lampWashArrays` added to what is drawn there, so they brighten the stone round each lamp,
 * and only by night.
 *
 * ```js
 * const wash = createLampWashMaterial({ night: { value: 1 } }), // one for all of them
 *   spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x
 * scene.add(lampWashMesh(lampWashArrays(spots, [1, 0.5, 0.25]), wash));
 * ```
 *
 * @level part
 * @need the light of lamps on a town's walls by night
 * @module
 */

import * as THREE from 'three';

/**
 * The material of a wash of lamp light: vertex coloured, added, both faces (the fans wind either way, as the wall faces), drawn a
 * little in front of the wall, its light scaled by how dark it is.
 * @param {object} options
 * @param {{ value: number }} options.night - How dark it is, 0 to 1 (it is not drawn while 0 when made).
 * @param {string} [options.cacheKey] - Its program's key.
 * @returns {import('three').MeshBasicMaterial} The material.
 */
export function createLampWashMaterial({ night, cacheKey = 'lamp-wash' }) {
  const washMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide, // the fans wind either way, as the wall faces
    // Additive blending is commutative regardless of face order, so one pass avoids a duplicate FLIP_SIDED compile.
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  washMaterial.onBeforeCompile = sh => {
    sh.uniforms.uNight = night;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= uNight;\n#include <opaque_fragment>');
  };
  washMaterial.customProgramCacheKey = () => cacheKey;
  washMaterial.visible = night.value > 0;
  return washMaterial;
}

/**
 * A wash of lamp light as a mesh, drawn over the walls it lights.
 * @param {{ position: Float32Array, color: Float32Array }} arrays - Its fans (`lampWashArrays`).
 * @param {import('three').Material} material - Its material (`createLampWashMaterial`, shared by every wash).
 * @returns {import('three').Mesh} The mesh.
 */
export function lampWashMesh({ position, color }, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2; // over the walls it lights
  mesh.matrixAutoUpdate = false;
  return mesh;
}
