/**
 * Zero-allocation frustum culling state and sphere tests for `createCellLod` (`rendering/batches/cell-lod.js`).
 * Builds a margin-padded culling frustum from a perspective camera (respecting zoom) so turning or
 * panning brings cells in ahead of the viewport edge, and tracks camera pose so held shots only
 * refresh frustum visibility when the camera actually moves or turns past its margin.
 *
 * ```js
 * const view = createPaddedFrustum(8)(camera); // 8 degrees wider than the picture
 * const isSeen = view.intersectsSphere(new THREE.Sphere(new THREE.Vector3(0, 0, -20), 4));
 * ```
 *
 * @level matter
 * @need to know which parts of a place the camera can see, a little before they come in
 * @module
 */
import * as THREE from 'three';

/** Sphere lies completely outside all frustum planes (no intersection). */
export const FRUSTUM_OUTSIDE = 0;
/** Sphere straddles one or more frustum planes. */
export const FRUSTUM_STRADDLE = 1;
/** Sphere lies completely inside all six frustum planes. */
export const FRUSTUM_INSIDE = 2;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MAX_PADDED_FOV = 160;
const FOV_REFRESH_DEGREES = 2;

/**
 * Reusable scratch state for one cell-LOD instance's frustum culling.
 * @typedef {object} FrustumState
 * @property {THREE.Frustum} frustum - Active culling frustum.
 * @property {THREE.Matrix4} proj - Scratch padded projection matrix.
 * @property {THREE.Matrix4} projScreen - Scratch view-projection matrix.
 * @property {THREE.Vector3} dir - Scratch camera forward direction.
 * @property {THREE.Vector3} lastDir - Camera forward direction at the last frustum build.
 * @property {THREE.Vector3} lastPos - Camera world position at the last frustum build.
 * @property {number} lastFov - Effective vertical FOV (degrees) at the last frustum build.
 * @property {boolean} hasRef - Whether `lastDir` / `lastPos` / `lastFov` hold a valid reference.
 * @property {boolean} active - Whether frustum culling is active for the current update.
 * @property {boolean} needsRefresh - Whether the camera moved/turned/widened past the refit threshold.
 * @property {boolean} frustumOnly - True during a held-shot pan refresh (preserve existing visible tiers).
 * @property {number} shadowRange - Horizontal distance in metres within which shadow casters stay unculled.
 * @property {number} defaultPad - Default instance/cell frustum padding radius in metres.
 */

/**
 * Allocate one reusable frustum-culling scratch state (called once in `createCellLod`).
 * @returns {FrustumState}
 */
export function createFrustumState() {
  return {
    frustum: new THREE.Frustum(),
    proj: new THREE.Matrix4(),
    projScreen: new THREE.Matrix4(),
    dir: new THREE.Vector3(),
    lastDir: new THREE.Vector3(),
    lastPos: new THREE.Vector3(),
    lastFov: 0,
    hasRef: false,
    active: false,
    needsRefresh: false,
    frustumOnly: false,
    shadowRange: 0,
    defaultPad: 16,
  };
}

/**
 * Clear the cached camera reference so the next update rebuilds its frustum.
 * @param {FrustumState} state
 */
export function resetFrustumState(state) {
  state.hasRef = false;
}

/**
 * Effective vertical field of view in degrees, accounting for `camera.zoom`.
 * @param {THREE.PerspectiveCamera} camera
 * @returns {number}
 */
function effectiveVerticalFov(camera) {
  const fov = camera.fov > 0 ? camera.fov : 60;
  const zoom = camera.zoom > 0 ? camera.zoom : 1;
  if (zoom === 1) return fov;
  return 2 * Math.atan(Math.tan(fov * 0.5 * DEG_TO_RAD) / zoom) * RAD_TO_DEG;
}

/**
 * Write a perspective projection matrix widened by `marginDeg` degrees into `out`.
 * @param {THREE.PerspectiveCamera} camera
 * @param {number} marginDeg
 * @param {THREE.Matrix4} out
 */
function buildPaddedProjection(camera, marginDeg, out) {
  if (!(marginDeg > 0) || !camera.isPerspectiveCamera) {
    out.copy(camera.projectionMatrix);
    return;
  }
  const paddedFov = Math.min(MAX_PADDED_FOV, effectiveVerticalFov(camera) + marginDeg);
  const near = camera.near > 0 ? camera.near : 0.1;
  const far = camera.far > near ? camera.far : near + 10000;
  const top = near * Math.tan(paddedFov * 0.5 * DEG_TO_RAD);
  const right = top * (camera.aspect > 0 ? camera.aspect : 1);
  out.makePerspective(-right, right, top, -top, near, far);
}

