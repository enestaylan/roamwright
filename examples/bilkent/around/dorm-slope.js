/**
 * The rough slope east of the dormitories, read off the satellite's picture of 2026 (dorms/04): no lawn, but dry ground full of low bushes, a green thicket behind the houses and a few bare
 * spots. It runs on into the hill above the Mescit car park. North of z = 370 and east of x = 190 it is an estimate.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

const slope = read(
    '60,398 84,388 112,379 150,374 196,372 238,388 272,384 252,455 226,545 172,622 134,690 104,712 88,700 87,640 90,596 96,556 98,500 92,452 74,418',
  ),
  thicket = read(
    '62,402 82,393 100,398 94,418 107,436 103,458 112,474 102,496 108,520 99,538 109,562 97,590 91,592 96,552 95,506 84,462 72,424',
  ),
  low = read('84,640 92,632 98,660 90,692 82,676'),
  middle = read('104,392 150,384 214,382 246,404 226,470 206,548 160,618 118,680 102,640 112,560 112,470'),
  TONES = { grass: 0x70724a, straw: 0x897d63, earth: 0x9d8d6f, stones: 0xa3977f };

/** Straw and olive over earth, greener in the thicket, worn through where the ground breaks. */
export const DORM_SLOPE_COVER = [
  { points: slope, soft: 12, dry: 0.84, damp: 0.02, worn: 0.27, stony: 0.12, tones: TONES },
  ...[thicket, low].map(points => ({ points, soft: 11, dry: 0.6, damp: 0.08, worn: 0.24 })),
  { points: read('113,545 124,539 135,541 144,533 141,547 130,553 119,556'), soft: 3.5, dry: 0.95, worn: 0.82, stony: 0.36 },
  { points: read('116,524 123,527 120,533 114,531'), soft: 3, worn: 0.74 },
  { points: read('112,408 121,406 124,413 115,416'), soft: 5, worn: 0.55 },
  { points: read('122,640 131,632 135,648 126,658'), soft: 6, worn: 0.6 },
  { x: 156, z: 560, radius: 13, soft: 12, dry: 0.55 },
  { x: 140, z: 452, radius: 10, soft: 14, dry: 0.95, worn: 0.42 },
];

/** Bushes in crowds of many sizes; young locusts and ash in the thicket. */
export const DORM_SLOPE = {
  rect: { x0: 58, x1: 274, z0: 370, z1: 714 },
  seed: 204,
  trees: [
    { points: thicket, kinds: { locust: 4, ash: 3, maple: 1 }, apart: 4.2, size: [0.24, 0.5], kept: 0.8 },
    { points: low, kinds: { locust: 3, ash: 2 }, apart: 4, size: [0.22, 0.42], kept: 0.8 },
    { points: middle, kinds: { locust: 2, blackPine: 1 }, apart: 17, size: [0.14, 0.3], kept: 0.5 },
  ],
  shrubs: [
    { points: thicket, kinds: { thicket: 4, bankBrush: 3 }, apart: 3, size: [0.8, 1.5], kept: 0.7 },
    { points: middle, kinds: { bankBrush: 4, thicket: 4, underwood: 3, dryGrass: 3 }, apart: 4.6, size: [0.45, 1.35], kept: 0.62 },
  ],
};
