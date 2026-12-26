/**
 * Boats that sail a lake or a bay through the day: each puts out from her berth when her hour comes, sails a course of her own
 * through open water round and round, easing in and out of her way, and comes home to lie at her berth again. A fishing skiff
 * lies to her nets a while; a rowed boat surges at each stroke. She rides the waves the water draws under her (water-ride.js),
 * and under way heels to the wind;
 * near she is shown in full, far as a light hull, and beyond that not at all.
 *
 * ```js
 * const random = mulberry32(5),
 *   course = openWaterCourse(random, { cx: 0, cz: 80, rx: 60, rz: 30, afloat: (x, z) => z > 20, middle: [0, 80] });
 * const sailing = createBoatSailing({
 *   isOut: () => true, // the hours each is out
 *   wayOut: () => null, // her passage from her berth, and home again
 *   wayHome: () => null,
 *   wind: { x: 0.75, z: -0.65, speed: 6 },
 *   waterLevel: () => 0,
 *   hoursPerSecond: 0,
 * });
 * sailing.keeping(null, course, 2.5, random); // what a boat keeps beside her own, for `add`
 * sailing.update(1 / 60, seconds, camera.position.x, camera.position.z, 1); // each frame
 * ```
 *
 * @level place
 * @need boats that put out from their berths, sail a lake or a bay, and come home
 * @module
 */
import { along, course, nearestOn } from '../../math/plane/ways.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, TAU } from '../../math/numbers/scalar.js';
import { oarStrokeSurge } from '../../geometry/ships/ship-oars.js';
import { createWaterRide } from './water-ride.js';
import { withinDetailRange } from '../../runtime/frames/detail-range.js';

/**
 * A loop of five points about (cx, cz), drawn in toward the water's middle until every sixth sample of the course is afloat
 * (sixteen tries at most, each 0.86 the size and a fifth of the way nearer the middle).
 *
 * @param {() => number} rng - A seeded random in [0, 1).
 * @param {object} options
 * @param {number} options.cx - The loop's middle, metres.
 * @param {number} options.cz - The loop's middle, metres.
 * @param {number} options.rx - Its radius along x, metres.
 * @param {number} options.rz - Its radius along z, metres.
 * @param {(x: number, z: number) => boolean} options.afloat - Whether a boat is afloat there.
 * @param {number[]} options.middle - [x, z] toward which a course is drawn in.
 * @returns {object} The closed course (`course` of math/plane/ways.js).
 */
