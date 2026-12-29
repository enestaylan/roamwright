/**
 * What the box of numbers of a world reads (`world-edges.js`): the frames its loop counts, the card's own clock while the box is on show, the size of
 * the picture, the memory and the workers.
 *
 * ```js
 * const readout = createWorldReadout(world);
 * const loop = createWorldLoop({ page, steps: [seconds => console.log(seconds)], render, ...readout.loop });
 * ```
 *
 * @level world
 * @need the performance numbers of a whole world
 * @module
 */
import { createGpuTiming } from '../../runtime/frames/gpu-timing.js';

/**
 * @param {{ renderer: object, page: { edges: { numbers: { isShown: () => boolean } }, readOut: (sample: object) => void }, picture?: object, quality?: object,
 *   workers?: object }} world What `createWorld` makes, or as much of it: its `renderer`, and by the time a frame is drawn its `page` (whether the box is on
 *   show, and what is told each reading), `picture`, `quality` and `workers`.
 * @param {{ timeCard: () => (() => void) | null, cardWork: () => number | null }} [card] The card's clock (`createGpuTiming`) where the page has one
 *   already; one is made as the numbers are first shown.
 * @returns {{ page: { measureMemory: () => object | null, workerCount: () => number }, loop: { timeCard: () => (() => void) | null, onReadout: (reading: object) => void } }}
 *   `page`: for the `numbers` of `createWorldPage`; `loop`: for `createWorldLoop`.
 */
export function createWorldReadout(world, card = null) {
  return {
    page: {
      measureMemory: () => world.picture?.memory() ?? null,
      workerCount: () => world.workers?.poolSize?.() ?? 0,
    },
    loop: {
      timeCard: () => (world.page.edges.numbers.isShown() ? (card ??= createGpuTiming(world.renderer)).timeCard() : null),
      onReadout({ seconds, frames, scriptMs }) {
        const { width: wide, height: high } = world.renderer.domElement,
          cardMs = card?.cardWork() ?? world.quality?.cardTime?.() ?? 0;
        world.page.readOut({ seconds, frames, scriptMs: scriptMs * frames, cardMs, wide, high });
      },
    },
  };
}
