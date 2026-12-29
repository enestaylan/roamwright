/**
 * What a ready tool finds a whole world by (`npx roamwright tool`, world.js): its page's `ROAMWRIGHT`. A tool waits for `state.mode` to be
 * `play`, holds the hour (`env.time`, `env.flow`) and the quality, and times frames of its own while the page draws none.
 *
 * @level world
 * @module
 */
import { createGpuTiming } from '../../runtime/frames/gpu-timing.js';

/**
 * @param {object} world As `createWorld` makes it: its parts are looked up when they are asked for, so it may still be bare.
 * @param {object} options
 * @param {{ elapsed: number, measuring?: boolean }} options.page The state of the page's loop, which rests while `measuring`.
 * @param {() => boolean} options.isShown Whether the visitor is in and has seen the world.
 * @param {(seconds: number) => void} options.draw Draws a frame.
 * @returns {object} `world`, `renderer`, `scene`, `camera`, `state`, `env` (the sky's: null without one), `step(seconds)`, `draw()`, `holdQuality(isHeld)`,
 *   `uncapFrames()`, by which every refresh is drawn and not sixty a second, `qualitySteps()` and `memory()` of `createWorldTable`, and `bench(frames)`, which gives a promise of what a frame costs (`createFrameBench`).
 */
export function worldContract(world, { page, isShown, draw }) {
  const { renderer, scene, camera } = world,
    step = seconds => world.loop.update(seconds);
  let timing = null; // fetched by the first tool that asks: a visitor never does
  const makeTiming = async () => {
    const { createFrameBench } = await import('../measure/frame-bench.js'),
      { cardDone } = createGpuTiming(renderer);
    return createFrameBench({ page, step, draw, renderer, cardDone, isReady: isShown });
  };
  const measured = async () => (await import('./world-table.js')).createWorldTable(world);
  return {
    world,
    renderer,
    scene,
    camera,
    state: {
      get mode() {
        return isShown() ? 'play' : 'title';
      },
      get quality() {
        return world.quality?.getName?.() ?? '';
      },
      get measuring() {
        return !!page.measuring;
      },
      set measuring(isMeasuring) {
        page.measuring = isMeasuring;
      },
    },
    get env() {
      return world.sky?.env ?? null;
    },
    step,
    draw: () => draw(0),
    holdQuality: isHeld => world.quality?.hold?.('measure', isHeld),
    uncapFrames: isFree => world.loop.uncap(isFree),
    qualitySteps: async () => (await measured()).qualitySteps(),
    memory: async () => (await measured()).memory(),
    bench: async frames => (await (timing ??= makeTiming())).bench(frames),
  };
}
