/**
 * The two gardens, from the view over the precinct and the views along each path. In the west the long beds are square
 * to the walk from the bus stops. In the east the cypresses frame a view back across the drive towards the gallery.
 * @module
 */
import { curvedLine } from 'roamwright/math/plane/curve.js';
import { insetPolygon } from 'roamwright/math/plane/polygon.js';
import {
  BAND,
  BANDS,
  BEDS,
  BLOOM,
  FLAGS,
  HEDGE,
  LIMESTONE,
  RIM,
  STONES,
  TOMB,
  TOMB_WALK,
  TOMB_WALK_FROM,
  UNDER,
  WALK,
} from '../data/mosque-garden.js';
import { acrossBeds, garden, rise } from './site.js';

const BANKS = BEDS.map(([up, length]) => ({ up, length, start: 1.9 })),
  ROOF = insetPolygon(TOMB, 0.75);

/** Paving, planting, lights and stonework in the frame of the mosque. */
export const gardens = {
  ways: [
    { ...WALK, width: 2.65, line: [garden(0, -1), garden(0, 103)] },
    { ...WALK, width: 2.45, line: [garden(14, 12.5), garden(27, 96)] },
    { ...WALK, width: 2.85, line: curvedLine([[-28.8, 81.4], [-23, 78], [-11, 72.4], [0, 70], [14, 69.2], [24.6, 71.2], [30.7, 74.2], [36.2, 76.5], [40.8, 79.2], [44.5, 82.9], [47.3, 87.8], [49.2, 94.5]].map(([u,v]) => garden(u,v))) }, // prettier-ignore
    // The dark joints of the slab walk stop at the grass.
    { ...FLAGS, width: 5.2, line: [[TOMB_WALK_FROM, TOMB_WALK], [81, TOMB_WALK]] }, // prettier-ignore
    ...Array.from({ length: 10 }, (_, i) => {
      const x = TOMB_WALK_FROM + 1.4 + 2.6 * i;
      return { ...BAND, width: 0.24, line: [[x, TOMB_WALK - 2.56], [x, TOMB_WALK + 2.56]] }; // prettier-ignore
    }),
    { surface: 'soil', colour: 0x705d43, wear: 0.4, width: 0.84, line: [[57, TOMB_WALK], [76.2, TOMB_WALK]] }, // prettier-ignore
  ],
  aprons: [
    { ...FLAGS, outline: TOMB },
    ...BANDS.map(([[x, z], [u, v]]) => ({
      ...BAND,
      follows: true,
      outline: x === u ? [[x - 0.12, z], [x - 0.12, v], [x + 0.12, v], [x + 0.12, z]] : [[x, z - 0.12], [x, z + 0.12], [u, z + 0.12], [u, z - 0.12]], // prettier-ignore
    })),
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
      line: [[82.3, TOMB_WALK + side * 4.57], [85.7, TOMB_WALK + side * 4.57]], // prettier-ignore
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
    { thing: 'plinth', wide: 2.85, deep: 3.7, high: 0.16, foot: 0.045, ease: 0.012, of: 'stone', color: 0xd5cfc0, places: STONES },
    // brass letters on the slab, to be read from the walk (around/90); the dates under them cannot be read there
    {
      thing: 'floorName',
      text: 'PROF. DR.\nİHSAN DOĞRAMACI',
      high: 0.115,
      out: 0.014,
      stroke: 0.17,
      lead: 1.75,
      of: 'polished',
      color: 0xa8842f,
      y: 0.16,
      places: STONES.map(([x, z]) => [x + 0.05, z, -Math.PI / 2]),
    },
    { ...BLOOM, y: 0.16, places: STONES.map(([x, z]) => [x - 0.92, z]) },
    ...[59.4, 64.2, 69, 73.8].map((x, i) => ({
      ...HEDGE,
      wide: 4.77,
      deep: 0.72,
      high: 0.39 + (i % 2) * 0.04,
      leaf: 0x526434,
      places: [[x, TOMB_WALK]],
    })),
    // the southern ones follow the fall of the lane
    ...[
      [54.6, 0],
      [63, 0.035],
      [74.4, -0.03],
      [80, -0.07],
    ].flatMap(([x, y]) => [
      { thing: 'pathLamp', high: 0.52, places: [[x, TOMB_WALK - 7.1]] },
      { thing: 'pathLamp', high: 0.52, y, places: [[x, TOMB_WALK + 7.1]] },
    ]),
    ...BANKS.flatMap(({ up, length, start }, i) => {
      const parts = Math.ceil(length / 2.4), // a clipped bush has so many leaves and no more: a short piece is dense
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
    places: [TOMB_WALK - 6, TOMB_WALK + 6].map(z => [55.4 + 2.35 * i, z]),
  })),
  {
    kind: 'plum',
    size: 0.8,
    places: [garden(-4.4, 13), garden(-5.6, 28), garden(-4.9, 50), garden(-4.2, 80), [57.5, -60.3], [73.7, -61.5]],
  },
  { kind: 'maple', size: 0.53, places: [garden(-9, 18), garden(-10.6, 23), garden(-8.4, 37), garden(-11.5, 57), garden(-8, 62)] },
  { kind: 'cypress', size: 0.58, places: [garden(-11, 30), garden(-12, 39), garden(-16, 47), garden(-8, 54), garden(-14, 64)] },
  // The dense stand on the boulevard side stops short of the paved yard by the washing wing.
  { kind: 'blackPine', size: 0.76, places: [[-11,21], [-4,24], [2,19], [11,19], [20,13], [24,6], [22,-2], [32,-7], [41,-9], [-18,10], [-20,2]] }, // prettier-ignore
  { kind: 'blackPine', size: 1.05, places: [[-13,29], [-1,32], [9,26], [17,22], [27,15], [31,3], [40,-4], [53,-6], [-26,10], [-30,4]] }, // prettier-ignore
  { kind: 'maple', size: 0.74, places: [[-19,-6], [-17,17], [5,28], [17,9], [29,-1], [36,-1], [47,-5]] }, // prettier-ignore
  {
    kind: 'blackPine',
    size: 0.82,
    places: [garden(-14, 34), garden(-11, 45), garden(-15, 59), garden(-10, 82), garden(29, 46), garden(31, 59)],
  },
];
