/**
 * Leaves out of the sun's shadow map what cannot throw a shadow into it.
 *
 * ```js
 * const culling = createShadowCasterCulling(new THREE.DirectionalLight());
 * ```
 *
 * @level world
 * @need fewer things drawn into the sun's shadow
 * @module
 */

import * as THREE from 'three';

const switches = new WeakMap();

/**
 * Refine one directional light's sphere culling with the geometry boxes of rigid casters. A merged mesh can miss the
 * shadow volume even when its sphere intersects it. A batch of instances can straddle the volume with no copy inside.
 * Each light has one switch. Call it with true to enable or false to restore the light's original frustum test. The switch returns its previous setting.
 *
 * Uses existing local geometry boxes and current instance matrices, including after repacking. Meshes with their own
 * bounds, shadow behaviour, deformation or unavailable buffers keep their ordinary test. No other pass is changed.
 * @param {THREE.DirectionalLight} light
 * @returns {(enabled: boolean) => boolean}
 */
export function createShadowCasterCulling(light) {
  if (switches.has(light)) return switches.get(light);
  const frustum = light.shadow.getFrustum(),
    box = new THREE.Box3(),
    matrix = new THREE.Matrix4();
  let original;
  let ownTest;
  function intersects(object) {
    if (!original.call(this, object)) return false;
    const geometry = object.geometry,
      material = object.material,
      depth = object.customDepthMaterial;
    if (
      !object.isMesh ||
      object.isSkinnedMesh ||
      object.isBatchedMesh ||
      object.isPieceBatch ||
      (!object.isInstancedMesh && object.boundingSphere !== undefined) ||
      !geometry.boundingBox ||
      geometry.morphAttributes.position ||
      object.morphTexture ||
      Array.isArray(material) ||
      material.displacementMap ||
      object.onBeforeShadow !== THREE.Object3D.prototype.onBeforeShadow ||
      (depth &&
        !depth.userData.keepsShape && // a depth patch that only discards (a shadow cut) keeps the caster's shape
        (!depth.isMeshDepthMaterial || depth.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile))
    )
      return true;

    if (!object.isInstancedMesh) return this.intersectsBox(box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld));
    if (!object.instanceMatrix.array) return true;
    for (let i = 0; i < object.count; ++i) {
      object.getMatrixAt(i, matrix);
      matrix.premultiply(object.matrixWorld);
      if (this.intersectsBox(box.copy(geometry.boundingBox).applyMatrix4(matrix))) return true;
    }
    return false;
  }
  const setEnabled = enabled => {
    const previous = !!original;
    if (enabled && !original) {
      ownTest = Object.hasOwn(frustum, 'intersectsObject');
      original = frustum.intersectsObject;
      frustum.intersectsObject = intersects;
    } else if (!enabled && original) {
      if (ownTest) frustum.intersectsObject = original;
      else delete frustum.intersectsObject;
      original = undefined;
    }
    return previous;
  };
  switches.set(light, setEnabled);
  return setEnabled;
}
