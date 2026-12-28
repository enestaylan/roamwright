/**
 * The skin of a solid that is told as a distance: one closed mesh of even small faces drawn where a field of distances passes through nothing. For what is
 * easier said than drawn: forms that flow into each other, a mass that hangs from another, a lump with a hollow in it.
 *
 * ```js
 * const ball = ([x, y, z]) => Math.hypot(x, y, z) - 10;
 * const { at, index } = fieldSkin((x, y, z) => ball([x, y, z]), { from: [-12, -12, -12], to: [12, 12, 12], step: 2 });
 * ```
 *
 * @level part
 * @need one closed surface round forms that flow into each other
 * @module
 */

const EDGES = [];
for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);

/**
 * Draws the skin of a field: a point in each cell the skin passes through, in the middle of where it crosses the cell's edges.
 *
 * @param {(x: number, y: number, z: number) => number} field How far a place is from the solid, less than 0 within it.
 * @param {object} box
 * @param {number[]} box.from The corner of the box it is looked for in; the solid must end inside the box, or it is left open there.
 * @param {number[]} box.to The corner across from it.
 * @param {number} box.step How broad a cell is, and so about how broad a face.
 * @returns {{ at: number[], index: number[] }} Three numbers to a point, and three corners to a face, counter-clockwise as they are seen from outside.
 */
function fieldSkin(field, { from, to, step }) {
  const many = from.map((v, k) => Math.ceil((to[k] - v) / step) + 1),
    [nx, ny, nz] = many,
    place = (i, j, k) => (k * ny + j) * nx + i,
    value = new Float32Array(nx * ny * nz),
    point = new Int32Array(nx * ny * nz).fill(-1),
    at = [],
    index = [],
    cell = new Float64Array(8);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) value[place(i, j, k)] = field(from[0] + i * step, from[1] + j * step, from[2] + k * step);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let within = 0;
        for (let c = 0; c < 8; c++) {
          cell[c] = value[place(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
          if (cell[c] < 0) within++;
        }
        if (!within || within === 8) continue;
        const sum = [0, 0, 0];
        let crossed = 0;
        for (const [a, b] of EDGES) {
          if (cell[a] < 0 === cell[b] < 0) continue;
          const t = cell[a] / (cell[a] - cell[b]);
          for (let q = 0; q < 3; q++) sum[q] += ((a >> q) & 1) * (1 - t) + ((b >> q) & 1) * t;
          crossed++;
        }
        point[place(i, j, k)] = at.length / 3;
        at.push(from[0] + (i + sum[0] / crossed) * step, from[1] + (j + sum[1] / crossed) * step, from[2] + (k + sum[2] / crossed) * step);
      }
  // a face stands across every edge between a corner within and one without, on the four cells about that edge
  const beside = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = place(i, j, k);
        for (let q = 0; q < 3; q++) {
          if (value[o] < 0 === value[o + beside[q]] < 0) continue;
          const [u, v] = [beside[(q + 1) % 3], beside[(q + 2) % 3]],
            [a, b, c, d] = [point[o - u - v], point[o - v], point[o], point[o - u]];
          if (value[o] < 0) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }
      }
  return { at, index };
}

export { fieldSkin };
