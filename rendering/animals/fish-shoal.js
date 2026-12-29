/**
 * Small fish that swim in the vertex shader: a crowd of them wherever they are put, and a shoal that goes as one along a path.
 *
 * ```js
 * const herring = createFishShoal({
 *   ...{ kind: 'herring', count: 60, speed: 1, eye, material: () => new THREE.MeshStandardMaterial() },
 *   path: (t, out) => ((out[0] = Math.sin(t / 9) * 8), (out[1] = -2), (out[2] = Math.cos(t / 9) * 8)),
 * });
 * scene.add(herring.mesh);
 * herring.update(seconds);
 * ```
 *
 * @level whole
 * @need a shoal of small fish that swims along a path
 * @module
 */

import { smallFish } from '../../geometry/animals/fish-body.js';
import { fishKind } from '../../geometry/animals/fish-kinds.js';
import { SWIMS } from '../../motion/animals/fish-swim.js';
import { createShoal } from '../../motion/animals/shoal-swim.js';
import { swimMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

/**
 * Small fish drawn together in one or two draws, each swimming with a wave of its own; {@link createFishShoal} says where they go.
 *
 * @param {object} options
 * @param {number} options.count How many there are.
 * @param {(motion: object) => THREE.Material} options.material Makes their material for the motion it is given.
 * @param {THREE.Vector3} options.eye The viewer.
 * @param {number} options.within Metres from the eye within which a fish has its full skin.
 * @param {number} [options.shade=0] Metres within which it throws a shadow (0 for none).
 * @param {string | object} [options.kind='herring'] The kind of fish, by its name (geometry/animals/fish-kinds.js) or as `fishKind` gives it.
 * @param {object} [options.colours] Colours over its kind's, as a form's `colours`.
 * @returns {object} `mesh` to add to the scene; `begin()`, one call for each fish and `end()` each frame.
 */
export function createSmallFish({ count, material, eye, within, shade = 0, kind = 'herring', colours }) {
  const { form, colours: own } = kind.form ? kind : fishKind(kind),
    worn = { ...own, ...colours },
    motion = swimMotion(SWIMS.tail),
    crowd = createMovingCrowd({
      bodies: { near: smallFish(form, false, worn), far: smallFish(form, true, worn) },
      material: material(motion),
      motion,
      values: { aSwim: 4 },
      count,
      within,
      shade,
      name: 'Small fish',
    }),
    numbers = [0, 0, 0, 0];
  return {
    mesh: crowd.group,
    begin: () => crowd.begin(eye),
    /** One fish: where, which way, its length, the beat its tail is at (radians), how hard it swims and how it bends. */
    put(x, y, z, yaw, pitch, roll, length, beat, strength = 1, bend = 0, tint) {
      numbers[0] = beat % (Math.PI * 2);
      numbers[1] = strength;
      numbers[2] = bend;
      crowd.place(x, y, z, yaw, length, numbers, tint, pitch, roll);
    },
    end: crowd.end,
    dispose: crowd.dispose,
  };
}

/**
 * A shoal: `update(t)` each frame.
 *
 * @param {object} options As `createSmallFish`, and:
 * @param {number} [options.length] A fish's length in metres; its kind's if not given.
 * @param {(t: number, out: number[]) => void} options.path The middle of the shoal at a time, x, y, z in metres.
 * @param {number} options.speed About how fast it goes, metres a second.
 * @param {number} [options.apart] Lengths from one fish to the next, over 1.
 * @param {number[]} [options.shape] How the shoal is drawn out: across, up and along.
 * @returns {object} `mesh` to add to the scene, `reach` its half size in metres, and `update`.
 */
export function createFishShoal({ kind: asked = 'herring', length: told, path, speed, apart, shape, ...options }) {
  const kind = asked.form ? asked : fishKind(asked),
    length = told ?? kind.long,
    fish = createSmallFish({ within: length * 32, ...options, kind }),
    shoal = createShoal({ count: options.count, length, apart, shape });
  return {
    mesh: fish.mesh,
    reach: shoal.reach,
    update(t) {
      fish.begin();
      for (let i = 0; i < options.count; i++) {
        const f = shoal.fish(i, t, path, speed);
        fish.put(f.x, f.y, f.z, f.yaw, f.pitch, f.roll, f.size, f.beat, f.strength, f.bend);
      }
      fish.end();
    },
    dispose: fish.dispose,
  };
}
