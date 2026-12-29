/**
 * Scripted company flight paths and ride-along camera track rows: flies a staggered company of winged mounts or craft
 * along per-member polyline routes, skimming and decelerating smoothly to a landing slot, resting while passengers
 * dismount, leaping skyward, and wheeling onto a common departure route. All departure paths and apexes are precomputed
 * once at construction so per-frame {@link createCompanyFlight} pose evaluation allocates nothing. Worker-safe.
 *
 * ```js
 * const company = createCompanyFlight({ ways: [{ points: [[0, 30, -160], [0, 20, -60], [40, 25, 80]] }, { points: [[8, 30, -164], [8, 20, -64], [48, 25, 76]] }] });
 * const pose = company.poseAt(1, 4, {}); // the second of them, at the fourth second
 * ```
 *
 * @level place
 * @need a troop of flying riders on a set way, with the camera beside them
 * @module
 */
import { eased } from '../../math/numbers/scalar.js';

/**
 * Default flight dynamics and wing-beat profile for {@link createCompanyFlight}.
 */
export const COMPANY_FLIGHT_DEFAULTS = Object.freeze({
  speed: 26, // cruising speed along approach, metres per second
  skim: 18, // final deceleration distance before touchdown, metres
  rest: 2.6, // settled duration on the ground before leap, seconds
  dismount: 0.7, // seconds after touchdown while passengers remain seated
  leap: 2.2, // duration of vertical climb after rest, seconds
  leapForward: 14, // forward travel during the leap, metres
  leapHeight: 18, // vertical climb during the leap, metres
  outSpeed: 24, // departure cruising speed, metres per second
  lookAhead: 3, // approach tangent look-ahead, metres
  bankAhead: 10, // turn-bank look-ahead, metres
  bankGain: 1.6, // radians of bank per radian of upcoming heading change
  maxBank: 0.9, // maximum approach bank angle, radians
  cruiseBeat: 0.55,
  skimBeat: 0.75,
  restBeat: 0.12,
  leapBeat: 1,
  outBeat: 0.8,
  outLookAhead: 4, // departure tangent look-ahead, metres
  outTurn: 1.6, // seconds to wheel from street heading onto departure route
  outBankGain: 2.4,
  outPitch: 0.3,
  pitchScale: 0.6,
});

function measurePath(pts) {
  const lens = new Float64Array(Math.max(0, pts.length - 1));
  let total = 0;
  for (let k = 0; k < lens.length; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    lens[k] = d;
    total += d;
  }
  return { lens, total };
}

function sampleAlong(pts, lens, s, out) {
  let k = 0;
  let rem = s;
  while (k < lens.length - 1 && rem > lens[k]) rem -= lens[k++];
  const seg = lens[k];
  const share = seg > 0 ? Math.min(1, Math.max(0, rem / seg)) : 0;
  const a = pts[k];
  const next = pts[k + 1];
  out[0] = a[0] + (next[0] - a[0]) * share;
  out[1] = a[1] + (next[1] - a[1]) * share;
  out[2] = a[2] + (next[2] - a[2]) * share;
  return out;
}

/**
 * Generates camera track rows `[t, cx, cy, cz, tx, ty, tz, cut, lens]` riding behind a flier sampled by `poseAt(t, out)`.
 * @param {(t: number, out: object) => object} poseAt - Pose evaluator writing `{ x, y, z, ry }` into `out`.
 * @param {number} from - Start time in seconds.
 * @param {number} to - End time in seconds.
 * @param {object} [options]
 * @param {number} [options.step=0.5] - Seconds between generated camera keyframes.
 * @param {number} [options.back=4.6] - Metres behind the flier along its heading.
 * @param {number} [options.up=1.7] - Metres above the flier.
 * @param {number} [options.ahead=22] - Metres ahead of the flier for the look target.
 * @param {number} [options.down=1.5] - Metres below the flier for the look target.
 * @param {number} [options.lens=50] - Camera focal length / vertical FOV figure carried on the row.
 * @returns {Array<[number, number, number, number, number, number, number, number, number]>}
 */
export function rideCameraRows(poseAt, from, to, { step = 0.5, back = 4.6, up = 1.7, ahead = 22, down = 1.5, lens = 50 } = {}) {
  const rows = [];
  const pose = {};
  for (let t = from; t <= to + 1e-6; t += step) {
    poseAt(t, pose);
    const fx = Math.sin(pose.ry);
    const fz = Math.cos(pose.ry);
    rows.push([
      +t.toFixed(2),
      +(pose.x - fx * back).toFixed(2),
      +(pose.y + up).toFixed(2),
      +(pose.z - fz * back).toFixed(2),
      +(pose.x + fx * ahead).toFixed(2),
      +(pose.y - down).toFixed(2),
      +(pose.z + fz * ahead).toFixed(2),
      t === from ? 1 : 0,
      lens,
    ]);
  }
  return rows;
}

