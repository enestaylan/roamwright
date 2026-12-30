/**
 * A body's pose noted down, and a later one mixed with it: how somebody goes over from one way of holding themselves to another without a frame's jump.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { keepPose, mixFrom } from 'roamwright/motion/bodies/kept-pose.js';
 *
 * const body = bindBody(),
 *   stood = keepPose(body); // as it is now
 * body.chest.rotation.x = 0.6;
 * mixFrom(stood, body, 0.25); // a quarter of the way to the bow
 * ```
 *
 * Where the hips turn over legs that stay, each bone by its own angles lifts the feet: `mixOnFeet` keeps the ankles on their way.
 *
 * @level part
 * @need to blend from one pose to the next without a jump
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

const kept = new WeakMap(), // by body and name
  boneList = ({ root, chest, head, arms, legs }) => [
    ...[root, chest, head],
    ...arms.flatMap(({ upper, fore, hand }) => [upper, fore, hand]),
    ...legs.flatMap(({ thigh, shin, foot }) => [thigh, shin, foot]),
  ];

/** @typedef {{ bones: import('../../geometry/bodies/skeleton.js').BodyBone[], was: Float64Array }} KeptPose A body's bones and their turns, and last where its root was. */

/**
 * Notes how a body is posed just now. The note is the body's own and is written over the next time it is asked for by the same name.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {string} [name='stood'] Which of its notes, for whoever needs two at once.
 * @returns {KeptPose}
 */
export function keepPose(body, name = 'stood') {
  let notes = kept.get(body);
  if (!notes) kept.set(body, (notes = {}));
  let store = notes[name];
  if (!store) {
    const bones = boneList(body);
    store = notes[name] = { bones, was: new Float64Array(bones.length * 3 + 3) };
  }
  const { bones, was } = store,
    { position } = body.root;
  for (let i = 0; i < bones.length; i++) {
    const { x, y, z } = bones[i].rotation;
    was[i * 3] = x;
    was[i * 3 + 1] = y;
    was[i * 3 + 2] = z;
  }
  was.set([position.x, position.y, position.z], bones.length * 3);
  return store;
}

/**
 * Brings a body from a noted pose towards the one it has now, each bone by its own angles.
 *
 * @param {KeptPose} from
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed as it is to be in the end.
 * @param {number} share How far, 0 (as noted) to 1.
 * @returns {void}
 */
export function mixFrom({ bones, was }, body, share) {
  const { position } = body.root,
    end = bones.length * 3;
  for (let i = 0; i < bones.length; i++) {
    const { rotation } = bones[i];
    rotation.set(lerp(was[i * 3], rotation.x, share), lerp(was[i * 3 + 1], rotation.y, share), lerp(was[i * 3 + 2], rotation.z, share));
  }
  position.set(lerp(was[end], position.x, share), lerp(was[end + 1], position.y, share), lerp(was[end + 2], position.z, share));
}

// Where the ankles of a noted pose are, the middle between the two, over and before the figure's spot.
const _ankles = [0, 0];
function anklesOf(was, at, legs, { hipHeight, thigh, shin }) {
  const end = was.length - 3,
    [cos, sin] = [Math.cos(was[0]), Math.sin(was[0])];
  let [up, ahead] = [0, 0];
  for (let i = 0; i < legs; i++) {
    const n = at + i * 9,
      [cx, sx] = [Math.cos(was[n]), Math.sin(was[n])],
      [cy, sy] = [Math.cos(was[n + 1]), Math.sin(was[n + 1])],
      [cz, sz] = [Math.cos(was[n + 2]), Math.sin(was[n + 2])],
      [cb, sb] = [Math.cos(was[n + 3]), Math.sin(was[n + 3])],
      // the bones' own ways down, up and ahead of the trunk
      [thighY, thighZ] = [sx * sy * sz - cx * cz, -(sx * cz + cx * sy * sz)];
    up += (thigh * thighY + shin * (cb * thighY + sb * sx * cy)) / legs;
    ahead += (thigh * thighZ + shin * (cb * thighZ - sb * cx * cy)) / legs;
  }
  _ankles[0] = was[end + 1] + (hipHeight + up) * cos - ahead * sin;
  _ankles[1] = was[end + 2] + (hipHeight + up) * sin + ahead * cos;
  return _ankles;
}

/**
 * As `mixFrom`, for a body whose weight is on its feet or its shins in both poses: the ankles go straight from where they were to where they end, so that they stay where they stay in both, and all else
 * moves over them. For a trunk that is turned at the hips by `root.rotation.x` alone.
 *
 * @param {KeptPose} from
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed as it is to be in the end; its `rig` tells how long its legs are.
 * @param {number} share How far, 0 (as noted) to 1.
 * @returns {void}
 */
export function mixOnFeet(from, body, share) {
  const { legs, rig, root } = body,
    at = from.was.length - 3 - legs.length * 9,
    [upFrom, aheadFrom] = anklesOf(from.was, at, legs.length, rig),
    [upTo, aheadTo] = anklesOf(keepPose(body, 'end').was, at, legs.length, rig);
  mixFrom(from, body, share);
  const [up, ahead] = anklesOf(keepPose(body, 'end').was, at, legs.length, rig);
  root.position.y += lerp(upFrom, upTo, share) - up;
  root.position.z += lerp(aheadFrom, aheadTo, share) - ahead;
}
