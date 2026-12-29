/**
 * Columnar rock: a body of basalt as it cools, split into upright columns that stand shoulder to shoulder and break off at
 * different heights. Whatever outline it is given, it comes out as one closed solid: a column's side is laid only where no other
 * column stands against it, and faces that meet share their corners. Several bodies that run into one another, each with its
 * columns leaning its own way, make a mountain. Pure arithmetic, worker-safe.
 *
 * ```js
 * const area = { x0: -8, x1: 8, z0: -8, z1: 8 },
 *   within = (x, y, z) => 7 - Math.hypot(x, z); // above 0 in the rock
 * const { position, normal } = columnRock({ area, y0: 0, y1: 12, within, random: mulberry32(5) });
 * ```
 *
 * @level part
 * @need basalt columns: a cliff or a causeway of six-sided pillars
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { columnCells } from '../stones/column-cells.js';

const hash = createHash(7),
  NEAR_LEVEL = 1.2; // metres: two ends no further apart make one floor

/** Numbers to an entry of a rock's `caps`. */
export const CAP_NUMBERS = 6;

// The lengths of a column that lie within the body, from low to high: looked for every `rise` metres and drawn in on its edges.
function lengthsWithin(within, y0, y1, rise, least, gap) {
  const found = [],
    edge = (a, b, inA) => {
      for (let i = 0; i < 5; i++) {
        const m = (a + b) / 2;
        if (within(m) === inA) a = m;
        else b = m;
      }
      return (a + b) / 2;
    };
  let was = false,
    from = 0;
  for (let y = y0; ; y += rise) {
    const now = y < y1 && within(y);
    if (now !== was) {
      const at = edge(y - rise, y, was);
      if (now) from = at;
      else if (found.length && from - found[found.length - 1][1] < gap) found[found.length - 1][1] = at;
      else found.push([from, at]);
      was = now;
    }
    if (y >= y1) break;
  }
  return found.filter(([a, b]) => b - a >= least);
}

// The part of an area that a body stands over, with room for the columns round its edge: none is laid out where no rock is.
const LOOKS = 16; // across the area each way
function coveredArea({ x0, x1, z0, z1 }, y0, y1, rise, widest, holds) {
  const dx = (x1 - x0) / LOOKS,
    dz = (z1 - z0) / LOOKS,
    found = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i <= LOOKS; i++)
    for (let j = 0; j <= LOOKS; j++) {
      const x = x0 + i * dx,
        z = z0 + j * dz;
      if (x > found.x0 && x < found.x1 && z > found.z0 && z < found.z1) continue;
      for (let y = y0; y <= y1; y += rise)
        if (holds(x, y, z)) {
          found.x0 = Math.min(found.x0, x);
          found.x1 = Math.max(found.x1, x);
          found.z0 = Math.min(found.z0, z);
          found.z1 = Math.max(found.z1, z);
          break;
        }
    }
  if (found.x0 > found.x1) return { x0, x1, z0, z1 }; // finer than the looks: all of it
  const roomX = dx + 3 * widest,
    roomZ = dz + 3 * widest;
  return {
    x0: Math.max(x0, found.x0 - roomX),
    x1: Math.min(x1, found.x1 + roomX),
    z0: Math.max(z0, found.z0 - roomZ),
    z1: Math.min(z1, found.z1 + roomZ),
  };
}

// Only what hangs together with the largest piece is kept, so that no column stands in the air by itself.
function keepOnePiece(cells, spans, touch) {
  const parents = [],
    ids = spans.map(list => list.map(() => parents.push(parents.length) - 1)),
    root = i => {
      while (parents[i] !== i) i = parents[i] = parents[parents[i]];
      return i;
    };
  cells.forEach((cell, i) => {
    if (!cell) return;
    for (const other of cell.sides) {
      if (other < i || !cells[other]) continue;
      spans[i].forEach(([lo, hi], a) => {
        spans[other].forEach(([lo2, hi2], b) => {
          if (Math.min(hi, hi2) - Math.max(lo, lo2) >= touch) parents[root(ids[i][a])] = root(ids[other][b]);
        });
      });
    }
  });
  const lengths = new Map();
  spans.forEach((list, i) => {
    list.forEach(([lo, hi], a) => {
      const r = root(ids[i][a]);
      lengths.set(r, (lengths.get(r) ?? 0) + hi - lo);
    });
  });
  let best = -1,
    most = 0;
  for (const [r, length] of lengths) if (length > most) [best, most] = [r, length];
  return spans.map((list, i) => list.filter((_, a) => root(ids[i][a]) === best));
}

