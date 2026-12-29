/**
 * The bird a visitor is while they fly: they look out of its eyes, as they do on foot, and of itself they see only the small head with its bill, at the foot of the picture. The camera is
 * `createPlayer`'s and is never touched. The head lies still in the view whichever way one looks, and does nothing by itself. On foot, in a room, and in a film that has taken the camera there
 * is none.
 *
 * ```js
 * const { player, input, update, applyCamera } = createPlayer(spaces, { fly: 24, flyFast: 70 }),
 *   bird = createVisitorBird({ parent: scene, spaces, input });
 * // each frame
 * update(1 / 60);
 * bird.update(1 / 60);
 * applyCamera(camera); // of createPlayer: the visitor's own eyes
 * bird.applyTo(camera);
 * bird.carriedIn(temporalAA.carryHistory); // the smoothed picture is told that it goes along
 * ```
 *
 * `createWalkAndFly` and `createWorld` do that by themselves.
 *
 * @level world
 * @need a visitor who flies as a bird and sees a little of it
 * @module
 */
import * as THREE from 'three';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { glidePose } from '../../motion/animals/bird-gaits.js';
import { POSE, WING, poseBird } from '../../motion/animals/bird-pose.js';
import { createBirdFigure } from './bird-figure.js';

/** Where the shoulders of the bird are in the view of who flies it, metres and radians, for one of its kind's own size: the further off, the smaller its head. */
export const WORN_BIRD = Object.freeze({
  under: 0.97, // under the eyes: a hand lower and the head is out of the picture, higher and the neck is in it,
  before: 1.2, // and before them
  bill: 0.55, // how far its bill is up, so that it shows over the brow
});

const COMES = 0.9, // seconds its head takes to come into the picture as one takes off,
  GOES = 0.45, // and out of it
  SINKS = 0.3, // metres under its place, for one of its kind's own size, where it comes from
  SHEEN = ['0.35', '1.5'], // of the sky's light, along the rims of its feathers, by day, and how much more in the dark: they stand out from the ground at dusk, and are never as light as what is white
  ON_TOP = '0.1', // of that, on all that lies open to the sky
  CALLS = [40, 110], // seconds between two of its calls
  FILLS = { across: 0.12, along: 0.32, under: 0.12, over: 0.2 }; // of its span, the room it takes about its shoulders with its wings shut

/**
 * What a bird near the eye is drawn with where a world has no material of its own for figures: feathers without a gloss, through which the light behind a spread wing comes.
 *
 * @returns {THREE.MeshStandardMaterial}
 */
export function featherMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aThin; varying float vThin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = aThin;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace(
      '#include <lights_fragment_begin>',
      /* glsl */ `#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
  { float behind = max(0.0, -dot(normal, directionalLights[0].direction)); reflectedLight.directDiffuse += vThin * 0.4 * behind * directionalLights[0].color * BRDF_Lambert(material.diffuseColor); }
#endif
  float dim = exp(-1.6 * dot(irradiance, vec3(0.3333))),
    open = ${ON_TOP} * dim * saturate(dot(geometryNormal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  reflectedLight.indirectDiffuse += (${SHEEN[0]} + ${SHEEN[1]} * dim) * irradiance * RECIPROCAL_PI * max(open, pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0));`,
    );
  };
  material.customProgramCacheKey = () => 'bird-feathers';
  return material;
}

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What it flies in.
 * @param {{ space: object }} options.spaces The `createSpaces` the visitor goes about in.
 * @param {{ fly: boolean }} options.input What the visitor asks for (`createPlayer`).
 * @param {string | object} [options.kind='eagle'] What bird: a name of bird-breeds.js, a world's own, or a row like one. `eagle` is the golden eagle, `bonelli` Bonelli's.
 * @param {object} [options.look] Its own colours over its kind's.
 * @param {number} [options.size=0.36] How many times as large as its kind it is made, at as many times its distance: the picture of it is the same, and small it is in no wall one stands before.
 * @param {THREE.Material} [options.material] A material for skinned figures that reads the corners' colours; `featherMaterial` if not given.
 * @param {Partial<typeof WORN_BIRD>} [options.worn] Changes to {@link WORN_BIRD}: how much of it is seen.
 * @param {() => void} [options.onCall] Told when it calls, which is seldom.
 * @returns {{ group: THREE.Group, update: (seconds: number) => void, applyTo: (camera: THREE.Camera) => void,
 *   carriedIn: (carry: (object: THREE.Object3D | null, room?: THREE.Box3) => void) => void, hide: () => void, rest: () => void, settle: () => void, isShown: () => boolean, dispose: () => void }}
 *   `update` once a frame, and `applyTo` once the camera stands at the visitor's eyes; `carriedIn` tells a smoothed picture (`carryHistory`) what goes along with it; `hide` takes it out of the
 *   picture until `applyTo` is called again, as for a film; `rest` ends the flight at once; `settle` has it in its place at once, where the visitor has been put.
 */
