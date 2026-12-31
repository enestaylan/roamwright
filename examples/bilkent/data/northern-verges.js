/**
 * July ground behind the northern walks. North/48 and 83 look along 1598 in
 * opposite directions. North/64 and 72 face up 1610, against its map line.
 * Outlines and heights are estimates from the kerbs, posts and storeys.
 * @module
 */
import { BEND_BED } from './map.js';

const straw = { surface: 'grass', colour: 0xb69b77, wear: 0.55, seed: 4, covered: true },
  rough = { soft: 1.25, dry: 0.97, damp: 0, stony: 0.12, worn: 0.34, tones: { straw: 0xb39c90, earth: 0xab9385 } },
  cut = { soft: 1.6, dry: 0.92, damp: 0, stony: 0.05, worn: 0.16, tones: { straw: 0xd3be8c, earth: 0xb8a380 } },
  tufts = {
    kinds: ['bunchGrass', 'bunchGrass', 'thistle', 'yarrow'],
    every: 0.74,
    side: 1,
    back: 0,
    loose: 0.42,
    needs: 0.32,
    chance: 0.7,
    size: [0.4, 0.96],
  },
  ash = { kinds: ['ash'], every: 4, side: 1, back: 0, loose: 0.12, needs: 2, size: [0.45, 0.64] };

/** Open stands in the quarter, with short grass visible between the trunks. */
export const ASH_VERGES = [
  {
    line: '90,-518 115,-556 123,-554 97,-514',
    turf: straw,
    cover: cut,
    rows: [
      { line: '95.8,-520 102.8,-530', trees: [ash] },
      { line: '110.4,-541 119.7,-554.5', trees: [ash] },
    ],
  },
  {
    line: '107,-487 119,-470 128,-456 139,-442 152,-433 165,-428 170,-436 145,-451 134,-465 116,-491',
    turf: straw,
    cover: cut,
    rows: [
      { line: '113,-485 121,-470 131,-453 139,-444 151,-435 161,-430', trees: [{ ...ash, every: 4.5, size: [0.55, 0.8] }] },
      {
        line: '126,-474 135,-459 147,-447 162,-437',
        trees: [{ ...ash, kinds: ['ash', 'maple'], every: 6.4, loose: 1.2, size: [0.62, 0.95] }],
      },
    ],
  },
];

/** Rough ground stops short of the house drive at 1609 and the market entrance at 1598. */
export const NORTHERN_VERGES = [
  ...ASH_VERGES,
  {
    line: BEND_BED, // already surfaced as a raised bed in ground.js
    cover: rough,
    unmown: { line: '103,-355 106,-351 110,-347', width: 4, soft: 1.2, tall: 0.55 },
    rows: [{ line: '102.2,-355.9 104,-353 107.3,-348.2', low: [tufts] }],
  },
  {
    line: '90,-495 109,-460 129,-438 144,-428 160,-420 183,-411 181,-403 151,-411 130,-425 106,-451 88,-483',
    turf: straw,
    cover: rough,
    unmown: { line: '94,-483 109,-457 127,-437 145,-424 160,-417 180,-409', width: 6, soft: 2.5, tall: 0.65 },
    rows: [
      { line: '96,-481 110,-458 129,-437 145,-426 160,-419 179,-412', low: [tufts] },
      {
        line: '97,-475 111,-454 128,-433 145,-422 160,-415 178,-408',
        low: [
          {
            kinds: ['bramble', 'thicket', 'broom', 'oleaster'],
            every: 2.2,
            back: 0,
            side: 1,
            loose: 1,
            needs: 1,
            chance: 0.76,
            size: [0.74, 1.45],
          },
        ],
      },
    ],
  },
];

/** North/64, 53 and 62. Bare needles under both sides of the pine fork. */
export const PINE_FLOOR = {
  line: '4,-451 52,-501 65,-493 73,-480 46,-455 20,-434',
  cover: { soft: 3, dry: 0.97, damp: 0, worn: 0.49, stony: 0.08, tones: { straw: 0xbdaea3, earth: 0xb6a18e } },
};

/** Loose groups in front of the dry bank, then a greener screen beyond the drive (north/121, 60, 54). */
export const NORTHERN_SHRUBS = [
  { at: '106.9,-353.5 111.4,-352', kind: 'greyOleaster', reach: 0.18, count: 1, size: [2.1, 2.32] },
  { at: '108.7,-350.6 106,-354.8', kind: 'greyThicket', reach: 0.23, count: 1, size: [1, 1.32] },
  { at: '103.7,-354.7 105.5,-351.6 109,-348.6', kind: 'greyOleaster', reach: 0.32, count: 2, size: [0.73, 1.08] },
  { at: '96.7,-365.3 95,-368.7 91.7,-372.2', kind: 'lilac', reach: 0.91, count: 3, size: [0.89, 1.65] },
  {
    at: '147.5,-420.8 152,-419 155.3,-417.2 160.1,-416.4 165,-414.6 172,-413.3',
    kind: 'bankBrush',
    reach: 1.1,
    count: 3,
    size: [1.15, 1.92],
  },
  { at: '28,-470 34,-476 41,-482 47.2,-488.8 53,-495', kind: 'bankBrush', reach: 0.95, count: 2, size: [0.58, 1.04] },
  { at: '104.6,-353.9 107.7,-352.3 109.8,-354.3', kind: 'greyThicket', reach: 0.35, count: 1, size: [0.96, 1.18] },
  { at: '103.2,-355.2 105.7,-353.4 108.2,-350.3', kind: 'thorn', reach: 0.42, count: 2, size: [1.3, 1.8] },
  { at: '149.3,-423.1 153,-421.2 156.3,-418.7', kind: 'bramble', reach: 0.65, count: 2, size: [0.48, 0.91] },
  { at: '102.3,-355.4 103.3,-353.7 104.8,-351.5 106.5,-349.8', kind: 'bunchGrass', reach: 0.38, count: 4, size: [0.53, 0.94] },
];
