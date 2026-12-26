/**
 * A hand brought level however the forearm behind it lies: on its edge with the thumb uppermost, or with its back up. The wrist bends no more
 * than that takes, and no more than it is let.
 *
 * @level part
 * @module
 */
import { Euler, Matrix4, Vector3 } from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';

const _up = new Vector3(),
  _along = new Vector3(),
  _across = new Vector3(),
  _frame = new Matrix4(),
  _angles = new Euler();

/**
 * Turns one hand so that one side of it is up.
 * @param {import('three').Object3D} forearm - Its bone.
 * @param {import('three').Object3D} wrist - The hand's, turned here.
 * @param {'thumb'|'left back'|'right back'} side - What is to be up: the thumb's side, or the back of a left or a right hand.
 * @param {number} share - How far to turn it there from as it is, 0 to 1.
 * @param {number} bends - The most the wrist bends for it, radians.
 * @returns {void}
 */
export function levelHand(forearm, wrist, side, share, bends) {
  forearm.updateWorldMatrix(true, false);
  // the way up, as the forearm lies: off its matrix, for a figure is drawn mirrored, which a turn cannot say
  const m = forearm.matrixWorld.elements;
  _up.set(m[1], m[5], m[9]).normalize();
  const round = Math.hypot(_up.x, _up.z) || 1,
    most = Math.sin(bends),
    lean = clamp(_up.y, -most, most),
    level = Math.sqrt(1 - lean * lean) / round;
  _up.set(_up.x * level, lean, _up.z * level);
  _along.set(0, 1, 0).addScaledVector(_up, -lean).normalize();
  if (side === 'thumb') _frame.makeBasis(_across.crossVectors(_along, _up), _along, _up);
  else {
    if (side === 'left back') _up.negate();
    _frame.makeBasis(_up, _along, _across.crossVectors(_up, _along));
  }
  // the angles as the poses give them: the hand turned as far about the arm as it takes, up to all the way, and the wrist bent a little
  _angles.setFromRotationMatrix(_frame);
  const over = Math.abs(_angles.x) > Math.PI / 2,
    { x, y, z } = _angles;
  wrist.rotation.set(
    lerp(wrist.rotation.x, over ? x - Math.sign(x) * Math.PI : x, share),
    lerp(wrist.rotation.y, over ? (Math.sign(y) || 1) * Math.PI - y : y, share),
    (over ? z - (Math.sign(z) || 1) * Math.PI : z) * share, // (no pose of a frame gives this one)
  );
}
