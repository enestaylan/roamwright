/**
 * What stands along the staff's streets beside what every road has, where the photographs show it: globes on foot paths, niches for bins, a bus shelter, benches, two kiosks of the
 * transformer, and the pale green rail over the houses that stand lower than the street.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { lookingAt } from 'roamwright/geometry/towns/lane-fittings.js';
import { BIN_SCALE } from '../bins.js';

const GLOBE = { kind: 'globe', up: 3, colour: 0x24272a, ax: 1, az: 0 };

/** Rows for `buildInSquares`. */
export const STREET_THINGS = [
  { ...GLOBE, globes: 2, x: 88.4, z: -731.4 },
  { ...GLOBE, globes: 2, x: 180.6, z: -803 },
  { ...GLOBE, globes: 2, x: 126.6, z: -741.4 },
  { ...GLOBE, globes: 3, x: 191.1, z: -570.6 },
  ...[
    { kind: 'binNiche', x: 106.4, z: -704.4, to: [106, -698] },
    { kind: 'binNiche', x: 152.4, z: -700.2, to: [152, -694] },
    { kind: 'binNiche', x: 189.6, z: -803.2, to: [184, -796], roofed: true },
    { kind: 'binNiche', x: 232.4, z: -599.6, to: [240, -594] },
    { kind: 'stop', x: 25.2, z: -648.6, to: [20, -652], long: 4, poster: false, paint: [0.02, 0.022, 0.024] },
    { kind: 'postBin', scale: BIN_SCALE, x: 53.8, z: -673.2, to: [55, -678], colour: 0x3f6a4a },
    { kind: 'postBin', scale: BIN_SCALE, x: 111, z: -650.6, to: [116, -652], colour: 0x3f6a4a },
    { kind: 'postBin', scale: BIN_SCALE, x: 208.6, z: -889.6, to: [213, -886], colour: 0x3f6a4a },
    { kind: 'bench', x: 207.4, z: -888, to: [212, -884] },
    { kind: 'bench', x: 110.4, z: -705.2, to: [112, -700] },
    { kind: 'bicycles', x: 147.6, z: -574.6, to: [147.6, -566] },
    { kind: 'kiosk', x: 124.4, z: -665.6, to: [119, -664] },
    { kind: 'kiosk', x: 128, z: -664.4, to: [124, -660] },
  ].map(lookingAt),
];

/** The rail over the lower houses at the north of the second street, on its wall with a pink coping. */
export const LOWER_RAIL = {
  line: read('142.6,-843.6 180.6,-863.4 200.6,-880.8'),
  ...{ high: 0.9, post: 1.9, wall: { high: 0.42, thick: 0.3, stuff: ['render', 0xc9b3a6, 0.5] } },
};

/** The bare laths over the walk along the car park and up beside the steps to the hall of music (lojmans/31). */
export const LATH_WALK = {
  line: read('190.4,-785.5 176.8,-785.5 176.7,-774.5'),
  wide: 2,
  high: 2.35,
  colour: 0x37382c,
  lathColour: 0x5a3f33,
};

const RED = 0xb02a2a;
/** The signs of the quarter and of the slope, as the rows of `signs.js`. */
export const QUARTER_SIGNS = [
  // the island where the way to the upper car park leaves the second street
  { at: [146.8, -833], from: [136, -828], kind: 'roadSign', face: ['eitherSide', 'chevrons'], up: 1.75 },
  { at: [150.6, -834], from: [160, -830.6], kind: 'roadSign', face: 'stop', text: 'DUR', up: 2.1 },
  { at: [124.4, -818], from: [120, -808], kind: 'roadSign', face: 'keepRight', up: 1.9 },
  { at: [82.6, -703.4], from: [77, -708], kind: 'wayBoard', wide: 1.2, each: 0.17, foot: 0.35, rows: [{ text: 'Lojmanlar' }, { text: 'Müzik ve Bale Okulu' }] },
  { at: [281.4, -446], from: [284, -436], kind: 'roadSign', face: 'children', up: 2.1 },
  { at: [349.6, -459.6], from: [354, -454], kind: 'wayBoard', wide: 1.3, each: 0.26, foot: 1.75, rows: [{ text: 'ÇIKIŞ', arrow: 'right' }] },
  {
    ...{ at: [348.6, -461.4], from: [354, -454], kind: 'wordPanel', posts: 1, wide: 0.86, foot: 1, rim: RED, ink: RED },
    lines: [{ text: 'SERA' }, { text: 'OTOPARKINA' }, { text: 'GİDER' }],
  },
]; // prettier-ignore
