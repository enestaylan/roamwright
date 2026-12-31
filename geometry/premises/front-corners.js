/**
 * What runs along the walls of a house and stands out of them (a base, a band, an eave, a parapet's cap) goes round its corners in one: each wall's piece is cut
 * off on the line where the two meet. Else their ends lie over each other in one plane at every corner, and flicker. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   outline = [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   { fronts } = readBuilding({ name: 'House', outline, storeys: [{ height: 3, rooms: { name: 'hall', doors: [{ at: [4, 0] }] } }] }),
 *   [front] = fronts,
 *   { at } = neighbourOf(front, fronts, 0, false);
 * faces.place(wallFrame(front.from, front.to, 0).frame);
 * layMitred(faces, { across: [0, front.length], up: [3, 3.2], deep: [0, 0.3], ends: [{ at, deep: [0, 0.3] }, null] });
 * ```
 *
 * @level part
 * @need a ledge, an eave or a base that goes round a corner
 * @module
 */
import { SIDE } from '../builder/city-surface.js';

const NEAR = 0.02, // metres at which two ends are one
  STRAIGHT = 0.03, // as the sine between two walls: what turns less goes on in one line
  FARTHEST = 4; // times what stands out: where a corner is so sharp that the two would meet farther off, each ends square

const wayOf = ({ from, to, length }) => [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
  isAt = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < NEAR;

/**
 * How another wall turns from one, as that one sees it along itself and out of itself.
 *
 * @param {{ from: number[], to: number[], length: number }} front Outside to its right.
 * @param {{ from: number[], to: number[], length: number }} other
 * @returns {{ cos: number, sin: number } | null} Null where the two go on in one line.
 */
export function cornerOf(front, other) {
  const [ax, az] = wayOf(front),
    [bx, bz] = wayOf(other),
    cos = ax * bx + az * bz,
    sin = bz * ax - bx * az;
  return Math.abs(sin) < STRAIGHT ? null : { cos, sin };
}

/**
 * The wall that meets an end of one on a storey they have in common.
 *
 * @param {object} front Of `readBuilding`.
 * @param {object[]} fronts All of them.
 * @param {number} storey
 * @param {boolean} isEnd Whether at the end of it, not at its beginning.
 * @returns {{ at: { cos: number, sin: number } | null, front: object } | null} `at` as `cornerOf` gives it, null where it goes on in one line. Null: none meets it there.
 */
export function neighbourOf(front, fronts, storey, isEnd) {
  const [own, its] = isEnd ? ['to', 'from'] : ['from', 'to'],
    other = fronts.find(each => each !== front && each.storeys.includes(storey) && isAt(each[its], front[own]));
  return other ? { at: cornerOf(front, other), front: other } : null;
}

/**
 * Whether the walls of an inner corner look at each other there, as seen from the beginning of the one that `cornerOf` was asked of.
 *
 * @param {{ cos: number, sin: number }} at
 * @returns {boolean}
 */
export const isInnerCorner = at => meets(at, 1, 1) > 0;

// How far along a wall the line runs, `out` before it, that ends where the other wall's own line, `itsOut` before that, crosses it: from the corner on.
const meets = ({ cos, sin }, out, itsOut) => (out * cos - itsOut) / sin;

/**
 * A block along a wall whose ends are cut to meet what goes on round the corner, without the faces nobody sees.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame and stuff set.
 * @param {object} o
 * @param {number[]} o.across Its left and right, metres along the wall, the corners of the wall where it goes on round them.
 * @param {number[]} o.up Its foot and top, metres.
 * @param {number[]} o.deep Its back and front, metres out of the wall.
 * @param {({ at: { cos: number, sin: number }, deep: number[] } | { slant: number } | null)[]} [o.ends] What it meets at its left and its right: the turn (`cornerOf`), and the back and the front of the other. Null: it ends square, and closed.
 *   `{ slant }`: closed too, its front that many metres shorter there than its back.
 * @param {number} [o.sides] Which faces it has (`SIDE`); all but the back if not given.
 * @param {number} [o.fall] How much lower the top lies at the front than at the wall, metres.
 * @param {number[]} [o.tips] How far the front edge extends at each free end in metres. Mitres take precedence.
 */
export function layMitred(
  faces,
  { across: [u0, u1], up: [v0, v1], deep: [rear, front], ends = [null, null], sides = SIDE.noBack, tips, fall = 0 },
) {
  const far = Math.max(Math.abs(rear), Math.abs(front)) * FARTHEST,
    cut = ends.map((end, i) => {
      if (!end) return null;
      if (end.slant) return [0, i ? -end.slant : end.slant];
      const both = [meets(end.at, rear, end.deep[0]), meets(end.at, front, end.deep[1])];
      return both.every(value => Math.abs(value) <= Math.max(far, 0.01)) ? both : null;
    }),
    [lefts, rights] = [u0, u1].map((u, i) => (cut[i] ?? [0, (i ? 1 : -1) * (tips?.[i] ?? 0)]).map(value => u + value)),
    [backs, fronts] = [0, 1].map(i => [lefts[i], rights[i]]);
  if (!(fronts[1] - fronts[0] > 0.01)) return;
  const has = side => sides & side,
    lip = Math.max(v0, v1 - fall);
  if (has(SIDE.front)) faces.panel(fronts[0], v0, fronts[1], lip, front);
  const { drip } = faces;
  faces.drip = 0;
  if (has(SIDE.left) && !cut[0])
    faces.face([
      [u0, v0, rear],
      [fronts[0], v0, front],
      [u0, v1, rear],
      [fronts[0], lip, front],
    ]);
  if (has(SIDE.right) && !cut[1])
    faces.face([
      [fronts[1], v0, front],
      [u1, v0, rear],
      [fronts[1], lip, front],
      [u1, v1, rear],
    ]);
  // a row of two corners, from left to right
  const row = (ends, up, out) => ends.map(u => [u, up, out]);
  if (has(SIDE.left) && ends[0]?.slant) faces.face([[lefts[0], v0, rear], [lefts[1], v0, front], [lefts[0], v1, rear], [lefts[1], lip, front]]); // prettier-ignore
  if (has(SIDE.right) && ends[1]?.slant) faces.face([[rights[1], v0, front], [rights[0], v0, rear], [rights[1], lip, front], [rights[0], v1, rear]]); // prettier-ignore
  if (has(SIDE.top)) faces.face([...row(fronts, lip, front), ...row(backs, v1, rear)]);
  if (has(SIDE.bottom)) faces.face([...row(backs, v0, rear), ...row(fronts, v0, front)]);
  if (has(SIDE.back)) faces.face([...row([...backs].reverse(), v0, rear), ...row([...backs].reverse(), v1, rear)]);
  faces.drip = drip;
}
