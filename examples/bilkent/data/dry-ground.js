/**
 * The dry ground west of the sports hall, as Street View of July 2020 has it: the slope of straw under the road's bend, with its guard rail and what little grows there, and the strip of gravel between
 * 1598. Cadde and the great car park, with its row of ash and maple. Metres as in `map.js`; colours measured in the photographs.
 * @module
 */

import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

// The earth yard in nanotam-unam/02. The mesh and posts follow around/43, with the returns estimated behind the parked cars.
const yard =
  '-283.8,128 -245.5,128.4 -243.3,130.8 -232.1,220.9 -233.9,223.7 -262.9,224.7 -264.4,238.1 -278.3,242.8 -316,241 -313,181 -289,177';
/** The galvanised mesh between the yard and the three banks of parking. */
export const WORKS_WIRE = { line: readMapLine(yard).slice(0, 9), high: 1.95, post: 3.1, colour: 0x999c9b };

/** Darker spoil along the cut and wheels in the earth. The scar across the yard runs up to the fence in nanotam-unam/02. */
export const WORKS_GROUND = [
  { points: readMapLine('-313,181 -289,177 -284,130 -279,130 -280,162 -284,184 -303,186 -309,190 -311,211 -315,219'), colour: 0x59423a },
  { points: readMapLine('-312,216 -308,225 -291,228 -260,227 -264,238 -278,243 -316,241'), colour: 0x5d4440 },
  { points: readMapLine('-264,132 -246,131 -240,176 -249,172 -253,162 -256,143'), colour: 0x75574c },
  { line: readMapLine('-309,207 -295,200 -279,192 -270,187 -254,184 -240,181'), width: 1.6, colour: 0x503e39 },
  { line: readMapLine('-281,135 -282,156 -282,167 -279,181 -269,201 -260,213 -253,216 -239,218'), width: 3.4, colour: 0x785a50 },
  { line: readMapLine('-279,136 -280,158 -279,168 -277,180 -266,200 -258,211 -252,214 -241,215'), width: 0.54, colour: 0x85695c },
].map(area => ({ ...area, surface: 'soil', wear: 0.85 }));

const STRAW = { grass: 0x8f8455, straw: 0xb39d70, earth: 0xb09c78, stones: 0xcfc3ad },
  GRAVEL = { grass: 0x7f7a50, straw: 0xc0aa7c, earth: 0xbda988, stones: 0xcbbca0 };

/** `line` round each, its `turf` as an area of the ground, and how that is covered, as an area of `createNaturalCover`, with what is left `unmown`; `trees` and `low` along the lines of its `rows`, as `plantWays` takes them. */
export const DRY_GROUND = [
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
]; // prettier-ignore

/** Single trees on them, `x,z` each and how tall: round locusts and an ash on the crest of the slope. */
export const DRY_TREES = {
  locust: ['-109.5,266.5 -114.6,259.4', 0.62],
  ash: ['-111.8,273.4 -101.5,262 -100.8,281', 0.46],
};
/** And shrubs: the great green one by the rail, and a few that the drought keeps small. */
export const DRY_SHRUBS = [
  { at: '-122.6,291.2', kind: 'lilac', reach: 1.25, count: 6, size: [0.95, 1.3] },
  { at: '-111,287.5 -106.4,296 -114.6,283 -104,275.4', kind: 'underwood', reach: 0.35, count: 2, size: [0.7, 1] },
  { at: '-119.2,299 -121.4,311 -110.2,303.4 -112.4,277.6 -103.6,287 -119.8,285.4 -106.8,281', kind: 'bunchGrass', reach: 1.6, count: 5, size: [0.8, 1.25] },
]; // prettier-ignore

/** The sun-bleached asphalt of the car park on 1598. Cadde. */
export const PALE_ASPHALT = 0xb5b0a4;

/** West of the sports hall, facing the traffic to the right. The posts follow the back of the kerb round the bend between the two drives (south-middle/30, 112, 118). */
export const GUARD_RAIL = {
  bolts: true,
  reflector: 0xa72a1c,
  line: readMapLine(
    '-142.5,288 -139,288.2 -135.8,288.95 -132.8,290.45 -130.25,292.72 -128.45,295.45 -127.4,298.9 -126.25,306.4 -124,322.2 -123.22,325.3 -122.02,328.9',
  ),
};
