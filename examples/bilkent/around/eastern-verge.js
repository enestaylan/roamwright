/**
 * The two sides of the hollow under 1598. Locust and young ash close over the falling ground beyond the
 * parking bays (around/42,93). Across the hollow, scattered cedars and rough grass flank the higher road
 * (north/22, lojmans/72–74). The course and depth of the dry ditch at the foot of the slope are estimates.
 * @module
 */
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

/** The bottom runs north, below the raised lip of the verge. Heights follow the bend of the road. */
export const DRY_DITCH = {
  width: 1.2,
  flat: 0,
  blend: 3.4,
  line: [
    [353.5, -46.48, -348],
    [349.6, -46.44, -339],
    [347.4, -46.35, -331],
    [348.8, -46.2, -320],
    [348, -46.12, -312],
    [345.8, -46.04, -304],
    [338.8, -45.95, -295],
    [332.9, -45.81, -286],
    [331.2, -45.7, -277],
    [330.3, -45.55, -269],
    [328.6, -45.44, -263],
    [321.9, -45.05, -247],
    [314.6, -44.65, -231],
    [308.7, -44.12, -215],
  ],
};

const ditch = DRY_DITCH.line.map(([x, , z]) => [x, z]),
  lip = read('213,-247 216,-228 220,-209 224,-199 225,-176 227,-168 232,-161'),
  upper = read('213,-244 224,-247 229,-225 223,-212 231,-193 226,-186 218,-202 215,-224'),
  lower = read('223,-191 235,-196 243,-184 243,-171 234,-162 226,-166 223,-175'),
  slope = read('356,-349 362,-347 357,-324 360,-310 345,-292 337,-271 330,-266 334,-289 350,-310 350,-335'),
  turn = read('329,-260 333,-250 318,-224 317,-211 306,-205 313,-223'),
  youngWood = { valleyLocust: 7, ash: 2, maple: 1 },
  scrub = { underwood: 4, dryBrush: 3, dryBramble: 2, thistle: 1 },
  straw = { bunchGrass: 5, thistle: 3, broom: 1 };

/** The tawny rim of the parking street and the gravel bed of the ditch. */
export const VERGE_COVER = [
  {
    points: [...besideLine(lip, 2.5), ...besideLine(lip, -2.5).reverse()],
    soft: 3,
    dry: 0.97,
    damp: 0,
    worn: 0.32,
    tones: { straw: 0xc4a07b, earth: 0xb99677 },
  },
  {
    points: [...besideLine(ditch, 1), ...besideLine(ditch, -1).reverse()],
    soft: 1.6,
    dry: 0.98,
    damp: 0,
    worn: 0.74,
    stony: 0.67,
    tones: { earth: 0x948066, stones: 0x998d74 },
  },
];

/** Longer grass at the back of the bays and up the slope beyond the dry channel. */
export const VERGE_GRASS = [
  { line: lip, width: 4, soft: 2, tall: 0.54 },
  { line: ditch, width: 7, soft: 3, tall: 0.73 },
];

/** Clumps with gaps down to the lower lane. Keep the channel open between the cedars. */
export const EASTERN_VERGE = {
  rect: { x0: 204, x1: 366, z0: -355, z1: -155 },
  seed: 159,
  tracks: [{ line: ditch, width: DRY_DITCH.width }],
  trees: [
    { points: lower, kinds: youngWood, apart: 3.7, size: [0.49, 0.77], kept: 0.91 },
    { points: upper, kinds: youngWood, apart: 4.3, size: [0.36, 0.73], kept: 0.76 },
    { points: slope, kinds: { greenCedar: 4, blackPine: 1 }, apart: 6.8, size: [0.35, 0.7], kept: 0.59 },
    { points: turn, kinds: { cedar: 3, ash: 1 }, apart: 7, size: [0.33, 0.61], kept: 0.52 },
  ],
  shrubs: [
    { points: lower, kinds: scrub, apart: 1.85, size: [0.81, 1.65], kept: 0.86 },
    { points: upper, kinds: scrub, apart: 2.15, size: [0.56, 1.47], kept: 0.69 },
    { points: turn, kinds: straw, apart: 2.8, size: [0.53, 1.05], kept: 0.56 },
    { points: slope, kinds: straw, apart: 3.1, size: [0.45, 1.2], kept: 0.41 },
  ],
};
