/**
 * What grows about the dormitories: old robinias and elms before the yellow row, conifers and birches along the grey houses, poplars, box and junipers at the feet of the walls, and young trees on the new
 * lawns by 81.
 * @module
 */
import { plantedBeds } from 'roamwright/geometry/land/planted-beds.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { isClear, worldOf } from './clear.js';
import { DORMITORIES } from './index.js';

const LEAFY = ['ash', 'lime', 'ash', 'maple'],
  MIXED = ['blueSpruce', 'ash', 'birch', 'maple', 'blackPine', 'lime'],
  YOUNG = ['ash', 'maple', 'maple'];

/** Stretches of ground under trees: which kinds, metres from one to the next, how tall (times a common tree), and how many of the places are taken. */
const GROVES = [
  { area: '-67.6,524 -50,522 -57,613 -69.6,609', kinds: LEAFY, apart: 5, size: [0.62, 0.95] }, // before the row
  { area: '-45,519 -31,528 -33,612 -51,617', kinds: ['blueSpruce', 'ash', 'birch', 'maple', 'cedar'], apart: 6, size: [0.6, 0.95] },
  { area: '-20,470 38,500 36,532 24,514 -20,476', kinds: MIXED, apart: 6, size: [0.65, 1] }, // behind 69
  { area: '30,540 38,556 2,606 -14,600 -10,592', kinds: MIXED, apart: 6, size: [0.65, 1] }, // and 70
  { area: '-26,492 -12,506 -14,512 -22,512', kinds: ['blueSpruce', 'cedar'], apart: 5, size: [0.5, 0.8] },
  { area: '-20,552 -4,562 -20,586', kinds: ['blueSpruce', 'maple', 'cedar'], apart: 5.6, size: [0.5, 0.85] },
  { area: '-48,440 -40,440 -46,466', kinds: ['blueSpruce', 'birch'], apart: 5, size: [0.5, 0.7] },
  { area: '-182,440 -160,452 -120,462 -78,470 -76,486 -122,478 -178,472', kinds: ['ash', 'silverPoplar', 'maple'], apart: 13, size: [0.4, 0.8], share: 0.6 }, // the upper edge of the great lawn, which itself is open grass
  { area: '-172,500 -126,506 -112,487 -80,492 -80,511 -100,500 -90,518 -176,516', kinds: ['lime', 'maple', 'ash', 'blueSpruce'], apart: 5.6, size: [0.5, 0.8] },
  { area: '-174,512 -80,530 -80,550 -174,540', kinds: ['silverPoplar', 'ash', 'lime', 'blueSpruce', 'silverPoplar'], apart: 6.4, size: [0.6, 1] },
  { area: '-172,552 -158,556 -140,576 -86,590 -84,612 -108,592 -170,574', kinds: MIXED, apart: 5.8, size: [0.55, 0.95] },
  { area: '-168,586 -152,590 -160,600 -169,608', kinds: ['ash', 'maple', 'birch'], apart: 6.4, size: [0.5, 0.8], share: 0.7 }, // about the round lawn with the sails
  { area: '-124,596 -108,600 -92,612 -76,626 -122,622', kinds: ['ash', 'blackPine', 'maple', 'birch'], apart: 7, size: [0.6, 1], share: 0.5 },
  { area: '-208,466 -186,468 -183,520 -200,520', kinds: ['blackPine', 'blueSpruce', 'blackPine', 'redPlum', 'blackPine'], apart: 5.4, size: [0.5, 0.85] }, // dark pines before 77, and young trees by its door
  { area: '-200,522 -184,522 -182,533 -198,533', kinds: ['locust', 'birch'], apart: 6.6, size: [0.35, 0.5], share: 0.8 },
  { area: '-262,432 -208,424 -208,428 -194,430 -194,438 -236,440', kinds: ['blueSpruce', 'redPlum', 'cedar'], apart: 5, size: [0.4, 0.7] },
  { area: '-318,400 -212,398 -212,407 -318,412', kinds: ['silverPoplar', 'ash', 'blueSpruce'], apart: 6.6, size: [0.6, 0.95] },
  { area: '-318,458 -232,459 -226,466 -318,472', kinds: ['silverPoplar', 'ash', 'silverPoplar'], apart: 5.2, size: [0.7, 1] },
  { area: '-276,478 -228,474 -228,522 -262,524 -276,552', kinds: MIXED, apart: 7.4, size: [0.55, 0.9], share: 0.75 }, // the lawn behind 77
  { area: '-270,558 -212,556 -209,583 -266,588', kinds: YOUNG, apart: 9.5, size: [0.3, 0.42], share: 0.85 },
  { area: '-264,608 -208,610 -208,618 -264,617', kinds: YOUNG, apart: 7.4, size: [0.3, 0.42] },
  { area: '-200,634 -178,640 -178,655 -205,664', kinds: YOUNG, apart: 9, size: [0.3, 0.45], share: 0.8 },
  { area: '-172,641 -128,640 -124,630 -74,630 -70,664 -168,662', kinds: ['blackPine', 'ash', 'cedar', 'blackPine', 'maple'], apart: 7, size: [0.6, 0.95], share: 0.85 },
  { area: '-326,484 -309,486 -314,540 -332,556', kinds: ['ash', 'blackPine'], apart: 6.4, size: [0.55, 0.85] },
  { area: '-8,452 48,404 44,470 22,500 -4,474', kinds: MIXED, apart: 7.4, size: [0.6, 0.95], share: 0.8 },
  { area: '-30,634 24,640 34,660 -30,660', kinds: MIXED, apart: 7, size: [0.6, 0.95], share: 0.85 },
  { area: '30,604 60,566 78,604 60,636', kinds: MIXED, apart: 7, size: [0.6, 0.9], share: 0.8 },
  // Young trees down the bank above the stand, thicker where the paths meet below the hall.
  { area: '-453,463 -425,473 -398,534 -384,592 -426,605 -433,538', kinds: YOUNG, apart: 7.6, size: [0.36, 0.66], share: 0.72 },
  { area: '-401,542 -342,537 -333,606 -383,610', kinds: MIXED, apart: 7.4, size: [0.45, 0.78], share: 0.68 },
  { area: '-566,442 -549,436 -536,526 -538,627 -565,636', kinds: MIXED, apart: 8, size: [0.55, 0.95] },
  { area: '-523,614 -440,602 -436,634 -511,637', kinds: LEAFY, apart: 7, size: [0.48, 0.75], share: 0.7 },
  { area: '-529,653 -402,651 -398,667 -524,670', kinds: LEAFY, apart: 6.5, size: [0.45, 0.75] },
  { area: '-548,714 -406,708 -408,733 -544,733', kinds: MIXED, apart: 7, size: [0.58, 0.94] },
  { area: '-345,644 -272,640 -267,654 -342,657', kinds: ['blackPine', 'ash', 'cedar'], apart: 5, size: [0.55, 0.85] },
]; // prettier-ignore

