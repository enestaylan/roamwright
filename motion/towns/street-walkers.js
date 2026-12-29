/**
 * The people of a town of today on foot: they go along the pavements and round the corners, wait at the kerb for their light or for
 * a gap, cross, stop before a shop or over a telephone, sit on the benches and stand and talk. It moves the figures of an ordinary crowd
 * (`rendering/people/crowd-system.js`) as their keeper; the crowd draws them, and lets them step round one another.
 *
 * ```js
 * const plan = planStreets({ lines: [{ kind: 'avenue', points: [[-80, 0], [80, 0]] }, { kind: 'street', points: [[0, -60], [0, 60]] }] });
 * const walkers = createStreetWalkers({ plan, heightAt: groundAt, signals: createSignals(plan), count: 20 });
 * ```
 *
 * @level place
 * @need people of a town who keep to the pavement and wait at the kerb
 * @module
 */

import { drawnOf, mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { STOP_FORM, stopPlaces } from '../../geometry/towns/street-stop.js';
import { shareTalk } from '../people/crowd-talk.js';
import { footPlace, footWay, pavementWays } from './pavement-ways.js';
import { LOOKS_FOR, createGaze, lookAlongRoad, lookAtGoods, lookBeside, lookCrossing } from './street-gaze.js';

/** How people go about, metres and seconds. */
export const WALKING = Object.freeze({
  pace: [1.05, 1.6],
  over: 1.6, // the least anyone goes at over a road
  ahead: 0.75, // how far ahead of them on their way they make for
  gap: 3.4, // seconds until the next vehicle at which one steps onto the road
  asks: [3.5, 12], // seconds of waiting after which who drives is to let them over, and after which it is the drivers' turn again
  walkOver: 0.45, // of those at a corner with a crossing, how many cross
  stops: { shop: 0.5, phone: 0.32, walk: 0.1, dog: 0.55 }, // how often who does what stops on the way along a street
  rest: [6, 26],
  together: 0.26, // of those who walk or shop, how many have somebody beside them,
  beside: 0.68, //   how far off,
  behind: 0.95, //   and how far behind where there is no room
  reads: 0.4, // of those with a telephone, how many look at it as they walk
});

/** Which of the people do what, as weights: what a row of the crowd's looks `does` (crowd-today.js). */
export const WALKERS = Object.freeze({ walk: 0.55, shop: 0.2, phone: 0.23, dog: 0.02 });

const GO = 0, // along their way
  KERB = 1, // waits to cross
  STRIDE = 1.4, // metres, about
  REST = 2; // stands before a shop or over a telephone

/**
 * One on foot.
 * @typedef {object} Walker
 * @property {number} n Their number among the `figures`.
 * @property {string} habit What they do.
 * @property {?Walker} friend Who goes beside them, and does all they do (they are not among the `walkers`).
 * @property {number} leg The number of the street they are at; `side` and `end` with it (`pavement-ways.js`).
 */

/**
 * Sets people walking.
 *
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} o.plan The streets.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {ReturnType<typeof import('./signal-phases.js').createSignals>} o.signals The traffic lights.
 * @param {{ near: (id: number) => number, onCrossing: (id: number) => number }} [o.traffic] What drives (`createStreetTraffic`).
 * @param {Array<{ kind: string, x: number, y: number, z: number, ax: number, az: number }>} [o.items] What stands on the pavements: people sit
 *   on its benches, and wait at its stops.
 * @param {number} o.count How many walk, those who go beside another among them.
 * @param {number} [o.talking] How many knots of two or three stand and talk.
 * @param {number} [o.waiting=0.5] How full the stops of trams and buses are, 0 to 1.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] A place kept free for a while (kept-free.js): they wait before it, and nobody begins or stands in it.
 * @param {(street: object) => number} [o.crowded] How busy the pavements of a street are, against others.
 * @param {typeof WALKERS} [o.habits]
 * @param {typeof WALKING} [o.walking]
 * @returns {{ figures: object[], walkers: Walker[], on: (id: number) => number, update: (dt: number, seconds: number) => void }} `figures`: the list for the crowd's
 *   `addCrowd`, which puts its own records in their places. `on`: how many are on a crossing or about to step onto it, by its number (`street-lanes.js`).
 *   `update` moves them, once a frame before the crowd's own.
 */
export function createStreetWalkers({
  plan,
  heightAt,
  signals,
  traffic = { near: () => Infinity, onCrossing: () => 0 },
  items = [],
  count,
  talking = Math.round(count / 14),
  waiting = 0.5,
  free = null,
  seed = 0,
  crowded = ({ lanes, walks }) => (0.4 + lanes * 0.4) * Math.min(1.4, walks[0] / 3),
  habits = WALKERS,
  walking = WALKING,
}) {
  const random = mulberry32(seed + 60013),
    ways = pavementWays(plan, { heightAt }),
    { legs } = plan,
    walkers = [],
    company = [], // those of them who have a friend beside them
    figures = [], // the walkers in their order, and then those who stay where they are
    crossing = new Map(), // by crossing: how many are on it, or about to be
    weights = legs.map(leg => crowded(leg) * leg.way.length),
    whole = weights.reduce((sum, weight) => sum + weight, 0),
    spot = { x: 0, y: 0, z: 0 },
    turnedTo = (leg, side) => {
      // the way from the road to the houses
      const { left } = legs[leg].sections[0];
      return Math.atan2(side * left[0], side * left[1]);
    };
  const anyLeg = () => {
    let left = random() * whole;
    const found = weights.findIndex(weight => (left -= weight) <= 0);
    return found < 0 ? 0 : found;
  };
  const crossingOf = ({ leg, end }) => leg * 2 + end;
  const tell = (walker, by) => {
    const id = crossingOf(walker);
    crossing.set(id, (crossing.get(id) ?? 0) + by);
  };
  // people keep to the right of a pavement, each on a line of their own
  const shareOf = ({ own, side }, onwards) => own * 0.55 + (onwards * side > 0 ? 0 : 0.45);

  // Lays a way for one, and beside it another for whoever goes with them: `fill` is told the share of the pavement and how far aside.
  function lay(walker, share, aside, fill) {
    const { friend, leg, side } = walker,
      made = fill(walker.way, share, aside);
    if (!friend) return made;
    const [least, most] = ways.room(leg, side),
      apart = walking.beside / (most - least),
      fits = apart < 0.9,
      other = !fits ? share : share + apart <= 1 ? share + apart : share - apart;
    friend.lags = fits ? 0.06 : walking.behind;
    fill(friend.way, clamp(other, 0, 1), aside + walking.beside * (aside > 0 ? -1 : 1));
    friend.gone = 0;
    return made;
  }

  function goAlong(walker, from, end, on) {
    const { leg, side, habit } = walker,
      to = ways.stand(leg, end, walker.aside),
      onwards = to > from ? 1 : -1,
      share = shareOf(walker, onwards),
      far = Math.abs(to - from);
    walker.end = end;
    walker.does = habit === 'phone' && random() < walking.reads ? 'phone' : 'walk';
    walker.rests = far > 14 && random() < walking.stops[habit];
    if (walker.rests) {
      const at = from + onwards * (6 + random() * (far - 10));
      lay(walker, habit === 'shop' ? 1 : share, 0, (way, line) => ways.along(way, leg, side, from, at, line, on));
      walker.from = at;
    } else lay(walker, share, 0, (way, line) => ways.along(way, leg, side, from, to, line, on));
    walker.then = walker.rests ? 'rest' : 'corner';
    walker.gone = 0;
    walker.state = GO;
  }

  // At a corner: over the street, or round the corner and then over the next one or along it.
  function choose(walker) {
    const { leg, end } = walker,
      may = legs[leg].crossings[end] !== null;
    walker.gone = 0;
    walker.state = GO;
    if (may && !walker.crossed && random() < walking.walkOver) {
      lay(walker, 0, walker.aside, (way, _line, aside) => ways.brink(way, leg, end, walker.side, aside, walker.back, true));
      walker.then = 'kerb';
      return;
    }
    const cornered = lay(walker, shareOf(walker, end ? 1 : -1), walker.aside, (way, share, aside) =>
      ways.corner(way, leg, end, walker.side, share, aside, true),
    );
    Object.assign(walker, cornered);
    walker.crossed = false;
    walker.then = 'cornered';
  }

  function arrive(walker, seconds) {
    const { then } = walker;
    if (then === 'corner') return choose(walker);
    if (then === 'kerb') {
      walker.state = KERB;
      walker.since = seconds;
      return undefined;
    }
    if (then === 'over') {
      ask(walker, false);
      walker.side = -walker.side;
      walker.crossed = true;
      // on round the corner, or away along the street just crossed
      return random() < 0.75 ? choose(walker) : goAlong(walker, ways.stand(walker.leg, walker.end, walker.aside), 1 - walker.end, true);
    }
    if (then === 'cornered') {
      const { leg, end } = walker;
      if (legs[leg].crossings[end] && random() < walking.walkOver) return choose(Object.assign(walker, { crossed: false }));
      return goAlong(walker, ways.stand(leg, end), 1 - end, true);
    }
    walker.state = REST;
    walker.until = seconds + lerp(walking.rest[0], walking.rest[1], random());
    if (walker.habit === 'shop') figures[walker.n].yaw = turnedTo(walker.leg, walker.side) + (random() - 0.5) * 0.5;
    else if (walker.friend) walker.talks = 0.8; // they stand and talk, once they have come to a stand
    return undefined;
  }

  // Two who have stopped turn to each other and talk.
  function talkTogether(walker, dt) {
    if (!(walker.talks > 0)) return;
    walker.talks -= dt;
    const two = [figures[walker.n], figures[walker.friend.n]],
      [a, b] = two;
    a.yaw = Math.atan2(b.ax - a.ax, b.az - a.az) + 0.3;
    b.yaw = Math.atan2(a.ax - b.ax, a.az - b.az) - 0.3;
    if (walker.talks > 0) return;
    const places = two.map(({ ax, az, yaw }) => ({ x: ax, z: az, yaw }));
    shareTalk(two, places);
  }

  function ask(walker, asked) {
    if (asked === walker.asked) return;
    walker.asked = asked;
    tell(walker, asked ? 1 : -1);
  }

  // Whether one may step off the kerb.
  function mayCross(walker, seconds) {
    const { leg, end } = walker,
      id = crossingOf(walker),
      node = end ? legs[leg].to : legs[leg].from,
      need = (2 * legs[leg].half) / Math.max(walker.pace, walking.over);
    const lit = signals.has(node),
      may = !lit || (signals.walk(leg, end, seconds) && signals.left(leg, end, seconds) > need);
    // who turns into the street lets those over who have their light, and anyone who has waited long enough
    ask(walker, may && (lit || (seconds - walker.since) % walking.asks[1] > walking.asks[0]));
    if (seconds - walker.since < LOOKS_FOR) return false;
    if (lit) return may && traffic.onCrossing(id) === 0;
    return traffic.onCrossing(id) === 0 && traffic.near(id) > Math.min(walking.gap, need);
  }

  // What one stands and does at the kerb, before a window, over a telephone or with a friend.
  function stand(walker, figure, doing) {
    figure.role = walker.habit === 'phone' ? 'phone' : figure.talk ? 'talk' : 'wait';
    figure.speed = 0;
    doing(figure.gaze);
  }

  // Moves a figure along its way, `paced` metres: they make for a place a little ahead of them, and so round its corners.
  function goOn(walker, figure, paced, pace) {
    const { way } = walker;
    footPlace(way, walker.gone + walking.ahead, spot);
    if (free?.holds(spot.x, spot.z)) {
      figure.speed = 0;
      return;
    }
    const dx = spot.x - figure.ax,
      dz = spot.z - figure.az,
      off = Math.hypot(dx, dz);
    if (off > 0.05) figure.yaw = Math.atan2(dx, dz);
    const moved = Math.min(paced, off);
    figure.ax += Math.sin(figure.yaw) * moved;
    figure.az += Math.cos(figure.yaw) * moved;
    walker.gone += off < walking.ahead * 1.15 ? paced : paced * 0.4;
    figure.ground = footPlace(way, walker.gone, spot).y;
    figure.travel += moved;
    figure.speed = pace;
    figure.talk = null;
  }

  // Who goes with somebody stands when they stand, and keeps beside them as they walk.
  function follow(walker, dt, seconds) {
    const { friend, then, state } = walker,
      figure = figures[friend.n],
      own = friend.own * 40;
    if (state !== GO) {
      if (state === REST && walker.habit === 'shop') figure.yaw = turnedTo(walker.leg, walker.side) - 0.15;
      stand(friend, figure, gaze => {
        if (state === KERB) lookAlongRoad(gaze, seconds - walker.since - 0.4, dt);
        else if (walker.habit === 'shop') lookAtGoods(gaze, seconds, own, dt);
        else lookBeside(gaze, 0, seconds, own, dt);
      });
      return;
    }
    const share = walker.gone / (walker.way.at.at(-1) || 1),
      length = friend.way.at.at(-1),
      behind = share * length - friend.lags - friend.gone,
      pace = clamp((then === 'over' ? Math.max(walker.pace, walking.over) : walker.pace) + 1.2 * behind, 0.3, 2.4);
    if (friend.gone < length - 0.03) goOn(friend, figure, pace * dt, pace);
    else figure.speed = 0;
    figure.role = figure.speed ? 'walk' : 'wait';
    if (then === 'over') lookCrossing(figure.gaze, share, dt);
    else lookBeside(figure.gaze, sideOf(figure, figures[walker.n]), seconds, own, dt);
  }

  // On which side of one another is: 1 their left, -1 their right, 0 when they are not beside them.
  function sideOf(one, other) {
    const [dx, dz] = [other.ax - one.ax, other.az - one.az],
      left = dx * Math.cos(one.yaw) - dz * Math.sin(one.yaw);
    return Math.abs(left) > 0.35 && Math.hypot(dx, dz) < 1.3 ? Math.sign(left) : 0;
  }

  function step(walker, dt, seconds) {
    const { way, friend } = walker,
      figure = figures[walker.n],
      { gaze } = figure,
      own = walker.own * 40;
    if (walker.state === KERB) {
      stand(walker, figure, () => lookAlongRoad(gaze, seconds - walker.since, dt));
      if (!mayCross(walker, seconds)) return;
      ask(walker, true);
      lay(walker, shareOf(walker, walker.end ? 1 : -1), walker.aside, (line, share, aside) =>
        ways.over(line, walker.leg, walker.end, walker.side, share, aside, true),
      );
      walker.then = 'over';
      walker.gone = 0;
      walker.does = 'walk';
      walker.state = GO;
    }
    if (walker.state === REST) {
      stand(walker, figure, () => {
        if (walker.habit === 'shop') lookAtGoods(gaze, seconds, own, dt);
        else lookBeside(gaze, 0, seconds, own, dt);
      });
      if (friend) talkTogether(walker, dt);
      if (seconds < walker.until) return;
      goAlong(walker, walker.from, walker.end, true);
    }
    const length = way.at.at(-1),
      pace = walker.then === 'over' ? Math.max(walker.pace, walking.over) : walker.pace;
    goOn(walker, figure, pace * dt, pace);
    figure.role = figure.speed || walker.does === 'phone' ? walker.does : 'wait';
    if (walker.then === 'over') lookCrossing(gaze, walker.gone / length, dt);
    else lookBeside(gaze, friend ? sideOf(figure, figures[friend.n]) : 0, seconds, own, dt);
    if (walker.gone >= length - (walker.then === 'cornered' || walker.then === 'corner' ? walking.ahead * 0.6 : 0.04))
      arrive(walker, seconds);
  }

  // One on foot, and where they stand as they set out.
  const walkerOf = (n, habit, leg, side) => ({
    n,
    habit,
    leg,
    side,
    end: 0,
    own: random(),
    aside: (random() - 0.5) * 1.7,
    back: random() * 0.9,
    pace: lerp(walking.pace[0], walking.pace[1], (random() + random()) / 2) * (habit === 'shop' ? 0.88 : 1),
    way: footWay(),
    friend: null,
    lags: 0,
    gone: 0,
    state: GO,
    then: 'corner',
    does: 'walk',
    crossed: false,
    asked: false,
    since: 0,
    until: 0,
    from: 0,
    talks: 0,
  });
  function putDown({ way, habit, pace }) {
    footPlace(way, 0, spot);
    const { x, y, z } = spot;
    footPlace(way, 1, spot);
    figures.push({
      ax: x,
      az: z,
      ground: y,
      onGround: false,
      yaw: Math.atan2(spot.x - x, spot.z - z),
      role: habit,
      ph: random() * 40,
      s: 0.95 + random() * 0.1,
      speed: pace,
      travel: random() * STRIDE, // no two in step
      home: random(),
      gaze: createGaze(),
    });
  }
  for (let i = 0; i < count; i++) {
    const leg = anyLeg(),
      side = random() < 0.5 ? 1 : -1,
      habit = drawnOf(habits, random()),
      walker = walkerOf(i, habit, leg, side),
      begins = lerp(ways.stand(leg, 0), ways.stand(leg, 1), random()),
      to = random() < 0.5 ? 1 : 0,
      both = (habit === 'walk' || habit === 'shop') && i + 1 < count && random() < walking.together / (2 - walking.together);
    if (both) walker.friend = walkerOf(i + 1, 'walk', leg, side);
    goAlong(walker, begins, to, false);
    for (let tries = 0; free?.holds(walker.way.x[0], walker.way.z[0]) && tries < 20; tries++)
      goAlong(walker, lerp(ways.stand(leg, 0), ways.stand(leg, 1), random()), to, false);
    putDown(walker);
    walkers.push(walker);
    if (!both) continue;
    putDown(walker.friend);
    // they are at home at the same hours
    figures[i + 1].home = figures[i].home;
    company.push(walker);
    i++;
  }

  for (const { kind, x, y, z, ax, az } of items) {
    if (kind !== 'bench') continue;
    // its back is to the road
    for (const u of [-0.52, 0.48]) {
      if (random() > 0.42) continue;
      figures.push({
        ax: x + ax * u + (random() - 0.5) * 0.12,
        az: z + az * u,
        ground: y + 0.03,
        yaw: Math.atan2(az, -ax) + (random() - 0.5) * 0.2,
        role: 'sit',
        ph: random() * 40,
        s: 0.97 + random() * 0.05,
        home: random(),
      });
    }
  }
  for (const item of items) {
    if (item.kind !== 'stop') continue;
    // they look to the road; most stand, some over a telephone
    const { x, y, z, ax, az, long = STOP_FORM.long } = item,
      { sits, stands } = stopPlaces(item);
    const waits = ([u, out], role, spread) =>
      figures.push({
        ax: x + ax * u - az * out + (random() - 0.5) * spread,
        az: z + az * u + ax * out + (random() - 0.5) * spread,
        ground: y + (role === 'sit' ? 0.03 : 0),
        yaw: Math.atan2(-az, ax) + (random() - 0.5) * (role === 'sit' ? 0.2 : 1.1),
        role,
        sheltered: Math.abs(u) < long / 2,
        ph: random() * 40,
        s: 0.95 + random() * 0.1,
        home: random(),
      });
    for (const place of sits) if (random() < waiting) waits(place, 'sit', 0.06);
    for (const place of stands) if (random() < waiting) waits(place, random() < 0.35 ? 'phone' : 'wait', 0.22);
  }
  for (let i = 0; i < talking; i++) {
    const leg = anyLeg(),
      side = random() < 0.5 ? 1 : -1,
      number = random() < 0.35 ? 3 : 2,
      s = lerp(ways.stand(leg, 0), ways.stand(leg, 1), 0.08 + 0.84 * random()),
      { x, y, z } = ways.place(leg, side, s, ways.room(leg, side)[1] - 0.35, spot),
      turn = random() * Math.PI * 2;
    for (let k = 0; k < number; k++) {
      const angle = turn + (k * Math.PI * 2) / number,
        wide = number === 2 ? 0.44 : 0.56;
      figures.push({
        ax: x + Math.sin(angle) * wide,
        az: z + Math.cos(angle) * wide,
        ground: y,
        yaw: angle + Math.PI + (random() - 0.5) * 0.5,
        role: 'talk',
        ph: random() * 40,
        s: 0.95 + random() * 0.1,
        home: random(),
      });
    }
  }

  return {
    figures,
    walkers,
    on: id => crossing.get(id) ?? 0,
    update(dt, seconds) {
      for (const walker of walkers) step(walker, dt, seconds);
      for (const walker of company) follow(walker, dt, seconds);
    },
  };
}
