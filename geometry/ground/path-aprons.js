/**
 * Where footpaths meet roads, drop the kerb across the walk. This gives the paving alone, leaving the markings to the road.
 * Lay after the paths and before the road, so the same curved kerb cuts the paving and holds the asphalt.
 *
 * ```js
 * import { pathAprons } from 'roamwright/geometry/ground/path-aprons.js';
 *
 * const walk = { line: [[-8, 1], [8, 3]], width: 2.4 };
 * const areas = pathAprons(walk, (x, z) => Math.abs(x) < 3);
 * ```
 *
 * @level part
 * @need lowered kerbs where walks cross a street or end at a car park
 * @module
 */
import { stretchesOf } from './area-edges.js';
import { crossingApron } from './road-marks.js';

// Find the kerb either side of the centre. The chord gives the direction even on a bend.
// A walk that skims a road along its length has no crossing there.
function direction(onRoad, x, z, ux, uz) {
  function edge(side) {
    const on = d => onRoad(x + ux * d - uz * side, z + uz * d + ux * side);
    let a = -1,
      b = 1;
    if (!on(a) || on(b)) return null;
    for (let i = 0; i < 9; i++) {
      const mid = (a + b) / 2;
      if (on(mid)) a = mid;
      else b = mid;
    }
    return b;
  }
  const left = edge(-0.5),
    right = edge(0.5);
  if (left === null || right === null) return null;
  const skew = right - left,
    length = Math.hypot(1, skew);
  return [(ux + uz * skew) / length, (uz - ux * skew) / length];
}

/**
 * @param {{line: number[][], width: number}} path A walk in metres, with points [x, z].
 * @param {(x: number, z: number) => boolean} isOnRoad As given by `coveredBy`.
 * @param {object} [options]
 * @param {number} [options.run=1.5] Metres up to the pavement.
 * @param {number} [options.rise=-0.13] Height of the asphalt relative to the walk.
 * @param {number} [options.flare=0.8] Metres to either side for the returning kerb.
 * @param {number} [options.back=1] Metres the low end reaches back under the road. Take more where a broad way meets a kerb that bends away from it, or a strip of the pavement stays standing there.
 * @param {object} [options.paving] Finish for `crossingApron`.
 * @param {(x: number, z: number) => boolean} [options.include] Which meetings to use.
 * @returns {object[]} Areas for `layGround`. A narrow island needs its own through apron with zero run.
 */
export function pathAprons({ line, width }, isOnRoad, { run = 1.5, rise = -0.13, flare = 0.8, back = 1, paving, include } = {}) {
  const areas = [];
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1],
      [u, v] = line[i],
      length = Math.hypot(u - x, v - z);
    if (!length) continue;
    const dx = (u - x) / length,
      dz = (v - z) / length;
    for (const { from, to, there } of stretchesOf(length, d => isOnRoad(x + d * dx, z + d * dz))) {
      if (!there) continue;
      for (const sign of [-1, 1]) {
        const d = sign === 1 ? to : from;
        if (d === 0 || d === length) continue;
        const a = x + d * dx,
          b = z + d * dz;
        if (include && !include(a, b)) continue;
        const normal = direction(isOnRoad, a, b, sign * dx, sign * dz);
        if (!normal) continue;
        const [nx, nz] = normal,
          at = (along, off = 0) => [a + nx * along - nz * off, b + nz * along + nx * off];
        // Keep the foot level through the furthest part of a rounded return.
        let foot = 0.25;
        for (const off of [-width / 2, width / 2]) while (foot < 1 && isOnRoad(...at(foot, off))) foot += 0.1;
        const top = foot + run;
        if ([-width / 2, 0, width / 2].some(off => isOnRoad(...at(top, off)))) continue;
        areas.push(...crossingApron({ from: at(-back), to: at(top), run, width, flare, rise, paving }));
      }
    }
  }
  return areas;
}

/**
 * Lowers the kerbs at both ends of a marked crossing, whether or not a walk of the map leads there: an apron up to the pavement, and an island too narrow for two of them cut through on the level.
 *
 * @param {{x: number, z: number, over: number[], half: number}} crossing Its middle, the way over the road (of length one) and how far it reaches to either side, metres.
 * @param {(x: number, z: number) => boolean} isOnRoad As given by `coveredBy`.
 * @param {object} [options] `run`, `rise`, `flare` and `paving` as {@link pathAprons} takes them.
 * @param {(x: number, z: number) => boolean} [options.include] Which kerbs, told by where the crossing comes to them.
 * @param {(x: number, z: number) => boolean} [options.isIsland] Told by the same place: whether what is narrow there is cut through, not a pavement with a wall or a car park close behind it.
 * @param {number} [options.width=2.4] Metres that lie level with the road, along it.
 * @param {number} [options.beyond=6] How far past its end the kerb is looked for, metres.
 * @returns {object[]} Areas for `layGround`.
 */
export function crossingKerbs(
  { x, z, over, half },
  isOnRoad,
  { width = 2.4, beyond = 6, include = () => true, isIsland = () => true, ...options } = {},
) {
  const { run = 1.5, rise = -0.13 } = options,
    narrow = 2 * run + 1;
  return [-1, 1].flatMap(side => {
    const [ux, uz] = over.map(value => value * side),
      at = d => [x + ux * d, z + uz * d],
      far = (from, most, there) => {
        for (let d = from; d <= most; d += 0.1) if (isOnRoad(...at(d)) === there) return d;
        return null;
      },
      kerb = far(half - 1, half + beyond, false);
    if (kerb === null || !include(...at(kerb))) return [];
    const next = far(kerb, kerb + narrow, true);
    if (next !== null && isIsland(...at(kerb)))
      return crossingApron({ ...options, rise, width, run: 0, from: at(kerb - 1), to: at(next + 1) });
    return pathAprons({ line: [at(kerb - 1.6), at(next === null ? kerb + narrow : next - 0.1)], width }, isOnRoad, { ...options, rise });
  });
}
