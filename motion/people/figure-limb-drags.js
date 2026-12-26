/**
 * A body dragged along the ground by a limb: by one ankle, by one arm or both wrists in one hand, or between two people.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { FOREARM, HIPS, PALM, SHANK, SHOULDERS, THIGH, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { align, anchor, facing, handOn, rotation } from './figure-link-place.js';
import { acrossOf } from '../bodies/body-side.js';

// A one-handed trailing ankle drag in figure units: leg and upper-back spans, supine thickness on the ground,
// minimum ankle clearance above rising ground, gripping hand offset behind the carrier's shoulder, and max natural hip lift.
const ANKLE_LEG = THIGH + SHANK,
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
  SHOULDER_HALF = 0.17, // from the middle of the chest to a shoulder joint, for a body between two carriers
  WRISTS_APART = 0.06; // between two wrists held in one hand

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
  return !!host.armed || !!host.drawn || (!!hold && !hold.stow && !hold.left && !host.drop && !host.away && !host.sceneItemStored);
}

/**
 * Which hand of a carrier is nearer to a partner beside them: true for the one named left (body-side.js).
 * @param {object} host - The carrier actor.
 * @param {object} partner - Who walks abreast of them.
 * @returns {boolean} True for the left hand, false for the right.
 */
export function handToward(host, partner) {
  return acrossOf(host) * ((partner.x - host.x) * Math.cos(host.yaw) - (partner.z - host.z) * Math.sin(host.yaw)) < 0;
}

/**
 * One-handed trailing drag: the carrier walks forward with one hand low behind the hip holding one ankle; the subject
 * lies on its back along the path, feet foremost at the hand and head trailing, torso and free limbs sliding on the ground.
 * @param {object} link - The link: `host`, `subject`, `kind`, `duration`, `elapsed`, and `left` for the hand.
 * @param {(x: number, z: number) => number} ground - The ground's height.
 * @param {(who: object, left: boolean, at: Vector3, weight: number, grip: number) => void} guide - Brings a hand to a point.
 */
