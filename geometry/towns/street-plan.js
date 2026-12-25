/**
 * Works out a street plan from its lines: where they meet, how far each street's own strip reaches before the junction begins, the
 * rounded corners between two streets, and the blocks of building ground the streets enclose. Lines may cross at any angle, meet end
 * to side, bend and end. Nothing is drawn here: `street-build.js` lays the streets and `city-lots.js` divides the blocks.
 * Worker-safe.
 *
 * ```js
 * const plan = planStreets({
 *   lines: [
 *     { kind: 'avenue', points: [[-80, 0], [80, 0]] },
 *     { kind: 'street', points: [[0, -60], [0, 60]] },
 *   ],
 * });
 * plan.nodes.length; // 5: one crossing and four ends
 * ```
 *
 * @level place
 * @need a net of streets, with its crossings and building plots
 * @module
 */

import { lineCrossing, polygonArea } from '../../math/plane/polygon.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { STREET_KINDS, streetLine } from './street-kinds.js';

const SAME_PLACE = 1.5; // metres within which two crossings are one junction, and an end counts as lying on another line
const NEARLY_STRAIGHT = 0.12; // radians from a straight line within which a street runs on past a junction with no corner
const CORNER_STEPS = 8; // pieces of a rounded kerb: an even number, so that its middle faces the corner of the block
const STEP = 9; // metres between two cross-sections of a street, at most, so that it follows the ground
const LEAST_LEG = 6; // metres of its own a street has to keep between two junctions
/** Where people cross at a junction, metres: how far from it the crossing begins, how broad it is, and the length its kerbs slope over. */
export const CROSSING = Object.freeze({ gap: 0.7, width: 3, slope: 0.7 });
const LEAST_CROSSED = 26; // metres of its own a street has to have for a crossing at each end
const STRAIGHT_ENOUGH = 0.02; // the sine of a turn that a block's outline leaves out

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const leftOf = ([x, z]) => [z, -x];
const moved = (point, way, distance) => [point[0] + way[0] * distance, point[1] + way[1] * distance];

// Every place where two of the lines cross or one ends on another, as [line, metres along it, x, z] rows.
function crossings(ways) {
  const found = [];
  for (let first = 0; first < ways.length; first++) {
    for (let second = first + 1; second < ways.length; second++) {
      eachPair(ways[first], ways[second], (s, t, x, z) => found.push([first, s, x, z], [second, t, x, z]));
    }
  }
  return found;
}

function eachPair(one, other, give) {
  for (let i = 0; i + 1 < one.pts.length; i++) {
    for (let j = 0; j + 1 < other.pts.length; j++) {
      const a = one.pts[i],
        b = other.pts[j],
        lengthA = one.at[i + 1] - one.at[i],
        lengthB = other.at[j + 1] - other.at[j],
        wayA = [(one.pts[i + 1][0] - a[0]) / lengthA, (one.pts[i + 1][1] - a[1]) / lengthA],
        wayB = [(other.pts[j + 1][0] - b[0]) / lengthB, (other.pts[j + 1][1] - b[1]) / lengthB],
        crossing = lineCrossing(a, wayA, b, wayB);
      if (!crossing) continue;
      const s = dot([crossing[0] - a[0], crossing[1] - a[1]], wayA),
        t = dot([crossing[0] - b[0], crossing[1] - b[1]], wayB);
      if (s < -SAME_PLACE || s > lengthA + SAME_PLACE || t < -SAME_PLACE || t > lengthB + SAME_PLACE) continue;
      give(one.at[i] + Math.min(lengthA, Math.max(0, s)), other.at[j] + Math.min(lengthB, Math.max(0, t)), crossing[0], crossing[1]);
    }
  }
}

// The junctions, and on every line the metres at which it passes each: [{ s, node }] in order, its ends among them.
function junctions(lines, ways) {
  const nodes = [],
    stops = lines.map(() => []);
  const nodeAt = (x, z) => {
    let node = nodes.findIndex(other => Math.hypot(other.x - x, other.z - z) < SAME_PLACE);
    if (node < 0) node = nodes.push({ x, z, legs: [], corners: [] }) - 1;
    return node;
  };
  const stopAt = (line, s, node) => {
    if (!stops[line].some(stop => stop.node === node)) stops[line].push({ s, node });
  };
  for (const [line, s, x, z] of crossings(ways)) stopAt(line, s, nodeAt(x, z));
  ways.forEach((way, line) => {
    const first = way.pts[0],
      last = way.pts.at(-1);
    stopAt(line, 0, nodeAt(first[0], first[1]));
    stopAt(line, way.length, nodeAt(last[0], last[1]));
    stops[line].sort((a, b) => a.s - b.s);
  });
  return { nodes, stops };
}

