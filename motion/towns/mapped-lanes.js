/**
 * The lanes of roads as a map tells them, joined into one net that `createStreetTraffic` drives on: a campus and the avenue before it, a village, the way to a
 * harbour. Where one road ends on another there is a junction; short pieces between two carriageways belong to it. Whoever plans a town has `streetLanes` for it.
 *
 * ```js
 * const net = mappedLanes(
 *     [
 *       { line: [[-200, 0], [200, 0]], width: 7, rank: 3, pace: 13 },
 *       { line: [[0, 0], [0, 150]], width: 6 },
 *     ],
 *     { gates: [[-200, 0], [200, 0], [0, 150]] },
 *   ),
 *   traffic = createStreetTraffic({ net, signals: createSignals({ nodes: [] }), count: 12 });
 * traffic.update(1 / 60, 0); // each frame
 * ```
 *
 * @level place
 * @need cars that find their way over the roads of a map, turn off, give way and stop at its lights
 * @module
 */

import { nearestOnLine } from '../../math/plane/along-line.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { leadAway, linkLanes, turnBetween } from './street-lanes.js';

const CLEAR = 1.3, // metres a lane ends before the edge of a road it meets
  LEAST = 1, // metres a lane ends before a junction at least
  MOST = 30, // and at most
  SHARE = 0.4, // of its length, at most, at either end
  LINE = 0.35, // metres a vehicle stops before a line
  EVERY = 4, // metres from one figure of the pace to the next
  PRESSES = 1.9, // metres a second and second to the side in a bend
  EASES = 1.4, // and by which one slows for it
  SLOW = 3, // metres before and after a hump that are driven slowly
  STRAIGHT_ON = 0.6, // radians
  FITS = 13, // metres a lane is long at least: a lorry and its gap
  BACK = 2.6; // radians from which a turn is one back

/**
 * A road of a map.
 * @typedef {object} MappedRoad
 * @property {number[][]} line `[x, z]`, metres, along its middle. One that is driven one way is driven from its first point to its last.
 * @property {number} width Metres from kerb to kerb.
 * @property {boolean} [isOneWay=false]
 * @property {number} [lanes=1] Lanes each way.
 * @property {number} [pace=8.5] Metres a second.
 * @property {number} [rank=1] Who has the lower one gives way; the higher is also turned into more often.
 * @property {{ at: number[], light?: number[] }[]} [stops] Lines painted before a junction, `[x, z]`, and the `[street, end]` by which `createSignals` knows the light there.
 * @property {{ at: number[], pace: number }[]} [slows] Humps and the like: how fast one goes over each.
 * @property {{ at: number[], stay: number[] }[]} [halts] Barriers: everyone stops there for between so many seconds.
 */

const boxOf = (line, spare) => {
  const [xs, zs] = [0, 1].map(axis => line.map(point => point[axis]));
  return [Math.min(...xs) - spare, Math.max(...xs) + spare, Math.min(...zs) - spare, Math.max(...zs) + spare];
};
const isWithin = ([x0, x1, z0, z1], [x, z]) => x > x0 && x < x1 && z > z0 && z < z1;

// Where each road is cut: at its ends, and where another ends on it. The cuts of all that lie together are one spot.
function cutRoads(roads, reach) {
  const spots = [],
    spotAt = point => {
      let spot = spots.findIndex(([x, z]) => Math.hypot(x - point[0], z - point[1]) < reach);
      if (spot < 0) spot = spots.push(point) - 1;
      return spot;
    },
    ends = roads.flatMap(({ line }) => [line[0], line.at(-1)]);
  return {
    spots,
    pieces: roads.flatMap((road, number) => {
      const way = wayThrough(road.line),
        box = boxOf(road.line, reach),
        cuts = [
          { s: 0, spot: spotAt(road.line[0]) },
          { s: way.length, spot: spotAt(road.line.at(-1)) },
        ];
      for (const end of ends) {
        if (!isWithin(box, end)) continue;
        const { away, along: s } = nearestOnLine(road.line, ...end);
        if (away < reach && s > reach && s < way.length - reach && !cuts.some(cut => Math.abs(cut.s - s) < reach))
          cuts.push({ s, spot: spotAt(end) });
      }
      cuts.sort((a, b) => a.s - b.s);
      return cuts.slice(1).map((to, i) => ({ road, number, from: cuts[i].spot, to: to.spot, line: partOf(way, cuts[i].s, to.s) }));
    }),
  };
}

