/** Paired figure placement after both skeletons have been posed. Distances are in unscaled figure units. */
import { Euler, Quaternion, Vector3 } from 'three';
import { angleDiff, clamp, sstep } from '../math/scalar.js';

const rotation = new Euler(0, 0, 0, 'YXZ'),
  facing = new Quaternion(),
  anchor = new Vector3(),
  offset = new Vector3(),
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
  SLING = 1.36; // the bearers' shoulders, in their own units

// The subject lies on its back on a travois, head foremost: the head end between the bearers' shoulders, or easing to where it
// is set down, and the tail on the ground behind, which fixes the frame's tilt.
function placeTravois(link, ground) {
  const { host, partner, subject } = link,
    s = subject.group.scale.y,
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
  const length = (TRAVOIS_HEAD - TRAVOIS_TAIL) * s;
  let tilt = 0.4;
  for (let k = 0; k < 2; k++) {
    const back = length * Math.cos(tilt);
    tilt = Math.asin(clamp((anchor.y - ground(anchor.x - Math.sin(yaw) * back, anchor.z - Math.cos(yaw) * back)) / length, 0.05, 0.95));
  }
  // face up, the crown toward the head end: tipped back from upright by a right angle less the tilt, turned to face the tail
  facing.setFromEuler(rotation.set(tilt - Math.PI / 2, yaw + Math.PI, 0, 'YXZ'));
  anchor.sub(offset.set(0, TRAVOIS_HEAD * s, TRAVOIS_UNDER * s).applyQuaternion(facing));
  const group = subject.group,
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;
  group.quaternion.copy(link.fromRotation).slerp(facing, weight);
  group.position.copy(link.fromPosition).lerp(anchor, weight);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = group.position.y;
  subject.yaw = yaw;
}

function align(subject, joint, progress, link) {
  const group = subject.group;
  group.quaternion.copy(link.fromRotation).slerp(facing, progress);
  joint.getWorldPosition(offset);
  group.position.add(anchor.sub(offset));
  group.position.lerp(link.fromPosition, 1 - progress);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = group.position.y;
  subject.yaw = link.host.yaw;
}

function handOn(host, subjectBone, left, guide, weight) {
  if (!subjectBone) return;
  subjectBone.getWorldPosition(grip);
  guide(host, left, grip, weight, 0.04);
}

// A carried figure tips across the shoulder, but the cloak hanging from the neck keeps its weight.
function hangCloth(bone, weight) {
  if (!bone) return;
  bone.parent.getWorldQuaternion(parentTurn);
  gravity.copy(down).applyQuaternion(parentTurn.invert());
  clothDown.copy(down).applyQuaternion(bone.quaternion);
  ease.setFromUnitVectors(clothDown, gravity).multiply(bone.quaternion);
  bone.quaternion.slerp(ease, weight);
}

/**
 * Places a linked figure on a shoulder, along the ground, on a travois, or astride a back. A mount supplies a backSeat Object3D at the
 * seat surface. A positive duration eases a pickup or climb from the subject's current position, zero starts already aboard.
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
    const farLeg = side < 0 ? subject.legR : subject.legL;
    farLeg.rotation.x -= crossing * 0.62;
    align(subject, subject.pelvis, weight, link);
    if (progress < 1) {
      const grasp = sstep(0, 0.18, progress) * (1 - sstep(0.72, 1, progress));
      for (let hand = -1; hand <= 1; hand += 2) {
        host.backSeat.localToWorld(grip.set(0.12 * hand, 0.02, 0.23));
        guide(subject, hand < 0, grip, grasp, 0.025);
      }
    }
    return;
  }
  if (kind === 'travois') return placeTravois(link, ground);
  if (!host.armR) return;
  if (kind === 'shoulderCarry') {
    host.armR.localToWorld(anchor.set(0, 0.065, -0.055));
    facing.setFromEuler(rotation.set(1.83, host.yaw, -0.07, 'YXZ'));
    // Both legs hang behind the bearer while the torso folds over the shoulder.
    subject.legL.rotation.x = -0.86;
    subject.legR.rotation.x = -1.04;
    subject.shinL.rotation.x = 0.91;
    subject.shinR.rotation.x = 1.05;
    subject.chest.rotation.x += 0.44 * weight;
    align(subject, subject.pelvis, weight, link);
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
  }
}
