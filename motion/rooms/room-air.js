/**
 * The free air of a room, measured from what stands in it: a visitor who flies indoors passes over a table, under a lintel and
 * up into a dome, and is stopped by a wall, a lamp or a shelf, as each really stands. Nothing is set by hand for a room.
 *
 * ```js
 * const room = new THREE.Group();
 * room.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), material));
 * room.updateMatrixWorld(true);
 * const air = measureRoomAir(room, { cx: 0, cz: 0, bx: 3, bz: 3 });
 * const isTaken = air.filled(1, 0.3, 0); // at the table's side
 * ```
 *
 * @level place
 * @need a visitor who flies through a room without passing through its furniture
 * @module
 */

const CELL = 0.14, // metres of a cell: finer than any wall is thick
  MOST_CELLS = 24e6, // a great hall takes larger cells rather than more memory (3 MB of bits)
  TALLEST = 60, // metres over the lowest floor that are measured
  MARGIN = 1, // metres measured beyond where the visitor may go
  BODY = { half: 0.27, below: 0.4, above: 0.2 }; // metres about the eye of one who flies, drawn in as a swimmer is
const ADDITIVE = 2; // three's AdditiveBlending: flames and shafts of light have no body

const hasBody = object =>
  object.isMesh &&
  !object.isSkinnedMesh &&
  object.geometry?.attributes?.position?.count > 0 &&
  (Array.isArray(object.material) ? object.material[0] : object.material)?.blending !== ADDITIVE;

// Whether the page still holds an attribute's numbers: once uploaded they may be the card's alone.
const held = attribute => (attribute.data ?? attribute).array !== null;

