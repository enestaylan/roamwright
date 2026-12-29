/**
 * Paired figure placement after both skeletons have been posed. Distances are in unscaled figure units.
 *
 * ```js
 * pointLimb(actor.armL, new THREE.Vector3(0, -1, 0), 0.5); // half of the way to hanging straight down
 * ```
 *
 * @level part
 * @need somebody who carries another on the back or the shoulder, or drags him
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { angleDiff, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST_AT, PALM, SHOULDERS } from '../../geometry/bodies/figure-bones.js';
import { placeAnkleDrag, placeArmDrag } from './figure-limb-drags.js';
import { align, anchor, facing, handOn, rotation } from './figure-link-place.js';
import { acrossOf, isMirrored } from '../bodies/body-side.js';

const offset = new Vector3(),
  grip = new Vector3(),
  heel = new Vector3(),
  chest = new Vector3(),
  down = new Vector3(0, -1, 0),
  clothDown = new Vector3(),
  gravity = new Vector3(),
  parentTurn = new Quaternion(),
  ease = new Quaternion();

// A travois in the lying figure's own units: its head end past the crown, where the slings meet the bearers' shoulders, its tail
// past the heels on the ground, its shafts under the back.
const TRAVOIS_HEAD = 2.55,
  TRAVOIS_TAIL = -0.75,
  TRAVOIS_UNDER = -0.17,
  SLING = 1.36, // the bearers' shoulders, in their own units
  // A body over the shoulder: how far it is bowed over from upright (radians), how much more its back rounds over the shoulder,
  // the way its thighs lie down the bearer's front (forward of the bearer, and down), its head's nod and its feet's droop.
  SHOULDER_BOW = 2.5,
  SHOULDER_CHEST = 0.22,
  SHOULDER_THIGH = [0.42, 0.91],
  SHOULDER_KNEE = 0.12,
  SHOULDER_HEAD = 0.3,
  LIMP_FOOT = 0.5;

// The subject lies on its back on a travois, head foremost: the head end between the bearers' shoulders, or easing to where it
// is set down, and the tail on the ground behind, which fixes the frame's tilt.
function placeTravois(link, ground) {
  const { host, partner, subject } = link,
    scale = subject.group.scale.y,
    front = (link.front ??= new Vector3());
  host.group.localToWorld(anchor.set(0, SLING, 0));
  let yaw = host.yaw;
  if (partner?.group) anchor.lerp(partner.group.localToWorld(offset.set(0, SLING, 0)), 0.5);
  const rest = link.rest;
  if (rest) {
    if (!rest.from) {
      rest.from = front.clone();
      rest.fromYaw = link.yaw ?? yaw;
    }
    const u = sstep(rest.at, rest.at + rest.seconds, link.elapsed);
    anchor.copy(rest.from).lerp(offset.set(rest.x, rest.y, rest.z), u);
    yaw = rest.fromYaw + angleDiff(rest.yaw, rest.fromYaw) * u;
  }
  front.copy(anchor);
  link.yaw = yaw;
  const length = (TRAVOIS_HEAD - TRAVOIS_TAIL) * scale;
  let tilt = 0.4;
  for (let k = 0; k < 2; k++) {
    const back = length * Math.cos(tilt);
    tilt = Math.asin(clamp((anchor.y - ground(anchor.x - Math.sin(yaw) * back, anchor.z - Math.cos(yaw) * back)) / length, 0.05, 0.95));
  }
  // face up, the crown toward the head end: tipped back from upright by a right angle less the tilt, turned to face the tail
  facing.setFromEuler(rotation.set(tilt - Math.PI / 2, yaw + Math.PI, 0, 'YXZ'));
  anchor.sub(offset.set(0, TRAVOIS_HEAD * scale, TRAVOIS_UNDER * scale).applyQuaternion(facing));
  const group = subject.group,
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;
  group.quaternion.copy(link.fromRotation).slerp(facing, weight);
  group.position.copy(link.fromPosition).lerp(anchor, weight);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = group.position.y;
  subject.yaw = yaw;
}

/**
 * Turns a limb or a cloth (`bone`, if there is one) so that it lies along a unit direction `dir` of the world, by `weight` (0 to 1):
 * a bone hangs along its own -y (figure-bones.js), and that is what is turned to `dir`, in its parent's frame.
 */
export function pointLimb(bone, dir, weight) {
  if (!bone) return;
  bone.parent.getWorldQuaternion(parentTurn);
  gravity.copy(dir).applyQuaternion(parentTurn.invert());
  if (isMirrored(bone.parent)) gravity.x = -gravity.x;
  clothDown.copy(down).applyQuaternion(bone.quaternion);
  ease.setFromUnitVectors(clothDown, gravity).multiply(bone.quaternion);
  bone.quaternion.slerp(ease, weight);
}

