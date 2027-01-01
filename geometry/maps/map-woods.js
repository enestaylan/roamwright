/**
 * Trees where a map has open ground: woods that thicken and thin out, and a tree here and there between them, never in a street, in
 * the water or in a house. Open map data knows a wood, if at all, as an outline; where each tree stands is made up here, a square of
 * the place at a time, so that workers can share the work and a square asked for alone is the same as in its row.
 * Worker-safe.
 *
 * ```js
 * import { clearOfSigns, treeClearance, treeRows, treeStems } from 'roamwright/geometry/maps/map-woods.js';
 *
 * treeStems([0, 2, 8, 1, 0.4], { r: 3 }); // [{ x: 0, z: 8, r: 3 }] for standWoodsAmong's things
 * clearOfSigns([0, 2, 8, 1, 0.4], [{ x: 2, z: 8, ax: 1, az: 0 }]); // empty: its leaves would grow through the plate
 * const isFree = treeClearance([0, 2, 8, 1, 0.4], { reachOf: () => 4 });
 * isFree(3, 8, 2.6, 0); // false: the trunk is clear but the eye is in the leaves
 * const line = [[0, 0], [0, -50], [20, -80]];
 * treeRows([{ line, aside: 6, apart: 5, kinds: ['ash', 'poplar'] }]); // on the right, round the bend
 * ```
 *
 * ```js
 * const trees = mapTrees({ square: { x0: 0, z0: 0, size: 200 }, noise: createNoise(4), isOpen: () => true, heightAt: () => 30 }); // x, y, z, size and kind of each
 * ```
 *
 * @level place
 * @need a view clear of low branches when arriving in a wood
 * @need plant rows of trees and shrubs along a road through existing woods
 * @need road signs that no tree grows through and no trunk hides
 * @need trees on the open ground of a map that knows only houses and streets
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { placesAlong } from '../../math/plane/along-line.js';
import { PointBuckets } from '../ground/point-buckets.js';
import { sstep } from '../../math/numbers/scalar.js';

/** How trees stand. Metres unless said. */
export const MAP_WOODS_SHAPE = {
  /** From tree to tree in a full wood. */
  apart: 12,
  /** From one wood to the next, about, */
  wave: 125,
  /** and how much of the country is wood: where the noise that lays them passes the first, one begins; at the second it is full. */
  thick: [0.5, 0.64],
  /** The share of the places outside a wood that have a tree of their own. */
  lone: 0.035,
  /** Clear ground kept about each. */
  clear: 4.5,
  /** Trees begin this far over the sea and are as thick as they get at the second. */
  shore: [2, 22],
  /** The size of a tree, from and up to (1 is as its model was grown). */
  size: [0.75, 1.45],
};

/** The numbers {@link mapTrees} gives to a tree. */
export const TREE_NUMBERS = 5;

/**
 * How much of a wood stands at a place, 0 to 1, whatever else lies there.
 * @param {number} x
 * @param {number} z
 * @param {object} options - As {@link mapTrees} takes them: `noise`, `seed` and `shape`.
 * @returns {number}
 */
export function woodAt(x, z, { noise, seed = 0, shape = {} }) {
  const { wave, thick } = { ...MAP_WOODS_SHAPE, ...shape };
  return sstep(...thick, noise.fbm(x / wave, z / wave, 3, seed + 31));
}

/**
 * The trees of one square of a place.
 * @param {object} options
 * @param {{ x0: number, z0: number, size: number }} options.square - The square.
 * @param {{ fbm: (x: number, z: number, octaves: number, seed: number) => number }} options.noise - The world's noise.
 * @param {(x: number, z: number, clear: number) => boolean} options.isOpen - Whether the ground is free (`openGround`).
 * @param {(x: number, z: number) => number} options.heightAt - The ground's height.
 * @param {number} [options.seed=0] - Other woods.
 * @param {Partial<typeof MAP_WOODS_SHAPE>} [options.shape] - Changes to {@link MAP_WOODS_SHAPE}.
 * @param {(x: number, z: number) => number} [options.share] - The share of its trees that a place has, 0 to 1.
 * @returns {Float32Array} Five numbers to a tree: x, y, z, its size, and a number from 0 to 1 to choose its kind by; a wood is mostly of one kind.
 */
