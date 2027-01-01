/**
 * The terrace between the food court, the bookshop and the promenade. The upper landing lies at the head of the map's fourteen steps.
 * The colours, the landing rail and the lawn fittings follow the two views from the shops and two from the walk. Heights and spacings are estimates.
 * @module
 */
import { turnedAbout } from 'roamwright/math/plane/turned.js';
import { BIN_SCALE } from '../bins.js';

/** All the measurements below follow the north wall, from its western end. */
export const FOOD_SITE = { at: [-88.2, 303.7], turn: -0.0602 };
/** In campus metres. The terrace is six risers below the canteen, fourteen above the shop. */
export const COURT_FLOOR = 15.9,
  SHOP_FLOOR = 13.2,
  STREET = -0.8;

/** The head of the promenade, shared by the terrace and the foot of the art school steps. */
export const UPPER_COURT = COURT_FLOOR + STREET;

const point = turnedAbout(...FOOD_SITE.at, FOOD_SITE.turn),
  [binX, binZ] = point(55.94, 29.12),
  along = Math.cos(FOOD_SITE.turn),
  across = -Math.sin(FOOD_SITE.turn),
  green = 0x455453,
  panels = { surface: 'setts', seed: 5, turn: 0.048, group: 'paving', colour: 0x999a9a, wear: 0.64 },
  concrete = { surface: 'concrete', colour: 0x9c9586, wear: 0.72 },
  lawn = { surface: 'grass', colour: 0x606d3e, wear: 0.34 };

/** Leave a bed for the conifer beside the west cheek and keep the foot level right across the flight. */
export const streetPaving = [
  // before the machines at the long wall, down to the paved way
  {
    outline: [
      [34, -1.7],
      [38.4, -1.7],
      [39.4, -3.2],
      [43.9, -3.2],
      [43.9, -0.9],
      [40.6, -0.1],
      [34, -0.1],
    ],
    y: -0.18,
    surface: 'flags',
    colour: 0xb7b2a8,
    wear: 0.4,
  },
  {
    ...panels,
    outline: [
      [40.5, 0.3],
      [49, 0.3],
      [49, 9.5],
      [43.7, 9.5],
      [43.7, 13.45],
      [40.5, 13.45],
    ],
  },
  {
    ...lawn,
    outline: [
      [40.5, 13.45],
      [43.7, 13.45],
      [43.7, 17.2],
      [40.5, 17.2],
    ],
    edge: { ...concrete, width: 0.12, rise: 0.07 },
  },
];

/** A rail returns from the stair past the drop to the shop. */
export const shopSteps = {
  flight: {
    from: [46.35, 9.5],
    to: [46.35, 17.2],
    width: 5,
    steps: 14,
    landings: [{ after: 7, long: 1.7 }],
    y0: SHOP_FLOOR - COURT_FLOOR,
    y1: STREET,
    surface: 'granite',
    colour: 0x998f8b,
    cheeks: { ...concrete, width: 0.15, rise: 0.09 },
    rail: { high: 1.02, colour: green, bars: 1, thick: 0.06 },
  },
  lip: {
    ...concrete,
    foundation: true,
    outline: [
      [40.5, 17.2],
      [40.5, 17.54],
      [43.91, 17.54],
      [43.91, 17.2],
    ],
    open: [
      [40.5, 17.4],
      [42, 17.54],
      [43.91, 17.4],
    ],
    y: STREET,
    thick: 2.1,
    rail: { high: 1.02, colour: green, hand: green },
  },
};

/** Leave the pole line and the passage from the steps on one level. The raised lawn has a worn concrete edge. */
export const terrace = [
  {
    ...panels,
    y: STREET,
    outline: [
      [40.5, 17.54],
      [43.91, 17.54],
      [43.91, 17.2],
      [51, 17.2],
      [51, 45],
      [41.6, 45],
      [41.6, 44.9],
      [38.6, 44.9],
      [38.6, 39],
      [41.6, 39],
      [41.6, 22.4],
      [38, 22.4],
      [38, 17.8],
      [40.5, 17.8],
    ],
  },
  {
    ...lawn,
    y: STREET + 0.55,
    outline: [
      [51, 22.5],
      [55.4, 22.5],
      [56.8, 30.1],
      [56.7, 30.43],
      [51.25, 34.7],
      [51, 34.72],
    ],
    edge: { ...concrete, width: 0.18, rise: 0.05, nose: 0.023 },
  },
];

