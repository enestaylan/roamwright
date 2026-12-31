/**
 * Rasterize one real tree prototype into an impostor-atlas row, with no renderer or shader state.
 *
 * ```js
 * const oak = { geometry: tree, silhouette: 'round', crownColor: [0.1, 0.16, 0.05], trunkColor: [0.14, 0.1, 0.07] },
 *   { rgba, species } = bakeTreeImpostorRow(oak, { headings: 8, tileSize: 64 }); // on a worker
 * ```
 *
 * @level part
 * @need a wood seen from afar, each tree one picture of itself
 * @module
 */

import * as THREE from 'three';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { leafCardCoverage } from '../../geometry/plants/leaf-atlas.js';
import { LEAF_CARD_BASE, leafCardUv } from '../../geometry/plants/leaf-cards.js';

const DEFAULT_HEADINGS = 8;
const DEFAULT_TILE_SIZE = 64;
const DEFAULT_SUPERSAMPLE = 2;
/** Alpha coverage preserved through the atlas mip chain and used by the material's cutoff. */
export const DEFAULT_ALPHA_CUTOFF = 0.5;
const DEFAULT_MARGIN = 0.09;
const DEFAULT_DILATE_PASSES = 5;

// Numeric IDs for distant analytic crown silhouettes.
const SILHOUETTE_IDS = Object.freeze({
  spire: 0,
  round: 1,
  mound: 2,
});

const DEFAULT_CROWN_WIDTH_BY_SILHOUETTE = [1.12, 1.15, 1.16];

/**
 * Deterministic integer hash in [0, 1), shared by sub-leaf edge perforation and per-instance variation.
 * @param {number} ix - Integer x coordinate.
 * @param {number} iz - Integer z coordinate.
 * @param {number} [salt=0] - Separates independent uses at the same coordinates.
 * @returns {number} A repeatable value in [0, 1).
 */
