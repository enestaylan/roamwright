/**
 * Houses that stand wall to wall, each told of the others: where a neighbour goes up higher, a roof, its eaves, its gutter and the crown of a wall end at the neighbour's wall and do not come out
 * in its rooms. A world hands all its plans over once; whoever reads one of them then knows what stands beside it. A gabled roof stands free: it is not cut. Worker-safe.
 *
 * ```js
 * const low = { name: 'low', at: [0, 0], outline: [[0, 0], [0, 8], [8, 8], [8, 0]], roof: { kind: 'pitched' }, storeys: [{ height: 3, rooms: { name: 'room' } }] },
 *   high = { ...low, name: 'high', at: [8, 0], storeys: [{ height: 6, rooms: { name: 'hall' } }] };
 * const [first, second] = withNeighbours([low, high]);
 * console.log(first.beside[0].top, second.beside[0].top); // 6 3: metres over the ground floor of each
 * ```
 *
 * @level part
 * @need two houses wall to wall, with no eave of the one in the rooms of the other
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';

const NEAR = 2.5, // metres between two houses from which on neither says anything of the other
  RISE = 0.3, // metres a neighbour goes up over a wall's top at the least, to end what stands out of it
  STEP = 0.2, // metres along a wall from one place that is looked at to the next
  OUT = [0.1, 0.3, 0.55]; // and before it, where an eave would be

/**
 * @typedef {object} Neighbour
 * @property {number[][]} outline Of its top storey, in the plan's own frame.
 * @property {number} low How high its lowest floor lies over the plan's ground floor, metres.
 * @property {number} top And its walls end.
 */

// A house where it stands in the world: the outlines of its storeys, each with how high its walls go up, and the box round all of it.
function placed({ at = [0, 0], y = 0, turn = 0, storeys, outline, cellars = 0 }) {
  if (!storeys?.length || !outline) return null;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    ringOf = storey => storey.outline ?? outline,
    highOf = some => some.reduce((sum, { height }) => sum + height, 0),
    low = y - highOf(storeys.slice(0, cellars)),
    // a wing that ends lower is a neighbour of its own
    rings = [...new Set(storeys.map(ringOf))].map(ring => ({
      top: low + highOf(storeys.slice(0, storeys.findLastIndex(storey => ringOf(storey) === ring) + 1)),
      points: cleanOutline(ring).map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]),
    })),
    [xs, zs] = [0, 1].map(axis => rings.flatMap(({ points }) => points.map(point => point[axis])));
  return { at, y, cos, sin, rings, low, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
}

const isBy = ({ box: [x0, x1, z0, z1] }, { box: [a0, a1, b0, b1] }) =>
  a0 <= x1 + NEAR && a1 >= x0 - NEAR && b0 <= z1 + NEAR && b1 >= z0 - NEAR;

/**
 * @param {object[]} plans As `readBuilding` takes them.
 * @returns {object[]} The same, each that has others by it with `beside`, a list of {@link Neighbour}.
 */
export function withNeighbours(plans) {
  const houses = plans.map(placed);
  return plans.map((plan, i) => {
    const own = houses[i];
    if (!own) return plan;
    const beside = houses
      .filter((other, k) => k !== i && other && isBy(own, other))
      .flatMap(other =>
        other.rings.map(({ top, points }) => ({
          ...{ low: other.low - own.y, top: top - own.y },
          outline: points.map(([x, z]) => {
            const [dx, dz] = [x - own.at[0], z - own.at[1]];
            return [dx * own.cos - dz * own.sin, dx * own.sin + dz * own.cos];
          }),
        })),
      );
    return beside.length ? { ...plan, beside } : plan;
  });
}

/**
 * @param {Neighbour[]} [beside]
 * @param {number} level Metres over the ground floor.
 * @returns {number[][][]} The outlines of those that go up past that height.
 */
export const higherThan = (beside = [], level) =>
  beside.filter(({ low, top }) => low < level && top > level + RISE).map(({ outline }) => outline);

/**
 * What of the top of a wall is left where higher neighbours stand against it.
 *
 * @param {{ from: number[], to: number[], length: number }} front Outside to its right.
 * @param {{ from: number, to: number }[]} stretches Of it, metres along it.
 * @param {number[][][]} outlines Of the neighbours.
 * @returns {{ from: number, to: number, stops?: boolean[] }[]} With `stops`, whether each of its ends is at a neighbour's wall.
 */
export function clearOfOthers({ from, to, length }, stretches, outlines) {
  if (!outlines.length) return stretches;
  const [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    isAgainst = u =>
      OUT.some(out => {
        const [x, z] = [from[0] + ax * u - az * out, from[1] + az * u + ax * out];
        return outlines.some(outline => insidePolygon(outline, x, z));
      });
  return stretches.flatMap(stretch => {
    const kept = [],
      steps = Math.max(1, Math.round((stretch.to - stretch.from) / STEP)),
      at = k => stretch.from + ((stretch.to - stretch.from) * k) / steps;
    for (let k = 0; k < steps; k++) {
      if (isAgainst((at(k) + at(k + 1)) / 2)) continue;
      if (kept.at(-1)?.end === k) kept.at(-1).end = k + 1;
      else kept.push({ begin: k, end: k + 1 });
    }
    return kept.map(({ begin, end }) => ({ from: at(begin), to: at(end), stops: [begin > 0, end < steps] }));
  });
}
