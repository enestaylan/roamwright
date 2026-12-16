/**
 * Three-free typed-array builder for a square of ground and its optional horizon skirt ({@link module:geometry/terrain-extension}):
 * lets Web Workers compute large ground heightfields without loading Three.js, returning transferable typed arrays that match
 * `groundSquareGeometry` and `groundSkirtGeometry` ({@link module:geometry/ground-square}).
 * @module
 */
import { SRGB2LIN } from '../math/color.js';
import { createFarTerrain } from './far-terrain.js';
import { terrainExtension } from './terrain-extension.js';

/** Metres of ground one repeat of the grain coordinates covers. */
export const GROUND_GRAIN_METRES = 9;

/**
 * Shapes vertices [from, to) of a ground laid out flat: each vertex's height from `heightAt(x, z)`, its grain coordinates (x and z
 * over {@link GROUND_GRAIN_METRES}) and its linear colour from `tint(x, z, height)`, given in sRGB 0 to 255.
 * @param {Float32Array} positions Vertex positions [x, y, z, ...]; each y is written.
 * @param {Float32Array} uvs Grain coordinates [u, v, ...], written.
 * @param {Float32Array} colors Linear colours [r, g, b, ...], written.
 * @param {number} from First vertex.
 * @param {number} to One past the last vertex.
 * @param {(x: number, z: number) => number} heightAt Height in metres.
 * @param {(x: number, z: number, height: number) => number[]} tint sRGB colour [r, g, b], 0 to 255 (clamped and floored).
 */
export function shadeGroundPoints(positions, uvs, colors, from, to, heightAt, tint) {
  for (let v = from; v < to; v++) {
    const i = v * 3,
      k = v * 2,
      x = positions[i],
      z = positions[i + 2],
      h = heightAt(x, z),
      c = tint(x, z, h);
    positions[i + 1] = h;
    uvs[k] = x / GROUND_GRAIN_METRES;
    uvs[k + 1] = z / GROUND_GRAIN_METRES;
    colors[i] = SRGB2LIN[Math.max(0, Math.min(255, c[0] | 0))];
    colors[i + 1] = SRGB2LIN[Math.max(0, Math.min(255, c[1] | 0))];
    colors[i + 2] = SRGB2LIN[Math.max(0, Math.min(255, c[2] | 0))];
  }
}

// Area-weighted unit vertex normals on flat position and index arrays (matching Three's `computeVertexNormals`).
function computeNormalsFlat(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3,
      cbx = positions[c] - positions[b],
      cby = positions[c + 1] - positions[b + 1],
      cbz = positions[c + 2] - positions[b + 2],
      abx = positions[a] - positions[b],
      aby = positions[a + 1] - positions[b + 1],
      abz = positions[a + 2] - positions[b + 2],
      nx = cby * abz - cbz * aby,
      ny = cbz * abx - cbx * abz,
      nz = cbx * aby - cby * abx;
    normals[a] += nx;
    normals[a + 1] += ny;
    normals[a + 2] += nz;
    normals[b] += nx;
    normals[b + 1] += ny;
    normals[b + 2] += nz;
    normals[c] += nx;
    normals[c + 1] += ny;
    normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const nx = normals[i],
      ny = normals[i + 1],
      nz = normals[i + 2],
      len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len > 0) {
      const inv = 1 / len;
      normals[i] = nx * inv;
      normals[i + 1] = ny * inv;
      normals[i + 2] = nz * inv;
    }
  }
  return normals;
}

// Area-weighted unit vertex normals for a regular XZ heightfield grid matching `flatSquareArrays` triangle topology
// (`(a, b, d)` and `(b, c, d)` per quad): exact closed-form sum of the incident triangle cross products without reading indices.
function computeGridNormalsFlat(positions, segments, step) {
  const grid = segments + 1,
    normals = new Float32Array(positions.length);
  for (let iz = 0; iz <= segments; iz++) {
    const row = iz * grid,
      hasN = iz > 0,
      hasS = iz < segments;
    for (let ix = 0; ix <= segments; ix++) {
      const idx = row + ix,
        h = positions[idx * 3 + 1],
        hasW = ix > 0,
        hasE = ix < segments;
      let nx = 0,
        ny = 0,
        nz = 0;
      // Top-left quad (ix-1, iz-1): triangle (b, c, d) meets (ix, iz) at c; edges (b-c) = (-step, hW-h, 0), (d-c) = (0, hN-h, -step)
      if (hasW && hasN) {
        const hW = positions[(idx - 1) * 3 + 1],
          hN = positions[(idx - grid) * 3 + 1];
        nx += (hW - h) * step;
        ny += step * step;
        nz += (hN - h) * step;
      }
      // Top-right quad (ix, iz-1): both (a, b, d) and (b, c, d) meet (ix, iz) at b
      if (hasE && hasN) {
        const hN = positions[(idx - grid) * 3 + 1],
          hNE = positions[(idx - grid + 1) * 3 + 1],
          hE = positions[(idx + 1) * 3 + 1];
        nx += (hN - hNE + h - hE) * step;
        ny += 2 * step * step;
        nz += (hN - h + hNE - hE) * step;
      }
      // Bottom-left quad (ix-1, iz): both (a, b, d) and (b, c, d) meet (ix, iz) at d
      if (hasW && hasS) {
        const hW = positions[(idx - 1) * 3 + 1],
          hSW = positions[(idx + grid - 1) * 3 + 1],
          hS = positions[(idx + grid) * 3 + 1];
        nx += (hW - h + hSW - hS) * step;
        ny += 2 * step * step;
        nz += (hW - hSW + h - hS) * step;
      }
      // Bottom-right quad (ix, iz): triangle (a, b, d) meets (ix, iz) at a
      if (hasE && hasS) {
        const hE = positions[(idx + 1) * 3 + 1],
          hS = positions[(idx + grid) * 3 + 1];
        nx += (h - hE) * step;
        ny += step * step;
        nz += (h - hS) * step;
      }
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 0) {
        const inv = 1 / len,
          o = idx * 3;
        normals[o] = nx * inv;
        normals[o + 1] = ny * inv;
        normals[o + 2] = nz * inv;
      }
    }
  }
  return normals;
}

