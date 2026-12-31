/**
 * A walk under laths: two rows of slender posts along any line, a beam over each row and thin laths across, bare or for a climber to come. It follows the ground, up a slope or beside steps,
 * and turns with its line. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildLathWalk } from 'roamwright/geometry/towns/lath-walk.js';
 *
 * const faces = new CityFaces();
 * const { solids } = buildLathWalk(faces, { line: [[0, 0], [12, 0], [12, 9]], heightAt: (x, z) => z * 0.1 });
 * ```
 *
 * @level part
 * @need a bare pergola or a slatted roof over a walk that bends or climbs, from a car park to a door
 * @module
 */
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const SUNK = 0.3, // metres its posts go into the ground
  BEAM = 1.15; // of a post's thickness, a beam's

const between = ([ax, az], [bx, bz], t) => [ax + (bx - ax) * t, az + (bz - az) * t];

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} walk
 * @param {number[][]} walk.line Its middle on the ground plan, `[x, z]`.
 * @param {number} [walk.wide=2.4] Metres from one row of posts to the other.
 * @param {number} [walk.high=2.4] Metres to the top of its beams.
 * @param {number} [walk.apart=2.6] Metres from one pair of posts to the next, about.
 * @param {number} [walk.lath=0.45] Metres from one lath to the next, about.
 * @param {number} [walk.post=0.045] Half of a post's thickness, metres.
 * @param {number} [walk.colour=0x4a3428] sRGB of its posts and beams. @param {number} [walk.lathColour] And of its laths; the same if not given.
 * @param {string} [walk.stuff='wood'] What it looks like, a name of `SURFACE`. @param {number} [walk.wear=0.5] 0 to 1.
 * @param {(x: number, z: number) => number} [walk.heightAt] The ground under it, metres.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} Its posts, for whoever walks there.
 */
export function buildLathWalk(
  faces,
  {
    line,
    wide = 2.4,
    high = 2.4,
    apart = 2.6,
    lath = 0.45,
    post = 0.045,
    colour = 0x4a3428,
    lathColour = colour,
    stuff = 'wood',
    wear = 0.5,
    heightAt = () => 0,
  },
) {
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
  const solids = [],
    dress = paint => faces.use(SURFACE[stuff], C(paint), wear);
  // A pair of posts at every corner and between the corners, square to the walk or across the bend.
  const stations = line.flatMap((point, i) => {
    if (i + 1 === line.length) return [point];
    const next = line[i + 1],
      count = Math.max(1, Math.round(Math.hypot(next[0] - point[0], next[1] - point[1]) / apart));
    return Array.from({ length: count }, (_, k) => between(point, next, k / count));
  });
  const pairs = stations.map(([x, z], i) => {
    const ways = [stations[i - 1] && [stations[i - 1], [x, z]], stations[i + 1] && [[x, z], stations[i + 1]]]
        .filter(Boolean)
        .map(([[ax, az], [bx, bz]]) => {
          const long = Math.hypot(bx - ax, bz - az);
          return [(bx - ax) / long, (bz - az) / long];
        }),
      sum = [0, 1].map(axis => ways.reduce((all, way) => all + way[axis], 0)),
      size = Math.hypot(...sum) || 1,
      [ax, az] = sum.map(value => value / size),
      reach = wide / 2 / Math.max(0.5, ax * ways[0][0] + az * ways[0][1]), // the rows keep their distance round a bend
      top = heightAt(x, z) + high;
    return [-1, 1].map(side => [x - az * side * reach, top, z + ax * side * reach]);
  });
  dress(colour);
  for (const pair of pairs)
    for (const [x, top, z] of pair) {
      const foot = Math.min(heightAt(x, z), top - 0.5);
      faces.bar([x, foot - SUNK, z], [x, top, z], post);
      solids.push({
        points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * post, z + b * post]), // prettier-ignore
        y0: foot - SUNK,
        y1: top,
      });
    }
  pairs.slice(1).forEach((pair, i) => {
    for (const side of [0, 1]) faces.bar(pairs[i][side], pair[side], post * BEAM);
  });
  dress(lathColour);
  pairs.slice(1).forEach((pair, i) => {
    const [from, to] = [pairs[i], pair],
      count = Math.max(1, Math.round(Math.hypot(to[0][0] - from[0][0], to[0][2] - from[0][2]) / lath));
    for (let k = i ? 1 : 0; k <= count; k++) {
      const [a, b] = [0, 1].map(side =>
          from[side].map((value, axis) => value + ((to[side][axis] - value) * k) / count + (axis === 1 ? post * 1.8 : 0)),
        ),
        over = 0.12; // of the breadth, how far a lath runs on past the beams
      faces.bar(
        a.map((value, axis) => value - (b[axis] - value) * over),
        b.map((value, axis) => value + (value - a[axis]) * over),
        post * 0.6,
      );
    }
  });
  return { solids };
}
