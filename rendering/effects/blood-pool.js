/**
 * Procedural dark liquid / blood pools lying flat on a floor or soaked into the ground:
 * uneven organic rim, thin and brighter at the edge, deeper and darker at the heart, with
 * polygon offset so pools sit cleanly over floors and terrain without z-fighting.
 *
 * ```js
 * const { bloodPool } = createBloodPool();
 * const pool = bloodPool();
 * pool.position.set(0, 0.01, 0);
 * scene.add(pool);
 * ```
 *
 * @level part
 * @need a pool of blood or oil on a floor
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
 *   bloodPools: (spots: object[], roughness?: number) => THREE.InstancedMesh,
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

  /**
   * Many of them in one draw, for a field or a road after a slaughter: `spots` are `{ x, y, z, wide, deep, turn, tint }`, `wide` and `deep` in metres
   * of the whole plane (its pool fills a little over half of it), `tint` linear.
   */
  function bloodPools(spots, roughness = glossRoughness) {
    const pools = new THREE.InstancedMesh(POOL_PLANE, bloodPoolMaterial(roughness), spots.length),
      place = new THREE.Object3D(),
      color = new THREE.Color();
    spots.forEach(({ x, y, z, wide = 2, deep = wide, turn = 0, tint = [1, 1, 1] }, i) => {
      place.position.set(x, y, z);
      place.rotation.y = turn;
      place.scale.set(wide / 2, 1, deep / 2);
      place.updateMatrix();
      pools.setMatrixAt(i, place.matrix);
      pools.setColorAt(i, color.setRGB(...tint));
    });
    pools.renderOrder = 3;
    pools.receiveShadow = true;
    pools.computeBoundingSphere();
    return pools;
  }

  return { bloodPools, POOL_PLANE, bloodMap, bloodPoolMaterial, bloodPool };
}
