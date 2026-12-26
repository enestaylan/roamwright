/**
 * Pools that lie in the open and only mirror the sky: melt on an ice field, rain on a flat rock, brine on a salt pan. Each has a ragged outline of
 * its own and thins out to nothing at its edge, so that it lies in the ground and not on it. All of them are one draw.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createOpenPools } from 'roamwright/rendering/water/open-pools.js';
 *
 * createOpenPools({ parent: new THREE.Group(), pools: [{ x: 0, y: 0.05, z: -12, wide: 14, deep: 9 }], sky: 0x8a96a0, depth: 0x4a5a64 });
 * ```
 *
 * @level place
 * @need still pools lying about on ice, rock or mud
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';

const ROUND = 36,
  WAVES = [2, 3, 5, 8];

/**
 * @param {object} options
 * @param {THREE.Object3D | null} [options.parent] - What the mesh joins.
 * @param {{ x: number, y: number, z: number, wide: number, deep?: number, turn?: number, seed?: number }[]} options.pools - The middle of each, at the
 *   height of its water, and its breadth, metres.
 * @param {number} [options.sky=0x8a96a0] - What the water mirrors, sRGB: the tone of the sky low over the land.
 * @param {number} [options.depth=0x5a6a74] - What is seen into it at its middle, where it is looked down on.
 * @param {number} [options.opacity=0.92] - How much of the ground it hides at its middle.
 * @param {number} [options.ragged=0.3] - How far its edge runs in and out, a share of its reach.
 * @param {number} [options.soft=0.22] - The share of its reach over which it thins out.
 * @param {number} [options.renderOrder=1]
 * @returns {THREE.Mesh}
 */
export function createOpenPools({
  parent = null,
  pools,
  sky = 0x8a96a0,
  depth = 0x5a6a74,
  opacity = 0.92,
  ragged = 0.3,
  soft = 0.22,
  renderOrder = 1,
}) {
  const [edge, heart] = [new THREE.Color(sky), new THREE.Color(depth)],
    position = [],
    color = [],
    index = [];
  pools.forEach(({ x, y, z, wide, deep = wide * 0.7, turn = 0, seed = 0 }, n) => {
    const chance = mulberry32(1 + seed * 131 + n),
      waves = WAVES.map(times => ({ times, by: chance() * TAU, far: ragged / Math.sqrt(times) })),
      reach = angle =>
        clamp(1 - ragged * 0.5 + waves.reduce((sum, { times, by, far }) => sum + 0.5 * far * Math.sin(times * angle + by), 0), 0.25, 1.4),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      first = position.length / 3,
      put = (angle, share, tone, alpha) => {
        const out = reach(angle) * share,
          [a, b] = [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2];
        position.push(x + a * cos + b * sin, y, z - a * sin + b * cos);
        color.push(tone.r, tone.g, tone.b, alpha);
      };
    put(0, 0, heart, opacity);
    for (const [share, alpha, tone] of [
      [1 - soft * 2, opacity, edge],
      [1 - soft * 0.6, opacity * 0.8, edge],
      [1, 0, edge],
    ])
      for (let i = 0; i < ROUND; i++) put((i / ROUND) * TAU, share, tone, alpha);
    for (let i = 0; i < ROUND; i++) {
      const next = (i + 1) % ROUND;
      index.push(first, first + 1 + i, first + 1 + next);
      for (const ring of [0, 1]) {
        const [a, b] = [first + 1 + ring * ROUND + i, first + 1 + ring * ROUND + next];
        index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  mesh.renderOrder = renderOrder;
  parent?.add(mesh);
  return mesh;
}
