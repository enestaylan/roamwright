/**
 * Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a
 * plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old
 * causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side). Each is given as rows of points
 * across it, laid one after another along it, and turned into lit, coloured triangles by {@link layEarthRows}; the rows reach a
 * little under the ground at their edges, so the form rises out of the land with no seam. {@link rowsSurface} reads the surface
 * the laid rows make. Pure arithmetic, worker-safe.
 * @module
 */

import { clamp, lerp } from '../math/scalar.js';

/** The shape of the earth forms, in metres unless said. */
export const EARTH_FORM = Object.freeze({
  /** How far under the ground a form's outer edge is laid, so its flank meets the land without a seam. */
  sink: 0.45,
  /** A bank's or a ridge's samples along its line. */
  spacing: 4,
  /** Metres of line over which a bank's crown evens out the ground's rise and fall. */
  smooth: 60,
  /** The least a bank's crown stands over the ground under it. */
  least: 0.3,
  /** Rows across a ramp, and pieces along it. */
  rampAcross: 7,
  rampAlong: 14,
});

const unit = (dx, dz) => {
  const len = Math.hypot(dx, dz) || 1;
  return [dx / len, dz / len];
};

/**
 * The rows of a ramp from a height down to a plain: along the line `from` to `to`, `wide` metres across at each end, its
 * surface falling from `level[0]` to `level[1]` (steepest at its head, as a slump settles), never under the ground; each side
 * a flank `flank` metres wide down to the ground.
 * @param {object} o
 * @param {[number, number]} o.from - The ramp's head, `[x, z]`.
 * @param {[number, number]} o.to - Its foot.
 * @param {[number, number]} o.wide - Its width at the head and at the foot.
 * @param {[number, number]} o.level - Its surface's height at the head and at the foot.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} [o.flank=5] - Width of each side's flank.
 * @param {number} [o.settle=1.25] - How the fall is shared along it: 1 evenly, more steeper at the head.
 * @returns {number[][][]} Rows from head to foot, each of points `[x, y, z]` from one flank's edge to the other's.
 */
export function rampRows({ from, to, wide, level, ground, flank = 5, settle = 1.25 }) {
  const [ux, uz] = unit(to[0] - from[0], to[1] - from[1]),
    across = EARTH_FORM.rampAcross,
    along = EARTH_FORM.rampAlong,
    rows = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along,
      cx = lerp(from[0], to[0], t),
      cz = lerp(from[1], to[1], t),
      half = lerp(wide[0], wide[1], t) / 2,
      top = lerp(level[0], level[1], t ** (1 / settle)),
      row = [];
    for (let j = -1; j <= across; j++) {
      // j = -1 and j = across are the flanks' outer edges; between, the surface
      const edge = j === -1 || j === across,
        s = edge ? (j < 0 ? -1 : 1) * (half + flank) : lerp(-half, half, j / (across - 1)),
        x = cx - uz * s,
        z = cz + ux * s,
        g = ground(x, z);
      row.push([x, edge ? g - EARTH_FORM.sink : Math.max(top, g + 0.05), z]);
    }
    rows.push(row);
  }
  return rows;
}

// Points every `spacing` metres along a line of `[x, z]` points, each with its unit heading.
function alongLine(line, spacing) {
  const out = [];
  for (let k = 0; k < line.length - 1; k++) {
    const [ax, az] = line[k],
      [bx, bz] = line[k + 1],
      len = Math.hypot(bx - ax, bz - az),
      [ux, uz] = unit(bx - ax, bz - az),
      n = Math.max(1, Math.round(len / spacing));
    for (let i = k ? 1 : 0; i <= n; i++) out.push({ x: ax + (ux * (len * i)) / n, z: az + (uz * (len * i)) / n, ux, uz });
  }
  return out;
}

/**
 * The rows of a bank carrying a road along a line: its crown `crown` metres wide at `height` over the ground evened out along
 * the line (so it runs level over small rises and hollows), never less than `least` over the ground, its sides `flank` metres
 * wide down to the ground.
 * @param {object} o
 * @param {[number, number][]} o.line - Its line, `[x, z]` points.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} o.crown - Width of its level top.
 * @param {number} o.height - Its crown's height over the ground evened out.
 * @param {number} [o.flank=4] - Width of each side.
 * @returns {number[][][]} Rows along the line, each of four points `[x, y, z]`: flank's foot, crown's edge, crown's edge, foot.
 */