/**
 * An attitude adjustment on final approach. All three times count back
 * from touchdown, with start > full >= recover > 0.
 * @typedef {object} ApproachAngle
 * @property {number} radians - Signed change from the underlying path.
 * @property {number} start - Seconds before touchdown to start turning.
 * @property {number} full - Seconds before touchdown to reach the full angle.
 * @property {number} recover - Seconds to ease back to the resting attitude.
 */

/**
 * Fly over occupied landing spots before dropping onto the assigned one.
 * @typedef {object} HighApproach
 * @property {number} height - Metres above the fitted landing height.
 * @property {number} rise - Seconds to blend from the route to this height.
 * @property {number} hold - Seconds at this height.
 * @property {number} descent - Seconds to drop to the landing plane. Begin all angle adjustments within the approach.
 * @property {ApproachAngle} [yaw] - Turn aside to clear an obstacle.
 * @property {ApproachAngle} [pitch] - Flare on descent.
 * @property {{ curvature: number, start: number, full: number, release: number }} [tail] - Curl the tail by this many
 *   radians per metre. Start and reach full curl at these seconds before landing, then release over seconds after takeoff.
 */
function approachAngle(angle, until) {
  if (!angle || until >= angle.start) return 0;
  return angle.radians * eased(Math.min(1, (angle.start - until) / (angle.start - angle.full))) * eased(Math.min(1, until / angle.recover));
}

// Keep the distance clock and horizontal braking of the original path.
// Blend after the surface fit so the descent ends on the fitted plane.
function approach(pad, until, pose) {
  const a = pad.approach;
  const elapsed = a.rise + a.hold + a.descent - until;
  if (elapsed <= 0) return;
  const y = pad.y + a.height * eased(Math.min(1, until / a.descent));
  pose.y += (y - pose.y) * eased(Math.min(1, elapsed / a.rise));
  pose.ry += approachAngle(a.yaw, until);
  pose.rx += approachAngle(a.pitch, until);
}

/**
 * Builds a precomputed company flight controller from per-member approach routes and a shared departure polyline.
 * @param {object} spec
 * @param {Array<{ points: Array<[number, number, number]>, start?: number, touchdown?: { y: number, rx?: number, rz?: number, turn?: number, dx?: number, dz?: number, lift?: number, approach?: HighApproach } }>} spec.ways
 *   Per-member timed routes in metres, with optional start seconds. A touchdown sets the resting height, pitch, roll and heading
 *   adjustment (radians), horizontal offsets from the final point and extra lift in metres halfway through the flare.
 * @param {number} [spec.flare] - Seconds to align with the landing surface. Defaults to the deceleration time.
 * @param {number} [spec.launch] - Seconds to turn from the resting attitude to the climb. Defaults to a quarter of the leap.
 * @param {Array<[number, number, number]>} [spec.out=[]] - Shared departure waypoints `[x, y, z]` joined after each member's leap.
 * @param {number} [spec.speed=26] - Cruising speed in metres per second.
 * @param {number} [spec.skim=18] - Final uniform deceleration distance in metres.
 * @param {number} [spec.rest=2.6] - Ground rest duration in seconds before leaping.
 * @param {number} [spec.dismount=0.7] - Seconds after touchdown while passengers remain seated.
 * @param {number} [spec.leap=2.2] - Duration of the skyward leap in seconds.
 * @param {number} [spec.leapForward=14] - Forward leap distance in metres.
 * @param {number} [spec.leapHeight=18] - Vertical leap climb in metres.
 * @param {number} [spec.outSpeed=24] - Departure speed in metres per second.
 * @param {number} [spec.lookAhead=3] - Approach tangent look-ahead in metres.
 * @param {number} [spec.bankAhead=10] - Approach bank look-ahead in metres.
 * @param {number} [spec.bankGain=1.6] - Approach bank multiplier.
 * @param {number} [spec.maxBank=0.9] - Maximum approach bank angle in radians.
 * @param {number} [spec.cruiseBeat=0.55] - Wing beat strength during cruise.
 * @param {number} [spec.skimBeat=0.75] - Wing beat strength during final skim.
 * @param {number} [spec.restBeat=0.12] - Wing beat strength while settled.
 * @param {number} [spec.leapBeat=1] - Wing beat strength during leap.
 * @param {number} [spec.outBeat=0.8] - Wing beat strength during departure.
 * @param {number} [spec.outLookAhead=4] - Departure tangent look-ahead in metres.
 * @param {number} [spec.outTurn=1.6] - Seconds to wheel onto the departure course.
 * @param {number} [spec.outBankGain=2.4] - Departure wheel bank multiplier.
 * @param {number} [spec.outPitch=0.3] - Climb tangent slope during departure.
 * @param {number} [spec.pitchScale=0.6] - Pitch scaling factor.
 * @returns {{
 *   count: number,
 *   poseAt: (index: number, t: number, out: object) => object,
 *   landing: (index: number) => { t: number, x: number, y: number, z: number },
 *   rideCamera: (index: number, from: number, to: number, options?: object) => Array<number[]>,
 * }}
 */
