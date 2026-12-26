/**
 * What every placing of a linked body shares: where a joint of it is brought to, how it is turned, and a hand laid on it.
 *
 * @level part
 * @module
 */
import { Euler, Quaternion, Vector3 } from 'three';

/** Scratch of one placing: its caller sets where the joint goes (`anchor`) and how the body is turned (`facing`), then calls `align`. */
export const rotation = new Euler(0, 0, 0, 'YXZ'),
  facing = new Quaternion(),
  anchor = new Vector3();
const offset = new Vector3(),
  grip = new Vector3();

/**
 * Brings a joint of the body (or the middle between it and a `second`) to the anchor, the body turned as `facing` says.
 * @param {object} subject - The actor who is placed.
 * @param {object} joint - The bone that goes to the anchor.
 * @param {number} progress - How far it has come from where the link took it, 0 to 1.
 * @param {object} link - The link, with its `host`, `fromPosition` and `fromRotation`.
 * @param {?object} [second] - Another bone, for the middle between the two.
 */
export function align(subject, joint, progress, link, second = null) {
  const group = subject.group;
  group.quaternion.copy(link.fromRotation).slerp(facing, progress);
  joint.getWorldPosition(offset);
  if (second) offset.lerp(second.getWorldPosition(grip), 0.5);
  group.position.add(anchor.sub(offset));
  group.position.lerp(link.fromPosition, 1 - progress);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = group.position.y;
  subject.yaw = link.host.yaw;
}

/**
 * Lays a hand of the host on a bone of the body it holds.
 * @param {object} host - The actor whose hand it is.
 * @param {?object} subjectBone - The bone it holds; none does nothing.
 * @param {boolean} left - Whether it is the left hand.
 * @param {(who: object, left: boolean, at: Vector3, weight: number, grip: number) => void} guide - Brings a hand to a point.
 * @param {number} weight - How far the hand has gone there, 0 to 1.
 */
export function handOn(host, subjectBone, left, guide, weight) {
  if (!subjectBone) return;
  subjectBone.getWorldPosition(grip);
  guide(host, left, grip, weight, 0.04);
}
