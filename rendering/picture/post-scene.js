/**
 * The first pass of the post-processing chain: the scene drawn into its target, then, worked out from it at half size, ambient
 * occlusion, the particles over it, the eye's adaptation, depth of field and the light shafts.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { DOF_BLUR, DOF_MOST } from './dof.js';
import { AO_BLUR_FS, occlusionShader, QUAD_VS, RAY_FS } from './post-shaders.js';
import { createSmallDepth, texelsApart } from './post-small-depth.js';
import { createParticleCompositeMaterial, drawParticlesOver, particlesShown } from './post-particles.js';
import { disposeFullScreen, fullScreen, quadCamera } from './post-quad.js';
import { createWaterCover } from './water-cover.js';

const DOF_EASE = 0.08; // how much of depth of field comes in or goes out a frame
const SHAFT_LEAST = 0.002; // the strength of the light shafts under which they are not drawn

// The pass that works out ambient occlusion, and contact shadows, from the scene's depth.
function createOcclusionMaterial(chain, depthTexture) {
  const { camera, post } = chain;
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader: occlusionShader(Boolean(post.smallDepth)),
    uniforms: {
      tDepth: { value: depthTexture },
      uNF: { value: new THREE.Vector2(camera.near, camera.far) },
      uTan: { value: new THREE.Vector2(1, 1) },
      uPx: { value: new THREE.Vector2(0.001, 0.001) },
      uAspect: { value: 1 },
      uAO: { value: 1 },
      uContact: { value: new THREE.Vector2(chain.contactRadius, 0) },
      ...post.smallDepth?.uniforms, // its own depth in the place of the scene's
    },
  });
}

// The pass that smooths the occlusion's pattern away at half size and keeps its edges.
function createOcclusionBlurMaterial(sourceTexture) {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader: AO_BLUR_FS,
    uniforms: {
      tSrc: { value: sourceTexture },
      uStep: { value: new THREE.Vector2(0.002, 0) },
    },
  });
}

// The pass that casts light shafts from the sun across the sky mask.
function createShaftMaterial(maskTexture, fragmentShader = RAY_FS) {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader,
    uniforms: { tMask: { value: maskTexture }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 } },
  });
}

// Ambient occlusion at half size, from the scene's depth, with the final pass's view of the lens, then smoothed along its rows
// (into post.aoBlurRT) and up its columns (back into post.aoRT), and taken off what the frame's water covers (water-cover.js).
// When `aoStrength` is 0 (occlusion disabled, e.g. phone Medium), writes linear depth alone in one tap for soft particles.
function drawOcclusion(chain, passRenderer, finalUniforms, aoStrength = finalUniforms.uAO.value) {
  const { post } = chain,
    occlusionUniforms = post.aoMat.uniforms;
  occlusionUniforms.uPx.value.copy(post.smallDepth ? finalUniforms.uHp.value : finalUniforms.uPx.value);
  occlusionUniforms.uTan.value.copy(finalUniforms.uTan.value);
  occlusionUniforms.uAspect.value = finalUniforms.uAspect.value;
  occlusionUniforms.uAO.value = aoStrength;
  occlusionUniforms.uContact.value.y = aoStrength > 0 ? chain.contactStrength() : 0;
  post.smallDepth?.draw(passRenderer, post.aoCam, finalUniforms.uPx.value);
  passRenderer.setRenderTarget(post.aoRT);
  passRenderer.render(post.aoScene, post.aoCam);
  if (aoStrength > 0 && post.aoScene.visible !== false) {
    const blurUniforms = post.aoBlurMat.uniforms;
    blurUniforms.tSrc.value = post.aoRT.texture;
    blurUniforms.uStep.value.set(1 / post.aoRT.width, 0);
    passRenderer.setRenderTarget(post.aoBlurRT);
    passRenderer.render(post.aoBlurScene, post.aoCam);
    blurUniforms.tSrc.value = post.aoBlurRT.texture;
    blurUniforms.uStep.value.set(0, 1 / post.aoRT.height);
    passRenderer.setRenderTarget(post.aoRT);
    passRenderer.render(post.aoBlurScene, post.aoCam);
    post.waterCover.draw(passRenderer, post.aoRT, finalUniforms.uPx.value);
  }
}

// Depth of field while a scene's shot names a focus (dof.js): eased in over a few frames, and out when none is named.
function drawFocus(chain, passRenderer) {
  const { camera, dof, post } = chain,
    named = dof.named >= chain.getFrame() - 1,
    cap = named ? (dof.strength ?? 1) : 0;
  dof.weight = dof.weight < cap ? Math.min(cap, dof.weight + DOF_EASE) : Math.max(cap, dof.weight - DOF_EASE);
  const dofUniforms = dof.material.uniforms;
  dofUniforms.uDof.value.x = dof.focus;
  dofUniforms.uDof.value.w = dof.weight;
  if (dof.weight <= 0) return;
  dofUniforms.tScene.value = post.sceneRT.texture;
  dofUniforms.tDepth.value = post.sceneRT.depthTexture;
  dofUniforms.uNF.value.set(camera.near, camera.far);
  passRenderer.setRenderTarget(dof.target);
  passRenderer.render(post.dofScene, post.aoCam);
}

// Light shafts: the sky mask from the scene's depth, then the shafts cast across it.
function drawShafts(chain, passRenderer, finalUniforms) {
  const { post } = chain;
  passRenderer.setRenderTarget(post.maskRT);
  passRenderer.render(post.maskScene, chain.camera);
  const rayUniforms = post.rayMat.uniforms;
  rayUniforms.uSun.value.copy(finalUniforms.uSun.value);
  rayUniforms.uAspect.value = finalUniforms.uAspect.value;
  passRenderer.setRenderTarget(post.rayRT);
  passRenderer.render(post.rayScene, post.aoCam);
}

/**
 * Make the scene pass for a chain whose targets are made (`post-targets.js`). Its materials and quads are kept on the chain's
 * record, where tools read them (`post.aoMat`, `post.rayMat`, `post.maskScene`, `post.aoScene`, `post.rayScene`,
 * `post.dofScene`, `post.aoCam`), and the sky mask is moved into its own scene, reading the scene's depth.
 * @param {import('./post.js').PostChain} chain - The chain the pass belongs to.
 * @param {boolean} taa - Whether the scene is drawn with the lens moved a little each frame for temporal anti-aliasing.
 * @returns {object} The pass, for the composer: `setSize(width, height)` sizes the scene's target and the half-size ones, and
 *   `render(passRenderer)` draws the scene and what is worked out from it.
 */