// A line from so many metres along a way to so many.
function partOf(way, from, to) {
  const spot = s => {
    const { x, z } = along(way, s, {});
    return [x, z];
  };
  return [spot(from), ...way.pts.filter((_, i) => way.at[i] > from + 0.05 && way.at[i] < to - 0.05), spot(to)];
}

// The line so many metres to the right of another.
function rightOf(line, out) {
  return line.map(([x, z], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / long) * out, z + ((b[0] - a[0]) / long) * out];
  });
}

// Which spots belong to one junction: those that a short piece joins, and those within the reach of a place told.
function gather({ spots, pieces }, joins, short) {
  const chief = spots.map((_, i) => i),
    of = i => (chief[i] === i ? i : of(chief[i]));
  for (const piece of pieces) {
    piece.isShort ||= wayThrough(piece.line).length < short;
    if (piece.isShort) chief[of(piece.from)] = of(piece.to);
  }
  const open = new Set(); // junctions where one may go from every road to every other
  for (const { at, reach } of joins) {
    const own = spots.flatMap(([x, z], i) => (Math.hypot(x - at[0], z - at[1]) < reach ? [i] : []));
    for (const i of own) chief[of(i)] = of(own[0]);
    if (own.length) open.add(own[0]);
  }
  return { of, isOpen: junction => [...open].some(i => of(i) === junction) };
}

// How far from its end a lane lies clear of the other roads that meet there, metres.
function clearOf(way, atEnd, others) {
  const most = Math.min(MOST, way.length * SHARE);
  let off = Math.min(LEAST, most);
  for (; off < most; off += 0.5) {
    const { x, z } = along(way, atEnd ? way.length - off : off, {});
    if (others.every(({ line, road }) => nearestOnLine(line, x, z).away > road.width / 2 + CLEAR)) break;
  }
  return off;
}

// The most a lane is driven at from place to place: slower in its bends and over its humps, and in time before both.
function pacesOf(way, { pace = 8.5, width, slows = [] }) {
  const most = [],
    [a, b, c] = [{}, {}, {}],
    count = Math.max(1, Math.ceil(way.length / EVERY));
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * EVERY;
    along(way, s - EVERY, a);
    along(way, s, b);
    along(way, s + EVERY, c);
    const turned = Math.abs(Math.atan2(a.dx * c.dz - a.dz * c.dx, a.dx * c.dx + a.dz * c.dz)),
      bend = Math.sqrt((PRESSES * 2 * EVERY) / Math.max(1e-3, turned)),
      hump = slows.filter(({ at: [x, z] }) => Math.hypot(b.x - x, b.z - z) < width / 2 + SLOW).map(slow => slow.pace);
    most.push(Math.max(2.5, Math.min(pace, bend, ...hump)));
  }
  for (let i = count - 2; i >= 0; i--) most[i] = Math.min(most[i], Math.sqrt(most[i + 1] ** 2 + 2 * EASES * EVERY));
  return { every: EVERY, most };
}

