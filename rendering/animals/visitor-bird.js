/**
 * The bird a visitor is while they fly, there to show what one is and how large the world about one is: `createPlayer` steers as ever, and a small bird of prey hangs on open wings under and
 * before the view (`motion/animals/steered-bird.js`), seen by an eye that keeps out of walls (`motion/visitor/following-eye.js`). It goes where the visitor goes and never by itself, and at
 * their lowest glides a hand's breadth over the ground. On foot, in a room, and in a film that has taken the camera there is no bird, and the camera is left where it is.
 *
 * ```js
 * const { player, input, update, applyCamera } = createPlayer(spaces, { fly: 24, flyFast: 70 }),
 *   bird = createVisitorBird({ parent: scene, spaces, player, input });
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
 * @need a visitor who flies as a bird, seen from behind
 * @module
 */
import * as THREE from 'three';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { createSpring } from '../../math/numbers/spring.js';
import { createSteeredBird } from '../../motion/animals/steered-bird.js';
import { poseBird } from '../../motion/animals/bird-pose.js';
import { createFollowingEye } from '../../motion/visitor/following-eye.js';
import { createBirdFigure } from './bird-figure.js';

const DRAWS_BACK = 1.15, // seconds the eye takes from the visitor's own eyes to its place behind the bird,
  COMES_HOME = 0.6, // and back
  SEEN_FROM = 1.4, // metres from the bird: nearer, its feathers would fill the picture
  CLEAR = 0.4, // metres the eye keeps from a wall and the ground,
  INDOORS = { clear: 0.22, size: 0.5, under: 0.7 }, // and within a building; there the bird is that much of its size, and so many metres under the visitor's place
  OVER = 0.15, // metres its shoulders are over the steps, the tables and the floors under it
  ROOM = 32, // metres about the bird in which it is asked what is near
  THROWN = 14, // metres in one frame, over what it flies, at which the visitor has been put somewhere else
  STEPS = 36, // of the way from the bird to the eye, at the most
  LOWEST = 0.1, // metres its breast is over the ground where a visitor flies as low as they can,
  BREAST = 0.17, // and its shoulders over its breast, for one of its kind's own size
  SHEEN = ['0.35', '1.5'], // of the sky's light, along the rims of its feathers, by day, and how much more in the dark: they stand out from the ground at dusk, and are never as light as what is white there
  ON_TOP = '0.1', // of that, on all that lies open to the sky
  CALLS = [40, 110], // seconds between two of its calls
  FILLS = { across: 0.54, along: 0.36, under: 0.2, over: 0.38 }; // of its span, the room it and its wings take about its shoulders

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
 * @param {object} options.spaces The `createSpaces` the visitor goes about in: its `space`, `overhead` and `solids`.
 * @param {{ x: number, y: number, z: number, vx: number, vy: number, vz: number, yaw: number, pitch: number, grounded: boolean }} options.player The visitor (`createPlayer`).
 * @param {{ fly: boolean, run: boolean, right: number, forward: number, up: number }} options.input What they ask for.
 * @param {string | object} [options.kind='eagle'] What bird: a name of bird-breeds.js, a world's own, or a row like one. `eagle` is the golden eagle, `bonelli` Bonelli's.
 * @param {object} [options.look] Its own colours over its kind's.
 * @param {number} [options.size=0.6] How many times as large as its kind it is: small, for it stands near the eye and shows only what one is.
 * @param {THREE.Material} [options.material] A material for skinned figures that reads the corners' colours; `featherMaterial` if not given.
 * @param {object} [options.eye] Changes to `FOLLOWING_EYE`: how far behind, how high.
 * @param {object} [options.flight] Changes to `STEERED_FLIGHT`.
 * @param {number} [options.eyeHeight=1.7] Metres the visitor's place is over their feet, as `createPlayer` has it.
 * @param {(strength: number) => void} [options.onStroke] Told of each stroke of its wings, 0 to 1: how hard.
 * @param {() => void} [options.onCall] Told when it calls, which is seldom.
 * @returns {{ group: THREE.Group, bird: object, eye: object, update: (seconds: number) => void, applyTo: (camera: THREE.Camera) => void, carriedIn: (carry: (object: THREE.Object3D | null, room?: THREE.Box3) => void) => void, look: (across: number, up: number) => void,
 *   letGo: () => void, zoom: (by: number) => boolean, hide: () => void, rest: () => void, settle: () => void, isShown: () => boolean, dispose: () => void }} `update` once a frame, after the visitor has moved;
 *   `applyTo` once the camera stands at their eyes; `look` turns the eye about the bird till `letGo`; `zoom` brings the eye nearer (under 1) or further, and says whether anybody flies; `hide` takes the bird
 *   out of the picture until `applyTo` is called again, as for a film; `rest` ends the flight at once; `settle` has it on the wing at once, where the visitor has been put.
 */