export function openWaterCourse(rng, { cx, cz, rx, rz, afloat, middle: [mx, mz] }) {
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
 * A boat is an object the caller makes and adds (`add`): `{ g, near, far, c, i, s, v, top, dir, hold, yaw, at, hull, trader?, stop?,
 * windward?, row?, stroke?, ...keeping(...) }`: her group (`g`, placed and turned each frame), her near and far ships (as
 * rendering/ships/ship-meshes.js makes them: `group`, `set`, `setOther`, `furl`, `yard`, `stow`), her course `c`, her index `i` (her
 * own swell), where she is on it `s` and which way round `dir` (+1 or -1), her speed `v` and her top speed `top` (m/s), `hold`
 * seconds she lies still, `yaw` (null until placed), `at` a scratch point; a `trader` never stops to fish, a skiff lies to her
 * nets at `stop` (metres along her course); `hull` is her hull as `hullPeriods` (motion/ships/hull-hydrostatics.js) gives it; a rowed boat has `row(phase)` and `stroke`.
 *
 * @param {object} options
 * @param {(rank: number, lead: number) => boolean} options.isOut - Whether a boat of the rank (0 first out and first home), who
 *   takes `lead` hours of the clock to come home, should be out now.
 * @param {(berth: object, course: object, join: number, dir: number) => object} options.wayOut - Her passage from her berth to
 *   the point `join` metres along her course (a `passage` of math/plane/ways.js).
 * @param {(berth: object, x: number, z: number, dx: number, dz: number) => object} options.wayHome - Her passage home from
 *   (x, z), heading (dx, dz).
 * @param {(berth: object) => number[]} [options.mouthOf] - The point [x, z] off her berth where she joins her course. The berth
 *   itself by default. A berth is `{ x, z, yaw }` (where she lies, her bow to -z turned by yaw), or null where she has none.
 * @param {{ x: number, z: number, speed: number }} options.wind - The wind now (read each frame): its direction and strength.
 * @param {() => number} options.waterLevel - The water's height now.
 * @param {ReturnType<typeof createWaterRide>} [options.ride] - How that water lifts and tilts a hull. `time` as given to `update`
 *   must be the water's own clock.
 * @param {number} [options.sheltered] - How much of the open water's waves reach a boat lying at her berth.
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
  ride = createWaterRide(),
  sheltered: SHELTERED = 0.45,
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
  const boats = [],
    riding = { heave: 0, surge: 0, pitch: 0, roll: 0, yaw: 0, waveRoll: 0, wavePitch: 0 },
    rideExtra = {
      moored: false,
      ashore: false,
      speed: 0,
      turnRate: 0,
      wind: null,
      sailing: false,
      sailShare: 1,
      rowing: false,
      strokePhase: 0,
      phaseOffset: 0,
    },
    oarOrders = { turn: 0, roll: 0, heave: 0 };

  // What every boat keeps beside her own: her berth (null where the harbour has none), her rank among the fleet in the morning
  // and the evening (0 first out and first home), where she joins her course, her place in the day, and the passage she is on
  // with the metres gone along it. lead: the hours of the clock she takes to sail home, which she sets off so much before she is
  // due in.
  function keeping(berth, course, top, rng) {
    const mouth = berth ? mouthOf(berth) : null,
      join = mouth ? nearestOn(course, mouth[0], mouth[1]) : 0,
      p = along(course, join, {}),
      way = berth ? Math.hypot(p.x - berth.x, p.z - berth.z) * WINDING : 0,
      lead = (Math.max(0, way - HARBOUR) / top + Math.min(way, HARBOUR) / Math.min(top, HARBOUR_SPEED)) * hoursPerSecond;
    return { nearShown: undefined, berth, rank: rng(), join, lead, state: -1, way: null, ws: 0 };
  }

  // Moves a boat on through the day: out from her berth when her hour comes, home again when it ends. Returns where she is, into boat.at.
  function keepHours(boat, dt) {
    const out = !boat.berth || isOut(boat.rank, boat.lead);
    if (boat.state < 0) boat.state = out || !boat.berth ? SAILING : MOORED; // as the water opens, where the hour has her
    if (boat.state === MOORED) {
      boat.v = 0;
      if (out) {
        boat.way = wayOut(boat.berth, boat.c, boat.join, boat.dir);
        boat.ws = 0;
        boat.state = GOING_OUT;
      }
    } else if (boat.state === SAILING && !out) {
      const p = along(boat.c, boat.s, boat.at);
      boat.way = wayHome(boat.berth, p.x, p.z, p.dx * boat.dir, p.dz * boat.dir);
      boat.ws = 0;
      boat.state = COMING_HOME;
    }
    if (boat.state === SAILING) return sailCourse(boat, dt);
    if (boat.state === MOORED) {
      boat.at.x = boat.berth.x;
      boat.at.z = boat.berth.z;
      boat.at.dx = -Math.sin(boat.berth.yaw); // a boat's bow is her -z
      boat.at.dz = -Math.cos(boat.berth.yaw);
      return boat.at;
    }
    // under sail on open water, easy in the harbour, slowing to come alongside
    const left = boat.way.length - boat.ws,
      inHarbour = (boat.state === COMING_HOME ? left : boat.ws) < HARBOUR,
      goal = Math.min(boat.top, inHarbour ? HARBOUR_SPEED : Infinity, boat.state === COMING_HOME ? 0.2 + left * 0.25 : Infinity);
    if (boat.row) boat.stroke += dt * STROKE_RATE;
    boat.v += (goal - boat.v) * Math.min(1, dt * 0.5);
    boat.ws += boat.v * dt;
    if (boat.ws >= boat.way.length) {
      if (boat.state === GOING_OUT) boat.s = boat.join;
      boat.state = boat.state === GOING_OUT ? SAILING : MOORED;
    }
    return along(boat.way, boat.ws, boat.at);
  }
  // A boat under way on her course: she gathers speed and loses it smoothly; a skiff rounds up at her fishing ground and lies there.
  function sailCourse(boat, dt) {
    const before = boat.s;
    if (boat.hold > 0) boat.hold -= dt;
    if (boat.row) boat.stroke += dt * STROKE_RATE;
    const pulling = boat.row ? boat.top * (1 + oarStrokeSurge(boat.stroke)) : boat.top; // a rowed boat surges through each drive and coasts on recovery
    boat.v += ((boat.hold > 0 ? 0 : pulling) - boat.v) * Math.min(1, dt * (boat.row ? 1.8 : 0.25));
    boat.s += boat.v * dt * boat.dir;
    if (boat.stop !== undefined && !boat.trader && boat.hold <= 0 && (before - boat.stop) * (boat.s - boat.stop) < 0) boat.hold = FISHING;
    const place = along(boat.c, boat.s, boat.at);
    place.dx *= boat.dir;
    place.dz *= boat.dir;
    return place;
  }
  let sampleX = 0,
    sampleZ = 0,
    sampleYaw = 0,
    sampleHull = null,
    sampleOpen = 1;
  function sampleBoatAt(sampleTime, out) {
    return ride(sampleX, sampleZ, sampleTime, sampleYaw, sampleHull, sampleOpen, out, rideExtra);
  }
  function update(dt, t, cx, cz, lens) {
    for (let i = 0; i < boats.length; i++) {
      const boat = boats[i];
      const place = keepHours(boat, dt),
        far2 = (place.x - cx) ** 2 + (place.z - cz) ** 2,
        seen = far2 < FAR * FAR;
      if (boat.g.visible !== seen) boat.g.visible = seen;
      if (!seen) {
        boat.nearShown = undefined;
        continue;
      }
      const isNear = (boat.nearShown = withinDetailRange(far2, boat.nearShown, lens, NEAR));
      if (boat.near.group.visible !== isNear) boat.near.group.visible = isNear;
      if (boat.far.group.visible === isNear) boat.far.group.visible = !isNear;
      // her bow follows her way, turning no faster than a hull can (faster in the harbour, slow and on a tight helm)
      const heading = Math.atan2(-place.dx, -place.dz),
        helm = (boat.state === SAILING ? 0.25 : HARBOUR_TURN) * dt;
      if (boat.yaw === null || boat.state === MOORED) {
        boat.yaw = heading;
        boat.turnRate = 0;
      }
      const turn = wrapRadians(heading - boat.yaw);
      const stepYaw = clamp(turn, -helm, helm);
      boat.yaw += stepYaw;
      const rawRate = dt > 1e-4 && boat.state !== MOORED ? stepYaw / dt : 0;
      boat.turnRate = (boat.turnRate ?? 0) + (rawRate - (boat.turnRate ?? 0)) * Math.min(1, dt * 4);
      // how much of the wind blows across her toward her starboard side (it comes over her port side); when she goes about
      // and it comes over the other side, her lateen sail swings across to fill on the new lee side
      const fx = -Math.sin(boat.yaw),
        fz = -Math.cos(boat.yaw),
        beam = fx * wind.z - fz * wind.x;
      if (Math.abs(beam) > GOING_ABOUT || !boat.windward) boat.windward = beam > 0 ? -1 : 1;
      const sailing = !boat.row && boat.v > boat.top * 0.35,
        shown = isNear ? boat.near : boat.far,
        other = shown.setOther && boat.windward > 0;
      if (shown.set) shown.set.visible = sailing && !other;
      if (shown.setOther) shown.setOther.visible = sailing && other;
      if (shown.furl) shown.furl.visible = !sailing;
      // her lateen yard, built apart: hoisted with her sail under way, lowered along her with the sail furled under it as she lies
      if (shown.yard) shown.yard.visible = sailing;
      if (shown.stow) shown.stow.visible = !sailing;
      // Unified hull response: waves, hydrostatic wind heel, outward turn heel, helm yaw and rowing surge.
      const way = clamp(boat.v / Math.max(0.1, boat.top), 0, 1.4),
        hull = boat.hull;
      boat.open = (boat.open ?? SHELTERED) + ((boat.state === MOORED ? SHELTERED : 1) - (boat.open ?? SHELTERED)) * Math.min(1, dt * 0.2);
      rideExtra.moored = boat.state === MOORED;
      rideExtra.speed = boat.v;
      rideExtra.turnRate = boat.turnRate;
      rideExtra.wind = wind;
      rideExtra.sailing = sailing;
      rideExtra.sailShare = way;
      rideExtra.rowing = Boolean(boat.row && boat.hold <= 0 && boat.state !== MOORED);
      rideExtra.strokePhase = boat.stroke ?? 0;
      rideExtra.phaseOffset = boat.i ?? 0;
      ride(place.x, place.z, t, boat.yaw, hull, boat.open, riding, rideExtra);
      if (boat.row && isNear) {
        oarOrders.turn = clamp(boat.turnRate * 2.4, -1, 1);
        oarOrders.roll = riding.roll;
        oarOrders.heave = riding.heave;
        boat.row(boat.hold > 0 || boat.state === MOORED ? null : boat.stroke, oarOrders);
      }
      boat.g.position.set(place.x + fx * riding.surge, waterLevel() + riding.heave, place.z + fz * riding.surge);
      boat.g.rotation.set(riding.pitch, boat.yaw + riding.yaw, riding.roll, 'YXZ');
      if (isNear && boat.near.hanging?.items.length) {
        sampleX = place.x;
        sampleZ = place.z;
        sampleYaw = boat.yaw;
        sampleHull = hull;
        sampleOpen = boat.open;
        boat.near.hanging.update(t, riding, sampleBoatAt, wind, boat.yaw, hull.rollFreq);
      }
    }
  }

  return { keeping, add: boat => boats.push(boat), boats, update };
}
