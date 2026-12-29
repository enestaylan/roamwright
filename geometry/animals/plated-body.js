/**
 * A body in rings, as an insect's hind body, a centipede or a prawn has: a row of plates along a path, each a shell of its own whose hinder rim stands over
 * the root of the next, so that light and shadow fall between them and the body can bend.
 *
 * ```js
 * const skin = new HideBuilder(),
 *   path = [[0, 0.1, 0.5, 0.05, 0.04, 0.03], [0, 0.12, 0, 0.12, 0.09, 0.06], [0, 0.1, -0.5, 0.04, 0.03, 0.02]];
 * platedBody(skin, path, { plates: 9, color: (plate, a, t) => [0.1 * plateShade(t), 0.05, 0.03], hide: (plate, a, t) => [t, a, HIDE.chitin, 0.3] });
 * ```
 *
 * @level part
 * @need a body in rings, as a beetle, a centipede or a shrimp has it
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { eased } from './hide-builder.js';

const FINE = 8; // samples to a span of the path
// A plate from its root to its rim: how far along it, how wide as a share of the body there, and how much of its flare it has
const PROFILE = [
    [-0.12, 0.8, 0],
    [0.03, 0.93, 0],
    [0.2, 1, 0.1],
    [0.6, 1, 0.45],
    [0.93, 1, 1],
    [1.02, 0.985, 0.92],
    [1.0, 0.88, 0.4],
  ],
  PLAIN = [
    [-0.05, 0.93, 0],
    [1, 1, 1],
  ];

// The body at a share of its path's length.
function pathOf(stations) {
  const line = eased(stations, FINE),
    far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(...[0, 1, 2].map(c => line[i][c] - line[i - 1][c])));
  return share => {
    const to = clamp(share, 0, 1) * far.at(-1);
    let i = 0;
    while (i < line.length - 2 && far[i + 1] < to) i++;
    const t = (to - far[i]) / Math.max(far[i + 1] - far[i], 1e-9);
    return line[i].map((v, c) => lerp(v, line[i + 1][c], t));
  };
}

/**
 * Draws the plates into a skin.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {number[][]} stations The body's path, from the end whose plates lie over the others: [x, y, z, half-width, half-height above, half-height below].
 * @param {object} o
 * @param {number | number[]} o.plates How many, all as long, or how long each is against the others.
 * @param {number} [o.flare=0.08] How far a rim stands out over the next plate, as a share of the body's breadth.
 * @param {(plate: number, a: number, t: number) => number} [o.ridge] A share the breadth is changed by round it: a keel, a row of knobs. `a` is 0 at the
 *   right, a quarter at the back and three quarters at the belly; `t` 0 at a plate's root and 1 at its rim.
 * @param {number} [o.sides=14] Points round it.
 * @param {boolean} [o.plain=false] One face from root to rim, for a body far off.
 * @param {number} [o.square] As a loft's.
 * @param {(plate: number, a: number, t: number, at: number[]) => number[]} o.color Linear colour.
 * @param {(plate: number, a: number, t: number, at: number[]) => number[]} o.hide The chart (geometry/animals/hide-tags.js).
 * @param {(plate: number, t: number) => number[]} [o.bones] The bones a ring of points follows.
 * @returns {{ at: number[], along: number }[]} Where each plate begins, a station of the path, and its share of the path.
 */
export function platedBody(builder, stations, { plates, flare = 0.08, ridge, sides = 14, plain = false, square, color, hide, bones }) {
  const body = pathOf(stations),
    lengths = typeof plates === 'number' ? Array(plates).fill(1) : plates,
    whole = lengths.reduce((sum, long) => sum + long, 0),
    profile = plain ? PLAIN : PROFILE,
    roots = [];
  let from = 0;
  lengths.forEach((long, plate) => {
    const to = from + long / whole,
      rows = profile.map(([t, wide, out]) => {
        const row = body(lerp(from, to, t)),
          size = wide + flare * out;
        return [row[0], row[1], row[2], row[3] * size, row[4] * size, (row[5] ?? row[4]) * lerp(1, size, 0.7)];
      }),
      shareAt = u => clamp(profile[Math.round(u * (profile.length - 1))][0], 0, 1);
    roots.push({ at: body(from), along: from });
    builder.loft(rows, {
      steps: 1,
      sides,
      square,
      caps: false,
      swell: ridge && ((_, a, u) => ridge(plate, a, shareAt(u))),
      color: (u, a, at) => color(plate, a, shareAt(u), at),
      hide: (u, a, at) => hide(plate, a, shareAt(u), at),
      bones: bones && (u => bones(plate, shareAt(u))),
    });
    from = to;
  });
  return roots;
}

/**
 * How dark a plate is from its root to its rim: sunk in shadow at the root, worn pale along the rim, with a dark line at its very edge.
 *
 * @param {number} t 0 at the root and 1 at the rim.
 * @returns {number} A share of its colour.
 */
export const plateShade = t => lerp(0.42, 1, sstep(0, 0.3, t)) * lerp(1, 1.3, sstep(0.55, 0.86, t)) * lerp(1, 0.5, sstep(0.9, 0.98, t));
