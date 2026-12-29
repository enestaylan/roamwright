/**
 * Buildings as they are drawn, for whoever flies among them: the faces of their own meshes, kept in squares of the ground, and how
 * far a point is from the nearest. What is drawn stops a flier and nothing else does, so a door, an arch, a lane and a gate are
 * open and a wall or a roof is not, without a number set by hand. For rock, whose broken face is best met at a distance, a baked
 * field is the lighter way (`motion/solids/solid-field.js`). Pure arithmetic, worker-safe.
 *
 * ```js
 * const { attributes, index } = new THREE.BoxGeometry(10, 10, 10),
 *   shell = createSolidShell(bakeSolidShell({ meshes: [{ position: attributes.position.array, index: index.array }] }));
 * ```
 *
 * @level part
 * @need buildings that stop a flier exactly where they are drawn, their doors and arches open
 * @module
 */

const SQUARE = 4, // metres of a square unless told otherwise: about a wall's height
  SMALL = 0.5, // metres: a face smaller than this each way (a stud, a hinge, a moulding) stops nobody
  FINEST = 0.01, // metres of the steps corners are kept in, over a shell of up to 650 m; a larger one takes longer steps
  STEPS = 32767, // of them each way from the middle
  REACH = 6, // metres beyond which a face is only said to be far
  ENOUGH_SIDES = 2; // of the four level ways out: the others may go through a door, or on into the wing of a house beside it

// The least squared distance from a point to the triangle whose corners stand in `corners` from `at` (Ericson, Real-Time Collision
// Detection, 2005, 5.1.5), all of them seen from that point.
function squaredDistance(corners, at, x, y, z) {
  const ax = corners[at] - x,
    ay = corners[at + 1] - y,
    az = corners[at + 2] - z,
    ux = corners[at + 3] - x - ax,
    uy = corners[at + 4] - y - ay,
    uz = corners[at + 5] - z - az,
    vx = corners[at + 6] - x - ax,
    vy = corners[at + 7] - y - ay,
    vz = corners[at + 8] - z - az,
    lengthU = ux * ux + uy * uy + uz * uz,
    overlap = ux * vx + uy * vy + uz * vz,
    lengthV = vx * vx + vy * vy + vz * vz,
    pointU = -(ux * ax + uy * ay + uz * az),
    pointV = -(vx * ax + vy * ay + vz * az);
  let alongU,
    alongV,
    share = lengthU * lengthV - overlap * overlap;
  if (share > 1e-9) {
    alongU = (pointU * lengthV - pointV * overlap) / share;
    alongV = (pointV * lengthU - pointU * overlap) / share;
  } else alongU = alongV = -1;
  if (alongU < 0 || alongV < 0 || alongU + alongV > 1) {
    // beyond an edge: the nearest point of the three edges
    const onU = lengthU > 0 ? Math.min(1, Math.max(0, pointU / lengthU)) : 0,
      onV = lengthV > 0 ? Math.min(1, Math.max(0, pointV / lengthV)) : 0,
      wx = vx - ux,
      wy = vy - uy,
      wz = vz - uz;
    share = wx * wx + wy * wy + wz * wz;
    const onW = share > 0 ? Math.min(1, Math.max(0, -((ax + ux) * wx + (ay + uy) * wy + (az + uz) * wz) / share)) : 0;
    return Math.min(
      (ax + ux * onU) ** 2 + (ay + uy * onU) ** 2 + (az + uz * onU) ** 2,
      (ax + vx * onV) ** 2 + (ay + vy * onV) ** 2 + (az + vz * onV) ** 2,
      (ax + ux + wx * onW) ** 2 + (ay + uy + wy * onW) ** 2 + (az + uz + wz * onW) ** 2,
    );
  }
  return (ax + ux * alongU + vx * alongV) ** 2 + (ay + uy * alongU + vy * alongV) ** 2 + (az + uz * alongU + vz * alongV) ** 2;
}

// Whether a triangle, seen from above, comes into the square whose middle is (x, z): no edge of it has the square on its outer side.
function comesInto(corners, at, x, z, half) {
  const area =
      (corners[at + 3] - corners[at]) * (corners[at + 8] - corners[at + 2]) -
      (corners[at + 5] - corners[at + 2]) * (corners[at + 6] - corners[at]),
    turn = area < 0 ? -1 : 1;
  for (let edge = 0; edge < 9; edge += 3) {
    const from = at + edge,
      to = at + ((edge + 3) % 9),
      ex = corners[to] - corners[from],
      ez = corners[to + 2] - corners[from + 2],
      side = turn * (ex * (z - corners[from + 2]) - ez * (x - corners[from]));
    if (side < -half * (Math.abs(ex) + Math.abs(ez)) - 1e-6) return false;
  }
  return true;
}

