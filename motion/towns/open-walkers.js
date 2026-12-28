/**
 * People on foot by the lines of a map, where no cars drive and where some do: in lanes from house to house, up stairs, over squares. They go along the lines of a map from one meeting of ways
 * to the next, each on a line of their own, alone or with a friend; they stop before shops, sit on benches and at tables, stand in knots and talk, and
 * where there is something to see they come to a stand, look up at it and take a picture. Where a way crosses a road they wait at the kerb for their
 * light and for who drives, as `streets` tells (`footWays`, geometry/towns/foot-ways.js, gives such ways). The same figures as `createStreetWalkers`
 * moves, for the same crowd (`createStreetLife`'s `walkers`).
 *
 * ```js
 * const walkers = createOpenWalkers({
 *   ways: [{ line: [[-40, 0], [0, 0]], width: 5 }, { line: [[0, 0], [30, 20]], width: 3 }],
 *   sights: [{ x: 0, z: 0, up: 30, from: [12, 26] }], // a tower: seen from this ring round it
 *   blocks: [{ x: 0, z: 0, r: 9 }],
 *   heightAt: () => 0,
 *   count: 60,
 *   seed: 7,
 * });
 * walkers.update(0.1, 0); // once a frame
 * ```
 *
 * @level place
 * @need people on foot in lanes without cars, over a square, before a sight, over the crossings of a real map
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { footPlace, footWay } from './pavement-ways.js';
import { createGaze, leadGaze, lookAlongRoad, lookAtGoods, lookBeside } from './street-gaze.js';

/** How people go about where they have the whole street, metres, seconds and shares. */
export const OPEN_WALKING = Object.freeze({
  pace: Object.freeze([0.8, 1.45]),
  uphill: 2.2, // how much of their pace a slope takes, times its rise by the metre
  ahead: 0.8, // how far ahead of them on their way they make for
  walls: 0.7, // how far they keep from the houses
  together: 0.42, // of those who walk, how many have somebody beside them,
  beside: 0.66, //   and how far off
  stops: 0.42, // how often one stops on the way along a street
  rest: Object.freeze([5, 24]),
  looksUp: 0.55, // of those who come by a sight, how many stop for it,
  shows: 0.6, //   and of them how many take a picture of it
  kneels: 0.14, //   and of those who stay there how many do so from a knee
  poses: 0.3, // of the pictures taken by those who stay before a sight, how many are of the friends they came with, who stand before it
  queues: 2.4, // metres back from a crossing within which those stand who wait to cross
  looks: 1.1, // seconds one looks along the road before they step onto it, and at least so many until the next car,
  gap: 6,
  over: 1.25, //   and the least pace at which it is crossed
  habits: Object.freeze({ walk: 0.62, shop: 0.2, phone: 0.16, dog: 0.02 }),
});

const MEET = 0.8, // metres at which two points of the map's lines are one
  NARROWED = 7, // times a way that runs into a wall is drawn in
  LAID = 1.25, // metres between two points of a way on foot
  STRIDE = 1.4,
  TRIES = 60, // places tried for each who stands before a sight
  GO = 0,
  REST = 1,
  KERB = 2;

// The places where ways meet, and the ways between them.
function netOf(ways) {
  const nodes = [],
    links = [],
    used = new Map(),
    keyOf = ([x, z]) => `${Math.round(x / MEET)},${Math.round(z / MEET)}`;
  for (const { line } of ways) for (const point of line) used.set(keyOf(point), (used.get(keyOf(point)) ?? 0) + 1);
  const known = new Map();
  const nodeAt = point => {
    const key = keyOf(point);
    if (!known.has(key)) known.set(key, nodes.push({ x: point[0], z: point[1], links: [] }) - 1);
    return known.get(key);
  };
  for (const { line, width = 4, crowded = 1, crosses } of ways) {
    let from = 0;
    for (let i = 1; i < line.length; i++) {
      if (i < line.length - 1 && used.get(keyOf(line[i])) < 2) continue;
      const points = line.slice(from, i + 1),
        length = points.slice(1).reduce((sum, [x, z], k) => sum + Math.hypot(x - points[k][0], z - points[k][1]), 0),
        ends = [nodeAt(points[0]), nodeAt(points.at(-1))];
      from = i;
      if (length < MEET) continue;
      const link = links.push({ points, length, width, ends, crosses, busy: crowded * length * Math.sqrt(width) }) - 1;
      for (const end of new Set(ends)) nodes[end].links.push(link);
    }
  }
  return { nodes, links };
}

