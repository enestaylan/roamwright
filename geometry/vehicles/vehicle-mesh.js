/**
 * What the triangles of a vehicle are gathered in, and what a face of one can be. Worker-safe.
 *
 * @level matter
 * @module
 */

/** What a face of a vehicle is, for its material (`rendering/vehicles/vehicle-material.js`). */
export const VEHICLE_FACE = Object.freeze({
  // the outside
  paint: 0,
  second: 1, // a bus's lower band, a lorry's box
  gloss: 2, // black and polished: the pillars between two windows
  trim: 3, // unpainted plastic
  dark: 4, // the underside and what lies in shadow behind an opening
  rubber: 5,
  rim: 6,
  bright: 7, // chrome
  mirror: 8,
  mesh: 9, // a grille
  plate: 10,
  steel: 11, // a brake's disc
  // lamps, seen from outside in one piece
  headlamp: 12,
  taillamp: 13,
  // lamps, their parts
  bowl: 14,
  beam: 15,
  daylight: 16,
  turn: 17,
  tail: 18,
  brake: 19,
  reverse: 20,
  // panes, seen from outside in one piece
  pane: 21,
  // the inside
  cloth: 22,
  board: 23, // the dashboard and the wheel
  dial: 24,
  sign: 25, // a lit sign: a bus's line, a taxi's roof
  // panes and lenses one sees through, a mesh of their own
  window: 40,
  lens: 41,
  redLens: 42,
});

/** Pieces round a wheel by level of detail: near, middle, far and farthest. */
export const VEHICLE_LEVELS = Object.freeze([{ round: 32 }, { round: 18 }, { round: 8 }, { round: 6 }, { round: 6 }].map(Object.freeze));

/** Whose number a plate carries, as the first number of its corners' marks: its owner's, or that of a car for hire, which its roof says too. */
export const VEHICLE_PLATE = Object.freeze({ own: 9, hired: 10 });

/** What a sign says, as the first number of its corners' marks: nothing, a taxi's word, or a line and where it goes. */
export const VEHICLE_SIGN = Object.freeze({ blank: 9, taxi: 10, line: 11 });

const NO_MARK = [9, 0, 0],
  OPEN_MARK = [9, 1, 0], // no lamp of the vehicle's is over it
  PAINTED = [VEHICLE_FACE.paint, VEHICLE_FACE.second, VEHICLE_FACE.gloss];

// A place, or a direction, of one frame in another: `e` are a Matrix4's elements.
const placed = (e, [x, y, z]) => [
    e[0] * x + e[4] * y + e[8] * z + e[12],
    e[1] * x + e[5] * y + e[9] * z + e[13],
    e[2] * x + e[6] * y + e[10] * z + e[14],
  ],
  length = (e, i) => Math.hypot(e[i], e[i + 1], e[i + 2]);

// A way out of a surface: a frame that stretches turns it the other way round.
function facing(e, [x, y, z]) {
  const [a, b, c] = [x / length(e, 0) ** 2, y / length(e, 4) ** 2, z / length(e, 8) ** 2],
    out = [e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c],
    long = Math.hypot(...out) || 1;
  return out.map(v => v / long);
}

/**
 * Collects the triangles of a vehicle: places, smooth normals and what each corner belongs to. What is written while its `frame` is a
 * Matrix4 comes to lie in that frame, and in the vehicle's own while it is null; what is written while it is `open` stands under the sky, where
 * the lamps inside a bus do not reach by night.
 */
