/**
 * The cliffs of a tableland (`geometry/land/mountain-climate.js` {@link geometry/land/mountain-climate!createTableland}) as rock. A land's
 * mesh has a point every few metres, so a wall of a hundred metres stands on two or three of them: its rim is cut into teeth by
 * the grid and its face is as smooth as a drum. Each cliff is given a mesh of its own here, laid along its rim: rows of points at
 * the partings of its beds, a column every few metres. Hard beds stand out and soft ones step back under them, joints open into
 * clefts that notch the rim, stretches have fallen out and lie as scree at the foot (`geometry/land/cliff-rock.js`), and the rim is worn
 * round, each stretch by its own amount.
 *
 * The land's own points under a face are drawn lower ({@link CliffFaces.sunkAt}), so nothing of the old wall stands before it. What
 * walks there stands on the face ({@link CliffFaces.heightAt}). The lighter copy for further off is the same shape on fewer points,
 * so the outline does not change with distance. Plain arrays, the same on a page and in a worker.
 *
 * @level place
 * @need cliffs that are rock and not a stretched slope
 * @module
 */

import { createCliffColumns, STANDS } from './cliff-columns.js';
import { createCliffGround, lowerUnder, otherFaces } from './cliff-ground.js';
import { CLIFF_RIM_SHAPE, roundList, surveyRim, traceRim } from './cliff-rim.js';
import { CLIFF_ROCK_SHAPE, createCliffRock } from './cliff-rock.js';
import { gridTriangleHeight } from './grid-sample.js';

/** The shape of the faces, in metres unless said; {@link CLIFF_RIM_SHAPE} and {@link CLIFF_ROCK_SHAPE} are part of it. */
export const CLIFF_FACE_SHAPE = Object.freeze({
  ...CLIFF_RIM_SHAPE,
  ...CLIFF_ROCK_SHAPE,
  /** Metres along the rim from column to column, the most between two rows down the face, and the rows of the scree: the near mesh
   *  and its lighter copy. */
  near: { column: 4, row: 7, scree: 5 },
  lighter: { column: 6, row: 13, scree: 3 },
  /** How long a stretch of the rim one mesh holds. */
  stretch: 390,
  /** Rows on its top, so far in from the brow. */
  onTop: [46, 34, 25, 18, 12.5, 8, 4.6, 2.2, 0.8],
  /** How far the top falls away toward the brow, at the most. */
  shoulder: 11,
  /** How far down the brow is worn round, least and most, and how far a cleft notches it. */
  round: [0.8, 11],
  notch: 6.5,
  /** How high the scree lies against the foot, least and most, and how steep it lies (metres down to a metre out). */
  scree: [1.5, 19],
  repose: 0.66,
  /** Metres of ground to one unit of texture coordinates, as the land's mesh has them. */
  grain: 9,
});

const STARTS = 834, // the channel of the noise that says where along the rock a cliff begins,
  LONGEST = 90000; // and metres of rock it is chosen from

/**
 * @typedef {object} CliffLine
 * @property {[number, number][]} outline - The closed line of the cliff's edge as mapped, `[x, z]`.
 * @property {(x: number, z: number) => number} distance - Metres within the edge as it is worn, negative outside.
 * @property {(x: number, z: number) => number} [bare] - Metres of the wall over a place of its foot that are left as the
 *   land has them, where something is built on it or runs along it: the face begins over that. Nought when omitted.
 * @property {number} [whole] - Metres high from which this cliff is worn wholly, in place of the shape's own: a lone mesa of forty
 *   metres is as worn as a great wall, only smaller.
 */

/**
 * @typedef {object} LandSheet
 * @property {number} x0 - The place of its first point.
 * @property {number} z0 - The other way.
 * @property {number} spacing - Metres from point to point.
 * @property {number} stride - Points in a row.
 * @property {Float32Array} heights - The land's height at each.
 */

/**
 * @typedef {object} CliffArrays
 * @property {Float32Array} position - Of each corner, metres.
 * @property {Float32Array} normal - Of each corner.
 * @property {Float32Array} uv - The ground's own texture coordinates.
 * @property {Uint16Array | Uint32Array} index - Its triangles.
 * @property {[number, number, number, number]} box - The ground it covers, `[x0, z0, x1, z1]`.
 */

/**
 * @typedef {object} CliffFace
 * @property {CliffArrays} arrays - The near mesh.
 * @property {CliffArrays} lighter - Its lighter copy.
 * @property {object[]} columns - What {@link CliffFaces.heightAt} reads.
 * @property {Uint32Array} points - The points of the land's sheet that are drawn lower under it.
 * @property {Float32Array} metres - And by how much each.
 */

