/**
 * Finds which sides of four-cornered faces are outward edges of the thing they build: the corner of a wall, the nose of a step, a kerb, the arris of
 * a beam. The light can then wear them round (`rendering/materials/worn-edges.js`) without a single vertex more.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.slab([0, 2], [0, 0.4], [0, 0.5]);
 * wornSides(faces.position, faces.faces); // of each corner: LEVEL_SIDE and UPRIGHT_SIDE, added together
 * ```
 *
 * A face's corners go as `fillQuadIndices` draws them: 0 and 1 along its foot, 2 over 0, 3 over 1. Worker-safe.
 *
 * @need the exposed edges of adjoining four-cornered faces
 * @level matter
 * @module
 */
import { letGo } from '../../math/numbers/array-room.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

/** What a corner says of the two sides of its face that end there, added together: its foot or head is an edge, or its left or right one is. */
export const LEVEL_SIDE = 1,
  UPRIGHT_SIDE = 2;

// The two corners of each side of a face: its foot, its head, its left and its right.
const FROM = [0, 2, 0, 1],
  TO = [1, 3, 2, 3],
  AS_ONE = 0.985, // two faces whose ways differ by less (10 degrees) are one face, cut in two
  COVERED = 0.6, // the share of a side that another face must meet it along
  SMOOTH = 0.94, // two faces whose lights differ by less (20 degrees) are lit as one round thing
  APART = 0.02, // metres between two lines that are looked for apart
  GAP = 0.004, // metres between two sides that do not meet: the joint between two boards of a door
  TURNS = 128, // steps of a line's direction that are told apart
  SHORTEST = 0.01; // metres: a shorter side has no edge anyone sees

/**
 * Marks the outward edges. Two faces need not share corners: the side of a wall that is cut in ten round its windows is an edge along all of them. Where
 * a wall goes on beyond a side, cut only for its making, there is none.
 *
 * @param {ArrayLike<number>} position Three numbers a corner, metres, four corners a face.
 * @param {number} [faces] How many faces.
 * @param {object} [options]
 * @param {number} [options.sharp=55] From how many degrees two faces make an edge: less is a round thing's own, or a bend.
 * @param {ArrayLike<number>} [options.normal] The normals it is lit by, three or four numbers a corner: two faces lit as one round thing have no edge.
 * @param {(face: number) => boolean} [options.takes] Which faces have edges to wear, all if not said.
 * @returns {Uint8Array} One number for each corner.
 */
export function wornSides(position, faces, options) {
  return atOnce(wornSidesWork(position, faces, options));
}

/**
 * Match sides across the entire mesh even when a frame is drawn between two groups of faces.
 * @param {ArrayLike<number>} position Three coordinates per corner.
 * @param {number} [faces] Number of four-cornered faces.
 * @param {Parameters<typeof wornSides>[2]} [options] Edge rules as for {@link wornSides}.
 * @returns {Generator<void, Uint8Array>} Work returning the corner marks.
 */