export function createVisitorBird({
  parent,
  spaces,
  player,
  input,
  kind: named = 'eagle',
  look: colours,
  size = 0.6,
  material = featherMaterial(),
  eye: eyeChanges = {},
  flight = {},
  eyeHeight = 1.7,
  onStroke = () => {},
  onCall = () => {},
}) {
  const kind = birdKind(named),
    figure = createBirdFigure({ kind, look: colours, material }),
    { frame, skeleton } = figure.bird,
    { group } = figure,
    bird = createSteeredBird(frame, flight),
    under = eyeHeight - LOWEST - BREAST * size, // metres the bird is under the visitor's place
    eye = createFollowingEye({ room: roomAlong, leavesAt: leavesFrom, ...eyeChanges }),
    close = createSpring(), // how close the walls about are, 0 to 1
    lifted = createSpring(), // metres it is raised by what is under it
    about = { room: Infinity },
    last = { x: NaN, y: 0, z: 0 };
  let isFlying = false,
    drawn = 0, // how far the eye has drawn back, 0 to 1
    strokes = 0,
    calls = CALLS[0];

  const whole = group.scale.x,
    span = kind.span / frame.stands.height, // in the group's own measure
    fills = new THREE.Box3(
      new THREE.Vector3(-FILLS.across, -FILLS.under, -FILLS.along).multiplyScalar(span),
      new THREE.Vector3(FILLS.across, FILLS.over, FILLS.along).multiplyScalar(span),
    );
  let isCarried = false; // whether the picture has been told of it
  group.visible = false;
  parent.add(group);

  // Under what the visitor flies: the ground, water, a roof.
  function floorAt(x, y, z) {
    const { space, overhead } = spaces,
      ground = (space.flight?.ground ?? space.ground)(x, z),
      water = space.water ? space.waterLevel : -Infinity;
    return Math.max(ground, water, overhead.ground(x, z, y + CLEAR));
  }
  // How far one may go from a point before something is nearer than the eye may come.
  function roomAlong(x, y, z, dx, dy, dz, far) {
    const { solids } = spaces,
      clear = lerp(CLEAR, INDOORS.clear, close.at);
    let gone = 0,
      least = clear; // where the bird itself is nearer than that to a wall, the eye need not be further from it at once
    for (let i = 0; i < STEPS && gone < far; i++) {
      const atX = x + dx * gone,
        atY = y + dy * gone,
        atZ = z + dz * gone,
        wall = solids ? solids.distance(atX, atY, atZ, far + CLEAR) : Infinity,
        height = atY - floorAt(atX, atY, atZ);
      if (!i) least = Math.min(clear, wall * 0.8, height * 0.8);
      // over the ground a low bird's eye rises slowly: asked for more it would creep, and never come to its place
      const free = Math.min(wall - Math.min(clear, least + gone * 0.25), height - Math.min(clear, least + gone * 0.1));
      if (free <= 0) return gone;
      gone += Math.max(0.06, free * 0.9);
    }
    return Math.min(gone, far);
  }
  // How far a point is from the leaves of a tree, where anything tells of them.
  function leavesFrom(x, y, z) {
    const { crowns, space, worldSpace } = spaces;
    return crowns && space === worldSpace ? crowns.distance(x, y, z, ROOM) : Infinity;
  }
  // under a roof the eye has no room behind, and under a lid, as the top of the sea, no bird flies
  function mayShow() {
    const { flyInside, flightRoom, flight } = spaces.space;
    return !flyInside && flightRoom === undefined && flight?.ceiling === undefined;
  }

  // One who has been put somewhere else is there at once.
  function notice(seconds) {
    const { x, y, z, vx, vy, vz } = player;
    if (Math.hypot(x - last.x, y - last.y, z - last.z) > THROWN + 3 * Math.hypot(vx, vy, vz) * seconds) {
      bird.settle();
      eye.settle();
    }
    about.room = spaces.solids?.distance(x, y - under, z, ROOM) ?? Infinity;
    Object.assign(last, { x, y, z });
  }
  function tell(seconds) {
    if (!group.visible) return;
    if (bird.strokes !== strokes) onStroke(clamp(bird.beating, 0, 1));
    strokes = bird.strokes;
    if ((calls -= seconds) > 0) return;
    calls = CALLS[0] + (CALLS[1] - CALLS[0]) * Math.random();
    onCall();
  }
  const hide = () => void (group.visible = false);

  return {
    group,
    bird,
    eye,
    update(seconds) {
      isFlying = input.fly;
      if (!isFlying && drawn <= 0) return;
      notice(seconds);
      drawn = clamp(drawn + (isFlying ? seconds / DRAWS_BACK : -seconds / COMES_HOME), 0, 1);
      bird.update(seconds, player, about);
      const walls = close.towards(player.close ?? 0, 3, seconds),
        hangs = lerp(under, INDOORS.under, walls),
        y = player.y - hangs;
      eye.update(seconds, { share: mayShow() ? drawn : 0, under: hangs, close: walls });
      lifted.towards(walls * Math.max(0, floorAt(player.x, player.y - CLEAR, player.z) + OVER - y), 9, seconds);
      group.position.set(player.x, y + lifted.at, player.z);
      group.scale.setScalar(whole * size * lerp(1, INDOORS.size, walls));
      group.rotation.y = bird.yaw + Math.PI;
      poseBird(frame, bird.pose, skeleton.matrices);
      skeleton.sent();
      tell(seconds);
    },
    applyTo(camera) {
      if (drawn > 0) eye.applyTo(camera);
      group.visible = drawn > 0 && mayShow() && camera.position.distanceTo(group.position) > SEEN_FROM * lerp(1, INDOORS.size, close.at);
    },
    carriedIn(carry) {
      if (group.visible) carry(group, fills);
      else if (isCarried) carry(null);
      isCarried = group.visible;
    },
    look: eye.look,
    letGo: eye.letGo,
    zoom(by) {
      if (isFlying) eye.zoom(by);
      return isFlying;
    },
    hide,
    rest() {
      hide();
      isFlying = false;
      drawn = 0;
    },
    settle() {
      if (!input.fly) return;
      isFlying = true;
      drawn = 1;
      bird.settle();
      eye.settle();
    },
    isShown: () => group.visible,
    dispose() {
      group.removeFromParent();
      skeleton.dispose();
    },
  };
}