// A line's points between two places on it, both ends among them.
function stretch(way, from, to) {
  const place = {},
    pointAt = s => {
      along(way, s, place);
      return [place.x, place.z];
    },
    between = way.pts.filter((_, i) => way.at[i] > from + 0.05 && way.at[i] < to - 0.05);
  return wayThrough([pointAt(from), ...between, pointAt(to)]);
}

// A leg as seen by who stands at one of its ends and looks along it: the way it goes, half its width, its pavements left and right.
function outgoing(legs, { leg, reversed }) {
  const { way, half, walks } = legs[leg],
    [from, to] = reversed ? [way.pts.at(-1), way.pts.at(-2)] : [way.pts[0], way.pts[1]],
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    direction = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  return { direction, half, left: walks[reversed ? 1 : 0], right: walks[reversed ? 0 : 1] };
}

// The corner between one leg and the next round a junction, counter-clockwise from above, before the junction's size is known: where
// the kerbs and where the house fronts meet, how far along each leg that lies, and the rounding that fits.
function cornerOf(node, one, next, radius) {
  const here = [node.x, node.z],
    turn =
      (Math.atan2(-next.direction[1], next.direction[0]) - Math.atan2(-one.direction[1], one.direction[0]) + Math.PI * 4) % (Math.PI * 2),
    kerbLines = [one.half, next.half],
    frontLines = [one.half + one.left, next.half + next.right],
    meet = ([a, b]) =>
      lineCrossing(moved(here, leftOf(one.direction), a), one.direction, moved(here, leftOf(next.direction), -b), next.direction),
    reach = point => [
      dot([point[0] - here[0], point[1] - here[1]], one.direction),
      dot([point[0] - here[0], point[1] - here[1]], next.direction),
    ];
  if (one === next) return { turn: Math.PI * 2, needs: [0, 0], kerb: null, front: null, round: 0 };
  if (Math.abs(turn - Math.PI) < NEARLY_STRAIGHT) return { turn, needs: [0, 0], kerb: null, front: null, round: 0 };
  const kerb = meet(kerbLines),
    front = meet(frontLines);
  if (turn > Math.PI) return { turn, needs: [0, 0], kerb, front, round: 0 };
  const round = radius / Math.tan(turn / 2),
    kerbReach = reach(kerb),
    frontReach = reach(front);
  return {
    turn,
    needs: [Math.max(kerbReach[0] + round, frontReach[0]), Math.max(kerbReach[1] + round, frontReach[1])],
    kerb,
    front,
    round,
  };
}

// The points of a rounded kerb between the two places where it leaves the straight ones.
function roundedKerb({ kerb, round, turn }, radius, one, next) {
  const from = moved(kerb, one.direction, round),
    to = moved(kerb, next.direction, round),
    towards = [one.direction[0] + next.direction[0], one.direction[1] + next.direction[1]],
    long = Math.hypot(towards[0], towards[1]),
    middle = moved(kerb, [towards[0] / long, towards[1] / long], radius / Math.sin(turn / 2)),
    begin = Math.atan2(from[1] - middle[1], from[0] - middle[0]);
  let sweep = Math.atan2(to[1] - middle[1], to[0] - middle[0]) - begin;
  if (sweep > Math.PI) sweep -= Math.PI * 2;
  if (sweep < -Math.PI) sweep += Math.PI * 2;
  return Array.from({ length: CORNER_STEPS + 1 }, (_, i) => {
    const angle = begin + (sweep * i) / CORNER_STEPS;
    return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
  });
}

// Where people cross a leg: `[from, to]` in metres along it near each of its ends, or null where nobody needs to.
function crossingsOf(leg, nodes) {
  const own = leg.way.length - leg.cut[0] - leg.cut[1],
    { gap, width, slope } = CROSSING,
    first = leg.cut[0] + gap + slope,
    last = leg.way.length - leg.cut[1] - gap - slope,
    crossed = node => nodes[node].legs.length > 2 && own >= LEAST_CROSSED && leg.lanes > 1;
  return [crossed(leg.from) ? [first, first + width] : null, crossed(leg.to) ? [last - width, last] : null];
}

// The cross-sections of a leg between its junctions: each its place, its metres along the leg, and the way to its left, longer
// where the street bends so that its edges stay as far apart as elsewhere.
function sectionsOf(leg) {
  const { way, cut, crossings: crossed } = leg,
    from = cut[0],
    to = way.length - cut[1],
    kerbs = crossed.flatMap(span => (span ? [span[0] - CROSSING.slope, ...span, span[1] + CROSSING.slope] : [])),
    stations = [from, to, ...way.at.filter(s => s > from + 0.3 && s < to - 0.3), ...kerbs].sort((a, b) => a - b),
    all = [];
  stations.forEach((s, i) => {
    all.push(s);
    const gap = (stations[i + 1] ?? s) - s,
      pieces = Math.ceil(gap / STEP);
    for (let piece = 1; piece < pieces; piece++) all.push(s + (gap * piece) / pieces);
  });
  return all.map(s => sectionAt(way, s));
}

