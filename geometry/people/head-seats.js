/**
 * Where on a head the things lie that are worn on it: the bridge of the nose, and the root of an ear, over which the arm of a pair of glasses goes.
 *
 * @level part
 * @module
 */
import { EAR_AT } from './ear-form.js';
import { headForm } from './head-form.js';

const BRIDGE = -7, // millimetres under the pupils, where a pair of glasses comes to rest
  OVER_EAR = [23, -5], // over the ear's middle and behind its root
  SINKS = 1, // how far it presses into the skin over the ear
  ROUND = 40;

let kept = null;
/**
 * The places on the sculpted head, in its millimetres: a person's own lie where their traits move these (head-traits.js).
 *
 * @returns {{ bridge: number[], ear: number[] }} The ear is the one at the person's left.
 */
export function seatsOf() {
  if (kept) return kept;
  const [y, z] = [EAR_AT[0] + OVER_EAR[0], EAR_AT[1] + OVER_EAR[1]];
  let [front, side] = [125, 110];
  for (let i = 0; i < ROUND; i++) {
    front -= headForm.distance(0, BRIDGE, front) * 0.8;
    side -= headForm.distance(side, y, z) * 0.8;
  }
  kept = { bridge: [0, BRIDGE, front], ear: [side - SINKS, y, z] };
  return kept;
}
