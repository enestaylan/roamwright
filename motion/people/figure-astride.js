/**
 * A rider's leg down the side of their horse: the thigh and the knee that put the ball of the foot on the stirrup's tread,
 * whatever the rider's size, the length of the leathers and the lean of the trunk. Angles are radians; lengths are figure
 * units, but for the irons' own (metres).
 *
 * ```js
 * const horse = { bones: Array.from({ length: 41 }, () => new THREE.Bone()) }; // a rig's, as `makeRig` gives it
 * const irons = hangIrons(horse, { x: 0.35, y: 0.6, z: 0.1 }, 1.4);
 * carryIrons({ rig: horse, irons }); // each frame, after the horse is posed
 * ```
 *
 * @level part
 * @need a rider whose feet stay in the stirrups whatever the horse does
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { ANKLE, BALL, HIPS, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { BONE } from '../animals/quadruped-rig.js';
import { acrossOf } from '../bodies/body-side.js';

const FOLD = [0.45, 0.985], // the shortest and the longest a leg goes, against its whole length
  WIDER = 0.2, // how much further out or in than the rider's own seat a thigh goes to bring the foot over the iron
  ASTRIDE = 0.44, // how far a rider's thighs go out round a riding horse's barrel,
  SHIN_IN = 0.34, // how far their shins come back in, to hang down along it,
  SHIN_BACK = 0.24, // and how far under them where no stirrup holds the foot, which is then below the seat and not before it
  SOLE = -0.1, // the foot's own turn: in an iron, heel a little down; hanging, toes down;
  HANGING = 0.3,
  TOES_OUT = 0.2; // and the toes a little out from the horse

/**
 * A horse's stirrups on its skeleton: they hang from its chest, and go where its back carries them.
 * @param {{ bones: THREE.Bone[] }} rig - The horse's rig, standing as it was made.
 * @param {{ x: number, y: number, z: number }} at - The left tread: out from the horse's middle, up and forward, withers heights.
 * @param {number} K - Metres to a withers height.
 * @returns {{ hung: THREE.Vector3[], now: THREE.Vector3[] }} The treads, the rider's left and right. hung: from the
 *   chest's joint; now: from the ground under the horse (`carryIrons`). Metres.
 */
function hangIrons(rig, at, K) {
  const now = [-1, 1].map(side => new THREE.Vector3(side * at.x, at.y, at.z).multiplyScalar(K)),
    hung = now.map(tread => tread.clone());
  for (let bone = rig.bones[BONE.chest]; bone?.isBone; bone = bone.parent) for (const tread of hung) tread.sub(bone.position);
  return { hung, now };
}
/**
 * Brings a horse's stirrups where its pose has them this frame.
 * @param {{ rig: { bones: THREE.Bone[] }, irons: { hung: THREE.Vector3[], now: THREE.Vector3[] } | null }} H - The horse's figure.
 */
function carryIrons({ rig, irons }) {
  if (!irons) return;
  for (let i = 0; i < 2; i++) {
    const tread = irons.now[i].copy(irons.hung[i]);
    for (let bone = rig.bones[BONE.chest]; bone?.isBone; bone = bone.parent) tread.applyQuaternion(bone.quaternion).add(bone.position);
  }
}

