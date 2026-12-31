/**
 * The long house of the staff at the corner of 2. Sokak and 1610. Sokak, which 12. and 13. Lojman share: four storeys of white plaster, faced with travertine at its corners as far as the third, dark
 * window frames with a railing before those that go down to the floor, two stairs in bays of stone, and rows of panels on the southern slopes of a low roof. Older maps still draw the four houses that
 * stood in its place. Nobody goes in.
 * No picture shows its southern front: the windows there are as those of the northern one, a little farther apart.
 * @module
 */
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { onWall, outerWalls } from 'roamwright/geometry/premises/house-ground.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

const STOREY = 3, // metres
  STOREYS = 4,
  SLOPE = 0.27,
  EAVE = 0.9,
  WHITE = 0xe6e5e1,
  STONE = { surface: 'stone', colour: 0xdccfb6, wear: 0.22 },
  PLASTER = { surface: 'render', colour: 0xe8eaec, wear: 0.12 },
  DARK = 0x33363a,
  STEEL = 0x59636b,
  WINDOW = {
    ...{
      every: 3.6,
      width: 1.2,
      sill: 0.35,
      head: 2.45,
      sunk: 0.14,
      panes: [1, 1],
      bar: 0.07,
      frame: DARK,
      room: 'home',
      stain: 0.12,
      ledge: null,
    },
    guard: { upright: true, bars: 9, high: 0.95, thick: 0.016, out: 0.13, colour: 0x1f2224 },
  },
  BROAD = { width: 2, panes: [2, 1], guard: { ...WINDOW.guard, bars: 16 } },
  NARROW = { width: 1.05 },
  // stone as far as the third storey
  FACED = { wall: STONE, upper: { from: 3, wall: PLASTER } },
  // metres from the left end of a wall as it is seen from outside, below nought from its right one
  LOOKS = {
    made: { windows: null, wall: PLASTER, base: null, bands: null },
    faced: { windows: null, ...FACED },
    stair: {
      margin: 0.1,
      windows: { ...WINDOW, width: 0.55, sill: 0.9, head: 2.6, guard: null, room: 'stair', at: [0.55, -0.55] },
      wall: STONE,
    },
    // the northern front from its east end to its west
    northEast: { windows: { ...WINDOW, at: [1, { at: 4.1, ...BROAD }] } },
    byStairEast: { windows: { ...WINDOW, at: [{ at: 1.8, width: 1.4 }] } },
    north: {
      windows: {
        ...WINDOW,
        at: [{ at: 2.8, ...NARROW }, { at: 5.8, ...NARROW }, { at: 8.8, width: 1.4 }, { at: 12.3, ...BROAD }, { at: 16.6, ...BROAD }, { at: 21.2, ...BROAD }, { at: 24.4, width: 1.4 }, { at: 27.8, ...BROAD }], // prettier-ignore
      },
    },
    byStairWest: { windows: { ...WINDOW, at: [{ at: 2.3, width: 1.4 }] } },
    northWest: {
      windows: {
        ...WINDOW,
        at: [
          { at: 1.5, ...BROAD },
          { at: 4.2, ...NARROW },
          { at: 6.4, ...NARROW },
        ],
      },
    },
    // an end: a window at either corner, a slit between them
    west: { windows: { ...WINDOW, at: [1.7, { at: 7.2, width: 0.6, guard: null }, { at: -3.6, ...BROAD }] }, ...FACED },
    east: { windows: { ...WINDOW, at: [{ at: 3.6, ...BROAD }, { at: -7.2, width: 0.6, guard: null }, -1.7] }, ...FACED },
    south: { windows: WINDOW },
    garden: { windows: { ...WINDOW, ...BROAD, every: 4 } },
  };

/** The ground floor, metres. */
export const BLOCK_FLOOR = -40.2;

