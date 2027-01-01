/**
 * The islands of the car parks, earth within rough stones, and what stands on each. All else there is open asphalt, bay by bay: no picture shows a tree between two bays.
 * After the satellite's pictures of 2026 and Street View of July 2020. Metres as in `map.js`.
 * @module
 */

/** `box` its corners, `x0,z0 x1,z1`, or `line` its long side, `wide` from there to the left as one goes along it; under a tree's kind where each of them stands, and `size` theirs. */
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
  // east of EE, between the road and its bays: a row of small junipers in gravel (north/90)
  {
    box: '196.7,-304.6 198.5,-297.2',
    standingJuniper: '197.6,-303.9 197.7,-302.7 197.6,-301.4 197.7,-300.1 197.6,-298.9 197.7,-297.8',
    size: 0.2,
  },
  // the other, north of the way in (satellite of 2026)
  {
    box: '196.5,-319 198,-310.4',
    standingJuniper: '197.2,-318.2 197.3,-316.9 197.2,-315.4 197.3,-314.1 197.2,-312.7 197.3,-311.3',
    size: 0.2,
  },
  { box: '297.6,-393.8 301.4,-391.8', standingJuniper: '298.5,-392.8 300.4,-392.8', size: 0.32 },
  { box: '303.4,-393.8 307.2,-391.8', standingJuniper: '304.4,-392.8 306.2,-392.8', size: 0.32 },
  { box: '299.6,-382.6 305,-379.4', redPlum: '302.3,-381', size: 1 },
  // the dense pines across the car park by Education (north/51, south-middle/123)
  { box: '141.4,83.6 171.2,91.4', blackPine: '143.4,87.6 148.2,85.9 149.8,89.4 154.4,86.4 157.8,88.6 162,86 165.6,89 169,86.4', size: 0.6 },
  // the great car park behind the hall of prayer: two islands between its northern rows and two hedges of trees across it
  { box: '215.5,178.5 222.3,217', ash: '218.6,181.6 219.6,188.4', maple: '218,198.6 218.6,205 218,211.4', size: 0.86 },
  { box: '252,172.5 256.8,221', ash: '253.6,179.6 254.6,204.8 253.8,214', maple: '254.6,190 253.6,197', size: 0.42 },
  {
    box: '178,223.4 238.5,228',
    ash: '184.4,225.7 193.4,225.7 202.6,225.6 212,225.8 221.4,225.6 231,225.8',
    maple: '179.6,225.7 189,225.6 198,225.8 207.4,225.7 216.6,225.6 226.2,225.8 235.6,225.6',
    size: 0.56,
  },
  { box: '247,223.4 275,226', ash: '264.4,224.6', maple: '260,224.8 270.6,224.7', size: 0.36 },
  {
    box: '181,276 243,278.4',
    ash: '185.4,277.2 199.6,277.0 213.4,277.2 226.8,277.0 239.6,277.2',
    maple: '192.4,277.0 206.6,277.2 220,277.0 233.2,277.2',
    size: 0.62,
  },
  // four beds in the row by the wall opposite 75. Yurt, their trees bare on the satellite (dorms/10)
  { box: '-73,537.4 -71.6,538.8', ash: '-72.3,538.1', size: 0.5 },
  { box: '-73.2,553.2 -71.8,554.6', ash: '-72.5,553.9', size: 0.56 },
  { box: '-73.3,564 -71.9,565.4', ash: '-72.6,564.7', size: 0.5 },
  { box: '-73.4,573.4 -72,574.8', ash: '-72.7,574.1', size: 0.6 },
  // the long car park on the hill: its islands lie across it, the tall trees in the north, clipped junipers and young plums towards the odeon
  { line: '364.8,-1026.1 375.8,-1023.1', wide: 9, ash: '367.6,-1032 372.6,-1026.8 376,-1030', size: 1 },
  { line: '380.4,-1024 389.4,-1021.6', wide: 5, ash: '383,-1025.8 388,-1024.6', size: 0.7 },
  { line: '356.9,-962.8 368.1,-959.8', wide: 11.6, ash: '360.6,-971 366.4,-966 361.4,-963.4', size: 1.05 },
  { line: '372.4,-963.5 382,-960.9', wide: 4.4, ash: '374.6,-965 380.6,-963.6', size: 0.6 },
  { line: '371.8,-957.3 382.4,-954.3', wide: 4.4, ash: '374.6,-958.8 380.8,-957', size: 0.66 },
  { line: '342.1,-911.2 353.1,-908.2', wide: 2.4, standingJuniper: '343.8,-912 346.8,-911.2 349.6,-910.4 352.2,-909.7', size: 0.5 },
  { line: '340.1,-902.8 352.1,-899.6', wide: 2.4, standingJuniper: '341.8,-903.6 344.8,-902.8 348,-902 351,-901.2', size: 0.5 },
  { line: '355.1,-899 360.7,-897.4', wide: 2, standingJuniper: '356.8,-899.6 359.6,-898.8', size: 0.42 },
  { line: '360.7,-904.8 366.5,-903.2', wide: 2, redPlum: '362.4,-905.4 365.4,-904.6', size: 0.34 },
  { line: '331.3,-868.6 336.1,-867.4', wide: 2.4, redPlum: '334.2,-869.2', size: 0.5 },
  { line: '340.6,-859.9 347.6,-858.1', wide: 3.6, redPlum: '343,-861 346,-860.2', size: 0.62 },
  { line: '346.7,-864.9 350.7,-863.9', wide: 2.2, redPlum: '349,-865.5', size: 0.42 },
];
