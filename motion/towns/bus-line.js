/**
 * Buses on a line of their own round a place: each goes the round at its pace, slower through the bends, waits for whoever is before it, stands at the stops with its doors open while people
 * get off and on, and goes on. Two on one line keep apart. The doors it opens are doors of the place's people (`createPlacePeople`): whoever waits at a stop gets in there, and gets off at another.
 *
 * ```js
 * const line = [[0, 0], [80, 0], [80, 60], [0, 60]], // the middle of the road, the way they go
 *   shuttle = createBusLine({ line, stops: [{ x: 40, z: 4 }], count: 1, heightAt: () => 0 });
 * shuttle.update(1 / 60);
 * const [{ x, z, yaw, open }] = shuttle.buses; // for `createLineBuses` (rendering/vehicles/line-buses.js)
 * ```
 *
 * @level place
 * @need a bus that comes to its stop, and people who get on and off
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { along } from '../../math/plane/ways.js';
import { createRoadWatch } from './road-watch.js';

/**
 * How a bus goes: `pace` metres a second on the straight, how much it gains and loses a second, how hard it is pressed to a side in a bend at most (metres a second each second), how long it stands at a stop and how much longer for whoever
 * still comes, seconds, how long its doors take, and how far before somebody on the road it stops, metres.
 */
export const BUS_MANNERS = Object.freeze({
  ...{ pace: 8.3, gains: 0.9, brakes: 1.2, presses: 1.1 },
  ...{ stands: [13, 22], waits: 25, doors: 1.3, keeps: 3.2, apart: 60 },
});

/** The body it goes with, metres: the town's bus (geometry/vehicles/vehicle-large.js), its doors by how far they are behind its front. */
export const BUS_BODY = Object.freeze({
  ...{ length: 11.95, width: 2.55, axles: Object.freeze([2.7, 8.6]), floor: 0.42 },
  doors: Object.freeze([Object.freeze([0.57, 1.87]), Object.freeze([4.92, 6.7])]),
});

const APART = 1, // metres between the points of its way
  EASED = 5, // how many of them a corner is rounded over, to each side
  INSIDE = 0.75, // how far in from the side of the bus whoever gets on is gone, metres
  SQUEEZED = 13, // seconds after which it goes past a car it has stood beside, and how many it has for that
  PAST = 4,
  FAR = 45; // metres ahead one looks

// A closed line `right` metres to the right of the one told, its corners rounded, by points a metre apart.
function wayOf(line, right) {
  const shut = line.at(-1)[0] === line[0][0] && line.at(-1)[1] === line[0][1] ? line.slice(0, -1) : line,
    rough = [];
  shut.forEach(([x, z], i) => {
    const [bx, bz] = shut[(i + 1) % shut.length],
      many = Math.max(1, Math.round(Math.hypot(bx - x, bz - z) / APART));
    for (let n = 0; n < many; n++) rough.push([lerp(x, bx, n / many), lerp(z, bz, n / many)]);
  });
  const count = rough.length,
    at = i => rough[(i + count) % count],
    eased = rough.map((_, i) => {
      let [x, z] = [0, 0];
      for (let n = -EASED; n <= EASED; n++) {
        x += at(i + n)[0];
        z += at(i + n)[1];
      }
      return [x / (2 * EASED + 1), z / (2 * EASED + 1)];
    }),
    pts = eased.map(([x, z], i) => {
      const [ax, az] = eased[(i + count - 1) % count],
        [bx, bz] = eased[(i + 1) % count],
        long = Math.hypot(bx - ax, bz - az) || 1;
      return [x - ((bz - az) / long) * right, z + ((bx - ax) / long) * right];
    }),
    gone = [0];
  for (let i = 1; i <= count; i++)
    gone.push(gone[i - 1] + Math.hypot(pts[i % count][0] - pts[i - 1][0], pts[i % count][1] - pts[i - 1][1]));
  return { pts, at: gone, length: gone[count], closed: true };
}

// The pace each point of the way allows, by how sharply it turns there.
function pacesOf({ pts }, { pace, presses }) {
  const count = pts.length,
    reach = 4;
  return pts.map(([x, z], i) => {
    const [ax, az] = pts[(i + count - reach) % count],
      [bx, bz] = pts[(i + reach) % count],
      [ux, uz, vx, vz] = [x - ax, z - az, bx - x, bz - z],
      turned = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)),
      round = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2 / Math.max(1e-3, turned);
    return Math.min(pace, Math.max(2.4, Math.sqrt(presses * round)));
  });
}