/**
 * Sorts the faces of meshes into squares of the ground, as plain data a worker can hand over: `createSolidShell` reads it.
 *
 * @param {object} options
 * @param {{ position: ArrayLike<number>, index?: ArrayLike<number> }[]} options.meshes - The meshes of what stands there, in one
 *   frame: corners, three numbers each, metres, wound anticlockwise from outside; without an index every three are a face.
 * @param {number} [options.square=4] - Metres of a square's side.
 * @param {number} [options.small=0.5] - Faces whose every side is shorter than this many metres are left out.
 * @returns {{ x: number, y: number, z: number, step: number, x0: number, z0: number, nx: number, nz: number, square: number,
 *   corners: Int16Array, starts: Uint32Array, faces: Uint32Array, lows: Float32Array, tops: Float32Array } | null}
 *   The middle and the step corners are told in; the squares, their first corner, how many each way, the faces in each (`starts` into
 *   `faces`) and the heights those lie between. Null where no face is large enough.
 */
export function bakeSolidShell({ meshes, square = SQUARE, small = SMALL }) {
  if (!(square > 0)) throw new RangeError('A solid shell needs squares over 0 m');
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity],
    least = small * small;
  let count = 0;
  // calls back with where the corners of each face that counts begin
  function eachFace(call) {
    for (const { position, index } of meshes) {
      const corners = index ? index.length : position.length / 3;
      for (let first = 0; first + 2 < corners; first += 3) {
        const a = 3 * (index ? index[first] : first),
          b = 3 * (index ? index[first + 1] : first + 1),
          c = 3 * (index ? index[first + 2] : first + 2),
          longest = Math.max(squaredSide(position, a, b), squaredSide(position, b, c), squaredSide(position, c, a));
        if (longest >= least) call(position, a, b, c);
      }
    }
  }
  eachFace((position, ...triple) => {
    count++;
    for (const corner of triple)
      for (let axis = 0; axis < 3; axis++) {
        const value = position[corner + axis];
        if (value < low[axis]) low[axis] = value;
        if (value > high[axis]) high[axis] = value;
      }
  });
  if (!count) return null;
  const middle = low.map((value, axis) => (value + high[axis]) / 2),
    step = Math.max(FINEST, ...low.map((value, axis) => (high[axis] - value) / 2 / (STEPS - 1))),
    corners = new Int16Array(count * 9);
  let filled = 0;
  eachFace((position, ...triple) => {
    for (const corner of triple)
      for (let axis = 0; axis < 3; axis++) corners[filled++] = Math.round((position[corner + axis] - middle[axis]) / step);
  });
  const x0 = low[0] - step,
    z0 = low[2] - step,
    nx = Math.floor((high[0] + step - x0) / square) + 1,
    nz = Math.floor((high[2] + step - z0) / square) + 1,
    starts = new Uint32Array(nx * nz + 1),
    lows = new Float32Array(nx * nz).fill(Infinity),
    tops = new Float32Array(nx * nz).fill(-Infinity),
    // the squares' middles and half their side in steps, as the corners are
    half = square / 2 / step,
    toSteps = (value, axis) => (value - middle[axis]) / step;
  function eachSquare(face, call) {
    const at = face * 9,
      [fromX, toX] = spanOf(corners, at, middle[0] - x0, step, square),
      [fromZ, toZ] = spanOf(corners, at + 2, middle[2] - z0, step, square);
    for (let kz = fromZ; kz <= Math.min(toZ, nz - 1); kz++)
      for (let kx = fromX; kx <= Math.min(toX, nx - 1); kx++) {
        const oneSquare = fromX === toX && fromZ === toZ;
        if (oneSquare || comesInto(corners, at, toSteps(x0 + (kx + 0.5) * square, 0), toSteps(z0 + (kz + 0.5) * square, 2), half + 1))
          call(kz * nx + kx, at);
      }
  }
  for (let face = 0; face < count; face++)
    eachSquare(face, (cell, at) => {
      starts[cell + 1]++;
      const one = corners[at + 1],
        two = corners[at + 4],
        three = corners[at + 7];
      lows[cell] = Math.min(lows[cell], middle[1] + Math.min(one, two, three) * step);
      tops[cell] = Math.max(tops[cell], middle[1] + Math.max(one, two, three) * step);
    });
  for (let cell = 0; cell < nx * nz; cell++) starts[cell + 1] += starts[cell];
  const faces = new Uint32Array(starts[nx * nz]),
    next = starts.slice(0, nx * nz);
  for (let face = 0; face < count; face++) eachSquare(face, cell => (faces[next[cell]++] = face));
  return { x: middle[0], y: middle[1], z: middle[2], step, x0, z0, nx, nz, square, corners, starts, faces, lows, tops };
}

