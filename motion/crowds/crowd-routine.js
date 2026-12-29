/**
 * The daily round of somebody in a crowd: a walk from place to place with a wait at each, always where it should be at any time asked
 * for.
 *
 * ```js
 * const round = walkRound([{ x: 0, z: 0, w: 5 }, { x: 12, z: 0, w: 8 }, { x: 12, z: 9, w: 3 }], 1.2, { rng: mulberry32(2) }); // `w`: seconds he waits there
 * ```
 *
 * @level part
 * @need somebody who walks from place to place all day and waits at each
 * @module
 */

import { wrapRadians } from '../../math/numbers/periodic.js';
import { dashedClock, dashedRate, followLegs, pace } from './crowd-pace.js';

/**
 * Where a crowd's people are, from routines laid out once: legs walked on a loop of the clock, a circle, or a way walked to and
 * fro; and those routines fitted to the colliders of their space as the walls they stand among are built. A person is a plain
 * record their crowd keeps; no frame allocates.
 *
 * Routine fields on a walker:
 * - `legs`: [{ t0, tw, x0, z0, dx, dz, dir, len, travel, start, stop, hide, yaw, role, rest }], walked over `T` seconds from
 *   phase `ph` at `walkSpeed` (`crowd-pace.js`); a leg that `hide`s ends indoors.
 * - `speed`: moved by a keeper of its own, which sets `speed`, `travel` and `sway` (a turn off the line) each frame.
 * - `r`, `w`: a circle of radius r about (ax, az) at w radians a second.
 * - `sp`, `len`, `dx`, `dz`, `pathYaw`: a way of len metres from (ax, az) along (dx, dz), walked to and fro at sp metres a second,
 *   standing `halt` seconds at each end when it is given, facing `haltYaw` there (else the way they came).
 * - `wayPh`: their place on a way they share with others, in the units of `ph`, which stays their own; `dash`: seconds by which a
 *   child or a dog runs ahead of those it goes with, now and then, and waits for them (`crowd-companions.js`).
 * - `groupX`, `groupZ`, `groupWide`: how far their line lies from the one their group shares, and the group's half width, so that
 *   all of a group are fitted to the same walls alike and keep together.
 * - otherwise they stand at (ax, az) facing `yaw`, `role` naming what they do and `graze` lowering a beast's head.
 */

/**
 * Compile waypoints into a timed loop for followRoutine. Each point has x and z in
 * metres and may have a wait w in seconds, a facing yaw, a role, or a hide flag.
 * retrace returns through the intermediate points in reverse order.
 * clearAt(x, z), when supplied, must allow both endpoints and samples at most
 * half a metre apart on every leg. A blocked route returns null before drawing
 * from rng. A supplied rng draws a phase and a size in [size, size + spread).
 *
 * @param {number} speed Metres a second.
 */
export function walkRound(points, speed, { retrace = false, clearAt, rng: random, size = 1, spread = 0 } = {}) {
  if (!points.length || !Number.isFinite(speed) || speed <= 0) throw new RangeError('Expected waypoints and a positive walking speed');
  const seq = retrace ? points.concat(points.slice(1, -1).reverse()) : points;
  const legs = [];
  let time = 0,
    distance = 0;
  for (let i = 0; i < seq.length; i++) {
    const startPoint = seq[i],
      endPoint = seq[(i + 1) % seq.length];
    if (
      !Number.isFinite(startPoint.x) ||
      !Number.isFinite(startPoint.z) ||
      !Number.isFinite(endPoint.x) ||
      !Number.isFinite(endPoint.z) ||
      !Number.isFinite(endPoint.w ?? 0) ||
      (endPoint.w ?? 0) < 0
    )
      throw new RangeError('Invalid waypoint');
    const dx = endPoint.x - startPoint.x,
      dz = endPoint.z - startPoint.z;
    const len = Math.hypot(dx, dz),
      seconds = len / speed;
    if (clearAt) {
      const steps = Math.max(1, Math.ceil(len / 0.5));
      for (let j = 0; j <= steps; j++) {
        if (!clearAt(startPoint.x + dx * (j / steps), startPoint.z + dz * (j / steps))) return null;
      }
    }
    legs.push({
      x0: startPoint.x,
      z0: startPoint.z,
      dx,
      dz,
      len,
      travel: distance,
      t0: time,
      tw: seconds,
      dir: Math.atan2(dx, dz),
      yaw: endPoint.yaw,
      hide: endPoint.hide,
      start: startPoint.w > 0,
      stop: endPoint.w > 0,
      role: endPoint.role,
    });
    time += seconds + (endPoint.w || 0);
    distance += len;
  }
  const { x, z } = seq[0];
  return {
    ax: x,
    az: z,
    bx: x,
    bz: z,
    sp: 0,
    walkSpeed: speed,
    legs: time ? legs : null,
    distance,
    T: time,
    ph: random ? random() * time : 0,
    s: random ? size + random() * spread : size,
  };
}

