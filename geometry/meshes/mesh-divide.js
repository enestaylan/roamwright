/**
 * A net made finer where it is asked to be, and round as it was: some sides of its triangles halved, and the triangles divided to suit.
 *
 * ```js
 * const flat = { at: [0, 0, 0, 1, 0, 0, 0, 0, 1], normal: [0, 1, 0, 0, 1, 0, 0, 1, 0], index: [0, 2, 1] };
 * const finer = divided(flat, [], () => true); // every side halved
 * ```
 *
 * @level matter
 * @need more triangles only where my mesh needs them, still round
 * @module
 */

/**
 * @param {{ at: ArrayLike<number>, normal: ArrayLike<number>, index: ArrayLike<number> }} net
 * @param {ArrayLike<number>[]} more What else its points carry, three numbers each: between two points, the mean of theirs.
 * @param {(a: number, b: number, more: number[][]) => boolean} splits Whether the side between two points is halved. The point between is
 *   placed by the normals of the two, so that the skin stays round.
 * @returns {{ at: number[], normal: number[], index: number[], more: number[][] }} The points of `net` first, those between after them.
 */
function divided({ at, normal, index }, more, splits) {
  const places = Array.from(at),
    normals = Array.from(normal),
    extra = more.map(list => Array.from(list)),
    middles = new Map(),
    out = [];
  const middle = (first, second) => {
    const key = first < second ? first * 1e6 + second : second * 1e6 + first;
    let between = middles.get(key);
    if (between === undefined) {
      between = splits(first, second, extra) ? places.length / 3 : -1;
      middles.set(key, between);
      if (between < 0) return between;
      const d = [0, 1, 2].map(k => places[second * 3 + k] - places[first * 3 + k]),
        lean = i => d[0] * normals[i * 3] + d[1] * normals[i * 3 + 1] + d[2] * normals[i * 3 + 2],
        [la, lb] = [lean(first), lean(second)];
      for (let k = 0; k < 3; k++)
        places.push(
          (places[first * 3 + k] + places[second * 3 + k]) / 2 - (la * normals[first * 3 + k] - lb * normals[second * 3 + k]) / 8,
        );
      const n = [0, 1, 2].map(k => normals[first * 3 + k] + normals[second * 3 + k]),
        l = Math.hypot(...n) || 1;
      normals.push(n[0] / l, n[1] / l, n[2] / l);
      for (const list of extra) for (let k = 0; k < 3; k++) list.push((list[first * 3 + k] + list[second * 3 + k]) / 2);
    }
    return between;
  };
  for (let t = 0; t < index.length; t += 3) {
    let corners = [index[t], index[t + 1], index[t + 2]],
      between = [middle(corners[0], corners[1]), middle(corners[1], corners[2]), middle(corners[2], corners[0])];
    const halved = between.filter(m => m >= 0).length;
    // turned so that its one halved side, or its one whole side, comes first
    while (halved && halved < 3 && between[0] >= 0 !== (halved === 1)) {
      corners = [corners[1], corners[2], corners[0]];
      between = [between[1], between[2], between[0]];
    }
    const [a, b, c] = corners,
      [ab, bc, ca] = between;
    if (!halved) out.push(a, b, c);
    else if (halved === 1) out.push(a, ab, c, ab, b, c);
    else if (halved === 2) out.push(a, b, bc, a, bc, ca, ca, bc, c);
    else out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { at: places, normal: normals, index: out, more: extra };
}

export { divided };
