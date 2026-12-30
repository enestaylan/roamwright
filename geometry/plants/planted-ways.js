/**
 * What a road or a walk is planted with, set out by rule: rows of trees at a gardener's distance, deep belts of many kinds behind them, hedges, shrubs and unmown grass along the kerb. A
 * row keeps to one kind for as long as it was planted at one time (`run`), a gap stands where a tree died, and no two trunks come nearer than either needs. It says only what stands
 * where: `standPlaceTrees` (`rendering/plants/place-trees.js`) stands the trees, `createPlantBeds` (`rendering/plants/plant-beds.js`) the rest. Worker-safe.
 *
 * ```js
 * const plants = plantWays({
 *   ways: [{ line: [[0, 0], [160, 0]], width: 7, plants: [
 *     { kinds: ['lime', 'ash'], every: 6, run: 60, back: 3.4 }, // a row on either side
 *     { kinds: ['blackPine', 'cedar', 'poplar'], every: 5, back: 9, deep: 14, side: 1, loose: 0.8 }, // a belt behind it
 *     { kinds: ['clipped'], every: 1, back: 2.2, side: -1, isHedge: true, needs: 0.4 },
 *   ] }],
 *   seed: 5,
 * });
 * const wood = plantGroves({ plots: [{ points: [[0, 0], [20, 0], [20, 30], [0, 30]], kinds: ['lime', 'ash'], apart: 4 }] });
 * const pits = plantTreePits({ ash: [[3, 4, 0.6], [9, 4, 1]] }, size => size > 0.8 ? 0.6 : 0.4);
 * plants[0]; // { x, z, kind: 'lime', size, turn }
 * ```
 *
 * @level place
 * @need rows of trees, a belt of wood, a hedge tree pits in paving or a rough verge along a road, a drive or a path
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { lerp } from '../../math/numbers/scalar.js';
import { lineDistance } from '../ground/path-field.js';
import { PointBuckets } from '../ground/point-buckets.js';

/**
 * One row or belt along a way.
 * @typedef {object} WayPlants
 * @property {readonly string[]} kinds What it is of; one named twice comes twice as often.
 * @property {number} every Metres from one to the next along the way.
 * @property {number} [back=3] Metres from the way's edge to the row, or to the belt's front.
 * @property {number} [seek=0] For a way whose edge is not that of its paving: how far outside the way's edge the open ground may begin, metres. Each place then looks outward for the first
 *   where its kind may stand, and `back` and `deep` are counted from there; none is planted where there is no such place.
 * @property {number} [deep=0] How far back the belt goes, metres; 0 for a single row.
 * @property {number} [apart=every] Metres between the rows of a belt.
 * @property {1 | -1 | 0} [side=0] Right or left of the way as its line runs, or both.
 * @property {number} [run=0] Metres for which one kind goes on; 0 for another at every place.
 * @property {number} [mixed=0.15] What share of a run is of another kind all the same.
 * @property {number} [loose=0.12] How far each strays from its place, as a share of `every`.
 * @property {number} [chance=1] The share of places that are planted.
 * @property {number[]} [size=[0.85, 1.15]] The least and the most, times the kind's own.
 * @property {number} [needs=2.4] Metres that no other's stem comes near.
 * @property {boolean} [isHedge=false] Whether each lies along the way, as a clipped piece of a hedge does. Fewer than three pieces in a row are no hedge, and are left out.
 */

const AWAY = 60, // metres past which a way is not asked whether a place lies on it
  LEAST = 3, // pieces of a hedge in a row
  LOOK = 0.4, // metres from one look to the next for the edge of the paving
  CLOSE = 0.55; // of what it needs, how near a plant of another row may come

// How far out from the edge of a way the first place lies where one may stand, metres; null where there is none within `seek`.
function openFrom([ax, az], [ox, oz], half, seek, isOpen) {
  for (let off = 0; off <= seek; off += LOOK) if (isOpen(ax + ox * (half + off), az + oz * (half + off))) return off;
  return null;
}

