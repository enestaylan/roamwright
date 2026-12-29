/** Ground support on the assembled figure, after its ordinary pose.
 * The solve runs in unscaled, yaw-local figure units. The contacts stay
 * in world metres, including on a child's rig or a narrow build.
 *
 * ```js
 * turnPalms(actor); // flat on the ground, for one on hands and knees
 * releaseCrawl(actor); // as they come back to their feet
 * ```
 *
 * @level part
 * @need somebody who crawls over steps and rough ground on hands and knees
 * @module
 */
import { Euler, Quaternion, Vector3 } from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { createArmReach } from '../bodies/arm-reach.js';
import { ANKLE, BALL, BOOT_TOE, CHEST_AT, HIPS, SHANK, SHOULDERS, THIGH } from '../../geometry/bodies/figure-bones.js';
import { acrossOf } from '../bodies/body-side.js';

/** How far a crawler's foot is bent up behind the knee so that it rests on its toes, radians. */
export const TUCK = 1.12;
const CURLED = 0.4; // radians a hand whose fingers do not bend is raised on their ends, so that they lie on the ground and not in it
const KNEE = 0.061,
  WRIST = 0.026;
const zero = new Vector3(),
  down = new Vector3(0, -1, 0);
const turn = new Quaternion(),
  orientation = new Euler(),
  aim = new Vector3();
const wrist = new Vector3(),
  elbow = new Quaternion(),
  free = new Vector3();
const elbowDirection = [0.74, -1, -0.18];
const reach = createArmReach({ elbowDirection, minBend: -2.6, maxBend: -0.01 });

function bearing() {
  return { x: 0, y: 0, z: 0, rise: 0, yaw: 0, pitch: 0, sole: 0 };
}
const left = bearing(),
  right = bearing();

function knee(a, place, ground, bent, sin, cos, side, shift, advance) {
  const scale = a.group.scale,
    mirror = acrossOf(a);
  bent.x = (mirror * ((place.x - a.x) * cos - (place.z - a.z) * sin)) / scale.x - shift - side * a.lx;
  bent.z = ((place.z - a.z) * cos + (place.x - a.x) * sin) / scale.z - advance;
  bent.y = ((place.floor ?? ground(place.x, place.z)) - a.y) / scale.y + KNEE + place.lift;
  bent.rise = bent.y + Math.sqrt(Math.max(0, THIGH * THIGH - bent.x * bent.x - bent.z * bent.z));
  bent.yaw = mirror * (place.yaw - a.yaw);
  // The ankle follows the knee. Solve the pitch of the shank to keep
  // the ball on its own patch of ground even over a sill behind us.
  const back = ANKLE * Math.sin(TUCK) - BALL * Math.cos(TUCK);
  const up = ANKLE * Math.cos(TUCK) + BALL * Math.sin(TUCK);
  const dx = Math.sin(place.yaw) * scale.z,
    dz = Math.cos(place.yaw) * scale.z;
  let behind = SHANK + back,
    toe = 0;
  // A pitched shank has less horizontal reach. Correct the ball
  // location once before reading the slope under the flexible toe.
  for (let i = 0; i < 2; i++) {
    toe = place.ball ?? ground(place.x - behind * dx, place.z - behind * dz);
    const ankle = (toe - a.y) / scale.y + up + place.lift;
    bent.pitch = Math.acos(clamp((bent.y - ankle) / SHANK, -0.65, 0.65));
    behind = SHANK * Math.sin(bent.pitch) + back;
  }
  const tip = behind - (BOOT_TOE - BALL);
  const rise = (place.tip ?? ground(place.x - tip * dx, place.z - tip * dz)) - toe;
  bent.sole = -Math.atan2(rise, (BOOT_TOE - BALL) * scale.y);
}

function foldLeg(leg, shin, foot, toes, b, side, lx, hip) {
  leg.position.set(side * lx, HIPS + b.rise - hip, 0);
  aim.set(b.x, b.y - b.rise, b.z).normalize();
  leg.quaternion.setFromUnitVectors(down, aim);
  // Keep the ankle pointed along the planted foot through a turn.
  turn.setFromEuler(orientation.set(b.pitch, b.yaw, 0, 'YXZ'));
  shin.quaternion.copy(leg.quaternion).invert().multiply(turn);
  foot.rotation.set(TUCK - b.pitch, 0, 0);
  toes.rotation.x = b.sole - TUCK;
}

/**
 * Sets one hand of a crawler down on the ground, or carries it through the air to where it is set down next.
 *
 * @param {object} a The figure.
 * @param {object} place The hand's place and how high it is lifted (`createCrawlContacts`).
 * @param {(x: number, z: number) => number} ground The ground's height, metres.
 * @param {number} side -1 for the left, 1 for the right.
 * @param {number} [release=0] How far the hand has been given back to the figure's own pose, 0 to 1.
 */
