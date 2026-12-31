/**
 * Every plant that is stood one by one, by its name: shrubs and succulents, grass in tussocks, what grows by water and in the shade, creepers and what covers a wall, vegetables, the
 * flowers of a garden and the wild ones, each near, far and distant as `standPlants` (`rendering/plants/plant-stand.js`) asks for it. Worker-safe.
 *
 * ```js
 * const { near, far, distant } = plantModels('reed');
 * ```
 *
 * @level whole
 * @need a plant by its name, with its lighter versions for afar
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { CREEPERS } from './creeper-kinds.js';
import { HERBS } from './herb-kinds.js';
import { MARSH_PLANTS } from './marsh-kinds.js';
import { creeperGeometry } from './plant-creeper.js';
import { blossomGeometry } from './plant-garden.js';
import { herbGeometry } from './plant-herb.js';
import { marshGeometry } from './plant-marsh.js';
import { shadeGeometry } from './plant-shade.js';
import { shrubGeometry } from './plant-shrub.js';
import { succulentGeometry } from './plant-succulent.js';
import { GRASSES, tussockGeometry } from './plant-tussock.js';
import { VEGETABLES, vegetableGeometry } from './plant-vegetable.js';
import { wallCoverGeometry } from './plant-wall-cover.js';
import { SHADE_PLANTS } from './shade-kinds.js';
import { SHRUBS } from './shrub-kinds.js';
import { SUCCULENTS } from './succulent-kinds.js';
import { WALL_COVERS } from './wall-cover-kinds.js';

const woody =
    grow =>
    (spec, { detail, seed }) =>
      grow(spec, { seed, far: detail > 0, distant: detail === 2 }),
  ALONE = [1, 1, 1], // of a flower's roots, one: where many stand is the bed's to say
  GROWERS = [
    [SHRUBS, woody(shrubGeometry)],
    [SUCCULENTS, woody(succulentGeometry)],
    [MARSH_PLANTS, marshGeometry],
    [SHADE_PLANTS, shadeGeometry],
    [CREEPERS, creeperGeometry],
    [WALL_COVERS, wallCoverGeometry],
    [VEGETABLES, vegetableGeometry],
    [GRASSES, (form, { detail, seed }) => (detail < 2 ? tussockGeometry(mulberry32(seed), detail > 0, form) : null)],
    [HERBS, (spec, options) => herbGeometry({ ...spec, clump: ALONE }, options)],
    [{ blossom: {} }, (_, options) => blossomGeometry(options)],
  ];

/**
 * Names of all the plants there are.
 * @type {readonly string[]}
 */
export const PLANT_NAMES = Object.freeze(GROWERS.flatMap(([kinds]) => Object.keys(kinds)));

/**
 * One plant at its three distances.
 * @param {string} name - One of {@link PLANT_NAMES}.
 * @param {number} [seed=5] - The same seed grows the same plant; another, another of its kind.
 * @returns {{ near: import('three').BufferGeometry, far: import('three').BufferGeometry, distant: import('three').BufferGeometry | null }}
 *   In the layout of `geometry/plants/plant-parts.js`; one too low to be made out far off has no `distant` of its own.
 */
export function plantModels(name, seed = 5) {
  return atOnce(growingPlant(name, seed));
}

/**
 * The same plant grown a distance at a time, for a page that draws meanwhile (`overFrames`, runtime/frames/in-steps.js).
 * @param {string} name - One of {@link PLANT_NAMES}.
 * @param {number} [seed=5] - As {@link plantModels} takes it.
 * @returns {Generator<void, ReturnType<typeof plantModels>>}
 */
export function* growingPlant(name, seed = 5) {
  const found = GROWERS.find(([kinds]) => kinds[name]);
  if (!found) throw new Error(`no plant is called ${name}`);
  const [kinds, grow] = found,
    grown = [];
  for (const detail of [0, 1, 2]) {
    grown.push(grow(kinds[name], { detail, seed }));
    yield;
  }
  const [near, far, distant] = grown;
  return { near, far: far ?? near, distant: distant ?? null };
}
