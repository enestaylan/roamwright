/**
 * A person's figure read as the seventeen weights of motion/people/body-fall.js, and put back on its bones: which way each bone points
 * and about which line each elbow and knee bends. Cloth and hair stream after the body, by the air it falls through.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { JOINT } from './body-segments.js';
import { acrossOf, mirrorTurn } from '../bodies/body-side.js';
import { HEAD_JOINT, HIPS } from '../../geometry/bodies/figure-bones.js';
import { turnPalms } from './figure-crawl.js';

const HEAD_MIDDLE = 0.14, // figure units from the neck to the head's middle,
  PALM = 0.07, // from the wrist to the palm,
  BALL = 0.125, // and from the ankle's plumb line forward to the ball of the foot, and down to it
  ANKLE = 0.085,
  FOOT_AT_REST = Math.atan2(BALL, ANKLE),
  CLOTH_SPEED = 4.5, // metres a second at which the air carries a cloak's weight; at that it streams as much as it hangs (an estimate)
  CLOTH_RATE = 9, // a second, how quickly it follows
  FLUTTER = 21;
const _p = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _x = new THREE.Vector3(),
  _y = new THREE.Vector3(),
  _z = new THREE.Vector3(),
  _hips = new THREE.Quaternion(),
  _chest = new THREE.Quaternion(),
  _bone = new THREE.Quaternion(),
  _inverse = new THREE.Quaternion(),
  _chestInverse = new THREE.Quaternion(),
  _stream = new THREE.Vector3();

const ENDS = [
  ['waist', 'chest', 0, 0, 0],
  ['hipL', 'legL', 0, 0, 0],
  ['hipR', 'legR', 0, 0, 0],
  ['shoulderL', 'armL', 0, 0, 0],
  ['shoulderR', 'armR', 0, 0, 0],
  ['neck', 'head', 0, 0, -HEAD_JOINT[2]], // (a fall has the neck on the trunk's own line, before the joint the head turns on)
  ['head', 'head', 0, HEAD_MIDDLE, -HEAD_JOINT[2]],
  ['elbowL', 'foreL', 0, 0, 0],
  ['elbowR', 'foreR', 0, 0, 0],
  ['handL', 'handL', 0, -PALM, 0],
  ['handR', 'handR', 0, -PALM, 0],
  ['kneeL', 'shinL', 0, 0, 0],
  ['kneeR', 'shinR', 0, 0, 0],
  ['ankleL', 'footL', 0, 0, 0],
  ['ankleR', 'footR', 0, 0, 0],
  ['toeL', 'footL', 0, -ANKLE, BALL],
  ['toeR', 'footR', 0, -ANKLE, BALL],
];
/** The bones a fall turns, and what a blend out of one eases. */
export const FALLING_BONES = [
  'root', 'pelvis', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL',
  'footR', 'cloak', 'cloakLow', 'capeL', 'capeR', 'hairBone', 'worn',
]; // prettier-ignore

/** Whether a figure has the bones a fall needs: a person's. */
export const canFall = a => !!(a.chest && a.legL && a.shinL && a.footL && a.foreL && a.handL && a.head && a.root);

// The bones on the side of the body's left and right as its weights have them (body-segments.js): the rig's own names, or for a
// right-handed body, whose frame is mirrored (body-side.js), each the other's.
const NAMES = ENDS.map(([, name]) => name),
  OTHER_NAMES = NAMES.map(name => name.replace(/[LR]$/, side => (side === 'L' ? 'R' : 'L'))),
  WRITTEN = ['chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];

/**
 * Where the body's points are now, in the world, into `out` (three numbers each).
 *
 * @param {object} a The figure.
 * @returns {ArrayLike<number>} `out`.
 */
export function readPoints(a, out) {
  a.group.updateMatrixWorld(true);
  const bones = a.rightHanded ? OTHER_NAMES : NAMES;
  for (let i = 0; i < ENDS.length; i++) {
    const [name, , x, y, z] = ENDS[i];
    _p.set(x, y, z).applyMatrix4(a[bones[i]].matrixWorld);
    _p.toArray(out, 3 * JOINT[name]);
  }
  return out;
}

/**
 * The lines the figure's elbows and knees bend about now, in the world, into `out` (left arm, right arm, left leg, right leg).
 *
 * @param {object} a The figure.
 * @returns {ArrayLike<number>} `out`.
 */
export function readHinges(a, out) {
  const mirror = acrossOf(a),
    bones = mirror < 0 ? [a.armR, a.armL, a.legR, a.legL] : [a.armL, a.armR, a.legL, a.legR];
  for (let i = 0; i < 4; i++)
    _x.setFromMatrixColumn(bones[i].matrixWorld, 0)
      .normalize()
      .multiplyScalar(mirror)
      .toArray(out, 3 * i);
  return out;
}

// A turn from its y and the line it keeps as near to x as it can.
function turnOf(out, y, x) {
  _z.crossVectors(x, y);
  if (_z.lengthSq() < 1e-9) _z.set(0, 0, 1);
  _z.normalize();
  _x.crossVectors(y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, y, _z));
}
const along = (x, from, to, out) =>
  out.set(x[3 * to] - x[3 * from], x[3 * to + 1] - x[3 * from + 1], x[3 * to + 2] - x[3 * from + 2]).normalize();
