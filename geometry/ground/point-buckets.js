/**
 * Finds what stands near a place among thousands of things, without looking at them all.
 *
 * ```js
 * const trees = [{ x: 3, z: 1, r: 0.4 }, { x: 40, z: 9, r: 0.6 }],
 *   near = new PointBuckets(trees, 4, tree => tree.r); // cells of four metres
 * near.some(2, 1, 1, () => true); // whether one stands within a metre
 * const packed = PointBuckets.fromPositions([1, 0, 3, 8, 0, 9], 4);
 * packed.find(1, 3, 1, offset => offset === 0); // first triple, offset 0
 * const built = insideFootprints([[[0, 0], [3, 0], [1, 3]]]);
 * built(1, 1); // inside a house
 * const driven = onWays([{ line: [[0, 9], [80, 9]], width: 6 }], 2);
 * driven(40, 13.5); // on the road or less than two metres past its edge
 * ```
 *
 * @level matter
 * @need what stands near a place, among thousands of things
 * @module
 */

import { cellKey } from '../../math/plane/cell-key.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { segmentDistance } from './path-field.js';

const FILED = 4096; // squares one outline is filed in at most

/** Index points of an append-only list. Filed x, z and radius are immutable. */
export class PointBuckets {
  // `list`: the things, an array that only grows; `cell`: metres to a side of a cell; `radius(item)`: how far the thing reaches
  // beyond its point, if it has a size (the largest is kept, so a test can widen its reach by it).
  constructor(list, cell, radius = () => 0) {
    if (!(Number.isFinite(cell) && cell > 0)) throw new RangeError('Cell size must be positive and finite');
    this.list = list;
    this.cell = cell;
    this.radius = radius;
    this.widest = 0; // the largest radius filed
    this.filed = 0; // how many of the list are filed
    this.cells = new Map();
  }
  /**
   * Index an immutable flat list of positions without copying each point into an object. Tests receive the offset of x.
   * @param {ArrayLike<number>} positions Rows beginning with x, y, z.
   * @param {number} cell Cell width in metres.
   * @param {number} [stride=3] Numbers per row.
   * @param {(offset:number) => number} [radius] Radius in metres at this offset for widened searches.
   * @returns {PointBuckets} The index, with offsets as its items.
   */
  static fromPositions(positions, cell, stride = 3, radius = () => 0) {
    if (!Number.isInteger(stride) || stride < 3 || positions.length % stride) throw new RangeError('Expected complete rows of positions');
    const index = new PointBuckets([], cell);
    for (let i = 0; i < positions.length; i += stride) index.#file(i, positions[i], positions[i + 2], radius(i));
    return index;
  }
  #file(item, x, z, radius) {
    const key = cellKey(Math.floor(x / this.cell), Math.floor(z / this.cell)),
      held = this.cells.get(key);
    this.widest = Math.max(this.widest, radius);
    if (held) held.push(item);
    else this.cells.set(key, [item]);
  }
  // Files what has been pushed onto the list since the last test.
  catchUp() {
    const { list } = this;
    for (; this.filed < list.length; this.filed++) {
      const item = list[this.filed];
      this.#file(item, item.x, item.z, this.radius(item));
    }
  }
  /**
   * Visit candidate cells in column, row and insertion order. The predicate performs the exact distance or footprint test. widen
   * extends reach by the largest filed radius.
   *
   * @param {number} x Metres.
   * @param {number} z Metres.
   * @returns {object | number | undefined} The first thing that passes the test.
   */
  find(x, z, reach, test, widen = false) {
    this.catchUp();
    const { cell, cells } = this,
      searchRadius = reach + (widen ? this.widest : 0),
      i1 = Math.floor((x + searchRadius) / cell),
      j0 = Math.floor((z - searchRadius) / cell),
      j1 = Math.floor((z + searchRadius) / cell),
      i0 = Math.floor((x - searchRadius) / cell);
    if (!Number.isSafeInteger(i0) || !Number.isSafeInteger(i1) || !Number.isSafeInteger(j0) || !Number.isSafeInteger(j1))
      throw new RangeError('Query exceeds the supported grid coordinates');
    for (let column = i0; column <= i1; column++)
      for (let row = j0; row <= j1; row++) {
        const held = cells.get(cellKey(column, row));
        if (held) for (const item of held) if (test(item)) return item;
      }
    return undefined;
  }
  /**
   * Whether anything near a place passes the test. As {@link PointBuckets.find}, which gives the thing itself.
   *
   * @param {number} x Metres.
   * @param {number} z Metres.
   * @param {number} reach How far to look, metres.
   * @param {(item: object | number) => boolean} test The exact test.
   * @param {boolean} [widen=false] Look farther by the largest thing's own size.
   * @returns {boolean} Whether there is one.
   */
  some(x, z, reach, test, widen = false) {
    return this.find(x, z, reach, test, widen) !== undefined;
  }
}

