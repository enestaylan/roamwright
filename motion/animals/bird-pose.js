/**
 * A bird's bones from a pose. A pose is one short row of numbers (`POSE`), so that two of them mix by mixing their numbers: where the trunk is and
 * how it leans, where the head is held, how the tail is spread, how each wing is opened, turned and bent, and where each foot stands. The neck
 * runs from the shoulders to wherever the head is, and each leg from its hip to wherever its foot is, so that a head can be held still in the air, and a foot on
 * the ground, while the trunk moves. Arithmetic only, with nothing allocated in a frame.
 *
 * ```js
 * const frame = birdFrame(birdKind('raven')),
 *   pose = standPose(frame, new Float32Array(POSE.count));
 * poseBird(frame, pose, new Float32Array(BIRD_BONES * 16)); // a matrix to each bone
 * ```
 *
 * @level part
 * @need to set the wings, neck and legs of a bird myself
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { BIRD_BONE, PRIMARIES, TAIL_FEATHERS, sideBone } from '../../geometry/animals/bird-frame.js';

/** The numbers of a pose. Metres and radians; +x is the first side. */
export const POSE = Object.freeze({
  y: 0, // the middle of the shoulders
  z: 1,
  lean: 2, // nose up
  roll: 3, // the side +x up
  yaw: 4, // the nose towards +x
  headX: 5,
  headY: 6, // the nape, where the skull meets the neck
  headZ: 7,
  headPitch: 8, // the bill up
  headYaw: 9,
  headRoll: 10,
  arrive: 11, // how far the neck comes to the head from below, not from behind it; under 0 from above it
  jaw: 12,
  tailPitch: 13, // up
  tailFan: 14, // 0 shut to 1 spread
  tailRoll: 15,
  wing: 16, // the first side's, then the other's
  leg: 32,
  count: 44,
});
/** The numbers of a wing, from `POSE.wing + side * WING.count`. */
export const WING = Object.freeze({
  shut: 0, // over a half: it lies folded on the flank, and the rest but `lift` tell nothing
  flap: 1, // up
  twist: 2, // its leading edge down
  flex: 3, // 0 held out to 1 folded at elbow and wrist
  hand: 4, // the hand up against the arm
  load: 5, // how far the air bends the outer feathers up
  sweep: 6, // forward
  lift: 7, // how far a folded one stands off the flank
  count: 8,
});
/** The numbers of a leg, from `POSE.leg + side * LEG.count`: the foot's place, its toes. */
export const LEG = Object.freeze({ x: 0, y: 1, z: 2, pitch: 3, yaw: 4, curl: 5, count: 6 });

const SHUT_TURN = [1.36, -1.3, 1.62], // which way the wing's three bones point when it is folded, radians back from straight out
  SHUT_FEATHER = 1.6, // and its feathers
  FAN = 0.72, // radians from the middle of the spread tail to its outer feather
  SPLAY = 0.05, // and of the shut one
  STRETCH = [0.45, 1.7], // the least and the most a piece of the neck is drawn along
  NECK_PIECES = 3;

// Turnings and frames as nine numbers, columns first: the images of x, y and z.
const A = () => new Float64Array(9),
  _trunk = A(),
  _head = A(),
  _plane = A(),
  _hand = A(),
  _own = A(),
  _t = A(),
  _u = A();

