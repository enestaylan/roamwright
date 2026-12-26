/**
 * One frame of a world on the screen: what stands is placed, mirrors and far shadows are drawn, then the scene through its passes, and the
 * names over it. In the hidden frames of an arrival only the one heavy pass whose turn it is.
 *
 * ```js
 * const draw = createFramePicture({
 *   renderer,
 *   scene,
 *   camera,
 *   post: { on: false }, // or createPostProcessing's
 *   page: { elapsed: 0, arrivalFrame: -1 },
 *   before: [() => scene.updateMatrixWorld()],
 * });
 * draw(1 / 60);
 * ```
 *
 * @level world
 * @need a frame drawn through its passes, with mirrors and far shadows before it and names over it
 * @module
 */
import { drawnInArrival } from '../../runtime/frames/arrival-frames.js';
import { createSunInPicture } from '../sky/sun-in-picture.js';

const GRAIN_SECONDS = 60; // after which the time told to the last pass begins anew, so that its fractions stay fine

/**
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Scene} options.scene
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {object} options.post The passes after the scene (`post` of `createPostProcessing`): `on`, `composer`, `final`, `bloom`, `sceneRT`.
 * @param {{ elapsed: number, arrivalFrame?: number }} options.page The world's seconds, and which hidden frame of an arrival it is.
 * @param {object | null} [options.env=null] The environment, as the sky tells it (its light, the hour, the dazzle), for the sun in the lens; without them the lens is left as it is.
 * @param {() => boolean} [options.isUnderSky] False in a closed room, where the sun is not in the lens.
 * @param {Array<() => void>} [options.before=[]] Before any pass, the hidden ones too: matrices, what is packed to the view.
 * @param {Array<() => void>} [options.passes=[]] Passes of a whole picture that come before the scene: a mirror, the water in a hull.
 * @param {{ sun: { castShadow: boolean }, near: (target: object | null) => any, far: (target: object | null) => any } | null} [options.shadows=null]
 *   What draws the sun's near map alone, and the far one where it is due (`createFarShadow`). A whole picture draws the near one itself.
 * @param {() => number} [options.bloomCap] The brightest that glows in this frame, for a flash; left out, the bloom keeps its own.
 * @param {boolean} [options.isExposed=false] Whether the last pass follows the renderer's `toneMappingExposure`.
 * @param {(renderer: object, target: null) => void} [options.drawParticles] Smoke and sparks, where there are no passes to draw them.
 * @param {() => void} [options.drawOverlay] What lies over the picture at the screen's own size.
 * @param {{ isWarming?: () => boolean, isHandingOver?: () => boolean, onFrame?: () => void }} [options.card={}] Whether pipelines are being
 *   made, or buffers wait for a draw, while a hidden frame is chosen; and who is told that a frame has been handed over.
 * @returns {(seconds: number) => void} Draws a frame, told the seconds since the last.
 */
export function createFramePicture({
  renderer,
  scene,
  camera,
  post,
  page,
  env = null,
  isUnderSky = () => true,
  before = [],
  passes = [],
  shadows = null,
  bloomCap = null,
  isExposed = false,
  drawParticles = () => {},
  drawOverlay = () => {},
  card: { isWarming = () => false, isHandingOver = () => false, onFrame = () => {} } = {},
}) {
  const aimSun = env && createSunInPicture(camera),
    busy = { isWarming: false, isHandingOver: false };

  function prepare() {
    for (let i = 0; i < before.length; i++) before[i]();
  }
  function drawHidden(pass, target) {
    if (pass === 'nothing' || !shadows || (pass === 'nearShadow' && !shadows.sun.castShadow)) return;
    prepare();
    if (pass === 'farShadow') shadows.far(target);
    else shadows.near(target);
  }
  function drawThroughPasses(seconds) {
    const { uniforms } = post.final;
    aimSun?.(post, env, isUnderSky());
    if (bloomCap && post.bloom?.cap) post.bloom.cap.value = bloomCap();
    uniforms.uTime.value = page.elapsed % GRAIN_SECONDS;
    if (isExposed && uniforms.uExposure) uniforms.uExposure.value = renderer.toneMappingExposure;
    post.composer.render(seconds);
  }

  return function draw(seconds) {
    renderer.info.reset();
    busy.isWarming = isWarming();
    busy.isHandingOver = isHandingOver();
    const pass = drawnInArrival(page.arrivalFrame ?? -1, busy),
      target = post.on ? post.sceneRT : null;
    if (pass !== 'picture') {
      drawHidden(pass, target);
      onFrame();
      return;
    }
    prepare();
    for (let i = 0; i < passes.length; i++) passes[i]();
    shadows?.far(target);
    if (post.on) drawThroughPasses(seconds);
    else {
      renderer.render(scene, camera);
      drawParticles(renderer, null);
    }
    drawOverlay();
    onFrame();
  };
}
