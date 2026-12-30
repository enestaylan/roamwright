/**
 * What hangs under a floor or a roof: boards with open joints, their grain along the eaves of the slope over them or along a line, and beams, straight, bent or
 * closed to a ring, that rise with it. A room tells them in its `ceiling`, a sloped roof under its eaves in `under`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layBeams, layBoards } from 'roamwright/geometry/premises/hung-ceiling.js';
 *
 * const faces = new CityFaces(),
 *   at = () => 3.2, // how high the ceiling is over a place
 *   room = [[-4, -3], [-4, 3], [4, 3], [4, -3]];
 * layBoards(faces, [{ piece: room, at }], { wide: 0.28, colour: 0x8a4a2c });
 * layBeams(faces, [{ line: [[-4, 0], [4, 0]], wide: 0.4, deep: 0.3 }], at);
 * ```
 *
 * @level part
 * @need a ceiling of wooden boards, a slatted ceiling, white beams under a sloping ceiling, a ring beam over columns
 * @module
 */
import { convexParts, cutBy, splitByLine } from '../../math/plane/polygon-cut.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layTruss } from '../towns/lattice-truss.js';
import { lay } from './level-faces.js';

/** What boards have that says nothing of it, metres; `behind` is the colour seen through their joints, `leave` what they leave free, `along` the way they run under a level ceiling. */
export const BOARDS = Object.freeze({
  ...{ wide: 0.28, gap: 0.022, drop: 0.03, long: 2.4, surface: 'wood', colour: 0x8a4e30, wear: 0.15, seed: 3 },
  ...{ behind: 0x17110d, leave: Object.freeze([]), along: Object.freeze([1, 0]) },
});

/** What a beam has that says nothing of it, metres; `closed` leads its end back to its beginning, `lift` raises its top over the ceiling. A `lattice` takes the tube and bay sizes of `layTruss`. */
export const BEAM = Object.freeze({
  wide: 0.3,
  deep: 0.3,
  surface: 'paint',
  colour: 0xefece4,
  wear: 0.06,
  closed: false,
  lift: 0.02,
  lattice: null,
});

const PLANK = 0.13, // metres of one board of the stuff `wood`: each board here is one of them, whatever its breadth
  FIELD = 1.6, // metres: no beam's face is longer, for each corner carries light
  LEVEL_FRAME = wallFrame([0, 0], [1, 0], 0).frame;

const use = (faces, { surface, colour, wear, seed = 0 }) => faces.use(SURFACE[surface], C(colour), wear, seed);

function told(words, all, what) {
  const unknown = Object.keys(words).find(word => !(word in all) && word !== 'line');
  if (unknown) throw new TypeError(`${what} has no word "${unknown}". It has ${Object.keys(all).join(', ')}.`);
  return { ...all, ...words };
}

/**
 * Lays boards under a ceiling.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ piece: number[][], at: (x: number, z: number) => number, plane?: { a: number, b: number } | null }[]} pieces Convex, with how high the ceiling is there; of a slope its `plane`, as
 *   `ceilingUnder` gives it.
 * @param {object} words {@link BOARDS}
 */
export function layBoards(faces, pieces, words) {
  const { wide, gap, drop, long, behind, leave, along, ...stuff } = told(words, BOARDS, 'A ceiling of boards'),
    free = leave.flatMap(outline => convexParts(outline)),
    step = wide + gap;
  faces.place(LEVEL_FRAME, OPEN_SKY);
  for (const { piece, at, plane } of pieces) {
    const steep = plane ? Math.hypot(plane.a, plane.b) : 0,
      size = Math.hypot(...along),
      [rx, rz] = steep > 1e-3 ? [-plane.b / steep, plane.a / steep] : [along[0] / size, along[1] / size], // the way they run
      [sx, sz] = [-rz, rx], // and across them
      parts = free.reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), [piece]),
      cutAt = (list, s, [dx, dz]) =>
        list.reduce(
          ([below, over], part) => {
            // what lies to the left of the line lies below it
            const { left, right } = splitByLine(part, [dx * s, dz * s], [dx * s + dz, dz * s - dx]),
              isBelow = half => half.reduce((sum, [x, z]) => sum + x * dx + z * dz - s, 0) < 0;
            for (const half of [left, right]) if (half) (isBelow(half) ? below : over).push(half);
            return [below, over];
          },
          [[], []],
        );
    if (behind !== null) {
      faces.use(SURFACE.paint, C(behind), 0, 0);
      for (const part of parts) lay(faces, part, (x, z) => at(x, z) - 0.002, -1);
    }
    const across = parts.flat().map(([x, z]) => x * sx + z * sz);
    let left = parts;
    for (let k = Math.floor(Math.min(...across) / step); left.length && k * step < Math.max(...across); k++) {
      const [, from] = cutAt(left, k * step, [sx, sz]),
        [board, rest] = cutAt(from, k * step + wide, [sx, sz]);
      left = rest;
      use(faces, stuff);
      for (const each of board) layBoard(faces, each, { at, k, wide, drop, long, way: [rx, rz], across: [sx, sz], start: k * step });
    }
  }
}

