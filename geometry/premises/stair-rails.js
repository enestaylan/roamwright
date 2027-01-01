/**
 * The rails of a building's stairs: in one piece up the flights, round each turn and on to the next storey, round the edge of the floor over them, and a hand along the wall where a
 * wall is beside them. Only the hand turns round the landing. Each row of straight bars ends at its last post. On a stair with `rail: { parapet: { colour: 0xb7ac93, gap: 0.25 } }` only the floor opening gets a low wall, capped in the wood of the hand.
 * The gap in metres is measured down from the hand to the cap. No side over a drop is left without one. Worker-safe.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { stairRails } from 'roamwright/geometry/premises/stair-rails.js';
 *
 * const building = readBuilding({
 *   name: 'Two storeys',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [
 *     { height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] }, stairs: [{ area: [2, 2, 7, 4.8], up: '+x', turns: 1, rail: { parapet: { colour: 0xb7ac93 } } }] },
 *     { height: 3.4, rooms: { name: 'gallery' } },
 *   ],
 * });
 * stairRails(building).map(({ byWall, line }) => [byWall, line.length]); // each a line of its hand, for `buildStairRail` to give it bars and posts
 * ```
 *
 * @level part
 * @need the rails of a stair and of the floor's edge over it, in one piece round its turns
 * @module
 */
import { roundLine } from '../builder/city-tube.js';
import { facesRound, inStair, wallFrom } from './stair-well.js';

const IN = 0.06, // metres from an edge to the middle of its rail
  TURN = 0.1, // metres past the edge of a landing, or of the floor, at which a rail turns
  AT_WALL = 0.3, // metres: over a narrower gap to a wall nobody falls
  HIGH = [0.9, 1.1], // metres over the floor, or over the front of the steps
  POSTS = 1.25, // metres from one to the next, about
  LOOKS = 9,
  ROUND = 0.2, // metres past a corner to which a rail goes on that ends beside it
  TINY = 0.05;

/**
 * @typedef {object} StairRail
 * @property {number} cell The cell of the building it is seen with. @property {boolean} byWall Whether it is a hand on brackets along a wall, with nothing under it.
 * @property {{ colour: number, gap?: number }} [parapet] A low wall round the opening only, with short posts above. The gap defaults to 0.25 m.
 * @property {number} high Metres from what one stands on to its hand. @property {object} look Its `colour`, `hand`, `filled` and `glass`, as `style.rail` has them.
 * @property {number[][]} body `[x, y, z]`, the line of its hand over all it guards. @property {number[][]} line The same with how it ends.
 * @property {{ at: number[], foot: number, top: number, run: number }[]} posts Posts of the same straight stretch share a run.
 * @property {number[][][]} brackets Of a hand along a wall, `[at the wall, at the hand]`.
 * @property {{ from: number[], to: number[], y0: number, y1: number }[]} guards What stops who walks into it, as upright strips.
 */

/**
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Its `stairs`, and the `rooms` they stand in and come up to.
 * @returns {StairRail[]} In the plan's frame; none of a round stair, whose strings are its rail (that of the hole over it is among `railsOf`), nor of one told without a rail.
 */
export function stairRails(building) {
  const { rooms, stairs } = building,
    rounds = new Map(),
    faces = room => {
      if (!rounds.has(room.id)) rounds.set(room.id, facesRound(building, room));
      return rounds.get(room.id);
    };
  return stairs
    .filter(stair => stair.rail && !stair.round)
    .flatMap(stair => {
      const above = rooms[stair.above];
      return [...(stair.moving ? [] : flightRails(building, stair, faces)), ...(above.over ? [] : edgeRails(building, stair, faces))];
    });
}

const highOf = ({ rail }) => Math.max(HIGH[0], Math.min(HIGH[1], rail.high ?? HIGH[0]));

// The hand's height along one flight, from its foot: a step over what one stands on before it, even over the steps, level over the last.
function slopeOf({ y0, y1, steps }, long) {
  const riser = (y1 - y0) / steps,
    last = long * (1 - 1 / steps);
  return { riser, last, at: along => y0 + riser + (y1 - y0 - riser) * Math.min(1, along / last) };
}

