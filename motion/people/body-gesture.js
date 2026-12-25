/**
 * An act of the hands and the back (figure-acts.js: a nod, a bow, a throw, a drink, or a world's own) laid on any skeleton
 * (geometry/bodies/skeleton.js). What it says of the left and the right arm, the first pair does, and each further pair after it a moment later. A near
 * figure's muscles have the same acts for themselves, with what is in the hands (figure-pose.js, startAct).
 *
 * ```js
 * import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 * import { gestureAt, gesturePose } from 'roamwright/motion/people/body-gesture.js';
 * import { FIGURE_ACTS } from 'roamwright/motion/people/figure-acts.js';
 *
 * const body = bindBody(skeletonOf({ shoulders: [1.43, 1.2] })), // four arms
 *   parts = gestureAt(FIGURE_ACTS.bow, 0.6);
 * if (parts) gesturePose(body, FIGURE_ACTS.bow, 0.6, parts, 1); // 0.6 s into a bow
 * ```
 *
 * @level part
 * @need my own skeleton to nod, bow, wave, throw or do an act of my own
 * @module
 */
import { ACT_PARTS, HAS_LEFT, HAS_RIGHT, momentParts } from './figure-act-moments.js';
import { BEND, FL, FR, LA, LEAN, LY, LZ, NOD, RA, RY, RZ, SHIFT, SINK, TILT, TURN, TWIST } from './gesture-parts.js';
import { lerp } from '../../math/numbers/scalar.js';

const LATER = 0.6, // seconds a further pair of arms is behind, for each whole stride's share it is behind in a walk
  LEFT = [LA, LZ, FL, LY, HAS_LEFT],
  RIGHT = [RA, RZ, FR, RY, HAS_RIGHT],
  _parts = new Float32Array(ACT_PARTS),
  _later = new Float32Array(ACT_PARTS);

/**
 * The parts of an act at a moment of it, for {@link gestureStride} and then {@link gesturePose}.
 * @param {object} act An act (`defineAct`).
 * @param {number} t Seconds since it began.
 * @returns {Float32Array | null} Shared by every call; none before it begins and after its end.
 */
export function gestureAt(act, t) {
  if (t <= 0 || t >= act.seconds) return null;
  momentParts(_parts, act, t / act.seconds);
  return _parts;
}

/**
 * The hips in an act: lowered and shifted, before the legs are worked out over the feet.
 * @param {object} stride What the feet will do (`createBodyWalk`), changed.
 * @param {Float32Array} parts
 * @param {number} size The body's.
 * @param {number} reach How large the act is made, a share.
 */
export function gestureStride(stride, parts, size, reach) {
  stride.hipHeight += parts[SINK] * size * reach;
  stride.shift += parts[SHIFT] * size * reach;
}

/**
 * The back, the head and the arms in an act, laid over the pose the body stands in.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `chest`, `head` and `arms` are turned; `hand` is the side its right one is on.
 * @param {object} act
 * @param {number} t Seconds since it began.
 * @param {Float32Array} parts Its parts then.
 * @param {number} reach How large it is made, a share.
 */
export function gesturePose({ chest, head, arms, hand: way }, act, t, parts, reach) {
  // (the parts are told of a figure whose right hand is at more x: `way` turns them about for the other)
  chest.rotation.x += (parts[LEAN] + parts[BEND]) * reach;
  chest.rotation.y += parts[TWIST] * way * reach;
  head.rotation.x += parts[NOD] * reach;
  head.rotation.y += parts[TURN] * way * reach;
  head.rotation.z += parts[TILT] * way * reach;
  for (const { side, phase, upper, fore } of arms) {
    let its = parts;
    if (phase) {
      const u = (t - phase * LATER) / act.seconds;
      if (u <= 0) continue;
      momentParts(_later, act, u);
      its = _later;
    }
    const [swing, out, bend, turn, has] = side === way ? RIGHT : LEFT,
      share = its[has];
    if (share <= 0) continue;
    upper.rotation.set(
      lerp(upper.rotation.x, its[swing] * reach, share),
      lerp(upper.rotation.y, its[turn] * way, share),
      lerp(upper.rotation.z, its[out] * way * reach, share),
    );
    fore.rotation.x = lerp(fore.rotation.x, its[bend], share);
  }
}

/**
 * An act done again and again, for people of a crowd: the `pose` of a row told with `defineKind('movement', ...)`. Each does it in their own time.
 * @param {object} act An act: one of `FIGURE_ACTS`, or `defineAct(...)`.
 * @param {number} every Seconds from one to the next.
 * @returns {(body: import('../../geometry/bodies/skeleton.js').Body, now: import('./movement.js').MovementNow) => void} Lays it on the body.
 */
export const repeatedGesture = (act, every) => (body, now) => {
  const t = (now.t * now.pace + now.own * every) % every,
    parts = gestureAt(act, t);
  if (parts) gesturePose(body, act, t, parts, now.reach);
};