/**
 * Where columns break: along joints that a bundle of them shares, a few metres apart, with a little unevenness from one column
 * to the next. Gives a wall its ledges and steps in place of an even slope.
 * @param {object} [options]
 * @param {number} [options.ledge=6] - Metres between the joints a bundle parts along.
 * @param {number} [options.bundle=14] - Metres across a bundle.
 * @param {number} [options.uneven=0.5] - Metres by which a column's end lies over or under its neighbours'.
 * @param {number} [options.seed=0] - Another number, other breaks.
 * @returns {(x: number, z: number, y: number, isTop: boolean) => number} The height a column that ends at `y` is broken off at.
 */
export function jointedEnds({ ledge = 6, bundle = 14, uneven = 0.5, seed = 0 } = {}) {
  return (x, z, y, isTop) => {
    const i = Math.round(x / bundle + 0.5 * hash(Math.floor(z / bundle), 3, seed)),
      j = Math.round(z / bundle),
      set = ledge * hash(i, j, seed + 5),
      own = hash(Math.round(x * 64), Math.round(z * 64), seed + (isTop ? 11 : 12)) - 0.5;
    return Math.round((y - set) / ledge) * ledge + set + 2 * own * uneven;
  };
}

/**
 * Builds a columnar rock.
 *
 * @param {object} options
 * @param {{ x0: number, x1: number, z0: number, z1: number }} options.area - The ground it covers, across the columns, with room
 *   to spare round it.
 * @param {number} options.y0 - Metres along the columns from where the body is looked for.
 * @param {number} options.y1 - And to where.
 * @param {(x: number, y: number, z: number) => boolean} options.within - Whether a point lies in the body, in the frame that
 *   `place` gives.
 * @param {number | ((x: number, z: number) => number)} [options.spacing=2.4] - Metres from a column's middle to the next.
 * @param {(x: number, y: number, z: number, out: number[]) => void} [options.place] - Where a point of the columns' own frame
 *   (y along them) lies in the body's: a lean, a bend. Straight when left out. It must be smooth and fold nowhere.
 * @param {(x: number, z: number, y: number, isTop: boolean) => number} [options.ends] - Where a column that would end at `y`
 *   breaks off ({@link jointedEnds}).
 * @param {number} [options.rise=2] - Metres between two looks along a column.
 * @param {number} [options.least=3] - Metres: a shorter length of column falls away.
 * @param {number} [options.gap=4] - Metres: a shorter gap in a column is filled.
 * @param {number} [options.drum=5] - Metres between the breaks in a bared column's edges.
 * @param {number} [options.rough=0.07] - How far those edges wander, in spacings.
 * @param {number} [options.chip=0.16] - How much of a broken end is chipped off round its rim, in spacings.
 * @param {number} [options.tilt=0.34] - The steepest slope of a broken end: near 0 for a floor worn level.
 * @param {() => number} options.random - Deterministic random numbers in [0, 1).
 * @returns {{
 *   position: Float32Array, normal: Int8Array, rock: Uint8Array, caps: Float32Array,
 * }} Three corners a triangle, not indexed. `normal` is four numbers a corner (the fourth 0). `rock` is four: across the
 *   column's side, 0 and 255 at its edges (128 on an end); twentieths of a metre along
 *   the column from a whole four metres at or under the face's foot; the column's own chance number; 0 on a side, 128 on an end that looks down, 255 on one that looks up. `caps` lists the ends
 *   that look up, {@link CAP_NUMBERS} each: x, y, z, how wide, how far the rock beside it rises over it, and the share of its
 *   sides where a neighbour ends near its own height.
 */
