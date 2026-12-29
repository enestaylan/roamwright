/**
 * The kinds of shrub `geometry/plants/plant-shrub.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * ```js
 * const kinds = Object.keys(SHRUBS);
 * ```
 *
 * @level whole
 * @need which bushes there are, or a bush of my own
 * @module
 */
const hues = (...list) => Object.freeze(list),
  kind = numbers =>
    Object.freeze({
      spray: 3,
      order: 1,
      lengths: 1,
      droop: 0.15,
      fold: 0.15,
      zigzag: 0,
      dead: 0,
      heart: 60,
      core: 0,
      sprays: 0,
      sparse: false,
      tint: 0.6,
      ragged: 0.2,
      shorn: 0,
      ...numbers,
    });

/**
 * The kinds, by name; metres and sRGB colours. The sizes of sage, saltbush and heather are from published measurements, all others
 * estimates. To each:
 * - `crown`: [half-breadth, height, half-depth]; `build`: `dome`, `box` (a length of hedge) or `whips` (twigs that rise side by
 *   side from the root); `lift`: how high the crown's foot stands, as a share of its height; `ragged`: how uneven its outline is;
 * - `stems` from the root; `girth` of one; `wood`: the colours of the old and the young; `dead`: the share of twigs bare and pale;
 * - `boughs`: how many ends the stems divide into; `spray`: the twigs at the end of each and `twig` their length; `zigzag`: how
 *   sharply a twig turns at each joint, radians; `spines`: metres;
 * - `leaf`: [length, half-width], `leaves` on a twig, `order` of them at a joint, `greens`, `droop`, `fold`; `cluster`: the length
 *   of what the shader draws a crown's mass of, where the leaves are too small to be told apart (else the leaf's own);
 * - `shorn`: 0 to 1, how close the shears keep its sprays to its outline; `tint`: how much of a leaf's colour the plant's place tints;
 * - `core`: how far out, as a share of the crown, it is closed by its own shade, and `sprays`: how many sprays of leaf lie over that
 *   dark (`rendering/plants/plant-material.js` draws the leaves of both); `heart`: in a crown with no core, how many small sprays are within;
 *   `sparse`: whether its leaves are too few to make sprays far off; `bloom`: { share of the twigs, petals, length, width, colour };
 *   `litter`: how many dead leaves lie at its foot; `drift`: the colour of the sand blown up on its lee;
 * - `cords`, in place of boughs and sprays, for shoots clothed in leaves too small to be told apart: { coat: the sprays that close the
 *   crown, coatBloom: how much of one is flowers at the most, branches: how many cover it, along: the shoots on each, long: a branch,
 *   shoot: a shoot, width: half of it, spread: how far shoots stand off their branch, rise: how upright the branches, inFlower: the
 *   share of them }. Its `bloom` without petals clothes the end of a shoot; with them, flowers sit at the shoot's foot.
 */
