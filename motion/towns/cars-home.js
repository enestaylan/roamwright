/**
 * Cars that belong to somebody: one stands in its bay, its driver comes out of the house, gets in, backs out and drives off to another bay of theirs, stands there a while and comes home again. Beside the cars that
 * drive about at will (`createRoadLife`, whose `homes` they are): both mind each other and whoever is on foot.
 *
 * ```js
 * const home = createCarsHome({
 *   cars: [{
 *     ...{ kind: { name: 'hatch', length: 4.1, width: 1.75 }, look: 'uncle' },
 *     way: [[-14, 0], [90, 0]], // the middle of the street, ten metres past both bays
 *     bays: [{ x: 0, z: -8, yaw: 0, walk: [[1, -12], [4, -16]] }, { x: 75, z: 8, yaw: 0, walk: [[78, 14]] }], // each with the way to a door
 *   }],
 *   heightAt: () => 0,
 * });
 * home.update(1 / 60); // each frame
 * const [{ x, z, yaw }] = home.bodies;
 * ```
 *
 * @level place
 * @need somebody who comes home by car, parks and goes in at their door
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { along, nearestAlong, wayThrough } from '../../math/plane/ways.js';
import { createRoadWatch } from './road-watch.js';
import { createFootSteps } from './foot-steps.js';
import { createGaze } from './street-gaze.js';

/** How they are driven, metres and seconds. */
export const HOME_DRIVING = Object.freeze({
  ...{ pace: 6.8, bend: 2.3, backs: 1.25, gains: 1.3, brakes: 1.6 }, // on the straight, through a bend and into the bay, backwards; what is gained and lost a second
  ...{ right: 1.5, swing: 5.5, inside: 0.35 }, // how far right of the middle, over how many metres it turns into a bay, how far its front stays behind the bay's end
  ...{ keeps: 2.6, sight: 32 }, // how far before somebody it stops, and how far ahead is looked
  ...{ alights: 2.2, boards: 1.8, walks: 1.25 }, // seconds until the door is opened, and until one drives off; how fast one walks
  minutes: Object.freeze([1.2, 3.5]), // how long one is in the house
});

const STEP = 0.6, // metres between two points of a way
  EASED = 6, // how many of them a corner is rounded over, to each side
  FRONT = 0.2, // the place of the front axle behind the front, a share of the length,
  REAR = 0.8, // and of the rear one
  LONGEST = 0.1,
  PAST = 0.6, // metres beyond the place it stops at where nobody is in its way
  WAITS = 3, // seconds before somebody beside its way, who waits for it in turn; then it goes past them
  SQUEEZED = 7, // for so many seconds
  NARROW = 0.25, // so many metres nearer than it else would
  CREEPS = 0.9; // and at so many metres a second

// A line by points a step apart, its corners rounded, `right` metres to the right of the one told.
function laneOf(line, right) {
  const way = wayThrough(line),
    count = Math.max(2, Math.round(way.length / STEP)),
    out = {},
    rough = Array.from({ length: count + 1 }, (_, i) => {
      along(way, (way.length * i) / count, out);
      return [out.x, out.z];
    }),
    eased = rough.map((point, i) => {
      const reach = Math.min(EASED, i, count - i);
      let [x, z] = [0, 0];
      for (let n = -reach; n <= reach; n++) {
        x += rough[i + n][0];
        z += rough[i + n][1];
      }
      return [x / (2 * reach + 1), z / (2 * reach + 1)];
    });
  return eased.map(([x, z], i) => {
    const [ax, az] = eased[Math.max(0, i - 1)],
      [bx, bz] = eased[Math.min(count, i + 1)],
      long = Math.hypot(bx - ax, bz - az) || 1;
    return [x - ((bz - az) / long) * right, z + ((bx - ax) / long) * right];
  });
}

// The way into a bay from the lane: along it to where the car begins to turn, round, and straight in, its front `inside` of the bay's end.
function wayIn(lane, bay, { long, swing, inside }) {
  const way = wayThrough(lane),
    at = nearestAlong(way, bay.x, bay.z),
    out = along(way, at, {}),
    // its axis, away from the street
    away = Math.sin(bay.yaw) * (bay.x - out.x) + Math.cos(bay.yaw) * (bay.z - out.z) < 0 ? -1 : 1,
    [ux, uz] = [Math.sin(bay.yaw) * away, Math.cos(bay.yaw) * away],
    nose = [bay.x + ux * (long / 2 - inside), bay.z + uz * (long / 2 - inside)],
    heading = Math.hypot(out.dx, out.dz) || 1,
    [vx, vz] = [out.dx / heading, out.dz / heading],
    // where the axis of the bay meets the lane
    over = ux * vz - uz * vx,
    back = Math.abs(over) < 0.2 ? 0 : ((nose[0] - out.x) * vz - (nose[1] - out.z) * vx) / over,
    corner = [nose[0] - ux * back, nose[1] - uz * back],
    turn = Math.max(1.5, Math.min(swing, back - long * (REAR + 0.02))), // (standing, all of it is on the straight)
    from = Math.max(0, nearestAlong(way, corner[0], corner[1]) - swing),
    start = along(way, from, {}),
    end = [corner[0] + ux * turn, corner[1] + uz * turn],
    points = [];
  way.pts.forEach((point, i) => way.at[i] < from - 0.2 && points.push(point));
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      [a, b, c] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
    points.push([start.x * a + corner[0] * b + end[0] * c, start.z * a + corner[1] * b + end[1] * c]);
  }
  points.push(nose);
  return { points, from, corner, axis: [ux, uz] };
}