export function hashCoords2D(ix, iz, salt = 0) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(salt | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function luminanceLinear(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// The colours of a prototype's vertices as linear floats, three to a vertex, whatever store they come in. A store of whole
// numbers (bytes, as a compact builder keeps them) is read as the card reads it, each divided by the store's largest value, and a
// fourth component is skipped: read raw, a byte store made every colour of a tree a hundredfold too bright. The attribute is a
// BufferAttribute or, as a worker is sent it, its array.
function unpackColours(colourAttribute) {
  if (!colourAttribute) return null;
  const { array, itemSize = 3 } = ArrayBuffer.isView(colourAttribute) ? { array: colourAttribute } : colourAttribute;
  const count = Math.floor(array.length / itemSize),
    largest = array instanceof Uint8Array || array instanceof Uint8ClampedArray ? 255 : array instanceof Uint16Array ? 65535 : 1,
    scale = 1 / largest,
    rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    rgb[i * 3] = array[i * itemSize] * scale;
    rgb[i * 3 + 1] = array[i * itemSize + 1] * scale;
    rgb[i * 3 + 2] = array[i * itemSize + 2] * scale;
  }
  return rgb;
}

function resolveSilhouetteId(silhouette) {
  if (typeof silhouette === 'number') return clamp(silhouette | 0, 0, 2);
  if (silhouette === 'spire') return SILHOUETTE_IDS.spire;
  if (silhouette === 'mound') return SILHOUETTE_IDS.mound;
  return SILHOUETTE_IDS.round;
}

// A prototype's triangles as plain arrays: where each vertex stands, which way it faces, its colour, its leaf flag, and the
// index. The prototype is a geometry, a mesh, or `{ geometry }` holding either; a worker is sent the geometry as its attributes'
// arrays (`bakeTreeImpostorRow`).
function trianglesOf(entry) {
  const geometry = entry?.isBufferGeometry ? entry : entry?.isMesh ? entry.geometry : entry?.geometry,
    attributes = geometry?.attributes ?? geometry;
  if (!attributes?.position) {
    throw new TypeError('Each tree impostor prototype requires a BufferGeometry with a position attribute');
  }
  const array = attribute => (ArrayBuffer.isView(attribute) ? attribute : (attribute?.array ?? null));
  return {
    positions: array(attributes.position),
    normals: array(attributes.normal),
    colors: unpackColours(attributes.color),
    leaves: array(attributes.aLeaf),
    indices: geometry?.index ? array(geometry.index) : null,
  };
}

// Measures cylindrical bounds, crown base share, and separate linear RGB base colours for bark and foliage.
function inspectPrototype(entry) {
  const triangles = trianglesOf(entry),
    positions = triangles.positions,
    colors = triangles.colors,
    leaves = triangles.leaves,
    vertexCount = positions.length / 3;

  let yMin = Infinity,
    yMax = -Infinity,
    maxRadius = 0;
  for (let i = 0; i < vertexCount; i++) {
    const px = positions[i * 3],
      py = positions[i * 3 + 1],
      pz = positions[i * 3 + 2],
      distance = Math.hypot(px, pz);
    if (py < yMin) yMin = py;
    if (py > yMax) yMax = py;
    if (distance > maxRadius) maxRadius = distance;
  }
  if (!Number.isFinite(yMin) || yMax <= yMin) {
    yMin = 0;
    yMax = 1;
    maxRadius = 0.5;
  }
  const height = Math.max(0.25, yMax - yMin);

  let crownR = 0,
    crownG = 0,
    crownB = 0,
    crownCount = 0,
    trunkR = 0,
    trunkG = 0,
    trunkB = 0,
    trunkCount = 0,
    lowestLeafY = yMax;

  for (let i = 0; i < vertexCount; i++) {
    const py = positions[i * 3 + 1],
      red = colors ? colors[i * 3] : 0.25,
      green = colors ? colors[i * 3 + 1] : 0.38,
      blue = colors ? colors[i * 3 + 2] : 0.2;
    const isLeaf = leaves ? leaves[i] > 0.5 : py > yMin + height * 0.42 && green > red * 1.02;
    if (isLeaf) {
      crownR += red;
      crownG += green;
      crownB += blue;
      crownCount++;
      if (py < lowestLeafY) lowestLeafY = py;
    } else {
      trunkR += red;
      trunkG += green;
      trunkB += blue;
      trunkCount++;
    }
  }

  if (!crownCount && trunkCount) {
    crownR = trunkR;
    crownG = trunkG;
    crownB = trunkB;
    crownCount = trunkCount;
  } else if (!trunkCount && crownCount) {
    trunkR = crownR * 0.45;
    trunkG = crownG * 0.36;
    trunkB = crownB * 0.26;
    trunkCount = crownCount;
  }

  const meanCrown = crownCount ? [crownR / crownCount, crownG / crownCount, crownB / crownCount] : [0.22, 0.34, 0.18],
    meanTrunk = trunkCount ? [trunkR / trunkCount, trunkG / trunkCount, trunkB / trunkCount] : [0.14, 0.1, 0.07];
  if (entry?.crownColor) {
    meanCrown[0] = entry.crownColor[0];
    meanCrown[1] = entry.crownColor[1];
    meanCrown[2] = entry.crownColor[2];
  }
  if (entry?.trunkColor) {
    meanTrunk[0] = entry.trunkColor[0];
    meanTrunk[1] = entry.trunkColor[1];
    meanTrunk[2] = entry.trunkColor[2];
  }

  const crownLum = Math.max(0.01, luminanceLinear(meanCrown[0], meanCrown[1], meanCrown[2])),
    trunkLum = Math.max(0.01, luminanceLinear(meanTrunk[0], meanTrunk[1], meanTrunk[2])),
    referenceLum = Math.max(crownLum, trunkLum, 0.02);

  // Scale base colours by (referenceLum / channelMeanLum) so multiplying by (atlasR * 2.0) = (texelLum / referenceLum)
  // recovers the exact linear RGB brightness of both foliage and bark.
  const crownScale = referenceLum / crownLum,
    trunkScale = referenceLum / trunkLum,
    silhouetteId = resolveSilhouetteId(entry?.silhouette),
    inferredCrownStart = crownCount ? clamp((lowestLeafY - yMin) / height, 0.08, 0.78) : 0.2,
    crownStart = clamp(entry?.crownStart ?? inferredCrownStart, 0.05, 0.85),
    crownWidthScale = clamp(entry?.crownWidthScale ?? DEFAULT_CROWN_WIDTH_BY_SILHOUETTE[silhouetteId], 0.9, 1.35),
    foliageGain = entry?.foliageGain ?? 1.06;

  return {
    ...triangles,
    yMin,
    yMax,
    height,
    maxRadius: Math.max(0.2, maxRadius),
    referenceLum,
    crownStart,
    crownWidthScale,
    foliageGain,
    silhouetteId,
    silhouette: entry?.silhouette ?? (silhouetteId === 0 ? 'spire' : silhouetteId === 2 ? 'mound' : 'round'),
    crownColor: new THREE.Vector3(meanCrown[0] * crownScale, meanCrown[1] * crownScale, meanCrown[2] * crownScale),
    trunkColor: new THREE.Vector3(meanTrunk[0] * trunkScale, meanTrunk[1] * trunkScale, meanTrunk[2] * trunkScale),
  };
}

const _uv0 = [0, 0],
  _uv1 = [0, 0],
  _uv2 = [0, 0],
  CARD_COVERED = 0.5; // the leaf atlas's coverage a card's texel needs, as the shader tests it

// Orthographically rasterizes one prototype at heading angle `theta` into supersampled scratch buffers.
function rasterizeHeading(spec, theta, margin, capSize, depthBuf, lumBuf, nxBuf, nyBuf, hitBuf) {
  depthBuf.fill(-Infinity);
  lumBuf.fill(0);
  nxBuf.fill(0);
  nyBuf.fill(0);
  hitBuf.fill(0);

  const { positions, normals, colors, leaves, indices, yMin, yMax, height, maxRadius, crownStart } = spec,
    spanY = Math.max(0.25, height / (1 - 2 * margin)),
    spanX = Math.max(0.25, (maxRadius * 2) / (1 - 2 * margin)),
    yOrigin = yMin - margin * spanY,
    crownCenterY = yMin + height * (crownStart + (1 - crownStart) * 0.52),
    crownHalfH = Math.max(0.25, height * (1 - crownStart) * 0.55),
    cosT = Math.cos(theta),
    sinT = Math.sin(theta),
    triCount = ((indices ?? positions).length / 3) | 0;

  for (let tri = 0; tri < triCount; tri++) {
    const cornerA = indices ? indices[tri * 3] : tri * 3,
      cornerB = indices ? indices[tri * 3 + 1] : tri * 3 + 1,
      cornerC = indices ? indices[tri * 3 + 2] : tri * 3 + 2;

    const p0x = positions[cornerA * 3],
      p0y = positions[cornerA * 3 + 1],
      p0z = positions[cornerA * 3 + 2],
      p1x = positions[cornerB * 3],
      p1y = positions[cornerB * 3 + 1],
      p1z = positions[cornerB * 3 + 2],
      p2x = positions[cornerC * 3],
      p2y = positions[cornerC * 3 + 1],
      p2z = positions[cornerC * 3 + 2];

    // View basis aligned with heading theta: right = (cos, 0, -sin), up = (0, 1, 0), forward = (sin, 0, cos).
    const r0x = p0x * cosT - p0z * sinT,
      r0z = p0x * sinT + p0z * cosT,
      r1x = p1x * cosT - p1z * sinT,
      r1z = p1x * sinT + p1z * cosT,
      r2x = p2x * cosT - p2z * sinT,
      r2z = p2x * sinT + p2z * cosT;

    const sx0 = (0.5 + r0x / spanX) * capSize,
      sy0 = ((p0y - yOrigin) / spanY) * capSize,
      sx1 = (0.5 + r1x / spanX) * capSize,
      sy1 = ((p1y - yOrigin) / spanY) * capSize,
      sx2 = (0.5 + r2x / spanX) * capSize,
      sy2 = ((p2y - yOrigin) / spanY) * capSize;

    const area = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
    const isLeaf = leaves ? leaves[cornerA] + leaves[cornerB] + leaves[cornerC] > 1.0 : (p0y + p1y + p2y) / 3 > yMin + height * 0.4;
    if (Math.abs(area) < 1e-5) continue;
    // a leaf card is cut out of the leaf atlas as the shader cuts it (geometry/plants/leaf-cards.js), so far crowns keep its gaps
    const isCard =
      !!leaves &&
      leaves[cornerA] > LEAF_CARD_BASE - 0.5 &&
      leafCardUv(leaves[cornerA], _uv0) &&
      leafCardUv(leaves[cornerB], _uv1) &&
      leafCardUv(leaves[cornerC], _uv2);

    const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2))),
      maxX = Math.min(capSize - 1, Math.ceil(Math.max(sx0, sx1, sx2))),
      minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2))),
      maxY = Math.min(capSize - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
    if (minX > maxX || minY > maxY) continue;

    const invArea = 1 / area;
    const lightA = colors ? luminanceLinear(colors[cornerA * 3], colors[cornerA * 3 + 1], colors[cornerA * 3 + 2]) : 0.25,
      lightB = colors ? luminanceLinear(colors[cornerB * 3], colors[cornerB * 3 + 1], colors[cornerB * 3 + 2]) : 0.25,
      lightC = colors ? luminanceLinear(colors[cornerC * 3], colors[cornerC * 3 + 1], colors[cornerC * 3 + 2]) : 0.25;

    // Transform vertex normals into the heading's (right, up, forward) frame; fall back to geometric face normal.
    let fnx = (p1y - p0y) * (r2z - r0z) - (r1z - r0z) * (p2y - p0y),
      fny = (r1z - r0z) * (r2x - r0x) - (r1x - r0x) * (r2z - r0z),
      fnz = (r1x - r0x) * (p2y - p0y) - (p1y - p0y) * (r2x - r0x);
    const fnLen = Math.hypot(fnx, fny, fnz) || 1;
    fnx /= fnLen;
    fny /= fnLen;
    fnz /= fnLen;
    if (fnz < 0) {
      fnx = -fnx;
      fny = -fny;
      fnz = -fnz;
    }

    let vn0x = fnx,
      vn0y = fny,
      vn0z = fnz,
      vn1x = fnx,
      vn1y = fny,
      vn1z = fnz,
      vn2x = fnx,
      vn2y = fny,
      vn2z = fnz;
    if (normals) {
      const sign = area < 0 && isLeaf ? -1 : 1;
      vn0x = (normals[cornerA * 3] * cosT - normals[cornerA * 3 + 2] * sinT) * sign;
      vn0y = normals[cornerA * 3 + 1] * sign;
      vn0z = (normals[cornerA * 3] * sinT + normals[cornerA * 3 + 2] * cosT) * sign;
      vn1x = (normals[cornerB * 3] * cosT - normals[cornerB * 3 + 2] * sinT) * sign;
      vn1y = normals[cornerB * 3 + 1] * sign;
      vn1z = (normals[cornerB * 3] * sinT + normals[cornerB * 3 + 2] * cosT) * sign;
      vn2x = (normals[cornerC * 3] * cosT - normals[cornerC * 3 + 2] * sinT) * sign;
      vn2y = normals[cornerC * 3 + 1] * sign;
      vn2z = (normals[cornerC * 3] * sinT + normals[cornerC * 3 + 2] * cosT) * sign;
    }

    for (let py = minY; py <= maxY; py++) {
      const cy = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const cx = px + 0.5,
          shareA = ((sx1 - cx) * (sy2 - cy) - (sy1 - cy) * (sx2 - cx)) * invArea,
          shareB = ((sx2 - cx) * (sy0 - cy) - (sy2 - cy) * (sx0 - cx)) * invArea,
          shareC = 1 - shareA - shareB;
        if (shareA < -1e-4 || shareB < -1e-4 || shareC < -1e-4) continue;

        const z = shareA * r0z + shareB * r1z + shareC * r2z,
          idx = py * capSize + px;
        if (z <= depthBuf[idx]) continue;

        let nx = shareA * vn0x + shareB * vn1x + shareC * vn2x,
          ny = shareA * vn0y + shareB * vn1y + shareC * vn2y,
          nz = shareA * vn0z + shareB * vn1z + shareC * vn2z;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
        if (nz < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }

        if (isCard) {
          const u = shareA * _uv0[0] + shareB * _uv1[0] + shareC * _uv2[0],
            v = shareA * _uv0[1] + shareB * _uv1[1] + shareC * _uv2[1];
          if (leafCardCoverage(u, v) < CARD_COVERED) continue;
        }
        if (isLeaf) {
          // Perforate grazing leaf-blob rims like the 3D foliage shader so crowns keep airy sky gaps.
          const rim = 1 - nz,
            leafNoise = hashCoords2D(px + tri * 3, py + tri * 7, 911);
          if (!isCard && leafNoise < rim * rim * 0.52 - 0.08) continue;

          // Blend geometric normal with volumetric crown normal so sunward and shaded sides separate cleanly.
          const wx = shareA * r0x + shareB * r1x + shareC * r2x,
            wy = shareA * p0y + shareB * p1y + shareC * p2y,
            mx = wx / maxRadius,
            my = (wy - crownCenterY) / crownHalfH,
            mz = Math.max(0.15, z / maxRadius),
            mLen = Math.hypot(mx, my, mz) || 1;
          nx = nx * 0.48 + (mx / mLen) * 0.52;
          ny = ny * 0.48 + (my / mLen) * 0.52;
          nz = nz * 0.48 + (mz / mLen) * 0.52;
          const bLen = Math.hypot(nx, ny, nz) || 1;
          nx /= bLen;
          ny /= bLen;
        }

        depthBuf[idx] = z;
        lumBuf[idx] = (shareA * lightA + shareB * lightB + shareC * lightC) * (isLeaf ? spec.foliageGain : 1);
        nxBuf[idx] = nx;
        nyBuf[idx] = ny;
        hitBuf[idx] = 1;
      }
    }
  }

  return { spanX, spanY, yOrigin, yMin, yMax };
}

