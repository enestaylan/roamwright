/**
 * A limp body laid across a horse behind its rider, belly down over the croup. Distances are in unscaled figure units.
 *
 * @level part
 * @module
 */

import { Euler, Quaternion, Vector3 } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HIPS } from '../../geometry/bodies/figure-bones.js';
import { hangArms, pointLimb } from './figure-body-links.js';

const AFT = 0.5, // the croup, behind the rider's own seat
  OVER = 0.05, // a lying body's middle over that of one astride
  BOW = 0.62, // how far the back rounds as the trunk hangs down the far flank (radians)
  TIP = 0.12, // and how far the whole body is tipped that way
  THIGH = [0.45, 0.89], // the thighs' way down the near flank: out from the horse, and down
  KNEE = 0.3,
  LIMP_FOOT = 0.5,
  HEAD = 0.34,
  SWING = 0.05, // what each beat of the pace swings in the loose trunk
  rotation = new Euler(0, 0, 0, 'YXZ'),
  facing = new Quaternion(),
  anchor = new Vector3(),
  offset = new Vector3();

/**
 * Places the linked figure for this frame, after both have been posed. A positive duration lifts it there from where it was.
 * @param {object} link - The link: `subject`, the mounted `host`, `elapsed`, `duration`, `fromPosition`, `fromRotation`, and `side`,
 *   the flank its head hangs down (1 the rider's left, -1 the right).
 */
export function placeAcrossBack(link) {
  const { host, subject, side } = link,
    size = host.group.scale.y,
    weight = link.duration ? sstep(0, link.duration, link.elapsed) : 1,
    yaw = host.yaw + (side * Math.PI) / 2,
    sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  if (!subject.pelvis) return;
  host.group.updateWorldMatrix(true, false);
  const { x, y, z } = host.group.position,
    sway = host.speed > 1 ? SWING * Math.sin(link.elapsed * 11) : 0;
  anchor.set(x - Math.sin(host.yaw) * AFT * size, y + (HIPS + OVER) * size, z - Math.cos(host.yaw) * AFT * size);
  facing.setFromEuler(rotation.set(Math.PI / 2 + TIP, yaw, 0, 'YXZ'));
  subject.chest.rotation.x = lerp(subject.chest.rotation.x, BOW + sway, weight);
  const group = subject.group;
  group.quaternion.copy(link.fromRotation).slerp(facing, weight);
  group.updateMatrixWorld(true);
  subject.pelvis.getWorldPosition(offset);
  group.position.add(anchor.sub(offset)).lerp(link.fromPosition, 1 - weight);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = group.position.y;
  subject.yaw = yaw;
  group.updateMatrixWorld(true);
  offset.set(-sin * THIGH[0], -THIGH[1], -cos * THIGH[0]).normalize();
  for (const [leg, shin, foot] of [
    [subject.legL, subject.shinL, subject.footL],
    [subject.legR, subject.shinR, subject.footR],
  ]) {
    pointLimb(leg, offset, weight);
    if (shin) shin.rotation.x = lerp(shin.rotation.x, KNEE - sway, weight);
    if (foot) foot.rotation.x = lerp(foot.rotation.x, LIMP_FOOT, weight);
  }
  if (subject.head) subject.head.rotation.x = lerp(subject.head.rotation.x, HEAD, weight);
  group.updateMatrixWorld(true);
  hangArms(subject, host, weight);
}
