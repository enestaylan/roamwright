/**
 * The visible surface of one cell of laid ground, after cutting it into areas. Match corners on sloping land before triangulating each piece.
 * Worker-safe. See layGround in laid-ground.js for a complete example.
 *
 * @level matter
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { joinedPiece } from '../../math/plane/polygon-cut.js';

/** Metres the four corners of a square of the land may lie off one plane before it is laid in two halves and its pieces are fitted to each other. */
export const CROOKED = 0.02;

const SLOPE = 0.5, // metres either side at which the lie of the ground is read
  MET = 1e-3; // metres within which a corner lies on another piece's side

// Whether the triangle of a first corner with the ends of two others lies the other way round than they do.
const spanOf = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
  isFolded = (o, a, b, c) => spanOf(o, a, c) * (spanOf(o, a, b) + spanOf(o, b, c)) < 0;

// Where a point lies in its stuff's pattern, metres; `near` is a corner of the same piece, for a pattern that runs round a place to count its turns from.
function patternOf({ turn = 0, about }, lies, near) {
  if (about) {
    const [x0, z0, reach] = about,
      first = Math.atan2(near[1] - z0, near[0] - x0);
    return (x, z) => {
      const past = Math.atan2(z - z0, x - x0) - first;
      return [(first + Math.atan2(Math.sin(past), Math.cos(past))) * reach, Math.hypot(x - x0, z - z0)];
    };
  }
  const [sin, cos] = [Math.sin(lies?.turn ?? turn), Math.cos(lies?.turn ?? turn)],
    [x0, z0] = lies?.at ?? [0, 0],
    along = lies?.along ?? 0;
  return (x, z) => [(x - x0) * cos + (z - z0) * sin, along + (z - z0) * cos - (x - x0) * sin];
}

/**
 * What was cut by lines under it that one never sees, as few pieces: those of one area that share a side go together. All lie in one plane.
 *
 * @param {{ part: number[][], area: object | null, lies?: object | null }[]} laid Convex pieces, of a square of the land or of one of its halves.
 * @returns {{ part: number[][], area: object | null, lies?: object | null }[]} The same ground.
 */
export function joinPieces(laid) {
  const pieces = [...laid];
  for (let i = 0; i < pieces.length; i++)
    for (let k = i + 1; k < pieces.length; k++) {
      if (pieces[i].area !== pieces[k].area || pieces[i].lies !== pieces[k].lies) continue;
      const part = joinedPiece(pieces[i].part, pieces[k].part);
      if (!part) continue;
      pieces[i] = { ...pieces[i], part };
      pieces.splice(k, 1);
      k = i; // whatever it touches now
    }
  return pieces;
}

/**
 * Prepare a surface builder once for all the cells in a patch.
 *
 * @param {object} options
 * @param {object} options.base Surface and colour wherever no area was laid.
 * @param {number} options.cell Side of a square in metres.
 * @param {object} [options.cover] Wear in the grass from createNaturalCover, and the colour of whatever grass is `covered`.
 * @param {(x: number, z: number) => number} options.drawnLand Height of the sampled surface.
 * @param {(area: object, x: number, z: number) => number} options.heightOf Height including the area's own rise.
 * @returns {Function} Call with CityFaces, the cut pieces, the edge stones and the square's minimum x and z.
 */
