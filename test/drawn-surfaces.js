/**
 * What is drawn over and under a place, found in the triangles themselves: for tests that ask whether something stands on what one sees.
 * @module
 */

/**
 * @param {number} [cell=1] Metres to a side of the squares the triangles are filed in.
 * @returns {{ add: (faces: import('../geometry/builder/city-surface.js').CityFaces, what: string, place?: (at: number[]) => number[]) => void, addGeometry: (geometry: import('three').BufferGeometry, what: string, place?: (at: number[]) => number[]) => void,
 *   at: (x: number, z: number) => { y: number, what: string }[], off: (x: number, z: number, y: number) => number }} `place` lays a point `[x, y, z]` in the world; `at` gives all that is drawn there, the highest first; `off` how
 *   far the drawn thing next to a height is from it, metres, + with it below: a hand's breadth round the place is looked at, for the seams between two faces.
 */
export function drawnSurfaces(cell = 1) {
  // A campus has millions of triangles. Keep each once in blocks of doubles and file just its number in every square it touches.
  const block = 8192,
    stride = 10, // first corner, the two edges from it, signed area
    triangles = [],
    names = [],
    cells = new Map(),
    keyOf = (i, k) => i * 65536 + k;
  function addTriangle(a, b, c, what) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-7) return; // (upright)
    const number = names.length,
      start = (number % block) * stride,
      data = (triangles[Math.floor(number / block)] ??= new Float64Array(block * stride));
    names.push(what);
    for (let axis = 0; axis < 3; axis++) {
      data[start + axis] = a[axis];
      data[start + 3 + axis] = b[axis] - a[axis];
      data[start + 6 + axis] = c[axis] - a[axis];
    }
    data[start + 9] = area;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / cell),
      x1 = Math.floor(Math.max(a[0], b[0], c[0]) / cell),
      z0 = Math.floor(Math.min(a[2], b[2], c[2]) / cell),
      z1 = Math.floor(Math.max(a[2], b[2], c[2]) / cell);
    for (let i = x0; i <= x1; i++)
      for (let k = z0; k <= z1; k++) {
        const key = keyOf(i, k),
          here = cells.get(key);
        if (here) here.push(number);
        else cells.set(key, [number]);
      }
  }
  const asIs = at => at;
  function add({ position, faces }, what, place = asIs) {
    for (let f = 0; f < faces; f++) {
      const [a, b, c, d] = [0, 1, 2, 3].map(i => place([...position.slice(f * 12 + i * 3, f * 12 + i * 3 + 3)]));
      addTriangle(a, b, c, what);
      addTriangle(c, b, d, what);
    }
  }
  function addGeometry({ attributes, index }, what, place = asIs) {
    const { array, count } = attributes.position,
      corner = n => {
        const i = (index ? index.array[n] : n) * 3;
        return place([array[i], array[i + 1], array[i + 2]]);
      };
    for (let n = 0; n < (index?.count ?? count); n += 3) addTriangle(corner(n), corner(n + 1), corner(n + 2), what);
  }
  function at(x, z) {
    const found = [];
    for (const number of cells.get(keyOf(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
      const data = triangles[Math.floor(number / block)],
        start = (number % block) * stride,
        dx = x - data[start],
        dz = z - data[start + 2],
        area = data[start + 9],
        u = (dx * data[start + 8] - dz * data[start + 6]) / area,
        v = (data[start + 3] * dz - data[start + 5] * dx) / area;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6)
        found.push({ y: data[start + 1] + data[start + 4] * u + data[start + 7] * v, what: names[number] });
    }
    return found.sort((one, other) => other.y - one.y);
  }
  function off(x, z, y) {
    let best = Infinity;
    for (const [dx, dz] of [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]]) // prettier-ignore
      for (const surface of at(x + dx, z + dz)) if (Math.abs(y - surface.y) < Math.abs(best)) best = y - surface.y;
    return best;
  }
  return { add, addGeometry, at, off };
}