function euler(out, yaw, pitch, roll) {
  // roll about z, then the nose up about x, then yaw about y
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cosPitch = Math.cos(pitch),
    sinPitch = Math.sin(pitch),
    cosRoll = Math.cos(roll),
    sinRoll = Math.sin(roll);
  out[0] = cy * cosRoll - sy * sinPitch * sinRoll;
  out[1] = cosPitch * sinRoll;
  out[2] = -sy * cosRoll - cy * sinPitch * sinRoll;
  out[3] = -cy * sinRoll - sy * sinPitch * cosRoll;
  out[4] = cosPitch * cosRoll;
  out[5] = sy * sinRoll - cy * sinPitch * cosRoll;
  out[6] = sy * cosPitch;
  out[7] = sinPitch;
  out[8] = cy * cosPitch;
  return out;
}
function times(out, a, b) {
  for (let c = 0; c < 9; c += 3) {
    const x = b[c],
      y = b[c + 1],
      z = b[c + 2];
    _u[c] = a[0] * x + a[3] * y + a[6] * z;
    _u[c + 1] = a[1] * x + a[4] * y + a[7] * z;
    _u[c + 2] = a[2] * x + a[5] * y + a[8] * z;
  }
  out.set(_u);
  return out;
}
// about x, y or z by an angle
function about(out, axis, angle) {
  const cosAngle = Math.cos(angle),
    sinAngle = Math.sin(angle);
  out.fill(0);
  out[axis * 4] = 1;
  const i = (axis + 1) % 3,
    j = (axis + 2) % 3;
  out[i * 3 + i] = out[j * 3 + j] = cosAngle;
  out[i * 3 + j] = sinAngle;
  out[j * 3 + i] = -sinAngle;
  return out;
}
const _p = new Float64Array(3);
function turned(matrix, x, y, z) {
  _p[0] = matrix[0] * x + matrix[3] * y + matrix[6] * z;
  _p[1] = matrix[1] * x + matrix[4] * y + matrix[7] * z;
  _p[2] = matrix[2] * x + matrix[5] * y + matrix[8] * z;
  return _p;
}

// Writes a bone's matrix: the `turn`, and what stands at `from` as it is modelled brought to (x, y, z). `side` -1: all of it seen in a mirror.
function put(out, bone, turn, from, x, y, z, side = 1) {
  const offset = bone * 16;
  out[offset] = turn[0];
  out[offset + 1] = turn[1] * side;
  out[offset + 2] = turn[2] * side;
  out[offset + 3] = 0;
  out[offset + 4] = turn[3] * side;
  out[offset + 5] = turn[4];
  out[offset + 6] = turn[5];
  out[offset + 7] = 0;
  out[offset + 8] = turn[6] * side;
  out[offset + 9] = turn[7];
  out[offset + 10] = turn[8];
  out[offset + 11] = 0;
  out[offset + 12] = side * (x - turn[0] * from[0] - turn[3] * from[1] - turn[6] * from[2]);
  out[offset + 13] = y - turn[1] * from[0] - turn[4] * from[1] - turn[7] * from[2];
  out[offset + 14] = z - turn[2] * from[0] - turn[5] * from[1] - turn[8] * from[2];
  out[offset + 15] = 1;
}
// A bone that shows nothing: all that follows it is drawn together at one place.
function vanish(out, bone, x, y, z, side) {
  const offset = bone * 16;
  out.fill(0, offset, offset + 16);
  out[offset + 12] = x * side;
  out[offset + 13] = y;
  out[offset + 14] = z;
  out[offset + 15] = 1;
}

// The same turning seen from the other side of the middle plane.
function mirrored(out, matrix) {
  for (let i = 0; i < 9; i++) out[i] = matrix[i];
  out[1] = -matrix[1];
  out[2] = -matrix[2];
  out[3] = -matrix[3];
  out[6] = -matrix[6];
  return out;
}

/**
 * Writes the matrix of every bone, sixteen numbers to a bone as the graphics card takes them: what each moves, from where it is
 * modelled to where the pose has it.
 *
 * @param {object} frame `birdFrame(kind)`.
 * @param {Float32Array | Float64Array} pose `POSE.count` numbers.
 * @param {Float32Array} out `BIRD_BONES * 16` numbers.
 * @returns {Float32Array} `out`.
 */
