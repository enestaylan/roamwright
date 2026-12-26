/**
 * A scorpion on its own skeleton (rendering/animals/scorpion-figure.js), or two locked together, as one of a film's cast: its legs step as far as it has gone, and in the pose
 * `strike` its tail comes over.
 *
 * ```js
 * import { createScorpionActing } from 'roamwright/motion/acting/scorpion-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { scorpion: createScorpionActing() } });
 * ```
 *
 * @level part
 * @need a scorpion near the camera that walks and stings
 * @module
 */
import { POSE_LIE } from '../bodies/figure-pose-table.js';

const ROLLS_OVER = 0.5; // radians one that has died leans over

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature. An actor's `rig` is what `createScorpionActor` gives.
 *
 * @returns {{ motion: Function, place: Function }}
 */
export const createScorpionActing = () => ({
  motion(a, w, dt) {
    const { rig } = a;
    w.bob = 0;
    if (!rig) return;
    const gone = rig.x === null ? 0 : Math.hypot(a.x - rig.x, a.z - rig.z) / rig.length,
      step = gone < 1 ? gone : 0, // further than itself in a frame, and it was put there
      strike = Number(a.pose === 'strike');
    rig.x = a.x;
    rig.z = a.z;
    rig.step(dt, step, strike, rig.upper ? 1 : 0);
    rig.upper?.(dt, 0, strike, 1);
  },
  place(a, w, group) {
    group.position.y = a.y; // a person's stance for a blow drops the hips further than a scorpion is tall
    group.rotation.set(0, a.yaw, a.cur[POSE_LIE] * ROLLS_OVER, 'YXZ');
  },
});