export function createScenePass(chain, taa) {
  const { post, dof, skyMask } = chain,
    { jitterLens, sizeHistory, steadyLens } = chain.temporalAA,
    { adaptEye, eye } = chain.eyeAdaptation,
    sceneRT = post.sceneRT,
    mask = skyMask.material.uniforms;
  mask.tDepth.value = sceneRT.depthTexture;
  post.maskScene = new THREE.Scene();
  post.maskScene.add(skyMask);
  post.rayMat = createShaftMaterial(post.maskRT.texture, chain.shaders.RAY_FS);
  post.smallDepth = chain.occlusionSmallDepth ? createSmallDepth(sceneRT.depthTexture) : null;
  post.aoMat = createOcclusionMaterial(chain, sceneRT.depthTexture);
  post.aoBlurMat = createOcclusionBlurMaterial(post.aoRT.texture);
  post.waterCover = createWaterCover(chain.camera, sceneRT.depthTexture);
  let drawer = null;
  const drawScene = () => drawer.render(chain.scene, chain.camera);
  post.rayScene = fullScreen(post.rayMat);
  post.aoScene = fullScreen(post.aoMat);
  post.aoBlurScene = fullScreen(post.aoBlurMat);
  post.dofScene = fullScreen(dof.material);
  post.fxCompMat = post.fxRT ? createParticleCompositeMaterial(post.fxRT.texture) : null;
  post.fxCompScene = post.fxCompMat ? fullScreen(post.fxCompMat) : null;
  post.aoCam = quadCamera();
  return {
    enabled: true,
    needsSwap: false,
    clear: true,
    renderToScreen: false,
    setSize(width, height) {
      sceneRT.setSize(width, height);
      const own = chain.wholePasses ? 1 : 2, // texels of the picture to one of these passes, each way
        halfWidth = Math.ceil(width / own),
        halfHeight = Math.ceil(height / own);
      const apart = post.smallDepth ? texelsApart(height) : own,
        shadeSize = [Math.ceil(width / apart), Math.ceil(height / apart)];
      for (const target of [post.aoRT, post.aoBlurRT]) target.setSize(...shadeSize);
      for (const target of [post.rayRT, post.maskRT, dof.target]) target.setSize(halfWidth, halfHeight);
      post.fxRT?.setSize(halfWidth, halfHeight);
      post.smallDepth?.setSize(...shadeSize, apart);
      sizeHistory(width, height);
      const dofUniforms = dof.material.uniforms;
      dofUniforms.uPx.value.set(1 / width, 1 / height);
      dofUniforms.uDof.value.y = DOF_BLUR * height;
      dofUniforms.uDof.value.z = DOF_MOST * height;
      mask.uPx.value.set(1 / post.maskRT.width, 1 / post.maskRT.height);
    },
    render(passRenderer) {
      const finalUniforms = post.final.uniforms;
      passRenderer.setRenderTarget(sceneRT);
      if (taa) jitterLens(sceneRT.width, sceneRT.height);
      drawer = passRenderer;
      post.waterCover.watch(drawScene);
      finalUniforms.uPx.value.set(1 / sceneRT.width, 1 / sceneRT.height);
      finalUniforms.uHp.value.set(1 / post.aoRT.width, 1 / post.aoRT.height);
      const wantAO = post.aoEnabled !== false && finalUniforms.uAO.value > 0;
      if (wantAO) drawOcclusion(chain, passRenderer, finalUniforms, finalUniforms.uAO.value);
      else if (particlesShown(chain.fxScene)) drawOcclusion(chain, passRenderer, finalUniforms, 0);
      drawParticlesOver(chain, passRenderer, sceneRT);
      if (taa) steadyLens();
      const eyeEvery = Math.max(1, post.eyeEvery | 0),
        eyePhase = eyeEvery > 2 ? 2 : 1;
      // an exposure that follows no eye needs none metered
      if (chain.adaptationStrength > 0 && (eye.last === 0 || eyeEvery <= 1 || chain.getFrame() % eyeEvery === eyePhase))
        adaptEye(passRenderer, sceneRT.texture);
      finalUniforms.tEye.value = eye.level;
      finalUniforms.uEye.value.x = chain.expectedLogLuminance();
      drawFocus(chain, passRenderer);
      if (finalUniforms.uRay.value > SHAFT_LEAST) drawShafts(chain, passRenderer, finalUniforms);
    },
    dispose() {
      post.rayMat.dispose();
      post.aoMat.dispose();
      post.smallDepth?.dispose();
      post.aoBlurMat.dispose();
      post.waterCover.dispose();
      disposeFullScreen(post.rayScene);
      disposeFullScreen(post.aoScene);
      disposeFullScreen(post.aoBlurScene);
      disposeFullScreen(post.dofScene);
      if (post.fxCompMat) {
        post.fxCompMat.dispose();
        disposeFullScreen(post.fxCompScene);
        post.fxCompMat = post.fxCompScene = null;
      }
    },
  };
}
