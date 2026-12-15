/**
 * Typed-array terrain chunk construction, safe for Web Workers and Node. Three.js binding stays on the page.
 * @module
 */

import { SRGB2LIN } from '../math/color.js';
import { clamp } from '../math/scalar.js';

const _normal = [0, 0, 0]; // scratch of the chunk builders

// A land's normal at grid point k, into out: from its normals, or worked out (normalAt) by a land that has let them go.
function normalOf(land, k, out) {
  const n = land.normals;
  if (!n) return land.normalAt(k, out);
  out[0] = n[k * 3];
  out[1] = n[k * 3 + 1];
  out[2] = n[k * 3 + 2];
  return out;
}

// Two triangles to a cell, the deep lake bed's (below bedY) in a group of their own.
function chunkArrays(positions, normals, colors, uv, m, bedY, horizon0, horizon1) {
  const Index = m * m > 65536 ? Uint32Array : Uint16Array;
  const indices = new Index((m - 1) * (m - 1) * 6);
  const groups = [];
  let q = 0,
    e = indices.length; // land from the front, deep lake bed (group 1, the plain bed material) from the back
  const deep = (i, j, k) => positions[i * 3 + 1] < bedY && positions[j * 3 + 1] < bedY && positions[k * 3 + 1] < bedY;
  const tri = (i, j, k) => {
    if (deep(i, j, k)) {
      indices[--e] = k;
      indices[--e] = j;
      indices[--e] = i;
    } else {
      indices[q++] = i;
      indices[q++] = j;
      indices[q++] = k;
    }
  };
  for (let row = 0; row < m - 1; row++)
    for (let column = 0; column < m - 1; column++) {
      const i00 = row * m + column,
        i10 = i00 + 1,
        i01 = i00 + m,
        i11 = i01 + 1;
      tri(i00, i01, i10);
      tri(i10, i01, i11);
    }
  if (bedY !== undefined) {
    // a chunk with no deep bed (or nothing but bed) has one group: an empty one would still be a draw call
    if (q) groups.push([0, q, 0]);
    if (q < indices.length) groups.push([q, indices.length - q, 1]);
  }
  return { positions, normals, colors, uv, horizon0, horizon1, indices, groups };
}

/**
 * Sample one level-of-detail chunk's grid, with skirts below its edges to hide cracks between resolutions.
 * A land may draw its mesh lower at some points (`sunkAt(k)`, metres), under an overlaid higher-resolution mesh.
 * Every returned typed array can be transferred to the page without copying.
 * @param {object} land - Heightfield arrays and optional `normalAt`/`sunkAt` callbacks and `borderSkirt` (metres).
 * @param {number} ci - Chunk column.
 * @param {number} cj - Chunk row.
 * @param {number} lod - Level of detail; each level halves the sampled points.
 * @param {number} textureMetres - Metres of ground one texture-coordinate unit spans.
 * @returns {object} Terrain attributes, indices and `[start, count, materialIndex]` groups.
 */
