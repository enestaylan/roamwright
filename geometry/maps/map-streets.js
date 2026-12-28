/**
 * The street lines of a map as streets the ground, the houses and the road makers can use: each with its width, a fine line of
 * points, and a level of its own that runs smoothly over the ground's small bumps, as a way that carts use does.
 *
 * What is drawn of them is `layRoads` (rendering/land/road-ribbons.js); where they cross a river, {@link mapBridges} gives the frames
 * `buildStoneBridge` (geometry/towns/bridge-masonry.js) builds.
 *
 * @level place
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { stretchCrossing } from '../../math/plane/polygon.js';
import { nearestPathPoint, pathBox, pathSections } from '../ground/path-field.js';
import { planBridgeFrame } from '../towns/road-bridges.js';

/**
 * How wide a street of each kind is when the data does not say, in metres: the words most open map data uses, and `main`, `lane`
 * and `alley` for an old town. A kind that is not here is 5 m wide.
 */
export const STREET_WIDTHS = Object.freeze({
  motorway: 24,
  trunk: 15,
  primary: 11,
  secondary: 9,
  tertiary: 7.5,
  main: 7.5,
  residential: 5.5,
  unclassified: 5.5,
  living_street: 5,
  pedestrian: 5,
  service: 3.6,
  lane: 3.6,
  track: 3,
  alley: 2.4,
  steps: 2.2,
  footway: 1.8,
  bridleway: 2,
  cycleway: 2.4,
  path: 1.4,
});
/** The kinds that only feet have worn: drawn as a trail, not as a road. */
export const FOOT_WAYS = new Set(['path', 'bridleway']);

const STEP = 3, // metres between the points of a street's fine line
  EVEN = 12, // metres either way over which its level is evened out
  CELL = 64; // metres to a cell of the index

// How far a point lies past the end of a line, along the line's last stretch: 0 beside it. A street does not level the ground ahead of it.
function pastEnd(line, t, x, z) {
  if (t > 0 && t < 1) return 0;
  const [end, before] = t > 0 ? [line.at(-1), line.at(-2)] : [line[0], line[1]],
    [outX, outZ] = [end[0] - before[0], end[1] - before[1]];
  return Math.max(0, ((x - end[0]) * outX + (z - end[1]) * outZ) / (Math.hypot(outX, outZ) || 1));
}

/**
 * @typedef {object} LaidStreet
 * @property {[number, number][]} pts - The line as the map has it.
 * @property {[number, number][]} fine - The same as a smooth curve, a point every 3 m.
 * @property {number} w - Its width in metres.
 * @property {string} kind - Its kind (`street` where the data has none).
 * @property {boolean} foot - Whether it is a trail of feet ({@link FOOT_WAYS}).
 * @property {Float32Array} levels - The height of its middle at each point of `fine`, metres.
 */

/**
 * Lay a map's street lines.
 * @param {import('./map-features.js').MapStreet[]} streets - The streets, mended (`mendMapData`).
 * @param {(x: number, z: number) => number} ground - The height of the ground before any street is laid in it.
 * @returns {{ streets: LaidStreet[], levelAt: (x: number, z: number, verge: number, out: { share: number, level: number, edge: number }) => boolean, distanceAt: (x: number, z: number) => number }}
 *   `levelAt` tells whether a street passes within `verge` metres of a place and writes how far the place is the street's (1 on
 *   it, falling to 0 over the verge), the street's level and the metres to its edge (less than 0 on it); where several meet, their
 *   levels are blended. `distanceAt` gives the metres to the nearest street's edge, or Infinity past 64 m.
 */