// The pace each point of a way allows, by how sharply it turns there.
function pacesOf({ pts }, { pace, bend }) {
  return pts.map(([x, z], i) => {
    const [ax, az] = pts[Math.max(0, i - 3)],
      [bx, bz] = pts[Math.min(pts.length - 1, i + 3)],
      turned = Math.abs(wrapRadians(Math.atan2(bx - x, bz - z) - Math.atan2(x - ax, z - az))),
      far = Math.hypot(bx - ax, bz - az) || 1;
    return i < 3 || i > pts.length - 4 ? bend : clamp(pace - (turned / far) * 38, bend, pace);
  });
}

/**
 * @typedef {object} HomeCar
 * @property {{ name: string, length: number, width: number }} kind What it is: a kind of vehicle that drives (`drivenKinds`).
 * @property {number[][]} way The middle of the street from one bay to the other, `[x, z]` metres, and some ten metres on past both: there it backs out to.
 * @property {{ x: number, z: number, yaw: number, walk: number[][], minutes?: number[] }[]} bays Its two bays, home the first: the middle of each, the way its lines run, radians, and the points one goes by from the car to the
 *   door, `[x, z]`, that of the door the last. `minutes`, how long one stays there.
 * @property {string} [look] What whoever drives it wears: the name of a look.
 */

/**
 * @param {object} o
 * @param {HomeCar[]} o.cars
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {object[]} [o.traffic] The shared grids of people going by on foot, as for `createFootSteps`.
 * @param {ReturnType<typeof import('./road-watch.js').createRoadWatch>} [o.watch] Who else is on the road: it stops before them.
 * @param {number} [o.first=0] The number of the first among the vehicles it is drawn with.
 * @param {number} [o.seed=0] The same seed gives the same comings and goings.
 * @param {Partial<typeof HOME_DRIVING>} [o.manners]
 * @returns {{ vehicles: object[], bodies: object[], behind: (vehicle: object, back: number, out: object) => object, drivers: object, update: (dt: number) => void }} `vehicles`, `bodies` and `behind` as those
 *   of `createStreetTraffic`; `drivers` one of the `movers` of `standWorldPeople`. A vehicle is `isLeft` while nobody is in it.
 */
