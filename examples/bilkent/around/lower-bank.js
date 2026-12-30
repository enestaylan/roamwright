/**
 * The cut across the slope east of the lower bays of 1598. Its ends and height are estimated from north/33 and around/44,94.
 * The return lane looks over scrub to the concrete. Above it are open rows of young conifers, closing up to the south.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { retainingWall } from 'roamwright/geometry/towns/retaining-wall.js';

const from = [326, -153],
  to = [277, -94];

/** The ribbed wall below the upper plantation, with creepers spilling over its southern half. */
export const LOWER_WALL = retainingWall({
  from,
  to,
  foot: -36.4,
  high: 7.6,
  cell: 2,
  blend: 14,
  pitch: 0.91,
  lift: 2.55,
  colour: 0xe4dece,
  wear: 0.84,
  seed: 48,
  rail: { colour: 0x676859, high: 1.05 },
  ivy: [
    { start: 19, long: 4.5, high: 0.78 },
    { start: 38, long: 11, high: 1.3 },
    { start: 54, long: 7, high: 1.8 },
    { start: 65, long: 5, high: 1.2 },
  ],
});

/** The open part of the wood, from the back of the parking bays to the pines on the skyline. */
export const CLEARING = read('235,-132 258,-146 273,-159 284,-190 317,-204 366,-192 394,-164 380,-104 347,-77 316,-68 279,-77 248,-99');

const high = read('317,-185 350,-179 382,-157 370,-127 334,-112 309,-140'),
  ridge = read('325,-103 364,-116 348,-88 309,-77 295,-93'),
  crown = read('302,-105 318,-123 327,-106 305,-88 287,-83'),
  ends = read('246,-120 271,-115 284,-92 279,-80 252,-94'),
  low = read('241,-129 267,-144 286,-172 323,-157 279,-103 253,-115'),
  clump = read('275,-146 284,-179 315,-185 328,-163 306,-148 301,-141'),
  pines = { blackPine: 6, greenCedar: 3, cedar: 1 },
  brush = { locust: 2, ash: 5, maple: 3 },
  scrub = { bunchGrass: 3, underwood: 4, thistle: 2, thicket: 1 };

/** Unwatered ground up to the lip and over the cut. */
export const LOWER_COVER = {
  // Leave a margin of litter under the trees so the straw fades before the edge of the wood.
  points: read('248,-131 273,-144 294,-175 322,-181 348,-178 370,-161 353,-145 370,-131 347,-114 331,-90 306,-97 280,-89 261,-108'),
  soft: 14,
  dry: 0.98,
  damp: 0,
  stony: 0.28,
  worn: 0.34,
  tones: { grass: 0x7d794d, straw: 0x8f835f, earth: 0x8a795f, stones: 0xb2a58e },
};

/** Rough grass along the outside of the turn. */
export const LOWER_GRASS = { line: read('238,-126 257,-136 278,-149 285,-165'), width: 7, soft: 4, tall: 0.86 };

/** Trees and scrub at the wall. The strip behind the face keeps roots out of its footing. */
export const LOWER_BANK = {
  rect: { x0: 228, x1: 402, z0: -211, z1: -60 },
  seed: 158,
  tracks: [{ line: [from, to], width: 11.4 }],
  trees: [
    { points: high, kinds: pines, apart: 5.7, rows: 1.98, size: [0.23, 0.42], kept: 0.67 },
    { points: ridge, kinds: pines, apart: 5.8, rows: 1.45, size: [0.21, 0.46], kept: 0.81 },
    { points: crown, kinds: brush, apart: 4.1, size: [0.44, 0.72], kept: 0.84 },
    { points: ends, kinds: brush, apart: 4.1, size: [0.48, 0.77], kept: 0.9 },
    { points: clump, kinds: brush, apart: 4.3, size: [0.38, 0.68], kept: 0.78 },
    { points: low, kinds: brush, apart: 6.1, size: [0.25, 0.48], kept: 0.42 },
  ],
  shrubs: [
    { points: low, kinds: scrub, apart: 2.6, size: [0.52, 1.12], kept: 0.48 },
    { points: high, kinds: scrub, apart: 4.2, size: [0.62, 1.1], kept: 0.38 },
  ],
};