/**
 * @typedef {object} CliffFaces
 * @property {(cliffs: CliffLine[], sheet: LandSheet) => CliffFace[]} layFaces - The faces of the cliffs over a land's baked sheet;
 *   they survive structured cloning.
 * @property {(faces: CliffFace[], sheet: LandSheet) => void} adopt - Has the readers below read these faces over that sheet from now on.
 * @property {(x: number, z: number) => number} groundAt - The height feet meet at a place where a face is laid, the face's or the
 *   lowered land's before it, or -Infinity where none is.
 * @property {(x: number, z: number) => number} heightAt - The height of the face at a place, or -Infinity where none is laid.
 * @property {(k: number, lod?: number) => number} sunkAt - Metres point `k` of the sheet is drawn lower, under a face, by a mesh
 *   that has every `2 ** lod`th point of the sheet; nought in one too coarse for a face to be drawn over it.
 * @property {() => void} forget - Forgets the faces.
 */

// The arrays of a mesh of these columns, its faces turned out of the rock.
function faceArrays({ columns, turned }, grain) {
  const rows = columns[0].out.length,
    corners = columns.length * rows,
    position = new Float32Array(corners * 3),
    normal = new Float32Array(corners * 3),
    uv = new Float32Array(corners * 2),
    triangles = [],
    box = [Infinity, Infinity, -Infinity, -Infinity];
  columns.forEach(({ x, z, nx, nz, out, height }, i) => {
    for (let j = 0; j < rows; j++) {
      const px = x + nx * out[j],
        pz = z + nz * out[j];
      position.set([px, height[j], pz], (i * rows + j) * 3);
      uv.set([px / grain, pz / grain], (i * rows + j) * 2);
      box[0] = Math.min(box[0], px);
      box[1] = Math.min(box[1], pz);
      box[2] = Math.max(box[2], px);
      box[3] = Math.max(box[3], pz);
    }
  });
  const between = (from, to) => [0, 1, 2].map(axis => position[to * 3 + axis] - position[from * 3 + axis]);
  const add = (first, second, third) => {
    const [ux, uy, uz] = between(first, second),
      [vx, vy, vz] = between(first, third),
      square = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (Math.hypot(...square) < 1e-4) return; // rows drawn together
    triangles.push(first, second, third);
    for (const corner of [first, second, third]) for (let axis = 0; axis < 3; axis++) normal[corner * 3 + axis] += square[axis];
  };
  for (let i = 0; i + 1 < columns.length; i++) {
    if (Math.max(columns[i].laid, columns[i + 1].laid) < STANDS) continue; // the land is seen there
    for (let j = 0; j + 1 < rows; j++) {
      const here = i * rows + j,
        next = here + rows;
      if (turned) {
        add(here, here + 1, next);
        add(next, here + 1, next + 1);
      } else {
        add(here, next, here + 1);
        add(next, next + 1, here + 1);
      }
    }
  }
  for (let k = 0; k < normal.length; k += 3) {
    const size = Math.hypot(normal[k], normal[k + 1], normal[k + 2]) || 1;
    for (let axis = 0; axis < 3; axis++) normal[k + axis] /= size;
  }
  return { position, normal, uv, index: corners > 65535 ? new Uint32Array(triangles) : new Uint16Array(triangles), box };
}
/**
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(i: number, j: number, channel: number) => number} options.hash2 - Seeded hash of two integers, 0 to 1.
 * @param {(x: number, z: number) => number} [options.free] - How far a place may be changed, 0 to 1: none where something is built on
 *   the wall, a road is cut through it or a river falls over it.
 * @param {Partial<typeof CLIFF_FACE_SHAPE>} [options.shape] - Changes to {@link CLIFF_FACE_SHAPE}.
 * @returns {CliffFaces}
 * @example
 * ```js
 * import { createCliffFaces } from 'roamwright/geometry/land/cliff-faces.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash } from 'roamwright/math/numbers/random.js';
 *
 * // a round mesa 120 m high and 400 m wide on a plain
 * const cliffs = createCliffFaces({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
 * const outline = Array.from({ length: 48 }, (_, i) => [200 * Math.cos((i * Math.PI) / 24), 200 * Math.sin((i * Math.PI) / 24)]);
 * const distance = (x, z) => 200 - Math.hypot(x, z);
 * const heights = Float32Array.from({ length: 101 * 101 }, (_, k) =>
 *   120 * Math.min(1, Math.max(0, 0.5 + distance((k % 101) * 6 - 300, Math.floor(k / 101) * 6 - 300) / 16)),
 * );
 * const sheet = { x0: -300, z0: -300, spacing: 6, stride: 101, heights };
 * const faces = cliffs.layFaces([{ outline, distance }], sheet);
 * cliffs.adopt(faces, sheet); // from now on cliffs.heightAt(x, z) is the rock's height
 * ```
 */