/**
 * Create a reusable zero-allocation updater that builds a margin-padded culling frustum from a perspective camera
 * (respecting `camera.zoom` and calling `camera.updateMatrixWorld()`).
 *
 * @param {number} [marginDeg=8] Degrees added to the camera's effective vertical FOV.
 * @returns {(camera: THREE.PerspectiveCamera) => THREE.Frustum}
 */
export function createPaddedFrustum(marginDeg = 8) {
  const frustum = new THREE.Frustum(),
    proj = new THREE.Matrix4(),
    projScreen = new THREE.Matrix4();
  return camera => {
    camera.updateMatrixWorld();
    buildPaddedProjection(camera, marginDeg, proj);
    projScreen.multiplyMatrices(proj, camera.matrixWorldInverse);
    return frustum.setFromProjectionMatrix(projScreen);
  };
}

/**
 * Prepare `state` for one `createCellLod.update` call from `updateOptions.camera` or `updateOptions.frustum`.
 * When neither is supplied, marks frustum culling inactive with zero allocations.
 *
 * @param {FrustumState} state - Reusable frustum scratch state.
 * @param {import('./cell-lod.js').CellLodState} lod - Level-of-detail state with default margin/pad/refit settings.
 * @param {object} [updateOptions] - Per-update options passed to `lod.update`.
 * @param {boolean} held - True when `holdHandover` is set and a previous snapshot exists.
 */
export function prepareFrustum(state, lod, updateOptions, held) {
  const camera = updateOptions?.camera ?? null;
  const explicit = updateOptions?.frustum ?? null;
  state.shadowRange = updateOptions?.shadowRange > 0 ? updateOptions.shadowRange : 0;
  if (!camera && !explicit) {
    state.active = false;
    state.needsRefresh = false;
    state.frustumOnly = false;
    return;
  }
  state.active = true;
  state.defaultPad = updateOptions.frustumPad ?? lod.frustumPad;

  if (explicit) {
    const src = explicit.planes;
    const dst = state.frustum.planes;
    for (let i = 0; i < 6; i++) dst[i].copy(src[i]);
    state.needsRefresh = true;
    state.frustumOnly = held;
    return;
  }

  const effFov = effectiveVerticalFov(camera);
  state.dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const needsRefresh =
    !state.hasRef ||
    state.dir.dot(state.lastDir) < lod.frustumRefitCos ||
    camera.position.distanceToSquared(state.lastPos) > lod.frustumRefitMetresSq ||
    effFov > state.lastFov + FOV_REFRESH_DEGREES;
  state.needsRefresh = needsRefresh;
  state.frustumOnly = held;

  if (held && !needsRefresh) return;

  const margin = updateOptions.frustumMargin ?? lod.frustumMargin;
  camera.updateMatrixWorld();
  buildPaddedProjection(camera, margin, state.proj);
  state.projScreen.multiplyMatrices(state.proj, camera.matrixWorldInverse);
  state.frustum.setFromProjectionMatrix(state.projScreen);
  state.lastDir.copy(state.dir);
  state.lastPos.copy(camera.position);
  state.lastFov = effFov;
  state.hasRef = true;
}

/**
 * Classify a sphere `(x, y, z, radius)` against a frustum without allocating.
 *
 * @param {THREE.Frustum} frustum
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} radius
 * @returns {0 | 1 | 2} `FRUSTUM_OUTSIDE`, `FRUSTUM_STRADDLE`, or `FRUSTUM_INSIDE`.
 */
export function testSphere(frustum, x, y, z, radius) {
  const planes = frustum.planes;
  let allInside = true;
  for (let i = 0; i < 6; i++) {
    const plane = planes[i];
    const normal = plane.normal;
    const distance = normal.x * x + normal.y * y + normal.z * z + plane.constant;
    if (distance < -radius) return FRUSTUM_OUTSIDE;
    if (distance < radius) allInside = false;
  }
  return allInside ? FRUSTUM_INSIDE : FRUSTUM_STRADDLE;
}

/**
 * Fast intersection test of a sphere `(x, y, z, radius)` against a frustum without allocating.
 *
 * @param {THREE.Frustum} frustum
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} radius
 * @returns {boolean}
 */
export function intersectsSphere(frustum, x, y, z, radius) {
  const planes = frustum.planes;
  for (let i = 0; i < 6; i++) {
    const plane = planes[i];
    const normal = plane.normal;
    if (normal.x * x + normal.y * y + normal.z * z + plane.constant < -radius) return false;
  }
  return true;
}
