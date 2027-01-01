/**
 * The land round both shopping centres. Before the glazed gable: how it is worked level to the floor, the strip of small stone and the crossing before the court, the car park with its lanes, bays, islands, lamps and trees.
 * What the map has of it is left out by `WAYS_HERE` (`MADE`, `../outskirts.js`). Road/66 gives the rows and around/19 and 74 the lamps. The exact ends of the rows are estimates.
 * @module
 */
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { crossingApron, roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import { park } from '../ankuva/park.js';
import { service } from './service.js';
import { groundOf } from './place.js';

const { FLOOR, onMap } = groundOf,
  KERB = 0.13;

/** The numbers of the map's ways that are laid here: its car park. */
export const WAYS_HERE = [1498152780, ...park.ways, ...service.ways];

const LINE = { colour: 0xd9d8d2, wear: 0.55, rise: -KERB + 0.004 },
  ASPHALT = { surface: 'asphalt', colour: 0x8b8a86, wear: 0.5, seed: 0, rise: -KERB, edge: { width: 0.16, surface: 'granite', colour: 0x9b978f, wear: 0.45 } }, // prettier-ignore
  SETTS = { surface: 'setts', colour: 0x9a958b, seed: 3, wear: 0.5, edge: false },
  BED = { surface: 'grass', colour: 0x66763f, wear: 0.4, seed: 4, rise: 0.02, edge: { width: 0.18, surface: 'granite', colour: 0xb3aa9a } },
  LOT = [
    ...[[690, -1566.7], [706.6, -1566.6], [706.6, -1570.3], [734.9, -1570.8], [734.9, -1573.2], [870.1, -1575.4]], // prettier-ignore
    ...[[870.1, -1546.2], [856.4, -1529.9], [859.5, -1526.8], [834.3, -1504.9], [803.7, -1482.7], [763.9, -1466.2], [746.4, -1495.4], [752, -1499.5]], // prettier-ignore
    ...[[751.8, -1502.6], [705.9, -1516.9], [701.5, -1516.6], [696.9, -1521.3], [690.9, -1529.9]], // prettier-ignore
  ],
  // the two ways into it, from the road in the west and by the mast in the south
  LANES = [
    { line: [[692, -1548], [668.4, -1548.4]], width: 7 }, // prettier-ignore
    { line: [[766, -1472], [758.6, -1458], [753.6, -1452.6]], width: 7 }, // prettier-ignore
  ];

// From west to east: the aisle edge, its two ends and which side the cars
// stand on. The west entrance cuts across the first rows. At the east walk
// two spaces are given to the trolley return fixed to the house plan.
const rows = [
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
  ].map(([x, from, to, side]) => {
    const a = [x, from],
      b = [x, to];
    return carPark({
      lot: 'center',
      points: parkingStrip(a, b, side * 5.1),
      aisles: [{ line: [a, b], width: 0 }],
      bay: [2.55, 5],
      ...LINE,
    });
  }),
  // The two long paved breaks run towards the court. A continuous way beside
  // the eastern bed meets the crossing, clear of the trolley shelter.
  spines = [
    [768.05, -1560, -1539.5, 3.55],
    [768.05, -1529.4, -1506.3, 3.55],
    [802.4, -1561, -1503.5, 7.6],
  ],
  islands = [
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
  ],
  median = (x, from, to, width) =>
    softCorners(
      [
        [x - width / 2, from],
        [x - width / 2, to],
        [x + width / 2, to],
        [x + width / 2, from],
      ],
      width / 2,
    ),
  // Twin lamps face across the ranks. Shorter islands carry a single tree.
  alongIslands = [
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
  ].map(([x, z], i) => ({ x, z, i })),
  isLamp = ({ i }) => i % 4 === 1;

const plan = points => points.map(([x, z]) => onMap(x, z));
// the ground the house and its paving lie on, a little larger than both
const PLOT = plan([[-1.4, -1], [-1.4, 154.8], [47, 154.8], [47, 148], [214, 148], [220, 139.6], [232, 124], [232, 40.6], [216.4, 40.6], [216.4, 6.6], [27.6, 6.6], [27.6, -1]]); // prettier-ignore

const BAY = plan([[118.8, 164.5], [118.8, 174.5], [128.4, 174.5], [128.4, 164.5]]), // prettier-ignore
  CROSSING = roadMarks([
    {
      ...LINE,
      line: [
        [798.55, -1566.8],
        [806.1, -1566.8],
      ],
      bars: { long: 9, wide: 0.54, gap: 0.41 },
    },
  ]);

/** What the campus's ground, its trees, its lamps and its cars take of it. */
export const centerGrounds = {
  fittings: [...park.fittings, ...service.fittings],
  benches: park.benches,
  areas: [
    { ...ASPHALT, points: LOT },
    ...LANES.map(lane => ({ ...ASPHALT, ...lane })),
    // small stone between the court and the cars
    { ...SETTS, points: plan([[43, 147.6], [43, 151.2], [214, 151.2], [214, 147], [72, 147], [72, 147.6]]) }, // prettier-ignore
    ...rows.flatMap(row => row.marks),
    ...spines.map(args => ({ ...SETTS, points: median(...args) })),
    // Lower the court and the rounded head of the walk to the same road.
    ...crossingApron({ from: [803, -1572.8], to: [803, -1575.5], width: 4, rise: -KERB, paving: SETTS }),
    ...crossingApron({ from: [803, -1562], to: [803, -1557.8], run: 1.8, width: 3.2, flare: 0.7, rise: -KERB, paving: SETTS }),
    ...CROSSING,
    ...[...park.asphalt, ...service.asphalt].map(row => ({ ...ASPHALT, ...row, edge: false })),
    ...service.walks.map(row => ({ ...SETTS, ...row })),
    ...islands.map(([x, from, to]) => ({ ...BED, points: median(x, from, to, 1.6) })),
    ...[...park.beds, ...service.beds].map(row => ({ ...BED, ...row })),
    ...park.walks,
    ...park.lots.flatMap(lot => lot.marks),
    ...service.staff.marks,
  ],
  grades: [...park.grades, ...service.grades, { points: PLOT, y: FLOOR - 0.12, blend: 13 }, { points: BAY, y: FLOOR - 0.22, blend: 4 }],
  // Moving the cars between the four lots leaves each a quarter full.
  taken: [0.25, 0.25],
  bays: [...rows.flatMap(row => row.bays), ...service.staff.bays, ...park.lots.flatMap(lot => lot.bays)],
  trees: [
    ...park.trees,
    ...alongIslands
      .filter(each => !isLamp(each))
      .map(({ x, z, i }) => ({ kind: ['maple', 'ash', 'lime'][i % 3], x, z, size: 0.5 + 0.06 * (i % 4) })),
    // before the west front and along the bank to the avenue
    ...[[679, -1640, 'blackPine'], [678, -1662, 'cedar'], [679.5, -1682, 'blackPine'], [679, -1622, 'plane'], [684, -1612, 'plane'], [682, -1572, 'plane'], [684, -1584, 'maple']].map(([x, z, kind], i) => ({ kind, x, z, size: 0.8 + 0.07 * (i % 4) })), // prettier-ignore
    ...[[941, -1608, 'maple'], [929, -1625, 'plane'], [932, -1648, 'ash'], [930, -1668, 'maple'], [880, -1567, 'plane'], [901, -1567, 'ash'], [922, -1708, 'blackPine']].map(([x, z, kind], i) => ({ kind, x, z, size: 0.75 + 0.08 * (i % 5) })), // prettier-ignore
  ],
  lamps: [...park.lamps,...service.lamps,...alongIslands.filter(isLamp).map(({ x, z }) => ({ kind: 'lamp', twin: true, coat: 0xd6d8d9, up: 8.6, arm: 1.5, armRise: 0.2, x, z, ax: 1, az: 0 }))], // prettier-ignore
};
