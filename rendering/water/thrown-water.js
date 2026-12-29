/**
 * Drops thrown up by a breaking wave, an oar or a leap, each on its own arc.
 *
 * ```js
 * const drops = createThrownWater({ count: 40 });
 * scene.add(drops.mesh);
 * drops.throwUp({ x: 1, y: 0, z: 3, count: 12, up: 2, out: 0.5, time: seconds });
 * drops.update(seconds + 0.1); // each frame
 * ```
 *
 * @level part
 * @need splashes: drops that an oar, a wave or a leap throws up
 * @module
 */

import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';

const hash = createHash(77),
  FALL = 9.8;

/**
 * Drops of water thrown up by what breaks the surface: each flies its own arc, drawn out along the way it goes, and is gone when it is
 * back at the height it left. One draw, and nothing to do while no drop flies.
 * @param {object} options
 * @param {number} options.count The most drops in the air at once.
 * @param {number} [options.size] Metres across the largest.
 * @returns {{ mesh: THREE.InstancedMesh, throwUp: Function, update: (t: number) => void }}
 */
export function createThrownWater({ count, size = 0.015 }) {
  const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.72 }),
      count,
    ),
    drops = new Float32Array(count * 8), // from x, y, z; speed x, y, z; when; how large
    matrix = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    wide = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1);
  let next = 0,
    busy = 0; // when the last drop will be down
  drops.fill(-99);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = 'Thrown water';
  return {
    mesh,
    /**
     * @param {object} options
     * @param {number} options.x @param {number} options.y @param {number} options.z Where it breaks out.
     * @param {number} options.count Drops. @param {number} options.up Metres a second at most. @param {number} options.out The same, to the sides.
     * @param {number[]} [options.along] What they take of the way it went, metres a second in x and z.
     * @param {number} options.time @param {number} [options.seed] @param {number} [options.round] The width of the place they rise from, metres.
     */
    throwUp({ x, y, z, count: many, up, out, along = [0, 0], time, seed = 0, round = 0.06 }) {
      for (let i = 0; i < many; i++) {
        const offset = (next++ % count) * 8,
          a = (i / many + hash(i, seed, 1) * 0.12) * Math.PI * 2,
          ring = 0.5 + 0.5 * hash(i, seed, 2);
        drops[offset] = x + Math.cos(a) * round * ring;
        drops[offset + 1] = y;
        drops[offset + 2] = z + Math.sin(a) * round * ring;
        drops[offset + 3] = Math.cos(a) * out * ring + along[0] * hash(i, seed, 3);
        drops[offset + 4] = up * (0.35 + 0.65 * hash(i, seed, 4));
        drops[offset + 5] = Math.sin(a) * out * ring + along[1] * hash(i, seed, 3);
        drops[offset + 6] = time;
        drops[offset + 7] = size * (0.3 + 0.7 * hash(i, seed, 5) ** 2);
        busy = Math.max(busy, time + (2 * drops[offset + 4]) / FALL);
      }
    },
    update(t) {
      let n = 0;
      if (t <= busy + 0.05)
        for (let offset = 0; offset < drops.length; offset += 8) {
          const age = t - drops[offset + 6],
            vy = drops[offset + 4] - FALL * age,
            h = (drops[offset + 4] - 0.5 * FALL * age) * age;
          if (age < 0 || h < 0) continue;
          at.set(drops[offset] + drops[offset + 3] * age, drops[offset + 1] + h, drops[offset + 2] + drops[offset + 5] * age);
          way.set(drops[offset + 3], vy, drops[offset + 5]);
          const s = drops[offset + 7];
          wide.set(s, s, s * (1 + 0.6 * way.length()));
          mesh.setMatrixAt(n++, matrix.compose(at, turn.setFromUnitVectors(ahead, way.normalize()), wide));
        }
      mesh.count = n;
      if (n) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
