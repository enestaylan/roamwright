/**
 * What stands on the open ground of the campus, one list for all: it is drawn from here, and whoever is out of doors goes round it. To set it out takes more than a second, for the ground is
 * asked at every step: a worker that has laid the ground does it (`worker.js`).
 * @module
 */
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { solidsOfRows } from 'roamwright/geometry/towns/furnished-ways.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { blocksOf } from 'roamwright/motion/towns/foot-blocks.js';
import { HOUSES } from './data/houses.js';
import { EXTRA_BLOCKS, EXTRA_ROWS } from './extras/index.js';
import { furniture } from './furnished.js';
import { crossings, doorsOfCampus } from './ground.js';
import { isOdeon } from './odeon/figures.js';
import { PLAIN } from './outskirts.js';
import { SLOPE_SHEDS } from './lojmans/slope.js';
import { PLAY_CLEAR } from './lojmans/playground.js';
import { quarterPlants } from './lojmans/wood.js';
import { plantedPlaces } from './planting-places.js';
import { ROUNDED } from './things.js';

/** The seed of all that grows and stands there. */
export const SEED = 11;

/** Paving and roads that keep grass out and ring underfoot. */
export const HARD = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile', 'drain', 'paint', 'marking', 'metal']);
const GROUND_COVER = new Set(['bunchGrass', 'thistle', 'yarrow', 'ivyMat']), // which one walks through
  TRUNK = 0.5, // metres about a tree's middle which nobody walks through
  BUSH = 0.55,
  TREE_NUMBERS = 5, // of each in the list of trees
  LOW_NUMBERS = 8; // of each in a bed's rows

// outlines beside the map's houses in which nothing grows
const BARE = [...SLOPE_SHEDS, ...PLAY_CLEAR];

/** The outlines of every house, `[x, z]`. */
export const outlines = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)];
const houseAt = createOutlineField(outlines);
/** @param {number} x @param {number} z @returns {boolean} Whether a place lies in no house: no grass grows in one, and no tree. */
export const isOutside = (x, z) => houseAt(x, z) < 0;

/** @param {number} x @param {number} z @returns {boolean} Whether blades of grass may grow there: in no house, and not on the Odeon's stone. */
export const isGrown = (x, z) => isOutside(x, z) && !isOdeon(x, z);

/**
 * @param {object} land The ground as it is laid.
 * @param {(x: number, z: number) => string} land.surfaceAt What it is of.
 * @param {(x: number, z: number) => number} land.groundAt Its height, metres.
 * @param {object[]} roads The roads of `campusGround`, between which the wood of the staff's quarter stands.
 * @returns {{ furnished: object[], trees: Float32Array, pits: object[], low: object[], solids: object[], blocks: { x: number, z: number, r: number }[] }} `furnished`: rows for `buildInSquares`, and `solids` what of
 *   them bars the way; `trees`, `pits` and `low` as `plantedPlaces` tells them; `blocks`: all of it as `createPlacePeople` takes it.
 */
export function standingOn({ surfaceAt, groundAt }, roads) {
  const isSoft = (x, z) => !isOdeon(x, z) && !HARD.has(surfaceAt(x, z)),
    isOpen = (x, z) => isOutside(x, z) && isSoft(x, z),
    crossed = crossings(),
    placed = [...ROUNDED, ...EXTRA_BLOCKS],
    byWays = furniture({ standing: placed, crossings: crossed, isFree: isOpen }),
    furnished = [...byWays, ...EXTRA_ROWS],
    clear = [
      ...[...furnished, ...placed].map(({ x, z }) => ({ x, z, r: 2 })),
      ...crossed.map(({ x, z }) => ({ x, z, r: 7 })),
      ...doorsOfCampus().map(({ x, z, nx, nz }) => ({ x: x + nx * 2.2, z: z + nz * 2.2, r: 3.6 })),
    ],
    more = quarterPlants({ isSoft, roads, houses: [...outlines, ...BARE], things: clear }),
    { trees, pits, low } = plantedPlaces({ surfaceAt, heightAt: groundAt }, { isOpen, seed: SEED, clear, more }),
    solids = solidsOfRows(furnished, { heightAt: groundAt }),
    rounds = (rows, numbers, r) =>
      Array.from({ length: rows.length / numbers }, (_, i) => ({ x: rows[i * numbers], z: rows[i * numbers + 2], r }));
  return {
    ...{ furnished, trees, pits, low, solids },
    blocks: [
      ...rounds(trees, TREE_NUMBERS, TRUNK),
      ...low.filter(({ names: [plant] }) => !GROUND_COVER.has(plant)).flatMap(({ rows }) => rounds(rows, LOW_NUMBERS, BUSH)),
      ...blocksOf(solidsOfRows(byWays, { heightAt: groundAt }), { heightAt: groundAt }),
      ...EXTRA_BLOCKS, // (which keep the banners and tents of a stand free too)
    ],
  };
}

/**
 * Where nobody is set down in a house or a tree. It is made on the page, of the trees a worker has set out.
 * @param {Float32Array} trees As `standingOn` tells them.
 * @returns {(x: number, z: number, room: number) => boolean} Whether a point is in no house and has no tree within `room` metres.
 */
export function clearOfTrees(trees) {
  const stems = new PointBuckets(
    Array.from({ length: trees.length / TREE_NUMBERS }, (_, i) => ({ x: trees[i * TREE_NUMBERS], z: trees[i * TREE_NUMBERS + 2] })),
    8,
  );
  // (the map's outline of the Odeon reaches over its front steps: what stands there is told by its own solids)
  return (x, z, room) => (isOutside(x, z) || isOdeon(x, z)) && !stems.some(x, z, room, stem => Math.hypot(stem.x - x, stem.z - z) < room);
}
