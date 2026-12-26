/**
 * Curved path planning, local personal-space skirting, centripetal turn banking,
 * and longitudinal push-off / braking momentum for characters and mounts.
 *
 * @level part
 * @module
 */

import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';

const MIN_CURVE_DISTANCE_METRES = 0.45;
const DEFAULT_MAX_ARC_METRES = 0.82;
const DEFAULT_MAX_ENTRY_BOW = 0.58;
const DEFAULT_PERSONAL_RADIUS_METRES = 0.75;
const HERMITE_PEAK_FACTOR = 4 / 27; // peak value of s * (1 - s)^2 on [0, 1] at s = 1/3
const MAX_DT_SECONDS = 0.05;
const SKIRT_CONE = 0.6, // metres aside for each metre from either end of the way: nobody is thrown aside beside where they set off
  SKIRT_SLOPE = 0.9, // metres aside for each metre gone on, at most,
  SKIRT_DRIFT = 0.3; // and for each second beside it: a walker changes sides over some steps, not in a frame

const _sampleOut = {
  x: 0,
  z: 0,
  heading: 0,
  lateralOffset: 0,
};

const _momentumOut = {
  bankRoll: 0,
  leanPitch: 0,
  hipDrop: 0,
  forwardAccel: 0,
  lateralAccel: 0,
};

/**
 * Creates a reusable monomorphic path record for `planCurvedPath` and `sampleCurvedPath`.
 */
export function createCurvedPath() {
  return {
    x0: 0,
    z0: 0,
    x1: 0,
    z1: 0,
    ux: 0,
    uz: 1,
    nx: 1,
    nz: 0,
    length: 0,
    chordYaw: 0,
    entryBow: 0,
    exitBow: 0,
    curved: false,
    skirtOffset: 0,
    prevSkirt: 0,
    shutSide: 0, // the side (as `nx`, `nz` point: 1 or -1) on which something not to be walked through shut the way round
    prevProgress: 0,
  };
}

/**
 * Plans a cubic Hermite ground path from `(startX, startZ)` to `(endX, endZ)` whose initial
 * tangent blends subtly toward `startYaw` while guaranteeing exact arrival at `(endX, endZ)`.
 *
 * Short shifts, backward steps, and carried moves stay strictly linear so combat footwork and
 * tight marks never drift. If `options.canPass` is supplied, entry curvature is reduced if an
 * interior wall or collider blocks the bowed side.
 *
 * @param {object} [out] Written to; without it a new record.
 * @returns {object} `out`, for {@link sampleCurvedPath}.
 */
