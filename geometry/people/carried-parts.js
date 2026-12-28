/**
 * What the things people carry are made of beside a loft: a ring of one, and a handle that goes through a hand.
 *
 * @level matter
 * @module
 */
import { stick } from '../builder/primitives.js';

/**
 * A ring of a thing's loft (figure-sculpt.js).
 *
 * @param {number} y Its height, metres.
 * @param {[number, number]} half Half its breadth and half its depth.
 * @param {[number, number]} middle Its middle beside the loft's own, across and ahead.
 * @param {number[]} shade Its colour.
 * @param {number} [bone=0] What moves it.
 * @returns {Array} The ring.
 */
export const ring = (y, half, middle, shade, bone = 0) => [y, ...half, ...middle, shade, bone];

/**
 * A handle: up from a thing's mouth to either side of the hand, through it and down again.
 *
 * @param {object} made The builder.
 * @param {object} o
 * @param {[number, number]} o.foot Across and up, metres: where it springs.
 * @param {[number, number]} o.hand And where the hand has it.
 * @param {number} o.half Half its span, along the way one goes.
 * @param {number} o.thick
 * @param {number[]} o.colour
 * @param {number} o.low Above 0 for one farther off.
 */
export function handle(made, { foot: [x0, y0], hand: [x1, y1], half, thick, colour, low }) {
  const steps = low ? 2 : 8,
    at = i => {
      const a = (Math.PI * i) / steps;
      return [x0 + (x1 - x0) * Math.sin(a) ** 0.7, y0 + (y1 - y0) * Math.sin(a) ** 0.7, Math.cos(a) * half];
    };
  for (let i = 0; i < steps; i++) stick(made, at(i), at(i + 1), thick, colour);
}
