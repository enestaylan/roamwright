/**
 * A made-up harbour town as map data: the kinds of numbers a builder has of a real place, written by hand. Metres, with x to
 * the east and z to the south; heights over the sea. A few faults are left in on purpose, as real data has them.
 * @module
 */

/** The heights: a point every 60 m, 16 by 16, the first row in the north. One was never measured, one is a slip of the pen. */
export const heights = {
  columns: 16,
  rows: 16,
  x0: -450,
  z0: -450,
  spacing: 60,
  missing: -9999,
  // prettier-ignore
  values: [
    62, 66, 70, 68, 60, 52, 46, 40, 34, 26, 18, 24, 36, 48, 58, 64,
    58, 64, 68, 64, 55, 47, 41, 36, 31, 23, 16, 22, 34, 47, 57, 62,
    52, 54, 52, 50, 46, 41, 36, 32, 27, 20, 14, 20, 32, 45, 54, 58,
    45, 44, 43, 43, 40, 36, 31, 28, 24, 17, 12, 18, 30, 42, 50, 53,
    39, 42, 41, 40, 36, 31, 27, 24, 20, 14, 10, 16, 27, 38, 45, 47,
    32, 35, 34, 31, 29, 27, 24, 20, 17, 12,  8, 14, 24, 33, 39, 41,
    28, 30, 28, 26, 25, 24, 21, 17, 14, 10,  7, 12, 20, 28, 33, 35,
    26, 27, 25, 22, 21, 21, 18, 14, 11,  8,  5, 10, 17, 23, -9999, 29,
    25, 26, 23, 19, 17, 17, 14, 11,  8,  6,  4,  8, 13, 18, 21, 22,
    25, 26, 22, 16, 12, 11,  9,  7,  5,  5,  3,  6, 10, 13, 15, 16,
    26, 27, 21, 13,  7,  5,  4,  3,  3,  3,  2,  4,  7,  9, 10, 10,
    26, 26, 19, 10,  3, -1, -3, -4, -4, -4, -3,  1,  4,  5,  5,  5,
    22, 22, 14,  5, -2, -5, -7, -8, -8, -8, -7, -4, -1,  0,  1,  1,
    14, 13,  6, -1, -6, -8, -10, -11, -11, -10, 640, -8, -6, -4, -3, -3,
     3,  2, -3, -6, -9, -11, -12, -13, -13, -13, -12, -11, -10, -8, -7, -6,
    -6, -6, -8, -10, -12, -13, -14, -15, -15, -15, -14, -13, -12, -11, -10, -10,
  ],
};

/** The shore, from the west to the east with the land on its left. The two lines meet in the harbour. */
const shores = [
  // prettier-ignore
  [[-470, 392], [-420, 398], [-372, 372], [-330, 352], [-300, 318], [-262, 282], [-240, 246], [-214, 222], [-186, 200], [-160, 188], [-150, 186], [-60, 184]],
  // prettier-ignore
  [[-60, 184], [20, 184], [96, 186], [118, 192], [150, 196], [186, 206], [214, 222], [250, 258], [292, 274], [340, 282], [400, 288], [470, 296]],
];

const rivers = [
  {
    name: 'Mill Water',
    width: 13,
    // prettier-ignore
    line: [[146, -450], [152, -380], [138, -300], [146, -220], [128, -150], [136, -80], [122, -10], [130, 60], [124, 120], [136, 190], [138, 226]],
  },
];

const lakes = [
  // prettier-ignore
  { name: 'Upper Pond', outline: [[-330, -262], [-296, -284], [-252, -276], [-236, -244], [-252, -214], [-298, -206], [-328, -228]] },
];

const quays = [
  {
    height: 2.2,
    // prettier-ignore
    line: [[-150, 186], [-60, 184], [20, 184], [96, 186]],
  },
];

const streets = [
  // prettier-ignore
  { name: 'Hill Road', kind: 'main', line: [[-450, -120], [-360, -96], [-270, -70], [-200, -40], [-130, -12], [-70, 20], [-30, 62], [-8, 110], [2, 171]] },
  // prettier-ignore
  { name: 'The Quay', kind: 'street', line: [[-160, 174], [-60, 171], [20, 171], [98, 172]] },
  // prettier-ignore
  { name: 'High Street', kind: 'street', width: 6, line: [[-190, 60], [-120, 66], [-30, 62], [40, 58], [98, 62], [168, 60], [230, 40], [320, 10], [450, -20]] },
  // prettier-ignore
  { name: 'Chapel Lane', kind: 'lane', line: [[-120, 66], [-126, 30], [-130, -12]] },
  // prettier-ignore
  { name: 'Rope Lane', kind: 'lane', line: [[-100, 172], [-104, 120], [-120, 66]] },
  // prettier-ignore
  { name: 'Fish Lane', kind: 'lane', line: [[50, 171], [46, 110], [40, 58]] },
  // prettier-ignore
  { name: 'Back Lane', kind: 'lane', line: [[-104, 120], [-60, 116], [-8, 110], [46, 110], [92, 112], [98, 62]] },
  // no house over the water was ever drawn on the map: what stands there is made up along these
  // prettier-ignore
  { name: 'Far Street', kind: 'street', line: [[190, 54], [196, 110], [206, 170]] },
  // prettier-ignore
  { name: 'Far Lane', kind: 'lane', line: [[196, 110], [250, 120], [310, 150]] },
  // prettier-ignore
  { name: 'Mill Track', kind: 'track', line: [[98, 62], [92, 0], [100, -80], [88, -160]] },
  // prettier-ignore
  { name: 'Head Path', kind: 'path', line: [[-160, 174], [-210, 180], [-260, 220], [-310, 250], [-352, 296]] },
  { name: 'a line of one point', kind: 'lane', line: [[0, 0]] },
];

