import { solveTwoBone } from '../math/two-bone.js';

/**
 * Bind a two-link limb whose joints lie in the vertical forward plane (+z forward, +y up).
 * Supply its shoulder, elbow and palm in bind space and their three bones. The returned
 * function places the end at (forward, lift) relative to its rest mark, keeping the palm
 * parallel to its original surface. Distances are in model units.
 */
export function bindPlantedLimb(root, elbow, end, bones) {
  const upper = Math.hypot(elbow[1] - root[1], elbow[2] - root[2]),
    lower = Math.hypot(end[1] - elbow[1], end[2] - elbow[2]),
    upperRest = Math.atan2(elbow[2] - root[2], root[1] - elbow[1]),
    lowerRest = Math.atan2(end[2] - elbow[2], elbow[1] - end[1]),
    forwardBend = Math.sin(upperRest - lowerRest) > 0,
    angles = [0, 0];
  return (forward, lift) => {
    solveTwoBone(
      angles,
      upper,
      lower,
      end[2] - root[2] + forward,
      end[1] - root[1] + lift,
      Math.abs(upper - lower) + 1e-8,
      upper + lower,
      forwardBend,
    );
    const first = upperRest - angles[0],
      second = lowerRest - upperRest + (forwardBend ? angles[1] : -angles[1]);
    bones[0].rotation.x = first;
    bones[1].rotation.x = second;
    bones[2].rotation.x = -first - second;
  };
}

/**
 * Advance one foot through a distance-driven stride. Phase is in cycles, stride is the
 * distance travelled per cycle and duty is the fraction spent on the ground. During stance
 * the foot moves back by exactly the distance the body advances. The swing rejoins it at
 * the same velocity. Extra reach and lift in model units permit a limb to grasp or strike.
 */
export function stepPlantedLimb(place, phase, stride, duty, height, reach = 0, lift = 0) {
  const cycle = phase - Math.floor(phase),
    swing = Math.max(0, (cycle - duty) / (1 - duty)),
    forward = duty / 2 - cycle + swing * swing * (3 - 2 * swing);
  place(forward * stride + reach, Math.sin(Math.PI * swing) ** 2 * height + lift);
}
