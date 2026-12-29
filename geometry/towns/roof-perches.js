/**
 * Where birds stand on the roofs of a town: along the edge of a flat one, on the ridge and the chimneys of a pitched one, as places for the `perches` of `createBirdFlock`
 * (rendering/animals/bird-flock.js). Worker-safe.
 *
 * ```js
 * import { perchesOnRoofs } from 'roamwright/geometry/towns/roof-perches.js';
 *
 * const house = { footprint: [[0, 0], [12, 0], [12, -14], [0, -14]], height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } },
 *   places = perchesOnRoofs([house], { often: 1, together: 4 });
 * console.log(places.length, places.every(({ y }) => y > 13)); // 4 true: on the ridge
 * ```
 *
 * @level whole
 * @need gulls, pigeons or crows that stand on the roofs of a town
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { solidUnder } from '../../motion/solids/sloped-solid.js';
import { solidsOfHouse } from './city-solids.js';

const EDGE = 0.12, // metres in from a roof's edge
  APART = [0.5, 1.4]; // from one bird to the next, at least and at most

/**
 * Places on the roofs.
 *
 * @param {import('./city-building.js').HouseSpec[]} houses The houses, as `buildHouse` takes them.
 * @param {object} [options]
 * @param {number} [options.often=0.3] The share of the houses with birds on them.
 * @param {number} [options.together=5] How many stand on one at most.
 * @param {number} [options.seed=0] Another number, other houses and places.
 * @returns {{ x: number, y: number, z: number, yaw: number }[]} Metres in the world, and the way each looks, radians from +z towards +x: most out over the street.
 */
export function perchesOnRoofs(houses, { often = 0.3, together = 5, seed = 0 } = {}) {
  const hash = createHash(seed + 31),
    places = [];
  houses.forEach((house, i) => {
    if (hash(i, 1, 1) >= often) return;
    const top = solidsOfHouse(house).at(-1),
      parts = top.over.map(solidUnder),
      line = ridgeOf(top.over) ?? edgeOf(top.points, Math.floor(hash(i, 2, 1) * top.points.length)),
      count = 1 + Math.floor(hash(i, 3, 1) * together);
    let along = line.long * hash(i, 4, 1) * 0.7;
    for (let k = 0; k < count && along < line.long - 0.2; k++) {
      const [x, z] = [line.from[0] + line.way[0] * along, line.from[1] + line.way[1] * along],
        y = Math.max(top.y1, ...parts.map(part => part.topAt(x, z)));
      places.push({
        x,
        y,
        z,
        yaw: Math.atan2(line.out[0], line.out[1]) + (hash(i, k, 5) - 0.5) * 2.2 + (hash(i, k, 6) < 0.25 ? Math.PI : 0),
      });
      along += APART[0] + (APART[1] - APART[0]) * hash(i, k, 7);
    }
  });
  return places;
}

// The line of the longest bar that lies level and is higher than all others: a ridge, with its tiles on it.
function ridgeOf(shapes) {
  let best = null;
  for (const { points, slopes } of shapes) {
    if (slopes?.length !== 1 || points.length !== 4 || Math.hypot(slopes[0][0], slopes[0][1]) > 1e-3) continue;
    const [a, b, , d] = points,
      from = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2],
      [dx, dz] = [b[0] - a[0], b[1] - a[1]],
      long = Math.hypot(dx, dz);
    if (long > 1 && slopes[0][2] > (best?.high ?? -Infinity))
      best = { high: slopes[0][2], from, long, way: [dx / long, dz / long], out: [-dz / long, dx / long] };
  }
  return best;
}

function edgeOf(outline, i) {
  const [from, to] = [outline[i], outline[(i + 1) % outline.length]],
    [dx, dz] = [to[0] - from[0], to[1] - from[1]],
    long = Math.hypot(dx, dz) || 1,
    [way, out] = [
      [dx / long, dz / long],
      [-dz / long, dx / long],
    ];
  return { from: [from[0] - out[0] * EDGE, from[1] - out[1] * EDGE], long, way, out };
}
