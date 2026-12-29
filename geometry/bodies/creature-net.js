/**
 * The skin drawn over a creature's field (creature-field.js): a net of squares with a point in every cell of a lattice that the
 * skin passes through, each then moved onto the skin itself. Only the side x >= 0 is drawn; the points on the middle plane are
 * shared with its mirror image (mirrored). The lattice is finer where its lines are given closer together, as over a head.
 *
 * The skin is followed from cell to cell, so that the field is asked for its distance only beside the skin and never through the
 * whole of the body and the air round it: a body all in one piece is found whole from the first cell of it. Each of these is a generator that
 * yields every fraction of a millisecond (runtime/frames/in-steps.js).
 *
 * ```js
 * const ball = { at: (x, y, z) => Math.hypot(x, y, z) - 1 };
 * const line = latticeLines(-1.2, 1.2, () => 0.2);
 * const { position, index } = atOnce(creatureNet(ball, { x: line, y: line, z: line }));
 * ```
 *
 * @level matter
 * @need triangles over a shape I only know as a distance, finer in some places than in others
 * @module
 */

const BLOCK = 6, // cells between the places a skin is first looked for
  TURN = 256; // points between two yields: well under a millisecond's work

/**
 * Lines of a lattice along one axis, their spacing changing along it.
 * @param {number} from
 * @param {number} to
 * @param {(at: number) => number} spacing The distance to the next line at a place.
 * @returns {Float64Array}
 */
function latticeLines(from, to, spacing) {
  const lines = [from];
  while (lines[lines.length - 1] < to) lines.push(lines[lines.length - 1] + spacing(lines[lines.length - 1]));
  return Float64Array.from(lines);
}

/**
 * The net of the side x >= 0 of a field.
 * @param {{ at: Function }} field
 * @param {{ x: Float64Array, y: Float64Array, z: Float64Array }} lines The lattice's lines; those of x begin half a cell on the far
 *   side of the middle plane, so that the first cells lie astride it.
 * @returns {Generator<void, { position: Float64Array, index: Uint32Array, middle: Uint8Array }>} `middle` marks the points on the middle plane.
 */
function* creatureNet(field, { x: planesX, y: planesY, z: planesZ }) {
  const nx = planesX.length,
    ny = planesY.length,
    nz = planesZ.length,
    row = nx,
    layer = nx * ny,
    values = new Float32Array(layer * nz), // the field at the lattice's corners; 0 where it has not been asked
    cells = new Int32Array(layer * nz), // one more than the point each cell has, 0 for none
    points = [],
    middle = [],
    found = [], // the cells the skin passes through
    waiting = [];
  function value(i, j, k) {
    const at = k * layer + j * row + i;
    return values[at] || (values[at] = field.at(planesX[i], planesY[j], planesZ[k]) || 1e-9);
  }

  const v = new Float64Array(8);
  // the point of a cell, if the skin passes through it, and the cells beyond the faces it goes on through
  function visit(cell) {
    if (cells[cell]) return;
    const k = Math.floor(cell / layer),
      j = Math.floor((cell - k * layer) / row),
      i = cell - k * layer - j * row;
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return;
    let inside = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = value(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
      if (v[c] < 0) inside |= 1 << c;
    }
    if (inside === 0 || inside === 255) return;
    // the mean of the places where the cell's edges cross the skin
    const hx = planesX[i + 1] - planesX[i],
      hy = planesY[j + 1] - planesY[j],
      hz = planesZ[k + 1] - planesZ[k];
    let px = 0,
      py = 0,
      pz = 0,
      n = 0;
    for (let axis = 0; axis < 3; axis++) {
      const step = 1 << axis;
      for (let c = 0; c < 8; c++) {
        if (c & step) continue;
        const a = v[c],
          b = v[c + step];
        if (a < 0 === b < 0) continue;
        const t = a / (a - b);
        px += axis === 0 ? t : c & 1;
        py += axis === 1 ? t : (c >> 1) & 1;
        pz += axis === 2 ? t : c >> 2;
        n++;
      }
    }
    px /= n;
    py /= n;
    pz /= n;
    points.push(i === 0 ? 0 : planesX[i] + px * hx, planesY[j] + py * hy, planesZ[k] + pz * hz);
    middle.push(i === 0 ? 1 : 0);
    found.push(cell);
    cells[cell] = found.length;
    for (let axis = 0; axis < 3; axis++)
      for (let far = 0; far < 2; far++) {
        let corners = 0,
          within = 0;
        for (let c = 0; c < 8; c++)
          if (((c >> axis) & 1) === far) {
            corners++;
            if (inside & (1 << c)) within++;
          }
        if (within && within < corners) waiting.push(cell + (far ? 1 : -1) * (axis === 0 ? 1 : axis === 1 ? row : layer));
      }
  }
  // from every place where a line between two corners some cells apart goes in or out of the body
  const last = n => Math.floor((n - 1) / BLOCK) * BLOCK;
  for (let k = 0; k <= last(nz); k += BLOCK)
    for (let j = 0; j <= last(ny); j += BLOCK) {
      yield;
      for (let i = 0; i < last(nx); i += BLOCK) {
        if (value(i, j, k) < 0 === value(i + BLOCK, j, k) < 0) continue;
        let a = i,
          b = i + BLOCK;
        while (b - a > 1) {
          const mid = (a + b) >> 1;
          if (value(mid, j, k) < 0 === value(a, j, k) < 0) a = mid;
          else b = mid;
        }
        waiting.push(k * layer + j * row + a);
        for (let n = 1; waiting.length; n++) {
          visit(waiting.pop());
          if (n % TURN === 0) yield;
        }
      }
    }

  // a square round every edge of the lattice that the skin crosses, facing out
  const corners = [];
  const square = (a, b, c, d, flip) => {
    if (!a || !b || !c || !d) return;
    if (flip) corners.push(a - 1, c - 1, b - 1, a - 1, d - 1, c - 1);
    else corners.push(a - 1, b - 1, c - 1, a - 1, c - 1, d - 1);
  };
  for (const cell of found) {
    const i = cell % row,
      j = Math.floor(cell / row) % ny,
      k = Math.floor(cell / layer),
      a = values[cell] < 0;
    if (i > 0 && j > 0 && k > 0 && a !== values[cell + 1] < 0)
      square(cells[cell - row - layer], cells[cell - layer], cells[cell], cells[cell - row], !a);
    if (i > 0 && k > 0 && a !== values[cell + row] < 0)
      square(cells[cell - 1 - layer], cells[cell - 1], cells[cell], cells[cell - layer], !a);
    if (i > 0 && j > 0 && a !== values[cell + layer] < 0)
      square(cells[cell - 1 - row], cells[cell - row], cells[cell], cells[cell - 1], !a);
  }
  return { position: Float64Array.from(points), index: Uint32Array.from(corners), middle: Uint8Array.from(middle) };
}

