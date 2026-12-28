/**
 * An arm brought to a place with its elbow kept over a height: what a forearm laid on a table asks, or a hand put out over its
 * edge. The shoulder stays in the body; places are metres in the world, and the bones may hang in a mirrored body (body-side.js).
 *
 * @level part
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';

const STRAIGHT = 0.998, // the share of an arm's length it is stretched to at the most
  _way = new Vector3(),
  _middle = new Vector3(),
  _bend = new Vector3(),
  _high = new Vector3(),
  _across = new Vector3(),
  _x = new Vector3(),
  _y = new Vector3(),
  _z = new Vector3(),
  _fore = new Vector3(),
  _turn = new Quaternion(),
  _basis = new Matrix4(),
  _into = new Matrix4();

const DOWN = new Vector3(0, -1, 0), // the way a bone of an arm goes from its joint
  _swing = new Quaternion(),
  GIVES = [0.2, 0.8]; // the sine of an elbow's bend up to which it may give to any side, and from which on it is a hinge
const FINGERS = 0.15; // figure units from the wrist to the ends of slack fingers

/**
 * The places of an arm's joints, to be filled by readArm.
 * @returns {{ shoulder: Vector3, elbow: Vector3, wrist: Vector3, tips: Vector3, outward: Vector3, upper: number, lower: number }}
 *   `tips` are the ends of slack fingers, `outward` the way from the body out to the arm; `upper` and `lower` how long its bones are.
 */
export const newArmPlaces = () => ({
  shoulder: new Vector3(),
  elbow: new Vector3(),
  wrist: new Vector3(),
  tips: new Vector3(),
  outward: new Vector3(),
  upper: 0,
  lower: 0,
});

/**
 * Where the ends of a hand's slack fingers are.
 * @param {import('three').Object3D} hand
 * @param {Vector3} out Filled.
 * @returns {Vector3} `out`.
 */
export function readTips(hand, out) {
  hand.updateWorldMatrix(true, false);
  return out.set(0, -FINGERS, 0).applyMatrix4(hand.matrixWorld);
}

/**
 * Reads where an arm is.
 * @param {object} places Filled (newArmPlaces).
 * @param {import('three').Object3D} arm The upper arm.
 * @param {import('three').Object3D} fore
 * @param {import('three').Object3D} hand
 * @param {number} size The figure's scale.
 */
export function readArm(places, arm, fore, hand, size) {
  places.upper = -fore.position.y * size;
  places.lower = -hand.position.y * size;
  readTips(hand, places.tips);
  places.outward.setFromMatrixColumn(arm.parent.matrixWorld, 0).multiplyScalar(Math.sign(arm.position.x));
  places.shoulder.setFromMatrixPosition(arm.matrixWorld);
  places.elbow.setFromMatrixPosition(fore.matrixWorld);
  places.wrist.setFromMatrixPosition(hand.matrixWorld);
}

/**
 * Where an elbow goes.
 * @param {object} arm
 * @param {Vector3} arm.shoulder
 * @param {Vector3} arm.wrist Brought within the arm's reach.
 * @param {number} arm.upper From the shoulder to the elbow.
 * @param {number} arm.lower From the elbow to the wrist.
 * @param {Vector3} arm.outward The way from the body out to this arm: an elbow that must rise goes round on that side.
 * @param {Vector3} near The elbow goes as near this as it can,
 * @param {number} least but no lower than this height.
 * @param {Vector3} elbow Filled.
 * @returns {number} How far it still is under that height, 0 where it is not.
 */
export function placeElbow({ shoulder, wrist, upper, lower, outward }, near, least, elbow) {
  _way.subVectors(wrist, shoulder);
  const far = _way.length() || 1e-6,
    held = clamp(far, Math.abs(upper - lower) * 1.05 + 1e-4, (upper + lower) * STRAIGHT);
  _way.divideScalar(far);
  if (held !== far) wrist.copy(shoulder).addScaledVector(_way, held);
  const along = (upper * upper - lower * lower + held * held) / (2 * held),
    out = Math.sqrt(Math.max(0, upper * upper - along * along));
  _middle.copy(shoulder).addScaledVector(_way, along);
  _bend.subVectors(near, _middle);
  _bend.addScaledVector(_way, -_way.dot(_bend));
  if (_bend.lengthSq() < 1e-10) _bend.set(0, -1, 0).addScaledVector(_way, _way.y);
  _bend.normalize();
  if (_middle.y + out * _bend.y < least) {
    // round the line from the shoulder to the wrist, out from the body, until it is high enough: the side it was on before would
    // change from one frame to the next when it hangs near the middle
    _high.set(0, 1, 0).addScaledVector(_way, -_way.y);
    const steep = _high.length();
    if (steep > 1e-4) {
      _high.divideScalar(steep);
      _across.crossVectors(_way, _high);
      const share = clamp((least - _middle.y) / Math.max(1e-6, out * steep), -1, 1),
        side = outward.dot(_across) < 0 ? -1 : 1;
      _bend.copy(_high).multiplyScalar(share);
      _bend.addScaledVector(_across, side * Math.sqrt(1 - share * share));
    }
  }
  elbow.copy(_middle).addScaledVector(_bend, out);
  return Math.max(0, least - elbow.y);
}

/**
 * Turns an arm's bones to an elbow and a wrist.
 * @param {import('three').Object3D} arm The upper arm; its parent's world matrix must be current.
 * @param {import('three').Object3D} fore The forearm.
 * @param {Vector3} shoulder
 * @param {Vector3} elbow
 * @param {Vector3} wrist
 */
