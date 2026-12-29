/**
 * Naval-architecture vessel motion on open and sheltered water: one physical rule for every hull,
 * driven strictly by length, beam, draught and displacement (never mesh shape), coupled to the
 * water shader's wave spectrum ({@link motion/weather/wind-waves! | motion/weather/wind-waves}) and evaluated as a pure
 * function of time with zero per-frame allocations so films seek without popping.
 *
 * Published sources for natural periods and hydrostatic heel:
 * - Roll period: IMO 2008 Intact Stability Code (Resolution MSC.267(85), Part A §2.3.4) and
 *   Rawson & Tupper, *Basic Ship Theory* (5th ed., Vol. 2, Ch. 12): T_roll = 2 * C * B / sqrt(GM_T),
 *   C = 0.373 + 0.023*(B/T) - 0.043*(L/100).
 * - Pitch & heave periods: Bhattacharyya, *Dynamics of Marine Vehicles* (Ch. 2);
 *   Lewis, *Principles of Naval Architecture* (SNAME, Vol. III, Ch. 8);
 *   Faltinsen, *Sea Loads on Ships and Offshore Structures* (§3.2).
 * - Wind heel & outward turning heel: Rawson & Tupper (Vol. 1, Ch. 4) and IMO Weather Criterion.
 *
 * ```js
 * const hull = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 }));
 * const { heave, pitch, roll } = solveHullMotion(0, 0, seconds, 0, hull);
 * ```
 *
 * @level part
 * @need a ship that rolls, pitches and heaves as one of her size does
 * @module
 */
