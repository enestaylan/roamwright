/**
 * Boats that sail a lake or a bay through the day: each puts out from her berth when her hour comes, sails a course of her own
 * through open water round and round, easing in and out of her way, and comes home to lie at her berth again. A fishing skiff
 * lies to her nets a while; a rowed boat surges at each stroke. Under way a boat heels to the wind and pitches to the chop;
 * near she is shown in full, far as a light hull, and beyond that not at all.
 * @module
 */
import { along, course, nearestOn } from '../math/ways.js';
import { wrapRadians } from '../math/periodic.js';
import { clamp, TAU } from '../math/scalar.js';
import { withinDetailRange } from '../rendering/detail-range.js';

/**
 * A loop of five points about (cx, cz), drawn in toward the water's middle until every sixth sample of the course is afloat
 * (sixteen tries at most, each 0.86 the size and a fifth of the way nearer the middle).
 *
 * @param {() => number} rng - A seeded random in [0, 1).
 * @param {number} cx - The loop's middle, metres.
 * @param {number} cz - The loop's middle, metres.
 * @param {number} rx - Its radius along x, metres.
 * @param {number} rz - Its radius along z, metres.
 * @param {object} water
 * @param {(x: number, z: number) => boolean} water.afloat - Whether a boat is afloat there.
 * @param {number[]} water.middle - [x, z] toward which a course is drawn in.
 * @returns {object} The closed course (`course` of math/ways.js).
 */
export function openWaterCourse(rng, cx, cz, rx, rz, { afloat, middle: [mx, mz] }) {
  const n = 5,
    phase = rng() * TAU,
    spoke = [];
  for (let i = 0; i < n; i++) spoke.push([phase + (i / n) * TAU + (rng() - 0.5) * 0.5, 0.75 + rng() * 0.5]);
  for (let tries = 0; tries < 16; tries++) {
    const points = spoke.map(([a, r]) => [cx + Math.cos(a) * rx * r, cz + Math.sin(a) * rz * r]),
      c = course(points);
    if (tries === 15 || c.pts.every(([x, z], i) => i % 6 || afloat(x, z))) return c;
    rx *= 0.86;
    rz *= 0.86;
    cx += (mx - cx) * 0.2;
    cz += (mz - cz) * 0.2;
  }
}

// A boat's place in the day: lying at her berth, going out to her course, sailing it, or coming home.
const MOORED = 0,
  GOING_OUT = 1,
  SAILING = 2,
  COMING_HOME = 3;

/**
 * Makes a water's sailing boats.
 *
 * A boat is an object the caller makes and adds (`add`): `{ g, near, far, c, i, s, v, top, dir, hold, yaw, at, trader?, stop?,
 * windward?, row?, stroke?, ...keeping(...) }`: her group (`g`, placed and turned each frame), her near and far ships (as
 * rendering/ship-meshes.js makes them: `group`, `set`, `setOther`, `furl`, `yard`, `stow`), her course `c`, her index `i` (her
 * own swell), where she is on it `s` and which way round `dir` (+1 or -1), her speed `v` and her top speed `top` (m/s), `hold`
 * seconds she lies still, `yaw` (null until placed), `at` a scratch point; a `trader` never stops to fish, a skiff lies to her
 * nets at `stop` (metres along her course); a rowed boat has `row(phase)` and `stroke`.
 *
 * @param {object} options
 * @param {(rank: number, lead: number) => boolean} options.isOut - Whether a boat of the rank (0 first out and first home), who
 *   takes `lead` hours of the clock to come home, should be out now.
 * @param {(berth: object, course: object, join: number, dir: number) => object} options.wayOut - Her passage from her berth to
 *   the point `join` metres along her course (a `passage` of math/ways.js).
 * @param {(berth: object, x: number, z: number, dx: number, dz: number) => object} options.wayHome - Her passage home from
 *   (x, z), heading (dx, dz).
 * @param {(berth: object) => number[]} [options.mouthOf] - The point [x, z] off her berth where she joins her course. The berth
 *   itself by default. A berth is `{ x, z, yaw }` (where she lies, her bow to -z turned by yaw), or null where she has none.
 * @param {{ x: number, z: number, speed: number }} options.wind - The wind now (read each frame): its direction and strength.
 * @param {() => number} options.waterLevel - The water's height now.
 * @param {number} options.hoursPerSecond - Hours of the clock a second, as the day runs.
 * @param {number[]} [options.near] - Metres (through the normal lens) to enter and leave the detailed hull.
 * @param {number} [options.far] - Metres beyond which a boat is not shown.
 * @param {number} [options.harbourSpeed] - Metres a second at most going out of the harbour or coming in, ...
 * @param {number} [options.harbour] - ... within this many metres of her berth along her way.
 * @param {number} [options.winding] - How much longer her way home is than the straight line from her course to her berth.
 * @param {number} [options.harbourTurn] - Radians a second a hull may turn in the harbour (0.25 out on open water).
 * @param {number} [options.fishing] - Seconds a skiff lies to her nets.
 * @param {number} [options.goingAbout] - How far across her the wind must come round (of its whole) before her sail swings over.
 * @param {number} [options.strokeRate] - Radians of a stroke a second, for a rowed boat.
 * @returns {{ keeping: Function, add: (boat: object) => void, boats: object[], update: Function }} keeping(berth, course, top,
 *   rng) what a boat keeps beside her own (one draw of rng: her rank); update(dt, time, cameraX, cameraZ, lens) moves and
 *   shows every boat (`lens` the camera's magnification against its normal field of view, as `detailLens` gives).
 */
