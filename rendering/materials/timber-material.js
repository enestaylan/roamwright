/**
 * A ship's timber as one ready material: the look of timber-surface.js on its own grain sheet, for a world that builds its ships with the
 * ship kit and has no materials of its own to fit it into.
 *
 * @level matter
 * @need wood that takes the light and shows its grain
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { createSurfaceTextures, fillPixels } from '../../math/textures/surface-textures.js';
import { createSurfaceMaterialFactory } from './surface-material.js';

const SHEET = 256; // texels a side of the grain sheet

/**
 * The timber of ships and boats: grain along every plank and spar, seams, butts and fastenings, weed and salt at the waterline. Hand it
 * to `createShipMeshes` as `materials.wood`.
 *
 * @example
 * ```js
 * import * as THREE from 'three';
 * import { SHIP_PRESETS, createShipKit, createShipMeshes, createTimberMaterial } from 'roamwright';
 *
 * const scene = new THREE.Scene();
 * const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
 * const glass = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 });
 * const ships = createShipMeshes({ kit: createShipKit(), materials: { wood: createTimberMaterial(), cloth, glass } });
 * scene.add(ships.buildShip(SHIP_PRESETS.cog).group);
 * ```
 *
 * @param {object} [options]
 * @param {number} [options.seed=42] - Seeds the grain.
 * @param {number} [options.gain=0.95] - Brightness, a factor on each plank's own colour.
 * @param {number} [options.bump=4] - How deep the grain is cut, 0 for none.
 * @param {(options: object) => THREE.Material} [options.surfaceMaterial] - A world's own factory (`createSurfaceMaterialFactory`), so
 *   that its night, damp and cloud shadows reach the timber too.
 * @returns {THREE.MeshStandardMaterial} The material; its `uTex` texture is its own.
 */
export function createTimberMaterial({
  seed = 42,
  gain = 0.95,
  bump = 4,
  surfaceMaterial = createSurfaceMaterialFactory({ shadowedTranslucency: false }).surfaceMaterial,
} = {}) {
  const { timberGrain } = createSurfaceTextures({ noise: createNoise(seed), hash2: createHash(seed) }),
    tex = new THREE.DataTexture(new Uint8Array(fillPixels({ size: SHEET, make: timberGrain }).buffer), SHEET, SHEET);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return surfaceMaterial({ kind: 'tri', vc: true, tex, planked: true, gain, bump });
}