/**
 * Moves the points of a net onto the skin by one step, and turns their normals square to it.
 *
 * @param {{ at: Function }} field
 * @param {{ position: Float64Array, normal: Float64Array, middle: Uint8Array }} net
 * @param {number} most The furthest a point is moved.
 * @param {(x: number, y: number, z: number) => number} fine How small a feature the skin shows at a place: anything smaller is
 *   smoothed over.
 * @returns {Generator<void, void>} In steps; the net is changed in place.
 */
function* settle(field, { position: points, normal: normals, middle }, most, fine) {
  for (let i = 0; i < middle.length; i++) {
    if (i % TURN === 0) yield;
    const start = i * 3,
      x = points[start],
      y = points[start + 1],
      z = points[start + 2],
      e = fine(x, y, z),
      // the slope from four points about it, at the corners of a tetrahedron
      a = field.at(x + e, y - e, z - e),
      b = field.at(x - e, y - e, z + e),
      c = field.at(x - e, y + e, z - e),
      d = field.at(x + e, y + e, z + e),
      gx = middle[i] ? 0 : (a - b - c + d) / (4 * e),
      gy = (c + d - a - b) / (4 * e),
      gz = (b + d - a - c) / (4 * e),
      l2 = gx * gx + gy * gy + gz * gz || 1,
      l = Math.sqrt(l2),
      step = Math.max(-most, Math.min(most, (a + b + c + d) / 4)) / Math.max(l2, 0.25);
    points[start] = x - gx * step;
    points[start + 1] = y - gy * step;
    points[start + 2] = z - gz * step;
    normals[start] = gx / l;
    normals[start + 1] = gy / l;
    normals[start + 2] = gz / l;
  }
}

/**
 * Moves the points of a net that lie nearly on the skin the rest of the way along the normals they have, `most` at the furthest.
 *
 * @param {{ at: Function }} field The creature's shape: how far a point is from its skin.
 * @param {{ position: Float64Array, normal: Float64Array }} net The net; changed.
 * @returns {Generator<void, void>} In steps.
 */
function* touch(field, { position: P, normal: N }, most) {
  for (let q = 0; q < P.length; q += 3) {
    if (q % (TURN * 12) === 0) yield;
    const d = Math.max(-most, Math.min(most, field.at(P[q], P[q + 1], P[q + 2])));
    P[q] -= N[q] * d;
    P[q + 1] -= N[q + 1] * d;
    P[q + 2] -= N[q + 2] * d;
  }
}

export { creatureNet, latticeLines, settle, touch };
