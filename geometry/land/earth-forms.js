/**
 * Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a
 * plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old
 * causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side). Each is given as rows of points
 * across it, laid one after another along it, and turned into lit, coloured triangles by {@link layEarthRows}; the rows reach a
 * little under the ground at their edges, so the form rises out of the land with no seam. {@link geometry/land/earth-drowning!drowning | drowning} (earth-drowning.js) is a raised water
 * taking one as its level rises and falls. Pure arithmetic, worker-safe.
 *
 * ```js
 * const rows = moundRows({ x: 0, z: 0, wide: 9, deep: 7, height: 2, ground: groundAt });
 * layEarthRows(into, rows, (x, y, z) => [0.2 + y * 0.02, 0.15, 0.09], { smooth: true });
 * ```
 *
 * @level part
 * @need heaped earth to look at: a ramp, a dam, a barrow or a drift of sand
 * @module
 */

import { sampleSurface } from '../shapes/sampled-surface.js';
import { EARTH_FORM } from './earth-rows.js';

const UP = [0, 1, 0];

/**
 * How high the surface of laid rows stands at a place, for what lies on a bank's side or crown.
 *
 * @param {number[][][]} rows - Rows of points, as `bankRows` and its kin give them.
 * @param {number} x - Metres, in the rows' own frame; `z` likewise.
 * @param {number} z
 * @returns {number | null} The height there, or null beside them.
 */
export function rowsHeight(rows, x, z) {
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]];
      const height = overTriangle(a, b, c, x, z) ?? overTriangle(a, c, d, x, z);
      if (height !== null) return height;
    }
  return null;
}

function overTriangle([ax, ay, az], [bx, by, bz], [cx, cy, cz], x, z) {
  const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
  if (!all) return null;
  const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all,
    w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
  return v < 0 || w < 0 || v + w > 1 ? null : ay + v * (by - ay) + w * (cy - ay);
}

/**
 * Lay rows of points (from {@link geometry/land/earth-rows!rampRows rampRows}, {@link geometry/land/earth-rows!bankRows bankRows}, {@link geometry/land/earth-rows!ridgeRows ridgeRows}, {@link geometry/land/earth-rows!driftRows driftRows} or {@link geometry/land/earth-rows!moundRows moundRows}) into a
 * geometry builder as triangles lit by their faces, or as one rounded surface, each corner coloured by `tone`.
 * @param {{ raw: Function, ox?: number, oy?: number, oz?: number }} builder - A `GeometryBuilder`, whose own frame begins at `ox`, `oy`, `oz`.
 * @param {number[][][]} rows - Rows of equal length.
 * @param {(x: number, y: number, z: number, across: number) => number[]} tone - Linear RGB at a corner, `across` its index in its row.
 * @param {object} [how]
 * @param {boolean} [how.smooth=false] - Light it as one rounded surface, its rows in order along it, instead of face by face.
 * @returns {number} Triangles laid.
 */
