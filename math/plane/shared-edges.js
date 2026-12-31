/**
 * Where outlines that lie side by side touch: the wall two rooms share, what is left of an edge once its neighbours are known, the outline round
 * several pieces. Outlines run counter-clockwise seen from above, as `polygon.js` has it, so that two neighbours go along a shared edge opposite ways.
 * Pure arithmetic, worker-safe.
 *
 * ```js
 * const left = [[0, 0], [0, 4], [5, 4], [5, 0]],
 *   right = [[5, 1], [5, 6], [9, 6], [9, 1]];
 * overlapsOf([left[2], left[3]], right); // [{ from: 0, to: 3, side: 0 }]: metres along the edge
 * outlineRound([left, right]); // the one or more lines round both
 * ```
 *
 * @level matter
 * @need the wall between two rooms of a plan, or the outline of several pieces together
 * @module
 */

const ON = 0.004, // metres off a line at which a point still lies on it
  LEAST = 0.01; // metres: a shorter stretch is none

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

/**
 * The stretches of an edge along which an outline has an edge of its own.
 *
 * @param {number[][]} edge `[from, to]`.
 * @param {number[][]} outline
 * @param {boolean} [sameWay=false] Whether to look for edges that run the same way (a wall over a wall) and not the opposite one (a neighbour's).
 * @returns {{ from: number, to: number, side: number }[]} Metres along the edge, in order, and which of the outline's sides it is.
 */
export function overlapsOf([from, to], outline, sameWay = false) {
  const long = farFrom(from, to),
    found = [];
  if (long < LEAST) return found;
  // (in plain numbers: a plan of many rooms asks this of every wall and every room, a million times)
  const [x0, z0] = from,
    ux = (to[0] - x0) / long,
    uz = (to[1] - z0) / long,
    count = outline.length;
  let [x, z] = outline[0],
    isOn = Math.abs((z - z0) * ux - (x - x0) * uz) <= ON;
  for (let side = 0; side < count; side++) {
    const after = outline[side + 1 === count ? 0 : side + 1],
      nextX = after[0],
      nextZ = after[1],
      isNextOn = Math.abs((nextZ - z0) * ux - (nextX - x0) * uz) <= ON;
    if (isOn && isNextOn) {
      const a = (x - x0) * ux + (z - z0) * uz,
        b = (nextX - x0) * ux + (nextZ - z0) * uz,
        low = Math.max(0, Math.min(a, b)),
        high = Math.min(long, Math.max(a, b));
      if (b > a === sameWay && high - low > LEAST) found.push({ from: low, to: high, side });
    }
    x = nextX;
    z = nextZ;
    isOn = isNextOn;
  }
  return found.sort((p, q) => p.from - q.from);
}

/**
 * What is left of a stretch when others are taken from it.
 *
 * @param {number} from Metres along it. @param {number} to
 * @param {{ from: number, to: number }[]} taken In any order.
 * @returns {{ from: number, to: number }[]}
 */
export function leftOf(from, to, taken) {
  const left = [];
  let at = from;
  for (const each of [...taken].sort((a, b) => a.from - b.from)) {
    if (each.from - at > LEAST) left.push({ from: at, to: Math.min(to, each.from) });
    at = Math.max(at, each.to);
  }
  if (to - at > LEAST) left.push({ from: at, to });
  return left;
}

const between = ([ax, az], [bx, bz], share) => [ax + (bx - ax) * share, az + (bz - az) * share];

/**
 * The box round an outline or an edge, for `isBeside`.
 *
 * @param {number[][]} points
 * @returns {{ x0: number, z0: number, x1: number, z1: number }}
 */
export function boxOf(points) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) {
    const x = points[i][0],
      z = points[i][1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return { x0, z0, x1, z1 };
}

/**
 * Whether two boxes are so close that what they are of may touch: asked before `overlapsOf` where there are many, for most lie apart.
 *
 * @param {ReturnType<typeof boxOf>} a @param {ReturnType<typeof boxOf>} b
 * @returns {boolean}
 */
export const isBeside = (a, b) => a.x0 <= b.x1 + ON * 2 && b.x0 <= a.x1 + ON * 2 && a.z0 <= b.z1 + ON * 2 && b.z0 <= a.z1 + ON * 2;

/**
 * The lines round pieces that lie side by side without covering one another: one for each part that stands alone, and one, the other way round, for each hole.
 *
 * @param {number[][][]} pieces
 * @returns {number[][][]}
 */
export function outlineRound(pieces) {
  const loose = [],
    boxes = pieces.map(boxOf);
  pieces.forEach((piece, i) => {
    const near = pieces.filter((_, j) => j !== i && isBeside(boxes[i], boxes[j])),
      boxesNear = near.map(boxOf);
    piece.forEach((from, k) => {
      const to = piece[(k + 1) % piece.length],
        edge = [from, to],
        long = farFrom(from, to),
        own = boxOf(edge),
        taken = [];
      for (let j = 0; j < near.length; j++) if (isBeside(own, boxesNear[j])) taken.push(...overlapsOf(edge, near[j]));
      for (const { from: a, to: b } of leftOf(0, long, taken)) loose.push([between(from, to, a / long), between(from, to, b / long)]);
    });
  });
  const rounds = [];
  while (loose.length) {
    const round = [...loose.pop()];
    for (;;) {
      const end = round.at(-1),
        next = loose.findIndex(([a]) => farFrom(a, end) < LEAST * 1.5);
      if (next < 0) break;
      round.push(loose.splice(next, 1)[0][1]);
      if (farFrom(round.at(-1), round[0]) < LEAST * 1.5) break;
    }
    if (farFrom(round.at(-1), round[0]) < LEAST * 1.5) round.pop();
    const straight = round.filter((point, i) => {
      const [before, after] = [round.at(i - 1), round[(i + 1) % round.length]],
        long = farFrom(before, after) || 1;
      return Math.abs((after[0] - before[0]) * (point[1] - before[1]) - (after[1] - before[1]) * (point[0] - before[0])) / long > ON / 4;
    });
    if (straight.length > 2) rounds.push(straight);
  }
  return rounds;
}
