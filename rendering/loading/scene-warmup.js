/**
 * All that a graphics card has to make for a scene before its first frame, in one: the programs of what stands in it, compiled again as more
 * is built, and the pipelines each draw of them needs, handed to the card one by one behind the loading bar.
 *
 * ```js
 * const { putToUse, useProgram } = createFirstUse({ renderer }),
 *   shaders = createShaderWarmup({ renderer, scene, camera, useProgram, onReady: () => warm.onLinked() }),
 *   warm = createSceneWarmup({ renderer, scene, camera, shaders, putToUse, useProgram });
 * warm.beginWarm(); // as the first parts of the land stand
 * warm.warmPipelines({ cull: false });
 * await warm.finishPipelineWarmup(); // now the first frame waits for none of them
 * ```
 *
 * @level part
 * @need a first frame that waits for no shader and no pipeline
 * @module
 */
import { createCompilationSchedule } from './compilation-schedule.js';
import { createSceneCompiles } from './scene-compiles.js';
import { createPipelineWarmup } from './warm-pipelines.js';

/**
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {import('three').Scene} options.scene
 * @param {import('three').Camera} options.camera The eye the picture is seen through.
 * @param {ReturnType<typeof import('./shader-warmup.js').createShaderWarmup>} options.shaders What compiles; its `onReady` is to call `onLinked()`.
 * @param {(programs: object[], signal?: AbortSignal) => Promise<void>} options.putToUse As `createFirstUse` gives it, as the next.
 * @param {(program: object) => void} options.useProgram
 * @param {{ on: boolean, composer?: object, sceneRT?: object, maskScene?: import('three').Scene }} [options.post] The passes over the picture, as
 *   `createPostProcessing` tells of them; without them all is drawn on the screen itself.
 * @param {() => [import('three').Material, import('three').WebGLRenderTarget | null][]} [options.postMaterials] What those passes are drawn with, each with what it
 *   draws into.
 * @param {import('three').Scene[]} [options.inPicture] The other scenes drawn into the picture: particles.
 * @param {import('three').Scene[]} [options.onScreen] Those drawn on the screen itself, after it: names.
 * @param {(root: import('three').Object3D) => unknown[]} [options.beside] More that is compiled with every root: each gives a promise, or nothing.
 * @param {(signal?: AbortSignal) => unknown} [options.after] What is compiled last, with the whole scene.
 * @param {() => unknown} [options.finish] What else is drawn once before the first frame.
 * @param {(root: import('three').Object3D) => import('three').WebGLRenderTarget | null | undefined} [options.targetOf] What a scene of `inPicture` draws
 *   into where it has a target of its own; undefined for the picture's.
 * @param {(root: import('three').Object3D, draw: () => void) => void} [options.around] Runs a warm draw of such a scene in the state its pass has.
 * @param {() => void} [options.place] Works out where everything stands, before a draw.
 * @param {boolean} [options.onePerFence=false] Whether the card is waited for after each pipeline, as a count of what each costs asks; else they go in bursts.
 * @returns {object} `warmShaders(roots, { blocking })` compiles what was built and promises when it is in use; `beginWarm()` begins with the whole scene, and
 *   again every 150 ms until the end of the warm-up, so that what a long step has built so far links while it builds the rest.
 *   `warmPipelines(options)` queues what the scene is drawn with, as `enqueue` of `createPipelineWarmup` takes them, and `warmPostPipelines()` the passes'; both
 *   give how many. `onLinked()` hands over what has just linked. `finishPipelineWarmup()` promises when all of the queue is on the card,
 *   `stopPipelineWarmup()` leaves the rest, for the first frame is about to be drawn; `pipelinesBusy()` whether any waits.
 *   `drawPipelinesNow(roots)` draws things and their shadows into a pixel now, hidden as they may be, and promises when the card has.
 */
export function createSceneWarmup({
  renderer,
  scene,
  camera,
  shaders,
  putToUse,
  useProgram,
  post = { on: false },
  postMaterials = () => [],
  inPicture = [],
  onScreen = [],
  beside,
  after,
  finish = () => {},
  targetOf = () => undefined,
  around = (_, draw) => draw(),
  place,
  onePerFence = false,
}) {
  let isActive = false, // between the first pipeline asked for and the end of the warm-up
    stopWarming = null;
  const schedule = createCompilationSchedule({
    ...{ renderer, scene, putToUse, useProgram },
    onError: () => renderer.setRenderTarget(null),
    beginCompiles: createSceneCompiles({
      ...{ renderer, scene, camera, warmup: shaders, beside, after },
      target: () => (post.on ? post.composer.renderTarget2 : null),
      inPicture: () => (post.on && post.maskScene ? [...inPicture, post.maskScene] : inPicture),
      onScreen: () => onScreen,
      passes: () => post.on && shaders.warmPostPasses(),
      onFirst: () => (isActive = true),
    }),
  });
  const pipelines = createPipelineWarmup({
    ...{ renderer, scene, camera, useProgram, around },
    ...(place && { place }),
    extraScenes: [...inPicture, ...onScreen],
    target: () => (post.on ? post.sceneRT : null),
    targetOf: root => (onScreen.includes(root) ? null : inPicture.includes(root) ? targetOf(root) : undefined),
  });
  const many = batch => ({ batch: onePerFence ? 1 : batch, immediate: !onePerFence });

  const warmPostPipelines = () => (post.on ? pipelines.enqueuePasses(postMaterials(), many(4)) : 0);
  function end() {
    stopWarming?.();
    stopWarming = null;
    isActive = false;
  }
  return {
    warmShaders: schedule.warmShaders,
    beginWarm() {
      stopWarming ??= schedule.keepWarming();
      return schedule.beginWarm();
    },
    warmPipelines(options) {
      isActive = true;
      return pipelines.enqueue({ ...options, ...(onePerFence ? { batch: 1 } : { immediate: true }) });
    },
    warmPostPipelines,
    onLinked() {
      if (!isActive) return;
      pipelines.enqueue({ cull: false, ...many(8) });
      warmPostPipelines();
    },
    finishPipelineWarmup() {
      end();
      finish();
      return pipelines.flush();
    },
    stopPipelineWarmup() {
      end();
      pipelines.stop();
    },
    pipelinesBusy: () => pipelines.busy,
    drawPipelinesNow: roots => pipelines.drawNow(roots),
  };
}
