/**
 * What lies on a road, as areas for a laid ground: broad bars where people cross, with flared ramps or studded plates at the kerbs, lines whole or
 * dashed between the lanes, a strip of colour for bicycles, a line to stop at, a speed hump. A hump is straight, other marks can bend. Worker-safe.
 *
 * ```js
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 * import { roadMarks, crossingApron } from 'roamwright/geometry/ground/road-marks.js';
 *
 * const marks = roadMarks([
 *   { line: [[0, 0], [14, 0]], bars: { long: 3.4, wide: 0.6, gap: 0.6 }, plates: { colour: 0xd8a51f, rise: 0.15, group: 'pavement' } }, // a crossing
 *   { line: [[0, 12], [6, 12]], hump: { high: 0.06, deep: 0.5, panel: 0.45, alternate: 0xb59a4e }, colour: 0x38393b }, // over the lane
 *   { line: [[7, 4], [7, 90]], at: [-3.3, 0, 3.3], width: 0.12, dash: [3, 9] }, // four lanes
 *   { line: [[7, 4], [9, 50], [7, 90]], at: [6.2], width: 1.8, colour: 0x3f7f58 }, // a green strip for bicycles
 * ]);
 * // Follow a finished island kerb round its tips. The road lies to the left, so its edge line takes a negative offset.
 * const island = [[8, 21], [18, 21], [18, 25], [8, 25]];
 * marks.push(...roadMarks([{ line: [...island, island[0]], at: [-0.25] }]));
 * const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 24, z1: 96 }, areas: marks, base: { surface: 'asphalt', colour: 0x4a4a4c } });
 * const ramp = crossingApron({ from: [13.5, 0], to: [15.7, 0], run: 1.5 }); // before a road ending at x = 14
 * const exposed = crossingApron({ from: [0, 0], to: [0, 3], paving: { edge: null } }); // no kerb across its foot
 * ```
 *
 * @level part
 * @need marks on a road: crossings, lines between lanes, a strip for bicycles
 * @module
 */

import { stretchCrossing } from '../../math/plane/polygon.js';
import { stretchesOf } from './area-edges.js';
import { luminanceOf, SRGB2LIN } from '../../math/numbers/color.js';

/** What a mark is where its row does not say: white paint, well trodden. `under` is how bright the road shows where the paint is worn off, 0 to 1; as a new, dark one unless given. */
export const ROAD_MARK = Object.freeze({ surface: 'marking', colour: 0xe4e2da, wear: 0.35, width: 0.12 });

/**
 * What the surface `marking` takes as its seed for the road that shows through it.
 *
 * @param {number} under How bright that road is, 0 to 1, linear.
 * @returns {number} 1 to 250.
 */
export const markSeed = under => Math.max(1, Math.min(250, Math.round(under * 250)));

const PLATE = { inset: 0.45, deep: 0.6, wide: 1.5, colour: 0xd9a520, surface: 'tactile', wear: 0.5, seed: 0 },
  APRON = { surface: 'concrete', colour: 0xbcb8b1, group: 'paving' },
  LEAST = 0.3; // metres of a dash that is still painted

/**
 * One row of marks.
 * @typedef {object} RoadMark
 * @property {number[][]} line `[x, z]` points, metres: the middle of the lane or the road, or, for bars, from kerb to kerb. Repeat the first point at the end for a closed loop.
 * @property {number[]} [at=[0]] How far to the right of it each line is painted, as one goes along it.
 * @property {number} [width] How broad each is. @property {number[]} [dash] Metres painted and metres left out; whole if not given. @property {number} [least] Metres of a stroke or of a dash's rest that is still painted.
 * @property {number[]} [ends=[0, 0]] Metres left out at its two ends.
 * @property {number[][]} [gaps] Intervals `[from, to]` in metres along the centre line where longitudinal paint stops. Dashes start again beyond each gap.
 * @property {{ long: number, wide: number, gap: number }} [bars] A crossing in place of lines: bars `long` metres across the way of those who cross, each `wide`, with `gap` between.
 * @property {{ high: number, deep: number, panel?: number, alternate?: number }} [hump] A raised strip between two points across the road. Metres high and deep,
 *   including round ends. With `alternate`, every second panel (about `panel` metres, default 0.5) has this colour.
 * @property {Partial<typeof PLATE> & { rise?: number, group?: string }} [plates] The studded plates beyond both its ends, which are felt underfoot, `inset` metres from the kerb; `rise` and `group` are the pavement's, on which they lie.
 * @property {number} [seed] Pattern of the surface. For `tactile`, zero gives studs and 1 to 8 gives that many ribs to a tile, along the line.
 * @property {boolean} [follows] Turn the pattern with the line. On by default for tactile strips.
 * @property {string} [surface] @property {number} [colour] sRGB. @property {number} [wear] @property {number} [under] As {@link ROAD_MARK}'s. @property {number} [y] The height they lie at, where the road under them has one of its own. @property {number} [rise] Or how much higher than the land, as the road has it.
 */

