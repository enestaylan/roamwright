/**
 * A canal running beside a road, set in a town frame: a stone-lined channel of standing water held up on low banks of masonry
 * a little way off the road's line, so it reads on any ground without cutting it, stepping down the slope run by run as an
 * irrigation leat does. Where a track crosses it, the water runs on under a flat slab, a culvert one can walk over. The lining
 * goes into a builder of the town kit's (its grey stone by default), the water into a builder of its own handed back as a
 * still-water order (`{ mesh, mat: 'pool' }`), so the canal adds no material or program of its own. Worker-safe.
 *
 * ```js
 * const { roadCanal } = createRoadCanal();
 * const { runs, water } = roadCanal(Object.assign(city, { orders: [] }), { pts: [[0, 0], [60, 0]], offset: 7, crossings: [30] });
 * ```
 *
 * @level place
 * @need a stone channel of water beside a road, with crossings
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor } from '../builder/primitives.js';

/** A canal's default shape, in metres: water width and depth, kerb width, kerb top above the water, and run length. */
export const CANAL = { water: 2.4, depth: 0.3, kerb: 0.6, freeboard: 0.45, step: 6, lift: 0.15, crossing: 3 };
/** Metres the lining reaches below the lowest ground under a run. */
const SINK = 0.5;
/** Metres each run overlaps the next, so turns and steps leave no gap. */
const LAP = 0.3;

/**
 * Cuts the line `offset` metres beside a road into the canal's runs. A positive offset lies along (−dv, du) of each
 * stretch's direction (du, dv). The runs end at each bend, at each crossing's edges and at most `step` apart.
 * @param {Array<[number, number]>} pts - The road's line in the town frame (u, v), at least two points.
 * @param {object} [o] - Layout.
 * @param {number} [o.offset] - Metres from the road's line to the canal's middle.
 * @param {number} [o.step] - Longest run in metres.
 * @param {number[]} [o.crossings] - Distances along the road, in metres, where a track crosses the canal on a culvert.
 * @param {number} [o.span] - Width of a crossing's slab along the canal, in metres.
 * @returns {Array<{ a: [number, number], b: [number, number], u: number, v: number, len: number, ang: number, crossing: boolean }>}
 *   Each run's ends and middle beside the road, its length, its turn in the frame (`atan2(dv, du)`, as a wall run's) and
 *   whether it is a crossing.
 */
export function canalRuns(pts, { offset = 7, step = CANAL.step, crossings = [], span = CANAL.crossing } = {}) {
  const runs = [];
  let travelled = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [u0, v0] = pts[i],
      [u1, v1] = pts[i + 1],
      length = Math.hypot(u1 - u0, v1 - v0);
    if (length < 1e-6) continue;
    const du = (u1 - u0) / length,
      dv = (v1 - v0) / length,
      at = s => [u0 + du * s - dv * offset, v0 + dv * s + du * offset],
      cuts = new Set([0, length]);
    for (const c of crossings)
      for (const edge of [c - span / 2, c + span / 2]) if (edge > travelled && edge < travelled + length) cuts.add(edge - travelled);
    const stops = [...cuts].sort((p, q) => p - q);
    for (let k = 0; k + 1 < stops.length; k++) {
      const from = stops[k],
        to = stops[k + 1],
        mid = travelled + (from + to) / 2,
        crossing = crossings.some(c => Math.abs(mid - c) < span / 2),
        pieces = Math.max(1, Math.ceil((to - from) / step - 1e-9));
      for (let j = 0; j < pieces; j++) {
        const a = at(from + ((to - from) * j) / pieces),
          b = at(from + ((to - from) * (j + 1)) / pieces);
        runs.push({ a, b, u: (a[0] + b[0]) / 2, v: (a[1] + b[1]) / 2, len: (to - from) / pieces, ang: Math.atan2(dv, du), crossing });
      }
    }
    travelled += length;
  }
  return runs;
}

/**
 * Binds the canal builder to a world's colours and geometry builder.
 * @param {object} [options] - World bindings.
 * @param {(hex: number, jitter?: number, R?: () => number) => number[]} [options.color] - Colour factory.
 * @param {new () => object} [options.Builder] - Geometry builder class for the water (`GeometryBuilder`).
 * @returns {{ roadCanal: Function }} The canal builder.
 */
export function createRoadCanal({ color = defaultColor, Builder = GB } = {}) {
  /**
   * Lays a canal beside a road into the town kit `kit` (`kit.Y(u, v)` its ground, `kit.grey` its stone builder, `kit.solid` its
   * colliders, `kit.sp.decks` its walkable decks, `kit.f.world` its frame, `kit.orders` the page's orders): each run's lining and
   * banks, its water, a collider over the channel and, at a crossing, a slab over the water with a deck on it.
   * @param {object} kit - Town kit.
   * @param {object} o - The canal.
   * @param {Array<[number, number]>} o.pts - The road's line in the town frame (u, v).
   * @param {number} [o.offset] - Metres from the road's line to the canal's middle (see `canalRuns`).
   * @param {number[]} [o.crossings] - Distances along the road where a track crosses on a culvert.
   * @param {number} [o.water] - Width of the water in metres.
   * @param {number} [o.kerb] - Width of each bank's masonry in metres.
   * @param {number} [o.stone] - The lining's colour (hex).
   * @param {number} [o.waterCol] - The water's colour (hex).
   * @param {object} [o.lining] - Builder for the lining (the kit's grey stone if not given).
   * @returns {{ runs: object[], water: object }} The runs laid (`canalRuns`) and the water's builder, already ordered.
   */
  function roadCanal(
    kit,
    { pts, offset, crossings = [], water = CANAL.water, kerb = CANAL.kerb, stone = 0xb8ab92, waterCol = 0x2f6a6c, lining = kit.grey },
  ) {
    const runs = canalRuns(pts, { offset, crossings });
    const sheet = new Builder();
    sheet.M = lining.M;
    const col = color(stone),
      floorCol = dim(col, 0.78),
      wet = color(waterCol),
      width = water + 2 * kerb;
    for (const run of runs) {
      const grounds = [kit.Y(...run.a), kit.Y(...run.b), kit.Y(run.u, run.v)],
        low = Math.min(...grounds) - SINK,
        bed = Math.max(...grounds) + CANAL.lift,
        len = run.len + LAP,
        { u, v, ang } = run;
      lining.box(u, low, -v, len, bed - low, width - 0.04, floorCol, ang); // its sides end inside the banks
      sheet.box(u, bed, -v, len, CANAL.depth, water, wet, ang);
      if (run.crossing) {
        // a flat slab over the water, the banks left out so the track runs straight over
        const top = bed + CANAL.depth + 0.1;
        lining.box(u, top - 0.3, -v, len, 0.3, width + 1.2, dim(col, 1.05), ang);
        const [x, z] = kit.f.world(u, v),
          turn = kit.f.yaw + ang;
        kit.sp.decks.push({ x, z, hx: len / 2, hz: width / 2 + 0.6, c: Math.cos(turn), s: Math.sin(turn), y: top });
        continue;
      }
      const top = bed + CANAL.depth + CANAL.freeboard,
        across = water / 2 + kerb / 2;
      for (const side of [-1, 1])
        lining.box(u - Math.sin(ang) * across * side, low, -(v + Math.cos(ang) * across * side), len, top - low, kerb, col, ang);
      kit.solid(u, v, run.len / 2, width / 2, ang);
    }
    kit.orders.push({ mesh: sheet, mat: 'pool', shadow: false });
    return { runs, water: sheet };
  }

  return { roadCanal };
}
