/**
 * The shortest way over open ground round what stands on it: straight on where nothing is between, else past the edges of the round things in the way, as somebody goes who walks round a table and
 * not over it. Pure, worker-safe.
 *
 * ```js
 * import { wayRound } from 'roamwright/math/plane/way-round.js';
 *
 * const table = [{ x: -0.4, z: 0, r: 0.6 }, { x: 0.4, z: 0, r: 0.6 }];
 * wayRound([0, 2], [0, -2], table); // about one of its ends: [[-1.05, 0.27], [-1.05, -0.27], [0, -2]]
 * wayRound([3, 2], [3, -2], table); // [[3, -2]]
 * ```
 *
 * @level part
 * @need a way on foot across a square or a room round the tables, stands and trees that are in it
 * @module
 */
const SIDES = 8, // places about each round thing that a way may go by
  CLEAR = 0.05; // metres outside it

const offLine = ({ x, z }, [ax, az], [bx, bz]) => {
  const [dx, dz] = [bx - ax, bz - az],
    share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * share - x, az + dz * share - z);
};

/**
 * @param {number[]} from `[x, z]`, metres. @param {number[]} to The same.
 * @param {readonly { x: number, z: number, r: number }[]} rounds What stands between or beside them. One that holds an end of the way is as small as leaves that end free.
 * @param {(a: number[], b: number[]) => boolean} [isOpen] Whether the ground lets one go straight from one place to another: no wall, no brink. Asked only of a way that has to bend.
 * @returns {number[][]} The places one goes by, `to` the last; `[to]` alone where the straight way is free, and also where there is none.
 */
export function wayRound(from, to, rounds, isOpen = () => true) {
  const met = rounds.map(({ x, z, r }) => ({
      ...{ x, z },
      r: Math.min(r, ...[from, to].map(([ax, az]) => Math.hypot(ax - x, az - z) - 1e-3)),
    })),
    isClear = (a, b) => met.every(round => offLine(round, a, b) >= round.r);
  if (isClear(from, to)) return [to];
  const places = [from, to];
  for (const { x, z, r } of met) {
    if (r <= 0) continue;
    const out = r / Math.cos(Math.PI / SIDES) + CLEAR; // (so that the way from one place to the next beside it is free too)
    for (let i = 0; i < SIDES; i++) {
      const angle = ((i + 0.5) / SIDES) * Math.PI * 2,
        place = [x + Math.sin(angle) * out, z + Math.cos(angle) * out];
      if (met.every(other => Math.hypot(other.x - place[0], other.z - place[1]) >= other.r)) places.push(place);
    }
  }
  // the nearest first, by how far one has gone and has yet to go
  const gone = places.map((_, n) => (n ? Infinity : 0)),
    before = places.map(() => -1),
    isDone = places.map(() => false),
    left = places.map(([x, z]) => Math.hypot(x - to[0], z - to[1]));
  for (;;) {
    let here = -1;
    for (let n = 0; n < places.length; n++)
      if (!isDone[n] && gone[n] < Infinity && (here < 0 || gone[n] + left[n] < gone[here] + left[here])) here = n;
    if (here < 0) return [to];
    if (here === 1) break;
    isDone[here] = true;
    for (let n = 1; n < places.length; n++) {
      if (isDone[n]) continue;
      const far = gone[here] + Math.hypot(places[n][0] - places[here][0], places[n][1] - places[here][1]);
      if (far >= gone[n] || !isClear(places[here], places[n]) || !isOpen(places[here], places[n])) continue;
      gone[n] = far;
      before[n] = here;
    }
  }
  const way = [];
  for (let n = 1; n > 0; n = before[n]) way.unshift(places[n]);
  return way;
}
