/**
 * A hand's grip: the fingers and thumb of a hand whose fingers bend (figure-fingers.js) close round what the hand is given, by
 * its radius, the thumb over, and open again when it is let go, eased, never at once. Each bone of each finger is a bone of
 * the figure's skeleton, hung from the hand's; a grip is the record of one hand's, which turns them only while the hand is
 * closing or opening: a hand at rest costs a comparison a frame, and a figure whose fingers do not bend has none.
 * Lengths are figure units (a figure of full size stands 1.8 m), times seconds.
 * @module
 */
import * as THREE from 'three';
import { FOREARM, UPPER_ARM } from './figure-bones.js';
import { FINGERS, gripMiddle, handOf, jointsOf, pointPose, shutPose } from './figure-fingers.js';

const CLOSES = 0.2, // how long a hand takes to close on something, and to open
  OPENS = 0.3,
  THUMB_ROLL = 1.4, // how far an open hand's thumb is rolled back about its own length from how it lies on a fist: its nail faces forward
  WRIST = -(UPPER_ARM + FOREARM), // the hand's bone, down the arm from the shoulder
  _bound = new THREE.Vector3(), // scratch
  _way = new THREE.Vector3(),
  _turn = new THREE.Quaternion(),
  _roll = new THREE.Quaternion(),
  _before = new THREE.Quaternion(),
  _own = new THREE.Quaternion(),
  _curlQ = new THREE.Quaternion(),
  _splayQ = new THREE.Quaternion(),
  _middle = [0, 0, 0],
  _q = [0, 0, 0, 1];

// Hangs a bone for each bone of the fingers and thumb of one hand from the hand's bone `wrist`, where the body's builder bound
// them (geometry/figure-hands.js): `bone`: the skeleton's bones, which those from `first` on are; s: -1 the left hand, +1 the
// right; `jointLengths`: its fingers' bones (figure-fingers.js, handOf).
function hangFingers(bone, wrist, first, s, jointLengths) {
  const hand = handOf(jointLengths);
  for (let c = 0; c <= FINGERS; c++) {
    const joints = jointsOf(hand, c),
      from = first + (c < FINGERS ? c * hand.each : hand.thumb);
    for (let i = 0; i < joints.length - 1; i++) {
      const [u, v, z] = joints[i],
        [pu, pv, pz] = i ? joints[i - 1] : [0, WRIST, 0];
      bone[from + i].position.set(-s * (u - pu), v - pv, z - pz);
      (i ? bone[from + i - 1] : bone[wrist]).add(bone[from + i]);
    }
  }
}
// How each bone of a hand is turned from the way it was bound, for a pose: four numbers a bone (a quaternion) into `out`.
// A finger's bones turn in the plane the fingers curl in; the thumb's turn the shortest way, and `roll` about their own length.
function turnsOf(grip, pose, roll, out) {
  const { hand, s } = grip,
    bind = hand.bind,
    splay = pose.splay;
  for (let k = 0; k < hand.thumb; k++) {
    const first = k % hand.each === 0,
      turn = -s * (pose.curl[k] - bind.curl[k] - (first ? 0 : pose.curl[k - 1] - bind.curl[k - 1])) * 0.5,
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
  _before.identity();
  for (let k = hand.thumb; k < hand.count; k++) {
    _bound.set(-s * bind.way[k * 3], bind.way[k * 3 + 1], bind.way[k * 3 + 2]);
    _way.set(-s * pose.way[k * 3], pose.way[k * 3 + 1], pose.way[k * 3 + 2]);
    _turn.setFromUnitVectors(_bound, _way);
    if (roll) _turn.premultiply(_roll.setFromAxisAngle(_way, -s * roll));
    _own
      .copy(_before)
      .invert()
      .multiply(_turn)
      .toArray(out, k * 4);
    _before.copy(_turn);
  }
}
// The grip of one hand of a figure: `bone`: its skeleton's bones, the hand's own from `first` on (hangFingers); `girth`: how
// much larger than a man's the hand is; r: the radius of what it holds from the start, 0 for an empty hand; `jointLengths`: its
// fingers' bones (handOf).
function newGrip(bone, first, s, jointLengths, girth, r) {
  const hand = handOf(jointLengths),
    grip = {
      hand,
      bones: bone.slice(first, first + hand.count),
      s,
      girth,
      r: -1, // the radius it is closed on, or closing on: 0 open
      shape: 'open', // empty-hand gesture shape: 'open', 'point', 'flat' or 'spread'
      points: false, // held pointing (gripPoint / gripShape), whatever it would otherwise lie as
      from: new Float32Array(hand.count * 4), // each bone's turn when it last began to close or open, and where it is bound for
      to: new Float32Array(hand.count * 4),
      eased: 1, // how far along from the one to the other it is, 0 to 1,
      takes: CLOSES, // and how long the whole way takes
    };
  gripOn(grip, r, true);
  return grip;
}
// Closes a hand round something of radius r, or opens it (r 0): over a moment, or `atOnce` (a figure not yet seen).
function gripOn(grip, r, atOnce = false) {
  if (r === grip.r) return;
  const { bones, hand } = grip;
  grip.r = r;
  grip.shape = 'open';
  grip.points = false; // what a hand is given, it stops holding an empty-hand shape for
  for (let k = 0; k < bones.length; k++) bones[k].quaternion.toArray(grip.from, k * 4);
  if (r) turnsOf(grip, shutPose(hand, r, grip.girth, hand.shut), 0, grip.to);
  else turnsOf(grip, hand.open, THUMB_ROLL, grip.to);
  grip.takes = r ? CLOSES : OPENS;
  grip.eased = 0;
  if (atOnce) easeGrip(grip, grip.takes);
}
/**
 * Transitions an empty bending hand into a named shape (`'open'`, `'point'`, `'flat'`, or `'spread'`), easing smoothly.
 * @param {object} grip - Hand grip record created by `newGrip`.
 * @param {'open'|'point'|'flat'|'spread'} shape - Desired empty-hand shape.
 */
function gripShape(grip, shape) {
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
  if (shape === 'point') turnsOf(grip, pointPose(hand, grip.girth, hand.shut), 0, grip.to);
  else if (shape === 'flat') turnsOf(grip, hand.flat, THUMB_ROLL, grip.to);
  else if (shape === 'spread') turnsOf(grip, hand.spread, THUMB_ROLL, grip.to);
  grip.takes = CLOSES;
  grip.eased = 0;
}
// Has an empty hand point (the first finger out, the rest a fist), or go back to lying open: over a moment.
function gripPoint(grip, points) {
  gripShape(grip, points ? 'point' : 'open');
}
// A frame of a hand's closing or opening: nothing, once it is there.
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
// Where the middle of what a hand holds is in the world: of radius r, in the hand whose bone is `wrist`.
function gripPlace(grip, wrist, r, out) {
  const at = gripMiddle(r, grip.girth, _middle);
  wrist.updateWorldMatrix(true, false);
  return out.set(-grip.s * at[0], at[1] - WRIST, at[2]).applyMatrix4(wrist.matrixWorld);
}

export { easeGrip, gripOn, gripPlace, gripPoint, gripShape, hangFingers, newGrip };
