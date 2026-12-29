/**
 * A walkable height field over a triangle soup, for a solid the player can walk on and be stopped by, a moving one
 * included (query it in the solid's own frame). Faces are sorted into floors and cliffs by how steeply they stand, kept
 * packed ten numbers each, and listed by the cells of a square grid they cover, so a query reads only the faces near it.
 *
 * ```js
 * const deck = createTriangleHeightField();
 * deck.add([0, 2, 0, 0, 2, 10, 10, 2, 0, 10, 2, 0, 0, 2, 10, 10, 2, 10]); // the corners of its triangles
 * deck.seal();
 * const floor = deck.at(5, 5, 3); // what is under a foot three metres up
 * ```
 *
 * @level matter
 * @need to walk on a mesh as it is: a bridge, a ruin, a ship's deck
 * @module
 */

const FACE = 10; // a face's corner, its two edges from it, and 1/area seen from above for a floor (0 for a wall)

/**
 * Makes an empty height field to fill with triangles.
 * @param {object} [options]
 * @param {number} [options.cell=8] the grid's cell size, in the soup's units
 * @param {number} [options.firstFaces=4096] faces room is made for at first; the room doubles as it fills
 * @param {number} [options.floorSlope=0.17] a face is a floor where its upward share of the normal is over this
 * @param {number} [options.cliffSlope=0.62] and a cliff where it is under this (a face between the two is both)
 * @param {number} [options.reach=0.31] how far ahead of a step a cliff stops it
 * @param {number[]} [options.rays] the heights over the feet at which a step is tested against cliffs (knee and eye)
 * @returns {{
 *   add(positions: ArrayLike<number>, start?: number): void,
 *   seal(): void,
 *   at(x: number, z: number, limit: number): number,
 *   blocked(x: number, feet: number, z: number, toX: number, toZ: number): boolean,
 * }} `add` takes non-indexed triangle positions (nine numbers a face) from `start`; `seal` lets go of unused room once
 *   every face is in; `at` is the highest floor under (x, z) no higher than `limit`, or -Infinity; `blocked` says
 *   whether a step from (x, z) to (toX, toZ) with the feet at `feet` runs into a cliff facing it.
 */