/**
 * Read and bound the atlas settings shared by a row bake and the join of its rows.
 *
 * @param {object} [options] The settings wished for; what is left out is filled in.
 */
export function atlasOptions(options = {}) {
  return {
    headings: Math.max(1, options.headings ?? DEFAULT_HEADINGS),
    tileSize: Math.max(8, options.tileSize ?? DEFAULT_TILE_SIZE),
    supersample: Math.max(1, options.supersample ?? DEFAULT_SUPERSAMPLE),
    referenceThreshold: options.referenceThreshold ?? DEFAULT_ALPHA_CUTOFF,
    dilatePasses: options.dilatePasses ?? DEFAULT_DILATE_PASSES,
    margin: clamp(options.margin ?? DEFAULT_MARGIN, 0.02, 0.25),
  };
}

/**
 * One row of an impostor atlas (`treeImpostorAtlasOfRows`): a tree captured from `headings` round it, at mip 0, as plain arrays
 * a worker can hand over. A world with many trees has each row baked apart (`bakeTreeImpostorRow` on the workers of a pool) and
 * joins them on the page, where only the mipmap chain is built.
 *
 * @param {object} prototype - The tree and what the atlas is told of it: `silhouette`, `crownStart`, `crownWidthScale`,
 *   `crownColor`, `trunkColor`, and its `geometry`: a `THREE.BufferGeometry`, or as a worker is sent it, `{ position, normal,
 *   color, aLeaf, index }` of arrays.
 * @param {object} [options] - `headings`, `tileSize`, `supersample` and `margin`, as the atlas's.
 * @returns {{rgba: Uint8Array, species: object}} `rgba`: the row's texels, `headings * tileSize` wide and `tileSize` tall,
 *   each channel as the atlas's; `species`: what the material reads of the tree (as `createTreeImpostorAtlas` gives it, its
 *   crown and trunk colours as `[r, g, b]`).
 */
