/**
 * The trees of a town of today by name, a plane pruned high over the walk, a tall weedy one, a light locust, a small round one, a cypress, and how a town's are grown: on its
 * workers before it is shown, for a crown is some tens of milliseconds' work. `rendering/towns/street-trees.js` plants them. Worker-safe.
 *
 * ```js
 * import { orderStreetTrees, streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
 * import { createPool } from 'roamwright/runtime/workers/pool.js';
 * // the worker: attachWorker({ port: self, jobs: streetTreeJobs() });
 * const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
 * const models = await orderStreetTrees(pool, { species: ['plane', 'locust'], seed: 7 }); // for `createStreetTrees`
 * ```
 *
 * @level whole
 * @need the kinds of tree in a town of today, grown without holding the page
 * @module
 */
import { BARKS } from './bark-atlas.js';
import { partsArrays } from './foliage.js';
import { growTree } from './tree-grow.js';
import { CYPRESS, OAK } from './tree-species.js';

const TREE = 'street tree';

/** A tree of the pavements as `growTree` takes a species: its lowest boughs pruned over the heads of those who pass. */
export const STREET_PLANE = Object.freeze({
  ...OAK,
  bole: { height: 5.2, clear: 3.3, lean: 0.22, wander: 0.07 },
  crown: { foot: 4.3, top: 10.6, reach: 2.7, lobes: 17, size: [0.95, 1.5], flat: 0.95, profile: [0.7, 1.05, 1, 0.75, 0.2], light: 2100 },
  shoots: { ...OAK.shoots, rise: 0.14, wander: 0.24, most: 3000 },
  wood: {
    girth: 0.17,
    exponent: 2.15,
    roots: 5,
    flare: 0.35,
    colour: 0x7f7868,
    bark: BARKS.scaled,
    moss: 0.12,
    stubs: 1,
    round: 12,
    least: 0.01,
  },
  leaf: { ...OAK.leaf, tile: 'broad', card: 0.66, shade: 0.34, greens: [0x5a7038, 0x71813a, 0x48602f, 0x7e8c46, 0x5f713c, 0x87914a] },
  far: { tile: 'broadBough', card: 1.25, each: 2, cell: 0.8 },
});

const leafOf = (tile, card, greens, more) => ({ ...STREET_PLANE.leaf, ...more, tile, card, greens }),
  SMOOTH = { ...STREET_PLANE.wood, bark: BARKS.furrowed, moss: 0.06 };

/**
 * The kinds of tree there are, by the name a tree's row gives as its `species`: each a species as `growTree` takes it, and the forms its trees are dealt from, `{}` for the species as it is. A
 * caller may give his own as `kinds`.
 * @type {Readonly<Record<string, { species: object, forms: readonly object[] }>>}
 */
export const STREET_TREES = Object.freeze({
  plane: {
    species: STREET_PLANE,
    forms: [
      {},
      { crown: { ...STREET_PLANE.crown, top: 11.8, reach: 2.4, lobes: 18 } },
      { crown: { ...STREET_PLANE.crown, foot: 4, top: 9.4, reach: 3, lobes: 16 } },
      { crown: { ...STREET_PLANE.crown, foot: 3.9, top: 8.2, reach: 1.9, lobes: 12 }, wood: { ...STREET_PLANE.wood, girth: 0.11 } },
    ],
  },
  // of waste ground and old walls: tall and loose, its leaves long feathers in tufts at the ends of few boughs
  heaven: {
    species: {
      ...STREET_PLANE,
      bole: { height: 7.4, clear: 4.6, lean: 0.7, wander: 0.12 },
      crown: {
        ...STREET_PLANE.crown,
        foot: 6.2,
        top: 12.4,
        reach: 3.3,
        lobes: 13,
        size: [1, 1.6],
        profile: [0.6, 0.95, 1.1, 0.85, 0.35],
        light: 1500,
      },
      shoots: { ...STREET_PLANE.shoots, most: 2200 },
      wood: { ...SMOOTH, colour: 0x8d8678, girth: 0.2 },
      leaf: leafOf('feather', 0.95, [0x6d8438, 0x5b7632, 0x82943f, 0x4f6a30, 0x93984a], { hang: 0.3 }),
      far: { tile: 'featherBough', card: 1.7, each: 2, cell: 1 },
    },
    forms: [{}, { crown: { ...STREET_PLANE.crown, foot: 5.4, top: 10.6, reach: 2.7, lobes: 11, light: 1400 } }],
  },
  // light and airy, its small leaves yellow-green
  locust: {
    species: {
      ...STREET_PLANE,
      bole: { height: 3.6, clear: 2.5, lean: 0.55, wander: 0.13 },
      crown: { ...STREET_PLANE.crown, foot: 3.3, top: 8.4, reach: 2.5, lobes: 14, size: [0.8, 1.3], light: 1500 },
      wood: { ...SMOOTH, colour: 0x6f6353 },
      leaf: leafOf('feather', 0.6, [0x8a9c3e, 0x7b9038, 0x9dab4c, 0x6c8434, 0xa9ad55], { hang: 0.16 }),
      far: { tile: 'featherBough', card: 1.3, each: 2, cell: 0.8 },
    },
    forms: [{}, { crown: { ...STREET_PLANE.crown, foot: 3, top: 7.2, reach: 2.9, lobes: 13, light: 1500 } }],
  },
  // small and close, dark, of a garden's edge
  small: {
    species: {
      ...STREET_PLANE,
      bole: { height: 1.9, clear: 1.5, lean: 0.25, wander: 0.09 },
      crown: { foot: 1.9, top: 4.9, reach: 1.5, lobes: 13, size: [0.65, 1], flat: 0.95, profile: [0.85, 1.1, 1, 0.7, 0.2], light: 1700 },
      shoots: { ...STREET_PLANE.shoots, step: 0.18, most: 2200 },
      wood: { ...SMOOTH, colour: 0x5f554a, girth: 0.09 },
      leaf: leafOf('round', 0.44, [0x3f5c2c, 0x4b6a30, 0x35502a, 0x5b7538, 0x466434]),
      far: { tile: 'roundBough', card: 1, each: 2, cell: 0.6 },
    },
    forms: [
      {},
      { crown: { foot: 1.8, top: 4.1, reach: 1.7, lobes: 12, size: [0.65, 1], flat: 0.85, profile: [1, 1.1, 0.9, 0.3], light: 1600 } },
    ],
  },
  cypress: { species: CYPRESS, forms: [{}] },
});