export function bankRows({ line, ground, crown, height, flank = 4 }) {
  const points = alongLine(line, EARTH_FORM.spacing),
    lows = points.map(p => ground(p.x, p.z)),
    reach = Math.max(1, Math.round(EARTH_FORM.smooth / EARTH_FORM.spacing / 2));
  return points.map((p, i) => {
    let sum = 0,
      count = 0;
    for (let k = Math.max(0, i - reach); k <= Math.min(points.length - 1, i + reach); k++) {
      sum += lows[k];
      count++;
    }
    const top = Math.max(sum / count + height, lows[i] + EARTH_FORM.least),
      at = s => [p.x - p.uz * s, p.z + p.ux * s],
      half = crown / 2;
    return [-half - flank, -half, half, half + flank].map((s, j) => {
      const [x, z] = at(s);
      return [x, j === 0 || j === 3 ? ground(x, z) - EARTH_FORM.sink : Math.max(top, ground(x, z) + EARTH_FORM.least), z];
    });
  });
}

/**
 * The rows of a ridge of heaped earth along a line: its crest `height` metres over the ground, rising and falling with
 * `rough` of itself as `noise` runs along it, its foot `base` metres either side.
 * @param {object} o
 * @param {[number, number][]} o.line - Its line, `[x, z]` points.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} o.height - Its crest's height.
 * @param {number} o.base - Its half width at the foot.
 * @param {(x: number, z: number) => number} [o.noise] - Value noise in `[0, 1)`.
 * @param {number} [o.rough=0.4] - How much of its height the noise moves.
 * @param {number} [o.across=3] - Points across each row, odd: three lays two flat faces from foot to crest; more lay a rounded
 *   swell whose every point stands its share of the crest over the ground under it, so a broad ridge follows the land it
 *   rises from and dies into it at its feet, rather than spanning it.
 * @returns {number[][][]} Rows along the line, each of `across` points `[x, y, z]` from one foot over the crest to the other.
 */
export function ridgeRows({ line, ground, height, base, noise = () => 0.5, rough = 0.4, across = 3 }) {
  return alongLine(line, EARTH_FORM.spacing).map(p => {
    const crest = height * (1 - rough + 2 * rough * noise(p.x * 0.05, p.z * 0.05)),
      lean = (noise(p.x * 0.11 + 7, p.z * 0.11) - 0.5) * base * 0.5,
      top = clamp(crest, 0, height * 2),
      at = s => [p.x - p.uz * s, p.z + p.ux * s];
    if (across <= 3)
      return [-base, lean, base].map((s, j) => {
        const [x, z] = at(s);
        return [x, j === 1 ? ground(x, z) + top : ground(x, z) - EARTH_FORM.sink, z];
      });
    const half = (across - 1) / 2;
    return Array.from({ length: across }, (_, j) => {
      const t = (j - half) / half, // -1 at one foot, 0 at the crest, 1 at the other
        s = t <= 0 ? lean + (lean + base) * t : lean + (base - lean) * t,
        [x, z] = at(s),
        rise = Math.cos((Math.PI / 2) * t) ** 2; // a swell rounded at its crest and easing into the ground at its feet
      return [x, j === 0 || j === across - 1 ? ground(x, z) - EARTH_FORM.sink : ground(x, z) + top * rise, z];
    });
  });
}

/**
 * Lay rows of points (from {@link rampRows}, {@link bankRows} or {@link ridgeRows}) into a geometry builder as triangles
 * lit by their faces, each corner coloured by `tone`.
 * @param {{ raw: Function }} builder - A `GeometryBuilder`.
 * @param {number[][][]} rows - Rows of equal length.
 * @param {(x: number, y: number, z: number, across: number) => number[]} tone - Linear RGB at a corner, `across` its index in its row.
 * @returns {number} Triangles laid.
 */