export class VehicleMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.face = [];
    this.wheel = [];
    this.mark = [];
    this.index = [];
    this.axle = [0, 0, 0];
    this.frame = null;
    this.open = false;
  }

  /**
   * How many corners there are.
   * @returns {number}
   */
  get count() {
    return this.face.length;
  }

  /**
   * Adds a corner.
   * @param {number[]} at `[x, y, z]`, metres.
   * @param {number[]} normal Its way out, of length one.
   * @param {number} face One of {@link VEHICLE_FACE}.
   * @param {number[]} [mark] `[metres to the nearest gap between two panels, across, up]`; the last two are the place on a plate, a
   *   lamp or a tyre; on paint, where the axles are (`parts`).
   * @returns {number} Its number.
   */
  corner(at, normal, face, mark = this.open ? OPEN_MARK : NO_MARK) {
    if (this.frame) [at, normal] = [placed(this.frame.elements, at), facing(this.frame.elements, normal)];
    this.position.push(at[0], at[1], at[2]);
    this.normal.push(normal[0], normal[1], normal[2]);
    this.face.push(face);
    this.wheel.push(this.axle[0], this.axle[1], this.axle[2]);
    this.mark.push(mark[0], mark[1], mark[2]);
    return this.face.length - 1;
  }

  /**
   * Adds a grid of corners, `rows` of equally many places each, as faces to the outside, with smooth normals of its own.
   * @param {number[][][]} rows Rows of places.
   * @param {(row: number, column: number) => number} faceOf What the face after that row and column is.
   * @param {boolean} [flip=false] Turns its faces about.
   * @param {boolean} [round=false] Its last column joins its first.
   * @param {(row: number, column: number) => number[]} [markOf] A corner's mark, as {@link VehicleMesh#corner} takes it.
   */
  grid(rows, faceOf, flip = false, round = false, markOf = undefined) {
    const normals = gridNormals(rows, flip, round),
      kept = new Map(),
      columns = rows[0].length;
    const at = (i, j, face) => {
      const key = (i * columns + j) * 64 + face;
      if (!kept.has(key)) kept.set(key, this.corner(rows[i][j], normals[i][j], face, markOf?.(i, j)));
      return kept.get(key);
    };
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < columns; j++) {
        const face = faceOf(i, j),
          [a, b, c, d] = [at(i, j, face), at(i, j + 1, face), at(i + 1, j, face), at(i + 1, j + 1, face)];
        if (flip) this.index.push(a, b, c, b, d, c);
        else this.index.push(a, c, b, b, c, d);
      }
  }

  /**
   * Writes a part where its joint is. What only stands elsewhere is told its place; what is turned as well is written in the joint's frame.
   * @param {import('three').Matrix4 | null} at The joint's frame; the vehicle's own if null.
   * @param {(place: number[]) => void} write Writes it about that place, `[x, y, z]`, metres.
   * @returns {void}
   */
  at(at, write) {
    const e = at?.elements,
      before = this.frame;
    if (!e) return write([0, 0, 0]);
    if (e[0] === 1 && e[5] === 1 && e[10] === 1) return write([e[12], e[13], e[14]]);
    this.frame = before ? before.clone().multiply(at) : at;
    write([0, 0, 0]);
    this.frame = before;
  }

  /**
   * The arrays, for a geometry.
   * @returns {{ position: Float32Array, normal: Float32Array, face: Uint8Array, wheel: Float32Array, mark: Float32Array, index: Uint16Array | Uint32Array,
   *   triangles: number }} Three numbers a corner for `position`, `normal`, `wheel` and `mark`, one for `face`.
   */
  parts() {
    return {
      position: new Float32Array(this.position),
      normal: new Float32Array(this.normal),
      face: new Uint8Array(this.face),
      wheel: new Float32Array(this.wheel),
      mark: paintKnowsWheels(this),
      index: this.count > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index),
      triangles: this.index.length / 3,
    };
  }
}

// Dirt lies on the paint round the wheels: a painted corner whose mark has no place on it is told where the foremost axle and the last are, metres.
function paintKnowsWheels({ face, wheel, mark }) {
  const marks = new Float32Array(mark),
    axles = wheel.filter((_, i) => i % 3 === 0 && wheel[i + 1] > 0);
  if (!axles.length) return marks;
  const [last, first] = axles.reduce(([least, most], z) => [Math.min(least, z), Math.max(most, z)], [Infinity, -Infinity]);
  face.forEach((of, i) => {
    if (!PAINTED.includes(of) || marks[i * 3 + 1] || marks[i * 3 + 2]) return;
    marks[i * 3 + 1] = first;
    marks[i * 3 + 2] = last;
  });
  return marks;
}

function gridNormals(rows, flip, round) {
  const [count, columns] = [rows.length, rows[0].length],
    sums = rows.map(row => row.map(() => [0, 0, 0]));
  for (let i = 0; i + 1 < count; i++)
    for (let j = 0; j + 1 < columns; j++) {
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]],
        p = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
        q = [b[0] - c[0], b[1] - c[1], b[2] - c[2]],
        way = flip ? -1 : 1,
        out = [(p[1] * q[2] - p[2] * q[1]) * way, (p[2] * q[0] - p[0] * q[2]) * way, (p[0] * q[1] - p[1] * q[0]) * way];
      for (const sum of [sums[i][j], sums[i][j + 1], sums[i + 1][j], sums[i + 1][j + 1]]) for (let k = 0; k < 3; k++) sum[k] += out[k];
    }
  if (round)
    for (const row of sums) {
      const joined = row[0].map((v, k) => v + row[columns - 1][k]);
      ((row[0] = joined), (row[columns - 1] = joined));
    }
  return sums.map(row =>
    row.map(sum => {
      const long = Math.hypot(...sum) || 1;
      return sum.map(v => v / long);
    }),
  );
}
