/**
 * How a door swings for whoever comes to it: a leaf on its hinge, pushed ahead of a body that walks through (or drawn open
 * before it, where the leaf can only come towards it), held while anyone is in its way, and falling to behind them. The leaf
 * is never where a body is. Pure: no meshes, no world; it is told who is near and says how far the leaf stands open.
 *
 * A door is `{ x, z, y, ux, uz, nx, nz, width, height, rest, swings }`: its hinge in the world (metres), the way its leaf lies
 * when shut (`ux, uz`, a unit vector), the side it opens to by a positive angle (`nx, nz`, into its room), the leaf's size,
 * the angle it was built at (`rest`, radians, 0 shut), and which ways it may swing: 'both', 'in' (positive) or 'out'.
 *
 * A body is `{ x, y, z, vx, vz, radius }`, metres and metres a second, and `stopX, stopZ` where its walk ends (NaN if it walks
 * on). `visitor` marks the one who is not to open a door barred to them (`door.barred`).
 *
 * ```js
 * const door = createDoorSwing({ x: 9.5, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 1, height: 2 });
 * door.step(dt, [{ x: 10, y: 0, z: -0.8, vx: 0, vz: 1.2, radius: 0.3 }]); // each frame, with whoever is near
 * const { angle } = door;
 * ```
 *
 * @level part
 * @need a door that opens as somebody walks through and falls shut behind him
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/** The pace and care of a door's swing. Angles in radians, times in seconds. */
export const DOOR_SWING = Object.freeze({
  pace: 1.9, // radians a second a hand opens a leaf a metre wide at, unless someone comes faster (a wider one goes slower)
  hurried: 4.5, // and at most
  falls: 1.15, // and lets it fall to at
  gathers: 9, // radians a second squared: how it gathers way and is checked
  most: 1.45, // how far a leaf goes out of its room: just short of the reveal's side
  into: 2.85, // and into it, where someone needs it so far: back against the wall
  ahead: 2.1, // how long before a body comes the door knows of it
  drawn: 3.2, // and one that opens one way only, which must be out of its sweep in time
  spare: 0.22, // and how long before it the leaf is out of its way
  touch: 0.45, // how long before it is reached a leaf begins to give, at the latest
  wide: 0.09, // opened so much further than the body needs
  arms: 0.2, // metres more round one who stands in the leaf's sweep: their arms hang beside them, and they stay
});

const STEP = 0.1, // seconds between two looks ahead
  CORE = 0.1, // metres: the leaf never comes nearer than this to a body's middle, whatever its pace
  CLEAR = -Infinity;

/**
 * @param {object} door - The door, as the module's text has it.
 * @param {Partial<typeof DOOR_SWING>} [tuning]
 * @returns {{ door: object, angle: number, rate: number, by: object | null, side: number, step: (dt: number, bodies: object[], count?: number) => boolean,
 *   hold: (angle: number | null) => void, settle: () => void, crosses: (x0: number, z0: number, x1: number, z1: number) => boolean, bars: (x: number, z: number, radius: number) => boolean }}
 *   `angle` is how far the leaf stands open now; `by` who it opens for, `side` the way it goes for them (1 or -1). `step` moves
 *   it and answers whether it moved. `hold(angle)` keeps it open for a script, `hold(null)` lets it go. `settle` puts it back
 *   as it was built, at once. `crosses` says whether a straight step from one point to another goes through the leaf,
 *   `bars` whether a circle at a point touches it where it stands.
 */