export function buildChunkArrays(land, ci, cj, lod, textureMetres) {
  const { cells, stride, spacing, x0, z0, heights, colors, bedY, sunkAt, horizon, borderSkirt = 0 } = land;
  const step = 1 << lod,
    n = cells / step,
    m = n + 3,
    lastChunk = (stride - 1) / cells - 1;
  // An adjoining outer mesh can rise through an inclined skirt, leaving a slope in place of a visible vertical lip.
  const west = ci === 0 ? -borderSkirt : 0,
    east = ci === lastChunk ? borderSkirt : 0,
    north = cj === 0 ? -borderSkirt : 0,
    south = cj === lastChunk ? borderSkirt : 0;
  const positions = new Float32Array(m * m * 3),
    normals = new Float32Array(m * m * 3),
    chunkColors = new Float32Array(m * m * 3),
    uv = new Float32Array(m * m * 2),
    horizon0 = horizon ? new Uint8Array(m * m * 4) : null,
    horizon1 = horizon ? new Uint8Array(m * m * 4) : null;
  let p = 0;
  for (let row = 0; row < m; row++) {
    const jj = clamp(row - 1, 0, n),
      sb = row === 0 || row === m - 1,
      dz = row === 0 ? north : row === m - 1 ? south : 0;
    for (let column = 0; column < m; column++, p++) {
      const ii = clamp(column - 1, 0, n),
        skirt = sb || column === 0 || column === m - 1;
      const gi = ci * cells + ii * step,
        gj = cj * cells + jj * step,
        k = gj * stride + gi;
      const dx = column === 0 ? west : column === m - 1 ? east : 0,
        x = x0 + gi * spacing + dx,
        z = z0 + gj * spacing + dz;
      positions[p * 3] = x;
      positions[p * 3 + 1] = heights[k] - (skirt ? 5 + 5 * lod : 0) - (sunkAt ? sunkAt(k) : 0);
      positions[p * 3 + 2] = z;
      normalOf(land, k, _normal);
      normals[p * 3] = _normal[0];
      normals[p * 3 + 1] = _normal[1];
      normals[p * 3 + 2] = _normal[2];
      chunkColors[p * 3] = SRGB2LIN[colors[k * 3]];
      chunkColors[p * 3 + 1] = SRGB2LIN[colors[k * 3 + 1]];
      chunkColors[p * 3 + 2] = SRGB2LIN[colors[k * 3 + 2]];
      uv[p * 2] = x / textureMetres;
      uv[p * 2 + 1] = z / textureMetres;
      if (horizon) {
        const hk = k * 8,
          hp = p * 4;
        horizon0[hp] = horizon[hk];
        horizon0[hp + 1] = horizon[hk + 1];
        horizon0[hp + 2] = horizon[hk + 2];
        horizon0[hp + 3] = horizon[hk + 3];
        horizon1[hp] = horizon[hk + 4];
        horizon1[hp + 1] = horizon[hk + 5];
        horizon1[hp + 2] = horizon[hk + 6];
        horizon1[hp + 3] = horizon[hk + 7];
      }
    }
  }
  return chunkArrays(positions, normals, chunkColors, uv, m, bedY, horizon0, horizon1);
}

/**
 * Build the finest terrain level as transferable arrays. Each heightfield cell is split `parts` times each way;
 * baked heights follow the coarser triangles, relief is added, colours are interpolated, and normals include the
 * relief's slope. The caller supplies its relief sampler on either the page or the worker.
 * @param {object} land - Heightfield arrays, `relief(x, z, height)` and optional `normalAt` callback.
 * @param {number} ci - Chunk column.
 * @param {number} cj - Chunk row.
 * @param {number} parts - Fine subdivisions of one heightfield cell per axis.
 * @param {number} textureMetres - Metres of ground one texture-coordinate unit spans.
 * @returns {object} Terrain attributes, indices and `[start, count, materialIndex]` groups.
 */