// The lanes of a piece of road between two junctions.
function lanesOf(piece, meets, side) {
  const { road, line, number } = piece,
    each = road.lanes ?? 1,
    broad = road.width / (road.isOneWay ? each : each * 2);
  return (road.isOneWay ? [false] : [false, true]).flatMap(reversed =>
    Array.from({ length: each }, (_, index) => {
      const out = side * broad * (road.isOneWay ? index - (each - 1) / 2 : index + 0.5),
        whole = wayThrough(rightOf(reversed ? [...line].reverse() : line, out)),
        [from, to] = reversed ? [piece.to, piece.from] : [piece.from, piece.to],
        begins = clearOf(whole, false, meets(from)),
        clear = whole.length - clearOf(whole, true, meets(to)),
        // a line before the junction ahead, where one is painted
        told = (road.stops ?? [])
          .map(stop => ({ ...stop, ...nearestOnLine(whole.pts, ...stop.at) }))
          .filter(stop => stop.away < road.width && stop.along > begins + 4 && stop.along < whole.length - 0.5 && whole.length - stop.along < MOST + 10),
        stop = told.sort((a, b) => a.along - b.along)[0],
        ends = Math.max(clear, stop ? stop.along + 0.1 : 0),
        way = wayThrough(partOf(whole, begins, ends)),
        halt = (road.halts ?? []).map(row => ({ stay: row.stay, ...nearestOnLine(way.pts, ...row.at) })).find(({ away, along: s }) => away < road.width / 2 && s > 3 && s < way.length - 1); // prettier-ignore
      return {
        ...{ leg: number, piece, reversed, index, each, offset: -out, way, length: way.length },
        ...{ leaves: null, leavesAt: null, reaches: null, reachesAt: null },
        ...{ stop: (stop ? stop.along - begins : way.length) - LINE, from, to },
        ...{ pace: road.pace ?? 8.5, rank: road.rank ?? 1, paces: pacesOf(way, road), light: stop?.light ?? null, links: [] },
        ...(halt && { halt: { at: halt.along - LINE, stay: halt.stay } }),
      };
    }),
  );
}

/**
 * Joins the roads of a map into lanes and the links between them.
 *
 * @param {readonly MappedRoad[]} roads The roads.
 * @param {object} [options]
 * @param {number[][]} [options.gates=[]] Where roads lead out of the map, `[x, z]`: whoever comes there drives on out of sight and in again at another. A road that ends
 *   anywhere else and leads nowhere is not driven on at all, so that nobody turns round in it.
 * @param {{ at: number[], reach: number }[]} [options.joins=[]] Great junctions: all that ends within so many metres of a place meets there, and leads into every other road. Elsewhere one goes on
 *   only where the lines lead.
 * @param {number} [options.reach=2.5] How near the end of one road lies to another that it meets, metres.
 * @param {number} [options.short=18] Pieces of road shorter than this belong to the junction they lie in, metres.
 * @param {'right' | 'left'} [options.drive='right'] The side of the road vehicles keep to.
 * @returns {ReturnType<typeof import('./street-lanes.js').streetLanes>} The net. A lane's `leg` is the number of its road; `crossings` is empty.
 */
