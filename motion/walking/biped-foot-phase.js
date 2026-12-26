/**
 * Where each foot of a biped is in its stride: on the ground or how far through its swing, and how far to the side it steps.
 *
 * @level matter
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** The share of a pivot step, turning in place, that a foot stands. */
export const TURN_DUTY = 0.58;

/** Figure units to the side of its hip a foot is set down at the most: outward, and inward, where it would tread on the other. */
const SETS = [0.34, 0.075],
  /** And a planted one is left at the most before the leg drags it, the body having turned or gone off sideways over it. */
  STAYS = [0.44, 0.2];
/** How far to the side foot `i` is, kept within such limits. */
const within = (i, side, [out, inward]) => (i ? clamp(side, -inward, out) : clamp(side, -out, inward));
/** Whether planted foot `i` is left so far to the side that it should step as soon as it may. */
export const leftAside = (i, side) => side !== within(i, side, SETS);

/**
 * A foot's share of its stride, from the whole body's (its `share` as it comes in), of which it has just gone `du`. A foot in the air goes on to its
 * landing over what is left of the stride, and one on the ground lifts from there, though the share of a stride a foot stands
 * for (`duty`) falls as a walk becomes a run and grows as a run is checked: by the share alone it would be in mid-swing at once.
 * One left further than `far` from the hips, or across the other, lifts early, when the other foot is down: the body has turned or
 * gone off from it.
 * `feet` is what an actor keeps of its feet, `held` where their spots of the ground now are from the body (biped-stride.js).
 *
 * @param {object} foot Which foot it is, its share and its duty (`footNow`, biped-foot-path.js).
 * @param {number} du The share of a stride gone in this frame; 0 for one that stands, which has no swing.
 * @returns {number} The foot's share of its stride: up to `duty` it stands, past it, it swings.
 */
export function footPhase(feet, held, foot, du, far) {
  const { i, share: u, duty } = foot,
    at = 22 + i,
    swung = feet[at];
  if (!(du > 0)) feet[at] = 0;
  else if (swung > 0) {
    const lands = u < du || u >= 1; // the stride has come round
    feet[at] = lands ? 0 : Math.min(1, swung + (1 - swung) * Math.min(1, du / Math.max(1e-6, 1 - u + du)));
  } else if (u >= duty) feet[at] = Math.max(1e-6, Math.min(u - duty, du) / (1 - duty));
  else if ((Math.hypot(held[i], held[2 + i]) > far || leftAside(i, held[2 + i])) && !(feet[23 - i] > 0)) feet[at] = 1e-6;
  else return u;
  return feet[at] > 0 ? duty + feet[at] * (1 - duty) * (1 - 1e-9) : Math.min(u, duty * (1 - 1e-9));
}
/**
 * How far to the side foot `i` is, in figure units. A shuffle leads with the outside foot: each support stays fixed across the
 * ground, and the free foot comes through without crossing the other ankle.
 *
 * @param {ArrayLike<number>} feet What the figure keeps of its feet; changed.
 * @param {ArrayLike<number>} held Where the planted spots are now, seen from the body.
 * @param {object} foot Which foot it is, its share, its duty and its share of a turn's step (`footNow`, biped-foot-path.js).
 * @param {number} half Half of what it goes to the side in a stride.
 * @param {boolean} moving Whether the figure covers ground.
 * @returns {number} The distance.
 */
export function sideStep(feet, held, foot, half, moving) {
  const { i, share: phase, duty, turn } = foot,
    at = 18 + i,
    start = 20 + i;
  if (!moving) {
    if (turn > TURN_DUTY) feet[at] *= 1 - sstep(TURN_DUTY, 1, turn);
    else if (turn >= 0) feet[at] = held[2 + i];
    feet[start] = feet[at];
  } else if (phase < duty) {
    feet[at] = held[2 + i];
    feet[start] = feet[at];
  } else {
    const t = (phase - duty) / (1 - duty);
    const spread = (i ? 1 : -1) * Math.abs(half) * 0.55;
    const drift = (-2 * half * (1 - duty)) / duty;
    feet[at] = lerp(feet[start], within(i, half + spread, SETS), t * t * (3 - 2 * t)) + drift * t * (1 - t) * (1 - 2 * t);
  }
  // Limit the reach of a hip during an abrupt reversal or a long frame.
  return (feet[at] = within(i, feet[at], STAYS));
}
