/**
 * A great fish on its skeleton (rendering/animals/fish-figure.js) as one of a film's cast: its strokes follow how far it is sent, it comes round no faster than a body in water
 * can, and in the poses `strike` and `carry` it opens its jaws and tips up to feed.
 *
 * ```js
 * import { createSwimmerActing } from 'roamwright/motion/acting/swimmer-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { shark: createSwimmerActing({ kinds: { shark: { tips: 1.17, shakes: 0.15 } } }) } });
 * ```
 *
 * @level part
 * @need a shark or a great fish that swims and strikes in a film
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { swimFish } from '../animals/fish-swim.js';

const COMES_ROUND = { most: 1.15, by: 2.4 }, // radians a second at the most, and how much of what is left to turn it takes in one
  TIPS = 2.3, // a second, how soon it has tipped up
  ROLLS_OVER = 1.35, // radians one that has died goes over
  WORRIES = 4, // shakes of its head to a beat of its tail
  AS_ANY = Object.freeze({ tips: 0.43, shakes: 0 });

/**
 * How such fish bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature. An actor's `rig` is the figure's, with `length`, its length in metres as
 * it is drawn.
 *
 * @param {object} [options]
 * @param {Object<string, { tips?: number, shakes?: number }>} [options.kinds] By the kind of an actor: how far up it tips to feed, radians (0.43), and how far it throws its
 *   head from side to side with its jaws open (0).
 * @returns {{ motion: Function, place: Function }}
 */
export function createSwimmerActing({ kinds = {} } = {}) {
  return {
    motion(a, w, dt) {
      const { rig } = a;
      w.bob = 0;
      if (!rig) return;
      const feeding = a.pose === 'strike' || a.pose === 'carry' || a.hosting?.kind === 'carry'; // one astride it does not tip it up
      rig.heading ??= a.yaw;
      rig.pitch ??= 0;
      const off = a.yaw - rig.heading,
        turn = clamp(Math.atan2(Math.sin(off), Math.cos(off)) * COMES_ROUND.by, -COMES_ROUND.most, COMES_ROUND.most);
      rig.heading += turn * dt;
      swimFish(rig, dt, a.speed / rig.length, turn, Number(feeding), 1 - a.cur[POSE_LIE]);
      rig.pitch += ((feeding ? -(kinds[a.kind]?.tips ?? AS_ANY.tips) : 0) - rig.pitch) * Math.min(1, dt * TIPS);
    },
    place(a, w, group) {
      const { rig } = a,
        shake = rig ? (kinds[a.kind]?.shakes ?? AS_ANY.shakes) * rig.gape * Math.sin(WORRIES * rig.phase) : 0;
      group.position.y = a.y;
      group.rotation.set(rig?.pitch ?? 0, (rig?.heading ?? a.yaw) + shake, a.cur[POSE_LIE] * ROLLS_OVER, 'YXZ');
    },
  };
}