export function poseBird(frame, pose, out) {
  euler(_trunk, pose[POSE.yaw], pose[POSE.lean], pose[POSE.roll]);
  const y = pose[POSE.y],
    z = pose[POSE.z];
  put(out, BIRD_BONE.trunk, _trunk, NONE, 0, y, z);
  poseNeck(frame, pose, out, y, z);
  poseTail(frame, pose, out, y, z);
  for (let side = 0; side < 2; side++) {
    const sign = side ? -1 : 1;
    if (side) mirrored(_trunk, _trunk);
    poseLeg(frame, pose, out, side, sign, y, z);
    poseWing(frame, pose, out, side, sign, y, z);
  }
  return out;
}
const NONE = [0, 0, 0],
  _a = new Float64Array(3),
  _b = new Float64Array(3),
  _ta = new Float64Array(3),
  _tb = new Float64Array(3),
  _dir = new Float64Array(3);

function poseNeck(frame, pose, out, y, z) {
  const head = euler(_head, pose[POSE.headYaw], pose[POSE.headPitch], pose[POSE.headRoll]),
    hx = pose[POSE.headX],
    hy = pose[POSE.headY],
    hz = pose[POSE.headZ];
  put(out, BIRD_BONE.head, head, frame.nape, hx, hy, hz);
  about(_t, 0, pose[POSE.jaw]);
  times(_own, head, _t);
  const joint = frame.jaw ?? frame.nape,
    j = turned(head, joint[0] - frame.nape[0], joint[1] - frame.nape[1], joint[2] - frame.nape[2]);
  put(out, BIRD_BONE.jaw, _own, joint, hx + j[0], hy + j[1], hz + j[2]);
  // the neck: a curve that leaves the shoulders the way the trunk points and comes to the head from behind it or from under it
  const root = turned(_trunk, frame.neckRoot[0], frame.neckRoot[1], frame.neckRoot[2]);
  _a[0] = root[0];
  _a[1] = root[1] + y;
  _a[2] = root[2] + z;
  _b[0] = hx;
  _b[1] = hy;
  _b[2] = hz;
  const reach = Math.max(frame.neck * 0.7, Math.hypot(_b[0] - _a[0], _b[1] - _a[1], _b[2] - _a[2])),
    arrive = pose[POSE.arrive];
  // a head brought down to the ground from above draws the neck's root down with it
  const leave = arrive * (arrive < 0 ? 3.5 : 0.45);
  let d = turned(_trunk, 0, Math.sin(leave), Math.cos(leave));
  for (let i = 0; i < 3; i++) _ta[i] = d[i] * reach * 1.05;
  d = turned(head, 0, Math.sin(arrive), Math.cos(arrive));
  for (let i = 0; i < 3; i++) _tb[i] = d[i] * reach * 1.05;
  const piece = frame.neck / NECK_PIECES;
  let px = _a[0],
    py = _a[1],
    pz = _a[2];
  for (let k = 0; k < NECK_PIECES; k++) {
    const t = (k + 1) / NECK_PIECES,
      t2 = t * t,
      t3 = t2 * t,
      a = 2 * t3 - 3 * t2 + 1,
      b = t3 - 2 * t2 + t,
      c = 3 * t2 - 2 * t3,
      e = t3 - t2,
      qx = a * _a[0] + b * _ta[0] + c * _b[0] + e * _tb[0],
      qy = a * _a[1] + b * _ta[1] + c * _b[1] + e * _tb[1],
      qz = a * _a[2] + b * _ta[2] + c * _b[2] + e * _tb[2];
    let dx = qx - px,
      dy = qy - py,
      dz = qz - pz;
    const distance = Math.hypot(dx, dy, dz) || 1e-6,
      long = clamp(distance / piece, STRETCH[0], STRETCH[1]),
      share = (k + 0.5) / NECK_PIECES;
    dx /= distance;
    dy /= distance;
    dz /= distance;
    // its up between the trunk's and the head's, square to the way it runs
    let ux = lerp(_trunk[3], head[3], share),
      uy = lerp(_trunk[4], head[4], share),
      uz = lerp(_trunk[5], head[5], share);
    const feathered = ux * dx + uy * dy + uz * dz;
    ux -= dx * feathered;
    uy -= dy * feathered;
    uz -= dz * feathered;
    const upLength = Math.hypot(ux, uy, uz) || 1e-6;
    ux /= upLength;
    uy /= upLength;
    uz /= upLength;
    _own[0] = uy * dz - uz * dy;
    _own[1] = uz * dx - ux * dz;
    _own[2] = ux * dy - uy * dx;
    _own[3] = ux;
    _own[4] = uy;
    _own[5] = uz;
    _own[6] = dx * long;
    _own[7] = dy * long;
    _own[8] = dz * long;
    _dir[0] = 0;
    _dir[1] = lerp(frame.neckRoot[1], frame.nape[1], k / NECK_PIECES);
    _dir[2] = frame.front + piece * k;
    put(out, BIRD_BONE.neck + k, _own, _dir, px, py, pz);
    px = qx;
    py = qy;
    pz = qz;
  }
}