/**
 * A straight line across a carriageway, left to right in the direction of travel.
 * @param {{x: number, z: number, aside: number[]}} place A point on the centre line with its right-hand unit vector, as from `nearestOnLine`.
 * @param {number} width Metres between the ends.
 * @param {number} [ahead=0] Move both ends this many metres forward along the tangent. Negative puts a stop line before a crossing.
 * @returns {number[][]} Two points for `roadMarks`.
 */
export function acrossRoad({ x, z, aside: [ax, az] }, width, ahead = 0) {
  return [-width / 2, width / 2].map(d => [x + ax * d + az * ahead, z + az * d - ax * ahead]);
}

/**
 * Match the asphalt exposed under worn paint to a road colour.
 * @param {number} colour Road colour in sRGB, for example 0xa4a5a3.
 * @returns {number} Linear brightness for `under` on lines, symbols and parking bays.
 */
export function roadBrightness(colour) {
  return luminanceOf({ r: SRGB2LIN[(colour >> 16) & 255], g: SRGB2LIN[(colour >> 8) & 255], b: SRGB2LIN[colour & 255] });
}

// The point so many metres along a line, and the way it runs there.
function onLine(line, along) {
  let left = along;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left > long && i + 2 < line.length) {
      left -= long;
      continue;
    }
    const way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    return { point: [a[0] + way[0] * left, a[1] + way[1] * left], way, leg: i };
  }
  throw new RangeError('roadMarks: a line has two points at least');
}

const lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

// The line drawn aside, its corners mitred.
function aside(line, by) {
  if (!by) return line;
  const closed = line.length > 3 && line[0][0] === line.at(-1)[0] && line[0][1] === line.at(-1)[1];
  const own = line.map(([x, z], i) => {
    const before = line[i - 1] ?? (closed && line.at(-2)),
      after = line[i + 1] ?? (closed && line[1]),
      legs = [before && [before, line[i]], after && [line[i], after]].filter(Boolean),
      outs = legs.map(([a, b]) => {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      }),
      [ox, oz] = [outs[0][0] + outs.at(-1)[0], outs[0][1] + outs.at(-1)[1]],
      reach = (2 * by) / (ox * ox + oz * oz);
    return [x + ox * reach, z + oz * reach];
  });
  // A short inside leg can run backwards between mitres. Join its neighbours where they cross.
  // Keep both indices until gaps have been carried over from the centre of the road.
  for (let i = 2; i < own.length - 1; i++) {
    const a = own[i - 1],
      b = own[i];
    if ((b[0] - a[0]) * (line[i][0] - line[i - 1][0]) + (b[1] - a[1]) * (line[i][1] - line[i - 1][1]) > 0) continue;
    const meeting = stretchCrossing(own[i - 2], a, b, own[i + 1]);
    if (meeting) own[i - 1] = own[i] = meeting.at;
  }
  return own;
}

/**
 * Where a stripe, pavement or row of fittings has to break. Test the offset path but return distances along the original, even round a bend.
 * For the right edge of a six-metre road, `roadGaps(line, 3.15, coveredBy(kerbs))` finds the turns through the kerb.
 *
 * @param {number[][]} line Centre line as for {@link roadMarks}.
 * @param {number} offset Metres to its right to look, negative for the left.
 * @param {(x:number,z:number) => boolean} omit Whether this point is in a gap. Sampled at most half a metre apart.
 * @returns {number[][]} Intervals in metres for `gaps` in {@link roadMarks}.
 */
export function roadGaps(line, offset, omit) {
  const own = aside(line, offset),
    gaps = [];
  let passed = 0;
  for (let i = 1; i < own.length; i++) {
    const [x, z] = own[i - 1],
      dx = own[i][0] - x,
      dz = own[i][1] - z,
      length = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]),
      side = Math.hypot(dx, dz);
    if (side > 0) {
      for (const { from, to, there } of stretchesOf(side, d => omit(x + (dx * d) / side, z + (dz * d) / side))) {
        if (!there) continue;
        const end = passed + (length * to) / side;
        if (!from && gaps.length && Math.abs(gaps.at(-1)[1] - passed) < 1e-6) gaps.at(-1)[1] = end;
        else gaps.push([passed + (length * from) / side, end]);
      }
    } else if (gaps.length && Math.abs(gaps.at(-1)[1] - passed) < 1e-6) gaps.at(-1)[1] = passed + length;
    passed += length;
  }
  return gaps;
}