export function planCurvedPath(startX, startZ, endX, endZ, startYaw, options = {}, out = createCurvedPath()) {
  const dx = endX - startX;
  const dz = endZ - startZ;
  const length = Math.hypot(dx, dz);
  const chordYaw = length > 1e-6 ? Math.atan2(dx, dz) : startYaw;
  const ux = length > 1e-6 ? dx / length : Math.sin(startYaw);
  const uz = length > 1e-6 ? dz / length : Math.cos(startYaw);

  out.x0 = startX;
  out.z0 = startZ;
  out.x1 = endX;
  out.z1 = endZ;
  out.ux = ux;
  out.uz = uz;
  out.nx = uz;
  out.nz = -ux;
  out.length = length;
  out.chordYaw = chordYaw;
  out.entryBow = 0;
  out.exitBow = 0;
  out.curved = false;
  out.skirtOffset = 0;
  out.prevSkirt = 0;
  out.shutSide = 0;
  out.prevProgress = 0;

  const minDistance = options.minCurveDistance ?? MIN_CURVE_DISTANCE_METRES;
  if (options.backwards || options.carried || length < minDistance) {
    return out;
  }

  const maxArcMetres = options.maxArcMetres ?? DEFAULT_MAX_ARC_METRES;
  const maxBowFromArc = maxArcMetres / Math.max(0.2, length * HERMITE_PEAK_FACTOR);
  const maxEntryBow = Math.min(options.maxEntryBow ?? DEFAULT_MAX_ENTRY_BOW, maxBowFromArc);
  const entryGain = options.rolling ? 0.68 : options.mounted ? 0.56 : 0.42;
  const headingDelta = cycleDelta(chordYaw, startYaw, TAU);
  const distanceRamp = sstep(minDistance, minDistance + 1.1, length);
  let entryBow = clamp(Math.sin(clamp(headingDelta, -1.35, 1.35)) * entryGain * distanceRamp, -maxEntryBow, maxEntryBow);

  let exitBow = 0;
  if (Number.isFinite(options.exitYaw)) {
    const exitDelta = cycleDelta(chordYaw, options.exitYaw, TAU);
    exitBow = clamp(Math.sin(clamp(exitDelta, -1.1, 1.1)) * 0.32 * distanceRamp, -maxEntryBow * 0.7, maxEntryBow * 0.7);
  }

  const canPass = options.canPass;
  if (canPass && (Math.abs(entryBow) > 1e-3 || Math.abs(exitBow) > 1e-3)) {
    for (let attempt = 0; attempt < 3; attempt++) {
      let blocked = false;
      for (let sampleIndex = 1; sampleIndex <= 3; sampleIndex++) {
        const share = sampleIndex * 0.25;
        const oneMinusS = 1 - share;
        const lat = length * (entryBow * share * oneMinusS * oneMinusS + exitBow * share * share * (share - 1));
        const px = startX + ux * (length * share) + out.nx * lat;
        const pz = startZ + uz * (length * share) + out.nz * lat;
        if (!canPass(px, pz)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) break;
      entryBow *= attempt < 2 ? 0.45 : 0;
      exitBow *= attempt < 2 ? 0.45 : 0;
    }
  }

  out.entryBow = entryBow;
  out.exitBow = exitBow;
  out.curved = true;
  return out;
}

/**
 * Samples a curved path at normalized `progress` in `[0, 1]`, applying smooth personal-space
 * lateral skirting around stationary nearby actors while guaranteeing exact `(x0, z0)` at `0`
 * and exact `(x1, z1)` at `1`.
 *
 * @param {Iterable<object> | null} obstacles Who else is near.
 * @param {object | null} self Who walks, so as not to be in its own way.
 * @param {number} dt Seconds since the last sample.
 * @param {object} [options] How wide a berth it gives.
 * @param {object} [out] Written to; without it one shared record.
 */
export function sampleCurvedPath(path, progress, obstacles, self, dt, options = {}, out = _sampleOut) {
  const share = clamp(progress, 0, 1);
  const length = path.length;
  if (length <= 1e-6 || !path.curved) {
    out.x = path.x0 + (path.x1 - path.x0) * share;
    out.z = path.z0 + (path.z1 - path.z0) * share;
    out.heading = path.chordYaw;
    out.lateralOffset = 0;
    return out;
  }

  if (share <= 0) {
    out.x = path.x0;
    out.z = path.z0;
    out.heading = Math.atan2(path.ux + path.entryBow * path.nx, path.uz + path.entryBow * path.nz);
    out.lateralOffset = 0;
    path.prevProgress = 0;
    path.prevSkirt = 0;
    return out;
  }
  if (share >= 1) {
    out.x = path.x1;
    out.z = path.z1;
    out.heading = Math.atan2(path.ux + path.exitBow * path.nx, path.uz + path.exitBow * path.nz);
    out.lateralOffset = 0;
    path.prevProgress = 1;
    path.prevSkirt = 0;
    return out;
  }

  const oneMinusS = 1 - share;
  const h10 = share * oneMinusS * oneMinusS;
  const h11 = share * share * (share - 1);
  const baseLat = length * (path.entryBow * h10 + path.exitBow * h11);
  let targetSkirt = 0;

  const personalRadius = options.personalRadius ?? DEFAULT_PERSONAL_RADIUS_METRES;
  const isObstacle = options.isObstacle;
  if (obstacles && obstacles.length > 0 && length > 1.05 && personalRadius > 0) {
    const seed = options.seed ?? 0.5;
    const alongNow = share * length;
    const windowMetres = Math.max(1.35, personalRadius * 2.2);

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs === self || (isObstacle && !isObstacle(obs, self))) continue;

      const ox = obs.x - path.x0;
      const oz = obs.z - path.z0;
      const obsAlong = ox * path.ux + oz * path.uz;
      if (obsAlong <= 0.3 || obsAlong >= length - 0.3) continue;

      const alongGap = Math.abs(alongNow - obsAlong);
      if (alongGap >= windowMetres) continue;

      const startDist = Math.hypot(ox, oz);
      const endDist = Math.hypot(obs.x - path.x1, obs.z - path.z1);
      const endpointClear =
        sstep(personalRadius * 0.55, personalRadius * 1.2, startDist) * sstep(personalRadius * 0.65, personalRadius * 1.3, endDist);
      if (endpointClear <= 0.01) continue;

      const sObs = obsAlong / length;
      const omObs = 1 - sObs;
      const curveAtObs = length * (path.entryBow * sObs * omObs * omObs + path.exitBow * sObs * sObs * (sObs - 1));
      const obsLat = ox * path.nx + oz * path.nz;
      const lateralGap = curveAtObs - obsLat;
      const absGap = Math.abs(lateralGap);
      if (absGap >= personalRadius) continue;

      const tieBias = absGap < 0.06 ? (seed >= 0.5 ? 1 : -1) * (0.06 - absGap) : 0;
      const side = lateralGap + tieBias >= 0 ? 1 : -1;
      const u = alongGap / windowMetres;
      const bell = (1 - u * u) * (1 - u * u);
      const push = (personalRadius - absGap) * side * bell * endpointClear;
      if (Math.abs(push) > Math.abs(targetSkirt)) {
        targetSkirt = push;
      }
    }
  }

  if (targetSkirt * path.shutSide > 0) targetSkirt = -targetSkirt;

  const stepDt = clamp(dt, 0, MAX_DT_SECONDS);
  const skirtEase = stepDt > 0 ? Math.min(1, stepDt * 9.5) : 1;
  path.skirtOffset += (targetSkirt - path.skirtOffset) * skirtEase;

  // Endpoint envelope pins lateral avoidance strictly to zero at both endpoints with zero slope jump.
  const endpointPin = sstep(0, 0.16, share) * sstep(1, 0.84, share);
  const alongDist = length * share,
    widest = Math.min(personalRadius * 1.15, SKIRT_CONE * Math.min(alongDist, length - alongDist)),
    progressStep = share - path.prevProgress;
  let effectiveSkirt = clamp(path.skirtOffset * endpointPin, -widest, widest);

  const canPass = options.canPass;
  if (canPass && Math.abs(effectiveSkirt) > 1e-3) {
    const candidateX = path.x0 + path.ux * alongDist + path.nx * (baseLat + effectiveSkirt);
    const candidateZ = path.z0 + path.uz * alongDist + path.nz * (baseLat + effectiveSkirt);
    if (!canPass(candidateX, candidateZ)) {
      const flippedX = path.x0 + path.ux * alongDist + path.nx * (baseLat - effectiveSkirt * 0.85);
      const flippedZ = path.z0 + path.uz * alongDist + path.nz * (baseLat - effectiveSkirt * 0.85);
      if (canPass(flippedX, flippedZ)) {
        path.shutSide = Math.sign(effectiveSkirt);
        effectiveSkirt = -effectiveSkirt * 0.85;
        path.skirtOffset = -path.skirtOffset * 0.85;
      } else {
        effectiveSkirt = 0;
        path.skirtOffset *= 0.25;
      }
    }
  }

  // where the way round is shut on one side it is taken on the other, or not at all, but gone over to step by step
  const mostAside = SKIRT_SLOPE * Math.max(0, progressStep) * length + SKIRT_DRIFT * stepDt;
  effectiveSkirt = clamp(effectiveSkirt, path.prevSkirt - mostAside, path.prevSkirt + mostAside);

  const totalLat = baseLat + effectiveSkirt;
  out.x = path.x0 + path.ux * alongDist + path.nx * totalLat;
  out.z = path.z0 + path.uz * alongDist + path.nz * totalLat;
  out.lateralOffset = totalLat;

  const dh10 = 3 * share * share - 4 * share + 1;
  const dh11 = 3 * share * share - 2 * share;
  const skirtSlope = progressStep > 1e-4 ? clamp((effectiveSkirt - path.prevSkirt) / (progressStep * length), -0.65, 0.65) : 0;
  const lateralSlope = path.entryBow * dh10 + path.exitBow * dh11 + skirtSlope;
  out.heading = Math.atan2(path.ux + lateralSlope * path.nx, path.uz + lateralSlope * path.nz);

  path.prevProgress = share;
  path.prevSkirt = effectiveSkirt;
  return out;
}

