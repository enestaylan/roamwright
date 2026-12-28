// Where a place is looked at from: a standing spot, a short walk and a short flight, each from random numbers so that the same
// numbers give the same ones again. Pure: the place gives its ground and what blocks a walker, so the same file runs in the
// page (tools/look-run.cjs puts it there) and in a test.
'use strict';

/** Metres, seconds and radians of the three. */
const PATHS = Object.freeze({
  eye: 1.7,
  nearest: 12, // a standing spot is at least this far from the arrival, and looks back over the place
  farthest: 60,
  seconds: 10,
  rate: 30, // points a second
  pace: 1.4, // a walk
  turn: 1.6, // how fast a walker may turn, radians a second
  body: 0.35, // metres a walker keeps from a wall
  climb: 0.5, // the steepest ground walked, metres up or down for each metre along
  feel: 0.8, // how far ahead a walker looks for what is in the way
  flightPace: 14,
  flightTurn: 0.35,
  flightLow: 9, // least height over the ground, and over what the flight will come to in the next second
  flightHigh: 32,
  flightClimb: 7, // most metres up or down a second
  shoreRing: 30, // metres between the rings on which dry land is looked for around an arrival at sea,
  shoreFar: 900, // as far out as this
  townWide: 14, // and how far round a spot its walls count
});

/** The part of `r` left after stretching it, so one number gives several choices that do not move together. */
const part = (r, by) => (r * by) % 1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Where a visitor can stand in the space a page is in, from its contract's own handles.
 *
 * @param {{ space: object, collide?: (x: number, z: number, r: number) => unknown }} app The page contract. `space` gives its
 *   ground, its water's level and the walking bounds that hold a visitor (`cx`, `cz`, `bx`, `bz` or `bound`, `round`): a room's
 *   walls need be no obstacle of their own. `collide` tells the obstacles.
 * @returns {{ ground: (x: number, z: number) => number, drowned: (x: number, z: number) => boolean, blocked: (x: number, z: number) => boolean }}
 */
function footing({ space, collide }) {
  const { cx = 0, cz = 0, bound = Infinity, bx = bound, bz = bound, round = false, waterLevel = -Infinity } = space;
  const ground = (x, z) => space.ground(x, z),
    drowned = (x, z) => ground(x, z) < waterLevel,
    outside = (x, z) => (round ? Math.hypot(x - cx, z - cz) > bound : Math.abs(x - cx) > bx || Math.abs(z - cz) > bz);
  const blocked = (x, z) => !Number.isFinite(ground(x, z)) || outside(x, z) || drowned(x, z) || Boolean(collide?.(x, z, PATHS.body));
  return { ground, drowned, blocked };
}

/**
 * Where a place is looked at from: its arrival, or, where that lies out at sea, the town it is the harbour of, for open water
 * shows nothing of the place. That is the dry spot with the most walls round it for the way it is off.
 *
 * @param {{ space: object, collide?: (x: number, z: number, r: number) => unknown }} app As `footing` takes it.
 * @param {{ x: number, z: number }} arrival
 * @returns {{ x: number, z: number }} The arrival itself where it is dry, or where there is no land round it.
 */
function townOf(app, arrival) {
  const { ground, drowned } = footing(app),
    dry = (x, z) => Number.isFinite(ground(x, z)) && !drowned(x, z);
  if (!drowned(arrival.x, arrival.z)) return arrival;
  const round = (at, away, count) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * 2 * Math.PI;
      return { x: at.x + Math.sin(angle) * away, z: at.z + Math.cos(angle) * away };
    });
  let town = arrival,
    best = -Infinity;
  for (let away = PATHS.shoreRing; away <= PATHS.shoreFar; away += PATHS.shoreRing)
    for (const spot of round(arrival, away, 24)) {
      if (!dry(spot.x, spot.z)) continue;
      const near = [...round(spot, PATHS.townWide, 8), ...round(spot, PATHS.townWide / 2, 4)],
        walls = near.filter(({ x, z }) => app.collide?.(x, z, 2)).length / near.length,
        worth = walls - away / PATHS.shoreFar;
      if (worth > best) [town, best] = [spot, worth];
    }
  return town;
}

/**
 * One standing spot from its number (0 to 1).
 *
 * @returns {{ bearing: number, away: number, hour: number, night: number }} Where it lies from the arrival, and two hours (0 to
 *   1) to see it at: one of the day, from 7 to 18, for a black still shows no fault, and one of dusk and night, from 18 to 6.
 */
function standingSpot(r) {
  return {
    bearing: r * 2 * Math.PI,
    away: PATHS.nearest + (PATHS.farthest - PATHS.nearest) * part(r, 13),
    hour: (7 + 11 * part(r, 7)) / 24,
    night: ((18 + 12 * part(r, 7)) / 24) % 1,
  };
}

