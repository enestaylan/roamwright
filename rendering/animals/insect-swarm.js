/**
 * A swarm of insects, bats or other small fliers on their own wings: near ones with every leg, far ones a light body with four wings.
 *
 * ```js
 * const swarm = createInsectSwarm({ ...insectCrowd('wasp'), count: 20, manner: 'hover', anchors: [0, 1.5, 0], eye, material: () => new THREE.MeshStandardMaterial() });
 * scene.add(swarm.mesh);
 * swarm.update(seconds);
 * ```
 *
 * @level place
 * @need bees, hornets or bats that hover and dart about a place
 * @module
 */

import { createInsectFlight } from '../../motion/animals/insect-flight.js';
import { wingsMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

/**
 * @param {object} options
 * @param {object | Promise<object>} options.bodies Its skins as `createMovingCrowd` takes them (geometry/animals/winged-insects.js, skin-flier.js).
 * @param {object} options.beat How the kind beats its wings (the row's `beat`).
 * @param {(motion: object) => import('three').Material} options.material Makes the hide this swarm's own motion moves.
 * @param {number} options.count
 * @param {string} options.manner A key of `FLIGHTS` (motion/animals/insect-flight.js).
 * @param {ArrayLike<number>} options.anchors x, y, z of each place it keeps to.
 * @param {number} [options.spread] Metres of room about each.
 * @param {number} options.size The length of a body in metres, each a little its own.
 * @param {number} [options.seed]
 * @param {number} [options.round] Metres: somebody so thick stands in its middle, and it flies round about them.
 * @param {number} [options.glide] The share of the time it holds its wings still; `options.bob` how far a beat throws its body, in its lengths.
 * @param {{ x: number, y: number, z: number }} options.eye The viewer's place in the world, read each frame.
 * @param {number} [options.within] Metres from the eye within which one has its full skin; by its size when left out.
 * @returns {{ mesh: import('three').Group, update: (t: number, settled?: number) => void, glow: import('three').Color, dispose: () => void }}
 */
export function createInsectSwarm({
  bodies,
  beat,
  material,
  count,
  manner,
  anchors,
  spread = 1,
  size,
  seed = 1,
  glide = 0,
  bob = 0,
  round = 0,
  eye,
  within = size * 90,
}) {
  const motion = wingsMotion(beat),
    { fly } = createInsectFlight({ count, manner, anchors, spread, seed, beat, size, glide, bob, round }),
    numbers = [0, 0, 0, 0],
    sizes = Float32Array.from({ length: count }, (_, i) => size * (0.88 + 0.24 * ((i * 0.618) % 1)));
  const crowd = createMovingCrowd({
    bodies,
    material: material(motion),
    motion,
    values: { aFlap: 4 },
    count,
    within,
    shade: beat.blurred ? 0 : within,
    name: 'Swarm',
  });
  return {
    mesh: crowd.group,
    glow: motion.uniforms.uGlow.value,
    update(t, settled = 0) {
      crowd.begin(eye);
      for (let i = 0; i < count; i++) {
        const flying = fly(i, t, settled);
        numbers[0] = flying.phase;
        numbers[1] = flying.strength;
        numbers[2] = flying.closed;
        numbers[3] = t + i;
        crowd.place(flying.x, flying.y, flying.z, flying.yaw, sizes[i], numbers, undefined, flying.pitch, flying.roll);
      }
      crowd.end();
    },
    dispose: crowd.dispose,
  };
}