/** Grass on which nothing is planted, outlines as the map has them: the great lawn. */
export const OPEN_HERE = ['-200,404 -166,376 -84,432 -70,446 -76,470 -122,470 -182,452'];

/** Trees that stand alone, `x,z`: by the door of the sports hall, and on the round lawn. */
const SINGLES = [
  // The pines flanking the street entrances, and the spreading tree over the bicycle stands (dorms/93–95).
  { kind: 'blackPine', size: 0.82, at: '-28.5,530.74 -32.66,576.39 -31.49,599.51 -30.4,612' },
  { kind: 'ash', size: 0.88, at: '-32.11,587.31' },
  { kind: 'redPlum', size: 0.72, at: '-246.2,440.4 -238.6,438.4 -246,454.4' },
  { kind: 'blueSpruce', size: 0.62, at: '-311,620.2 -284.8,618.6' },
  { kind: 'maple', size: 0.4, at: '-159,613 -154.6,604.6 -138.6,605.4' },
  { kind: 'plane', size: 0.95, at: '-128,480.6 -120.4,482 -139,476.4' }, // old ones at the edge of 76's terrace
  { kind: 'blackPine', size: 0.6, at: '-97.4,480.4 -94.8,483' },
  { kind: 'ash', size: 0.36, at: '-150,430 -112,444' }, // young, on the open lawn
];

