/**
 * Roll from knees to soles over the last two planted toes.
 *
 * @level part
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import { createArmReach } from '../bodies/arm-reach.js';
import { ANKLE, BALL, CHEST_AT, HIPS, PALM, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { carryOnBack } from '../people/figure-body-links.js';
import { palm, TUCK } from '../people/figure-crawl.js';
import { acrossOf } from '../bodies/body-side.js';

const down = new Vector3(0, -1, 0),
  aim = new Vector3(),
  turn = new Quaternion();
const angles = [0, 0];
function support() {
  return { ball: new Vector3(), thigh: 0, flat: 0, pitch: 0, hip: 0, ankle: 0, forward: 0 };
}
const left = support(),
  right = support();

// Work in the yawed frame. Each toe already knows the slope beneath
// it from the final crawling plant, even on different sides of a sill.
function footfall(a, leg, toes, contact, rise) {
  const ball = contact.ball;
  toes.getWorldPosition(ball);
  a.group.worldToLocal(ball);
  ball.x *= acrossOf(a);
  contact.flat = toes.rotation.x + TUCK;
  contact.pitch = contact.flat - toes.rotation.x * (1 - sstep(0.04, 0.64, rise));
  const sin = Math.sin(contact.pitch),
    cos = Math.cos(contact.pitch);
  contact.ankle = ball.y + ANKLE * cos + BALL * sin;
  contact.forward = ball.z + ANKLE * sin - BALL * cos;
  contact.thigh = Math.sqrt(THIGH * THIGH - (ball.x - leg.position.x) ** 2);
  contact.hip = leg.position.y + a.root.position.y;
}

function unfold(leg, shin, foot, toes, crawl, hip, forward, lift) {
  const y = lerp(crawl.hip, crawl.ankle + crawl.thigh + SHANK - 0.018, lift);
  leg.position.y = HIPS + y - hip;
  solveTwoBone(angles, crawl.thigh, SHANK, crawl.forward - forward, crawl.ankle - y, crawl.thigh - SHANK, crawl.thigh + SHANK, true);
  aim.set(crawl.ball.x - leg.position.x, -crawl.thigh * Math.cos(angles[0]), crawl.thigh * Math.sin(angles[0])).normalize();
  leg.quaternion.setFromUnitVectors(down, aim);
  const shinPitch = angles[1] - angles[0];
  turn.setFromAxisAngle(aim.set(1, 0, 0), shinPitch);
  shin.quaternion.copy(leg.quaternion).invert().multiply(turn);
  foot.rotation.set(crawl.pitch - shinPitch, 0, 0);
  toes.rotation.set(crawl.flat - crawl.pitch, 0, 0);
}

/**
 * Both soles take the load before the back straightens. In reverse, the palms arrive while the knees are still above the bed.
 *
 * @param {object} a The figure.
 * @param {object} contacts Its hands and knees.
 * @param {(x: number, z: number) => number} ground The floor's height, metres.
 * @param {number} rise How far it has risen, 0 to 1.
 * @param {number} brace How far a hand still holds itself up, 0 to 1.
 */
export function riseFromCrawl(a, contacts, ground, rise, load, brace) {
  footfall(a, a.legL, a.toesL, left, rise);
  footfall(a, a.legR, a.toesR, right, rise);
  const lift = sstep(0.28, 1, rise);
  const squat = load ? sstep(0.18, 0.48, rise) * (1 - sstep(0.48, 0.93, rise)) : 0;
  const forward = ((left.ball.z + right.ball.z) * 0.5 - BALL) * sstep(0, 0.62, rise) - 0.176 * squat;
  const hip = lerp((left.hip + right.hip) * 0.5, (left.ankle + right.ankle + left.thigh + right.thigh) * 0.5 + SHANK - 0.018, lift);
  // Keep the combined weight over the soles while the arms go back for the rider.
  const lean = load ? 0.24 + 0.18 * load : 0;
  const pitch = lerp(Math.acos(a.chest.quaternion.w) * 2, lean, sstep(load ? 0.28 : 0.11, 1, rise));
  const list = Math.atan2(lerp(right.hip - left.hip, right.ankle - left.ankle, lift), 2 * a.lx);
  a.root.position.set(0, hip - HIPS, forward);
  a.pelvis.rotation.set(pitch, 0, list, 'ZXY');
  a.chest.position.set(0, HIPS + (CHEST_AT - HIPS) * Math.cos(pitch), (CHEST_AT - HIPS) * Math.sin(pitch));
  a.chest.rotation.set(pitch, 0, 0);
  a.head.rotation.x = lerp(a.head.rotation.x, -0.72 * lean, sstep(0.22, 0.94, rise));
  unfold(a.legL, a.shinL, a.footL, a.toesL, left, hip, forward, lift);
  unfold(a.legR, a.shinR, a.footR, a.toesR, right, hip, forward, lift);
  a.chest.updateWorldMatrix(true, false);
  palm(a, contacts.hands[0], ground, -1, load ? sstep(0.23, 0.74, rise) : sstep(0.11, 0.77, rise));
  const hand = contacts.hands[1];
  if (brace) {
    // Brace beside the knee before tipping forward. Once the other
    // palm has landed the near hand can step out to its crawling plant.
    const t = sstep(0.025, 0.21, rise);
    hand.x = lerp(hand.x, brace.x, t);
    hand.z = lerp(hand.z, brace.z, t);
    hand.floor = lerp(hand.floor, brace.floor, t);
    hand.tip = lerp(hand.tip, brace.tip, t);
    hand.lift = 0.29 * t * (1 - t);
  }
  palm(a, hand, ground, 1, load ? sstep(0.42, 0.71, rise) : sstep(0.16, 0.82, rise));
}

