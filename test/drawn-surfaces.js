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
  // three corners, `[x, y, z]` each, of one triangle after the other, twice its area and what it is of: a campus has millions of them
  let corners = new Float64Array(9 << 16),
    areas = new Float64Array(1 << 16),
    kinds = new Uint8Array(1 << 16),
    count = 0;
  const cells = new Map(),
    names = [],
    keyOf = (i, k) => i * 65536 + k,
    twice = (Type, from) => {
      const more = new Type(from.length * 2);
      more.set(from);
      return more;
    };
  function addTriangle(a, b, c, what) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-7) return; // (upright)
    if (count === areas.length)
      [corners, areas, kinds] = [twice(Float64Array, corners), twice(Float64Array, areas), twice(Uint8Array, kinds)];
    corners.set(a, count * 9);
    corners.set(b, count * 9 + 3);
    corners.set(c, count * 9 + 6);
    areas[count] = area;
    kinds[count] = names.includes(what) ? names.indexOf(what) : names.push(what) - 1;
    const low = axis => Math.floor(Math.min(a[axis], b[axis], c[axis]) / cell),
      high = axis => Math.floor(Math.max(a[axis], b[axis], c[axis]) / cell);
    for (let i = low(0); i <= high(0); i++)
      for (let k = low(2); k <= high(2); k++) {
        const key = keyOf(i, k);
        if (cells.has(key)) cells.get(key).push(count);
        else cells.set(key, [count]);
      }
    count++;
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
    for (const n of cells.get(keyOf(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = corners.subarray(n * 9, n * 9 + 9),
        u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / areas[n],
        v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / areas[n];
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) found.push({ y: ay + (by - ay) * u + (cy - ay) * v, what: names[kinds[n]] });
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
