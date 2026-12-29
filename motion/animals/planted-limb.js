/**
 * Feet that stay where they are set down, for figures and creatures that have not a person's or a beast's own gait.
 *
 * ```js
 * const gait = createPlantedGait({ stride: 1.2, radius: 0.2 });
 * ```
 *
 * @level matter
 * @need feet that stay put on the ground for a machine or a creature on two legs
 * @module
 */

import { cycleDelta } from '../../math/numbers/periodic.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { solveTwoBone } from '../../math/people/two-bone.js';

/**
 * Bind a two-link limb whose joints lie in the vertical forward plane (+z forward, +y up).
 * Supply its shoulder, elbow and palm in bind space and their three bones. The returned
 * function places the end at (forward, lift) relative to its rest mark, keeping the palm
 * parallel to its original surface. Distances are in model units.
 *
 * @param {number[]} root The shoulder or the hip, in bind space.
 * @returns {(forward: number, lift: number) => void} Places the end.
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
 * the same velocity. Lateral is the signed stride to the right, passed as a third
 * offset to a foot that can step sideways.
 *
 * @param {Function} place Places the foot ({@link bindPlantedLimb}).
 * @param {number} phase Cycles gone.
 * @param {object} step
 * @param {number} step.height How high a foot is lifted, model units.
 * @param {number} [step.lateral=0] The stride to the right.
 */
export function stepPlantedLimb(place, phase, duty, { stride, height, lateral = 0 }) {
  const cycle = phase - Math.floor(phase),
    swing = Math.max(0, (cycle - duty) / (1 - duty)),
    forward = duty / 2 - cycle + swing * swing * (3 - 2 * swing);
  place(forward * stride, Math.sin(Math.PI * swing) ** 2 * height, forward * lateral);
}

/**
 * Follow a path with a pair of alternating feet. Stride and turn radius (half
 * the stance width) are in model units, duty is the planted fraction of a cycle.
 * Read phase in cycles, walk (0..1), signed forward, lateral and pivot after each advance.
 * Pass a world pose {x,y,z,yaw} (+Z forward), seconds, uniform scale, and optionally
 * a world height sampler. Pass active=false to settle while carried or falling.
 * Call step for each bound foot after posing the hips. Sample sets a straight,
 * level pose directly for instancing. Side (-1 left, +1 right) selects phase
 * and turn direction. The lateral stride defaults to the shortest of a full
 * stride and a step that leaves space between the feet. Teleport is the
 * distance in model units that starts a fresh track. A positive slopeLimit
 * (radians) aligns pads with the ground. Read incline for the torso. It
 * follows the facing even when stopped, backing up or moving sideways.
 *
 * @param {object} [options]
 * @param {number} [options.response=10] How quickly it follows a change of speed, a second.
 * @param {number} [options.minimum=0.2] The slowest it steps, strides a second.
 * @param {number} [options.teleport=5] A move of more units than this at once is a jump, after which the feet are set down anew.
 */
