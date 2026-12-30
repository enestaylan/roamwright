/**
 * What keeps off the roads: a path stops at a kerb and goes on from the other, a flight of steps drawn over a road is cut there or moved off it whole, and a tree's bed lies
 * wholly in a yard or not in it at all. Whether a place is on a road is asked of a function, as `coveredBy` (road-surface.js) makes one.
 *
 * ```js
 * import { coveredBy, roadSurface } from 'roamwright/geometry/ground/road-surface.js';
 * import { kerbOpenings, besideRoads, movedOffRoads, stopsAtKerbs, wholeBeside } from 'roamwright/geometry/ground/beside-roads.js';
 *
 * const isOnRoad = coveredBy(roadSurface({ roads: [{ line: [[-30, 0], [30, 0]], width: 6 }] }).kerbs);
 * stopsAtKerbs([[0, -10], [0, 10]], isOnRoad).map(({ at }) => at); // [[0, -10], [0, -3.5], [0, 3.5], [0, 10]]
 * besideRoads([[0, -10], [0, 0], [0, 10]], isOnRoad).length; // 2: steps down to the road, and steps on from it
 * movedOffRoads([[0, 0, 0], [0, 1, 6]], isOnRoad); // the same steps, begun behind the kerb
 * wholeBeside([12, 2.8], [0, 1], { isOn: isOnRoad, half: 0.6 }); // a tree's bed, moved on until it clears the kerb
 * kerbOpenings({ line:[[0,0],[0,28]], width:4 }, isOnRoad); // pavement cut where a side street meets the road
 * ```
 *
 * @level part
 * @need steps, paths and trees' beds that end at the kerb of a road and never lie on it
 * @module
 */
const STEP = 0.5, // metres between two places at which a line is asked for
  BEHIND = 0.3; // metres past the kerb at which something moved comes to lie

const middleOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/**
 * The corners of a line, and between them the last place before each road it comes to and the first after it.
 *
 * @param {number[][]} line `[x, z]` points.
 * @param {(x: number, z: number) => boolean} isOn Whether a place is on a road.
 * @returns {{ at: number[], isOff: boolean, isCorner: boolean, isLast: boolean }[]} `isLast` where a road begins or ends right beside it.
 */
export function stopsAtKerbs(line, isOn) {
  const places = line.flatMap(([bx, bz], i) => {
      if (!i) return [{ at: [bx, bz], isCorner: true }];
      const [ax, az] = line[i - 1],
        count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
      return Array.from({ length: count }, (_, k) => {
        const share = (k + 1) / count;
        return { at: [ax + (bx - ax) * share, az + (bz - az) * share], isCorner: k + 1 === count };
      });
    }),
    isOff = places.map(({ at }) => !isOn(...at));
  return places
    .map((place, i) => ({ ...place, isOff: isOff[i], isLast: isOff[i] && (isOff[i - 1] === false || isOff[i + 1] === false) }))
    .filter(({ isCorner, isLast }) => isCorner || isLast);
}

/**
 * A line as what is left of it beside the roads it crosses.
 *
 * @param {number[][]} line `[x, z]` points.
 * @param {(x: number, z: number) => boolean} isOn Whether a place is on a road.
 * @returns {number[][][] | null} Its parts; null where it crosses none. A straight one that only begins or ends on a road is left whole, for {@link movedOffRoads}.
 */
export function besideRoads(line, isOn) {
  const places = stopsAtKerbs(line, isOn),
    isOff = places.map(place => place.isOff);
  if (!places.some(({ isLast }) => isLast) || (line.length === 2 && isOff[0] !== isOff.at(-1))) return null;
  const parts = [];
  places.forEach(({ at, isLast }, i) => {
    if (!isOff[i]) return;
    // from one kerb to the next one lies the road, corner or none
    if (!isOff[i - 1] || (isLast && places[i - 1].isLast && isOn(...middleOf(at, places[i - 1].at)))) parts.push([]);
    parts.at(-1).push(at);
  });
  return parts.filter(part => part.length > 1);
}