export function groundPieces({ base, cell, cover, drawnLand, heightOf }) {
  function lieOf(x, z, area) {
    if (area?.crown || area?.meet) {
      const d = area.crown ? area.crown[5] / 100 : 0.01,
        dx = heightOf(area, x + d, z) - heightOf(area, x - d, z),
        dz = heightOf(area, x, z + d) - heightOf(area, x, z - d),
        long = Math.hypot(dx, 2 * d, dz);
      return [-dx / long, (2 * d) / long, -dz / long];
    }
    if (area?.y !== undefined) return [0, 1, 0];
    const dx = (drawnLand(x + SLOPE, z) - drawnLand(x - SLOPE, z)) / (2 * SLOPE),
      dz = (drawnLand(x, z + SLOPE) - drawnLand(x, z - SLOPE)) / (2 * SLOPE),
      long = Math.hypot(dx, 1, dz);
    return [-dx / long, 1 / long, -dz / long];
  }
  const lain = [0, 0, 0, 0],
    tone = [0, 0, 0];
  // the ground's own colour at a place, linear
  function toneAt(x, z) {
    const seen = cover.colorAt(x, z, lain);
    for (let i = 0; i < 3; i++) tone[i] = SRGB2LIN[seen[i]];
    return tone;
  }
  function layPiece(faces, { part, area, lies }, points = part) {
    const { surface, colour, wear = 0.4, seed = 0, covered } = area ?? base,
      isToned = covered && cover && surface === 'grass',
      wornAt = cover && surface === 'grass' ? (x, z) => cover.at(x, z, lain)[3] : () => 0,
      placed = patternOf(area ?? base, lies, part[0]),
      corners = points.map(([x, z]) => [[x, heightOf(area, x, z), z], lieOf(x, z, area), placed(x, z), [wornAt(x, z), 1]]);
    faces.use(SURFACE[surface], paint(faces, colour), wear, seed);
    // two triangles at a time, round its first corner, but one where the two go more than half round it: they would fold over
    for (let i = 1, next = 0; i + 1 < corners.length; i = next) {
      const start = faces.claim();
      next = i + 2 < corners.length && !isFolded(points[0], points[i], points[i + 1], points[i + 2]) ? i + 2 : i + 1;
      [corners[0], corners[i], corners[next], corners[i + 1]].forEach(([point, lie, along, seen], k) => {
        if (isToned) faces.colour = toneAt(point[0], point[2]);
        faces.corner(start + k, point, lie, along, seen);
      });
    }
  }
  // Where the land of a square is crooked, two pieces, or one and the stones along its edge, meet in no straight line: each has the other's corners there too, or there is a slit between them.
  function layWelded(faces, laid, edges, x0, z0) {
    // the corners in the square, from west to east
    const beside = [];
    for (const { part } of [...laid, ...edges])
      for (const point of part)
        if (point[0] > x0 - MET && point[0] < x0 + cell + MET && point[1] > z0 - MET && point[1] < z0 + cell + MET) beside.push(point);
    beside.sort((a, b) => a[0] - b[0]);
    const isPast = x => {
      let [low, high] = [0, beside.length];
      while (low < high) {
        const half = (low + high) >> 1;
        if (beside[half][0] < x) low = half + 1;
        else high = half;
      }
      return low;
    };
    for (const piece of laid) {
      const points = piece.part.flatMap((from, i) => {
        const [to, on] = [piece.part[(i + 1) % piece.part.length], []],
          [ax, az] = [to[0] - from[0], to[1] - from[1]],
          long = Math.hypot(ax, az) || 1;
        const [west, east] = [Math.min(from[0], to[0]) - MET, Math.max(from[0], to[0]) + MET];
        for (let k = isPast(west); k < beside.length && beside[k][0] <= east; k++) {
          const [x, z] = beside[k],
            off = Math.abs((x - from[0]) * az - (z - from[1]) * ax) / long;
          if (off >= MET) continue;
          const along = ((x - from[0]) * ax + (z - from[1]) * az) / long;
          if (along > MET && along < long - MET && !on.some(other => Math.abs(other.along - along) < MET))
            on.push({ along, point: [x, z] });
        }
        return [from, ...on.sort((a, b) => a.along - b.along).map(({ point }) => point)];
      });
      if (points.length === piece.part.length) layPiece(faces, piece);
      else {
        const middle = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
        layPiece(faces, piece, [middle, ...points, points[0]]);
      }
    }
  }
  return (faces, laid, edges, x, z) => {
    const [a, b, c, d] = [drawnLand(x, z), drawnLand(x + cell, z), drawnLand(x, z + cell), drawnLand(x + cell, z + cell)];
    if (laid.length + edges.length > 1 && Math.abs(a + d - b - c) > CROOKED) layWelded(faces, laid, edges, x, z);
    else for (const piece of laid) layPiece(faces, piece);
  };
}
