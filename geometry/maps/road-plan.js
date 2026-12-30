/**
 * The roads of a real map as a plan that is driven on: where they meet, which carriageway goes which way, how many lanes each has, and the places at which one slows: bends, humps and
 * crossings. `streetLanes` (motion/towns/street-lanes.js) makes the lanes of it, as of the plan of an invented town. A map breaks a road wherever anything changes and joins two carriageways by
 * scraps of a few metres: here the pieces of a road are one again, and what lies within a few metres is one junction. Worker-safe.
 *
 * ```js
 * const roads = [
 *   { line: [[0, -200], [0, 0]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // the carriageway south,
 *   { line: [[0, 0], [0, 200]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // which the map has in two
 *   { line: [[-150, 0], [0, 0]], width: 6 }, // a side road, both ways
 * ];
 * const plan = planRoads({ roads, slows: [{ x: 0, z: 90, pace: 5 }], leadsOn: ([x, z]) => Math.abs(z) > 190 || x < -140 }),
 *   net = streetLanes(plan, { through: true }); // for `createStreetTraffic`
 * plan.nodes.length; // 4: one junction and three ends
 * ```
 *
 * @level place
 * @need cars on the roads of a real map, one-way carriageways and scraps of road among them
 * @module
 */
import { lineDistance } from '../ground/path-field.js';
import { along, nearestAlong, wayThrough } from '../../math/plane/ways.js';
import { sectionAt } from '../towns/street-plan.js';

const LANE = 3.3, // metres a lane takes, about
  STEP = 2, // metres between two points of a way once it is eased
  EASED = 3, // how many of those a corner is rounded over, to each side
  LEAST = 5, // metres of its own a road has left between two junctions
  LONGEST_CUT = 0.38, // of a road, what a junction at one end may take of it
  STRAIGHT = 0.5, // radians within which two pieces that meet are one road going on
  PRESSES = 1.5, // metres a second each second: how hard one is pressed aside in a bend
  SLOWEST = 2.6, // metres a second in the sharpest of them
  ROUND = 170, // metres: a ring of one way no longer than that is a roundabout, and who is on it goes first
  TURNING = 1.5, // metres more than half its breadth that a road's end keeps for turning back
  LOOKS = 3; // points to each side by which a bend is measured

const apart = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz);

