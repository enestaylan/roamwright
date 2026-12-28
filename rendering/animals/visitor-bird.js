/**
 * The bird a visitor is while they fly: `createPlayer` steers it as ever, and it is seen from behind and a little above, beating, gliding, leaning into its turns, stooping and landing on its
 * feet (`motion/animals/steered-bird.js`), by an eye that keeps out of walls (`motion/visitor/following-eye.js`). On foot, in a room, and in a film that has taken the camera there is no bird,
 * and the camera is left where it is. A key (V) or the wheel goes into the bird's own head and out again, which is kept for the next visit; holding X looks about while it flies on.
 *
 * ```js
 * const { player, input, update, applyCamera } = createPlayer(spaces, { fly: 24, flyFast: 70 }),
 *   bird = createVisitorBird({ parent: scene, spaces, player, input, name: 'town' });
 * // each frame
 * update(1 / 60);
 * bird.update(1 / 60);
 * applyCamera(camera); // of createPlayer: the visitor's own eyes
 * bird.applyTo(camera);
 * ```
 *
 * `createWalkAndFly` and `createWorld` do that by themselves.
 *
 * @level world
 * @need a visitor who flies as a bird, seen from behind
 * @module
 */
import * as THREE from 'three';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { createSteeredBird } from '../../motion/animals/steered-bird.js';
import { poseBird } from '../../motion/animals/bird-pose.js';
import { FOLLOWING_EYE, createFollowingEye } from '../../motion/visitor/following-eye.js';
import { createBirdFigure } from './bird-figure.js';
import { createSlipstream } from './bird-slipstream.js';

