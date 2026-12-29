/**
 * Where a rider and a bicycle meet, by itself: the crowd's poses, which every page with people loads, need the places and not the bicycle.
 *
 * ```js
 * const { saddle, grips, pedal } = BICYCLE_AT;
 * ```
 *
 * @level matter
 * @need where the feet, the hands and the seat of a cyclist belong
 * @module
 */

/** Metres from the middle of a bicycle's length on the road: the saddle, the bars' ends, the crank's axle, how far round it the pedals go and
 * how far out they stand; and how far the cranks turn with the wheels. */
export const BICYCLE_AT = Object.freeze({
  saddle: [0, 0.96, -0.29],
  grips: [0.27, 1.03, 0.24],
  crank: [0, 0.28, -0.1],
  pedal: 0.165,
  step: 0.11,
  gear: 0.4,
});