function poseTail(frame, pose, out, y, z) {
  const root = turned(_trunk, frame.tailRoot[0], frame.tailRoot[1], frame.tailRoot[2]),
    x0 = root[0],
    y0 = root[1] + y,
    z0 = root[2] + z,
    fan = pose[POSE.tailFan],
    roof = frame.kind.roof ?? 0;
  times(_own, _trunk, euler(_t, 0, -pose[POSE.tailPitch], pose[POSE.tailRoll]));
  put(out, BIRD_BONE.rump, _own, frame.tailRoot, x0, y0, z0);
  _head.set(_own);
  for (let i = 0; i < TAIL_FEATHERS; i++) {
    const tailFeather = frame.tailFeathers[i],
      at = turned(
        _head,
        tailFeather.root[0] - frame.tailRoot[0],
        tailFeather.root[1] - frame.tailRoot[1],
        tailFeather.root[2] - frame.tailRoot[2],
      ),
      ax = x0 + at[0],
      ay = y0 + at[1],
      az = z0 + at[2];
    // each lies a little lower than the next one in, and more so as the tail is spread
    times(
      _own,
      _head,
      euler(_t, -tailFeather.out * (SPLAY + FAN * fan), -roof * Math.abs(tailFeather.out), -tailFeather.out * (0.35 * fan + roof * 1.3)),
    );
    put(out, tailFeather.bone, _own, tailFeather.root, ax, ay, az);
  }
}