export function bakeTreeImpostorRow(prototype, options = {}) {
  const { headings, tileSize, supersample, margin } = atlasOptions(options),
    spec = inspectPrototype(prototype),
    capSize = tileSize * supersample,
    rowWidth = tileSize * headings,
    rgba = new Uint8Array(rowWidth * tileSize * 4),
    invSampleArea = 1 / (supersample * supersample),
    depthBuf = new Float32Array(capSize * capSize),
    lumBuf = new Float32Array(capSize * capSize),
    nxBuf = new Float32Array(capSize * capSize),
    nyBuf = new Float32Array(capSize * capSize),
    hitBuf = new Uint8Array(capSize * capSize);
  let bounds = null;
  for (let heading = 0; heading < headings; heading++) {
    const theta = (heading / headings) * TAU;
    bounds = rasterizeHeading(spec, theta, margin, capSize, depthBuf, lumBuf, nxBuf, nyBuf, hitBuf);
    const tileX0 = heading * tileSize;
    for (let ty = 0; ty < tileSize; ty++) {
      for (let tx = 0; tx < tileSize; tx++) {
        let hits = 0,
          sumLum = 0,
          sumNx = 0,
          sumNy = 0;
        const syBase = ty * supersample,
          sxBase = tx * supersample;
        for (let sy = 0; sy < supersample; sy++) {
          let capIdx = (syBase + sy) * capSize + sxBase;
          for (let sx = 0; sx < supersample; sx++, capIdx++) {
            if (!hitBuf[capIdx]) continue;
            hits++;
            sumLum += lumBuf[capIdx];
            sumNx += nxBuf[capIdx];
            sumNy += nyBuf[capIdx];
          }
        }
        const outOffset = (ty * rowWidth + tileX0 + tx) * 4;
        if (hits > 0) {
          const meanLum = sumLum / hits;
          let nx = sumNx / hits,
            ny = sumNy / hits;
          const xySq = nx * nx + ny * ny;
          if (xySq > 0.96) {
            const inv = Math.sqrt(0.96 / xySq);
            nx *= inv;
            ny *= inv;
          }
          rgba[outOffset] = clamp(Math.round((meanLum / spec.referenceLum) * 127.5), 0, 255);
          rgba[outOffset + 1] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
          rgba[outOffset + 2] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
          rgba[outOffset + 3] = clamp(Math.round(hits * invSampleArea * 255), 0, 255);
        } else {
          rgba[outOffset] = 0;
          rgba[outOffset + 1] = 128;
          rgba[outOffset + 2] = 192;
          rgba[outOffset + 3] = 0;
        }
      }
    }
  }
  return {
    rgba,
    species: {
      width: bounds.spanX,
      height: bounds.spanY,
      yOrigin: bounds.yOrigin,
      yMin: bounds.yMin,
      yMax: bounds.yMax,
      margin,
      crownStart: spec.crownStart,
      crownWidthScale: spec.crownWidthScale,
      silhouette: spec.silhouette,
      silhouetteId: spec.silhouetteId,
      crownColor: spec.crownColor.toArray(),
      trunkColor: spec.trunkColor.toArray(),
    },
  };
}

/** A worker's share of an atlas (`treeImpostorAtlasBy`), for `attachWorker`: one row, from the tree's arrays and the settings of the sheet. */
export const jobs = { 'tree picture row': ({ prototype, options }) => bakeTreeImpostorRow(prototype, options) };
