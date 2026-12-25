/**
 * What of a shape stands in a walker's way: the outlines on the ground of all that is between their knees and the top of their head, each
 * piece that stands apart from the others by itself. So one goes through between the posts of a gate and under a crane's jib, and round its feet. Worker-safe.
 *
 * ```js
 * const posts = new GeometryBuilder();
 * for (const x of [-2, 2]) posts.box(x, 0, 0, 0.4, 3, 0.4, [1, 1, 1]);
 * footOutlines(posts.p); // two, each round a post
 * ```
 *
 * @level part
 * @need to know where a walker bumps into a shape
 * @module
 */
const KNEE = 0.35, // metres over the ground: what is lower is stepped over
  HEAD = 1.9,
  CELL = 0.4; // metres: pieces nearer each other than this are one

/**
 * @param {ArrayLike<number>} positions Its corners, three numbers to one and three corners to a triangle, metres from where it stands.
 * @returns {{ points: number[][], y0: number, y1: number }[]} Each piece's outline as `[x, z]` points and its foot and top, as `addHouses` takes them
 *   (motion/solids/house-solids.js).
 */
export function footOutlines(positions) {
  const cells = new Map(),
    note = (x, y, z) => {
      const key = `${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`,
        cell = cells.get(key);
      if (!cell) cells.set(key, { x: [x, x], z: [z, z], top: y });
      else {
        cell.x = [Math.min(cell.x[0], x), Math.max(cell.x[1], x)];
        cell.z = [Math.min(cell.z[0], z), Math.max(cell.z[1], z)];
        cell.top = Math.max(cell.top, y);
      }
    };
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray?.(i, i + 9) ?? positions.slice(i, i + 9);
    if (Math.max(ay, by, cy) < KNEE || Math.min(ay, by, cy) > HEAD) continue;
    const long = Math.max(
        Math.hypot(ax - bx, ay - by, az - bz),
        Math.hypot(bx - cx, by - cy, bz - cz),
        Math.hypot(cx - ax, cy - ay, cz - az),
      ),
      steps = Math.max(1, Math.ceil(long / (CELL / 2)));
    for (let j = 0; j <= steps; j++)
      for (let k = 0; k <= steps - j; k++) {
        const u = j / steps,
          v = k / steps,
          w = 1 - u - v,
          y = ay * w + by * u + cy * v;
        if (y >= KNEE && y <= HEAD) note(ax * w + bx * u + cx * v, y, az * w + bz * u + cz * v);
      }
  }
  // the cells that touch, together
  const pieces = [];
  for (const key of cells.keys()) {
    if (!cells.has(key)) continue;
    const queue = [key],
      piece = { x: [Infinity, -Infinity], z: [Infinity, -Infinity], top: 0 };
    while (queue.length) {
      const at = queue.pop(),
        cell = cells.get(at);
      if (!cell) continue;
      cells.delete(at);
      for (const axis of ['x', 'z']) piece[axis] = [Math.min(piece[axis][0], cell[axis][0]), Math.max(piece[axis][1], cell[axis][1])];
      piece.top = Math.max(piece.top, cell.top);
      const [i, j] = at.split(' ').map(Number);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) queue.push(`${i + di} ${j + dj}`);
    }
    pieces.push(piece);
  }
  return pieces.map(({ x: [x0, x1], z: [z0, z1], top }) => ({ points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0: 0, y1: top })); // prettier-ignore
}
