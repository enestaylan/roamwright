/**
 * The forecourt at EE's east door, north of the broad stair, as Street View of 2020 (north/88, 89) and the satellite picture of 2026 have it: three bays under a planted bank, the bank held by a
 * fence that a creeper has grown over, and the island in the mouth to 1598. Its asphalt is `STAIR_PARK` in `map.js`.
 * @module
 */

const STRAW = { grass: 0x8a8656, straw: 0xc6b189, earth: 0xbb9f82, stones: 0xcdbda5 },
  KERBSTONE = 0xd4cbc3; // paler here than along the streets

/** The island and the bank as rows of `DRY_GROUND`, their outlines a little under the asphalt so that the kerb between takes its colour from them: straw and brown earth between what is planted, and nothing that comes up by itself along a road. */
export const FORECOURT_EARTH = [
  {
    line: '194,-341 202.2,-341 202.6,-349.6 194,-349.6',
    turf: { surface: 'soil', colour: 0xbba27f, wear: 0.62, seed: 4, kerbColour: KERBSTONE },
    cover: { soft: 0.6, dry: 0.98, damp: 0, stony: 0.22, worn: 0.42, tones: STRAW },
  },
  {
    line: '176.8,-334.6 186.4,-334.6 186.4,-346.4 183.8,-348.9 176.8,-348.9',
    turf: { surface: 'soil', colour: 0x9c7f54, wear: 0.62, seed: 4, kerbColour: KERBSTONE },
    cover: { soft: 0.8, dry: 0.9, damp: 0, stony: 0.2, worn: 0.5, tones: STRAW },
  },
];

const one = (kind, size, at) => ({ at, kind, reach: 0, count: 1, size: [size * 0.92, size * 1.08] });

/** Pale stone at the edge of the pine, with two smaller pieces towards the sign (north/88, 89). */
export const ISLAND_STONES = [
  { x: 199.25, z: -343.18, wide: 0.5, turn: -0.38, kind: 'field', seed: 18, colour: 0xd9d4ce },
  { x: 199.66, z: -343.04, wide: 0.24, turn: 0.32, kind: 'boulder', seed: 23, colour: 0xbcb5a7 },
  { x: 199.33, z: -342.81, wide: 0.19, turn: 0.26, kind: 'field', seed: 4, colour: 0xdcd6c9 },
];

/** What is planted on both, one by one. */
export const FORECOURT_SHRUBS = [
  // the island from the mouth inwards: a light shrub that arches out, yucca and slim thujas at the right, low evergreens under the plum (north/88)
  one('paleShrub', 1.15, '195.7,-342.9'),
  one('yucca', 1.15, '200.9,-344.3'),
  one('goldThuja', 0.78, '199.7,-346.4 201.1,-345.8 200.8,-347.4 197.6,-345.8'),
  one('goldShrub', 1, '198.2,-345.1 200.2,-345.2'),
  one('ball', 0.7, '196.6,-345.1 195.7,-346.4'),
  one('bunchGrass', 0.7, '195.4,-341.9 197.4,-341.8 199.9,-342 201,-342.7 201.3,-344.6 198.6,-342 201.2,-347.6'),
  // the bank from the stair to the hoops, higher than the fence (north/89)
  one('blueJuniper', 1.3, '183.2,-335.9 182.2,-336'),
  one('silverBrush', 0.81, '183.5,-337.6 182.8,-338.7'),
  one('ball', 1.23, '183.8,-339.6 182.6,-340.9'),
  one('paleShrub', 1.1, '183.5,-341 183.2,-336.9'),
  one('goldShrub', 1.04, '183.9,-342.3 182.7,-343.2 183.8,-344.2'),
  one('goldThuja', 0.81, '183.5,-343.4'),
  one('silverBrush', 0.65, '183.7,-345.2'),
  one('lilac', 1.37, '182.3,-346 183.1,-345.9'),
  one('spreadingJuniper', 1.23, '181.6,-339.1 181.9,-342.2 180.6,-344.1'),
  one('blueJuniper', 0.91, '180.2,-339.9'),
  one('ivyBank', 1.04, '182.6,-344.6 182.3,-341.3'),
  one('ivy', 0.42, '185.6,-335.6 185.6,-337.3 185.6,-339.1 185.6,-340.8 185.5,-345.1'),
  one('bunchGrass', 0.55, '181.1,-336.8 181.6,-339.4 180.4,-341.2 181.4,-343.2 180.6,-345.2 179.6,-338.2 178.9,-340.6 179.4,-343.6 178.7,-345.9 180.6,-338 182.4,-337.9'),
]; // prettier-ignore

/** The trees of both, as `BY_EE`: `x,z` each and how tall. */
export const FORECOURT_TREES = {
  darkPlum: ['198.7,-348.2', 0.8],
  blueMound: ['197.1,-343', 0.165],
  mountainPine: ['199.3,-344', 0.15],
  youngBirch: ['195.8,-347.9', 0.62],
};

/** The fence at the foot of the bank and the creeper over it. */
export const IVIED_FENCE = {
  line: '184.95,-334.8 184.95,-344.9 184.5,-346 183.2,-347',
  wire: { high: 1.28, post: 3.2, half: 0.03, roundPosts: true, colour: 0x8f9693 },
  creeper: { high: 1.16, plant: 'ivy', colour: [1.32, 1.4, 1.45], seed: 12 },
};

/** Where bicycles are locked, on the strip before the fence; the rail runs along it. */
export const LOOP_RACK = { at: '185.6,-343.2', loops: 3, high: 0.78, colour: 0xa6ddd4, painted: true };

/** White on the asphalt north of the bays: the corner nobody may stand in, with one line across it. */
export const CORNER_LINES = ['191,-342.4 186.7,-347.3', '186.5,-344.9 188.7,-344.9'];
/** Two dashes of yellow on the asphalt of the mouth, left from some measuring. */
export const YELLOW_DASHES = ['194.4,-337.2 195.1,-337.5', '195.3,-337.6 195.8,-337.8'];
/** The line of tar over a crack that crosses the mouth. */
export const TAR_SEAM = '192.6,-334.9 193.4,-336.9 193.1,-338.8 194,-340.4 193.7,-342.6';
/** The grating at the island's corner and the round cover in the road. */
export const IRON = { grate: '195.3,-340.2', cover: '202.6,-341.3' };

/** Five bays for electric cars across the road, painted pale green, white between them and a white plug in each (satellite picture of 2026). */
export const PLUG_BAYS = { from: [208.6, -331.4], to: [208.6, -320.2], count: 5, long: 4.3, field: 0xc3d2b8 };