/**
 * Where the walker’s routine puts them at clock t, into `at` ({ x, z, yaw, speed, travel, left, step, focus, head, rest }). False while
 * they are indoors at the end of a leg. `step` is how much of their walking stride each step covers: less where they slow round a
 * corner or turn back; one whom a keeper moves may step back (below 0) or to the side too (`aside`). `left` is the metres to their next
 * halt. `headAtHalt(leg, held, left)` gives a beast's head at a halt (1 down), from the seconds it has been held there and those left before
 * the next leg; without it the head is down while grazing.
 */
export function followRoutine(walker, t, at, headAtHalt) {
  at.x = walker.ax;
  at.z = walker.az;
  at.yaw = walker.yaw || 0;
  at.travel = 0;
  at.speed = 0;
  at.step = 1;
  at.aside = 0;
  at.focus = walker.role;
  at.head = walker.graze ? 1 : 0;
  at.rest = walker.rest;
  at.left = Infinity;
  const phase = walker.wayPh ?? walker.ph;
  if (walker.legs) {
    if (!walker.dash) return followLegs(walker, t + phase, at, headAtHalt);
    const seen = followLegs(walker, dashedClock(walker, t) + phase, at, headAtHalt);
    at.speed *= dashedRate();
    return seen;
  }
  if (walker.speed) {
    at.speed = walker.speed;
    at.travel = walker.travel;
    at.yaw += walker.sway || 0;
    if (walker.treads) {
      at.step = walker.ahead;
      at.aside = walker.aside;
    }
  } else if (walker.r) {
    const phaseAngle = t * walker.w + phase,
      speed = Math.abs(walker.w) * walker.r;
    at.x = walker.ax + Math.cos(phaseAngle) * walker.r;
    at.z = walker.az + Math.sin(phaseAngle) * walker.r;
    at.yaw = -phaseAngle + (walker.w > 0 ? 0 : Math.PI);
    at.speed = speed;
    at.travel = t * speed + phase;
  } else if (walker.sp > 0 && walker.len > 0.5) {
    pace(walker, (walker.dash ? dashedClock(walker, t) : t) + phase / walker.sp, at);
    if (walker.dash) at.speed *= dashedRate();
  }
  return true;
}

// Whether the line from (ax, az) to (bx, bz) comes within r of (x, z).
function lineNear(ax, az, bx, bz, x, z, r) {
  const dx = bx - ax,
    dz = bz - az,
    run = dx * dx + dz * dz,
    u = run > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / run)) : 0;
  return (ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2 < r * r;
}

/**
 * Whether a walker's routine ever brings them within `r` metres of (x, z), read as followRoutine reads it: any leg of a timed
 * loop, a ring's circle, a pacer's line or a stander's spot. A stage that keeps a crowd off it asks once per member, not each
 * frame, so someone whose way crosses it is kept off it the whole time rather than vanishing at its edge.
 *
 * @param {object} walker A routine record (`walkRound`, `pacer`, `stander`).
 * @param {number} x
 * @param {number} z
 * @param {number} r Metres.
 * @returns {boolean}
 */
export function routeNear(walker, x, z, r) {
  if (walker.legs) return walker.legs.some(l => lineNear(l.x0, l.z0, l.x0 + l.dx, l.z0 + l.dz, x, z, r));
  if (!walker.speed && walker.r) return Math.abs(Math.hypot(walker.ax - x, walker.az - z) - walker.r) < r;
  const bx = walker.dx === undefined ? (walker.bx ?? walker.ax) : walker.ax + walker.dx,
    bz = walker.dz === undefined ? (walker.bz ?? walker.az) : walker.az + walker.dz;
  return lineNear(walker.ax, walker.az, bx, bz, x, z, r);
}

/**
 * Whether a walker is kept off a stage `{ x, z, r }` (see `routeNear`), worked out once per walker and stage object and kept
 * on the walker (`clearing`, `cleared`).
 * @param {object} walker A crowd member with a routine.
 * @param {{ x: number, z: number, r: number }} stage The ground kept clear.
 * @returns {boolean}
 */
