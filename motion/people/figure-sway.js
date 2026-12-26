/**
 * What hangs from a person swings with their motion and the outdoor wind: the hair that falls below the nape, on one bone at
 * the nape, and what is worn at the belt (a scabbard, a sheath at each hip, a satchel), on the belt's. Each is a weight on a
 * spring: it lags when its owner sets off, swings past when they stop, is thrown out by a turn, ripples in a gust, keeps time
 * with the stride, and settles. Angles are radians; a swing back is more.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { POSE_LIE, POSE_TRUNK } from '../bodies/figure-pose-table.js';
import { acrossOf } from '../bodies/body-side.js';

const LONGEST_STEP = 0.05, // seconds: a longer frame is swung as this long
  MOST_PUSH = 9, // metres a second each second: a start, a stop or a turn harder than this (a placing, a cut) is taken as this
  HAIR_PULL = 42, // how hard hanging hair is drawn to where it should hang, and how soon it comes to rest: it swings past a few times
  HAIR_DRAG = 3.6,
  HAIR_LAG = 0.085, // how far a metre a second each second of its owner's setting off throws it back, or of a turn to one side
  HAIR_STREAMS = [0.05, 0.42], // how far it streams back for each metre a second of its owner's speed, and at the most
  HAIR_ON_BACK = -0.05, // it lies on the back and shoulders: it swings no further forward than this,
  HAIR_FREE = 0.7, //     nor further back or to a side than this
  HAIR_STEP = 0.035, // how far it is tossed back at each footfall, and swung to the side with the shoulders
  HAIR_SIDE = 0.07,
  GEAR_PULL = 75, // the same for what hangs at the belt, which is heavier and stiffer and soon still
  GEAR_DRAG = 6.5,
  GEAR_LAG = 0.035,
  GEAR_STEP = 0.075, // how far it swings with the leg beside it at each stride, and how much more at a run
  GEAR_RUN = 0.9,
  GEAR_FREE = 0.6,
  HIP_STOW_SEATED = 0.95; // how far a blade worn at the hip swings back when its wearer sits
const OUTDOORS = () => false,
  STILL_AIR = { x: 0, z: 1, speed: 0, gust: 0 },
  NO_CLOCK = () => 0;
/**
 * The sway of what hangs from a world's people.
 * @param {object} options
 * @param {function(object): {momentum: object}} options.motionOf - An actor's momentum (figure-locomotion.js).
 * @param {function(): boolean} [options.indoors] - Whether the place shown is indoors, out of the wind; never, by default.
 * @param {{x: number, z: number, speed: number, gust: number}} [options.wind] - The wind, read each frame; still air by default.
 * @param {function(): number} [options.clock] - The page's time in seconds, which times a gust's ripple.
 * @returns {{sway: function(object, object, number): void}} sway(a, work, dt): the hair at the nape (`a.hairBone`) and what hangs
 *   at the belt (`a.worn`, if `a.gearSwings`), for this frame.
 */
function createFigureSway({ motionOf, indoors = OUTDOORS, wind = STILL_AIR, clock = NO_CLOCK }) {
  // One step of a weight on a spring: at `at`, moving at `speed`, drawn to `rest` and pushed by `push`. Returns the new place and
  // leaves the new speed in `swung`.
  let swung = 0;
  function spring(at, speed, rest, push, pull, drag, step) {
    swung = speed + (pull * (rest - at) - drag * speed + push) * step;
    return at + swung * step;
  }
  // How hard its owner's own motion pushes what hangs from them, fore and aft (setting off throws it back) and to the side (a
  // turn throws it outward), in metres a second each second, into `pushed`. Worked out once a frame for both the hair and the gear.
  const pushed = { back: 0, aside: 0 };
  function pushOf(a, dt) {
    const gain = dt > 1e-4 ? (a.fwd - a.fwdWas) / dt : 0,
      ms = motionOf(a);
    a.fwdWas = a.fwd;
    pushed.back = clamp(gain, -MOST_PUSH, MOST_PUSH);
    pushed.aside = clamp(-ms.momentum.lateralAccel - acrossOf(a) * a.spin * 0.4, -MOST_PUSH, MOST_PUSH);
  }
  // The hair that hangs below the nape, and what hangs at the belt, for this frame.
  function sway(a, work, dt) {
    const step = Math.min(dt, LONGEST_STEP),
      pose = a.cur,
      up = 1 - Math.min(1, pose[POSE_LIE] * 3), // a body on the ground: nothing swings
      stride = work.gait ? work.gait.swing * work.onFeet : 0;
    pushOf(a, dt);
    let windBack = 0,
      windSide = 0;
    if (up > 0.01 && !indoors() && (a.hairBone || a.gearSwings)) {
      const sy = Math.sin(a.yaw),
        cy = Math.cos(a.yaw),
        wx = wind.x * wind.speed,
        wz = wind.z * wind.speed,
        gustWave = wind.gust * Math.sin(clock() * 3.8 + a.seed * 23);
      windBack = a.blown * (Math.max(0, -(wx * sy + wz * cy)) * 0.038 + Math.max(0, gustWave) * 0.025);
      windSide = a.blown * (acrossOf(a) * (wx * cy - wz * sy) * 0.042 + gustWave * 0.022);
    }
    if (a.hairBone) {
      // it hangs plumb as its owner leans back, lies on the back as they lean forward, streams behind a runner and in the wind
      const lean = pose[POSE_TRUNK] + work.lean,
        rest =
          up *
          (Math.max(HAIR_ON_BACK, -lean) +
            Math.min(HAIR_STREAMS[1], HAIR_STREAMS[0] * Math.abs(a.fwd)) +
            HAIR_STEP * Math.abs(stride) +
            windBack);
      a.hairX = clamp(
        spring(a.hairX, a.hairXV, rest, HAIR_LAG * HAIR_PULL * pushed.back, HAIR_PULL, HAIR_DRAG, step),
        HAIR_ON_BACK,
        HAIR_FREE,
      );
      a.hairXV = swung;
      a.hairZ = clamp(
        spring(
          a.hairZ,
          a.hairZV,
          up * (HAIR_SIDE * work.armSwing + windSide),
          HAIR_LAG * HAIR_PULL * pushed.aside,
          HAIR_PULL,
          HAIR_DRAG,
          step,
        ),
        -HAIR_FREE,
        HAIR_FREE,
      );
      a.hairZV = swung;
      a.hairBone.rotation.set(a.hairX, 0, a.hairZ);
    }
    if (a.gearSwings) {
      // a scabbard swings with the leg it hangs beside, and back when its wearer sits
      const seated = a.hold && a.hold.stow === 'hip' ? work.seated * HIP_STOW_SEATED : 0,
        rest = seated - up * GEAR_STEP * stride * (1 + GEAR_RUN * work.run) + up * windBack * 0.35;
      a.gearX = clamp(
        spring(a.gearX, a.gearXV, rest, GEAR_LAG * GEAR_PULL * pushed.back, GEAR_PULL, GEAR_DRAG, step),
        -GEAR_FREE,
        HIP_STOW_SEATED,
      );
      a.gearXV = swung;
      a.worn.rotation.x = a.gearX;
    }
  }

  return { sway };
}

export { createFigureSway };
