/**
 * Carries the ground of a map on past its edge, with ever larger squares.
 *
 * @level matter
 * @module
 */

// Join successive rings in perimeter order. Advance the side whose next edge ends first, so even
// odd cell counts can narrow without a gap, a T-junction or a triangle spanning two sides.
function joinRings(indices, offset, inner, outer) {
  let i = 0,
    j = 0;
  const n = inner.count,
    m = outer.count;
  while (i < n || j < m) {
    const a = inner.start + (i % n),
      b = outer.start + (j % m);
    const advanceInner = (i + 1) * m <= (j + 1) * n;
    indices[offset++] = a;
    indices[offset++] = advanceInner ? inner.start + (++i % n) : outer.start + (++j % m);
    indices[offset++] = b;
  }
  return offset;
}

/**
 * Extend a regular XZ heightfield in square rings. Row zero runs east along minimum Z.
 * Preserve the full boundary, then widen cells in both directions together. Stretching the
 * original edge samples straight to the horizon makes noise look like radial grooves from above.
 * @param {object} options
 * @param {number} [options.centerX=0] The centre's X.
 * @param {number} [options.centerZ=0] The centre's Z.
 * @param {number} options.size Width of the inner square.
 * @param {number} options.segments Cells per side of the inner square.
 * @param {number} options.reach Minimum outer radius, measured to a side.
 * @param {boolean} [options.relief] Resolve hills with roughly square cells, coarsening beyond the near slopes.
 * @param {number} [options.growth] Fixed radius ratio for a regular grid with the same sample count on every ring.
 * @returns {{positions: Float32Array, indices: Uint16Array | Uint32Array, boundary: Uint32Array}} Transferable buffers.
 */
export function terrainExtension({ centerX = 0, centerZ = 0, size, segments, reach, growth, relief = false }) {
  const half = size / 2;
  if (
    ![centerX, centerZ, size, reach].every(Number.isFinite) ||
    size <= 0 ||
    !Number.isSafeInteger(segments) ||
    segments < 1 ||
    reach <= half ||
    (growth !== undefined && (!Number.isFinite(growth) || growth <= 1))
  ) {
    throw new RangeError('Expected a square grid, a reach beyond its edge and growth greater than one');
  }
  const rings = [];
  let radius = half,
    cells = segments,
    vertices = 0,
    triangles = 0;
  for (;;) {
    const count = 4 * cells;
    if (rings.length) triangles += rings[rings.length - 1].count + count;
    rings.push({ radius, count, start: vertices });
    vertices += count;
    if (radius >= reach) break;
    // The relief grid has a bounded angular resolution. Its step grows with distance,
    // retaining smooth ridges near the set and enough samples on the horizon rings to avoid
    // aliasing broad slopes into sharp triangles while staying well within 16-bit indices.
    if (relief && growth === undefined) {
      const target = radius < 800 ? 76 : radius < 2400 ? 64 : 48;
      cells = Math.max(target, Math.ceil(cells * 0.7));
      radius *= 1 + 2 / cells;
      continue;
    }
    // Step out by two cell widths. Keep enough samples on the far rings to model broad hills.
    radius *= growth ?? 1 + Math.min(0.3, 4 / cells);
    if (growth === undefined && cells > 20) cells = Math.max(20, Math.ceil(cells * 0.7));
  }
  const positions = new Float32Array(vertices * 3);
  const Index = vertices > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(triangles * 3);
  const boundary = new Uint32Array(4 * segments);
  let offset = 0;
  for (let ringIndex = 0; ringIndex < rings.length; ringIndex++) {
    const ring = rings[ringIndex],
      n = ring.count / 4,
      extent = ring.radius;
    for (let i = 0; i < ring.count; i++) {
      const side = Math.floor(i / n),
        along = i % n;
      if (!ringIndex) {
        const col = side === 0 ? along : side === 1 ? n : side === 2 ? n - along : 0;
        const row = side === 0 ? 0 : side === 1 ? along : side === 2 ? n : n - along;
        boundary[i] = row * (n + 1) + col;
      }
      const vertex = ring.start + i;
      const axis = -extent + (2 * extent * along) / n;
      positions[3 * vertex] = centerX + (side === 0 ? axis : side === 1 ? extent : side === 2 ? -axis : -extent);
      positions[3 * vertex + 2] = centerZ + (side === 0 ? -extent : side === 1 ? axis : side === 2 ? extent : -axis);
    }
    if (ringIndex) offset = joinRings(indices, offset, rings[ringIndex - 1], ring);
  }
  return { positions, indices, boundary };
}