export function layMapStreets(streets, ground) {
  const laid = streets.map(({ line, kind = 'street', width }) => {
    const fine = spacedCurve(line, STEP),
      raw = fine.map(([x, z]) => ground(x, z)),
      span = Math.round(EVEN / STEP),
      levels = Float32Array.from(raw, (_, i) => {
        // as far behind as before, so that a street that climbs to its end reaches the height it ends at
        const even = Math.min(span, i, raw.length - 1 - i);
        let sum = 0;
        for (let k = i - even; k <= i + even; k++) sum += raw[k];
        return sum / (2 * even + 1);
      });
    return { pts: line, fine, w: width > 0 ? width : (STREET_WIDTHS[kind] ?? 5), kind, foot: FOOT_WAYS.has(kind), levels };
  });
  // Each street by the cells its stretches pass, so that a place asks only those beside it.
  const cells = new Map(),
    paths = laid.map(street => ({ line: street.fine, box: pathBox(street.fine), sections: pathSections(street.fine), street }));
  for (const path of paths) {
    const seen = new Set();
    for (const [x, z] of path.line)
      for (let j = Math.floor(z / CELL) - 1; j <= Math.floor(z / CELL) + 1; j++)
        for (let i = Math.floor(x / CELL) - 1; i <= Math.floor(x / CELL) + 1; i++) {
          const key = i * 65536 + j;
          if (seen.has(key)) continue;
          seen.add(key);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(path);
        }
  }
  const nearTo = (x, z) => cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
  const near = { d: 0, t: 0, side: 1 };

  function levelAt(x, z, verge, out) {
    let weights = 0,
      sum = 0,
      share = 0,
      edge = Infinity;
    for (const path of nearTo(x, z) ?? []) {
      const { street } = path;
      if (!nearestPathPoint(path, x, z, street.w / 2 + verge, near)) continue;
      const weight = sstep(verge, 0, near.d - street.w / 2) * sstep(street.w / 2 + verge, 0, pastEnd(street.fine, near.t, x, z)) + 1e-6,
        along = near.t * (street.fine.length - 1),
        first = Math.min(street.fine.length - 2, Math.floor(along));
      sum += weight * lerp(street.levels[first], street.levels[first + 1], along - first);
      weights += weight;
      share = Math.max(share, weight);
      edge = Math.min(edge, near.d - street.w / 2);
    }
    if (!weights) return false;
    out.share = clamp(share, 0, 1);
    out.level = sum / weights;
    out.edge = edge;
    return true;
  }
  function distanceAt(x, z) {
    let best = Infinity;
    for (const path of nearTo(x, z) ?? []) if (nearestPathPoint(path, x, z, CELL, near)) best = Math.min(best, near.d - path.street.w / 2);
    return best;
  }
  return { streets: laid, levelAt, distanceAt };
}

/** How a street is carried over a river, in metres unless said. */
export const MAP_BRIDGE_SHAPE = {
  /** The span over the river's width, both banks together. */
  margin: 9,
  /** The roadway over the water at the least: over a ditch, more for each metre of the river's width, and at the most. An arch
   *  stands open over the water at the last of these; lower than that it is drowned to its crown. */
  clear: [1.7, 0.12, 3.4],
  /** How steeply a street climbs to its bridge, as rise over run: a loaded cart's. */
  climb: 0.1,
};

// The roadway's least height over a river's water.
const clearOf = (width, [least, more, most]) => Math.min(most, least + more * width);

// Every place where a street crosses a river: the points of both lines after it, the metres of water under the street there (more
// where it crosses at a slant), and the water's level.
function crossingsOf(street, rivers) {
  const found = [],
    [west, east, north, south] = pathBox(street.fine);
  for (const river of rivers) {
    const box = river.box ?? pathBox(river.line);
    if (west > box[1] || east < box[0] || north > box[3] || south < box[2]) continue;
    // only the stretches of the river that pass by the street are held against it
    const beside = [];
    for (let k = 1; k < river.line.length; k++) {
      const [c, d] = [river.line[k - 1], river.line[k]];
      if (Math.max(c[0], d[0]) >= west && Math.min(c[0], d[0]) <= east && Math.max(c[1], d[1]) >= north && Math.min(c[1], d[1]) <= south)
        beside.push(k);
    }
    for (let i = 1; beside.length && i < street.fine.length; i++)
      for (const k of beside) {
        const [a, b, c, d] = [street.fine[i - 1], street.fine[i], river.line[k - 1], river.line[k]];
        if (Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.min(c[0], d[0]) > Math.max(a[0], b[0])) continue;
        const cross = stretchCrossing(a, b, c, d);
        if (!cross) continue;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - c[0], d[1] - c[1]),
          slant = Math.abs((b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])) / (length || 1);
        found.push({
          at: cross.at,
          point: i,
          width: river.width,
          across: river.width / Math.max(0.5, slant),
          water: river.level(Math.min(1, k / (river.line.length - 1) / river.mouthT)),
        });
      }
  }
  return found;
}