const _across = new THREE.Vector3(),
  _upper = new THREE.Quaternion(),
  _hand = new THREE.Quaternion(),
  _flat = new THREE.Quaternion(),
  _angles = new THREE.Euler();
// A hand that lies `flat` (0 to 1) on the ground, its fingers toward the heading `fingers`; `fore` is its forearm's turn undone.
function lay(hand, fore, side, flat, fingers) {
  _hand.setFromEuler(_angles.set(0, fingers, 0));
  _flat.setFromEuler(_angles.set(-Math.PI / 2, (-side * Math.PI) / 2, 0));
  hand.quaternion.slerp(_hand.multiply(_flat).premultiply(fore), flat);
}

// One limb: its upper bone from the part that carries it, its lower one about its own line, and what hangs at its end.
function limb(body, side, joints, bones, carrier, left, flat = 0, fingers = 0) {
  const { x, hinge } = body;
  _across.fromArray(hinge, 3 * side);
  turnOf(_bone, along(x, joints[1], joints[0], _y), _across);
  _upper.copy(_bone);
  bones[0].quaternion.copy(carrier).multiply(_bone);
  turnOf(_bone, along(x, joints[2], joints[1], _y), _across);
  bones[1].quaternion.copy(_upper.invert()).multiply(_bone);
  if (side < 2) {
    bones[2].rotation.set(-0.12, 0, left ? 0.08 : -0.08);
    if (flat > 0) lay(bones[2], _bone.invert(), left ? -1 : 1, flat, fingers);
  } else {
    along(x, joints[2], joints[3], _p).applyQuaternion(_bone.invert());
    bones[2].rotation.set(clamp(FOOT_AT_REST - Math.atan2(_p.z, -_p.y), -0.5, 0.9), 0, 0);
  }
}

/**
 * Puts a figure's bones and its whole body where the weights are.
 * @param {object} a - The actor.
 * @param {import('./person-fall.js').PersonFall} fall - Or whatever else has a `body` with its points and hinges and the axes of its
 *   `hips` and `chest`; and, for hands on the ground, `palms`, how flat each lies, and `fingers`, the heading each points to.
 * @param {{hips: number, waist: number, shoulders: number}} built - Heights in the figure's own units.
 */
export function writeBones(a, fall, built) {
  const { body, hips, chest, palms, fingers } = fall,
    { x } = body,
    size = a.group.scale.y;
  body.axesOf(hips, chest);
  _hips.setFromRotationMatrix(_m.makeBasis(_x.fromArray(hips, 0), _y.fromArray(hips, 3), _z.fromArray(hips, 6)));
  _chest.setFromRotationMatrix(_m.makeBasis(_x.fromArray(chest, 0), _y.fromArray(chest, 3), _z.fromArray(chest, 6)));
  const leftHip = 3 * JOINT.hipL,
    r = 3 * JOINT.hipR;
  a.group.quaternion.copy(_hips);
  a.group.position.set((x[leftHip] + x[r]) / 2, (x[leftHip + 1] + x[r + 1]) / 2, (x[leftHip + 2] + x[r + 2]) / 2);
  a.group.position.addScaledVector(_y.fromArray(hips, 3), -built.hips * size);
  a.root.position.set(0, 0, 0);
  a.root.rotation.set(0, 0, 0);
  a.pelvis?.rotation.set(0, 0, 0);
  a.legL.position.set(-a.lx, built.hips, 0);
  a.legR.position.set(a.lx, built.hips, 0);
  a.chest.position.set(0, built.waist, 0);
  a.armL.position.y = a.armR.position.y = built.shoulders;
  _inverse.copy(_hips).invert();
  _chestInverse.copy(_chest).invert();
  a.chest.quaternion.copy(_inverse).multiply(_chest);
  turnOf(_bone, along(x, JOINT.neck, JOINT.head, _y), _across.fromArray(chest, 0));
  a.head.quaternion.copy(_chestInverse).multiply(_bone);
  const joint = JOINT,
    armL = [a.armL, a.foreL, a.handL],
    armR = [a.armR, a.foreR, a.handR],
    legL = [a.legL, a.shinL, a.footL],
    legR = [a.legR, a.shinR, a.footR],
    turned = a.rightHanded;
  limb(body, 0, [joint.shoulderL, joint.elbowL, joint.handL], turned ? armR : armL, _chestInverse, true, palms?.[0], fingers?.[0]);
  limb(body, 1, [joint.shoulderR, joint.elbowR, joint.handR], turned ? armL : armR, _chestInverse, false, palms?.[1], fingers?.[1]);
  limb(body, 2, [joint.hipL, joint.kneeL, joint.ankleL, joint.toeL], turned ? legR : legL, _inverse, true);
  limb(body, 3, [joint.hipR, joint.kneeR, joint.ankleR, joint.toeR], turned ? legL : legR, _inverse, false);
  if (turned) for (const name of WRITTEN) mirrorTurn(a[name].quaternion);
  if (palms && (palms[0] > 0 || palms[1] > 0)) turnPalms(a); // the forearm takes most of a hand's turn about it
}

