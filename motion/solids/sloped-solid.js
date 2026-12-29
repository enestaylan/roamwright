/**
 * Solids whose head slopes: a pitched roof, a wedge, a chimney, a ramp of earth. Each is what lies under some planes within a convex outline, so that a hipped roof is one shape and a distance to it
 * a few multiplications; and many of them told as one, as a house is with all that stands on it.
 *
 * ```js
 * import { solidUnder, solidsTogether } from 'roamwright/motion/solids/sloped-solid.js';
 *
 * const outline = [[0, 0], [8, 0], [8, 6], [0, 6]], // a gable: up from one long side and from the other, a metre to two
 *   gable = solidUnder({ points: outline, y0: 5, slopes: [[0, 0.5, 5], [0, -0.5, 8]] }),
 *   flue = solidUnder({ points: [[1, 1], [2, 1], [2, 2], [1, 2]], y0: 5, y1: 8 }),
 *   roof = solidsTogether([gable, flue]);
 * console.log(roof.topAt(4, 3), roof.topAt(1.5, 1.5)); // 6.5 on the ridge, 8 on the chimney
 * console.log(roof.distance(4, 8.5, 3) < 2); // true
 * ```
 *
 * @level matter
 * @need roofs, chimneys and wedges that nobody flies through, cheaper than their faces
 * @module
 */
import { polygonArea } from '../../math/plane/polygon.js';

const GRAIN = 0.05; // metres over which the way out of one is felt

/**
 * What lies under some planes and one height, within an outline that bulges everywhere.
 *
 * @param {object} shape
 * @param {number[][]} shape.points The outline, `[x, z]` in metres, either way round, without a hollow.
 * @param {number} shape.y0 The height of its foot.
 * @param {number} [shape.y1] The height it nowhere rises over; without it the `slopes` alone end it.
 * @param {number[][]} [shape.slopes] Planes `[a, b, c]`: at a place it is no higher than a x + b z + c.
 * @returns {object} The solid, for `createKeepOut`, with `topAt(x, z)`: the height of its head there, -Infinity beside it. Its `distance` is exact over a face and a little short off a corner.
 * @throws {TypeError} For one that nothing ends above.
 */
export function solidUnder({ points, y0, y1 = Infinity, slopes = [] }) {
  const heightAt = (x, z) => {
      let high = y1;
      for (const [a, b, c] of slopes) high = Math.min(high, a * x + b * z + c);
      return high;
    },
    // the highest it can be: a head without a height of its own is highest somewhere on its ridges, and no higher than its lowest slope is at a corner
    most = Math.min(y1, ...slopes.map(([a, b, c]) => Math.max(...points.map(([x, z]) => a * x + b * z + c))));
  if (!Number.isFinite(most)) throw new TypeError('solidUnder: a solid needs `y1` or `slopes` to end it above');
  const turn = Math.sign(polygonArea(points)) || 1,
    count = points.length,
    sides = new Float64Array(count * 3),
    heads = new Float64Array(slopes.length * 4);
  points.forEach(([x, z], i) => {
    const [nextX, nextZ] = points[(i + 1) % count],
      long = Math.hypot(nextX - x, nextZ - z) || 1,
      outX = (-turn * (nextZ - z)) / long,
      outZ = (turn * (nextX - x)) / long;
    sides.set([outX, outZ, -(outX * x + outZ * z)], i * 3);
  });
  slopes.forEach(([a, b, c], i) => {
    const steep = 1 / Math.hypot(a, b, 1);
    heads.set([-a * steep, steep, -b * steep, -c * steep], i * 4);
  });
  const beside = (x, z) => {
      let out = -Infinity;
      for (let i = 0; i < sides.length; i += 3) out = Math.max(out, sides[i] * x + sides[i + 1] * z + sides[i + 2]);
      return out;
    },
    xs = points.map(([x]) => x),
    zs = points.map(([, z]) => z),
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return {
    distance(x, y, z) {
      let over = Math.max(y0 - y, y - y1);
      for (let i = 0; i < heads.length; i += 4) over = Math.max(over, heads[i] * x + heads[i + 1] * y + heads[i + 2] * z + heads[i + 3]);
      const out = beside(x, z);
      return out > 0 && over > 0 ? Math.hypot(out, over) : Math.max(out, over);
    },
    highest: most,
    topAt: (x, z) => (beside(x, z) <= 0 ? heightAt(x, z) : -Infinity),
    shutIn(x, y, z) {
      if (y <= y0 || beside(x, z) > 0) return -Infinity;
      const head = heightAt(x, z);
      return y < head ? head : -Infinity;
    },
    bounds: { x: (x0 + x1) / 2, y: (y0 + most) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0, most - y0) / 2 },
    grain: GRAIN,
  };
}

/**
 * Several solids as one: what stands near none of them is told so by one ball.
 *
 * @param {readonly object[]} parts Solids with `topAt` and `shutIn` (`solidUnder`, `solidPrism`).
 * @returns {object} The solid, for `createKeepOut`, with `topAt(x, z, limit)`: the highest head there that is not over `limit`, and its `parts`.
 */
export function solidsTogether(parts) {
  const reach = axis => [
      Math.min(...parts.map(({ bounds }) => bounds[axis] - bounds.r)),
      Math.max(...parts.map(({ bounds }) => bounds[axis] + bounds.r)),
    ],
    [x, y, z] = ['x', 'y', 'z'].map(axis => (reach(axis)[0] + reach(axis)[1]) / 2);
  return {
    parts,
    distance(px, py, pz) {
      let nearest = Infinity;
      for (const { distance, bounds } of parts) {
        // no nearer than its ball, once something nearer is known
        if (nearest < Infinity && Math.hypot(px - bounds.x, py - bounds.y, pz - bounds.z) - bounds.r > nearest) continue;
        nearest = Math.min(nearest, distance(px, py, pz));
      }
      return nearest;
    },
    topAt(px, pz, limit = Infinity) {
      let top = -Infinity;
      for (const part of parts) {
        const own = part.topAt(px, pz);
        if (own > top && own <= limit) top = own;
      }
      return top;
    },
    shutIn(px, py, pz) {
      let roof = -Infinity;
      for (const part of parts) roof = Math.max(roof, part.shutIn(px, py, pz));
      return roof;
    },
    bounds: { x, y, z, r: Math.max(...parts.map(({ bounds: b }) => Math.hypot(b.x - x, b.y - y, b.z - z) + b.r)) },
    grain: GRAIN,
  };
}