export function createPlantedGait({
  stride = 1,
  radius = 0.15,
  duty = 0.6,
  response = 10,
  minimum = 0.2,
  teleport = 5,
  slopeLimit = 0,
} = {}) {
  const sideStride = radius > 0 ? Math.min(stride, (1.5 * radius) / duty) : stride,
    _step = { stride: 0, height: 0, lateral: 0 };
  const path = {
    x: null,
    y: 0,
    z: 0,
    yaw: 0,
    scale: 1,
    sin: 0,
    cos: 1,
    ground: null,
    phase: 0,
    walk: 0,
    forward: 0,
    pivot: 0,
    lateral: 0,
    incline: 0,
    advance(pose, dt, scale = 1, ground = null, active = true) {
      const { x, y = 0, z, yaw = 0 } = pose,
        sin = Math.sin(yaw),
        cos = Math.cos(yaw),
        dx = path.x === null ? 0 : x - path.x,
        dz = path.x === null ? 0 : z - path.z,
        moved = Math.hypot(dx, dz) / scale,
        pivot = path.x === null ? 0 : cycleDelta(path.yaw, yaw, TAU) * radius,
        ease = clamp(dt * response, 0, 1);
      path.x = x;
      path.y = y;
      path.z = z;
      path.yaw = yaw;
      path.scale = scale;
      path.sin = sin * scale;
      path.cos = cos * scale;
      path.ground = ground;
      // Sample across a stance so small stones do not tip the whole body.
      path.incline = 0;
      if (ground && slopeLimit) {
        const span = 0.25 * stride,
          sx = path.sin * span,
          sz = path.cos * span;
        path.incline = clamp(Math.atan2(ground(x + sx, z + sz) - ground(x - sx, z - sz), 2 * span * scale), -slopeLimit, slopeLimit);
      }
      if (moved >= teleport || dt < 0 || (dt === 0 && (moved || pivot))) {
        path.phase = path.walk = path.forward = path.lateral = path.pivot = 0;
        return;
      }
      // The inside foot can step backwards even on a forward path.
      const forward = dx * sin + dz * cos,
        lateral = dx * cos - dz * sin,
        travel = Math.hypot(forward, lateral * (stride / sideStride)) / scale + Math.abs(pivot),
        pace = dt > 0 && active ? travel / dt : 0,
        walk = pace ? clamp(pace / stride, minimum, 1) : 0;
      if (walk) path.phase = (path.phase + travel / (stride * walk)) % 1;
      path.walk = lerp(path.walk, walk, ease);
      path.forward = lerp(path.forward, walk ? (forward * walk) / (scale * travel) : 0, ease);
      path.lateral = lerp(path.lateral, walk ? (lateral * walk) / (scale * travel) : 0, ease);
      path.pivot = lerp(path.pivot, walk ? (pivot * walk) / travel : 0, ease);
    },
    sample(phase, moving) {
      path.phase = phase;
      path.forward = path.walk = moving ? 1 : 0;
      path.pivot = path.lateral = 0;
      path.ground = null;
      path.incline = 0;
      path.x = null;
    },
    step(place, side, height, weight = 1) {
      _step.stride = stride * (path.forward - side * path.pivot) * weight;
      _step.height = height * path.walk * weight;
      _step.lateral = stride * path.lateral * weight;
      stepPlantedLimb(place, path.phase + (side > 0 ? 0.5 : 0), duty, _step);
    },
  };
  return path;
}

/**
 * Bind a leg with a rocking hock above a ground-aligned foot. Points are absolute model
 * coordinates [hip joint, knee, hock, toe pad], bones follow the same order.
 * The pelvis translates vertically from its bind height. Pitch coefficients
 * are radians per model unit of forward travel and lift. Limit bounds terrain
 * compensation in model units. Pass the returned function to gait.step.
 *
 * @param {number[][]} points Hip, knee, hock and toe pad.
 * @param {object} [options]
 * @param {number} [options.rock=-0.5] How far the hock rocks as the foot goes ahead.
 * @param {number} [options.raise=0.5] And as it is lifted.
 * @param {number} [options.limit=0.2] How far the leg follows uneven ground.
 * @returns {(forward: number, lift: number, lateral?: number) => void} For `gait.step`.
 */
export function bindHockFoot(gait, pelvis, points, bones, { rock = -0.5, raise = 0.5, limit = 0.2 } = {}) {
  const [root, knee, hock, foot] = points,
    plant = bindPlantedLimb(root, knee, hock, bones),
    dy = foot[1] - hock[1],
    dz = foot[2] - hock[2],
    offset = foot[0] - root[0],
    rest = pelvis.position.y;
  // Roll the entire bent leg, then undo the roll at the pad after removing pitch.
  bones[0].rotation.order = 'ZXY';
  return (forward, lift, lateral = 0) => {
    const pitch = rock * forward + raise * lift,
      sin = Math.sin(pitch),
      cos = Math.cos(pitch),
      x = foot[0] + lateral,
      z = foot[2] + forward,
      floor = gait.ground
        ? clamp(
            (gait.ground(gait.x + x * gait.cos + z * gait.sin, gait.z - x * gait.sin + z * gait.cos) - gait.y) / gait.scale,
            -limit,
            limit,
          )
        : 0;
    let rise = lift + floor + rest - pelvis.position.y,
      roll = 0;
    if (lateral) {
      // In the limb plane the pad keeps its bind-space offset from the hip.
      // Solve the remaining vertical reach before bending the knee.
      const drop = root[1] - foot[1] - rise,
        span = offset + lateral,
        depth = Math.sqrt(Math.max(0, drop * drop + span * span - offset * offset));
      roll = Math.atan2(span, drop) - Math.atan2(offset, depth);
      rise += drop - depth;
    }
    plant(forward + dz * (1 - cos) - dy * sin, rise + dy * (1 - cos) + dz * sin);
    bones[0].rotation.z = roll;
    bones[2].rotation.x += pitch;
    bones[3].rotation.set(-pitch, 0, -roll, 'XYZ');
    if (gait.incline) bones[3].rotateX(-gait.incline);
  };
}