// From the place of a figure turned by `turn` to that of its hips (`way` 1), or back (-1), in place.
const hipsAt = (place, a, turn, way) => place.add(_y.set(0, way * HIPS * a.group.scale.y, 0).applyQuaternion(turn));
const _turn = new THREE.Quaternion();
const OF_ROOT = new Set(['pelvis', 'chest', 'legL', 'legR']);

/** A figure's bones as they were at one moment, for a blend out of them. */
export class KeptPose {
  constructor() {
    this.k = 0;
    this.whole = true;
    this.turns = [];
    this.names = [];
    this.group = new THREE.Quaternion();
    this.at = new THREE.Vector3(); // the hips' place where it is whole, or else the figure's
    this.bent = new THREE.Quaternion(); // what undoes the turn the trunk was laid down by within the figure
  }
  /**
   * Keeps the figure's bones as they stand now; {@link KeptPose.blend} then goes on from there.
   *
   * @param {object} a The figure.
   * @param {string[]} [bones] Which bones: those a fall turns, by default.
   * @param {boolean} [whole] Whether the figure's own place and turn are kept with them.
   */
  keep(a, bones = FALLING_BONES, whole = true) {
    this.k = 0;
    this.whole = whole;
    this.names = bones.filter(name => a[name]);
    for (let i = 0; i < this.names.length; i++) (this.turns[i] ??= new THREE.Quaternion()).copy(a[this.names[i]].quaternion);
    if (!whole || !a.root) {
      this.group.copy(a.group.quaternion);
      this.at.copy(a.group.position);
      return;
    }
    // A crawl moves the root within the figure and lays the trunk down over it; the bones a fall writes stand straight up in a
    // figure that is itself moved and laid down. So the same picture is kept as they would have it.
    // (the root's place and turn are those of the frame the bones are posed in, which a right-handed body has mirrored)
    const across = acrossOf(a),
      outside = turn => (across < 0 ? mirrorTurn(turn) : turn);
    this.group.copy(a.group.quaternion).multiply(outside(_turn.copy(a.root.quaternion)));
    this.at.copy(a.root.position).multiply(a.group.scale);
    this.at.x *= across;
    hipsAt(this.at.applyQuaternion(a.group.quaternion).add(a.group.position), a, this.group, 1);
    _p.copy(a.chest.position).y -= HIPS;
    this.bent.setFromUnitVectors(_y.set(0, 1, 0), _p.normalize());
    this.group.multiply(outside(_turn.copy(this.bent)));
    this.bent.invert();
    for (let i = 0; i < this.names.length; i++) {
      if (this.names[i] === 'root') this.turns[i].identity();
      else if (OF_ROOT.has(this.names[i])) this.turns[i].premultiply(this.bent);
    }
  }
  /**
   * Takes the kept pose along: the pose of someone who runs or rides goes on at their pace while the bones leave it.
   *
   * @param {ArrayLike<number>} speed Metres a second: x, y, z.
   * @param {number} dt Seconds.
   */
  carry(speed, dt) {
    this.at.x += speed[0] * dt;
    this.at.y += speed[1] * dt;
    this.at.z += speed[2] * dt;
  }
  /**
   * Shows the bones `k` of the way (0 to 1, growing from call to call) from as they were to where they now are. Each goes on from
   * where it was last shown, so a bone whose goal turns past the far side of it does not whip round.
   */
  blend(a, k) {
    if (k >= 1) return;
    const step = (k - this.k) / (1 - this.k);
    this.k = k;
    for (let i = 0; i < this.names.length; i++) {
      const bone = a[this.names[i]];
      bone.quaternion.copy(this.turns[i].slerp(bone.quaternion, step));
    }
    if (!this.whole) return;
    // it turns about the hips, which go straight from the one place to the other
    if (a.root) hipsAt(a.group.position, a, a.group.quaternion, 1);
    a.group.position.copy(this.at.lerp(a.group.position, step));
    a.group.quaternion.copy(this.group.slerp(a.group.quaternion, step));
    if (a.root) hipsAt(a.group.position, a, a.group.quaternion, -1);
  }
}

