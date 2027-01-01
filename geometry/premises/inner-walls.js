/**
 * The walls of a room as one within sees them: where the face of each begins and ends, by its thickness and by those it meets. Worker-safe.
 *
 * @level part
 * @module
 */
import { lineCrossing } from '../../math/plane/polygon.js';
import { overlapsOf } from '../../math/plane/shared-edges.js';
import { wallFrame } from '../builder/city-surface.js';

const PANE_LAP = 0.0005, // metres beyond the pane, where the same wall continues behind the frame
  FAR_MET = 1, // metres: farther from a corner of the plan two walls' faces do not meet, if they go on the same way
  FAR_POINT = 5; // and if they come back beside each other, in the point of a sharp corner

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

// Where the faces of two walls meet that follow each other round a room, each `offset` within its line `a` to `b`: one point, or a step from `before` to `after`.
function facesMeet(first, next, point = Infinity) {
  const [wayP, wayQ] = [first, next].map(({ a, b }) => [b[0] - a[0], b[1] - a[1]]),
    moved = ({ a, b, offset }, point) => {
      const long = farFrom(a, b);
      return [point[0] + ((b[1] - a[1]) / long) * offset, point[1] - ((b[0] - a[0]) / long) * offset];
    },
    met = lineCrossing(moved(first, first.a), wayP, moved(next, next.a), wayQ),
    isAlong = wayP[0] * wayQ[0] + wayP[1] * wayQ[1] > 0;
  // two in one line that stand differently far in are joined by a step, and so are two that all but are in one: their faces would meet far out of the house
  return met && farFrom(met, first.b) < (isAlong ? FAR_MET : point)
    ? { before: met, after: met }
    : { before: moved(first, first.b), after: moved(next, next.a) };
}

/**
 * The walls of a room as it sees them from within, corner to corner.
 *
 * @param {object} building Of `readBuilding`.
 * @param {object} room
 * @returns {{ wall: object, line: { from: number[], to: number[], length: number }, inner: number[][], offset: number, isB: boolean }[][]} One row for each line round it.
 *   `line` has the other side to its right, `inner` is where the face of the wall begins and ends, `offset` metres within the line.
 */
export function innerWalls({ walls }, room) {
  const own = walls.filter(wall => wall.a === room.id || wall.b === room.id);
  return room.round.map(round => {
    const pieces = round.flatMap((from, i) => {
      const edge = [from, round[(i + 1) % round.length]],
        long = farFrom(...edge),
        at = u => [edge[0][0] + ((edge[1][0] - edge[0][0]) * u) / long, edge[0][1] + ((edge[1][1] - edge[0][1]) * u) / long];
      return own
        .flatMap(wall => {
          const isB = wall.b === room.id,
            line = isB ? { from: wall.to, to: wall.from, length: wall.length } : { from: wall.from, to: wall.to, length: wall.length };
          return overlapsOf(edge, [line.from, line.to], true)
            .filter(({ side }) => side === 0)
            .map(({ from: u0, to: u1 }) => ({
              wall,
              line,
              isB,
              u0,
              u1,
              a: at(u0),
              b: at(u1),
              offset: wall.kind === 'outer' ? wall.thick : wall.thick / 2,
            }));
        })
        .sort((p, q) => p.u0 - q.u0);
    });
    // where the plan narrows to a point, a wall lies whole within the thickness of the next, and its face would run backwards: that one goes, and those beside it meet
    for (;;) {
      const facesTo = point =>
          pieces.map((piece, i) => ({
            ...piece,
            inner: [facesMeet(pieces.at(i - 1), piece, point).after, facesMeet(piece, pieces[(i + 1) % pieces.length], point).before],
          })),
        runsBack = ({ a, b, inner: [from, to] }) => (b[0] - a[0]) * (to[0] - from[0]) + (b[1] - a[1]) * (to[1] - from[1]) < 0,
        faces = facesTo(Infinity),
        lengths = faces.map(({ a, b }) => farFrom(a, b)),
        // two that come after each other and go opposite ways: what lay between them is gone, for their faces have passed each other
        hasPassed = i => {
          const [{ a, b }, next] = [faces[i], faces[(i + 1) % faces.length]];
          return (
            (b[0] - a[0]) * (next.b[0] - next.a[0]) + (b[1] - a[1]) * (next.b[1] - next.a[1]) < -0.99 * lengths[i] * farFrom(next.a, next.b)
          );
        },
        long = faces.map((face, i) => (runsBack(face) || hasPassed(i) || hasPassed((i || faces.length) - 1) ? lengths[i] : Infinity)),
        least = Math.min(...long); // of the two sides of a narrow place the shorter
      if (least === Infinity || pieces.length < 4) return facesTo(FAR_POINT);
      pieces.splice(long.indexOf(least), 1);
    }
  });
}

