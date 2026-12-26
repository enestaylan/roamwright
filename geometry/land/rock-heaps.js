/**
 * Rocks by the dozen where they stand together: tumbled about a middle and highest there, as a fallen tower, a wreck or a crag's foot leaves them; or
 * shoulder to shoulder along a line, as the wall of a canyon, the seam of a cliff or the lip of a trench. Each is given to a sink with
 * `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`). What lies singly over open ground is
 * `strewGrit` of `geometry/land/ground-litter.js`.
 *
 * ```js
 * import { createUnitShapes, GeometryBuilder } from 'roamwright';
 * import { heapRocks, lineRocks } from 'roamwright/geometry/land/rock-heaps.js';
 *
 * const { rock } = createUnitShapes(),
 *   ground = () => 0,
 *   stones = new GeometryBuilder();
 * heapRocks(stones, { shape: rock, ground, count: 26, reach: 12, wide: [2, 5], high: 9 });
 * lineRocks(stones, { shape: rock, ground, line: [[-30, -20], [0, -24], [30, -20]], every: 3, wide: [3, 5], deep: 4, high: [6, 10] });
 * ```
 *
 * @level part
 * @need a heap of fallen rock, a wrecked tower's stones, a wall of crags round a hollow, the stone lip of a trench
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { C, TRS } from '../builder/primitives.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // radians: turned by it, one after another lies where none is yet

// Between the two of `[least, most]`, or the one number for all.
const between = (range, chance) => (typeof range === 'number' ? range : range[0] + (range[1] - range[0]) * chance());

/**
 * Tumbles rocks about a middle, the highest there.
 *
 * @param {{ add: Function }} sink
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across, its origin near its foot: `rock` or `mass` of `createUnitShapes`.
 * @param {(x: number, z: number) => number} options.ground The height of the ground, or of what they lie on.
 * @param {number} [options.x=0] The middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number | [number, number]} options.reach How far from the middle the outermost lie: all round, or along x and along z.
 * @param {number} options.count How many.
 * @param {number | [number, number]} options.wide How broad one is, or the least and the most.
 * @param {number} [options.deep=1] How deep one is, times its breadth.
 * @param {number} options.high How high one in the middle is.
 * @param {number} [options.edge=0.15] How high the outermost are, as a share of that.
 * @param {number} [options.vary=0.35] By how much of its height one may be higher or lower.
 * @param {number} [options.even=0.5] How they are spread: 0.5 evenly, 1 closer about the middle.
 * @param {number} [options.sunk=0.1] How much of its height each is sunk by.
 * @param {number} [options.lean=0.2] How far one may lean to either side, radians.
 * @param {number[]} [options.colors] Taken by turns.
 * @param {number} [options.tone=0.16] How far the tone of one may be from another's.
 * @param {(x: number, z: number) => boolean} [options.but] Where none may lie.
 * @param {number} [options.seed=1]
 * @returns {{ x: number, z: number, wide: number, deep: number, high: number, yaw: number }[]} Those that were laid, for what must not go through them.
 */
export function heapRocks(
  sink,
  {
    shape,
    ground,
    x = 0,
    z = 0,
    reach,
    count,
    wide,
    deep = 1,
    high,
    edge = 0.15,
    vary = 0.35,
    even = 0.5,
    sunk = 0.1,
    lean = 0.2,
    colors = [0x6f675c],
    tone = 0.16,
    but,
    seed = 1,
  },
) {
  const chance = mulberry32(seed),
    [alongX, alongZ] = typeof reach === 'number' ? [reach, reach] : reach,
    laid = [];
  for (let i = 0; i < count; i++) {
    const yaw = i * GOLDEN + chance() * 0.9,
      off = ((i + chance()) / count) ** even,
      place = { x: x + alongX * off * Math.sin(yaw), z: z + alongZ * off * Math.cos(yaw), yaw },
      size = { wide: between(wide, chance), high: high * (edge + (1 - edge) * (1 - off)) * (1 + vary * (2 * chance() - 1)) };
    laid.push(
      standRock(
        sink,
        { ...place, ...size, deep: size.wide * deep },
        { shape, ground, sunk, lean, but, chance, tone, color: colors[i % colors.length] },
      ),
    );
  }
  return laid.filter(Boolean);
}

