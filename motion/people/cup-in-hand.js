/**
 * A cup in the hand: the fingers go round its side and it stands level, the thumb uppermost, as far as the wrist can turn. A hand that lies on a
 * table with a cup in it stands on its edge there, as high as the cup's foot needs. A fist closed with its back up, as a hand lies that holds
 * nothing, would have the cup stand on top of it.
 *
 * What a cup is, is told by whoever puts it into a hand ({@link cupTaken}); lengths are metres in the world.
 *
 * ```js
 * cupTaken(actor, false, 0.05); // in the right hand, its foot 5 cm under the grip
 * const share = cupShare(actor, false);
 * ```
 *
 * @level part
 * @need somebody who holds a cup level and sets it down on a table
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { levelHand } from './hand-level.js';

const WRIST_BENDS = 0.7, // radians, the most a wrist bends to keep a cup level
  COMES = 4; // times a second: a hand has gone over to holding a cup in a quarter of one

const indexOf = left => (left ? 0 : 1);

/**
 * Tells a figure that one of its hands holds a cup, or no longer does.
 * @param {object} a - The figure (figure-pose.js).
 * @param {boolean} left - Which hand.
 * @param {number|null} foot - How far under the middle of the hand's grip the cup's foot is; null for none.
 * @returns {void}
 */
function cupTaken(a, left, foot) {
  if (foot === null && !a.cups) return;
  const hand = ((a.cups ??= [null, null])[indexOf(left)] ??= { foot: 0, held: false, share: 0 });
  hand.held = foot !== null;
  if (hand.held) hand.foot = foot;
}

/**
 * How far over a table's top the hand's middle must be for the cup in it to stand there: 0 without one.
 * @param {object} a
 * @param {boolean} left
 * @returns {number}
 */
function cupStands(a, left) {
  const hand = a.cups?.[indexOf(left)];
  return hand?.held ? hand.foot : 0;
}

/**
 * How far a hand has gone over to holding a cup, 0 to 1.
 * @param {object} a
 * @param {boolean} left
 * @returns {number}
 */
const cupShare = (a, left) => a.cups?.[indexOf(left)]?.share ?? 0;

/**
 * Brings the hands of a figure that hold cups level, once its arms are where the frame has them.
 * @param {object} a
 * @param {number} dt - Seconds since this was last done; 0 to do it again in the same frame.
 * @returns {void}
 */
function levelCups(a, dt) {
  if (!a.cups) return;
  for (const left of [true, false]) {
    const hand = a.cups[indexOf(left)],
      wrist = left ? a.handL : a.handR;
    if (!hand || !wrist) continue;
    hand.share = clamp(hand.share + (hand.held ? 1 : -1) * dt * COMES, 0, 1);
    if (hand.share > 0) levelHand(left ? a.foreL : a.foreR, wrist, 'thumb', hand.share, WRIST_BENDS);
    else if (!hand.held && dt) {
      wrist.rotation.z = 0; // the other two are posed anew each frame
      a.cups[indexOf(left)] = null;
    }
  }
}

export { cupShare, cupStands, cupTaken, levelCups };
