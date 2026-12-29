/**
 * The shortest way from place to place over ground that is open only here and there: round an island of a junction, about a pond, between beds. It keeps off the edge where there is room and
 * bends softly.
 *
 * ```js
 * const isOpen = ([x, z]) => Math.hypot(x, z) > 3 && Math.hypot(x, z) < 12; // a ring of road
 * openWay({ from: [-8, 0], to: [8, 0.5], isOpen }); // points round it, from the one to the other; null where there is no way
 * ```
 *
 * @level matter
 * @need a way round what lies between two places
 * @module
 */
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], // prettier-ignore
  EDGE = 5, // times as far as it is a step beside the edge counts
  SOFT = 4; // times its corners are rounded

/**
 * @param {object} o
 * @param {number[]} o.from `[x, z]`, metres. @param {number[]} o.to
 * @param {(point: number[]) => boolean} o.isOpen Whether one can be at `[x, z]`.
 * @param {number} [o.spare=20] Metres beyond the two that the way may lead. @param {number} [o.off=1.3] Metres it keeps off the edge where it can.
 * @returns {number[][] | null} Its points about a metre apart, `from` and `to` with them.
 */
export function openWay({ from, to, isOpen, spare = 20, off = 1.3 }) {
  const [x0, z0] = [0, 1].map(axis => Math.min(from[axis], to[axis]) - spare),
    [wide, deep] = [0, 1].map(axis => Math.ceil(Math.max(from[axis], to[axis]) + spare - [x0, z0][axis])),
    at = cell => [x0 + (cell % wide), z0 + Math.floor(cell / wide)],
    cellOf = ([x, z]) => Math.round(z - z0) * wide + Math.round(x - x0),
    ground = new Map(), // what a step there counts: Infinity where none goes
    weigh = cell => {
      let weight = ground.get(cell);
      if (weight !== undefined) return weight;
      const [x, z] = at(cell);
      weight = !isOpen([x, z]) ? Infinity : NEXT.every(([dx, dz]) => isOpen([x + dx * off, z + dz * off])) ? 1 : EDGE;
      ground.set(cell, weight);
      return weight;
    },
    [first, last] = [cellOf(from), cellOf(to)],
    far = new Map([[first, 0]]),
    before = new Map(),
    done = new Set(),
    open = [first];
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (far.get(open[i]) < far.get(open[best])) best = i;
    const [cell] = open.splice(best, 1);
    if (cell === last) break;
    done.add(cell);
    const [i, j] = [cell % wide, Math.floor(cell / wide)];
    for (const [di, dj] of NEXT) {
      if (i + di < 0 || i + di >= wide || j + dj < 0 || j + dj >= deep) continue;
      const next = (j + dj) * wide + i + di;
      if (done.has(next)) continue;
      const length = far.get(cell) + Math.hypot(di, dj) * (next === last ? 1 : weigh(next));
      if (length >= (far.get(next) ?? Infinity)) continue;
      if (!far.has(next)) open.push(next);
      far.set(next, length);
      before.set(next, cell);
    }
  }
  if (!before.has(last)) return null;
  let points = [to];
  for (let cell = before.get(last); cell !== first && cell !== undefined; cell = before.get(cell)) points.unshift(at(cell));
  points.unshift(from);
  for (let n = 0; n < SOFT; n++)
    points = points.map((point, i) =>
      i && i + 1 < points.length ? [0, 1].map(axis => (points[i - 1][axis] + 2 * point[axis] + points[i + 1][axis]) / 4) : point,
    );
  return points;
}
