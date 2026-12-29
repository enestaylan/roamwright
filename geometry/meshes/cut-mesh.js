/**
 * Cuts a mesh's triangles across, slab by slab, for a thing that breaks: each piece keeps every number of its corners (colour, place in a
 * texture), and tells what box it fills and how wide the breaks at its two ends are. No Three.js.
 *
 * ```js
 * const position = { array: new THREE.CylinderGeometry(0.2, 0.2, 1).toNonIndexed().attributes.position.array, size: 3 };
 * const slabs = cutMesh({ position }, [[0, 1, 0, -0.1], [0, 1, 0, 0.2]]);
 * ```
 *
 * @level matter
 * @need a jar, a wall or a column to fall apart in slabs
 * @module
 */

/**
 * The part of a polygon on one side of a plane.
 * @param {number[][]} ring Its corners: x, y, z first, then whatever else each carries.
 * @param {number[]} plane A normal and the distance along it: n·p = d.
 * @param {number} side 1 keeps what lies beyond the plane, -1 what lies before it.
 * @returns {number[][]} The corners left, none when nothing is.
 */
function sideOf(ring, plane, side) {
  const out = [],
    over = p => side * (plane[0] * p[0] + plane[1] * p[1] + plane[2] * p[2] - plane[3]);
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[(i + 1) % ring.length],
      a = over(p),
      b = over(q);
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) {
      const u = a / (a - b);
      out.push(p.map((v, k) => v + (q[k] - v) * u));
    }
  }
  return out;
}

const growing = () => ({ low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] });
function growBy(box, numbers, from, many) {
  for (let i = 0; i < many; i++) {
    const v = numbers[from + i],
      k = i % 3;
    if (v < box.low[k]) box.low[k] = v;
    if (v > box.high[k]) box.high[k] = v;
  }
}

// A break's box, and how far it goes askew to it, along x + z and x - z.
const growingEnd = () => ({ ...growing(), askew: [Infinity, -Infinity, Infinity, -Infinity], square: 1 });
function growEnd(end, p) {
  growBy(end, p, 0, 3);
  const { askew, low, high } = end,
    along = p[0] + p[2],
    over = p[0] - p[2];
  askew[0] = Math.min(askew[0], along);
  askew[1] = Math.max(askew[1], along);
  askew[2] = Math.min(askew[2], over);
  askew[3] = Math.max(askew[3], over);
  end.square = (askew[1] - askew[0] + askew[3] - askew[2]) / Math.max(1e-6, 2 * (high[0] - low[0] + high[2] - low[2]));
}

/**
 * Cuts triangles into the slabs between planes that go up through them.
 * @param {Record<string, { array: ArrayLike<number>, size: number }>} corners What each corner carries, by name, three corners to a
 *   triangle: `position` among them, of size 3.
 * @param {number[][]} planes From the lowest up, each a normal that points up and the distance along it: [x, y, z, d].
 * @returns {Array<{ corners: Record<string, { array: Float32Array, size: number }>, low: number[], high: number[], ends: Array<?{ low: number[], high: number[], square: number }> }>}
 *   A piece to a slab, from the lowest up, those with nothing in them left out: its corners; the box it fills; and at its two ends the box
 *   round the break there, with how much of that box the break fills (`square`: 1 to its corners, 0.71 when it is round), null where it was
 *   not cut.
 */
export function cutMesh(corners, planes) {
  const names = ['position', ...Object.keys(corners).filter(name => name !== 'position')],
    sizes = names.map(name => corners[name].size),
    at = corners.position.array,
    count = at.length / 3,
    slabs = Array.from({ length: planes.length + 1 }, () => ({ whole: [], rows: [], box: growing(), ends: [null, null] })),
    corner = i => names.flatMap((name, n) => Array.from({ length: sizes[n] }, (_, k) => corners[name].array[i * sizes[n] + k]));
  for (let i = 0; i < count; i += 3) {
    const level = levelOf(at, i, planes);
    if (level === levelOf(at, i + 1, planes) && level === levelOf(at, i + 2, planes)) {
      slabs[level].whole.push(i); // most of them: nothing to cut
      growBy(slabs[level].box, at, 3 * i, 9);
    } else cutAcross([corner(i), corner(i + 1), corner(i + 2)], planes, slabs);
  }
  return slabs
    .filter(slab => slab.whole.length || slab.rows.length)
    .map(({ whole, rows, box, ends }) => {
      const cut = {};
      let from = 0;
      names.forEach((name, n) => {
        const size = sizes[n],
          source = corners[name].array,
          array = new Float32Array((3 * whole.length + rows.length) * size);
        let to = 0;
        for (const i of whole) for (let k = i * size; k < (i + 3) * size; k++) array[to++] = source[k];
        for (const row of rows) for (let k = 0; k < size; k++) array[to++] = row[from + k];
        cut[name] = { array, size };
        from += size;
      });
      return { corners: cut, low: box.low, high: box.high, ends };
    });
}

// In which slab a corner lies: how many of the planes it is above.
function levelOf(at, i, planes) {
  let level = 0;
  for (const [x, y, z, d] of planes) {
    if (x * at[3 * i] + y * at[3 * i + 1] + z * at[3 * i + 2] < d) break;
    level++;
  }
  return level;
}

// One triangle that a plane goes through, shared out among the slabs.
function cutAcross(triangle, planes, slabs) {
  let rest = triangle;
  for (let level = 0; level < slabs.length && rest.length > 2; level++) {
    const plane = planes[level],
      slab = slabs[level],
      here = plane ? sideOf(rest, plane, -1) : rest;
    rest = plane ? sideOf(rest, plane, 1) : [];
    for (const p of here) growBy(slab.box, p, 0, 3);
    for (let k = 1; k + 1 < here.length; k++) slab.rows.push(here[0], here[k], here[k + 1]);
    if (here.length < 3 || rest.length < 3) continue;
    for (const p of here)
      if (Math.abs(plane[0] * p[0] + plane[1] * p[1] + plane[2] * p[2] - plane[3]) < 1e-5) {
        growEnd((slab.ends[1] ??= growingEnd()), p);
        growEnd((slabs[level + 1].ends[0] ??= growingEnd()), p);
      }
  }
}
