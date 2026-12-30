/**
 * Convex parts laid one over another, found by place: which lies on top here, and which reach into a square. A small part is filed in small squares and a wide one in wide ones: a wood of a
 * square kilometre, filed as finely as a bed of roses, would lie in sixteen thousand lists of its own, in every worker that lays the ground.
 *
 * ```js
 * const laid = createFiledParts();
 * laid.file([[0, 0], [0, 90], [90, 90], [90, 0]], { name: 'lawn' });
 * laid.file([[4, 4], [4, 8], [8, 8], [8, 4]], { name: 'bed' });
 * laid.at(6, 6).name; // 'bed': the last one filed lies on top
 * laid.over(0, 0, 16).length; // 2
 * ```
 *
 * @level matter
 * @need which of thousands of convex parts, small and wide, lies uppermost at a place
 * @module
 */
const SIDES = [8, 64, 512], // metres a side of the squares, the finest first
  SPAN = 4; // squares that a part goes over at most, each way, before wider ones take it

const boxOf = points => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of points) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return { x0, z0, x1, z1 };
};

/** How far outside its line a place still counts as in a part: square metres, so the two halves of a long road cannot both reject a point on their shared line. */
export const ROUNDING = 1e-8;
/** @param {number[][]} part A convex part as `convexParts` gives it. @param {number} x @param {number} z @returns {boolean} Whether the place lies in it, or on its edge. */
export const inConvex = (part, x, z) => {
  for (let i = 0, j = part.length - 1; i < part.length; j = i++)
    if ((part[i][1] - part[j][1]) * (x - part[j][0]) - (part[i][0] - part[j][0]) * (z - part[j][1]) < -ROUNDING) return false;
  return true;
};

/** The number of a square, for a file of its own. @param {number} i @param {number} j @returns {number} */
export const squareKey = (i, j) => i * 8192 + j;
/**
 * @param {number} tile As `createFiledParts` takes it.
 * @returns {{ side: number, squares: Map }[]} The levels things are filed in, the finest first.
 */
export const levelsOf = tile => SIDES.map(side => ({ side: Math.max(side, tile / 6), squares: new Map() }));
/** @param {ReturnType<typeof levelsOf>} levels @param {{ x0: number, z0: number, x1: number, z1: number }} box @returns {{ side: number, squares: Map }} In which of them a thing so wide is filed. */
export function levelFor(levels, { x0, z0, x1, z1 }) {
  const wide = Math.max(x1 - x0, z1 - z0);
  return levels.find(({ side }) => wide <= side * SPAN) ?? levels.at(-1);
}

/**
 * @typedef {object} FiledPart Whatever was told of it, and these.
 * @property {number[][]} part Its corners.
 * @property {number} number Its place among all that were filed there.
 * @property {number} order A later one lies over an earlier.
 */

/**
 * @param {() => number} [nextOrder] The number of the next part filed; several files that share one are ordered together. Counts from 0 unless given.
 * @param {number} [tile=48] Side of one tile in metres. A wide tile needs a coarser index even for small parts.
 * @returns {{ file: (part: number[][], row?: object) => void, at: (x: number, z: number, isMeant?: ((one: FiledPart) => boolean) | null) => FiledPart | null, some: (x0: number, z0: number, x1: number, z1: number, isMeant: (one: FiledPart) => boolean) => boolean, over: (x: number, z: number, side: number) => FiledPart[] }}
 *   `file` takes a convex part, `[x, z]` corners in the turn in which `convexParts` gives them (x, then z), and what is to be known of it; `at` gives the uppermost at a place, of those that are meant; `some` whether any whose box reaches into a rectangle is meant; `over` all whose boxes reach into the
 *   square that begins there, in their order.
 */
export function createFiledParts(nextOrder, tile = 48) {
  const levels = levelsOf(tile),
    used = []; // the levels anything is filed in, for a place is asked of each
  let count = 0,
    filed = 0,
    boxes = new Float64Array(256); // round each part: from x and z to x and z
  const next = nextOrder ?? (() => count++);
  return {
    file(part, row) {
      const box = boxOf(part),
        piece = { ...row, part, order: next(), number: filed },
        level = levelFor(levels, box),
        { side, squares } = level;
      if (!used.includes(level)) used.push(level);
      if (boxes.length < (filed + 1) * 4) {
        const more = new Float64Array(boxes.length * 2);
        more.set(boxes);
        boxes = more;
      }
      boxes.set([box.x0, box.z0, box.x1, box.z1], filed++ * 4);
      for (let i = Math.floor(box.x0 / side); i <= Math.floor(box.x1 / side); i++)
        for (let j = Math.floor(box.z0 / side); j <= Math.floor(box.z1 / side); j++) {
          const key = squareKey(i, j),
            list = squares.get(key);
          if (list) list.push(piece);
          else squares.set(key, [piece]);
        }
    },
    at(x, z, isMeant = null) {
      let top = null;
      for (let l = 0; l < used.length; l++) {
        const { side, squares } = used[l],
          list = squares.get(squareKey(Math.floor(x / side), Math.floor(z / side)));
        if (!list) continue;
        for (let i = list.length - 1; i >= 0; i--) {
          const one = list[i],
            { part } = one,
            n = one.number * 4;
          if (top && one.order < top.order) break;
          if (x < boxes[n] - ROUNDING || x > boxes[n + 2] + ROUNDING || z < boxes[n + 1] - ROUNDING || z > boxes[n + 3] + ROUNDING)
            continue;
          if ((!isMeant || isMeant(one)) && inConvex(part, x, z)) {
            top = one;
            break;
          }
        }
      }
      return top;
    },
    some(x0, z0, x1, z1, isMeant) {
      for (const { side, squares } of used)
        for (let i = Math.floor(x0 / side); i <= Math.floor(x1 / side); i++)
          for (let j = Math.floor(z0 / side); j <= Math.floor(z1 / side); j++) {
            const list = squares.get(squareKey(i, j));
            if (!list) continue;
            for (let k = 0; k < list.length; k++) {
              const one = list[k],
                n = one.number * 4;
              if (boxes[n + 2] >= x0 && boxes[n] <= x1 && boxes[n + 3] >= z0 && boxes[n + 1] <= z1 && isMeant(one)) return true;
            }
          }
      return false;
    },
    over(x, z, size) {
      const found = new Set();
      for (const { side, squares } of used)
        for (let i = Math.floor(x / side); i <= Math.floor((x + size - 1e-6) / side); i++)
          for (let j = Math.floor(z / side); j <= Math.floor((z + size - 1e-6) / side); j++)
            for (const one of squares.get(squareKey(i, j)) ?? []) {
              const n = one.number * 4;
              if (boxes[n + 2] > x && boxes[n] < x + size && boxes[n + 3] > z && boxes[n + 1] < z + size) found.add(one);
            }
      return [...found].sort((a, b) => a.order - b.order);
    },
  };
}
