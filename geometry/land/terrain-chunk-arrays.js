/**
 * Typed-array terrain chunk construction, safe for Web Workers and Node. Three.js binding stays on the page.
 *
 * ```js
 * const stride = 33,
 *   sheet = createLandSheet({ x0: 0, z0: 0, spacing: 10, stride, cells: 32, channels: { colors: [Uint8Array, 3] } });
 * bakeSheetNormals(sheet);
 * const { position, index } = buildChunkArrays({ ...sheet, normalAt: (k, out) => sheetNormal(sheet, k, out) }, 0, 0, 1, 9);
 * ```
 *
 * @level matter
 * @need a chunk of ground worked out on a worker
 * @module
 */

import { SRGB2LIN } from '../../math/numbers/color.js';
import { clamp } from '../../math/numbers/scalar.js';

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
function chunkArrays(positions, normals, colors, uv, side, bedY, horizon0, horizon1) {
  const Index = side * side > 65536 ? Uint32Array : Uint16Array;
  const indices = new Index((side - 1) * (side - 1) * 6);
  const groups = [];
  let corner = 0,
    e = indices.length; // land from the front, deep lake bed (group 1, the plain bed material) from the back
  const deep = (i, j, k) => positions[i * 3 + 1] < bedY && positions[j * 3 + 1] < bedY && positions[k * 3 + 1] < bedY;
  const tri = (i, j, k) => {
    if (deep(i, j, k)) {
      indices[--e] = k;
      indices[--e] = j;
      indices[--e] = i;
    } else {
      indices[corner++] = i;
      indices[corner++] = j;
      indices[corner++] = k;
    }
  };
  for (let row = 0; row < side - 1; row++)
    for (let column = 0; column < side - 1; column++) {
      const i00 = row * side + column,
        i10 = i00 + 1,
        i01 = i00 + side,
        i11 = i01 + 1;
      tri(i00, i01, i10);
      tri(i10, i01, i11);
    }
  if (bedY !== undefined) {
    // a chunk with no deep bed (or nothing but bed) has one group: an empty one would still be a draw call
    if (corner) groups.push([0, corner, 0]);
    if (corner < indices.length) groups.push([corner, indices.length - corner, 1]);
  }
  return { positions, normals, colors, uv, horizon0, horizon1, indices, groups };
}

/**
 * How far a chunk drawn at a level of detail misses the ground it stands for: the most metres between a point of the heightfield
 * and the triangle drawn over or under it. A plain loses nothing at the coarsest level; a summit between two sampled points is
 * cut off, and one on a sampled point is drawn as a spike.
 * @param {object} land - `cells`, `stride` and `heights` of the heightfield.
 * @param {number} ci - Chunk column.
 * @param {number} cj - Chunk row.
 * @param {number} lod - Level of detail; each level halves the sampled points.
 * @returns {number} Metres.
 */
export function chunkShapeError({ cells, stride, heights }, ci, cj, lod) {
  const step = 1 << lod,
    corner = cj * cells * stride + ci * cells;
  let most = 0;
  for (let row = 0; row < cells; row += step)
    for (let column = 0; column < cells; column += step) {
      const k = corner + row * stride + column,
        h00 = heights[k],
        h10 = heights[k + step],
        h01 = heights[k + step * stride],
        h11 = heights[k + step * stride + step];
      for (let j = 0; j <= step; j++)
        for (let i = 0; i <= step; i++) {
          const u = i / step,
            v = j / step,
            // split along the diagonal the chunk's triangles are
            drawn = u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
          most = Math.max(most, Math.abs(heights[k + j * stride + i] - drawn));
        }
    }
  return most;
}

/**
 * Sample one level-of-detail chunk's grid, with skirts below its edges to hide cracks between resolutions.
 * A land may draw its mesh lower at some points (`sunkAt(k, lod)`, metres, at a level of detail), under an overlaid higher-resolution mesh.
 * Every returned typed array can be transferred to the page without copying.
 * @param {object} land - Heightfield arrays and optional `normalAt`/`sunkAt` callbacks and `borderSkirt` (metres).
 * @param {number} chunkColumn - Chunk column.
 * @param {number} chunkRow - Chunk row.
 * @param {number} lod - Level of detail; each level halves the sampled points.
 * @param {number} textureMetres - Metres of ground one texture-coordinate unit spans.
 * @returns {object} Terrain attributes, indices and `[start, count, materialIndex]` groups.
 */
