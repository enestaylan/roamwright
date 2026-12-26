/**
 * What the plain houses of a settlement are drawn with, as they stand past the reach of their detail (`createTowns`): walls that
 * paint their own windows, doors and timber where the house near by has them, and roofs in its colour.
 *
 * ```js
 * const night = { value: 0 }, // 1 when it is dark
 *   plain = createPlainHouseMaterials({ night }); // `walls`, `roofs`, `gables` and `distant`, for `standPlaceTown({ plain })`
 * ```
 *
 * @level part
 * @need houses far off that light their windows by night
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { createSurfaceTextures, fillPixels } from '../../math/textures/surface-textures.js';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';

const TILE = 256; // pixels a side of the plaster

function tiled(make) {
  const texture = new THREE.DataTexture(fillPixels({ size: TILE, make }), TILE, TILE);
  return Object.assign(texture, {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: 4,
    needsUpdate: true,
  });
}

/**
 * The materials of plain houses.
 * @param {object} [options]
 * @param {{ value: number }} [options.night] - How far it is night, 0 to 1, read each frame: windows are lit by it.
 * @param {number} [options.storey=2.9] - The height of a storey, metres, on a wall that knows no house near by.
 * @param {number} [options.seed=41] - Other plaster.
 * @returns {{ walls: THREE.Material, roofs: THREE.Material, gables: THREE.Material, distant: THREE.Material }} For `standPlaceTown`'s
 *   `plain`, or a `Town`'s walls and roofs, `createTowns`' gables and its mesh for the distance.
 */
export function createPlainHouseMaterials({ night = { value: 0 }, storey = 2.9, seed = 41 } = {}) {
  const { plaster } = createSurfaceTextures({ noise: createNoise(seed), hash2: createHash(seed) }),
    { surfaceMaterial } = createSurfaceMaterialFactory({
      uniforms: { uNight: night, uNightSky: { value: 1 }, uTime: { value: 0 }, uDamp: { value: 0 }, uSunLight: { value: 1 } },
    });
  return {
    walls: surfaceMaterial({
      kind: 'wall',
      tex: tiled(() => plaster({ courseDepth: 0, trowelled: true })),
      scale: 0.14,
      gain: 1.75,
      bump: 5,
      base: 0.6,
      windows: 0.55,
      storey,
    }),
    roofs: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    gables: new THREE.MeshStandardMaterial({ roughness: 0.95 }),
    distant: new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  };
}
