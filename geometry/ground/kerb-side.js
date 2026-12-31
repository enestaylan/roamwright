/**
 * What follows a kerb: the lines painted along it, the pavement behind it, the paving of the islands it goes round. A kerb is one closed line round all roads and yards
 * (`roadSurface`); here each stretch of it is told by the road it borders and the side it is on, so that a line and a pavement go round every corner and island as the kerb does.
 * Worker-safe.
 *
 * ```js
 * import { dressKerbs } from 'roamwright/geometry/ground/kerb-side.js';
 * import { roadSurface } from 'roamwright/geometry/ground/road-surface.js';
 *
 * const roads = [{ line: [[-60, 0], [60, 0]], width: 7 }, { line: [[0, 0], [0, 50]], width: 6 }],
 *   { kerbs } = roadSurface({ roads }),
 *   { marks, walks } = dressKerbs({
 *     kerbs, roads, rise: -0.13,
 *     lookOf: (road, side) => ({ paint: { width: 0.15 }, ...(side > 0 && { walk: { width: 1.8, surface: 'flags', colour: 0x9a948b } }) }),
 *   });
 * // for `layGround`: `walks` before the road's own areas, `marks` after them
 * ```
 *
 * @level part
 * @need lines along the edge of a road, a yellow kerb line, a pavement beside a road, a paved median or traffic island
 * @module
 */
import { leanLine } from '../../math/plane/lean-line.js';
import { roadMarks } from './road-marks.js';

/** What a kerb has beside it where its look does not say, metres. */
export const KERB_SIDE = Object.freeze({
  kerb: 0.18, // the breadth of the kerb's stone, which lies half on either side of its line
  inset: 0.12, // from the stone to the paint
  paint: 0.14, // the breadth of a painted line
  walk: 1.8, // and of a pavement
  reach: 2.6, // past the road's own edge within which a kerb still belongs to it: the round corner of a junction
  least: 3, // a stretch shorter than this has neither line nor pavement
  loose: 0.03, // how far lines and pavements may lie from the kerb's own bends, for fewer points
  narrow: 4.5, // an island at most so broad on the whole is paved, not planted
});

const CELL = 12, // metres, of the squares the roads are filed in
  STEP = 1.5, // metres at the most between two places a kerb is asked at
  MANY = 1e5;

// The roads by squares: which stretch of which is nearest to a place, and on which side of it the place lies.
function nearestRoad(roads, reach) {
  const squares = new Map();
  roads.forEach(({ line, width = 6 }, road) =>
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i],
        far = width / 2 + reach,
        leg = { road, ax, az, dx: bx - ax, dz: bz - az, far, half: width / 2, first: i === 0, last: i === line.length - 2 };
      for (let k = Math.floor((Math.min(ax, bx) - far) / CELL); k <= Math.floor((Math.max(ax, bx) + far) / CELL); k++)
        for (let j = Math.floor((Math.min(az, bz) - far) / CELL); j <= Math.floor((Math.max(az, bz) + far) / CELL); j++) {
          const key = k * MANY + j;
          if (squares.has(key)) squares.get(key).push(leg);
          else squares.set(key, [leg]);
        }
    }),
  );
  return (x, z) => {
    let [best, least] = [null, Infinity];
    for (const leg of squares.get(Math.floor(x / CELL) * MANY + Math.floor(z / CELL)) ?? []) {
      const { ax, az, dx, dz, far, half } = leg,
        along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
        off = Math.hypot(x - ax - dx * along, z - az - dz * along);
      if (off >= far) continue;
      // A spur can end just past the centre of a through road. Beyond its end measure to the rim of its cap.
      // Counting overlap there as a negative distance would give the spur a piece of the opposite pavement.
      const cap = (leg.first && along === 0) || (leg.last && along === 1),
        gap = cap ? Math.abs(off - half) : off - half;
      if (gap < least) [best, least] = [leg, gap];
    }
    return best && { road: best.road, side: (z - best.az) * best.dx - (x - best.ax) * best.dz > 0 ? 1 : -1 };
  };
}

const lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

/**
 * A closed or open line in the stretches that are alike.
 *
 * @template Kind
 * @param {number[][]} line `[x, z]` points, metres.
 * @param {(x: number, z: number, way: number[]) => Kind | null} kindAt What the line is at a place, `way` how it runs there; null for nothing.
 * @param {{ closed?: boolean, least?: number }} [o] `least`: stretches shorter than so many metres are left out.
 * @returns {{ line: number[][], kind: Kind, closed: boolean }[]} `closed` where the whole of a closed line is one kind; its first point is then also its last.
 */
export function stretchesAlike(line, kindAt, { closed = false, least = 0 } = {}) {
  const places = [];
  (closed ? [...line, line[0]] : line).forEach((to, i, all) => {
    if (!i) return void places.push({ at: to, isCorner: true });
    const from = all[i - 1],
      long = Math.hypot(to[0] - from[0], to[1] - from[1]),
      count = Math.max(1, Math.ceil(long / STEP)),
      way = [(to[0] - from[0]) / (long || 1), (to[1] - from[1]) / (long || 1)];
    for (let k = 1; k <= count; k++)
      places.push({
        at: k === count ? to : [from[0] + (way[0] * long * k) / count, from[1] + (way[1] * long * k) / count],
        isCorner: k === count,
        kind: kindAt(from[0] + (way[0] * long * (k - 0.5)) / count, from[1] + (way[1] * long * (k - 0.5)) / count, way),
      });
  });
  const runs = [];
  for (let i = 1; i < places.length; i++) {
    const { at, isCorner, kind } = places[i];
    if (kind === null || kind === undefined) continue;
    const last = runs.at(-1);
    if (last?.kind === kind && last.end === i - 1) {
      if (!last.isCorner) last.line.pop();
      last.line.push(at);
      [last.end, last.isCorner] = [i, isCorner];
    } else runs.push({ kind, line: [places[i - 1].at, at], first: i - 1, end: i, isCorner });
  }
  const [first, last] = [runs[0], runs.at(-1)];
  let isWhole = false;
  if (closed && first?.first === 0 && last.end === places.length - 1 && first.kind === last.kind) {
    isWhole = first === last;
    if (!isWhole) {
      first.line = [...last.line, ...first.line.slice(1)];
      runs.pop();
    }
  }
  return runs.filter(run => lengthOf(run.line) >= least).map(run => ({ line: run.line, kind: run.kind, closed: isWhole }));
}