export function layEarthRows(builder, rows, tone, { smooth = false } = {}) {
  const { ox = 0, oy = 0, oz = 0 } = builder; // where the builder's own frame begins, as all it is given goes by
  if (smooth) return laySmoothRows(builder, rows, tone, [ox, oy, oz]);
  let laid = 0;
  const n = [0, 0, 0],
    corner = (p, j) => builder.raw(p[0] + ox, p[1] + oy, p[2] + oz, n[0], n[1], n[2], ...tone(p[0], p[1], p[2], j)),
    triangle = (first, second, third, firstIndex, secondIndex, thirdIndex) => {
      const winding = earthFace(first, second, third, n);
      if (!winding) return;
      if (winding > 0) {
        corner(first, firstIndex);
        corner(second, secondIndex);
        corner(third, thirdIndex);
      } else {
        corner(first, firstIndex);
        corner(third, thirdIndex);
        corner(second, secondIndex);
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

// The same rows as one surface, each corner lit by the slope round it.
function laySmoothRows(builder, rows, tone, [ox, oy, oz]) {
  const columns = rows[0].length - 1,
    lines = rows.length - 1,
    at = (u, v) => rows[Math.round(v * lines)][Math.round(u * columns)],
    [a, b, d] = [rows[0][0], rows[0][columns], rows[lines][0]],
    // seen from above, rows that run the other way round would turn the surface's face down
    flip = (d[2] - a[2]) * (b[0] - a[0]) - (d[0] - a[0]) * (b[2] - a[2]) < 0,
    point = (u, v) => {
      const [x, y, z] = at(u, v);
      return [x + ox, y + oy, z + oz];
    };
  sampleSurface(builder, columns, lines, point, (u, v) => tone(...at(u, v), Math.round(u * columns)), { blend: true, flip });
  return columns * lines * 2;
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

/**
 * Rows of earth laid once into the arrays a mesh is made of, to be posed again from the rows themselves (their heights moved by
 * {@link geometry/land/earth-drowning!drowning | drowning} as a water rises): the triangles {@link layEarthRows} lays of them, each corner coloured by `tone` as the rows
 * were laid, in the builder's compact arrays (byte normals and colours); and `pose()`, which sets every corner's height from its
 * row and the faces' normals with them. A quad whose four corners all lie `EARTH_FORM.sink` or deeper under the ground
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
    let cell = 0;
    for (let s = 0; s < strips.length; s++) {
      const rows = strips[s],
        low = lows && lows[s],
        cols = rows[0].length;
      for (let i = 0; i < rows.length - 1; i++) {
        const r0 = rows[i],
          r1 = rows[i + 1];
        for (let j = 0; j < cols - 1; j++, cell++) {
          const nearLeft = r0[j],
            nearRight = r0[j + 1],
            farRight = r1[j + 1],
            farLeft = r1[j],
            v = cell * 6,
            k = i * cols + j;
          // a quad a water took whole lies on one point, under the ground
          if (
            low &&
            taken(nearLeft, low[k]) &&
            taken(nearRight, low[k + 1]) &&
            taken(farRight, low[k + cols + 1]) &&
            taken(farLeft, low[k + cols])
          ) {
            for (let m = 0; m < 6; m++) put(v + m, nearLeft, UP[0], UP[1], UP[2]);
            continue;
          }
          const w = winding[cell]; // the two faces in the order a quad's corners are laid, or wound the other way round
          face(v, nearLeft, w ? nearRight : farRight, w ? farRight : nearRight);
          face(v + 3, nearLeft, w ? farRight : farLeft, w ? farLeft : farRight);
        }
      }
    }
  };
  // Laid once: each corner's colour, and the way each quad winds (the same at every pose, for corners only move up and down).
  let cell = 0;
  for (const rows of strips)
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++, cell++) {
        const a = rows[i][j],
          b = rows[i][j + 1],
          c = rows[i + 1][j + 1],
          d = rows[i + 1][j],
          w = earthFace(a, b, c, n) < 0 ? 0 : 1,
          corners = w ? [a, b, c, a, c, d] : [a, c, b, a, d, c],
          across = w ? [j, j + 1, j + 1, j, j + 1, j] : [j, j + 1, j + 1, j, j, j + 1];
        winding[cell] = w;
        for (let k = 0; k < 6; k++) {
          const p = corners[k],
            col = tone(p[0], p[1], p[2], across[k]);
          color[cell * 18 + k * 3] = Math.min(255, Math.round(col[0] * 255));
          color[cell * 18 + k * 3 + 1] = Math.min(255, Math.round(col[1] * 255));
          color[cell * 18 + k * 3 + 2] = Math.min(255, Math.round(col[2] * 255));
        }
      }
  pose();
  return { parts: { position, normal, color }, pose };
}

/**
 * Turns one or more row strips (from {@link geometry/land/earth-rows!rampRows rampRows}, {@link geometry/land/earth-rows!bankRows bankRows}, {@link geometry/land/earth-rows!ridgeRows ridgeRows} or custom strips) into indexed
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
  const addTri = (first, second, third) => {
    const ax = position[first * 3],
      ay = position[first * 3 + 1],
      az = position[first * 3 + 2],
      ux = position[second * 3] - ax,
      uy = position[second * 3 + 1] - ay,
      uz = position[second * 3 + 2] - az,
      vx = position[third * 3] - ax,
      vy = position[third * 3 + 1] - ay,
      vz = position[third * 3 + 2] - az;
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-18) return;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
      const t = second;
      second = third;
      third = t;
    }
    index[iOff++] = first;
    index[iOff++] = second;
    index[iOff++] = third;
    for (const k of [first, second, third]) {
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
