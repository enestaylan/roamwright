/**
 * Bilkent Center car park in campus metres. Road/66 gives the directions and
 * the two long breaks. Row ends and the widths of the walks are estimates.
 * @module
 */

/** Paint replaces the pavement in the ground mesh. Both share this level in all four lots. */
export const PARKING_RISE = -0.13;

/** Aisle x, first and last z, side of the aisle. The west entrance cuts
 * across the first rows. The trolley return takes two spaces at the east. */
export const ROWS = [
  [698, -1543, -1527.6, -1],
  [705, -1543, -1522.5, 1],
  [717, -1543, -1522.5, -1],
  [724, -1543, -1525, 1],
  [736, -1543, -1525, -1],
  [743, -1543, -1527.6, 1],
  [755, -1543, -1514.8, -1],
  // A gap across both pairs of rows, then short pockets towards the ramp.
  ...[
    [761.2, 1, -1506.3],
    [774.9, -1, -1506.3],
    [781, 1, -1501.2],
    [793, -1, -1501.2],
  ].flatMap(([x, side, end]) => [
    [x, -1560, -1539.5, side],
    [x, -1529.4, end, side],
    [x, -1494.4, -1484.1, side],
  ]),
  [813.25, -1552.5, -1511.6, 1],
  [825.25, -1558, -1512, -1],
  [832.25, -1559, -1520.6, 1],
  [844.25, -1559, -1528.3, -1],
  [851.25, -1559, -1535.9, 1],
];

/** The two paved ways towards the court, with their widths. The east one meets the crossing. */
export const SPINES = [
  [768.05, -1560, -1539.5, 3.55],
  [768.05, -1529.4, -1506.3, 3.55],
  [802.4, -1561, -1503.5, 7.6],
];

/** Planted strips between pairs of rows, by centre x and the z of both ends. */
export const ISLANDS = [
  [711, -1543, -1522.5],
  [730, -1543, -1525],
  [749, -1543, -1527.6],
  [767.18, -1559, -1540],
  [767.18, -1529, -1507],
  [787, -1560, -1539.5],
  [787, -1529.4, -1501.2],
  [799.8, -1560, -1504],
  [819.25, -1552.5, -1512],
  [838.25, -1559, -1528.3],
];

/** Estimated positions of the trees and twin lamps seen in around/19 and around/74. */
export const PLANTING_AND_LIGHTS = [
  [711, -1534],
  [730, -1539],
  [730, -1528],
  [749, -1532],
  [767.18, -1556],
  [767.18, -1543],
  [767.18, -1526],
  [767.18, -1511],
  [787, -1552],
  [787, -1543],
  [787, -1520],
  [787, -1506],
  [799.8, -1556],
  [799.8, -1540],
  [799.8, -1529],
  [799.8, -1513],
  [819.25, -1548],
  [819.25, -1536],
  [819.25, -1521],
  [838.25, -1555],
  [838.25, -1542],
  [838.25, -1533],
];
