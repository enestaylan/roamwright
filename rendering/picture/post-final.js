/**
 * The last passes of the post-processing chain. The final pass puts everything together, graded: the scene, its occlusion,
 * light shafts, bloom and depth of field, exposed for the eye's adaptation. It writes the screen, or, where the world is drawn
 * smaller, a target of its size that the upscale brings to the screen's (`post-upscale.js`). With temporal anti-aliasing
 * (`taa.js`) it keeps a running picture instead, and the present pass grades that onto the screen.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { QUAD_VS } from './post-shaders.js';
import { disposeFullScreen, fullScreen } from './post-quad.js';
import { drawUpscale } from './post-upscale.js';

// the sharpening of the running picture where there is no upscale (taa.js), from 0 to 1
const STEADY_SHARPEN = 0.5;
// the sharpening of the single-pass fast upscale (matches RCAS's 0.25-stop setting)
const FAST_UPSCALE_SHARPEN = Math.pow(2, -0.25);

/**
 * Make the grade's uniforms, shared by the final and present passes and the names drawn after them, none graded yet.
 * @param {{ vignette: number, saturation: number, open?: number }} look - The grade's look (`post-shaders.js`'s `look`).
 * @returns {import('./post.js').PostGrade}
 */
export function createGrade(look) {
  return {
    uVig: { value: look.vignette },
    uSat: { value: look.saturation },
    ...(look.open && { uOpen: { value: look.open } }),
    uTime: { value: 0 },
    uGraded: { value: 0 },
    uScreenPx: { value: new THREE.Vector2(1, 1) },
  };
}

// The passes share the grade with the labels, apart from the labels’ screen size and on/off switch.
function passGrade({ uVig, uSat, uOpen, uTime }) {
  return { uVig, uSat, ...(uOpen && { uOpen }), uTime };
}

/**
 * Make the present pass, which grades the running picture of temporal anti-aliasing onto the screen (or into the upscale's
 * first target). Pass `{ upscale: true }` for the single-pass filtered upscale variant used by `fastUpscale`.
 * @param {ReturnType<import('./post-shaders.js').postShaders>} shaders - The chain's shaders (`PRESENT_FS`, `PRESENT_UPSCALE_FS`).
 * @param {import('./post.js').PostGrade} grade - The grade's uniforms, shared with the final pass.
 * @param {{ upscale?: boolean }} [options]
 * @returns {THREE.ShaderMaterial}
 */
export function createPresentMaterial(shaders, grade, { upscale = false } = {}) {
  return new THREE.ShaderMaterial({
    depthFunc: THREE.AlwaysDepth,
    vertexShader: QUAD_VS,
    fragmentShader: upscale ? shaders.PRESENT_UPSCALE_FS : shaders.PRESENT_FS,
    uniforms: {
      tSrc: { value: null },
      tDepth: { value: null },
      uPx: { value: new THREE.Vector2(1, 1) },
      uSharp: { value: upscale ? FAST_UPSCALE_SHARPEN : STEADY_SHARPEN },
      ...passGrade(grade),
    },
  });
}

/**
 * Size the present pass for a world drawn at `drawnWidth` x `drawnHeight` pixels. It sharpens the running picture only where
 * there is no separate upscale pass; in `fastUpscale` mode it sharpens directly at screen pixel spacing.
 * @param {THREE.ShaderMaterial} present - The present pass.
 * @param {object} options
 * @param {number} options.drawnWidth - Pixels across the world is drawn at.
 * @param {number} options.drawnHeight - Pixels down.
 * @param {boolean} options.smaller - Whether the world is drawn smaller than the screen.
 * @param {number} [options.width=drawnWidth] - Pixels across the screen.
 * @param {number} [options.height=drawnHeight] - Pixels down.
 * @param {boolean} [options.fastUpscale=false] - Whether this material is the single-pass filtered upscale.
 */
export function sizePresent(present, { drawnWidth, drawnHeight, smaller, width = drawnWidth, height = drawnHeight, fastUpscale = false }) {
  if (fastUpscale && smaller) {
    present.uniforms.uPx.value.set(1 / width, 1 / height);
    present.uniforms.uSharp.value = FAST_UPSCALE_SHARPEN;
    return;
  }
  present.uniforms.uPx.value.set(1 / drawnWidth, 1 / drawnHeight);
  present.uniforms.uSharp.value = smaller ? 0 : STEADY_SHARPEN;
}