export function layEarthRows(builder, rows, tone) {
  let laid = 0;
  const corner = (p, n, j) => builder.raw(p[0], p[1], p[2], n[0], n[1], n[2], ...tone(p[0], p[1], p[2], j));
  const triangle = (a, b, c, ja, jb, jc) => {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    const flip = ny < 0 ? -1 : 1; // every face of heaped earth looks up: wind it so
    nx *= flip / len;
    ny *= flip / len;
    nz *= flip / len;
    const n = [nx, ny, nz];
    if (flip > 0) {
      corner(a, n, ja);
      corner(b, n, jb);
      corner(c, n, jc);
    } else {
      corner(a, n, ja);
      corner(c, n, jc);
      corner(b, n, jb);
    }
    laid++;
  };
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < rows[i].length - 1; j++) {
      const a = rows[i][j],
        b = rows[i][j + 1],
        c = rows[i + 1][j + 1],
        d = rows[i + 1][j];
      triangle(a, b, c, j, j + 1, j + 1);
      triangle(a, c, d, j, j + 1, j);
    }
  return laid;
}

/**
 * The surface of laid rows at a place: the height the rows rise to at (x, z), for what must know what earth laid as rows stands
 * over the ground (a water's depth and its shore over a ramp or a bank, something set down on them), or `-Infinity` off them.
 * Each strip runs along a line, its rows in order along it and each row's points from one side to the other, as
 * {@link rampRows}, {@link bankRows} and {@link ridgeRows} lay them; where the ground is the higher, the caller takes that.
 * @param {number[][][][]} rowsList - Row strips of `[x, y, z]` points, each strip's rows of equal length.
 * @returns {(x: number, z: number) => number} The surface's height in metres.
 */
export function rowsSurface(rowsList) {
  const strips = [];
  for (const rows of rowsList) {
    if (!rows || rows.length < 2 || rows[0].length < 2) continue;
    // each row's middle, and its place along the strip's axis (from the first row's middle to the last's)
    const mids = rows.map(row => {
      let x = 0,
        z = 0;
      for (const p of row) {
        x += p[0];
        z += p[2];
      }
      return [x / row.length, z / row.length];
    });
    const [ax, az] = mids[0],
      run = Math.hypot(mids[mids.length - 1][0] - ax, mids[mids.length - 1][1] - az) || 1,
      ux = (mids[mids.length - 1][0] - ax) / run,
      uz = (mids[mids.length - 1][1] - az) / run;
    const along = mids.map(([x, z]) => (x - ax) * ux + (z - az) * uz);
    // each row's points as their distance across the row from its middle, and their heights; across is the row's own normal,
    // so a strip that bends a little is still read rightly
    const across = [],
      heights = [],
      normals = [];
    for (let i = 0; i < rows.length; i++) {
      const before = mids[Math.max(0, i - 1)],
        after = mids[Math.min(rows.length - 1, i + 1)],
        len = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1,
        vx = -(after[1] - before[1]) / len,
        vz = (after[0] - before[0]) / len,
        offsets = [],
        ys = [];
      for (const p of rows[i]) {
        offsets.push((p[0] - mids[i][0]) * vx + (p[2] - mids[i][1]) * vz);
        ys.push(p[1]);
      }
      if (offsets[0] > offsets[offsets.length - 1]) {
        offsets.reverse(); // a row laid the other way round is read the same
        ys.reverse();
      }
      across.push(offsets);
      heights.push(ys);
      normals.push([vx, vz]);
    }
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const row of rows)
      for (const p of row) {
        x0 = Math.min(x0, p[0]);
        z0 = Math.min(z0, p[2]);
        x1 = Math.max(x1, p[0]);
        z1 = Math.max(z1, p[2]);
      }
    strips.push({ along, across, heights, normals, mids, ux, uz, box: [x0, z0, x1, z1] });
  }
  // one box round every strip, so a place clear of them all is answered without asking each
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const s of strips) {
    x0 = Math.min(x0, s.box[0]);
    z0 = Math.min(z0, s.box[1]);
    x1 = Math.max(x1, s.box[2]);
    z1 = Math.max(z1, s.box[3]);
  }
  // the height along one row at `s` across it, or off the row
  const onRow = (s, i, value) => {
    const pts = s.across[i],
      ys = s.heights[i];
    if (value < pts[0] || value > pts[pts.length - 1]) return -Infinity;
    let j = 0;
    while (j < pts.length - 2 && value > pts[j + 1]) j++;
    return lerp(ys[j], ys[j + 1], (value - pts[j]) / (pts[j + 1] - pts[j] || 1));
  };
  return (x, z) => {
    let top = -Infinity;
    if (x < x0 || x > x1 || z < z0 || z > z1) return top;
    for (const s of strips) {
      const b = s.box;
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      const t = (x - s.mids[0][0]) * s.ux + (z - s.mids[0][1]) * s.uz,
        last = s.along.length - 1;
      if (t < s.along[0] || t > s.along[last]) continue;
      let lo = 0,
        hi = last;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (s.along[mid] <= t) lo = mid;
        else hi = mid;
      }
      const [mx0, mz0] = s.mids[lo],
        [mx1, mz1] = s.mids[hi],
        // each row is read across from its own middle, along its own normal
        [vx0, vz0] = s.normals[lo],
        [vx1, vz1] = s.normals[hi],
        y0 = onRow(s, lo, (x - mx0) * vx0 + (z - mz0) * vz0),
        y1 = onRow(s, hi, (x - mx1) * vx1 + (z - mz1) * vz1);
      if (y0 === -Infinity || y1 === -Infinity) continue;
      const y = lerp(y0, y1, (t - s.along[lo]) / (s.along[hi] - s.along[lo] || 1));
      if (y > top) top = y;
    }
    return top;
  };
}

