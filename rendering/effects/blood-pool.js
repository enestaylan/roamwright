/**
 * Procedural dark liquid / blood pools lying flat on a floor or soaked into the ground:
 * uneven organic rim, thin and brighter at the edge, deeper and darker at the heart, with
 * polygon offset so pools sit cleanly over floors and terrain without z-fighting.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { pixelTexture } from '../gpu/textures.js';
import { markSharedGeometry } from '../gpu/dispose-meshes.js';

/** Shared flat unit-scale 2 m × 2 m horizontal pool geometry. */
export const POOL_PLANE = markSharedGeometry(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));

/**
 * Creates a procedural blood-pool texture, material and mesh factory bound to a world's
 * tiled noise sampler (`tfbm`). The 128×128 RGBA texture is built lazily once per factory.
 * @param {object} [options]
 * @param {(u: number, v: number, period: number, octaves: number, seed: number) => number} [options.tfbm] Tiling fractal Brownian motion: noise in octaves that repeats.
 * @param {number} [options.size=128] Texture resolution in pixels.
 * @param {number} [options.glossRoughness=0.14] Default roughness for a fresh glossy pool on a floor.
 * @returns {{
 *   POOL_PLANE: THREE.BufferGeometry,
 *   bloodMap: () => THREE.CanvasTexture,
 *   bloodPoolMaterial: (roughness?: number) => THREE.MeshStandardMaterial,
 *   bloodPool: (roughness?: number) => THREE.Mesh,
 * }}
 */
export function createBloodPool({ tfbm = createNoise(0).tfbm, size = 128, glossRoughness = 0.14 } = {}) {
  let poolMap = null;
  function bloodMap() {
    poolMap ??= pixelTexture(size, (u, v, out) => {
      const x = u * 2 - 1,
        y = v * 2 - 1,
        angle = Math.atan2(y, x),
        rim = 0.56 + 0.13 * Math.sin(angle * 2 + 1.1) + 0.07 * Math.sin(angle * 5 - 0.6) + 0.42 * (tfbm(u, v, 3, 4, 57) - 0.5),
        dist = Math.hypot(x, y),
        depth = sstep(rim, rim - 0.3, dist);
      out[0] = lerp(104, 44, depth);
      out[1] = lerp(10, 4, depth);
      out[2] = lerp(8, 4, depth);
      out[3] = 255 * sstep(rim, rim - 0.035, dist) * (0.78 + 0.22 * depth);
    });
    return poolMap;
  }

  function bloodPoolMaterial(roughness = glossRoughness) {
    return new THREE.MeshStandardMaterial({
      map: bloodMap(),
      transparent: true,
      depthWrite: false,
      roughness,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
  }

  function bloodPool(roughness = glossRoughness) {
    const pool = new THREE.Mesh(POOL_PLANE, bloodPoolMaterial(roughness));
    pool.renderOrder = 3;
    return pool;
  }

  return { POOL_PLANE, bloodMap, bloodPoolMaterial, bloodPool };
}
