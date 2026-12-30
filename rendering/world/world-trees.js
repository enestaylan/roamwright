/**
 * Trees over a small world's open ground in one call: in groves with single trees between them, off the roads and clear of the houses, each
 * drawn by how far off it stands (`standPlaceTrees`).
 *
 * ```js
 * const trees = standWorldTrees({ parent: worldGroup, camera, groundAt, size: 900, count: 500 });
 * trees.update(seconds); // each frame
 * ```
 *
 * @level place
 * @need trees over a land, near and far
 * @module
 */
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { TREE_KINDS } from '../../geometry/plants/tree-kinds.js';
import { createTrees } from '../../geometry/plants/plant-trees.js';
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { grownTreeKind, standPlaceTrees } from '../plants/place-trees.js';
import { createTreeMaterial } from '../plants/tree-material.js';

/** The kinds of trees a world may ask for by name. */
export const WORLD_TREES = Object.freeze([
  'broadleaf',
  'conifer',
  'olive',
  'fruitTree',
  'acacia',
  'thornTree',
  'burntTree',
  ...Object.keys(TREE_KINDS),
]);

/**
 * Turn the trees of a plan with the house. Each group can give its places as they are drawn, even from a generator.
 *
 * ```js
 * const trees = treesInPlan([{ kind: 'ash', size: 0.6, places: [[2, 3], [6, 3]] }], ([x, y, z]) => [12 + z, y, 20 - x]);
 * ```
 *
 * @param {{ kind: string, size?: number, places: Iterable<number[]> }[]} rows Each kind and its places in plan metres, `[x, z]`.
 * @param {(point: number[]) => number[]} [put] From plan to world metres as `[x, y, z]`, unchanged by default.
 * @returns {{ count: number, kinds: string[], at: {kind: string, size: number, x: number, z: number}[] }} The `trees` of `createWorld`, with no trees scattered between those on the plan.
 */
export function treesInPlan(rows, put = point => point) {
  const kinds = new Set(),
    at = [];
  for (const { kind, size = 1, places } of rows) {
    kinds.add(kind);
    for (const [u, v] of places) {
      const [x, , z] = put([u, 0, v]);
      at.push({ kind, size, x, z });
    }
  }
  return { count: 0, kinds: [...kinds], at };
}

const TRIES = 30, // for each tree
  GROVES = 0.011, // groves to a metre: one in some ninety
  STEEP = 0.75; // metres risen in one, past which no tree stands

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What the meshes join.
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number} [options.size=900] Side of the land they stand on.
 * @param {[number, number]} [options.middle=[0, 0]] Its middle, `[x, z]`: elsewhere for a far shore's own trees.
 * @param {number} [options.count=500] How many trees.
 * @param {string[]} [options.kinds=['broadleaf', 'conifer']] Names of {@link WORLD_TREES}; those beside each other in the list mix most.
 * @param {Record<string, { form?: number, greens?: number[], wood?: number, whorls?: object }>} [options.growth] Form, colours and tiers of branches by registered name, as for `growKind`.
 * @param {Omit<NonNullable<Parameters<typeof createTreeMaterial>[0]>, 'wind'>} [options.canopy] Light through the leaves and the bark surface for the whole stand.
 * @param {{ x: number, z: number, size?: number, kind?: string }[]} [options.at=[]] Trees that have their place, besides those: in a yard, at a well; `size` 1 unless given,
 *   `kind` one of `kinds`, left to chance unless given.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether a tree may stand there.
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {object | null} [options.workers=null] A pool (`createWorldWorkers`) that takes the trees' pictures for the distance; else the page does.
 * @param {() => (THREE.DirectionalLight | null | undefined)} [options.sun] The light whose shadows they cast, `() => sky.sun`: fewer are then drawn into its map (`standPlaceTrees`).
 * @param {object | Function | null} [options.wind=null] The wind they stand in, or what gives it, as `createTreeMaterial` takes it; they stand still without one.
 * @returns {{ update: (seconds?: number) => void, follow: (level: { reach?: number }) => void, ready: Promise<number>, places: { x: number, z: number }[] }} `update`, once a
 *   frame; `follow` takes a level of `createWorldQuality`; `ready`, with how many
 *   stand; `places`, where.
 * @throws {TypeError} In one line, for a kind that is not there.
 */
export function standWorldTrees({
  parent,
  camera,
  groundAt,
  size = 900,
  middle: [east, south] = [0, 0],
  count = 500,
  kinds = ['broadleaf', 'conifer'],
  growth = {},
  canopy,
  at = [],
  clearAt = () => true,
  seed = 0,
  workers = null,
  wind = null,
  sun,
}) {
  for (const kind of kinds)
    if (!WORLD_TREES.includes(kind)) throw new TypeError(`standWorldTrees: there is no tree "${kind}", only: ${WORLD_TREES.join(', ')}`);
  for (const kind of Object.keys(growth))
    if (!Object.hasOwn(TREE_KINDS, kind) || !kinds.includes(kind))
      throw new TypeError(`standWorldTrees: growth needs a registered tree in kinds, got "${kind}"`);
  const noise = createNoise(seed),
    random = mulberry32(seed * 7 + 11),
    trees = createTrees({ seed }),
    { material, update } = createTreeMaterial({ ...canopy, wind }),
    numbers = [],
    places = [];
  for (const { x, z, size: share = 1, kind } of at) {
    if (kind && !kinds.includes(kind))
      throw new TypeError(`standWorldTrees: a tree in its place is a "${kind}", which \`kinds\` does not name: ${kinds.join(', ')}`);
    places.push({ x, z });
    const [grows, own] = [random(), random() * 0.999];
    numbers.push(x, 0, z, share * (0.8 + grows * 0.4), kind ? (kinds.indexOf(kind) + 0.5) / kinds.length : own);
  }
  for (let tries = 0; places.length < count + at.length && tries < count * TRIES; tries++) {
    const [x, z] = [east + (random() - 0.5) * size * 0.98, south + (random() - 0.5) * size * 0.98],
      thick = sstep(0.5, 0.68, noise.fbm(x * GROVES, z * GROVES, 3, 21));
    if (random() > 0.04 + thick) continue;
    const y = groundAt(x, z);
    if (Math.max(Math.abs(groundAt(x + 1, z) - y), Math.abs(groundAt(x, z + 1) - y)) > STEEP || !clearAt(x, z)) continue;
    places.push({ x, z });
    // what the wood is mostly of changes from one grove to the next
    numbers.push(
      x,
      0,
      z,
      0.8 + random() * 0.5,
      Math.min(0.999, 0.7 * sstep(0.3, 0.7, noise.vnoise(x * 0.008, z * 0.008, 9)) + 0.3 * random()),
    );
  }
  const standing = standPlaceTrees(
    { heightAt: groundAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => Float32Array.from(numbers) },
    {
      parent,
      camera,
      kinds: kinds.map(kind => {
        if (Object.hasOwn(TREE_KINDS, kind)) return grownTreeKind(workers, kind, { seed, ...growth[kind] });
        return () => {
          const { near, far } = trees[kind](0);
          return { near: partsGeometry(near), far: partsGeometry(far) };
        };
      }),
      material,
      seed,
      workers,
      sun,
    },
  );
  return {
    update(seconds = 0) {
      update(seconds);
      standing.update();
    },
    follow: ({ reach = 1 }) => standing.setReach(reach),
    ready: standing.ready,
    places,
  };
}
