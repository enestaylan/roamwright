/**
 * A rider getting down from a horse: a leg over, a drop, the knees taking it.
 *
 * ```js
 * const down = createDismount({ x: 0, y: 1.5, z: 0, rx: 0, ry: 0, rz: 0 }, { x: 0.8, z: 0, ry: 0, negativeY: 0, positiveY: 0 }, 1);
 * const hip = down(0.5); // half way: the hip's place and lean, how far the legs are drawn up
 * ```
 *
 * @level part
 * @need a rider who gets down from the horse
 * @module
 */

import { angleDiff, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

// Hip height above the lower sole at first contact, deepest flexion and recovery, in metres.
const REACH = 0.76,
  FLEX = 0.5,
  READY = 0.57;

/**
 * Vault sideways from a stopped mount into a crouch. Sample by absolute phase, even on a
 * rewind. The result is reused. Coordinates are metres, angles in radians (YXZ, facing +z).
 *
 * @param {{x:number,y:number,z:number,rx:number,ry:number,rz:number}} seat Seated hip and attitude.
 * @param {{x:number,z:number,ry:number,negativeY:number,positiveY:number}} ground Centre and facing of the stance,
 * with ground heights at the feet on its local negative and positive x sides.
 * @param {number} side Exit towards local -x or +x (-1 or 1).
 * @returns {(phase:number) => {x:number,y:number,z:number,rx:number,ry:number,rz:number,tuck:number,load:number,unfold:number,negative:number,positive:number}}
 * Sample 0 (seated) to 1 (ready). Blend the seated pose toward tucked limbs by tuck, and to a leg reach
 * of negative or positive metres by the fraction unfold. Both soles stay planted while load shifts the torso into the final stance.
 */
export function createDismount(seat, ground, side) {
  const out = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, load: 0, tuck: 0, unfold: 0, negative: 0, positive: 0 };
  const low = Math.min(ground.negativeY, ground.positiveY);
  const sin = Math.sin(seat.ry),
    cos = Math.cos(seat.ry);
  const forward = (ground.x - seat.x) * sin + (ground.z - seat.z) * cos;
  const turn = angleDiff(ground.ry, seat.ry);
  // Leave enough room to draw the trailing leg over the seat, including on an uphill exit.
  const peak = Math.max(seat.y + 0.27, low + REACH + 0.18);
  return phase => {
    const t = clamp(phase, 0, 1);
    const push = sstep(0, 0.34, t);
    const land = sstep(0.34, 0.79, t);
    const travel = sstep(0.05, 0.79, t);
    const brace = push * (1 - land);
    // Slide clear of the backrest before crossing the side of the mount.
    const lead = forward * (sstep(0.1, 0.44, t) - travel);
    out.x = lerp(seat.x, ground.x, travel) + sin * lead;
    out.z = lerp(seat.z, ground.z, travel) + cos * lead;
    out.ry = seat.ry + turn * sstep(0.59, 0.79, t) + side * 0.035 * brace;
    out.rx = seat.rx * (1 - push) - 0.02 * brace;
    out.rz = seat.rz * (1 - push) - side * 0.23 * brace;
    // Accelerate into the plant. Bend both knees under load before pushing back up.
    const fall = clamp((t - 0.34) / 0.45, 0, 1);
    const reach = REACH - (REACH - FLEX) * sstep(0.79, 0.92, t) + (READY - FLEX) * sstep(0.92, 1, t);
    out.y = lerp(lerp(seat.y, peak, push), low + reach, fall * fall);
    out.unfold = sstep(0.58, 0.79, t);
    out.tuck = sstep(0.05, 0.33, t) - out.unfold;
    out.load = sstep(0.79, 0.98, t);
    out.negative = low + reach - ground.negativeY;
    out.positive = low + reach - ground.positiveY;
    return out;
  };
}
