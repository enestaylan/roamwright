/**
 * Ways in the frame of a beast's head, which is tilted by its slope and set on its neck.
 *
 * @level part
 * @module
 */
import { unit } from '../../math/numbers/vectors.js';

/**
 * Turns directions of the head's own frame into the body's.
 *
 * @param {(x: number, up: number, along: number) => number[]} head Where a point of the head is on the body (`beastHeadFrame`).
 * @returns {(x: number, up: number, along: number) => number[]} Gives the unit direction [x, y, z] on the body of one told across, up and along the head.
 */
export function wayOn(head) {
  const middle = head(0, 0, 0);
  return (x, up, along) => unit(head(x, up, along).map((part, axis) => part - middle[axis]));
}
