/**
 * Zero-allocation world-space bounding-sphere helpers (`userData.mirrorBounds`) for dynamic
 * unculled `InstancedMesh` batches so planar reflection passes can cull them outside the water mask.
 *
 * ```js
 * const boats = new THREE.InstancedMesh(geometry, material, 40);
 * initMirrorBounds(boats);
 * resetMirrorBounds(boats); // each frame, and then for each that is placed:
 * growMirrorBounds(boats, 12, 0, -30, 4, 6);
 * ```
 *
 * @level matter
 * @need people or boats that are drawn in the water's mirror only where they stand
 * @module
 */

import * as THREE from 'three';

/**
 * Initialises the bounds a mirror tests a moving instanced mesh by: a `mirrorBounds` sphere, used again, and the box it is made from.
 *
 * @param {THREE.InstancedMesh} mesh Dynamic instanced mesh (`frustumCulled = false`).
 */
export function initMirrorBounds(mesh) {
  mesh.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(), -1);
  mesh.userData._box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
}

/**
 * Clears a dynamic instanced mesh's scratch AABB at the start of a frame.
 *
 * @param {THREE.InstancedMesh} mesh Dynamic instanced mesh initialized with {@link initMirrorBounds}.
 */
export function resetMirrorBounds(mesh) {
  const b = mesh.userData._box;
  b[0] = b[2] = b[4] = Infinity;
  b[1] = b[3] = b[5] = -Infinity;
}

/**
 * Expands a dynamic instanced mesh's scratch AABB to enclose one placed instance.
 *
 * @param {THREE.InstancedMesh} mesh Dynamic instanced mesh initialized with {@link initMirrorBounds}.
 * @param {number} x World X in metres.
 * @param {number} y Ground Y in metres.
 * @param {number} z World Z in metres.
 * @param {number} pad Horizontal half-extent in metres.
 * @param {number} height Top height above `y` in metres.
 */
export function growMirrorBounds(mesh, x, y, z, pad, height) {
  const bounds = mesh.userData._box;
  if (x - pad < bounds[0]) bounds[0] = x - pad;
  if (x + pad > bounds[1]) bounds[1] = x + pad;
  if (y - 0.5 < bounds[2]) bounds[2] = y - 0.5;
  if (y + height > bounds[3]) bounds[3] = y + height;
  if (z - pad < bounds[4]) bounds[4] = z - pad;
  if (z + pad > bounds[5]) bounds[5] = z + pad;
}

/**
 * Shows a dynamic instanced mesh only while it holds instances, and sends the card just the matrices and colours of the
 * instances placed this frame rather than the whole buffers.
 *
 * @param {THREE.InstancedMesh} mesh Dynamic instanced mesh with an `instanceColor` attribute.
 */
export function sendPlacedInstances(mesh) {
  const count = mesh.count;
  mesh.visible = count > 0;
  if (!count) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceColor.clearUpdateRanges();
  mesh.instanceColor.addUpdateRange(0, count * 3);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}

/**
 * Commits a dynamic instanced mesh's `mirrorBounds` sphere and partial matrix/color GPU upload ranges.
 *
 * @param {THREE.InstancedMesh} mesh Dynamic instanced mesh initialized with {@link initMirrorBounds}.
 */
export function flushMirrorBounds(mesh) {
  const bounds = mesh.userData.mirrorBounds,
    box = mesh.userData._box;
  sendPlacedInstances(mesh);
  if (mesh.count && box[1] >= box[0]) {
    const cx = (box[0] + box[1]) * 0.5,
      cy = (box[2] + box[3]) * 0.5,
      cz = (box[4] + box[5]) * 0.5;
    bounds.center.set(cx, cy, cz);
    bounds.radius = Math.hypot(box[1] - cx, box[3] - cy, box[5] - cz);
  } else {
    bounds.radius = -1;
  }
}
