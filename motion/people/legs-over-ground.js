/**
 * Legs kept over the ground while a body goes from one posture to another. A figure that sits down, falls or gets up blends the
 * two postures' leg angles, and between two that both have their feet on the ground the blend's feet may be under it. Here a
 * foot that is too low is lifted to the ground, its knee bending further and its thigh turning the least that takes. The feet
 * of a body that falls or gets up stay where it stands, until it is more down than up; those of one that rises from a seat or
 * sits down go where that has them (posture-change.js).
 *
 * @level part
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { ANKLE } from '../../geometry/bodies/figure-bones.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { acrossOf } from '../bodies/body-side.js';

const ANKLE_UP = 0.05, // metres an ankle is over the ground at the least, and the ball of a foot
  BALL_UP = -0.01,
  LETS_GO = [0.45, 0.95], // how far down a body is as its feet begin to leave their place, and as they have left it
  FOLDED = 0.3; // the nearest an ankle comes to its hip, as a share of the leg's length

/**
 * @param {object} options
 * @param {function(number, number): number} options.ground - The ground's height (metres) at (x, z).
 * @returns {function(object): void} Lifts the feet of an actor that are under the ground; call it once the pose has set the
 *   joints and the body's place. The world matrices of the figure are brought up to date by it. Nothing is allocated.
 */
export function createLegsOverGround({ ground }) {
  const _hip = new Vector3(),
    _ankle = new Vector3(),
    _ball = new Vector3(),
    _end = new Vector3(),
    _to = new Vector3(),
    _turn = new Quaternion();

  // side: 0 for the left leg, 1 for the right. stands, stood: how far the foot keeps to where its owner stands on it, and to that height, 0 to 1.
  function lift(a, side, leg, shin, foot, toes, stands, stood) {
    _hip.setFromMatrixPosition(leg.matrixWorld);
    _ankle.setFromMatrixPosition(foot.matrixWorld);
    _ball.setFromMatrixPosition(toes.matrixWorld);
    const level = a.fixY,
      under = Math.max(
        (level ?? ground(_ankle.x, _ankle.z)) + ANKLE_UP - _ankle.y,
        (level ?? ground(_ball.x, _ball.z)) + BALL_UP - _ball.y,
      );
    if (!(under > 0) && !stands && !stood) return;
    if (under > 0) _ankle.y += under;
    if (stands || stood) {
      const size = a.group.scale.y,
        cosYaw = Math.cos(a.yaw),
        sinYaw = Math.sin(a.yaw),
        across = acrossOf(a) * (side ? a.lx + a.feet[19] : a.feet[18] - a.lx) * size,
        ahead = a.feet[side] * size,
        x = a.x + across * cosYaw + ahead * sinYaw,
        z = a.z - across * sinYaw + ahead * cosYaw;
      _ankle.x = lerp(_ankle.x, x, stands);
      _ankle.z = lerp(_ankle.z, z, stands);
      _ankle.y = lerp(_ankle.y, (level ?? ground(x, z)) + (ANKLE + a.feet[4 + side]) * size, stood);
    }
    // the knee's bend that brings the ankle as near to the hip as its new place is, in the leg's own size
    const size = leg.matrixWorld.getMaxScaleOnAxis(),
      thigh = -shin.position.y,
      shank = foot.position.length(),
      far = clamp(_hip.distanceTo(_ankle) / size, FOLDED * (thigh + shank), thigh + shank - 1e-4);
    shin.rotation.x = Math.acos(clamp((far * far - thigh * thigh - shank * shank) / (2 * thigh * shank), -1, 1));
    // then the least turn of the thigh that points the leg so bent at it
    _end.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(leg.quaternion).normalize();
    leg.parent.worldToLocal(_to.copy(_ankle)).sub(leg.position).normalize();
    leg.quaternion.premultiply(_turn.setFromUnitVectors(_end, _to));
  }

  return function keepLegsOverGround(a, keptL = 0, keptR = 0, levelL = keptL, levelR = keptR) {
    const lie = a.cur[POSE_LIE];
    if (lie > 0.95) a.stood = true;
    else if (lie <= 0.01) a.stood = a.legsOff < 0.1;
    const stands = a.feet && a.stood && lie > 0.01 ? (1 - sstep(LETS_GO[0], LETS_GO[1], lie)) * (1 - a.legsOff) : 0;
    a.group.updateWorldMatrix(false, true);
    lift(a, 0, a.legL, a.shinL, a.footL, a.toesL, Math.max(stands, keptL), Math.max(stands, levelL));
    lift(a, 1, a.legR, a.shinR, a.footR, a.toesR, Math.max(stands, keptR), Math.max(stands, levelR));
  };
}
