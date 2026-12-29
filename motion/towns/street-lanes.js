/**
 * The lanes of a street plan as ways to drive along: one for each lane of each street, and at every junction the links from each lane to
 * those it may be left for, with what each link crosses. Pure arithmetic on `planStreets`' plan; nothing drives here
 * (`street-traffic.js`).
 *
 * ```js
 * const { plan } = planQuarter({ seed: 7 }),
 *   net = streetLanes(plan, { drive: 'left' });
 * placeOn(net.lanes[0], 12, {}); // twelve metres along the first lane: `{ x, z, dx, dz }`
 *
 * // one-way streets of a real town: what drives out at an end of the map comes in again at another
 * const avenue = { kind: 'avenue', oneWay: true, lanes: 4, parking: 0, aside: 1.2, points: [[0, -90], [0, 90]] };
 * streetLanes(planStreets({ lines: [avenue, { kind: 'lane', points: [[-60, 0], [60, 0]] }] }), { through: true });
 * ```
 *
 * @level place
 * @need the lanes of a town's streets, and which leads into which
 * @module
 */

import { along, wayThrough } from '../../math/plane/ways.js';
import { MARKINGS } from '../../geometry/towns/street-markings.js';
import { beside } from '../../geometry/towns/street-plan.js';

const STRAIGHT_ON = 0.6, // radians within which one goes straight on
  PIECES = 12, // of a link
  APART = 2.5, // metres: two links nearer each other than that cannot be driven at once
  AWAY = 1, // metres of a link that leads out of the map
  BEFORE_LINE = 0.35, // metres a vehicle stops before a line
  PACES = { avenue: 12, quay: 11, street: 8.5, lane: 4.5 }, // metres a second, by the kind of street
  RANKS = { avenue: 3, quay: 3, street: 2, lane: 1 };

/**
 * A lane of a street, from one junction to the next.
 * @typedef {object} Lane
 * @property {number} id Its number among the lanes.
 * @property {number} leg The number of its street in the plan.
 * @property {boolean} reversed Whether it runs against the way the street was drawn.
 * @property {number} index 0 for the lane by the middle of the street, 1 for the next; on a one-way street 0 is the one farthest from the side driven on.
 * @property {number} offset Metres from the middle of the street to its left, as that was drawn.
 * @property {object} way The line it is driven along (math/plane/ways.js).
 * @property {number} length Its length, metres.
 * @property {number} stop Where the front of a vehicle stops before the junction ahead, metres along it.
 * @property {?number} leaves The number of the crossing it passes as it comes from a junction, or null, and `[from, to]` of it in `leavesAt`.
 * @property {?number} reaches The number of the crossing before the junction ahead, or null, and its place in `reachesAt`.
 * @property {number} from The number of the junction it comes from; `to` that it leads to.
 * @property {number} pace What is driven on it, metres a second.
 * @property {number} rank Whose street gives way: the lower.
 * @property {number[]} links The numbers of the links it may be left by.
 * @property {?number[]} [light] The street and end by which `createSignals` knows its light, where these are not `leg` and its own end; null where it has none.
 * @property {{ every: number, most: number[] }} [paces] The most it is driven at from place to place, metres a second, one figure every so many metres: for bends and humps.
 * @property {{ at: number, stay: number[] }} [halt] Where everyone stops, metres along it, and between which two times, seconds: a barrier.
 */

/**
 * A way over a junction from one lane to another.
 * @typedef {object} Link
 * @property {number} id Its number among the links.
 * @property {number} node The number of the junction.
 * @property {number} from The number of the lane it leaves; `to` of that it enters.
 * @property {'left' | 'right' | 'on' | 'back'} turn Which way it goes.
 * @property {object} way The line it is driven along; `length` its length, metres.
 * @property {number} pace The most it is driven at, metres a second.
 * @property {number[]} crosses The numbers of the links that cannot be driven while it is.
 * @property {number} [often=1] How often it is taken, beside the others of its lane.
 * @property {boolean} [isAway] It leads out of the map and in again at another end: nobody sees it driven.
 */