const squaredSide = (position, a, b) =>
  (position[a] - position[b]) ** 2 + (position[a + 1] - position[b + 1]) ** 2 + (position[a + 2] - position[b + 2]) ** 2;

// The first and last square a face comes into along one axis, whose numbers stand in `corners` from `at`.
function spanOf(corners, at, offset, step, square) {
  const least = Math.min(corners[at], corners[at + 3], corners[at + 6]) * step + offset,
    most = Math.max(corners[at], corners[at + 3], corners[at + 6]) * step + offset;
  return [Math.max(0, Math.floor(least / square)), Math.floor(most / square)];
}

/**
 * Reads a baked shell, as a solid for `createKeepOut`.
 *
 * @param {NonNullable<ReturnType<typeof bakeSolidShell>>} shell - What `bakeSolidShell` made.
 * @param {number} [reach=6] - Metres within which the distance is told; farther from every face it is this number.
 * @returns {{ distance: (x: number, y: number, z: number) => number, shutIn: (x: number, y: number, z: number) => number,
 *   topAt: (x: number, z: number, limit?: number) => number, bounds: { x: number, y: number, z: number, r: number }, grain: number, exact: boolean }}
 *   Metres to the nearest face, from either side of it; `shutIn`, the height of the highest face over or under a point that is
 *   walled and roofed in all round, and -Infinity for one in the open or under an arch; `topAt`, that of the highest face over a place that is not over a limit; the ball the shell lies in; the length
 *   over which the distance has a slope; and that its faces are known exactly, so that a slow flier may come close to them.
 */
