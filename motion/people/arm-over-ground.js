/**
 * Keeps the arms of somebody on the ground out of it: a hand that reaches down, hangs beside a body crouched on a slope or lies
 * beside one stretched out on it rests on the ground there and goes no deeper; of one who lies it stays out of the stones too.
 * It works on the arm as the frame has posed it, and asks for the ground only where a hand is low enough to meet it: one height
 * for an arm that hangs clear.
 *
 * @level part
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { ARM_THICK } from './arm-at-edge.js';
import { fadeTurn, newArmPlaces, paceTurn, placeElbow, readArm, swingArmTo } from './arm-over-edge.js';

const REACH = 1.4, // figure units over the feet beyond which no hand meets the steepest ground anybody stands on,
  CLEAR = 0.4, // and over the ground under the wrist, beyond which the arm is clear of it
  STANDS = 0.25, // metres between a body's floor and the ground at the most for it to stand on the ground: on a deck or a floor it does not
  LEAST = 0.002, // metres that are let be
  TRIES = 4,
  STRETCHED = 0.97, // of an arm's length, from the shoulder to the wrist of one stretched past something
  EASE = 4, // of the way a second at which the ground begins to count, and ceases to: as somebody gets up from a crawl
  TURNS = 9; // radians a second at the most that the ground turns a joint
const _arm = newArmPlaces(),
  _near = new Vector3(),
  _elbow = new Vector3(),
  _posedArm = new Quaternion(),
  _posedFore = new Quaternion();

/** Whether somebody's floor is the ground, and not a deck, a storey or a saddle over it. */
export const standsOnGround = (a, ground) => Math.abs(ground(a.x, a.z) - a.y) < STANDS;

/** What the ground has done to somebody's arms: how far it counts, and the turns it laid over the pose of each. */
const newOverGround = share => ({
  share,
  arms: [0, 1].map(() => ({ still: true, arm: new Quaternion(), fore: new Quaternion() })),
});

/**
 * How far the ground counts for somebody's arms this frame.
 * @param {object} a The figure; `overGround` is kept on it.
 * @param {number} dt Seconds.
 * @param {boolean} counts Whether nothing else places their hands.
 * @returns {number} 0 to 1.
 */
export function groundCounts(a, dt, counts) {
  const to = counts ? 1 : 0,
    kept = (a.overGround ??= newOverGround(to));
  return (kept.share += clamp(to - kept.share, -EASE * dt, EASE * dt));
}

// Holds the arm in _arm before what stands too high beside one who lies: the wrist by what its fingers are in it too.
function holdBefore(floor, size) {
  const { shoulder, elbow, wrist, tips } = _arm,
    { x, z } = tips,
    fingers = floor.holdBefore(tips, ARM_THICK.tips * size, shoulder);
  wrist.x += tips.x - x;
  wrist.z += tips.z - z;
  const hand = floor.holdBefore(wrist, ARM_THICK.wrist * size, shoulder);
  return floor.holdBefore(elbow, ARM_THICK.elbow * size, shoulder) || hand || fingers;
}

// Brings the arm in _arm out of the ground; false where it was clear of it.
function liftOut({ arm, fore, hand }, size, ground, floor) {
  const { shoulder, elbow, wrist, tips } = _arm;
  let lifted = false;
  for (let tries = 0; tries < TRIES; tries++) {
    const held = !!floor && holdBefore(floor, size),
      lift = Math.max(
        ground(wrist.x, wrist.z) + ARM_THICK.wrist * size - wrist.y,
        ground(tips.x, tips.z) + ARM_THICK.tips * size - tips.y,
        0,
      ),
      least = ground(elbow.x, elbow.z) + ARM_THICK.elbow * size;
    if (!held && lift < LEAST && elbow.y > least - LEAST) break;
    lifted = true;
    wrist.y += lift;
    _near.set(elbow.x, Math.max(elbow.y, least), elbow.z);
    const short = placeElbow(_arm, _near, least, _elbow);
    if (short > LEAST) {
      wrist.y += short;
      placeElbow(_arm, _near, least, _elbow);
    }
    // an elbow that is still in what the arm lies beside comes out of it as the arm is stretched past it
    if (held && floor.holdBefore(_near.copy(_elbow), ARM_THICK.elbow * size, shoulder)) {
      wrist
        .sub(shoulder)
        .setLength(STRETCHED * (_arm.upper + _arm.lower))
        .add(shoulder);
      placeElbow(_arm, _near, least, _elbow);
    }
    swingArmTo(arm, fore, shoulder, _elbow, wrist);
    readArm(_arm, arm, fore, hand, size); // the hand turns with its forearm: its fingers may now be where they were not
  }
  return lifted;
}

/**
 * Lifts one arm by what it is in the ground, no faster than an arm moves.
 * @param {object} a The figure, `groundCounts` asked for it this frame.
 * @param {number} dt Seconds.
 * @param {boolean} left Whether it is the left arm.
 * @param {(x: number, z: number) => number} ground The height an arm rests at there, metres.
 * @param {?import('./lying-floor.js').LyingFloor} [floor] What stands about one who lies: their arms stay before what is high there.
 */
export function keepArmOverGround(a, dt, left, ground, floor = null) {
  const arm = left ? a.armL : a.armR,
    fore = left ? a.foreL : a.foreR,
    hand = left ? a.handL : a.handR,
    size = a.group.scale.y,
    { share, arms } = a.overGround,
    own = arms[left ? 0 : 1];
  if (!hand || !fore) return;
  readArm(_arm, arm, fore, hand, size);
  const { elbow, wrist, tips } = _arm,
    lowest = Math.min(elbow.y, wrist.y, tips.y),
    near = lowest < a.y + REACH * size && lowest < ground(wrist.x, wrist.z) + CLEAR * size;
  if (!near && own.still) return;
  _posedArm.copy(arm.quaternion);
  _posedFore.copy(fore.quaternion);
  const lifted = near && liftOut({ arm, fore, hand }, size, ground, floor);
  if (!lifted && own.still) return;
  if (lifted && share < 1) {
    arm.quaternion.slerpQuaternions(_posedArm, arm.quaternion, share);
    fore.quaternion.slerpQuaternions(_posedFore, fore.quaternion, share);
  }
  const late = paceTurn(arm.quaternion, _posedArm, own.arm, TURNS * dt);
  own.still = !paceTurn(fore.quaternion, _posedFore, own.fore, TURNS * dt) && !late && !lifted;
}

/**
 * Lets one arm go from the ground no faster than an arm moves, as something else takes its hand.
 * @param {object} a The figure.
 * @param {number} dt Seconds.
 * @param {boolean} left Whether it is the left arm.
 */
export function leaveGround(a, dt, left) {
  const own = a.overGround?.arms[left ? 0 : 1];
  if (!own || own.still) return;
  const late = fadeTurn((left ? a.armL : a.armR).quaternion, own.arm, TURNS * dt);
  own.still = !fadeTurn((left ? a.foreL : a.foreR).quaternion, own.fore, TURNS * dt) && !late;
}
