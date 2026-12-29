/**
 * What is painted on a road, as areas for a laid ground: broad bars where people cross, with studded plates at both kerbs, lines whole or
 * dashed between the lanes, a strip of colour for bicycles, a line to stop at. Each row follows a line of its own, bent as it may be. Worker-safe.
 *
 * ```js
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 * import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
 *
 * const marks = roadMarks([
 *   { line: [[0, 0], [14, 0]], bars: { long: 3.4, wide: 0.6, gap: 0.6 }, plates: { colour: 0xd8a51f, rise: 0.15, group: 'pavement' } }, // a crossing
 *   { line: [[7, 4], [7, 90]], at: [-3.3, 0, 3.3], width: 0.12, dash: [3, 9] }, // four lanes
 *   { line: [[7, 4], [9, 50], [7, 90]], at: [6.2], width: 1.8, colour: 0x3f7f58 }, // a green strip for bicycles
 * ]);
 * const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 24, z1: 96 }, areas: marks, base: { surface: 'asphalt', colour: 0x4a4a4c } });
 * ```
 *
 * @level part
 * @need marks on a road: crossings, lines between lanes, a strip for bicycles
 * @module
 */

/** What a mark is where its row does not say: white paint, well trodden. `under` is how bright the road shows where the paint is worn off, 0 to 1; as a new, dark one unless given. */
export const ROAD_MARK = Object.freeze({ surface: 'marking', colour: 0xe4e2da, wear: 0.35, width: 0.12 });

/**
 * What the surface `marking` takes as its seed for the road that shows through it.
 *
 * @param {number} under How bright that road is, 0 to 1, linear.
 * @returns {number} 1 to 250.
 */
export const markSeed = under => Math.max(1, Math.min(250, Math.round(under * 250)));

const PLATE = { inset: 0.45, deep: 0.6, wide: 1.5, colour: 0xd9a520, surface: 'tile', wear: 0.5, seed: 30 },
  LEAST = 0.3; // metres of a dash that is still painted

/**
 * One row of marks.
 * @typedef {object} RoadMark
 * @property {number[][]} line `[x, z]` points, metres: the middle of the lane or the road, or, for bars, from kerb to kerb.
 * @property {number[]} [at=[0]] How far to the right of it each line is painted, as one goes along it.
 * @property {number} [width] How broad each is. @property {number[]} [dash] Metres painted and metres left out; whole if not given. @property {number} [least] Metres of a stroke or of a dash's rest that is still painted.
 * @property {number[]} [ends=[0, 0]] Metres left out at its two ends.
 * @property {{ long: number, wide: number, gap: number }} [bars] A crossing in place of lines: bars `long` metres across the way of those who cross, each `wide`, with `gap` between.
 * @property {Partial<typeof PLATE> & { rise?: number, group?: string }} [plates] The studded plates beyond both its ends, which are felt underfoot, `inset` metres from the kerb; `rise` and `group` are the pavement's, on which they lie.
 * @property {string} [surface] @property {number} [colour] sRGB. @property {number} [wear] @property {number} [under] As {@link ROAD_MARK}'s. @property {number} [y] The height they lie at, where the road under them has one of its own. @property {number} [rise] Or how much higher than the land, as the road has it.
 */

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
  return line.map(([x, z], i) => {
    const legs = [line[i - 1] && [line[i - 1], line[i]], line[i + 1] && [line[i], line[i + 1]]].filter(Boolean),
      outs = legs.map(([a, b]) => {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      }),
      [ox, oz] = [outs[0][0] + outs.at(-1)[0], outs[0][1] + outs.at(-1)[1]],
      reach = (2 * by) / (ox * ox + oz * oz);
    return [x + ox * reach, z + oz * reach];
  });
}

// A stretch of a line, with the corners it goes round.
function stretch(line, from, to) {
  const start = onLine(line, from),
    end = onLine(line, to);
  return [start.point, ...line.slice(start.leg + 1, end.leg + 1), end.point];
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

/**
 * Marks for a laid ground.
 *
 * @param {RoadMark[]} rows
 * @returns {object[]} Areas for `layGround`; they come after the road's and the pavement's own, which they lie on.
 */
export function roadMarks(rows) {
  return rows.flatMap(
    ({ line, at = [0], width = ROAD_MARK.width, dash = null, least = LEAST, ends = [0, 0], bars, plates, rise, under, ...more }) => {
      const { surface, colour, wear, y } = { ...ROAD_MARK, ...more },
        look = {
          surface,
          colour,
          wear,
          group: 'marks',
          edge: false, // paint has no step: nothing is looked for along it
          ...(under && { seed: markSeed(under) }),
          ...(y !== undefined && { y }),
          ...(rise !== undefined && { rise }),
        };
      if (bars) return crossing({ line, bars, plates }, look);
      return at.flatMap(by => {
        const own = aside(line, by),
          until = lengthOf(own) - ends[1],
          [paint, gap] = dash ?? [Infinity, 0],
          areas = [];
        for (let from = ends[0]; from < until - least; from += paint + gap)
          areas.push({ ...look, line: stretch(own, from, Math.min(until, from + paint)), width });
        return areas;
      });
    },
  );
}
