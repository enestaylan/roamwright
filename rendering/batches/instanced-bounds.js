/**
 * The bounds of an instanced mesh, read straight from its instance matrices: the same box and sphere, to the bit, as
 * Three.js's `InstancedMesh.computeBoundingBox` and `computeBoundingSphere`, without copying each instance's matrix into a
 * `Matrix4` and each corner into a `Vector3` (a far batch of tens of thousands of copies held its builder's task 10-20 ms
 * over Three's loops).
 *
 * ```js
 * const stones = new THREE.InstancedMesh(geometry, material, 2);
 * for (const i of [0, 1]) stones.setMatrixAt(i, new THREE.Matrix4().setPosition(6 * i, 0, 0));
 * const { min, max } = computeInstancedBox(stones);
 * ```
 *
 * @level matter
 * @need how much room many copies of one thing take together
 * @module
 */

import * as THREE from 'three';

/**
 * Sets `mesh.boundingBox` to the box of its first `mesh.count` instances of its geometry's box (computed first when absent).
 *
 * @param {THREE.InstancedMesh} mesh
 * @returns {THREE.Box3} `mesh.boundingBox`.
 */
export function computeInstancedBox(mesh) {
  const geometry = mesh.geometry;
  if (geometry.boundingBox === null) geometry.computeBoundingBox();
  const box = (mesh.boundingBox ??= new THREE.Box3()).makeEmpty();
  const from = geometry.boundingBox;
  if (from.isEmpty()) return box;
  const a = mesh.instanceMatrix.array,
    { x: x0, y: y0, z: z0 } = from.min,
    { x: x1, y: y1, z: z1 } = from.max;
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  // one row of the matrix taken over the eight corners, its products formed once and summed as Vector3.applyMatrix4 sums them
  const row = (offset, scale) => {
    const ax0 = a[offset] * x0,
      ax1 = a[offset] * x1,
      ay0 = a[offset + 4] * y0,
      ay1 = a[offset + 4] * y1,
      az0 = a[offset + 8] * z0,
      az1 = a[offset + 8] * z1,
      t = a[offset + 12];
    let low = Infinity,
      high = -Infinity;
    for (let c = 0; c < 8; c++) {
      const v = ((c & 4 ? ax1 : ax0) + (c & 2 ? ay1 : ay0) + (c & 1 ? az1 : az0) + t) * scale;
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    rowLo = low;
    rowHi = high;
  };
  let rowLo = 0,
    rowHi = 0;
  for (let i = 0, offset = 0; i < mesh.count; i++, offset += 16) {
    if (a[offset + 3] !== 0 || a[offset + 7] !== 0 || a[offset + 11] !== 0 || a[offset + 15] !== 1) {
      // a projective instance: each corner divided by its own w
      for (let corner = 0; corner < 8; corner++) {
        const x = corner & 4 ? x1 : x0,
          y = corner & 2 ? y1 : y0,
          z = corner & 1 ? z1 : z0,
          w = 1 / (a[offset + 3] * x + a[offset + 7] * y + a[offset + 11] * z + a[offset + 15]),
          px = (a[offset] * x + a[offset + 4] * y + a[offset + 8] * z + a[offset + 12]) * w,
          py = (a[offset + 1] * x + a[offset + 5] * y + a[offset + 9] * z + a[offset + 13]) * w,
          pz = (a[offset + 2] * x + a[offset + 6] * y + a[offset + 10] * z + a[offset + 14]) * w;
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        minZ = Math.min(minZ, pz);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
        maxZ = Math.max(maxZ, pz);
      }
      continue;
    }
    // an affine instance: w is 1 at every corner
    row(offset, 1);
    minX = Math.min(minX, rowLo);
    maxX = Math.max(maxX, rowHi);
    row(offset + 1, 1);
    minY = Math.min(minY, rowLo);
    maxY = Math.max(maxY, rowHi);
    row(offset + 2, 1);
    minZ = Math.min(minZ, rowLo);
    maxZ = Math.max(maxZ, rowHi);
  }
  if (mesh.count > 0) {
    box.min.set(minX, minY, minZ);
    box.max.set(maxX, maxY, maxZ);
  }
  return box;
}

/**
 * Sets `mesh.boundingSphere` to the union, in instance order, of its first `mesh.count` instances of its geometry's sphere
 * (computed first when absent), each carried and grown as `Sphere.applyMatrix4` and `Sphere.union` do.
 *
 * @param {THREE.InstancedMesh} mesh
 * @returns {THREE.Sphere} `mesh.boundingSphere`.
 */
export function computeInstancedSphere(mesh) {
  const geometry = mesh.geometry;
  if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
  const sphere = (mesh.boundingSphere ??= new THREE.Sphere()).makeEmpty();
  const from = geometry.boundingSphere;
  if (from.isEmpty()) return sphere;
  const a = mesh.instanceMatrix.array,
    { x, y, z } = from.center;
  let cx = 0,
    cy = 0,
    cz = 0,
    radius = -1;
  // grows the sphere (cx, cy, cz, r) to hold the point, as Sphere.expandByPoint does
  const expand = (px, py, pz) => {
    const dx = px - cx,
      dy = py - cy,
      dz = pz - cz,
      lengthSq = dx * dx + dy * dy + dz * dz;
    if (lengthSq > radius * radius) {
      const length = Math.sqrt(lengthSq),
        delta = (length - radius) * 0.5,
        s = delta / length;
      cx += dx * s;
      cy += dy * s;
      cz += dz * s;
      radius += delta;
    }
  };
  for (let i = 0, offset = 0; i < mesh.count; i++, offset += 16) {
    const w = 1 / (a[offset + 3] * x + a[offset + 7] * y + a[offset + 11] * z + a[offset + 15]),
      sx = (a[offset] * x + a[offset + 4] * y + a[offset + 8] * z + a[offset + 12]) * w,
      sy = (a[offset + 1] * x + a[offset + 5] * y + a[offset + 9] * z + a[offset + 13]) * w,
      sz = (a[offset + 2] * x + a[offset + 6] * y + a[offset + 10] * z + a[offset + 14]) * w,
      scale = Math.sqrt(
        Math.max(
          a[offset] * a[offset] + a[offset + 1] * a[offset + 1] + a[offset + 2] * a[offset + 2],
          a[offset + 4] * a[offset + 4] + a[offset + 5] * a[offset + 5] + a[offset + 6] * a[offset + 6],
          a[offset + 8] * a[offset + 8] + a[offset + 9] * a[offset + 9] + a[offset + 10] * a[offset + 10],
        ),
      ),
      reach = from.radius * scale;
    if (reach < 0) continue;
    if (radius < 0) {
      cx = sx;
      cy = sy;
      cz = sz;
      radius = reach;
    } else if (cx === sx && cy === sy && cz === sz) radius = Math.max(radius, reach);
    else {
      // the far side of the instance's sphere from the centre so far, and its near side, as Sphere.union takes them
      let vx = sx - cx,
        vy = sy - cy,
        vz = sz - cz;
      const k = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1);
      vx = vx * k * reach;
      vy = vy * k * reach;
      vz = vz * k * reach;
      expand(sx + vx, sy + vy, sz + vz);
      expand(sx - vx, sy - vy, sz - vz);
    }
  }
  sphere.center.set(cx, cy, cz);
  sphere.radius = radius;
  return sphere;
}