/**
 * Stands rocks along a line, each turned with it.
 *
 * @param {{ add: Function }} sink
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape As for `heapRocks`; so are `ground`, `colors`, `tone`, `but`, `seed`, `sunk` and `lean`.
 * @param {(x: number, z: number) => number} options.ground
 * @param {number[][]} options.line `[x, z]` points.
 * @param {boolean} [options.closed=false] Whether it runs on from its last point to its first, round a hollow or an island.
 * @param {number} options.every From the middle of one to the next, about.
 * @param {number | [number, number]} options.wide How broad one is along the line, or the least and the most.
 * @param {number | [number, number]} options.deep How deep it is across the line.
 * @param {number | [number, number] | ((x: number, z: number) => number | [number, number])} options.high How high it is, or what that is at a place.
 * @param {number} [options.aside=0] How far one may stand off the line, to either side.
 * @param {number} [options.turn=0.2] How far one may be turned from the line, radians, to either side.
 * @param {number} [options.sunk=0.1]
 * @param {number} [options.lean=0.12]
 * @param {number} [options.over=0] How far each leans over to the left of the line, radians: the walls of a canyon that overhang.
 * @param {number[]} [options.colors]
 * @param {number} [options.tone=0.16]
 * @param {(x: number, z: number) => boolean} [options.but]
 * @param {number} [options.seed=1]
 * @returns {{ x: number, z: number, wide: number, deep: number, high: number, yaw: number }[]} Those that were laid; `yaw` is about the upright axis, the
 *   breadth of one lying along x where it is 0.
 */
export function lineRocks(
  sink,
  {
    shape,
    ground,
    line,
    closed = false,
    every,
    wide,
    deep,
    high,
    aside = 0,
    turn = 0.2,
    sunk = 0.1,
    lean = 0.12,
    over = 0,
    colors = [0x6f675c],
    tone = 0.16,
    but,
    seed = 1,
  },
) {
  const chance = mulberry32(seed),
    way = wayThrough(closed ? [...line, line[0]] : line),
    count = Math.max(1, Math.round(way.length / every)),
    at = {},
    laid = [];
  for (let i = 0; i < count; i++) {
    along(way, ((i + 0.5 + (chance() - 0.5) * 0.6) * way.length) / count, at);
    const long = Math.hypot(at.dx, at.dz),
      off = (2 * chance() - 1) * aside,
      place = {
        x: at.x + (at.dz / long) * off,
        z: at.z - (at.dx / long) * off,
        yaw: Math.atan2(-at.dz, at.dx) + (2 * chance() - 1) * turn,
      },
      size = {
        wide: between(wide, chance),
        deep: between(deep, chance),
        high: between(typeof high === 'function' ? high(place.x, place.z) : high, chance),
      };
    laid.push(
      standRock(sink, { ...place, ...size }, { shape, ground, sunk, lean, over, but, chance, tone, color: colors[i % colors.length] }),
    );
  }
  return laid.filter(Boolean);
}

// One of them: what it is and where, or nothing where none may lie.
function standRock(sink, rock, { shape, ground, sunk, lean, over = 0, but, chance, tone, color }) {
  const { x, z, wide, deep, high, yaw } = rock,
    lies = TRS(x, ground(x, z) - sunk * high, z, wide, high, deep, yaw, (2 * chance() - 1) * lean - over, (2 * chance() - 1) * lean),
    shade = C(color, tone, chance);
  if (but?.(x, z)) return null;
  sink.add(shape, shade, lies);
  return rock;
}