// Its corners from the north-west one on, eastward first: of each wall from there on what it is, and how far from its left end a rain pipe goes down.
const CORNERS = [
    ['32,-650.28', 'faced'], // the slabs stand a little before the plaster
    ['34.6,-650.28', 'made'],
    ['34.6,-650.2', 'northWest', 3.05],
    ['42.3,-650.2', 'made'],
    ['42.3,-648.7', 'stair'],
    ['44.9,-648.7', 'made'],
    ['44.9,-650.2', 'byStairWest'],
    ['48.7,-650.2', 'made'],
    ['48.7,-648.8', 'north', 4.3],
    ['79,-648.8', 'made'],
    ['79,-650.2', 'byStairEast'],
    ['82.4,-650.2', 'made'],
    ['82.4,-648.7', 'stair'],
    ['85,-648.7', 'made'],
    ['85,-650.2', 'northEast', 2.1],
    ['91.4,-650.2', 'made'],
    ['91.4,-650.28', 'faced'],
    ['95.3,-650.28', 'east', 11.3],
    ['95.3,-630.6', 'garden', 4.45],
    ['74.4,-630.6', 'made'],
    ['74.4,-629.2', 'south'],
    ['50.5,-629.2', 'made'],
    ['50.5,-630.6', 'garden', 7.25],
    ['32,-630.6', 'west', 8.3],
  ],
  POINTS = CORNERS.map(([at]) => readMapLine(at)[0]),
  // what its hipped roof is made of, each wing to its own ridge
  WINGS = [
    [32, 48.7, -650.2, -630.6],
    [79, 95.3, -650.2, -630.6],
    [32, 95.3, -648.8, -630.6],
    [50.5, 74.4, -648.8, -629.2],
  ],
  CHIMNEYS = [[47.6, -641.3], [58.8, -640], [72.4, -640], [80, -641.4]], // prettier-ignore
  TOP = BLOCK_FLOOR + STOREYS * STOREY,
  // The panels as the satellite counts them: from where along an eave, seen from outside, how far up the slope from the wall, and how many.
  PANELS = [
    // the south: the middle, then either side of it, and the two ends
    { from: [50.5, -629.2], to: [74.4, -629.2], rows: [[2.9, 0.1, 19], [5, 1.8, 14], [8, 3.5, 9], [10.1, 5.2, 5]] }, // prettier-ignore
    { from: [74.4, -630.6], to: [95.3, -630.6], rows: [[1, 0.1, 18], [1, 1.8, 16], [1, 3.5, 13], [7, 5.2, 6]] }, // prettier-ignore
    { from: [32, -630.6], to: [50.5, -630.6], rows: [[2.3, 0.1, 13], [4.6, 1.8, 13], [7.4, 3.5, 10], [8.9, 5.2, 4]] }, // prettier-ignore
    { from: [95.3, -630.6], to: [95.3, -650.2], rows: [[2.3, 0.1, 13], [3.5, 1.8, 11], [6, 3.5, 7]] }, // prettier-ignore
    { from: [32, -650.2], to: [32, -630.6], rows: [[4, 0.1, 13], [5.1, 1.8, 11], [7, 3.5, 7]] }, // prettier-ignore
  ];

const wallRow = ([x, z], [toX, toZ]) => {
  const long = Math.hypot(toX - x, toZ - z);
  return { x, z, ax: (toX - x) / long, az: (toZ - z) / long, pick: 0.5 };
};

function blockFittings(groundAt) {
  const under = TOP - SLOPE * EAVE;
  return [
    ...PANELS.map(({ from, to, rows }) => ({
      ...{ ...wallRow(from, to), kind: 'slopePanels', y: TOP, slope: SLOPE },
      rows: rows.map(([along, up, count]) => ({ along, up, count })),
    })),
    ...outerWalls(POINTS).flatMap((wall, i) => {
      const off = CORNERS[i][2];
      if (off === undefined) return [];
      const [x, z] = onWall(wall, off),
        foot = Math.max(BLOCK_FLOOR, groundAt(...onWall(wall, off, 0.3)));
      return [{ x, z, ax: wall.ax, az: wall.az, pick: 0.5, kind: 'rainPipe', colour: 0x2d3a3a, y: foot + 0.04, high: under - foot - 0.1, reach: EAVE - 0.05 }]; // prettier-ignore
    }),
  ];
}

/**
 * @param {number[][]} doors Where its two stairs have their doors, `[x, z]`.
 * @param {(x: number, z: number) => number} groundAt The land as it was made round it: a window that it would bury is none.
 * @returns {object} Its plan, as `closedSquares` takes it.
 */
export const longBlock = (doors, groundAt) => ({
  ...houseBody(
    {
      ...{ points: POINTS, name: '12. ve 13. Lojman', y: BLOCK_FLOOR, colour: WHITE, look: 'made', doors, isInSlope: true },
      storeys: Array.from({ length: STOREYS }, () => STOREY),
      door: { wide: 1.5, high: 2.35, leaves: 2, look: { frame: DARK } },
      fronts: CORNERS.map(([, look], i) => ({ from: POINTS[i], to: POINTS[(i + 1) % POINTS.length], look })),
      roof: {
        ...{ kind: 'pitched', slope: SLOPE, eave: EAVE, surface: 'pantiles', colour: 0xb08468, wear: 0.3 },
        parts: WINGS.map(
          ([x0, x1, z0, z1]) =>
          [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [x - POINTS[0][0], z - POINTS[0][1]]), // prettier-ignore
        ),
        ...{ soffit: { surface: 'paint', colour: STEEL, wear: 0.25 }, gutter: { surface: 'metal', colour: STEEL, wear: 0.3 } },
        chimneys: CHIMNEYS.map(([x, z]) => [x - POINTS[0][0], z - POINTS[0][1]]),
        stack: { wide: 1, deep: 0.8, high: 0.75, surface: 'render', colour: 0xb08468, cap: 0xa06a50, pots: null },
      },
    },
    { looks: LOOKS, groundAt },
  ),
  fittings: blockFittings(groundAt),
});