/**
 * The corners of the step by which two pieces of one line are joined. Where a wall goes on as an open side, the step goes round the end of the wall that comes in
 * between from the other side: else one sees into it past its end.
 *
 * @param {object} building Of `readBuilding`.
 * @param {object} piece One of `innerWalls`.
 * @param {object} next The one after it.
 * @returns {number[][]} None where the two meet.
 */
export function stepBetween(building, piece, next) {
  const { walls } = building;
  const [from, to] = [piece.inner[1], next.inner[0]],
    opens = [piece, next].map(({ wall }) => wall.kind === 'open');
  if (opens[0] && opens[1]) return endBetween(walls, piece, next);
  if (farFrom(from, to) < 0.005) return [];
  if (!opens[0] && !opens[1]) return [from, to];
  const { a, b } = opens[0] ? next : piece,
    long = farFrom(a, b),
    way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    ends = opens[0] ? a : b,
    deep = Math.max(
      0,
      ...walls
        .filter(({ kind, from, to, y }) => y === piece.wall.y && kind !== 'open' && [from, to].some(point => farFrom(point, ends) < 0.02))
        .filter(({ from, to, length }) => Math.abs((to[0] - from[0]) * way[0] + (to[1] - from[1]) * way[1]) < length * 0.7)
        .map(({ thick, kind }) => (kind === 'outer' ? thick : thick / 2)),
    ),
    out = opens[0] ? -deep : deep,
    past = ([x, z]) => [x + way[0] * out, z + way[1] * out];
  return [from, past(from), past(to), to];
}

// The end of a wall that stands between two other rooms and comes out where this one is open to both: what of its thickness lies before this room.
function endBetween(walls, { a: start, b: end, wall: opening }, next) {
  const [wayTo, wayOn] = [
      [start, end],
      [next.a, next.b],
    ].map(([from, to]) => [0, 1].map(axis => (to[axis] - from[axis]) / farFrom(from, to))),
    // At a corner the two open sides can each meet a different partition.
    touching = walls.filter(
      ({ y, kind, from, to }) =>
        y === opening.y && (kind === 'wall' || kind === 'glass') && [from, to].some(point => farFrom(point, end) < 0.02),
    ),
    across = ([x, z]) =>
      Math.max(
        0,
        ...touching.map(({ from, to, length, thick }) =>
          Math.abs(x * (to[1] - from[1]) - z * (to[0] - from[0])) > length * 0.3 ? thick / 2 : 0,
        ),
      ),
    before = across(wayTo),
    after = across(wayOn);
  if (!before && !after) return [];
  return [
    ...(before ? [[end[0] - wayTo[0] * before, end[1] - wayTo[1] * before]] : []),
    end,
    ...(after ? [[end[0] + wayOn[0] * after, end[1] + wayOn[1] * after]] : []),
  ];
}

/** How far to extend a partition behind a glass frame. Where the far side opens onto a hall
 * there is no opposite face to meet at the pane. Close the return to the far side of the frame.
 * @param {object} building Of `readBuilding`.
 * @param {object} piece A stretch of `innerWalls`.
 * @param {object} next Its neighbour.
 * @param {number[]} at The end they have in common.
 * @returns {number} Metres beyond the visible face of the frame.
 */
export function pastGlass(building, piece, next, at) {
  if (!['wall', 'outer'].includes(piece.wall.kind) || next.wall.kind !== 'glass') return 0;
  const other = next.isB ? next.wall.a : next.wall.b,
    ends = building.walls.some(
      ({ kind, a, b, from, to }) =>
        kind === 'open' && (a === other || b === other) && (farFrom(from, at) < 0.005 || farFrom(to, at) < 0.005),
    );
  return ends ? next.wall.thick : next.wall.thick / 2 + PANE_LAP;
}

/**
 * The faces of a room's walls that things hang on.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`.
 * @returns {{ wall: object, frame: object, offset: number, u0: number, u1: number, holes: object[], isSolid: boolean }[]} Each with its frame, how far along it the room goes (`u0` to
 *   `u1`), the holes in that stretch, and whether it is a wall at all: not glass, nor open.
 */
export function stretchesOf(building, room) {
  return innerWalls(building, room).flatMap(line =>
    line.map(({ wall, line: { from, to }, inner, offset, isB }) => {
      const { frame, length } = wallFrame(to, from, 0),
        uOf = ([x, z]) => (x - to[0]) * frame.ax + (z - to[1]) * frame.az,
        [u0, u1] = [uOf(inner[1]), uOf(inner[0])],
        holes = wall.holes
          .map(hole => ({ ...hole, ...(isB ? {} : { u0: length - hole.u1, u1: length - hole.u0 }) }))
          .filter(hole => hole.u1 > u0 + 0.05 && hole.u0 < u1 - 0.05);
      return { wall, frame, offset, u0, u1, holes, isSolid: wall.kind === 'wall' || wall.kind === 'outer' };
    }),
  );
}