const drawn = (weights, chance) => {
  const rows = Object.entries(weights);
  let left = chance * rows.reduce((sum, [, weight]) => sum + weight, 0);
  return (rows.find(([, weight]) => (left -= weight) <= 0) ?? rows[0])[0];
};

/**
 * Sets people walking.
 *
 * @param {object} o
 * @param {{ line: number[][], width?: number, crowded?: number, crosses?: number }[]} o.ways `[x, z]` lines from house to house; those that share a point meet there. `crowded` is how
 *   busy one is against others, `crosses` the number by which the traffic knows the crossing it leads over.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres: on stairs, the step's.
 * @param {{ x: number, z: number, up: number, from: number[], crowd?: number }[]} [o.sights=[]] What people stop for: its place, how many metres up they look,
 *   and between how many metres from it they stand; `crowd` of them stand there already.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things nobody walks through: a tower, a cart, a tree.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can stand at a place: not where a house reaches into a street that a map has too broad.
 * @param {(x: number, z: number) => boolean} [o.isStand] Whether one can come to a stand there to look or to talk, where that is not everywhere one walks: not in a road.
 * @param {{ x: number, y?: number, z: number, yaw: number, role?: string, perch?: number, look?: string, home?: number }[]} [o.seats=[]] Who sits or stands where and stays: `sit` unless given, `talk`, `wait`, `ground` on a
 *   step whose foot is `perch` metres lower (`stepStand`'s `seats`), `snap` for who takes a picture, `beckon` for who plays to them ...;
 *   `look` names one of the crowd's looks for them, and `home`, 0 to 1, is how late they stay: with 1 they are there all night.
 * @param {{ plan: object, signals: object, traffic: object }} [o.streets] What drives: the plan of its streets (`planStreets`), their lights (`createSignals`) and the
 *   traffic (`createStreetTraffic`, whose `peopleOn` is this one's `on`). Nobody waits at a kerb without it.
 * @param {number} o.count How many walk, those who go beside another among them.
 * @param {number} [o.talking] How many knots of two or three stand and talk.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof OPEN_WALKING} [o.walking]
 * @returns {{ figures: object[], walkers: object[], on: (id: number) => number, update: (dt: number, seconds: number) => void, middle: { x: number, z: number } }} As
 *   `createStreetWalkers` gives them; `middle` is that of all ways; `on` tells how many are on a crossing or about to
 *   step onto it.
 */