// The places along a line, `gone` metres from its beginning, and which way it runs there.
function* along(line, every, first) {
  let left = first,
    gone = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      long = Math.hypot(bx - ax, bz - az);
    if (!long) continue;
    const way = [(bx - ax) / long, (bz - az) / long];
    for (; left <= gone + long; left += every) yield { at: [ax + way[0] * (left - gone), az + way[1] * (left - gone)], way, gone: left };
    gone += long;
  }
}

/**
 * Plants them.
 *
 * @param {object} o
 * @param {{ line: number[][], width?: number, plants?: WayPlants[] }[]} o.ways Roads and walks with what grows by each, the nearest to the way first: what stands already is planted round.
 * @param {(x: number, z: number, kind: string) => boolean} [o.isFree] Whether that kind may stand there: on open ground, far enough from a wall for its crown.
 * @param {{ x: number, z: number, r: number }[]} [o.clear=[]] What nothing grows nearer to than `r` metres: a crossing, a door, a lamp, a view.
 * @param {number} [o.seed=0] The same seed plants the same.
 * @returns {{ x: number, z: number, kind: string, size: number, turn: number }[]} `turn` about the vertical, for a hedge that of the way.
 */
export function plantWays({ ways, isFree = () => true, clear = [], seed = 0 }) {
  const random = mulberry32(seed + 4177),
    planted = [],
    pieces = new Map(), // how many each stretch of a hedge has
    stems = new PointBuckets(planted, 4, ({ needs }) => needs),
    kept = new PointBuckets(clear, 8, ({ r }) => r),
    boxes = ways.map(({ line, width = 6 }) => ({
      ...{ line, half: width / 2 },
      box: [0, 1].flatMap(axis => [Math.min(...line.map(point => point[axis])) - AWAY, Math.max(...line.map(point => point[axis])) + AWAY]),
    })),
    // a belt of one road ends where another begins
    isOnWay = (x, z, spare) =>
      boxes.some(
        ({ line, half, box: [x0, x1, z0, z1] }) => x > x0 && x < x1 && z > z0 && z < z1 && lineDistance(line, x, z) < half + spare - 0.05,
      ),
    isCrowded = (x, z, needs) =>
      stems.find(x, z, needs, one => Math.hypot(one.x - x, one.z - z) < Math.max(one.needs, needs) * (one.row === row ? 1 : CLOSE), true);
  let row = 0;
  for (const { line, width = 6, plants = [] } of ways)
    for (const { kinds, every, back = 3, deep = 0, apart = every, side = 0, run = 0, ...own } of plants) {
      const { mixed = 0.15, loose = 0.12, chance = 1, size = [0.85, 1.15], needs = 2.4, isHedge = false, seek = 0 } = own;
      for (const hand of side ? [side] : [1, -1])
        for (let off = back; off <= back + deep; off += apart) {
          row++;
          const first = every * random(),
            streams = random() * 4096;
          let piece = -2, // which place along the row had the last piece of a hedge, and which stretch of it that belongs to
            place = 0,
            part = 0;
          for (const { at, way, gone } of along(line, every, first)) {
            place++;
            const [isThere, stray, aside, pick, grown] = [random() < chance, random(), random(), random(), random()];
            if (!isThere) continue;
            // which kind the row is of here, or another between
            const stretch = run ? mulberry32(Math.floor(streams + gone / run) * 7919 + row)() : pick,
              isOdd = run && pick < mixed,
              kind = kinds[Math.floor((isOdd ? pick / mixed : stretch) * kinds.length)],
              over = [-way[1] * hand, way[0] * hand],
              slip = (stray - 0.5) * 2 * loose * every,
              from = [at[0] + way[0] * slip, at[1] + way[1] * slip],
              open = seek ? openFrom(from, over, width / 2, seek, (x, z) => isFree(x, z, kind)) : 0;
            if (open === null) continue;
            const away = width / 2 + open + off + (deep ? (aside - 0.5) * apart * loose * 1.6 : (aside - 0.5) * every * loose * 0.5),
              x = from[0] + over[0] * away,
              z = from[1] + over[1] * away;
            if (isCrowded(x, z, needs) || kept.find(x, z, 0, one => Math.hypot(one.x - x, one.z - z) < one.r, true)) continue;
            if (isOnWay(x, z, Math.min(back, 1.2)) || !isFree(x, z, kind)) continue; // what takes longest is asked last
            if (place > piece + 1) part++;
            piece = place;
            const hedge = isHedge ? `${row} ${part}` : null;
            if (isHedge) pieces.set(hedge, (pieces.get(hedge) ?? 0) + 1);
            planted.push({
              x,
              z,
              kind,
              size: lerp(...size, grown),
              turn: isHedge ? Math.atan2(-way[1], way[0]) : aside * 97,
              needs,
              row,
              hedge,
            });
          }
        }
    }
  return planted.filter(({ hedge }) => !hedge || pieces.get(hedge) >= LEAST).map(({ needs: _, row: __, hedge: ___, ...plant }) => plant);
}