export function mapTrees({ square, noise, isOpen, heightAt, seed = 0, shape = {}, share = () => 1 }) {
  const { apart, wave, lone, clear, shore, size } = { ...MAP_WOODS_SHAPE, ...shape },
    // by its place, so that the square's trees are its own whichever other squares are asked for
    random = mulberry32(seed * 7919 + Math.round(square.x0) * 131 + Math.round(square.z0)),
    cells = Math.max(1, Math.round(square.size / apart)),
    step = square.size / cells,
    found = [];
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const x = square.x0 + (i + 0.1 + 0.8 * random()) * step,
        z = square.z0 + (j + 0.1 + 0.8 * random()) * step,
        chance = random(),
        large = random(),
        kind = random(),
        likely = Math.max(lone, woodAt(x, z, { noise, seed, shape }) * 0.9) * share(x, z);
      if (chance > likely || !isOpen(x, z, clear)) continue;
      const y = heightAt(x, z);
      if (chance > likely * sstep(...shore, y)) continue;
      const stand = noise.fbm(x / (wave * 2.2), z / (wave * 2.2), 2, seed + 57);
      found.push(x, y, z, size[0] + (size[1] - size[0]) * large, Math.min(0.999, Math.max(0, stand + (kind - 0.5) * 0.35)));
    }
  return Float32Array.from(found);
}

/**
 * The trunks to keep clear of when planting among existing trees or placing things under them.
 * @param {ArrayLike<number>} trees The five numbers per tree of {@link mapTrees}.
 * @param {object} [options]
 * @param {number} [options.r=0] Space to leave around each trunk, metres.
 * @param {{x0:number, z0:number, x1:number, z1:number}} [options.rect] Limit the search to this rectangle enlarged by `r` on each side.
 * @returns {{x:number, z:number, r:number}[]} Circles for the `things` list of `standWoodsAmong`.
 */
export function treeStems(trees, { r = 0, rect } = {}) {
  const stems = [];
  for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
    const x = trees[i],
      z = trees[i + 2];
    if (rect && (x + r < rect.x0 || x - r > rect.x1 || z + r < rect.z0 || z - r > rect.z1)) continue;
    stems.push({ x, z, r });
  }
  return stems;
}

const lowBoughs = () => 3.6; // metres from the trunk at eye height

/**
 * Index the trees once for `createPlaceStands`. Close leaves fill the view. Farther off only the trunks need to stay out of the way.
 * @param {ArrayLike<number>} trees The five numbers per tree of {@link mapTrees}.
 * @param {object} [options]
 * @param {(form:number) => number} [options.reachOf] Radius of the branches at eye height as in {@link clearOfSigns}. Zero for ground cover.
 * @param {number} [options.forms] For equal shares as in `treeForms`, how many forms to ask for once each instead of once per tree.
 * @param {number} [options.near=3] Metres from the eye along the view in which to avoid branches.
 * @param {number} [options.margin=0.4] Extra metres around the branches to cover the gaps between sight samples.
 * @returns {(x:number, z:number, room:number, gone:number) => boolean} The `isFree` of `createPlaceStands`. Leave `room` metres about the trunk at every distance.
 */
export function treeClearance(trees, { reachOf = lowBoughs, forms, near = 3, margin = 0.4 } = {}) {
  // Store offsets into the planted wood to avoid allocating one object per tree on arrival.
  const spread = forms ? Array.from({ length: forms }, (_, i) => reachOf((i + 0.5) / forms)) : null,
    radii = new Float32Array(trees.length / TREE_NUMBERS),
    stems = PointBuckets.fromPositions(trees, 8, TREE_NUMBERS, i => {
      const form = trees[i + 4],
        radius = trees[i + 3] * (spread ? spread[Math.floor(form * forms)] : reachOf(form));
      radii[i / TREE_NUMBERS] = radius;
      return radii[i / TREE_NUMBERS];
    });
  return (x, z, room, gone) => {
    const branches = gone <= near;
    return !stems.some(
      x,
      z,
      branches ? Math.max(room, margin) : room,
      i => {
        const reach = branches ? radii[i / TREE_NUMBERS] : 0,
          radius = reach > 0 ? Math.max(room, reach + margin) : room;
        return (trees[i] - x) ** 2 + (trees[i + 2] - z) ** 2 < radius * radius;
      },
      branches,
    );
  };
}