// Whether a wall stands so near beside a stretch that it needs no rail.
function isByWall(walls, frame, [u0, v0], [u1, v1], out) {
  return Array.from({ length: LOOKS }, (_, i) => (i + 0.5) / LOOKS).every(share => {
    const [x, z] = inStair(frame, u0 + (u1 - u0) * share, v0 + (v1 - v0) * share);
    return wallFrom(walls, [x - out[0] * IN, z - out[1] * IN], out) < AT_WALL + IN * 2;
  });
}

// `[u, v, y]` points, each stretch of them with what one stands on beside it, made into a rail.
function railAlong(stair, cell, { points, byWall = false, floors, walls, ends = [null, null] }) {
  const { frame } = stair,
    high = highOf(stair),
    place = ([u, v, y]) => {
      const [x, z] = inStair(frame, u, v);
      return [x, y + high, z];
    },
    put = points.map(place),
    [posts, brackets, guards] = [[], [], []];
  put.slice(1).forEach((to, i) => {
    const from = put[i],
      long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (long < TINY) return;
    const { flight } = floors[i] ?? {},
      at = share => from.map((value, axis) => value + (to[axis] - value) * share),
      // its treads but the last, along which the hand is level already
      count = flight ? flight.steps - 1 : 0,
      // what one stands on there
      foot = share => {
        if (!flight) return Math.min(from[1], to[1]) - high;
        return flight.y0 + ((flight.y1 - flight.y0) / flight.steps) * Math.min(count, Math.floor(share * count + 1e-6) + 1);
      },
      many = Math.max(1, Math.round(long / POSTS)),
      spots = flight ? Array.from({ length: many + 1 }, (_, k) => (Math.round((k * (count - 1)) / many) + 0.5) / count) : long < 0.45 ? [] : Array.from({ length: many + 1 }, (_, k) => (0.14 + ((long - 0.28) * k) / many) / long); // prettier-ignore
    for (const share of spots) {
      const [x, y, z] = at(share);
      if (!byWall) posts.push({ at: [x, z], foot: foot(share), top: y, run: i });
      else {
        const out = [-(to[2] - from[2]) / long, (to[0] - from[0]) / long],
          [there, here] = [out, out.map(value => -value)].map(way => ({ way, far: wallFrom(walls, [x, z], way) })),
          { way, far } = there.far < here.far ? there : here;
        if (far < 0.6) brackets.push([[x + way[0] * far, y - 0.09, z + way[1] * far], [x + way[0] * 0.012, y - 0.075, z + way[1] * 0.012], [x, y - 0.02, z]]); // prettier-ignore
      }
    }
    if (byWall) return;
    const parts = flight ? Math.ceil(count / 2) : 1;
    for (let k = 0; k < parts; k++) {
      const [low, top] = [at(k / parts), at((k + 1) / parts)];
      guards.push({ from: [low[0], low[2]], to: [top[0], top[2]], y0: foot(k / parts + 1e-3) - 0.05, y1: Math.max(low[1], top[1]) });
    }
  });
  const body = roundLine(put),
    line = roundLine([...(ends[0] ? ends[0].map(place).reverse() : []), ...put, ...(ends[1] ? ends[1].map(place) : [])], 0.1);
  return { cell, byWall, high, look: stair.rail, body, line, posts, brackets, guards };
}

// How a hand ends that goes on to nothing: a little on, and round to its post or its wall.
const endAt = ([u, v, y], way, { byWall, out }) =>
  byWall ? [[u + way * 0.2, v, y], [u + way * 0.2, v + out * (IN + 0.02), y]] : [[u + way * 0.16, v, y - 0.04], [u + way * 0.16, v, y - 0.24]]; // prettier-ignore

