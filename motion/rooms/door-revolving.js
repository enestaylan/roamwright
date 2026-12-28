/**
 * How a door of wings about a shaft turns for whoever goes through it: pushed on by the one who walks in it, or driven slowly as somebody
 * comes, never into the back of anyone, and left to run down until its wings close both its mouths again. It is asked and answers as a
 * leaf on a hinge does (`door-swing.js`), so whatever hangs the one can hang the other. Pure: no meshes, no world.
 *
 * ```js
 * import { createDoorRevolving } from 'roamwright/motion/rooms/door-revolving.js';
 *
 * const door = createDoorRevolving({ x: 0, z: 0, y: 0, nx: 0, nz: 1, radius: 1.1, height: 2.2 }),
 *   walker = { x: 0.6, y: 0, z: 1, vx: 0, vz: -1.1, radius: 0.24 };
 * door.carry(walker, walker); // in the drum one goes round with the door, and not against its shaft
 * door.step(0.016, [walker]); // each frame; then turn what is drawn by `door.angle` about the upright
 * ```
 *
 * A door is `{ x, z, y, nx, nz, radius, height, wings, way, mouth, shaft }`: its shaft in the world (metres), the way out of one of its two
 * mouths (`nx, nz`, a unit vector; the other lies opposite), the drum's size, how many wings (4), which way they go (`way`: 1 as rotation
 * about +y goes, so that people keep to the right, -1 the other), half the angle of a mouth (`mouth`, radians) and half its shaft's breadth.
 * A body is as `door-swing.js` has it: `{ x, y, z, vx, vz, radius }`, metres and metres a second.
 *
 * @level part
 * @need a door that revolves, pushed by whoever walks through it or driven by a motor, or a turnstile
 * @module
 */
import { clamp, TAU } from '../../math/numbers/scalar.js';

/** The pace and care of a door that revolves. Angles in radians, times in seconds. */
export const DOOR_REVOLVING = Object.freeze({
  driven: 0, // radians a second it turns at by itself while anyone is near; 0 for one that is pushed
  knows: 2.5, // metres from its drum at which a driven one begins
  hurried: 2.6, // and the fastest it goes, whoever pushes: a governor in its shaft holds it
  gathers: 5, // radians a second squared: how it gathers way under a hand
  runsDown: 0.7, // and loses it when nobody pushes: a heavy one runs on longer
  closes: 0.35, // how fast it goes the last of its way until its wings close its mouths
  spare: 0.1, // metres kept between a body and the wing before it and behind it
  ahead: 0.2, // seconds before a wing is reached that it begins to give
  middle: 0.56, // how far out from the shaft one goes round, as a share of the drum's radius
});

const NEAR_STOP = 0.02; // radians a second that nobody sees

const past = (angle, whole) => ((angle % whole) + whole) % whole,
  signed = angle => past(angle + Math.PI, TAU) - Math.PI,
  bearingOf = (x, z) => Math.atan2(-z, x); // as rotation about +y counts it, from +x

/**
 * @param {object} door The door, as the module's text has it.
 * @param {Partial<typeof DOOR_REVOLVING>} [tuning]
 * @returns {{ door: object, angle: number, rate: number, by: object | null, step: (dt: number, bodies: object[], count?: number) => boolean,
 *   hold: (angle: number | null) => void, settle: () => void, crosses: (x0: number, z0: number, x1: number, z1: number) => boolean,
 *   bars: (x: number, z: number, radius: number) => boolean, carry: (body: object, out: object) => boolean, passage: (side?: number, points?: number) => number[][] }}
 *   `angle` is how far its wings are turned about the upright, `rate` how fast they go. `step` moves them and answers whether they moved;
 *   `hold(angle)` keeps them at an angle for a script, `hold(null)` lets them go; `settle` closes its mouths at once. `crosses` says whether a
 *   straight step goes through a wing, `bars` whether a circle at a point touches one. `carry` writes into `out.vx` and `out.vz` how one in
 *   the drum goes round with it, or on its threshold steps clear of a wing, in place of straight on, and answers whether it did. `passage` gives the line of a walk through it, `[x, z]`
 *   each, in by the mouth at `side` (1 at `nx, nz`, -1 opposite) and out by the other, for people who go by a route.
 */