const headingAt = ({ pts }, end) => {
  const [a, b] = end ? [pts.at(-2), pts.at(-1)] : [pts[0], pts[1]],
    long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

// The numbers a street's crossings go by: twice its own, and one more for that at its far end.
const crossingId = (leg, end) => leg * 2 + end;

function lanesOf(leg, number, drive) {
  const isOneWay = leg.oneWay || leg.lanes === 1,
    each = isOneWay ? leg.lanes : leg.lanes / 2,
    side = drive === 'left' ? 1 : -1,
    first = isOneWay ? (1 - each) / 2 : 0.5, // widths of a lane from the middle of the street to that of the first
    lanes = [];
  for (const reversed of isOneWay ? [false] : [false, true])
    for (let index = 0; index < each; index++) {
      const offset = side * (reversed ? -1 : 1) * (index + first) * leg.laneWidth - (leg.aside ?? 0),
        points = leg.sections.map(section => beside(section, offset)),
        way = wayThrough(reversed ? points.reverse() : points),
        begins = leg.sections[0].s,
        ends = leg.sections.at(-1).s,
        // metres along the lane of a place along the street
        here = s => ((reversed ? ends - s : s - begins) * way.length) / (ends - begins),
        spanAt = end => {
          const span = leg.crossings[end];
          return span ? [here(span[reversed ? 1 : 0]), here(span[reversed ? 0 : 1])] : null;
        },
        [leaves, reaches] = reversed ? [1, 0] : [0, 1],
        ahead = spanAt(reaches);
      lanes.push({
        leg: number,
        reversed,
        index,
        each,
        offset,
        way,
        length: way.length,
        leaves: leg.crossings[leaves] ? crossingId(number, leaves) : null,
        leavesAt: spanAt(leaves),
        reaches: leg.crossings[reaches] ? crossingId(number, reaches) : null,
        reachesAt: ahead,
        stop: (ahead ? ahead[0] - MARKINGS.stopBefore - MARKINGS.stop : way.length) - BEFORE_LINE,
        from: reversed ? leg.to : leg.from,
        to: reversed ? leg.from : leg.to,
        pace: leg.pace ?? PACES[leg.kind] ?? PACES.street,
        rank: leg.rank ?? RANKS[leg.kind] ?? RANKS.street,
        links: [],
      });
    }
  return lanes;
}

// A smooth way from the end of one lane to the beginning of another, through the places told between them.
function linkWay(from, to, via = []) {
  const spots = [from.way.pts.at(-1), ...via, to.way.pts[0]],
    unit = ([ax, az], [bx, bz]) => {
      const long = Math.hypot(bx - ax, bz - az) || 1;
      return [(bx - ax) / long, (bz - az) / long];
    },
    heads = spots.map((_, i) =>
      i === 0 ? headingAt(from.way, true) : i === spots.length - 1 ? headingAt(to.way, false) : unit(spots[i - 1], spots[i + 1]),
    ),
    points = [spots[0]];
  let sharpest = { bend: 0, chord: 1, round: Infinity };
  for (let k = 0; k + 1 < spots.length; k++) {
    const [[ax, az], [bx, bz], leaves, enters] = [spots[k], spots[k + 1], heads[k], heads[k + 1]],
      chord = Math.hypot(bx - ax, bz - az),
      // a quarter circle wants its handles longer than a line that only sways
      bend = Math.acos(Math.max(-1, Math.min(1, leaves[0] * enters[0] + leaves[1] * enters[1]))),
      handle = chord * (0.33 + 0.06 * Math.min(1, bend / 1.57) + 0.28 * Math.max(0, bend / 1.57 - 1)),
      round = chord / (2 * Math.sin(Math.min(bend, 3) / 2) || 1e-6);
    if (round < sharpest.round) sharpest = { bend, chord, round };
    for (let i = 1; i <= PIECES; i++) {
      const t = i / PIECES,
        u = 1 - t,
        [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      points.push([
        k0 * ax + k1 * (ax + leaves[0] * handle) + k2 * (bx - enters[0] * handle) + k3 * bx,
        k0 * az + k1 * (az + leaves[1] * handle) + k2 * (bz - enters[1] * handle) + k3 * bz,
      ]);
    }
  }
  return { way: wayThrough(points), ...sharpest };
}

/**
 * @param {Lane} from A lane that is left at its end. @param {Lane} to The one entered.
 * @returns {number} How far one turns between them, radians, left positive.
 */
export function turnBetween(from, to) {
  const a = headingAt(from.way, true),
    b = headingAt(to.way, false);
  return Math.atan2(a[1] * b[0] - a[0] * b[1], a[0] * b[0] + a[1] * b[1]);
}

// Which lanes of the street ahead a lane may be left for: straight on into the same lane, round the near corner from the outer lane into the
// outer one, round the far corner from the inner into the inner.
function choices(lane, out, drive) {
  const near = drive === 'left' ? 1 : -1,
    outer = lane.index === lane.each - 1,
    inner = lane.index === 0,
    fits = (to, turn) => {
      if (Math.abs(turn) < STRAIGHT_ON)
        return to.index === Math.min(lane.index, to.each - 1) || (outer && to.index === to.each - 1 && to.each < lane.each);
      if (Math.sign(turn) === near) return outer && to.index === to.each - 1;
      return inner && to.index === 0;
    },
    turned = out.map(to => ({ to, turn: turnBetween(lane, to) })),
    chosen = turned.filter(({ to, turn }) => fits(to, turn));
  // where a lane would lead nowhere it may be left any way there is
  return chosen.length ? chosen : turned.filter(({ to }) => to.index === Math.min(lane.index, to.each - 1));
}

const near = (one, other) => {
  for (const [x, z] of one.pts)
    for (let i = 0; i + 1 < other.pts.length; i++) {
      const [ax, az] = other.pts[i],
        [ex, ez] = [other.pts[i + 1][0] - ax, other.pts[i + 1][1] - az],
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
      if (Math.hypot(x - ax - ex * t, z - az - ez * t) < APART) return true;
    }
  return false;
};

/**
 * Leads a lane out of the map and in again at its entrances, for a net that is made by hand or by `mappedLanes`.
 *
 * @param {Link[]} links The net's links; those made are added.
 * @param {Lane} from The lane that ends at the edge of the map.
 * @param {Lane[]} entrances The lanes that begin at such an edge. Its own street is left out where there is another.
 */
export function leadAway(links, from, entrances) {
  for (const to of entrances.filter(({ leg }) => leg !== from.leg || entrances.every(other => other.leg === leg))) {
    const [x, z] = to.way.pts[0],
      [dx, dz] = headingAt(to.way, false),
      way = wayThrough([[x - dx * AWAY, z - dz * AWAY], [x, z]]); // prettier-ignore
    from.links.push(links.length);
    links.push({
      ...{ id: links.length, node: from.to, from: from.id, to: to.id, turn: 'on', way, length: way.length },
      ...{ pace: Math.min(from.pace, to.pace), crosses: [], isAway: true },
    });
  }
}

/**
 * Joins the lanes that meet at one junction, and finds which of the links cannot be driven at once.
 *
 * @param {Link[]} links The net's links; those made are added.
 * @param {Lane[]} coming The lanes that lead to the junction.
 * @param {(from: Lane) => { to: Lane, turn: number, via?: number[][] }[]} leadsTo Where each may go on, and how far one turns for it, radians, left positive; a half turn is one
 *   back. `via`: places `[x, z]` it leads through on the way, as round an island.
 */
export function linkLanes(links, coming, leadsTo) {
  const here = [];
  for (const from of coming)
    for (const { to, turn, via } of leadsTo(from)) {
      const { way, bend, chord } = linkWay(from, to, via),
        link = {
          id: links.length,
          node: from.to,
          from: from.id,
          to: to.id,
          turn: Math.abs(turn) === Math.PI ? 'back' : Math.abs(turn) < STRAIGHT_ON ? 'on' : turn > 0 ? 'left' : 'right',
          way,
          length: way.length,
          pace:
            bend < 0.25
              ? Math.min(from.pace, to.pace)
              : Math.min(from.pace, Math.sqrt((2 * chord) / (2 * Math.sin(Math.min(bend, 3) / 2)))),
          crosses: [],
        };
      links.push(link);
      from.links.push(link.id);
      here.push(link);
    }
  here.forEach((one, i) => {
    for (const other of here.slice(i + 1))
      if (one.from !== other.from && (one.to === other.to || near(one.way, other.way) || near(other.way, one.way))) {
        one.crosses.push(other.id);
        other.crosses.push(one.id);
      }
  });
}

/**
 * Works out the lanes and links of a plan.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan. A street may carry a `pace` (metres a
 *   second) and a `rank` of its own; the lower rank gives way. With `oneWay` all its lanes go the way its line was drawn; `aside` is how many metres
 *   its lanes lie to the right of that line, where a strip for bicycles or a rank of taxis takes one side. One of no `lanes` is for people on foot.
 * @param {object} [options]
 * @param {'right' | 'left'} [options.drive='right'] The side of the road vehicles keep to.
 * @param {boolean} [options.through=false] Whether what comes to the end of a street drives on out of the map and comes in at another end; it turns back
 *   there if not, and on a one-way street it always drives on.
 * @returns {{ lanes: Lane[], links: Link[], crossings: Map<number, { leg: number, end: number, node: number }> }} `crossings`: where
 *   people cross, by the numbers the lanes give; twice the street's number, one more at its far end.
 */
export function streetLanes(plan, { drive = 'right', through = false } = {}) {
  const lanes = [],
    links = [],
    crossings = new Map();
  plan.legs.forEach((leg, number) => {
    for (const lane of lanesOf(leg, number, drive)) lanes.push({ id: lanes.length, ...lane });
    leg.crossings.forEach(
      (span, end) => span && crossings.set(crossingId(number, end), { leg: number, end, node: end ? leg.to : leg.from }),
    );
  });
  // Out of the map from the end of a lane, and in again wherever a street begins: the busier it is the sooner.
  const isEnd = node => plan.nodes[node].legs.length < 2,
    entrances = lanes.filter(({ from }) => isEnd(from) && (through || !lanes.some(({ to }) => to === from)));
  plan.nodes.forEach((_, node) => {
    const coming = lanes.filter(lane => lane.to === node),
      going = lanes.filter(lane => lane.from === node),
      isAway = entrances.length && isEnd(node) && (through || !going.length);
    if (isAway) for (const from of coming) leadAway(links, from, entrances);
    else
      linkLanes(links, coming, from => {
        const others = going.filter(to => to.leg !== from.leg);
        return others.length ? choices(from, others, drive) : going.map(to => ({ to, turn: Math.PI }));
      });
  });
  return { lanes, links, crossings };
}

/**
 * A round through the lanes of a net that passes given junctions in order and comes back to the first, for a tram or a bus.
 *
 * @param {{ lanes: Lane[], links: Link[] }} net {@link streetLanes}' net.
 * @param {number[]} nodes The numbers of the junctions to pass.
 * @returns {{ lanes: number[], links: number[] }} The lanes in order and the link that each is left by. Throws where there is no way.
 */
export function roundThrough({ lanes, links }, nodes) {
  const from = lanes.filter(lane => lane.from === nodes[0]),
    // the shortest way on from a set of lanes to those that reach a junction, and further on from there
    search = (starts, targets) => {
      const best = new Map(starts.map(lane => [lane.id, { cost: lane.length, before: null }])),
        open = [...starts];
      while (open.length) {
        open.sort((a, b) => best.get(b.id).cost - best.get(a.id).cost);
        const lane = open.pop();
        if (targets(lane)) {
          const way = [];
          for (let id = lane.id; id !== null; id = best.get(id).before) way.unshift(id);
          return way;
        }
        for (const id of lane.links) {
          const to = lanes[links[id].to],
            // a turn over the other lanes is taken where there is no other way
            cost = best.get(lane.id).cost + links[id].length + to.length + (links[id].turn === 'on' ? 0 : 5);
          if (cost < (best.get(to.id)?.cost ?? Infinity)) {
            best.set(to.id, { cost, before: lane.id });
            open.push(to);
          }
        }
      }
      return null;
    };
  for (const start of from) {
    const way = [start.id];
    let whole = true;
    for (const node of [...nodes.slice(1), nodes[0]]) {
      const last = lanes[way.at(-1)];
      if (last.to === node) continue;
      const on = search(
        last.links.map(id => lanes[links[id].to]),
        lane => lane.to === node,
      );
      if (!on) {
        whole = false;
        break;
      }
      way.push(...on);
    }
    const closing = whole && lanes[way.at(-1)].links.find(id => links[id].to === start.id);
    if (closing === undefined || closing === false) continue;
    return {
      lanes: way,
      links: way.map((id, i) => lanes[id].links.find(link => links[link].to === way[(i + 1) % way.length])),
    };
  }
  throw new RangeError(`No way through the junctions ${nodes.join(', ')} and back`);
}

/**
 * The place at so many metres along a lane or a link.
 *
 * @param {Lane | Link} piece The lane or link.
 * @param {number} s Metres along it.
 * @param {object} out Where to write `{ x, z, dx, dz }`.
 * @returns {object} out.
 */
export const placeOn = (piece, s, out) => along(piece.way, s, out);
