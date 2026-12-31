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
  SPOT = 4, // metres a side of the squares that remember what touches them
  SPOTS = 40000, // of which so many are held: 640 by 640 m of thickly laid ground, a few megabytes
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
const HAIR = 1e-6; // metres by which a square is taken broader than it is, for the same reason
/** @param {number[][]} part A convex part as `convexParts` gives it. @param {number} x @param {number} z @returns {boolean} Whether the place lies in it, or on its edge. */
export const inConvex = (part, x, z) => {
  for (let i = 0, j = part.length - 1; i < part.length; j = i++)
    if ((part[i][1] - part[j][1]) * (x - part[j][0]) - (part[i][0] - part[j][0]) * (z - part[j][1]) < -ROUNDING) return false;
  return true;
};

// How a convex part lies to a square: 0 beside it, 1 over a share of it, 2 over all of it. Each edge's side is asked at the square's corners alone, for between them
// it changes evenly.
function coverOf(part, x0, z0, x1, z1) {
  let isWhole = true;
  for (let i = 0, j = part.length - 1; i < part.length; j = i++) {
    const [ax, az] = part[j],
      dx = part[i][0] - ax,
      dz = part[i][1] - az,
      // the corner that lies farthest in and the one that lies farthest out
      most = dz * ((dz > 0 ? x1 : x0) - ax) - dx * ((dx > 0 ? z0 : z1) - az);
    if (most < -ROUNDING) return 0;
    if (dz * ((dz > 0 ? x0 : x1) - ax) - dx * ((dx > 0 ? z1 : z0) - az) < 0) isWhole = false;
  }
  return isWhole ? 2 : 1;
}

/** The number of a square, for a file of its own. @param {number} i @param {number} j @returns {number} */
export const squareKey = (i, j) => i * 8192 + j;
/**
 * @param {number} tile As `createFiledParts` takes it.
 * @param {number} [finest] Metres a side of the finest squares, where what is filed is smaller than a slab.
 * @returns {{ side: number, squares: Map }[]} The levels things are filed in, the finest first.
 */
export const levelsOf = (tile, finest = SIDES[0]) => {
  const sides = finest < SIDES[0] ? [finest, ...SIDES] : SIDES;
  return sides.map(side => ({ side: Math.max(side, (tile / 48) * Math.min(side, SIDES[0])), squares: new Map() }));
};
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
  // What touches a small square, the uppermost first, and whether it covers all of it: worked out when somebody first asks about a place there, for the same places
  // are asked again and again, and most of what is filed near one lies beside it.
  const spots = new Map();
  let spot = null,
    [spotI, spotJ] = [NaN, NaN];
  function touching(i, j) {
    const key = i * 4194304 + j, // these are so small that `squareKey` would number two of a wide land alike
      known = spots.get(key);
    if (known) return known;
    const [x0, z0, x1, z1] = [i * SPOT - HAIR, j * SPOT - HAIR, (i + 1) * SPOT + HAIR, (j + 1) * SPOT + HAIR],
      found = [],
      seen = new Set(); // a wide square may end within a small one
    for (const { side, squares } of used)
      for (let k = Math.floor(x0 / side); k <= Math.floor(x1 / side); k++)
        for (let l = Math.floor(z0 / side); l <= Math.floor(z1 / side); l++)
          for (const one of squares.get(squareKey(k, l)) ?? []) {
            const n = one.number * 4;
            if (x0 > boxes[n + 2] || x1 < boxes[n] || z0 > boxes[n + 3] || z1 < boxes[n + 1] || seen.has(one)) continue;
            seen.add(one);
            const cover = coverOf(one.part, x0, z0, x1, z1);
            if (cover) found.push({ one, isWhole: cover === 2 });
          }
    found.sort((a, b) => b.one.order - a.one.order);
    if (spots.size >= SPOTS) spots.clear();
    spots.set(key, found);
    return found;
  }
  const next = nextOrder ?? (() => count++);
  return {
    file(part, row) {
      if (spots.size) spots.clear();
      spotI = NaN;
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
      const i = Math.floor(x / SPOT),
        j = Math.floor(z / SPOT);
      if (i !== spotI || j !== spotJ) {
        spot = touching(i, j);
        [spotI, spotJ] = [i, j];
      }
      for (let k = 0; k < spot.length; k++) {
        const { one, isWhole } = spot[k];
        if ((!isMeant || isMeant(one)) && (isWhole || inConvex(one.part, x, z))) return one;
      }
      return null;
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
