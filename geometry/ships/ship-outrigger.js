/**
 * A galley's outrigger: the long timber that runs outboard of her side over her oar ports, carried on brackets between the oars and
 * planked over, which her fighting men walk and which keeps another hull off her oars. Asked for by her spec's `outrigger`,
 * `[reach, height]`, metres out from her side and over the water. Bow to -z, the waterline at y 0, metres.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { TIMBER_MARKS, board, sweepTimber } from './ship-timber.js';

const RUN_OUT = 1.6, // metres over which each end of it closes with her side
  THICK = 0.06, // its planking
  POST = 0.5; // how high the rail along its edge stands

/**
 * Puts a galley's outrigger on both her sides.
 * @param {object} builder - The timber builder of her hull.
 * @param {object} spec - The vessel: `outrigger` and `oars` (see `oarPorts`), whose gaps its brackets stand in.
 * @param {object} lines - Her lines.
 */
export function buildOutrigger(builder, spec, lines) {
  if (!spec.outrigger || !spec.oars) return;
  const [reach, height] = spec.outrigger,
    { n, z: first, gap } = spec.oars,
    [from, to] = [first - gap * 0.5 - RUN_OUT, first + gap * (n - 0.5) + RUN_OUT],
    count = Math.ceil((to - from) / (gap || 1)),
    places = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count),
    wood = dim(C(spec.hull), 1.15),
    // `out` shares of the way out from her side, `up` metres over the outrigger's own height
    at = (side, z, out, up) => {
      const [x, y, along] = lines.frame(z, lines.uAt(z, height + up)),
        open = sstep(0, RUN_OUT, Math.min(z - from, to - z));
      return [side * (x + reach * out * open + 0.02), y, along];
    };
  for (const side of [1, -1]) {
    for (let i = 0; i < count; i++) {
      const [a, b] = [places[i], places[i + 1]],
        plate = up => [at(side, a, 0, up), at(side, a, 1, up), at(side, b, 1, up), at(side, b, 0, up)],
        marks = Array(4).fill(TIMBER_MARKS.along.z);
      board(builder, side > 0 ? plate(THICK).reverse() : plate(THICK), wood, marks);
      board(builder, side > 0 ? plate(0) : plate(0).reverse(), dim(wood, 0.6), marks);
    }
    sweepTimber(
      builder,
      places.map(z => at(side, z, 1, 0.02)),
      { breadth: 0.14, depth: 0.2, colour: dim(wood, 0.85) },
    );
    const railed = places.filter(z => Math.min(z - from, to - z) > RUN_OUT * 0.6);
    sweepTimber(
      builder,
      railed.map(z => over(at(side, z, 0.96, 0), POST)),
      { breadth: 0.07, depth: 0.07, colour: dim(wood, 0.9) },
    );
    for (const z of railed) {
      const foot = at(side, z, 0.96, 0);
      sweepTimber(builder, [foot, over(foot, POST)], { breadth: 0.06, depth: 0.06, colour: dim(wood, 0.85) });
    }
    // a bracket in the middle of every gap between two oars, and one beyond the first and the last
    for (let k = 0; k <= n; k++) {
      const z = clamp(first + gap * (k - 0.5), from, to);
      sweepTimber(builder, [at(side, z, 0, -0.55), at(side, z, 0.45, -0.3), at(side, z, 0.92, -0.05)], {
        breadth: 0.1,
        depth: 0.12,
        side: [0, 0, 1],
        colour: dim(wood, 0.75),
      });
    }
  }
}

const over = ([x, y, z], up) => [x, y + up, z];