/**
 * The plans of a row of houses that stand wall to wall, as a surveyor paces them off: their fronts run from one point towards
 * another, and the houses lie on the left.
 * @param {[number, number]} from - The first house's front corner.
 * @param {[number, number]} towards - Where the fronts run to.
 * @param {number} depth - Metres from front to back.
 * @param {[number, number?][]} houses - Each house's width in metres and, where it is known, its storeys.
 * @returns {object[]} The footprints.
 */
function row([x, z], [toX, toZ], depth, houses) {
  const length = Math.hypot(toX - x, toZ - z),
    [ux, uz] = [(toX - x) / length, (toZ - z) / length];
  let at = 0;
  return houses.map(([width, storeys]) => {
    const corner = (along, back) => [x + ux * along + uz * back, z + uz * along - ux * back],
      outline = [corner(at, 0), corner(at + width, 0), corner(at + width, depth), corner(at, depth)];
    at += width;
    return { outline, storeys };
  });
}

/* prettier-ignore */
const footprints = [
  // the quay's front, storeys counted from a boat
  ...row([-92, 167.6], [-14, 167.2], 11, [[8, 3], [7, 3], [9, 2], [7.5, 3], [8, 4], [10, 3], [7, 2], [8, 3], [8, 3]]),
  ...row([10, 167.2], [44, 167.2], 11, [[9, 3], [8, 3], [8, 2], [7, 3]]),
  { outline: [[58, 153], [82, 153], [82, 167.5], [58, 167.5]], height: 8.5, kind: 'warehouse' },
  ...row([84, 167.8], [98, 168], 9, [[9, 2]]),
  // High Street
  ...row([-113, 61.4], [-42, 58.2], 10, [[8, 2], [7], [8, 3], [9], [7, 2], [8], [8, 3], [7]]),
  ...row([-41, 66.8], [-112, 70], 10, [[9, 3], [8], [8, 2], [7], [9], [8, 2], [8], [8]]),
  ...row([-17, 57], [36, 54], 10, [[8, 3], [9, 2], [8], [8], [10, 3]]),
  ...row([33, 62.6], [-14, 65.4], 10, [[9], [8, 2], [8], [9, 3], [8]]),
  { outline: [[58, 20], [70, 20], [70, 54], [58, 54]], height: 9, kind: 'church', name: 'Sailors’ Church' },
  // Back Lane
  ...row([-95, 116.8], [-62, 113.8], 9, [[8], [8], [9, 2]]),
  ...row([-15, 113.8], [-58, 118.2], 9, [[9], [8, 2], [8], [9]]),
  ...row([4, 107], [40, 107], 9, [[8, 2], [9], [8]]),
  ...row([40, 113], [6, 113], 9, [[8], [8], [9]]),
  ...row([54, 107.4], [88, 108.4], 9, [[9], [8, 2], [9]]),
  // Hill Road
  ...row([-117.6, -11], [-69.6, 14.7], 9, [[8], [9, 2], [8], [8], [9]]),
  ...row([-78.4, 21], [-120.4, -1.4], 9, [[8, 2], [8], [9], [8]]),
  // an inn with a wing, a farm with two, and the abbey about its court
  { outline: [[-181, -63], [-163, -56], [-166, -48], [-175, -51.5], [-180, -39], [-190, -43]], storeys: 2, name: 'Gate Inn' },
  { outline: [[-262, -112], [-226, -100], [-232, -80], [-241, -83], [-238, -94], [-256, -100], [-260, -88], [-269, -91]], storeys: 1, name: 'Hill Farm' },
  { outline: [[-184, 70], [-152, 72], [-154, 102], [-186, 100]], holes: [[[-175, 79.5], [-162, 80.5], [-163, 92.5], [-176, 91.5]]], height: 7, kind: 'monastery', name: 'Abbey' },
  { outline: [[104, -46], [116, -48], [118, -38], [106, -36]], storeys: 3, name: 'The Mill' },
  { outline: [[-362, 300], [-355, 296], [-349, 307], [-356, 311]], height: 4, kind: 'chapel', name: 'Head Chapel' },
  // three faults: a house in the river, one whose corners were taken down in the wrong order, and one that is on the map twice
  { outline: [[126, 20], [134, 20], [134, 28], [126, 28]], name: 'a house in the river' },
  { outline: [[84, 30], [94, 38], [94, 30], [84, 38]], name: 'its corners mixed up' },
  { outline: [[104, -46], [116, -48], [118, -38], [106, -36]], name: 'the mill again' },
];

/** What was measured of trees; the woods are made up. */
const trees = [
  { x: 52, z: 50, height: 11 },
  { x: 77, z: 28, height: 13 },
  { x: 78, z: 44, height: 10 },
  { x: 52, z: 24, height: 12 },
  { x: -168.5, z: 86, height: 8 },
];

/** The whole of it, as `mendMapData` takes it. */
export const mapData = { heights, shores, rivers, lakes, streets, footprints, trees, quays };