// A carried figure tips across the shoulder, but the cloak hanging from the neck keeps its weight.
const hangCloth = (bone, weight) => pointLimb(bone, down, weight);

// A body carried limp lets its arms hang where its weight takes them: straight down from the shoulders, a little out from the
// one carrying it so that they fall clear of the carrier, the elbows nearly straight. Whatever pose the body was in before (on
// its back, its arms out on the ground) is not held up in the air.
const LIMP_AWAY = 0.3, // how far a limp arm falls out from the carrier, against straight down
  LIMP_ELBOW = -0.16; // the little an elbow stays bent, hanging
/**
 * Lets the arms of somebody who is carried hang down towards the ground, clear of whoever bears them.
 *
 * @param {object} subject Who is carried.
 * @param {object} host Who bears them.
 * @param {number} weight How much of it is shown, 0 to 1.
 */
export function hangArms(subject, host, weight) {
  for (let side = 0; side < 2; side++) {
    const arm = side ? subject.armR : subject.armL,
      fore = side ? subject.foreR : subject.foreL;
    if (!arm || !fore) continue;
    arm.getWorldPosition(chest);
    host.group.getWorldPosition(heel);
    offset.set(chest.x - heel.x, 0, chest.z - heel.z);
    const apart = offset.length();
    if (apart > 1e-4) offset.multiplyScalar(LIMP_AWAY / apart);
    offset.y = -1;
    pointLimb(arm, offset.normalize(), weight);
    fore.rotation.x = lerp(fore.rotation.x, LIMP_ELBOW, weight);
    fore.rotation.z = lerp(fore.rotation.z, 0, weight);
    arm.updateMatrixWorld(true);
  }
}

/**
 * Places a linked figure on a shoulder, dragged by the shoulders, by one ankle or by one arm, on a travois, or astride a back. A mount supplies
 * a backSeat Object3D at the seat surface. A positive duration eases a pickup or climb from the subject's current position, zero starts
 * already aboard.
 *
 * @param {object} link Who bears whom, how (`kind`), and for how long.
 * @param {(x: number, z: number) => number} ground The ground's height, metres.
 * @param {object} [guide] Where the bearer goes, for one that is dragged.
 * @returns {void}
 */