export function buildFineChunkArrays(land, ci, cj, parts, textureMetres) {
  const { cells, stride, spacing, x0, z0, heights, colors, bedY, relief, horizon } = land,
    n = cells * parts,
    m = n + 3,
    step = spacing / parts,
    last = stride - 1;
  // the heights and relief over the chunk and a ring round it (for the relief's slope at its edge): r = n + 3 points a side
  const r = n + 3,
    base = new Float32Array(r * r),
    rel = new Float32Array(r * r),
    weights = [0, 0, 0, 0],
    corner = [0, 0, 0, 0];
  const place = (column, row) => {
    // the grid cell and the place in it of fine point (column, row) of this chunk, clamped to the land
    const fa = Math.min(Math.max(ci * cells * parts + column, 0), last * parts),
      fb = Math.min(Math.max(cj * cells * parts + row, 0), last * parts),
      i = Math.min((fa / parts) | 0, last - 1),
      j = Math.min((fb / parts) | 0, last - 1),
      u = fa / parts - i,
      v = fb / parts - j,
      k = j * stride + i;
    corner[0] = k;
    corner[1] = k + 1;
    corner[2] = k + stride;
    corner[3] = k + stride + 1;
    weights[0] = (1 - u) * (1 - v);
    weights[1] = u * (1 - v);
    weights[2] = (1 - u) * v;
    weights[3] = u * v;
    // as the coarser levels' triangles have it: split along the diagonal from (1, 0) to (0, 1)
    return u + v <= 1
      ? heights[k] + u * (heights[k + 1] - heights[k]) + v * (heights[k + stride] - heights[k])
      : heights[k + stride + 1] +
          (1 - u) * (heights[k + stride] - heights[k + stride + 1]) +
          (1 - v) * (heights[k + 1] - heights[k + stride + 1]);
  };
  for (let row = 0; row < r; row++)
    for (let column = 0; column < r; column++) {
      const h = place(column - 1, row - 1),
        x = x0 + (ci * cells * parts + column - 1) * step,
        z = z0 + (cj * cells * parts + row - 1) * step;
      base[row * r + column] = h;
      rel[row * r + column] = relief(x, z, h);
    }
  const positions = new Float32Array(m * m * 3),
    normals = new Float32Array(m * m * 3),
    chunkColors = new Float32Array(m * m * 3),
    uv = new Float32Array(m * m * 2),
    horizon0 = horizon ? new Uint8Array(m * m * 4) : null,
    horizon1 = horizon ? new Uint8Array(m * m * 4) : null;
  let p = 0;
  for (let row = 0; row < m; row++) {
    const jj = clamp(row - 1, 0, n),
      sb = row === 0 || row === m - 1;
    for (let column = 0; column < m; column++, p++) {
      const ii = clamp(column - 1, 0, n),
        skirt = sb || column === 0 || column === m - 1,
        q = (jj + 1) * r + ii + 1,
        x = x0 + (ci * cells * parts + ii) * step,
        z = z0 + (cj * cells * parts + jj) * step;
      place(ii, jj);
      positions[p * 3] = x;
      positions[p * 3 + 1] = base[q] + rel[q] - (skirt ? 5 : 0);
      positions[p * 3 + 2] = z;
      // the grid's normal between its points, as the slope of a height field, plus the relief's slope
      let nx = 0,
        ny = 0,
        nz = 0,
        cr = 0,
        cg = 0,
        cb = 0;
      for (let c = 0; c < 4; c++) {
        normalOf(land, corner[c], _normal);
        nx += _normal[0] * weights[c];
        ny += _normal[1] * weights[c];
        nz += _normal[2] * weights[c];
        cr += SRGB2LIN[colors[corner[c] * 3]] * weights[c];
        cg += SRGB2LIN[colors[corner[c] * 3 + 1]] * weights[c];
        cb += SRGB2LIN[colors[corner[c] * 3 + 2]] * weights[c];
      }
      if (horizon) {
        const hp = p * 4;
        for (let ch = 0; ch < 4; ch++) {
          let s0 = 0,
            s1 = 0;
          for (let c = 0; c < 4; c++) {
            const hk = corner[c] * 8;
            s0 += horizon[hk + ch] * weights[c];
            s1 += horizon[hk + 4 + ch] * weights[c];
          }
          horizon0[hp + ch] = Math.round(s0);
          horizon1[hp + ch] = Math.round(s1);
        }
      }
      const gx = -nx / ny + (rel[q + 1] - rel[q - 1]) / (2 * step),
        gz = -nz / ny + (rel[q + r] - rel[q - r]) / (2 * step),
        len = Math.hypot(gx, 1, gz);
      normals[p * 3] = -gx / len;
      normals[p * 3 + 1] = 1 / len;
      normals[p * 3 + 2] = -gz / len;
      chunkColors[p * 3] = cr;
      chunkColors[p * 3 + 1] = cg;
      chunkColors[p * 3 + 2] = cb;
      uv[p * 2] = x / textureMetres;
      uv[p * 2 + 1] = z / textureMetres;
    }
  }
  return chunkArrays(positions, normals, chunkColors, uv, m, bedY, horizon0, horizon1);
}
