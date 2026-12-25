/**
 * A dog, a cat or another of their kin as a creature that is told in words what it does (`createCreature` of creature-figure.js): it walks, trots and runs by how fast it is
 * moved, sniffs the ground, sits, lies, stands on guard, bites and falls.
 * @level whole
 * @module
 */
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { noseDown } from './animal-canine-cast.js';
import { buildCanine } from './animal-canine-figure.js';
import { creatureMaterial } from './creature-material.js';

/**
 * One of them.
 *
 * @param {object} breed What `breedKind` (geometry/animals/breeds.js) gives.
 * @param {object} breed.look What `buildCanine` takes. @param {number} breed.high Metres to its withers. @param {object} breed.options The world's kit.
 * @param {object} options
 * @param {import('three').Material} [options.material] Its coat; `creatureMaterial` if not given.
 * @param {[object, object]} options.skins Its far and its near skin.
 * @param {number} options.seed 0 to 1, sets its idling out of step with the others'.
 * @param {number} options.size Its size against its kind's.
 * @returns {object} What `buildCanine` gives, and `move`, as `createCreature` has it.
 */
export function createOne({ look, high, options }, { material = creatureMaterial(), skins, seed, size }) {
  const figure = buildCanine(look, material, options, skins),
    { group } = figure,
    state = { rig: figure.rig, group, seed, pose: 'idle', x: 0, y: 0, z: 0, yaw: 0, fixY: null, cur: null, hs: null, lookAt: null };
  group.scale.multiplyScalar(size);
  let t = 40 * seed,
    nose = 0;
  return {
    ...figure,
    height: 1.25 * high * size,
    move(dt, act, ground) {
      state.x = group.position.x;
      state.y = group.position.y;
      state.z = group.position.z;
      state.yaw = group.rotation.y;
      state.lookAt = act.watch ?? null;
      state.pose = poseOf(act);
      caninePose(state, dt, (t += dt), null, ground);
      nose += ((act.graze ? 1 : 0) - nose) * Math.min(1, 3 * dt);
      if (nose > 0.001) noseDown(figure.rig.bones, nose);
    },
  };
}

// What the furred beasts call what a creature is told to do.
function poseOf(act) {
  if (act.dead) return 'dead';
  if (act.floored) return 'supine';
  if (act.rest) return 'kneel';
  if (act.sit) return 'sit';
  if (act.strike) return 'strike';
  if (act.guard) return 'guard';
  return act.low ? 'prowl' : 'idle';
}