export function placeAnkleDrag(link, ground, guide) {
  const { host, subject } = link;
  const left = link.left ?? ankleDragLeft(host);
  const armBone = left ? host.armL : host.armR;
  if (!armBone || !subject.footL || !subject.footR) return;
  const hostScale = host.group.scale.y,
    scale = subject.group.scale.y,
    side = left ? -1 : 1,
    sin = Math.sin(host.yaw),
    cos = Math.cos(host.yaw),
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;

  host.group.updateWorldMatrix(true, true);
  armBone.getWorldPosition(anchor);
  // Hand hangs low behind the hip, slightly clear of the flank and comfortably inside the 0.70 arm reach.
  const back = ANKLE_HAND_BACK * hostScale,
    downReach = ANKLE_HAND_DOWN * hostScale,
    out = acrossOf(host) * ANKLE_HAND_OUT * hostScale;
  anchor.x += -sin * back + side * cos * out;
  anchor.z += -cos * back - side * sin * out;
  anchor.y -= downReach;
  const fixedY = host.fixY;
  const minHandY = (fixedY ?? ground(anchor.x, anchor.z)) + ANKLE_CLEARANCE * scale;
  if (anchor.y < minHandY) anchor.y = minHandY;

  const legLen = ANKLE_LEG * scale,
    backSpan = ANKLE_BACK_SPAN * scale,
    maxSin = Math.sin(ANKLE_MAX_HIP_LIFT),
    maxLegRise = legLen * maxSin;
  let legLift = 0.65,
    tilt = 0;
  for (let k = 0; k < 2; k++) {
    const hipBack = legLen * Math.cos(legLift),
      hipX = anchor.x - sin * hipBack,
      hipZ = anchor.z - cos * hipBack,
      hipGround = (fixedY ?? ground(hipX, hipZ)) + ANKLE_BACK_REST * scale,
      upperBack = hipBack + backSpan * Math.cos(tilt),
      upperX = anchor.x - sin * upperBack,
      upperZ = anchor.z - cos * upperBack,
      upperGround = (fixedY ?? ground(upperX, upperZ)) + ANKLE_BACK_REST * scale,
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
  const ownLeft = left === sameHanded(host, subject),
    heldLeg = ownLeft ? subject.legL : subject.legR,
    heldShin = ownLeft ? subject.shinL : subject.shinR,
    heldFoot = ownLeft ? subject.footL : subject.footR,
    freeLeg = ownLeft ? subject.legR : subject.legL,
    freeShin = ownLeft ? subject.shinR : subject.shinL,
    freeFoot = ownLeft ? subject.footR : subject.footL,
    freeSide = ownLeft ? 1 : -1,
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

// Whether two people's bones are named the same way round: the left limbs of the one are then on the side of the other's.
const sameHanded = (a, b) => acrossOf(a) === acrossOf(b);
/**
 * Which hand the second of two carriers holds with: the one toward the first.
 * @param {object} link
 * @param {object} link.host - The first carrier's actor.
 * @param {object} link.partner - The second's.
 * @param {boolean} link.left - Whether the first holds with the hand named left.
 * @returns {boolean} True for the second's hand named left.
 */
export const partnerLeft = ({ host, partner, left }) => left !== sameHanded(host, partner);

const _shoulder = new Vector3(),
  _hand = new Vector3(),
  _other = new Vector3();
// Where the hand of someone dragging hangs: low behind the hip, a little clear of the flank.
function lowHand(who, left, out) {
  const scale = who.group.scale.y,
    side = (left ? -1 : 1) * acrossOf(who),
    sin = Math.sin(who.yaw),
    cos = Math.cos(who.yaw);
  who.group.updateWorldMatrix(true, true);
  (left ? who.armL : who.armR).getWorldPosition(out);
  out.x += -sin * ANKLE_HAND_BACK * scale + side * cos * ANKLE_HAND_OUT * scale;
  out.z += -cos * ANKLE_HAND_BACK * scale - side * sin * ANKLE_HAND_OUT * scale;
  out.y -= ANKLE_HAND_DOWN * scale;
  return out;
}

/**
 * One-handed drag by an arm: the carrier walks forward with one hand low behind the hip holding one wrist; the subject lies on
 * its back along the path, head foremost, that arm stretched up over its head to the hand, the shoulders lifted a little off
 * the ground and the hips and legs sliding behind.
 * With a `partner` abreast of the carrier, each of the two holds the wrist on their own side in the hand nearer the other, and
 * the body slides between them, both its arms up.
 * @param {object} link - The link: `host`, `subject`, `kind`, `duration`, `elapsed`, `left` for the hand and a second carrier as `partner`.
 * @param {(x: number, z: number) => number} ground - The ground's height.
 * @param {(who: object, left: boolean, at: Vector3, weight: number, grip: number) => void} guide - Brings a hand to a point.
 */
export function placeArmDrag(link, ground, guide) {
  const { host, subject } = link;
  const left = link.left ?? ankleDragLeft(host),
    both = link.kind === 'wristsDrag', // both wrists in the one hand
    partner = link.partner?.group ? link.partner : null,
    // the subject lies head to the carrier, turned about: its arm on the carrier's hand's side is its other one; between two
    // carriers, the one on the carrier's own side of it
    ownLeft = left === sameHanded(host, subject),
    heldLeft = partner ? ownLeft : !ownLeft,
    otherLeft = partner && partnerLeft(link);
  const armBone = left ? host.armL : host.armR,
    heldArm = heldLeft ? subject.armL : subject.armR,
    heldFore = heldLeft ? subject.foreL : subject.foreR,
    heldHand = heldLeft ? subject.handL : subject.handR,
    freeArm = heldLeft ? subject.armR : subject.armL,
    freeFore = heldLeft ? subject.foreR : subject.foreL;
  if (!armBone || !heldArm || !heldFore || !heldHand) return;
  const scale = subject.group.scale.y,
    heldSide = heldLeft ? 1 : -1,
    side = (left ? -1 : 1) * acrossOf(host),
    sin = Math.sin(host.yaw),
    cos = Math.cos(host.yaw),
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1;

  // the carrier's hand low behind the hip, as for an ankle
  lowHand(host, left, anchor);
  const fixedY = host.fixY,
    groundAt = (x, z) => fixedY ?? ground(x, z);
  anchor.y = Math.max(anchor.y, groundAt(anchor.x, anchor.z) + ARM_SHOULDER_REST * scale);
  _hand.copy(anchor);
  let aside = 0; // metres each arm goes out to its hand
  if (partner) {
    lowHand(partner, otherLeft, _other);
    _other.y = Math.max(_other.y, groundAt(_other.x, _other.z) + ARM_SHOULDER_REST * scale);
    aside = Math.max(0, Math.hypot(_other.x - _hand.x, _other.z - _hand.z) / 2 - SHOULDER_HALF * scale);
    anchor.lerp(_other, 0.5);
  }

  // The shoulders trail the hand by the arm's reach, raised by a share of the hand's height over them; the trunk then slopes down
  // from the shoulders to the hips on the ground behind.
  const full = ARM_REACH * scale,
    reach = Math.sqrt(Math.max(0.04 * full * full, full * full - aside * aside)),
    span = ARM_BACK_SPAN * scale;
  let back = reach,
    shoulderY = 0,
    trunk = 0;
  for (let k = 0; k < 2; k++) {
    const sx = anchor.x - sin * back,
      sz = anchor.z - cos * back,
      rest = groundAt(sx, sz) + ARM_SHOULDER_REST * scale,
      lift = clamp((anchor.y - rest) * ARM_TRUNK_SHARE, 0, span * Math.sin(ARM_MAX_TRUNK_LIFT));
    shoulderY = rest + lift;
    const rise = clamp(anchor.y - shoulderY, -reach * 0.9, reach * 0.9);
    back = Math.sqrt(reach * reach - rise * rise);
    const hx = sx - sin * span,
      hz = sz - cos * span,
      hipY = groundAt(hx, hz) + ANKLE_BACK_REST * scale;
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
    subject.head.rotation.y = lerp(subject.head.rotation.y, partner ? 0 : heldSide * 0.25, weight);
  }
  // the free arm trails loose beside the body on the ground
  if (freeArm && freeFore && !both && !partner) {
    freeArm.rotation.x = lerp(freeArm.rotation.x, 0.1, weight);
    freeArm.rotation.y = lerp(freeArm.rotation.y, 0, weight);
    freeArm.rotation.z = lerp(freeArm.rotation.z, heldSide * 0.35, weight);
    freeFore.rotation.x = lerp(freeFore.rotation.x, -0.35, weight);
  }
  if (subject.cloak) subject.cloak.rotation.x = lerp(subject.cloak.rotation.x, 0.04, weight);
  if (subject.cloakLow) subject.cloakLow.rotation.x = lerp(subject.cloakLow.rotation.x, 0.04, weight);

  anchor.copy(_shoulder);
  subject.group.updateMatrixWorld(true);
  align(subject, heldArm, weight, link, partner ? freeArm : null);
  subject.group.updateMatrixWorld(true);
  // the held arm reaches up over the head to the carrier's hand, and the carrier's hand closes on its wrist
  guide(subject, heldLeft, _hand, weight, 0.035);
  if (partner) {
    guide(subject, !heldLeft, _other, weight, 0.035);
    handOn(partner, heldLeft ? subject.handR : subject.handL, otherLeft, guide, weight);
  }
  if (both) {
    // the other wrist crossed beside it in the same hand, a little to the far side
    _hand.x += side * cos * WRISTS_APART * scale;
    _hand.z -= side * sin * WRISTS_APART * scale;
    guide(subject, !heldLeft, _hand, weight, 0.035);
    _hand.x -= side * cos * WRISTS_APART * scale;
    _hand.z += side * sin * WRISTS_APART * scale;
  }
  handOn(host, heldHand, left, guide, weight);
  const cape = left ? host.capeL : host.capeR;
  if (cape) cape.rotation.x = Math.max(cape.rotation.x, 0.45 * weight);
}
