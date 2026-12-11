/**
 * The joints of a hand whose fingers bend: four fingers of three bones each (or as many as its joints say) and a thumb of three, each a
 * chain from its knuckle. A pose says which way every bone runs: lying open, or wrapped round something of a given radius
 * that lies across the palm, the fingers under it and up its far side, the thumb over it and down onto the fingers. The body's
 * builder makes the fingers in the pose between the two (geometry/figure-hands.js), the skeleton hangs a bone at each joint
 * (rendering/figure-skeleton.js) and the grip turns them (figure-grip.js). Plain arithmetic, for the pool's workers and the page alike.
 *
 * Lengths are figure units (a figure of full size stands 1.8 m) in the arm's frame, which starts at the shoulder: u toward the
 * palm's side, v up the arm (the hand hangs at negative v), z across the palm from the little finger to the first. A hand's
 * own x is -u for the right hand and u for the left.
 * @module
 */
import { clamp, lerp, sstep, TAU } from '../math/scalar.js';
import { BONES, FOREARM, GRIP, UPPER_ARM } from './figure-bones.js';

const GRIP_U = 0.012, // the middle of what a hand holds lies this far to the palm's side of the knuckles,
  GRIP_V = -0.719, //    and this far down the arm
  GRIP_RISE = 0.95, //   and higher by this share of its radius, so that a thick thing still lies in the fingers' crook
  GRIP_Z = 0.004, //     and this far toward the first finger
  KNUCKLES = -0.722,
  ACROSS = [0.0305, 0.0105, -0.0095, -0.029], // where each finger stands across the palm, from the first to the little one
  LONG = [0.93, 1, 0.94, 0.76], // and how long it is beside the middle one
  JOINTS = [0.039, 0.025, 0.021], // the bones of a finger, from the knuckle out
  PAD = 0.0075, // from the middle of a finger's bone to what it presses on
  CURL = [0.14, 0.52, 0.95, 1.2], // how far round each bone of an open finger has curled toward the palm, radians from hanging straight,
  CURL_MORE = [0.05, 0.08, 0.1, 0.1], // and how much further each finger's has than the one before it
  FLAT_CURL = [0.03, 0.05, 0.07, 0.08], // flat open palm: fingers extended straight together in the palm's plane
  FLAT_MORE = [0.01, 0.01, 0.01, 0.01],
  SPREAD_CURL = [0.04, 0.16, 0.28, 0.36], // casting spread: fingers opened wide with light active tension at the tips
  SPREAD_MORE = [0.02, 0.03, 0.04, 0.04],
  SPREAD_SPLAY = new Float32Array([-0.24, -0.06, 0.1, 0.26]), // knuckle abduction angles (radians about local x) fanning fingers across the palm
  THUMB_AT = [0.003, -0.667, 0.036], // the thumb's root, on the ball of the thumb
  THUMB = [0.033, 0.028, 0.024], // its bones
  THUMB_OPEN = [
    [0.008, -0.035, 0.022], // the way each runs in an open hand: down beside the first finger, a little out from it
    [0.006, -0.03, 0.01],
    [0.006, -0.03, 0.003],
  ],
  THUMB_FLAT = [
    [0.002, -0.032, 0.02], // laid flat in the plane of the palm, alongside the first finger
    [0.001, -0.03, 0.01],
    [0.001, -0.028, 0.003],
  ],
  THUMB_SPREAD = [
    [0.008, -0.024, 0.03], // abducted wide from the palm for an open casting spread
    [0.006, -0.024, 0.024],
    [0.006, -0.024, 0.018],
  ],
  THUMB_POINT = [
    [0.01, -0.029, 0.008], // laid flatter against the palm and curled middle finger instead of arching out over a grip
    [0.012, -0.024, -0.008],
    [0.006, -0.014, -0.018],
  ],
  // a closed hand's thumb, bone by bone: how far its middle stands out from what is held (on it, then over the fingers' backs
  // where they reach round to it), and where the bone ends across the hand (beside the first finger, then down over it)
  THUMB_SHUT = [
    [0.0095, 0.046],
    [0.0095, 0.042],
    [0.024, 0.03],
  ],
  FINGERS_REACH = [0.016, 0.026], // radii between which the fingers stop reaching round to under the thumb, which then lies on the thing itself
  FINGERS = 4,
  BIND_GRIP = 0.014; // the radius of the grip a bending hand is built half closed on

