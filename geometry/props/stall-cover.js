/**
 * A market stall's night cover, by itself: a page lays it over stalls that its workers have built.
 *
 * ```js
 * stallCover(kit, mulberry32(3));
 * ```
 *
 * @level whole
 * @need a market stall that is shut for the night under a cloth
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C, stick } from '../builder/primitives.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';

const COVER = { hx: 1.3, hz: 0.64, top: 1.17, edge: 0.88, drop: 0.48 }; // metres: half the table's length and depth, the canvas's height over the goods and at the table's edge, how far it hangs
/**
 * The canvas a market stall's wares are covered with overnight, roped down over its table: it lies over the goods, falls to the table's
 * edges and hangs below them, deepest at the corners, in loose folds. Laid in the stall's own frame, its front to +z.
 *
 * @param {object} builders A house kit's builders.
 * @param {() => number} random Its random stream, from which its colour is taken.
 */
export function stallCover(builders, random) {
  const { hx, hz, top, edge, drop } = COVER,
    canvas = C(pickR(random, [0x9a917c, 0x8a8470, 0xa59a80]), 0.05, random),
    rope = [0.42, 0.36, 0.26],
    smooth = (a, b, t) => {
      const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
  surf(
    builders.cloth,
    26,
    12,
    (u, v) => {
      // the sheet as it would lie flat, wider than the table by the drop on every side: what lies past an edge hangs down
      const x = (u - 0.5) * 2 * (hx + drop),
        z = (v - 0.5) * 2 * (hz + drop),
        ox = Math.max(0, Math.abs(x) - hx),
        oz = Math.max(0, Math.abs(z) - hz),
        lumps = 0.05 * (0.5 + 0.5 * Math.cos(((x + 0.92) / 0.61) * Math.PI * 2)), // over the four lots of goods
        slope = Math.max(smooth(0.3, hz, Math.abs(z)), smooth(1.1, hx, Math.abs(x))),
        y = top + lumps * (1 - slope) - (top - edge) * slope - Math.hypot(ox, oz) * 0.96,
        fold = 0.025 * Math.sin(u * 47 + v * 9) * Math.min(1, (ox + oz) * 4);
      return [
        Math.sign(x) * (Math.min(Math.abs(x), hx) + ox * 0.08) + fold,
        y,
        Math.sign(z) * (Math.min(Math.abs(z), hz) + oz * 0.08) + fold,
      ];
    },
    canvas,
    { flip: true, back: dim(canvas, 0.45) },
  );
  // two ropes over it, tied under the table's edge
  for (const x of [-0.62, 0.62]) {
    const path = [
      [x, 0.5, hz + 0.05],
      [x, edge + 0.01, hz + 0.02],
      [x, top + 0.015, 0.3],
      [x, top + 0.015, -0.3],
      [x, edge + 0.01, -hz - 0.02],
      [x, 0.5, -hz - 0.05],
    ];
    for (let i = 1; i < path.length; i++) stick(builders.cloth, path[i - 1], path[i], 0.014, rope);
  }
}
