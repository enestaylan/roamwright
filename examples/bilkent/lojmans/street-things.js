/**
 * What stands along the staff's streets beside what every road has, where the photographs show it: globes on foot paths, niches for bins, a bus shelter, benches, two kiosks of the
 * transformer, and the pale green rail over the houses that stand lower than the street.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { lookingAt } from 'roamwright/geometry/towns/lane-fittings.js';

const GLOBE = { kind: 'globe', up: 3, colour: 0x24272a, ax: 1, az: 0 };

/** Rows for `buildInSquares`. */
export const STREET_THINGS = [
  { ...GLOBE, globes: 2, x: 88.4, z: -731.4 },
  { ...GLOBE, globes: 2, x: 180.6, z: -803 },
  { ...GLOBE, globes: 2, x: 126.6, z: -741.4 },
  { ...GLOBE, globes: 3, x: 199.4, z: -575.4 },
  ...[
    { kind: 'binNiche', x: 106.4, z: -704.4, to: [106, -698] },
    { kind: 'binNiche', x: 152.4, z: -700.2, to: [152, -694] },
    { kind: 'binNiche', x: 189.6, z: -803.2, to: [184, -796], roofed: true },
    { kind: 'binNiche', x: 232.4, z: -599.6, to: [240, -594] },
    { kind: 'stop', x: 25.2, z: -648.6, to: [20, -652], long: 4, poster: false, paint: [0.02, 0.022, 0.024] },
    { kind: 'postBin', x: 53.8, z: -673.2, to: [55, -678], colour: 0x3f6a4a },
    { kind: 'postBin', x: 111, z: -650.6, to: [116, -652], colour: 0x3f6a4a },
    { kind: 'postBin', x: 208.6, z: -889.6, to: [213, -886], colour: 0x3f6a4a },
    { kind: 'bench', x: 207.4, z: -888, to: [212, -884] },
    { kind: 'bench', x: 112.4, z: -707.6, to: [112, -700] },
    { kind: 'bicycles', x: 198.2, z: -578.6, to: [214, -574] },
    { kind: 'kiosk', x: 124.4, z: -665.6, to: [119, -664] },
    { kind: 'kiosk', x: 128, z: -664.4, to: [124, -660] },
  ].map(lookingAt),
];

/** The rail over the lower houses at the north of the second street, on its wall with a pink coping. */
export const LOWER_RAIL = {
  line: read('142.6,-843.6 180.6,-863.4 200.6,-880.8'),
  ...{ high: 0.9, post: 1.9, wall: { high: 0.42, thick: 0.3, stuff: ['render', 0xc9b3a6, 0.5] } },
};