// One bone after another, each turned so that it ends on a circle of radius R about (uc, vc) in the plane the fingers curl in;
// side: 1 round under it, as the fingers go, -1 over it, as the thumb does. Writes the bone's end over p.
function wrap(p, uc, vc, R, l, side) {
  const dx = uc - p[0],
    dy = vc - p[1],
    d = Math.hypot(dx, dy) || 1e-6,
    th = Math.atan2(dy, dx) - side * Math.acos(clamp((d * d + l * l - R * R) / (2 * d * l), -1, 1));
  p[0] += Math.cos(th) * l;
  p[1] += Math.sin(th) * l;
  return p;
}
// A hand's chains for a finger of `joints` bones: its bones in order (a finger's from the knuckle out, the first finger first,
// then the thumb's), their lengths and where each chain starts.
function chains(joints) {
  const each = joints.length,
    count = FINGERS * each + THUMB.length,
    length = [],
    root = [];
  for (let f = 0; f < FINGERS; f++) {
    root.push([0.003, KNUCKLES - Math.abs(f - 1.3) * 0.004, ACROSS[f]]);
    for (let i = 0; i < each; i++) length.push(joints[i] * LONG[f]);
  }
  root.push(THUMB_AT);
  length.push(...THUMB);
  return { each, count, length, root, thumb: FINGERS * each };
}
// A pose of a hand: `curl`, how far round each finger bone has turned toward the palm from hanging straight down (radians, not
// kept within a turn: a finger closed on a thin thing goes most of the way round it), and `way`, the way each bone runs
// (u, v, z, of length 1).
const newPose = hand => ({ curl: new Float32Array(hand.thumb), way: new Float32Array(hand.count * 3) });
function setWay(pose, k, u, v, z) {
  const n = Math.hypot(u, v, z);
  pose.way[k * 3] = u / n;
  pose.way[k * 3 + 1] = v / n;
  pose.way[k * 3 + 2] = z / n;
}
function setCurl(pose, k, curl) {
  pose.curl[k] = curl;
  setWay(pose, k, Math.sin(curl), -Math.cos(curl), 0);
}
// The open hand: the fingers a little curled, each more than the one before it, the thumb beside the first.
function openPose(hand, pose = newPose(hand)) {
  for (let f = 0; f < FINGERS; f++) for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, CURL[i] + f * CURL_MORE[i]);
  for (let i = 0; i < THUMB.length; i++) setWay(pose, hand.thumb + i, THUMB_OPEN[i][0], THUMB_OPEN[i][1], THUMB_OPEN[i][2]);
  return pose;
}
/**
 * A flat open palm: all four fingers extended straight together in the palm's plane, thumb laid flat beside the first finger.
 * @param {object} hand - Hand topology from `handOf`.
 * @param {object} [pose] - Optional destination pose record.
 * @returns {object} The populated hand pose.
 */
function flatPose(hand, pose = newPose(hand)) {
  for (let f = 0; f < FINGERS; f++) for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, FLAT_CURL[i] + f * FLAT_MORE[i]);
  for (let i = 0; i < THUMB.length; i++) setWay(pose, hand.thumb + i, THUMB_FLAT[i][0], THUMB_FLAT[i][1], THUMB_FLAT[i][2]);
  return pose;
}
/**
 * An open spread hand for casting: fingers opened wide and fanned apart across the palm (`splay`), with the thumb abducted.
 * @param {object} hand - Hand topology from `handOf`.
 * @param {object} [pose] - Optional destination pose record.
 * @returns {object} The populated hand pose with `splay` knuckle abduction angles (radians).
 */
function spreadPose(hand, pose = newPose(hand)) {
  for (let f = 0; f < FINGERS; f++)
    for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, SPREAD_CURL[i] + f * SPREAD_MORE[i]);
  for (let i = 0; i < THUMB.length; i++) setWay(pose, hand.thumb + i, THUMB_SPREAD[i][0], THUMB_SPREAD[i][1], THUMB_SPREAD[i][2]);
  pose.splay = SPREAD_SPLAY;
  return pose;
}
// Where the middle of something of radius r lies in a hand `girth` times a man's (the hand's bone is scaled, what it holds is
// not: figure-skeleton.js), in the arm's frame at the hand's own scale: [u, v, z]. A thing on the bone of what a hand holds
// (figure-gear.js) lies there.
const HELD_AT = -(UPPER_ARM + FOREARM + GRIP), // the bone of what a hand holds, down the arm
  _p = [0, 0];
