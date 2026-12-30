/**
 * The height of a land that people have worked: the bare land, and over it level places and graded paths, each running out into the land
 * beside it. Worker-safe.
 *
 * ```js
 * const bank = gradeBeside({ wall: [[0, 0], [1, 8]], foot: [[0, 1], [8, 2]], climb: 0.05 });
 * const heightAt = workedHeights({
 *   heightAt: (x, z) => x * 0.04,
 *   grades: [
 *     { points: [[-2, 0], [0, 0], [1, 8], [-2, 8]], y: bank },
 *     { points: [[-20, -10], [20, -10], [20, 10], [-20, 10]], y: 0, blend: 8 }, // a square, level
 *     { line: [[20, 0, 0], [60, 2, 5]], width: 4, blend: 5 }, // a path that climbs from it
 *   ],
 * });
 * ```
 *
 * @level matter
 * @need ground made level under a square and graded under paths, running out into the land
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const CELL = 12, // metres, of the squares what is near is filed in
  FIRM = 0.004, // square metres: how much more what is trodden counts than what is a step beside it
  BLEND = 5,
  STEEPEST_AT = 1.5, // times as steep as on the whole a bank is in its middle
  GIVING_WAY = 3, // metres past the level beside a road over which a path comes to its own height, and past that beside a car park
  WIDEST_BANK = 26; // metres a bank runs out at the most

/**
 * A walk that follows the measured heights along a straight wall and slopes across it. Beyond the first and last
 * readings the height along the wall holds steady. Behind the wall there is no cross slope.
 * @param {object} o
 * @param {number[][]} o.wall Two points of the wall in [x, z].
 * @param {number[][]} o.foot At least two [distance along the axis, height] pairs, strictly increasing or decreasing along that axis.
 * @param {number} [o.axis=1] Which coordinate to measure along, 0 for x, 1 for z.
 * @param {number} [o.side=-1] The walk is on the side of lesser other coordinate, or 1 for greater.
 * @param {number} [o.climb=0] Rise per metre out from the wall along the other axis.
 * @returns {(x:number, z:number) => number} A grade's `y` for `workedHeights`.
 */
export function gradeBeside({ wall: [a, b], foot, axis = 1, side = -1, climb = 0 }) {
  const start = a[axis],
    length = b[axis] - start,
    edge = a[1 - axis],
    across = b[1 - axis] - edge,
    last = foot.length - 1;
  if (!length || last < 1) throw new RangeError('A grade needs a wall along its axis and at least two heights');
  const increasing = foot[last][0] > foot[0][0];
  for (let i = 1; i <= last; i++)
    if ((foot[i][0] - foot[i - 1][0]) * (increasing ? 1 : -1) <= 0) throw new RangeError('Heights must follow the wall in order');
  return (x, z) => {
    const along = axis ? z : x,
      away = axis ? x : z;
    let k = 1;
    while (k < last && (increasing ? foot[k][0] < along : foot[k][0] > along)) k++;
    const [u, h] = foot[k - 1],
      [v, j] = foot[k],
      share = Math.max(0, Math.min(1, (along - u) / (v - u))),
      wall = edge + (across * (along - start)) / length;
    return h + (j - h) * share + Math.max(0, side * (away - wall)) * climb;
  };
}

const rankOf = ({ first, firm }) => (first ? 2 : firm ? 1 : 0),
  easeIn = share => share * share * (3 - 2 * share);

// How far a point lies from a graded shape, and its height there, into `out`; of a line only the `pieces` that come near its square are asked.
function reachOf({ grade, pieces }, x, z, out) {
  const { points, line, y } = grade;
  if (points) {
    out.y = typeof y === 'function' ? y(x, z) : y;
    if (insidePolygon(points, x, z)) return (out.away = 0);
    let near = Infinity;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) near = Math.min(near, toStretch(points[j], points[i], x, z, 0, 1));
    return (out.away = near);
  }
  let near = Infinity;
  for (const i of pieces) {
    const a = line[i],
      b = line[i + 1],
      d = toStretch(a, b, x, z, 0, 2);
    if (d >= near) continue;
    near = d;
    out.y = a[1] + (b[1] - a[1]) * share;
  }
  return (out.away = Math.max(0, near - grade.width / 2));
}