/**
 * Let streets climb to the bridges that carry them over the rivers: near a crossing a street's level is raised to the height its
 * roadway will have, so that the ground laid under it is a ramp and nobody meets a step.
 * @param {LaidStreet[]} streets - The streets; their `levels` are changed.
 * @param {{ line: [number, number][], width: number, level: (t: number) => number, mouthT: number }[]} rivers - The rivers as the
 *   ground has them (`channels` of `createLandWaters`).
 * @param {Partial<typeof MAP_BRIDGE_SHAPE>} [shape] - Changes to {@link MAP_BRIDGE_SHAPE}: the same as {@link mapBridges} is given.
 * @returns {{ x: number, z: number, deck: number, from: number, to: number, reach: number }[]} The ramps, two to a crossing at
 *   (x, z), up to the bridge's roadway at the height `deck`: they stand whole from `to` metres from the crossing out to `reach`, and nearer it
 *   end at `from`, inside the masonry of the bridge's end.
 */
export function climbToBridges(streets, rivers, shape = {}) {
  const { margin, clear, climb } = { ...MAP_BRIDGE_SHAPE, ...shape },
    ramps = [];
  for (const street of streets)
    for (const { at, across, water, width } of crossingsOf(street, rivers)) {
      const deck = water + clearOf(width, clear),
        half = (across + margin) / 2 + 1.5; // level for a cart's length before the bridge
      street.fine.forEach(([x, z], i) => {
        const out = Math.max(0, Math.hypot(x - at[0], z - at[1]) - half);
        street.levels[i] = Math.max(street.levels[i], deck - out * climb);
      });
      ramps.push({ x: at[0], z: at[1], deck, from: (across + margin) / 2 - 2.5, to: (across + margin) / 2, reach: half + 5 / climb });
    }
  return ramps;
}

/**
 * A bridge wherever a street crosses a river, whether or not the data knows of one: a cart cannot swim.
 * @param {LaidStreet[]} streets - The streets.
 * @param {{ line: [number, number][], width: number, level: (t: number) => number, mouthT: number }[]} rivers - The rivers as the
 *   ground has them (`channels` of `createLandWaters`).
 * @param {(x: number, z: number) => number} ground - The finished ground's height.
 * @param {Partial<typeof MAP_BRIDGE_SHAPE>} [shape] - Changes to {@link MAP_BRIDGE_SHAPE}.
 * @returns {object[]} A frame to each, as `buildStoneBridge` takes it: the middle, the turn, the span, the roadway's height,
 *   `w` the half width, `river` the water's width, and `street` the street it carries.
 */
export function mapBridges(streets, rivers, ground, shape = {}) {
  const { margin, clear } = { ...MAP_BRIDGE_SHAPE, ...shape },
    bridges = [];
  for (const street of streets)
    for (const { at, point, across, water, width } of crossingsOf(street, rivers)) {
      if (bridges.some(one => Math.hypot(one.x - at[0], one.z - at[1]) < width)) continue;
      const half = street.w / 2 + 0.4,
        line = street.fine.slice();
      line[point] = at;
      const frame = planBridgeFrame(line, point, across + margin, { halfWidth: half, ground, tangentSpan: 3 });
      bridges.push({ ...frame, y: Math.max(frame.y, water + clearOf(width, clear)), w: half, river: across, street });
    }
  return bridges;
}

/**
 * A street in the pieces that lie on the ground: its line, without the spans its bridges carry. A strip laid on the whole line
 * would go down through the water.
 * @param {LaidStreet} street - The street.
 * @param {object[]} bridges - The bridges ({@link mapBridges}).
 * @returns {[number, number][][]} The lines, in order along the street, each of two points at least.
 */
export function streetStretches(street, bridges) {
  const spans = bridges.filter(bridge => bridge.street === street),
    stretches = [[]];
  for (const [x, z] of street.fine) {
    if (spans.some(span => Math.hypot(x - span.x, z - span.z) < span.len / 2 - 1)) {
      if (stretches.at(-1).length) stretches.push([]);
    } else stretches.at(-1).push([x, z]);
  }
  return stretches.filter(line => line.length > 1);
}