export function createOpenWalkers({
  ways,
  heightAt,
  sights = [],
  blocks = [],
  isFree = () => true,
  isStand = isFree,
  seats = [],
  streets = null,
  count,
  talking = Math.round(count / 14),
  seed = 0,
  walking = OPEN_WALKING,
}) {
  const random = mulberry32(seed + 71993),
    { nodes, links } = netOf(ways),
    along = links.map(({ busy, crosses }) => (crosses === undefined ? busy : 0)), // nobody is set down on a road
    whole = along.reduce((sum, busy) => sum + busy, 0),
    crossing = new Map(), // by crossing: how many are on it or about to be
    figures = [],
    walkers = [],
    spot = { x: 0, y: 0, z: 0 };
  if (!links.length) throw new RangeError('createOpenWalkers: a way to walk along has a length; give `ways` with two points or more');
  const anyLink = () => {
    let left = random() * whole;
    return Math.max(
      0,
      along.findIndex(busy => busy > 0 && (left -= busy) <= 0),
    );
  };

  function put(way, x, z) {
    // round what stands in the way
    for (const block of blocks) {
      const [dx, dz] = [x - block.x, z - block.z],
        off = Math.hypot(dx, dz) || 1e-3;
      if (off < block.r) [x, z] = [block.x + (dx / off) * block.r, block.z + (dz / off) * block.r];
    }
    const last = way.x.length - 1,
      gone = last < 0 ? 0 : Math.hypot(x - way.x[last], z - way.z[last]);
    if (last >= 0 && gone < 0.05) return;
    way.at.push(last < 0 ? 0 : way.at[last] + gone);
    way.x.push(x);
    way.y.push(heightAt(x, z));
    way.z.push(z);
  }
  // How far aside one goes at each place of a straight piece: their own line, and beside whatever stands on it, on the side that has room.
  function roundBlocks({ x0, z0, ux, uz, long, half, off }) {
    const met = blocks.flatMap(({ x, z, r }) => {
      const at = (x - x0) * ux + (z - z0) * uz,
        by = (z - z0) * ux - (x - x0) * uz;
      if (at < -r || at > long + r || Math.abs(by - off) > r) return [];
      const [left, right] = [by - r, by + r],
        isRight = left < -half ? true : right > half ? false : off >= by;
      return [{ at, r, by, side: isRight ? 1 : -1 }];
    });
    return s => {
      let aside = off;
      for (const { at, r, by, side } of met) {
        const wide = Math.sqrt(Math.max(0, r * r - (s - at) ** 2));
        if (wide && (aside - by) * side < wide) aside = by + wide * side;
      }
      return aside;
    };
  }
  // Lays a way along a link from one share of it to another, `aside` metres to the right of its middle; it goes on from where the last one ended.
  function lay(way, { points, length, width }, from, to, aside) {
    const last = way.x.length - 1,
      begins = last < 0 ? null : [way.x[last], way.z[last]],
      onwards = to >= from,
      line = onwards ? points : [...points].reverse(),
      [first, end] = onwards ? [from * length, to * length] : [(1 - from) * length, (1 - to) * length],
      off = clamp(aside, -1, 1) * Math.max(0.15, width / 2 - walking.walls);
    way.x.length = way.y.length = way.z.length = way.at.length = 0;
    if (begins) put(way, ...begins);
    let past = 0;
    for (let i = 1; i < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i - 1], line[i]],
        long = Math.hypot(x1 - x0, z1 - z0);
      if (long < 1e-6) continue;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
        asideAt = roundBlocks({ x0, z0, ux, uz, long, half: width / 2, off }),
        many = Math.ceil(long / LAID);
      for (let k = 0; k <= many; k++) {
        const s = clamp((long * k) / many, first - past, end - past);
        if (s < 0 || s > long) continue;
        let by = asideAt(s);
        // drawn in towards the middle from a wall
        for (let k = 0; k < NARROWED && !isFree(x0 + ux * s - uz * by, z0 + uz * s + ux * by); k++) by *= 0.72;
        put(way, x0 + ux * s - uz * by, z0 + uz * s + ux * by);
      }
      past += long;
    }
  }

  // From the end of one street on into another, and back only where there is no other.
  function goOnto(walker, seconds) {
    const { links: here } = nodes[walker.to],
      others = here.filter(link => link !== walker.link),
      total = others.reduce((sum, link) => sum + links[link].busy ** 0.5, 0);
    let left = random() * total;
    const next = others.find(link => (left -= links[link].busy ** 0.5) <= 0) ?? others[0] ?? walker.link,
      { ends } = links[next],
      isBack = ends[0] === ends[1] ? random() < 0.5 : ends[1] === walker.to;
    ask(walker, false);
    Object.assign(walker, { link: next, share: isBack ? 1 : 0, to: isBack ? ends[0] : ends[1], goal: isBack ? 0 : 1 });
    if (links[next].crosses === undefined || !streets) setOut(walker);
    else Object.assign(walker, { state: KERB, since: seconds });
  }
  // Tells the traffic that somebody is about to cross, or is over.
  function ask(walker, asked) {
    if (asked === walker.asked) return;
    walker.asked = asked;
    const { crosses } = links[walker.link];
    crossing.set(crosses, (crossing.get(crosses) ?? 0) + (asked ? 1 : -1));
  }
  // Whether one may step off the kerb: at their light, or where there is none when nothing comes.
  function mayCross(walker, seconds) {
    const { crosses: id, length } = links[walker.link],
      { plan, signals, traffic } = streets,
      [leg, end] = [id >> 1, id % 2],
      need = length / Math.max(walker.pace, walking.over),
      isLit = signals.has(plan.legs[leg][end ? 'to' : 'from']);
    if (seconds - walker.since < walking.looks || traffic.onCrossing(id) > 0) return false;
    if (isLit) return signals.walk(leg, end, seconds) && signals.left(leg, end, seconds) > need;
    return traffic.near(id) > Math.min(walking.gap, need);
  }
  function setOut(walker) {
    const link = links[walker.link],
      { friend, share, goal } = walker,
      far = Math.abs(goal - share) * link.length;
    walker.stops = far > 9 && link.crosses === undefined && random() < walking.stops;
    // who may have to wait at a kerb stops short of those who stand there
    walker.short =
      !walker.stops && nodes[walker.to].links.some(other => links[other].crosses !== undefined) ? walker.own * walking.queues : 0;
    const until = walker.stops ? lerp(share, goal, 0.25 + 0.6 * random()) : goal,
      halfWidth = Math.max(0.15, link.width / 2 - walking.walls),
      // people keep to the right, and who looks at shops goes along the houses
      aside = walker.habit === 'shop' ? (walker.own < 0.5 ? -1 : 1) : lerp(-0.35, 0.95, walker.own);
    lay(walker.way, link, share, until, aside);
    walker.aside = aside;
    walker.gone = 0;
    walker.share = until;
    walker.state = GO;
    if (!friend) return;
    const step = walking.beside / halfWidth;
    lay(friend.way, link, share, until, aside - step >= -1 ? aside - step : aside + step);
    friend.gone = 0;
  }

  const sightFor = ({ ax, az }) =>
    sights.find(({ x, z, from: [near, far] }) => {
      const off = Math.hypot(x - ax, z - az);
      return off > near && off < far;
    });
  function rest(walker, seconds) {
    const figure = figures[walker.n],
      sight = sightFor(figure);
    walker.state = REST;
    walker.until = seconds + lerp(...walking.rest, random());
    walker.sight = null;
    if (sight && random() < walking.looksUp) {
      walker.sight = sight;
      walker.shows = random() < walking.shows;
      return;
    }
    const way = walker.way,
      last = way.x.length - 1,
      along = Math.atan2(way.x[last] - way.x[last - 1], way.z[last] - way.z[last - 1]);
    if (walker.habit === 'shop') walker.turned = along - (Math.sign(walker.aside) * Math.PI) / 2;
    else walker.turned = null;
  }
  // Looks up at a sight, over a telephone or with bare eyes.
  function lookUp(figure, { x, z, up }, own, seconds, dt) {
    const [dx, dz] = [x - figure.ax, z - figure.az],
      round = wrapRadians(Math.atan2(dx, dz) - figure.yaw);
    figure.yaw += round * Math.min(1, dt * 3);
    leadGaze(
      figure.gaze,
      1,
      round * 0.5,
      -clamp(Math.atan2(up, Math.hypot(dx, dz)) * (0.55 + 0.25 * Math.sin(seconds * 0.3 + own)), 0, 0.75),
      dt,
    );
  }

  function goOn(walker, figure, pace, dt) {
    const { way } = walker;
    footPlace(way, walker.gone + walking.ahead, spot);
    const [dx, dz] = [spot.x - figure.ax, spot.z - figure.az],
      off = Math.hypot(dx, dz),
      before = figure.ground,
      paced = pace * dt;
    if (off > 0.05) figure.yaw += wrapRadians(Math.atan2(dx, dz) - figure.yaw) * Math.min(1, dt * 7);
    const moved = Math.min(paced, off);
    figure.ax += (dx / (off || 1)) * moved;
    figure.az += (dz / (off || 1)) * moved;
    walker.gone += off < walking.ahead * 1.2 ? paced : paced * 0.4;
    figure.ground = heightAt(figure.ax, figure.az);
    figure.travel += moved;
    figure.speed = pace;
    figure.talk = null;
    const steep = moved > 1e-4 ? clamp((figure.ground - before) / moved, 0, 0.5) : 0;
    walker.slowed += (1 / (1 + walking.uphill * steep) - walker.slowed) * Math.min(1, dt * 2);
  }

  function step(walker, dt, seconds) {
    const figure = figures[walker.n],
      { friend, way } = walker,
      other = friend && figures[friend.n],
      own = walker.own * 40;
    if (walker.state === REST) {
      for (const one of other ? [figure, other] : [figure]) {
        one.speed = 0;
        one.role = walker.sight ? (walker.shows && one === figure ? 'snap' : 'wait') : walker.habit === 'phone' ? 'phone' : 'wait';
        if (walker.sight) lookUp(one, walker.sight, own, seconds, dt);
        else if (walker.turned !== null) {
          one.yaw += wrapRadians(walker.turned - one.yaw) * Math.min(1, dt * 3);
          lookAtGoods(one.gaze, seconds, own + (one === other ? 7 : 0), dt);
        } else lookBeside(one.gaze, 0, seconds, own, dt);
      }
      if (seconds >= walker.until) setOut(walker);
      return;
    }
    if (walker.state === KERB) {
      const [x0, z0, x1, z1] = kerbTo(links[walker.link], walker.goal);
      for (const one of other ? [figure, other] : [figure]) {
        one.speed = 0;
        one.role = walker.habit === 'phone' ? 'phone' : 'wait';
        one.yaw += wrapRadians(Math.atan2(x1 - x0, z1 - z0) - one.yaw) * Math.min(1, dt * 3);
        lookAlongRoad(one.gaze, seconds - walker.since, dt);
      }
      if (!mayCross(walker, seconds)) return;
      ask(walker, true);
      setOut(walker);
    }
    const isOver = links[walker.link].crosses !== undefined,
      pace = Math.max(walker.pace * walker.slowed, isOver && streets ? walking.over : 0);
    goOn(walker, figure, pace, dt);
    figure.role = walker.habit === 'phone' ? 'phone' : 'walk';
    lookBeside(figure.gaze, friend ? walker.leans : 0, seconds, own, dt);
    const length = way.at.at(-1);
    if (other) {
      const share = walker.gone / (length || 1),
        behind = share * (friend.way.at.at(-1) || 0) - friend.gone;
      goOn(friend, other, clamp(pace + 1.2 * behind, 0.2, 2.2), dt);
      other.role = 'walk';
      lookBeside(other.gaze, -walker.leans, seconds, own + 3, dt);
    }
    if (walker.gone < length - walking.ahead * 0.5 - walker.short) return;
    if (walker.stops) rest(walker, seconds);
    else goOnto(walker, seconds);
  }

  // The two ends of a way over a road, as who goes over it comes to them.
  function kerbTo({ points }, goal) {
    const [from, to] = goal ? [points[0], points.at(-1)] : [points.at(-1), points[0]];
    return [...from, ...to];
  }

  const walkerOf = (n, habit, own) => ({
    ...{ n, habit, own, link: 0, share: 0, goal: 1, to: 0, aside: 0, gone: 0, state: GO, stops: false, until: 0, slowed: 1, leans: 1 },
    pace: lerp(...walking.pace, (random() + random()) / 2) * (habit === 'shop' ? 0.85 : 1),
    ...{ way: footWay(), friend: null, sight: null, shows: false, turned: null, asked: false, since: 0, short: 0 },
  });
  const figureOf = (x, z, yaw, role, more) => {
    figures.push({
      ...{ ax: x, az: z, ground: heightAt(x, z), yaw, role, ph: random() * 40, s: 0.95 + random() * 0.1, home: random() },
      ...more,
    });
    return figures.at(-1);
  };
  function putDown({ way, habit, pace }) {
    const next = Math.min(1, way.x.length - 1),
      yaw = Math.atan2(way.x[next] - way.x[0], way.z[next] - way.z[0]);
    // (no two in step)
    return figureOf(way.x[0], way.z[0], yaw, habit, { onGround: false, speed: pace, travel: random() * STRIDE, gaze: createGaze() });
  }
  for (let i = 0; i < count; i++) {
    const habit = drawn(walking.habits, random()),
      walker = walkerOf(i, habit, random()),
      isTwo = (habit === 'walk' || habit === 'shop') && i + 1 < count && random() < walking.together / (2 - walking.together);
    walker.link = anyLink();
    walker.goal = random() < 0.5 ? 0 : 1;
    walker.share = random();
    walker.to = links[walker.link].ends[walker.goal];
    if (isTwo) walker.friend = walkerOf(i + 1, 'walk', walker.own);
    setOut(walker);
    const figure = putDown(walker);
    walkers.push(walker);
    if (!isTwo) continue;
    putDown(walker.friend).home = figure.home; // they are at home at the same hours
    i++;
  }

  // ── Who stays where they are ──
  for (const { x, y, z, yaw, role = 'sit', ...more } of seats) figureOf(x, z, yaw, role, y === undefined ? more : { ground: y, ...more });
  const isOpen = (x, z) => isFree(x, z) && isStand(x, z) && blocks.every(block => Math.hypot(x - block.x, z - block.z) > block.r);
  for (const {
    x,
    z,
    from: [near, far],
    up,
    crowd = 0,
  } of sights)
    // prettier-ignore
    for (let stood = 0, tries = 0; stood < crowd && tries < crowd * TRIES; tries++) {
      const angle = random() * 2 * Math.PI,
        off = lerp(near, far, random()),
        [ax, az] = [x + Math.cos(angle) * off, z + Math.sin(angle) * off];
      if (!isOpen(ax, az) || !isOnWay(ax, az)) continue;
      const gaze = createGaze();
      Object.assign(gaze, { heed: 1, yaw: 0, pitch: -clamp(Math.atan2(up, off) * 0.7, 0, 0.75) });
      const toSight = Math.atan2(x - ax, z - az),
        shows = random() < walking.shows,
        figure = figureOf(ax, az, toSight + (random() - 0.5) * 0.3, shows ? 'snap' : 'wait', { gaze });
      stood++;
      if (!shows) continue;
      if (random() < walking.kneels) figure.manner = 'knee';
      if (random() < walking.poses) stood += poseBefore(figure, toSight);
    }
  // One, two or three friends between who takes the picture and the sight, looking back at them.
  function poseBefore(figure, toSight) {
    const count = 1 + Math.floor(random() * 2.4),
      off = 2.1 + random() * 0.9,
      yaw = toSight + Math.PI,
      stand = Array.from({ length: count }, (_, i) => {
        const aside = (i - (count - 1) / 2) * 0.52;
        return [
          figure.ax + Math.sin(toSight) * off + Math.cos(toSight) * aside,
          figure.az + Math.cos(toSight) * off - Math.sin(toSight) * aside,
        ];
      });
    if (!stand.every(([px, pz]) => isOpen(px, pz))) return 0;
    figure.yaw = toSight;
    figure.gaze.pitch *= 0.3; // the sight behind them is to be in it too
    for (const [px, pz] of stand) {
      const gaze = Object.assign(createGaze(), { heed: 1, yaw: 0, pitch: 0 });
      figureOf(px, pz, yaw + (random() - 0.5) * 0.35, 'wait', { gaze, home: figure.home });
    }
    return count;
  }
  function isOnWay(x, z) {
    // (nobody stops on a crossing to look)
    return links.some(
      ({ points, width, crosses }) =>
        crosses === undefined &&
        points.slice(1).some(([x1, z1], i) => {
          const [x0, z0] = points[i],
            share = clamp(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2 || 1), 0, 1);
          return Math.hypot(x0 + (x1 - x0) * share - x, z0 + (z1 - z0) * share - z) < width / 2 - 0.4;
        }),
    );
  }
  for (let i = 0; i < talking; i++) {
    const way = footWay(),
      share = 0.1 + 0.8 * random();
    lay(way, links[anyLink()], share, share, (random() < 0.5 ? -1 : 1) * (0.6 + 0.3 * random()));
    const [x, z] = [way.x[0], way.z[0]],
      number = random() < 0.4 ? 3 : 2,
      turn = random() * 2 * Math.PI;
    if (![0, 1, 2, 3].every(k => isOpen(x + Math.sin(k * 1.57) * 0.7, z + Math.cos(k * 1.57) * 0.7))) continue;
    for (let k = 0; k < number; k++) {
      const angle = turn + (k * 2 * Math.PI) / number,
        wide = number === 2 ? 0.44 : 0.56;
      figureOf(x + Math.sin(angle) * wide, z + Math.cos(angle) * wide, angle + Math.PI + (random() - 0.5) * 0.5, 'talk');
    }
  }

  return {
    ...{ figures, walkers, on: id => crossing.get(id) ?? 0 },
    middle: {
      x: nodes.reduce((sum, { x }) => sum + x / nodes.length, 0),
      z: nodes.reduce((sum, { z }) => sum + z / nodes.length, 0),
    },
    update(dt, seconds) {
      for (const walker of walkers) step(walker, dt, seconds);
    },
  };
}