const cup = createArmReach({ elbowDirection: [1, 0, -0.33], minBend: -2.75, maxBend: -0.01 });
const zero = new Vector3(),
  wrist = new Vector3(),
  free = new Vector3(),
  take = new Quaternion();

// Catch each thigh from the outside, with the fingers pointing in
// and the palm turned up. Roll off the thigh before reaching for the bed.
function supportRider({ host, subject }, rise) {
  const facing = acrossOf(host) * acrossOf(subject); // -1 where the one's left limbs lie over the other's right ones
  for (let side = -1; side <= 1; side += 2) {
    const phase = side < 0 ? rise : rise - 0.065;
    const weight = sstep(0.35, 0.61, phase);
    const slide = sstep(0.61, 0.75, phase);
    if (!weight) continue;
    const leg = side * facing < 0 ? subject.legL : subject.legR;
    const arm = side < 0 ? host.armL : host.armR,
      fore = side < 0 ? host.foreL : host.foreR,
      hand = side < 0 ? host.handL : host.handR;
    leg.localToWorld(wrist.set(0, -THIGH * 0.59, 0));
    host.chest.worldToLocal(wrist);
    hand.getWorldPosition(free);
    host.chest.worldToLocal(free);
    // First sweep wide of the shin, then slide the fingers under the
    // outer thigh. Blending joint angles alone cuts across the calf.
    wrist.x = lerp(side * 0.55, wrist.x + side * (PALM + 0.056), slide);
    wrist.y -= (0.079 * subject.group.scale.y) / host.group.scale.y + 0.024 + 0.026 * (1 - slide);
    wrist.lerp(free, 1 - weight);
    wrist.x += side * 0.114 * 4 * weight * (1 - weight);
    wrist.applyMatrix4(host.chest.matrixWorld);
    cup(arm, fore, hand, zero, zero, wrist, side, sstep(0, 0.23, weight));
    take.copy(arm.quaternion).multiply(fore.quaternion).invert();
    turn.setFromAxisAngle(aim.set(0, 0, 1), (-side * Math.PI) / 2);
    hand.quaternion.slerp(take.multiply(turn), sstep(0.72, 1, weight));
  }
}

/**
 * The rider folds both knees before the bearer takes the thighs.
 *
 * @param {object} link Who bears whom.
 * @param {Function} reach Brings a hand to a place.
 * @param {number} rise How far the bearer has risen, 0 to 1.
 */
export function rideThroughRise(link, reach, rise) {
  carryOnBack(link, reach);
  const { host, subject } = link;
  const ratio = subject.group.scale.y / host.group.scale.y;
  const tuck = sstep(0.24, 0.58, rise);
  const thigh = lerp(0.85, 1.72, tuck);
  const spread = Math.asin(clamp((0.32 / ratio - subject.lx) / THIGH, 0.22, lerp(0.94, 0.68, tuck)));
  for (let side = -1; side <= 1; side += 2) {
    const leg = side < 0 ? subject.legL : subject.legR,
      shin = side < 0 ? subject.shinL : subject.shinR;
    leg.position.set(side * subject.lx, HIPS, 0);
    leg.rotation.set(-thigh, 0, side * spread);
    // Draw the boots up as the bearer straightens under the load.
    shin.rotation.set(lerp(1.24, 1.62, tuck), 0, 0);
    (side < 0 ? subject.footL : subject.footR).rotation.set(0.25, 0, 0);
    (side < 0 ? subject.toesL : subject.toesR).quaternion.identity();
  }
  if (rise) supportRider(link, rise);
}