export function createDoorRevolving(door, tuning) {
  const settings = tuning ? { ...DOOR_REVOLVING, ...tuning } : DOOR_REVOLVING,
    { x: atX, z: atZ, y: foot = 0, nx, nz, radius } = door,
    height = door.height ?? 2.2,
    wings = door.wings ?? 4,
    way = door.way ?? 1,
    shaft = door.shaft ?? 0.05,
    pitch = TAU / wings,
    mouth = door.mouth ?? Math.PI / 4,
    front = bearingOf(nx, nz),
    shut = front + pitch / 2, // a wing at each side of the mouth, none across it
    middle = Math.max(radius * settings.middle, shaft + 0.2);
  let held = null;

  const revolving = { door, angle: past(shut, pitch), rate: 0, by: null, step, hold, settle, crosses, bars, carry, passage };

  const reachable = body => body.y === undefined || (body.y < foot + height && body.y > foot - 1.2);

  // The angle, seen from the shaft, that half a body and a little air take up.
  const halfOf = (away, breadth) => Math.asin(clamp(breadth / Math.max(away, 0.001), 0, 0.95));

  function step(dt, bodies, count = bodies.length) {
    const before = revolving.angle;
    if (held !== null) {
      const left = signed(held - before),
        most = settings.hurried * dt;
      revolving.angle = Math.abs(left) <= most ? held : before + Math.sign(left) * most;
      revolving.rate = dt ? (revolving.angle - before) / dt : 0;
      return revolving.angle !== before;
    }
    let pushed = 0,
      room = Infinity, // radians the wings may go before one is at somebody's back
      gives = 0, // and must go, because somebody is at the one before them
      near = false;
    revolving.by = null;
    for (let i = 0; i < count; i++) {
      const body = bodies[i];
      if (!body || !reachable(body)) continue;
      const x = body.x - atX,
        z = body.z - atZ,
        away = Math.hypot(x, z);
      if (away < radius + settings.knows) near = true;
      if (away > radius + body.radius || away < 0.001) continue;
      const bearing = bearingOf(x, z),
        toNext = past(way * (revolving.angle - bearing), pitch), // to the wing before the body, as the door goes
        toLast = pitch - toNext,
        turns = (way * (-z * body.vx + x * body.vz) * -1) / (away * away), // how fast the body goes round, as the door does
        half = halfOf(away, body.radius),
        airy = halfOf(away, body.radius + settings.spare);
      room = Math.min(room, Math.max(0, toLast - half));
      if (away > radius) {
        // on the threshold, making for the inside, with a wing's edge before them: they set a hand to it
        const inward = -(x * body.vx + z * body.vz) / away;
        if (inward > 0.05 && toNext < airy) pushed = Math.max(pushed, inward / radius);
        continue;
      }
      revolving.by ??= body;
      gives = Math.max(gives, half - toNext);
      if (turns > 0 && toNext - airy < turns * settings.ahead) pushed = Math.max(pushed, turns + Math.max(0, airy - toNext) * 3);
    }
    const wanted = Math.min(settings.hurried, Math.max(pushed, near ? settings.driven : 0)),
      speed = Math.abs(revolving.rate);
    let next = wanted > speed ? Math.min(wanted, speed + settings.gathers * dt) : Math.max(wanted, speed - settings.runsDown * dt),
      goes = next * dt;
    // nobody pushes and it has all but stopped: on to where its wings close its mouths
    if (!wanted && !revolving.by && next < settings.closes) {
      const left = past(way * (shut - before), pitch);
      if (left > 1e-4 && pitch - left > 1e-4) {
        next = settings.closes;
        goes = Math.min(left, next * dt);
      } else next = goes = 0;
    }
    goes = Math.min(Math.max(goes, Math.min(gives, settings.hurried * dt)), room);
    revolving.rate = dt && goes > NEAR_STOP * dt * 0.01 ? (way * goes) / dt : 0;
    revolving.angle = before + way * goes;
    return goes > 0;
  }

  function hold(angle) {
    held = angle;
  }

  function settle() {
    held = null;
    revolving.angle = past(shut, pitch);
    revolving.rate = 0;
    revolving.by = null;
  }

  // Each wing runs from the shaft to the drum.
  function crosses(x0, z0, x1, z1) {
    for (let i = 0; i < wings; i++) {
      const angle = revolving.angle + i * pitch,
        [wx, wz] = [Math.cos(angle) * radius, -Math.sin(angle) * radius],
        side0 = wx * (z0 - atZ) - wz * (x0 - atX),
        side1 = wx * (z1 - atZ) - wz * (x1 - atX);
      if (side0 * side1 > 0 || side0 === side1) continue;
      const share = side0 / (side0 - side1),
        along = ((x0 + (x1 - x0) * share - atX) * wx + (z0 + (z1 - z0) * share - atZ) * wz) / (radius * radius);
      if (along >= 0 && along <= 1) return true;
    }
    return false;
  }

  function bars(x, z, breadth) {
    const [px, pz] = [x - atX, z - atZ],
      away = Math.hypot(px, pz);
    if (away > radius + breadth) return false;
    if (away < shaft + breadth) return true;
    for (let i = 0; i < wings; i++) {
      const angle = revolving.angle + i * pitch,
        [ux, uz] = [Math.cos(angle), -Math.sin(angle)],
        along = clamp(px * ux + pz * uz, 0, radius);
      if (Math.hypot(px - ux * along, pz - uz * along) < breadth) return true;
    }
    return false;
  }

  function carry(body, out) {
    const [x, z] = [body.x - atX, body.z - atZ],
      away = Math.hypot(x, z),
      pace = Math.hypot(body.vx, body.vz);
    if (pace < 0.01 || away > radius + body.radius + settings.spare || away < 0.001 || !reachable(body)) return false;
    if (away > radius) {
      // on the threshold with a wing's edge at their back: a step aside, the way the door goes, and it can go on
      const inwards = x * body.vx + z * body.vz < 0,
        toLast = pitch - past(way * (revolving.angle - bearingOf(x, z)), pitch);
      if (!inwards || toLast > halfOf(away, body.radius + settings.spare)) return false;
      out.vx = (z / away) * way * pace;
      out.vz = (-x / away) * way * pace;
      return true;
    }
    const leaves = body.vx * nx + body.vz * nz >= 0 ? front : front + Math.PI, // the mouth they make for
      bearing = bearingOf(x, z);
    if (Math.abs(signed(leaves - bearing)) < mouth * 0.7) return false; // out of it, straight on
    // round with the door, drawn to the middle of the way between its shaft and its drum
    const [ox, oz] = [x / away, z / away],
      inward = clamp((middle - away) * 2.5, -0.7, 0.7),
      round = Math.sqrt(1 - inward * inward),
      [tx, tz] = [oz * way, -ox * way];
    out.vx = (tx * round + ox * inward) * pace;
    out.vz = (tz * round + oz * inward) * pace;
    return true;
  }

  function passage(side = 1, points = 9) {
    const enters = front + (side > 0 ? 0 : Math.PI),
      begin = enters + way * mouth * 0.35, // on the side from which the wings come round
      end = enters + way * (Math.PI - mouth * 0.35),
      line = Array.from({ length: points }, (_, i) => {
        const angle = begin + ((end - begin) * i) / (points - 1);
        return [atX + Math.cos(angle) * middle, atZ - Math.sin(angle) * middle];
      }),
      outside = (angle, sign) => {
        const reach = radius + 0.6,
          aside = Math.sin(way * mouth * 0.35) * middle * sign;
        return [atX + Math.cos(angle) * reach - Math.sin(angle) * aside, atZ - Math.sin(angle) * reach - Math.cos(angle) * aside];
      };
    return [outside(enters, 1), ...line, outside(enters + Math.PI, -1)];
  }

  return revolving;
}
