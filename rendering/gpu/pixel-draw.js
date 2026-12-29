/**
 * Shared 1x1 scissored offscreen/screen draw and vertex-layout key helpers used by pipeline
 * warm-up and pre-show GPU upload passes.
 *
 * ```js
 * const drawPixel = createPixelDrawer(renderer);
 * ```
 *
 * @level matter
 * @need a material made ready before it is first seen, by a draw of one pixel
 * @module
 */

import * as THREE from 'three';

/**
 * Compute a stable key describing the vertex attribute layout and object kind that determine
 * a native graphics pipeline's vertex input state.
 *
 * @param {THREE.BufferGeometry} geometry Geometry whose attributes are inspected.
 * @param {THREE.Object3D} object Renderable object (`Mesh`, `InstancedMesh`, `SkinnedMesh`, `BatchedMesh`).
 * @returns {string} Compact layout signature string.
 */
export function vertexLayoutKey(geometry, object) {
  const attributes = geometry.attributes;
  let key = '';
  for (const name in attributes) {
    const attribute = attributes[name];
    const store = attribute.array ?? attribute.data?.array;
    // a view of fewer numbers than each vertex stores (a padded colour) is laid out by its stride as well
    const stride = attribute.isInterleavedBufferAttribute ? '/' + (attribute.data.stride ?? attribute.data.itemSize) : '';
    key +=
      (key ? ',' : '') +
      name +
      attribute.itemSize +
      stride +
      (attribute.normalized ? 'n' : '') +
      (store?.constructor?.name ?? attribute.type);
  }
  if (geometry.index) key += '|index';
  if (object.isInstancedMesh) {
    key += '|instanced';
    if (object.instanceColor) key += '|instanceColor';
  }
  if (object.isSkinnedMesh) key += '|skinned';
  if (object.isBatchedMesh) key += '|batched';
  return key;
}

/**
 * Create a zero-allocation helper that runs a synchronous draw into a 1x1 scissor of `into`
 * (`null` for the default framebuffer) with `autoClear` and shadow-map updates disabled, and
 * restores all renderer and target state in `finally`.
 *
 * @param {THREE.WebGLRenderer} renderer Active WebGL renderer.
 * @returns {(into: THREE.WebGLRenderTarget | null, draw: () => void) => void}
 */
export function createPixelDrawer(renderer) {
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();

  return function drawIntoPixel(into, draw) {
    const previous = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const mip = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    const shadowNeeds = renderer.shadowMap.needsUpdate;
    let scissorTest = false;
    try {
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      if (into) {
        savedViewport.copy(into.viewport);
        savedScissor.copy(into.scissor);
        scissorTest = into.scissorTest;
        into.viewport.set(0, 0, 1, 1);
        into.scissor.set(0, 0, 1, 1);
        into.scissorTest = true;
        renderer.setRenderTarget(into);
      } else {
        renderer.setRenderTarget(null);
        renderer.getViewport(savedViewport);
        renderer.getScissor(savedScissor);
        scissorTest = renderer.getScissorTest();
        renderer.setViewport(0, 0, 1, 1);
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
      }
      draw();
    } finally {
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadowAuto;
      renderer.shadowMap.needsUpdate = shadowNeeds;
      if (into) {
        into.viewport.copy(savedViewport);
        into.scissor.copy(savedScissor);
        into.scissorTest = scissorTest;
      } else {
        renderer.setViewport(savedViewport);
        renderer.setScissor(savedScissor);
        renderer.setScissorTest(scissorTest);
      }
      renderer.setRenderTarget(previous, face, mip);
    }
  };
}

/**
 * Compile `scene` asynchronously against `target` (restoring the renderer's active render target, cube face and
 * mipmap level in `finally`) when the renderer supports `compileAsync`.
 *
 * @param {THREE.WebGLRenderer} renderer Active WebGL renderer.
 * @param {THREE.WebGLRenderTarget | null} target Target whose format the compiled program should match.
 * @param {THREE.Scene} scene Scene to compile.
 * @param {THREE.Camera} camera Camera to compile with.
 * @returns {Promise<void>}
 */
export async function compileOnTarget(renderer, target, scene, camera) {
  if (typeof renderer.compileAsync !== 'function') return;
  const previous = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace();
  const mip = renderer.getActiveMipmapLevel();
  let pending;
  renderer.setRenderTarget(target);
  try {
    pending = renderer.compileAsync(scene, camera);
  } finally {
    renderer.setRenderTarget(previous, face, mip);
  }
  await pending;
}
