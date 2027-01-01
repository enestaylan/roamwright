/**
 * The pictures far trees are drawn from: each tree of a list seen from eight sides, side by side in one texture that keeps the leaves'
 * cover as it grows small.
 *
 * ```js
 * const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]); // a row to each tree given; `atlas.dispose()` frees it
 * ```
 *
 * @level part
 * @need one picture of many trees from every side, for woods far off
 * @module
 */

import * as THREE from 'three';
import { onCardOnly } from '../gpu/textures.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { coverageMipmapWork } from '../gpu/alpha-mips.js';
import { atlasOptions, bakeTreeImpostorRow } from './tree-impostor-row.js';

/** Default maximum width or height of one impostor atlas texture in texels (WebGL 2 minimum guarantee). */
export const DEFAULT_MAX_TEXTURE_SIDE = 4096;

/**
 * Packs per-species impostor metadata into a 4 x N RGBA32F DataTexture (`texelFetch(uImpSpecies, ivec2(0..3, s), 0)`):
 * texel 0: `[width, height, yOrigin, crownWidthScale]`,
 * texel 1: `[crownStart, silhouetteId, 1, margin]`,
 * texel 2: `[crownColor.r, crownColor.g, crownColor.b, 0]`,
 * texel 3: `[trunkColor.r, trunkColor.g, trunkColor.b, 0]`.
 *
 * @param {Array<object>} speciesList Normalized species records from an impostor atlas.
 * @returns {THREE.DataTexture}
 */
