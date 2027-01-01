/**
 * What the workers of a world do: people's bodies, the tiles of the clouds and of what is built, the cover of the ground, the pictures of trees seen from afar, the light in rooms. A world that has more for them
 * to do writes a worker of its own round these, and names it to `createWorldWorkers`.
 *
 * ```js
 * // the world's own worker
 * import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
 * import { attachWorker } from 'roamwright/runtime/workers/worker.js';
 *
 * attachWorker({ port: self, jobs: { ...worldJobs(), 'my town': ({ seed }) => ({ seed }) } });
 * ```
 *
 * @level world
 * @need a world's workers do work of its own besides
 * @module
 */
import { wornParts } from '../../geometry/meshes/worn-parts.js';
import { partsArrays } from '../../geometry/plants/foliage.js';
import { plantPixels } from '../../geometry/plants/plant-pixels.js';
import { growKind } from '../../geometry/plants/plant-trees.js';
import { crowdJobs } from '../../geometry/people/crowd-jobs.js';
import { paintNaturalCover } from '../../geometry/land/natural-cover.js';
import { bakeInteriorLightBuffers } from '../../math/light/interior-bake.js';
import { buildingTextureFills } from '../../math/textures/building-textures.js';
import { cloudTextureFills } from '../../math/textures/cloud-textures.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { letGo } from '../../math/numbers/array-room.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { treeSheetWork } from '../batches/tree-impostor-atlas.js';
import { bakeTreeImpostorRow, jobs as treePictures } from '../batches/tree-impostor-row.js';

// A tree of `growKind` with its picture for the distance: the longest step of a wood, and no page need take it.
function grownTree({ name, ...told }) {
  const { near, far } = growKind(name, told),
    light = partsArrays(far);
  return { near: partsArrays(near), row: bakeTreeImpostorRow({ geometry: light }), far: light };
}

// The houses one walks into, for the worlds that have any.
function houseJobs() {
  let held = null;
  const plans = async () => (held ??= (await import('../../geometry/premises/held-plans.js')).heldPlans());
  return {
    'house shell': async input => (await import('../../geometry/premises/house-shell.js')).houseShell(input),
    'house plan': async input => (await plans()).jobs['house plan'](input),
    'room furniture': async ({ house, ...input }) => {
      const { furnishedRoom } = await import('../../geometry/premises/room-furniture.js');
      return furnishedRoom({ ...input, building: house && (await plans()).buildingOf(house) });
    },
  };
}

const townJobs = async () => (await import('../../geometry/towns/city-house-jobs.js')).cityHouseJobs();

/** @returns {Record<string, Function>} The jobs by name, for `attachWorker`. */
export const worldJobs = () => ({
  ...crowdJobs(),
  'cloud texture': ({ name, seed }) => fillPixels(cloudTextureFills({ seed })[name]),
  'building texture': ({ name, seed }) => fillPixels(buildingTextureFills({ seed })[name]),
  'natural cover': paintNaturalCover,
  'room light': bakeInteriorLightBuffers,
  // loaded by the first who asks: most worlds have no town of today and no house to walk into
  ...Object.fromEntries(['city house', 'street things'].map(job => [job, async input => (await townJobs())[job](input)])),
  ...houseJobs(),
  'tree picture': tree => bakeTreeImpostorRow(tree),
  ...treePictures,
  'tree sheet'({ rows, options }) {
    const sheet = atOnce(treeSheetWork(rows, options));
    letGo(...rows.map(({ rgba }) => rgba));
    return sheet;
  },
  'grown tree': grownTree,
  'plant texture': plantPixels,
  'worn parts': wornParts,
  'skin texture': async what => (await import('../../math/people/skin-textures.js')).skinPixels(what),
});
