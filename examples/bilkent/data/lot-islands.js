/**
 * The islands of the two car parks under the staff's houses, earth within rough stones, and what stands on each. All else there is open asphalt, bay by bay.
 * After the satellite's picture and Street View of July 2020. Metres as in `map.js`.
 * @module
 */

/** `box` its corners, `x0,z0 x1,z1`; under a tree's kind where each of them stands, and `size` theirs. */
export const ISLANDS_IN_LOTS = [
  { box: '287.6,-613.2 297.2,-610.8', ash: '290,-612 295,-612', size: 0.4 },
  { box: '306.2,-613 311.8,-610', redPlum: '309,-611.5', size: 0.82 },
  { box: '281.4,-534.4 286.4,-531.8', redPlum: '284,-533.1', size: 0.7 },
  { box: '298.2,-534.3 300.9,-531.7', ash: '299.5,-533', size: 0.62 },
  { box: '296.2,-524.8 306.4,-522.3', redPlum: '298,-523.6 301.3,-523.4 304.6,-523.6', size: 0.78 },
  { box: '287,-440.2 290.6,-437.9', ash: '288.8,-439', size: 0.3 },
  { box: '297,-440.2 304.2,-437.9', ash: '300.8,-439', size: 0.3 },
  { box: '290.3,-393.6 294.3,-390.4', redPlum: '292.2,-392', size: 0.86 },
  { box: '291.2,-383.2 294,-380.6', ash: '292.6,-381.9', size: 0.5 },
  { box: '297.6,-393.8 301.4,-391.8', standingJuniper: '298.5,-392.8 300.4,-392.8', size: 0.32 },
  { box: '303.4,-393.8 307.2,-391.8', standingJuniper: '304.4,-392.8 306.2,-392.8', size: 0.32 },
  { box: '299.6,-382.6 305,-379.4', redPlum: '302.3,-381', size: 1 },
  // the dense pines across the car park by Education (north/51, south-middle/123)
  { box: '141.4,83.6 171.2,91.4', blackPine: '143.4,87.6 148.2,85.9 149.8,89.4 154.4,86.4 157.8,88.6 162,86 165.6,89 169,86.4', size: 0.6 },
];
