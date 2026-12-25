/**
 * A great winged beast of limbs, a dragon, as one of a film's cast. A scene gives it a place for the middle of its body, in the air or on the ground; near the ground it stands
 * on it. What it is asked by a pose: `strike`, it strikes with what it has, from the air with its talons; `guard`, `point` and `roar`; `skim`, it keeps the wing however low it
 * goes; `carry`; `lie` and `dead`: killed in the air it falls, on the ground it goes over. It comes down feet first.
 *
 * ```js
 * import { createWingedActing } from 'roamwright/motion/acting/winged-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { dragon: createWingedActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need a dragon that flies, lands and fights in a film
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { flightAttitude } from '../animals/flight-attitude.js';
import { limbedPose } from '../animals/limbed-pose.js';
import { createPoseWords } from './pose-words.js';

/** The poses each word of a great flier answers to. */
export const WINGED_WORDS = Object.freeze({
  guard: ['guard'],
  strike: ['strike'],
  held: ['restrain'],
  roar: ['point', 'roar'],
  low: ['crouch', 'sit', 'kneel'],
  dead: ['dead', 'lie'],
});

// In hip heights over where it stands: from where to where it takes to its wings, how low its legs trail when it skims, and where its talons come out for the ground.
const ALOFT = [0.02, 0.5],
  SKIMS = [0, 3.5],
  LANDS = [0.4, 2.2],
  SINKS = -0.5, // metres a second at which it is coming down
  REACHES = 0.05; // the least of a blow's reach that counts

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @param {number} [options.middle=1.1] How high the middle of its body is above its feet, in hip heights.
 * @param {Object<string, string[]>} [options.words=WINGED_WORDS] The poses its words answer to.
 * @returns {{ flier: boolean, motion: Function, bearing: Function, place: Function }}
 */
export function createWingedActing({ ground, middle = 1.1, words = WINGED_WORDS }) {
  const act = { carry: false, fly: 0, rise: 0, stoop: 0, talons: 0, skim: 0, bears: false, pitch: 0, bank: 0, watch: null },
    at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0 },
    frame = { dt: 0, t: 0, scale: 1, ground },
    tell = createPoseWords(words);

  // Moves it for a frame, and gives how far its feet are from the place the scene gave its middle, in metres.
  function move(a, dt, t, watch) {
    const { rig, pose, fx_: blow } = a,
      size = a.group.scale.y,
      hip = size * rig.hip,
      over = a.y - ground(a.x, a.z),
      clear = Math.max(0, over - middle * hip),
      skims = pose === 'skim',
      rise = dt > 0 ? (a.y - (a.py ?? a.y)) / dt : 0;
    tell(act, pose);
    const strikes = act.strike || (!!blow && blow.reach > REACHES);
    act.fly = skims ? 1 : sstep(...ALOFT, clear / hip);
    flightAttitude(a, dt, t, act.fly);
    act.skim = skims ? 1 - sstep(...SKIMS, clear / hip) : 0;
    act.rise = rise;
    act.stoop = Math.max(a.dive, blow?.tuck ?? 0);
    act.talons = Math.max(strikes ? 1 : 0, skims || rise > SINKS ? 0 : 1 - sstep(...LANDS, clear / hip));
    act.strike = strikes && act.fly < 0.5;
    act.roar ||= a.aiming > 0;
    act.bears = !!a.hosting;
    act.carry = act.bears && act.fly < 0.5;
    act.pitch = a.pit + a.rear;
    act.bank = a.bank + a.roll;
    act.watch = a.aiming > 0 ? a.aim : watch;
    at.x = a.x;
    at.y = a.y;
    at.z = a.z;
    at.yaw = a.ys;
    at.seed = a.seed;
    frame.dt = dt;
    frame.t = t;
    frame.scale = size;
    limbedPose(rig, at, act, frame);
    return -(skims ? middle * hip : Math.min(middle * hip, Math.max(0, over)));
  }

  return {
    flier: true,
    motion() {}, // its own legs and wings carry it, below
    bearing(a, w, dt, t, watch = null) {
      w.bob = a.rig ? move(a, dt, t, watch) : 0;
    },
    place(a, w, group) {
      group.position.y -= w.rise * group.scale.y; // its own legs lower its hips, not a person's crouch
      group.rotation.set(0, a.ys ?? a.yaw, 0);
    },
  };
}
