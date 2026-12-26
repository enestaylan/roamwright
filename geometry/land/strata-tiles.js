/**
 * Cuts cliffs of layered rock into square tiles at three levels of detail that pass into each other.
 *
 * ```js
 * const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // its cliffs are planned from the land's heights
 *   tiles = createStrataTiles({ size: 32, ...field });
 * tiles.planRegion(); // on a worker, whose `regionPlan()` a page takes
 * tiles.tilesIn(0, 0); // those of a box, for `createStrataCliffs`
 * ```
 *
 * @level place
 * @need cliffs of layered rock cut into tiles, near and far
 * @module
 */

/**
 * Geomorphable square tiles, using the same active cells at all three levels. Boxes carry raw attributes for a renderer and can be
 * built on another thread or yielded between tiles.
 *
 * @param {object} o
 * @param {number} o.size The land's side, metres.
 * @param {Function} o.cliffMask Which cells hold rock (`createStrataField`).
 * @param {Function} o.cliffPoint A point of the rock.
 * @param {Function} o.groundColor The ground's colour beside it.
 * @param {number} [o.tileSize=32] A tile's side, metres.
 * @param {number[]} [o.boxSizes] The sides of the boxes tiles are drawn in, from near to far, metres.
 * @returns {object} `boxNow` and `boxArrays` build a box; `planRegion` and `takeRegion` a whole region on a worker; `tilesIn` lists
 *   what is there.
 */