// The pieces of a line that lie within a box.
function within(line, box) {
  if (!box) return [line];
  const [x0, z0, x1, z1] = box,
    isIn = ([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
    pieces = [[]];
  line.forEach((point, i) => {
    const before = line[i - 1];
    if (before && isIn(before) !== isIn(point)) {
      // where it goes over the edge, by halves
      let [inside, outside] = isIn(point) ? [point, before] : [before, point];
      for (let n = 0; n < 20; n++) {
        const middle = [(inside[0] + outside[0]) / 2, (inside[1] + outside[1]) / 2];
        if (isIn(middle)) inside = middle;
        else outside = middle;
      }
      if (isIn(point)) pieces.push([inside]);
      else pieces.at(-1).push(inside);
    }
    if (isIn(point)) pieces.at(-1).push(point);
  });
  return pieces.filter(({ length }) => length > 1);
}

// Each end of a road that `joins` moved onto the end of another so near.
function reaching(roads) {
  const ends = roads.map(({ line }) => [line[0], line.at(-1)]),
    onto = (point, own, reach) => {
      const all = ends.flatMap((two, i) => (i === own ? [] : two)).filter(end => apart(end, point) < reach);
      return all.length ? all.reduce((best, end) => (apart(end, point) < apart(best, point) ? end : best)) : point;
    };
  return roads.map((road, i) =>
    road.joins
      ? { ...road, line: [onto(road.line[0], i, road.joins), ...road.line.slice(1, -1), onto(road.line.at(-1), i, road.joins)] }
      : road,
  );
}

// Points every two metres along a line, its corners rounded, its ends where they were.
function eased(line) {
  const way = wayThrough(line),
    count = Math.max(2, Math.round(way.length / STEP)),
    at = {},
    rough = Array.from({ length: count + 1 }, (_, i) => {
      along(way, (way.length * i) / count, at);
      return [at.x, at.z];
    });
  return rough.map((point, i) => {
    const reach = Math.min(EASED, i, count - i);
    let [x, z] = [0, 0];
    for (let n = -reach; n <= reach; n++) {
      x += rough[i + n][0];
      z += rough[i + n][1];
    }
    return reach ? [x / (2 * reach + 1), z / (2 * reach + 1)] : point;
  });
}

// The way a road goes off from one of its ends.
function headingFrom({ line }, end) {
  const way = wayThrough(line),
    [a, b] = [{}, {}],
    reach = Math.min(6, way.length);
  along(way, end ? way.length : 0, a);
  along(way, end ? way.length - reach : reach, b);
  return Math.atan2(b.x - a.x, b.z - a.z);
}
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// The roads broken wherever another one's end lies on them, so that all of them meet by their ends.
function brokenAtEnds(roads, near) {
  const ends = roads.flatMap(({ line }) => [line[0], line.at(-1)]);
  return roads.flatMap(road => {
    const way = wayThrough(road.line),
      at = {},
      cuts = ends
        .map(([x, z]) => {
          const s = nearestAlong(way, x, z);
          along(way, s, at);
          return Math.hypot(at.x - x, at.z - z) < near && s > near && s < way.length - near ? s : 0;
        })
        .filter(Boolean)
        .sort((a, b) => a - b)
        .filter((s, i, all) => !i || s - all[i - 1] > near),
      marks = [0, ...cuts, way.length];
    return marks.slice(1).map((to, i) => {
      const from = marks[i],
        pointAt = s => {
          along(way, s, at);
          return [at.x, at.z];
        };
      return { ...road, line: [pointAt(from), ...way.pts.filter((_, n) => way.at[n] > from + 0.05 && way.at[n] < to - 0.05), pointAt(to)] };
    });
  });
}

// The number of a place among those there are; what lies within `near` metres is one.
function numbered(near) {
  const places = [];
  return point => {
    const found = places.findIndex(other => apart(other, point) < near);
    return found >= 0 ? found : places.push(point) - 1;
  };
}

// Two pieces of one road that meet where nothing else does are one, and what ends inside the map and leads nowhere is no way through.
function joined(pieces, near, leadsOn) {
  const place = numbered(near);
  let roads = pieces.map(road => ({ ...road, from: place(road.line[0]), to: place(road.line.at(-1)) }));
  for (let changed = true; changed; ) {
    changed = false;
    const at = new Map();
    for (const road of roads) for (const node of [road.from, road.to]) at.set(node, [...(at.get(node) ?? []), road]);
    for (const [node, here] of at) {
      const isBlind = here.length === 1 && !leadsOn(here[0].from === node ? here[0].line[0] : here[0].line.at(-1)),
        // on a road of one way what cannot be come to, or not be left
        isTrap = here.length > 1 && here.every(({ isOneWay }) => isOneWay) && new Set(here.map(({ to }) => to === node)).size === 1;
      if (isBlind || isTrap) {
        roads = roads.filter(road => !here.includes(road));
        changed = true;
        break;
      }
      if (here.length !== 2 || here[0] === here[1]) continue;
      const [one, other] = here[0].to === node ? here : [here[1], here[0]],
        isWay = one.to === node && other.from === node,
        canTurn = !other.isOneWay || !one.isOneWay;
      if (!!one.isOneWay !== !!other.isOneWay || (!isWay && one.isOneWay)) continue;
      if (!isWay && !canTurn) continue;
      const first = one.to === node ? one.line : [...one.line].reverse(),
        next = other.from === node ? other.line : [...other.line].reverse(),
        start = one.to === node ? one.from : one.to,
        end = other.from === node ? other.to : other.from;
      if (start === end) continue; // a loop keeps a place at which it begins
      roads = roads.filter(road => road !== one && road !== other);
      roads.push({ ...(one.line.length > other.line.length ? one : other), line: [...first, ...next.slice(1)], from: start, to: end });
      changed = true;
      break;
    }
  }
  return roads;
}

// What lies at the two ends of a scrap of road is one junction, which has no road of its own between.
function drawnTogether(roads, least) {
  const same = new Map(),
    rootOf = node => (same.has(node) ? rootOf(same.get(node)) : node);
  const isEnd = node => roads.filter(({ from, to }) => from === node || to === node).length < 2;
  const kept = roads.filter(road => {
    const long = wayThrough(road.line).length,
      isScrap = long < least && road.from !== road.to && !isEnd(road.from) && !isEnd(road.to);
    if (isScrap && rootOf(road.from) !== rootOf(road.to)) same.set(rootOf(road.from), rootOf(road.to));
    return !isScrap;
  });
  // and a turn by which one only comes back to it is no road, nor a ring that no road comes to
  const own = kept.map(road => ({ ...road, from: rootOf(road.from), to: rootOf(road.to) })),
    met = new Set(own.filter(({ from, to }) => from !== to).flatMap(({ from, to }) => [from, to]));
  return own.filter(({ line, from, to }) => from !== to || (met.has(from) && wayThrough(line).length > 2 * least));
}

// The shortest way of one-way roads from the end of one back to its beginning, itself with it; metres.
function ringOf(leg, legs) {
  const far = new Map([[leg.to, leg.way.length]]),
    open = [leg.to];
  while (open.length) {
    open.sort((a, b) => far.get(b) - far.get(a));
    const node = open.pop();
    if (node === leg.from) return far.get(node);
    for (const { from, to, oneWay, way } of legs) {
      const length = far.get(node) + way.length;
      if (!oneWay || from !== node || length > ROUND || length >= (far.get(to) ?? Infinity)) continue;
      far.set(to, length);
      open.push(to);
    }
  }
  return Infinity;
}

// How sharply a way turns at a place of it: the pace that allows.
function bendPace(pts, i) {
  const [a, b, c] = [pts[Math.max(0, i - LOOKS)], pts[i], pts[Math.min(pts.length - 1, i + LOOKS)]],
    bend = turned(Math.atan2(b[0] - a[0], b[1] - a[1]), Math.atan2(c[0] - b[0], c[1] - b[1])),
    round = (apart(a, b) + apart(b, c)) / 2 / Math.max(1e-3, bend);
  return Math.max(SLOWEST, Math.sqrt(PRESSES * round));
}

/**
 * @typedef {object} MapRoad
 * @property {number[][]} line `[x, z]`, metres: its middle, or that of its one carriageway; driven the way it is drawn where it `isOneWay`.
 * @property {number} width Metres. @property {boolean} [isOneWay=false]
 * @property {number} [lanes] How many in all; by its width if not said. @property {number} [pace] Metres a second; by its lanes if not said.
 * @property {number} [rank] Who gives way at a junction: the lower. By its width if not said.
 * @property {number} [drawn=1] How much more often one turns into it than into another: a road by the houses where many live.
 * @property {number} [aside] Metres its lanes lie to the right of the line: where the two halves of a road touch.
 * @property {number} [joins] Metres within which each of its ends is the nearest end of another road: a map may leave the halves of a divided road that far from where they part.
 */

/**
 * @param {object} o
 * @param {readonly MapRoad[]} o.roads The roads to drive on: those of a car park or a yard are left out.
 * @param {number[]} [o.within] `[x0, z0, x1, z1]`, the ground there is: a road is driven as far as its edge and leads on there.
 * @param {(end: number[]) => boolean} [o.leadsOn] Whether a road that ends at `[x, z]` goes on out of sight; one that does not is nobody's way.
 * @param {{ x: number, z: number, pace: number, long?: number }[]} [o.slows=[]] Where one slows down: a hump, a crossing, a gate; `long`, metres of it (2).
 * @param {{ x: number, z: number, light: number[] }[]} [o.lines=[]] The lines painted before a light, each on the road it lies nearest to, and the `[leg, end]` by which `createSignals` knows that light.
 *   On a road of both ways it is for those who drive to the nearer end.
 * @param {number} [o.near=1.2] Metres within which two ends are one place. @param {number} [o.scrap=26] Metres of road up to which its two ends are one junction.
 * @returns {{ nodes: { x: number, z: number, legs: { leg: number, reversed: boolean }[] }[], legs: object[] }} For `streetLanes`; each of `legs` with its `slows`, `{ from, to, pace }` in
 *   metres along it, and in `lines` the light at either end, `{ s, light }`, or null.
 */
export function planRoads({ roads, within: box, leadsOn = () => false, slows = [], lines = [], near = 1.2, scrap = 26 }) {
  const isAtEdge = ([x, z]) => box && Math.min(x - box[0], z - box[1], box[2] - x, box[3] - z) < 0.5,
    inside = reaching(roads).flatMap(road => within(road.line, box).map(line => ({ ...road, line }))),
    whole = drawnTogether(
      joined(brokenAtEnds(inside, near), near, end => isAtEdge(end) || leadsOn(end)),
      scrap,
    ),
    numbers = [...new Set(whole.flatMap(({ from, to }) => [from, to]))],
    nodes = numbers.map(() => ({ x: 0, z: 0, legs: [] })),
    legs = whole.map(({ line, from, to, width, isOneWay = false, lanes, pace, rank, aside, drawn }) => {
      const way = wayThrough(eased(line)),
        isLoop = isOneWay && from === to && way.length <= ROUND, // too tight for two abreast
        each = Math.max(isOneWay ? 1 : 2, isLoop ? 1 : (lanes ?? Math.round(width / LANE))),
        many = isOneWay ? each : each - (each % 2);
      return {
        ...{ line, way, from: numbers.indexOf(from), to: numbers.indexOf(to), width, oneWay: isOneWay },
        ...{ lanes: many, laneWidth: width / many, half: width / 2, kind: 'street', crossings: [null, null] },
        ...{
          pace: pace ?? (many > (isOneWay ? 1 : 2) ? 11 : 8),
          rank: rank ?? Math.round(width),
          ...(aside && { aside }),
          ...(drawn && { drawn }),
        },
      };
    });
  legs.forEach((leg, number) => {
    nodes[leg.from].legs.push({ leg: number, reversed: false });
    nodes[leg.to].legs.push({ leg: number, reversed: true });
  });
  const onRings = legs.filter(leg => leg.oneWay && ringOf(leg, legs) <= ROUND);
  for (const leg of onRings) leg.rank += 0.5;
  const endOf = ({ leg, reversed }) => legs[leg].line.at(reversed ? -1 : 0),
    broad = Math.max(0, ...legs.map(({ half }) => half));
  for (const node of nodes) {
    const ends = node.legs.map(endOf);
    node.x = ends.reduce((sum, [x]) => sum + x, 0) / ends.length;
    node.z = ends.reduce((sum, [, z]) => sum + z, 0) / ends.length;
  }
  // a road ends where it comes clear of those it meets
  const clearOf = ({ leg, reversed }) => {
    const { way, half } = legs[leg],
      here = nodes[reversed ? legs[leg].to : legs[leg].from].legs,
      heads = headingFrom(legs[leg], reversed),
      most = Math.min(way.length * LONGEST_CUT, Math.max(0, way.length - LEAST) / 2, broad * 2 + 20);
    // whoever turns back at an end does so before it, on the road
    if (here.length < 2) return legs[leg].oneWay ? 0 : Math.min(most, half + TURNING);
    const others = here.filter(end => end.leg !== leg && Math.PI - turned(heads, headingFrom(legs[end.leg], end.reversed)) > STRAIGHT),
      // what is driven between the other roads there goes by it as well
      ends = here.filter(end => end.leg !== leg).map(end => ({ point: endOf(end), half: legs[end.leg].half })),
      ways = ends.flatMap((one, i) =>
        ends.slice(i + 1).map(other => ({ line: [one.point, other.point], half: Math.max(one.half, other.half) })),
      ),
      [at, there] = [{}, {}];
    let cut = Math.min(1.5, most);
    for (; cut < most; cut += 0.5) {
      along(way, reversed ? way.length - cut : cut, at);
      const isClear = others.every(({ leg: other }) => {
        along(legs[other].way, nearestAlong(legs[other].way, at.x, at.z), there);
        return Math.hypot(there.x - at.x, there.z - at.z) > half + legs[other].half;
      });
      if (isClear && ways.every(({ line, half: broadest }) => lineDistance(line, at.x, at.z) > half + broadest)) break;
    }
    return Math.min(most, cut + 1);
  };
  nodes.forEach(node => {
    for (const end of node.legs) (legs[end.leg].cut ??= [0, 0])[end.reversed ? 1 : 0] = clearOf(end);
  });
  for (const leg of legs) leg.lines = [null, null];
  for (const { x, z, light } of lines) {
    let [least, own] = [Infinity, null];
    for (const leg of legs) {
      const s = nearestAlong(leg.way, x, z),
        at = {};
      along(leg.way, s, at);
      const away = Math.hypot(at.x - x, at.z - z);
      if (away < least) [least, own] = [away, { leg, s }];
    }
    if (!own || least > own.leg.half) continue; // on a road that is not driven
    const { leg, s } = own;
    leg.lines[leg.oneWay || s > leg.way.length / 2 ? 1 : 0] = { s, light };
  }
  for (const leg of legs) {
    const { way, cut } = leg,
      [from, to] = [cut[0], way.length - cut[1]],
      stations = [from, ...way.at.filter(s => s > from + 0.3 && s < to - 0.3), to];
    leg.sections = stations.map(s => sectionAt(way, s));
    leg.slows = [
      ...way.pts
        .map((_, i) => ({ from: way.at[i], to: way.at[i], pace: bendPace(way.pts, i) }))
        .filter(({ from: s, pace }) => pace < leg.pace && s > from && s < to),
      ...slows.flatMap(({ x, z, pace, long = 2 }) => {
        const s = nearestAlong(way, x, z),
          at = {};
        along(way, s, at);
        return Math.hypot(at.x - x, at.z - z) < leg.half + 1 && s > from && s < to
          ? [{ from: Math.max(from, s - long / 2), to: Math.min(to, s + long / 2), pace }]
          : [];
      }),
    ].sort((a, b) => a.from - b.from);
  }
  return { nodes, legs };
}
