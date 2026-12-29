/**
 * The ways the beasts of a herd run take (herd-run.js): each adult's curve from where it comes from to its place in the ring, how it weaves
 * and settles on it, and how a foal keeps to its mother's flank.
 *
 * ```js
 * const x = bezier(0, 20, 60, 80, 0.5); // halfway along
 * ```
 *
 * @level part
 * @need the bend a running herd takes to get from one place to another
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { cosTurn, sinTurn } from '../../math/numbers/turn.js';

/** Pieces of each beast's curve kept to walk it at an even speed. */
export const SAMPLES = 8;
const WANDER_WAVE = 140, // metres of one bend of the lines to the side and back,
  WEAVE_WAVE = 62, // and of one beast's own drift
  WANDER_CALM = 70, // metres before the ring over which both die away
  STRAIGHT_FINISH = 20, // last metres on the curve without sideways drift
  SETTLE = 7, // last metres over which a beast turns to the way it will stand
  FALL_BACK = 0.3, // how far a foal falls back and comes up again beside its mother, metres,
  FALL_BACK_WAVE = 85; // and over how many metres of the way

/**
 * The point at u (0 to 1) of the cubic curve through p0 and p3 with handles p1 and p2, its x or z alone.
 *
 * @param {number} p0 Where the curve sets out.
 * @param {number} p1 Its first handle.
 * @param {number} p2 Its second handle.
 * @param {number} p3 Where it ends.
 * @param {number} u How far along it, 0 to 1.
 * @returns {number} The x or z there.
 */
export const bezier = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
};
const bezierSlope = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return 3 * v * v * (p1 - p0) + 6 * v * u * (p2 - p1) + 3 * u * u * (p3 - p2);
};

/**
 * How long a grown beast's way in is, from where it sets out to where it stands.
 *
 * @param {object} run The plan (`planHerdRun`).
 * @param {number} i Which beast.
 * @returns {number} Metres.
 */
export const lineLength = (run, i) => run.lengths[i * (SAMPLES + 1) + SAMPLES] + run.tail[i];

/**
 * How far a grown beast has gone along its curve at second t: nothing before it sets out, then at its gallop, then pulling up.
 *
 * @param {object} run The plan.
 * @param {number} i Which beast.
 * @param {number} t Seconds since the run began.
 * @returns {number} Metres.
 */
export function travelled(run, i, t) {
  const total = lineLength(run, i),
    pace = run.pace[i],
    braking = run.braking,
    halt = run.halt[i];
  if (t <= run.setOut[i]) return 0;
  if (t >= halt) return total;
  const left = halt - t, // seconds before it stands
    slowing = pace / braking;
  if (left < slowing) {
    const v = braking * left;
    return total - (v * v) / (2 * braking);
  }
  return total - (pace * pace) / (2 * braking) - (left - slowing) * pace;
}

// The curve's parameter at `distance` along beast i's curve, from its kept lengths.
function paramAt(run, i, distance) {
  const base = i * (SAMPLES + 1);
  let k = 1;
  while (k < SAMPLES && run.lengths[base + k] < distance) k++;
  const a = run.lengths[base + k - 1],
    b = run.lengths[base + k],
    f = b > a ? Math.min(1, Math.max(0, (distance - a) / (b - a))) : 0;
  return (k - 1 + f) / SAMPLES;
}

/**
 * Where a grown beast is and which way it faces so far along its curve, its weaving and its last turn in the ring with it.
 *
 * @param {object} run The plan.
 * @param {number} i Which beast.
 * @param {number} distance Metres gone along its curve.
 * @param {ReturnType<typeof herdRunState>} out Written to at the beast's place in it.
 */
