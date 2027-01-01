/**
 * The dry ground west of the sports hall, as Street View of July 2020 has it: the slope of straw under the road's bend, with its guard rail and what little grows there, and the strip of gravel between
 * 1598. Cadde and the great car park, with its row of ash and maple. Metres as in `map.js`; colours measured in the photographs.
 * @module
 */

import { FORECOURT_EARTH } from './ee-forecourt.js';
import { NORTHERN_SHRUBS, NORTHERN_VERGES } from './northern-verges.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

// The earth yard in nanotam-unam/02. The mesh and posts follow around/43, with the returns estimated behind the parked cars.
const yard =
  '-283.8,128 -245.5,128.4 -243.3,130.8 -232.1,220.9 -233.9,223.7 -262.9,224.7 -264.4,238.1 -278.3,242.8 -316,241 -313,181 -289,177';
/** Roadside run, with the short returns kept clear of tree trunks. */
export const WORKS_FRONT = readMapLine('-205.15,220.2 -203.87,220 -194.1,290 -195.29,290.18');

/** The earth yard behind the bays and the separate roadside fence (around/43, 47 and south-middle/71).
 * The walk and drive open towards 7. Cadde. The far ends turn into the planted strip. */
export const WORKS_WIRE = {
  high: 1.95,
  post: 3.1,
  colour: 0x999c9b,
  runs: [
    { line: readMapLine(yard).slice(0, 9) },
    {
      line: WORKS_FRONT,
      gates: [
        { at: 33.68, width: 1.95, open: 1.64 },
        { at: 37.12, width: 3.86, open: 1.56, pair: true },
      ],
      high: 2.19,
      roundPosts: true,
      braced: true,
      half: 0.056,
      colour: 0xe6ebee,
    },
  ],
};

// Darker spoil along the cut and wheels in the earth. The scar across the yard runs up to the fence in nanotam-unam/02.
const tracks = [
  { points: readMapLine('-313,181 -289,177 -284,130 -279,130 -280,162 -284,184 -303,186 -309,190 -311,211 -315,219'), colour: 0x59423a },
  { points: readMapLine('-312,216 -308,225 -291,228 -260,227 -264,238 -278,243 -316,241'), colour: 0x5d4440 },
  { points: readMapLine('-264,132 -246,131 -240,176 -249,172 -253,162 -256,143'), colour: 0x75574c },
  { line: readMapLine('-309,207 -295,200 -279,192 -270,187 -254,184 -240,181'), width: 1.6, colour: 0x503e39 },
  { line: readMapLine('-281,135 -282,156 -282,167 -279,181 -269,201 -260,213 -253,216 -239,218'), width: 3.4, colour: 0x785a50 },
  { line: readMapLine('-279,136 -280,158 -279,168 -277,180 -266,200 -258,211 -252,214 -241,215'), width: 0.54, colour: 0x85695c },
].map(area => ({ ...area, surface: 'soil', wear: 0.85 }));

/** Two separate mouths between 7. Cadde and the tactile walk (around/43 and south-middle/32).
 * The drive turns north towards the gap between the last bays. The dry tongue in between carries the stays. */
export const WORKS_ENTRIES = [
  {
    points: readMapLine('-201.6,252.35 -198.1,251.92 -197.83,253.95 -201.4,254.48'),
    surface: 'setts',
    seed: 3,
    wear: 0.45,
    colour: 0xf2f2e1,
    edge: { width: 0.12, colour: 0xb1afa6 },
  },
  {
    points: readMapLine('-201.25,255.25 -197.51,255.48 -197.04,259.66 -200.25,259.48'),
    surface: 'asphalt',
    wear: 0.8,
    colour: 0xe1d6bf,
  },
];

/** The approaches over the verge and the tracks across the works yard. */
export const WORKS_GROUND = [...tracks, ...WORKS_ENTRIES];

const STRAW = { grass: 0x8f8455, straw: 0xb39d70, earth: 0xb09c78, stones: 0xcfc3ad },
  GRAVEL = { grass: 0x7f7a50, straw: 0xc0aa7c, earth: 0xbda988, stones: 0xcbbca0 };

