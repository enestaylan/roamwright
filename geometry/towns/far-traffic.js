/**
 * The traffic on the roads of a far country: roads joined end to end into long ways, and vehicles spread over them, each with its way, its place and its pace. Where each is at a moment the shader
 * works out (`createFarTraffic`, rendering/towns/far-traffic.js), so that thousands drive without a line of script a frame. Worker-safe.
 *
 * ```js
 * const { ways, cars } = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 });
 * cars.length / 4; // 46 vehicles
 * ```
 *
 * @level place
 * @need roads far off with traffic on them, by day and at night
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

/** Points of a way, as many as one row of its picture has. */
export const WAY_POINTS = 64;

const LONG = 3200, // metres at which a way is long enough
  SHORT = 160, // and under which nobody drives on it
  PAINTS = [0xe9e9e6, 0xe9e9e6, 0xd8dadb, 0xb5b9bc, 0x8b9094, 0x4b4f54, 0x2a2c30, 0x7c2b26, 0x2f4a6b, 0xc7bda8], // most are white and grey
  LORRIES = [0xe9e9e6, 0xdfe1e0, 0xc9cccd, 0xd9d3c4, 0x5b7f9c, 0xa8483a], // buses, and the canvas and boxes of lorries: pale, so that none is a dark hole in a slope
  LARGE = 0.09, // the share of buses and lorries
  key = ([x, z]) => `${Math.round(x)},${Math.round(z)}`,
  lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

// Joins lines that meet end to end and go on straight, until a way is long enough.
function joined(lines) {
  const at = new Map(),
    left = new Set(lines);
  for (const line of lines) for (const end of [line[0], line.at(-1)]) at.set(key(end), [...(at.get(key(end)) ?? []), line]);
  function next(line) {
    const [bx, bz] = line.at(-1),
      [ax, az] = line.at(-2),
      heading = Math.atan2(bz - az, bx - ax);
    let best = null,
      turn = 0.6;
    for (const other of at.get(key(line.at(-1))) ?? []) {
      if (!left.has(other)) continue;
      const on = key(other[0]) === key(line.at(-1)) ? other : [...other].reverse(),
        off = Math.abs(((Math.atan2(on[1][1] - bz, on[1][0] - bx) - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (off < turn) [best, turn] = [{ other, on }, off];
    }
    return best;
  }
  const ways = [];
  for (const line of lines) {
    if (!left.delete(line) || line.length < 2) continue;
    let way = line;
    for (let turned = 0; turned < 2; turned++) {
      for (let more = next(way); more && lengthOf(way) < LONG; more = next(way)) {
        left.delete(more.other);
        way = [...way, ...more.on.slice(1)];
      }
      way = [...way].reverse();
    }
    ways.push(way);
  }
  return ways;
}

// The parts of a line outside an oblong, cut at whole points about 30 m apart.
function outside(line, hole) {
  if (!hole) return [line];
  const parts = [[]];
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 30));
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps];
      if (x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1) parts.at(-1).length && parts.push([]);
      else parts.at(-1).push([x, z]);
    }
  }
  return parts.filter(part => part.length > 1);
}

/**
 * @param {object} o
 * @param {{ width: number, lines: number[][][], cars?: number }[]} o.roads `[x, z]` in metres; `cars`: how many there are on a kilometre, none unless given.
 * @param {(x: number, z: number) => number} o.heightAt Metres.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} [o.hole] Where the world has roads of its own.
 * @param {number} [o.reach=7000] How far from the middle anybody still drives, metres. @param {number} [o.seed=0]
 * @returns {{ ways: Float32Array, count: number, cars: Float32Array, looks: Uint8Array }} `ways`: `count` rows of `WAY_POINTS` points evenly along each, `x, y, z` and the way's length, metres. For each vehicle its row, its place on
 *   it (0 to 1), its speed in metres a second, under 0 against the way, and how far right of the middle it keeps; and its colour, with 255 for a large one.
 */
export function planFarTraffic({ roads, heightAt, hole, reach = 7000, seed = 0 }) {
  const random = mulberry32(seed + 17),
    ways = [],
    cars = [],
    looks = [];
  let count = 0;
  for (const { width, lines, cars: each = 0 } of roads) {
    if (!each) continue;
    for (const way of joined(lines.flatMap(line => outside(line, hole)))) {
      const long = lengthOf(way);
      if (long < SHORT || !way.some(([x, z]) => Math.hypot(x, z) < reach)) continue;
      let i = 0,
        gone = 0,
        side = Math.hypot(way[1][0] - way[0][0], way[1][1] - way[0][1]);
      for (let k = 0; k < WAY_POINTS; k++) {
        const at = (long * k) / (WAY_POINTS - 1);
        while (gone + side < at && i + 2 < way.length) {
          gone += side;
          i++;
          side = Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]);
        }
        const share = side ? Math.min(1, (at - gone) / side) : 0,
          [x, z] = [0, 1].map(axis => way[i][axis] + (way[i + 1][axis] - way[i][axis]) * share);
        ways.push(x, heightAt(x, z), z, long);
      }
      for (let k = 0, many = Math.floor((long / 1000) * each + random()); k < many; k++) {
        const isLarge = random() < LARGE,
          paints = isLarge ? LORRIES : PAINTS,
          paint = paints[Math.floor(random() * paints.length)],
          lanes = Math.max(1, Math.floor(width / 7));
        cars.push(count, random(), (8 + Math.min(14, width * 0.6) * (0.7 + random() * 0.5)) * (random() < 0.5 ? -1 : 1), 1.9 + Math.floor(random() * lanes) * 3.3);
        looks.push(paint >> 16, (paint >> 8) & 255, paint & 255, isLarge ? 255 : 0);
      } // prettier-ignore
      count++;
    }
  }
  return { ways: Float32Array.from(ways), count, cars: Float32Array.from(cars), looks: Uint8Array.from(looks) };
}