// Take a picture while the worker still has the tree. A place that draws pictures has no use for a third mesh.
function grow({ species, form, seed, picture = false }, bake) {
  const { near, far, distant } = growTree({ ...species, ...form }, seed, { distant: !picture }),
    shapes = { near: partsArrays(near), far: partsArrays(far) };
  if (!picture) return { ...shapes, distant: partsArrays(distant) };
  return bake ? { ...shapes, row: bake({ geometry: shapes.far }) } : shapes;
}

/**
 * @param {object} [options]
 * @param {(tree: object) => object} [options.bake] Takes a picture of a form on request (`bakeTreeImpostorRow`). Otherwise the caller supplies its own pictures.
 * @returns {Record<string, Function>} The job by its name, for `attachWorker`.
 */
export const streetTreeJobs = ({ bake } = {}) => ({ [TREE]: order => grow(order, bake) });

const ordersOf = (name, { kinds, seed }) => {
  if (!kinds[name]) throw new RangeError(`There is no tree "${name}" for a street. There are ${Object.keys(kinds).join(', ')}.`);
  return kinds[name].forms.map((form, i) => ({ species: kinds[name].species, form, seed: seed + 811 + i * 4099 }));
};

/**
 * Grows the forms of the trees a town has, here and now.
 *
 * @param {readonly string[]} species The names of its trees, each once or more.
 * @param {object} [o]
 * @param {typeof STREET_TREES} [o.kinds=STREET_TREES] The kinds there are.
 * @param {number} [o.seed=0] The same seed grows the same trees.
 * @returns {Record<string, { near: object, far: object, distant: object }[]>} By name the forms of each, as `geometryOfParts` takes them.
 */
export function growStreetTrees(species, { kinds = STREET_TREES, seed = 0 } = {}) {
  return Object.fromEntries([...new Set(species)].map(name => [name, ordersOf(name, { kinds, seed }).map(order => grow(order))]));
}

/**
 * Has them grown by the workers, side by side; what a worker cannot do the page does.
 *
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do {@link streetTreeJobs}.
 * @param {object} o
 * @param {readonly string[]} o.species The names of its trees, each once or more.
 * @param {typeof STREET_TREES} [o.kinds=STREET_TREES] The kinds there are.
 * @param {number} [o.seed=0] The same seed grows the same trees.
 * @param {boolean} [o.picture=false] Ask for a picture in place of the distant mesh. Without a baker on the worker the caller takes the picture.
 * @returns {Promise<Record<string, { near: object, far: object, distant?: object, row?: object }[]>>} The forms of each kind. With `picture`, give `row` to `standPlaceTrees` alongside the two geometries.
 */
export async function orderStreetTrees(pool, { species, kinds = STREET_TREES, seed = 0, picture = false }) {
  const grown = [...new Set(species)].map(async name => [
    name,
    await Promise.all(
      ordersOf(name, { kinds, seed }).map(order => {
        const request = { ...order, picture };
        return pool.run(TREE, request).catch(() => grow(request));
      }),
    ),
  ]);
  return Object.fromEntries(await Promise.all(grown));
}
