/**
 * The bank between the market and the bend of 1598. The orchard thins out at the gardeners' yard. Farther down,
 * the west side of the glasshouses lies in shade, with young trees in short rows across the dry eastern slope.
 * The runs of the tracks under the crowns, and the mix of the young trees, are estimates.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { treeStems } from 'roamwright/geometry/maps/map-woods.js';
import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';

const orchard = read('232,-382 257,-388 266,-376 258,-363 261,-348 243,-352 233,-365'),
  shade = read('215,-368 230,-375 233,-353 244,-341 236,-316 238,-300 227,-281 230,-258 220,-244 213,-262 217,-292 213,-314 221,-337'),
  hollow = read('279,-348 302,-353 316,-344 300,-326 292,-303 280,-295 274,-310 280,-329'),
  foot = read('310,-343 335,-350 330,-312 312,-285 305,-264 286,-230 266,-244 281,-264 294,-281 306,-319'),
  upper = read('257,-312 268,-320 275,-303 267,-289 273,-270 268,-250 255,-242 248,-251'),
  scrub = { underwood: 5, bunchGrass: 2, thistle: 1 },
  young = { greenCedar: 7, blackPine: 2, cedar: 1 };

/** The same grass, soil and litter as on the slope above the yard. */
export const BANK_COVER = [
  { points: orchard, cover: 'dry' },
  { points: shade, cover: 'green' },
  { points: hollow, cover: 'litter' },
  { points: foot, cover: 'dry' },
  { points: upper, cover: 'dry' },
];

/** Worn earth from the yard to the two houses. The tracks are worn into the turf, never raised above it. */
export const GARDEN_TRACKS = [
  { line: read('291,-354 289,-346 279,-341 268,-340 260,-340 259.2,-335.8'), width: 2.3, worn: 0.91 },
  { line: read('279,-341 275,-331 276,-320 273,-308 271,-297 267,-288 257,-286 256.5,-280 253.7,-276.9'), width: 1.8, worn: 0.85 },
];

/**
 * @param {object} place Roads, buildings, clear ground and bough widths of the staff quarter.
 * @param {number[]} stems What already stands here, as the numbers of mapTrees.
 * @param {object[]} beds Existing hedges and shrubs along the walls and roads.
 * @returns {{ trees: object[], shrubs: object[] }} What fits between them on the lower bank.
 */
export function marketBank(place, stems, beds) {
  const rect = { x0: 208, x1: 340, z0: -390, z1: -224 },
    hedges = beds.filter(({ x, z }) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1);
  return standWoodsAmong({
    ...place,
    roads: [...place.roads, ...GARDEN_TRACKS],
    things: [...(place.things ?? []), ...treeStems(stems, { rect, r: 2.6 }), ...hedges.map(({ x, z }) => ({ x, z, r: 1.3 }))],
    seed: 137,
    trees: [
      { points: orchard, kinds: { maple: 3, ash: 3, redPlum: 2 }, apart: 5.6, rows: 0.84, size: [0.27, 0.5], kept: 0.65 },
      { points: shade, kinds: { ash: 4, maple: 3, blackPine: 2, redPlum: 1 }, apart: 5, size: [0.48, 0.93], kept: 0.87 },
      { points: hollow, kinds: { blackPine: 5, maple: 3, ash: 2 }, apart: 4.9, size: [0.5, 0.9], kept: 0.84 },
      { points: foot, kinds: young, apart: 4.7, rows: 0.42, size: [0.34, 0.7], kept: 0.76 },
      { points: upper, kinds: { ash: 2, redPlum: 1, greenCedar: 2 }, apart: 6.2, size: [0.3, 0.6], kept: 0.53 },
    ],
    shrubs: [
      { points: shade, kinds: scrub, apart: 2.9, size: [0.57, 1.15], kept: 0.55 },
      { points: hollow, kinds: scrub, apart: 3, size: [0.48, 1.12], kept: 0.54 },
      { points: foot, kinds: { bunchGrass: 5, thistle: 3, underwood: 1 }, apart: 3.6, size: [0.45, 1.1], kept: 0.42 },
      { points: upper, kinds: scrub, apart: 3.8, size: [0.36, 0.85], kept: 0.43 },
    ],
  });
}
