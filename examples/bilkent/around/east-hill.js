/**
 * The dry hillside above the Mescit car park, read off the satellite's picture of 2026 (north/51) as far south as z = 200; what lies beyond is an estimate. Pale bare earth in the fork of the
 * drive, a trodden strip along the road, open ground with a few lone pines, a thicket, and the first rows of the plantation at its eastern edge.
 * @module
 */
import { bareLot } from 'roamwright/geometry/ground/bare-lot.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

const north = read('366,58 380,57 400,57 420,60 428,70 414,80 400,92 384,98 366,92 356,82 358,68'),
  lone = read('378,102 414,86 422,104 420,150 404,192 372,198 332,166 350,150 386,122'),
  thicket = read('340,113 349,111 352,126 355,131 346,132 340,124'),
  grove = read('316,164 324,162 332,172 334,187 325,191 314,186'),
  clump = read('316,150 323,149 326,157 318,160'),
  seedlings = read('333,174 350,175 362,184 356,190 338,181'),
  bed = read('290,140 299,138 307,146 309,164 303,178 291,190 288,170'),
  south = read('335,239 360,221 382,224 365,270 347,301 325,321 316,302 327,273'),
  toe = read('233,323 261,310 278,300 293,280 299,302 280,318 264,346 245,350'),
  crown = read('277,344 304,325 314,340 302,361 295,391 269,399 257,377'),
  open = read('338,98 372,62 430,56 440,120 432,210 400,250 372,214 331,230 314,265 293,282 287,263 306,196 316,164 334,140'),
  pines = { blackPine: 6, greenCedar: 2, cedar: 1 },
  brush = { locust: 5, ash: 3, blackPine: 1 },
  dry = { dryGrass: 6, thistle: 3, underwood: 1 },
  scrub = { underwood: 4, dryGrass: 3, thistle: 2, yarrow: 1 };

const TONES = { grass: 0x74734f, straw: 0x897d65, earth: 0xb3a386, stones: 0x9d917d },
  straw = { soft: 9, dry: 0.95, damp: 0, stony: 0.26, worn: 0.2, tones: TONES },
  litter = { soft: 9, dry: 0.86, damp: 0, stony: 0.16, worn: 0.32, tones: { ...TONES, straw: 0x7c6f54 } },
  // Where the fork of the drive is driven over and left bare.
  BARE = [
    bareLot({
      outline: read('312.5,121 320,118.5 322.5,131 327,137 331,143 331,152 326,152.5 320.5,146 317,141 316,132'),
      ...{ turf: null, weeds: [], earth: 0x9f8f74, seed: 5 },
      cover: { soft: 2.4, stony: 0.3, worn: 0.9, tones: { ...TONES, earth: 0x9f8f74 } },
      grown: [
        [322, 139, 1.6],
        [327, 147, 1.8],
      ],
    }),
  ];

/** The bare places of the hill, as `areas` of the laid ground. */
export const HILL_BARE = BARE.flatMap(({ areas }) => areas);

/** Broken straw over gravel, redder and more worn in places, giving way to litter under the closer trees. */
export const HILL_COVER = [
  ...[open, toe].map(points => ({ points, ...straw })),
  ...[north, south, crown].map(points => ({ points, ...litter })),
  // reddish earth between the thicket and the old trace, and the paler scrapes round it
  { points: read('348,132 362,128 371,138 368,152 355,156 347,146'), soft: 9, worn: 0.6, tones: { earth: 0x8d785f } },
  { points: read('352,104 361,105 367,111 364,113 355,109'), soft: 3, worn: 0.76, stony: 0.36 },
  { points: read('392,117 399,116 402,121 396,123'), soft: 4, worn: 0.6 },
  { points: read('331,204 338,206 339,212 333,213'), soft: 4, worn: 0.66 },
  { x: 341, z: 162, radius: 7, soft: 9, worn: 0.5 },
  { x: 408, z: 170, radius: 12, soft: 14, worn: 0.12, dry: 0.86 },
  { points: thicket, soft: 4, dry: 0.4, damp: 0.12, worn: 0.1 },
  { points: grove, soft: 5, dry: 0.5, damp: 0.1, worn: 0.14 },
  { points: bed, soft: 3, dry: 0.92, worn: 0.6, tones: { ...TONES, earth: 0x94836a } },
  ...BARE.flatMap(({ cover }) => cover),
];

/** Taller grass at the foot of the cut and below the last bays. */
export const HILL_GRASS = [
  { line: read('331,100 324,115 322,133 323,154 317,174 303,213 292,252 286,279 279,303'), width: 9, soft: 5, tall: 0.68 },
  { line: read('226,325 238,323 260,319 277,311 291,298'), width: 7, soft: 4, tall: 0.56 },
];

/** Beside the road from the paved footway to the fork of the drive and on over the slope to it again, with a branch down to the last parking aisle; and a trace gone faint down the open ground. */
export const HILL_TRACKS = [
  {
    line: read(
      '364,55 357,68 349,80 341,92 334,104 327,113 322,120 324,132 330,141 333,152 336,164 336,178 332,192 326,206 312,226 304,254 291,273 276,295',
    ),
    width: 1.1,
    worn: 0.88,
    tones: { earth: TONES.earth },
  },
  { line: read('312,226 319,247 322,269 307,299 292,315 264,327 230,317'), width: 0.8, worn: 0.87, tones: { earth: TONES.earth } },
];

/** The old trace: worn earth that the grass has half taken back. */
export const OLD_TRACE = { line: read('375,122 377,134 380,147 383,160 386,176 389,194'), width: 0.7, soft: 1.6, worn: 0.6 };

/** Singly in the open, closer in the north and the thickets, leaving a clear view down the valley from the middle of the car park. */
export const EAST_HILL = {
  rect: { x0: 226, x1: 432, z0: 50, z1: 406 },
  tracks: HILL_TRACKS,
  seed: 159,
  trees: [
    { points: north, kinds: pines, apart: 5.6, size: [0.26, 0.6], kept: 0.62 },
    { points: lone, kinds: { blackPine: 1 }, apart: 14, size: [0.16, 0.42], kept: 0.5 },
    { points: thicket, kinds: { locust: 3, ash: 2 }, apart: 2.8, size: [0.22, 0.42], kept: 0.95 },
    { points: grove, kinds: brush, apart: 3.8, size: [0.34, 0.66], kept: 0.86 },
    { points: clump, kinds: pines, apart: 3.4, size: [0.3, 0.5], kept: 0.9 },
    { points: bed, kinds: { ash: 5, blackPine: 1 }, apart: 4.4, rows: 1.5, size: [0.14, 0.4], kept: 0.7 },
    { points: seedlings, kinds: { blackPine: 1 }, apart: 3.4, size: [0.12, 0.22], kept: 0.7 },
    { points: south, kinds: pines, apart: 6.1, rows: 2.04, size: [0.26, 0.55], kept: 0.66 },
    { points: crown, kinds: pines, apart: 5.8, rows: 1.32, size: [0.33, 0.62], kept: 0.71 },
    { points: toe, kinds: brush, apart: 7, size: [0.24, 0.52], kept: 0.4 },
  ],
  shrubs: [
    ...[thicket, grove, toe].map(points => ({ points, kinds: scrub, apart: 2.4, size: [0.44, 1.12], kept: 0.6 })),
    ...[open, south].map(points => ({ points, kinds: dry, apart: 4.1, size: [0.5, 1.1], kept: 0.45 })),
  ],
};
