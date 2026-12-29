/**
 * Screen-space triangle density for the opt-in vertex probe. The arithmetic is kept apart from the material trials so its
 * projected-area definition can be tested without a renderer.
 *
 * ```js
 * const row = projectTriangleDensity(new THREE.Mesh(geometry, material), camera, { width: 1280, height: 720 });
 * ```
 *
 * @level page
 * @need how many of a mesh's triangles are smaller than a pixel
 * @module
 */

import * as THREE from 'three';
import { meshGroupName, meshWeight } from './perf-probe-meshes.js';

const _centre = new THREE.Vector3();

/**
 * Records which candidate meshes Three actually submits for one held main camera. Nearby visibility alone is not a draw list:
 * several large meshes behind the camera are already culled by their bounds and must not be charged to the frame.
 *
 * @param {THREE.WebGLRenderer} renderer Active renderer.
 * @param {THREE.Camera} camera Main camera; shadow and other passes use different camera objects.
 * @param {(ms: number) => Promise<void>} wait Yield helper; 100 ms admits several ordinary frames.
 * @returns {Promise<Set<THREE.Mesh>>} Objects submitted to the main camera while observed.
 */
export async function captureMainPassMeshes(renderer, camera, wait) {
  const drawn = new Set(),
    original = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (view, scene, geometry, material, object, group) {
    if (view === camera) drawn.add(object);
    return original.call(this, view, scene, geometry, material, object, group);
  };
  try {
    await wait(100);
  } finally {
    renderer.renderBufferDirect = original;
  }
  return drawn;
}

/**
 * A readable, unique census identity. Object and geometry ids distinguish repeated unnamed instances within one page visit;
 * the ancestor names and material group connect the row back to its builder.
 *
 * @param {THREE.Mesh} mesh
 * @param {number} ordinal Zero-based row number, stable in the census's input order.
 * @returns {string}
 */
export function meshCensusName(mesh, ordinal) {
  const ancestors = [];
  for (let object = mesh; object; object = object.parent) if (object.name) ancestors.unshift(object.name);
  const path = ancestors.join('/') || meshGroupName(mesh);
  return `#${ordinal} ${path} (${mesh.type} object ${mesh.id}, geometry ${mesh.geometry.id}, ${meshGroupName(mesh)})`;
}

function scratchFor(scratch, corners) {
  const own = scratch ?? { matrix: new THREE.Matrix4(), points: new Float64Array(0) };
  if (own.points.length < corners * 4) own.points = new Float64Array(corners * 4);
  return own;
}

function readableAttribute(attribute, renderer, itemSize) {
  if (!attribute) return null;
  if (attribute.isGLBufferAttribute) {
    if (!renderer) throw new TypeError('A GPU-only attribute needs the renderer for the opt-in density readback');
    const gl = renderer.getContext(),
      types = {
        [gl.BYTE]: Int8Array,
        [gl.UNSIGNED_BYTE]: Uint8Array,
        [gl.SHORT]: Int16Array,
        [gl.UNSIGNED_SHORT]: Uint16Array,
        [gl.INT]: Int32Array,
        [gl.UNSIGNED_INT]: Uint32Array,
        [gl.FLOAT]: Float32Array,
      },
      ArrayType = types[attribute.type];
    if (!ArrayType) throw new TypeError(`Unsupported GPU attribute type ${attribute.type}`);
    const array = new ArrayType(attribute.count * attribute.itemSize),
      previous = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    try {
      gl.bindBuffer(gl.ARRAY_BUFFER, attribute.buffer);
      gl.getBufferSubData(gl.ARRAY_BUFFER, 0, array);
    } finally {
      gl.bindBuffer(gl.ARRAY_BUFFER, previous);
    }
    return new THREE.BufferAttribute(array, attribute.itemSize, attribute.normalized);
  }
  if (typeof attribute.getX === 'function') {
    if (attribute.array === null) throw new TypeError('The density census needs source arrays retained before their first upload');
    return attribute;
  }
  if (Array.isArray(attribute) || ArrayBuffer.isView(attribute)) return new THREE.BufferAttribute(attribute, itemSize);
  throw new TypeError('The density census cannot read this geometry attribute');
}

/**
 * Projects one uninstanced mesh into a camera and counts its on-screen triangles smaller than one pixel. Triangle size is
 * absolute projected area in drawing-buffer pixels; a triangle crossing the near plane is counted as `clipped`, not assigned
 * a misleading projected area. Skinned meshes use their held skeleton and morph pose. Screen bounds are intersected with the viewport, so nearby but off-camera geometry reads zero.
 *
 * @param {THREE.Mesh} mesh Mesh whose current draw range and world transform are measured.
 * @param {THREE.Camera} camera Camera with current `projectionMatrix` and `matrixWorldInverse`.
 * @param {object} options
 * @param {number} options.width Drawing-buffer width in pixels.
 * @param {number} options.height Drawing-buffer height in pixels.
 * @param {{ matrix: THREE.Matrix4, points: Float64Array }} [options.scratch] Reusable projection storage, retained only by the caller.
 * @param {THREE.WebGLRenderer} [options.renderer] Used only to read GPU-only attributes once for this opt-in census.
 * @returns {{ triangles: number, onScreen: number, subpixel: number, clipped: number, width: number, height: number,
 *   distance: number | null, centre: number[] | null }} `distance` is from the camera to the transformed bounding-sphere centre.
 */
