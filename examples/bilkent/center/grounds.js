/**
 * The land round both shopping centres. Before the glazed gable: how it is worked level to the floor, the strip of small stone and the crossing before the court, the car park with its lanes, bays, islands, lamps and trees.
 * What the map has of it is left out by `WAYS_HERE` (`MADE`, `../outskirts.js`). The outline of the asphalt is the map's; where its rows run is read off the photographs' far side and guessed.
 * @module
 */
import { park } from '../ankuva/park.js';
import { service } from './service.js';
import { groundOf } from './place.js';

const { FLOOR, onMap } = groundOf,
  KERB = 0.13;

/** The numbers of the map's ways that are laid here: its car park. */
export const WAYS_HERE = [1498152780, ...park.ways, ...service.ways];

const LINE = { surface: 'paint', colour: 0xd9d8d2, wear: 0.55, edge: false, rise: -KERB + 0.004 },
  ASPHALT = { surface: 'asphalt', colour: 0x8b8a86, wear: 0.5, seed: 0, rise: -KERB, edge: { width: 0.16, surface: 'granite', colour: 0x9b978f, wear: 0.45 } }, // prettier-ignore
  SETTS = { surface: 'setts', colour: 0x9a958b, seed: 3, wear: 0.5, edge: false },
  BED = { surface: 'grass', colour: 0x66763f, wear: 0.4, seed: 4, rise: 0.02, edge: { width: 0.18, surface: 'granite', colour: 0xb3aa9a } },
  LOT = [
    ...[[690, -1566.7], [706.6, -1566.6], [706.6, -1558.4], [746.6, -1558.9], [746.4, -1570.6], [824, -1572.2], [824.2, -1569], [870.1, -1569.8]], // prettier-ignore
    ...[[870.1, -1546.2], [856.4, -1529.9], [859.5, -1526.8], [834.3, -1504.9], [803.7, -1482.7], [763.9, -1466.2], [746.4, -1495.4], [752, -1499.5]], // prettier-ignore
    ...[[751.8, -1502.6], [705.9, -1516.9], [701.5, -1516.6], [696.9, -1521.3], [690.9, -1529.9]], // prettier-ignore
  ],
  // the two ways into it, from the road in the west and by the mast in the south
  LANES = [
    { line: [[692, -1548], [668.4, -1548.4]], width: 7 }, // prettier-ignore
    { line: [[766, -1472], [758.6, -1458], [748, -1448.6]], width: 7 }, // prettier-ignore
  ];

// Rows of bays: from which x to which, the z of their heads, and which way (1 south) a car's nose points in.
const EACH = 2.55,
  DEEP = 5,
  ROWS = [
    { from: 750, to: 822, z: -1569.8, nose: -1, gap: [796, 806] },
    { from: 752, to: 853, z: -1552.8, nose: 1, gap: [813.2, 818.3] }, // two bays for the trolley return
    { from: 752, to: 850, z: -1551.4, nose: -1 },
    { from: 752, to: 845, z: -1534.8, nose: 1 },
    { from: 752, to: 845, z: -1533.4, nose: -1 },
    { from: 757, to: 838, z: -1516.8, nose: 1 },
    { from: 757, to: 836, z: -1515.4, nose: -1 },
    { from: 697, to: 741, z: -1557.4, nose: -1 },
    { from: 697, to: 741, z: -1540.6, nose: 1 },
    { from: 697, to: 741, z: -1539.2, nose: -1 },
  ],
  ISLANDS = [
    ...[[752, 853, -1552.1], [752, 845, -1534.1], [757, 838, -1516.1], [697, 741, -1539.9]].map(([from, to, z]) => ({ from, to, z })), // prettier-ignore
  ];

// The aerial view shows two long breaks in the field of cars. Keep the route to the
// trolley return on the east and the crossing to the front clear (road/66).
const spines = [
  [765, 779],
  [789, 805],
];
const rowBays = ({ from, to, z, nose, gap = [0, 0] }) =>
  Array.from({ length: Math.floor((to - from) / EACH) }, (_, i) => from + (i + 0.5) * EACH)
    .filter(x => (x < gap[0] || x > gap[1]) && (z < -1560 || spines.every(([a, b]) => x < a || x > b)))
    .map(x => ({ x, z: z - nose * (DEEP / 2), yaw: nose > 0 ? 0 : Math.PI, lot: 'center' }));
const all = ROWS.map(rowBays);

const lineAt = (x, z0, z1) => ({ ...LINE, points: [[x - 0.05, z0], [x - 0.05, z1], [x + 0.05, z1], [x + 0.05, z0]] }); // prettier-ignore
const marks = ROWS.flatMap(({ z, nose }, row) =>
  all[row].flatMap(({ x }, i, bays) => {
    const [z0, z1] = [z - nose * 0.1, z - nose * DEEP].sort((a, b) => a - b),
      isLast = !bays[i + 1] || bays[i + 1].x - x > EACH * 1.5;
    return [lineAt(x - EACH / 2, z0, z1), ...(isLast ? [lineAt(x + EACH / 2, z0, z1)] : [])];
  }),
);
const strip = (from, to, z, wide) => [[from, z - wide / 2], [from, z + wide / 2], [to, z + wide / 2], [to, z - wide / 2]]; // prettier-ignore