/**
 * The cross-section of a street at a place along it.
 *
 * @param {{ pts: number[][], at: number[], length: number, closed: boolean }} way The street's line (`wayThrough`, math/plane/ways.js).
 * @param {number} distance Metres along it.
 * @returns {{ x: number, z: number, s: number, left: number[] }} The place, and the way to its left, a little longer than one where
 *   the line bends.
 */
export function sectionAt(way, distance) {
  const place = {};
  along(way, distance, place);
  const { x, z, dx, dz, i } = place,
    long = Math.hypot(dx, dz) || 1,
    left = leftOf([dx / long, dz / long]);
  if (distance - way.at[i] < 0.01 && i > 0) {
    const before = [way.pts[i][0] - way.pts[i - 1][0], way.pts[i][1] - way.pts[i - 1][1]],
      other = leftOf([before[0] / Math.hypot(...before), before[1] / Math.hypot(...before)]),
      sum = [left[0] + other[0], left[1] + other[1]],
      most = Math.max(0.5, dot(sum, sum) / 2);
    return { x, z, s: distance, left: [sum[0] / most, sum[1] / most] };
  }
  return { x, z, s: distance, left };
}

/**
 * A point to one side of a cross-section.
 *
 * @param {{ x: number, z: number, left: number[] }} section The cross-section.
 * @param {number} offset Metres to its left; negative to its right.
 * @returns {number[]} `[x, z]`.
 */
export const beside = ({ x, z, left }, offset) => [x + left[0] * offset, z + left[1] * offset];

// Round every junction: its legs in order, how far each is cut back, and then its corners with their points.
function shapeJunction(node, legs, cornerRadius) {
  node.legs.sort((a, b) => {
    const angle = end => {
      const [x, z] = outgoing(legs, end).direction;
      return Math.atan2(-z, x);
    };
    return angle(a) - angle(b);
  });
  const views = node.legs.map(end => outgoing(legs, end)),
    corners = views.map((view, i) => {
      const next = views[(i + 1) % views.length],
        radius = Math.min(cornerRadius, 1.6 + Math.min(view.half, next.half));
      return { ...cornerOf(node, view, next, radius), radius };
    }),
    cuts = views.map(() => 0);
  corners.forEach(({ needs }, i) => {
    const next = (i + 1) % views.length;
    cuts[i] = Math.max(cuts[i], needs[0]);
    cuts[next] = Math.max(cuts[next], needs[1]);
  });
  node.legs.forEach(({ leg, reversed }, i) => (legs[leg].cut[reversed ? 1 : 0] = cuts[i]));
  return { views, corners };
}

function layCorners(node, legs, { views, corners }) {
  const endOf = ({ leg, reversed }) => {
    const { sections } = legs[leg],
      section = reversed ? sections.at(-1) : sections[0];
    // seen from the junction, what is left of a leg that was drawn towards it is its right
    return { at: offset => beside(section, reversed ? -offset : offset), left: section.left.map(n => (reversed ? -n : n)) };
  };
  node.corners = corners.map((corner, i) => {
    const j = (i + 1) % views.length,
      one = endOf(node.legs[i]),
      next = endOf(node.legs[j]),
      kerbPoints = corner.round ? roundedKerb(corner, corner.radius, views[i], views[j]) : corner.kerb ? [corner.kerb] : [];
    return {
      legs: [i, j],
      turn: corner.turn,
      kerb: [one.at(views[i].half), ...kerbPoints, next.at(-views[j].half)],
      front: [one.at(views[i].half + views[i].left), ...(corner.front ? [corner.front] : []), next.at(-views[j].half - views[j].right)],
      land: [one.left, next.left.map(n => -n)],
    };
  });
}