export function placeBodyLink(link, ground, guide) {
  const { host, subject, kind } = link;
  if (!subject.pelvis) return;
  const weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;
  if (kind === 'rideBack') {
    if (!host.backSeat) return;
    host.backSeat.getWorldPosition(anchor);
    host.backSeat.getWorldQuaternion(facing);
    // Straddle the back while the pelvis settles on it. Keep the upper body free for speech and gestures.
    subject.legL.rotation.z -= 0.38 * weight;
    subject.legR.rotation.z += 0.38 * weight;
    anchor.y += 0.085 * subject.group.scale.y;
    const progress = link.duration ? Math.min(1, link.elapsed / link.duration) : 1;
    const crossing = Math.sin(Math.PI * progress);
    // The rider pulls up at the near shoulder before swinging the far knee across the back.
    const side = link.side;
    anchor.x += side * Math.cos(host.yaw) * crossing * 0.24;
    anchor.z -= side * Math.sin(host.yaw) * crossing * 0.24;
    anchor.y += crossing * 0.13;
    const farLeg = side * acrossOf(subject) < 0 ? subject.legR : subject.legL;
    farLeg.rotation.x -= crossing * 0.62;
    align(subject, subject.pelvis, weight, link);
    if (progress < 1) {
      const grasp = sstep(0, 0.18, progress) * (1 - sstep(0.72, 1, progress));
      for (let hand = -1; hand <= 1; hand += 2) {
        host.backSeat.localToWorld(grip.set(0.12 * hand * acrossOf(subject), 0.02, 0.23));
        guide(subject, hand < 0, grip, grasp, 0.025);
      }
    }
    return;
  }
  if (kind === 'travois') return placeTravois(link, ground);
  if (kind === 'ankleDrag') return placeAnkleDrag(link, ground, guide);
  if (kind === 'armDrag' || kind === 'wristsDrag') return placeArmDrag(link, ground, guide);
  if (!host.armR) return;
  if (kind === 'shoulderCarry') {
    host.armR.localToWorld(anchor.set(0, 0.065, -0.055));
    // Folded at the hips over the bearer's shoulder, belly down on it: turned to face back the way the bearer walks and bowed over
    // until the trunk hangs head down behind the bearer's back, while the legs hang down the bearer's front, nearly straight,
    // where the bearer's arm holds them.
    facing.setFromEuler(rotation.set(SHOULDER_BOW, host.yaw + Math.PI, -0.07 * acrossOf(host), 'YXZ'));
    subject.chest.rotation.x += SHOULDER_CHEST * weight;
    align(subject, subject.pelvis, weight, link);
    subject.group.updateMatrixWorld(true);
    offset.set(Math.sin(host.yaw) * SHOULDER_THIGH[0], -SHOULDER_THIGH[1], Math.cos(host.yaw) * SHOULDER_THIGH[0]).normalize();
    for (let side = 0; side < 2; side++) {
      const leg = side ? subject.legR : subject.legL,
        shin = side ? subject.shinR : subject.shinL,
        foot = side ? subject.footR : subject.footL;
      if (!leg || !shin) continue;
      pointLimb(leg, offset, weight);
      shin.rotation.x = lerp(shin.rotation.x, SHOULDER_KNEE, weight);
      if (foot) foot.rotation.x = lerp(foot.rotation.x, LIMP_FOOT, weight);
    }
    if (subject.head) subject.head.rotation.x = lerp(subject.head.rotation.x, SHOULDER_HEAD, weight);
    subject.group.updateMatrixWorld(true);
    hangArms(subject, host, weight);
    hangCloth(subject.cloak, 0.72 * weight);
    hangCloth(subject.cloakLow, 0.92 * weight);
    handOn(host, subject.shinR, false, guide, weight);
  } else {
    // The shoulders lift toward the hands while the heels trail on the ground in front of the retreating carrier.
    const scale = host.group.scale.y;
    host.group.localToWorld(anchor.set(0, 0, 0.53));
    // A child's legs and a collapsed adult's bent legs have different reaches. Use the posed heel to find the incline.
    const body = subject.group;
    body.worldToLocal(subject.footR.getWorldPosition(heel));
    body.worldToLocal(subject.chest.getWorldPosition(chest));
    heel.sub(chest).multiply(body.scale);
    const reach = Math.hypot(heel.y, heel.z);
    const toeHeight =
      (host.fixY ?? ground(anchor.x + Math.sin(host.yaw) * reach, anchor.z + Math.cos(host.yaw) * reach)) + 0.065 * body.scale.y;
    anchor.y = Math.min(host.y + 0.62 * scale, toeHeight + reach * 0.85);
    const lift = (toeHeight - anchor.y) / Math.max(0.001, reach);
    const pitch = Math.acos(Math.max(-1, Math.min(1, lift))) - Math.atan2(heel.z, heel.y);
    facing.setFromEuler(rotation.set(pitch, host.yaw, 0, 'YXZ'));
    align(subject, subject.chest, weight, link);
    handOn(host, subject.armL, true, guide, weight);
    handOn(host, subject.armR, false, guide, weight);
    hangArms(subject, host, weight);
  }
}

/**
 * A close back carry frees the bearer’s hands on all fours. Bind to the moving ribs, not the group's origin (well behind the shoulders
 * on all fours).
 *
 * @param {object} link Who bears whom.
 * @param {Function} reach Brings a hand to a place (`motion/bodies/arm-reach.js`).
 */
export function carryOnBack(link, reach) {
  const { host, subject } = link;
  const ratio = subject.group.scale.y / host.group.scale.y;
  const seat = 0.32 - 0.53 * ratio,
    apart = 0.155 * acrossOf(host) * acrossOf(subject);
  host.chest.getWorldQuaternion(facing);
  anchor.set(0, seat, -0.129 - 0.114 * ratio).applyMatrix4(host.chest.matrixWorld);
  subject.root.position.set(0, 0, 0);
  subject.root.quaternion.identity();
  subject.pelvis.quaternion.identity();
  subject.chest.position.set(0, CHEST_AT, 0);
  subject.chest.quaternion.identity();
  subject.chest.scale.setScalar(1);
  subject.head.rotation.set(-0.21, 0.45, 0);
  subject.head.scale.setScalar(subject.headSize);
  align(subject, subject.pelvis, 1, link);
  subject.chest.updateWorldMatrix(true, false);
  for (let side = -1; side <= 1; side += 2) {
    const arm = side < 0 ? subject.armL : subject.armR,
      fore = side < 0 ? subject.foreL : subject.foreR;
    const hand = side < 0 ? subject.handL : subject.handR;
    hand.quaternion.identity();
    fore.quaternion.identity();
    grip.set(side * apart, SHOULDERS - CHEST_AT + 0.04, 0.078).applyMatrix4(host.chest.matrixWorld);
    reach(arm, fore, hand, origin, palmCentre, grip, side, 1);
  }
}
const origin = new Vector3(),
  palmCentre = new Vector3(0, -PALM, 0);