export function palm(a, place, ground, side, release = 0) {
  const size = a.group.scale.y,
    mirror = acrossOf(a),
    arm = side < 0 ? a.armL : a.armR,
    fore = side < 0 ? a.foreL : a.foreR,
    hand = side < 0 ? a.handL : a.handR;
  const y = place.floor ?? ground(place.x, place.z);
  const length = 0.15 * size;
  const tip = place.tip ?? ground(place.x + length * Math.sin(place.yaw), place.z + length * Math.cos(place.yaw));
  wrist.set(place.x, y + size * (WRIST * Math.max(1, hand.scale.x) + place.lift), place.z);
  if (release) {
    arm.getWorldPosition(free);
    const sweep = 4 * release * (1 - release);
    free.y += size * (-0.61 + 0.36 * sweep);
    const out = (0.092 + 0.095 * sweep) * side * mirror;
    free.x += size * (out * Math.cos(a.yaw) + 0.11 * Math.sin(a.yaw));
    free.z += size * (0.11 * Math.cos(a.yaw) - out * Math.sin(a.yaw));
    wrist.lerp(free, release);
  }
  elbowDirection[1] = -1 + 1.42 * sstep(0.008, 0.032, place.edge);
  reach(arm, fore, hand, zero, zero, wrist, side, 1);
  // The open hand runs along the slope with the thumb turned in.
  // The rigid hand has naturally curled fingers. Lift their ends
  // clear of the soil. Articulated fingers flatten instead.
  const fingers = side < 0 ? a.gripL : a.gripR;
  const tilt = Math.atan2(tip - y, length) + (fingers ? 0 : CURLED);
  elbow.copy(a.chest.quaternion).multiply(arm.quaternion).multiply(fore.quaternion).invert();
  turn.setFromEuler(orientation.set(-tilt, mirror * (place.yaw - a.yaw), 0, 'YXZ'));
  hand.quaternion
    .copy(elbow)
    .multiply(turn)
    .multiply(elbow.setFromEuler(orientation.set(-Math.PI / 2, (-side * Math.PI) / 2, 0, 'XYZ')));
  if (release) hand.quaternion.slerp(elbow.identity(), sstep(0.25, 0.96, release));
}

/**
 * Separate the two hip heights instead of dropping both knees through the higher step. Shift the trunk towards the side about to bear
 * it.
 *
 * @param {object} a The figure.
 * @param {object} contacts Its hands and knees (`createCrawlContacts`).
 * @param {(x: number, z: number) => number} ground The ground's height, metres.
 * @param {number} [advance=0] How far forward the trunk is shifted over its hands and knees, in figure units.
 * @param {number} [fatigue=0] How tired it is, 0 to 1: the shoulders sink and the head hangs.
 */
export function placeCrawl(a, contacts, ground, advance = 0, fatigue = 0) {
  const hands = contacts.hands,
    knees = contacts.knees;
  const sin = Math.sin(a.yaw),
    cos = Math.cos(a.yaw);
  const shift = 0.029 * (hands[1].weight - hands[0].weight + knees[1].weight - knees[0].weight);
  knee(a, knees[0], ground, left, sin, cos, -1, shift, advance);
  knee(a, knees[1], ground, right, sin, cos, 1, shift, advance);
  const hip = (left.rise + right.rise) / 2;
  const size = a.group.scale.y;
  const fore =
    ((hands[0].floor ?? ground(hands[0].x, hands[0].z)) + (hands[1].floor ?? ground(hands[1].x, hands[1].z)) - 2 * a.y) / (2 * size);
  const pitch = Math.acos(clamp((fore + 0.52 - 0.065 * fatigue - hip) / (SHOULDERS - HIPS), -0.48, 0.48));
  const twist = clamp((right.z - left.z) * 0.53, -0.19, 0.19);
  const list = Math.atan2(right.rise - left.rise, 2 * a.lx);
  const waist = CHEST_AT - HIPS;
  a.group.position.set(a.x, a.y, a.z);
  a.group.rotation.set(0, a.yaw, 0, 'YXZ');
  a.root.rotation.set(0, 0, 0);
  a.root.position.set(shift, hip - HIPS, advance);
  a.pelvis.quaternion.setFromEuler(orientation.set(pitch, -twist, list, 'ZXY'));
  a.chest.position.set(0, HIPS + waist * Math.cos(pitch), waist * Math.sin(pitch));
  a.chest.quaternion.setFromEuler(orientation.set(pitch, twist, -shift * 2, 'YXZ'));
  a.chest.scale.setScalar(1);
  a.head.scale.setScalar(a.headSize);
  a.head.rotation.set(-0.42 + fatigue * 0.19, -twist, shift);
  a.armL.position.y = a.armR.position.y = SHOULDERS - CHEST_AT;
  foldLeg(a.legL, a.shinL, a.footL, a.toesL, left, -1, a.lx, hip);
  foldLeg(a.legR, a.shinR, a.footR, a.toesR, right, 1, a.lx, hip);
  a.chest.updateWorldMatrix(true, false);
  palm(a, hands[0], ground, -1);
  palm(a, hands[1], ground, 1);
}