// The two ranks at the ends leave a clear approach to the entrance and a gap opposite the middle rail.
const tables = [
  [49.08, 19.3, 0.04],
  [49.15, 22.53, 0.21],
  [49, 25.76, -0.12],
  [49.14, 29.02, 0.08],
  [49, 32.78, 0.15],
  [49.09, 36.06, -0.06],
  [49.15, 39.33, 0.3],
  [49.04, 42.64, 0.1],
  [42.25, 20.18, -0.14],
  [42.52, 40.63, 0.21],
  [42.88, 43.82, 0.08],
  [45.91, 41.98, -0.23],
];

/** Vented crimson cloth, on white-painted ribs. */
export const shades = [
  {
    places: tables,
    y: STREET,
    reach: 1.57,
    sides: 8,
    height: 2.34,
    rise: 0.49,
    vented: true,
    colours: [0xb72d44, 0xb82f49, 0xad293e],
    pole: 'metal',
    poleColour: 0xebe9df,
  },
];

// One square table just west of each weighted foot. The seats face one another across it.
const places = tables.map(([x, z, turn]) => [x - 0.78, z, turn * 0.33]);
/** Some tables still have a cup or a tray on them. */
export const outsideTables = [
  { thing: 'footTable', y: STREET, top: 0xe1dbcd, metal: 0xbcb8ae, round: false, wide: 0.78, places },
  ...[0xe3dccb, 0x383838].map((shell, side) => ({
    thing: 'shellChair',
    y: STREET,
    shell,
    places: places.map(([x, z, turn], i) => {
      const beyond = (i + side) % 2;
      return [x + 0.06 * (((i + side) % 3) - 1), z + (beyond ? 0.83 : -0.8), (beyond ? Math.PI : 0) + turn * 2 + 0.08 * ((i % 3) - 1)];
    }),
  })),
  {
    thing: 'teaGlass',
    y: STREET + 0.74,
    places: [
      [48.22, 19.48, 0],
      [48.45, 25.55, 1],
      [48.16, 32.82, 0],
      [41.7, 40.9, 0],
    ],
  },
  { thing: 'usedTray', y: STREET + 0.74, places: [[48.41, 36.06, 0.1]] },
  { thing: 'dayPack', y: STREET, color: 0x23252a, places: [[47.53, 33.61, 0.6]] },
];

/** Facing the walk across the grass. Small white concrete balls keep cars off the pavement below. */
export const TERRACE_FITTINGS = [
  ...[1.36, 2.84, 4.32, 5.8, 7.28].map(z => {
    const [x, north] = point(44.31, z);
    return { kind: 'bollard', form: 'ball', x, z: north, ax: along, az: across, colour: 0xe5e1d4, wide: 0.39, high: 0.43 };
  }),
  ...[
    [52.18, 33.07],
    [54.03, 31.68],
    [55.89, 30.14],
  ].map(([u, v]) => {
    const [x, z] = point(u, v);
    return { kind: 'floodlight', lamps: 2, spread: 0.33, wide: 0.38, lean: 0.47, x, z, ax: Math.cos(0.72), az: -Math.sin(0.72) };
  }),
  { kind: 'postBin', scale: BIN_SCALE, colour: 0x252928, ax: along, az: across, x: binX, z: binZ },
];

/** An upright conifer between the rail and the shop windows, and shrubs at the ends of the lawn. */
export const TERRACE_PLANTS = [
  ['standingJuniper', 42.18, 15.62, 0.82, 0.4, 1.35],
  ['privet', 52.37, 23.82, 0.94, 0.23, 1],
  ['privet', 54.5, 25.12, 0.78, 0.74, 1],
  ['privet', 52.69, 30.32, 0.82, 0.58, 1],
].map(([name, u, v, size, form, r]) => {
  const [x, z] = point(u, v);
  return { name, x, z, size, form, r };
});