function gripMiddle(r, girth, out) {
  out[0] = (GRIP_U + r) / girth;
  out[1] = HELD_AT + (GRIP_V - HELD_AT + GRIP_RISE * r) / girth;
  out[2] = GRIP_Z / girth;
  return out;
}
const _middle = [0, 0, 0];
// The hand closed round something of radius r (figure units, as the thing is built) for a hand `girth` times a man's, into `pose`.
function shutPose(hand, r, girth, pose) {
  const middle = gripMiddle(r, girth, _middle),
    uc = middle[0],
    vc = middle[1],
    R = r / girth;
  for (let f = 0; f < FINGERS; f++) {
    _p[0] = hand.root[f][0];
    _p[1] = hand.root[f][1];
    let before = -Math.PI / 2;
    for (let i = 0; i < hand.each; i++) {
      const k = f * hand.each + i,
        u = _p[0],
        v = _p[1];
      wrap(_p, uc, vc, R + PAD, hand.length[k], 1);
      let curl = Math.atan2(_p[0] - u, v - _p[1]);
      while (curl < before - Math.PI) curl += TAU; // each bone goes on round from the one before it
      setCurl(pose, k, (before = curl));
    }
  }
  _p[0] = THUMB_AT[0];
  _p[1] = THUMB_AT[1];
  const onFingers = sstep(FINGERS_REACH[1], FINGERS_REACH[0], r);
  let z = THUMB_AT[2];
  for (let i = 0; i < THUMB.length; i++) {
    const [out, across] = THUMB_SHUT[i],
      u = _p[0],
      v = _p[1],
      dz = across - z;
    wrap(_p, uc, vc, R + lerp(THUMB_SHUT[0][0], out, onFingers), Math.sqrt(THUMB[i] * THUMB[i] - dz * dz), -1);
    setWay(pose, hand.thumb + i, _p[0] - u, _p[1] - v, dz);
    z = across;
  }
  return pose;
}
// The pose a bending hand is built and bound in: halfway between open and closed on a grip of middling size, so that neither
// end of its reach folds the skin at a joint far from how it was made.
function bindPose(hand) {
  const open = openPose(hand),
    shut = shutPose(hand, BIND_GRIP, 1, newPose(hand)),
    pose = newPose(hand);
  for (let k = 0; k < hand.thumb; k++) setCurl(pose, k, (open.curl[k] + shut.curl[k]) / 2);
  for (let k = hand.thumb * 3; k < hand.count * 3; k += 3)
    setWay(pose, k / 3, open.way[k] + shut.way[k], open.way[k + 1] + shut.way[k + 1], open.way[k + 2] + shut.way[k + 2]);
  return pose;
}
// The hand that points: middle, ring and little fingers curled as a fist, first finger out along the hand, and thumb laid flat against the side of the curled middle finger.
const POINT_FIST = 0.011, // the other fingers close as if on something this thick (figure units),
  POINT_BEND = 0.06; //     and each bone of the first finger turns this much on from the one before it (radians)
function pointPose(hand, girth, pose) {
  shutPose(hand, POINT_FIST, girth, pose);
  for (let i = 0; i < hand.each; i++) setCurl(pose, i, POINT_BEND * (i + 1));
  for (let i = 0; i < THUMB.length; i++) setWay(pose, hand.thumb + i, THUMB_POINT[i][0], THUMB_POINT[i][1], THUMB_POINT[i][2]);
  return pose;
}
const HANDS = new Map();
/**
 * The hand whose fingers have bones of these lengths, made once for each list: its chains, the pose it is bound in, its open,
 * flat and spread poses, and a scratch pose to work a closed or pointing one out in (`shutPose`/`pointPose`).
 * @param {number[]} [joints=HAND_JOINTS] - The lengths of a finger's bones from the knuckle out (figure units), as many as it
 *   has; each finger is these times its own length beside the middle one.
 * @returns {object} The hand: `each` bones a finger, `count` bones in all, `length`, `root`, `thumb`, `bind`, `open`, `flat`, `spread`, `shut`.
 */
function handOf(joints = JOINTS) {
  let hand = HANDS.get(joints);
  if (!hand) {
    hand = chains(joints);
    hand.bind = bindPose(hand);
    hand.open = openPose(hand);
    hand.flat = flatPose(hand);
    hand.spread = spreadPose(hand);
    hand.shut = newPose(hand);
    HANDS.set(joints, hand);
  }
  return hand;
}
// The joints of chain c (0 to 3 the fingers, 4 the thumb) of a hand in its bind pose, from its root out to its tip: [u, v, z] each.
function jointsOf(hand, c) {
  const first = c < FINGERS ? c * hand.each : hand.thumb,
    bones = c < FINGERS ? hand.each : THUMB.length,
    at = [...hand.root[c]],
    joints = [[...at]];
  for (let i = first; i < first + bones; i++) {
    for (let x = 0; x < 3; x++) at[x] += hand.bind.way[i * 3 + x] * hand.length[i];
    joints.push([...at]);
  }
  return joints;
}
// Which of a figure's hands have fingers that bend, and the number of the first bone of each (its bones follow the body's own,
// a hand's in the order of its chains); -1 for a hand that has none. `L`: the look; `hold`: how what it carries is held (a
// row of figure-gear.js's holds), if anything; `joints`: its fingers' bones (handOf). A look says so itself (`grip`: one who
// holds something by a grip, or is handed something): the right hand then bends, which may be handed a thing, and the left
// where it holds a thing itself.
const NO_HANDS = { right: -1, left: -1, bones: BONES };
function bendingHands(L, hold, joints) {
  if (!L.grip || L.handless) return NO_HANDS;
  const count = handOf(joints).count,
    left = L.leftGrip || (!!hold && !!hold.r && !!(hold.both || hold.left || (hold.supportGrip && !L.horse && !L.onearm)));
  return { right: BONES, left: left ? BONES + count : -1, bones: BONES + count * (left ? 2 : 1) };
}

export {
  JOINTS as HAND_JOINTS,
  FINGERS,
  GRIP_RISE,
  GRIP_U,
  GRIP_V,
  PAD,
  bendingHands,
  flatPose,
  gripMiddle,
  handOf,
  jointsOf,
  pointPose,
  shutPose,
  spreadPose,
  wrap,
};
