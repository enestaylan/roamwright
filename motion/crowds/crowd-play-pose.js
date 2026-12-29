/**
 * The arms of people at a ball game, or at an easel or a bench on their feet, over the walk and the run of a crowd's rig (`crowd-pose.js`): ready, with the ball before the breast, bouncing it, up for it or for a
 * throw, and out to both sides before somebody who has it; with a brush, and with both hands at what lies before them. `createCourtGame` (motion/towns/court-game.js) tells who does which.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { PLAYS, playPose } from 'roamwright/motion/crowds/crowd-play-pose.js';
 *
 * playPose(bindBody(), { as: 'reach', share: 0.7 }, 0);
 * Object.keys(PLAYS); // ['ready', 'hold', 'dribble', 'reach', 'guard', 'paint', 'make']
 * ```
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/** Each arm's turns, radians: the upper arm ahead (less than 0 raises it) and out to its side, and the elbow's; the right one first. */
export const PLAYS = Object.freeze({
  ready: [[-0.42, 0.36, -0.95], [-0.42, 0.36, -0.95]],
  hold: [[-0.62, 0.1, -1.3], [-0.62, 0.1, -1.3]],
  dribble: [[-0.42, 0.2, -0.72], [-0.36, 0.42, -0.9]],
  reach: [[-2.35, 0.12, -0.42], [-2.35, 0.12, -0.42]],
  guard: [[-0.75, 1.2, -0.4], [-0.75, 1.2, -0.4]],
  paint: [[-1.05, 0.12, -0.75], [-0.35, 0.2, -1.45]],
  make: [[-0.42, 0.06, -1.05], [-0.48, 0.02, -1.0]],
}); // prettier-ignore

/**
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its `left` and `right` arms are turned.
 * @param {{ as: string, share: number, beat?: number }} play One of `PLAYS`, how far they are into it, 0 to 1, and for one who bounces a ball, paints or works how far down the hand is, 0 to 1.
 * @param {number} sway A little of their breath, radians.
 */
export function playPose({ left, right }, { as, share, beat = 0 }, sway) {
  const rows = PLAYS[as] ?? PLAYS.ready;
  for (const [i, { side, upper, fore, hand }] of [right, left].entries()) {
    const [ahead, out, bend] = rows[i],
      // the hand that is at something goes to and fro: down after the ball, over the canvas, over the bench
      down =
        as === 'dribble' && !i
          ? beat * 0.45
          : as === 'paint' && !i
            ? (beat - 0.5) * 0.35
            : as === 'make'
              ? (i ? 0.5 - beat : beat - 0.5) * 0.3
              : 0;
    upper.rotation.set(
      lerp(upper.rotation.x, ahead + sway + down * 0.3, share),
      lerp(upper.rotation.y, 0, share),
      lerp(upper.rotation.z, side * out, share),
    );
    fore.rotation.set(lerp(fore.rotation.x, bend + down, share), lerp(fore.rotation.y, 0, share), lerp(fore.rotation.z, 0, share));
    hand.rotation.x = lerp(hand.rotation.x, as === 'reach' ? 0.3 : 0.1, share);
  }
}