// A stretch of a line, with the corners it goes round.
function stretch(line, from, to) {
  const start = onLine(line, from),
    end = onLine(line, to);
  const first = line[start.leg + 1];
  // A gap can end exactly on a bend. A repeated point there would leave the strip with no normal.
  const skip = Math.hypot(first[0] - start.point[0], first[1] - start.point[1]) < 1e-8;
  const points = [start.point];
  for (let i = start.leg + (skip ? 2 : 1); i <= end.leg; i++) {
    if (line[i] !== line[i - 1]) points.push(line[i]);
  }
  points.push(end.point);
  return points;
}

const quad = ([x, z], [ax, az], along, across) =>
  [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([u, v]) => [x + (ax * u * along - az * v * across) / 2, z + (az * u * along + ax * v * across) / 2]);

function crossing({ line, bars, plates }, look) {
  const long = lengthOf(line),
    count = Math.max(1, Math.floor((long + bars.gap) / (bars.wide + bars.gap))),
    first = (long - count * bars.wide - (count - 1) * bars.gap) / 2 + bars.wide / 2,
    areas = [];
  for (let i = 0; i < count; i++) {
    const { point, way } = onLine(line, first + i * (bars.wide + bars.gap));
    areas.push({ ...look, points: quad(point, way, bars.wide, bars.long) });
  }
  if (!plates) return areas;
  const { inset, deep, wide, ...plate } = { ...PLATE, ...plates };
  for (const [along, out] of [
    [0, -1],
    [long, 1],
  ]) {
    const { point, way } = onLine(line, along),
      beyond = out * (inset + deep / 2);
    areas.push({ ...plate, points: quad([point[0] + way[0] * beyond, point[1] + way[1] * beyond], way, deep, wide) });
  }
  return areas;
}

// The wheel runs over a parabola. Cut the same profile into the ground so that even a coarse patch has vertices on its crest.
function speedHump(line, { high, deep, panel = 0.5, alternate }, look) {
  const length = lengthOf(line);
  if (line.length !== 2 || !(length > deep && deep > 0 && high > 0 && panel > 0))
    throw new RangeError('roadMarks: a hump needs two ends further apart than its depth, and positive dimensions');
  const [[x, z], [bx, bz]] = line,
    dx = (bx - x) / length,
    dz = (bz - z) / length,
    radius = deep / 2,
    span = length - deep,
    point = (u, v) => [x + dx * (radius + u) - dz * v, z + dz * (radius + u) + dx * v],
    crown = [...point(0, 0), dx, dz, span, radius, high],
    count = alternate === undefined ? 1 : Math.max(1, Math.round(span / panel)),
    bands = 5, // at most 1% of the height between a chord and the curve
    areas = [];
  function lay(points, colour) {
    areas.push({ ...look, points, colour, crown });
  }
  for (let i = 0; i < count; i++) {
    const a = (span * i) / count,
      b = (span * (i + 1)) / count;
    for (let j = -bands; j < bands; j++) {
      const v = (radius * j) / bands,
        w = (radius * (j + 1)) / bands;
      lay([point(a, v), point(a, w), point(b, w), point(b, v)], i % 2 ? alternate : look.colour);
    }
  }
  // Round off both ends into the gutter. Ring boundaries meet the long strips at the same heights.
  const steps = 12;
  for (const side of [-1, 1]) {
    const end = side < 0 ? 0 : span;
    function tip(i, j) {
      const a = (Math.PI * i) / steps,
        r = (radius * j) / bands;
      return point(end + side * Math.sin(a) * r, Math.cos(a) * r);
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < bands; j++) lay([tip(i, j), tip(i, j + 1), tip(i + 1, j + 1), tip(i + 1, j)], look.colour);
  }
  return areas;
}

// A line on the outside of a bend is longer. Carry the same fraction of each leg onto it so the breaks still face one another.
function onOffset(line, own, distance) {
  if (line === own) return distance;
  let at = 0;
  for (let i = 1; i < line.length; i++) {
    const length = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]),
      side = Math.hypot(own[i][0] - own[i - 1][0], own[i][1] - own[i - 1][1]);
    if (distance <= length) return at + side * (distance / length);
    distance -= length;
    at += side;
  }
  return at;
}