export function createDoorSwing(door, tuning) {
  const settings = tuning ? { ...DOOR_SWING, ...tuning } : DOOR_SWING,
    { x: hingeX, z: hingeZ, ux, uz, nx, nz, width } = door,
    rest = door.rest ?? 0,
    swings = door.swings ?? 'both',
    reach = width + 1.2,
    heft = Math.min(1, 1 / width), // the free edge of a wide leaf goes no faster than a narrow one's
    pace = settings.pace * heft,
    falls = settings.falls * heft,
    ahead = swings === 'both' ? settings.ahead : settings.drawn;
  let held = null,
    stands = false, // whether the body last looked at has stopped by then
    along = 0,
    out = 0;

  const swing = { door, angle: rest, rate: 0, by: null, side: rest < 0 ? -1 : 1, step, hold, settle, crosses, bars };

  // Where a body will be `t` seconds from now, in the door's own frame: `along` its leaf as shut, `out` on its positive side.
  function look(body, t) {
    stands = body.vx === 0 && body.vz === 0;
    let x = body.x + body.vx * t,
      z = body.z + body.vz * t;
    if (body.stopX === body.stopX) {
      const gone = Math.hypot(body.vx, body.vz) * t,
        way = Math.hypot(body.stopX - body.x, body.stopZ - body.z);
      if (gone > way) {
        stands = true;
        x = body.stopX;
        z = body.stopZ;
      }
    }
    x -= hingeX;
    z -= hingeZ;
    along = x * ux + z * uz;
    out = x * nx + z * nz;
  }

  const farthest = side => Math.max(side > 0 ? settings.into : settings.most, side * rest);

  // How far open, on side `side`, the leaf must stand to be clear of a circle at (along, out): past it as seen from the hinge.
  function needed(radius, side) {
    const away = Math.hypot(along, out);
    if (away >= width + radius) return CLEAR;
    const bearing = Math.atan2(side * out, along);
    if (bearing > farthest(side) + 0.15) return CLEAR; // behind the leaf laid open
    return Math.min(farthest(side), bearing + Math.asin(Math.min(1, radius / Math.max(away, 1e-6))));
  }

  // Whether a body's middle goes through the doorway (1), or only through the leaf where it was built (2), within the time looked ahead.
  function comesThrough(body) {
    look(body, 0);
    let a0 = along,
      o0 = out;
    for (let t = STEP; t <= ahead + 1e-6; t += STEP) {
      look(body, t);
      if (passes(a0, o0, along, out, 0)) return 1;
      if (rest && passes(a0, o0, along, out, rest)) return 2;
      a0 = along;
      o0 = out;
    }
    return 0;
  }

  function passes(a0, o0, a1, o1, angle) {
    const cosAngle = Math.cos(angle),
      sinAngle = Math.sin(angle),
      d0 = o0 * cosAngle - a0 * sinAngle, // off the leaf's line
      d1 = o1 * cosAngle - a1 * sinAngle;
    if (d0 === d1 || d0 > 0 === d1 > 0) return false;
    const k = d0 / (d0 - d1),
      on = (a0 + (a1 - a0) * k) * cosAngle + (o0 + (o1 - o0) * k) * sinAngle;
    return on > -0.05 && on < width + 0.05;
  }

  function crosses(x0, z0, x1, z1) {
    x0 -= hingeX;
    z0 -= hingeZ;
    x1 -= hingeX;
    z1 -= hingeZ;
    return passes(x0 * ux + z0 * uz, x0 * nx + z0 * nz, x1 * ux + z1 * uz, x1 * nx + z1 * nz, swing.angle);
  }

  function bars(x, z, radius) {
    const cosAngle = Math.cos(swing.angle),
      sinAngle = Math.sin(swing.angle),
      dx = x - hingeX,
      dz = z - hingeZ,
      on = clamp(dx * (ux * cosAngle + nx * sinAngle) + dz * (uz * cosAngle + nz * sinAngle), 0, width);
    return Math.hypot(dx - (ux * cosAngle + nx * sinAngle) * on, dz - (uz * cosAngle + nz * sinAngle) * on) < radius;
  }

  function near(body) {
    if (body.visitor && door.barred) return false;
    if (body.y > door.y + door.height || body.y < door.y - 0.6) return false;
    const dx = body.x - hingeX,
      dz = body.z - hingeZ,
      far = reach + Math.hypot(body.vx, body.vz) * ahead;
    return dx * dx + dz * dz < far * far;
  }

  // The way a shut leaf goes for a body: away from it, unless the door allows one way only or someone stands where it would sweep.
  function sideFor(body, comes, bodies, count) {
    if (swings === 'in') return 1;
    if (swings === 'out') return -1;
    look(body, 0);
    if (Math.abs(rest) > 0.35) {
      const open = Math.sign(rest);
      // walked into from behind, a leaf that stands open is pushed to; from before, or by one who goes through, further open
      return comes === 2 && Math.atan2(open * out, along) > open * rest ? -open : open;
    }
    const side = out > 0 ? -1 : 1;
    // One who will stop where the leaf would sweep has it opened towards them instead, if there is time yet, and it can fall to.
    if (body.stopX === body.stopX && Math.hypot(along, out) > width + body.radius + Math.hypot(body.vx, body.vz) * settings.touch) {
      look(body, 60);
      if (side * out > 0 && along > 0 && Math.hypot(along, out) < width + body.radius) return -side;
    }
    for (let i = 0; i < count; i++) {
      const other = bodies[i];
      if (other === body || !near(other) || Math.hypot(other.vx, other.vz) > 0.2) continue;
      look(other, 0);
      if (side * out > 0 && Math.hypot(along, out) < width + other.radius && along > 0) return -side;
    }
    return side;
  }

  function hold(angle) {
    held = angle;
    if (angle !== null && swing.angle === rest) swing.side = angle < rest ? -1 : 1;
  }

  function settle() {
    swing.angle = rest;
    swing.rate = 0;
    swing.by = null;
    held = null;
  }

  function step(dt, bodies, count = bodies.length) {
    const before = swing.angle,
      apart = before !== rest;
    let first = null,
      widest = CLEAR,
      urged = 0,
      soon = false,
      now = CLEAR;
    for (let i = 0; i < count; i++) {
      const body = bodies[i];
      if (!near(body)) continue;
      const comes = comesThrough(body);
      if (!apart && !first && comes) swing.side = sideFor(body, comes, bodies, count);
      const { side } = swing,
        angle = side * swing.angle;
      look(body, 0);
      // one the leaf has already gone past holds it open too, walking or not
      const past = apart && Math.atan2(side * out, along) < angle && Math.hypot(along, out) < width + body.radius;
      if (!comes && !past) continue;
      for (let t = 0; t <= ahead + 1e-6; t += STEP) {
        look(body, t);
        const need = needed(stands ? body.radius + settings.arms : body.radius, side);
        if (need <= side * rest || need === CLEAR) continue;
        if (need > widest) widest = need;
        if (need > angle) {
          urged = Math.max(urged, (need - angle) / Math.max(t - settings.spare, 0.14));
          if (t <= settings.touch) soon = true;
        }
        if (t === 0 && need > now) now = Math.max(now, needed(CORE, side));
        if (!first) first = body;
      }
    }
    if (dt <= 0) return false;
    const { side } = swing;
    let angle = side * swing.angle,
      rate = side * swing.rate;
    const open = held === null ? CLEAR : side * held,
      wanted = Math.max(widest === CLEAR ? CLEAR : Math.min(farthest(side), widest + settings.wide), open);
    swing.by = first;
    if (wanted > angle + 1e-4 && (soon || urged >= pace || rate > 0 || open > angle)) {
      // on its way open: as fast as a hand moves it, or as whoever comes needs, and checked before it is as far as it goes
      const fast = Math.min(settings.hurried, Math.max(pace, urged)),
        gathers = settings.gathers * Math.max(1, fast / settings.pace) ** 2;
      rate = Math.min(fast, Math.sqrt(2 * gathers * (wanted - angle)) + 0.02, Math.max(rate, 0) + gathers * dt);
      angle = Math.min(wanted, angle + rate * dt);
    } else if (wanted === CLEAR && Math.abs(angle - side * rest) > 1e-3) {
      // let go, it falls to, and comes to its frame softly
      const left = angle - side * rest;
      rate =
        -Math.min(falls, Math.sqrt(2 * 1.1 * Math.abs(left)) + 0.03, Math.max(0, -rate * Math.sign(left)) + 2.2 * dt) * Math.sign(left);
      angle += rate * dt;
      if ((angle - side * rest) * left <= 0) {
        angle = side * rest;
        rate = 0;
      }
    } else {
      if (wanted === CLEAR) angle = side * rest;
      rate = 0;
    }
    if (now > angle) {
      angle = Math.max(angle, Math.min(now, side * before + settings.hurried * dt));
      rate = settings.hurried;
    }
    swing.angle = clamp(side * angle, -farthest(-1), farthest(1));
    swing.rate = side * rate;
    return swing.angle !== before;
  }

  return swing;
}