/**
 * Creates a reusable zero-allocation state object for `stepLocomotionMomentum`.
 */
export function createMomentumState() {
  return {
    prevForwardSpeed: 0,
    prevSideSpeed: 0,
    forwardAccel: 0,
    lateralAccel: 0,
    bankRoll: 0,
    leanPitch: 0,
    hipDrop: 0,
    hipDropVel: 0,
    initialized: false,
  };
}

/**
 * Resets a locomotion momentum state after a teleport, scene cut, or placement.
 */
export function resetMomentumState(state) {
  state.prevForwardSpeed = 0;
  state.prevSideSpeed = 0;
  state.forwardAccel = 0;
  state.lateralAccel = 0;
  state.bankRoll = 0;
  state.leanPitch = 0;
  state.hipDrop = 0;
  state.hipDropVel = 0;
  state.initialized = false;
}

/**
 * Advances centripetal turn banking, acceleration push-off lean/dip, and braking compression
 * settle from measured forward speed (`m/s`), side speed (`m/s`), and yaw rate (`rad/s`).
 *
 * Sign convention matches Three.js Y-up, +Z-forward figures where `yaw = atan2(dx, dz)`:
 * turning right (`yawRate > 0` while `forwardSpeed > 0`) banks the upper body inward (`bankRoll < 0`).
 *
 * @param {object} state The figure's state from frame to frame.
 * @param {number} sideSpeed Metres a second to its left.
 * @param {number} dt Seconds since the last frame.
 * @param {object} [options] How strongly it leans.
 * @param {object} [out] Written to; without it one shared record.
 * @returns {object} `out`: angles, radians, and how far the body dips, metres.
 */
