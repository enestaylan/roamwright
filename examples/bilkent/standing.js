/**
 * What stands on the open ground of the campus, one list for all: it is drawn from here, and whoever is out of doors goes round it.
 * @module
 */
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { solidsOfRows } from 'roamwright/geometry/towns/furnished-ways.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { blocksOf } from 'roamwright/motion/towns/foot-blocks.js';
import { HOUSES } from './data/houses.js';
import { furniture } from './furnished.js';
import { crossings, doorsOfCampus } from './ground.js';
import { PLAIN } from './outskirts.js';
import { lowPlaces, treePlaces } from './planting.js';
import { SLOPE_SHEDS } from './lojmans/slope.js';
import { PLAY_CLEAR } from './lojmans/playground.js';
import { quarterPlants } from './lojmans/wood.js';
import { ROUNDED } from './things.js';

/** The seed of all that grows and stands there. */
export const SEED = 11;

/** Paving and roads that keep grass out and ring underfoot. */
export const HARD = new Set(['asphalt', 'flags', 'setts', 'granite', 'concrete', 'tile', 'drain', 'paint', 'marking', 'metal']);
const GRASS = new Set(['bunchGrass', 'thistle', 'yarrow']), // which one walks through
  TRUNK = 0.5, // metres about a tree's middle which nobody walks through
  BUSH = 0.55;

// outlines beside the map's houses in which nothing grows
const BARE = [...SLOPE_SHEDS, ...PLAY_CLEAR];

/** The outlines of every house, `[x, z]`. */
export const outlines = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)];
const houseAt = createOutlineField(outlines);
/** @param {number} x @param {number} z @returns {boolean} Whether a place lies in no house: no grass grows in one, and no tree. */
export const isOutside = (x, z) => houseAt(x, z) < 0;

/**
 * @param {object} land The ground as it is laid.
 * @param {(x: number, z: number) => string} land.surfaceAt What it is of.
 * @param {(x: number, z: number) => number} land.groundAt Its height, metres.
 * @param {object[]} roads The roads of `campusGround`, between which the wood of the staff's quarter stands.
 * @returns {{ furnished: object[], trees: Float32Array, low: object[], solids: object[], blocks: { x: number, z: number, r: number }[],
 *   isFree: (x: number, z: number, room: number) => boolean }} `furnished`: rows for `buildInSquares`, and `solids` what of
 *   them bars the way; `trees` and `low` as `treePlaces` and `lowPlaces` tell them; `blocks`: all of it as `createPlacePeople` takes it; `isFree`: whether a point is in no house and has no tree within `room` metres.
 */
export function standingOn({ surfaceAt, groundAt }, roads) {
  const isSoft = (x, z) => !HARD.has(surfaceAt(x, z)),
    isOpen = (x, z) => isOutside(x, z) && isSoft(x, z),
    crossed = crossings(),
    furnished = furniture({ standing: ROUNDED, crossings: crossed, isFree: isOpen }),
    clear = [
      ...[...furnished, ...ROUNDED].map(({ x, z }) => ({ x, z, r: 2 })),
      ...crossed.map(({ x, z }) => ({ x, z, r: 7 })),
      ...doorsOfCampus().map(({ x, z, nx, nz }) => ({ x: x + nx * 2.2, z: z + nz * 2.2, r: 3.6 })),
    ],
    quarter = quarterPlants({ isSoft, roads, houses: [...outlines, ...BARE], things: clear }),
    trees = treePlaces(isOpen, SEED, clear, quarter.trees),
    low = [...lowPlaces(isOpen, SEED, clear), ...quarter.low],
    solids = solidsOfRows(furnished, { heightAt: groundAt }),
    trunks = Array.from({ length: trees.length / 5 }, (_, i) => ({ x: trees[i * 5], z: trees[i * 5 + 2], r: TRUNK }));
  let stems = null; // sorted once somebody is led to a place
  const stemsNow = () => (stems ??= new PointBuckets(trunks, 8));
  return {
    ...{ furnished, trees, low, solids },
    blocks: [
      ...trunks,
      ...low.filter(({ kind }) => !GRASS.has(kind)).map(({ x, z }) => ({ x, z, r: BUSH })),
      ...blocksOf(solids, { heightAt: groundAt }),
    ],
    isFree: (x, z, room) => isOutside(x, z) && !stemsNow().some(x, z, room, stem => Math.hypot(stem.x - x, stem.z - z) < room),
  };
}