/** `line` round each, its `turf` as an area of the ground, and how that is covered, as an area of `createNaturalCover`, with what is left `unmown`; `trees` and `low` along the lines of its `rows`, as `plantWays` takes them. */
export const DRY_GROUND = [
  {
    line: '-202,245 -199.47,244.8 -196.65,264.6 -199.5,265.1',
    turf: { surface: 'soil', colour: 0xa28753, wear: 0.62 },
    cover: { soft: 0.6, dry: 0.98, damp: 0, stony: 0.32, worn: 0.52, tones: STRAW },
  },
  {
    line: '-117.8,252 -110,247 -99,240 -96.8,250 -97.8,275 -99.6,297 -103,311 -117.5,314 -118.4,333 -123.4,333 -125,320 -126.7,305 -127.8,298.5 -129.4,295.2 -131.6,292.6 -135,290.2 -139.5,288.8 -143.8,288.6 -143.8,287 -117.8,277.6',
    turf: { surface: 'grass', colour: 0xbb9f72, wear: 0.6, seed: 4, covered: true },
    cover: { soft: 4, dry: 0.97, damp: 0, stony: 0.3, worn: 0.16, tones: STRAW },
    unmown: { line: '-124,316 -121,300 -109,272 -106,254', width: 17, soft: 4, tall: 0.42 },
  },
  {
    line: '-183.6,215 -180.6,214.6 -178.9,225 -175.4,242 -172.2,262 -168.2,291 -170.5,294.6 -174,294.6 -178.8,264 -182.9,222',
    turf: { surface: 'soil', colour: 0xc2b092, wear: 0.6, seed: 4 },
    cover: { soft: 0.8, dry: 0.95, damp: 0, stony: 0.62, worn: 0.5, tones: GRAVEL },
    rows: [
      {
        line: '-181.2,220.5 -178.6,243 -175.6,263 -171.4,291',
        trees: [
          { kinds: ['maple', 'ash'], run: 5, every: 5.6, back: -0.9, deep: 1.6, side: 1, loose: 0.22, chance: 0.94, needs: 2.2, size: [0.42, 0.62] },
          { kinds: ['ash', 'maple', 'ash'], run: 4, every: 12.5, back: 0.4, deep: 0.8, side: -1, loose: 0.4, chance: 0.8, apart: 2.2, needs: 2, size: [0.3, 0.46] },
        ],
        low: [{ kinds: ['underwood', 'bunchGrass', 'bunchGrass', 'thistle'], every: 2.6, back: -1.4, deep: 3.4, loose: 0.8, chance: 0.6, needs: 0.5, size: [0.3, 0.6] }],
      },
    ],
  },
  {
    line: yard,
    turf: { surface: 'soil', colour: 0x6c4b45, wear: 0.75, seed: 4 },
    cover: { soft: 3, dry: 0.95, damp: 0, stony: 0.45, worn: 0.92, tones: { ...STRAW, earth: 0x6c4b45, stones: 0xaa9281 } },
    unmown: { line: '-246,130 -239,186 -234,221 -259,223', width: 2.4, soft: 1.5, tall: 0.36 },
    rows: [
      {
        line: '-246.7,133 -240,183 -235,220',
        trees: [{ kinds: ['ash', 'locust'], every: 12, back: 0.4, deep: 1.2, side: 1, loose: 0.2, chance: 0.44, needs: 2, size: [0.34, 0.58] }],
        low: [{ kinds: ['thistle', 'bunchGrass', 'underwood'], every: 2.1, back: 0.3, deep: 1.7, loose: 0.2, chance: 0.72, needs: 0.5, size: [0.45, 0.95] }],
      },
    ],
  },
  // The aerial view (south-middle/32) shows the loop open inside. In 118 the rail and the hall can be seen across it.
  {
    line: '-161,333 -159,312 -155,300 -149,295 -140,294 -134,298 -128,332 -146,344 -157,349',
    turf: { surface: 'grass', colour: 0xae9168, wear: 0.68, seed: 4, covered: true },
    cover: { soft: 1, dry: 0.94, damp: 0, stony: 0.24, worn: 0.35, tones: STRAW },
    unmown: { line: '-154,340 -144,330 -146,304', width: 12, soft: 4, tall: 0.23 },
  },
  // Pale crushed stone at the feet of the posts (south-middle/30 and 112).
  {
    line: '-142.8,288.6 -139.1,288.8 -136,289.55 -133.15,291 -130.75,293.1 -129.04,295.75 -128,299 -124.6,322.3 -123.8,325.45 -122.6,329.1 -121.1,328.6 -123,322 -123.82,318.2 -123.7,316.8 -124.75,314 -124.5,312 -125.8,306 -125.62,305 -126.35,302 -126.06,300.7 -126.9,299.5 -126.65,298.7 -127.9,296 -127.6,295 -129.1,293.6 -129.4,292.1 -131,291.3 -132.3,289.6 -135.4,288 -139,287.1 -142.5,286.9',
    turf: { surface: 'soil', colour: 0xede3d7, wear: 0.74, seed: 4 },
    cover: { soft: 0.3, dry: 1, damp: 0, stony: 0.96, worn: 0.46, tones: { ...GRAVEL, earth: 0xd1c1ac, stones: 0xece3d9 } },
    rows: [
      {
        line: '-141,287.5 -136,288.3 -132,290.3 -129,293.5 -126.8,298.7 -125.6,306.4 -123.4,322.1 -121.6,328.5',
        low: [{ kinds: ['bunchGrass', 'bunchGrass', 'thistle'], every: 0.4, back: -0.12, deep: 0.6, side: -1, loose: 0.23, chance: 0.78, needs: 0.24, size: [0.28, 0.62] }],
      },
    ],
  },
  // Straw on both sides of the wire between 1598 and the car park, down to the dormitories' junction (dorms/35).
  {
    line: '-195.25,290.4 -193.15,290.4 -191.75,300 -190.35,310 -188.95,320 -187.55,330 -186.55,336.4 -185.85,341 -184.35,348 -184.25,355 -183.75,361 -183.65,367 -184.25,370.2 -188.5,370.2 -188,361 -186.05,355 -186.85,348 -187.95,341 -188.55,336.4 -189.55,330 -190.95,320 -192.35,310 -193.85,300',
    turf: { surface: 'soil', colour: 0x8a7256, wear: 0.62, seed: 4 },
    cover: { soft: 0.6, dry: 0.98, damp: 0, stony: 0.4, worn: 0.5, tones: { grass: 0x786947, straw: 0x957d5b, earth: 0x8f7b61, stones: 0xb4a896 } },
    unmown: { line: '-194.1,291 -191,310 -188.15,330 -186.55,341 -185.6,354', width: 1.6, soft: 0.5, tall: 0.36 },
    rows: [
      {
        line: '-194.1,291 -191,310 -188.15,330 -186.55,341 -185.6,354 -185.6,369',
        low: [1, -1].map(side => ({ kinds: ['bunchGrass', 'bunchGrass', 'thistle'], every: 0.75, back: 0.62, deep: 0.5, side, loose: 0.25, chance: 0.75, needs: 0.24, size: [0.3, 0.6] })),
      },
    ],
  },
  ...NORTHERN_VERGES,
  ...FORECOURT_EARTH,
]; // prettier-ignore

