/**
 * Everything a page's picture is drawn with, handed to the card's driver to compile in one go: the scene, what is laid over it, the depths
 * and passes round it. What a compilation schedule calls to begin.
 *
 * ```js
 * const warmup = createShaderWarmup({ renderer, scene, camera, postMaterials, useProgram }),
 *   beginCompiles = createSceneCompiles({ renderer, scene, camera, warmup, onScreen: () => [names] }),
 *   schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse, useProgram });
 * await schedule.warmShaders(scene, { blocking: true });
 * ```
 *
 * @level part
 * @need every shader of a picture made of several scenes and passes, compiled before the first frame
 * @module
 */

const nothing = () => [];

/**
 * Makes what begins the compiles of a picture. Only the whole scene brings with it what is laid over it and the passes; what was built
 * later brings its own programs, lit as the scene is.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {import('three').Scene} options.scene
 * @param {import('three').Camera} options.camera The eye the picture is seen through.
 * @param {ReturnType<typeof import('./shader-warmup.js').createShaderWarmup>} options.warmup What compiles.
 * @param {() => import('three').WebGLRenderTarget | null} [options.target] What the scene is drawn into: another format is another program.
 * @param {(root: import('three').Object3D) => unknown[]} [options.beside] More that is begun with every root, before the target is set: each
 *   gives a promise, or nothing.
 * @param {() => import('three').Object3D[]} [options.inPicture] The other scenes drawn into the same target.
 * @param {() => import('three').Object3D[]} [options.onScreen] Those drawn on the screen itself, after the picture.
 * @param {() => unknown} [options.passes] Begins the passes over the picture.
 * @param {(signal?: AbortSignal) => unknown} [options.after] What is begun last, with the whole scene.
 * @param {() => void} [options.onFirst] Called as the whole scene is begun for the first time.
 * @returns {(root: import('three').Object3D, warmed: boolean, blocking?: boolean, signal?: AbortSignal, paced?: boolean) => Promise<unknown>}
 *   As `createCompilationSchedule` calls it. Once the land is `warmed`, what is built while the world is drawn is compiled a program at a time,
 *   unless it is `blocking`; `paced` is a slice of a few milliseconds at a time, so a loading bar can be drawn between.
 */
export function createSceneCompiles({
  renderer,
  scene,
  camera,
  warmup,
  target = () => null,
  beside = nothing,
  inPicture = nothing,
  onScreen = nothing,
  passes = () => null,
  after = () => null,
  onFirst = () => {},
}) {
  const { compiled, compiledInTurn, compiledPaced, warmShadowPass } = warmup;

  // The programs of one root, by the time there is.
  function programsOf(root, into, { warmed, blocking, signal, paced }) {
    if (root !== scene && warmed && !blocking) return compiledInTurn(root, camera, scene, into, signal);
    return paced ? compiledPaced(root, camera, scene, into) : compiled(root, camera, scene);
  }

  return function beginCompiles(root, warmed, blocking, signal, paced = false) {
    const whole = root === scene;
    if (whole && !warmed) onFirst();
    const begun = [...beside(root)],
      into = target();
    if (into) renderer.setRenderTarget(into);
    begun.push(programsOf(root, into, { warmed, blocking, signal, paced }));
    if (whole) for (const other of inPicture()) begun.push(compiled(other, camera));
    renderer.setRenderTarget(null);
    if (whole) for (const other of onScreen()) begun.push(compiled(other, camera));
    begun.push(warmShadowPass(root));
    if (whole) begun.push(passes(), after(signal));
    return Promise.all(begun);
  };
}
