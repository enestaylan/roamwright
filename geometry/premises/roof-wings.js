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
    [across, down] = [0, 1].map(k => lined(own.map(point => point[k]))),
    isIn = across.slice(1).map((u, i) => down.slice(1).map((v, k) => insidePolygon(own, (across[i] + u) / 2, (down[k] + v) / 2))),
    size = (i, k) => (across[i + 1] - across[i]) * (down[k + 1] - down[k]),
    covered = isIn.map(column => column.map(() => false)),
    whole = isIn.reduce((sum, column, i) => sum + column.reduce((part, is, k) => part + (is ? size(i, k) : 0), 0), 0),
    wings = [];
  // the largest that lies wholly within, counting what is new most
  const next = () => {
    let best = { worth: 0, fresh: 0 };
    for (let fromU = 0; fromU < isIn.length; fromU++)
      for (let fromV = 0; fromV < down.length - 1; fromV++) {
        let toV = down.length - 1;
        for (let toU = fromU; toU < isIn.length; toU++) {
          let k = fromV;
          while (k < toV && isIn[toU][k]) k++;
          toV = k;
          if (toV === fromV) break;
          let [area, fresh] = [0, 0];
          for (let i = fromU; i <= toU; i++)
            for (let j = fromV; j < toV; j++) {
              area += size(i, j);
              if (!covered[i][j]) fresh += size(i, j);
            }
          const worth = fresh + area * 0.25;
          if (fresh > whole * least && worth > best.worth) best = { worth, fresh, fromU, toU: toU + 1, fromV, toV };
        }
      }
    return best;
  };
  while (wings.length < most) {
    const { fresh, fromU, toU, fromV, toV } = next();
    if (!fresh) break;
    for (let i = fromU; i < toU; i++) covered[i].fill(true, fromV, toV);
    const corners = [[across[fromU], down[fromV]], [across[fromU], down[toV]], [across[toU], down[toV]], [across[toU], down[fromV]]]; // prettier-ignore
    wings.push(corners.map(([u, v]) => [u * cos - v * sin, u * sin + v * cos]));
  }
  return wings;
}
