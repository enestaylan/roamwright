/**
 * Threads that move: a few slung from one thing to another, that sag, stir and are drawn taut, and a skein adrift from where it hangs, that spins
 * away when it is cut. Each is two thin ribbons crossed, so that it is seen from every side.
 *
 * ```js
 * import { createDriftingThreads, createSlungThreads } from 'roamwright/rendering/effects/loose-threads.js';
 * import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';
 *
 * const linen = createUnlitMaterial({ color: 0xd9cdb2, both: true }),
 *   tied = createSlungThreads({ from: [0, 0.14, 0], to: [-0.7, 0.36, 0.1], material: linen }),
 *   webs = createDriftingThreads({ material: createUnlitMaterial({ color: 0xaeb9d6, opacity: 0.7, both: true }) });
 * scene.add(tied.group, webs.group);
 * tied.update(seconds, 1); // drawn taut
 * webs.update(seconds, 0.4); // cut two fifths of a second ago
 * ```
 *
 * @level part
 * @need threads, strings or webs between two things or loose in the air
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

// One: `at(i, x, y, z)` puts a joint of it, and `done()` ends a frame's setting.
function strand(steps, wide, material) {
  const geometry = new THREE.BufferGeometry(),
    position = new THREE.BufferAttribute(new Float32Array((steps + 1) * 12), 3),
    index = [],
    half = wide / 2;
  position.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < steps; i++)
    for (const side of [0, 2]) {
      const a = i * 4 + side;
      index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // it is where it is only once it has been set
  return {
    mesh,
    at(i, x, y, z) {
      position.setXYZ(i * 4, x, y - half, z);
      position.setXYZ(i * 4 + 1, x, y + half, z);
      position.setXYZ(i * 4 + 2, x - half, y, z - half);
      position.setXYZ(i * 4 + 3, x + half, y, z + half);
    },
    done() {
      position.needsUpdate = true;
    },
  };
}

function strands(count, steps, wide, material) {
  const group = new THREE.Group(),
    lines = Array.from({ length: count }, () => strand(steps, wide, material));
  for (const { mesh } of lines) group.add(mesh);
  return { group, lines };
}

/**
 * Threads slung from one place to another.
 *
 * @param {object} options
 * @param {number[]} options.from `[x, y, z]`, metres.
 * @param {number[]} options.to
 * @param {THREE.Material} options.material What they are drawn with, seen from both sides (`createUnlitMaterial`).
 * @param {number} [options.count=4]
 * @param {number} [options.wide=0.0028] How thick one is, metres.
 * @param {number} [options.sag=0.2] How far the middle of the first hangs under the straight line, metres; each next one hangs a little lower.
 * @param {number} [options.taut=0.2] What is left of that when they are drawn taut, a share.
 * @param {number} [options.apart=0.02] From one to the next in the middle, metres.
 * @param {number} [options.floor=0.012] What they lie on, at the lowest.
 * @param {number} [options.stirs=0.004] How far they stir, metres.
 * @param {number} [options.steps=14]
 * @returns {{ group: THREE.Group, update: (seconds: number, drawn?: number) => void }} `drawn` from 0, slack, to 1, taut.
 */
export function createSlungThreads({
  from,
  to,
  material,
  count = 4,
  wide = 0.0028,
  sag = 0.2,
  taut = 0.2,
  apart = 0.02,
  floor = 0.012,
  stirs = 0.004,
  steps = 14,
}) {
  const { group, lines } = strands(count, steps, wide, material),
    along = Math.atan2(to[0] - from[0], to[2] - from[2]),
    [sideX, sideZ] = [-Math.cos(along), Math.sin(along)];
  function update(seconds, drawn = 0) {
    const hangs = sag * lerp(1, taut, clamp(drawn, 0, 1));
    lines.forEach((line, k) => {
      const aside = (k - (count - 1) / 2) * apart;
      for (let i = 0; i <= steps; i++) {
        const share = i / steps,
          off = aside * Math.sin(share * Math.PI),
          y = lerp(from[1], to[1], share) - hangs * (1 + 0.15 * k) * 4 * share * (1 - share) + stirs * Math.sin(seconds * 1.3 + k);
        line.at(i, lerp(from[0], to[0], share) + sideX * off, Math.max(floor, y), lerp(from[2], to[2], share) + sideZ * off);
      }
      line.done();
    });
  }
  update(0);
  return { group, update };
}

/**
 * Threads that hang in the air side by side and wave there, away along -z from where they are fast.
 *
 * @param {object} options
 * @param {THREE.Material} options.material What they are drawn with; its `opacity` goes to nothing as they spin away.
 * @param {number} [options.count=7]
 * @param {number} [options.wide=0.007] How thick one is, metres.
 * @param {number} [options.long=5.5]
 * @param {number} [options.high=1.1] How high they hang where they are fast; the farther out, the higher.
 * @param {number} [options.apart=0.11] From one to the next, metres.
 * @param {number} [options.waves=0.16] How far they wave, metres.
 * @param {number} [options.gone=1.8] How long after they are cut the last is seen, seconds.
 * @param {number} [options.steps=18]
 * @returns {{ group: THREE.Group, update: (seconds: number, cut?: number) => void }} `cut` is how many seconds ago they were cut; under 0, not yet.
 */
export function createDriftingThreads({
  material,
  count = 7,
  wide = 0.007,
  long = 5.5,
  high = 1.1,
  apart = 0.11,
  waves = 0.16,
  gone = 1.8,
  steps = 18,
}) {
  const { group, lines } = strands(count, steps, wide, material),
    { opacity } = material;
  function update(seconds, cut = -1) {
    const away = Math.max(0, cut);
    material.opacity = opacity * (1 - sstep(0.1, gone, cut));
    lines.forEach((line, k) => {
      for (let i = 0; i <= steps; i++) {
        const share = i / steps,
          wave = seconds * 0.6 + k * 1.9 + share * 4;
        line.at(
          i,
          (k - (count - 1) / 2) * apart + waves * Math.sin(wave) * (0.3 + share) + away * 0.5 * Math.sin(k * 2.4 + share * 3),
          high + 0.14 * k * share + waves * 0.75 * Math.cos(wave * 0.8) + away * 0.35 * share,
          -long * share + away * 0.4 * Math.cos(k + share * 5),
        );
      }
      line.done();
    });
  }
  update(0);
  return { group, update };
}
