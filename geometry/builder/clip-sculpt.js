/**
 * Puts a sculpted shape into a builder, clipped where part of it is to be left out: a hairline, a beard or a hood's edge.
 *
 * @level matter
 * @module
 */

/**
 * Adds a sculpted shape, tinted between two colours by its first channel. `cut(dir)` leaves out what it is true for; the triangles its edge
 * crosses are clipped where the edge runs (found by halving along each crossed side), so the edge is a smooth line and not the sphere's
 * triangles.
 *
 * @param {GeometryBuilder} builder Added to, at its own place (`ox`, `oy`, `oz`) and on its own bone.
 * @param {object} sculptedMesh The shape, as `sculptMesh` gives it.
 * @param {ArrayLike<number>} sculptedMesh.P Its positions, three numbers to a vertex.
 * @param {ArrayLike<number>} sculptedMesh.N Its normals, three to a vertex.
 * @param {ArrayLike<number>} sculptedMesh.A How far each vertex goes to the second colour, 0 to 1.
 * @param {ArrayLike<number>} sculptedMesh.B How bright each vertex is.
 * @param {ArrayLike<number>} sculptedMesh.D The direction each vertex was sculpted in, three to a vertex: what `cut` is asked about.
 * @param {object} look
 * @param {number[]} look.color Linear colour.
 * @param {number[]} look.secondColor The one it runs into where the shape says so.
 * @param {(x: number, y: number, z: number) => boolean} [look.cut] True for the directions that are left out.
 * @param {number} [look.scale=1] Times as large.
 */
export function clipSculpt(builder, sculptedMesh, { color, secondColor, cut, scale = 1 }) {
  const { P: positions, N: normals, A: tintWeights, B: shades, D: directions } = sculptedMesh,
    boneIndex = builder.bone,
    ox = builder.ox,
    oy = builder.oy,
    oz = builder.oz;
  const emit = vertex => {
    const tintWeight = vertex[9],
      shade = vertex[10];
    builder.raw(
      vertex[0] * scale + ox,
      vertex[1] * scale + oy,
      vertex[2] * scale + oz,
      vertex[3],
      vertex[4],
      vertex[5],
      (color[0] + (secondColor[0] - color[0]) * tintWeight) * shade,
      (color[1] + (secondColor[1] - color[1]) * tintWeight) * shade,
      (color[2] + (secondColor[2] - color[2]) * tintWeight) * shade,
      boneIndex,
      boneIndex,
      1,
    );
  };
  const vert = i => [
    positions[i * 3],
    positions[i * 3 + 1],
    positions[i * 3 + 2],
    normals[i * 3],
    normals[i * 3 + 1],
    normals[i * 3 + 2],
    directions[i * 3],
    directions[i * 3 + 1],
    directions[i * 3 + 2],
    tintWeights[i],
    shades[i],
  ];
  const mix = (startVertex, endVertex, fraction) => {
    const interpolated = startVertex.map((x, j) => x + (endVertex[j] - x) * fraction),
      directionLength = Math.hypot(interpolated[6], interpolated[7], interpolated[8]) || 1,
      normalLength = Math.hypot(interpolated[3], interpolated[4], interpolated[5]) || 1;
    interpolated[6] /= directionLength;
    interpolated[7] /= directionLength;
    interpolated[8] /= directionLength;
    interpolated[3] /= normalLength;
    interpolated[4] /= normalLength;
    interpolated[5] /= normalLength;
    return interpolated;
  };
  const out = vertex => !!cut(vertex[6], vertex[7], vertex[8]);
  for (let triangleStart = 0; triangleStart < sculptedMesh.n; triangleStart += 3) {
    const directionOffset = triangleStart * 3,
      o0 = cut ? !!cut(directions[directionOffset], directions[directionOffset + 1], directions[directionOffset + 2]) : false,
      o1 = cut ? !!cut(directions[directionOffset + 3], directions[directionOffset + 4], directions[directionOffset + 5]) : false,
      o2 = cut ? !!cut(directions[directionOffset + 6], directions[directionOffset + 7], directions[directionOffset + 8]) : false;
    if (o0 && o1 && o2) continue;
    if (!o0 && !o1 && !o2) {
      for (let i = triangleStart; i < triangleStart + 3; i++) emit(vert(i));
      continue;
    }
    const tri = [vert(triangleStart), vert(triangleStart + 1), vert(triangleStart + 2)],
      outsideFlags = [o0, o1, o2],
      poly = [];
    for (let e = 0; e < 3; e++) {
      const edgeStart = tri[e],
        edgeEnd = tri[(e + 1) % 3],
        startOutside = outsideFlags[e];
      if (!startOutside) poly.push(edgeStart);
      if (startOutside !== outsideFlags[(e + 1) % 3]) {
        let lo = 0,
          hi = 1;
        for (let iteration = 0; iteration < 7; iteration++) {
          const mid = (lo + hi) / 2;
          if (out(mix(edgeStart, edgeEnd, mid)) === startOutside) lo = mid;
          else hi = mid;
        }
        poly.push(mix(edgeStart, edgeEnd, startOutside ? hi : lo));
      }
    }
    for (let i = 1; i < poly.length - 1; i++) {
      emit(poly[0]);
      emit(poly[i]);
      emit(poly[i + 1]);
    }
  }
}
