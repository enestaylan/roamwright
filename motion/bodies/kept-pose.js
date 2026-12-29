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
