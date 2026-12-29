/**
 * The rectangles a house with corners and wings is made of, the largest first: each is a hipped roof of its own, and where two lie over one another their slopes meet as the roofs of wings do.
 * What none of them covers is left for a small flat roof or a terrace. Worker-safe.
 *
 * ```js
 * const outline = [[0, 0], [0, 9], [5, 9], [5, 12], [14, 12], [14, 0]];
 * const roof = { kind: 'pitched', slope: 0.45, eave: 0.6, surface: 'pantiles', colour: 0xa9573c, parts: wingsOf(outline) }; // of a plan
 * ```
 *
 * @level matter
 * @need the hipped roofs of a house with wings and corners, from its outline alone
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const SAME = 0.35; // metres within which two corners lie on one line

// The way most of an outline's walls run, radians, a quarter turn being the same.
function mainWay(outline) {
  let [sin, cos] = [0, 0];
  outline.forEach(([bx, bz], i) => {
    const [ax, az] = outline.at(i - 1),
      long = Math.hypot(bx - ax, bz - az),
      turn = Math.atan2(bz - az, bx - ax) * 4;
    sin += Math.sin(turn) * long;
    cos += Math.cos(turn) * long;
  });
  return Math.atan2(sin, cos) / 4;
}

// Numbers that all but coincide as one, in order.
const lined = values =>
  [...values].sort((a, b) => a - b).reduce((lines, value) => (value - (lines.at(-1) ?? -Infinity) > SAME ? [...lines, value] : lines), []);

/**
 * @param {number[][]} outline `[x, z]`, metres; its walls mostly at right angles.
 * @param {object} [o]
 * @param {number} [o.most=3] How many at the most. @param {number} [o.least=0.07] The share of the house one must newly cover to be worth a roof.
 * @returns {number[][][]} Outlines of four corners, counter-clockwise from above as a plan's.
 */
export function wingsOf(outline, { most = 3, least = 0.07 } = {}) {
  const way = mainWay(outline),
    [cos, sin] = [Math.cos(way), Math.sin(way)],
    own = outline.map(([x, z]) => [x * cos + z * sin, z * cos - x * sin]),
    [us, vs] = [0, 1].map(k => lined(own.map(point => point[k]))),
    isIn = us.slice(1).map((u, i) => vs.slice(1).map((v, k) => insidePolygon(own, (us[i] + u) / 2, (vs[k] + v) / 2))),
    size = (i, k) => (us[i + 1] - us[i]) * (vs[k + 1] - vs[k]),
    covered = isIn.map(column => column.map(() => false)),
    whole = isIn.reduce((sum, column, i) => sum + column.reduce((part, is, k) => part + (is ? size(i, k) : 0), 0), 0),
    wings = [];
  // the largest that lies wholly within, counting what is new most
  const next = () => {
    let best = { worth: 0, fresh: 0 };
    for (let i0 = 0; i0 < isIn.length; i0++)
      for (let k0 = 0; k0 < vs.length - 1; k0++) {
        let k1 = vs.length - 1;
        for (let i1 = i0; i1 < isIn.length; i1++) {
          let k = k0;
          while (k < k1 && isIn[i1][k]) k++;
          k1 = k;
          if (k1 === k0) break;
          let [area, fresh] = [0, 0];
          for (let i = i0; i <= i1; i++)
            for (let j = k0; j < k1; j++) {
              area += size(i, j);
              if (!covered[i][j]) fresh += size(i, j);
            }
          const worth = fresh + area * 0.25;
          if (fresh > whole * least && worth > best.worth) best = { worth, fresh, i0, i1: i1 + 1, k0, k1 };
        }
      }
    return best;
  };
  while (wings.length < most) {
    const { fresh, i0, i1, k0, k1 } = next();
    if (!fresh) break;
    for (let i = i0; i < i1; i++) covered[i].fill(true, k0, k1);
    const corners = [[us[i0], vs[k0]], [us[i0], vs[k1]], [us[i1], vs[k1]], [us[i1], vs[k0]]]; // prettier-ignore
    wings.push(corners.map(([u, v]) => [u * cos - v * sin, u * sin + v * cos]));
  }
  return wings;
}