// The bend of a leg whose foot is in the iron, into `bend`. iron: the tread, metres across from the horse's middle, above its
// ground and forward; side: -1 the left leg, 1 the right; hip: how far out from the horse's middle the leg's joint is; size: metres to a figure unit; rise: how far the
// rider's hips are above their height on foot, from the horse's ground, and shift: forward of its middle; lean: how far the trunk is
// tipped forward, which the horse under it is not; astride: how far out the rider's own seat has the thigh.
const bend = { thigh: 0, knee: 0, out: 0 };
function legInIron(iron, side, hip, size, rise, shift, lean, astride) {
  // the ankle, above and behind the tread, in the rider's own frame, from the hip
  const y = iron.y / size + ANKLE + BALL * Math.sin(SOLE),
    z = iron.z / size - BALL * Math.cos(SOLE) * Math.cos(TOES_OUT),
    aside = Math.abs(iron.x) / size - hip - BALL * Math.sin(TOES_OUT),
    down = HIPS - ((y - rise) * Math.cos(lean) + z * Math.sin(lean)),
    ahead = z * Math.cos(lean) - (y - rise) * Math.sin(lean) - shift,
    far = Math.hypot(down, ahead),
    inward = SHANK * Math.sin(SHIN_IN),
    shank = SHANK * Math.cos(SHIN_IN);
  let cosKnee = 0.7, // the knee's cosine
    upper = 0,
    along = 0;
  bend.out = astride;
  for (let i = 0; i < 6; i++) {
    const out = Math.asin(clamp((aside + Math.cos(bend.out) * inward) / (THIGH + shank * cosKnee), -0.2, 0.9));
    bend.out = clamp(out, astride - WIDER, astride + WIDER);
    // the leg in the plane it swings in: the thigh with the part of the shin that no bend of the knee moves, and the rest of the
    // shin, whose reach along the thigh is less than across it
    upper = THIGH * Math.cos(bend.out) + inward * Math.sin(bend.out);
    along = shank * Math.cos(bend.out);
    const reach = clamp(far, FOLD[0] * (upper + along), FOLD[1] * (upper + along)),
      rest = upper * upper + along * along * cosKnee * cosKnee + shank * shank * (1 - cosKnee * cosKnee);
    cosKnee = clamp((reach * reach - rest) / (2 * upper * along), -0.5, 1);
  }
  bend.knee = Math.acos(cosKnee);
  bend.thigh = -Math.atan2(shank * Math.sin(bend.knee), upper + along * cosKnee) - Math.atan2(ahead, down);
}

const _turn = new THREE.Quaternion(),
  _flat = new THREE.Quaternion(),
  _angles = new THREE.Euler();
/**
 * A rider's legs, over the pose's own: down either side of the horse with the balls of the feet on the stirrups' treads, or hanging
 * where there are no stirrups, the feet pointing the horse's way.
 * @param {object} a - The rider, whose `mount` is under them.
 * @param {object} work - The frame's work record, its rise, shift, bob and size set.
 * @param {number} seated - How far they are down in the saddle, 0 to 1.
 * @param {number} trunk - How far the trunk is tipped forward, radians.
 */
function sitAstride(a, work, seated, trunk) {
  const { girth = 1, irons } = a.mount.H,
    astride = ASTRIDE * girth,
    ridden = irons && !a.mounting,
    mirror = acrossOf(a); // which iron is on the side of a leg so named (body-side.js)
  for (let side = -1; side < 2; side += 2) {
    const leg = side < 0 ? a.legL : a.legR,
      shin = side < 0 ? a.shinL : a.shinR,
      foot = side < 0 ? a.footL : a.footR,
      hip = a.lx + side * a.root.position.x;
    if (ridden)
      legInIron(irons.now[side * mirror < 0 ? 0 : 1], side, hip, work.size, work.rise + work.bob / work.size, work.shift, trunk, astride);
    leg.rotation.set(
      ridden ? lerp(leg.rotation.x, bend.thigh, seated) : leg.rotation.x,
      leg.rotation.y,
      side * lerp(Math.abs(leg.rotation.z), ridden ? bend.out : astride, seated),
    );
    shin.rotation.set(lerp(shin.rotation.x, ridden ? bend.knee : shin.rotation.x + SHIN_BACK, seated), 0, -side * SHIN_IN * seated);
    _flat.setFromEuler(_angles.set((ridden ? SOLE : HANGING) - trunk, side * TOES_OUT, 0));
    _turn.copy(leg.quaternion).multiply(shin.quaternion).invert().multiply(_flat);
    foot.quaternion.slerp(_turn, seated);
  }
}

export { carryIrons, hangIrons, sitAstride };