// Files things in every square their box touches, so that a question asks its own square alone however large one of them is.
function fileBoxes(things, cell) {
  const cells = new Map(),
    vast = []; // those of more squares than are worth filing
  for (const thing of things) {
    const [c0, r0, c1, r1] = thing.box.map(at => Math.floor(at / cell));
    if (!((c1 - c0 + 1) * (r1 - r0 + 1) <= FILED)) vast.push(thing);
    else
      for (let column = c0; column <= c1; column++)
        for (let row = r0; row <= r1; row++) {
          const key = cellKey(column, row),
            held = cells.get(key);
          if (held) held.push(thing);
          else cells.set(key, [thing]);
        }
  }
  return (x, z, test) => {
    const isIt = thing => x >= thing.box[0] && z >= thing.box[1] && x <= thing.box[2] && z <= thing.box[3] && test(thing);
    return (cells.get(cellKey(Math.floor(x / cell), Math.floor(z / cell)))?.some(isIt) ?? false) || vast.some(isIt);
  };
}
function boxAround(points, beyond = 0) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of points) {
    box[0] = Math.min(box[0], x - beyond);
    box[1] = Math.min(box[1], z - beyond);
    box[2] = Math.max(box[2], x + beyond);
    box[3] = Math.max(box[3], z + beyond);
  }
  return box;
}

/**
 * Test the union of many footprints, including those that overlap. A footprint can cover a whole cell with no corner in it.
 *
 * @param {number[][][]} outlines Each a list of `[x, z]` points in metres.
 * @param {number} [cell=32] Metres to a side of a cell.
 * @returns {(x:number, z:number) => boolean} Whether the place lies inside any outline.
 */
export function insideFootprints(outlines, cell = 32) {
  const ask = fileBoxes(outlines.filter(points => points.length).map(points => ({ points, box: boxAround(points) })), cell); // prettier-ignore
  return (x, z) => ask(x, z, ({ points }) => insidePolygon(points, x, z));
}

/**
 * Tests whether a place lies on any of many ways, or near its edge.
 *
 * @param {{ line: number[][], width?: number }[]} ways Lines of at least two `[x, z]` points, and how broad each is, metres.
 * @param {number} [most=0] The farthest past an edge anybody will ask about, metres.
 * @param {number} [cell=16] Metres to a side of a cell.
 * @returns {(x: number, z: number, beyond?: number) => boolean} Whether the place lies less than `beyond` metres past the edge of one, `most` unless told.
 */
export function onWays(ways, most = 0, cell = 16) {
  const pieces = ways.flatMap(({ line, width = 6 }) =>
      line.slice(1).map((to, i) => ({ from: line[i], to, half: width / 2, box: boxAround([line[i], to], width / 2 + most) })),
    ),
    ask = fileBoxes(pieces, cell);
  return (x, z, beyond = most) => ask(x, z, ({ from, to, half }) => segmentDistance(x, z, from, to) < half + beyond);
}