// The final pass's material, reading every target the passes before it drew into.
function createFinalMaterial(chain, taa) {
  const { camera, dof, grade, post } = chain,
    sceneRT = post.sceneRT;
  return new THREE.ShaderMaterial({
    depthFunc: THREE.AlwaysDepth, // it writes the scene's depth to the screen, whatever stood there
    defines: taa ? { TAA: 1 } : {},
    vertexShader: QUAD_VS,
    fragmentShader: chain.shaders.FINAL_FS,
    uniforms: {
      tScene: { value: sceneRT.texture },
      tDepth: { value: sceneRT.depthTexture },
      tAO: { value: post.aoRT.texture },
      tRay: { value: post.rayRT.texture },
      tBloom0: { value: post.bloom.levels[0].v.texture },
      tBloomWide: { value: post.bloom.wide.texture },
      uBloomW0: { value: post.bloom.weights[0] },
      uSun: { value: new THREE.Vector2(0.5, 0.5) },
      uRay: { value: 0 },
      uAspect: { value: 1 },
      uRayCol: { value: new THREE.Color(1, 1, 1) },
      uNF: { value: new THREE.Vector2(camera.near, camera.far) },
      uTan: { value: new THREE.Vector2(1, 1) },
      uPx: { value: new THREE.Vector2(0.001, 0.001) },
      uAO: { value: 1 },
      uHp: { value: new THREE.Vector2(0.002, 0.002) },
      uExposure: { value: 1 },
      tEye: { value: chain.eyeAdaptation.eye.level },
      tDof: { value: dof.target.texture },
      uDof: dof.material.uniforms.uDof,
      uEye: { value: new THREE.Vector3(chain.referenceLogLuminance, chain.adaptationStrength, chain.maxExposureStops) },
      ...passGrade(grade),
      ...chain.temporalAA.taaUniforms,
    },
  });
}

/**
 * Make the final pass for a chain whose scene and bloom passes are made.
 * @param {import('./post.js').PostChain} chain - The chain the pass belongs to.
 * @param {boolean} taa - Whether the final pass keeps a running picture for temporal anti-aliasing.
 * @param {import('./post-upscale.js').Upscale} upscale - The upscale, which the pass draws through while its targets exist.
 * @param {THREE.ShaderMaterial} present - The present pass (`createPresentMaterial`).
 * @param {THREE.ShaderMaterial | null} [presentUpscale=null] - Optional single-pass filtered present material for `fastUpscale`.
 * @returns {object} The pass, for the composer, with its `material` and that material's `uniforms`, which the host sets for
 *   the lens, the sun and the light (`uTan`, `uAspect`, `uSun`, `uRay`, `uRayCol`, `uAO`, `uExposure`).
 */
export function createFinalPass(chain, taa, upscale, present, presentUpscale = null) {
  const { post } = chain,
    { historyInto, historyNow } = chain.temporalAA,
    finalMat = createFinalMaterial(chain, taa),
    finalScene = fullScreen(finalMat),
    presentScene = fullScreen(present),
    presentUpscaleScene = presentUpscale ? fullScreen(presentUpscale) : null,
    upscaleQuads = { easu: fullScreen(upscale.easu), rcas: fullScreen(upscale.rcas) };
  upscale.rcas.uniforms.tDepth.value = present.uniforms.tDepth.value = post.sceneRT.depthTexture;
  if (presentUpscale) presentUpscale.uniforms.tDepth.value = post.sceneRT.depthTexture;
  return {
    enabled: true,
    needsSwap: false,
    clear: false,
    renderToScreen: true,
    material: finalMat,
    uniforms: finalMat.uniforms,
    setSize() {}, // sized with the rest by sizePost
    render(passRenderer) {
      const savedAO = finalMat.uniforms.uAO.value;
      if (post.aoEnabled === false) finalMat.uniforms.uAO.value = 0;
      try {
        if (taa) {
          passRenderer.setRenderTarget(historyInto());
          passRenderer.render(finalScene, post.aoCam);
          const useFast = upscale.fast && upscale.smaller && presentUpscaleScene;
          if (useFast) {
            presentUpscale.uniforms.tSrc.value = historyNow().texture;
            passRenderer.setRenderTarget(null);
            passRenderer.render(presentUpscaleScene, post.aoCam);
            return;
          }
          present.uniforms.tSrc.value = historyNow().texture;
        }
        passRenderer.setRenderTarget(upscale.low); // the screen, where the world is drawn at its size
        passRenderer.render(taa ? presentScene : finalScene, post.aoCam);
        if (upscale.low) drawUpscale(upscale, passRenderer, upscaleQuads, post.aoCam);
      } finally {
        finalMat.uniforms.uAO.value = savedAO;
      }
    },
    dispose() {
      finalMat.dispose();
      disposeFullScreen(finalScene);
      disposeFullScreen(presentScene);
      if (presentUpscaleScene) disposeFullScreen(presentUpscaleScene);
      disposeFullScreen(upscaleQuads.easu);
      disposeFullScreen(upscaleQuads.rcas);
    },
  };
}