// One board: its underside in lengths, and its two long edges.
function layBoard(faces, piece, { at, k, wide, drop, long, way: [rx, rz], across: [sx, sz], start }) {
  const run = piece.map(([x, z]) => x * rx + z * rz),
    [from, to] = [Math.min(...run), Math.max(...run)],
    many = Math.max(1, Math.ceil((to - from) / long)),
    onIt = (x, z) => [
      (k + 0.04 + 0.92 * Math.max(0, Math.min(1, (x * sx + z * sz - start) / wide))) * PLANK,
      x * rx + z * rz + ((k * 7.13) % 5),
    ];
  let left = piece;
  for (let i = 1; i <= many && left; i++) {
    let here = left;
    if (i < many) {
      const s = from + ((to - from) * i) / many,
        halves = splitByLine(left, [rx * s, rz * s], [rx * s + rz, rz * s - rx]),
        isBefore = half => half && half.reduce((sum, [x, z]) => sum + x * rx + z * rz - s, 0) < 0;
      [here, left] = isBefore(halves.left) ? [halves.left, halves.right] : [halves.right, halves.left];
    }
    if (!here) continue;
    const corners = [...here].reverse();
    for (let j = 1; j + 1 < corners.length; j += 2) {
      const first = faces.claim(),
        four = [corners[0], corners[j], corners[Math.min(j + 2, corners.length - 1)], corners[j + 1]];
      four.forEach(([x, z], n) => faces.corner(first + n, [x, at(x, z) - drop, z], [0, -1, 0], onIt(x, z), [0, 1]));
    }
  }
  piece.forEach((a, i) => {
    const b = piece[(i + 1) % piece.length],
      side = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (side < 0.02 || Math.abs(((b[0] - a[0]) * rx + (b[1] - a[1]) * rz) / side) < 0.999) return;
    const normal = [-(b[1] - a[1]) / side, 0, (b[0] - a[0]) / side],
      first = faces.claim();
    [[a, drop], [b, drop], [a, 0], [b, 0]].forEach(([[x, z], down], n) => faces.corner(first + n, [x, at(x, z) - down, z], normal, onIt(x, z), [0, 1])); // prettier-ignore
  });
}

/**
 * Hangs beams under a ceiling.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object[]} beams Each its `line`, `[[x, z], ...]`, and the words of {@link BEAM}.
 * @param {(x: number, z: number) => number} at How high the ceiling is over a place.
 */
export function layBeams(faces, beams, at) {
  for (const words of beams) {
    const { line, wide, deep, closed, lift, lattice, ...stuff } = told(words, BEAM, 'A beam');
    if (lattice) {
      const path = line.map(([x, z]) => [x, at(x, z) + lift, z]);
      if (closed) path.push(path[0]);
      layTruss(faces, { wide, deep, steel: stuff, ...lattice, line: path });
      continue;
    }
    faces.place(LEVEL_FRAME, OPEN_SKY);
    const points = halved(line, closed),
      count = points.length,
      ways = points.map((point, i) => {
        const next = points[(i + 1) % count],
          size = Math.hypot(next[0] - point[0], next[1] - point[1]) || 1;
        return [(next[0] - point[0]) / size, (next[1] - point[1]) / size];
      }),
      // its two edges at a point, mitred between what comes and what goes
      edges = points.map(([x, z], i) => {
        const after = !closed && i === count - 1 ? ways[i - 1] : ways[i],
          before = !closed && !i ? ways[0] : ways.at(i - 1),
          [nx, nz] = [-before[1] - after[1], before[0] + after[0]],
          reach = (wide / 2) * (2 / (nx * nx + nz * nz)) * Math.hypot(nx, nz),
          unit = Math.hypot(nx, nz),
          y = at(x, z);
        return [1, -1].map(side => [x + (nx / unit) * reach * side, y, z + (nz / unit) * reach * side]);
      });
    use(faces, stuff);
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const [[rightStart, leftStart], [rightEnd, leftEnd]] = [edges[i], edges[(i + 1) % count]],
        [wx, wz] = ways[i],
        size = Math.hypot(points[(i + 1) % count][0] - points[i][0], points[(i + 1) % count][1] - points[i][1]),
        low = ([x, y, z]) => [x, y - deep, z],
        top = ([x, y, z]) => [x, y + lift, z],
        quad = (corners, normal, along) => {
          const first = faces.claim();
          corners.forEach((corner, n) => faces.corner(first + n, corner, normal, along[n], [0, 1]));
        };
      quad([low(rightEnd), low(rightStart), low(leftEnd), low(leftStart)], [0, -1, 0], [[size, 0], [0, 0], [size, wide], [0, wide]]); // prettier-ignore
      quad([low(rightStart), low(rightEnd), top(rightStart), top(rightEnd)], [-wz, 0, wx], [[0, 0], [size, 0], [0, deep], [size, deep]]); // prettier-ignore
      quad([low(leftEnd), low(leftStart), top(leftEnd), top(leftStart)], [wz, 0, -wx], [[size, 0], [0, 0], [size, deep], [0, deep]]); // prettier-ignore
    }
    if (closed) continue;
    for (const [[right, left], [wx, wz], isEnd] of [
      [edges[0], ways[0], false],
      [edges[count - 1], ways[count - 2], true],
    ]) {
      const [a, b] = isEnd ? [right, left] : [left, right],
        first = faces.claim();
      [[a, -deep], [b, -deep], [a, lift], [b, lift]].forEach(([[x, y, z], up], n) => faces.corner(first + n, [x, y + up, z], isEnd ? [wx, 0, wz] : [-wx, 0, -wz], [n % 2 ? wide : 0, up], [0, 1])); // prettier-ignore
    }
  }
}

// A line with a point more wherever two of it lie far apart.
function halved(line, closed) {
  const found = [];
  line.forEach((point, i) => {
    found.push(point);
    if (!closed && i === line.length - 1) return;
    const next = line[(i + 1) % line.length],
      many = Math.ceil(Math.hypot(next[0] - point[0], next[1] - point[1]) / FIELD);
    for (let k = 1; k < many; k++) found.push([0, 1].map(axis => point[axis] + ((next[axis] - point[axis]) * k) / many));
  });
  return found;
}
