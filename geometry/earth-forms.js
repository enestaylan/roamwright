/**
 * Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a
 * plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old
 * causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side). Each is given as rows of points
 * across it, laid one after another along it, and turned into lit, coloured triangles by {@link layEarthRows}; the rows reach a
 * little under the ground at their edges, so the form rises out of the land with no seam. {@link drowning} is a raised water
 * taking one as its level rises and falls. Pure arithmetic, worker-safe.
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
  /**
   * A raised water taking a form ({@link drowning}): metres of ground over the water's level over which the form settles into
   * the land (`reach`), and below which a corner is taken whatever its height (`shore`); the height a corner is held up to at the
   * shore's edge (`clear`: the ground is drawn on a grid, coarser far off, and a skin laid within a hand's depth of it shows
   * through in patches); how far under the ground a taken corner lies (`deep`); the metres over the water at which the form
   * begins to dive (`cut`) and the metres of the ground's run over which it dives (`dive`); and the least slope, in metres of
   * rise per metre of run, the ground is taken to have, so a dive on flat ground is still short (`flat`).
   */
  drown: Object.freeze({ reach: 2.5, shore: 0.3, clear: 0.4, deep: 1.5, cut: 0.9, dive: 3, flat: 0.02 }),
});

const DROWN = EARTH_FORM.drown,
  UP = [0, 1, 0],
  GRADE = 1.5; // metres either side of a corner at which the ground's slope is read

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
 * @param {number} [o.along] - Pieces along it, one row more than that (the form's `rampAlong`), and
 * @param {number} [o.across] - points across its surface (`rampAcross`), the flanks' two edge points beside them: more lay it in
 *   closer rows and columns, so a water that drowns it ({@link drowning}) leaves an edge that follows the ground's contour closely.
 * @returns {number[][][]} Rows from head to foot, each of points `[x, y, z]` from one flank's edge to the other's.
 */
export function rampRows({
  from,
  to,
  wide,
  level,
  ground,
  flank = 5,
  settle = 1.25,
  along = EARTH_FORM.rampAlong,
  across = EARTH_FORM.rampAcross,
}) {
  const [ux, uz] = unit(to[0] - from[0], to[1] - from[1]),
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
  const n = [0, 0, 0],
    corner = (p, j) => builder.raw(p[0], p[1], p[2], n[0], n[1], n[2], ...tone(p[0], p[1], p[2], j)),
    triangle = (a, b, c, ja, jb, jc) => {
      const winding = earthFace(a, b, c, n);
      if (!winding) return;
      if (winding > 0) {
        corner(a, ja);
        corner(b, jb);
        corner(c, jc);
      } else {
        corner(a, ja);
        corner(c, jc);
        corner(b, jb);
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

// The face three points of heaped earth make: its unit normal in `n`, turned to look up. Returns 0 where the points lie on a
// line (no face), else 1 where they wind as given and -1 where they wind the other way round.
function earthFace(a, b, c, n) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx,
    len = Math.hypot(nx, ny, nz);
  if (len < 1e-9) return 0;
  const k = (ny < 0 ? -1 : 1) / len; // every face of heaped earth looks up
  n[0] = nx * k;
  n[1] = ny * k;
  n[2] = nz * k;
  return ny < 0 ? -1 : 1;
}

// Whether a corner lies at the depth a form's edge is laid under the ground, or deeper.
const taken = (p, ground) => ground - p[1] >= EARTH_FORM.sink - 1e-4;

// The smooth step 0 to 1 over [0, 1].
const ease = t => t * t * (3 - 2 * t);

/**
 * A raised water taking a form of earth as its level rises and falls (a flood coming up a basin, a tide): the ground under every
 * corner and the height it was laid at are read once, so `at(level)` drowns the rows in place for any level, from those heights,
 * and gives them back. A corner laid `h` over ground that stands `rise` metres over the water is left
 * - as it was laid, `reach` metres or more over the water;
 * - settling into the land otherwise: standing `h * s` over the ground, `s` easing from none at `shore` to all at `reach`, but
 *   never under a floor `clear * (1 - u)` (`u` from 0 at the shore to 1 at the reach), so a thin edge is held up to the water
 *   rather than lying as a skin within a hand's depth of the ground, which the ground's own mesh (a grid, coarser far off) shows
 *   through in patches;
 * - diving from `cut` metres over the water down the land, over `dive` metres of the ground's own run, to `deep` under the
 *   ground, so the form crosses the ground steeply along the ground's own contour at the water's edge and ends in a short slope,
 *   not a skin and not a step; the fall is continuous in the level and along the ground;
 * - a corner laid at or under the ground goes on down to `deep` under it as the water comes to the shore.
 * Lay the rows again after `at` ({@link layEarthRows}, or {@link layPosedRows}, which collapses a quad a water took whole). Rows
 * laid about `dive` apart or closer (a ramp's `along` and `across`) let the dive follow the contour closely.
 * @param {number[][][]} rows - Rows of `[x, y, z]` points, as {@link rampRows}, {@link bankRows} and {@link ridgeRows} lay them.
 * @param {{ ground: (x: number, z: number) => number, reach?: number, shore?: number, clear?: number, deep?: number, cut?: number, dive?: number }} water -
 *   The land's ground; any of {@link EARTH_FORM.drown} in place of its default.
 * @returns {{ at(level: number): number[][][], changed: boolean }} `at` drowns the rows to the water's level and returns them;
 *   `changed` says whether the last `at` moved any corner (not when the water was and is out of reach of all of them), so a
 *   caller lays them again only then.
 */
export function drowning(
  rows,
  { ground, reach = DROWN.reach, shore = DROWN.shore, clear = DROWN.clear, deep = DROWN.deep, cut = DROWN.cut, dive = DROWN.dive },
) {
  const laid = [],
    lows = [],
    runs = []; // the ground's rise over a metre of its run at each corner, so a dive of `dive` metres falls over so much rise
  for (const row of rows)
    for (const [x, y, z] of row) {
      const slopeX = ground(x + GRADE, z) - ground(x - GRADE, z),
        slopeZ = ground(x, z + GRADE) - ground(x, z - GRADE);
      laid.push(y);
      lows.push(ground(x, z));
      runs.push(Math.max(DROWN.flat, Math.hypot(slopeX, slopeZ) / (2 * GRADE)));
    }
  // the water is out of reach of every corner when the lowest ground is `far` over it
  const far = Math.max(reach, cut + dive * Math.max(...runs)),
    lowest = lows.length ? Math.min(...lows) : Infinity;
  let dry = true; // the rows are as laid
  const water = {
    changed: false,
    at(level) {
      const out = lowest - level >= far;
      water.changed = !(out && dry);
      if (!water.changed) return rows;
      dry = out;
      let k = 0;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        for (let j = 0; j < row.length; j++, k++) {
          const p = row[j],
            y = laid[k],
            g = lows[k],
            rise = g - level,
            span = runs[k] * dive;
          if (rise >= reach && rise >= cut + span) {
            p[1] = y;
            continue;
          }
          const u = clamp((rise - shore) / (reach - shore), 0, 1),
            stands = y - g;
          p[1] =
            g +
            (stands <= 0
              ? lerp(-deep, stands, u)
              : lerp(-deep, Math.max(stands * ease(u), clear * (1 - u)), ease(clamp((rise - cut) / span, 0, 1))));
        }
      }
      return rows;
    },
  };
  return water;
}

/**
 * Rows of earth laid once into the arrays a mesh is made of, to be posed again from the rows themselves (their heights moved by
 * {@link drowning} as a water rises): the triangles {@link layEarthRows} lays of them, each corner coloured by `tone` as the rows
 * were laid, in the builder's compact arrays (byte normals and colours); and `pose()`, which sets every corner's height from its
 * row and the faces' normals with them. A quad whose four corners all lie {@link EARTH_FORM.sink} or deeper under the ground
 * `ground` gives them is posed collapsed on one point and draws nothing: the part of a form a water took.
 * @param {number[][][][]} rowsList - Row strips, each of equal-length rows of `[x, y, z]` points, as {@link earthRowArrays} takes them.
 * @param {(x: number, y: number, z: number, across: number) => number[]} tone - Linear RGB at a corner, `across` its index in its row.
 * @param {(x: number, z: number) => number} [ground] - The land's ground, to know a quad a water took.
 * @returns {{ parts: { position: Float32Array, normal: Int8Array, color: Uint8Array }, pose: () => void }}
 */
export function layPosedRows(rowsList, tone, ground) {
  const strips = rowsList.filter(rows => rows && rows.length > 1 && rows[0].length > 1);
  let quads = 0;
  for (const rows of strips) quads += (rows.length - 1) * (rows[0].length - 1);
  const count = quads * 6,
    position = new Float32Array(count * 3),
    normal = new Int8Array(count * 3),
    color = new Uint8Array(count * 3),
    winding = new Uint8Array(quads), // 1 where a quad's faces wind as its corners are laid, 0 where they wind the other way
    lows = ground ? strips.map(rows => rows.flat().map(p => ground(p[0], p[2]))) : null,
    n = [0, 0, 0];
  // One vertex: where its corner stands and the normal its face has, as the bytes a compact geometry keeps them.
  const put = (v, p, nx, ny, nz) => {
    position[v * 3] = p[0];
    position[v * 3 + 1] = p[1];
    position[v * 3 + 2] = p[2];
    normal[v * 3] = Math.round(nx * 127);
    normal[v * 3 + 1] = Math.round(ny * 127);
    normal[v * 3 + 2] = Math.round(nz * 127);
  };
  // A face of three corners at three vertices: its normal, or straight up where the corners lie on a line.
  const face = (v, a, b, c) => {
    const up = earthFace(a, b, c, n) ? n : UP;
    put(v, a, up[0], up[1], up[2]);
    put(v + 1, b, up[0], up[1], up[2]);
    put(v + 2, c, up[0], up[1], up[2]);
  };
  const pose = () => {
    let q = 0;
    for (let s = 0; s < strips.length; s++) {
      const rows = strips[s],
        low = lows && lows[s],
        cols = rows[0].length;
      for (let i = 0; i < rows.length - 1; i++) {
        const r0 = rows[i],
          r1 = rows[i + 1];
        for (let j = 0; j < cols - 1; j++, q++) {
          const a = r0[j],
            b = r0[j + 1],
            c = r1[j + 1],
            d = r1[j],
            v = q * 6,
            k = i * cols + j;
          // a quad a water took whole lies on one point, under the ground
          if (low && taken(a, low[k]) && taken(b, low[k + 1]) && taken(c, low[k + cols + 1]) && taken(d, low[k + cols])) {
            for (let m = 0; m < 6; m++) put(v + m, a, UP[0], UP[1], UP[2]);
            continue;
          }
          const w = winding[q]; // the two faces in the order a quad's corners are laid, or wound the other way round
          face(v, a, w ? b : c, w ? c : b);
          face(v + 3, a, w ? c : d, w ? d : c);
        }
      }
    }
  };
  // Laid once: each corner's colour, and the way each quad winds (the same at every pose, for corners only move up and down).
  let q = 0;
  for (const rows of strips)
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++, q++) {
        const a = rows[i][j],
          b = rows[i][j + 1],
          c = rows[i + 1][j + 1],
          d = rows[i + 1][j],
          w = earthFace(a, b, c, n) < 0 ? 0 : 1,
          corners = w ? [a, b, c, a, c, d] : [a, c, b, a, d, c],
          across = w ? [j, j + 1, j + 1, j, j + 1, j] : [j, j + 1, j + 1, j, j, j + 1];
        winding[q] = w;
        for (let k = 0; k < 6; k++) {
          const p = corners[k],
            col = tone(p[0], p[1], p[2], across[k]);
          color[q * 18 + k * 3] = Math.min(255, Math.round(col[0] * 255));
          color[q * 18 + k * 3 + 1] = Math.min(255, Math.round(col[1] * 255));
          color[q * 18 + k * 3 + 2] = Math.min(255, Math.round(col[2] * 255));
        }
      }
  pose();
  return { parts: { position, normal, color }, pose };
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
