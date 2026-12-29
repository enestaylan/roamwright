/**
 * A tapering piece of horn along a line, closed to a point: a horn, a blade of a crest, a spine.
 *
 * ```js
 * const skin = new GB();
 * taper(skin, { line: [[0, 0, 0], [0, 0.2, 0.05], [0, 0.3, 0.2]], rows: 6, sides: 6, thick: t => 0.03 * (1 - t), color: () => [0.4, 0.35, 0.3], tag: HORN, bone: 5 });
 * ```
 *
 * @level part
 * @need a horn, a spine or a tusk that tapers along a bent line
 * @module
 */
import { uniformSpline } from '../../math/plane/curve.js';
import { squareTo } from './creature-body.js';
import { cross, unit } from '../../math/numbers/vectors.js';

/** The tag of dry horn among the furred beasts': a dull gleam, no hair. */
const HORN = 1.15;
const LOOK = 0.02; // how far on along the line its way is read from

/**
 * Draws one, corner by corner, with a builder's `raw`.
 *
 * @param {{ raw: Function, tv: number }} draw What it is drawn with.
 * @param {object} o
 * @param {number[][]} o.line Its middle from the root to the point, [x, y, z].
 * @param {number} o.rows How many pieces it has along it. @param {number} o.sides And round it.
 * @param {(t: number) => number} o.thick Half its thickness at a share of its length.
 * @param {((t: number) => number) | null} [o.ridge] How far its surface stands out there, in shares of that.
 * @param {number} [o.flat=1] How thick it is from side to side, against from front to back.
 * @param {(t: number) => number[]} o.color Its linear colour there.
 * @param {number} o.tag What it is of. @param {number} o.bone What it follows.
 */
function taper(draw, { line, rows, sides, thick, ridge = null, flat = 1, color, tag, bone }) {
  const last = line.length - 1,
    at = t => {
      const s = Math.min(last - 1e-6, Math.max(0, t * last)),
        i = Math.floor(s),
        p = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(last, i + 2)]];
      return [0, 1, 2].map(c => uniformSpline(p[0][c], p[1][c], p[2][c], p[3][c], s - i));
    },
    ring = i => {
      const t = i / rows,
        middle = at(t),
        way = unit(at(Math.min(1, t + LOOK)).map((v, c) => v - at(Math.max(0, t - LOOK))[c])),
        ahead = squareTo([0, 0.2, 1], way),
        aside = cross(way, ahead),
        stands = ridge?.(t) ?? 0,
        r = thick(t) * (1 + stands),
        own = color(t).map(v => v * (1 + 1.6 * stands));
      return Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * Math.PI * 2,
          [cos, sin] = [Math.cos(a), Math.sin(a)];
        return [
          ...middle.map((v, c) => v + r * (ahead[c] * cos + aside[c] * sin * flat)),
          ...unit(ahead.map((v, c) => v * cos * flat + aside[c] * sin)),
          ...own,
        ];
      });
    };
  draw.tv = tag;
  let from = ring(0);
  for (let i = 1; i <= rows; i++) {
    const to = ring(i);
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides,
        corners = i === rows ? [from[j], from[n], to[j]] : [from[j], from[n], to[n], from[j], to[n], to[j]];
      for (const corner of corners) draw.raw(...corner, bone, bone, 1);
    }
    from = to;
  }
}

export { HORN, taper };
