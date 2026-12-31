/**
 * The arms of people at a ball game, or at a bench on their feet, over the walk and the run of a crowd's rig (`crowd-pose.js`): ready, with the ball before the breast, bouncing it, up for it or for a
 * throw, and out to both sides before somebody who has it; with both hands at what lies before them. `createCourtGame` (motion/towns/court-game.js) tells who does which.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { PLAYS, playPose } from 'roamwright/motion/crowds/crowd-play-pose.js';
 *
 * playPose(bindBody(), { as: 'reach', share: 0.7 }, 0);
 * Object.keys(PLAYS); // ['ready', 'hold', 'dribble', 'reach', 'guard', 'make']
 * ```
 *
 * @level part
 * @module
 */
import { solveTwoBone } from '../../math/people/two-bone.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';

/** Each arm's turns, radians: the upper arm ahead (less than 0 raises it) and out to its side, and the elbow's; the right one first. */
export const PLAYS = Object.freeze({
  ready: [[-0.42, 0.36, -0.95], [-0.42, 0.36, -0.95]],
  hold: [[-0.62, 0.1, -1.3], [-0.62, 0.1, -1.3]],
  dribble: [[-0.42, 0.2, -0.72], [-0.36, 0.42, -0.9]],
  reach: [[-2.35, 0.12, -0.42], [-2.35, 0.12, -0.42]],
  guard: [[-0.75, 1.2, -0.4], [-0.75, 1.2, -0.4]],
  make: [[-0.42, 0.06, -1.05], [-0.48, 0.02, -1.0]],
}); // prettier-ignore

const knee = [0, 0];

function turn(bone, x, z, share) {
  const r = bone.rotation;
  r.set(lerp(r.x, x, share), r.y * (1 - share), lerp(r.z, z, share));
}

// The foot opposite the ball slides forward. Keeping it flat while the other
// leg trails lets the shoulder come down over the ankle for the release.
function bowl({ root, chest, head, rig, legs, left, right }, { time, share, reach }) {
  const dip = sstep(-0.72, -0.02, time) * sstep(1.2, 0.34, time),
    down = Math.max(dip, reach),
    lean = 0.92 * dip + 0.46 * reach,
    hip = rig.hipHeight * (1 - 0.31 * dip - 0.122 * reach);
  if (down > 0) {
    root.position.set(
      root.position.x * (1 - down),
      lerp(root.position.y, hip - rig.hipHeight * Math.cos(lean), down),
      lerp(root.position.z, -rig.hipHeight * Math.sin(lean), down),
    );
    turn(root, lean, 0, down);
    turn(chest, 0, 0, down);
    turn(head, -0.81 * lean + 0.55 * reach, 0, down);
    for (let i = 0; i < legs.length; i++) {
      const { side, thigh, shin, foot } = legs[i],
        trailing = side === right.side;
      solveTwoBone(
        knee,
        rig.thigh,
        rig.shin,
        (trailing ? -0.53 : 0.23) * dip,
        rig.ankleHeight - hip + (trailing ? 0.09 * dip : 0),
        0.26,
        rig.thigh + rig.shin,
        true,
      );
      turn(thigh, -knee[0] - lean, 0, down);
      turn(shin, knee[1], 0, down);
      turn(foot, knee[0] - knee[1] + (trailing ? 0.5 * dip : 0), 0, down);
    }
  }
  const back = sstep(-1.5, -0.38, time),
    swing = sstep(-0.38, 0.38, time),
    carry = (1 - back) * (1 - reach),
    arm = 1.16 * back - 2.32 * swing - 0.23 * carry - 0.386 * reach;
  turn(right.upper, arm - lean * down, right.side * 0.12, share);
  turn(right.fore, -0.98 * carry - 0.29 * reach - 0.28 * swing, 0, share);
  turn(right.hand, 0, 0, share);
  turn(left.upper, -0.36 - lean, left.side * (0.22 + 1.08 * dip), share);
  turn(left.fore, -0.84 + 0.64 * dip, 0, share);
}

/**
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its `left` and `right` arms are turned.
 * @param {{ as: string, share: number, beat?: number, time?: number, reach?: number }} play For `bowl`, seconds from release and reach to the return (0 to 1). Otherwise one of `PLAYS`, how far they are into it, 0 to 1, and for one who bounces a ball or works how far down the hand is, 0 to 1.
 * @param {number} sway A little of their breath, radians.
 */
export function playPose(body, play, sway) {
  if (play.as === 'bowl') return bowl(body, play);
  const { left, right } = body,
    { as, share, beat = 0 } = play;
  const rows = PLAYS[as] ?? PLAYS.ready;
  for (const [i, { side, upper, fore, hand }] of [right, left].entries()) {
    const [ahead, out, bend] = rows[i],
      // the hand that is at something goes to and fro: down after the ball, over the bench
      down = as === 'dribble' && !i ? beat * 0.45 : as === 'make' ? (i ? 0.5 - beat : beat - 0.5) * 0.3 : 0;
    upper.rotation.set(
      lerp(upper.rotation.x, ahead + sway + down * 0.3, share),
      lerp(upper.rotation.y, 0, share),
      lerp(upper.rotation.z, side * out, share),
    );
    fore.rotation.set(lerp(fore.rotation.x, bend + down, share), lerp(fore.rotation.y, 0, share), lerp(fore.rotation.z, 0, share));
    hand.rotation.x = lerp(hand.rotation.x, as === 'reach' ? 0.3 : 0.1, share);
  }
}
