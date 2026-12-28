/**
 * Trees over a small world's open ground in one call: in groves with single trees between them, off the roads and clear of the houses, each
 * drawn by how far off it stands (`standPlaceTrees`).
 *
 * ```js
 * const trees = standWorldTrees({ parent: worldGroup, camera, groundAt, size: 900, count: 500 });
 * trees.update(); // each frame
 * ```
 *
 * @level place
 * @need trees over a land, near and far
 * @module
 */
import * as THREE from 'three';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { createPlantTints } from '../../geometry/plants/plant-tints.js';
import { createTrees } from '../../geometry/plants/plant-trees.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { leafCardCutout } from '../materials/leaf-card-texture.js';
import { crownsOf } from '../../motion/solids/crowns.js';
import { standPlaceTrees } from '../plants/place-trees.js';

/** The kinds of trees a world may ask for by name. */
export const WORLD_TREES = Object.freeze(
  'broadleaf conifer pine cedar cypress willow olive fruitTree acacia thornTree burntTree'.split(' '),
);

const TRIES = 30, // for each tree
  GROVES = 0.011, // groves to a metre: one in some ninety
  STEEP = 0.75; // metres risen in one, past which no tree stands

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What the meshes join.
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number} [options.size=900] Side of the land they stand on, round the origin.
 * @param {number} [options.count=500] How many trees.
 * @param {string[]} [options.kinds=['broadleaf', 'conifer']] Names of {@link WORLD_TREES}; those beside each other in the list mix most.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether a tree may stand there.
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {object | null} [options.workers=null] A pool (`createWorldWorkers`) that takes the trees' pictures for the distance; else the page does.
 * @param {{ add: (trees: object[]) => void } | null} [options.crowns=null] Told of their crowns once they are grown (`createCrowns`).
 * @returns {{ update: () => void, ready: Promise<number>, places: { x: number, z: number }[] }} `update`, once a frame; `ready`, with how many
 *   stand; `places`, where.
 * @throws {TypeError} In one line, for a kind that is not there.
 */
export function standWorldTrees({
  parent,
  camera,
  groundAt,
  size = 900,
  count = 500,
  kinds = ['broadleaf', 'conifer'],
  clearAt = () => true,
  seed = 0,
  workers = null,
  crowns = null,
}) {
  for (const kind of kinds)
    if (!WORLD_TREES.includes(kind)) throw new TypeError(`standWorldTrees: there is no tree "${kind}", only: ${WORLD_TREES.join(', ')}`);
  const noise = createNoise(seed),
    hash = createHash(seed),
    random = mulberry32(seed * 7 + 11),
    trees = createTrees({ hash, ...createPlantTints({ vnoise: noise.vnoise, hash }), seed }),
    numbers = [],
    places = [],
    stood = [];
  for (let tries = 0; places.length < count && tries < count * TRIES; tries++) {
    const [x, z] = [(random() - 0.5) * size * 0.98, (random() - 0.5) * size * 0.98],
      thick = sstep(0.5, 0.68, noise.fbm(x * GROVES, z * GROVES, 3, 21));
    if (random() > 0.04 + thick) continue;
    const y = groundAt(x, z);
    if (Math.max(Math.abs(groundAt(x + 1, z) - y), Math.abs(groundAt(x, z + 1) - y)) > STEEP || !clearAt(x, z)) continue;
    places.push({ x, z });
    const grown = 0.8 + random() * 0.5,
      // what the wood is mostly of changes from one grove to the next
      pick = Math.min(0.999, 0.7 * sstep(0.3, 0.7, noise.vnoise(x * 0.008, z * 0.008, 9)) + 0.3 * random());
    numbers.push(x, 0, z, grown, pick);
    stood.push({ x, y, z, grown, kind: Math.min(kinds.length - 1, Math.floor(pick * kinds.length)) });
  }
  // The picture of a kind, for where it is only a few points of the screen, is a twentieth of a second's work.
  const asked = far => {
      const { position, normal, color, aLeaf } = far.attributes,
        arrays = Object.fromEntries(
          Object.entries({ position, normal, color, aLeaf }).flatMap(([name, held]) => (held ? [[name, held.array]] : [])),
        );
      return workers.run('tree picture', { geometry: { ...arrays, index: far.index?.array ?? null } });
    },
    standing = standPlaceTrees(
      { heightAt: groundAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => Float32Array.from(numbers) },
      {
        parent,
        camera,
        kinds: kinds.map((kind, index) => () => {
          const { near, far } = trees[kind](0),
            whole = { near: partsGeometry(near), far: partsGeometry(far) };
          crowns?.add(
            crownsOf(
              whole.far,
              stood.filter(tree => tree.kind === index),
            ),
          );
          return whole;
        }),
        material: leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })),
        seed,
        ...(workers?.pooled() && { bakeRow: asked }),
      },
    );
  return { update: standing.update, ready: standing.ready, places };
}
