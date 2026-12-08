/**
 * Scripted company flight paths and ride-along camera track rows: flies a staggered company of winged mounts or craft
 * along per-member polyline routes, skimming and decelerating smoothly to a landing slot, resting while passengers
 * dismount, leaping skyward, and wheeling onto a common departure route. All departure paths and apexes are precomputed
 * once at construction so per-frame {@link createCompanyFlight} pose evaluation allocates nothing. Worker-safe.
 * @module
 */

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

const ease = f => f * f * (3 - 2 * f);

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
  const f = seg > 0 ? Math.min(1, Math.max(0, rem / seg)) : 0;
  const a = pts[k];
  const b = pts[k + 1];
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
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
  const p = {};
  for (let t = from; t <= to + 1e-6; t += step) {
    poseAt(t, p);
    const fx = Math.sin(p.ry);
    const fz = Math.cos(p.ry);
    rows.push([
      +t.toFixed(2),
      +(p.x - fx * back).toFixed(2),
      +(p.y + up).toFixed(2),
      +(p.z - fz * back).toFixed(2),
      +(p.x + fx * ahead).toFixed(2),
      +(p.y - down).toFixed(2),
      +(p.z + fz * ahead).toFixed(2),
      t === from ? 1 : 0,
      lens,
    ]);
  }
  return rows;
}

/**
 * Builds a precomputed company flight controller from per-member approach routes and a shared departure polyline.
 * @param {object} spec
 * @param {Array<{ points: Array<[number, number, number]>, start?: number }>} spec.ways - Per-member approach waypoints `[x, y, z]` and optional start time in seconds.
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
    return { pts, lens, total, start, land, last, lastDx, lastDz, apex, outPts, outLens, outTotal };
  });

  const scratchA = [0, 0, 0];
  const scratchB = [0, 0, 0];

  function distance(w, t) {
    const cruise = (w.total - skim) / speed;
    if (t <= cruise) return Math.max(0, t * speed);
    const d = Math.min(t - cruise, (2 * skim) / speed);
    return w.total - skim + speed * d - ((speed * speed) / (4 * skim)) * d * d;
  }

  function poseAt(i, t, pose) {
    const w = compiled[i];
    const since = t - w.start;
    pose.gone = false;
    let x;
    let y;
    let z;
    let dx;
    let dy;
    let dz;
    let beat;
    let bank = 0;

    if (since < w.land - w.start) {
      const s = distance(w, since);
      const ahead = Math.min(w.total, s + lookAhead);
      sampleAlong(w.pts, w.lens, s, scratchA);
      sampleAlong(w.pts, w.lens, ahead, scratchB);
      x = scratchA[0];
      y = scratchA[1];
      z = scratchA[2];
      dx = scratchB[0] - scratchA[0];
      dy = scratchB[1] - scratchA[1];
      dz = scratchB[2] - scratchA[2];
      sampleAlong(w.pts, w.lens, Math.min(w.total, s + bankAhead), scratchB);
      const h0 = Math.atan2(dx, dz);
      const h1 = Math.atan2(scratchB[0] - x, scratchB[2] - z);
      bank = Math.max(-maxBank, Math.min(maxBank, (((h1 - h0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * bankGain));
      beat = s > w.total - skim ? skimBeat : cruiseBeat;
      pose.seated = true;
    } else {
      const last = w.last;
      const sat = since - (w.land - w.start);
      dx = w.lastDx;
      dz = w.lastDz;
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
        const apex = w.apex;
        if (up < leap) {
          const f = ease(up / leap);
          x = last[0] + (apex[0] - last[0]) * f;
          y = last[1] + (apex[1] - last[1]) * Math.sqrt(f);
          z = last[2] + (apex[2] - last[2]) * f;
          dy = 1;
          beat = leapBeat;
        } else {
          const s = (up - leap) * outSpeed;
          pose.gone = s >= w.outTotal;
          sampleAlong(w.outPts, w.outLens, s, scratchA);
          sampleAlong(w.outPts, w.outLens, s + outLookAhead, scratchB);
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
    return pose;
  }

  function landing(i) {
    const w = compiled[i];
    const p = w.last;
    return { t: +w.land.toFixed(2), x: +p[0].toFixed(2), z: +p[2].toFixed(2), y: +p[1].toFixed(2) };
  }

  function rideCamera(i, from, to, options) {
    return rideCameraRows((t, outPose) => poseAt(i, t, outPose), from, to, options);
  }

  return { count: compiled.length, poseAt, landing, rideCamera };
}