export function mappedLanes(roads, { gates = [], joins = [], reach = 2.5, short = 18, drive = 'right' } = {}) {
  const cut = cutRoads(roads, reach),
    { spots, pieces } = cut;
  let junctions = gather(cut, joins, short);
  const of = spot => junctions.of(spot),
    isOpen = junction => junctions.isOpen(junction),
    side = drive === 'left' ? -1 : 1,
    isGate = spots.map(([x, z]) => gates.some(([gx, gz]) => Math.hypot(gx - x, gz - z) < 2 * reach)),
    touching = spots.map((_, i) => pieces.filter(({ from, to }) => from === i || to === i));
  // The lanes of all roads that are not part of a junction.
  function layLanes() {
    const together = Map.groupBy(pieces, ({ from }) => of(from)),
      arriving = Map.groupBy(pieces, ({ to }) => of(to)),
      meetsOf = piece => spot => {
        const near = [...new Set([...(together.get(of(spot)) ?? []), ...(arriving.get(of(spot)) ?? [])])].filter(other => other !== piece);
        // one road that only goes on under another name is no junction
        return near.length < 2 ? [] : near.filter(other => other.number !== piece.number || other.isShort);
      };
    return pieces.filter(({ isShort }) => !isShort).flatMap(piece => lanesOf(piece, meetsOf(piece), side));
  }
  let lanes = layLanes();
  // A lane that a long vehicle does not fit on would be left standing across the junctions at both its ends: it is part of them.
  for (let tight; (tight = lanes.filter(({ length, light }) => length < FITS && !light)).length; lanes = layLanes()) {
    for (const { piece } of tight) piece.isShort = true;
    junctions = gather(cut, joins, short);
  }

  // where one may come to within a junction from one of its spots, and through which places
  const onward = spots.map((_, start) => {
    const through = new Map([[start, []]]);
    for (const [spot, way] of through)
      for (const { from, to, isShort, road, line } of touching[spot]) {
        if (!isShort) continue;
        const goes = (next, along) => {
          if (!through.has(next)) through.set(next, [...way, { road, line: along }]);
        };
        if (from === spot) goes(to, line);
        if (to === spot && !road.isOneWay) goes(from, [...line].reverse());
      }
    return through;
  });
  // The places a link leads through, where the nearest way would leave the road, as round an island.
  function viaOf(lane, to) {
    const [a, b] = [lane.way.pts.at(-1), to.way.pts[0]],
      pieces = onward[lane.to].get(to.from) ?? [],
      spots = pieces.flatMap(({ road, line }) => {
        const each = road.lanes ?? 1,
          out = road.isOneWay ? 0 : (side * road.width) / each / 4,
          way = wayThrough(rightOf(line, out));
        return (way.length > 9 ? [0.3, 0.7] : [0.5]).map(share => {
          const { x, z } = along(way, way.length * share, {});
          return { at: [x, z], off: nearestOnLine([a, b], x, z).away - road.width / 2 };
        });
      });
    return spots.some(({ off }) => off > 0) ? spots.map(({ at }) => at) : [];
  }

  // Which lanes one leads to: straight on into its own, or into any beside it where the road grows broader; round a corner from the lane on that side.
  function choices(lane) {
    const junction = of(lane.to),
      turned = lanes
        .filter(to => to.piece !== lane.piece && (isOpen(junction) ? of(to.from) === junction : onward[lane.to].has(to.from)))
        .map(to => ({ to, turn: turnBetween(lane, to), via: viaOf(lane, to) }))
        .filter(({ turn }) => !isOpen(junction) || Math.abs(turn) < BACK),
      [outer, inner] = [lane.index === lane.each - 1, lane.index === 0],
      fits = turned.filter(({ to, turn }) => {
        if (Math.abs(turn) < STRAIGHT_ON) return to.index === Math.min(lane.index, to.each - 1) || (outer && to.index > lane.index);
        return Math.sign(turn) === -side ? outer && to.index === to.each - 1 : inner && to.index === 0;
      });
    return fits.length ? fits : turned.filter(({ to }) => to.index === Math.min(lane.index, to.each - 1));
  }

  // Lanes that lead nowhere, or that nobody comes to, go one after another.
  for (let before = Infinity; lanes.length < before; ) {
    before = lanes.length;
    const reached = new Set();
    lanes = lanes.filter(lane => isGate[lane.to] || choices(lane).length);
    for (const lane of lanes) if (!isGate[lane.to]) for (const { to } of choices(lane)) reached.add(to);
    lanes = lanes.filter(lane => isGate[lane.from] || reached.has(lane));
  }
  lanes.forEach((lane, id) => (lane.id = id));

  const links = [],
    entrances = lanes.filter(({ from }) => isGate[from]);
  for (const [junction, coming] of Map.groupBy(lanes, ({ to }) => of(to))) {
    for (const lane of coming) if (isGate[lane.to]) leadAway(links, lane, entrances);
    const first = links.length;
    linkLanes(links, coming.filter(({ to }) => !isGate[to]), choices); // prettier-ignore
    for (const link of links.slice(first)) {
      const [from, to] = [lanes[link.from], lanes[link.to]];
      link.node = junction;
      link.often = Math.abs(turnBetween(from, to)) > BACK ? 0.15 : to.rank / Math.max(1, from.rank);
    }
  }
  for (const lane of lanes) {
    lane.from = of(lane.from);
    lane.to = of(lane.to);
    delete lane.piece;
  }
  return { lanes, links, crossings: new Map() };
}