export function buildChunkArrays(land, chunkColumn, chunkRow, lod, textureMetres) {
  const { cells, stride, spacing, x0, z0, heights, colors, bedY, sunkAt, horizon, borderSkirt = 0 } = land;
  const step = 1 << lod,
    n = cells / step,
    side = n + 3,
    lastChunk = (stride - 1) / cells - 1;
  // An adjoining outer mesh can rise through an inclined skirt, leaving a slope in place of a visible vertical lip.
  const west = chunkColumn === 0 ? -borderSkirt : 0,
    east = chunkColumn === lastChunk ? borderSkirt : 0,
    north = chunkRow === 0 ? -borderSkirt : 0,
    south = chunkRow === lastChunk ? borderSkirt : 0;
  const positions = new Float32Array(side * side * 3),
    normals = new Float32Array(side * side * 3),
    chunkColors = new Float32Array(side * side * 3),
    uv = new Float32Array(side * side * 2),
    horizon0 = horizon ? new Uint8Array(side * side * 4) : null,
    horizon1 = horizon ? new Uint8Array(side * side * 4) : null;
  let vertex = 0;
  for (let row = 0; row < side; row++) {
    const jj = clamp(row - 1, 0, n),
      sb = row === 0 || row === side - 1,
      dz = row === 0 ? north : row === side - 1 ? south : 0;
    for (let column = 0; column < side; column++, vertex++) {
      const ii = clamp(column - 1, 0, n),
        skirt = sb || column === 0 || column === side - 1;
      const gi = chunkColumn * cells + ii * step,
        gj = chunkRow * cells + jj * step,
        k = gj * stride + gi;
      const dx = column === 0 ? west : column === side - 1 ? east : 0,
        x = x0 + gi * spacing + dx,
        z = z0 + gj * spacing + dz;
      positions[vertex * 3] = x;
      positions[vertex * 3 + 1] = heights[k] - (skirt ? 5 + 5 * lod : 0) - (sunkAt ? sunkAt(k, lod) : 0);
      positions[vertex * 3 + 2] = z;
      normalOf(land, k, _normal);
      normals[vertex * 3] = _normal[0];
      normals[vertex * 3 + 1] = _normal[1];
      normals[vertex * 3 + 2] = _normal[2];
      chunkColors[vertex * 3] = SRGB2LIN[colors[k * 3]];
      chunkColors[vertex * 3 + 1] = SRGB2LIN[colors[k * 3 + 1]];
      chunkColors[vertex * 3 + 2] = SRGB2LIN[colors[k * 3 + 2]];
      uv[vertex * 2] = x / textureMetres;
      uv[vertex * 2 + 1] = z / textureMetres;
      if (horizon) {
        const hk = k * 8,
          hp = vertex * 4;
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
  return chunkArrays(positions, normals, chunkColors, uv, side, bedY, horizon0, horizon1);
}

/**
 * Build the finest terrain level as transferable arrays. Each heightfield cell is split `parts` times each way;
 * baked heights follow the coarser triangles, relief is added, colours are interpolated, and normals include the
 * relief's slope. The caller supplies its relief sampler on either the page or the worker.
 * @param {object} land - Heightfield arrays, `relief(x, z, height)` and optional `normalAt` callback.
 * @param {number} chunkColumn - Chunk column.
 * @param {number} chunkRow - Chunk row.
 * @param {number} parts - Fine subdivisions of one heightfield cell per axis.
 * @param {number} textureMetres - Metres of ground one texture-coordinate unit spans.
 * @returns {object} Terrain attributes, indices and `[start, count, materialIndex]` groups.
 */
export function buildFineChunkArrays(land, chunkColumn, chunkRow, parts, textureMetres) {
  const { cells, stride, spacing, x0, z0, heights, colors, bedY, relief, horizon } = land,
    n = cells * parts,
    side = n + 3,
    step = spacing / parts,
    last = stride - 1;
  // the heights and relief over the chunk and a ring round it (for the relief's slope at its edge)
  const sampleSide = n + 3,
    base = new Float32Array(sampleSide * sampleSide),
    rel = new Float32Array(sampleSide * sampleSide),
    weights = [0, 0, 0, 0],
    corner = [0, 0, 0, 0];
  const place = (column, row) => {
    // the grid cell and the place in it of fine point (column, row) of this chunk, clamped to the land
    const fa = Math.min(Math.max(chunkColumn * cells * parts + column, 0), last * parts),
      fb = Math.min(Math.max(chunkRow * cells * parts + row, 0), last * parts),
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
  for (let row = 0; row < sampleSide; row++)
    for (let column = 0; column < sampleSide; column++) {
      const h = place(column - 1, row - 1),
        x = x0 + (chunkColumn * cells * parts + column - 1) * step,
        z = z0 + (chunkRow * cells * parts + row - 1) * step;
      base[row * sampleSide + column] = h;
      rel[row * sampleSide + column] = relief(x, z, h);
    }
  const positions = new Float32Array(side * side * 3),
    normals = new Float32Array(side * side * 3),
    chunkColors = new Float32Array(side * side * 3),
    uv = new Float32Array(side * side * 2),
    horizon0 = horizon ? new Uint8Array(side * side * 4) : null,
    horizon1 = horizon ? new Uint8Array(side * side * 4) : null;
  let vertex = 0;
  for (let row = 0; row < side; row++) {
    const jj = clamp(row - 1, 0, n),
      sb = row === 0 || row === side - 1;
    for (let column = 0; column < side; column++, vertex++) {
      const ii = clamp(column - 1, 0, n),
        skirt = sb || column === 0 || column === side - 1,
        sample = (jj + 1) * sampleSide + ii + 1,
        x = x0 + (chunkColumn * cells * parts + ii) * step,
        z = z0 + (chunkRow * cells * parts + jj) * step;
      place(ii, jj);
      positions[vertex * 3] = x;
      positions[vertex * 3 + 1] = base[sample] + rel[sample] - (skirt ? 5 : 0);
      positions[vertex * 3 + 2] = z;
      // the grid's normal between its points, as the slope of a height field, plus the relief's slope
      let nx = 0,
        ny = 0,
        nz = 0,
        red = 0,
        green = 0,
        blue = 0;
      for (let c = 0; c < 4; c++) {
        normalOf(land, corner[c], _normal);
        nx += _normal[0] * weights[c];
        ny += _normal[1] * weights[c];
        nz += _normal[2] * weights[c];
        red += SRGB2LIN[colors[corner[c] * 3]] * weights[c];
        green += SRGB2LIN[colors[corner[c] * 3 + 1]] * weights[c];
        blue += SRGB2LIN[colors[corner[c] * 3 + 2]] * weights[c];
      }
      if (horizon) {
        const horizonEntry = vertex * 4;
        for (let ch = 0; ch < 4; ch++) {
          let s0 = 0,
            s1 = 0;
          for (let c = 0; c < 4; c++) {
            const hk = corner[c] * 8;
            s0 += horizon[hk + ch] * weights[c];
            s1 += horizon[hk + 4 + ch] * weights[c];
          }
          horizon0[horizonEntry + ch] = Math.round(s0);
          horizon1[horizonEntry + ch] = Math.round(s1);
        }
      }
      const gx = -nx / ny + (rel[sample + 1] - rel[sample - 1]) / (2 * step),
        gz = -nz / ny + (rel[sample + sampleSide] - rel[sample - sampleSide]) / (2 * step),
        len = Math.hypot(gx, 1, gz);
      normals[vertex * 3] = -gx / len;
      normals[vertex * 3 + 1] = 1 / len;
      normals[vertex * 3 + 2] = -gz / len;
      chunkColors[vertex * 3] = red;
      chunkColors[vertex * 3 + 1] = green;
      chunkColors[vertex * 3 + 2] = blue;
      uv[vertex * 2] = x / textureMetres;
      uv[vertex * 2 + 1] = z / textureMetres;
    }
  }
  return chunkArrays(positions, normals, chunkColors, uv, side, bedY, horizon0, horizon1);
}
