/**
 * The open cut west of 1598, seen from the hatched bays (north/32, around/45 and 95–97).
 * The track climbing south is visible only to the first bend. Its course under the trees to the lawn is an estimate.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

// Only the outcrop holds back the planting. Clods on the loose shoulders lie in among the stems.
const ribs = [
  { line: read('196,-147 198,-144 201,-143'), count: 16, size: [0.27, 1.38], spread: 1.35, colour: 0x817960 },
  { line: read('201,-142 204,-138 204,-134'), count: 11, size: [0.19, 0.88], spread: 1.4, colour: 0x978570 },
  { line: read('199,-149 203,-143 207,-139'), count: 22, size: [0.08, 0.43], spread: 1.8, colour: 0x938572 },
];

/** The broken ledge, scree at its foot and clods washed down the two shoulders (around/95–97). */
export const LEDGES = {
  seed: 196,
  seams: [
    ...ribs,
    { line: read('194,-145 198,-143 201,-144 203,-139'), count: 26, seed: 35, size: [0.17, 0.42], spread: 1.7, colour: 0x79746a },
    { line: read('193,-155 197,-155 201,-153 204,-155'), count: 24, seed: 18, size: [0.16, 0.39], spread: 2.6, colour: 0x99866f },
    { line: read('201,-137 206,-136 210,-134'), count: 18, size: [0.16, 0.42], spread: 2.1, colour: 0x948269 },
  ],
};

/** The short grey lamps behind the kerb. */
export const DISHES = read('202.7,-193 203.1,-173 207.6,-154.5 224,-139.6').map(([x, z]) => ({
  kind: 'dishLamp',
  x,
  z,
  ax: 1,
  az: 0,
  up: 4,
  colour: 0x97a2b8,
  dishColour: 0x949b84,
  pick: 0.5,
}));

/** The valley track meets the end of the aisle and runs out at the edge of the lawn. */
export const VALLEY_TRACK = {
  line: read(
    '221,-144 220,-140 220,-136 221,-134 222,-132 222,-130 221,-126 214,-119 210,-113 208,-107 207,-97 205,-89 201,-80 199,-72 200,-61 204,-46 203,-32 199,-15 197,-3 198,11 196,22 190,39 188,51 191,66 194,78',
  ),
  width: 3.2,
  surface: 'soil',
  colour: 0xe9e0c7,
  wear: 0.66,
  seed: 4,
};

/** The mature wood gives way to brush and young conifers on either shoulder of the cut. */
export const WEST_CUT = read('178,-190 196,-205 206,-198 208,-165 222,-141 217,-126 206,-110 185,-116 173,-135 176,-164');
const face = read('184,-164 195,-169 206,-163 218,-142 211,-127 197,-126 190,-135 182,-143'),
  crest = read('179,-174 188,-169 194,-152 193,-141 200,-124 186,-117 177,-132 176,-159'),
  scrub = read('187,-188 200,-202 204,-194 205,-167 199,-155 191,-162'),
  verge = read('200,-195 204,-197 204,-172 203,-161 198,-164'),
  saplings = read('189,-157 201,-160 208,-152 214,-142 210,-135 204,-127 197,-132 194,-143'),
  edge = read('203.8,-161.6 216.6,-141.7');

/** Pale wash down the right shoulder and exposed strata running across the slope. */
export const WEST_COVER = [
  { points: face, soft: 5, dry: 0.96, damp: 0, worn: 0.45, stony: 0.24, tones: { earth: 0x9f9181, straw: 0x978a71, stones: 0xab9e89 } },
  {
    points: read('190,-155 194,-158 199,-156 205,-158 203,-154 199,-151 197,-153 193,-152'),
    soft: 3,
    worn: 0.73,
    stony: 0.4,
    tones: { earth: 0xb5a68e },
  },
  {
    points: read('191,-143 196,-149 198,-147 200,-149 200,-145 205,-143 203,-141 208,-138 208,-132 204,-136 200,-136 199,-142'),
    soft: 2.8,
    worn: 0.69,
    stony: 0.83,
    tones: { stones: 0x736b60 },
  },
  {
    points: read('197,-136 200,-138 202,-134 208,-133 213,-136 212,-130 205,-128 201,-130'),
    soft: 3,
    dry: 0.87,
    worn: 0.29,
    tones: { straw: 0x827659 },
  },
];

/** A ragged fringe at the bays. */
export const WEST_GRASS = { line: edge, width: 3.1, soft: 1.7, tall: 0.45 };

/** Dish lamps stand in the spaces between groups of young shrubs. */
export const WEST_BANK = {
  rect: { x0: 166, x1: 234, z0: -211, z1: -96 },
  seed: 196,
  tracks: [VALLEY_TRACK, ...ribs.map(({ line, spread }) => ({ line, width: 2 * spread }))],
  trees: [
    { points: crest, kinds: { ridgeSpruce: 8, blackPine: 1, greenCedar: 1 }, apart: 3.4, rows: 1.08, size: [0.38, 0.65], kept: 0.88 },
    { points: scrub, kinds: { ash: 4, locust: 4, cedar: 1 }, apart: 3.6, size: [0.24, 0.51], kept: 0.85 },
    { points: saplings, kinds: { locust: 5, ash: 3 }, apart: 3.3, rows: 0.96, size: [0.16, 0.31], kept: 0.64 },
  ],
  shrubs: [
    { points: verge, kinds: { lilac: 2, thicket: 4, underwood: 3 }, apart: 1.8, size: [0.78, 1.45], kept: 0.94 },
    { points: face, kinds: { bunchGrass: 5, thistle: 2, underwood: 1, ailanthus: 3 }, apart: 1.45, size: [0.36, 1.18], kept: 0.76 },
    { points: scrub, kinds: { thicket: 4, ailanthus: 2, underwood: 3 }, apart: 2.5, size: [0.75, 1.6], kept: 0.83 },
  ],
  ways: [
    {
      line: edge,
      width: 0,
      plants: [
        { kinds: ['ailanthus', 'bunchGrass', 'ailanthus'], every: 1.76, side: 1, back: 1.46, loose: 0.15, needs: 0.64, size: [0.75, 1.23] },
        { kinds: ['ailanthus', 'bunchGrass', 'underwood'], every: 2.1, side: 1, back: 2.5, loose: 0.27, needs: 0.7, size: [0.68, 1.35] },
        { kinds: ['bunchGrass', 'thistle'], every: 1.5, side: 1, back: 1.47, loose: 0.35, needs: 0.26, size: [0.6, 1.1] },
      ],
    },
  ],
};
