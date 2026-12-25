/**
 * A fish of any kind as a creature that is told in words what it does (`createCreature` of creature-figure.js): it swims because it is moved, bends into its turns,
 * noses down where it feeds, opens its jaws, and goes limp and rolls on its side.
 * @level whole
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { SWIMS, beatsAt, swimFish } from '../../motion/animals/fish-swim.js';
import { creatureMaterial, movingHide } from './creature-material.js';
import { createFishFigure } from './fish-figure.js';
import { createSmallFish } from './fish-shoal.js';

const LEANS = 2.5, // a second, how soon it has turned its body to its way
  MOST = { pitch: 0.8, roll: 0.35 }, // radians it points up or down its way, and leans into a turn
  NOSE_DOWN = 0.5, // radians it tips down to feed
  ON_ITS_SIDE = 1.45,
  LIMP = 0.8; // a second, how soon the life goes out of it

// A great fish on its bones.
function jointed(kind, { material, skins, length }) {
  const { rig, mesh, group, ...figure } = createFishFigure({ ...kind, long: length }, material, skins);
  return {
    ...{ ...figure, mesh, rig },
    drawn: group,
    swim: (dt, speed, turning, open, life) => swimFish(rig, dt, speed, turning, open, life),
  };
}

// One of a shoal by itself: it is bent as it is drawn.
function shaderBent(kind, { material, length }) {
  const near = new THREE.Vector3(), // it stands at its own root, so it always has its full skin
    fish = createSmallFish({ count: 1, kind, material, eye: near, within: 1, shade: 1 }),
    state = { phase: 0, bend: 0 };
  return {
    drawn: fish.mesh,
    dispose: fish.dispose,
    swim(dt, speed, turning, _open, life) {
      state.phase += dt * TAU * beatsAt(SWIMS.tail, speed, length) * life;
      state.bend += (clamp(turning, -1.2, 1.2) * 0.3 - state.bend) * Math.min(1, 3 * dt);
      fish.begin();
      fish.put(0, 0, 0, 0, 0, 0, length, state.phase, Math.min(1, 0.5 + Math.abs(speed)) * life, state.bend);
      fish.end();
    },
  };
}

/**
 * One fish. Its group stands at the middle of its body, in the water.
 *
 * @param {object} breed What `breedKind` (geometry/animals/breeds.js) gives.
 * @param {object} breed.numbers Its form, length and colours (`fishKind`).
 * @param {object} options
 * @param {THREE.Material | ((motion: object) => THREE.Material)} [options.material] The hide a great fish is drawn with, or what makes that of a small one, which is bent as
 *   it is drawn; `creatureMaterial` and `movingHide` if not given.
 * @param {[object, object]} [options.skins] A great fish's far and near skin, as `breedSkins` makes them.
 * @param {number} options.size Its size against its kind's.
 * @returns {object} `group`, `height`, `length` in metres, and `move`, as `createCreature` has it: `graze` feeds, `strike` bites, `dead` floats on its side.
 */
export function createOne({ numbers }, { material, skins, size }) {
  const length = numbers.long * size,
    { drawn, swim, ...figure } = numbers.small
      ? shaderBent(numbers, { material: material ?? movingHide, length })
      : jointed(numbers, { material: material ?? creatureMaterial(true), skins, length }),
    group = new THREE.Group(),
    body = new THREE.Group(),
    before = new THREE.Vector3(NaN),
    deep = Math.max(...numbers.form.sections.map(([, middle, , down]) => down - middle)) * 0.5 * length;
  let heading = 0,
    life = 1;
  body.rotation.order = 'YXZ';
  body.add(drawn);
  group.add(body);
  return {
    ...figure,
    group,
    body,
    length,
    height: 2 * deep,
    move(dt, act, ground) {
      const { position, rotation } = group,
        known = dt > 0 && before.x === before.x,
        flat = known ? Math.hypot(position.x - before.x, position.z - before.z) / dt : 0,
        climb = known ? (position.y - before.y) / dt : 0,
        turning = known ? cycleDelta(heading, rotation.y, TAU) / dt : 0,
        gone = act.dead || act.floored,
        ease = Math.min(1, LEANS * dt),
        feeds = act.graze ? NOSE_DOWN : 0,
        pitch = gone ? 0 : feeds - clamp(Math.atan2(climb, Math.max(flat, 0.15 * length)), -MOST.pitch, MOST.pitch),
        roll = gone ? ON_ITS_SIDE : clamp(-0.4 * turning, -MOST.roll, MOST.roll);
      before.copy(position);
      heading = rotation.y;
      life = Math.max(0, Math.min(1, life + (gone ? -1 : 1) * LIMP * dt));
      body.rotation.x += (pitch - body.rotation.x) * ease;
      body.rotation.z += (roll - body.rotation.z) * ease;
      // never through the bottom
      body.position.y = ground ? Math.max(0, ground(position.x, position.z) + deep - position.y) : 0;
      swim(dt, Math.hypot(flat, climb) / length, gone ? 0 : turning, act.strike ? 1 : act.graze ? 0.35 : 0, life);
    },
  };
}