// Along both sides of its flights, and round its landing.
function flightRails(building, stair, faces) {
  const { rooms, stairs } = building,
    { frame, flights, lanes, landing, ground } = stair,
    room = rooms[stair.room],
    walls = faces(room),
    { along, left } = frame,
    right = left.map(value => -value),
    run = landing ? landing.at : along,
    sideOf = lane => Math.sign(lane[0] + lane[1]) || 1,
    // where a stair from below comes up to its foot, that one's rail goes on into its own
    isGoneOn = stairs.some(other => other.above === stair.room && other !== stair && other.frame && isAbove(other, stair)),
    railed = [],
    add = row => railed.push(railAlong(stair, room.cell, { ...row, walls }));
  if (!landing) {
    const [flight] = flights,
      slope = slopeOf(flight, run);
    lanes[0].forEach((edge, i) => {
      const side = i ? 1 : -1,
        v = edge - side * IN,
        byWall = isByWall(walls, frame, [0, v], [run, v], side > 0 ? left : right),
        points = [[0, v, slope.at(0)], [slope.last, v, flight.y1], [run, v, flight.y1]]; // prettier-ignore
      add({ points, byWall, floors: [{ flight }, {}], ends: [endAt(points[0], -1, { byWall, out: side }), byWall || rooms[stair.above].over ? endAt(points[2], 1, { byWall, out: side }) : null] }); // prettier-ignore
    });
    return railed;
  }
  const slopes = flights.map(flight => slopeOf(flight, run)),
    [first, second] = lanes.map((lane, i) => {
      const side = sideOf(lane),
        slope = slopes[i],
        { y1 } = flights[i];
      return {
        side,
        inner: lane[0] + side * IN,
        outer: lane[1] - side * IN,
        // from its foot to its top, along the frame
        up: v => (i ? [[run, v, slope.at(0)], [run - slope.last, v, y1], [0, v, y1]] : [[0, v, slope.at(0)], [slope.last, v, y1], [run, v, y1]]), // prettier-ignore
        floors: [{ flight: flights[i] }, {}],
      };
    }),
    { y } = landing,
    riser = slopes[1].riser,
    corners = ground.between(run).map(([x, z]) => frameOfPoint(frame, [x, z])),
    behind = side => corners[side > 0 ? 2 : 1];
  // between the two: up the one, round, and up the other
  const [mine, next] = [first.up(first.inner), second.up(second.inner)];
  add({
    points: [...mine.slice(0, 2), [run + TURN, first.inner, y], [run + TURN, second.inner, y + riser * 0.6], ...next],
    floors: [first.floors[0], {}, {}, {}, second.floors[0], {}],
    ends: [isGoneOn ? null : endAt(mine[0], -1, {}), rooms[stair.above].over ? endAt(next[2], -1, {}) : null],
  });
  // outside: by the wall where one stands there, and over the drop where none does
  const [cornerIn, cornerOut] = [first, second].map(({ side }) => {
      const [u, v] = behind(side);
      return [u - IN, v - side * IN, y];
    }),
    [up, on] = [first.up(first.outer), second.up(second.outer)],
    stretches = [
      {
        points: [up[0], up[1], [run, first.outer, y]],
        floors: first.floors,
        out: first.side,
        from: [0, first.outer],
        to: [run, first.outer],
      },
      { points: [[run, first.outer, y], cornerIn], floors: [{}], out: first.side, from: [run, first.outer], to: cornerIn },
      { points: [cornerIn, cornerOut], floors: [{}], out: 0, from: cornerIn, to: cornerOut },
      {
        points: [cornerOut, [Math.min(cornerOut[0], run + 0.3), second.outer, y], on[0]],
        floors: [{}, {}],
        out: second.side,
        from: cornerOut,
        to: [run, second.outer],
      },
      { points: on, floors: second.floors, out: second.side, from: [run, second.outer], to: [0, second.outer] },
    ].map(row => ({ ...row, byWall: isByWall(walls, frame, row.from, row.to, row.out ? (row.out > 0 ? left : right) : frame.way) }));
  for (const i of [1, 2]) goRound(stretches[i], stretches[i + 1]);
  for (let i = 0; i < stretches.length; ) {
    const { byWall } = stretches[i],
      group = [stretches[i]];
    while (stretches[i + group.length]?.byWall === byWall) group.push(stretches[i + group.length]);
    const points = group.flatMap(({ points: own }, k) => (k ? own.slice(1) : own)),
      last = i + group.length === stretches.length;
    add({
      points,
      byWall,
      floors: group.flatMap(({ floors }) => floors),
      ends: [
        i ? null : endAt(points[0], -1, { byWall, out: first.side }),
        !last || (!byWall && !rooms[stair.above].over) ? null : endAt(points.at(-1), -1, { byWall, out: second.side }),
      ],
    });
    i += group.length;
  }
  return railed;
}