export function createSolidShell(shell, reach = REACH) {
  const { x: midX, y: midY, z: midZ, step, x0, z0, nx, nz, square, corners, starts, faces, lows, tops } = shell;

  function distance(x, y, z) {
    const px = (x - midX) / step,
      py = (y - midY) / step,
      pz = (z - midZ) / step;
    let best = (reach / step) ** 2,
      near = reach;
    const kx = Math.floor((x - x0) / square),
      kz = Math.floor((z - z0) / square),
      rings = Math.ceil(reach / square);
    // from the point's own square outward, until a ring lies beyond what was found
    for (let ring = 0; ring <= rings && (ring - 1) * square < near; ring++)
      for (let iz = Math.max(0, kz - ring); iz <= Math.min(nz - 1, kz + ring); iz++) {
        const edge = iz === kz - ring || iz === kz + ring;
        for (let ix = kx - ring; ix <= kx + ring; ix += edge || ring === 0 ? 1 : 2 * ring) {
          if (ix < 0 || ix >= nx) continue;
          const cell = iz * nx + ix;
          if (y - tops[cell] >= near || lows[cell] - y >= near) continue;
          for (let i = starts[cell]; i < starts[cell + 1]; i++) {
            const squared = squaredDistance(corners, faces[i] * 9, px, py, pz);
            if (squared < best) {
              best = squared;
              near = Math.sqrt(best) * step;
            }
          }
        }
      }
    return near;
  }

  // Runs a line from a point along an axis (0 x, 1 y, 2 z), one way or the other, through one square: for each face it goes through
  // `crossed.balance` rises by one where it goes out of a body and falls by one where it goes into one.
  const crossed = { balance: 0, highest: -Infinity };
  function crossSquare(cell, axis, way, point) {
    const across = (axis + 1) % 3,
      over = (axis + 2) % 3;
    for (let i = starts[cell]; i < starts[cell + 1]; i++) {
      const at = faces[i] * 9,
        ax = corners[at + across],
        ay = corners[at + over],
        ux = corners[at + 3 + across] - ax,
        uy = corners[at + 3 + over] - ay,
        vx = corners[at + 6 + across] - ax,
        vy = corners[at + 6 + over] - ay,
        area = ux * vy - uy * vx; // over 0: the face looks up the axis
      if (area === 0) continue;
      const alongU = ((point[across] - ax) * vy - (point[over] - ay) * vx) / area,
        alongV = (ux * (point[over] - ay) - uy * (point[across] - ax)) / area;
      if (alongU < 0 || alongV < 0 || alongU + alongV >= 1) continue;
      const from = corners[at + axis],
        met = from + alongU * (corners[at + 3 + axis] - from) + alongV * (corners[at + 6 + axis] - from);
      if (axis === 1) crossed.highest = Math.max(crossed.highest, midY + met * step);
      else {
        // a face that lies in several squares counts in the one it is met in
        const [origin, middle] = axis === 0 ? [x0, midX] : [z0, midZ],
          line = Math.floor((middle + met * step - origin) / square);
        if (line !== (axis === 0 ? cell % nx : Math.floor(cell / nx))) continue;
      }
      if ((met - point[axis]) * way > 0) crossed.balance += area > 0 === way > 0 ? 1 : -1;
    }
  }

  function shutIn(x, y, z) {
    const kx = Math.floor((x - x0) / square),
      kz = Math.floor((z - z0) / square);
    if (kx < 0 || kz < 0 || kx >= nx || kz >= nz) return -Infinity;
    // a little off the point, so that no line runs along an edge laid on round numbers
    const point = [(x - midX) / step + 0.137, (y - midY) / step + 0.271, (z - midZ) / step + 0.391];
    crossed.balance = 0;
    crossed.highest = -Infinity;
    crossSquare(kz * nx + kx, 1, 1, point);
    if (crossed.balance <= 0) return -Infinity;
    let sides = 0;
    for (const way of [-1, 1]) {
      crossed.balance = 0;
      for (let ix = kx; ix >= 0 && ix < nx; ix += way) crossSquare(kz * nx + ix, 0, way, point);
      if (crossed.balance > 0) sides++;
      crossed.balance = 0;
      for (let iz = kz; iz >= 0 && iz < nz; iz += way) crossSquare(iz * nx + kx, 2, way, point);
      if (crossed.balance > 0) sides++;
    }
    return sides >= ENOUGH_SIDES ? crossed.highest : -Infinity;
  }

  // the height of the highest face over a place that is not over `limit`
  function topAt(x, z, limit = Infinity) {
    const kx = Math.floor((x - x0) / square),
      kz = Math.floor((z - z0) / square);
    if (kx < 0 || kz < 0 || kx >= nx || kz >= nz) return -Infinity;
    const cell = kz * nx + kx,
      [px, pz] = [(x - midX) / step, (z - midZ) / step];
    let top = -Infinity;
    if (lows[cell] > limit) return top;
    for (let i = starts[cell]; i < starts[cell + 1]; i++) {
      const at = faces[i] * 9,
        [ax, ay, az] = [corners[at], corners[at + 1], corners[at + 2]],
        [ux, uz] = [corners[at + 3] - ax, corners[at + 5] - az],
        [vx, vz] = [corners[at + 6] - ax, corners[at + 8] - az],
        area = ux * vz - uz * vx;
      if (area === 0) continue;
      const alongU = ((px - ax) * vz - (pz - az) * vx) / area,
        alongV = (ux * (pz - az) - uz * (px - ax)) / area;
      if (alongU < 0 || alongV < 0 || alongU + alongV > 1) continue;
      const height = midY + (ay + alongU * (corners[at + 4] - ay) + alongV * (corners[at + 7] - ay)) * step;
      if (height > top && height <= limit) top = height;
    }
    return top;
  }

  let highest = -Infinity,
    lowest = Infinity;
  for (let cell = 0; cell < tops.length; cell++) {
    if (tops[cell] > highest) highest = tops[cell];
    if (lows[cell] < lowest) lowest = lows[cell];
  }
  const bounds = {
    x: x0 + (nx * square) / 2,
    y: (highest + lowest) / 2,
    z: z0 + (nz * square) / 2,
    r: Math.hypot((nx * square) / 2, (highest - lowest) / 2, (nz * square) / 2),
  };
  return { distance, shutIn, topAt, bounds, grain: 0.05, exact: true };
}
