/**
 * A face of quarried rock (`buildQuarryFace`): one sheet of rows and columns along a line of points, every vertex pushed out of
 * or back into the rock by the bed it lies in, the block of that bed it belongs to, and the roughness of a broken face. Beds are
 * counted from a level, so they run straight along a whole wall; each bed is split along its length by joints into blocks, each
 * standing a little proud of or behind its neighbours; a seam is weathered back at the foot of every bed, the face leans back as
 * it rises, and its top rounds over and runs back into the rock to meet the ground behind it. Worker-safe.
 *
 * ```js
 * const face = Array.from({ length: 9 }, (_, i) => ({ x: i * 5, z: 0, nx: 0, nz: -1, y0: 0, top: 14, dust: [0.62, 0.57, 0.47] })); // where it stands and faces
 * buildQuarryFace(into, face, { floor: 0, bed: 3.7, cap: 2, tones: [0xd9d1b9, 0xcfc6ab], capTone: 0xcdc5ae, seed: 3 });
 * ```
 *
 * @level part
 * @need a quarry's wall, cut in beds and blocks
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { defaultRockHash as defaultHash } from '../shapes/creased-sheet.js';
import { defaultFractalNoise } from '../builder/defaults.js';
import { C as defaultColor } from '../builder/primitives.js';

/** Default proportions of a quarry face, in metres and in shares of a bed. */
export const QUARRY_FACE_DEFAULTS = Object.freeze({
  block: 6.5, // metres: a block's length along its bed, on average
  joint: 0.14, // the share of a block's length over which the face steps to its neighbour's
  rows: Object.freeze([0, 0.09, 0.55]), // where the rows lie in a bed, as shares of its height
  capRows: Object.freeze([Object.freeze([0.3, 0.2]), Object.freeze([1.2, 0.3]), Object.freeze([0.5, 0.2]), Object.freeze([1, -0.7])]), // the rows over the top: [metres back from the face's last row (the last two as shares of the cap's depth), metres up]
  capLump: 0.9, // metres up and down the spoil on a bench's top lies, at most
});

/**
 * Build a quarried face along `points` into the builder `face`: from each point's foot up to its top, bed over bed, and over the
 * top and back into the rock.
 *
 * Each point stands in the builder's own frame: `{ x, z }` on the face's foot, `{ nx, nz }` out of the rock, `y0` its foot, `top`
 * its lip, `dust` the colour of the ground its top runs back into, and optionally `cap` (metres its own top runs back),
 * `backX`/`backZ` (the way its top runs back, where that is not the reverse of its normal) and `soffit` (`[x, y, z]`: where a cut's
 * ceiling behind this point joins the face, so a quad closes the gap under the brow).
 *
 * @param {object} face - The geometry builder the sheet is written into (its `raw` and `triangles`, at its origin).
 * @param {Array<object>} points - The face's points in order along it; fewer than two build nothing.
 * @param {object} options
 * @param {number} options.floor - Metres: the level beds are counted from.
 * @param {number} options.bed - Metres: a bed's height.
 * @param {number} options.cap - Metres the top runs back (a point's own `cap` where it has one); `0` leaves the lip as the last row.
 * @param {number[]} options.tones - Each bed's colour (sRGB hex), taken in order round the list.
 * @param {number} options.capTone - The sRGB hex colour of the ground the top runs back into.
 * @param {number} options.seed - The face's seed: every hash and noise sample is salted with it.
 * @param {(x: number, z: number) => number} [options.ground] - The ground's height in the builder's frame; where given, the last
 *   row of the top is kept a little under it, so the sheet meets the ground it runs into.
 * @param {number[]} [options.rows=QUARRY_FACE_DEFAULTS.rows] - Where a bed's rows lie, as shares of its height (fewer for a face seen
 *   only from afar).
 * @param {Array<[number, number]>} [options.capRows=QUARRY_FACE_DEFAULTS.capRows] - The rows over the top.
 * @param {number} [options.block=QUARRY_FACE_DEFAULTS.block] - Metres: a block's length along its bed, on average.
 * @param {number} [options.joint=QUARRY_FACE_DEFAULTS.joint] - The share of a block's length over which the face steps to its neighbour's.
 * @param {number} [options.capLump=QUARRY_FACE_DEFAULTS.capLump] - Metres the spoil on a bench's top lies up and down, at most.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} [options.noise] - A 2D fBm sampler.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A 2D coordinate hash.
 * @param {(hex: number) => number[]} [options.color] - sRGB hex to linear RGB.
 * @param {(() => Promise<void>) | null} [options.breathe=null] - Optional breather; when given, returns a Promise yielding every 48 columns.
 * @returns {void | Promise<void>}
 */