function poseLeg(frame, pose, out, side, sign, y, z) {
  const offset = POSE.leg + side * LEG.count,
    { knee, ankle, foot, shank } = frame,
    { tarsus } = frame.kind,
    k = turned(_trunk, knee[0], knee[1], knee[2]),
    kx = k[0],
    ky = k[1] + y,
    kz = k[2] + z,
    tx = pose[offset + LEG.x],
    ty = pose[offset + LEG.y],
    tz = pose[offset + LEG.z];
  // the heel bends back: a triangle of the two bones over the line from the knee to the foot
  let dx = tx - kx,
    dy = ty - ky,
    dz = tz - kz;
  const whole = Math.hypot(dx, dy, dz) || 1e-6,
    reach = clamp(whole, Math.abs(shank - tarsus) * 1.02 + 1e-5, (shank + tarsus) * 0.9995);
  dx /= whole;
  dy /= whole;
  dz /= whole;
  const a = (shank * shank - tarsus * tarsus + reach * reach) / (2 * reach),
    height = Math.sqrt(Math.max(0, shank * shank - a * a)),
    // square to that line in the plane of the trunk's back: which way the heel goes
    back = turned(_trunk, 0, 0.2, -1),
    feathered = back[0] * dx + back[1] * dy + back[2] * dz;
  let bx = back[0] - dx * feathered,
    by = back[1] - dy * feathered,
    bz = back[2] - dz * feathered;
  const backLength = Math.hypot(bx, by, bz) || 1e-6;
  bx /= backLength;
  by /= backLength;
  bz /= backLength;
  const hx = kx + dx * a + bx * height,
    hy = ky + dy * a + by * height,
    hz = kz + dz * a + bz * height,
    fx = kx + dx * reach,
    fy = ky + dy * reach,
    fz = kz + dz * reach;
  strut(_own, hx - kx, hy - ky, hz - kz, bx, by, bz);
  put(out, sideBone(side, BIRD_BONE.shank), _own, knee, kx, ky, kz, sign);
  strut(_own, fx - hx, fy - hy, fz - hz, bx, by, bz);
  put(out, sideBone(side, BIRD_BONE.tarsus), _own, ankle, hx, hy, hz, sign);
  euler(_own, pose[offset + LEG.yaw], pose[offset + LEG.pitch], 0);
  // drawn into a fist, the toes reach less far
  const fist = 1 - 0.55 * pose[offset + LEG.curl];
  for (let i = 0; i < 9; i++) _own[i] *= i > 5 ? fist : 0.5 + 0.5 * fist;
  put(out, sideBone(side, BIRD_BONE.toes), _own, foot, fx, fy, fz, sign);
}
// The turning that lays a bone modelled straight down along (x, y, z), its back towards (bx, by, bz).
function strut(out, x, y, z, bx, by, bz) {
  const length = Math.hypot(x, y, z) || 1e-6;
  x /= -length;
  y /= -length;
  z /= -length; // the image of +y
  const feathered = bx * x + by * y + bz * z;
  let cx = -(bx - x * feathered),
    cy = -(by - y * feathered),
    cz = -(bz - z * feathered); // the image of +z: forward
  const frontLength = Math.hypot(cx, cy, cz) || 1e-6;
  cx /= frontLength;
  cy /= frontLength;
  cz /= frontLength;
  out[0] = y * cz - z * cy;
  out[1] = z * cx - x * cz;
  out[2] = x * cy - y * cx;
  out[3] = x;
  out[4] = y;
  out[5] = z;
  out[6] = cx;
  out[7] = cy;
  out[8] = cz;
}