export function turnArmTo(arm, fore, shoulder, elbow, wrist) {
  _into.copy(arm.parent.matrixWorld).invert();
  const e = _x.copy(elbow).applyMatrix4(_into);
  _y.copy(shoulder).applyMatrix4(_into).sub(e).normalize();
  _fore.copy(wrist).applyMatrix4(_into).sub(e).normalize();
  const down = -_fore.dot(_y);
  _z.copy(_fore).addScaledVector(_y, down);
  const bent = _z.length();
  if (bent < 1e-4) return; // a straight arm keeps the turn it has
  _z.divideScalar(bent);
  _x.crossVectors(_y, _z);
  arm.quaternion.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
  fore.rotation.x = -Math.atan2(bent, down);
}

/**
 * Turns an arm's bones to an elbow and a wrist by the shortest way, so the hand keeps the side it lay on: a nearly straight arm
 * gives a little sideways at the elbow where turnArmTo would roll it about itself. The more it is bent the more it is turnArmTo's.
 * @param {import('three').Object3D} arm The upper arm; its parent's world matrix must be current.
 * @param {import('three').Object3D} fore The forearm.
 * @param {Vector3} shoulder
 * @param {Vector3} elbow
 * @param {Vector3} wrist
 */
export function swingArmTo(arm, fore, shoulder, elbow, wrist) {
  _into.copy(arm.parent.matrixWorld).invert();
  const e = _x.copy(elbow).applyMatrix4(_into);
  _y.copy(e).sub(_z.copy(shoulder).applyMatrix4(_into)).normalize();
  _fore.copy(wrist).applyMatrix4(_into).sub(e).normalize();
  arm.quaternion.premultiply(_swing.setFromUnitVectors(_z.copy(DOWN).applyQuaternion(arm.quaternion), _y)).normalize();
  _z.copy(_fore).applyQuaternion(_swing.copy(arm.quaternion).invert());
  const side = Math.atan2(_z.x, _z.z),
    least = Math.PI * (1 - sstep(GIVES[0], GIVES[1], Math.hypot(_z.x, _z.z))),
    roll = side - clamp(side, -least, least);
  if (roll) {
    arm.quaternion.multiply(_swing.setFromAxisAngle(DOWN, -roll));
    _z.copy(_fore).applyQuaternion(_swing.copy(arm.quaternion).invert());
  }
  fore.quaternion.premultiply(_swing.setFromUnitVectors(_y.copy(DOWN).applyQuaternion(fore.quaternion), _z)).normalize();
}

/**
 * Swings an elbow round the line from the shoulder to the wrist at a pace, from where it was shown last: it has two sides to go
 * round by, and where the wrist passes close by the shoulder the line itself turns about in one frame. The hand stays where it is.
 * @param {object} arm As placeElbow's: `shoulder` and `wrist` are read.
 * @param {Vector3} last The elbow last shown, from the shoulder; filled anew. One of no length holds nothing back.
 * @param {number} most How far it may swing now, radians.
 * @param {Vector3} elbow Moved.
 */
export function paceElbow({ shoulder, wrist }, last, most, elbow) {
  _way.subVectors(wrist, shoulder).normalize();
  elbow.sub(shoulder);
  const along = elbow.dot(_way);
  _bend.copy(elbow).addScaledVector(_way, -along);
  last.addScaledVector(_way, -last.dot(_way));
  const out = _bend.length();
  if (out > 1e-4 && last.lengthSq() > 1e-6) {
    last.normalize();
    const swing = Math.atan2(_across.crossVectors(last, _bend).dot(_way), last.dot(_bend));
    if (Math.abs(swing) > most)
      elbow
        .copy(last)
        .applyAxisAngle(_way, Math.sign(swing) * most)
        .multiplyScalar(out)
        .addScaledVector(_way, along);
  }
  last.copy(elbow);
  elbow.add(shoulder);
}

/**
 * Lets the turn that is laid over a joint's pose go on from the last one at a pace, whichever way round the arm was brought: near
 * its shoulder a hand has two ways to be in one place, and an arm would change from one to the other in a frame.
 * @param {Quaternion} shown The joint's turn as it is to be shown; held back.
 * @param {Quaternion} posed Its turn in the pose.
 * @param {Quaternion} last The turn that was laid over the pose last; filled anew.
 * @param {number} most How far that may change now, radians.
 * @returns {boolean} Whether it was held back.
 */
export function paceTurn(shown, posed, last, most) {
  _turn.copy(posed).invert().premultiply(shown);
  const apart = last.angleTo(_turn),
    late = apart > most;
  if (late) shown.copy(last.slerp(_turn, most / apart)).multiply(posed);
  else last.copy(_turn);
  return late;
}

const _bare = new Quaternion();
/**
 * Lets a turn that was laid over a joint's pose die away at a pace, once what laid it lays no more: the joint would be back at its pose in a frame.
 * @param {Quaternion} shown The joint's turn, as its pose has it; given what is left of the turn laid over it.
 * @param {Quaternion} last The turn that was laid over the pose last; brought nearer to none.
 * @param {number} most How far that may change now, radians.
 * @returns {boolean} Whether some of it is left.
 */
export const fadeTurn = (shown, last, most) => paceTurn(shown, _bare.copy(shown), last, most);
