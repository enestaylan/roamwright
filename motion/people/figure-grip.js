/**
 * A hand's grip: the fingers and thumb of a hand whose fingers bend (figure-fingers.js) close round what the hand is given, by
 * its radius, the thumb over, and open again when it is let go, eased, never at once. Each bone of each finger is a bone of
 * the figure's skeleton, hung from the hand's; a grip is the record of one hand's, which turns them only while the hand is
 * closing or opening: a hand at rest costs a comparison a frame, and a figure whose fingers do not bend has none.
 * Lengths are figure units (a figure of full size stands 1.8 m), times seconds.
 *
 * ```js
 * const bones = Array.from({ length: 16 }, () => new THREE.Bone());
 * const grip = newGrip(bones, 0, { side: 1, girth: 1, radius: 0 });
 * gripOn(grip, 0.016); // round a hilt of 32 mm
 * easeGrip(grip, dt); // each frame
 * ```
 *
 * @level part
 * @need fingers that close round a sword, a rope or a telephone
 * @module
 */
import * as THREE from 'three';
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { HAND_LIES, handOf, jointsOf, laidPose, pointPose, slackPose } from './figure-fingers.js';
import { chainCount, chainOf } from '../../geometry/people/hand-bones.js';
import { cradlePose, gripMiddle, shutPose } from './hand-grasp.js';

const CLOSES = 0.2, // how long a hand takes to close on something, and to open
  OPENS = 0.3,
  SLACKENS = 0.6, // and to fall slack
  WRIST = -(UPPER_ARM + FOREARM), // the hand's bone, down the arm from the shoulder
  _bound = new THREE.Vector3(), // scratch
  _way = new THREE.Vector3(),
  _turn = new THREE.Quaternion(),
  _before = new THREE.Quaternion(),
  _own = new THREE.Quaternion(),
  _curlQ = new THREE.Quaternion(),
  _splayQ = new THREE.Quaternion(),
  _middle = [0, 0, 0],
  _q = [0, 0, 0, 1];

/**
 * Hangs a bone for each bone of the fingers and thumb of one hand from the hand's bone `wrist`, where the body's builder bound
 * them (geometry/people/figure-hands.js): `bone`: the skeleton's bones, which those from `first` on are; s: -1 the left hand, +1 the
 * right; `hand`: which hand it is (figure-fingers.js, handOf).
 */
function hangFingers(bone, wrist, first, s, hand) {
  for (let c = 0; c < chainCount(hand); c++) {
    const joints = jointsOf(hand, c),
      from = first + chainOf(hand, c).first;
    for (let i = 0; i < joints.length - 1; i++) {
      const [u, v, z] = joints[i],
        [pu, pv, pz] = i ? joints[i - 1] : [0, WRIST, 0];
      bone[from + i].position.set(-s * (u - pu), v - pv, z - pz);
      (i ? bone[from + i - 1] : bone[wrist]).add(bone[from + i]);
    }
  }
}
/**
 * How each bone of a hand is turned from the way it was bound, for a pose. A finger's bones turn in the plane the fingers curl in; the
 * thumb's and that of the fold beside it turn the shortest way.
 * @param {{ hand: object, s: number }} grip - The hand (figure-fingers.js, handOf) and its side, -1 the left and 1 the right.
 * @param {object} pose - One of figure-fingers.js's.
 * @param {Float32Array} out - Four numbers a bone (a quaternion), written to.
 */
function turnsOf(grip, pose, out) {
  const { hand, s: side } = grip,
    bind = hand.bind,
    splay = pose.splay;
  for (let k = 0; k < hand.thumb; k++) {
    const first = k % hand.each === 0,
      turn = -side * (pose.curl[k] - bind.curl[k] - (first ? 0 : pose.curl[k - 1] - bind.curl[k - 1])) * 0.5,
      abduct = first && splay ? splay[Math.floor(k / hand.each)] * 0.5 : 0;
    if (abduct) {
      _splayQ.set(Math.sin(abduct), 0, 0, Math.cos(abduct));
      _curlQ.set(0, 0, Math.sin(turn), Math.cos(turn));
      _splayQ.multiply(_curlQ).toArray(out, k * 4);
    } else {
      out[k * 4] = out[k * 4 + 1] = 0;
      out[k * 4 + 2] = Math.sin(turn);
      out[k * 4 + 3] = Math.cos(turn);
    }
  }
  for (let k = hand.thumb; k < hand.count; k++) {
    if (k === hand.thumb || k === hand.fold) _before.identity();
    _bound.set(-side * bind.way[k * 3], bind.way[k * 3 + 1], bind.way[k * 3 + 2]);
    _way.set(-side * pose.way[k * 3], pose.way[k * 3 + 1], pose.way[k * 3 + 2]);
    _turn.setFromUnitVectors(_bound, _way);
    _own
      .copy(_before)
      .invert()
      .multiply(_turn)
      .toArray(out, k * 4);
    _before.copy(_turn);
  }
}
/**
 * The grip of one hand of a figure: `bone`: its skeleton's bones, the hand's own from `first` on (hangFingers); `side`: -1 the left and
 * 1 the right; `girth`: how much
 * larger than a man's the hand is; `radius`: that of what it holds from the start, 0 for an empty hand; `hand`: which hand
 * it is (handOf).
 *
 * @returns {object} The grip.
 */
