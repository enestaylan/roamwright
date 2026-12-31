/**
 * The open cut west of 1598, seen from the hatched bays (north/32, around/45 and 95–97).
 * The track climbing south is visible only to the first bend. Its course under the trees to the lawn is an estimate.
 * @module
 */
import { bareLot, brokenRelief } from 'roamwright/geometry/ground/bare-lot.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

// What feet, rain and sun leave of the ground here: straw, grit, broken stone.
const TONES = { grass: 0x6e6b49, straw: 0x897a62, earth: 0x8c7c62, stones: 0x877c69 },
  // Dry tufts stand on both sides of where the earth breaks through, so that no line shows.
  RIM = [
    {
      kinds: ['dryGrass', 'dryGrass', 'thistle', 'dryGrass', 'yarrow'],
      every: 0.62,
      back: -0.5,
      deep: 1.7,
      loose: 0.7,
      chance: 0.6,
      needs: 0.3,
      size: [0.4, 1],
    },
  ],
  // The dark shoulder under the ridge, and the pale fan of fine earth between the lamps and the young wood (around/96).
  SHOULDER = bareLot({
    outline: read('203.5,-148 208,-146.5 212.5,-140.5 214.5,-134 209,-127.5 201,-128 195.5,-134 194,-143 198,-148.5'),
    ...{ turf: null, weeds: RIM, earth: 0x786a54, shades: 0.3, seed: 3 },
    cover: { soft: 2.6, stony: 0.62, worn: 0.86, tones: TONES },
    patches: [
      [208, -141, 4, 0.93],
      [203, -133, 5, 1.05],
      [199, -141, 4, 0.91],
      [210, -133, 3, 1.05],
    ],
    runs: [
      { line: read('200,-134 205,-140 209,-143'), width: 4.6, light: 1.07 },
      { line: read('203,-130 209,-133 213,-136'), width: 4, light: 1.05 },
    ],
    scree: { foot: read('201,-149.5 207.5,-148 213,-141 215.5,-134'), many: 4, size: [0.05, 0.3], light: 0.95, seed: 5 },
  }),
  FAN = bareLot({
    outline: read('190,-151 195,-150 201,-150.5 205,-154.5 204,-159.5 198.5,-159.5 193,-157 188.5,-154'),
    ...{ turf: null, weeds: RIM, earth: 0x837259, shades: 0.3, seed: 8 },
    cover: { soft: 2.2, stony: 0.34, worn: 0.94, tones: TONES },
    patches: [
      [194, -153.5, 3, 0.95],
      [201, -156, 3, 1.04],
    ],
    runs: [{ line: read('190,-152.5 197,-154 203,-157'), width: 7, light: 1.05 }],
    scree: { foot: read('201,-150 205.5,-154.5 204.5,-160'), many: 3.6, size: [0.05, 0.24], bands: 4, light: 0.98, seed: 9 },
  }),
  // The ragged ledge that comes out of the shoulder, and what broke off it.
  ledge = [
    { line: read('197,-146 200,-145 203,-144'), count: 60, size: [0.28, 1.2], spread: 1.35, kind: 'block', colour: 0x7e7b73 },
    { line: read('198,-145 201,-143.5 204,-142'), count: 44, size: [0.2, 0.95], spread: 1.5, kind: 'slab', colour: 0x858178 },
    { line: read('201,-142 204,-139 205,-136'), count: 24, size: [0.16, 0.7], spread: 1.2, kind: 'slab', colour: 0x8a8477 },
    { line: read('199,-147.5 203.5,-145.5 207.5,-142'), count: 60, size: [0.06, 0.34], spread: 1.7, colour: 0x7a7365 },
  ];

/** The two bare faces beside the bays: `areas` of the laid ground, and `cover` of `createNaturalCover`. */
export const BARE_FACES = { areas: [...SHOULDER.areas, ...FAN.areas], cover: [...SHOULDER.cover, ...FAN.cover] };

/** The broken ledge, scree at its foot and clods washed down the two shoulders (around/95–97). */
export const LEDGES = { seed: 196, seams: [...ledge, ...SHOULDER.seams, ...FAN.seams] };

/** The cut is no plane: two shoulders, the gully between them where the brush stands, and lumps. Metres over the land of the map. */
export const cutRelief = brokenRelief({
  outline: read('182,-166 196,-168 203.5,-160 210,-149 215.5,-139.5 213,-130 206,-123 196,-122 186,-130 180,-146'),
  humps: [
    [203, -139, 8, 1.9],
    [195, -154, 7, 1.4],
    [207, -131, 5, 0.7],
  ],
  gullies: [
    { line: read('188,-146 197,-149 205,-152'), width: 6, deep: 1 },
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
    '221,-144 221.6,-140 222.8,-136 223.4,-132 222.2,-127.5 219,-122.5 215,-117.5 211,-112.5 208.7,-107 207,-97 205,-89 201,-80 199,-72 200,-61 204,-46 203,-32 199,-15 197,-3 198,11 196,22 190,39 188,51 191,66 194,78',
  ),
  width: 2.7,
  surface: 'soil',
  colour: 0xcfc2a8,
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
  mouth = read('215,-142 226,-139 238,-130 233,-120 224,-124 215,-117 209,-122 214,-130'),
  edge = read('203.8,-161.6 216.6,-141.7');

/** Straw and litter over the rest of the slope, thinner towards the bare faces, which are laid last. */
export const WEST_COVER = [
  { points: face, soft: 5, dry: 0.96, damp: 0, worn: 0.4, stony: 0.2, tones: TONES },
  // dry grass from the foot of the shoulder round the track's mouth to the young wood (around/95)
  {
    points: mouth,
    ...{ soft: 3.5, dry: 0.86, damp: 0, worn: 0.05, stony: 0.12, tones: { ...TONES, straw: 0x867c60 } },
  },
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
    {
      points: face,
      kinds: { dryGrass: 9, thistle: 3, yarrow: 2, underwood: 1, ailanthus: 2 },
      apart: 1.05,
      size: [0.36, 1.12],
      kept: 0.8,
    },
    { points: mouth, kinds: { dryGrass: 8, underwood: 2, thistle: 2, yarrow: 1 }, apart: 1.2, size: [0.5, 1.1], kept: 0.72 },
    { points: scrub, kinds: { thicket: 4, ailanthus: 2, underwood: 3 }, apart: 2.5, size: [0.75, 1.6], kept: 0.83 },
  ],
  ways: [
    ...SHOULDER.rows,
    ...FAN.rows,
    {
      line: edge,
      width: 0,
      plants: [
        { kinds: ['ailanthus', 'dryGrass', 'ailanthus'], every: 1.76, side: 1, back: 1.46, loose: 0.15, needs: 0.8, size: [1.05, 1.6] },
        { kinds: ['ailanthus', 'dryGrass', 'underwood'], every: 2.1, side: 1, back: 2.5, loose: 0.27, needs: 0.8, size: [0.8, 1.45] },
        { kinds: ['dryGrass', 'thistle'], every: 1.5, side: 1, back: 1.47, loose: 0.35, needs: 0.26, size: [0.6, 1.1] },
      ],
    },
  ],
};
