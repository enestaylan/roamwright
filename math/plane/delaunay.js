/**
 * A Delaunay triangulation of points in the plane: the triangles whose circumscribed circles hold no other point, which are the
 * best shaped the points allow. Points are added one at a time, each found by walking from the last one's triangle, so points
 * near one another in the list are quick to add.
 *
 * ```js
 * const triangles = delaunay([0, 0, 10, 0, 10, 8, 0, 8, 4, 5]); // x and y of each point
 * ```
 *
 * @level matter
 * @need triangles between scattered points: a net, a ground, a map
 * @module
 */

// Positive when c lies to the left of the line a-b.
const side = (points, a, b, x, y) =>
  (points[b * 2] - points[a * 2]) * (y - points[a * 2 + 1]) - (points[b * 2 + 1] - points[a * 2 + 1]) * (x - points[a * 2]);

// Whether (x, y) lies inside the circle through a, b and c (counter-clockwise).
function inCircle(points, a, b, c, x, y) {
  const ax = points[a * 2] - x,
    ay = points[a * 2 + 1] - y,
    bx = points[b * 2] - x,
    by = points[b * 2 + 1] - y,
    cx = points[c * 2] - x,
    cy = points[c * 2 + 1] - y,
    aa = ax * ax + ay * ay,
    bb = bx * bx + by * by,
    cc = cx * cx + cy * cy;
  return ax * (by * cc - bb * cy) - ay * (bx * cc - bb * cx) + aa * (bx * cy - by * cx) > 0;
}

/**
 * Triangulates points in the plane.
 * @param {ArrayLike<number>} given - The points, x then y. No two may be the same point.
 * @returns {Uint32Array} Three point numbers a triangle, counter-clockwise.
 */
function delaunay(given) {
  const count = given.length / 2,
    points = new Float64Array(given.length + 6);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = (points[i * 2] = given[i * 2]),
      y = (points[i * 2 + 1] = given[i * 2 + 1]);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  // one triangle round all the points, far enough off that its corners take none of the outline's edges
  const middleX = (minX + maxX) / 2,
    middleY = (minY + maxY) / 2,
    far = Math.max(maxX - minX, maxY - minY, 1e-9) * 1e4;
  points.set([middleX - far, middleY - far, middleX + far, middleY - far, middleX, middleY + far], count * 2);
  // triangles as three corners, and beside each edge (from corner k to corner k + 1) the triangle across it
  const corners = [count, count + 1, count + 2],
    across = [-1, -1, -1],
    dead = [0],
    spare = [];
  let last = 0;
  const locate = (x, y) => {
    let t = last;
    for (let steps = 0; ; steps++) {
      if (steps > corners.length) throw new Error('delaunay: the walk to a point did not end');
      let next = -1;
      for (let k = 0; k < 3; k++) {
        const e = (k + steps) % 3; // starting at a different edge each time, so that a walk cannot go round in a ring
        if (side(points, corners[t * 3 + e], corners[t * 3 + ((e + 1) % 3)], x, y) < 0) {
          next = across[t * 3 + e];
          break;
        }
      }
      if (next < 0) return t;
      t = next;
    }
  };
  const cavity = [],
    rim = [], // the cavity's outline: from, to, the triangle beyond
    taken = new Map();
  for (let point = 0; point < count; point++) {
    const x = points[point * 2],
      y = points[point * 2 + 1],
      start = locate(x, y);
    cavity.length = rim.length = 0;
    cavity.push(start);
    dead[start] = 1;
    for (let i = 0; i < cavity.length; i++) {
      const t = cavity[i];
      for (let k = 0; k < 3; k++) {
        const o = across[t * 3 + k];
        if (o >= 0 && dead[o]) continue;
        if (o >= 0 && inCircle(points, corners[o * 3], corners[o * 3 + 1], corners[o * 3 + 2], x, y)) {
          dead[o] = 1;
          cavity.push(o);
        } else rim.push(corners[t * 3 + k], corners[t * 3 + ((k + 1) % 3)], o);
      }
    }
    // an edge whose far triangle joined the cavity after it was passed is inside, not on the rim
    for (let i = rim.length - 3; i >= 0; i -= 3) if (rim[i + 2] >= 0 && dead[rim[i + 2]]) rim.splice(i, 3);
    spare.push(...cavity);
    taken.clear();
    for (let i = 0; i < rim.length; i += 3) {
      const [a, b, o] = [rim[i], rim[i + 1], rim[i + 2]];
      const t = spare.length ? spare.pop() : corners.length / 3;
      corners[t * 3] = a;
      corners[t * 3 + 1] = b;
      corners[t * 3 + 2] = point;
      across[t * 3] = o;
      across[t * 3 + 1] = across[t * 3 + 2] = -1;
      dead[t] = 0;
      if (o >= 0) for (let k = 0; k < 3; k++) if (corners[o * 3 + k] === b && corners[o * 3 + ((k + 1) % 3)] === a) across[o * 3 + k] = t;
      taken.set(a, t);
      last = t;
    }
    for (const t of taken.values()) {
      const next = taken.get(corners[t * 3 + 1]); // the new triangle that begins where this one ends
      across[t * 3 + 1] = next;
      across[next * 3 + 2] = t;
    }
  }
  const out = [];
  for (let t = 0; t < corners.length / 3; t++) {
    const [a, b, c] = [corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]];
    if (!dead[t] && a < count && b < count && c < count) out.push(a, b, c);
  }
  return Uint32Array.from(out);
}

export { delaunay };