/**
 * Trees planted one by one, then plots filled with loose rows. A plot's random draws stay the same as its rim or gaps change.
 * @param {object} [o]
 * @param {{kind:string, points:number[][], size?:number, min?:number, spread?:number}[]} [o.lines] Known trunks, each one's size scaled by
 * `min` (0.88) plus a random part of `spread` (0.24).
 * @param {{points:number[][], kinds:string[], apart:number, size?:number[], chance?:number, rim?:number, loose?:number}[]} [o.plots]
 * Each outline, kinds, metres between trees, size range, chance of a tree (0.92), clear rim in metres (0.8) and scatter as a share of spacing (0.45).
 * @param {number} [o.seed=0]
 * @returns {{kind:string,x:number,z:number,size:number}[]} The trees in planting order.
 */
export function plantGroves({ lines = [], plots = [], seed = 0 } = {}) {
  const random = mulberry32(seed),
    trees = [];
  for (const { kind, points, size = 1, min = 0.88, spread = 0.24 } of lines)
    for (const [x, z] of points) trees.push({ kind, x, z, size: size * (min + spread * random()) });
  for (const { points, apart, kinds, size = [0.8, 1.2], chance = 0.92, rim = 0.8, loose = 0.45 } of plots) {
    if (!(apart > 0) || !kinds.length) throw new RangeError('A grove needs positive tree spacing and at least one kind');
    const xs = points.map(point => point[0]),
      zs = points.map(point => point[1]),
      x1 = Math.max(...xs),
      z1 = Math.max(...zs),
      z0 = Math.min(...zs) + apart / 3;
    for (let x = Math.min(...xs) + apart / 3; x < x1; x += apart)
      for (let z = z0; z < z1; z += apart) {
        const px = x + (random() - 0.5) * apart * loose,
          pz = z + (random() - 0.5) * apart * loose,
          kind = kinds[Math.floor(random() * kinds.length)],
          tall = size[0] + (size[1] - size[0]) * random();
        if (
          random() < chance &&
          insidePolygon(points, px, pz) &&
          insidePolygon(points, px + rim, pz) &&
          insidePolygon(points, px - rim, pz) &&
          insidePolygon(points, px, pz + rim) &&
          insidePolygon(points, px, pz - rim)
        )
          trees.push({ kind, x: px, z: pz, size: tall });
      }
  }
  return trees;
}

/**
 * Pair each mapped tree with its opening in the paving, keeping the order of species and stems.
 * @param {Record<string,number[][]>} rows Rows of [x, z, size] by species. Size is a scale factor, one by default.
 * @param {(size:number,name:string)=>number} [halfWidth] Half the side of the opening in metres, by default half a metre.
 * @returns {{name:string,x:number,z:number,size:number,half:number}[]} A tree and its pit at the same centre.
 */
export function plantTreePits(rows, halfWidth = () => 0.5) {
  return Object.entries(rows).flatMap(([name, row]) => row.map(([x, z, size = 1]) => ({ name, x, z, size, half: halfWidth(size, name) })));
}
