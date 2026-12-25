/**
 * An insect, a spider or a crab as a creature that is told in words what it does (`createCreature` of creature-figure.js): on foot its steps hold the ground however it is
 * moved; one with wings beats them while it flies, leans into its way and folds them when it sits; dead, it lies on its back.
 * @level whole
 * @module
 */
import * as THREE from 'three';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { insectSkins } from '../../geometry/animals/insect-kinds.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { movingHide } from './creature-material.js';
import { legsMotion, wingsMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

const EASE = 9, // a second, how soon it steps out, stands, opens its wings and folds them
  MOST = 0.37, // strides a frame: faster legs than this cannot be seen, and must not seem to run backwards
  STEPS_IN_A_TURN = 0.3, // strides to a radian it turns on the spot
  LEANS = 0.5, // radians at the most, into its way and into its turns
  POWDERED = new Set(['moth', 'butterfly']); // their wings are solid with scales: all others' are clear

/**
 * One of them. Its group stands on the ground under it, or is where it flies.
 *
 * @param {object} breed What `breedKind` (geometry/animals/breeds.js) gives.
 * @param {object} breed.numbers Its body, length and movement (`insectKind`).
 * @param {object} options
 * @param {(motion: object) => THREE.Material} [options.material] Makes the hide its own motion moves; `movingHide` if not given.
 * @param {number} options.size Its size against its kind's.
 * @param {number} options.seed 0 to 1, sets its wings and its feelers out of step with the others'.
 * @returns {object} `group`, `height` and `length` in metres, `move` as `createCreature` has it, and `dispose`.
 */
export function createOne({ numbers }, { material = movingHide, size, seed }) {
  const length = numbers.long * size,
    { gait, beat, glide } = numbers,
    motion = gait ? legsMotion(gait) : wingsMotion({ ...beat, clear: !POWDERED.has(numbers.body) }),
    eye = new THREE.Vector3(), // it stands at its own root, so it always has its full skin
    crowd = createMovingCrowd({
      ...{ bodies: atOnce(insectSkins(numbers)), material: material(motion), film: motion.film && material(motion.film), motion },
      ...{ values: { [gait ? 'aStep' : 'aFlap']: 4 }, count: 1, within: 1, name: 'Insect' },
    }),
    group = new THREE.Group(),
    body = new THREE.Group(),
    before = new THREE.Vector3(NaN),
    now = [0, 0, gait ? 0 : 1, 0], // strides or beats, how much of them, and how it turns or how far its wings are closed; its own time
    lying = { on: 0 };
  let heading = 0,
    t = 40 * seed;
  now[0] = seed;
  body.rotation.order = 'YXZ';
  body.add(crowd.group);
  group.add(body);

  function walk(dt, gone, turned, gone3) {
    const steps = Math.min(MOST, gone / (length * gait.stride) + Math.abs(turned) * STEPS_IN_A_TURN),
      moving = dt > 0 && !gone3 ? clamp((steps / dt - 0.1) / 0.7, 0, 1) : 0,
      ease = 1 - Math.exp(-EASE * dt);
    now[0] = (now[0] + steps) % 1;
    now[1] += (moving - now[1]) * ease;
    now[2] += ((steps > 1e-4 ? clamp(turned / Math.max(steps, 0.02), -0.7, 0.7) : 0) - now[2]) * ease;
    now[3] = t * 2.4 + seed * 9;
  }
  function flap(dt, flies) {
    const ease = 1 - Math.exp(-EASE * dt),
      held = glide && 0.5 + 0.5 * Math.sin(t * 2.1 + seed * 9) < glide ? 0.15 : 1; // now and then it sails on open wings
    now[0] = (now[0] + dt * TAU * beat.rate) % TAU;
    now[1] += ((flies ? held : 0) - now[1]) * ease;
    now[2] += ((flies ? 0 : 1) - now[2]) * ease;
    now[3] = t;
  }

  return {
    ...{ group, body, length, height: 0.4 * length, dispose: crowd.dispose },
    move(dt, act, ground) {
      const { position, rotation } = group,
        known = dt > 0 && before.x === before.x,
        gone = known ? Math.hypot(position.x - before.x, position.z - before.z) : 0,
        turned = known ? cycleDelta(heading, rotation.y, TAU) : 0,
        dead = !!(act.dead || act.floored),
        flies = !!beat && !!act.fly && !dead,
        ease = Math.min(1, EASE * dt);
      t += dt;
      before.copy(position);
      heading = rotation.y;
      if (gait) walk(dt, gone, turned, dead);
      else flap(dt, flies);
      lying.on += ((dead ? 1 : 0) - lying.on) * ease;
      const pace = flies && dt > 0 ? gone / dt : 0;
      body.rotation.x += (clamp(0.12 * pace, 0, LEANS) - body.rotation.x) * ease;
      body.rotation.z = flies
        ? body.rotation.z + (clamp((-0.12 * turned) / Math.max(dt, 1e-4), -LEANS, LEANS) - body.rotation.z) * ease
        : Math.PI * lying.on;
      // on its back it lies on its own back, not over the ground
      body.position.y =
        (flies ? numbers.bob * length * 0.5 * Math.sin(now[0]) * now[1] : 0.42 * length * lying.on) +
        (ground && !flies ? ground(position.x, position.z) - position.y : 0);
      crowd.begin(eye);
      crowd.place(0, 0, 0, 0, length, now);
      crowd.end();
    },
  };
}
