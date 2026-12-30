/**
 * The two gardens, from the view over the precinct and the views along each path. In the west the long beds are square
 * to the walk from the bus stops. In the east the cypresses frame a view back across the drive towards the gallery.
 * @module
 */
import { curvedLine } from 'roamwright/math/plane/curve.js';
import { insetPolygon } from 'roamwright/math/plane/polygon.js';
import { acrossBeds, garden, rise } from './site.js';

const FLAGS = { surface: 'flags', colour: 0xdedbd0, wear: 0.16, seed: 2 },
  BAND = { surface: 'granite', colour: 0x66666a, wear: 0.2 },
  WALK = { surface: 'setts', colour: 0xb4a59e, wear: 0.35, seed: 3, follows: true },
  LIMESTONE = { surface: 'mottledTravertine', colour: 0xe4e3d7, wear: 0.23 },
  HEDGE = { thing: 'clippedBush', shape: 'box', stem: 0, long: 0.065, shaggy: 0.17, high: 0.42, deep: 1.58, leaf: 0x688036 },
  // The beds lengthen up the hill, with a break for the curved cross walk.
  BEDS = [[27, 5.8], [36, 7.4], [45, 8.4], [54, 10.1], [62, 11.4], [76, 13.6], [84, 15.2]], // prettier-ignore
  BANKS = BEDS.map(([up, length]) => ({ up, length, start: 1.9 })),
  // The founder's tomb faces down the long path. Only the family stones and flowers are shown.
  TOMB = [[78.5, -43.3], [78.5, -38.7], [81.7, -35.5], [86.3, -35.5], [89.5, -38.7], [89.5, -43.3], [86.3, -46.5], [81.7, -46.5]], // prettier-ignore
  ROOF = insetPolygon(TOMB, 0.75),
  UNDER = 4.2,
  RIM = 3.34,
  BLOOM = { thing: 'grassTufts', count: 42, wide: 0.5, deep: 0.68, high: 0.23, flowers: 0.93, flower: [0xb22d23, 0xd8392a, 0x97231e], petal: 0.058, grass: [0x607136, 0x849343] },
  STONES = [[84, -42.05], [84, -39.95]]; // prettier-ignore

