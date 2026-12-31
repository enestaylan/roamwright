/**
 * The monument on the island inside the main gate (road/44, and road/73 from above): a ring of pale slabs with dark bands, a lawn, and on it a terrace of pale stone whose steps go down towards the
 * gate on both sides of a bed. On a white slab stand a great draped mass of bronze and before it a man in a long coat. What the photograph does not show, the far side, is as the near one.
 * Metres; `[u0, u1, v0, v1]` along the way the man looks and across it, from the middle of the island.
 * @module
 */

/** Its middle, how high the land lies there, and the way the man looks: radians from south towards east. */
export const GATE_CIRCLE = { x: 392.6, z: -1258.3, y: -93.05, yaw: 2.0864 };

/** The walk round the lawn, for `ringWalk`: about fourteen bands, judged from the photograph and from above. */
export const RING = { outer: 12.2, inner: 10, bands: 14, wide: 1.3, from: 0.2 };

const PALE = { surface: 'flags', colour: 0xd2c7b2, wear: 0.4, seed: 60, group: 'paving' },
  WHITE = { surface: 'granite', colour: 0xe2dfd8, wear: 0.3, group: 'paving' },
  BED = { surface: 'grass', colour: 0x76824c, wear: 0.15, seed: 4 }; // against the paving beside it (road/44)
/** The wedge of lawn between the two roads by the circle, as short and green as the circle's own, round its clipped mound (road/44). */
export const WEDGE = {
  ...BED,
  line: '404.6,-1274 411.2,-1277.4 419.5,-1279.9 428,-1283.2 437,-1287 446.3,-1291 458.6,-1294 461.8,-1296.7 465,-1293 455.5,-1284 449.7,-1281 441.5,-1276.3 433.3,-1271.5 425,-1266.5 416.2,-1260.4 412.9,-1259.6 410.3,-1263.5 407.5,-1269.6',
};

/** What is raised there, the later over the earlier; `up` in metres over the land. */
export const RAISED = [
  { box: [5.6, 9.6, -5.3, 4.8], up: 0.15, ...PALE },
  { box: [5.6, 9.2, -5.3, 4.8], up: 0.3, ...PALE },
  { box: [4.3, 5.9, -5.3, 4.8], up: 0.46, ...PALE },
  { box: [4.3, 5.58, -5.3, 4.8], up: 0.62, ...PALE },
  { box: [4.3, 5.26, -5.3, 4.8], up: 0.78, ...PALE },
  { box: [4.3, 4.94, -5.3, 4.8], up: 0.94, ...PALE },
  { box: [-6.8, 4.62, -5.3, 4.8], up: 1.1, ...PALE },
  // the bed between the two flights, within its cheeks of stone
  { box: [3.9, 5.1, -2.1, 2.1], up: 1.14, ...PALE },
  { box: [5.1, 6.1, -2.1, 2.1], up: 0.72, ...PALE },
  { box: [4.15, 5.1, -1.85, 1.85], up: 1.02, ...BED },
  { box: [5.1, 5.85, -1.85, 1.85], up: 0.62, ...BED },
  { box: [-5.6, 2.25, -4.2, 3.6], up: 1.6, ...WHITE },
];
/** How high the white slab lies over the land, metres. */
export const SLAB = 1.6;

/** The four short lamps on the lawn, `[u, v]`. */
export const LAMPS = [[7.4, 6.2], [7.4, -6.4], [-5.5, 7.6], [-5.5, -7.8]]; // prettier-ignore

const BRONZE = { colour: 0x4d5148, film: 0x5f6f64, dirt: 0x1d1e1b, bright: 0x7b7760, metal: 0.16, rough: 0.55, grain: 0.09 };

/** The draped mass and the block it all stands on, for `facetedCast`: x to the man's left, y up, z the way he looks. */
export const DRAPERY = {
  seed: 12,
  masses: [
    { line: [[0, 0, -1.9, 3.6, 3.2], [0, 0.48, -1.9, 3.55, 3.15]], broad: [1, 0, 0], sides: 4, rough: 0 },
    // two trunks, a broad one behind and one under the front of the cloth
    { line: [[-1.1, 0.4, -4, 0.75, 0.6], [-1, 2.4, -3.9, 0.85, 0.7], [-0.6, 4.7, -3.5, 1.4, 0.9]] },
    { line: [[0.9, 0.4, -2.4, 0.8, 0.55], [0.8, 2.3, -2.5, 0.75, 0.6], [0.5, 4.5, -2.7, 1.3, 0.9]] },
    // the cloth over them, highest behind, running out to a point over the man
    { line: [[0, 4.6, -5.5, 1.7, 0.35], [0, 5.8, -4.5, 2.9, 0.7], [0, 6.3, -3.2, 3.1, 0.55], [0, 5.6, -1.9, 2.5, 0.5], [0.1, 4.6, -1.1, 1.6, 0.36], [0.2, 3.7, -0.7, 0.7, 0.18]], sides: 9, rough: 0.24 },
    // and its folds, hanging before and at both sides
    { line: [[-1.3, 4.7, -2, 1, 0.34], [-1.4, 3, -1.7, 1.15, 0.36], [-1.2, 1.3, -1.8, 0.85, 0.3], [-1, 0.4, -1.9, 0.5, 0.25]] },
    { line: [[1.8, 5, -3, 0.9, 0.36], [2, 3.4, -2.9, 1, 0.36], [1.8, 1.8, -2.9, 0.6, 0.28]] },
    { line: [[0, 4.8, -5, 1.6, 0.34], [0.1, 2.6, -5, 1.35, 0.36], [0, 0.4, -4.9, 1.1, 0.3]] },
  ],
}; // prettier-ignore

/** The mass as `createStatue` takes it, but for its figure. */
export const CLOTH = { stuff: BRONZE, tall: 7, age: 0.6, seed: 9 };

/** The man before it: in a long coat, open over his suit, his hands together before him. */
export const HERALD = {
  person: {
    ...{ seed: 11, age: 60, size: 1, build: 1.06, hairStyle: 'receding' },
    wears: [
      { cut: 'shoes' },
      { cut: 'trousers', wide: 1.12, folds: 0.35 },
      { cut: 'buttoned shirt', open: false },
      { cut: 'tie' },
      { cut: 'long coat', hem: 0.42, folds: 0.35, open: [[1.45, 0.06], [1.1, 0.05], [0.8, 0.08], [0.44, 0.12]] }, // prettier-ignore
    ],
  },
  ...{ rests: 'before', stuff: BRONZE, tall: 4.1, age: 0.6, seed: 4 },
};
/** Where he stands, `[u, v, metres over the slab]`. */
export const HERALD_AT = [0.55, -0.3, 0.5];