/** Clipped hedges of box and rows of junipers, along lines: the kind, metres from bush to bush, how large. */
const HEDGES = [
  { kind: 'privet', every: 0.76, size: 0.52, line: '-36.66,599.92 -32.93,600.32 -31.82,602.65 -27.44,603.11' },
  { kind: 'privet', every: 0.76, size: 0.52, line: '-37.76,610.31 -34.58,610.65 -32.45,608.61 -28.08,609.08' },
  { kind: 'privet', every: 0.8, size: 0.34, line: '-229,460.6 -206,459.6' },
  { kind: 'privet', every: 0.8, size: 0.34, line: '-118.6,547.2 -141.8,542.8' },
  { kind: 'privet', every: 0.8, size: 0.36, line: '-119,494 -84,497.6' },
  { kind: 'juniper', every: 1.12, size: 0.9, line: '-247.8,438.6 -244.1,439.9 -239.7,439.2 -236.8,436.1' },
  { kind: 'juniper', every: 1.18, size: 0.76, line: '-245,454.2 -240.8,452.6 -236,451.8 -232.8,451.6' },
  { kind: 'juniper', every: 1.5, size: 0.8, line: '-193,412 -193,436' },
  { kind: 'juniper', every: 1.6, size: 0.85, line: '-28.5,515 -30,503 -40,489' },
  { kind: 'privet', every: 0.8, size: 0.34, line: '-68.4,532 -69.8,600' },
  { kind: 'privet', every: 0.8, size: 0.36, line: '-322,618.4 -313.6,617.8' },
  { kind: 'privet', every: 0.8, size: 0.36, line: '-282.6,616 -274.6,615.4' },
];

let grown = null;
/** @returns {{ kind: string, x: number, z: number, size: number }[]} Every tree and bush, the same at every call. */
export const plantsHere = () =>
  (grown ??= plantedBeds({
    seed: 6981,
    groves: GROVES.map(({ area, ...row }) => ({ ...row, area: readMapLine(area) })),
    singles: SINGLES.map(({ at, ...row }) => ({ ...row, at: readMapLine(at) })),
    hedges: HEDGES.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })),
    houses: DORMITORIES,
    place: worldOf,
    isClear,
    spacing: 2.6,
  }));
/** Beds of flowers before the doors, `x,z x,z ...`, and what blooms in them. */
const BEDS = [
  { line: '-20.4,512.6 -22.2,513.2 -22.4,522 -20.8,523.2', blossoms: [0xf4f4ee, 0xe9ece4], high: 0.3 },
  { line: '-20.2,527.4 -21,533.6 -18.6,537 -17.4,532', blossoms: [0xf4f4ee, 0xf0e6ea], high: 0.28 },
  { line: '-226,460.6 -218.6,460.2 -218.8,462.2 -226.2,462.6', blossoms: [0xc5322b, 0xe2b32c], high: 0.2 },
  { line: '-198.8,508 -193.4,508 -193.4,510.4 -198.6,510.4', blossoms: [0xc8477e, 0xe9b0c4], high: 0.22 },
];
/** @param {(x: number, z: number) => number} groundAt @returns {object[]} As `flowerBed` takes them. */
export const flowersHere = groundAt =>
  BEDS.map(({ line, ...row }, i) => ({ points: readMapLine(line), groundAt, apart: 0.24, each: 5, ...row, seed: 71 + i }));
