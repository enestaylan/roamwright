/**
 * The stone sides and quays of a town's canals.
 *
 * @level place
 * @module
 */

// Along a bend, two square-cut runs leave a wedge of bare trench on the outside. Cut
// both ends on the angle bisector, from the bed right up to the coping.
function mitre(a, b) {
  if (!a || !b) return 0;
  return (a.du * b.dv - a.dv * b.du) / Math.max(0.01, 1 + a.du * b.du + a.dv * b.dv);
}

function face(builder, a, b, c, d, nx, ny, nz, color) {
  for (const p of [a, b, c, a, c, d]) builder.raw(...p, nx, ny, nz, ...color);
}

/**
 * Courses along one reach, positioned by signed offset to the left of the channel.
 * Equal bottom and top give a sheet without vertical faces at open mouths.
 *
 * @param {object[]} runs The canal's straight reaches, one after another.
 * @param {number} index Which of them.
 */
export function canalCourse(runs, index) {
  const run = runs[index],
    start = mitre(runs[index - 1], run),
    end = -mitre(run, runs[index + 1]);
  function edge(point, slope, offset, y, inset) {
    const along = slope * offset - (offset === 0 ? inset : 0);
    return [point[0] + run.du * along - run.dv * offset, y, -point[1] - run.dv * along - run.du * offset];
  }
  function strip(builder, centre, width, bottom, top, color, startInset = 0, endInset = 0) {
    // Water levels change at the two mitred leaves, not across the straight sill.
    // Two half-width strips meet at the upstream point of the gate.
    if ((startInset || endInset) && centre === 0) {
      for (const side of [-1, 1]) strip(builder, (side * width) / 4, width / 2, bottom, top, color, startInset, endInset);
      return;
    }
    const lo = centre - width / 2,
      hi = centre + width / 2;
    if (top !== bottom && !start && !end && !startInset && !endInset) {
      builder.box(run.u - run.dv * centre, bottom, -run.v - run.du * centre, run.len, top - bottom, width, color, run.ang);
      return;
    }
    const rim = [
      edge(run.a, start, lo, top, startInset),
      edge(run.b, end, lo, top, endInset),
      edge(run.b, end, hi, top, endInset),
      edge(run.a, start, hi, top, startInset),
    ];
    face(builder, ...rim, 0, 1, 0, color);
    if (top === bottom) return;
    const foot = rim.map(([x, , z]) => [x, bottom, z]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        dx = rim[j][0] - rim[i][0],
        dz = rim[j][2] - rim[i][2],
        len = Math.hypot(dx, dz);
      if (len) face(builder, foot[i], foot[j], rim[j], rim[i], -dz / len, 0, dx / len, color);
    }
  }
  return strip;
}

/**
 * Finish a blind end, with a walkable return across the full width of the cut.
 *
 * @param {object} ctx The builders and colours the canal is built with.
 * @param {object} run The reach that ends.
 * @param {object} options
 * @param {-1 | 1} options.side Its beginning or its end.
 * @param {number} options.width How broad the water is, metres.
 * @param {number} options.wall How thick the walls are, metres.
 * @param {number} options.towpath How broad the way beside the water is.
 * @param {number} options.footY The height of the walls' foot.
 * @param {number} options.streetY The street's height.
 */
export function canalEnd(ctx, run, { side, width, wall, towpath, footY, streetY }) {
  const { stone, stoneCol, copingCol, recordDeck, CANAL_NETWORK } = ctx,
    [u, v] = side < 0 ? run.a : run.b,
    depth = wall + towpath,
    span = width + depth * 2,
    x = u + (run.du * side * depth) / 2,
    y = v + (run.dv * side * depth) / 2;
  stone.box(x, footY, -y, depth, streetY - footY, span, stoneCol, run.ang);
  stone.box(
    u + (run.du * side * wall) / 2,
    streetY,
    -v - (run.dv * side * wall) / 2,
    wall,
    CANAL_NETWORK.copingHeight,
    width + wall * 2,
    copingCol,
    run.ang,
  );
  recordDeck(x, y, depth / 2, span / 2, run.ang, streetY);
}
