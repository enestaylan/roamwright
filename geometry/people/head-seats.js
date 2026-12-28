/**
 * Where on a head the things lie that are worn on it: the bridge of the nose, and the root of an ear, over which the arm of a pair of glasses goes, and
 * the skull behind it, along which the arm ends.
 *
 * @level part
 * @module
 */
import { EAR_AT } from './ear-form.js';
import { headForm } from './head-form.js';

const BRIDGE = -7, // millimetres under the pupils, where a pair of glasses comes to rest
  OVER_EAR = [25, -5], // over the ear's middle and behind its root
  BEHIND = [14, -20], // where the arm lies on the skull behind the ear,
  TIP = [-15, -23], //   and where it ends
  SINKS = 2.3, // how far it presses into the skin over the ear and under it, where the ear lies close,
  LIES = 0.8, //   and how far off the skull its middle runs at the end
  ROUND = 40;

let kept = null;
/**
 * The places on the sculpted head, in its millimetres: a person's own lie where their traits move these (head-traits.js).
 *
 * @returns {{ bridge: number[], ear: number[], behind: number[], tip: number[] }} The ear is the one at the person's left.
 */
export function seatsOf() {
  if (kept) return kept;
  const beside = ([up, forward], off) => {
    const [y, z] = [EAR_AT[0] + up, EAR_AT[1] + forward];
    let side = 110;
    for (let i = 0; i < ROUND; i++) side -= headForm.distance(side, y, z) * 0.8;
    return [side + off, y, z];
  };
  let front = 125;
  for (let i = 0; i < ROUND; i++) front -= headForm.distance(0, BRIDGE, front) * 0.8;
  kept = { bridge: [0, BRIDGE, front], ear: beside(OVER_EAR, -SINKS), behind: beside(BEHIND, -SINKS), tip: beside(TIP, LIES) };
  return kept;
}