/**
 * @param {object} o
 * @param {number[][]} o.line `[x, z]` points of the road it goes round, in the way it goes, metres; the last leads back to the first.
 * @param {{ x: number, z: number }[]} o.stops Where on the pavement the middle of its front door comes to stand.
 * @param {(x: number, z: number) => number} o.heightAt The road's height, metres.
 * @param {number} [o.count=1] How many buses.
 * @param {number} [o.right=0] How far to the right of the line they keep, metres.
 * @param {typeof BUS_BODY} [o.body=BUS_BODY]
 * @param {Partial<typeof BUS_MANNERS>} [o.manners]
 * @param {ReturnType<typeof import('./road-watch.js').createRoadWatch>} [o.watch] Who else is on the road, on foot or in what something else drives: it stops before them.
 * @param {number} [o.seed=0]
 * @returns {{ buses: LineBus[], doors: object[], doorAt: (stop: number) => number, floorAt: (x: number, z: number) => number | null, update: (dt: number) => void, length: number }} `doors` for the `doors` of
 *   `createPlacePeople`, for each stop the front one, by which people get on, and the one they get off by; `doorAt` is which of these a stay at a stop is for (`door`); `floorAt` is the height of the floor
 *   of a bus that stands there, for `heightAt`; null beside it.
 *
 * @typedef {object} LineBus
 * @property {number} x The middle of its body, metres. @property {number} y @property {number} z
 * @property {number} length @property {number} width Metres. @property {number} yaw The way it goes, radians, 0 to +z. @property {number} pitch How far its front is raised. @property {number} steer How far its front wheels are turned, radians.
 * @property {number} gone Metres it has gone. @property {number} v Metres a second. @property {boolean} brakes
 * @property {number} open How far its doors are open, 0 to 1. @property {number} stop Which stop it stands at, -1 for none.
 */
