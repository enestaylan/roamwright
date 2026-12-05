/**
 * Join impostor rows into a coverage-preserving texture atlas.
 * @module
 */

import * as THREE from 'three';
import { buildCoveragePreservingMipmaps } from './alpha-mips.js';
import { atlasOptions, bakeTreeImpostorRow } from './tree-impostor-row.js';

/** The fixed uniform-array size and species limit of one impostor material. */
export const MAX_SPECIES = 16;

/**
 * The atlas of rows baked apart (`bakeTreeImpostorRow`), one tree to a row in the order given: their mipmap chain, built once
 * over the whole sheet, and its texture.
 *
 * @param {Array<{rgba: Uint8Array, species: object}>} rows - A row to a tree, all baked with the same options.
 * @param {object} [options] - `headings`, `tileSize`, `referenceThreshold` and `dilatePasses`, as the rows were baked with.
 * @returns {object} Baked impostor atlas `{ texture, mipmaps, width, height, tileSize, headings, species, dispose }`.
 */
export function treeImpostorAtlasOfRows(rows, options = {}) {
  if (!Array.isArray(rows) || !rows.length) {
    throw new RangeError('createTreeImpostorAtlas requires at least one prototype');
  }
  if (rows.length > MAX_SPECIES) {
    throw new RangeError(`createTreeImpostorAtlas supports at most ${MAX_SPECIES} prototypes per atlas`);
  }
  const { headings, tileSize, referenceThreshold, dilatePasses } = atlasOptions(options),
    atlasWidth = tileSize * headings,
    atlasHeight = tileSize * rows.length,
    atlasRgba = new Uint8Array(atlasWidth * atlasHeight * 4);
  rows.forEach((row, s) => atlasRgba.set(row.rgba, s * atlasWidth * tileSize * 4));

  const mipmaps = buildCoveragePreservingMipmaps(atlasRgba, atlasWidth, atlasHeight, {
    referenceThreshold,
    dilatePasses,
    tileWidth: tileSize,
    tileHeight: tileSize,
  });

  const texture = new THREE.DataTexture(mipmaps[0].data, atlasWidth, atlasHeight, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.mipmaps = mipmaps;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;

  return {
    texture,
    mipmaps,
    width: atlasWidth,
    height: atlasHeight,
    tileSize,
    headings,
    species: rows.map(row => ({
      ...row.species,
      crownColor: new THREE.Vector3().fromArray(row.species.crownColor),
      trunkColor: new THREE.Vector3().fromArray(row.species.trunkColor),
    })),
    dispose() {
      texture.dispose();
    },
  };
}

/**
 * Captures real 3D tree prototype geometries from 8 horizontal headings at 2x supersampling into a single
 * RGBA8 atlas (`R`: relative luminance, `G`/`B`: view-aligned normal XY, `A`: coverage-preserved alpha).
 *
 * @param {Array<THREE.BufferGeometry | THREE.Mesh | object>} prototypes Tree prototypes to bake into atlas rows.
 * @param {object} [options]
 * @param {number} [options.headings=8] Number of horizontal headings around `2 * PI`.
 * @param {number} [options.tileSize=64] Output texel width and height of each heading tile at mip 0.
 * @param {number} [options.supersample=2] Supersampling factor per axis during prototype rasterization.
 * @param {number} [options.referenceThreshold=0.5] Alpha cutoff preserved across mip levels.
 * @param {number} [options.dilatePasses=5] Outward border dilation passes per tile.
 * @param {number} [options.margin=0.09] Fractional empty border inside each tile so mips never bleed across tiles.
 * @returns {object} Baked impostor atlas `{ texture, mipmaps, width, height, tileSize, headings, species, dispose }`.
 */
export function createTreeImpostorAtlas(prototypes, options = {}) {
  if (!Array.isArray(prototypes) || !prototypes.length) {
    throw new RangeError('createTreeImpostorAtlas requires at least one prototype');
  }
  if (prototypes.length > MAX_SPECIES) {
    throw new RangeError(`createTreeImpostorAtlas supports at most ${MAX_SPECIES} prototypes per atlas`);
  }
  return treeImpostorAtlasOfRows(
    prototypes.map(prototype => bakeTreeImpostorRow(prototype, options)),
    options,
  );
}