export function createStrataTiles({ size, levels, cliffMask, cliffPoint, groundColor, tileSize = 32, boxSizes = [32, 128, 512] }) {
  const half = size / 2,
    tilesSide = Math.ceil(size / tileSize);
  const tiles = []; // the tiles with rock in them

  // The coarse grid of the cliff mask, 2 m: a 2 m cell is rock if the mask is above zero at any corner. Every level meshes exactly these cells.
  const MASK_SIDE = size / levels[2] + 1;
  let region = null;
  function planRegion() {
    if (region) return; // planned already
    const mn = new Float32Array(MASK_SIDE * MASK_SIDE);
    region = new Uint8Array(MASK_SIDE * MASK_SIDE);
    for (let row = 0; row < MASK_SIDE; row++)
      for (let column = 0; column < MASK_SIDE; column++)
        mn[row * MASK_SIDE + column] = cliffMask(column * levels[2] - half, row * levels[2] - half);
    for (let row = 0; row < MASK_SIDE - 1; row++)
      for (let column = 0; column < MASK_SIDE - 1; column++) {
        const k = row * MASK_SIDE + column;
        if (Math.max(mn[k], mn[k + 1], mn[k + MASK_SIDE], mn[k + MASK_SIDE + 1]) > 0.004) region[k] = 1;
      }
    for (let tileRow = 0; tileRow < tilesSide; tileRow++)
      for (let tileColumn = 0; tileColumn < tilesSide; tileColumn++) {
        const n = tileSize / levels[2];
        let any = false;
        for (let row = tileRow * n; row < (tileRow + 1) * n && row < MASK_SIDE - 1 && !any; row++)
          for (let column = tileColumn * n; column < (tileColumn + 1) * n && column < MASK_SIDE - 1; column++)
            if (region[row * MASK_SIDE + column]) {
              any = true;
              break;
            }
        if (any)
          tiles.push({
            id: tileRow * tilesSide + tileColumn,
            ti: tileColumn,
            tj: tileRow,
            x0: tileColumn * tileSize - half,
            z0: tileRow * tileSize - half,
            y0: 1e9,
            y1: -1e9,
            want: 2,
          });
      }
  }
  const inRegion = (x, z) => {
    const column = Math.floor((x + half) / levels[2]),
      row = Math.floor((z + half) / levels[2]);
    return column >= 0 && row >= 0 && column < MASK_SIDE - 1 && row < MASK_SIDE - 1 && region[row * MASK_SIDE + column] === 1;
  };

  // One level's node grid over a tile, with a ring of one node round it for the normals: positions for every node that a rock cell touches
  // (and their ring), normals for the cell corners.
  const point = { p: [0, 0, 0] };
  function tileGrid(t, levelIndex, keepAttrs) {
    const spacing = levels[levelIndex],
      n = tileSize / spacing,
      nodesSide = n + 3,
      used = new Uint8Array(nodesSide * nodesSide),
      corner = new Uint8Array(nodesSide * nodesSide);
    for (let row = 0; row < n; row++)
      for (let column = 0; column < n; column++) {
        if (!inRegion(t.x0 + (column + 0.5) * spacing, t.z0 + (row + 0.5) * spacing)) continue;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) used[(row + j) * nodesSide + column + i] = 1;
        for (let j = 1; j < 3; j++) for (let i = 1; i < 3; i++) corner[(row + j) * nodesSide + column + i] = 1;
      }
    const positions = new Float32Array(nodesSide * nodesSide * 3),
      normals = new Float32Array(nodesSide * nodesSide * 3),
      attributes = keepAttrs ? new Float32Array(nodesSide * nodesSide * 6) : null;
    for (let row = 0; row < nodesSide; row++)
      for (let column = 0; column < nodesSide; column++) {
        const k = row * nodesSide + column;
        if (!used[k]) continue;
        cliffPoint(t.x0 + (column - 1) * spacing, t.z0 + (row - 1) * spacing, levelIndex, point);
        positions[k * 3] = point.p[0];
        positions[k * 3 + 1] = point.p[1];
        positions[k * 3 + 2] = point.p[2];
        if (attributes) {
          attributes[k * 6] = point.bed;
          attributes[k * 6 + 1] = point.hard;
          attributes[k * 6 + 2] = point.cav;
          attributes[k * 6 + 3] = point.m;
          attributes[k * 6 + 4] = point.yy;
        }
      }
    for (let row = 1; row < nodesSide - 1; row++)
      for (let column = 1; column < nodesSide - 1; column++) {
        const k = row * nodesSide + column;
        if (!corner[k]) continue;
        const ax = positions[(k + 1) * 3] - positions[(k - 1) * 3],
          ay = positions[(k + 1) * 3 + 1] - positions[(k - 1) * 3 + 1],
          az = positions[(k + 1) * 3 + 2] - positions[(k - 1) * 3 + 2];
        const bx = positions[(k + nodesSide) * 3] - positions[(k - nodesSide) * 3],
          by = positions[(k + nodesSide) * 3 + 1] - positions[(k - nodesSide) * 3 + 1],
          bz = positions[(k + nodesSide) * 3 + 2] - positions[(k - nodesSide) * 3 + 2];
        let nx = by * az - bz * ay,
          ny = bz * ax - bx * az,
          nz = bx * ay - by * ax;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        normals[k * 3] = nx;
        normals[k * 3 + 1] = ny;
        normals[k * 3 + 2] = nz;
      }
    return { g: spacing, n, w: nodesSide, P: positions, N: normals, A: attributes, corner };
  }
  // A coarser grid's surface at a point of the tile, interpolated over its triangles as that level's mesh draws them.
  function sample(tile, lx, lz, arr, out) {
    const fx = Math.min(lx / tile.g, tile.n - 1e-6),
      fz = Math.min(lz / tile.g, tile.n - 1e-6),
      i = Math.floor(fx),
      j = Math.floor(fz),
      tx = fx - i,
      tz = fz - j;
    const k = (j + 1) * tile.w + i + 1,
      nearLeft = k * 3,
      nearRight = (k + 1) * 3,
      farLeft = (k + tile.w) * 3,
      e = (k + tile.w + 1) * 3;
    for (let q = 0; q < 3; q++)
      out[q] =
        tx + tz <= 1
          ? arr[nearLeft + q] + (arr[nearRight + q] - arr[nearLeft + q]) * tx + (arr[farLeft + q] - arr[nearLeft + q]) * tz
          : arr[e + q] + (arr[farLeft + q] - arr[e + q]) * (1 - tx) + (arr[nearRight + q] - arr[e + q]) * (1 - tz);
    return out;
  }

  // The arrays of one level of a box of tiles, as a generator that yields now and then so the work can be spread over frames; it returns
  // { attributes: { name: [array, itemSize] }, index, bounds: [tile id, lowest y, highest y, ...] }.
  function* boxArrays(levelIndex, list) {
    const positions = [],
      normals = [],
      coarserPlaces = [],
      coarserNormals = [],
      coarsestPlaces = [],
      coarsestNormals = [],
      col = [],
      rock = [],
      yy = [],
      par = [],
      indices = [],
      sampled = [0, 0, 0],
      groundTone = [0, 0, 0],
      bounds = [];
    for (const t of list) {
      const grid = tileGrid(t, levelIndex, true);
      yield;
      const coarser = levelIndex < 2 ? tileGrid(t, levelIndex + 1, false) : null,
        coarsest = levelIndex < 1 ? tileGrid(t, 2, false) : null;
      if (coarser) yield;
      const map = new Int32Array(grid.w * grid.w).fill(-1),
        base = positions.length / 3;
      let vi = base,
        y0 = 1e9,
        y1 = -1e9;
      for (let row = 1; row < grid.w - 1; row++)
        for (let column = 1; column < grid.w - 1; column++) {
          const k = row * grid.w + column;
          if (!grid.corner[k]) continue;
          map[k] = vi++;
          positions.push(grid.P[k * 3], grid.P[k * 3 + 1], grid.P[k * 3 + 2]);
          normals.push(grid.N[k * 3], grid.N[k * 3 + 1], grid.N[k * 3 + 2]);
          const lx = (column - 1) * grid.g,
            lz = (row - 1) * grid.g,
            x = t.x0 + lx,
            z = t.z0 + lz;
          if (coarser) {
            coarserPlaces.push(...sample(coarser, lx, lz, coarser.P, sampled));
            const nn = sample(coarser, lx, lz, coarser.N, sampled),
              l = Math.hypot(...nn) || 1;
            coarserNormals.push(nn[0] / l, nn[1] / l, nn[2] / l);
          }
          if (coarsest) {
            coarsestPlaces.push(...sample(coarsest, lx, lz, coarsest.P, sampled));
            const nn = sample(coarsest, lx, lz, coarsest.N, sampled),
              l = Math.hypot(...nn) || 1;
            coarsestNormals.push(nn[0] / l, nn[1] / l, nn[2] / l);
          }
          col.push(...groundColor(x, z, groundTone));
          rock.push(grid.A[k * 6], grid.A[k * 6 + 1], grid.A[k * 6 + 2], grid.A[k * 6 + 3]);
          yy.push(grid.A[k * 6 + 4]);
          par.push(x, z, t.id);
          y0 = Math.min(y0, grid.P[k * 3 + 1]);
          y1 = Math.max(y1, grid.P[k * 3 + 1]);
        }
      bounds.push(t.id, y0, y1);
      for (let row = 1; row < grid.w - 2; row++)
        for (let column = 1; column < grid.w - 2; column++) {
          if (!inRegion(t.x0 + (column - 0.5) * grid.g, t.z0 + (row - 0.5) * grid.g)) continue;
          const i00 = map[row * grid.w + column],
            i10 = map[row * grid.w + column + 1],
            i01 = map[(row + 1) * grid.w + column],
            i11 = map[(row + 1) * grid.w + column + 1];
          indices.push(i00, i01, i10, i10, i01, i11);
        }
      yield;
    }
    const packAttribute = (values, n) => [new Float32Array(values), n],
      attributes = {
        position: packAttribute(positions, 3),
        normal: packAttribute(normals, 3),
        color: packAttribute(col, 3),
        aRock: packAttribute(rock, 4),
        aYY: packAttribute(yy, 1),
        aParam: packAttribute(par, 3),
      };
    if (levelIndex < 2) Object.assign(attributes, { aM1: packAttribute(coarserPlaces, 3), aN1: packAttribute(coarserNormals, 3) });
    if (levelIndex < 1) Object.assign(attributes, { aM2: packAttribute(coarsestPlaces, 3), aN2: packAttribute(coarsestNormals, 3) });
    return { attributes, index: positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), bounds };
  }
  const boxKey = (t, levelIndex) =>
    Math.floor((t.x0 + half) / boxSizes[levelIndex]) + ':' + Math.floor((t.z0 + half) / boxSizes[levelIndex]);
  function tilesIn(levelIndex, key) {
    return tiles.filter(t => boxKey(t, levelIndex) === key);
  }

  // The arrays of the box `key` at level `levelIndex`, all at once.
  function boxNow(levelIndex, key) {
    const it = boxArrays(levelIndex, tilesIn(levelIndex, key));
    for (;;) {
      const step = it.next();
      if (step.done) return step.value;
    }
  }

  // The tiles with rock and the 2 m cells that are rock, as plain data (a copy of the cells), and the page taking them from a worker.
  const regionPlan = () => ({ region: region.slice(), tiles });
  function takeRegion(plan) {
    region = plan.region;
    if (plan.tiles !== tiles) {
      tiles.length = 0;
      tiles.push(...plan.tiles);
    }
  }
  return { boxArrays, boxKey, boxNow, planRegion, regionPlan, takeRegion, tileSize, tiles, tilesSide, tilesIn };
}