export function columnRock({
  area,
  y0,
  y1,
  within,
  spacing = 2.4,
  place = (x, y, z, out) => {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  },
  ends = (x, z, y) => y,
  rise = 2,
  least = 3,
  gap = 4,
  drum = 5,
  rough = 0.07,
  chip = 0.16,
  tilt = 0.34,
  random,
}) {
  const placed = [0, 0, 0],
    holds = (x, y, z) => {
      place(x, y, z, placed);
      return within(placed[0], placed[1], placed[2]);
    };
  let widest = typeof spacing === 'number' ? spacing : 0;
  if (!widest)
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++)
        widest = Math.max(widest, spacing(area.x0 + ((area.x1 - area.x0) * i) / 12, area.z0 + ((area.z1 - area.z0) * j) / 12));
  const { cells, corners } = columnCells({ area: coveredArea(area, y0, y1, 2 * rise, widest, holds), spacing, random });
  let spans = cells.map(cell => {
    if (!cell) return [];
    const { x, z } = cell,
      found = lengthsWithin(y => holds(x, y, z), y0, y1, rise, least, gap);
    // broken off at the joints; what the joints leave too short, or run together, is let go or joined
    const broken = [];
    for (const [lo, hi] of found) {
      const a = ends(x, z, lo, false),
        b = ends(x, z, hi, true),
        last = broken[broken.length - 1];
      if (b - a < least) continue;
      if (last && a - last[1] < gap) last[1] = b;
      else broken.push([a, b]);
    }
    return broken;
  });
  spans = keepOnePiece(cells, spans, least / 2);

  // The upright line at each corner of the plan: every height at which something ends or breaks along it, and the point there.
  const lines = [];
  cells.forEach((cell, i) => {
    if (cell) for (const c of cell.corners) (lines[c] ??= []).push(i);
  });
  const points = []; // x, y, z of every point of every line
  const heights = lines.map((around, corner) => {
    const x = corners[2 * corner],
      z = corners[2 * corner + 1],
      size = cells[around[0]].size,
      set = new Set();
    for (const i of around)
      for (const [lo, hi] of spans[i]) {
        set.add(lo);
        set.add(hi);
      }
    const stops = [...set].sort((a, b) => a - b),
      all = [];
    for (let k = 0; k < stops.length; k++) {
      all.push(stops[k]);
      if (k + 1 === stops.length) break;
      const a = stops[k],
        b = stops[k + 1],
        mid = (a + b) / 2;
      let standing = 0;
      for (const i of around) if (spans[i].some(([lo, hi]) => lo < mid && hi > mid)) standing++;
      if (standing === 0 || standing === 3) continue; // open air, or deep in the rock
      const breaks = Math.floor((b - a) / drum);
      for (let n = 1; n <= breaks; n++) all.push(a + ((b - a) * (n + 0.6 * (hash(corner, n, 31) - 0.5))) / (breaks + 1));
    }
    const start = points.length / 3;
    all.forEach((y, k) => {
      const r = rough * size;
      place(x + 2 * r * (hash(corner, k, 41) - 0.5), y, z + 2 * r * (hash(corner, k, 43) - 0.5), placed);
      points.push(placed[0], placed[1], placed[2]);
    });
    return { all, start };
  });

  const position = [],
    normal = [],
    rock = [],
    caps = [];
  // One face, its corners given as [x, y, z, across, along] in a flat list each.
  function face(first, second, third, own, kind) {
    const ux = second[0] - first[0],
      uy = second[1] - first[1],
      uz = second[2] - first[2],
      vx = third[0] - first[0],
      vy = third[1] - first[1],
      vz = third[2] - first[2],
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      length = Math.hypot(nx, ny, nz) || 1;
    // the height within its four metres must not run round between two corners of one face
    const low = Math.floor(Math.min(first[4], second[4], third[4]) / 4) * 4;
    for (const q of [first, second, third]) {
      position.push(q[0], q[1], q[2]);
      normal.push(Math.round((127 * nx) / length), Math.round((127 * ny) / length), Math.round((127 * nz) / length), 0);
      rock.push(q[3], Math.min(255, Math.round((q[4] - low) * 20)), own, kind);
    }
  }
  const linePoint = (c, k, across) => {
    const at = (heights[c].start + k) * 3;
    return [points[at], points[at + 1], points[at + 2], across, heights[c].all[k]];
  };
  // A bared side of a column between two of its corners, over the heights lo to hi.
  function side(left, right, lo, hi, own) {
    const a = heights[left].all,
      b = heights[right].all;
    let i = a.indexOf(lo),
      j = b.indexOf(lo),
      p0 = linePoint(left, i, 0),
      q0 = linePoint(right, j, 255);
    while (a[i] < hi || b[j] < hi) {
      if (b[j] >= hi || (a[i] < hi && a[i + 1] <= b[j + 1])) {
        const next = linePoint(left, ++i, 0);
        face(p0, next, q0, own, 0);
        p0 = next;
      } else {
        const next = linePoint(right, ++j, 255);
        face(p0, next, q0, own, 0);
        q0 = next;
      }
    }
  }
  // A column's broken end: its rim chipped down to the joint, what is left within tilted and uneven.
  function cap(cell, i, y, isTop, own, over, level) {
    const sides = cell.corners.length,
      size = cell.size,
      sign = isTop ? 1 : -1,
      lean = hash(i, 1, 51) * TAU,
      steep = tilt * hash(i, 2, 52) ** 2,
      kind = isTop ? 255 : 128,
      rim = cell.corners.map(c => linePoint(c, heights[c].all.indexOf(y), 128)),
      inner = cell.corners.map((c, k) => {
        const dx = corners[2 * c] - cell.x,
          dz = corners[2 * c + 1] - cell.z,
          keep = 1 - chip * (0.55 + 1.6 * hash(i, k, 53)),
          up = chip * (0.3 + 0.8 * hash(i, k, 54)) + steep * (1 + (dx * Math.cos(lean) + dz * Math.sin(lean)) / size);
        place(cell.x + dx * keep, y + sign * up * size * 0.6, cell.z + dz * keep, placed);
        return [placed[0], placed[1], placed[2], 128, y];
      });
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      if (isTop) {
        face(rim[k], inner[k], rim[n], own, kind);
        face(rim[n], inner[k], inner[n], own, kind);
        if (k > 1) face(inner[0], inner[k], inner[k - 1], own, kind);
      } else {
        face(rim[k], rim[n], inner[k], own, kind);
        face(rim[n], inner[n], inner[k], own, kind);
        if (k > 1) face(inner[0], inner[k - 1], inner[k], own, kind);
      }
    }
    if (isTop) {
      let x = 0,
        h = 0,
        z = 0;
      for (const q of inner) {
        x += q[0] / sides;
        h += q[1] / sides;
        z += q[2] / sides;
      }
      caps.push(x, h, z, size, over, level);
    }
  }
  cells.forEach((cell, i) => {
    if (!cell || !spans[i].length) return;
    const own = Math.floor(256 * hash(i, 0, 61));
    for (const [low, high] of spans[i]) {
      let over = 0,
        level = 0;
      cell.sides.forEach((other, k) => {
        const left = cell.corners[k],
          right = cell.corners[(k + 1) % cell.corners.length];
        let from = low;
        for (const [lo2, hi2] of spans[other]) {
          if (hi2 <= from) continue;
          if (lo2 >= high) break;
          if (lo2 > from) side(left, right, from, lo2, own);
          if (lo2 < high && hi2 > high) over = Math.max(over, hi2 - high);
          from = Math.max(from, hi2);
        }
        if (from < high) side(left, right, from, high, own);
        if (spans[other].some(end => Math.abs(end[1] - high) < NEAR_LEVEL)) level++;
      });
      cap(cell, i, low, false, own, 0, 0);
      cap(cell, i, high, true, own, over, level / cell.sides.length);
    }
  });
  return {
    position: Float32Array.from(position),
    normal: Int8Array.from(normal),
    rock: Uint8Array.from(rock),
    caps: Float32Array.from(caps),
  };
}