// The blocks: walk along a leg with the ground to the left, turn at each junction into the leg before in order, until back.
function blocksOf(nodes, legs) {
  const walked = new Set(),
    blocks = [],
    key = (leg, reversed) => leg * 2 + (reversed ? 1 : 0);
  for (let start = 0; start < legs.length * 2; start++) {
    if (walked.has(start)) continue;
    const points = [],
      sides = [];
    let leg = start >> 1,
      reversed = (start & 1) === 1;
    while (!walked.has(key(leg, reversed))) {
      walked.add(key(leg, reversed));
      const { sections, half, walks, to, from } = legs[leg],
        offset = reversed ? -(half + walks[1]) : half + walks[0],
        bent = sections.slice(1, -1).filter((_, i) => legs[leg].way.at.some(s => Math.abs(s - sections[i + 1].s) < 0.01));
      for (const section of reversed ? bent.reverse() : bent) {
        points.push(beside(section, offset));
        sides.push(leg);
      }
      const node = nodes[reversed ? from : to],
        arrived = node.legs.findIndex(end => end.leg === leg && end.reversed === !reversed),
        before = (arrived + node.legs.length - 1) % node.legs.length,
        corner = node.corners[before],
        next = node.legs[before];
      // the corner's front points run from the leg before to the one arrived on; walked the other way round here
      const turned = corner.front.length === 3 ? [corner.front[1]] : [corner.front.at(-1), corner.front[0]];
      turned.forEach((point, i) => {
        points.push(point);
        sides.push(i === turned.length - 1 ? next.leg : leg);
      });
      ({ leg, reversed } = next);
    }
    blocks.push(tidied(points, sides));
  }
  return blocks;
}

// An outline without the points at which it runs straight on.
function tidied(points, sides) {
  const outline = [],
    legs = [];
  points.forEach((point, i) => {
    const before = points[(i + points.length - 1) % points.length],
      after = points[(i + 1) % points.length],
      a = [point[0] - before[0], point[1] - before[1]],
      b = [after[0] - point[0], after[1] - point[1]],
      size = Math.hypot(...a) * Math.hypot(...b);
    if (Math.hypot(...b) < 0.05) return;
    if (size > 0 && Math.abs(a[0] * b[1] - a[1] * b[0]) / size < STRAIGHT_ENOUGH && dot(a, b) > 0) return;
    outline.push(point);
    legs.push(sides[i]);
  });
  return { outline, legs, outer: polygonArea(outline) <= 0 };
}

/**
 * Lays out a street plan: the junctions, the streets between them and the blocks they enclose.
 *
 * @param {object} options
 * @param {Array<{ points: number[][], kind?: string }>} options.lines The streets' middle lines, `[x, z]` in metres, each with the name
 *   of its kind and any property of its own ({@link geometry/towns/street-kinds!streetLine streetLine}). Where two cross, or one ends on another, there is a junction.
 * @param {Object<string, object>} [options.kinds] Kinds of street by name (`STREET_KINDS`, street-kinds.js).
 * @param {number} [options.cornerRadius=6] How widely the kerbs of a junction are rounded, metres; less where a street is narrow.
 * @returns {{ nodes: object[], legs: object[], blocks: object[] }} `nodes`: `{ x, z, legs, corners }`, each corner with the points of
 *   its `kerb`, those of the house fronts behind it (`front`) and the ways from the kerb to the land at its two ends (`land`). `legs`: the streets between two junctions, each the line's numbers with its
 *   `way`, `from` and `to` (numbers of nodes), `cut` (metres each junction takes of it), `crossings` (`[from, to]` in metres along it
 *   where people cross near each end, or null) and `sections`. `blocks`: `{ outline, legs,
 *   outer }`, counter-clockwise seen from above, `legs` the street along each side; `outer` is the ground outside all of them. Throws
 *   where two junctions lie too near each other for the street between them.
 */
export function planStreets({ lines, kinds = STREET_KINDS, cornerRadius = 6 }) {
  const whole = lines.map(line => streetLine(line, kinds)),
    ways = whole.map(line => wayThrough(line.points)),
    { nodes, stops } = junctions(whole, ways),
    legs = [];
  whole.forEach((line, i) => {
    for (let stop = 0; stop + 1 < stops[i].length; stop++) {
      const from = stops[i][stop],
        to = stops[i][stop + 1],
        leg = legs.push({ ...line, line: i, way: stretch(ways[i], from.s, to.s), from: from.node, to: to.node, cut: [0, 0] }) - 1;
      nodes[from.node].legs.push({ leg, reversed: false });
      nodes[to.node].legs.push({ leg, reversed: true });
    }
  });
  const shapes = nodes.map(node => shapeJunction(node, legs, cornerRadius));
  for (const leg of legs) {
    if (leg.way.length - leg.cut[0] - leg.cut[1] < LEAST_LEG) {
      const [x, z] = leg.way.pts[0];
      throw new RangeError(`Two junctions lie too near each other on street ${leg.line}, at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    leg.crossings = crossingsOf(leg, nodes);
    leg.sections = sectionsOf(leg);
  }
  nodes.forEach((node, i) => layCorners(node, legs, shapes[i]));
  return { nodes, legs, blocks: blocksOf(nodes, legs) };
}