import { clamp, sstep, TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';
import { WAVE_TILE, WIND_WAVES, waterGust, waterWarp, waveDrift } from '../weather/wind-waves.js';

const AIR_DENSITY = 1.225; // kg / m³
const SAIL_HEEL_COEFF = 1.1; // aerodynamic side-force coefficient
const TINY_PROBE = 0.25; // metres: below this, a point-probe reports the raw water slope without RAO or swell bands
const LONG_WAVE = 5.2; // rad/m: waves down to ~1.2 m move small skiffs; shorter chop only glitters
const PROBE_WAVE = 3; // rad/m: shader long-wave cutoff for point probes

const SEA_WAVES = WIND_WAVES.filter(wave => wave.frequency < LONG_WAVE).map(wave => {
  const size = Math.hypot(wave.turns[0], wave.turns[1]);
  return { ...wave, dx: wave.turns[0] / size, dz: wave.turns[1] / size };
});

// Scratch buffers reused across calls (synchronous, single-threaded, zero per-frame allocations).
const _at = [0, 0];
const _drift = [0, 0];

// Steady-state second-order damped oscillator Response Amplitude Operator (RAO): amplitude gain and phase lag (radians).
function raoGain(encounterFreq, naturalFreq, damping, cap) {
  const r = Math.abs(encounterFreq) / naturalFreq;
  const real = 1 - r * r;
  const imag = 2 * damping * r;
  const gain = 1 / Math.hypot(real, imag);
  return gain > cap ? cap : gain;
}
function raoPhase(encounterFreq, naturalFreq, damping) {
  const r = Math.abs(encounterFreq) / naturalFreq;
  return Math.atan2(2 * damping * r, 1 - r * r);
}

/**
 * Pure-time hull response to the water shader's waves, wind, turning, helm correction, mooring lines and rowing strokes.
 * Writes into caller-supplied `out` with zero allocations. Hull convention: bow along `-Z`, starboard `+X`, up `+Y`,
 * rotation order `'YXZ'` (`+pitch` bow up, `+roll` starboard up / heel to port).
 *
 * @param {number} x - World X position in metres.
 * @param {number} z - World Z position in metres.
 * @param {number} time - Absolute time in seconds (matching the water shader's `uTime`).
 * @param {number} yaw - Mean heading in radians (0 = bow toward `-Z`, +pi/2 = bow toward `-X`).
 * @param {ReturnType<typeof import('./hull-hydrostatics.js').hullPeriods>} hull - Her hull, as `hullPeriods` (motion/ships/hull-hydrostatics.js) works it out once.
 * @param {object} [state={}] - Environmental and operating conditions.
 * @param {number} [state.open=1] - Sea exposure (0 calm/still, ~0.4 sheltered harbour, 1 open water, >1 rough/storm).
 * @param {number} [state.gust=0] - Squall strength (`uGust`, 0 in fair weather).
 * @param {boolean} [state.moored=false] - Held by mooring lines (snubs excursion and yaw).
 * @param {boolean} [state.ashore=false] - Grounded or beached (returns exact zeros).
 * @param {number} [state.speed=0] - Forward speed through the water in m/s.
 * @param {number} [state.turnRate=0] - Angular turn rate in rad/s (positive turning to port).
 * @param {{ x: number, z: number, speed: number, gust?: number } | null} [state.wind=null] - Wind direction (unit) and speed (m/s).
 * @param {boolean} [state.sailing=false] - Sails set and drawing wind.
 * @param {number} [state.sailShare=1] - Fraction of full sail set (0..1).
 * @param {number} [state.heelOffset=0] - Additional static list in radians (e.g. damage or cargo shift).
 * @param {boolean} [state.rowing=false] - Under oars, adding periodic drive surge.
 * @param {number} [state.strokePhase=0] - Current rowing stroke phase in radians.
 * @param {number} [state.rollGain=1] - Multiplier for beam-wave roll response (1 for point probes).
 * @param {number} [state.phaseOffset=0] - Spatial phase offset (metres/radians) separating hulls at shared coordinates.
 * @param {number} [state.maxRoll] - Optional hard roll cap in radians (defaults to a freeboard-safe bound).
 * @param {number} [state.maxPitch] - Optional hard pitch cap in radians.
 * @param {number} [state.maxHeave] - Optional hard heave cap in metres.
 * @param {number} [state.maxYaw] - Optional hard helm yaw cap in radians.
 * @param {object} [out={}] - Reusable output record.
 * @returns {{
 *   heave: number,
 *   surge: number,
 *   pitch: number,
 *   roll: number,
 *   yaw: number,
 *   windHeel: number,
 *   turnHeel: number,
 *   waveRoll: number,
 *   wavePitch: number
 * }} Populated motion record.
 */
export function solveHullMotion(x, z, time, yaw, hull, state = {}, out = {}) {
  const open = state.open ?? 1;
  if (state.ashore || open <= 0) {
    const heelOffset = state.heelOffset ?? 0;
    out.heave = 0;
    out.surge = 0;
    out.pitch = 0;
    out.roll = heelOffset;
    out.yaw = 0;
    out.windHeel = 0;
    out.turnHeel = 0;
    out.waveRoll = 0;
    out.wavePitch = 0;
    return out;
  }

  const gust = state.gust ?? 0;
  const moored = !!state.moored;
  const speed = state.speed ?? 0;
  const turnRate = state.turnRate ?? 0;
  const phaseOffset = state.phaseOffset ?? 0;
  const rollGain = state.rollGain ?? 1;

  // Offset coordinates smoothly when multiple hulls share a local origin so each encounters its own waves.
  const sx = x + phaseOffset * 13.7;
  const sz = z + phaseOffset * 9.3;
  waterWarp(sx, sz, time, _at);
  waveDrift(sx, sz, time, _drift);
  const gustField = waterGust(_at[0], _at[1], time);
  const seaStrength = gustField * (1 + 1.3 * gust) * open;

  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const length = hull.length;
  const beam = hull.beam;
  const draught = hull.draught;
  const tiny = length < TINY_PROBE;

  // Mooring lines increase effective restoring stiffness and damping, snubbing low-frequency excursion.
  const moorHeave = moored ? 0.62 : 1;
  const moorRoll = moored ? 0.58 : 1;
  const moorPitch = moored ? 0.62 : 1;
  const moorYaw = moored ? 0.35 : 1;

  let waveLift = 0;
  let waveAhead = 0;
  let waveAbeam = 0;
  let waveYaw = 0;
  let waveSurge = 0;

  for (let i = 0; i < SEA_WAVES.length; i++) {
    const wave = SEA_WAVES[i];
    const k = wave.frequency;
    if (tiny && k >= PROBE_WAVE) continue;
    const along = wave.dx * fx + wave.dz * fz;
    const across = wave.dz * fx - wave.dx * fz; // positive toward starboard (+X)
    const phase =
      TAU * (((_at[0] * wave.turns[0] + _at[1] * wave.turns[1]) / WAVE_TILE) % 1) +
      time * wave.speed +
      _drift[0] * wave.drift[0] +
      _drift[1] * wave.drift[1];
    const reach = k * k * (along * along * length * length + across * across * beam * beam);
    const smith = tiny ? 1 : Math.exp(-0.55 * k * draught);
    const felt = wave.slope * Math.exp(-reach / 24) * smith;
    if (tiny) {
      const slope = Math.cos(phase) * felt;
      waveLift += (Math.sin(phase) * felt) / k;
      waveAhead += slope * along;
      waveAbeam += slope * across;
      continue;
    }
    // Deep-water encounter frequency omega_e = omega - k * U * cos(mu) (Lewis PNA Vol. III)
    const we = Math.max(0.15, wave.speed - k * speed * along);
    const hz = raoGain(we, hull.heaveFreq, hull.heaveDamping, 1.25);
    const dz = raoPhase(we, hull.heaveFreq, hull.heaveDamping);
    const pitchGain = raoGain(we, hull.pitchFreq, hull.pitchDamping, 1.28);
    const pitchPhase = raoPhase(we, hull.pitchFreq, hull.pitchDamping);
    const rollGain = raoGain(we, hull.rollFreq, hull.rollDamping, 1.38);
    const rollPhase = raoPhase(we, hull.rollFreq, hull.rollDamping);

    const amp = felt / k;
    waveLift += amp * hz * Math.sin(phase - dz);
    waveAhead += felt * along * pitchGain * Math.cos(phase - pitchPhase);
    waveAbeam += felt * across * rollGain * Math.cos(phase - rollPhase);
    waveYaw += felt * along * across * Math.sin(phase - rollPhase);
    waveSurge += amp * along * Math.cos(phase - dz);
  }

  // Irregular narrowband response around the hull's natural frequencies (continuous ocean swell energy
  // between discrete shader wavelengths and long deep-sea swells beyond 23 m). Zero for point probes.
  let rollBand = 0;
  let pitchBand = 0;
  let heaveBand = 0;
  let yawBand = 0;
  if (!tiny) {
    const sizeOn = sstep(0.5, 4.0, length);
    const longSwellOn = sstep(9, 26, length);
    const placeShift = sx * 0.037 + sz * 0.029;
    const rollRate = hull.rollFreq;
    const pitchRate = hull.pitchFreq;
    const wz = hull.heaveFreq;
    const rollAmp = 0.052 * Math.pow(6 / Math.max(4.5, length), 0.55);
    const pitchAmp = 0.018 * Math.pow(6 / Math.max(4.5, length), 0.52);
    const heaveAmp = 0.075 * Math.pow(18 / Math.max(12, length), 0.16);

    // Three incommensurate components per axis produce realistic irregular wave groups (never a single sine).
    rollBand =
      (0.56 * Math.sin(time * rollRate + placeShift) +
        0.28 * Math.sin(time * rollRate * 0.87 + placeShift * 1.31 + 1.4) +
        0.16 * Math.sin(time * rollRate * 1.13 + placeShift * 0.71 + 2.9)) *
      rollAmp *
      sizeOn *
      seaStrength *
      moorRoll *
      rollGain;
    pitchBand =
      (0.6 * Math.sin(time * pitchRate + placeShift * 0.83 + 0.7) +
        0.26 * Math.sin(time * pitchRate * 0.83 + placeShift * 1.17 + 2.2) +
        0.14 * Math.sin(time * pitchRate * 1.17 + placeShift * 0.53 + 4.1)) *
      pitchAmp *
      sizeOn *
      seaStrength *
      moorPitch;
    heaveBand =
      (0.62 * Math.sin(time * wz + placeShift * 0.53 + 1.9) + 0.38 * Math.sin(time * wz * 0.78 + placeShift * 1.23 + 0.4)) *
      heaveAmp *
      longSwellOn *
      seaStrength *
      moorHeave;

    // Quartering-wave yaw checked by the helm: slower than roll, tighter with faster rudder headway.
    const helmFreq = rollRate * 0.46;
    const rudderCheck = 1 / (1 + Math.abs(speed) * 0.18);
    yawBand =
      (0.58 * Math.sin(time * helmFreq + placeShift * 0.91 + 1.1) +
        0.27 * Math.sin(time * helmFreq * 0.67 + placeShift * 1.43 + 3.2) +
        0.15 * Math.sin(time * helmFreq * 1.37 + placeShift * 0.61 + 0.5)) *
      0.026 *
      Math.pow(10 / Math.max(5, length), 0.35) *
      rudderCheck *
      sizeOn *
      seaStrength *
      moorYaw;
  }

  const waveHeave = waveLift * seaStrength * moorHeave + heaveBand;
  const wavePitch = Math.atan(waveAhead * seaStrength * moorPitch) + pitchBand;
  const waveRoll = Math.atan(waveAbeam * seaStrength * moorRoll * rollGain) + rollBand;

  // Hydrostatic wind heel under sail (IMO Weather Criterion / Rawson & Tupper Vol. 1, Ch. 4):
  // M_w = 0.5 * rho_air * C_H * A_s * V_app * V_perp * h_CE;  M_R = Delta * g * GM_T * sin(phi).
  let windHeel = 0;
  let sailPitch = 0;
  if (state.sailing && state.wind && state.wind.speed > 0.01) {
    const wind = state.wind;
    const share = clamp(state.sailShare ?? 1, 0, 1.5);
    // Apparent wind relative to moving vessel: V_app = V_wind - V_vessel
    const wx = wind.x * wind.speed - fx * speed;
    const wz = wind.z * wind.speed - fz * speed;
    const vApp = Math.hypot(wx, wz);
    // Beam component toward starboard (+X): sx = -fz, sz = fx
    const vBeam = -fz * wx + fx * wz;
    const vAlong = fx * wx + fz * wz;
    const localGust = 0.72 + 0.56 * gustField + 0.25 * (wind.gust ?? 0);
    const sailArea = state.sailArea ?? hull.sailArea;
    const arm = state.centreOfEffort ?? hull.centreOfEffort;
    const righting = hull.weight * 1000 * GRAVITY * hull.gm;
    const moment = 0.5 * AIR_DENSITY * SAIL_HEEL_COEFF * sailArea * share * vApp * vBeam * arm * localGust;
    windHeel = -Math.atan(moment / Math.max(1, righting));
    // Following wind drives the bow slightly down; sailing close-hauled lifts slightly into headway.
    sailPitch = clamp((-vAlong * vApp * sailArea * share * 0.00018) / Math.max(1, hull.weight * length), -0.025, 0.025);
  }

  // Outward centrifugal heel in a turn (Rawson & Tupper Vol. 1, §4.7):
  // Turning port (+turnRate) pushes CG outward toward starboard, heeling starboard down (-roll).
  let turnHeel = 0;
  if (turnRate && speed) {
    const lever = Math.max(0.15, hull.kg - 0.5 * draught);
    turnHeel = -Math.atan((speed * turnRate * lever) / (GRAVITY * hull.gm));
  }

  // Rowing stroke surge: asymmetric surge during drive, smooth coast during recovery, zero mean over one stroke.
  let rowSurge = 0;
  let rowPitch = 0;
  if (state.rowing && state.strokePhase !== null && state.strokePhase !== undefined) {
    const u = (((state.strokePhase / TAU) % 1) + 1) % 1;
    // Matches geometry/ships/ship-oars.js oarStrokeSurge (0.28*sin + 0.10*sin2): peaks through 0.08..0.40 drive, coasts on recovery.
    const surgeAmp = clamp(0.45 * Math.pow(6 / Math.max(4, length), 0.38), 0.1, 0.45);
    const wave1 = 0.28 * Math.sin(TAU * (u - 0.12));
    const wave2 = 0.1 * Math.sin(TAU * 2 * (u - 0.11));
    rowSurge = surgeAmp * (wave1 + wave2) * (moored ? 0.2 : 1);
    // Subtle bow lift near finish of drive, slight dip on recovery forward.
    rowPitch = 0.008 * Math.pow(6 / Math.max(4, length), 0.5) * Math.sin(TAU * (u - 0.16));
  }

  // Safety bounds derived from hull freeboard so no deck or gunwale ever submerges and no film lens loses its subject.
  const freeboardRollCap = Math.atan((hull.freeboard * 0.72) / Math.max(0.25, beam * 0.5));
  const freeboardPitchCap = Math.atan((hull.freeboard * 0.68) / Math.max(0.5, length * 0.5));
  const rollCap = state.maxRoll ?? (tiny ? 1.2 : Math.min(0.28, Math.max(0.08, freeboardRollCap)));
  const pitchCap = state.maxPitch ?? (tiny ? 1.2 : Math.min(0.14, Math.max(0.04, freeboardPitchCap)));
  const heaveCap = state.maxHeave ?? Math.max(0.45, hull.freeboard * 0.65);
  const yawCap = state.maxYaw ?? (moored ? 0.025 : 0.045);

  const heelOffset = state.heelOffset ?? 0;
  let totalRoll = clamp(waveRoll + windHeel + turnHeel + heelOffset, -rollCap, rollCap);
  let totalPitch = clamp(wavePitch + sailPitch + rowPitch, -pitchCap, pitchCap);
  let totalHeave = clamp(waveHeave, -heaveCap, heaveCap);
  const totalYaw = clamp(waveYaw * seaStrength * 0.35 * moorYaw + yawBand, -yawCap, yawCap);
  const totalSurge = waveSurge * seaStrength * 0.22 * (moored ? 0.25 : 1) + rowSurge;

  // Joint freeboard guard: ensure combined heave, roll and pitch never submerge the deck edge or open gunwale.
  if (!tiny && !heelOffset) {
    const downHeave = totalHeave < 0 ? -totalHeave : 0;
    const cornerDrop = downHeave + beam * 0.5 * Math.abs(Math.sin(totalRoll)) + length * 0.32 * Math.abs(Math.sin(totalPitch));
    const budget = hull.freeboard * 0.86;
    if (cornerDrop > budget && cornerDrop > 1e-6) {
      const keep = budget / cornerDrop;
      totalRoll *= keep;
      totalPitch *= keep;
      if (totalHeave < 0) totalHeave *= keep;
    }
  }

  out.heave = totalHeave;
  out.surge = totalSurge;
  out.pitch = totalPitch;
  out.roll = totalRoll;
  out.yaw = totalYaw;
  out.windHeel = windHeel;
  out.turnHeel = turnHeel;
  out.waveRoll = waveRoll;
  out.wavePitch = wavePitch;
  return out;
}

/**
 * Compute world-space deck height above the calm waterline at ship-local `(localX, localZ)` under `motion`
 * (exact for `THREE.Euler(pitch, yaw, roll, 'YXZ')` hull rotation, bow toward `-Z`, starboard `+X`).
 *
 * @param {number} baseDeckHeight - Unrotated deck height at `(localX, localZ)` above calm water in metres.
 * @param {number} localX - Starboard offset from hull centreline in metres.
 * @param {number} localZ - Aft offset from midships in metres (bow negative).
 * @param {{ roll: number, pitch: number, heave: number }} motion - Motion record from {@link solveHullMotion}.
 * @returns {number} Displaced deck height above calm water in metres.
 */
export function vesselDeckHeight(baseDeckHeight, localX, localZ, motion) {
  const sinRoll = Math.sin(motion.roll);
  const cosRoll = Math.cos(motion.roll);
  const sp = Math.sin(motion.pitch);
  const cp = Math.cos(motion.pitch);
  return motion.heave + (localX * sinRoll + baseDeckHeight * cosRoll) * cp - localZ * sp;
}
