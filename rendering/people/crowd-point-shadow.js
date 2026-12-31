/**
 * Keeps a crowd out of the lamp shadows it cannot fall into, which would otherwise draw every figure six times.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { CROWD_BONES } from '../../geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';

const projection = new THREE.Matrix4();
const frustum = new THREE.Frustum();
const point = new THREE.Vector3();

// Every proxy vertex blends one or two bones. Bound each transformed rest sphere by the
// matrix's Frobenius norm and the translation, so folded limbs, scales and outstretched
// equipment are included. A convex blend stays inside the same sphere.
function poseRadius(data, row, rest) {
  let stretch = 0,
    shift = 0;
  const start = row * CROWD_POSE_WIDTH * 4;
  for (let i = start; i < start + CROWD_BONES * 12; i += 12) {
    let norm = 0,
      move = 0;
    for (let j = i; j < i + 12; j += 4) {
      norm += data[j] ** 2 + data[j + 1] ** 2 + data[j + 2] ** 2;
      move += data[j + 3] ** 2;
    }
    stretch = Math.max(stretch, norm);
    shift = Math.max(shift, move);
  }
  return rest * Math.sqrt(stretch) + Math.sqrt(shift);
}

// How far a body's points reach from its middle, measured once for all crowds that wear it: a second crowd is often made of a body the
// first has drawn already, and the page has let go of its points by then. A body first met without them is never left out of a shadow.
const reaches = new WeakMap();
function reachOf({ attributes: { position } }) {
  if (reaches.has(position)) return reaches.get(position);
  if (!position.array) return Infinity;
  let far = 0;
  for (let i = 0; i < position.count; i++) far = Math.max(far, point.fromBufferAttribute(position, i).lengthSq());
  reaches.set(position, Math.sqrt(far));
  return reaches.get(position);
}

/**
 * Cull a shadow proxy only if the entire posed batch misses a point light's current face.
 * The six faces share a single box, built on demand once per matrix upload.
 * @param {THREE.InstancedMesh} mesh The shadow proxy with independent pose rows.
 * @param {{value: THREE.DataTexture}} poses The live bone texture, including any growth.
 */
export function boundPointCasters(mesh, poses) {
  const rest = reachOf(mesh.geometry);
  if (rest === Infinity) return;
  const box = new THREE.Box3();
  let last,
    version,
    hidden = 0;
  mesh.onBeforeShadow = function (renderer, object, camera, view, geometry, material) {
    if (!material.isMeshDistanceMaterial || !this.count) return;
    const matrices = this.instanceMatrix;
    if (last !== matrices || version !== matrices.version) {
      const rows = geometry.attributes.aCrowdRows.array;
      const data = poses.value.image.data;
      const a = matrices.array;
      box.makeEmpty();
      let pad = 0;
      for (let i = 0; i < this.count; i++) {
        const k = i * 16;
        box.expandByPoint(point.fromArray(a, k + 12));
        // placeAt uses uniform scale.
        const scale = Math.sqrt(a[k] ** 2 + a[k + 1] ** 2 + a[k + 2] ** 2);
        pad = Math.max(pad, scale * poseRadius(data, rows[i * 2], rest));
      }
      box.expandByScalar(pad + 0.01);
      last = matrices;
      version = matrices.version;
    }
    projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse).multiply(this.matrixWorld);
    if (!frustum.setFromProjectionMatrix(projection).intersectsBox(box)) {
      hidden = this.count;
      this.count = 0;
    }
  };
  mesh.onAfterShadow = function () {
    if (hidden) {
      this.count = hidden;
      hidden = 0;
    }
  };
}
