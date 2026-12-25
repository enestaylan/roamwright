/**
 * A hole blown in the front of a house, to stand against the wall it broke: the dark of the rooms behind, torn courses of stone round its edge,
 * and a floor cut off half way up with its joists sticking out.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { breachedWall } from 'roamwright/geometry/towns/breached-wall.js';
 *
 * breachedWall(into, { random: mulberry32(67) });
 * ```
 *
 * @level part
 * @need a house struck by a siege engine, a mine or a spell
 * @module
 */
import { C, stick } from '../builder/primitives.js';

const TORN = 0.42; // metres between two stones of a torn edge

/**
 * Builds it: the wall's face is at z 0, the hole's middle at the origin.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {object} hole
 * @param {number} [hole.half=3.1] - Half its width at the middle, metres.
 * @param {number} [hole.rows=6] - Courses of stone from its middle to its top, and as many down.
 * @param {number} [hole.course=0.46] - A course's height, metres.
 * @param {number} [hole.stone=0x8d7f6c] - The wall's colour, as 0xrrggbb.
 * @param {number} [hole.within=0x0d0a08] - The dark behind.
 * @param {{ joists: number, color: number, wood: number } | null} [hole.floor] - The floor cut off at its middle: how many joists, the boards'
 *   colour and theirs; six of brown wood unless given, and `null` for a hole with no floor in it.
 * @param {() => number} hole.random - Numbers from 0 to 1.
 */
export function breachedWall(
  builder,
  {
    half = 3.1,
    rows = 6,
    course = 0.46,
    stone = 0x8d7f6c,
    within = 0x0d0a08,
    floor = { joists: 6, color: 0x5d5143, wood: 0x3b2a1c },
    random,
  },
) {
  const edgeAt = row => half * Math.sqrt(1 - ((row + 0.3) / (rows + 0.8)) ** 2) * (0.86 + random() * 0.24),
    shade = () => C(stone, 0.16, random);
  for (let row = -rows; row <= rows; row++) {
    const y = row * course,
      left = -edgeAt(row),
      right = edgeAt(row);
    builder.box((left + right) / 2, y, 0.1, right - left, course + 0.01, 0.5, C(within));
    for (const [edge, out] of [
      [left, -1],
      [right, 1],
    ])
      for (let i = 0; i < 2; i++) {
        const wide = 0.34 + random() * 0.4,
          tall = course * (0.8 + random() * 0.3);
        builder.box(edge + out * (i * TORN - 0.05), y + 0.02, 0.12, wide, tall, 0.6 - i * 0.16, shade());
      }
    if (Math.abs(row) !== rows) continue;
    for (let x = left; x < right; x += 0.45)
      builder.box(x, y + Math.sign(row) * course * 0.7, 0.12, TORN, course * (0.6 + random() * 0.6), 0.58, shade());
  }
  if (!floor) return;
  const wide = half * 1.613,
    apart = (wide * 0.86) / Math.max(1, floor.joists - 1);
  builder.box(0.2, -0.1, 0.2, wide, 0.2, 0.56, C(floor.color));
  for (let i = 0; i < floor.joists; i++) {
    const x = -wide * 0.42 + i * apart + random() * 0.2,
      end = [x + (random() - 0.5) * 0.3, -0.12 - random() * 0.3, 0.75 + random() * 0.5];
    stick(builder, [x, -0.02, 0.3], end, 0.15, C(floor.wood, 0.2, random));
  }
}