/** Single trees on them, `x,z` each and how tall: round locusts and an ash on the crest of the slope. */
export const DRY_TREES = {
  // Young pines behind the roadside mesh, around/43 and 47.
  blackPine: ['-200.98,248.6 -201.86,242.5', 0.37],
  // Young trees rise through the oleasters to about four metres (north/60 and 121).
  youngBirch: ['103.1,-355.4 104.8,-353.15 107.2,-354.6 108.2,-351.4', 0.46],
  locust: ['-109.5,266.5 -114.6,259.4', 0.62],
  ash: ['-111.8,273.4 -101.5,262 -100.8,281', 0.46],
};
/** And shrubs: the great green one by the rail, and a few that the drought keeps small. */
export const DRY_SHRUBS = [
  { at: '-122.6,291.2', kind: 'lilac', reach: 1.25, count: 6, size: [0.95, 1.3] },
  { at: '-111,287.5 -106.4,296 -114.6,283 -104,275.4', kind: 'underwood', reach: 0.35, count: 2, size: [0.7, 1] },
  { at: '-119.2,299 -121.4,311 -110.2,303.4 -112.4,277.6 -103.6,287 -119.8,285.4 -106.8,281', kind: 'bunchGrass', reach: 1.6, count: 5, size: [0.8, 1.25] },
  { at: '-138,287.6 -133.4,289.2 -127.9,295 -126.5,300 -125.9,303.3 -125.5,306.7 -124,316.4 -123.1,323.1', kind: 'bunchGrass', reach: 0.55, count: 6, size: [0.35, 0.8] },
  { at: '-131.8,290.2 -130.6,291.4 -128.8,293.5 -127.15,298.3 -126.3,301.3 -124.6,310.3 -123,325', kind: 'thistle', reach: 0.38, count: 4, size: [0.27, 0.52] },
  { at: '-153,309 -150,301 -155,332.2 -142.6,333.3 -149.2,340 -138.6,318.8 -137.2,302.4 -144.7,313.8', kind: 'bunchGrass', reach: 2.7, count: 8, size: [0.55, 1] },
  { at: '-199.9,255.25 -198.82,255.16 -198.38,255.3 -199.98,251.12 -197.9,261.24 -199.45,254.89 -200.1,248.3 -199.5,250.75', kind: 'bunchGrass', reach: 0.67, count: 13, size: [0.55, 0.92] },
  ...NORTHERN_SHRUBS,
]; // prettier-ignore

/** The sun-bleached asphalt of the car park on 1598. Cadde. */
export const PALE_ASPHALT = 0xc4bfb3;

/** West of the sports hall, facing the traffic to the right. The posts follow the back of the kerb round the bend between the two drives (south-middle/30, 112, 118). */
export const GUARD_RAIL = {
  bolts: true,
  colour: 0x778693,
  lip: 0xf6faff,
  reflector: 0x821e11,
  line: readMapLine(
    '-142.5,288 -139,288.2 -135.8,288.95 -132.8,290.45 -130.25,292.72 -128.45,295.45 -127.4,298.9 -126.25,306.4 -124,322.2 -123.22,325.3 -122.02,328.9',
  ),
};

/** The low wall with a dark rail over the drop between the avenue's pavement and MA's forecourt (the left edge of south-middle/49). */
export const BRINK_RAIL = {
  ...{
    high: 1.1,
    post: 2,
    heads: 'none',
    rail: 0.022,
    colour: 0x2b2e30,
    wall: { high: 0.3, thick: 0.28, stuff: ['stone', 0xb3aa9d, 0.5] },
  },
  line: readMapLine('100.2,216.1 103.6,214.8 106.2,211.6 107.6,207.4 108,204.3'),
};