function newGrip(bone, first, { side, hand = handOf(), girth, radius }) {
  const grip = {
    hand,
    bones: bone.slice(first, first + hand.count),
    s: side,
    girth,
    r: -1, // the radius it is closed on, or closing on: 0 open
    shape: 'open', // empty-hand gesture shape: 'open', 'slack', 'laid', 'point', 'flat' or 'spread'
    points: false, // held pointing (gripPoint / gripShape), whatever it would otherwise lie as
    from: new Float32Array(hand.count * 4), // each bone's turn when it last began to close or open, and where it is bound for
    to: new Float32Array(hand.count * 4),
    eased: 1, // how far along from the one to the other it is, 0 to 1,
    takes: CLOSES, // and how long the whole way takes
  };
  gripOn(grip, radius, true);
  return grip;
}
/**
 * Closes a hand round something of radius r, or opens it (r 0): over a moment, or `atOnce` (a figure not yet seen).
 *
 * @param {object} grip The hand's grip.
 */
function gripOn(grip, r, atOnce = false) {
  if (r === grip.r) return;
  const { bones, hand } = grip;
  grip.r = r;
  grip.shape = 'open';
  grip.points = false; // what a hand is given, it stops holding an empty-hand shape for
  for (let k = 0; k < bones.length; k++) bones[k].quaternion.toArray(grip.from, k * 4);
  if (r) turnsOf(grip, shutPose(hand, r, grip.girth, hand.shut), grip.to);
  else turnsOf(grip, hand.open, grip.to);
  grip.takes = r ? CLOSES : OPENS;
  grip.eased = 0;
  if (atOnce) easeGrip(grip, grip.takes);
}
/**
 * Transitions an empty bending hand into a named shape (`'open'`, `'slack'`, `'laid'` on a table, `'point'`, `'flat'`, or `'spread'`), easing smoothly.
 *
 * @param {object} grip - Hand grip record created by `newGrip`.
 * @param {'open'|'slack'|'laid'|'point'|'flat'|'spread'} shape - Desired empty-hand shape.
 * @param {number} [draw=0] - Which of the ways a slack hand hangs or lies (figure-fingers.js, slackPose).
 * @returns {void}
 */
function gripShape(grip, shape, draw = 0) {
  if (shape === grip.shape) return;
  grip.shape = shape;
  grip.points = shape === 'point';
  if (shape === 'open') {
    const r = grip.r;
    grip.r = -1;
    return gripOn(grip, r);
  }
  const { bones, hand } = grip;
  for (let k = 0; k < bones.length; k++) bones[k].quaternion.toArray(grip.from, k * 4);
  if (shape === 'point') turnsOf(grip, pointPose(hand, grip.girth, hand.shut), grip.to);
  else if (shape === 'slack') turnsOf(grip, slackPose(hand, draw, hand.shut), grip.to);
  else if (shape === 'laid') turnsOf(grip, laidPose(hand, draw, HAND_LIES / grip.girth, hand.shut), grip.to);
  else if (shape === 'flat') turnsOf(grip, hand.flat, grip.to);
  else if (shape === 'spread') turnsOf(grip, hand.spread, grip.to);
  grip.takes = shape === 'slack' || shape === 'laid' ? SLACKENS : CLOSES;
  grip.eased = 0;
}
/**
 * Has a hand close about a flat thing that lies in it, over a moment: a telephone.
 *
 * @param {object} grip The hand's grip.
 * @param {object} lies How it lies there (hand-grasp.js: `CRADLED`, `EARED`, `BOOKED`).
 */
function gripFlat(grip, lies) {
  if (grip.shape === lies) return;
  const { bones, hand } = grip;
  for (let k = 0; k < bones.length; k++) bones[k].quaternion.toArray(grip.from, k * 4);
  turnsOf(grip, cradlePose(hand, lies, hand.shut), grip.to);
  grip.shape = lies;
  grip.r = -1; // (a thing of any radius is closed on anew)
  grip.points = false;
  grip.takes = CLOSES;
  grip.eased = 0;
}
/**
 * Has an empty hand point (the first finger out, the rest a fist), or go back to lying open: over a moment.
 *
 * @param {object} grip The hand's grip.
 * @param {boolean} points Point, or lie open.
 */
function gripPoint(grip, points) {
  gripShape(grip, points ? 'point' : 'open');
}
/**
 * A frame of a hand's closing or opening: nothing, once it is there.
 *
 * @param {object} grip The hand's grip ({@link newGrip}).
 * @param {number} dt Seconds since the last frame.
 */
function easeGrip(grip, dt) {
  if (grip.eased >= 1) return;
  const u = (grip.eased = Math.min(1, grip.eased + dt / grip.takes)),
    e = u * u * (3 - 2 * u),
    { bones, from, to } = grip;
  for (let k = 0; k < bones.length; k++) {
    THREE.Quaternion.slerpFlat(_q, 0, from, k * 4, to, k * 4, e);
    bones[k].quaternion.fromArray(_q);
  }
}
/**
 * Where the middle of what a hand holds is in the world: of radius r, in the hand whose bone is `wrist`.
 *
 * @param {object} grip The hand's grip.
 * @param {THREE.Vector3} out Written to.
 * @returns {THREE.Vector3} `out`.
 */
function gripPlace(grip, wrist, r, out) {
  const at = gripMiddle(r, grip.girth, _middle);
  wrist.updateWorldMatrix(true, false);
  return out.set(-grip.s * at[0], at[1] - WRIST, at[2]).applyMatrix4(wrist.matrixWorld);
}

export { easeGrip, gripFlat, gripOn, gripPlace, gripPoint, gripShape, hangFingers, newGrip, turnsOf };