/** Along the islands every so far a tree, and in the place of every fourth a lamp with two arms. */
const alongIslands = ISLANDS.flatMap(({ from, to, z }, row) =>
  Array.from({ length: Math.floor((to - from) / 10.2) }, (_, i) => ({
    x: from + 5 + i * 10.2 + ((i * 7 + row * 3) % 5) * 0.3,
    z,
    i: i + row,
  })),
);
const isLamp = ({ i }) => i % 4 === 1;

const plan = points => points.map(([x, z]) => onMap(x, z));
// the ground the house and its paving lie on, a little larger than both
const PLOT = plan([[-1.4, -1], [-1.4, 154.8], [47, 154.8], [47, 148], [214, 148], [220, 139.6], [232, 124], [232, 40.6], [216.4, 40.6], [216.4, 6.6], [27.6, 6.6], [27.6, -1]]); // prettier-ignore

const BAY = plan([[118.8, 164.5], [118.8, 174.5], [128.4, 174.5], [128.4, 164.5]]), // prettier-ignore
  CROSSING = Array.from({ length: 8 }, (_, i) => ({ ...LINE, points: strip(799 + i * 0.95 - 0.27, 799 + i * 0.95 + 0.27, -1566.8, 5) }));

/** What the campus's ground, its trees, its lamps and its cars take of it. */
export const centerGrounds = {
  fittings: [...park.fittings, ...service.fittings],
  benches: park.benches,
  areas: [
    { ...ASPHALT, points: LOT },
    ...LANES.map(lane => ({ ...ASPHALT, ...lane })),
    // small stone between the court and the cars
    { ...SETTS, points: plan([[43, 147.6], [43, 151.2], [214, 151.2], [214, 147], [72, 147], [72, 147.6]]) }, // prettier-ignore
    ...marks,
    ...CROSSING,
    ...spines.flatMap(([a, b]) =>
      ISLANDS.slice(0, 3).flatMap(({ z }) => [
        { ...SETTS, points: strip(a + 1.6, b - 1.6, z, 11.1) },
        { ...BED, points: strip(a + 1.9, a + 4, z, 10.8) },
      ]),
    ),
    ...[...park.asphalt, ...service.asphalt].map(row => ({ ...ASPHALT, ...row, edge: false })),
    ...service.walks.map(row => ({ ...SETTS, ...row })),
    ...ISLANDS.map(({ from, to, z }) => ({ ...BED, points: strip(from, to, z, 1.2) })),
    ...service.beds.map(row => ({ ...BED, ...row })),
    ...park.walks,
    ...park.lots.flatMap(lot => lot.marks),
    ...service.staff.marks,
  ],
  grades: [...service.grades, { points: PLOT, y: FLOOR - 0.12, blend: 13 }, { points: BAY, y: FLOOR - 0.22, blend: 4 }],
  // Moving the cars between the four lots leaves each a quarter full.
  taken: [0.25, 0.25],
  bays: [...all.flat(), ...service.staff.bays, ...park.lots.flatMap(lot => lot.bays)],
  trees: [
    ...park.trees,
    ...alongIslands
      .filter(each => !isLamp(each))
      .map(({ x, z, i }) => ({ kind: ['maple', 'ash', 'lime'][i % 3], x, z, size: 0.5 + 0.06 * (i % 4) })),
    // before the west front and along the bank to the avenue
    ...[[679, -1640, 'blackPine'], [678, -1662, 'cedar'], [679.5, -1682, 'blackPine'], [679, -1622, 'plane'], [684, -1612, 'plane'], [682, -1572, 'plane'], [684, -1584, 'maple']].map(([x, z, kind], i) => ({ kind, x, z, size: 0.8 + 0.07 * (i % 4) })), // prettier-ignore
    ...[[941, -1608, 'maple'], [929, -1625, 'plane'], [932, -1648, 'ash'], [930, -1668, 'maple'], [880, -1567, 'plane'], [901, -1567, 'ash'], [922, -1708, 'blackPine'], [872, -1744, 'blackPine'], [779, -1743, 'maple'], [745, -1742, 'blackPine']].map(([x, z, kind], i) => ({ kind, x, z, size: 0.75 + 0.08 * (i % 5) })), // prettier-ignore
  ],
  lamps: [...park.lamps,...service.lamps,...alongIslands.filter(isLamp).map(({ x, z }) => ({ kind: 'lamp', twin: true, coat: 0xd6d8d9, up: 8.6, arm: 1.5, armRise: 0.2, x, z, ax: 0, az: 1 }))], // prettier-ignore
};
