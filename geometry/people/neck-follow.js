/**
 * What the skin of a neck follows as the head turns, by where it is: the head, the neck's own bone (motion/bodies/neck-turn.js) or the chest.
 * One rule for whatever lies there (the flesh of a near head, the plainer one farther off, short hair, the body's own skin), so that
 * all of it goes together.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const FROM = -86, // the turn begins at the skull and under the jaw and ends at the seventh vertebra and the collarbones: how low that is before the
  TO = -176, //   middle of the head, in its millimetres,
  LEANS = 0.42, // for a line that runs down to the front, as the jaw and the collarbones lie lower than the nape's two ends
  WINGS = [40, 0.55], // and the muscle from the neck to the shoulder is the shoulder's: from how far out, and by how much sooner for each further one
  EASED = 0.4; // how softly the turn begins and ends; the rest of it is spread evenly, or the skin would wring in one place

/**
 * @param {number} x Across, millimetres of the sculpted head; `y` up and `z` forward of its middle.
 * @param {number} y
 * @param {number} z
 * @param {number[]} out Written: the shares of the head and of the chest; what they leave is the neck's. Never all three: as one ends the other
 *   begins.
 * @returns {number[]} `out`.
 */
export function neckFollow(x, y, z, out) {
  const low = y + LEANS * z - WINGS[1] * Math.max(0, Math.abs(x) - WINGS[0]),
    t = lerp(clamp((FROM - low) / (FROM - TO), 0, 1), sstep(FROM, TO, low), EASED);
  out[0] = Math.max(0, 1 - 2 * t);
  out[1] = Math.max(0, 2 * t - 1);
  return out;
}
