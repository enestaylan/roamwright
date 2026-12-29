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
import { crowdJobs } from '../../geometry/people/crowd-jobs.js';
import { paintNaturalCover } from '../../geometry/land/natural-cover.js';
import { bakeInteriorLightBuffers } from '../../math/light/interior-bake.js';
import { buildingTextureFills } from '../../math/textures/building-textures.js';
import { cloudTextureFills } from '../../math/textures/cloud-textures.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { bakeTreeImpostorRow } from '../batches/tree-impostor-row.js';

/** @returns {Record<string, Function>} The jobs by name, for `attachWorker`. */
export const worldJobs = () => ({
  ...crowdJobs(),
  'cloud texture': ({ name, seed }) => fillPixels(cloudTextureFills({ seed })[name]),
  'building texture': ({ name, seed }) => fillPixels(buildingTextureFills({ seed })[name]),
  'natural cover': paintNaturalCover,
  'room light': bakeInteriorLightBuffers,
  'tree picture': tree => bakeTreeImpostorRow(tree),
});