const _joint = new Float64Array(3);
function poseWing(frame, pose, out, side, sign, y, z) {
  const offset = POSE.wing + side * WING.count,
    { wing } = frame,
    shoulder = turned(_trunk, wing.shoulder[0], wing.shoulder[1], wing.shoulder[2]),
    sx = shoulder[0],
    sy = shoulder[1] + y,
    sz = shoulder[2] + z,
    shut = pose[offset + WING.shut] > 0.5;
  if (shut) {
    const lift = pose[offset + WING.lift];
    times(_own, _trunk, euler(_t, lift * 0.5, 0, lift));
    put(out, sideBone(side, BIRD_BONE.folded), _own, wing.shoulder, sx, sy, sz, sign);
    for (let b = BIRD_BONE.humerus; b < BIRD_BONE.primary + PRIMARIES; b++) vanish(out, sideBone(side, b), sx, sy, sz, sign);
    return;
  }
  vanish(out, sideBone(side, BIRD_BONE.folded), sx, sy, sz, sign);
  const flex = pose[offset + WING.flex],
    turn = i => lerp(wing.turns[i] - pose[offset + WING.sweep], SHUT_TURN[i], flex),
    feather = f => lerp(f.turn - pose[offset + WING.sweep], SHUT_FEATHER, flex);
  // the plane the arm lies in, and the hand's, raised against it
  times(_plane, _trunk, about(_t, 2, pose[offset + WING.flap]));
  times(_plane, _plane, about(_t, 0, pose[offset + WING.twist]));
  times(_hand, _plane, about(_t, 2, pose[offset + WING.hand]));
  _joint[0] = sx;
  _joint[1] = sy;
  _joint[2] = sz;
  const from = [wing.shoulder, wing.elbow, wing.wrist];
  for (let i = 0; i < 3; i++) {
    const plane = i === 2 ? _hand : _plane,
      a = turn(i),
      x = _joint[0],
      yy = _joint[1],
      zz = _joint[2];
    times(_own, plane, about(_t, 1, a - wing.turns[i]));
    put(out, sideBone(side, BIRD_BONE.humerus + i), _own, from[i], x, yy, zz, sign);
    // the feathers rooted along this bone
    for (let n = 0; n < wing.fans[i].length; n++) {
      const feathered = wing.fans[i][n],
        at = turned(plane, Math.cos(a) * feathered.reach, 0, -Math.sin(a) * feathered.reach);
      const ax = x + at[0],
        ay = yy + at[1],
        az = zz + at[2],
        angle = feather(feathered);
      about(_t, 1, angle - feathered.turn);
      times(_own, plane, _t);
      if (feathered.bend) {
        // bent up by the air: about a line square to the feather in the wing's plane
        about(_t, 1, feathered.turn);
        times(_own, _own, _t);
        times(_own, _own, about(_t, 2, pose[offset + WING.load] * feathered.bend));
        times(_own, _own, about(_t, 1, -feathered.turn));
      }
      put(out, sideBone(side, feathered.bone), _own, feathered.root, ax, ay, az, sign);
    }
    if (i < 2) {
      const along = turned(plane, Math.cos(a) * wing.lengths[i], 0, -Math.sin(a) * wing.lengths[i]);
      _joint[0] = x + along[0];
      _joint[1] = yy + along[1];
      _joint[2] = zz + along[2];
    }
  }
}

// Where the feet are held in flight, against the feathers under the root of the tail, clear of it as it works: under the back's line, of the body's half width; behind the knee, of the leg.
const TUCK = { under: 0.42, back: 0.7 };

/**
 * Sets a pose to flight held level: the wings out, the head before the shoulders, the legs drawn up beneath the tail.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @returns {Float32Array} The pose given.
 */
export function levelPose(frame, pose) {
  const { kind, r: radius, nape } = frame;
  pose.fill(0);
  pose[POSE.headY] = nape[1] + radius * 0.1;
  pose[POSE.headZ] = nape[2] - frame.neck * 0.3; // drawn in a little, as the neck is held in flight
  pose[POSE.arrive] = 0.25;
  for (let side = 0; side < 2; side++) {
    const legAt = POSE.leg + side * LEG.count;
    pose[legAt + LEG.x] = radius * 0.42;
    pose[legAt + LEG.y] = -radius * TUCK.under;
    pose[legAt + LEG.z] = frame.knee[2] - (frame.shank + kind.tarsus) * TUCK.back;
    pose[legAt + LEG.pitch] = -2.7;
    pose[legAt + LEG.curl] = 1;
  }
  return pose;
}

/**
 * Sets a pose to standing at ease, the feet on the ground at y = 0 and the wings shut.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @returns {Float32Array} The pose given.
 */
export function standPose(frame, pose) {
  const { stands, kind } = frame;
  pose.fill(0);
  pose[POSE.y] = stands.y;
  pose[POSE.lean] = stands.lean;
  pose[POSE.headY] = stands.head[1];
  pose[POSE.headZ] = stands.head[2];
  pose[POSE.arrive] = 0.45 + 0.5 * kind.carry;
  pose[POSE.tailPitch] = kind.cocked ?? stands.tail;
  for (let side = 0; side < 2; side++) {
    pose[POSE.wing + side * WING.count + WING.shut] = 1;
    const legAt = POSE.leg + side * LEG.count;
    pose[legAt + LEG.x] = stands.foot[0];
    pose[legAt + LEG.z] = stands.foot[2];
    pose[legAt + LEG.yaw] = 0.12;
  }
  return pose;
}
