/**
 * The dry hillside above the Mescit car park. Short runs of young conifers stand at different angles on the two shoulders.
 * North of the bend they close up to the footway. The middle is open straw with patches of thistle and scrub.
 * The southern runs and the course of the worn paths between the trees are estimates.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

const north = read('369,61 393,57 408,61 401,78 397,98 371,93 354,95 355,84'),
  shoulder = read('392,101 414,106 409,156 397,186 376,198 361,180 365,153 382,137'),
  hollow = read('319,127 335,115 341,140 331,163 321,178 316,169'),
  verge = read('281,160 298,145 310,150 303,180 291,208 283,221'),
  south = read('335,239 360,221 382,224 365,270 347,301 325,321 316,302 327,273'),
  toe = read('233,323 261,310 278,300 293,280 299,302 280,318 264,346 245,350'),
  crown = read('277,344 304,325 314,340 302,361 295,391 269,399 257,377'),
  open = read('340,98 375,103 361,146 356,175 372,207 331,230 314,265 293,282 287,263 310,193 325,180'),
  pines = { blackPine: 5, greenCedar: 3, cedar: 1 },
  brush = { locust: 5, ash: 2, blackPine: 1 },
  dry = { bunchGrass: 6, thistle: 3, underwood: 1 },
  scrub = { underwood: 4, bunchGrass: 3, thistle: 2, yarrow: 1 };

const straw = {
    soft: 8,
    dry: 0.95,
    damp: 0,
    stony: 0.31,
    worn: 0.26,
    tones: { grass: 0x777544, straw: 0x91805f, earth: 0x89745a, stones: 0xb1a088 },
  },
  litter = {
    soft: 9,
    dry: 0.81,
    damp: 0.02,
    stony: 0.18,
    worn: 0.32,
    tones: { grass: 0x605e3c, straw: 0x756646, earth: 0x776753 },
  },
  grass = { soft: 4, dry: 0.6, damp: 0.08, worn: 0.15, tones: { grass: 0x60643c } };

/** Broken straw over gravel, giving way to litter under the closer trees. */
export const HILL_COVER = [
  ...[open, toe].map(points => ({ points, ...straw })),
  ...[north, shoulder, south, crown].map(points => ({ points, ...litter })),
  ...[hollow, verge].map(points => ({ points, ...grass })),
];

/** Taller grass at the foot of the cut and below the last bays. */
export const HILL_GRASS = [
  { line: read('331,100 324,115 322,133 323,154 317,174 303,213 292,252 286,279 279,303'), width: 9, soft: 5, tall: 0.68 },
  { line: read('226,325 238,323 260,319 277,311 291,298'), width: 7, soft: 4, tall: 0.56 },
];

/** From the paved footway to the drive, with a fork down to the last parking aisle. */
export const HILL_TRACKS = [
  { line: read('364,55 356,80 343,109 349,127 341,157 326,186 326,206 312,226 304,254 291,273 276,295'), width: 0.9, worn: 0.88 },
  { line: read('312,226 319,247 322,269 307,299 292,315 264,327 230,317'), width: 0.8, worn: 0.87 },
];

/** Between the pines of the wider country, leaving a clear view down the valley from the middle of the car park. */
export const EAST_HILL = {
  rect: { x0: 226, x1: 422, z0: 50, z1: 406 },
  tracks: HILL_TRACKS,
  seed: 159,
  trees: [
    { points: north, kinds: pines, apart: 4.8, rows: 1.88, size: [0.32, 0.64], kept: 0.86 },
    { points: shoulder, kinds: pines, apart: 5.6, rows: 1.09, size: [0.29, 0.58], kept: 0.77 },
    { points: hollow, kinds: brush, apart: 5.4, size: [0.31, 0.66], kept: 0.55 },
    { points: verge, kinds: brush, apart: 5.2, size: [0.27, 0.59], kept: 0.58 },
    { points: south, kinds: pines, apart: 6.1, rows: 2.04, size: [0.26, 0.55], kept: 0.66 },
    { points: crown, kinds: pines, apart: 5.8, rows: 1.32, size: [0.33, 0.62], kept: 0.71 },
    { points: toe, kinds: brush, apart: 7, size: [0.24, 0.52], kept: 0.4 },
  ],
  shrubs: [
    ...[verge, hollow, toe].map(points => ({ points, kinds: scrub, apart: 2.6, size: [0.44, 1.12], kept: 0.53 })),
    ...[open, south, shoulder].map(points => ({ points, kinds: dry, apart: 4.1, size: [0.58, 1.15], kept: 0.45 })),
  ],
};
