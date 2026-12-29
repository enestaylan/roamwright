/**
 * Finds what stands near a place among thousands of things, without looking at them all.
 *
 * ```js
 * const trees = [{ x: 3, z: 1, r: 0.4 }, { x: 40, z: 9, r: 0.6 }],
 *   near = new PointBuckets(trees, 4, tree => tree.r); // cells of four metres
 * near.some(2, 1, 1, () => true); // whether one stands within a metre
 * const built = insideFootprints([[[0, 0], [3, 0], [1, 3]]]);
 * built(1, 1); // inside a house
 * ```
 *
 * @level matter
 * @need what stands near a place, among thousands of things
 * @module
 */

import { cellKey } from '../../math/plane/cell-key.js';
import { insidePolygon, polygonCentre } from '../../math/plane/polygon.js';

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
  // Files what has been pushed onto the list since the last test.
  catchUp() {
    const { list, cell, cells } = this;
    for (; this.filed < list.length; this.filed++) {
      const item = list[this.filed],
        key = cellKey(Math.floor(item.x / cell), Math.floor(item.z / cell));
      this.widest = Math.max(this.widest, this.radius(item));
      const held = cells.get(key);
      if (held) held.push(item);
      else cells.set(key, [item]);
    }
  }
  /**
   * Visit candidate cells in column, row and insertion order. The predicate performs the exact distance or footprint test. widen
   * extends reach by the largest filed radius.
   *
   * @param {number} x Metres.
   * @param {number} z Metres.
   * @returns {object | undefined} The first thing that passes the test.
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
   * @param {(item: object) => boolean} test The exact test.
   * @param {boolean} [widen=false] Look farther by the largest thing's own size.
   * @returns {boolean} Whether there is one.
   */
  some(x, z, reach, test, widen = false) {
    return this.find(x, z, reach, test, widen) !== undefined;
  }
}

/**
 * Test the union of many footprints, including those that overlap. A footprint can cover a whole cell with no corner in it.
 *
 * @param {number[][][]} outlines Each a list of `[x, z]` points in metres.
 * @param {number} [cell=32] Metres to a side of a cell.
 * @returns {(x:number, z:number) => boolean} Whether the place lies inside any outline.
 */
export function insideFootprints(outlines, cell = 32) {
  const houses = outlines
      .filter(points => points.length)
      .map(points => {
        const [x, z] = polygonCentre(points),
          radius = points.reduce((r, [u, v]) => Math.max(r, (u - x) ** 2 + (v - z) ** 2), 0);
        return { x, z, points, radius: Math.sqrt(radius) };
      }),
    near = new PointBuckets(houses, cell, house => house.radius);
  return (x, z) =>
    near.some(x, z, 0, house => (x - house.x) ** 2 + (z - house.z) ** 2 <= house.radius ** 2 && insidePolygon(house.points, x, z), true);
}