let share = 0; // along the stretch last asked of
function toStretch(a, b, x, z, ix, iz) {
  const dx = b[ix] - a[ix],
    dz = b[iz] - a[iz];
  share = Math.max(0, Math.min(1, ((x - a[ix]) * dx + (z - a[iz]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[ix] - dx * share, z - a[iz] - dz * share);
}

/**
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The bare land, metres.
 * @param {({ points: number[][], y: number | Function, blend?: number, flat?: number, firm?: boolean } | { line: number[][], width: number, blend?: number, flat?: number, bank?: number, first?: boolean })[]} options.grades
 *   Places at a height `y` (a number, or a function of x and z) within an outline, and ways along `[x, y, z]` points, so wide. `blend` is how many metres
 *   beside it the land takes to come back, 5 unless given. `flat` metres beside it are as high as it is, before the land begins to come back; with `bank`, metres
 *   out to one up, it takes so much longer where the land lies far over it or under it that no bank is steeper (2: one in two). A `firm` place is its height to its
 *   very edge, whatever runs into it; one that is told `flat` too, a car park, keeps its margin against paths and other places that are not firm. What
 *   is told as `first`, a road, holds over all others, firm ones too.
 * @param {number} [options.cell=0] Metres between the points at which the land will be held (`layGround`): a way is then `flat` over the whole of every square it touches, and lies level across.
 * @returns {(x: number, z: number) => number}
 */
export function workedHeights({ heightAt, grades, cell = 0 }) {
  const cells = new Map(),
    flatOf = ({ flat, line }) => flat ?? (line ? cell * Math.SQRT2 : 0);
  for (const grade of grades) {
    const { points, line, width = 0, blend = BLEND } = grade,
      far = (grade.bank ? Math.max(blend, WIDEST_BANK) : blend) + flatOf(grade) + width / 2,
      add = (x0, z0, x1, z1, piece) => {
        for (let i = Math.floor((x0 - far) / CELL); i <= Math.floor((x1 + far) / CELL); i++)
          for (let j = Math.floor((z0 - far) / CELL); j <= Math.floor((z1 + far) / CELL); j++) {
            const key = i * 8192 + j;
            let list = cells.get(key);
            if (!list) cells.set(key, (list = []));
            if (list.at(-1)?.grade !== grade) list.push({ grade, pieces: [] });
            list.at(-1).pieces.push(piece);
          }
      };
    if (points) {
      const xs = points.map(p => p[0]),
        zs = points.map(p => p[1]);
      add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), 0);
    } else
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]];
        add(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2]), i);
      }
  }
  for (const list of cells.values()) list.sort((a, b) => rankOf(b.grade) - rankOf(a.grade));
  const out = { away: 0, y: 0 };
  return (x, z) => {
    const list = cells.get(Math.floor(x / CELL) * 8192 + Math.floor(z / CELL));
    if (!list) return heightAt(x, z);
    let sum = 0,
      weight = 0,
      covered = 0,
      isHeld = false,
      free = 1, // how much what is not a road counts here: nothing right beside one
      soft = 1, // and a path or apron beside a firm place with a level margin
      land;
    for (let i = 0; i < list.length; i++) {
      const { grade } = list[i];
      if (isHeld && !grade.first) continue;
      const away = reachOf(list[i], x, z, out),
        off = Math.max(0, away - flatOf(grade));
      let blend = grade.blend ?? BLEND;
      if (grade.bank && off < WIDEST_BANK)
        blend = Math.max(blend, Math.min(WIDEST_BANK, STEEPEST_AT * grade.bank * Math.abs(out.y - (land ??= heightAt(x, z)))));
      if (off >= blend) continue;
      if (away === 0) {
        if (grade.firm) return out.y;
        isHeld = grade.first;
      }
      if (grade.first) free = Math.min(free, easeIn(Math.min(1, off / GIVING_WAY)));
      else if (grade.firm && grade.flat) soft = Math.min(soft, easeIn(Math.min(1, off / GIVING_WAY)));
      const counts = grade.first ? 1 : grade.firm ? free : Math.min(free, soft);
      if (!counts) continue;
      const held = easeIn(1 - off / blend),
        w = (counts * held) / (away * away + FIRM);
      sum += w * out.y;
      weight += w;
      if (held > covered) covered = held;
    }
    if (!weight) return heightAt(x, z);
    const worked = sum / weight;
    return covered >= 1 ? worked : worked * covered + (land ?? heightAt(x, z)) * (1 - covered);
  };
}

