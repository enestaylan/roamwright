/**
 * Which cells of a town's plan lie inside its walls.
 *
 * @level part
 * @module
 */

/**
 * The lot grid and the street texture sample the same metre centres. Cross
 * the wall once per row, using the same half-open ray as insideOutline.
 * Splitting at every crossing also handles concavities and coincident legs.
 *
 * @param {object} plan The town's plan: its outline `p`, and `nu` by `nv` cells.
 * @param {Uint8Array | Uint8ClampedArray} cells Written to.
 * @param {number} outside The value of a cell outside the walls.
 * @param {number} inside And of one inside.
 * @param {object} [options]
 * @param {number} [options.stride=1] Numbers to a cell.
 * @param {number} [options.offset=0] Which of them is written.
 */
export function paintInterior(plan, cells, outside, inside, { stride = 1, offset = 0 } = {}) {
  const { p: layout, nu: columns, nv: rows } = plan;
  const crossings = [];
  for (let j = 0; j < rows; j++) {
    const v = j + 0.5;
    crossings.length = 0;
    for (const {
      a: [ax, av],
      b: [bx, bv],
    } of layout.outline) {
      if (av > v !== bv > v) crossings.push(((bx - ax) * (v - av)) / (bv - av) + ax);
    }
    crossings.sort((a, b) => a - b);
    let i = 0;
    for (let n = 0; n <= crossings.length; n++) {
      const value = (crossings.length - n) % 2 ? inside : outside;
      while (i < columns && (n === crossings.length || i + 0.5 - layout.half < crossings[n])) {
        cells[(j * columns + i) * stride + offset] = value;
        i++;
      }
    }
  }
}
