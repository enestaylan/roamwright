// Screen-space triangle density for the opt-in vertex probe. The arithmetic is kept apart from the material trials so its
// projected-area definition can be tested without a renderer.
import * as THREE from 'three';
import { meshWeight } from './perf-probe-meshes.js';

function scratchFor(scratch, corners) {
  const own = scratch ?? { matrix: new THREE.Matrix4(), points: new Float64Array(0) };
  if (own.points.length < corners * 4) own.points = new Float64Array(corners * 4);
  return own;
}

/**
 * Projects one uninstanced mesh into a camera and counts its on-screen triangles smaller than one pixel. Triangle size is
 * absolute projected area in drawing-buffer pixels; a triangle crossing the near plane is counted as `clipped`, not assigned
 * a misleading projected area. Screen bounds are intersected with the viewport, so nearby but off-camera geometry reads zero.
 *
 * @param {THREE.Mesh} mesh Mesh whose current draw range and world transform are measured.
 * @param {THREE.Camera} camera Camera with current `projectionMatrix` and `matrixWorldInverse`.
 * @param {number} width Drawing-buffer width in pixels.
 * @param {number} height Drawing-buffer height in pixels.
 * @param {{ matrix: THREE.Matrix4, points: Float64Array }} [scratch] Reusable projection storage, retained only by the caller.
 * @returns {{ triangles: number, onScreen: number, subpixel: number, clipped: number, width: number, height: number }}
 */
export function projectTriangleDensity(mesh, camera, width, height, scratch = null) {
  const geometry = mesh.geometry,
    position = geometry.getAttribute('position'),
    corners = position?.count ?? 0,
    own = scratchFor(scratch, corners),
    points = own.points,
    matrix = own.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements,
    index = geometry.index,
    range = geometry.drawRange,
    start = Math.max(0, range.start),
    end = Math.min(start + range.count, index ? index.count : corners);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let at = 0; at < corners; at++) {
    const x = position.getX(at),
      y = position.getY(at),
      z = position.getZ(at),
      clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
      clipY = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
      clipZ = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
      w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15],
      offset = at * 4;
    points[offset + 3] = w;
    if (w <= 0) continue;
    const sx = (clipX / w + 1) * width * 0.5,
      sy = (clipY / w + 1) * height * 0.5;
    points[offset] = sx;
    points[offset + 1] = sy;
    points[offset + 2] = clipZ / w;
    minX = Math.min(minX, sx);
    minY = Math.min(minY, sy);
    maxX = Math.max(maxX, sx);
    maxY = Math.max(maxY, sy);
  }
  let onScreen = 0,
    subpixel = 0,
    clipped = 0;
  for (let at = start; at + 2 < end; at += 3) {
    const a = (index ? index.getX(at) : at) * 4,
      b = (index ? index.getX(at + 1) : at + 1) * 4,
      c = (index ? index.getX(at + 2) : at + 2) * 4;
    if (points[a + 3] <= 0 || points[b + 3] <= 0 || points[c + 3] <= 0) {
      clipped++;
      continue;
    }
    const ax = points[a],
      ay = points[a + 1],
      bx = points[b],
      by = points[b + 1],
      cx = points[c],
      cy = points[c + 1],
      az = points[a + 2],
      bz = points[b + 2],
      cz = points[c + 2];
    if (
      Math.max(ax, bx, cx) < 0 ||
      Math.min(ax, bx, cx) > width ||
      Math.max(ay, by, cy) < 0 ||
      Math.min(ay, by, cy) > height ||
      Math.max(az, bz, cz) < -1 ||
      Math.min(az, bz, cz) > 1
    )
      continue;
    onScreen++;
    const area = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) * 0.5;
    if (area < 1) subpixel++;
  }
  return {
    triangles: meshWeight(mesh).triangles,
    onScreen,
    subpixel,
    clipped,
    width: Math.max(0, Math.min(maxX, width) - Math.max(minX, 0)),
    height: Math.max(0, Math.min(maxY, height) - Math.max(minY, 0)),
  };
}

/**
 * Measures every mesh with reusable projection storage, yielding between meshes so a large opt-in census does not hold one
 * long frame. `tell` receives one row per mesh in input order.
 *
 * @param {THREE.Mesh[]} meshes Uninstanced meshes to measure.
 * @param {THREE.Camera} camera Held camera.
 * @param {number} width Drawing-buffer width in pixels.
 * @param {number} height Drawing-buffer height in pixels.
 * @param {object} [options]
 * @param {(mesh: THREE.Mesh, row: ReturnType<typeof projectTriangleDensity>) => void} [options.tell] Row callback.
 * @param {(ms: number) => Promise<void>} [options.wait] Yield helper.
 * @returns {Promise<{ rows: ReturnType<typeof projectTriangleDensity>[], totals: ReturnType<typeof projectTriangleDensity> }>}
 */
export async function measureTriangleDensity(meshes, camera, width, height, { tell = () => {}, wait = async () => {} } = {}) {
  const scratch = { matrix: new THREE.Matrix4(), points: new Float64Array(0) },
    rows = [],
    totals = { triangles: 0, onScreen: 0, subpixel: 0, clipped: 0, width: 0, height: 0 };
  for (const mesh of meshes) {
    const row = projectTriangleDensity(mesh, camera, width, height, scratch);
    rows.push(row);
    totals.triangles += row.triangles;
    totals.onScreen += row.onScreen;
    totals.subpixel += row.subpixel;
    totals.clipped += row.clipped;
    tell(mesh, row);
    await wait(0);
  }
  return { rows, totals };
}
