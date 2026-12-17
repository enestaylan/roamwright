/** Paired figure placement after both skeletons have been posed. Distances are in unscaled figure units. */
import { Euler, Quaternion, Vector3 } from 'three';
import { angleDiff, clamp, lerp, sstep } from '../math/scalar.js';
import { FOREARM, HIPS, PALM, SHANK, SHOULDERS, THIGH, UPPER_ARM } from './figure-bones.js';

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
  SLING = 1.36, // the bearers' shoulders, in their own units
  // A one-handed trailing ankle drag in figure units: leg and upper-back spans, supine thickness on the ground,
  // minimum ankle clearance above rising ground, gripping hand offset behind the carrier's shoulder, and max natural hip lift.
  ANKLE_LEG = THIGH + SHANK,
  ANKLE_BACK_SPAN = 0.65,
  ANKLE_BACK_REST = 0.105,
  ANKLE_CLEARANCE = 0.14,
  ANKLE_HAND_DOWN = 0.62,
  ANKLE_HAND_BACK = 0.3,
  ANKLE_HAND_OUT = 0.08,
  ANKLE_MAX_HIP_LIFT = 1.05,
  // A one-handed drag by one arm, in figure units: the arm's reach from the shoulder to the middle of the palm (kept a little
  // bent), the shoulders' height over the hips, how high the shoulders lying on the ground are, the most the trunk is lifted off
  // the ground toward the hand (radians), and how much of the hand's height the trunk takes (the arm takes the rest).
  ARM_REACH = (UPPER_ARM + FOREARM + PALM) * 0.96,
  ARM_BACK_SPAN = SHOULDERS - HIPS,
  ARM_SHOULDER_REST = 0.12,
  ARM_MAX_TRUNK_LIFT = 0.42,
  ARM_TRUNK_SHARE = 0.4,
  WRISTS_APART = 0.06, // between two wrists held in one hand
  // A body over the shoulder: how far it is bowed over from upright (radians), how much more its back rounds over the shoulder,
  // the way its thighs lie down the bearer's front (forward of the bearer, and down), its head's nod and its feet's droop.
  SHOULDER_BOW = 2.5,
  SHOULDER_CHEST = 0.22,
  SHOULDER_THIGH = [0.42, 0.91],
  SHOULDER_KNEE = 0.12,
  SHOULDER_HEAD = 0.3,
  LIMP_FOOT = 0.5;

/**
 * The links in which one hand of a carrier drags a body by a limb, its other hand left free (for a weapon, say).
 * @type {Object<string, boolean>}
 */
export const ONE_HAND_DRAGS = Object.freeze({ ankleDrag: true, armDrag: true, wristsDrag: true });

/**
 * Picks which hand of a carrier grips a trailing ankle or arm: the left hand when the right holds an active weapon or item
 * (and the carrier has a left arm), otherwise the right hand.
 * @param {object} host - The carrier actor.
 * @returns {boolean} True to grip with the left hand, false for the right.
 */
export function ankleDragLeft(host) {
  if (!host?.armL || host.def?.look?.onearm) return false;
  const hold = host.hold;
  return !!host.armed || !!host.drawn || (!!hold && !hold.stow && !hold.left && !host.drop && !host.sceneItemStored);
}

