/**
 * Withered leaves that a breeze sends over paving: each lies, skitters a little way in short hops as a gust takes it, turning as
 * it goes, and lies again. All of it is worked out from the seconds given, so a scene may be sought or shown again.
 *
 * ```js
 * const leaves = createBlownLeaves({ count: 40, seed: 4 });
 * scene.add(leaves.mesh);
 * leaves.update(seconds);
 * ```
 *
 * @level place
 * @need dead leaves that the wind blows over a street in autumn
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';

/** How many leaves, over how large a ground (metres), how far they go in a gust, seconds from gust to gust, and their colours. */
export const BLOWN_LEAVES_DEFAULTS = Object.freeze({
  count: 36,
  spread: Object.freeze([5, 5]),
  drift: 2.6,
  every: 4.2,
  size: 0.09,
  colors: Object.freeze([0x7a5630, 0x8a6a3a, 0x5c4226, 0x6e5a34]),
});

// A curled leaf a unit long: two halves folded up along the rib, pointed at both ends.
function leafGeometry() {
  const rib = [-0.5, -0.2, 0.15, 0.5].map((z, i) => [0, [0.05, 0, 0.02, 0.12][i], z]),
    edge = side => [
      [side * 0.26, 0.12, -0.2],
      [side * 0.22, 0.15, 0.15],
    ],
    [a, b, c, d] = rib,
    tris = [];
  for (const side of [-1, 1]) {
    const [e, f] = edge(side);
    tris.push(a, b, e, b, c, e, e, c, f, c, d, f);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * @param {object} [options] See {@link BLOWN_LEAVES_DEFAULTS}. The wind blows toward +z of the mesh; its ground is at y 0.
 * @param {number} [options.seed=1]
 * @param {THREE.Material} [options.material] Lit, two-sided, tinted by instance.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => void, dispose: () => void }}
 */
export function createBlownLeaves(options = {}) {
  const { count, spread, drift, every, size, colors, seed = 1, material } = { ...BLOWN_LEAVES_DEFAULTS, ...options },
    random = mulberry32(seed),
    own = material ? null : new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }),
    mesh = new THREE.InstancedMesh(leafGeometry(), material ?? own, count),
    leaves = Array.from({ length: count }, (_, i) => {
      mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
      return {
        x: (random() - 0.5) * spread[0],
        z: random() * spread[1],
        yaw: random() * 6.3,
        late: random() * every * 0.5,
        far: drift * (0.5 + random()),
        side: (random() - 0.5) * 0.8,
        hops: 3 + Math.floor(random() * 4),
        size: size * (0.7 + 0.6 * random()),
      };
    }),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    angles = new THREE.Euler(0, 0, 0, 'YXZ'),
    scale = new THREE.Vector3(),
    matrix = new THREE.Matrix4();
  function update(seconds) {
    for (let i = 0; i < count; i++) {
      const leaf = leaves[i],
        t = Math.max(0, seconds - leaf.late),
        gust = Math.floor(t / every),
        u = sstep(0, 0.62, t / every - gust), // it runs for the first part of a gust, and lies for the rest
        moving = u > 0 && u < 1 ? 1 : 0,
        way = gust + u,
        length = spread[1] + drift;
      at.set(
        leaf.x + leaf.side * Math.sin(way * 1.7),
        0.02 + moving * 0.09 * Math.abs(Math.sin(u * Math.PI * leaf.hops)),
        (leaf.z + way * leaf.far) % length,
      );
      angles.set(moving * 1.1 * Math.sin(u * Math.PI * leaf.hops * 2), leaf.yaw + way * 5.1, moving * 0.8 * Math.sin(u * 19 + i));
      mesh.setMatrixAt(i, matrix.compose(at, turn.setFromEuler(angles), scale.setScalar(leaf.size)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  mesh.frustumCulled = false;
  mesh.name = 'Blown leaves';
  update(0);
  return {
    mesh,
    update,
    dispose() {
      mesh.geometry.dispose();
      mesh.dispose();
      own?.dispose();
    },
  };
}