export function createCliffFaces({ vnoise, hash2, free = () => 1, shape = {} }) {
  const form = { ...CLIFF_FACE_SHAPE, ...shape },
    rock = createCliffRock({ vnoise, hash2, shape: form }),
    { endsOf, layColumn } = createCliffColumns({ vnoise, rock, form }),
    { adopt, heightAt, groundAt, sunkAt, forget } = createCliffGround();

  // The columns of one cliff at one size, in stretches; null where a stretch has no face.
  function layStretches({ outline, distance, bare = () => 0, whole = form.whole }, size, sheet, land) {
    const rim = traceRim({ outline, distance }, size.column, form),
      { points } = rim;
    surveyRim(rim, size.column, { sheet, free, lands: form.lean[1] }, form);
    const faced = points.filter(point => point.laid >= STANDS);
    if (!faced.length) return [];
    const levels = rock.partings(
        faced.reduce((low, point) => Math.min(low, point.foot), Infinity) - 12,
        faced.reduce((high, point) => Math.max(high, point.top), -Infinity) + 12,
        size.row,
      ),
      // each cliff's rock is read from a place of its own, or all would be broken alike
      [[firstX, firstZ]] = outline,
      from = Math.floor(LONGEST * hash2(Math.round(firstX), Math.round(firstZ), STARTS));
    for (const point of points) point.along += from;
    const ends = points.map(point => endsOf(point, land, bare(point.x + point.nx * point.outer, point.z + point.nz * point.outer), whole)),
      runs = roundList(
        ends.map(end => end.run),
        Math.max(1, Math.round(6 / size.column)),
        'mean',
      ); // its scree ends in no teeth
    ends.forEach((end, i) => (end.run = Math.min(runs[i], end.most)));
    const long = points.length * size.column,
      parts = Math.max(1, Math.round(long / form.stretch));
    return Array.from({ length: parts }, (_, part) => {
      const first = Math.floor((part * points.length) / parts),
        last = Math.floor(((part + 1) * points.length) / parts),
        columns = [];
      for (let i = first; i <= last; i++) {
        const k = i % points.length;
        columns.push(layColumn(points[k], ends[k], levels, size.scree, land));
      }
      return columns.some(column => column.laid >= STANDS) ? { columns, turned: rim.turned } : null;
    });
  }
  // The heights of a column with its first row and its last let into what is drawn there, `seen`: the lowered land, or another
  // cliff's face over it.
  function closed({ x, z, nx, nz, kept, out, height }, seen) {
    const heights = height.slice();
    for (const row of kept === -Infinity ? [0, out.length - 1] : [0])
      heights[row] = Math.min(height[row], seen(x + nx * out[row], z + nz * out[row]) - 0.4);
    return heights;
  }
  function layFaces(cliffs, sheet) {
    const { heights } = sheet,
      land = (x, z) => gridTriangleHeight(sheet, heights, x, z);
    let low = Infinity,
      high = -Infinity;
    for (let k = 0; k < heights.length; k += 7) {
      low = Math.min(low, heights[k]);
      high = Math.max(high, heights[k]);
    }
    rock.layBeds(low - 20, high + 20);
    const faces = cliffs.flatMap((line, cliff) => {
      const near = layStretches(line, form.near, sheet, land),
        lighter = layStretches(line, form.lighter, sheet, land);
      return near.flatMap((stretch, part) => {
        if (!stretch) return [];
        return [{ cliff, stretch, light: lighter[part], columns: stretch.columns, points: [], metres: [] }];
      });
    });
    const lowered = lowerUnder(faces, sheet),
      others = otherFaces(faces);
    // every end is found before one is closed, so two faces that end on each other both meet the other's rock
    const ends = faces.map(({ cliff, stretch, light }) => {
      const seen = (x, z) => Math.max(gridTriangleHeight(sheet, lowered, x, z), others(cliff, x, z));
      return [stretch, light].flatMap(size => (size ? size.columns.map(column => [column, closed(column, seen)]) : []));
    });
    for (const [column, heights] of ends.flat()) column.height.set(heights);
    return faces.map(({ stretch, light, columns, points, metres }) => {
      const arrays = faceArrays(stretch, form.grain);
      return { arrays, lighter: light ? faceArrays(light, form.grain) : arrays, columns, points, metres };
    });
  }
  return { layFaces, adopt, heightAt, groundAt, sunkAt, forget };
}