/** Paving, planting, lights and stonework in the frame of the mosque. */
export const gardens = {
  ways: [
    { ...WALK, width: 2.65, line: [garden(0, -1), garden(0, 103)] },
    { ...WALK, width: 2.45, line: [garden(14, 12.5), garden(27, 96)] },
    { ...WALK, width: 2.85, line: curvedLine([[-23, 78], [-11, 72.4], [0, 70], [14, 69.2], [24, 70], [37, 74.6], [55, 83]].map(([u,v]) => garden(u,v))) }, // prettier-ignore
    // The dark joints of the slab walk stop at the grass.
    { ...FLAGS, width: 5.2, line: [[47, -41], [81, -41]] }, // prettier-ignore
    ...Array.from({ length: 10 }, (_, i) => {
      const x = 50.2 + 2.92 * i;
      return { ...BAND, width: 0.24, line: [[x, -43.56], [x, -38.44]] }; // prettier-ignore
    }),
    { surface: 'soil', colour: 0x705d43, wear: 0.4, width: 0.84, line: [[52, -41], [75.2, -41]] }, // prettier-ignore
  ],
  aprons: [
    { ...FLAGS, outline: TOMB },
    // The west walk is laid in long rectangles. These bands go on top of the plain apron.
    ...Array.from({ length: 9 }, (_, i) => {
      const z = -50.6 + 2.9 * i;
      return { ...BAND, follows: true, outline: [[-24,z], [-24,z+0.17], [-14.05,z+0.17], [-14.05,z]] }; // prettier-ignore
    }),
  ],
  walls: [
    ...BANKS.map(({ up, length, start }) => ({
      line: [garden(start, up), garden(start + length, up)],
      y: rise(up),
      high: 0.32,
      thick: 0.36,
      ...LIMESTONE,
      cap: { high: 0.065, out: 0.022, ...FLAGS },
    })),
    // The two stone cheeks carry the octagonal canopy. Its centre is open to the walk.
    ...[-1, 1].map(side => ({
      line: [[82.3, -41 + side * 4.57], [85.7, -41 + side * 4.57]], // prettier-ignore
      thick: 0.34,
      high: RIM,
      ...LIMESTONE,
      cap: null,
    })),
  ],
  porches: [{ outline: ROOF, under: UNDER, thick: 0.38, ...LIMESTONE }],
  // Concentric slats under the rim step down toward the lawn.
  eaves: Array.from({ length: 5 }, (_, i) => ({
    line: insetPolygon(ROOF, 1.45 - i * 0.29),
    closed: true,
    out: 0.21,
    y: RIM + (4 - i) * 0.065,
    thick: UNDER - RIM - (4 - i) * 0.065 + 0.01,
    fall: 0,
    ribs: null,
    surface: 'metal',
    colour: 0x827866,
    under: { surface: 'metal', colour: 0x9d9483 },
  })),
  things: [
    { thing: 'plinth', wide: 2.85, deep: 1.6, high: 0.16, foot: 0.045, ease: 0.012, of: 'stone', color: 0xd5cfc0, places: STONES },
    { ...BLOOM, y: 0.16, places: STONES.map(([x, z]) => [x - 0.92, z]) },
    ...[54.9, 60.7, 66.5, 72.3].map((x, i) => ({
      ...HEDGE,
      wide: 5.77,
      deep: 0.72,
      high: 0.39 + (i % 2) * 0.04,
      leaf: 0x526434,
      places: [[x, -41]],
    })),
    {
      thing: 'pathLamp',
      high: 0.52,
      places: [51, 62.5, 74.4, 80].flatMap(x => [
        [x, -48.1],
        [x, -33.9],
      ]),
    },
    ...BANKS.flatMap(({ up, length, start }, i) => {
      const parts = Math.ceil(length / 10),
        wide = length / parts;
      return [
        {
          ...HEDGE,
          wide,
          y: rise(up - 1.12) - 0.04,
          leaf: [0x778937, 0x526c32, 0x667634][i % 3],
          places: Array.from({ length: parts }, (_, j) => [...garden(start + (j + 0.5) * wide, up - 1.12), acrossBeds]),
        },
        { thing: 'pathLamp', high: 0.68, y: rise(up), places: [garden(-2.27, up)] },
      ];
    }),
  ],
};

/** Trees shared by the campus and the single building view. One group per size and form. */
export const trees = [
  { kind: 'ash', size: 0.57, places: [[-5.65, -34], [5.65, -43.2]] }, // prettier-ignore
  { kind: 'ash', size: 0.52, places: [[5.65, -34], [-5.65, -43.2]] }, // prettier-ignore
  ...Array.from({ length: 10 }, (_, i) => ({
    kind: 'cypress',
    size: [0.215, 0.23, 0.21, 0.224][i % 4],
    places: [[51.4 + 2.8*i, -47], [51.4 + 2.8*i, -35]], // prettier-ignore
  })),
  { kind: 'plum', size: 0.8, places: [garden(-4.4, 13), garden(-5.6, 28), garden(-4.9, 50), garden(-4.2, 80), [60, -50.8], [73, -31.5]] },
  { kind: 'maple', size: 0.53, places: [garden(-9, 18), garden(-10.6, 23), garden(-8.4, 37), garden(-11.5, 57), garden(-8, 62)] },
  { kind: 'cypress', size: 0.58, places: [garden(-11, 30), garden(-12, 39), garden(-16, 47), garden(-8, 54), garden(-14, 64)] },
  // The dense stand on the boulevard side stops short of the paved yard by the washing wing.
  { kind: 'blackPine', size: 0.76, places: [[-11,21], [-4,24], [2,19], [11,19], [20,13], [24,6], [22,-2], [32,-7], [39,-15], [-18,10], [-20,2]] }, // prettier-ignore
  { kind: 'blackPine', size: 1.05, places: [[-13,29], [-1,32], [9,26], [17,22], [27,15], [31,3], [40,-4], [50,-13], [-26,10], [-30,4]] }, // prettier-ignore
  { kind: 'maple', size: 0.74, places: [[-19,-6], [-17,17], [5,28], [17,9], [29,-1], [33,-15], [44,-10]] }, // prettier-ignore
  {
    kind: 'blackPine',
    size: 0.82,
    places: [garden(-14, 34), garden(-11, 45), garden(-15, 59), garden(-10, 82), garden(29, 46), garden(31, 59)],
  },
];