export function createVisitorBird({
  parent,
  spaces,
  input,
  kind: named = 'eagle',
  look: colours,
  size = 0.36,
  material = featherMaterial(),
  worn = {},
  onCall = () => {},
}) {
  const kind = birdKind(named),
    { group, bird } = createBirdFigure({ kind, look: colours, material }),
    { frame, skeleton } = bird,
    { under, before, bill } = { ...WORN_BIRD, ...worn },
    pose = glidePose(frame, new Float32Array(POSE.count), 0),
    span = kind.span / frame.stands.height, // in the group's own measure
    fills = new THREE.Box3(
      new THREE.Vector3(-FILLS.across, -FILLS.under, -FILLS.along).multiplyScalar(span),
      new THREE.Vector3(FILLS.across, FILLS.over, FILLS.along).multiplyScalar(span),
    ),
    ahead = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI); // its nose is at +z, and a camera looks along -z
  let come = 0, // how far its head has come into the picture, 0 to 1
    calls = CALLS[0],
    isCarried = false; // whether the picture has been told of it

  for (const side of [0, 1]) pose[POSE.wing + side * WING.count + WING.shut] = 1; // folded, and out of the picture
  pose[POSE.headPitch] += bill;
  poseBird(frame, pose, skeleton.matrices);
  skeleton.sent();
  group.scale.multiplyScalar(size);
  group.visible = false;
  group.traverse(part => (part.castShadow = false)); // so much of a bird would throw the shadow of a stone
  parent.add(group);

  // within a building and under a lid, as the top of the sea, no bird flies
  function mayShow() {
    const { flyInside, flightRoom, flight } = spaces.space;
    return !flyInside && flightRoom === undefined && flight?.ceiling === undefined;
  }
  const hide = () => void (group.visible = false);

  return {
    group,
    update(seconds) {
      come = clamp(come + (input.fly ? seconds / COMES : -seconds / GOES), 0, 1);
      if (!group.visible || (calls -= seconds) > 0) return;
      calls = CALLS[0] + (CALLS[1] - CALLS[0]) * Math.random();
      onCall();
    },
    applyTo(camera) {
      group.visible = come > 0 && mayShow();
      if (!group.visible) return;
      group.quaternion.copy(camera.quaternion).multiply(ahead);
      group.position
        .set(0, -under - SINKS * (1 - sstep(0, 1, come)), -before)
        .multiplyScalar(size)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
    },
    carriedIn(carry) {
      if (group.visible) carry(group, fills);
      else if (isCarried) carry(null);
      isCarried = group.visible;
    },
    hide,
    rest() {
      hide();
      come = 0;
    },
    settle() {
      if (input.fly) come = 1;
    },
    isShown: () => group.visible,
    dispose() {
      group.removeFromParent();
      skeleton.dispose();
    },
  };
}
