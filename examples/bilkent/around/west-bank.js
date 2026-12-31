/**
 * The open cut west of 1598, seen from the hatched bays (north/32, around/45 and 95–97).
 * The track climbing south is visible only to the first bend. Its course under the trees to the lawn is an estimate.
 * @module
 */
import { bareLot, brokenRelief } from 'roamwright/geometry/ground/bare-lot.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

// What feet, rain and sun leave of the ground here: straw, grit, broken stone.
const TONES = { grass: 0x74744a, straw: 0xa3936c, earth: 0xcdbb9c, stones: 0xc4b8a2 },
  // The dark shoulder under the ridge, and the pale fan of fine earth between the lamps and the young wood (around/96).
  SHOULDER = bareLot({
    outline: read('203.5,-148 208,-146.5 212.5,-140.5 214.5,-134 209,-127.5 201,-128 195.5,-134 194,-143 198,-148.5'),
    ...{ turf: null, weeds: [], earth: 0x978a74, seed: 3 },
    cover: { soft: 2.6, stony: 0.62, worn: 0.86, tones: TONES },
    patches: [
      [208, -141, 4, 0.86],
      [203, -133, 5, 1.1],
      [199, -141, 4, 0.8],
      [210, -133, 3, 1.12],
    ],
    grown: [
      [205, -137, 2.6],
      [198, -132, 2.4],
      [209, -130, 2],
    ],
    runs: [
      { line: read('200,-134 205,-140 209,-143'), width: 4.6, light: 1.14 },
      { line: read('203,-130 209,-133 213,-136'), width: 4, light: 1.1 },
    ],
    scree: { foot: read('201,-149.5 207.5,-148 213,-141 215.5,-134'), many: 2.6, size: [0.07, 0.4], light: 0.95, seed: 5 },
  }),
  FAN = bareLot({
    outline: read('190,-151 195,-150 201,-150.5 205,-154.5 204,-159.5 198.5,-159.5 193,-157 188.5,-154'),
    ...{ turf: null, weeds: [], earth: 0xb3a48b, seed: 8 },
    cover: { soft: 2.2, stony: 0.34, worn: 0.94, tones: TONES },
    patches: [
      [194, -153.5, 3, 0.9],
      [201, -156, 3, 1.08],
    ],
    runs: [{ line: read('190,-152.5 197,-154 203,-157'), width: 7, light: 1.12 }],
    scree: { foot: read('201,-150 205.5,-154.5 204.5,-160'), many: 2.4, size: [0.06, 0.3], bands: 3, light: 0.98, seed: 9 },
  }),
  // The ragged ledge that comes out of the shoulder, and what broke off it.
  ledge = [
    { line: read('196,-146 199,-144.5 202,-143.5'), count: 26, size: [0.35, 1.5], spread: 1.3, colour: 0x6b6862 },
    { line: read('200,-142.5 203.5,-140 205,-137'), count: 17, size: [0.22, 1], spread: 1.2, colour: 0x77736a },
    { line: read('199,-147.5 203.5,-145 207.5,-142'), count: 34, size: [0.08, 0.5], spread: 1.7, colour: 0x857e71 },
  ];

/** The two bare faces beside the bays: `areas` of the laid ground, and `cover` of `createNaturalCover`. */
export const BARE_FACES = { areas: [...SHOULDER.areas, ...FAN.areas], cover: [...SHOULDER.cover, ...FAN.cover] };

/** The broken ledge, scree at its foot and clods washed down the two shoulders (around/95–97). */
export const LEDGES = { seed: 196, seams: [...ledge, ...SHOULDER.seams, ...FAN.seams] };

/** The cut is no plane: two shoulders, the gully between them where the brush stands, and lumps. Metres over the land of the map. */
export const cutRelief = brokenRelief({
  outline: read('182,-166 196,-168 203.5,-160 210,-149 217,-138.5 215,-130 208,-123 196,-122 186,-130 180,-146'),
  humps: [
    [203, -138, 9, 1.5],
    [195, -154, 7, 1.1],
    [207, -131, 6, 0.6],
  ],
  gullies: [
    { line: read('188,-146 197,-149 205,-152'), width: 6, deep: 0.7 },
    { line: read('199,-130 206,-135.5 212,-138'), width: 3.6, deep: 0.45 },
  ],
  ...{ rough: 0.5, lump: 5, fade: 4.5, seed: 41 },
});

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

/** Straw and litter over the rest of the slope, thinner towards the bare faces, which are laid last. */
export const WEST_COVER = [
  { points: face, soft: 5, dry: 0.96, damp: 0, worn: 0.4, stony: 0.2, tones: { ...TONES, earth: 0xb5a384 } },
  ...BARE_FACES.cover,
];

/** A ragged fringe at the bays. */
export const WEST_GRASS = { line: edge, width: 3.1, soft: 1.7, tall: 0.45 };

/** Dish lamps stand in the spaces between groups of young shrubs. */
export const WEST_BANK = {
  rect: { x0: 166, x1: 234, z0: -211, z1: -96 },
  seed: 196,
  tracks: [VALLEY_TRACK, ...ledge.map(({ line, spread }) => ({ line, width: 2 * spread }))],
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