export function buildImpostorSpeciesTexture(speciesList) {
  const count = Math.max(1, speciesList.length),
    data = new Float32Array(count * 16);
  for (let i = 0; i < speciesList.length; i++) {
    const species = speciesList[i],
      off = i * 16;
    data[off] = species.width;
    data[off + 1] = species.height;
    data[off + 2] = species.yOrigin;
    data[off + 3] = species.crownWidthScale;
    data[off + 4] = species.crownStart;
    data[off + 5] = species.silhouetteId;
    data[off + 6] = 1;
    data[off + 7] = species.margin;
    data[off + 8] = species.crownColor.x;
    data[off + 9] = species.crownColor.y;
    data[off + 10] = species.crownColor.z;
    data[off + 11] = 0;
    data[off + 12] = species.trunkColor.x;
    data[off + 13] = species.trunkColor.y;
    data[off + 14] = species.trunkColor.z;
    data[off + 15] = 0;
  }
  const tex = new THREE.DataTexture(data, 4, count, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * The atlas of rows baked apart (`bakeTreeImpostorRow`), one tree to a row in the order given: sized to the number of rows
 * (wrapping into extra heading columns once a column would pass `maxTextureSide`), their mipmap chain built once over the whole
 * sheet, its texture and a float metadata table holding every species without a fixed species cap.
 *
 * @param {Array<{rgba: Uint8Array, species: object}>} rows - A row to a tree, all baked with the same options.
 * @param {object} [options] - `headings`, `tileSize`, `referenceThreshold`, `dilatePasses`, and optional `maxTextureSide`.
 * @returns {object} Baked impostor atlas `{ texture, speciesTexture, mipmaps, width, height, tileSize, headings, columns, rowsPerColumn, species, dispose }`.
 */
export const treeImpostorAtlasOfRows = (rows, options) => atOnce(treeImpostorAtlasWork(rows, options));

/**
 * The same as work in steps (runtime/frames/in-steps.js), for woods that come while the world is being walked.
 *
 * @param {Array<{rgba: Uint8Array, species: object}>} rows A row to a tree, all baked with the same options.
 * @param {object} [options] As `treeImpostorAtlasOfRows`.
 * @returns {Generator<unknown, object>} For `overFrames`; returns the atlas.
 */
export function* treeImpostorAtlasWork(rows, options = {}) {
  return atlasOf(rows, yield* treeSheetWork(rows, options));
}

/**
 * The same with its pixels from a worker (`worldJobs`): a quarter of a second for twenty trees, which no page need take. Where no worker can, they are made here, step by step.
 *
 * @param {{ pooled: () => boolean, run: (job: string, input: object) => Promise<object> } | null} workers The world's.
 * @param {Array<{rgba: Uint8Array, species: object}>} rows A row to a tree, all baked with the same options.
 * @param {object} [options] As `treeImpostorAtlasOfRows`.
 * @returns {Generator<unknown, object>} For `overFrames`, which waits for the worker; returns the atlas. Without workers `atOnce` can go through it too.
 */
export function* treeImpostorAtlasOn(workers, rows, options = {}) {
  const sheet = workers?.pooled() && (yield sheetBy(workers, rows, options));
  return sheet ? atlasOf(rows, sheet) : yield* treeImpostorAtlasWork(rows, options);
}

// (the worker gets pixels of its own, which it can let go of at once)
function sheetBy(workers, rows, options) {
  const own = rows.map(({ rgba }) => ({ rgba: rgba.slice() })),
    moved = own.map(({ rgba }) => rgba.buffer);
  return workers.run('tree sheet', { rows: own, options }, moved).catch(() => null);
}

/**
 * The pixels of an atlas, for a worker.
 *
 * @param {Array<{rgba: Uint8Array}>} rows As `treeImpostorAtlasWork` takes them. @param {object} [options] Likewise.
 * @returns {Generator<unknown, object>} Returns its `mipmaps` and how the rows lie in it.
 */
export function* treeSheetWork(rows, options = {}) {
  if (!Array.isArray(rows) || !rows.length) {
    throw new RangeError('createTreeImpostorAtlas requires at least one prototype');
  }
  const { headings, tileSize, referenceThreshold, dilatePasses } = atlasOptions(options),
    rowWidth = tileSize * headings,
    maxSide = Math.max(rowWidth, options.maxTextureSide ?? DEFAULT_MAX_TEXTURE_SIDE),
    maxRowsPerCol = Math.max(1, Math.floor(maxSide / tileSize)),
    columns = Math.ceil(rows.length / maxRowsPerCol),
    rowsPerColumn = columns === 1 ? rows.length : Math.ceil(rows.length / columns),
    atlasWidth = rowWidth * columns,
    atlasHeight = tileSize * rowsPerColumn;
  if (atlasWidth > maxSide) {
    throw new RangeError(
      `createTreeImpostorAtlas: ${rows.length} prototypes need ${atlasWidth}x${atlasHeight}, exceeding maxTextureSide ${maxSide}`,
    );
  }
  const atlasRgba = new Uint8Array(atlasWidth * atlasHeight * 4);
  if (columns === 1) {
    const rowBytes = rowWidth * tileSize * 4;
    // (in a plain loop: a function that asked for them would hold the pixels for as long as the atlas stands)
    for (let s = 0; s < rows.length; s++) atlasRgba.set(rows[s].rgba, s * rowBytes);
  } else {
    const scanBytes = rowWidth * 4;
    for (let slot = 0; slot < rows.length; slot++) {
      const col = Math.floor(slot / rowsPerColumn),
        rowInCol = slot - col * rowsPerColumn,
        src = rows[slot].rgba;
      for (let y = 0; y < tileSize; y++) {
        const dstOff = ((rowInCol * tileSize + y) * atlasWidth + col * rowWidth) * 4;
        atlasRgba.set(src.subarray(y * scanBytes, (y + 1) * scanBytes), dstOff);
      }
    }
  }

  yield;
  const mipmaps = yield* coverageMipmapWork(atlasRgba, atlasWidth, atlasHeight, {
    referenceThreshold,
    dilatePasses,
    tileWidth: tileSize,
    tileHeight: tileSize,
  });
  return { mipmaps, width: atlasWidth, height: atlasHeight, tileSize, headings, columns, rowsPerColumn };
}

function atlasOf(rows, sheet) {
  const { mipmaps, width, height } = sheet,
    texture = new THREE.DataTexture(mipmaps[0].data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.mipmaps = mipmaps;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
  onCardOnly(texture);

  const species = rows.map(row => ({
      ...row.species,
      crownColor: new THREE.Vector3().fromArray(row.species.crownColor),
      trunkColor: new THREE.Vector3().fromArray(row.species.trunkColor),
    })),
    speciesTexture = buildImpostorSpeciesTexture(species);

  return {
    texture,
    speciesTexture,
    ...sheet,
    species,
    dispose() {
      texture.dispose();
      speciesTexture.dispose();
    },
  };
}

/**
 * Captures real 3D tree prototype geometries from 8 horizontal headings at 2x supersampling into a single
 * RGBA8 atlas (`R`: relative luminance, `G`/`B`: view-aligned normal XY, `A`: coverage-preserved alpha),
 * sized to the number of prototypes given (wrapping into extra columns past `maxTextureSide`).
 *
 * @param {Array<THREE.BufferGeometry | THREE.Mesh | object>} prototypes Tree prototypes to bake into atlas rows.
 * @param {object} [options]
 * @param {number} [options.headings=8] Number of horizontal headings around `2 * PI`.
 * @param {number} [options.tileSize=64] Output texel width and height of each heading tile at mip 0.
 * @param {number} [options.supersample=2] Supersampling factor per axis during prototype rasterization.
 * @param {number} [options.referenceThreshold=0.5] Alpha cutoff preserved across mip levels.
 * @param {number} [options.dilatePasses=5] Outward border dilation passes per tile.
 * @param {number} [options.margin=0.09] Fractional empty border inside each tile so mips never bleed across tiles.
 * @param {number} [options.maxTextureSide=4096] Maximum texture width or height in texels before wrapping into extra columns.
 * @returns {object} Baked impostor atlas `{ texture, speciesTexture, mipmaps, width, height, tileSize, headings, columns, rowsPerColumn, species, dispose }`.
 */
export function createTreeImpostorAtlas(prototypes, options = {}) {
  if (!Array.isArray(prototypes) || !prototypes.length) {
    throw new RangeError('createTreeImpostorAtlas requires at least one prototype');
  }
  return treeImpostorAtlasOfRows(
    prototypes.map(prototype => bakeTreeImpostorRow(prototype, options)),
    options,
  );
}

// A tree's model as a worker is sent it: the arrays of its geometry, and what else the atlas is told of the tree. A prototype may already
// hold plain arrays (so that a released copy is never read) instead of a BufferGeometry.
function asSent({ geometry, ...told }) {
  const { position, normal, color, aLeaf } = geometry.attributes ?? geometry,
    index = geometry.index,
    array = given => (ArrayBuffer.isView(given) ? given : given?.array);
  const arrays = Object.entries({ position, normal, color, aLeaf, index }).map(([name, given]) => [name, array(given)]);
  return { ...told, geometry: Object.fromEntries(arrays) };
}

/**
 * The atlas with each row baked by whoever is asked, a worker as a rule, while the page goes on: the page itself builds only the mipmaps.
 *
 * @param {object[]} prototypes The trees' models in the order of the rows, as `createTreeImpostorAtlas` takes them.
 * @param {object} options What the rows are baked with, the same.
 * @param {(input: () => ({ prototype: object, options: object }), here: () => object) => Promise<object>} bakeRow Bakes one row by
 *   `bakeTreeImpostorRow`, from what `input` gives, or by calling `here`.
 * @returns {Promise<object>} The atlas.
 */
export async function treeImpostorAtlasBakedBy(prototypes, options, bakeRow) {
  const rowOf = prototype =>
    bakeRow(
      () => ({ prototype: asSent(prototype), options }),
      () => bakeTreeImpostorRow(prototype, options),
    );
  return treeImpostorAtlasOfRows(await Promise.all(prototypes.map(rowOf)), options);
}

const ROW_COST = 4; // ordinary jobs a row is worth: 15 to 30 milliseconds on a worker

/**
 * The atlas with its rows baked by a pool's workers, one to a job (`'tree picture row'`, tree-impostor-row.js); where no worker answers the page bakes a row itself.
 *
 * @param {{ runOrHere: Function }} workers The page's pool (`createPool`).
 * @param {object[]} prototypes The trees' models in the order of the rows.
 * @param {object} options What the rows are baked with.
 * @returns {Promise<object>} The atlas.
 */
export const treeImpostorAtlasBy = ({ runOrHere }, prototypes, options) =>
  treeImpostorAtlasBakedBy(prototypes, options, (input, here) => runOrHere('tree picture row', input, here, ROW_COST));
