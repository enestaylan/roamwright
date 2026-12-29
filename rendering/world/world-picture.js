/**
 * The picture of a world, from the drawn scene to the screen: contact shadows, bloom, shafts of sunlight, an eye that grows used to the
 * dark, edges smoothed over time and the grade, with the figures a sky gives them each frame. It is `createPostProcessing` set up for a
 * land under an open sky.
 *
 * ```js
 * const picture = createWorldPicture({ renderer, scene, camera, fxScene, sky });
 * picture.use({ post: true, taa: true });
 * picture.size(canvas.clientWidth, canvas.clientHeight);
 * // each frame
 * picture.draw(dt);
 * ```
 *
 * @level world
 * @module
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { choosePostPipeline } from '../../runtime/device/device-quality.js';
import { estimateMemory, heldByPasses } from '../gpu/memory-estimate.js';
import { createPostProcessing } from '../picture/post.js';
import { createFramePicture } from './frame-picture.js';

/** How the finished picture is graded, as `createPostProcessing` takes it: shadows a little blue, lights a little warm. */
export const WORLD_GRADE = Object.freeze({
  saturation: 0.95,
  vignette: 0.34,
  contrast: 0.16,
  shadowTint: [0.95, 0.985, 1.06],
  lightTint: [1.045, 1, 0.95],
  lightAt: 0.75,
  vignetteFrom: 0.22,
  vignetteStretch: 2.3,
});
/** What shines, as `createPostProcessing` takes it: the sun on water, fire and lit windows, not a white wall. */
export const WORLD_BLOOM = Object.freeze({
  strength: 0.46,
  radius: 0.5,
  threshold: 1.35,
  knee: 0.2,
  cap: 7.5,
  kernels: [3, 5, 7, 9, 11],
  factors: [1, 0.8, 0.6, 0.4, 0.2],
});
// For a small screen drawn at a steady rate: fewer, smaller passes.
const LIGHT_PASSES = {
  taa: { fast: true },
  bloom: { startDivisor: 4, kernels: [3, 5, 7], factors: [1, 0.72, 0.44] },
  halfResParticles: true,
  fastUpscale: true,
  raySteps: 16,
  occlusionSmallDepth: false,
};
const DAY_LUMINANCE = -2.6, // the mean logarithm of a street's luminance by day
  NIGHT_LUMINANCE = -5.5;

/**
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Scene} options.scene
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {THREE.Scene} options.fxScene What is laid over the scene: smoke, dust, sparks.
 * @param {{ env: object, skyMask: object }} options.sky What `createWorldSky` gave.
 * @param {boolean} [options.light=false] Fewer and smaller passes, for a phone.
 * @param {boolean} [options.whole=false] Every pass at the picture's own size, for the level that holds nothing back; over `light`.
 * @param {object} [options.grade] Over {@link WORLD_GRADE}. `open`, 1 to 2: how far the shade of a bright day is opened, as a camera opens it.
 * @param {object} [options.bloom] Over {@link WORLD_BLOOM}.
 * @param {object} [options.post] More for `createPostProcessing`.
 * @returns {object} `use(preset, pixelRatio)` turns the passes on as a quality preset says (`post`, `samples`, `taa`, `contact`);
 *   `size(width, height, pixelRatio)`; `draw(seconds)`; `shade(share)`, how strongly corners darken from now on: 1, and less in a room
 *   whose own light is dimmer in its corners already; `materials()`, for warming; `post`, whose `scale` is the share of the screen's
 *   side the scene is drawn at; `pipeline`, all that `createPostProcessing` gave; `memory()`, the bytes the page
 *   holds, as `estimateMemory` reckons them; `dispose()`.
 */
export function createWorldPicture({
  renderer,
  scene,
  camera,
  fxScene,
  sky,
  light = false,
  whole = false,
  grade = {},
  bloom = {},
  post: more = {},
}) {
  const { env, skyMask } = sky,
    canvasSmooth = !!renderer.getContext().getContextAttributes?.()?.antialias,
    look = { ...WORLD_GRADE, ...grade },
    passes = whole ? { wholePasses: true, raySteps: 64 } : light ? LIGHT_PASSES : { occlusionSmallDepth: true };
  const page = { frame: 0, elapsed: 0 };
  let contact = 1.4,
    corners = 1; // how strongly corners darken
  const pipeline = createPostProcessing({
      ...passes,
      ...more,
      renderer,
      scene,
      camera,
      fxScene,
      skyMask,
      getFrame: () => page.frame,
      createComposer: target => new EffectComposer(renderer, target),
      referenceLogLuminance: DAY_LUMINANCE,
      expectedLogLuminance: () => NIGHT_LUMINANCE + (DAY_LUMINANCE - NIGHT_LUMINANCE) * env.day,
      contactRadius: 0.32, // the scale of a sill or an eave
      contactStrength: () => contact,
      bloom: { ...WORLD_BLOOM, ...passes.bloom, ...bloom },
      grade: look,
    }),
    { post, drawOverlay, drawParticles, postMaterials, setPost, sizePost } = pipeline,
    drawFrame = createFramePicture({
      ...{ renderer, scene, camera, post, page, env, drawParticles, drawOverlay },
      isExposed: true,
    }),
    buffer = new THREE.Vector2();

  return {
    post,
    pipeline,
    materials: postMaterials,
    use(preset, pixelRatio = 1) {
      const { enabled, samples, taa } = choosePostPipeline({ preset, canvasSmooth, pixelRatio });
      contact = preset.contact ?? 0;
      setPost(enabled, samples, taa);
      env.direct = !post.on;
    },
    size(width, height, pixelRatio = 1) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(buffer);
      if (post.composer) sizePost(buffer.x, buffer.y);
    },
    shade(share) {
      corners = share;
    },
    draw(seconds) {
      if (post.final) post.final.uniforms.uAO.value = corners;
      if (pipeline.grade.uOpen) pipeline.grade.uOpen.value = look.open * env.day; // the night stays dark
      page.frame++;
      page.elapsed += seconds;
      drawFrame(seconds);
    },
    memory() {
      const { targets, materials } = heldByPasses(post);
      return estimateMemory(scene, { targets: [sky.cycle?.sun.shadow.map, ...targets].filter(Boolean), materials });
    },
    dispose: () => setPost(false, 0, false),
  };
}