/**
 * Makes several bodies that run into one another one: what lies deeper in their common rock than `depth` is dropped, as nobody
 * can see it, and the rest is laid end to end.
 * @param {Array<ReturnType<typeof columnRock>>} parts
 * @param {(x: number, y: number, z: number) => number} distance - Metres to the face of all of them together, under 0 within
 *   (`bakeSolidField` in `motion/solids/solid-field.js`, given all their faces).
 * @param {number} [depth=4] - Metres. More than the distance's own error, or an edge of what is dropped comes to light.
 * @returns {ReturnType<typeof columnRock>}
 */
export function joinRocks(parts, distance, depth = 4) {
  const faces = parts.map(({ position }) => {
      const kept = [];
      for (let i = 0; i < position.length; i += 9) {
        let buried = true;
        for (let k = 0; k < 9 && buried; k += 3) buried = distance(position[i + k], position[i + k + 1], position[i + k + 2]) < -depth;
        if (!buried) kept.push(i / 9);
      }
      return kept;
    }),
    count = faces.reduce((sum, kept) => sum + kept.length, 0),
    out = { position: new Float32Array(count * 9), normal: new Int8Array(count * 12), rock: new Uint8Array(count * 12) },
    caps = [];
  let at = 0;
  parts.forEach((part, n) => {
    for (const face of faces[n]) {
      out.position.set(part.position.subarray(face * 9, face * 9 + 9), at * 9);
      out.normal.set(part.normal.subarray(face * 12, face * 12 + 12), at * 12);
      out.rock.set(part.rock.subarray(face * 12, face * 12 + 12), at * 12);
      at++;
    }
    for (let i = 0; i < part.caps.length; i += CAP_NUMBERS)
      if (distance(part.caps[i], part.caps[i + 1] + 1, part.caps[i + 2]) > 0) caps.push(...part.caps.subarray(i, i + CAP_NUMBERS));
  });
  return { ...out, caps: Float32Array.from(caps) };
}