/**
 * How a road's kerb looks on one side.
 * @typedef {object} KerbLook
 * @property {{ width?: number, inset?: number, dash?: number[], colour?: number, wear?: number, seed?: number }} [paint] The line along it on the road: `inset` metres from the stone.
 * @property {{ width?: number, colour?: number, wear?: number }} [gutter] The grit that lies at its foot, `width` metres of it, as a line is told: the more worn, the more of the road shows between.
 * @property {{ width?: number, surface: string, colour?: number, seed?: number, wear?: number, edge?: object, strip?: object }} [walk] The pavement behind it, as an area of `layGround` is told, its slabs in rows along the kerb; `strip`, told likewise, runs
 *   along its middle: a row of ribbed tiles for who cannot see.
 */

/**
 * @param {object} o
 * @param {number[][][]} o.kerbs Closed lines with what is driven on to their left, as `roadSurface` gives them.
 * @param {{ line: number[][], width?: number }[]} o.roads What has a kerb of its own look; yards and lanes are left out, and their kerbs stay bare.
 * @param {(road: object, side: 1 | -1) => KerbLook | null} o.lookOf How the kerb looks that lies right (1) or left (-1) of a road as its line runs. The same object for the same look.
 * @param {number} [o.rise=0] How much higher than the land the roads lie, metres.
 * @param {(x: number, z: number) => boolean} [o.isOpen] Whether a pavement may lie there: not in a house, nor on a steep bank.
 * @param {object} [o.island] What islands are paved with, as an area is told; they stay bare without it.
 * @param {number} [o.kerb] @param {number} [o.reach] @param {number} [o.least] @param {number} [o.narrow] @param {number} [o.loose] As {@link KERB_SIDE}.
 * @returns {{ marks: object[], walks: object[], islands: object[], sides: { line: number[][], kind: KerbLook }[] }} Areas for `layGround`: `walks` and `islands` before those of the
 *   roads, `marks` after them; `sides` are the stretches themselves, what lies behind the kerb to their right.
 */
export function dressKerbs({ kerbs, roads, lookOf, rise = 0, isOpen = () => true, island = null, ...more }) {
  const { kerb, inset, paint, walk, reach, least, narrow, loose } = { ...KERB_SIDE, ...more },
    nearest = nearestRoad(roads, reach),
    looks = new Map(),
    lookAt = (x, z) => {
      const near = nearest(x, z);
      if (!near) return null;
      const key = near.road * 2 + (near.side > 0 ? 1 : 0);
      if (!looks.has(key)) looks.set(key, lookOf(roads[near.road], near.side));
      return looks.get(key);
    },
    isIsland = line => {
      const { area, round } = measured(line);
      return area > 0 && (2 * area) / round < narrow;
    },
    [marks, walks, islands, sides] = [[], [], [], []];
  for (const line of kerbs) {
    const own = isIsland(line);
    if (own && island) islands.push({ ...island, points: leanLine(line, loose) });
    for (const stretch of stretchesAlike(line, lookAt, { closed: true, least })) {
      const { paint: painted, walk: paved, gutter } = stretch.kind;
      sides.push({ ...stretch, isIsland: own });
      if (gutter) {
        const { width = 0.16, ...look } = gutter;
        marks.push(...roadMarks([{ ...look, line: leanLine(stretch.line, loose), at: [-(kerb / 2 + width / 2)], width, rise }]));
      }
      if (painted) {
        const { width = paint, inset: far = inset, ...look } = painted;
        marks.push(...roadMarks([{ ...look, line: leanLine(stretch.line, loose), at: [-(kerb / 2 + far + width / 2)], width, rise }]));
      }
      if (!paved || own) continue;
      const { width = walk, strip, ...look } = paved,
        lap = kerb * 0.6, // so far it runs in under the kerb's stone, that no earth shows between
        off = kerb / 2 - lap / 2 + width / 2,
        isFree = (x, z, [wx, wz]) =>
          [0.3, width].every(out => isOpen(x - wz * (kerb / 2 + out), z + wx * (kerb / 2 + out))) ? true : null;
      for (const { line: free } of stretchesAlike(stretch.line, isFree, { least })) {
        const middle = besideLine(leanLine(free, loose), off);
        walks.push({ follows: true, ...look, line: middle, width: width + lap });
        if (strip) walks.push({ follows: true, ...look, edge: undefined, ...strip, line: middle });
      }
    }
  }
  return { marks, walks, islands, sides };
}

// Twice nothing is an island: its area, positive where what is driven on lies round it, and the way round it.
function measured(line) {
  let [area, round] = [0, 0];
  line.forEach(([x, z], i) => {
    const [px, pz] = line.at(i - 1);
    area += (px * z - x * pz) / 2;
    round += Math.hypot(x - px, z - pz);
  });
  return { area, round };
}

/**
 * A line drawn to the right of another, its corners mitred.
 *
 * @param {number[][]} line `[x, z]` points. @param {number} off Metres to the right; to the left where it is negative.
 * @returns {number[][]}
 */
export const besideLine = (line, off) => roadMarks([{ line, at: [off] }])[0].line;