// Where a hand on a wall and a balustrade meet at a corner of a landing, the balustrade goes on round it as far as it needs to bend.
function goRound(before, after) {
  if (before.byWall === after.byWall) return;
  const [corner, next] = before.byWall ? before.points.slice(-2).reverse() : after.points,
    share = ROUND / Math.hypot(next[0] - corner[0], next[1] - corner[1]);
  if (share > 0.45) return;
  const point = corner.map((value, axis) => value + (next[axis] - value) * share);
  if (before.byWall) {
    before.points = [...before.points.slice(0, -1), point];
    after.points = [point, ...after.points];
    after.floors = [{}, ...after.floors];
  } else {
    before.points = [...before.points, point];
    before.floors = [...before.floors, {}];
    after.points = [point, ...after.points.slice(1)];
  }
}

function frameOfPoint({ way, left, foot }, [x, z]) {
  const [dx, dz] = [x - foot[0], z - foot[1]];
  return [dx * way[0] + dz * way[1], dx * left[0] + dz * left[1]];
}

// Whether a stair stands over another so that one goes on from the one to the other.
function isAbove(lower, upper) {
  const [u, v] = frameOfPoint(lower.frame, upper.flights[0].from);
  return Boolean(lower.landing && upper.landing) && Math.abs(u) < 0.6 && Math.abs(v) < lower.frame.across / 2 + 1;
}

// The line round the hole in the floor above, a little within that floor: from the hand at the one side of who comes up, `first`, round to that at the other, `last`.
function ringOf({ frame, lanes, landing, ground }) {
  const corners = ground.between(0).map(point => frameOfPoint(frame, point)),
    out = value => value + Math.sign(value) * IN,
    lane = lanes.at(-1),
    side = Math.sign(lane[0] + lane[1]) || 1;
  if (!landing) {
    const [[, rightFoot], [, right], [, left], [, leftFoot]] = corners,
      end = frame.along + TURN,
      [first, last] = [lane[1] - IN, lanes[0][0] + IN];
    return { first, last, ring: [[end, first], [end, out(left)], [-IN, out(leftFoot)], [-IN, out(rightFoot)], [end, out(right)], [end, last]] }; // prettier-ignore
  }
  // over the foot of its first flight first
  const [[, begin], behind, farther, [, end]] = side > 0 ? corners : [...corners].reverse(),
    [first, last] = [lane[0] + side * IN, lane[1] - side * IN];
  return { first, last, ring: [[-TURN, first], [-TURN, out(begin)], [behind[0] + IN, out(behind[1])], [farther[0] + IN, out(farther[1])], [-TURN, out(end)], [-TURN, last]] }; // prettier-ignore
}