/**
 * Turns one or more row strips (from {@link rampRows}, {@link bankRows}, {@link ridgeRows} or custom strips) into indexed
 * mesh arrays with smooth area-weighted normals (wound upward) and world-space UVs scaled by `grain`, ready for a ground
 * shader that paints laid earth with the terrain's own colour, cover and grain.
 * @param {number[][][][]} rowsList - List of row strips, each strip an array of equal-length rows of `[x, y, z]` points.
 * @param {{ grain?: number }} [options] - `grain`: metres per UV repeat (matches `GROUND_CHUNKS.textureMetres`).
 * @returns {{ position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint32Array }}
 */
export function earthRowArrays(rowsList, { grain = 9 } = {}) {
  let vertCount = 0,
    triCount = 0;
  for (const rows of rowsList) {
    if (!rows || rows.length < 2 || rows[0].length < 2) continue;
    const cols = rows[0].length;
    vertCount += rows.length * cols;
    triCount += (rows.length - 1) * (cols - 1) * 2;
  }
  const position = new Float32Array(vertCount * 3),
    normal = new Float32Array(vertCount * 3),
    uv = new Float32Array(vertCount * 2),
    index = new Uint32Array(triCount * 3),
    invGrain = 1 / grain;
  let vOff = 0,
    iOff = 0;
  const addTri = (ia, ib, ic) => {
    const ax = position[ia * 3],
      ay = position[ia * 3 + 1],
      az = position[ia * 3 + 2],
      ux = position[ib * 3] - ax,
      uy = position[ib * 3 + 1] - ay,
      uz = position[ib * 3 + 2] - az,
      vx = position[ic * 3] - ax,
      vy = position[ic * 3 + 1] - ay,
      vz = position[ic * 3 + 2] - az;
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-18) return;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
      const t = ib;
      ib = ic;
      ic = t;
    }
    index[iOff++] = ia;
    index[iOff++] = ib;
    index[iOff++] = ic;
    for (const k of [ia, ib, ic]) {
      normal[k * 3] += nx;
      normal[k * 3 + 1] += ny;
      normal[k * 3 + 2] += nz;
    }
  };
  for (const rows of rowsList) {
    if (!rows || rows.length < 2 || rows[0].length < 2) continue;
    const cols = rows[0].length,
      base = vOff;
    for (let i = 0; i < rows.length; i++)
      for (let j = 0; j < cols; j++) {
        const p = rows[i][j],
          v = vOff++;
        position[v * 3] = p[0];
        position[v * 3 + 1] = p[1];
        position[v * 3 + 2] = p[2];
        uv[v * 2] = p[0] * invGrain;
        uv[v * 2 + 1] = p[2] * invGrain;
      }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j,
          b = a + 1,
          c = a + cols + 1,
          d = a + cols;
        addTri(a, b, c);
        addTri(a, c, d);
      }
  }
  for (let v = 0; v < vertCount; v++) {
    const k = v * 3,
      len = Math.hypot(normal[k], normal[k + 1], normal[k + 2]);
    if (len > 1e-9) {
      normal[k] /= len;
      normal[k + 1] /= len;
      normal[k + 2] /= len;
    } else {
      normal[k] = 0;
      normal[k + 1] = 1;
      normal[k + 2] = 0;
    }
  }
  return { position, normal, uv, index: iOff === index.length ? index : index.subarray(0, iOff) };
}