const DRAWS_BACK = 1.15, // seconds the eye takes from the visitor's own eyes to its place behind the bird
  SPAN = 2.1, // metres of the wings that the distances of `FOLLOWING_EYE` are for: from behind a larger bird the eye stands as many times as far
  SEEN_FROM = 1.05, // metres from the bird: nearer, its feathers would fill the picture
  CLEAR = 0.4, // metres the eye keeps from a wall and the ground
  ROOM = 32, // metres about the bird in which it is asked what is near
  THROWN = 14, // metres in one frame, over what it flies, at which the visitor has been put somewhere else
  ALOFT = 3, // metres of air under one's feet from which one does not spring off the ground
  STEPS = 28, // of the way from the bird to the eye, at the most
  LEAVES = 0.15, // of a landing, after which the eye goes back into the visitor's head,
  THERE = 0.8, //   and where it is there
  SHEEN = '0.35', // of the sky's light, along the rims of its feathers: they stand out from the ground at dusk
  CALLS = [40, 110]; // seconds between two of its calls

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
  reflectedLight.indirectDiffuse += ${SHEEN} * irradiance * RECIPROCAL_PI * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0);`,
    );
  };
  material.customProgramCacheKey = () => 'bird-feathers';
  return material;
}

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What it flies in.
 * @param {object} options.spaces The `createSpaces` the visitor goes about in: its `space`, `overhead` and `solids`.
 * @param {{ x: number, y: number, z: number, vx: number, vy: number, vz: number, yaw: number, pitch: number, grounded: boolean }} options.player The visitor (`createPlayer`).
 * @param {{ fly: boolean, run: boolean, right: number, forward: number, up: number }} options.input What they ask for.
 * @param {string | object} [options.kind='eagle'] What bird: a name of bird-breeds.js, a world's own, or a row like one. `eagle` is the golden eagle, `bonelli` Bonelli's.
 * @param {object} [options.look] Its own colours over its kind's.
 * @param {number} [options.size=1] How many times as large as its kind it is.
 * @param {THREE.Material} [options.material] A material for skinned figures that reads the corners' colours; `featherMaterial` if not given.
 * @param {object} [options.eye] Changes to `FOLLOWING_EYE`, whose distances are else taken by the bird's span: how far behind, how high, how much its horizon leans.
 * @param {object} [options.flight] Changes to `STEERED_FLIGHT`.
 * @param {number} [options.eyeHeight=1.7] Metres the visitor's place is over their feet, as `createPlayer` has it.
 * @param {number} [options.fastest=70] Metres a second at which the eye has drawn back as far as it goes.
 * @param {string | null} [options.name=null] The world's name, under which it is kept whether they fly in the bird's head; not kept without one.
 * @param {(strength: number) => void} [options.onStroke] Told of each stroke of its wings, 0 to 1: how hard.
 * @param {() => void} [options.onCall] Told when it calls, which is seldom.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ group: THREE.Group, bird: object, eye: object, update: (seconds: number) => void, applyTo: (camera: THREE.Camera) => void, look: (across: number, up: number) => void,
 *   letGo: () => void, press: (code: string) => boolean, inHead: (on: boolean) => void, isInHead: () => boolean, zoom: (by: number) => boolean, hide: () => void, rest: () => void, settle: () => void, isShown: () => boolean, dispose: () => void }} `press` takes a key and
 *   says whether it was the bird's; `inHead` puts the eye into its head, or behind it, and keeps that; `zoom` brings the eye nearer (under 1) or further, and says whether anybody flies; `hide` takes the bird out of the picture until the next `update`, as for a
 *   film; `rest` ends the flight without a landing; `settle` has it on the wing at once, where the visitor has been put.
 */
export function createVisitorBird({
  parent,
  spaces,
  player,
  input,
  kind: named = 'eagle',
  look: colours,
  size = 1,
  material = featherMaterial(),
  eye: eyeChanges = {},
  flight = {},
  eyeHeight = 1.7,
  fastest = 70,
  name = null,
  onStroke = () => {},
  onCall = () => {},
  host = globalThis,
}) {
  const kind = birdKind(named),
    figure = createBirdFigure({ kind, look: colours, material }),
    { frame, skeleton } = figure.bird,
    { group } = figure,
    bird = createSteeredBird(frame, { height: eyeHeight / size, ...flight }),
    isStill = !!host.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
    reach = (kind.span * size) / SPAN,
    { back, up, over, close } = FOLLOWING_EYE,
    eye = createFollowingEye({
      room: roomAlong,
      ...{ back: back * reach, up: up * reach, over: over * reach, close: close * reach },
      ...(isStill && { lean: 0, swing: 0 }),
      ...eyeChanges,
    }),
    slipstream = createSlipstream(parent, { colour: kind.plumage.base }),
    key = name && `${name}:flies-in-head`,
    about = { isFast: false, isLeft: true, room: Infinity, over: 0 },
    seen = { yaw: 0, pitch: 0, roll: 0, haste: 0, share: 0, stoop: 0 },
    last = { x: NaN, y: 0, z: 0, yaw: 0, pitch: 0 },
    place = new THREE.Vector3();
  let isFlying = false,
    isLanding = false,
    drawn = 0, // how far the eye has drawn back, 0 to 1
    strokes = 0,
    calls = CALLS[0];

  group.scale.multiplyScalar(size);
  group.visible = false;
  parent.add(group);
  try {
    eye.inHead(!!key && host.localStorage?.getItem(key) === '1', true);
  } catch {} // no storage: it begins behind the bird

  // Under what the visitor flies: the ground, water, a roof.
  function floorAt(x, y, z) {
    const { space, overhead } = spaces,
      ground = (space.flight?.ground ?? space.ground)(x, z),
      water = space.water ? space.waterLevel : -Infinity;
    return Math.max(ground, water, overhead.ground(x, z, y + CLEAR));
  }
  // How far one may go from a point before something is nearer than the eye may come.
  function roomAlong(x, y, z, dx, dy, dz, far) {
    const { solids, space, worldSpace } = spaces,
      crowns = space === worldSpace && spaces.crowns?.distance(x, y, z, far) > CLEAR ? spaces.crowns : null; // among the leaves itself it brushes through them
    let gone = 0;
    for (let i = 0; i < STEPS && gone < far; i++) {
      const atX = x + dx * gone,
        atY = y + dy * gone,
        atZ = z + dz * gone,
        free =
          Math.min(
            solids ? solids.distance(atX, atY, atZ, far + CLEAR) : Infinity,
            atY - floorAt(atX, atY, atZ),
            crowns ? crowns.distance(atX, atY, atZ, far + CLEAR) : Infinity,
          ) - CLEAR;
      if (free <= 0) return gone;
      gone += Math.max(0.06, free * 0.9);
    }
    return Math.min(gone, far);
  }
  // under a roof the eye has no room behind, and under a lid, as the top of the sea, no bird flies
  function mayShow() {
    const { flyInside, flightRoom, flight } = spaces.space;
    return !flyInside && flightRoom === undefined && flight?.ceiling === undefined;
  }

  function notice(seconds) {
    const { x, y, z, vx, vy, vz, yaw, pitch } = player,
      gone = Math.hypot(x - last.x, y - last.y, z - last.z),
      isThrown = gone > THROWN + 3 * Math.hypot(vx, vy, vz) * seconds;
    if (isThrown) {
      if (isFlying) bird.settle();
      eye.settle();
    }
    about.isFast = input.run;
    about.isLeft = !input.right && !input.forward && !input.up && Math.abs(yaw - last.yaw) + Math.abs(pitch - last.pitch) < 1e-4;
    about.room = spaces.solids?.distance(x, y, z, ROOM) ?? Infinity;
    about.over = y - eyeHeight - floorAt(x, y - eyeHeight, z);
    last.x = x;
    last.y = y;
    last.z = z;
    last.yaw = yaw;
    last.pitch = pitch;
  }

  function change() {
    if (input.fly === isFlying) return;
    isFlying = input.fly;
    isLanding = !isFlying && drawn > 0;
    if (isLanding) bird.land();
    else if (isFlying && about.over < ALOFT) bird.rise();
    else if (isFlying) bird.join();
  }

  function tell(seconds) {
    if (!group.visible) return;
    if (bird.strokes !== strokes) onStroke(clamp(bird.beating * (0.55 + 0.45 * (1 - bird.hovering)), 0, 1));
    strokes = bird.strokes;
    if ((calls -= seconds) > 0) return;
    calls = CALLS[0] + (CALLS[1] - CALLS[0]) * Math.random();
    onCall();
  }

  return {
    group,
    bird,
    eye,
    update(seconds) {
      if (!input.fly && !isFlying && !isLanding) return;
      notice(seconds);
      change();
      drawn = isLanding
        ? Math.min(drawn, 1 - clamp((bird.standing - LEAVES) / (THERE - LEAVES), 0, 1))
        : Math.min(1, drawn + seconds / DRAWS_BACK);
      bird.update(seconds, player, about);
      if (isLanding && bird.standing >= 1) {
        isLanding = false;
        drawn = 0;
      }
      seen.yaw = player.yaw;
      seen.pitch = player.pitch;
      seen.roll = bird.isCircling ? 0 : bird.roll; // it is watched then, not followed
      seen.haste = sstep(8, fastest, bird.speed);
      seen.stoop = bird.stooping;
      seen.share = mayShow() ? drawn : 0;
      eye.update(seconds, seen);
      group.position.set(player.x + bird.x, player.y + bird.y * size, player.z + bird.z);
      group.rotation.y = bird.yaw + Math.PI;
      poseBird(frame, bird.pose, skeleton.matrices);
      skeleton.sent();
      if (group.visible) slipstream.update(seconds, group.position, player, bird.stooping);
      tell(seconds);
    },
    applyTo(camera) {
      const away = isFlying || isLanding ? eye.applyTo(camera) : 0;
      group.visible = away > SEEN_FROM * reach && camera.position.distanceTo(place.copy(group.position)) > SEEN_FROM * reach;
      if (!group.visible) slipstream.hide();
    },
    look: eye.look,
    letGo: eye.letGo,
    press(code) {
      if (code !== 'KeyV') return false;
      inHead(!eye.isInHead());
      return true;
    },
    inHead,
    isInHead: eye.isInHead,
    zoom(by) {
      if (!isFlying) return false;
      const was = eye.isInHead();
      eye.zoom(by);
      if (was !== eye.isInHead()) keep();
      return true;
    },
    hide,
    rest() {
      hide();
      isFlying = isLanding = false;
      drawn = 0;
    },
    settle() {
      if (!input.fly) return;
      isFlying = true;
      isLanding = false;
      drawn = 1;
      bird.settle();
      eye.settle();
    },
    isShown: () => group.visible,
    dispose() {
      group.removeFromParent();
      slipstream.dispose();
      skeleton.dispose();
    },
  };

  function inHead(on) {
    eye.inHead(on);
    keep();
  }
  function hide() {
    group.visible = false;
    slipstream.hide();
  }
  function keep() {
    try {
      if (key) host.localStorage?.setItem(key, eye.isInHead() ? '1' : '0');
    } catch {} // no storage: it is asked for again next time
  }
}
