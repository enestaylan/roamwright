/**
 * The bounds of an instanced mesh, read straight from its instance matrices: the same box and sphere, to the bit, as
 * Three.js's `InstancedMesh.computeBoundingBox` and `computeBoundingSphere`, without copying each instance's matrix into a
 * `Matrix4` and each corner into a `Vector3` (a far batch of tens of thousands of copies held its builder's task 10-20 ms
 * over Three's loops).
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
  const row = (o, w) => {
    const ax0 = a[o] * x0,
      ax1 = a[o] * x1,
      ay0 = a[o + 4] * y0,
      ay1 = a[o + 4] * y1,
      az0 = a[o + 8] * z0,
      az1 = a[o + 8] * z1,
      t = a[o + 12];
    let lo = Infinity,
      hi = -Infinity;
    for (let c = 0; c < 8; c++) {
      const v = ((c & 4 ? ax1 : ax0) + (c & 2 ? ay1 : ay0) + (c & 1 ? az1 : az0) + t) * w;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    rowLo = lo;
    rowHi = hi;
  };
  let rowLo = 0,
    rowHi = 0;
  for (let i = 0, o = 0; i < mesh.count; i++, o += 16) {
    if (a[o + 3] !== 0 || a[o + 7] !== 0 || a[o + 11] !== 0 || a[o + 15] !== 1) {
      // a projective instance: each corner divided by its own w
      for (let c = 0; c < 8; c++) {
        const x = c & 4 ? x1 : x0,
          y = c & 2 ? y1 : y0,
          z = c & 1 ? z1 : z0,
          w = 1 / (a[o + 3] * x + a[o + 7] * y + a[o + 11] * z + a[o + 15]),
          px = (a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12]) * w,
          py = (a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13]) * w,
          pz = (a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14]) * w;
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
    row(o, 1);
    minX = Math.min(minX, rowLo);
    maxX = Math.max(maxX, rowHi);
    row(o + 1, 1);
    minY = Math.min(minY, rowLo);
    maxY = Math.max(maxY, rowHi);
    row(o + 2, 1);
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
    r = -1;
  // grows the sphere (cx, cy, cz, r) to hold the point, as Sphere.expandByPoint does
  const expand = (px, py, pz) => {
    const dx = px - cx,
      dy = py - cy,
      dz = pz - cz,
      lengthSq = dx * dx + dy * dy + dz * dz;
    if (lengthSq > r * r) {
      const length = Math.sqrt(lengthSq),
        delta = (length - r) * 0.5,
        s = delta / length;
      cx += dx * s;
      cy += dy * s;
      cz += dz * s;
      r += delta;
    }
  };
  for (let i = 0, o = 0; i < mesh.count; i++, o += 16) {
    const w = 1 / (a[o + 3] * x + a[o + 7] * y + a[o + 11] * z + a[o + 15]),
      sx = (a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12]) * w,
      sy = (a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13]) * w,
      sz = (a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14]) * w,
      scale = Math.sqrt(
        Math.max(
          a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2],
          a[o + 4] * a[o + 4] + a[o + 5] * a[o + 5] + a[o + 6] * a[o + 6],
          a[o + 8] * a[o + 8] + a[o + 9] * a[o + 9] + a[o + 10] * a[o + 10],
        ),
      ),
      sr = from.radius * scale;
    if (sr < 0) continue;
    if (r < 0) {
      cx = sx;
      cy = sy;
      cz = sz;
      r = sr;
    } else if (cx === sx && cy === sy && cz === sz) r = Math.max(r, sr);
    else {
      // the far side of the instance's sphere from the centre so far, and its near side, as Sphere.union takes them
      let vx = sx - cx,
        vy = sy - cy,
        vz = sz - cz;
      const k = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1);
      vx = vx * k * sr;
      vy = vy * k * sr;
      vz = vz * k * sr;
      expand(sx + vx, sy + vy, sz + vz);
      expand(sx - vx, sy - vy, sz - vz);
    }
  }
  sphere.center.set(cx, cy, cz);
  sphere.radius = r;
  return sphere;
}