/**
 * A straight flight drawn from the middle of a road, moved off it whole along its own way, with all its steps.
 *
 * @param {number[][]} line `[x, y, z]` points.
 * @param {(x: number, z: number) => boolean} isOn Whether a place is on a road.
 * @param {number} [most=4] Metres it is moved at the most.
 * @param {number} [minRun] If the treads fit in this length, keep the end away from the road in place while there is that much room.
 * @returns {number[][]} The line itself where it has corners, or both its ends or neither lie on a road.
 */
export function movedOffRoads(line, isOn, most = 4, minRun = Infinity) {
  const [a, b] = [line[0], line.at(-1)],
    lies = ([x, , z]) => isOn(x, z);
  if (line.length > 2 || lies(a) === lies(b)) return line;
  const [from, to] = lies(a) ? [a, b] : [b, a],
    long = Math.hypot(to[0] - from[0], to[2] - from[2]),
    way = [(to[0] - from[0]) / long, (to[2] - from[2]) / long];
  let moved = 0;
  while (moved < most && isOn(from[0] + way[0] * moved, from[2] + way[1] * moved)) moved += 0.1;
  moved += BEHIND;
  const shift = ([x, y, z]) => [x + way[0] * moved, y, z + way[1] * moved];
  return line.map(point => (point === to && long - moved >= minRun ? point : shift(point)));
}

/**
 * Where a small square thing, a tree's bed or a lamp's foot, lies wholly on a road or yard or wholly beside it.
 *
 * @param {number[]} at `[x, z]` it is wished at.
 * @param {number[]} way `[wx, wz]`, one long, the way it may be moved.
 * @param {object} o
 * @param {(x: number, z: number) => boolean} o.isOn Whether a place is on a road.
 * @param {number} o.half Half its side, metres. @param {number} [o.kerb=0.35] Metres kept from the edge. @param {number} [o.most=1.6] Metres it is moved at the most.
 * @returns {number[] | null} `[x, z]`, or null where there is no such place.
 */
export function wholeBeside([x, z], [wx, wz], { isOn, half, kerb = 0.35, most = 1.6 }) {
  const far = half + kerb;
  for (let on = 0; on <= most + 1e-6; on += 0.4) {
    const at = [x + wx * on, z + wz * on],
      sides = [-far, 0, far].flatMap(a => [-far, 0, far].map(b => isOn(at[0] + a, at[1] + b)));
    if (sides.every(is => is === sides[0])) return at;
  }
  return null;
}

/**
 * Probe across each end of a side street. Only cut through the kerb if the whole width meets the road.
 * @param {{line:number[][],width:number}} street Road centre line and width in metres.
 * @param {(x:number,z:number)=>boolean} isOnRoad Whether a point is on the receiving road.
 * @param {object} [options]
 * @param {number} [options.reach=8] Metres along the side street to search.
 * @param {number} [options.across=9] Probes across its width, including both edges.
 * @param {number} [options.depth=0.7] Metres of pavement covered beyond the road.
 * @returns {number[][][]} The outlines to lay over the kerb with the side street's paving.
 */
export function kerbOpenings({ line, width }, isOnRoad, { reach = 8, across = 9, depth = 0.7 } = {}) {
  if (!Number.isInteger(across) || across < 2 || !Number.isFinite(reach) || reach <= 0)
    throw new RangeError('A kerb opening needs two or more probes and positive reach');
  if (line.length < 2) return [];
  return [line, line.toReversed()].flatMap(([[ax, az], ...rest]) => {
    const next = rest.find(([x, z]) => Math.hypot(x - ax, z - az) > reach / 2) ?? rest.at(-1);
    if (!next || (next[0] === ax && next[1] === az)) return [];
    const [bx, bz] = next,
      long = Math.hypot(bx - ax, bz - az),
      [dx, dz] = [(bx - ax) / long, (bz - az) / long],
      at = (along, out) => [ax + dx * along - dz * out, az + dz * along + dx * out],
      edge = Array.from({ length: across }, (_, i) => {
        const out = (i / (across - 1) - 0.5) * width;
        for (let along = reach; along > -1; along -= 0.05) if (isOnRoad(...at(along, out))) return along < reach ? [along, out] : null;
        return null;
      });
    if (edge.some(place => !place)) return [];
    const over = more => edge.map(([along, out]) => at(along + more, out));
    return [[...over(0), ...over(depth).reverse()]];
  });
}
