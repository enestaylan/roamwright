/**
 * The stones along the edges of laid ground, found by place, all of them in a few arrays of numbers: a campus has hundreds of thousands, and whoever walks through it asks on which one stands.
 *
 * ```js
 * const stones = createFiledStones();
 * stones.file({ corners: [[0, 0], [0, 3], [-0.2, 3], [-0.2, 0]], along: [0, 1], length: 3, top: [0.1, 0.4] });
 * stones.topAt(-0.1, 1.5); // 0.25
 * stones.topAt(5, 5); // NaN: none lies there
 * ```
 *
 * @level matter
 * @need on which of a campus's kerbstones one stands
 * @module
 */
import { levelFor, levelsOf, ROUNDING, squareKey } from './filed-parts.js';

const FINEST = 2; // metres a side of the squares most are filed in: a stone is no longer, and a kerb has dozens within a few steps
const PER = 13; // numbers to a stone: four corners, the way it runs, its length and the height of its two ends

/**
 * @param {() => number} [nextOrder] As `createFiledParts` takes it: of stones over each other the one filed last lies on top.
 * @param {number} [tile=48] As there.
 * @returns {{ file: (stone: { corners: number[][], along: number[], length: number, top: number[] }) => void, topAt: (x: number, z: number) => number, orderAt: (x: number, z: number) => number,
 *   over: (x: number, z: number, size: number) => { part: number[][] }[], some: (x0: number, z0: number, x1: number, z1: number, isMeant: (one: { part: number[][] }) => boolean) => boolean, count: () => number }}
 *   `file` takes a stone: its four corners in the turn in which `convexParts` gives them, from the end it begins at, the way it runs as a direction, and how high its top is at both ends; `topAt` is
 *   the height of the uppermost at a place, NaN where there is none, and `orderAt` its number, -1 where there is none; `over` and `some` as `createFiledParts` has them.
 */
export function createFiledStones(nextOrder, tile = 48) {
  const levels = levelsOf(tile, FINEST), // of each square the entry of its uppermost stone
    used = [];
  let numbers = new Float64Array(PER * 64),
    orders = new Int32Array(64),
    entries = new Int32Array(256), // which stone, and the entry of the same square that lies next under it
    [count, filed] = [0, 0];
  const next = nextOrder ?? (() => count);
  const roomier = (array, wanted) => {
    if (array.length >= wanted) return array;
    const more = new array.constructor(Math.ceil(wanted * 1.4));
    more.set(array);
    return more;
  };
  const cornersOf = stone => [0, 2, 4, 6].map(i => [numbers[stone * PER + i], numbers[stone * PER + i + 1]]);
  function boxOf(stone) {
    const n = stone * PER;
    return {
      x0: Math.min(numbers[n], numbers[n + 2], numbers[n + 4], numbers[n + 6]),
      z0: Math.min(numbers[n + 1], numbers[n + 3], numbers[n + 5], numbers[n + 7]),
      x1: Math.max(numbers[n], numbers[n + 2], numbers[n + 4], numbers[n + 6]),
      z1: Math.max(numbers[n + 1], numbers[n + 3], numbers[n + 5], numbers[n + 7]),
    };
  }
  // The same as `inConvex` in its box, without making anything: it is asked many times a frame.
  function isOn(stone, x, z) {
    const n = stone * PER;
    let [isWest, isEast, isNorth, isSouth] = [false, false, false, false];
    for (let i = 0, j = 6; i < 8; j = i, i += 2) {
      const [ax, az, bx, bz] = [numbers[n + i], numbers[n + i + 1], numbers[n + j], numbers[n + j + 1]];
      if ((az - bz) * (x - bx) - (ax - bx) * (z - bz) < -ROUNDING) return false;
      isWest ||= x >= ax - ROUNDING;
      isEast ||= x <= ax + ROUNDING;
      isNorth ||= z >= az - ROUNDING;
      isSouth ||= z <= az + ROUNDING;
    }
    return isWest && isEast && isNorth && isSouth;
  }
  function stoneAt(x, z) {
    let top = -1;
    for (let l = 0; l < used.length; l++) {
      const { side, squares } = used[l];
      for (let e = squares.get(squareKey(Math.floor(x / side), Math.floor(z / side))) ?? -1; e >= 0; e = entries[e * 2 + 1]) {
        const stone = entries[e * 2];
        if (top >= 0 && orders[stone] < orders[top]) break;
        if (!isOn(stone, x, z)) continue;
        top = stone;
        break;
      }
    }
    return top;
  }
  // Every stone that reaches into a box, once for each square it is filed in.
  function* within(x0, z0, x1, z1) {
    for (const { side, squares } of used)
      for (let i = Math.floor(x0 / side); i <= Math.floor(x1 / side); i++)
        for (let j = Math.floor(z0 / side); j <= Math.floor(z1 / side); j++)
          for (let e = squares.get(squareKey(i, j)) ?? -1; e >= 0; e = entries[e * 2 + 1]) yield entries[e * 2];
  }
  return {
    count: () => count,
    file({ corners, along, length, top, order = next() }) {
      const stone = count;
      numbers = roomier(numbers, (stone + 1) * PER);
      orders = roomier(orders, stone + 1);
      numbers.set([...corners.flat(), ...along, length, ...top], stone * PER);
      orders[stone] = order;
      count++;
      const box = boxOf(stone),
        level = levelFor(levels, box),
        { side, squares } = level;
      if (!used.includes(level)) used.push(level);
      for (let i = Math.floor(box.x0 / side); i <= Math.floor(box.x1 / side); i++)
        for (let j = Math.floor(box.z0 / side); j <= Math.floor(box.z1 / side); j++) {
          const key = squareKey(i, j);
          entries = roomier(entries, (filed + 1) * 2);
          // behind those that lie over it, so that the first one found lies uppermost
          let over = -1,
            under = squares.get(key) ?? -1;
          while (under >= 0 && orders[entries[under * 2]] > order) [over, under] = [under, entries[under * 2 + 1]];
          entries[filed * 2] = stone;
          entries[filed * 2 + 1] = under;
          if (over < 0) squares.set(key, filed);
          else entries[over * 2 + 1] = filed;
          filed++;
        }
    },
    topAt(x, z) {
      const stone = stoneAt(x, z);
      if (stone < 0) return NaN;
      const n = stone * PER,
        [y0, y1] = [numbers[n + 11], numbers[n + 12]],
        share = ((x - numbers[n]) * numbers[n + 8] + (z - numbers[n + 1]) * numbers[n + 9]) / numbers[n + 10];
      return y0 + (y1 - y0) * Math.max(0, Math.min(1, share));
    },
    orderAt(x, z) {
      const stone = stoneAt(x, z);
      return stone < 0 ? -1 : orders[stone];
    },
    over(x, z, size) {
      const found = new Set();
      for (const stone of within(x, z, x + size - 1e-6, z + size - 1e-6)) {
        const box = boxOf(stone);
        if (box.x1 > x && box.x0 < x + size && box.z1 > z && box.z0 < z + size) found.add(stone);
      }
      return [...found].sort((a, b) => orders[a] - orders[b]).map(stone => ({ part: cornersOf(stone) }));
    },
    some(x0, z0, x1, z1, isMeant) {
      for (const stone of within(x0, z0, x1, z1)) {
        const box = boxOf(stone);
        if (box.x1 >= x0 && box.x0 <= x1 && box.z1 >= z0 && box.z0 <= z1 && isMeant({ part: cornersOf(stone) })) return true;
      }
      return false;
    },
  };
}