export const SHRUBS = Object.freeze({
  // arching canes of coarse, toothed leaf in threes over their own dead wood
  bramble: kind({
    crown: [1.0, 1.15, 1.0],
    build: 'dome',
    lift: 0.05,
    ragged: 0.34,
    stems: 9,
    girth: 0.0075,
    wood: hues(0x5f4b3d, 0x6b5747),
    boughs: 84,
    twig: 0.34,
    leaf: [0.074, 0.02],
    leaves: 8,
    greens: hues(0x515f38, 0x5e6b40, 0x475634, 0x737849, 0x776d45),
    droop: 0.3,
    bloom: { share: 0.12, petals: 5, length: 0.012, width: 0.007, colour: 0xe9dfe0 },
    dead: 0.08,
    litter: 14,
    core: 0.5,
    sprays: 120,
  }),
  // a field hedge's length: hawthorn and its like, laid and cut back, small dark leaves close on dense grey wood
  hedge: kind({
    crown: [1.45, 1.42, 0.55],
    build: 'box',
    lift: 0.04,
    ragged: 0.2,
    stems: 9,
    girth: 0.013,
    wood: hues(0x5f574a, 0x6e6250),
    boughs: 118,
    twig: 0.27,
    leaf: [0.056, 0.017],
    leaves: 7,
    greens: hues(0x4d6630, 0x5b7436, 0x42592d, 0x6b7d3c, 0x57703a),
    dead: 0.05,
    litter: 18,
    core: 0.56,
    sprays: 330,
  }),
  // a round leafy bush of the wood's edge
  thicket: kind({
    crown: [0.92, 1.05, 0.92],
    build: 'dome',
    lift: 0.03,
    ragged: 0.22,
    stems: 8,
    girth: 0.0095,
    wood: hues(0x5b4b3a, 0x705c44),
    boughs: 92,
    twig: 0.25,
    leaf: [0.062, 0.017],
    leaves: 8,
    greens: hues(0x57653b, 0x647144, 0x4b5b37, 0x70794c),
    dead: 0.04,
    litter: 10,
    core: 0.52,
    sprays: 120,
  }),
  // the dry hills' cushion of grey forking thorns, with little leaf
  thorn: kind({
    crown: [0.62, 0.5, 0.62],
    build: 'dome',
    lift: 0.02,
    ragged: 0.2,
    stems: 11,
    girth: 0.009,
    wood: hues(0x7b6d59, 0x9c8f78),
    boughs: 78,
    twig: 0.17,
    zigzag: 0.62,
    spines: 0.024,
    leaf: [0.017, 0.0048],
    leaves: 6,
    greens: hues(0x8e9273, 0x83885f, 0x989a7c, 0x7f8663, 0x9a9266),
    heart: 12,
    dead: 0.26,
    litter: 10,
    drift: 0xb39b72,
    core: 0,
    sparse: true,
  }),
  // wormwood and sage: soft silver leaf on many upright shoots
  sage: kind({
    crown: [0.4, 0.37, 0.4],
    build: 'dome',
    lift: 0.04,
    ragged: 0.24,
    stems: 10,
    girth: 0.0055,
    wood: hues(0x6f6252, 0x8a8068),
    boughs: 66,
    twig: 0.12,
    leaf: [0.024, 0.005],
    leaves: 11,
    greens: hues(0x9aa38a, 0xa9b098, 0x8b957c, 0xb0b196),
    heart: 52,
    dead: 0.12,
    litter: 6,
    drift: 0xb39b72,
    core: 0,
  }),
  // saltbush: a pale, dense, leathery mound
  saltbush: kind({
    crown: [0.95, 1.1, 0.95],
    build: 'dome',
    lift: 0.02,
    ragged: 0.3,
    stems: 10,
    girth: 0.011,
    wood: hues(0x857762, 0x9c9078),
    boughs: 84,
    twig: 0.26,
    leaf: [0.038, 0.0118],
    leaves: 10,
    greens: hues(0xa3a688, 0x949a7c, 0xb1b093, 0x9c9a72),
    heart: 90,
    dead: 0.1,
    litter: 8,
    drift: 0xb39b72,
    core: 0,
  }),
  // broom: green whips with hardly a leaf, yellow in flower
  broom: kind({
    crown: [0.62, 1.25, 0.62],
    build: 'whips',
    lift: 0,
    stems: 13,
    girth: 0.009,
    wood: hues(0x6a5f45, 0x6f8140),
    boughs: 110,
    twig: 0.42,
    leaf: [0.012, 0.003],
    leaves: 4,
    greens: hues(0x65764a, 0x738353, 0x58693f),
    heart: 0,
    bloom: { share: 0.4, petals: 2, length: 0.016, width: 0.009, colour: 0xe3b81c },
    dead: 0.08,
    litter: 5,
    core: 0,
    sparse: true,
  }),
  // heather: low wiry shoots close together, square with tiny leaves in pairs, each ending in a one-sided spike of small bells
  heather: kind({
    crown: [0.6, 0.48, 0.6],
    build: 'whips',
    lift: 0,
    ragged: 0.3,
    stems: 12,
    girth: 0.003,
    wood: hues(0x5a4636, 0x6a5a40),
    leaf: [0.004, 0.0013],
    cluster: 0.009,
    greens: hues(0x57603a, 0x666b40, 0x64553a, 0x4d5735),
    bloom: { colour: 0x86607a },
    litter: 4,
    core: 0.58,
    cords: {
      coat: 190,
      coatBloom: 0.75,
      branches: 190,
      along: 7,
      long: 0.2,
      shoot: 0.08,
      width: 0.0036,
      spread: 0.5,
      rise: 1.2,
      inFlower: 0.6,
    },
  }),
  // gorse: a dense dark cushion that is all spines, bright with yellow flowers
  gorse: kind({
    crown: [0.72, 0.85, 0.72],
    build: 'dome',
    lift: 0.02,
    ragged: 0.3,
    stems: 9,
    girth: 0.01,
    wood: hues(0x5f5140, 0x6b6a40),
    leaf: [0.021, 0.0013],
    cluster: 0.013,
    greens: hues(0x4d6035, 0x5a6b3c, 0x475a31, 0x6a7044),
    bloom: { petals: 3, length: 0.015, width: 0.0075, colour: 0xcf9f1c },
    litter: 5,
    core: 0.66,
    cords: {
      coat: 210,
      coatBloom: 0.62,
      branches: 160,
      along: 11,
      long: 0.3,
      shoot: 0.075,
      width: 0.0034,
      spread: 1.1,
      rise: 0.5,
      inFlower: 0.42,
    },
  }),
  // a garden's round bush, a metre across; its place gives it its whole colour, as it does the two below
  bush: kind({
    crown: [0.5, 0.86, 0.5],
    build: 'dome',
    lift: 0.03,
    ragged: 0.24,
    stems: 7,
    girth: 0.009,
    wood: hues(0x5b4b3a, 0x705c44),
    boughs: 38,
    twig: 0.16,
    leaf: [0.045, 0.014],
    leaves: 7,
    greens: hues(0xe8efe0, 0xf4f4e4, 0xd8e4d4, 0xffffe6),
    tint: 1,
    litter: 5,
    core: 0.55,
    sprays: 96,
  }),
  // a low border clipped square, 2.3 times as long as it is broad: tiny leaves close all over, here and there a shoot the shears missed
  clipped: kind({
    crown: [1.15, 1, 0.5],
    build: 'box',
    lift: 0.02,
    ragged: 0.07,
    stems: 9,
    girth: 0.008,
    wood: hues(0x5f574a, 0x6e6250),
    boughs: 26,
    twig: 0.11,
    leaf: [0.026, 0.0085],
    leaves: 6,
    cluster: 0.03,
    greens: hues(0xe6ecdc, 0xf2f4e0, 0xdae6d6, 0xfaf8dc),
    tint: 1,
    core: 0.94,
    sprays: 520,
    shorn: 1,
  }),
  // a young thuja as it stands beside a door: a loose flame, green to the ground, flat fans of scales pressed upright; its place gives it its colour
  thuja: kind({
    crown: [0.5, 2.1, 0.5],
    build: 'dome',
    lift: 0.01,
    ragged: 0.3,
    stems: 5,
    girth: 0.014,
    wood: hues(0x5a4636, 0x6d5642),
    boughs: 64,
    twig: 0.17,
    leaf: [0.034, 0.008],
    leaves: 8,
    cluster: 0.036,
    greens: hues(0xe2ead0, 0xf6f4d8, 0xd2dec4, 0xfff8d6),
    tint: 1,
    core: 0.72,
    sprays: 420,
    shorn: 0.35,
  }),
});