const SUDDEN = [0.25, 15]; // radians a limb turns in one frame at the least to be somewhere else at once, and a second in a long one
const LIMBS = WRITTEN.filter(name => name !== 'chest' && name !== 'head');

/**
 * The limbs as a figure was last seen. The pose somebody is to fall in can put an arm elsewhere in the very frame the fall begins (a
 * guard dropped by one who is shot): the body falls out of what was seen, and its weight lowers the arm.
 */
export class SeenLimbs {
  constructor() {
    this.turns = LIMBS.map(() => new THREE.Quaternion());
  }
  /** Keeps the limbs of a figure as they stand now. */
  keep(a) {
    LIMBS.forEach((name, i) => this.turns[i].copy(a[name].quaternion));
  }
  /**
   * Puts back the limbs that a frame of `dt` seconds has set somewhere else at once.
   * @param {object} a The figure, just posed.
   * @param {number} dt Seconds.
   */
  putBack(a, dt) {
    const most = Math.max(SUDDEN[0], SUDDEN[1] * dt);
    LIMBS.forEach((name, i) => {
      if (this.turns[i].angleTo(a[name].quaternion) > most) a[name].quaternion.copy(this.turns[i]);
    });
  }
}

// What hangs on a body: its bone, the axis it swings about, and how the stream of the air moves it there (none: only its pose does).
const HANGS = [
  ['cloak', 'x', stream => stream.back],
  ['cloak', 'z', stream => stream.side],
  ['cloakLow', 'x', stream => stream.low],
  ['capeL', 'x', stream => stream.back * 0.8],
  ['capeR', 'x', stream => stream.back * 0.8],
  ['hairBone', 'x', stream => clamp(stream.back, 0, 1.9)],
  ['worn', 'x', null],
];
const _air = { back: 0, side: 0, low: 0 };

/**
 * How a body's cloth hangs or streams, kept from frame to frame.
 *
 * @returns {object} A new record, which takes the cloth as it first finds it.
 */
export const newCloth = () => ({ hangs: new Float64Array(HANGS.length), t: 0, fresh: true });

/**
 * Cloak, capes, hair and what is at the belt go where the air and their own weight take them: down when the body is slow, away
 * behind its way as it gathers speed, and back to how they lie once it is down. They follow, and are never somewhere else at once:
 * neither as the fall begins, nor as the body strikes or turns onto its face.
 * @param {object} a
 * @param {object} cloth - `newCloth()`.
 * @param {ArrayLike<number>} v - The body's speeds (BodyFall `v`).
 * @param {number} loose - 1 while it falls, going to 0 as it lies.
 * @param {number} dt
 */
export function streamCloth(a, cloth, v, loose, dt) {
  if (!cloth.fresh) {
    const at = 3 * JOINT.neck,
      speed = Math.hypot(v[at], v[at + 1], v[at + 2]),
      share = (speed * speed) / (speed * speed + CLOTH_SPEED * CLOTH_SPEED);
    _stream.set(-v[at], -v[at + 1], -v[at + 2]).multiplyScalar(speed > 0.01 ? share / speed : 0);
    _stream.y -= 1 - share;
    _stream.applyQuaternion(a.chest.getWorldQuaternion(_chestInverse).invert());
    _stream.x *= acrossOf(a);
    cloth.t += dt;
    const beat = share * Math.sin(cloth.t * FLUTTER + a.seed * 9),
      // blown against the back it lies along it; straight over the head it goes no further than the neck lets it
      over = clamp(Math.atan2(-_stream.z, -_stream.y), -1.6, 3.1);
    _air.back = (over < 0 ? 0.04 : Math.min(over, 2.3)) + 0.1 * beat;
    _air.side = clamp(_stream.x * 0.7, -0.5, 0.5) + 0.05 * beat;
    _air.low = 0.25 * _air.back + 0.22 * share * Math.sin(cloth.t * FLUTTER - 1.3 + a.seed * 9);
  }
  const weight = sstep(0, 1, loose),
    k = 1 - Math.exp(-CLOTH_RATE * dt);
  for (let i = 0; i < HANGS.length; i++) {
    const [name, axis, blown] = HANGS[i],
      turn = a[name]?.rotation;
    if (!turn) continue;
    if (!cloth.fresh) cloth.hangs[i] += ((blown ? lerp(turn[axis], blown(_air), weight) : turn[axis]) - cloth.hangs[i]) * k;
    else cloth.hangs[i] = turn[axis];
    turn[axis] = cloth.hangs[i];
  }
  cloth.fresh = false;
}
