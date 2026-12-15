/**
 * The first pass of the post-processing chain: the scene drawn into its target, then, worked out from it at half size, ambient
 * occlusion, the particles over it, the eye's adaptation, depth of field and the light shafts.
 * @module
 */
import * as THREE from 'three';
import { DOF_BLUR, DOF_MOST } from './dof.js';
import { AO_FS, QUAD_VS, RAY_FS } from './post-shaders.js';
import { createParticleCompositeMaterial, drawParticlesOver, particlesShown } from './post-particles.js';
import { disposeFullScreen, fullScreen, quadCamera } from './post-quad.js';

const DOF_EASE = 0.08; // how much of depth of field comes in or goes out a frame
const SHAFT_LEAST = 0.002; // the strength of the light shafts under which they are not drawn

// The pass that works out ambient occlusion, and contact shadows, from the scene's depth.
function createOcclusionMaterial(chain, depthTexture) {
  const { camera } = chain;
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader: AO_FS,
    uniforms: {
      tDepth: { value: depthTexture },
      uNF: { value: new THREE.Vector2(camera.near, camera.far) },
      uTan: { value: new THREE.Vector2(1, 1) },
      uPx: { value: new THREE.Vector2(0.001, 0.001) },
      uAspect: { value: 1 },
      uAO: { value: 1 },
      uContact: { value: new THREE.Vector2(chain.contactRadius, 0) },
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

// Ambient occlusion at half size, from the scene's depth, with the final pass's view of the lens.
// When `aoStrength` is 0 (occlusion disabled, e.g. phone Medium), writes linear depth alone in one tap for soft particles.
function drawOcclusion(chain, passRenderer, finalUniforms, aoStrength = finalUniforms.uAO.value) {
  const { post } = chain,
    occlusionUniforms = post.aoMat.uniforms;
  occlusionUniforms.uPx.value.copy(finalUniforms.uPx.value);
  occlusionUniforms.uTan.value.copy(finalUniforms.uTan.value);
  occlusionUniforms.uAspect.value = finalUniforms.uAspect.value;
  occlusionUniforms.uAO.value = aoStrength;
  occlusionUniforms.uContact.value.y = aoStrength > 0 ? chain.contactStrength() : 0;
  passRenderer.setRenderTarget(post.aoRT);
  passRenderer.render(post.aoScene, post.aoCam);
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
  post.aoMat = createOcclusionMaterial(chain, sceneRT.depthTexture);
  post.rayScene = fullScreen(post.rayMat);
  post.aoScene = fullScreen(post.aoMat);
  post.dofScene = fullScreen(dof.material);
  post.fxCompMat = post.fxRT ? createParticleCompositeMaterial(post.fxRT.texture) : null;
  post.fxCompScene = post.fxCompMat ? fullScreen(post.fxCompMat) : null;
  post.aoCam = quadCamera();
  return {
    enabled: true,
    needsSwap: false,
    clear: true,
    renderToScreen: false,
    setSize(w, h) {
      sceneRT.setSize(w, h);
      const hw = Math.ceil(w / 2),
        hh = Math.ceil(h / 2);
      for (const target of [post.aoRT, post.rayRT, post.maskRT, dof.target]) target.setSize(hw, hh);
      post.fxRT?.setSize(hw, hh);
      sizeHistory(w, h);
      const dofUniforms = dof.material.uniforms;
      dofUniforms.uPx.value.set(1 / w, 1 / h);
      dofUniforms.uDof.value.y = DOF_BLUR * h;
      dofUniforms.uDof.value.z = DOF_MOST * h;
      mask.uPx.value.set(1 / post.maskRT.width, 1 / post.maskRT.height);
    },
    render(passRenderer) {
      const finalUniforms = post.final.uniforms;
      passRenderer.setRenderTarget(sceneRT);
      if (taa) jitterLens(sceneRT.width, sceneRT.height);
      passRenderer.render(chain.scene, chain.camera);
      finalUniforms.uPx.value.set(1 / sceneRT.width, 1 / sceneRT.height);
      finalUniforms.uHp.value.set(1 / post.aoRT.width, 1 / post.aoRT.height);
      const wantAO = post.aoEnabled !== false && finalUniforms.uAO.value > 0;
      if (wantAO) drawOcclusion(chain, passRenderer, finalUniforms, finalUniforms.uAO.value);
      else if (particlesShown(chain.fxScene)) drawOcclusion(chain, passRenderer, finalUniforms, 0);
      drawParticlesOver(chain, passRenderer, sceneRT);
      if (taa) steadyLens();
      const eyeEvery = Math.max(1, post.eyeEvery | 0),
        eyePhase = eyeEvery > 2 ? 2 : 1;
      if (eye.last === 0 || eyeEvery <= 1 || chain.getFrame() % eyeEvery === eyePhase) adaptEye(passRenderer, sceneRT.texture);
      finalUniforms.tEye.value = eye.level;
      finalUniforms.uEye.value.x = chain.expectedLogLuminance();
      drawFocus(chain, passRenderer);
      if (finalUniforms.uRay.value > SHAFT_LEAST) drawShafts(chain, passRenderer, finalUniforms);
    },
    dispose() {
      post.rayMat.dispose();
      post.aoMat.dispose();
      disposeFullScreen(post.rayScene);
      disposeFullScreen(post.aoScene);
      disposeFullScreen(post.dofScene);
      if (post.fxCompMat) {
        post.fxCompMat.dispose();
        disposeFullScreen(post.fxCompScene);
        post.fxCompMat = post.fxCompScene = null;
      }
    },
  };
}