/**
 * A walk of ten seconds at a person's pace. It keeps on, turning a little at random, and turns round what is in its way, what
 * is too steep and the water; past `reach` from where it began it turns back.
 *
 * @param {object} place
 * @param {{ x: number, z: number }} place.from Where it begins.
 * @param {(x: number, z: number) => number} place.ground The ground's height.
 * @param {(x: number, z: number) => boolean} [place.blocked] What a walker may not enter: a wall, a trunk, water.
 * @param {number} [place.yaw=0] The heading it begins with, by `Math.atan2(dx, dz)`.
 * @param {number} [place.reach=60]
 * @param {() => number} random
 * @param {Partial<typeof PATHS>} [limits]
 * @returns {{ points: Array<{ t: number, x: number, y: number, z: number, yaw: number }>, stopped: number }} The eye's way, and
 *   for how many seconds nothing around it was open.
 */
function walkPath({ from, ground, blocked = () => false, yaw = 0, reach = PATHS.farthest }, random, limits) {
  const { eye, seconds, rate, pace, turn, climb, feel } = { ...PATHS, ...limits },
    step = 1 / rate,
    points = [];
  let { x, z } = from,
    heading = yaw,
    want = yaw,
    stopped = 0;
  const open = angle => {
    const h = ground(x, z);
    for (const far of [feel / 2, feel]) {
      const ax = x + Math.sin(angle) * far,
        az = z + Math.cos(angle) * far;
      if (blocked(ax, az) || !(Math.abs(ground(ax, az) - h) <= climb * far + 0.05)) return false;
    }
    return true;
  };
  for (let i = 0; i <= seconds * rate; i++) {
    points.push({ t: i * step, x, y: ground(x, z) + eye, z, yaw: heading });
    if (i % rate === 0) want = heading + (random() - 0.5) * 1.2;
    if (Math.hypot(x - from.x, z - from.z) > reach) want = Math.atan2(from.x - x, from.z - z);
    let way = null;
    // the open heading nearest to the one wanted, tried to either side in turn
    for (let k = 0; k < 16 && way === null; k++) {
      const angle = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      if (open(angle)) way = angle;
    }
    if (way === null) {
      stopped += step;
      heading = wrap(heading + turn * step); // looks round where it stands
      continue;
    }
    want = way;
    const off = wrap(way - heading);
    heading = wrap(heading + clamp(off, -turn * step, turn * step));
    if (!open(heading)) continue; // turning on the spot until the way is clear
    x += Math.sin(heading) * pace * step;
    z += Math.cos(heading) * pace * step;
  }
  return { points, stopped };
}

/**
 * A flight of ten seconds over a place, in wide turns that keep to it, clear of the ground and the water it will come to.
 *
 * @param {object} place `{ from, ground, yaw?, reach? }` as `walkPath` takes them.
 * @param {number} [place.waterLevel=-Infinity] The height of the water's face, which hides whatever ground lies under it.
 * @param {() => number} random
 * @param {Partial<typeof PATHS>} [limits]
 * @returns {Array<{ t: number, x: number, y: number, z: number, yaw: number, pitch: number }>}
 */
function flightPath({ from, ground, waterLevel = -Infinity, yaw = 0, reach = PATHS.farthest * 2 }, random, limits) {
  const { seconds, rate, flightPace, flightTurn, flightLow, flightHigh, flightClimb } = { ...PATHS, ...limits },
    face = (x, z) => Math.max(ground(x, z), waterLevel),
    step = 1 / rate,
    points = [];
  let { x, z } = from,
    heading = yaw,
    bend = 0,
    over = flightLow + (flightHigh - flightLow) * random(),
    y = face(x, z) + over;
  for (let i = 0; i <= seconds * rate; i++) {
    // the ground from here to a second ahead: the flight rises before a hill, not on it
    let floor = -Infinity;
    for (let k = 0; k <= 4; k++) {
      const far = (flightPace * k) / 4;
      floor = Math.max(floor, face(x + Math.sin(heading) * far, z + Math.cos(heading) * far));
    }
    y = Math.max(y + clamp(floor + over - y, -flightClimb * step, flightClimb * step), face(x, z) + flightLow);
    points.push({ t: i * step, x, y, z, yaw: heading, pitch: -0.28 });
    if (i % (rate * 2) === 0) {
      bend = (random() * 2 - 1) * flightTurn;
      over = flightLow + (flightHigh - flightLow) * random();
    }
    const home = wrap(Math.atan2(from.x - x, from.z - z) - heading),
      away = Math.hypot(x - from.x, z - from.z);
    heading = wrap(heading + (away > reach ? clamp(home, -flightTurn, flightTurn) : bend) * step);
    x += Math.sin(heading) * flightPace * step;
    z += Math.cos(heading) * flightPace * step;
  }
  return points;
}

module.exports = { PATHS, flightPath, footing, standingSpot, townOf, walkPath };
