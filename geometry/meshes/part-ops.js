/**
 * Typed-array part operations shared with GeometryBuilder: four-byte GPU padding and per-triangle flat face normals.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 * import { flatNormals } from 'roamwright/geometry/meshes/part-ops.js';
 *
 * const builder = new GeometryBuilder();
 * builder.box(0, 0.5, 0, 1, 1, 1, [0.2, 0.2, 0.22]);
 * const stone = geometryOf(flatNormals(builder.parts()));
 * ```
 *
 * @level matter
 * @need a cut stone whose every face catches the light on its own
 * @module
 */

const PART_ATTRIBUTES = { position: 3, normal: 3, color: 3, aTag: 1, skinIndex: 4, skinWeight: 4 };
const OPAQUE = 255;
const normalByte = component => Math.round(component * 127);

/**
 * Pad `count` three-byte vertex entries into four-byte strides using `fourth` for the added lane.
 *
 * @param {Uint8Array | Int8Array} bytes The entries.
 * @returns {Uint8Array | Int8Array} A new array.
 */
export function padded(bytes, count, fourth) {
  const out = new bytes.constructor((count / 3) * 4);
  for (let i = 0, writeOffset = 0; i < count; i += 3, writeOffset += 4) {
    out[writeOffset] = bytes[i];
    out[writeOffset + 1] = bytes[i + 1];
    out[writeOffset + 2] = bytes[i + 2];
    out[writeOffset + 3] = fourth;
  }
  return out;
}

/**
 * Pad three-byte compact normal and colour arrays in `parts` to four bytes per vertex (opaque alpha 255)
 * so GPU buffers align on four-byte strides (a geometry draws a padded colour as three components: `paddedColour` of geometry-view.js).
 * Already padded or float arrays are returned unchanged.
 *
 * @param {object} parts Typed-array part record from `GB.parts()`.
 * @returns {object}
 */
export function padParts(parts) {
  const count = parts?.position?.length ?? 0;
  if (!count) return parts;
  const padNormal = parts.normal instanceof Int8Array && parts.normal.length === count;
  const padColor = parts.color instanceof Uint8Array && parts.color.length === count;
  if (!padNormal && !padColor) return parts;
  return {
    ...parts,
    normal: padNormal ? padded(parts.normal, count, 0) : parts.normal,
    color: padColor ? padded(parts.color, count, OPAQUE) : parts.color,
  };
}

/**
 * Replace vertex normals in `parts` with per-triangle unit face normals so faceted geometry renders flat without
 * compiling a separate `FLAT_SHADED` shader program. De-indexes indexed parts so adjacent faces never share normals.
 * Supports float normals as well as three- and four-byte compact `Int8Array` normals.
 *
 * @param {object} parts Typed-array part record from `GB.parts()`.
 * @returns {object}
 */
export function flatNormals(parts) {
  const srcPos = parts?.position;
  if (!srcPos?.length) return parts;
  let out = parts;
  if (parts.index) {
    const idx = parts.index,
      nVerts = idx.length,
      srcVerts = srcPos.length / 3;
    out = { ...parts, index: undefined };
    delete out.index;
    for (const name in PART_ATTRIBUTES) {
      const array = parts[name];
      if (!array) continue;
      const stride = array.length / srcVerts,
        expanded = new array.constructor(nVerts * stride);
      for (let i = 0; i < nVerts; i++) {
        const from = idx[i] * stride,
          to = i * stride;
        for (let k = 0; k < stride; k++) expanded[to + k] = array[from + k];
      }
      out[name] = expanded;
    }
  }
  const pos = out.position,
    srcNorm = out.normal;
  if (!srcNorm) return out;
  const verts = pos.length / 3,
    stride = srcNorm.length / verts,
    isByte = srcNorm instanceof Int8Array,
    normals = new srcNorm.constructor(srcNorm.length);
  for (let t = 0; t < verts; t += 3) {
    const p0 = t * 3,
      p1 = p0 + 3,
      p2 = p0 + 6;
    const ax = pos[p1] - pos[p0],
      ay = pos[p1 + 1] - pos[p0 + 1],
      az = pos[p1 + 2] - pos[p0 + 2];
    const bx = pos[p2] - pos[p0],
      by = pos[p2 + 1] - pos[p0 + 1],
      bz = pos[p2 + 2] - pos[p0 + 2];
    let nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    const wx = isByte ? normalByte(nx) : nx,
      wy = isByte ? normalByte(ny) : ny,
      wz = isByte ? normalByte(nz) : nz;
    for (let k = 0; k < 3; k++) {
      const at = (t + k) * stride;
      normals[at] = wx;
      normals[at + 1] = wy;
      normals[at + 2] = wz;
      if (stride === 4) normals[at + 3] = 0;
    }
  }
  return { ...out, normal: normals };
}

/**
 * Replace non-indexed triangle float and byte normals in place with per-triangle unit face normals.
 *
 * @param {Float32Array} positions The triangles' corners.
 * @param {Int8Array} normalBytes The same normals in bytes; changed.
 * @param {number} count How many numbers of them are filled.
 */
export function flattenInPlace(positions, normals, normalBytes, count) {
  for (let i = 0; i + 8 < count; i += 9) {
    const ax = positions[i + 3] - positions[i],
      ay = positions[i + 4] - positions[i + 1],
      az = positions[i + 5] - positions[i + 2];
    const bx = positions[i + 6] - positions[i],
      by = positions[i + 7] - positions[i + 1],
      bz = positions[i + 8] - positions[i + 2];
    let nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    const bxn = normalByte(nx),
      byn = normalByte(ny),
      bzn = normalByte(nz);
    for (let k = 0; k < 9; k += 3) {
      normals[i + k] = nx;
      normals[i + k + 1] = ny;
      normals[i + k + 2] = nz;
      if (!normalBytes) continue;
      normalBytes[i + k] = bxn;
      normalBytes[i + k + 1] = byn;
      normalBytes[i + k + 2] = bzn;
    }
  }
}
