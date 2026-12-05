/**
 * Daily watering treks for grazing herds and their herders: assigns a shore offset and departure lead
 * time per member, advances each member toward water and back smoothly on the daily clock, and
 * locates the nearest river or lake edge within walking reach.
 * @module
 */

import { mulberry32 } from '../math/random.js';

const DEFAULT_PACE = 1.15; // m/s steady driven herd walk
const DEFAULT_STRAGGLE = 0.35; // hours between first and last departure
const DEFAULT_ONE_TRIP = 1.4; // hours: water farther than this gets one daily trip
const DEFAULT_EDGE = 14; // metres spread laterally along the water's edge
const DEFAULT_BAND = 9; // metres spread back from the water's edge
const DEFAULT_CATCH_UP = 1.6; // speed multiplier when catching up to the clock
const DEFAULT_DAY_LENGTH = 2000; // seconds per 24-hour cycle

/**
 * Assigns each member in `list` (grazing around `(cx, cz)`) an offset `(wx, wz)` to a spot along
 * the water edge at `(wx, wz)`, a departure `lead` in clock hours, and daily `trips` count (1 or 2).
 *
 * @param {object[]} list Herd beasts and herders (crowd figures or plain records with `ax, az`).
 * @param {number} cx Pasture centre X (metres).
 * @param {number} cz Pasture centre Z (metres).
 * @param {number} wx Water target X (metres).
 * @param {number} wz Water target Z (metres).
 * @param {number} seed Seed for per-member shore spread and straggle.
 * @param {object} [options]
 * @param {number} [options.dayLength=2000] Seconds in a full 24-hour game day.
 * @param {number} [options.pace=1.15] Driven herd walk speed (m/s).
 * @param {number} [options.straggle=0.35] Maximum departure straggle (hours).
 * @param {number} [options.oneTripHours=1.4] Travel-hour threshold above which only one daily trip occurs.
 * @param {number} [options.edgeSpread=14] Half-width spread along the shore (metres).
 * @param {number} [options.bandDepth=9] Depth spread back from the shore (metres).
 */
export function driveToWater(
  list,
  cx,
  cz,
  wx,
  wz,
  seed,
  {
    dayLength = DEFAULT_DAY_LENGTH,
    pace = DEFAULT_PACE,
    straggle = DEFAULT_STRAGGLE,
    oneTripHours = DEFAULT_ONE_TRIP,
    edgeSpread = DEFAULT_EDGE,
    bandDepth = DEFAULT_BAND,
  } = {},
) {
  const daySpeed = 24 / dayLength;
  const R = mulberry32(seed),
    far = Math.hypot(wx - cx, wz - cz) || 1,
    trips = (far / pace) * daySpeed > oneTripHours ? 1 : 2,
    bx = (cx - wx) / far,
    bz = (cz - wz) / far;
  for (const g of list) {
    const spread = (R() * 2 - 1) * edgeSpread,
      back = R() * bandDepth,
      x = wx - bz * spread + bx * back,
      z = wz + bx * spread + bz * back;
    g.wx = x - g.ax;
    g.wz = z - g.az;
    g.lead = (Math.hypot(g.wx, g.wz) / pace) * daySpeed + R() * straggle;
    g.trips = trips;
  }
}

/**
 * Advances a crowd member's water-trek offset `(tx, tz)` toward `share * (wx, wz)` and applies it
 * in place onto `here`. When `snap` is true (entering sight or jumping the clock), teleports to
 * the clock-driven offset immediately.
 *
 * @param {object} g Crowd figure with `wx, wz, tx, tz, trek, lead, trips`.
 * @param {{ x: number, z: number, yaw: number, speed: number, travel: number, head: number, focus: any }} here In-place routine sample.
 * @param {number} dt Frame delta in seconds.
 * @param {boolean} snap True to snap immediately to `share` without stepping.
 * @param {number} share Current daily trek progress `[0, 1]` (`0` at pasture, `1` at water).
 * @param {number} [pace=1.15] Nominal herd walk speed (m/s).
 * @param {number} [catchUp=1.6] Maximum catch-up multiplier over `pace`.
 */
export function trekToWater(g, here, dt, snap, share, pace = DEFAULT_PACE, catchUp = DEFAULT_CATCH_UP) {
  const goX = g.wx * share,
    goZ = g.wz * share,
    dx = goX - g.tx,
    dz = goZ - g.tz,
    d = Math.sqrt(dx * dx + dz * dz);
  if (snap) {
    g.tx = goX;
    g.tz = goZ;
  } else if (d > 0.02 && dt > 0) {
    const step = Math.min(d, catchUp * pace * dt);
    g.tx += (dx / d) * step;
    g.tz += (dz / d) * step;
    g.trek += step;
    here.speed = step / dt;
    here.travel = g.trek;
    here.yaw = Math.atan2(dx, dz);
    here.head = 0;
    here.focus = undefined;
  }
  here.x += g.tx;
  here.z += g.tz;
}

/**
 * Finds the nearest river sample or lake shore point within `reach` metres of `(x, z)`.
 *
 * @param {number} x Search origin X (metres).
 * @param {number} z Search origin Z (metres).
 * @param {number} reach Maximum distance in metres.
 * @param {object} [options]
 * @param {Array<{ fine: Array<[number, number]> }>} [options.rivers=[]] River records with dense `[x, z]` sample arrays.
 * @param {((x: number, z: number) => number)|null} [options.waterSignedDistance=null] Signed-distance sampler for lakes/coasts.
 * @param {number} [options.shoreThreshold=0.82] Threshold below which `waterSignedDistance` counts as water.
 * @returns {[number, number, number]|null} `[x, z, distanceMetres]` or `null` if none within `reach`.
 */
export function waterNear(x, z, reach, { rivers = [], waterSignedDistance = null, shoreThreshold = 0.82 } = {}) {
  let best = null,
    least = reach;
  for (const r of rivers)
    for (let i = 0; i < r.fine.length; i += 3) {
      const [rx, rz] = r.fine[i],
        d = Math.hypot(rx - x, rz - z);
      if (d < least) {
        least = d;
        best = [rx, rz, d];
      }
    }
  if (waterSignedDistance)
    for (let a = 0; a < 48; a++)
      for (let d = 10; d < least; d += 10) {
        const px = x + Math.cos((a / 48) * Math.PI * 2) * d,
          pz = z + Math.sin((a / 48) * Math.PI * 2) * d;
        if (waterSignedDistance(px, pz) < shoreThreshold) {
          least = d;
          best = [px, pz, d];
          break;
        }
      }
  return best;
}
