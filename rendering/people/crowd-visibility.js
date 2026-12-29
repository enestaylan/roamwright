/**
 * Frustum, planar-reflection, and directional shadow-box visibility tests for instanced crowds,
 * reusing internal scratch matrices and vectors with zero per-frame allocations.
 *
 * ```js
 * const visibility = createCrowdVisibility(); // `createCrowdUpdater` asks it, for each frame
 * ```
 *
 * @level place
 * @need to know who of a crowd is in the picture, in the water's mirror or throws a shadow into it
 * @module
 */

import * as THREE from 'three';

/**
 * Creates a reusable crowd visibility tester for main-camera frustum culling (including planar
 * water reflections and cast-shadow projection bounds) and orthographic shadow-camera bounds.
 */
export function createCrowdVisibility() {
  const view = new THREE.Frustum(),
    viewProjection = new THREE.Matrix4(),
    lightRight = new THREE.Vector3(),
    lightUp = new THREE.Vector3(),
    lightTarget = new THREE.Vector3();

  /**
   * Updates the culling frustum from `camera` (calls `camera.updateMatrixWorld()`).
   * @param {THREE.Camera} camera Active camera.
   */
  function updateFrustum(camera) {
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  /**
   * Updates the directional shadow camera basis from `lightDir` and target point `(tx, ty, tz)`.
   * @param {{ x: number, y: number, z: number }} lightDir Unit direction toward the directional light.
   * @param {number} tx Shadow target X.
   * @param {number} ty Shadow target Y.
   * @param {number} tz Shadow target Z.
   */
  function updateShadowFrame(lightDir, tx, ty, tz) {
    const n = Math.sqrt(lightDir.x * lightDir.x + lightDir.z * lightDir.z) || 1;
    lightRight.set(lightDir.z / n, 0, -lightDir.x / n);
    if (!lightRight.lengthSq()) lightRight.set(1, 0, 0);
    lightUp.crossVectors(lightDir, lightRight);
    lightTarget.set(tx, ty, tz);
  }

  /**
   * Returns true if a sphere at `(x, y, z)` of radius `r` is visible in the main camera,
   * in a planar reflection about `y = waterLevel`, or via its cast shadow along `lightDir`.
   *
   * @param {number} x World X.
   * @param {number} y World Y.
   * @param {number} z World Z.
   * @param {number} radius Bounding radius in metres.
   * @param {boolean} reflect True if planar reflection is active this frame.
   * @param {boolean} shadow True if the sphere casts a shadow inside the shadow frustum.
   * @param {{ x: number, y: number, z: number }} lightDir Direction toward the sun/light.
   * @param {number} waterLevel Water surface Y height in metres.
   * @returns {boolean}
   */
  function inView(x, y, z, radius, reflect, shadow, lightDir, waterLevel) {
    const dir = Math.max(0.14, lightDir.y),
      cast = shadow ? 2.6 / dir : 0,
      planes = view.planes;
    const mx = -lightDir.x * cast,
      mz = -lightDir.z * cast;
    let mainView = true,
      mirrorView = reflect,
      shadowView = shadow;
    for (let i = 0; i < 6; i++) {
      const p = planes[i],
        n = p.normal,
        distance = n.x * x + n.z * z + p.constant;
      mainView = mainView && distance + n.y * y >= -radius;
      mirrorView = mirrorView && distance + n.y * (2 * waterLevel - y) >= -radius;
      shadowView = shadowView && distance + n.y * y + Math.max(0, n.x * mx - n.y * cast * lightDir.y + n.z * mz) >= -radius;
      if (!mainView && !mirrorView && !shadowView) {
        state.inCamera = false;
        return false;
      }
    }
    state.inCamera = mainView || mirrorView;
    return true;
  }

  /**
   * Returns true if a sphere at `(x, y, z)` of radius `radius` intersects the directional shadow box.
   *
   * @param {number} x World X.
   * @param {number} y World Y.
   * @param {number} z World Z.
   * @param {number} radius Bounding radius in metres.
   * @param {{ x: number, y: number, z: number }} lightDir Direction toward the sun/light.
   * @param {number} shadowRange Half-width/height of the orthographic shadow frustum (metres).
   * @param {number} shadowFar Far depth of the orthographic shadow frustum (metres).
   * @returns {boolean}
   */
  function castsShadow(x, y, z, radius, lightDir, shadowRange, shadowFar) {
    const dx = x - lightTarget.x,
      dy = y - lightTarget.y,
      dz = z - lightTarget.z,
      wide = radius + 1;
    const bounds = shadowRange + wide;
    const depth = 300 - (dx * lightDir.x + dy * lightDir.y + dz * lightDir.z);
    return (
      Math.abs(dx * lightRight.x + dz * lightRight.z) < bounds &&
      Math.abs(dx * lightUp.x + dy * lightUp.y + dz * lightUp.z) < bounds &&
      depth > 20 - wide &&
      depth < shadowFar + wide
    );
  }

  const state = {
    view,
    vp: viewProjection,
    lightRight,
    lightUp,
    lightTarget,
    /** True after `inView()` when the sphere intersects the main camera or planar reflection (false when shadow-only or culled). */
    inCamera: true,
    updateFrustum,
    updateShadowFrame,
    inView,
    castsShadow,
  };
  return state;
}
