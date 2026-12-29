/**
 * A crowd of small animals on legs (spiders, beetles, ants, scorpions, lizards) that are only told where they are: each one's steps come
 * of how far it has gone since it was last put down, so its feet hold the ground however it is moved, and it stands when it stops.
 *
 * ```js
 * const beetles = createWalkerCrowd({ ...insectCrowd('beetle'), count: 3, eye, material: () => new THREE.MeshStandardMaterial() });
 * scene.add(beetles.mesh);
 * beetles.begin(seconds); // each frame
 * for (let i = 0; i < 3; i++) beetles.place(i, i, 0, seconds * 0.2, 0, 0.1); // x, y, z, the way it faces, its length
 * beetles.end();
 * ```
 *
 * @level place
 * @need many beetles or crabs whose legs step true wherever I move them
 * @module
 */

import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { legsMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

const MOST = 0.37, // strides a frame: faster legs than this cannot be seen, and must not seem to run backwards
  JUMP = 25, // lengths of its body in a frame past which it was set down elsewhere and did not walk
  KEPT = 9; // numbers kept of each: where it was, the way it faced, its strides, how high it steps, its turn
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * @param {object} options
 * @param {object} options.bodies Its skins (geometry/animals/spider-body.js and its like).
 * @param {object} options.gait The row's gait, for `legsMotion`.
 * @param {(motion: object) => THREE.Material} options.material Makes the hide its own motion moves.
 * @param {number} options.count
 * @param {{ x: number, y: number, z: number }} options.eye The viewer's place in the world.
 * @param {number} [options.within] Metres from the eye within which one has its full skin, and `shade` within which it casts a shadow (0 none).
 * @param {string} [options.name]
 */
export function createWalkerCrowd({ bodies, gait, material, count, eye, within, shade, name = 'Walkers' }) {
  const motion = legsMotion(gait),
    crowd = createMovingCrowd({ bodies, material: material(motion), motion, values: { aStep: 4 }, count, within, shade, name }),
    kept = new Float32Array(count * KEPT),
    met = new Uint8Array(count),
    numbers = [0, 0, 0, 0];
  let now = 0,
    dt = 0;

  /** Starts a frame at `t` seconds. */
  function begin(t) {
    dt = Math.min(0.1, Math.max(0, t - now));
    now = t;
    crowd.begin(eye);
  }
  /** Puts animal `i` where its matrix says, with its size (the matrix's scale) and its tint. */
  function put(i, matrix, size, tint) {
    const elements = matrix.elements,
      offset = i * KEPT,
      dx = elements[12] - kept[offset],
      dy = elements[13] - kept[offset + 1],
      dz = elements[14] - kept[offset + 2],
      gone = Math.sqrt(dx * dx + dy * dy + dz * dz) / size;
    // how far it turned: the way it faced against the side it faces now
    const turned = -(kept[offset + 3] * elements[0] + kept[offset + 4] * elements[1] + kept[offset + 5] * elements[2]) / size;
    if (met[i] && gone < JUMP) {
      const ahead = (dx * elements[8] + dy * elements[9] + dz * elements[10]) / size < -0.5 * gone * size ? -1 : 1,
        steps = Math.min(MOST, gone / gait.stride + Math.abs(turned) * 0.3),
        moving = dt > 0 ? sstep(0.05, 0.4, steps / dt / 2) : 0,
        ease = 1 - Math.exp(-14 * dt);
      kept[offset + 6] = (kept[offset + 6] + ahead * steps + 1) % 1;
      kept[offset + 7] += (moving - kept[offset + 7]) * ease;
      kept[offset + 8] += ((steps > 1e-4 ? Math.max(-0.7, Math.min(0.7, turned / Math.max(steps, 0.02))) : 0) - kept[offset + 8]) * ease;
    } else {
      met[i] = 1;
      kept[offset + 6] = (i * 0.618) % 1;
      kept[offset + 7] = kept[offset + 8] = 0;
    }
    kept[offset] = elements[12];
    kept[offset + 1] = elements[13];
    kept[offset + 2] = elements[14];
    kept[offset + 3] = elements[8] / size;
    kept[offset + 4] = elements[9] / size;
    kept[offset + 5] = elements[10] / size;
    numbers[0] = kept[offset + 6];
    numbers[1] = kept[offset + 7];
    numbers[2] = kept[offset + 8];
    numbers[3] = now * 2.4 + i * 1.7;
    crowd.put(matrix, numbers, tint);
  }
  /** The same by where it stands and its yaw, pitch and roll. */
  function place(i, x, y, z, yaw, size, tint, pitch = 0, roll = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll)), _s.setScalar(size));
    put(i, _m, size, tint);
  }
  return {
    mesh: crowd.group,
    begin,
    put,
    place,
    end: crowd.end,
    /** What animal `i` last sent its legs: strides, how high it steps, its turn. */
    stepping: i => [kept[i * KEPT + 6], kept[i * KEPT + 7], kept[i * KEPT + 8]],
    dispose: crowd.dispose,
  };
}