export function createTriangleHeightField({
  cell = 8,
  firstFaces = 4096,
  floorSlope = 0.17,
  cliffSlope = 0.62,
  reach = 0.31,
  rays = [0.97, 0.97 + 0.68],
} = {}) {
  const cells = new Map(),
    cliffs = new Map(),
    key = (x, z) => x * 65536 + z;
  let faces = new Float32Array(firstFaces * FACE),
    count = 0;
  function store(map, k, face) {
    let bucket = map.get(k);
    if (!bucket) {
      bucket = [];
      map.set(k, bucket);
    }
    bucket.push(face);
  }
  function newFace(x, y, z, ux, uy, uz, vx, vy, vz, inv) {
    if ((count + 1) * FACE > faces.length) {
      const more = new Float32Array(faces.length * 2);
      more.set(faces);
      faces = more;
    }
    const offset = count * FACE;
    faces[offset] = x;
    faces[offset + 1] = y;
    faces[offset + 2] = z;
    faces[offset + 3] = ux;
    faces[offset + 4] = uy;
    faces[offset + 5] = uz;
    faces[offset + 6] = vx;
    faces[offset + 7] = vy;
    faces[offset + 8] = vz;
    faces[offset + 9] = inv;
    return count++;
  }
  return {
    add(corners, start = 0) {
      for (let i = start; i < corners.length; i += 9) {
        const x = corners[i],
          y = corners[i + 1],
          z = corners[i + 2];
        const ux = corners[i + 3] - x,
          uy = corners[i + 4] - y,
          uz = corners[i + 5] - z,
          vx = corners[i + 6] - x,
          vy = corners[i + 7] - y,
          vz = corners[i + 8] - z;
        const area = uz * vx - ux * vz;
        const normal = Math.hypot(uy * vz - uz * vy, area, ux * vy - uy * vx);
        if (normal < 1e-5) continue;
        const isFloor = area > normal * floorSlope,
          isCliff = area < normal * cliffSlope;
        if (!isFloor && !isCliff) continue;
        const face = newFace(x, y, z, ux, uy, uz, vx, vy, vz, isFloor ? 1 / area : 0);
        const bx = corners[i + 3],
          bz = corners[i + 5],
          cx = corners[i + 6],
          cz = corners[i + 8];
        const x0 = Math.floor(Math.min(x, bx, cx) / cell),
          x1 = Math.floor(Math.max(x, bx, cx) / cell);
        const z0 = Math.floor(Math.min(z, bz, cz) / cell),
          z1 = Math.floor(Math.max(z, bz, cz) / cell);
        for (let ix = x0; ix <= x1; ix++)
          for (let iz = z0; iz <= z1; iz++) {
            const k = key(ix, iz);
            if (isFloor) store(cells, k, face);
            if (isCliff) store(cliffs, k, face);
          }
      }
    },
    seal() {
      faces = faces.slice(0, count * FACE);
    },
    at(x, z, limit) {
      const list = cells.get(key(Math.floor(x / cell), Math.floor(z / cell)));
      let best = -Infinity;
      if (!list) return best;
      for (let i = 0; i < list.length; i++) {
        const offset = list[i] * FACE,
          dx = x - faces[offset],
          dz = z - faces[offset + 2],
          ux = faces[offset + 3],
          uz = faces[offset + 5],
          vx = faces[offset + 6],
          vz = faces[offset + 8],
          inv = faces[offset + 9];
        const u = (dz * vx - dx * vz) * inv,
          v = (uz * dx - ux * dz) * inv;
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const y = faces[offset + 1] + u * faces[offset + 4] + v * faces[offset + 7];
        if (y > best && y <= limit) best = y;
      }
      return best;
    },
    blocked(x, feet, z, toX, toZ) {
      const sx = toX - x,
        sz = toZ - z,
        length = Math.hypot(sx, sz);
      if (length < 1e-5) return false;
      const dx = sx * (1 + reach / length),
        dz = sz * (1 + reach / length);
      const x0 = Math.floor(Math.min(x, x + dx) / cell),
        x1 = Math.floor(Math.max(x, x + dx) / cell);
      const z0 = Math.floor(Math.min(z, z + dz) / cell),
        z1 = Math.floor(Math.max(z, z + dz) / cell);
      for (let ix = x0; ix <= x1; ix++)
        for (let iz = z0; iz <= z1; iz++) {
          const list = cliffs.get(key(ix, iz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const offset = list[i] * FACE,
              ax = faces[offset],
              ay = faces[offset + 1],
              az = faces[offset + 2],
              ux = faces[offset + 3],
              uy = faces[offset + 4],
              uz = faces[offset + 5],
              vx = faces[offset + 6],
              vy = faces[offset + 7],
              vz = faces[offset + 8];
            // level rays at each height, culling back faces so a walker touching a wall can still step away from it
            const hx = -dz * vy,
              hy = dz * vx - dx * vz,
              hz = dx * vy;
            const det = ux * hx + uy * hy + uz * hz;
            if (det <= 1e-6) continue;
            const px = x - ax,
              pz = z - az,
              qy = pz * ux - px * uz;
            for (let r = 0; r < rays.length; r++) {
              const py = feet + rays[r] - ay,
                u = (px * hx + py * hy + pz * hz) / det;
              if (u < 0 || u > 1) continue;
              const qx = py * uz - pz * uy,
                qz = px * uy - py * ux;
              const v = (dx * qx + dz * qz) / det;
              if (v < 0 || u + v > 1) continue;
              const t = (vx * qx + vy * qy + vz * qz) / det;
              if (t > 0 && t <= 1) return true;
            }
          }
        }
      return false;
    },
  };
}