export function projectTriangleDensity(mesh, camera, { width, height, scratch = null, renderer = null }) {
  const geometry = mesh.geometry,
    position = readableAttribute(geometry.getAttribute('position'), renderer, 3),
    corners = position?.count ?? 0,
    own = scratchFor(scratch, corners),
    points = own.points,
    matrix = own.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements,
    index = readableAttribute(geometry.index, renderer, 1),
    range = geometry.drawRange,
    start = Math.max(0, range.start),
    end = Math.min(start + range.count, index ? index.count : corners);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const posed = new THREE.Vector3(),
    replaced = [];
  if (mesh.isSkinnedMesh) {
    // getVertexPosition applies the held skeleton and morphs, but it reads the geometry's current attributes. GPU-only
    // attributes are swapped in for this synchronous loop and restored before the page can draw again.
    for (const [name, itemSize] of [
      ['position', 3],
      ['skinIndex', 4],
      ['skinWeight', 4],
    ]) {
      const original = geometry.getAttribute(name),
        readable = name === 'position' ? position : readableAttribute(original, renderer, itemSize);
      if (original !== readable) {
        geometry.setAttribute(name, readable);
        replaced.push([name, original]);
      }
    }
  }
  let x, y, z;
  try {
    for (let at = 0; at < corners; at++) {
      if (mesh.isSkinnedMesh) {
        mesh.getVertexPosition(at, posed);
        x = posed.x;
        y = posed.y;
        z = posed.z;
      } else {
        x = position.getX(at);
        y = position.getY(at);
        z = position.getZ(at);
      }
      const clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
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
  } finally {
    for (const [name, attribute] of replaced) geometry.setAttribute(name, attribute);
  }
  let onScreen = 0,
    subpixel = 0,
    clipped = 0;
  for (let at = start; at + 2 < end; at += 3) {
    const cornerA = (index ? index.getX(at) : at) * 4,
      cornerB = (index ? index.getX(at + 1) : at + 1) * 4,
      cornerC = (index ? index.getX(at + 2) : at + 2) * 4;
    if (points[cornerA + 3] <= 0 || points[cornerB + 3] <= 0 || points[cornerC + 3] <= 0) {
      clipped++;
      continue;
    }
    const ax = points[cornerA],
      ay = points[cornerA + 1],
      bx = points[cornerB],
      by = points[cornerB + 1],
      cx = points[cornerC],
      cy = points[cornerC + 1],
      az = points[cornerA + 2],
      bz = points[cornerB + 2],
      cz = points[cornerC + 2];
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
  let distance = null,
    centre = null;
  if (geometry.boundingSphere) {
    _centre.copy(geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
    distance = _centre.distanceTo(camera.position);
    centre = [_centre.x, _centre.y, _centre.z];
  }
  return {
    triangles: meshWeight(mesh).triangles,
    onScreen,
    subpixel,
    clipped,
    width: Math.max(0, Math.min(maxX, width) - Math.max(minX, 0)),
    height: Math.max(0, Math.min(maxY, height) - Math.max(minY, 0)),
    distance,
    centre,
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
 * @param {THREE.WebGLRenderer} [options.renderer] Renderer for one-time GPU-only attribute readback.
 * @param {Set<THREE.Mesh>} [options.drawn] Meshes actually submitted to this camera, when a draw-list capture was made.
 * @param {number} [options.yieldMs=0] Delay between meshes; the page probe uses 60 ms to stay under its log rate limit.
 * @returns {Promise<{ rows: Array<ReturnType<typeof projectTriangleDensity> & { drawn: boolean | null }>,
 *   totals: ReturnType<typeof projectTriangleDensity>, drawnTotals: ReturnType<typeof projectTriangleDensity> }>}
 */
export async function measureTriangleDensity(
  meshes,
  camera,
  width,
  height,
  { tell = () => {}, wait = async () => {}, renderer = null, drawn = null, yieldMs = 0 } = {},
) {
  const scratch = { matrix: new THREE.Matrix4(), points: new Float64Array(0) },
    rows = [],
    totals = { triangles: 0, onScreen: 0, subpixel: 0, clipped: 0, width: 0, height: 0 },
    drawnTotals = { triangles: 0, onScreen: 0, subpixel: 0, clipped: 0, width: 0, height: 0 };
  for (const mesh of meshes) {
    const row = projectTriangleDensity(mesh, camera, { width, height, scratch, renderer });
    row.drawn = drawn ? drawn.has(mesh) : null;
    rows.push(row);
    for (const target of row.drawn ? [totals, drawnTotals] : [totals]) {
      target.triangles += row.triangles;
      target.onScreen += row.onScreen;
      target.subpixel += row.subpixel;
      target.clipped += row.clipped;
    }
    tell(mesh, row);
    await wait(yieldMs);
  }
  return { rows, totals, drawnTotals };
}