// One-handed trailing drag: the carrier walks forward with one hand low behind the hip holding one ankle; the subject
// lies on its back along the path, feet foremost at the hand and head trailing, torso and free limbs sliding on the ground.
function placeAnkleDrag(link, ground, guide) {
  const { host, subject } = link;
  const left = link.left ?? ankleDragLeft(host);
  const armBone = left ? host.armL : host.armR;
  if (!armBone || !subject.footL || !subject.footR) return;
  const hostScale = host.group.scale.y,
    s = subject.group.scale.y,
    side = left ? -1 : 1,
    sin = Math.sin(host.yaw),
    cos = Math.cos(host.yaw),
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;

  host.group.updateWorldMatrix(true, true);
  armBone.getWorldPosition(anchor);
  // Hand hangs low behind the hip, slightly clear of the flank and comfortably inside the 0.70 arm reach.
  const back = ANKLE_HAND_BACK * hostScale,
    downReach = ANKLE_HAND_DOWN * hostScale,
    out = ANKLE_HAND_OUT * hostScale;
  anchor.x += -sin * back + side * cos * out;
  anchor.z += -cos * back - side * sin * out;
  anchor.y -= downReach;
  const fixedY = host.fixY;
  const minHandY = (fixedY ?? ground(anchor.x, anchor.z)) + ANKLE_CLEARANCE * s;
  if (anchor.y < minHandY) anchor.y = minHandY;

  const legLen = ANKLE_LEG * s,
    backSpan = ANKLE_BACK_SPAN * s,
    maxSin = Math.sin(ANKLE_MAX_HIP_LIFT),
    maxLegRise = legLen * maxSin;
  let legLift = 0.65,
    tilt = 0;
  for (let k = 0; k < 2; k++) {
    const hipBack = legLen * Math.cos(legLift),
      hipX = anchor.x - sin * hipBack,
      hipZ = anchor.z - cos * hipBack,
      hipGround = (fixedY ?? ground(hipX, hipZ)) + ANKLE_BACK_REST * s,
      upperBack = hipBack + backSpan * Math.cos(tilt),
      upperX = anchor.x - sin * upperBack,
      upperZ = anchor.z - cos * upperBack,
      upperGround = (fixedY ?? ground(upperX, upperZ)) + ANKLE_BACK_REST * s,
      slopePitch = Math.atan2(hipGround - upperGround, backSpan),
      rise = anchor.y - hipGround;
    if (rise <= maxLegRise) {
      legLift = Math.asin(clamp(rise / Math.max(0.001, legLen), -0.35, maxSin));
      tilt = clamp(slopePitch, -0.45, 0.45);
    } else {
      legLift = ANKLE_MAX_HIP_LIFT;
      const extraTilt = Math.asin(clamp((rise - maxLegRise) / Math.max(0.001, backSpan), 0, 0.55));
      tilt = clamp(slopePitch + extraTilt, -0.45, 0.75);
    }
  }

  // Face up, feet toward the carrier, head trailing behind; positive tilt drops the head below the hips.
  facing.setFromEuler(rotation.set(-Math.PI / 2 - tilt, host.yaw, 0, 'YXZ'));

  // Hold the matching-side ankle straight back from the carrier's hand; let the free leg and both arms trail loose on the ground.
  const heldLeg = left ? subject.legL : subject.legR,
    heldShin = left ? subject.shinL : subject.shinR,
    heldFoot = left ? subject.footL : subject.footR,
    freeLeg = left ? subject.legR : subject.legL,
    freeShin = left ? subject.shinR : subject.shinL,
    freeFoot = left ? subject.footR : subject.footL,
    freeSide = left ? 1 : -1,
    hipFlex = clamp(legLift - tilt, -0.3, 0.95);

  heldLeg.rotation.x = lerp(heldLeg.rotation.x, -hipFlex, weight);
  heldLeg.rotation.z = lerp(heldLeg.rotation.z, 0, weight);
  heldShin.rotation.x = lerp(heldShin.rotation.x, 0.04, weight);
  heldFoot.rotation.x = lerp(heldFoot.rotation.x, 0.28, weight);

  freeLeg.rotation.x = lerp(freeLeg.rotation.x, clamp(-0.4 + tilt * 0.35, -0.48, 0.05), weight);
  freeLeg.rotation.z = lerp(freeLeg.rotation.z, freeSide * 0.24, weight);
  freeShin.rotation.x = lerp(freeShin.rotation.x, clamp(0.82 + Math.max(0, tilt) * 0.6, 0.45, 1.15), weight);
  freeFoot.rotation.x = lerp(freeFoot.rotation.x, 0.35, weight);

  if (subject.chest) {
    subject.chest.rotation.x = lerp(subject.chest.rotation.x, 0, weight);
    subject.chest.rotation.z = lerp(subject.chest.rotation.z, 0, weight);
  }
  if (subject.head) {
    subject.head.rotation.x = lerp(subject.head.rotation.x, -0.16, weight);
    subject.head.rotation.y = lerp(subject.head.rotation.y, -freeSide * 0.2, weight);
  }
  if (subject.armL && subject.foreL) {
    subject.armL.rotation.x = lerp(subject.armL.rotation.x, -0.06, weight);
    subject.armL.rotation.y = lerp(subject.armL.rotation.y, -0.1, weight);
    subject.armL.rotation.z = lerp(subject.armL.rotation.z, -2.95, weight);
    subject.foreL.rotation.x = lerp(subject.foreL.rotation.x, -0.25, weight);
  }
  if (subject.armR && subject.foreR) {
    subject.armR.rotation.x = lerp(subject.armR.rotation.x, -0.06, weight);
    subject.armR.rotation.y = lerp(subject.armR.rotation.y, 0.1, weight);
    subject.armR.rotation.z = lerp(subject.armR.rotation.z, 2.85, weight);
    subject.foreR.rotation.x = lerp(subject.foreR.rotation.x, -0.42, weight);
  }
  if (subject.cloak) subject.cloak.rotation.x = lerp(subject.cloak.rotation.x, 0.04, weight);
  if (subject.cloakLow) subject.cloakLow.rotation.x = lerp(subject.cloakLow.rotation.x, 0.04, weight);

  subject.group.updateMatrixWorld(true);
  align(subject, heldFoot, weight, link);
  handOn(host, heldFoot, left, guide, weight);
  const cape = left ? host.capeL : host.capeR;
  if (cape) cape.rotation.x = Math.max(cape.rotation.x, 0.45 * weight);
}