// Roll the radius after the elbow and any load-bearing grip have been
// solved. The wrist lies on local Y, so counter-rotating the hand leaves
// both the plant and the direction of the fingers unchanged.
const up = new Vector3(0, 1, 0);
function rollForearm(fore, hand) {
  const { y, w } = hand.quaternion;
  // Sine of the twist about Y is continuous across a half turn. Fade
  // out where that axis is undefined and limit roll to protect the elbow.
  const sin = (2 * y * w) / Math.max(0.2, y * y + w * w);
  turn.setFromAxisAngle(up, 1.15 * sin);
  fore.quaternion.multiply(turn);
  hand.quaternion.premultiply(turn.invert());
}

/**
 * Turns both forearms so that a crawler's palms lie flat, the turn shared between wrist and forearm.
 *
 * @param {object} a The figure.
 */
export function turnPalms(a) {
  rollForearm(a.foreL, a.handL);
  rollForearm(a.foreR, a.handR);
}

/**
 * These axes are otherwise untouched by the pose pipeline.
 *
 * @param {object} a The figure, on its way back to its feet.
 */
export function releaseCrawl(a) {
  a.chest.position.z = 0;
  a.shinL.rotation.set(0, 0, 0);
  a.shinR.rotation.set(0, 0, 0);
  a.foreL.rotation.set(0, 0, 0);
  a.foreR.rotation.set(0, 0, 0);
  a.handL.rotation.set(0, 0, 0);
  a.handR.rotation.set(0, 0, 0);
}

// At either end of an authored move, hand back to the stationary
// performance. Never advance a second pose clock for the contacts.
const parts = [
  'group',
  'root',
  'pelvis',
  'chest',
  'head',
  'legL',
  'legR',
  'shinL',
  'shinR',
  'footL',
  'footR',
  'toesL',
  'toesR',
  'armL',
  'armR',
  'foreL',
  'foreR',
  'handL',
  'handR',
];
const saved = parts.map(() => ({ position: new Vector3(), rotation: new Quaternion() }));
const TAKES_OVER = 0.28; // seconds a crawl on the move takes to have the body, or to give it to an act, another pose or another way
/**
 * Puts a crawler on the move on its hands and knees, as far as the crawl has the body: it takes it and gives it over by degrees.
 *
 * @param {object} a The figure.
 * @param {object} ms What it keeps of its movement.
 * @param {(x: number, z: number) => number} ground The ground's height, metres.
 * @param {number} dt Seconds since the last frame.
 */
export function movingCrawl(a, ms, ground, dt) {
  const move = a.move;
  const held = a.mount || a.link || a.fixY !== null || ms.carrier || a.warp;
  if (held) ms.crawl = 0;
  if (!ms.crawl) ms.crawlOn = move?.crawl ?? null; // the hands and knees it goes on: those it leaves, until it has left them
  const contacts = ms.crawlOn;
  if (!contacts || held) return;
  const goes = move?.crawl === contacts,
    fade = goes ? Math.min(TAKES_OVER, (move.dur - move.wait) * 0.24) : TAKES_OVER,
    due = goes && !a.act && a.pose === 'crawl' ? clamp(Math.min(move.t - move.wait, move.dur - move.t) / fade, 0, 1) : 0;
  ms.crawl += clamp(due - ms.crawl, -dt / fade, dt / fade);
  const weight = sstep(0, 1, ms.crawl);
  if (!weight) return;
  if (goes) {
    const path = ms.path;
    contacts.update((a.x - path.x0) * path.ux + (a.z - path.z0) * path.uz);
  }
  if (weight < 1)
    for (let i = 0; i < parts.length; i++) {
      const bone = a[parts[i]];
      saved[i].position.copy(bone.position);
      saved[i].rotation.copy(bone.quaternion);
    }
  placeCrawl(a, contacts, ground, contacts.advance);
  if (weight < 1)
    for (let i = 0; i < parts.length; i++) {
      const bone = a[parts[i]];
      bone.position.lerp(saved[i].position, 1 - weight);
      bone.quaternion.slerp(saved[i].rotation, 1 - weight);
    }
  turnPalms(a);
  ms.crawling = true;
}
