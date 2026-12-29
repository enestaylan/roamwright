/**
 * Cracks splitting the ground outward from a point, drawn by the ground's own lighting: `groundCrackGeometry` binds the arrays of
 * `geometry/land/ground-cracks.js`; `createGroundCrackMaterial` draws each crack only as far as it has run (`front`, metres from the
 * point) and glows hot in its gash behind the front, cooling to dark (`heat`); `createGroundCracks` assembles a mesh with its two
 * uniform handles.
 *
 * ```js
 * const cracks = createGroundCracks({ parent: scene });
 * ```
 *
 * @level part
 * @need the ground that splits open and glows
 * @module
 */

import * as THREE from 'three';
import { groundCrackArrays } from '../../geometry/land/ground-cracks.js';

/** Default program cache key of {@link createGroundCrackMaterial}. */
export const GROUND_CRACK_DEFAULTS = Object.freeze({
  cacheKey: 'ground-cracks',
});

/**
 * Bind the crack arrays to a `THREE.BufferGeometry` with flat normals.
 *
 * @param {Parameters<groundCrackArrays>[0]} [options]
 * @returns {THREE.BufferGeometry} `position`, `color` and `aCrack` (metres from the point, 0 in the gash to 1 at a lip).
 */
export function groundCrackGeometry(options = {}) {
  const { position, color, crack } = groundCrackArrays(options);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('aCrack', new THREE.BufferAttribute(crack, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create the cracks' `MeshStandardMaterial`: lit as the ground is, transparent, and drawn only as far as `front` metres from the
 * point; the gash glows hot (a warm orange, in the shader's text) times `heat`, brightest at the front and cooling behind it.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.front={ value: 0 }] - How far the cracks have run, in metres from the point.
 * @param {{ value: number }} [options.heat={ value: 0 }] - How hot the gash glows (`0..1`).
 * @param {string} [options.cacheKey=GROUND_CRACK_DEFAULTS.cacheKey] - The program cache key.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createGroundCrackMaterial({ front = { value: 0 }, heat = { value: 0 }, cacheKey = GROUND_CRACK_DEFAULTS.cacheKey } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uFront = front;
    shader.uniforms.uHeat = heat;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCrack; varying vec2 vCrack;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrack = aCrack;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFront, uHeat; varying vec2 vCrack;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCrack.x > uFront) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.3, 1.0, vCrack.y);')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float behind = uFront - vCrack.x, core = 1.0 - vCrack.y;
        totalEmissiveRadiance += vec3(2.6, 1.3, 0.38) * uHeat * pow(core, 6.0) * (0.25 + 0.75 * exp(-behind * 0.15));`,
      );
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

/**
 * A mesh of cracks splitting the ground outward from `centre`, hidden until shown, with the handles its material reads.
 *
 * @param {Parameters<groundCrackArrays>[0] & { parent?: THREE.Object3D | null, cacheKey?: string }} [options] - The cracks' shape,
 *   optional parent group and program cache key. The key defaults to `GROUND_CRACK_DEFAULTS.cacheKey`.
 * @returns {{ mesh: THREE.Mesh, geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, front: { value: number }, heat: { value: number }, dispose: () => void }}
 */
export function createGroundCracks({ parent = null, cacheKey = GROUND_CRACK_DEFAULTS.cacheKey, ...shape } = {}) {
  const front = { value: 0 },
    heat = { value: 0 };
  const geometry = groundCrackGeometry(shape);
  const material = createGroundCrackMaterial({ front, heat, cacheKey });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.visible = false;
  if (parent) parent.add(mesh);
  return {
    mesh,
    geometry,
    material,
    front,
    heat,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