export function createBoatSailing({
  isOut,
  wayOut,
  wayHome,
  mouthOf = berth => [berth.x, berth.z],
  wind,
  waterLevel,
  hoursPerSecond,
  near: NEAR = [250, 270],
  far: FAR = 800,
  harbourSpeed: HARBOUR_SPEED = 1.3,
  harbour: HARBOUR = 90,
  winding: WINDING = 1.3,
  harbourTurn: HARBOUR_TURN = 0.5,
  fishing: FISHING = 75,
  goingAbout: GOING_ABOUT = 0.15,
  strokeRate: STROKE_RATE = 2.4,
}) {
  const boats = [];

  // What every boat keeps beside her own: her berth (null where the harbour has none), her rank among the fleet in the morning
  // and the evening (0 first out and first home), where she joins her course, her place in the day, and the passage she is on
  // with the metres gone along it. lead: the hours of the clock she takes to sail home, which she sets off so much before she is
  // due in.
  function keeping(berth, c, top, rng) {
    const mouth = berth ? mouthOf(berth) : null,
      join = mouth ? nearestOn(c, mouth[0], mouth[1]) : 0,
      p = along(c, join, {}),
      way = berth ? Math.hypot(p.x - berth.x, p.z - berth.z) * WINDING : 0,
      lead = (Math.max(0, way - HARBOUR) / top + Math.min(way, HARBOUR) / Math.min(top, HARBOUR_SPEED)) * hoursPerSecond;
    return { nearShown: undefined, berth, rank: rng(), join, lead, state: -1, way: null, ws: 0 };
  }

  // Moves a boat on through the day: out from her berth when her hour comes, home again when it ends. Returns where she is, into b.at.
  function keepHours(b, dt) {
    const out = !b.berth || isOut(b.rank, b.lead);
    if (b.state < 0) b.state = out || !b.berth ? SAILING : MOORED; // as the water opens, where the hour has her
    if (b.state === MOORED) {
      b.v = 0;
      if (out) {
        b.way = wayOut(b.berth, b.c, b.join, b.dir);
        b.ws = 0;
        b.state = GOING_OUT;
      }
    } else if (b.state === SAILING && !out) {
      const p = along(b.c, b.s, b.at);
      b.way = wayHome(b.berth, p.x, p.z, p.dx * b.dir, p.dz * b.dir);
      b.ws = 0;
      b.state = COMING_HOME;
    }
    if (b.state === SAILING) return sailCourse(b, dt);
    if (b.state === MOORED) {
      b.at.x = b.berth.x;
      b.at.z = b.berth.z;
      b.at.dx = -Math.sin(b.berth.yaw); // a boat's bow is her -z
      b.at.dz = -Math.cos(b.berth.yaw);
      return b.at;
    }
    // under sail on open water, easy in the harbour, slowing to come alongside
    const left = b.way.length - b.ws,
      inHarbour = (b.state === COMING_HOME ? left : b.ws) < HARBOUR,
      goal = Math.min(b.top, inHarbour ? HARBOUR_SPEED : Infinity, b.state === COMING_HOME ? 0.2 + left * 0.25 : Infinity);
    if (b.row) b.stroke += dt * STROKE_RATE;
    b.v += (goal - b.v) * Math.min(1, dt * 0.5);
    b.ws += b.v * dt;
    if (b.ws >= b.way.length) {
      if (b.state === GOING_OUT) b.s = b.join;
      b.state = b.state === GOING_OUT ? SAILING : MOORED;
    }
    return along(b.way, b.ws, b.at);
  }
  // A boat under way on her course: she gathers speed and loses it smoothly; a skiff rounds up at her fishing ground and lies there.
  function sailCourse(b, dt) {
    const before = b.s;
    if (b.hold > 0) b.hold -= dt;
    if (b.row) b.stroke += dt * STROKE_RATE;
    const pulling = b.row ? b.top * (0.8 + 0.35 * Math.max(0, Math.sin(b.stroke))) : b.top; // a rowed boat surges at each drive
    b.v += ((b.hold > 0 ? 0 : pulling) - b.v) * Math.min(1, dt * (b.row ? 1.5 : 0.25));
    b.s += b.v * dt * b.dir;
    if (b.stop !== undefined && !b.trader && b.hold <= 0 && (before - b.stop) * (b.s - b.stop) < 0) b.hold = FISHING;
    const p = along(b.c, b.s, b.at);
    p.dx *= b.dir;
    p.dz *= b.dir;
    return p;
  }
  function update(dt, t, cx, cz, lens) {
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      const p = keepHours(b, dt),
        far2 = (p.x - cx) ** 2 + (p.z - cz) ** 2,
        seen = far2 < FAR * FAR;
      if (b.g.visible !== seen) b.g.visible = seen;
      if (!seen) {
        b.nearShown = undefined;
        continue;
      }
      const isNear = (b.nearShown = withinDetailRange(far2, b.nearShown, lens, NEAR));
      if (b.near.group.visible !== isNear) b.near.group.visible = isNear;
      if (b.far.group.visible === isNear) b.far.group.visible = !isNear;
      if (b.row && isNear) b.row(b.stroke);
      // her bow follows her way, turning no faster than a hull can (faster in the harbour, slow and on a tight helm)
      const heading = Math.atan2(-p.dx, -p.dz),
        helm = (b.state === SAILING ? 0.25 : HARBOUR_TURN) * dt;
      if (b.yaw === null || b.state === MOORED) b.yaw = heading;
      const turn = wrapRadians(heading - b.yaw);
      b.yaw += clamp(turn, -helm, helm);
      // how much of the wind blows across her toward her starboard side (it comes over her port side); when she goes about
      // and it comes over the other side, her lateen sail swings across to fill on the new lee side
      const fx = -Math.sin(b.yaw),
        fz = -Math.cos(b.yaw),
        beam = fx * wind.z - fz * wind.x;
      if (Math.abs(beam) > GOING_ABOUT || !b.windward) b.windward = beam > 0 ? -1 : 1;
      const sailing = !b.row && b.v > b.top * 0.35,
        shown = isNear ? b.near : b.far,
        other = shown.setOther && b.windward > 0;
      if (shown.set) shown.set.visible = sailing && !other;
      if (shown.setOther) shown.setOther.visible = sailing && other;
      if (shown.furl) shown.furl.visible = !sailing;
      // her lateen yard, built apart: hoisted with her sail under way, lowered along her with the sail furled under it as she lies
      if (shown.yard) shown.yard.visible = sailing;
      if (shown.stow) shown.stow.visible = !sailing;
      // the wind on her beam heels her to leeward as she gathers way; the chop pitches and lifts her
      const way = b.v / b.top,
        heel = b.row ? 0 : clamp(-beam * way * wind.speed * (b.trader ? 0.06 : 0.09), -0.16, 0.16);
      b.g.position.set(p.x, waterLevel() + Math.sin(t * 1.1 + b.i * 1.7) * 0.05, p.z);
      b.g.rotation.set(Math.sin(t * 0.9 + b.i) * (0.012 + 0.02 * way), b.yaw, heel + Math.sin(t * 0.63 + b.i * 2.1) * 0.03, 'YXZ');
    }
  }

  return { keeping, add: boat => boats.push(boat), boats, update };
}