// Round the hole in the floor above, but where one goes on up or down.
function edgeRails(building, stair, faces) {
  const { rooms, stairs } = building,
    { frame, landing } = stair,
    above = rooms[stair.above],
    walls = faces(above),
    { y } = above,
    next = stairs.find(other => other.room === above.id && other.frame && isAbove(stair, other)),
    run = landing ? 0 : frame.along;
  const { ring, first, last } = ringOf(stair),
    middle = [frame.along / 2, 0],
    pieces = [];
  // a hand on the wall of that flight goes on past its edge by itself: the rail ends at it
  const [below, long] = [faces(rooms[stair.room]), landing ? landing.at : frame.along],
    isHandOn = v => isByWall(below, frame, [0, v], [long, v], v > 0 ? frame.left : frame.left.map(value => -value));
  // round from the hand of the flight one comes up by, where it has one
  const isLink = i => i === ring.length - 2 || (!landing && i === 0);
  const goes = next && frameOfFlight(frame, next);
  for (let i = 0; i + 1 < ring.length; i++) {
    const [from, to] = [ring[i], ring[i + 1]],
      long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (long < 0.01 || isLink(i)) continue;
    const at = share => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
      // square to it, away from the hole
      turned = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long],
      isOut = turned[0] * (from[0] - middle[0]) + turned[1] * (from[1] - middle[1]) > 0,
      out = isOut ? turned : turned.map(value => -value),
      world = [0, 1].map(axis => frame.way[axis] * out[0] + frame.left[axis] * out[1]),
      looks = Math.max(4, Math.ceil(long / 0.15)),
      isOpen = k => {
        const [u, v] = at((k + 0.5) / looks);
        if (i === 0 && goes && v > goes[0] && v < goes[1]) return false;
        // the side one comes up by needs one whatever stands before it
        return (
          (landing && i === 0) || wallFrom(walls, inStair(frame, u - out[0] * AT_WALL, v - out[1] * AT_WALL), world) > AT_WALL * 2 - IN
        );
      };
    for (let k = 0; k < looks; k++) {
      if (!isOpen(k)) continue;
      const begins = k;
      while (k + 1 < looks && isOpen(k + 1)) k++;
      // to the very line where a rail goes on up
      const ends = [begins / looks, (k + 1) / looks].map(share =>
          i === 0 && goes && share > 0 && share < 1 ? shareAt(from, to, goes, share) : share,
        ),
        [a, b] = ends.map(at),
        joined = pieces.at(-1);
      if (joined && Math.hypot(joined.at(-1)[0] - a[0], joined.at(-1)[1] - a[1]) < 0.01) joined.push(b);
      else pieces.push([a, b]);
    }
  }
  const isAt = (point, [u, v]) => Math.hypot(point[0] - u, point[1] - v) < 0.02;
  if (pieces.length && !landing && isAt(pieces[0][0], ring[1])) pieces[0].unshift(ring[0]);
  if (pieces.length && isAt(pieces.at(-1).at(-1), ring[4])) pieces.at(-1).push(ring[5]);
  return pieces.flatMap(piece => {
    let points = piece.map(([u, v]) => [u, v, y]);
    // on down the flight one comes up by, and on up the next one
    if (isAt(piece[0], ring[0]) && !isHandOn(first)) points = [[run, first, y], ...points];
    if (isAt(piece.at(-1), ring.at(-1))) points = isHandOn(last) ? points : [...points, [run, last, y]];
    else if (goes && Math.abs(piece.at(-1)[0] + TURN) < 0.02 && Math.abs(piece.at(-1)[1] - goes[2]) < 0.02) {
      const { y0, y1, steps } = next.flights[0];
      points = [...points.slice(0, -1), [-TURN, goes[2], y + ((y1 - y0) / steps) * 0.4], [0, goes[2], y + (y1 - y0) / steps]];
    }
    const long = points.slice(1).reduce((sum, to, i) => sum + Math.hypot(to[0] - points[i][0], to[1] - points[i][1]), 0);
    if (long < 0.16) return [];
    const edge = railAlong(stair, above.cell, { points, floors: [], walls });
    if (stair.rail.parapet) edge.parapet = stair.rail.parapet;
    return [edge];
  });
}

// Between which lines of a stair's frame the first flight of the one over it stands, and the line of that one's inner rail.
function frameOfFlight(frame, { lanes: [lane], frame: other }) {
  const lines = [lane[0], lane[1]].map((value, i) => {
    const side = Math.sign(lane[0] + lane[1]) || 1;
    return frameOfPoint(frame, inStair(other, 0, value + (i ? -side : side) * IN))[1];
  });
  return [Math.min(...lines), Math.max(...lines), lines[0]];
}

const shareAt = (from, to, [low, high], share) => {
  const v = from[1] + (to[1] - from[1]) * share,
    near = Math.abs(v - low) < Math.abs(v - high) ? low : high;
  return (near - from[1]) / (to[1] - from[1]);
};

/** The same rails as they stand in a building, worked out once. */
export const railsOfStairs = building => (building.stairRails ??= stairRails(building));
