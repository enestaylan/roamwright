/**
 * What `tools/quality-table.cjs` asks of a world of `createWorld`: the steps of its quality, how to draw with any of them, who is near, and what the
 * page holds in memory. A tool fetches it; a visitor never does.
 *
 * ```js
 * const { qualitySteps, memory } = createWorldTable(world);
 * const { steps, start, use } = qualitySteps();
 * use({ ...start, shadow: 0 }); // the sun's shadows whole, from the next frame on
 * memory().textures; // bytes
 * ```
 *
 * @level world
 * @need a world whose steps of quality can be measured
 * @module
 */
import { peopleNear } from '../people/crowd-minding.js';

/**
 * @param {object} world What `createWorld` gave: its `camera`, `canvas`, `picture`, `quality` and `spaces`, and the people about.
 * @returns {{ qualitySteps: () => object, memory: () => { meshes: number, textures: number, targets: number } }} `qualitySteps`: `steps`, `start`, `full`,
 *   `use(place, share)`, `people()` and `busy()`, as the head of `tools/quality-table.cjs` says of them; `memory`: bytes, as `estimateMemory` reckons them.
 */
export function createWorldTable(world) {
  const { camera, canvas, picture, quality, spaces } = world;
  return {
    qualitySteps: () => ({
      ...quality.byHand,
      people: () =>
        peopleNear({
          eye: camera.position,
          space: spaces.worldSpace,
          crowds: [{ list: world.people?.people ?? [] }, ...world.crowdsAbout()],
        }),
      busy: () => canvas.dataset.settled === 'false',
    }),
    memory: picture.memory,
  };
}