export function* wornSidesWork(position, faces = position.length / 12, { sharp = 55, normal, takes = () => true } = {}) {
  const marks = new Uint8Array(faces * 4),
    way = new Float32Array(faces * 3),
    middle = new Float32Array(faces * 3),
    blunt = Math.cos((sharp * Math.PI) / 180),
    // of each side: where it begins along its line and how long it is, how much of it others meet and run on from, and the next side on its line
    begins = new Float32Array(faces * 4),
    longs = new Float32Array(faces * 4),
    met = new Float32Array(faces * 4),
    runs = new Float32Array(faces * 4),
    next = new Int32Array(faces * 4),
    names = new Int32Array(faces * 4),
    slots = 2 ** Math.ceil(Math.log2(faces * 8 + 2)),
    lines = new Int32Array(slots), // a line's first side, counted from one
    [X, Y, Z] = position, // near by, so that a line's place is told finely
    corner = new Float64Array(12),
    heading = new Float64Array(3);
  for (let face = 0; face < faces; face++) {
    if (face && face % 512 === 0) yield;
    if (!takes(face)) continue;
    for (let k = 0; k < 12; k += 3) {
      corner[k] = position[face * 12 + k] - X;
      corner[k + 1] = position[face * 12 + k + 1] - Y;
      corner[k + 2] = position[face * 12 + k + 2] - Z;
    }
    // the ways across its two diagonals: right for one that is not quite level too
    const ax = corner[9] - corner[0], ay = corner[10] - corner[1], az = corner[11] - corner[2],
      bx = corner[6] - corner[3], by = corner[7] - corner[4], bz = corner[8] - corner[5],
      nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx,
      twice = Math.sqrt(nx * nx + ny * ny + nz * nz),
      own = face * 3; // prettier-ignore
    if (twice < 1e-8) continue;
    way[own] = nx / twice;
    way[own + 1] = ny / twice;
    way[own + 2] = nz / twice;
    for (let k = 0; k < 3; k++) middle[own + k] = (corner[k] + corner[k + 3] + corner[k + 6] + corner[k + 9]) / 4;
    for (let side = 0; side < 4; side++) {
      const from = FROM[side] * 3,
        to = TO[side] * 3;
      for (let k = 0; k < 3; k++) heading[k] = corner[to + k] - corner[from + k];
      const long = Math.sqrt(heading[0] * heading[0] + heading[1] * heading[1] + heading[2] * heading[2]),
        least = long * 0.05;
      if (long < SHORTEST) continue;
      // both ways along a line are one: the first number that is not nought is positive
      const lead = Math.abs(heading[0]) > least ? heading[0] : Math.abs(heading[1]) > least ? heading[1] : heading[2],
        sign = (lead < 0 ? -1 : 1) / long;
      let along = 0,
        name = 17,
        slot = 5381;
      for (let k = 0; k < 3; k++) {
        heading[k] *= sign;
        along += corner[from + k] * heading[k];
      }
      for (let k = 0; k < 6; k++) {
        const step = k < 3 ? Math.round((corner[from + k] - heading[k] * along) / APART) : Math.round(heading[k - 3] * TURNS);
        name = Math.imul(name ^ step, 0x01000193);
        slot = (Math.imul(slot, 33) + step) | 0;
      }
      const at = face * 4 + side;
      begins[at] = lead < 0 ? along - long : along;
      longs[at] = long;
      names[at] = name;
      slot = Math.imul(slot ^ (slot >>> 15), 0x2c1b3c6d) >>> 0;
      for (slot &= slots - 1; lines[slot] && names[lines[slot] - 1] !== name; ) slot = (slot + 1) & (slots - 1);
      next[at] = lines[slot];
      lines[slot] = at + 1;
    }
  }
  // how far the middle of face `b` lies before face `a`
  const before = (a, b) =>
      way[a] * (middle[b] - middle[a]) + way[a + 1] * (middle[b + 1] - middle[a + 1]) + way[a + 2] * (middle[b + 2] - middle[a + 2]),
    lights = normal ? normal.length / (faces * 4) : 0,
    light = (at, k) => normal[((at & ~3) + FROM[at & 3]) * lights + k] + normal[((at & ~3) + TO[at & 3]) * lights + k],
    // whether two faces are lit as one along a side of each: how the light lies at the middle of the side
    asOne = (a, b) => {
      let both = 0,
        first = 0,
        second = 0;
      for (let k = 0; k < 3; k++) {
        const one = light(a, k),
          other = light(b, k);
        both += one * other;
        first += one * one;
        second += other * other;
      }
      return both > SMOOTH * Math.sqrt(first * second);
    },
    // whether two sides lie on one line, not a joint apart: how far one's end is from the other's line
    isOneLine = (a, b) => {
      const start = (a & ~3) + FROM[a & 3],
        point = (b & ~3) + FROM[b & 3];
      let along = 0,
        away = 0;
      for (let k = 0; k < 3; k++) {
        const step = position[point * 3 + k] - position[start * 3 + k];
        along += (step * (position[((a & ~3) + TO[a & 3]) * 3 + k] - position[start * 3 + k])) / longs[a];
        away += step * step;
      }
      return away - along * along < GAP * GAP;
    },
    line = [];
  for (let slot = 0; slot < slots; slot++) {
    if (slot && slot % 4096 === 0) yield;
    if (!lines[slot] || !next[lines[slot] - 1]) continue; // nobody lies on it, or one alone
    line.length = 0;
    for (let at = lines[slot]; at; at = next[at - 1]) line.push(at - 1);
    line.sort((a, b) => begins[a] - begins[b]);
    for (let i = 0; i < line.length; i++) {
      const a = line[i],
        A = (a >> 2) * 3,
        ends = begins[a] + longs[a];
      for (let j = i + 1; j < line.length && begins[line[j]] < ends; j++) {
        const b = line[j],
          B = (b >> 2) * 3,
          shared = Math.min(ends, begins[b] + longs[b]) - begins[b],
          facing = way[A] * way[B] + way[A + 1] * way[B + 1] + way[A + 2] * way[B + 2],
          sum = facing > AS_ONE ? runs : facing < blunt && before(A, B) < -1e-4 && before(B, A) < -1e-4 ? met : null;
        if (!sum || A === B || !isOneLine(a, b) || (sum === met && lights && asOne(a, b))) continue;
        sum[a] += shared;
        sum[b] += shared;
      }
    }
    for (const at of line) {
      if (met[at] - runs[at] < longs[at] * COVERED) continue;
      const side = at & 3,
        face = at - side,
        mark = side < 2 ? LEVEL_SIDE : UPRIGHT_SIDE;
      marks[face + FROM[side]] |= mark;
      marks[face + TO[side]] |= mark;
    }
  }
  letGo(way, middle, begins, longs, met, runs, next, names, lines);
  return marks;
}
