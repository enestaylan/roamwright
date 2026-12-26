/**
 * What broken things come to lie on: the ground, and the heap of those that fell before them.
 *
 * @level part
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

const INSIDE = 1.001; // a cell and a hair: a place read this far within the last node has one beyond it

/** The ground under a fall, and what has come to rest on it: heights in square cells, the ground's own read as each is first asked for. */
export class Heap {
  /**
   * @param {number} cells How many a side.
   */
  constructor(cells) {
    this.cells = cells;
    this.tops = new Float32Array(cells * cells);
    this.slope = [0, 0];
  }

  /**
   * Bare ground again.
   * @param {{ x: number, z: number, reach: number, ground: (x: number, z: number) => number }} place Its middle, metres to its
   *   sides, and the ground's height.
   */
  begin({ x, z, reach, ground }) {
    this.cell = (2 * reach) / (this.cells - 1);
    this.x = x - reach;
    this.z = z - reach;
    this.ground = ground;
    this.tops.fill(NaN);
  }

  /**
   * One cell's height.
   * @param {number} i Its column.
   * @param {number} k Its row.
   * @returns {number} Metres.
   */
  top(i, k) {
    const at = k * this.cells + i;
    if (Number.isNaN(this.tops[at])) this.tops[at] = this.ground(this.x + i * this.cell, this.z + k * this.cell);
    return this.tops[at];
  }

  /**
   * The height at a place, and how it slopes there (`slope`: rise over run along x and z).
   * @param {number} x Metres.
   * @param {number} z Metres.
   * @returns {number} Metres.
   */
  at(x, z) {
    const { cells, cell, slope } = this,
      u = clamp((x - this.x) / cell, 0, cells - INSIDE),
      v = clamp((z - this.z) / cell, 0, cells - INSIDE),
      i = Math.floor(u),
      k = Math.floor(v),
      s = u - i,
      t = v - k,
      a = this.top(i, k),
      b = this.top(i + 1, k),
      c = this.top(i, k + 1),
      d = this.top(i + 1, k + 1);
    slope[0] = ((b - a) * (1 - t) + (d - c) * t) / cell;
    slope[1] = ((c - a) * (1 - s) + (d - b) * s) / cell;
    return (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t;
  }

  /**
   * A piece that lies still bears what comes after it.
   * @param {ArrayLike<number>} middle Its middle.
   * @param {ArrayLike<number>} half Half its sizes along its own axes.
   * @param {ArrayLike<number>} turned Its nine numbers of turn, a row to a world axis.
   */
  lay(middle, half, turned) {
    const { cells, cell } = this,
      wide = Math.abs(turned[0]) * half[0] + Math.abs(turned[1]) * half[1] + Math.abs(turned[2]) * half[2],
      deep = Math.abs(turned[6]) * half[0] + Math.abs(turned[7]) * half[1] + Math.abs(turned[8]) * half[2],
      lastColumn = Math.min(cells - 1, Math.floor((middle[0] + wide - this.x) / cell)),
      k1 = Math.min(cells - 1, Math.floor((middle[2] + deep - this.z) / cell));
    for (let k = Math.max(0, Math.ceil((middle[2] - deep - this.z) / cell)); k <= k1; k++)
      for (let i = Math.max(0, Math.ceil((middle[0] - wide - this.x) / cell)); i <= lastColumn; i++) {
        const dx = this.x + i * cell - middle[0],
          dz = this.z + k * cell - middle[2];
        // the highest point of the box over this cell: where a line straight up leaves its slabs
        let low = -Infinity,
          high = Infinity;
        for (let a = 0; a < 3; a++) {
          const up = turned[3 + a],
            off = turned[a] * dx + turned[6 + a] * dz;
          if (Math.abs(up) < 1e-6) {
            if (Math.abs(off) > half[a]) low = Infinity;
            continue;
          }
          const one = (-half[a] - off) / up,
            other = (half[a] - off) / up;
          low = Math.max(low, Math.min(one, other));
          high = Math.min(high, Math.max(one, other));
        }
        if (low < high) this.tops[k * cells + i] = Math.max(this.top(i, k), middle[1] + high);
      }
  }
}