export function stepLocomotionMomentum(state, forwardSpeed, sideSpeed, yawRate, dt, options = {}, out = _momentumOut) {
  if (!state.initialized || !(dt > 1e-4)) {
    state.prevForwardSpeed = forwardSpeed;
    state.prevSideSpeed = sideSpeed;
    state.initialized = true;
    out.bankRoll = state.bankRoll;
    out.leanPitch = state.leanPitch;
    out.hipDrop = state.hipDrop;
    out.forwardAccel = state.forwardAccel;
    out.lateralAccel = state.lateralAccel;
    return out;
  }

  const stepDt = Math.min(dt, MAX_DT_SECONDS);
  const maxAccel = options.maxAccel ?? 8.5;
  const rawForwardAccel = clamp((forwardSpeed - state.prevForwardSpeed) / Math.max(dt, 1e-3), -maxAccel, maxAccel);
  const rawSideAccel = clamp((sideSpeed - state.prevSideSpeed) / Math.max(dt, 1e-3), -maxAccel, maxAccel);
  state.prevForwardSpeed = forwardSpeed;
  state.prevSideSpeed = sideSpeed;

  const accelBlend = Math.min(1, stepDt * 11);
  state.forwardAccel += (rawForwardAccel - state.forwardAccel) * accelBlend;
  const rawCentripetal = clamp(forwardSpeed * yawRate + rawSideAccel * 0.45, -maxAccel, maxAccel);
  state.lateralAccel += (rawCentripetal - state.lateralAccel) * accelBlend;

  // Centripetal inward lean into turns proportional to v * omega.
  const bankGain = options.bankGain ?? 0.026;
  const maxBank = options.maxBank ?? 0.11;
  const targetBank = clamp(-forwardSpeed * yawRate * bankGain, -maxBank, maxBank);
  state.bankRoll += (targetBank - state.bankRoll) * Math.min(1, stepDt * 9);

  // Forward push-off lean when accelerating, slight check-back when braking to a halt.
  const pushLeanGain = options.pushLeanGain ?? 0.028;
  const brakeLeanGain = options.brakeLeanGain ?? 0.016;
  const maxLean = options.maxLean ?? 0.095;
  const forwardGoing = forwardSpeed >= -0.05 ? 1 : -0.6;
  const rawLean =
    state.forwardAccel >= 0 ? state.forwardAccel * pushLeanGain * forwardGoing : state.forwardAccel * brakeLeanGain * forwardGoing;
  const targetLean = clamp(rawLean, -maxLean * 0.65, maxLean);
  state.leanPitch += (targetLean - state.leanPitch) * Math.min(1, stepDt * 8.5);

  // Hip dip during push-off and damped knee/hip compression settle when braking onto a halt.
  const pushDip = state.forwardAccel > 0.15 ? -Math.min(0.024, (state.forwardAccel - 0.15) * 0.0065) : 0;
  const brakeImpulse = state.forwardAccel < -0.2 ? -Math.min(0.034, (-state.forwardAccel - 0.2) * 0.0085) : 0;
  const targetDrop = Math.min(pushDip, brakeImpulse);
  const springPull = 72;
  const springDrag = 11.5;
  state.hipDropVel += (springPull * (targetDrop - state.hipDrop) - springDrag * state.hipDropVel) * stepDt;
  state.hipDrop = clamp(state.hipDrop + state.hipDropVel * stepDt, -0.048, 0.008);

  out.bankRoll = state.bankRoll;
  out.leanPitch = state.leanPitch;
  out.hipDrop = state.hipDrop;
  out.forwardAccel = state.forwardAccel;
  out.lateralAccel = state.lateralAccel;
  return out;
}