export function createCarsHome({ cars, heightAt, traffic, watch = createRoadWatch(), first = 0, seed = 0, manners: told }) {
  const manners = { ...HOME_DRIVING, ...told },
    random = mulberry32(seed + 47017),
    looks = { y: 0, half: 0, sight: manners.sight, isSqueezed: false };

  const vehicles = cars.map(({ kind, way, bays }, i) => {
      const there = laneOf(way, manners.right),
        back = laneOf([...way].reverse(), manners.right),
        words = { long: kind.length, swing: manners.swing, inside: manners.inside },
        // into a bay by the lane that leads to it, and out of it onto the other one, by the way one would have come in from there
        into = [wayIn(back, bays[0], words), wayIn(there, bays[1], words)],
        out = [wayIn(there, bays[0], words), wayIn(back, bays[1], words)],
        length = kind.length + 0.4;
      const legs = [0, 1].map(from => {
        const { from: turns, points } = out[from],
          begins = Math.max(length, turns - 0.4), // where its front is once it has backed out
          lane = wayThrough(points),
          on = into[1 - from];
        return { backs: { way: lane, from: lane.length, to: begins, paces: [] }, goes: { way: wayThrough(on.points), from: begins } };
      });
      for (const { goes } of legs) goes.paces = pacesOf(goes.way, manners);
      return {
        ...{ kind, id: first + i, legs, bays, at: 0, state: 'stands', isLeft: true, way: legs[0].backs.way, s: legs[0].backs.from },
        ...{ v: 0, travelled: 0, aside: 0, braking: false, turning: null, until: 0, stood: 0, isHome: true },
      };
    }),
    bodies = cars.map(({ kind: { length, width } }) => ({ x: 0, y: 0, z: 0, yaw: 0, length, width, v: 0 }));

  const behind = ({ way, s }, back, out) => {
    const at = s - back;
    along(way, at, out);
    const long = Math.hypot(out.dx, out.dz) || 1;
    out.dx /= long;
    out.dz /= long;
    // before its beginning and beyond its end a way goes straight on
    const past = at < 0 ? at : Math.max(0, at - way.length);
    out.x += out.dx * past;
    out.z += out.dz * past;
    return out;
  };
  const [front, rear] = [{}, {}];
  function lay(vehicle, body) {
    const { length } = vehicle.kind;
    behind(vehicle, length * FRONT, front);
    behind(vehicle, length * REAR, rear);
    body.x = (front.x + rear.x) / 2;
    body.z = (front.z + rear.z) / 2;
    body.y = heightAt(body.x, body.z);
    body.yaw = Math.atan2(front.x - rear.x, front.z - rear.z);
    body.v = Math.max(0, vehicle.v);
  }

  // ── Whoever drives ──
  const figures = cars.map(({ look }) => ({
    ...{ ...(look && { look }), ax: 0, az: 0, ground: 0, onGround: false, yaw: 0, speed: 0, travel: 0, gaze: createGaze() },
    ...{ role: 'walk', ph: random() * 40, s: 0.97 + random() * 0.06, home: -1, out: 0, steady: false, bag: false },
  }));
  const walkers = createFootSteps({ heightAt, figures, traffic });
  const steps = cars.map(() => ({ line: [], next: 0 }));
  // From the driver's door round the tail of the car to the house, or back.
  function pathOf(i) {
    const { x, z, yaw, width, length } = bodies[i],
      { walk } = vehicles[i].bays[vehicles[i].at],
      [s, c] = [Math.sin(yaw), Math.cos(yaw)],
      by = (ahead, left) => [x + s * ahead + c * left, z + c * ahead - s * left],
      side = width / 2 + 0.4,
      tail = -length / 2 - 0.5,
      [toX, toZ] = walk[0],
      isPast = (toX - x) * c - (toZ - z) * s < -side; // the way leads off on the other side of it
    return [by(0.25, side), by(tail, side), ...(isPast ? [by(tail, -side)] : []), ...walk];
  }
  function show(figure, isOut) {
    figure.home = isOut ? 1 : -1;
    figure.out = isOut ? 1 : 0;
    figure.speed = 0;
  }
  function walkOut(i, line) {
    const figure = figures[i],
      [[x, z], [nx, nz]] = line;
    steps[i] = { line, next: 1 };
    Object.assign(figure, { ax: x, az: z, ground: heightAt(x, z), yaw: Math.atan2(nx - x, nz - z) });
    show(figure, true);
  }
  // One step on; true once they are there.
  function walkOn(i, dt) {
    const figure = figures[i],
      { line, next } = steps[i];
    if (next >= line.length) return true;
    const [dx, dz] = [line[next][0] - figure.ax, line[next][1] - figure.az],
      off = Math.hypot(dx, dz),
      moved = Math.min(off, manners.walks * dt);
    if (off < 0.3 && next < line.length - 1) steps[i].next++;
    else if (off < 0.05) steps[i].next++;
    if (off > 1e-3) {
      figure.yaw += wrapRadians(Math.atan2(dx, dz) - figure.yaw) * Math.min(1, dt * 7);
      const x = figure.ax + (dx / off) * moved,
        z = figure.az + (dz / off) * moved;
      if (!walkers.canPass(figure, x, z)) {
        figure.speed = 0;
        return false;
      }
      figure.ax = x;
      figure.az = z;
    }
    figure.dir = figure.yaw;
    figure.ground = heightAt(figure.ax, figure.az);
    figure.speed = manners.walks;
    figure.travel += moved;
    return false;
  }

  // ── The car ──
  let driven = null;
  const place = {},
    ahead = (metres, out) => behind(driven, -metres, out),
    // backwards, from its tail
    after = (metres, out) => behind(driven, driven.kind.length + metres, out);
  // How far it may go yet, `left` metres before it stops of itself: who passes beyond that does not hold it up.
  function roomOf(vehicle, body, isBack, left) {
    driven = vehicle;
    looks.y = body.y;
    looks.half = body.width / 2 - (vehicle.stood < 0 ? NARROW : 0);
    looks.self = body;
    looks.sight = isBack ? 7 : manners.sight;
    const room = watch.room(isBack ? after : ahead, looks);
    return room > left + PAST ? Infinity : Math.max(0, room - (isBack ? 1.2 : manners.keeps));
  }
  function roll(vehicle, body, to, most, dt) {
    const isBack = to < vehicle.s,
      left = Math.abs(to - vehicle.s),
      { brakes, gains } = manners,
      can = Math.min(
        vehicle.stood < 0 ? CREEPS : most,
        Math.sqrt(2 * brakes * left) + 0.04,
        Math.sqrt(2 * brakes * roomOf(vehicle, body, isBack, left)),
      ),
      was = Math.abs(vehicle.v),
      pace = clamp(can, Math.max(0, was - 4 * dt), was + gains * dt),
      step = Math.min(left, pace * dt);
    vehicle.braking = pace < was - 0.15 * dt;
    if (vehicle.stood < 0) vehicle.stood = Math.min(0, vehicle.stood + dt);
    else if (pace > 0.05) vehicle.stood = 0;
    else vehicle.stood = vehicle.stood > WAITS ? -SQUEEZED : vehicle.stood + dt;
    vehicle.v = isBack ? -pace : pace;
    vehicle.s += isBack ? -step : step;
    vehicle.travelled += isBack ? -step : step;
    return left - step < 0.03;
  }
  function begin(vehicle, state, seconds = 0) {
    vehicle.state = state;
    vehicle.until = seconds;
    vehicle.v = 0;
    vehicle.braking = false;
  }
  const inHouse = ({ bays, at }) => 60 * lerp(...(bays[at].minutes ?? manners.minutes), random());
  const STATES = {
    // in its bay, whoever drives it in the house
    stands(vehicle, body, i) {
      if (vehicle.until > 0) return;
      walkOut(i, pathOf(i).reverse());
      vehicle.state = 'awaits';
    },
    awaits(vehicle, body, i, dt) {
      if (!walkOn(i, dt)) return;
      show(figures[i], false);
      vehicle.isLeft = false;
      begin(vehicle, 'starts', manners.boards);
    },
    starts(vehicle) {
      if (vehicle.until <= 0) begin(vehicle, 'backs');
    },
    backs(vehicle, body, i, dt) {
      const { backs, goes } = vehicle.legs[vehicle.at];
      if (!roll(vehicle, body, backs.to, manners.backs, dt)) return;
      begin(vehicle, 'goes');
      [vehicle.way, vehicle.s] = [goes.way, goes.from];
    },
    goes(vehicle, body, i, dt) {
      const { way, paces } = vehicle.legs[vehicle.at].goes;
      let most = manners.pace;
      for (let on = 0; on < 24; on += 1.5) {
        const slow = paces[along(way, vehicle.s + on, place).i];
        most = Math.min(most, Math.sqrt(slow * slow + 2 * manners.brakes * on));
      }
      const left = way.length - vehicle.s;
      vehicle.turning = left < 26 ? sideOf(way) : null;
      if (!roll(vehicle, body, way.length, most, dt)) return;
      vehicle.at = 1 - vehicle.at;
      const { backs } = vehicle.legs[vehicle.at];
      vehicle.turning = null;
      [vehicle.way, vehicle.s] = [backs.way, backs.from]; // the same bay, by the way it will leave it
      begin(vehicle, 'arrives', manners.alights);
    },
    arrives(vehicle, body, i) {
      if (vehicle.until > 0) return;
      vehicle.isLeft = true;
      walkOut(i, pathOf(i));
      vehicle.state = 'leaves';
    },
    leaves(vehicle, body, i, dt) {
      if (!walkOn(i, dt)) return;
      show(figures[i], false);
      begin(vehicle, 'stands', inHouse(vehicle));
    },
  };
  // To which side a way turns off at its end.
  function sideOf(way) {
    const from = along(way, way.length - manners.swing * 3.2, {}),
      { dx, dz } = along(way, way.length, place);
    return from.dx * dz - from.dz * dx > 0 ? 'right' : 'left';
  }

  vehicles.forEach((vehicle, i) => {
    lay(vehicle, bodies[i]);
    vehicle.until = inHouse(vehicle) * (0.15 + 0.5 * random());
  });
  const spots = cars.flatMap(({ bays }) => bays.flatMap(({ x, z, walk }) => [[x, z], ...walk])),
    [xs, zs] = [0, 1].map(axis => spots.map(point => point[axis])),
    middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  return {
    ...{ vehicles, bodies, behind },
    drivers: {
      ...{ figures, bodies: [], middle, reach: Math.max(...spots.map(([x, z]) => Math.hypot(x - middle.x, z - middle.z))), seen: 110 },
      update() {}, // they walk as their cars are driven
    },
    update(dt) {
      walkers.begin();
      watch.look();
      for (let left = dt; left > 1e-6; left -= LONGEST)
        vehicles.forEach((vehicle, i) => {
          const step = Math.min(left, LONGEST);
          vehicle.until -= step;
          STATES[vehicle.state](vehicle, bodies[i], i, step);
          lay(vehicle, bodies[i]);
        });
    },
  };
}