const BEFORE = { near: 0.8, far: 4, side: 0.7 }; // metres before a sign, and to either side of its middle, where no trunk hides it

/**
 * The trees without those that hide a sign: no leaves grow through its plate, and no trunk stands right before it.
 *
 * @param {ArrayLike<number>} trees The five numbers per tree of {@link mapTrees}.
 * @param {{ x: number, z: number, ax: number, az: number, wide?: number }[]} signs As `buildFitting` takes them; `wide` metres across (0.6).
 * @param {(form: number) => number} [reachOf] How far a tree's boughs reach from its trunk at the height of a plate, metres at the size 1, by its fifth number: 3.6 unless told, 0 for what grows below it.
 * @returns {Float32Array} The rest, as they came.
 */
export function clearOfSigns(trees, signs, reachOf = lowBoughs) {
  const kept = [];
  for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
    const [x, , z, size, form] = trees.slice(i, i + TREE_NUMBERS),
      reach = reachOf(form) * size;
    const hides = signs.some(sign => {
      const [dx, dz] = [x - sign.x, z - sign.z],
        [side, front] = [Math.abs(dx * sign.ax + dz * sign.az), dz * sign.ax - dx * sign.az],
        half = (sign.wide ?? 0.6) / 2;
      return (
        reach > 0 &&
        (Math.hypot(Math.max(0, side - half), front) < reach || (front > BEFORE.near && front < BEFORE.far && side < half + BEFORE.side))
      );
    });
    if (!hides) kept.push(...trees.slice(i, i + TREE_NUMBERS));
  }
  return Float32Array.from(kept);
}

/**
 * Trees in rows beside ways. Spacing carries across the short pieces of a bend. Each place draws its own kind and size before the ground is checked, so an entrance
 * cut through the trees does not change the others.
 *
 * @param {{line: number[][], kinds: string[], aside: number, apart: number, loose?: number, size?: number[], clear?: number, kept?: number}[]} rows
 *   In planting order. Right of the line by `aside` metres (negative to the left), `apart` metres between stems on average. `loose` is the distance to stray to either side
 *   (0 by default), `size` the range of scales (0.8 to 1.1), `clear` the least distance to any stem already there (half the spacing) and `kept` the share planted (all).
 * @param {object} [options]
 * @param {ArrayLike<number>} [options.trees] Existing trees as the five numbers of `mapTrees`.
 * @param {(x: number, z: number, kind: string, size: number) => boolean} [options.isOpen] Whether the tree may stand here.
 * @param {number} [options.seed=1]
 * @returns {{x: number, z: number, kind: string, size: number}[]} The new trees alone.
 * @throws {RangeError} For a nonpositive or nonfinite spacing or an empty list of kinds.
 */
export function treeRows(rows, { trees = [], isOpen = () => true, seed = 1 } = {}) {
  const stems = treeStems(trees),
    near = new PointBuckets(stems, 6),
    planted = [];
  const random = mulberry32(seed);
  for (const { line, kinds, aside, apart, loose = 0, size: [small, large] = [0.8, 1.1], clear = apart / 2, kept = 1 } of rows) {
    if (!(apart > 0 && Number.isFinite(apart) && kinds.length))
      throw new RangeError('treeRows needs a positive spacing and at least one kind');
    for (const place of placesAlong(line, () => apart * (0.75 + 0.5 * random()), random() * apart)) {
      const off = aside + (2 * random() - 1) * loose,
        x = place.x + Math.cos(place.yaw) * off,
        z = place.z - Math.sin(place.yaw) * off,
        kind = kinds[Math.floor(random() * kinds.length)],
        size = small + random() * (large - small);
      if (random() >= kept || near.some(x, z, clear, p => (x - p.x) ** 2 + (z - p.z) ** 2 < clear * clear) || !isOpen(x, z, kind, size))
        continue;
      const tree = { x, z, kind, size };
      stems.push(tree);
      planted.push(tree);
    }
  }
  return planted;
}
