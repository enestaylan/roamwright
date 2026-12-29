/**
 * Animals that lie where they lie (seals on a beach), each breathing in its own time and now and then turning its head to look about.
 *
 * ```js
 * const [far, near] = sealAtOnce({ kind: 'seal' });
 * const seals = createRestingCrowd({
 *   ...{ bodies: { near, far }, rest: SEAL_REST, eye, material: () => new THREE.MeshStandardMaterial() },
 *   animals: [0, 3, 7].map(x => ({ matrix: new THREE.Matrix4().setPosition(x, 0, -4) })),
 * });
 * scene.add(seals.mesh);
 * seals.update(seconds);
 * ```
 *
 * @level place
 * @need seals or cattle that lie on a beach, breathe and now and then look up
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { restMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

const _p = new THREE.Vector3();

/**
 * A herd or flock that lies at rest, breathing and turning its heads, each animal in its own time, in one or two draws.
 *
 * @param {object} options
 * @param {object | Promise<object>} options.bodies Its skins, as `createMovingCrowd` takes them.
 * @param {{ chest: number[], neck: number[] }} options.rest Where its chest swells and its neck turns, for `restMotion`.
 * @param {(motion: object) => THREE.Material} options.material Makes the hide's material for the motion it is given.
 * @param {{ matrix: THREE.Matrix4, tint?: number[] }[]} options.animals Where each lies.
 * @param {{ x: number, y: number, z: number }} options.eye The viewer.
 * @param {number} [options.within] Metres from the eye within which one has its full skin.
 * @param {number} [options.shade] Metres within which it casts a shadow.
 * @param {number} [options.range] Metres past which it is not drawn.
 * @param {number} [options.breath] Seconds to a breath.
 * @param {string} [options.name] What its meshes are called, for whoever measures them.
 * @returns {{ mesh: THREE.Object3D, update: (t: number) => void }} Add `mesh` to the scene and call `update` each frame with the
 *   clock, seconds.
 */
export function createRestingCrowd({
  bodies,
  rest,
  material,
  animals,
  eye,
  within,
  shade,
  range = Infinity,
  breath = 5,
  name = 'At rest',
}) {
  const motion = restMotion(rest),
    crowd = createMovingCrowd({
      bodies,
      material: material(motion),
      motion,
      values: { aRest: 4 },
      count: animals.length,
      within,
      shade,
      name,
    }),
    numbers = [0, 0, 0, 0],
    from = new THREE.Vector3();
  return {
    mesh: crowd.group,
    update(t) {
      crowd.begin(eye);
      crowd.group.worldToLocal(from.copy(eye));
      for (let i = 0; i < animals.length; i++) {
        const { matrix, tint } = animals[i];
        if (_p.setFromMatrixPosition(matrix).distanceToSquared(from) > range * range) continue;
        const own = (i * 0.618) % 1,
          // it looks one way for a while, then another; most of the time it sleeps
          look = t * (0.05 + 0.04 * own) + own * 40,
          step = Math.floor(look),
          turn = k => Math.sin(k * 12.9 + own * 78) * (Math.sin(k * 4.1 + own * 31) > 0.1 ? 1 : 0.1),
          ease = Math.min(1, (look - step) * 9),
          e = ease * ease * (3 - 2 * ease);
        numbers[0] = ((t / (breath * (0.85 + 0.3 * own)) + own) % 1) * TAU;
        numbers[1] = (turn(step - 1) + (turn(step) - turn(step - 1)) * e) * 0.55;
        numbers[2] = 0.1 * Math.sin(t * 0.31 + own * 20);
        crowd.put(matrix, numbers, tint);
      }
      crowd.end();
    },
    dispose: crowd.dispose,
  };
}