// One-handed drag by an arm: the carrier walks forward with one hand low behind the hip holding one wrist; the subject lies on
// its back along the path, head foremost, that arm stretched up over its head to the hand, the shoulders lifted a little off
// the ground and the hips and legs sliding behind.
const _shoulder = new Vector3(),
  _hand = new Vector3();
function placeArmDrag(link, ground, guide) {
  const { host, subject } = link;
  const left = link.left ?? ankleDragLeft(host),
    both = link.kind === 'wristsDrag'; // both wrists in the one hand
  const armBone = left ? host.armL : host.armR,
    // the subject lies head to the carrier, turned about: its arm on the carrier's hand's side is its other one
    heldArm = left ? subject.armR : subject.armL,
    heldFore = left ? subject.foreR : subject.foreL,
    heldHand = left ? subject.handR : subject.handL,
    freeArm = left ? subject.armL : subject.armR,
    freeFore = left ? subject.foreL : subject.foreR;
  if (!armBone || !heldArm || !heldFore || !heldHand) return;
  const hostScale = host.group.scale.y,
    s = subject.group.scale.y,
    side = left ? -1 : 1,
    sin = Math.sin(host.yaw),
    cos = Math.cos(host.yaw),
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;

  host.group.updateWorldMatrix(true, true);
  armBone.getWorldPosition(anchor);
  // the carrier's hand low behind the hip, as for an ankle
  anchor.x += -sin * ANKLE_HAND_BACK * hostScale + side * cos * ANKLE_HAND_OUT * hostScale;
  anchor.z += -cos * ANKLE_HAND_BACK * hostScale - side * sin * ANKLE_HAND_OUT * hostScale;
  anchor.y -= ANKLE_HAND_DOWN * hostScale;
  const fixedY = host.fixY,
    groundAt = (x, z) => fixedY ?? ground(x, z);
  anchor.y = Math.max(anchor.y, groundAt(anchor.x, anchor.z) + ARM_SHOULDER_REST * s);
  _hand.copy(anchor);

  // The shoulders trail the hand by the arm's reach, raised by a share of the hand's height over them; the trunk then slopes down
  // from the shoulders to the hips on the ground behind.
  const reach = ARM_REACH * s,
    span = ARM_BACK_SPAN * s;
  let back = reach,
    shoulderY = 0,
    trunk = 0;
  for (let k = 0; k < 2; k++) {
    const sx = anchor.x - sin * back,
      sz = anchor.z - cos * back,
      rest = groundAt(sx, sz) + ARM_SHOULDER_REST * s,
      lift = clamp((anchor.y - rest) * ARM_TRUNK_SHARE, 0, span * Math.sin(ARM_MAX_TRUNK_LIFT));
    shoulderY = rest + lift;
    const rise = clamp(anchor.y - shoulderY, -reach * 0.9, reach * 0.9);
    back = Math.sqrt(reach * reach - rise * rise);
    const hx = sx - sin * span,
      hz = sz - cos * span,
      hipY = groundAt(hx, hz) + ANKLE_BACK_REST * s;
    trunk = clamp(Math.asin(clamp((shoulderY - hipY) / span, -0.6, 0.9)), -0.45, ARM_MAX_TRUNK_LIFT + 0.2);
  }
  _shoulder.set(anchor.x - sin * back, shoulderY, anchor.z - cos * back);

  // Face up, head foremost (turned about from the carrier), its head end raised by the trunk's lift.
  facing.setFromEuler(rotation.set(-Math.PI / 2 + trunk, host.yaw + Math.PI, 0, 'YXZ'));
  for (const [leg, shin, foot, out] of [
    [subject.legL, subject.shinL, subject.footL, 0.1],
    [subject.legR, subject.shinR, subject.footR, -0.12],
  ]) {
    if (!leg || !shin) continue;
    // the hips bend by the trunk's lift, so that the legs lie along the ground behind
    leg.rotation.x = lerp(leg.rotation.x, -Math.max(0, trunk), weight);
    leg.rotation.z = lerp(leg.rotation.z, out, weight);
    shin.rotation.x = lerp(shin.rotation.x, 0.12, weight);
    if (foot) foot.rotation.x = lerp(foot.rotation.x, 0.4, weight);
  }
  if (subject.chest) {
    subject.chest.rotation.x = lerp(subject.chest.rotation.x, 0, weight);
    subject.chest.rotation.z = lerp(subject.chest.rotation.z, 0, weight);
  }
  // the head hangs back from the lifted shoulders, turned a little from the held arm
  if (subject.head) {
    subject.head.rotation.x = lerp(subject.head.rotation.x, -0.3, weight);
    subject.head.rotation.y = lerp(subject.head.rotation.y, side * 0.25, weight);
  }
  // the free arm trails loose beside the body on the ground
  if (freeArm && freeFore && !both) {
    freeArm.rotation.x = lerp(freeArm.rotation.x, 0.1, weight);
    freeArm.rotation.y = lerp(freeArm.rotation.y, 0, weight);
    freeArm.rotation.z = lerp(freeArm.rotation.z, side * 0.35, weight);
    freeFore.rotation.x = lerp(freeFore.rotation.x, -0.35, weight);
  }
  if (subject.cloak) subject.cloak.rotation.x = lerp(subject.cloak.rotation.x, 0.04, weight);
  if (subject.cloakLow) subject.cloakLow.rotation.x = lerp(subject.cloakLow.rotation.x, 0.04, weight);

  anchor.copy(_shoulder);
  subject.group.updateMatrixWorld(true);
  align(subject, heldArm, weight, link);
  subject.group.updateMatrixWorld(true);
  // the held arm reaches up over the head to the carrier's hand, and the carrier's hand closes on its wrist
  guide(subject, !left, _hand, weight, 0.035);
  if (both) {
    // the other wrist crossed beside it in the same hand, a little to the far side
    _hand.x += side * cos * WRISTS_APART * s;
    _hand.z -= side * sin * WRISTS_APART * s;
    guide(subject, left, _hand, weight, 0.035);
    _hand.x -= side * cos * WRISTS_APART * s;
    _hand.z += side * sin * WRISTS_APART * s;
  }
  handOn(host, heldHand, left, guide, weight);
  const cape = left ? host.capeL : host.capeR;
  if (cape) cape.rotation.x = Math.max(cape.rotation.x, 0.45 * weight);
}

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

// Turns a limb or a cloth so that it lies along a world direction (unit `dir`), by `weight`: its bone hangs along its own -y
// (figure-bones.js), so the turn that takes its present -y to `dir`, in its parent's frame, is added to its own.
function pointLimb(bone, dir, weight) {
  if (!bone) return;
  bone.parent.getWorldQuaternion(parentTurn);
  gravity.copy(dir).applyQuaternion(parentTurn.invert());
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
  if (kind === 'ankleDrag') return placeAnkleDrag(link, ground, guide);
  if (kind === 'armDrag' || kind === 'wristsDrag') return placeArmDrag(link, ground, guide);
  if (!host.armR) return;
  if (kind === 'shoulderCarry') {
    host.armR.localToWorld(anchor.set(0, 0.065, -0.055));
    // Folded at the hips over the bearer's shoulder, belly down on it: turned to face back the way the bearer walks and bowed over
    // until the trunk hangs head down behind the bearer's back, while the legs hang down the bearer's front, nearly straight,
    // where the bearer's arm holds them.
    facing.setFromEuler(rotation.set(SHOULDER_BOW, host.yaw + Math.PI, -0.07, 'YXZ'));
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