export function keptOffStage(walker, stage) {
  if (walker.clearing !== stage) {
    walker.clearing = stage;
    walker.cleared = routeNear(walker, stage.x, stage.z, stage.r);
  }
  return walker.cleared;
}

/**
 * Fits routines to the walls round them. A builder lays a walker's way, or a stander's spot, from its plan of streets; the houses
 * and stalls there may be built later. A stander inside a collider is set outside it, and a walker's way ends a little short of
 * the first wall on it (or runs the other way from its start, where that is longer).
 *
 * @param {object} spaces What `createSpaces` returns: `collideIn`, `hit`, `onDeck` and `worldSpace` are read.
 * @param {object} [options]
 * @param {number} [options.body=0.35] Metres: a walker's half width.
 * @param {number} [options.step=0.5] Metres between the spots tested along a way.
 * @param {number} [options.short=0.9] Metres short of a wall a walker turns back.
 * @param {number} [options.least=0.5] Metres: a way shorter than this is no walk, and they stand.
 * @returns {(walker: object, space: object) => void} Fits a walker, whose builder gave it (ox, oz) and, for a walker, the way's far end
 *   (bx, bz), to the colliders of `space` as they stand now: sets ax, az, dx, dz, len, pathYaw or yaw, and `fit` (the
 *   space's collider count it was fitted to). People on decks or roofs, on a keeper's leash (`steady`), on legs or circles keep
 *   what their builder gave them.
 */
export function createWalkFit({ collideIn, hit, onDeck, worldSpace }, { body = 0.35, step = 0.5, short = 0.9, least = 0.5 } = {}) {
  const end = { x: 0, z: 0, len: 0 };
  // How far a body may go from (x, z) along (ux, uz) up to len metres before a collider stops it, less `short`; into end.
  function clearRun(grid, x, z, ux, uz, len, wide) {
    let free = len;
    for (let t = step; t < len + step; t += step) {
      const distanceAlong = Math.min(t, len);
      if (collideIn(grid, x + ux * distanceAlong, z + uz * distanceAlong, wide)) {
        free = Math.max(0, distanceAlong - step - short);
        break;
      }
    }
    end.len = free;
    end.x = ux * free;
    end.z = uz * free;
  }
  return function fitWalk(walker, space) {
    walker.fit = space.colliders;
    if (!space.grid || walker.steady || walker.legs || walker.r || (walker.ground !== undefined && !walker.onGround)) return;
    // those of one group are fitted by the line they share, so that their ways stay as long as one another's
    const besideX = walker.groupX || 0,
      besideZ = walker.groupZ || 0,
      wide = Math.max(body, walker.groupWide || 0);
    let x = walker.ox - besideX,
      z = walker.oz - besideZ;
    if (space === worldSpace && onDeck(x, z)) return;
    if (collideIn(space.grid, x, z, wide)) {
      x = hit.x;
      z = hit.z;
    }
    walker.ax = x + besideX;
    walker.az = z + besideZ;
    if (walker.onGround) walker.ground = space.ground(walker.ax, walker.az);
    if (!(walker.sp > 0)) return;
    const dx = walker.bx - besideX - x,
      dz = walker.bz - besideZ - z,
      len = Math.hypot(dx, dz);
    if (len < least) return;
    const ux = dx / len,
      uz = dz / len;
    clearRun(space.grid, x, z, ux, uz, len, wide);
    let run = end.len,
      sx = end.x,
      sz = end.z;
    if (run < len * 0.5) {
      clearRun(space.grid, x, z, -ux, -uz, len, wide);
      if (end.len > run) {
        run = end.len;
        sx = end.x;
        sz = end.z;
      }
    }
    walker.dx = sx;
    walker.dz = sz;
    walker.len = run;
    if (run >= least) walker.pathYaw = Math.atan2(sx, sz);
    else walker.yaw = Math.atan2(dx, dz); // no room to walk: they stand, facing the way they would have gone
  };
}

/**
 * Turns a heading `dir` towards `want` at `rate` a second over `gap` seconds, by no more than `most` radians a second, and at once
 * after a gap of more than `snap` seconds.
 *
 * @returns {number} The new heading, radians.
 */
export function easeHeading(dir, want, gap, rate, snap = 0.2, most = Infinity) {
  if (gap > snap || gap < 0) return want;
  const turn = wrapRadians(want - dir) * Math.min(1, gap * rate),
    limit = gap * most;
  return dir + (turn > limit ? limit : turn < -limit ? -limit : turn);
}
