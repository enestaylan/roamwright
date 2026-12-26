/**
 * A sheet of short sticks with knobs at their ends, thrown every way through the air: bones, splinters, spent arrows, a storm's
 * litter. One sheet is one geometry, to be drawn many times over, staggered, as it falls.
 *
 * ```js
 * const sheet = stickShower(mulberry32(4), { count: 60, size: [10, 6, 4], colour: () => [0.5, 0.45, 0.36] }); // drawn many times over, staggered
 * ```
 *
 * @level part
 * @need bones, splinters or spent arrows flying through the air
 * @module
 */

import { GB } from '../builder/builder.js';
import { defaultUnitShapes, stick, TRS } from '../builder/primitives.js';

const WHOLE_TURN = 6.28, // radians a stick is turned about the upright, at most
  HALF_TURN = 3.14; // and tipped

/**
 * Builds one sheet of sticks, about the middle of its foot.
 *
 * @param {() => number} random Gives the next number from 0 to 1 (`mulberry32`).
 * @param {object} options
 * @param {(i: number) => number[]} options.colour The linear colour of the stick numbered `i` (`C` of geometry/builder/primitives.js). It is
 * asked once a stick, and may draw from the same `random`.
 * @param {number} [options.count=320] How many sticks.
 * @param {[number, number, number]} [options.size] How wide, high and deep the sheet is, metres.
 * @param {[number, number]} [options.reach] The least length from a stick's middle to its end, and how much longer the longest is,
 * metres.
 * @param {number} [options.thick=0.032] A stick's radius, metres.
 * @param {[number, number, number]} [options.knob] The size of the lump at each end, metres.
 * @param {import('three').BufferGeometry} [options.lump] The unit shape of that lump: a stone unless given.
 * @returns {import('three').BufferGeometry} The sheet, coloured by vertex.
 */
export function stickShower(
  random,
  {
    colour,
    count = 320,
    size: [wide, high, deep] = [35, 21, 16],
    reach = [0.14, 0.17],
    thick = 0.032,
    knob = [0.111, 0.106, 0.083],
    lump = defaultUnitShapes().rock,
  },
) {
  const builder = new GB();
  for (let i = 0; i < count; i++) {
    const x = random() * wide - wide / 2,
      y = random() * high,
      z = random() * deep - deep / 2,
      turn = random() * WHOLE_TURN,
      tip = random() * HALF_TURN,
      half = reach[0] + reach[1] * random(),
      dx = half * Math.cos(turn) * Math.cos(tip),
      dy = half * Math.sin(tip),
      dz = half * Math.sin(turn) * Math.cos(tip),
      tone = colour(i);
    stick(builder, [x - dx, y - dy, z - dz], [x + dx, y + dy, z + dz], thick, tone);
    for (const end of [-1, 1]) builder.add(lump, tone, TRS(x + dx * end, y + dy * end, z + dz * end, ...knob, turn, tip));
  }
  return builder.build();
}
