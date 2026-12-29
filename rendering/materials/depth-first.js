/**
 * Depth before colour, for things whose pieces lie many deep before one another and are cut out by their shader, as the leaves of a crown:
 * the depth of all of them is drawn first by a shader that only cuts, and the costly one then lights the foremost alone.
 *
 * ```js
 * const crown = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial(), 40);
 * scene.add(crown, depthFirstMesh(crown));
 * ```
 *
 * @level part
 * @need a tree's crown of thousands of leaves that costs less to draw
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from '../gpu/context.js';

const BEFORE_ALL = -1; // its place in the drawing order

const drawn = new WeakMap(); // a material -> its copy

/**
 * A copy of a lit standard material that writes depth alone. It keeps the material's own shader changes, and so its cuts, as far as they
 * stand before the reading of the roughness; whatever comes after is left out.
 *
 * @param {THREE.MeshStandardMaterial} base The material. Its vertex shader has to declare `invariant gl_Position`, or the two may disagree
 *   on where a corner lies and pixels drop out.
 * @returns {THREE.MeshStandardMaterial} The copy; the same one for the same material.
 */
export function depthFirstOf(base) {
  let copy = drawn.get(base);
  if (copy) return copy;
  drawn.set(base, (copy = base.clone()));
  copy.colorWrite = false;
  copy.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile.call(base, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', 'gl_FragColor = vec4(0.0); return;\n$&');
  };
  copy.customProgramCacheKey = () => base.customProgramCacheKey.call(base) + ':depth-first';
  return copy;
}

/**
 * The mesh that draws an instanced mesh's depth before everything else. It shares the other's corners and places, casts no shade and is
 * seen in no mirror.
 *
 * @param {THREE.InstancedMesh} mesh The mesh, whose material is a {@link depthFirstOf} base.
 * @returns {THREE.InstancedMesh} In no scene yet.
 */
export function depthFirstMesh(mesh) {
  const first = new THREE.InstancedMesh(mesh.geometry, depthFirstOf(mesh.material), 0);
  first.instanceMatrix = mesh.instanceMatrix;
  first.count = mesh.count;
  first.boundingSphere = mesh.boundingSphere;
  first.boundingBox = mesh.boundingBox;
  first.matrixAutoUpdate = false;
  first.matrix.copy(mesh.matrix);
  first.matrixWorld.copy(mesh.matrixWorld);
  first.renderOrder = BEFORE_ALL;
  first.layers.set(RENDER_LAYERS.unmirrored);
  return first;
}
