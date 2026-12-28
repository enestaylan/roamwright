/**
 * How a two-legged walker's leg reaches the ground: the pitch of its sole and toes through a stride, how high it carries the hips,
 * how its heel comes up and its knee folds in the air, and its joints for an ankle at a place.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { ankleOffset, bentLegLength, heelRise, solveBipedLeg } from './biped-leg.js';

const LEAST_DROP = 0.36, // figure units a lifted ankle stays below its hip
  FOLDS = 0.85, // the least share of its measured bend a knee has in the air, until so far through its swing
  FOLDS_TO = [0.45, 0.7];

/**
 * The legs of one build of walker. A foot is 0 for the left, 1 for the right; `feet` is an actor's own record of them (biped-foot-path.js).
 * What it gives back in an array is written over at the next call.
 * @param {object} rig The figure's measures (`thigh`, `shin`, `ankleHeight` and the rest), figure units.
 * @param {ReturnType<typeof import('./human-gait.js').createHumanStride>} human The measured stride.
 * @returns {{ reach: number, soleAt: Function, toesAt: Function, overLeg: Function, carries: Function, heelOff: Function, underHip: Function,
 *   foldedIn: Function, legTo: Function }} `reach` is a straight leg's length; what each function does is said at it.
 */
export function createBipedReach(rig, human) {
  const reach = rig.thigh + rig.shin - 0.0005,
    _ankle = [0, 0],
    _leg = [0, 0, 0];
  // The sole of foot i, its pitch at share u of its stride, as it was measured: toes up as the heel lands, by the share `strike`,
  // flat, then up on the toes by the share `push`. What a foot had beyond that as it left the ground (`lifts`) it loses in the air:
  // one that lifts flat, as in the first step from a stand, comes to its stride's pitch and does not whip its heel up (`most`, for
  // a foot that was on the ground a frame ago: as far as a heel turns in a frame, and beyond that it is flat).
  function soleAt(feet, i, u, duty, back, strike, push, most) {
    const planted = u < duty,
      s = planted ? u / duty : (u - duty) / (1 - duty),
      pitch = planted ? human.stood(back ? 1 - s : s) : human.sole(back ? 1 - s : s),
      own = pitch * (pitch < 0 ? strike : push);
    if (planted) feet[26 + i] = 0;
    else if (most && own - feet[6 + i] > most) feet[26 + i] = feet[6 + i] - own;
    return planted ? own : own + feet[26 + i] * sstep(0.35, 0, s);
  }
  // How far the toes of foot i have come up over their tips at share u of its stride, by the share `push`: never further than its sole.
  const toesAt = (feet, i, u, duty, push) =>
    Math.min(push * (u < duty ? human.tips(u / duty) : human.trails((u - duty) / (1 - duty))), Math.max(0, feet[6 + i]));
  // How high over its ankle a leg `leg` long carries its hip, which stands `over2` (squared) from the ankle over the ground.
  const overLeg = (leg, over2) => Math.sqrt(Math.max(0.05, leg * leg - over2));
  // How high a bearing leg carries the hips at share s of its time on the ground: its knee gives and straightens as it was
  // measured until the body is over the foot, and from there the hips go on as they were measured, the heel rising for it.
  function carries(s, back, forward, aside, pitch, slope, toes, ground, ride, folds) {
    const at = back ? 1 - s : s,
      past = sstep(0.35, 0.6, at);
    ankleOffset(_ankle, rig, pitch, slope, toes);
    const z = forward + _ankle[0],
      bent = past < 1 ? _ankle[1] + overLeg(Math.min(reach, bentLegLength(rig, human.knee(at) * folds)), z * z + aside * aside) : 0;
    return ground + lerp(bent, ride, past);
  }
  // How far the leg left behind has lifted its heel: enough for the knee to bend as it was measured, but turning no faster than
  // to `most` this frame, the knee straighter for it; and never less than a straight leg needs to reach the ground.
  function heelOff(most, pitch, slope, forward, up, leg, toes) {
    const eager = heelRise(rig, pitch, slope, forward, up, leg, toes);
    return eager <= most ? eager : Math.max(most, heelRise(rig, pitch, slope, forward, up, reach, toes));
  }
  // A foot is lifted no nearer to the hip than a bent leg folds: hips that ride low, as in a crouch, take lower steps.
  // (`stood`: where the ankle would be planted, which hips lower still than that, of someone sitting on the ground, come down to)
  const underHip = (y, stood) => Math.min(y, -Math.min(LEAST_DROP, -stood));
  // (`share`: how much of its bend the knee has, a stiff one next to none)
  // By what share the way from the hip to the ankle of a leg `s` through its swing is shortened, for its knee to bend no less
  // than so much of what was measured: a foot left far behind would trail on a straight leg and then whip forward.
  function foldedIn(s, z, y, share) {
    if (!(s > 0) || s > FOLDS_TO[1]) return 1;
    const folds = share * FOLDS * human.folds(s) * sstep(0, 0.15, s) * sstep(FOLDS_TO[1], FOLDS_TO[0], s);
    return Math.min(1, bentLegLength(rig, folds) / Math.sqrt(z * z + y * y));
  }
  // The leg from its hip to an ankle z forward and y up of it (less is down) and `aside` out to its side, in the frame of a trunk that
  // leans by the angle of this cosine and sine: the thigh's angle, the knee's, and the whole leg's out to the side.
  function legTo(z, y, aside, cos, sin) {
    const down = -(y * cos + z * sin);
    solveBipedLeg(_leg, rig, z * cos - y * sin, aside ? -Math.sqrt(down * down + aside * aside) : -down, 0.3);
    _leg[2] = aside ? Math.atan2(aside, Math.max(0.2, down)) : 0;
    return _leg;
  }
  return { reach, soleAt, toesAt, overLeg, carries, heelOff, underHip, foldedIn, legTo };
}
