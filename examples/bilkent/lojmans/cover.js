/**
 * How the ground lies in the staff's quarter and on the hill beside it: brown needles under the pines, leaves and bare earth under the ash, dry grass in the gardens,
 * straw on the open slope. All of it goes over from one into the other.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BANK_COVER } from '../around/market-bank.js';
import { PINE_FLOOR } from '../data/northern-verges.js';
import { PARTS, QUARTER } from './wood.js';

// soft: metres over which it goes over into what is beside it
const LIES = {
  needles: { soft: 3, dry: 0.92, damp: 0, worn: 0.3, stony: 0.05, tones: { straw: 0x7c6650, earth: 0x73604c } },
  litter: { soft: 4, dry: 0.62, damp: 0.08, worn: 0.36, stony: 0.08, tones: { straw: 0x7e7053, earth: 0x776852, grass: 0x575f3b } },
  green: { soft: 4, dry: 0.28, damp: 0.25, worn: 0.12, tones: { grass: 0x5e6e38 } },
  dry: { soft: 5, dry: 0.8, damp: 0, worn: 0.24, stony: 0.2, tones: { straw: 0x9a8f6b, earth: 0x90806a, grass: 0x6d7046 } },
};

/** The land north of the campus as far as it is laid finely, metres. */
const top = '-446,-1000 164,-1018 476,-987 461,-530 488,-361 422,-315 340,-344',
  west = '200,-412 120,-446 84,-392 20,-408 -416,-416',
  south =
    '332,-303 322,-283 314,-260 299,-241 284,-249 264,-253 251,-245 236,-251 218,-260 224,-297 216,-328 225,-371 200,-412 120,-446 84,-392';
// The dry ground peters out in two uneven steps before the painted area ends, or its colour breaks off in a line across the green.
const HILL = readMapLine(
    `${top} ${south} 20,-418 -30,-446 -72,-431 -112,-452 -150,-436 -186,-462 -214,-444 -246,-458 -272,-433 -318,-450 -360,-436 -416,-460`,
  ),
  FRINGE = readMapLine(
    `${top} ${south} 20,-411 -24,-431 -58,-416 -90,-436 -128,-419 -168,-441 -196,-424 -232,-443 -262,-419 -292,-428 -330,-432 -372,-418 -416,-437`,
  ),
  ground = readMapLine(`${top} 338,-311 322,-287 320,-266 300,-221 271,-225 248,-230 224,-224 206,-237 207,-281 206,-322 206,-354 ${west}`);

/** @returns {object} The area of the land whose colour is its cover's. */
export const coveredGround = () => ({ surface: 'grass', colour: 0x8a8259, wear: 0.5, seed: 4, covered: true, points: ground });

/** @returns {object[]} Rows of `areas` for `createNaturalCover`: the later over the earlier. */
export const quarterCover = () => [
  { points: FRINGE, soft: 7, dry: 0.42, damp: 0.08, worn: 0.16, tones: { straw: 0x868159, earth: 0x7d765a, grass: 0x626c40 } },
  { points: HILL, soft: 8, dry: 0.7, damp: 0.02, worn: 0.24, stony: 0.12, tones: { straw: 0x958b68, earth: 0x887862, grass: 0x6a6d45 } },
  { points: QUARTER, soft: 5, dry: 0.58, damp: 0.05, worn: 0.32, tones: { straw: 0x8e8362, earth: 0x837460, grass: 0x626a42 } },
  ...[...PARTS, ...BANK_COVER].filter(({ cover }) => cover).map(({ points, cover }) => ({ ...LIES[cover], points })),
  { points: readMapLine(PINE_FLOOR.line), ...PINE_FLOOR.cover },
];
