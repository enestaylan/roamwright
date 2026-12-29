/**
 * How the water a hull floats on lifts and tilts her: binds the water's squall state (`gust`) and delegates
 * every hull to the unified naval-architecture motion solver ({@link motion/ships/vessel-motion! | motion/ships/vessel-motion}).
 * A boat rises with the waves drawn under her at her place and time, rolling and pitching at the natural
 * periods her beam, length, draught and weight give her.
 *
 * ```js
 * const ride = createWaterRide({ gust: () => 0.4 });
 * const hull = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 }));
 * const { heave, roll } = ride(0, 0, seconds, 0, hull, 1); // on open water; near 0 in a harbour
 * ```
 *
 * @level part
 * @need whatever floats on my water to rise with its waves and heel in its gusts
 * @module
 */
import { solveHullMotion } from './vessel-motion.js';

/**
 * Makes a water's ride bound to a water surface's squall state (`uGust`).
 *
 * @param {object} [options]
 * @param {() => number} [options.gust] - The water's squall now (its `uGust`), 0 in fair weather.
 * @param {number} [options.roll=1.2] - Beam-wave roll gain multiplier (1.0 matches raw water slope on a point probe).
 * @returns {(
 *   x: number,
 *   z: number,
 *   time: number,
 *   yaw: number,
 *   hull: ReturnType<typeof import('./hull-hydrostatics.js').hullPeriods>,
 *   open: number,
 *   out: object,
 *   state?: object
 * ) => object} Pure-time wave ride evaluator writing `{ heave, surge, pitch, roll, yaw, windHeel, turnHeel, waveRoll, wavePitch }` into `out`.
 */
export function createWaterRide({ gust = () => 0, roll: ROLL = 1.2 } = {}) {
  const state = {
    open: 1,
    gust: 0,
    moored: false,
    ashore: false,
    speed: 0,
    turnRate: 0,
    wind: null,
    sailing: false,
    sailShare: 1,
    heelOffset: 0,
    rowing: false,
    strokePhase: 0,
    rollGain: ROLL,
    phaseOffset: 0,
    maxRoll: undefined,
    maxPitch: undefined,
    maxHeave: undefined,
    maxYaw: undefined,
  };

  return function rideAt(x, z, time, yaw, hull, open, out = {}, extra = null) {
    state.open = open;
    state.gust = gust();
    state.moored = !!extra?.moored;
    state.ashore = !!extra?.ashore;
    state.speed = extra?.speed ?? 0;
    state.turnRate = extra?.turnRate ?? 0;
    state.wind = extra?.wind ?? null;
    state.sailing = !!extra?.sailing;
    state.sailShare = extra?.sailShare ?? 1;
    state.heelOffset = extra?.heelOffset ?? 0;
    state.rowing = !!extra?.rowing;
    state.strokePhase = extra?.strokePhase ?? 0;
    state.rollGain = extra?.rollGain ?? ROLL;
    state.phaseOffset = extra?.phaseOffset ?? 0;
    state.maxRoll = extra?.maxRoll;
    state.maxPitch = extra?.maxPitch;
    state.maxHeave = extra?.maxHeave;
    state.maxYaw = extra?.maxYaw;
    return solveHullMotion(x, z, time, yaw, hull, state, out);
  };
}