export function createBusLine({
  line,
  stops,
  heightAt,
  count = 1,
  right = 0,
  body = BUS_BODY,
  manners: told,
  watch = createRoadWatch(),
  seed = 0,
}) {
  if (!(line?.length >= 3)) throw new RangeError('createBusLine: a `line` goes round; give three points or more');
  const manners = { ...BUS_MANNERS, ...told },
    random = mulberry32(seed + 24071),
    way = wayOf(line, right),
    paces = pacesOf(way, manners),
    [front, back] = body.axles,
    doorway = (body.doors[0][0] + body.doors[0][1]) / 2,
    [here, there] = [{}, {}];
  const round = s => ((s % way.length) + way.length) % way.length;

  // Where its front is when its front door is at a stop.
  function marked({ x, z }) {
    let [best, least] = [0, Infinity];
    way.pts.forEach(([px, pz], i) => {
      const off = Math.hypot(px - x, pz - z);
      if (off < least) [best, least] = [way.at[i], off];
    });
    return round(best + doorway);
  }
  const marks = stops.map(marked);

  // On a sharp turn the nose and tail both swing beyond the line the axles follow.
  function bodyAt(s, out) {
    along(way, round(s - front), here);
    along(way, round(s - back), there);
    const [dx, dz] = [here.x - there.x, here.z - there.z],
      long = Math.hypot(dx, dz) || 1,
      [ax, az] = [dx / long, dz / long],
      ahead = back - body.length / 2;
    out.x = there.x + ax * ahead;
    out.z = there.z + az * ahead;
    out.yaw = Math.atan2(ax, az);
  }
  function lay(bus) {
    bodyAt(bus.s, bus);
    const turned = Math.hypot(here.dx, here.dz) || 1,
      [y0, y1] = [heightAt(there.x, there.z), heightAt(here.x, here.z)],
      long = Math.hypot(here.x - there.x, here.z - there.z) || 1,
      ax = Math.sin(bus.yaw),
      az = Math.cos(bus.yaw);
    bus.y = y0 + ((y1 - y0) * (back - body.length / 2)) / long;
    bus.pitch = Math.asin(clamp((y1 - y0) / long, -0.3, 0.3));
    bus.steer = Math.asin(clamp((ax * here.dz - az * here.dx) / -turned, -0.6, 0.6));
  }

  const buses = Array.from({ length: count }, (_, i) => {
    const bus = { ...{ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, steer: 0, length: body.length, width: body.width }, ...{ s: round((way.length * i) / count + 20), v: manners.pace * 0.6, gone: 0 }, ...{ brakes: false, open: 0, stop: -1, until: 0, left: -1, stood: 0 } };
    bus.ahead = (metres, out) => bodyAt(bus.s + metres, out);
    lay(bus);
    return bus;
  }); // prettier-ignore

  // The doors of the stops: where those of a bus are that stands there, looking out to the pavement.
  const placed = marks.map(s => {
    const bus = { s };
    lay(bus);
    return bus;
  });
  const doors = placed.flatMap((bus, stop) =>
    body.doors.map(([from, to], nth) => {
      const ahead = body.length / 2 - (from + to) / 2,
        [ax, az] = [Math.sin(bus.yaw), Math.cos(bus.yaw)],
        side = body.width / 2;
      return {
        ...{ x: bus.x + ax * ahead - az * side, z: bus.z + az * ahead + ax * side, yaw: bus.yaw - Math.PI / 2 },
        ...{ behind: INSIDE, comers: 0, isOpen: () => buses.some(({ stop: at, open }) => at === stop && open > 0.9) },
      };
    }),
  );

  const { length } = body.doors;
  for (let stop = 0; stop < marks.length; stop++)
    doors[stop * length].leadsTo = marks.map((_, other) => doors[other * length + length - 1]);

  function floorAt(x, z) {
    for (const { stop, yaw, y, x: bx, z: bz } of buses) {
      if (stop < 0) continue;
      const [dx, dz] = [x - bx, z - bz],
        [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      if (Math.abs(dx * s + dz * c) < body.length / 2 && Math.abs(dx * c - dz * s) < body.width / 2 + 0.05) return y + body.floor;
    }
    return null;
  }

  // How far it is to whoever is on the road before it, to the bus ahead, and to its next stop.
  let driven = null;
  const wayAhead = (metres, out) => along(way, round(driven.s + metres), out),
    looks = { y: 0, half: body.width / 2, sight: FAR, isSqueezed: false };
  function roomBefore(bus) {
    driven = bus;
    looks.y = bus.y;
    looks.rise = (Math.abs(Math.sin(bus.pitch)) * bus.length) / 2;
    looks.isSqueezed = bus.stood < 0;
    let room = watch.room(wayAhead, looks) - manners.keeps;
    for (const other of buses) if (other !== bus) room = Math.min(room, round(other.s - bus.s) - body.length - (other.stop < 0 ? 6 : 3));
    return Math.max(0, room);
  }
  function toStop(bus) {
    let best = Infinity;
    marks.forEach((mark, i) => {
      const off = round(mark - bus.s);
      if (i !== bus.left && off < best) [best, bus.next] = [off, i];
      if (i === bus.left && off < way.length - 15 && off > 15) bus.left = -1;
    });
    return best;
  }

  function stand(bus, dt) {
    bus.v = 0;
    const comers = doors.slice(bus.stop * body.doors.length, (bus.stop + 1) * body.doors.length).reduce((sum, door) => sum + door.comers, 0),
      isOver = bus.until <= 0 && (!comers || bus.until < -manners.waits);
    bus.until -= dt;
    bus.open = clamp(bus.open + (isOver ? -dt : dt) / manners.doors, 0, 1);
    if (isOver && bus.open <= 0) [bus.left, bus.stop] = [bus.stop, -1];
  } // prettier-ignore
  function go(bus, dt) {
    const off = toStop(bus);
    if (off < 0.12 || (off < Infinity && off > way.length - 1 && bus.v < 1)) {
      bus.stop = bus.next;
      bus.s = marks[bus.next];
      bus.until = lerp(...manners.stands, random());
      return;
    }
    // no faster than it can still brake for what lies ahead
    let most = Math.sqrt(2 * manners.brakes * Math.max(0, off - 0.05)) + 0.05;
    const room = roomBefore(bus),
      first = Math.floor(along(way, round(bus.s), here).i);
    most = Math.min(most, Math.sqrt(2 * manners.brakes * 1.5 * room));
    for (let ahead = 0; ahead < FAR; ahead += 3)
      most = Math.min(most, Math.sqrt(paces[(first + Math.round(ahead / APART)) % paces.length] ** 2 + 2 * manners.brakes * ahead));
    const was = bus.v;
    bus.v = clamp(most, Math.max(0, was - 3.5 * dt), was + manners.gains * dt);
    bus.brakes = bus.v < was - 0.15 * dt;
    // under 0 while it goes past a car beside it, each having stood in the other's way
    bus.stood = bus.stood > SQUEEZED ? -PAST : bus.stood < 0 || bus.v < 0.1 ? bus.stood + dt : 0;
    const step = Math.min(bus.v * dt, off);
    bus.s = round(bus.s + step);
    bus.gone += step;
  }
  return {
    ...{ buses, doors, floorAt, length: way.length },
    doorAt: stop => stop * body.doors.length,
    update(dt) {
      watch.look();
      for (const bus of buses) {
        if (bus.stop < 0) go(bus, dt);
        else stand(bus, dt);
        lay(bus);
      }
    },
  };
}
