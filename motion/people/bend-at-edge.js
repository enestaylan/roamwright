/**
 * How far somebody may bend forward beside a table, a counter or a rail that is high for them: a child who gets up from one, or
 * is pulled toward it, keeps the breast and the head before its edge until they are over it. Places are metres in the world.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { offTop } from '../../geometry/props/furniture-tops.js';

const CROWN = 0.24, // from the neck's joint to the top of the head, figure units,
  FRONT = 0.13, // and from the line between the waist and the crown to the front of the breast and the face
  FACES = 0.4; // the cosine between a heading and the way to an edge under which nobody bends toward it

const _waist = new Vector3(),
  _crown = new Vector3(),
  _off = { x: 0, z: 0, far: 0 };

/**
 * How far the chest must come back up for the trunk and the head to stay out of the tops before them.
 * @param {object} a The figure, its body placed: `chest`, `head` and `yaw` are read.
 * @param {import('../../geometry/props/furniture-tops.js').FurnitureTop[]} tops Those about it.
 * @param {number} size The figure's scale.
 * @returns {number} Radians, 0 where the bend is free.
 */
export function bendTooFar(a, tops, size) {
  a.head.updateWorldMatrix(true, false);
  _waist.setFromMatrixPosition(a.chest.matrixWorld);
  _crown.set(0, CROWN, 0).applyMatrix4(a.head.matrixWorld);
  let most = 0;
  for (let i = 0; i < tops.length; i++) {
    const it = tops[i],
      high = it.top - _waist.y;
    if (it.thin || high <= 0) continue; // over it from the waist: it is leant on, not leant into
    offTop(it, _waist.x, _waist.z, _off);
    if (_off.far <= 0 || -(_off.x * Math.sin(a.yaw) + _off.z * Math.cos(a.yaw)) < FACES) continue;
    const ahead = -((_crown.x - _waist.x) * _off.x + (_crown.z - _waist.z) * _off.z),
      up = _crown.y - _waist.y,
      long = Math.hypot(ahead, up),
      front = FRONT * size,
      // the bend at which the breast, that far before the line of the trunk, just touches the edge; and that at which the face does
      over = Math.max(0, Math.acos(Math.min(1, front / Math.hypot(_off.far, high))) - Math.atan2(high, _off.far)),
      free =
        long * Math.cos(over) > high
          ? over
          : Math.max(0, Math.asin(Math.min(1, _off.far / Math.hypot(long, front))) - Math.atan2(front, long));
    most = Math.max(most, Math.atan2(ahead, up) - free);
  }
  return most;
}