/**
 * The same heights as a laid ground draws them: held at points `cell` metres apart, even between them. What must fit the ground that is seen asks this.
 *
 * @param {(x: number, z: number) => number} heightAt Metres, as `workedHeights` gives it. @param {number} [cell=2] As `layGround` is told.
 * @param {number[]} [first=[0, 0]] Any corner of its squares, `[x0, z0]`.
 * @returns {(x: number, z: number) => number}
 */
export function heldHeights(heightAt, cell = 2, [x0, z0] = [0, 0]) {
  const held = new Map(),
    node = (i, j) => {
      const key = i * 65536 + j;
      let y = held.get(key);
      if (y === undefined) held.set(key, (y = heightAt(x0 + i * cell, z0 + j * cell)));
      return y;
    };
  return (x, z) => {
    const [u, v] = [(x - x0) / cell, (z - z0) / cell],
      [i, j] = [Math.floor(u), Math.floor(v)],
      [a, b] = [u - i, v - j];
    return (node(i, j) * (1 - a) + node(i + 1, j) * a) * (1 - b) + (node(i, j + 1) * (1 - a) + node(i + 1, j + 1) * a) * b;
  };
}

/**
 * A lawn or bank that lies level along its foot and rises evenly away from it: before a terrace, up from a gallery, beside a court.
 *
 * ```js
 * import { risingLawn } from 'roamwright/geometry/ground/ground-heights.js';
 *
 * const lawn = risingLawn({ outline: [[0, 0], [20, 0], [20, 40], [0, 40]], foot: [[0, 10], [20, 10]], y: 2, climb: 0.05 });
 * lawn.grades[0].y(10, 30); // 3: twenty metres past its foot
 * ```
 *
 * @param {object} o
 * @param {number[][]} o.outline Its corners, `[x, z]`.
 * @param {number[][]} o.foot Two points of the line it begins to rise from. It rises to the left as one goes from the first to the second with x to the right and z up the page.
 * @param {number} [o.y=0] The height of all that lies before that line, metres.
 * @param {number} [o.climb=0.04] The rise per metre past it.
 * @param {number} [o.blend=10] Metres over which the land beside it comes to its height.
 * @param {{ surface?: string, colour?: number, wear?: number }} [o.look] What it is covered with: grass unless told.
 * @returns {{ areas: object[], grades: object[] }} Rows for the areas of a ground and for the grades of `workedHeights`.
 */
export function risingLawn({ outline, foot: [[ax, az], [bx, bz]], y = 0, climb = 0.04, blend = 10, look = {} }) {
  const long = Math.hypot(bx - ax, bz - az);
  if (!long) throw new RangeError('A lawn rises from a line between two points that stand apart');
  const past = (x, z) => ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long;
  return {
    areas: [{ points: outline, surface: 'grass', ...look }],
    grades: [{ points: outline, y: (x, z) => y + Math.max(0, past(x, z)) * climb, blend }],
  };
}
