/**
 * What bars people's way, as the round `blocks` that ways on foot are laid round (foot-net.js): posts, walls and rails told as the prisms of a house or of what stands round it, and as the boxes of
 * a flight's rails.
 *
 * ```js
 * const blocks = blocksOf(
 *   [
 *     { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 0, y1: 1.1 }, // a wall of 6 m
 *     ...layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 8, z1: 8 }, areas: [], flights: [{ from: [2, 5], to: [2, 2], y0: 0, y1: 0.9, width: 5, steps: 6, rail: { at: [0.5] } }] }).solids,
 *   ],
 *   { heightAt: () => 0 },
 * ); // `blocks` of `createPlacePeople`
 * const heightAt = heightOnFloors(() => 0, [{ points: [[0, 5], [0, 8], [4, 8], [4, 5]], y0: -0.2, y1: 0.8, floor: true }]); // over a landing before a door: 0.8 at 2, 6
 * ```
 *
 * @level part
 * @need people who go round posts, walls, rails and benches
 * @module
 */
import { cellKey } from '../../math/plane/cell-key.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const LOW = 0.25, // how low what one steps over is, metres,
  HIGH = 1.9, // and how high what one walks under,
  BROAD = 3, // from which breadth on only its sides are told, metres
  APART = 0.4, // from one round of a wall to the next
  CELL = 8; // to a side of the squares the floors are filed in

const cornersOf = ({ points, x, z, hx, hz, rot = 0 }) => {
  if (points) return points;
  const [cos, sin] = [Math.cos(rot), Math.sin(rot)];
  return [[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]); // prettier-ignore
};

/**
 * @param {object[]} solids Prisms, `{ points, y0, y1, floor }`, `points` of `[x, z]`, or boxes, `{ x, z, hx, hz, rot }`, as `createSpaces().addSolids` takes them; what says no height bars the way at any.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres: a roof overhead bars nobody's way, nor does a floor: that is stood on (`heightOnFloors`).
 * @param {number} [o.room=0.28] Metres kept from it, half somebody's breadth.
 * @returns {{ x: number, z: number, r: number }[]} One for a post, a row of them along what is longer, and along each side of what is broad.
 */
export function blocksOf(solids, { heightAt, room = 0.28 }) {
  return solids.flatMap(solid => {
    const corners = cornersOf(solid),
      { x, z, ax, az, long, wide } = spanOf(corners),
      ground = heightAt(x, z);
    if (solid.floor || solid.y1 < ground + LOW || solid.y0 > ground + HIGH) return [];
    if (wide > BROAD) return corners.flatMap((from, i) => rowOf(from, corners[(i + 1) % corners.length], room));
    const end = (long - wide) / 2;
    if (end < 0.05) return [{ x, z, r: Math.hypot(long, wide) / 2 + room }];
    return rowOf([x - ax * end, z - az * end], [x + ax * end, z + az * end], wide / 2 + room);
  });
}
// The rounds from one place to another, both ends in.
function rowOf([ax, az], [bx, bz], r) {
  const many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / APART));
  return Array.from({ length: many + 1 }, (_, n) => ({ x: ax + ((bx - ax) * n) / many, z: az + ((bz - az) * n) / many, r }));
}
// The middle of an outline, the way its longest side goes, and how far it reaches along that and across.
function spanOf(corners) {
  let [ax, az, most] = [1, 0, 0];
  corners.forEach(([x0, z0], i) => {
    const [x1, z1] = corners[(i + 1) % corners.length],
      side = Math.hypot(x1 - x0, z1 - z0);
    if (side > most) [ax, az, most] = [(x1 - x0) / side, (z1 - z0) / side, side];
  });
  const along = corners.map(([x, z]) => x * ax + z * az),
    across = corners.map(([x, z]) => z * ax - x * az),
    [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)],
    [a, c] = [(a0 + a1) / 2, (c0 + c1) / 2];
  return { x: a * ax - c * az, z: a * az + c * ax, ax, az, long: a1 - a0, wide: c1 - c0 };
}

/**
 * The height one stands at where floors lie over the ground: a landing before a door, a deck. One walks under a floor that is high enough; a way that leads under a lower one ends before it (`waysOnFoot`, foot-net.js).
 *
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @param {{ points: number[][], y0: number, y1: number, floor?: boolean }[]} solids Prisms; those that say `floor` are stood on, the others are left out.
 * @returns {(x: number, z: number) => number}
 */
export function heightOnFloors(heightAt, solids) {
  const floors = solids
      .filter(({ floor }) => floor)
      .map(({ points, y0, y1 }) => {
        const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
        return { points, y0, y1, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
      }),
    cells = new Map(); // which floors lie over a square
  for (const floor of floors)
    for (let i = Math.floor(floor.x0 / CELL); i <= Math.floor(floor.x1 / CELL); i++)
      for (let k = Math.floor(floor.z0 / CELL); k <= Math.floor(floor.z1 / CELL); k++) {
        const key = cellKey(i, k);
        if (cells.has(key)) cells.get(key).push(floor);
        else cells.set(key, [floor]);
      }
  return (x, z) => {
    const ground = heightAt(x, z);
    let high = ground;
    for (const { points, y0, y1, x0, x1, z0, z1 } of cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [])
      if (y1 > high && y0 < ground + HIGH && x >= x0 && x <= x1 && z >= z0 && z <= z1 && insidePolygon(points, x, z)) high = y1;
    return high;
  };
}