/**
 * Marks for a laid ground.
 *
 * @param {RoadMark[]} rows
 * @returns {object[]} Areas for `layGround`; they come after the road's and the pavement's own, which they lie on.
 */
export function roadMarks(rows) {
  return rows.flatMap(
    ({
      line,
      at = [0],
      width = ROAD_MARK.width,
      dash = null,
      least = LEAST,
      ends = [0, 0],
      gaps = [],
      bars,
      plates,
      hump,
      rise,
      ...more
    }) => {
      const { surface, colour, wear, y, under, seed, follows = surface === 'tactile' } = { ...ROAD_MARK, ...more },
        look = { surface, colour, wear, group: 'marks', ...(y !== undefined && { y }), ...(rise !== undefined && { rise }) };
      if (surface === 'marking' && under !== undefined) look.seed = markSeed(under);
      if (!hump) look.edge = false;
      if (hump) return speedHump(line, hump, look);
      if (bars) return crossing({ line, bars, plates }, look);
      const breaks = gaps.slice().sort((a, b) => a[0] - b[0]);
      return at.flatMap(by => {
        const own = aside(line, by),
          until = lengthOf(own) - ends[1],
          [paint, gap] = dash ?? [Infinity, 0],
          areas = [];
        let start = ends[0];
        function draw(to) {
          for (let from = start; from < to - least; from += paint + gap)
            areas.push({
              ...look,
              line: stretch(own, from, Math.min(to, from + paint)),
              width,
              ...(surface !== 'marking' && seed !== undefined && { seed }),
              ...(follows && { follows }),
            });
        }
        for (const [a, b] of breaks) {
          if (!(b > a)) throw new RangeError('roadMarks: a gap ends after it begins');
          draw(Math.min(until, onOffset(line, own, a)));
          start = Math.max(start, onOffset(line, own, b));
          if (start >= until) break;
        }
        draw(until);
        return areas;
      });
    },
  );
}

/**
 * Lower a pavement at a crossing, with sloping sides that meet the surrounding walk even on a hill.
 * Lay after the walk and before the road. Extend the low end under the road so its kerb cuts the apron to shape.
 * Where the ramp itself cuts into the road, use `paving: { edge: null }` to close the exposed ends of the flares.
 *
 * @param {object} options
 * @param {number[]} options.from Point in the road, [x, z].
 * @param {number[]} options.to Top on the walk, or a point on the opposite carriageway for a cut through a refuge.
 * @param {number} [options.run=1.5] Final metres rising to the walk. Use zero across a refuge.
 * @param {number} [options.width=2.4] Clear width at the foot, metres.
 * @param {number} [options.flare=1] Metres the pavement slopes away on either side.
 * @param {number} [options.rise=-0.13] The road's height relative to the land, metres.
 * @param {object} [options.paving] Surface, colour and other finish of a ground area.
 * @returns {object[]} Areas for `layGround`, including the cuts along the folds of the ramp.
 */
export function crossingApron({ from, to, run = 1.5, width = 2.4, flare = 1, rise = -0.13, paving }) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    length = Math.hypot(dx, dz);
  if (!(length > run && run >= 0 && width > 0 && flare > 0)) throw new RangeError('A crossing needs a low end, a clear way and two flares');
  const at = (along, across) => [from[0] + (along * dx - across * dz) / length, from[1] + (along * dz + across * dx) / length],
    half = width / 2,
    full = half + flare,
    foot = length - run,
    // A separate kerb usually closes the foot. Never run a paving stone around each fold.
    finish = { ...APRON, ...paving, edge: paving?.edge === null ? null : false, rise },
    areas = [{ ...finish, points: [at(0, -half), at(0, half), at(foot, half), at(foot, -half)] }];
  // Across a wing the rise depends only on distance from the clear strip. On its diagonal it equals the rise up the ramp.
  for (const side of [-1, 1]) {
    const inner = at(0, side * half),
      outer = at(0, side * full);
    areas.push({ ...finish, points: [inner, outer, at(length, side * full), at(foot, side * half)], meet: [...inner, ...outer] });
  }
  if (run)
    areas.push({
      ...finish,
      points: [at(foot, -half), at(foot, half), at(length, full), at(length, -full)],
      meet: [...at(foot, 0), ...to],
    });
  return areas;
}
