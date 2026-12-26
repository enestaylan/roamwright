/**
 * A bird of any kind as a creature that is told in words what it does (`createCreature` of creature-figure.js): it walks or hops because it is moved, pecks, settles,
 * swims, strikes, flies with its body laid into its turns, and falls.
 * @level whole
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { birdActsState, poseBirdDoing } from '../../motion/animals/bird-acts.js';
import { createBirdFigure } from './bird-figure.js';
import { creatureMaterial } from './creature-material.js';

const GRAVITY = 9.81, // metres a second a second
  MOST = { bank: 0.95, pitch: 0.7 }, // radians it leans into a turn, and up or down its way
  LEANS = 3.5, // a second, how soon it has leaned
  STILL = 0.5; // metres a second under which it hangs level in the air

/**
 * One bird.
 *
 * @param {object} breed What `breedKind` (geometry/animals/breeds.js) gives.
 * @param {object} breed.numbers Its measures (`BirdKind`).
 * @param {number} breed.high Metres it stands.
 * @param {object} options
 * @param {THREE.Material} [options.material] What it is drawn with; `creatureMaterial` if not given.
 * @param {[object, object]} [options.skins] Its lighter and its feathered body, as `breedSkins` makes them.
 * @param {number} options.seed 0 to 1, sets its idling out of step with the others'.
 * @param {number} options.size Its size against its kind's.
 * @returns {object} What `createBirdFigure` gives, and `move`, as `createCreature` has it.
 */
export function createOne({ numbers, high }, { material = creatureMaterial(), skins, seed, size }) {
  const figure = createBirdFigure({ kind: numbers, height: high * size, material, prepared: skins }),
    { group, body, bird } = figure,
    bearing = { bob: 0 },
    a = { bird, group, seed, pose: 'idle', acts: birdActsState(), bearing },
    before = new THREE.Vector3(NaN),
    shoulders = bird.frame.stands.y / bird.frame.stands.height, // in the group's own measure
    pivot = new THREE.Vector3();
  let t = 40 * seed,
    heading = 0;

  // Leaned into its way: by how fast it goes, turns and climbs.
  function lean(dt, aloft) {
    const { position, rotation } = group,
      known = dt > 0 && before.x === before.x,
      fast = known ? Math.hypot(position.x - before.x, position.z - before.z) / dt : 0,
      goes = aloft && fast > STILL,
      turning = known ? cycleDelta(heading, rotation.y, TAU) / dt : 0,
      ease = Math.min(1, LEANS * dt),
      bank = goes ? clamp(Math.atan((-fast * turning) / GRAVITY), -MOST.bank, MOST.bank) : 0,
      pitch = goes ? clamp(Math.atan2(before.y - position.y, fast * dt), -MOST.pitch, MOST.pitch) : 0;
    before.copy(position);
    heading = rotation.y;
    body.rotation.z += (bank - body.rotation.z) * ease;
    body.rotation.x += (pitch - body.rotation.x) * ease;
    // about its shoulders, not about the feet it stands on
    pivot.set(0, shoulders, 0).applyEuler(body.rotation);
    body.position.set(-pivot.x, shoulders - pivot.y, -pivot.z);
  }

  return {
    ...figure,
    move(dt, act, ground) {
      t += dt;
      const aloft = !!act.fly && !act.dead;
      poseBirdDoing(a, act, dt, t);
      lean(dt, aloft);
      const { x, y, z } = group.position;
      if (!aloft) body.position.y += (bearing.bob + (ground ? ground(x, z) - y : 0)) / group.scale.y;
    },
  };
}
