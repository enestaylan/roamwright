/**
 * Groves, individual trees, clipped hedges and mixed planting along building walls.
 *
 * ```js
 * import { plantedBeds } from 'roamwright/geometry/land/planted-beds.js';
 * const shrubs = plantedBeds({ hedges: [{ kind:'privet', every:0.7, size:0.6, line:[[0,0],[8,0]] }] });
 * ```
 *
 * @level place
 * @need groves, individual trees, clipped hedges and mixed planting along building walls
 * @module
 */
import { PointBuckets } from '../ground/point-buckets.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
const spanOf = (points, axis) => [Math.min(...points.map(point => point[axis])), Math.max(...points.map(point => point[axis]))];
/**
 * Scatters trees first, then places shrubs in clumps and hedges. Lines and areas are lists of [x, z] pairs.
 * @param {object} o
 * @param {object[]} [o.groves] Rows of area, kinds, apart, size range and optional share.
 * @param {object[]} [o.singles] Fixed trees with at, kind and size.
 * @param {object[]} [o.hedges] Rows of line, kind, every and size.
 * @param {object[]} [o.houses] Outlines to plant beside, in their own frames.
 * @param {Function} [o.place] Maps a plan and local pair to world coordinates. Omit for world outlines.
 * @param {Function} [o.isClear] Tests x, z and clearances from house, road and way.
 * @param {number} [o.spacing=2.6] Minimum spacing of scattered trunks in metres.
 * @param {number} [o.seed=1] Planting seed.
 * @param {string} [o.low] First shrub kind. @param {string} [o.tall] Second shrub kind. @param {number} [o.share=0.4] Share of the first.
 * @returns {object[]} Rows of kind, x, z and size.
 */
export function plantedBeds({
  groves = [],
  singles = [],
  hedges = [],
  houses = [],
  place = (_, point) => point,
  isClear = () => true,
  spacing = 2.6,
  seed = 1,
  low = 'juniper',
  tall = 'privet',
  share = 0.4,
} = {}) {
  const random = mulberry32(seed),
    trees = [],
    planted = new PointBuckets(trees, 4),
    bushes = [];
  for (const {
    area: points,
    kinds,
    apart,
    size: [least, most],
    share: density = 0.92,
  } of groves) {
    const [[x0, x1], [z0, z1]] = [spanOf(points, 0), spanOf(points, 1)];
    if (!(apart > 0)) throw new RangeError('Grove spacing must be positive');
    for (let i = 0, z = z0; z < z1; z += apart * 0.87, i++)
      for (let x = x0 + (i % 2) * apart * 0.5; x < x1; x += apart) {
        const [px, pz] = [x + (random() - 0.5) * apart * 0.6, z + (random() - 0.5) * apart * 0.6],
          kind = kinds[Math.floor(random() * kinds.length)],
          size = least + (most - least) * random(),
          isTaken = random() < density;
        // a crown needs more room before a wall than a young tree's
        if (!isTaken || !insidePolygon(points, px, pz) || !isClear(px, pz, { house: 1.6 + size * 1.9, road: 1, way: 1.1 })) continue;
        if (planted.some(px, pz, spacing, tree => Math.hypot(tree.x - px, tree.z - pz) < spacing)) continue;
        trees.push({ kind, x: px, z: pz, size });
      }
  }
  for (const { at, ...tree } of singles) trees.push(...at.map(([x, z]) => ({ ...tree, x, z })));
  // junipers and box at the feet of the walls, with gaps
  for (const plan of houses)
    plan.outline.forEach((from, i, all) => {
      const to = all[(i + 1) % all.length],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [ux, uz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      for (let u = 0.9; u < long - 0.8; u += 1.15 + random() * 0.5) {
        const isGap = Math.sin(u * 0.55 + i * 2.1) > 0.45, // in clumps
          size = 0.3 + random() * 0.4,
          out = 1.05 + random() * 0.35,
          [x, z] = place(plan, [from[0] + ux * u - uz * out, from[1] + uz * u + ux * out]);
        if (!isGap && isClear(x, z, { house: 0.35, road: 0.3, way: 0.5 })) bushes.push({ kind: random() < share ? low : tall, x, z, size });
      }
    }); // prettier-ignore
  for (const { kind, every, size, line: points } of hedges) {
    if (!(every > 0)) throw new RangeError('Hedge spacing must be positive');
    points.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = points[i],
        many = Math.round(Math.hypot(bx - ax, bz - az) / every);
      for (let k = 0; k < many; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many];
        if (isClear(x, z, { house: 0.4, road: 0.3, way: 0.3 })) bushes.push({ kind, x, z, size: size * (0.92 + 0.16 * random()) });
      }
    });
  }
  return [...trees, ...bushes];
}