function multiply(a, b, out) {
  for (let c = 0; c < 16; c += 4)
    for (let r = 0; r < 4; r++) out[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
  return out;
}

// Calls back with the corners of every triangle of the group, in the group's world, nine numbers in `t`.
function eachTriangle(group, t, call) {
  const world = new Float64Array(16),
    own = new Float64Array(16);
  group.updateWorldMatrix?.(true, true);
  group.traverse(object => {
    if (!hasBody(object)) return;
    const { position } = object.geometry.attributes,
      index = object.geometry.index;
    if (!held(position) || (index && !held(index))) return;
    const count = index ? index.count : position.count,
      copies = object.isInstancedMesh ? object.count : 1;
    for (let k = 0; k < copies; k++) {
      let matrix = object.matrixWorld.elements;
      if (object.isInstancedMesh) {
        for (let i = 0; i < 16; i++) own[i] = object.instanceMatrix.array[k * 16 + i];
        matrix = multiply(matrix, own, world);
      }
      for (let i = 0; i + 2 < count; i += 3) {
        for (let v = 0; v < 3; v++) {
          const n = index ? index.getX(i + v) : i + v,
            x = position.getX(n),
            y = position.getY(n),
            z = position.getZ(n);
          t[v * 3] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
          t[v * 3 + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
          t[v * 3 + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
        }
        call(t);
      }
    }
  });
}

/**
 * Measures a room while its geometry is still held by the page: what the card alone holds is not seen, so keep the answer for a
 * room that is made again of shared shapes.
 *
 * @param {object} group The room's Object3D.
 * @param {{ cx: number, cz: number, bx: number, bz: number }} space Where a visitor may go: the middle and the half extents.
 * @param {{ cell?: number, ground?: (x: number, z: number) => number }} [options] Metres of a cell, and the floor that is walked on:
 *   without it what is measured begins at the lowest thing that stands there.
 * @returns {{ cell: number, filled: (x: number, y: number, z: number) => boolean, pressed: (x: number, y: number, z: number) => number,
 *   fly: (from: {x: number, y: number, z: number}, to: {x: number, y: number, z: number}) => boolean }}
 *   - `filled`: whether something stands at a point. What lies beyond the measured room counts as filled.
 *   - `pressed`: how many cells of a flyer's body, with the eye at the point, are filled.
 *   - `fly(from, to)`: brings `to` back to where a flyer coming from `from` gets, sliding along what is in the way. True if stopped.
 */
export function measureRoomAir(group, { cx, cz, bx, bz }, { cell = CELL, ground } = {}) {
  const x0 = cx - bx - MARGIN,
    z0 = cz - bz - MARGIN,
    x1 = cx + bx + MARGIN,
    z1 = cz + bz + MARGIN,
    t = new Float64Array(9);
  let y0 = Infinity,
    top = -Infinity;
  const inside = () =>
    Math.max(t[0], t[3], t[6]) >= x0 &&
    Math.min(t[0], t[3], t[6]) <= x1 &&
    Math.max(t[2], t[5], t[8]) >= z0 &&
    Math.min(t[2], t[5], t[8]) <= z1;
  eachTriangle(group, t, () => {
    if (!inside()) return;
    y0 = Math.min(y0, t[1], t[4], t[7]);
    top = Math.max(top, t[1], t[4], t[7]);
  });
  if (!(top > y0)) return null;
  if (ground) {
    let floor = Infinity;
    for (let i = 0; i <= 32; i++)
      for (let k = 0; k <= 32; k++) {
        const y = ground(cx + bx * (i / 16 - 1), cz + bz * (k / 16 - 1));
        if (Number.isFinite(y)) floor = Math.min(floor, y);
      }
    if (floor < Infinity) y0 = Math.max(y0, floor - MARGIN);
  }
  const y1 = Math.min(top, y0 + TALLEST) + cell,
    size = Math.max(cell, Math.cbrt(((x1 - x0) * (z1 - z0) * (y1 - y0)) / MOST_CELLS)),
    nx = Math.ceil((x1 - x0) / size),
    ny = Math.ceil((y1 - y0) / size),
    nz = Math.ceil((z1 - z0) / size),
    bits = new Uint32Array(Math.ceil((nx * ny * nz) / 32)),
    step = size * 0.7;
  const fill = (x, y, z) => {
    const i = Math.floor((x - x0) / size),
      j = Math.floor((y - y0) / size),
      k = Math.floor((z - z0) / size);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return;
    const n = (k * nx + i) * ny + j;
    bits[n >>> 5] |= 1 << (n & 31);
  };
  eachTriangle(group, t, () => {
    if (!inside() || Math.min(t[1], t[4], t[7]) > y1) return;
    // from the corner between the two shorter sides, so that a long splinter takes few steps
    const ab = Math.hypot(t[3] - t[0], t[4] - t[1], t[5] - t[2]),
      bc = Math.hypot(t[6] - t[3], t[7] - t[4], t[8] - t[5]),
      ca = Math.hypot(t[0] - t[6], t[1] - t[7], t[2] - t[8]),
      long = Math.max(ab, bc, ca),
      cornerA = long === bc ? 0 : long === ca ? 3 : 6,
      cornerB = (cornerA + 3) % 9,
      cornerC = (cornerA + 6) % 9,
      across = Math.max(1, Math.ceil((cornerA === 0 ? ab : cornerA === 3 ? bc : ca) / step)),
      rows = Math.max(1, Math.ceil((cornerA === 0 ? ca : cornerA === 3 ? ab : bc) / step));
    for (let i = 0; i <= across; i++)
      for (let j = 0; j <= rows; j++) {
        const u = i / across,
          v = Math.min(j / rows, 1 - u);
        fill(
          t[cornerA] + (t[cornerB] - t[cornerA]) * u + (t[cornerC] - t[cornerA]) * v,
          t[cornerA + 1] + (t[cornerB + 1] - t[cornerA + 1]) * u + (t[cornerC + 1] - t[cornerA + 1]) * v,
          t[cornerA + 2] + (t[cornerB + 2] - t[cornerA + 2]) * u + (t[cornerC + 2] - t[cornerA + 2]) * v,
        );
        if (j / rows >= 1 - u) break;
      }
  });

  function filled(x, y, z) {
    const i = Math.floor((x - x0) / size),
      j = Math.floor((y - y0) / size),
      k = Math.floor((z - z0) / size);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return true;
    const n = (k * nx + i) * ny + j;
    return ((bits[n >>> 5] >>> (n & 31)) & 1) === 1;
  }
  const at = (v, from, n) => Math.max(0, Math.min(n - 1, Math.floor((v - from) / size)));
  function pressed(x, y, z) {
    if (filled(x, y, z)) return 1e6;
    const lastColumn = at(x + BODY.half, x0, nx),
      firstRow = at(y - BODY.below, y0, ny),
      lastRow = at(y + BODY.above, y0, ny),
      k1 = at(z + BODY.half, z0, nz);
    let count = 0;
    for (let k = at(z - BODY.half, z0, nz); k <= k1; k++)
      for (let i = at(x - BODY.half, x0, nx); i <= lastColumn; i++)
        for (let j = firstRow; j <= lastRow; j++) {
          const n = (k * nx + i) * ny + j;
          count += (bits[n >>> 5] >>> (n & 31)) & 1;
        }
    return count;
  }
  function fly(from, to) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), Math.abs(to.z - from.z)) / size)),
      dx = (to.x - from.x) / steps,
      dy = (to.y - from.y) / steps,
      dz = (to.z - from.z) / steps;
    let { x, y, z } = from,
      now = pressed(x, y, z),
      stopped = false;
    // One who took off close beside a thing is pressed by it already: they may go wherever it presses them no more.
    const goes = (nx, ny, nz) => {
      const then = pressed(nx, ny, nz);
      if (then > now) return false;
      now = then;
      x = nx;
      y = ny;
      z = nz;
      return true;
    };
    for (let i = 0; i < steps; i++) {
      if (goes(x + dx, y + dy, z + dz)) continue;
      stopped = true;
      if (dx) goes(x + dx, y, z);
      if (dz) goes(x, y, z + dz);
      if (dy) goes(x, y + dy, z);
    }
    to.x = x;
    to.y = y;
    to.z = z;
    return stopped;
  }
  return { cell: size, filled, pressed, fly };
}
