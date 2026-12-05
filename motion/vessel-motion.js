/**
 * Compute zero-allocation hull roll, pitch, heave, wind-heel, and moving deck height for ships and boats on open water.
 * @module
 */

/**
 * Evaluate multi-harmonic swell motion and wind heel for a floating hull at `timeSeconds`.
 * Writes into caller-supplied `out` with zero allocations.
 *
 * @param {number} timeSeconds - Elapsed simulation time in seconds.
 * @param {{
 *   rollAmplitude: number,
 *   pitchAmplitude: number,
 *   heaveAmplitude: number,
 *   rate?: number,
 *   windHeel?: number,
 *   phaseOffset?: number
 * }} seaState - Swell amplitudes (radians and metres), frequency multiplier, steady sail heel (radians), and phase offset.
 * @param {{roll?: number, pitch?: number, heave?: number, yawDrift?: number}} [out={}] - Reusable output record.
 * @returns {{roll: number, pitch: number, heave: number, yawDrift: number}} Populated hull motion record.
 * @example
 * ```js
 * import { solveVesselMotion, vesselDeckHeight } from 'roamwright/motion/vessel-motion.js';
 *
 * const motion = solveVesselMotion(12.4, { rollAmplitude: 0.025, pitchAmplitude: 0.014, heaveAmplitude: 0.18, windHeel: 0.03 }, {});
 * const deckY = vesselDeckHeight(2.1, -1.5, 4.0, motion);
 * ```
 */
export function solveVesselMotion(timeSeconds, seaState, out = {}) {
  const rate = seaState.rate ?? 1,
    phase = seaState.phaseOffset ?? 0,
    t = timeSeconds * rate + phase,
    rollAmp = seaState.rollAmplitude ?? 0,
    pitchAmp = seaState.pitchAmplitude ?? 0,
    heaveAmp = seaState.heaveAmplitude ?? 0,
    windHeel = seaState.windHeel ?? 0;

  out.roll = windHeel + rollAmp * (Math.sin(t * 0.83) * 0.74 + Math.sin(t * 1.91 + 1.1) * 0.26);
  out.pitch = pitchAmp * (Math.sin(t * 0.61 + 0.7) * 0.78 + Math.sin(t * 1.43 + 2.3) * 0.22);
  out.heave = heaveAmp * (Math.sin(t * 0.47 + 2.0) * 0.8 + Math.sin(t * 1.13 + 0.4) * 0.2);
  out.yawDrift = rollAmp * 0.28 * Math.sin(t * 0.37 + 1.6);
  return out;
}

/**
 * Compute world-space deck height above the calm waterline at ship-local `(localX, localZ)` under `motion`
 * (compatible with `THREE.Euler(pitch, yaw, roll, 'XYZ')` small-angle hull rotation, bow toward `-Z`).
 *
 * @param {number} baseDeckHeight - Unrotated deck height at `(localX, localZ)` above calm water in metres.
 * @param {number} localX - Starboard offset from hull centreline in metres.
 * @param {number} localZ - Aft offset from midships in metres (bow negative).
 * @param {{roll: number, pitch: number, heave: number}} motion - Motion record from `solveVesselMotion`.
 * @returns {number} Displaced deck height above calm water in metres.
 */
export function vesselDeckHeight(baseDeckHeight, localX, localZ, motion) {
  return baseDeckHeight + motion.heave + localX * Math.sin(motion.roll) - localZ * Math.sin(motion.pitch);
}
