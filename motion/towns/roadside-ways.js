/**
 * The pavements of a real map's roads as ways one walks: along every kerb that has a pavement behind it, over the mouths of side roads and car parks, over the road where it is crossed, and on
 * to the paths that end close by. So a place has people everywhere its roads go, not only where its map draws a path. Worker-safe.
 *
 * ```js
 * const walk = { width: 2 },
 *   ways = roadsideWays({
 *     sides: [{ line: [[0, 0], [80, 0]], kind: { walk } }, { line: [[80, 6], [0, 6]], kind: { walk } }], // as `dressKerbs` gives them, the pavement to the right
 *     crossings: [{ x: 40, z: 3, over: [0, 1], half: 3 }],
 *     paths: [{ line: [[20, 30], [20, 10]] }],
 *   }); // for `createPlacePeople`
 * ```
 *
 * @level part
 * @need people on the pavements of a real map's roads, and over them where they are crossed
 * @module
 */
import { besideLine } from '../../geometry/ground/kerb-side.js';
import { nearestOnLine, placesAlong } from '../../math/plane/along-line.js';
import { leanLine } from '../../math/plane/lean-line.js';
import { joinWays } from './foot-net.js';

const STRAIGHT = 0.2, // metres a line may lie off its own bends
  LEAST = 6, // metres of a pavement under which nobody walks there
  BROAD = 2.4, // metres, the breadth of the way over a road
  AHEAD = 0.5, // cosine of how far aside of the way at its end what goes on there may lie: straight over a side road, never back over the road itself
  LOOKED = 4, // metres of a pavement by which its way at the end is told
  BRINK = 0.5, // metres of a step down or up that nobody takes
  BODY = 0.3, // metres one is broad to either side
  KERBED = 0.35; // metres from the kerb, the nearest one walks to it

const apart = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz),
  longOf = line => line.slice(1).reduce((sum, point, i) => sum + apart(line[i], point), 0);

// Which way a line goes on at its last point, one unit long.
function onward(line) {
  const [x, z] = line.at(-1),
    from = line.findLast(point => apart(point, [x, z]) > LOOKED) ?? line[0],
    long = apart(from, [x, z]);
  return [(x - from[0]) / long, (z - from[1]) / long];
}

// The place on some lines nearest to a point, and how far off it is.
function nearestOf(lines, [px, pz]) {
  const { x, z, away } = lines
    .map(line => nearestOnLine(line, px, pz))
    .reduce((best, one) => (one.away < best.away ? one : best), { away: Infinity });
  return { off: away, at: [x, z] };
}

// The way along a pavement: its middle, and where a house's corner or a brink comes in there, as near to the kerb as leads by.
function alongKerb(line, width, heightAt) {
  const middle = besideLine(line, width / 2);
  if (!heightAt) return middle;
  const steps = placesAlong(line, 1).map(({ x, z, yaw }) => {
    const [ox, oz] = [Math.cos(yaw), -Math.sin(yaw)],
      at = off => [x + ox * off, z + oz * off],
      kerb = heightAt(...at(KERBED)),
      isLevel = off => Math.abs(heightAt(...at(off)) - kerb) < BRINK;
    let off = width / 2;
    while (off > KERBED && !(isLevel(off) && isLevel(off + BODY))) off -= 0.1;
    return { at, off };
  });
  if (steps.every(({ off }) => off === width / 2)) return middle;
  // one turns aside a step before the corner and back a step behind it
  return steps.map(({ at, off }, i) => at(Math.min(off, steps[i - 1]?.off ?? off, steps[i + 1]?.off ?? off)));
}

/**
 * @param {object} o
 * @param {{ line: number[][], kind: { walk?: { width: number } }, isIsland?: boolean }[]} o.sides The kerbs, what lies behind each to its right (`dressKerbs`, geometry/ground/kerb-side.js).
 * @param {{ line: number[][], width: number }[]} [o.pavements=[]] Pavements told by their own middle: those of a road that is laid apart from the others.
 * @param {{ x: number, z: number, over: number[], half: number }[]} [o.crossings=[]] Where a road is crossed: a place on its middle, the way over it and metres from there to the kerb.
 * @param {{ line: number[][] }[]} [o.paths=[]] Other ways of the map, for one that ends close by to be joined to.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height, metres: with it a way keeps off a brink that comes into the pavement, as the pit under a house whose corner stands there.
 * @param {number} [o.mouth=16] Metres between two ends of pavements up to which one goes straight on: over a side road.
 * @param {number} [o.near=7] Metres from a pavement within which a path's end, or that of a crossing, belongs to it.
 * @returns {{ line: number[][], width: number }[]} The ways, those that meet joined.
 */
export function roadsideWays({ sides, pavements = [], crossings = [], paths = [], heightAt, mouth = 16, near = 7 }) {
  const walks = [
      ...sides
        .filter(({ kind, isIsland, line }) => kind.walk && !isIsland && longOf(line) > LEAST)
        .map(({ kind: { walk }, line }) => ({ line: leanLine(alongKerb(line, walk.width, heightAt), STRAIGHT), width: walk.width })),
      ...pavements.filter(({ line }) => longOf(line) > LEAST).map(({ line, width }) => ({ line: leanLine(line, STRAIGHT), width })),
    ],
    lines = walks.map(({ line }) => line),
    over = line => ({ line, width: BROAD }),
    ends = lines.flatMap(line => [line, line.toReversed()].map(way => ({ at: way.at(-1), way: onward(way) }))),
    leads = ({ at: [ax, az], way }, { at: [bx, bz] }, off) => (bx - ax) * way[0] + (bz - az) * way[1] >= AHEAD * off,
    pairs = ends
      .flatMap((one, i) => ends.slice(i + 1).map(other => ({ one, other, off: apart(one.at, other.at) })))
      .filter(({ one, other, off }) => off < mouth && (off < 0.05 || (leads(one, other, off) && leads(other, one, off))))
      .sort((a, b) => a.off - b.off),
    met = new Set(),
    mouths = [];
  for (const { one, other, off } of pairs) {
    if (met.has(one) || met.has(other)) continue;
    met.add(one).add(other);
    if (off > 0.05) mouths.push(over([one.at, other.at]));
  }
  const crossed = crossings.flatMap(({ x, z, over: [ox, oz], half }) => {
      const [from, to] = [-1, 1].map(side => nearestOf(lines, [x + ox * side * (half + 1), z + oz * side * (half + 1)]));
      return from.off < near && to.off < near && apart(from.at, to.at) > half ? [over([from.at, to.at])] : [];
    }),
    joined = paths.flatMap(({ line }) =>
      [line[0], line.at(-1)].flatMap(end => {
        const { at, off } = nearestOf(lines, end);
        return off < near && off > 0.05 ? [over([end, at])] : [];
      }),
    );
  return joinWays([...walks, ...mouths, ...crossed, ...joined]);
}