export function createCompanyFlight({
  ways,
  out = [],
  speed = COMPANY_FLIGHT_DEFAULTS.speed,
  skim = COMPANY_FLIGHT_DEFAULTS.skim,
  rest = COMPANY_FLIGHT_DEFAULTS.rest,
  dismount = COMPANY_FLIGHT_DEFAULTS.dismount,
  leap = COMPANY_FLIGHT_DEFAULTS.leap,
  leapForward = COMPANY_FLIGHT_DEFAULTS.leapForward,
  leapHeight = COMPANY_FLIGHT_DEFAULTS.leapHeight,
  flare = (2 * skim) / speed,
  launch = leap / 4,
  outSpeed = COMPANY_FLIGHT_DEFAULTS.outSpeed,
  lookAhead = COMPANY_FLIGHT_DEFAULTS.lookAhead,
  bankAhead = COMPANY_FLIGHT_DEFAULTS.bankAhead,
  bankGain = COMPANY_FLIGHT_DEFAULTS.bankGain,
  maxBank = COMPANY_FLIGHT_DEFAULTS.maxBank,
  cruiseBeat = COMPANY_FLIGHT_DEFAULTS.cruiseBeat,
  skimBeat = COMPANY_FLIGHT_DEFAULTS.skimBeat,
  restBeat = COMPANY_FLIGHT_DEFAULTS.restBeat,
  leapBeat = COMPANY_FLIGHT_DEFAULTS.leapBeat,
  outBeat = COMPANY_FLIGHT_DEFAULTS.outBeat,
  outLookAhead = COMPANY_FLIGHT_DEFAULTS.outLookAhead,
  outTurn = COMPANY_FLIGHT_DEFAULTS.outTurn,
  outBankGain = COMPANY_FLIGHT_DEFAULTS.outBankGain,
  outPitch = COMPANY_FLIGHT_DEFAULTS.outPitch,
  pitchScale = COMPANY_FLIGHT_DEFAULTS.pitchScale,
}) {
  const compiled = ways.map(entry => {
    const pts = entry.points;
    const start = entry.start ?? 0;
    const { lens, total } = measurePath(pts);
    const land = start + (total - skim) / speed + (2 * skim) / speed;
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const rawDx = last[0] - prev[0];
    const rawDz = last[2] - prev[2];
    const norm = Math.hypot(rawDx, rawDz) || 1;
    const lastDx = rawDx / norm;
    const lastDz = rawDz / norm;
    const apex = [last[0] + lastDx * leapForward, last[1] + leapHeight, last[2] + lastDz * leapForward];
    const outPts = out.length ? [apex, ...out] : [apex, [apex[0] + lastDx * 100, apex[1] + 20, apex[2] + lastDz * 100]];
    const { lens: outLens, total: outTotal } = measurePath(outPts);
    return { touchdown: entry.touchdown, pts, lens, total, start, land, last, lastDx, lastDz, apex, outPts, outLens, outTotal };
  });

  const scratchA = [0, 0, 0];
  const scratchB = [0, 0, 0];

  function distance(way, t) {
    const cruise = (way.total - skim) / speed;
    if (t <= cruise) return Math.max(0, t * speed);
    const d = Math.min(t - cruise, (2 * skim) / speed);
    return way.total - skim + speed * d - ((speed * speed) / (4 * skim)) * d * d;
  }

  // Keep the original path lengths for the clock and the shared exit. Fit the
  // last few metres to the local landing plane, easing back onto the path by
  // the apex. Pitch follows more slowly than lift so the tail clears first.
  function settle(way, t, pose) {
    const pad = way.touchdown;
    const until = way.land - t;
    const up = -until - rest;
    if (!pad || until >= flare || up >= leap) return;
    const share = until > 0 ? eased(1 - until / flare) : 1;
    const offset = up > 0 ? 1 - eased(up / leap) : share;
    pose.x += (pad.dx ?? 0) * offset;
    pose.z += (pad.dz ?? 0) * offset;
    pose.y += (pad.y - way.last[1]) * offset + (pad.lift ?? 0) * 4 * share * (1 - share);
    const align = up > 0 ? 1 - eased(Math.min(1, up / launch)) : share;
    pose.rx += ((pad.rx ?? 0) - pose.rx) * align;
    pose.ry += (pad.turn ?? 0) * align;
    pose.rz += ((pad.rz ?? 0) - pose.rz) * align;
    pose.beat += (restBeat - pose.beat) * align;
  }

  function poseAt(i, t, pose) {
    const way = compiled[i];
    const since = t - way.start;
    pose.gone = false;
    let x;
    let y;
    let z;
    let dx;
    let dy;
    let dz;
    let beat;
    let bank = 0;

    if (since < way.land - way.start) {
      const travelled = distance(way, since);
      const ahead = Math.min(way.total, travelled + lookAhead);
      sampleAlong(way.pts, way.lens, travelled, scratchA);
      sampleAlong(way.pts, way.lens, ahead, scratchB);
      x = scratchA[0];
      y = scratchA[1];
      z = scratchA[2];
      dx = scratchB[0] - scratchA[0];
      dy = scratchB[1] - scratchA[1];
      dz = scratchB[2] - scratchA[2];
      sampleAlong(way.pts, way.lens, Math.min(way.total, travelled + bankAhead), scratchB);
      const h0 = Math.atan2(dx, dz);
      const h1 = Math.atan2(scratchB[0] - x, scratchB[2] - z);
      bank = Math.max(-maxBank, Math.min(maxBank, (((h1 - h0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * bankGain));
      beat = travelled > way.total - skim ? skimBeat : cruiseBeat;
      pose.seated = true;
    } else {
      const last = way.last;
      const sat = since - (way.land - way.start);
      dx = way.lastDx;
      dz = way.lastDz;
      dy = 0;
      if (sat < rest) {
        x = last[0];
        y = last[1];
        z = last[2];
        beat = restBeat;
        pose.seated = sat < dismount;
      } else {
        pose.seated = false;
        const up = sat - rest;
        const apex = way.apex;
        if (up < leap) {
          const share = eased(up / leap);
          x = last[0] + (apex[0] - last[0]) * share;
          y = last[1] + (apex[1] - last[1]) * Math.sqrt(share);
          z = last[2] + (apex[2] - last[2]) * share;
          dy = 1;
          beat = leapBeat;
        } else {
          const travelled = (up - leap) * outSpeed;
          pose.gone = travelled >= way.outTotal;
          sampleAlong(way.outPts, way.outLens, travelled, scratchA);
          sampleAlong(way.outPts, way.outLens, travelled + outLookAhead, scratchB);
          x = scratchA[0];
          y = scratchA[1];
          z = scratchA[2];
          const turn = Math.min(1, (up - leap) / outTurn);
          const len = Math.hypot(scratchB[0] - x, scratchB[2] - z) || 1;
          const ox = (scratchB[0] - x) / len;
          const oz = (scratchB[2] - z) / len;
          bank = (1 - turn) * turn * outBankGain * Math.sign(dx * oz - dz * ox);
          dx = dx + (ox - dx) * turn;
          dz = dz + (oz - dz) * turn;
          dy = outPitch;
          beat = outBeat;
        }
      }
    }

    const run = Math.hypot(dx, dz);
    pose.x = x;
    pose.y = y;
    pose.z = z;
    pose.ry = Math.atan2(dx, dz);
    pose.rx = -Math.atan2(dy, run) * pitchScale;
    pose.rz = bank;
    pose.beat = beat;
    settle(way, t, pose);
    const high = way.touchdown?.approach;
    if (t < way.land && high) approach(way.touchdown, way.land - t, pose);
    const tail = high?.tail;
    const until = way.land - t;
    pose.curl = 0;
    if (tail && until < tail.start && until > -rest - tail.release) {
      const fold = Math.min(1, (tail.start - until) / (tail.start - tail.full));
      const release = Math.max(0, (-until - rest) / tail.release);
      pose.curl = tail.curvature * eased(fold) * (1 - eased(release));
    }
    return pose;
  }

  function landing(i) {
    const w = compiled[i];
    const p = poseAt(i, w.land, {});
    return { t: +w.land.toFixed(2), x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.y.toFixed(2) };
  }

  function rideCamera(i, from, to, options) {
    return rideCameraRows((t, outPose) => poseAt(i, t, outPose), from, to, options);
  }

  return { count: compiled.length, poseAt, landing, rideCamera };
}
