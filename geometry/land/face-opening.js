/**
 * An opening into a steep face of a height field (`faceOpening`): a cave's mouth, or a doorway cut in a cliff, laid as a sheet
 * on the face's own surface a hand's breadth out, so nothing of it stands proud of the face whatever the face's shape. From its
 * rim in, the sheet's colours run through `tones` to the dark of its back, its rings set higher toward the middle so the band of
 * the floor is the broadest and the crown a thin overhanging lip (where a point of it finds no face, over the top or across a
 * gully, it keeps the depth of the opening's middle); its normals turn in toward the middle, so its floor catches
 * the light from above, its walls the light from the side and its crown none, as a recess's would. Worker-safe.
 *
 * ```js
 * const cliff = x => Math.min(60, Math.max(0, -x * 5)); // it rises 60 m, facing +x
 * faceOpening(into, cliff, { x: 0, z: 0, y: 6, nx: 1, nz: 0, w: 4, h: 5, tones: [[0.6, 0.4, 0.3], [0.02, 0.02, 0.02]] });
 * ```
 *
 * @level part
 * @need a cave's mouth or a doorway in a cliff of the land itself
 * @module
 */

/**
 * Where a level line at height `y`, run back into the ground from (x, z) against the outward direction (nx, nz), meets the
 * face: marched from `reach` metres out to `reach` metres in by `step`, then halved down to a few centimetres.
 * @param {(x: number, z: number) => number} height - The ground, as the face is drawn (its mesh's own triangles).
 * @param {number} x - A point near the face, in metres.
 * @param {number} z
 * @param {number} y - The height of the line.
 * @param {object} options
 * @param {number} options.nx - The face's outward direction, level and of unit length.
 * @param {number} options.nz
 * @param {number} [options.reach=40] - Metres either side of (x, z) to look.
 * @param {number} [options.step=0.5] - Metres between the heights tried as it marches: no finer than the thinnest fin of rock that
 *   matters.
 * @returns {[number, number] | null} The face's point at that height, or null if the line never meets it there (it runs out
 *   over the face's top, or across a gully).
 */
export function faceAt(height, x, z, y, { nx, nz, reach = 40, step = 0.5 }) {
  let out = reach,
    inside = null;
  for (let k = reach; k >= -reach; k -= step) {
    if (height(x + nx * k, z + nz * k) >= y) {
      inside = k;
      break;
    }
    out = k;
  }
  if (inside === null) return null;
  for (let i = 0; i < 4 + Math.ceil(Math.log2(step * 64)); i++) {
    const middle = (out + inside) / 2;
    if (height(x + nx * middle, z + nz * middle) >= y) inside = middle;
    else out = middle;
  }
  const k = (out + inside) / 2;
  return [x + nx * k, z + nz * k];
}

/**
 * Lay an opening into the face of `height` into a geometry builder, as vertex-coloured triangles.
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Where its triangles go.
 * @param {(x: number, z: number) => number} height - The ground the face belongs to, as its mesh is drawn.
 * @param {object} opening
 * @param {number} opening.x - A point near the face below the opening's middle, in metres.
 * @param {number} opening.z
 * @param {number} opening.y - The height of the opening's middle.
 * @param {number} opening.nx - The face's outward direction, level (normalised here).
 * @param {number} opening.nz
 * @param {number} opening.w - Metres across.
 * @param {number} opening.h - Metres high.
 * @param {ArrayLike<number>[]} opening.tones - Linear RGB colours from the rim in to the back, at least two.
 * @param {number} [opening.lift=0.6] - Metres out from the face the sheet lies: enough to clear the face's creases between
 *   its points.
 * @param {number} [opening.rings=6] - Rings of triangles from the middle out.
 * @param {number} [opening.sides=24] - Triangles round each ring.
 * @param {number} [opening.rough=0.14] - How far the outline wanders from an ellipse, as a share of its radius.
 * @param {number} [opening.seed=0] - Which wandering outline.
 * @param {number} [opening.reach=40] - Metres either side of (x, z) the face is looked for at the middle (`faceAt`); each
 *   other point looks only a few metres either side of the middle's depth, more for a taller opening.
 * @returns {number} The triangles laid.
 */
export function faceOpening(builder, height, opening) {
  const { x, z, y, w: wide, h: tall, tones, lift = 0.6, rings = 6, sides = 24, rough = 0.14, seed = 0, reach = 40 } = opening,
    length = Math.hypot(opening.nx, opening.nz) || 1,
    nx = opening.nx / length,
    nz = opening.nz / length,
    ax = -nz, // across the face
    az = nx,
    last = tones.length - 1,
    // how far along the outward direction the face lies behind (x, z) at the opening's middle, for the points that find none
    middleFace = faceAt(height, x, z, y + tall * 0.18, { nx, nz, reach }),
    depth = middleFace ? (middleFace[0] - x) * nx + (middleFace[1] - z) * nz : 0,
    near = 4 + Math.max(wide, tall); // how far either side of the middle's depth another point looks
  // a vertex `share` of the way out from the middle (0..1) at angle a round it: [x, y, z, normal x, y, z, red, green, blue]
  const vertex = (share, a) => {
    const wander = 1 + rough * share * (0.6 * Math.sin(3 * a + seed) + 0.4 * Math.sin(5 * a + seed * 1.7)),
      cos = Math.cos(a),
      sin = Math.sin(a),
      u = (cos * share * wander * wide) / 2,
      up = y + (sin * share * wander * tall) / 2 + (1 - share) * tall * 0.18,
      bx = x + ax * u + nx * depth,
      bz = z + az * u + nz * depth,
      [fx, fz] = faceAt(height, bx, bz, up, { nx, nz, reach: near, step: 1 }) ?? [bx, bz],
      // the normal: out of the face in the middle, turned in toward it at the rim, as a recess's walls are
      out = 0.3 + 0.7 * (1 - share),
      mx = nx * out - cos * ax * share,
      my = -sin * share,
      mz = nz * out - cos * az * share,
      m = Math.hypot(mx, my, mz),
      t = (1 - share) * last,
      i = Math.min(last - 1, Math.floor(t)),
      f = t - i,
      tone = k => tones[i][k] * (1 - f) + tones[i + 1][k] * f;
    return [fx + nx * lift, up, fz + nz * lift, mx / m, my / m, mz / m, tone(0), tone(1), tone(2)];
  };
  const ring = r => Array.from({ length: sides }, (_, j) => vertex(r, (j / sides) * Math.PI * 2));
  let count = 0;
  // one triangle, wound to face out of the face
  const triangle = (p, q, s) => {
    const ux = q[0] - p[0],
      uy = q[1] - p[1],
      uz = q[2] - p[2],
      vx = s[0] - p[0],
      vy = s[1] - p[1],
      vz = s[2] - p[2],
      facing = (uy * vz - uz * vy) * nx + (ux * vy - uy * vx) * nz;
    for (const v of facing >= 0 ? [p, q, s] : [p, s, q]) builder.raw(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]);
    count++;
  };
  const middle = vertex(0, 0);
  let inner = null;
  for (let k = 1; k <= rings; k++) {
    const outer = ring(k / rings);
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      if (!inner) triangle(middle, outer[j], outer[next]);
      else {
        triangle(inner[j], outer[j], outer[next]);
        triangle(inner[j], outer[next], inner[next]);
      }
    }
    inner = outer;
  }
  return count;
}