export function adultAt(run, i, distance, out) {
  const curve = run.curve,
    curveAt = i * 8,
    u = paramAt(run, i, distance),
    total = run.lengths[i * (SAMPLES + 1) + SAMPLES],
    x0 = curve[curveAt],
    z0 = curve[curveAt + 1],
    x1 = curve[curveAt + 2],
    z1 = curve[curveAt + 3],
    x2 = curve[curveAt + 4],
    z2 = curve[curveAt + 5],
    x3 = curve[curveAt + 6],
    z3 = curve[curveAt + 7],
    tx = bezierSlope(x0, x1, x2, x3, u),
    tz = bezierSlope(z0, z1, z2, z3, u),
    past = Math.max(0, distance - total), // how far in from the rim, straight on
    toRim = total - distance;
  const norm = Math.sqrt(tx * tx + tz * tz) || 1; // quicker than Math.hypot, and this is done for thousands
  let x = bezier(x0, x1, x2, x3, u) + (tx / norm) * past,
    z = bezier(z0, z1, z2, z3, u) + (tz / norm) * past,
    facingX = tx,
    facingZ = tz;
  // The bend and the drift have died away before the ring: from there on it needs only the line's own way.
  if (toRim > STRAIGHT_FINISH && distance > 0) {
    const wanderAt = i * 4,
      sideX = tz / norm,
      sideZ = -tx / norm,
      bend = run.wander[wanderAt + 1] / TAU - toRim / WANDER_WAVE, // in turns
      weave = distance / WEAVE_WAVE + run.wander[wanderAt + 3] / TAU,
      calm = sstep(0, 40, distance) * sstep(0, WANDER_CALM, toRim - STRAIGHT_FINISH),
      drift = (run.wander[wanderAt] * sinTurn(bend) + run.wander[wanderAt + 2] * sinTurn(weave)) * calm,
      lean = ((run.wander[wanderAt] * cosTurn(bend)) / WANDER_WAVE + (run.wander[wanderAt + 2] * cosTurn(weave)) / WEAVE_WAVE) * TAU * calm;
    x += sideX * drift;
    z += sideZ * drift;
    facingX = tx / norm + sideX * lean;
    facingZ = tz / norm + sideZ * lean;
  }
  out.x[i] = x;
  out.z[i] = z;
  out.yaw[i] = Math.atan2(facingX, facingZ) + run.turn[i] * settledAt(toRim + run.tail[i]);
}

// How far a beast with so many metres left has turned from the way it came to the way it will stand
const settledAt = left => (left < SETTLE ? 1 - sstep(0, SETTLE, left) : 0);

/**
 * A foal beside its mother on the way she goes, falling back a little and coming up again as they run.
 *
 * @param {object} run The plan.
 * @param {number} foal Which foal.
 * @param {number} mother Its mother, already placed in `out`.
 * @param {number} gone Metres the mother has gone.
 * @param {ReturnType<typeof herdRunState>} out Read at the mother's place and written to at the foal's.
 */
export function flankAt(run, foal, mother, gone, out) {
  const left = lineLength(run, mother) - gone,
    settled = settledAt(left),
    way = out.yaw[mother] - run.turn[mother] * settled,
    sin = Math.sin(way),
    cos = Math.cos(way),
    side = run.side[foal],
    back = run.back[foal] + FALL_BACK * sinTurn(gone / FALL_BACK_WAVE + run.phase[foal] / TAU) * sstep(0, WANDER_CALM, left);
  out.x[foal] = out.x[mother] + cos * side - sin * back;
  out.z[foal] = out.z[mother] - sin * side - cos * back;
  out.yaw[foal] = way + run.turn[foal] * settled;
}

/**
 * Length in metres of one animal's planned approach, measured along the adult's curve for a following foal.
 *
 * @param {object} run The plan (`planHerdRun`).
 * @param {number} i Which beast.
 * @returns {number} Metres.
 */
export function herdRunLength(run, i) {
  const adult = run.mother[i] < 0 ? i : run.mother[i];
  return lineLength(run, adult);
}

/**
 * Writes one animal's x, z and yaw at a distance along its approach, using the same curved path and flank as playback.
 *
 * @param {object} run The plan.
 * @param {number} i Which beast.
 * @param {number} distance Metres gone along its approach.
 * @param {ReturnType<typeof herdRunState>} out Written to at the beast's place in it.
 */
export function herdRunPathAt(run, i, distance, out) {
  const mother = run.mother[i];
  if (mother < 0) adultAt(run, i, distance, out);
  else {
    adultAt(run, mother, distance, out);
    flankAt(run, i, mother, distance, out);
  }
}