// Flat grid positions and triangle indices matching `PlaneGeometry(size, size, segments, segments).rotateX(-PI/2).translate(cx, 0, cz)`.
function flatSquareArrays(centerX, centerZ, size, segments) {
  const grid = segments + 1,
    vertices = grid * grid,
    positions = new Float32Array(vertices * 3),
    Index = vertices > 65535 ? Uint32Array : Uint16Array,
    indices = new Index(segments * segments * 6),
    half = size / 2,
    step = size / segments;
  for (let iz = 0, p = 0; iz <= segments; iz++) {
    const z = centerZ - half + iz * step;
    for (let ix = 0; ix <= segments; ix++) {
      positions[p++] = centerX - half + ix * step;
      positions[p++] = 0;
      positions[p++] = z;
    }
  }
  for (let iz = 0, q = 0; iz < segments; iz++) {
    const row = iz * grid,
      next = row + grid;
    for (let ix = 0; ix < segments; ix++) {
      const a = row + ix,
        b = next + ix,
        c = next + ix + 1,
        d = row + ix + 1;
      indices[q++] = a;
      indices[q++] = b;
      indices[q++] = d;
      indices[q++] = b;
      indices[q++] = c;
      indices[q++] = d;
    }
  }
  return { positions, indices };
}

function buildPack(positions, indices, heightAt, tint, normalOverride = null) {
  const count = positions.length / 3,
    uv = new Float32Array(count * 2),
    color = new Float32Array(positions.length);
  shadeGroundPoints(positions, uv, color, 0, count, heightAt, tint);
  const normal = normalOverride ? normalOverride(positions) : computeNormalsFlat(positions, indices);
  return { position: positions, normal, uv, color, index: indices };
}

/**
 * Builds a ground square (and its outer skirt when `reach > size / 2`) as plain typed-array packs ready for zero-copy transfer
 * from a Web Worker without importing Three.js; matches `groundSquareGeometry` and `groundSkirtGeometry`.
 * @param {object} options
 * @param {number} options.centerX Its middle, x in metres.
 * @param {number} options.centerZ Its middle, z in metres.
 * @param {number} options.size Metres a side.
 * @param {number} options.segments Cells a side.
 * @param {object} [options.landscape] Relief and palette options for {@link createFarTerrain}.
 * @param {number} [options.reach=0] Metres from the middle for the outer skirt (omitted when `reach <= size / 2`).
 * @param {(x: number, z: number) => number} options.heightAt Height in metres.
 * @param {(x: number, z: number, height: number) => number[]} options.tint sRGB colour, 0 to 255.
 * @returns {{ square: { position: Float32Array, normal: Float32Array, uv: Float32Array, color: Float32Array, index: Uint16Array | Uint32Array }, skirt: { position: Float32Array, normal: Float32Array, uv: Float32Array, color: Float32Array, index: Uint16Array | Uint32Array } | null }}
 */
export function groundSquareArrays(options) {
  const { centerX, centerZ, size, segments, reach = 0, heightAt, tint, landscape } = options;
  const { positions, indices } = flatSquareArrays(centerX, centerZ, size, segments);
  const square = buildPack(positions, indices, heightAt, tint, p => computeGridNormalsFlat(p, segments, size / segments));
  if (reach <= size / 2) return { square, skirt: null };
  const ext = terrainExtension({ centerX, centerZ, size, segments, reach, relief: !!landscape });
  const far = landscape ? createFarTerrain(options, landscape) : options;
  const skirt = buildPack(ext.positions, ext.indices, far.heightAt, far.tint);
  // Copy the square's edge normals onto the skirt's first ring so no seam shows where they meet.
  const { boundary } = ext;
  for (let i = 0; i < boundary.length; i++) {
    const s = boundary[i] * 3,
      d = i * 3;
    skirt.normal[d] = square.normal[s];
    skirt.normal[d + 1] = square.normal[s + 1];
    skirt.normal[d + 2] = square.normal[s + 2];
  }
  return { square, skirt };
}