export function buildQuarryFace(
  face,
  points,
  {
    floor,
    bed,
    cap,
    tones,
    capTone,
    seed,
    ground = null,
    rows = QUARRY_FACE_DEFAULTS.rows,
    capRows = QUARRY_FACE_DEFAULTS.capRows,
    block = QUARRY_FACE_DEFAULTS.block,
    joint = QUARRY_FACE_DEFAULTS.joint,
    capLump = QUARRY_FACE_DEFAULTS.capLump,
    noise = defaultFractalNoise(),
    hash = defaultHash(),
    color = defaultColor,
    breathe = null,
  } = {},
) {
  const n = points.length;
  if (n < 2) return;
  let yMin = 1e9,
    yMax = -1e9;
  const distances = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    if (i) distances[i] = distances[i - 1] + Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    yMin = Math.min(yMin, p.y0);
    yMax = Math.max(yMax, p.top);
  }
  // the rows: at fixed heights within the beds, so seams run level; each column's own foot and top clamp them
  const levels = [yMin];
  for (let k = Math.floor((yMin - floor) / bed); floor + k * bed < yMax; k++)
    for (const f of rows) {
      const y = floor + (k + f) * bed;
      if (y > yMin + 0.05 && y < yMax - 0.3) levels.push(y);
    }
  levels.push(yMax);
  const rowCount = levels.length + (cap > 0 ? capRows.length : 0),
    places = new Float32Array(n * rowCount * 3),
    colours = new Float32Array(n * rowCount * 3),
    out = (blk, k) => (hash(blk, k, seed) - 0.5) * 1.4,
    capCol = color(capTone);
  const fillColumn = i => {
    const point = points[i];
    for (let j = 0; j < rowCount; j++) {
      const at = (i * rowCount + j) * 3;
      if (j >= levels.length) {
        const [back, up] = capRows[j - levels.length],
          b = j - levels.length < 2 ? back : Math.max(1.25, back * (point.cap ?? cap)),
          last = (i * rowCount + levels.length - 1) * 3;
        places[at] = places[last] + (point.backX ?? -point.nx) * b;
        places[at + 2] = places[last + 2] + (point.backZ ?? -point.nz) * b;
        // the bench's top is spoil and dust, never a smooth sheet: lumped where it lies back from the brow, and mottled in drifts
        const lump = j - levels.length === 2 ? (noise(places[at] * 0.21, places[at + 2] * 0.21, 2, seed + 6) - 0.5) * capLump : 0,
          k =
            0.8 +
            0.16 * noise(places[at] * 0.05, places[at + 2] * 0.05, 2, seed + 5) +
            0.12 * noise(places[at] * 0.4, places[at + 2] * 0.4, 2, seed + 7);
        places[at + 1] =
          ground && j === rowCount - 1 ? Math.min(point.top + up, ground(places[at], places[at + 2]) - 0.35) : point.top + up + lump;
        const dust = 0.55 + (0.42 * (j - levels.length)) / (capRows.length - 1);
        for (let c = 0; c < 3; c++) colours[at + c] = lerp(capCol[c], point.dust[c], dust) * k;
        continue;
      }
      const y = clamp(levels[j], point.y0, point.top),
        k = Math.floor((y - floor) / bed),
        within = y - floor - k * bed,
        along = distances[i] / block + hash(k, 7, seed) * 7,
        blk = Math.floor(along),
        f = along - blk;
      let depth = out(blk, k);
      if (f < joint) depth = lerp(out(blk - 1, k), depth, 0.5 + 0.5 * sstep(-joint, joint, f));
      else if (f > 1 - joint) depth = lerp(depth, out(blk + 1, k), 0.5 * sstep(1 - joint, 1 + joint, f));
      const rise = (y - point.y0) / Math.max(1, point.top - point.y0),
        rough =
          (noise(distances[i] * 0.3 + seed, y * 0.35, 2, seed + 1) - 0.5) * 1.1 +
          (noise(distances[i] * 1.1, y * 1.2, 2, seed + 2) - 0.5) * 0.3,
        seam = -0.38 * (1 - sstep(0, 0.32, within)),
        lip = -0.9 * sstep(point.top - 1.4, point.top, y) ** 2;
      depth += rough + seam + lip - rise * 0.9;
      places[at] = point.x + point.nx * depth;
      places[at + 1] = y;
      places[at + 2] = point.z + point.nz * depth;
      // each bed its own tone, each block a little lighter or darker, dark in hollows and seams, stained where rain runs down
      const tone = color(tones[((k % tones.length) + tones.length) % tones.length]),
        shade =
          (0.86 + 0.2 * hash(blk, k, seed + 3)) *
          (0.74 + 0.3 * sstep(-0.55, 0.35, rough + seam)) *
          (1 - 0.14 * sstep(0.5, 0.75, noise(distances[i] * 0.12, 3, 2, seed + 4)) * rise);
      colours[at] = tone[0] * shade;
      colours[at + 1] = tone[1] * shade;
      colours[at + 2] = tone[2] * shade;
    }
  };
  const finishMesh = () => {
    // normals from the neighbours on the sheet, turned to face out of the rock
    const normals = new Float32Array(n * rowCount * 3),
      v = (i, j, c) => places[(clamp(i, 0, n - 1) * rowCount + clamp(j, 0, rowCount - 1)) * 3 + c];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rowCount; j++) {
        const ax = v(i, j + 1, 0) - v(i, j - 1, 0),
          ay = v(i, j + 1, 1) - v(i, j - 1, 1),
          az = v(i, j + 1, 2) - v(i, j - 1, 2),
          bx = v(i + 1, j, 0) - v(i - 1, j, 0),
          by = v(i + 1, j, 1) - v(i - 1, j, 1),
          bz = v(i + 1, j, 2) - v(i - 1, j, 2);
        let nx = ay * bz - az * by,
          ny = az * bx - ax * bz,
          nz = ax * by - ay * bx;
        const l = Math.hypot(nx, ny, nz) || 1,
          sign = j < levels.length ? Math.sign(nx * points[i].nx + nz * points[i].nz) || 1 : Math.sign(ny) || 1;
        nx = (nx / l) * sign;
        ny = (ny / l) * sign;
        nz = (nz / l) * sign;
        const at = (i * rowCount + j) * 3;
        normals[at] = nx;
        normals[at + 1] = ny;
        normals[at + 2] = nz;
      }
    // every point of the sheet once, and two triangles a cell over them, wound to face the way their normals do
    const { ox, oy, oz } = face,
      first = face.count / 3,
      corners = [];
    for (let start = 0; start < n * rowCount * 3; start += 3)
      face.raw(
        places[start] + ox,
        places[start + 1] + oy,
        places[start + 2] + oz,
        normals[start],
        normals[start + 1],
        normals[start + 2],
        colours[start],
        colours[start + 1],
        colours[start + 2],
      );
    for (let i = 0; i + 1 < n; i++)
      for (let j = 0; j + 1 < rowCount; j++) {
        const a = i * rowCount + j,
          beside = (i + 1) * rowCount + j,
          above = beside + 1,
          ahead = a + 1,
          ex = places[beside * 3] - places[a * 3],
          ey = places[beside * 3 + 1] - places[a * 3 + 1],
          ez = places[beside * 3 + 2] - places[a * 3 + 2],
          fx = places[ahead * 3] - places[a * 3],
          fy = places[ahead * 3 + 1] - places[a * 3 + 1],
          fz = places[ahead * 3 + 2] - places[a * 3 + 2],
          facing =
            (ey * fz - ez * fy) * normals[a * 3] + (ez * fx - ex * fz) * normals[a * 3 + 1] + (ex * fy - ey * fx) * normals[a * 3 + 2];
        if (facing > 0) corners.push(a, beside, above, a, above, ahead);
        else corners.push(a, above, beside, a, ahead, above);
      }
    // Under a cut's brow the last few metres of its ceiling join the irregular face to the roof of the drift behind it.
    for (let i = 1; i < n; i++) {
      const left = points[i - 1].soffit,
        right = points[i].soffit;
      if (!left || !right) continue;
      const leftStart = (i - 1) * rowCount * 3,
        rightStart = i * rowCount * 3,
        v = face.count / 3 - first,
        dx = places[rightStart] - places[leftStart],
        dy = places[rightStart + 1] - places[leftStart + 1],
        dz = places[rightStart + 2] - places[leftStart + 2],
        bx = left[0] - places[leftStart],
        by = left[1] - places[leftStart + 1],
        bz = left[2] - places[leftStart + 2],
        nx = dz * by - dy * bz,
        ny = dx * bz - dz * bx,
        nz = dy * bx - dx * by,
        length = Math.hypot(nx, ny, nz) || 1;
      for (const [x, y, z, k] of [
        [places[leftStart], places[leftStart + 1], places[leftStart + 2], 0.8],
        [places[rightStart], places[rightStart + 1], places[rightStart + 2], 0.8],
        [...right, 0.4],
        [...left, 0.4],
      ])
        face.raw(
          x + ox,
          y + oy,
          z + oz,
          nx / length,
          ny / length,
          nz / length,
          k * colours[leftStart],
          k * colours[leftStart + 1],
          k * colours[leftStart + 2],
        );
      corners.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
    face.triangles(first, corners);
  };
  if (breathe) {
    return (async () => {
      for (let i = 0; i < n; i++) {
        fillColumn(i);
        if ((i & 31) === 31) await breathe();
      }
      await breathe();
      finishMesh();
    })();
  }
  for (let i = 0; i < n; i++) fillColumn(i);
  finishMesh();
}
