/**
 * The targets of the post-processing chain: the scene's, the half-size ones that occlusion, light shafts and depth of field
 * draw into, and the composer's own; and their release when the chain is built anew. The bloom's and the upscale's are made by
 * their own passes, the running picture's by the temporal anti-aliasing.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

/**
 * Make a target of packed floats with no alpha (32 bits a pixel, against 64 for half floats with alpha): the colour of the
 * scene, of its depth of field and of the bloom's levels. After tone mapping its 6-bit mantissas are finer than an 8-bit
 * screen.
 * @param {number} width - Pixels across.
 * @param {number} height - Pixels down.
 * @param {object} [options] - More of `THREE.WebGLRenderTarget`'s options (`depthBuffer`, `samples`).
 * @returns {THREE.WebGLRenderTarget}
 */
export function packedTarget(width, height, options) {
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, format: THREE.RGBFormat, ...options });
  target.texture.internalFormat = 'R11F_G11F_B10F';
  return target;
}

/**
 * Make the chain's targets, each at its smallest until `sizePost` sizes it, onto the shared records: the depth of field's
 * (`dof.target`), the scene's (`post.sceneRT`, with its depth texture and `samples` of anti-aliasing), the composer's own
 * (`post.composer`, from `createComposer`), and the half-size targets of the light shafts (`post.rayRT`), the sky mask they
 * are cast from (`post.maskRT`) and the occlusion (`post.aoRT`, which keeps the scene's depth beside it).
 *
 * @param {import('./post.js').PostRecord} post - The chain's record.
 * @param {{ target: THREE.WebGLRenderTarget | null }} dof - The depth of field's state (`dof.js`).
 * @param {number} samples - Samples a pixel of the scene's target (0: one sample).
 * @param {(target: THREE.WebGLRenderTarget) => object} createComposer - Makes an `EffectComposer` on the target given.
 * @param {boolean} [halfResParticles=false] - Whether particles are drawn into a target of half the size, which costs a quarter of the
 *   pixels.
 */
export function createChainTargets(post, dof, samples, createComposer, halfResParticles = false) {
  dof.target = packedTarget(2, 2, { depthBuffer: false });
  // Only the scene itself is drawn into a multisampled target (with its depth, read back for ambient occlusion): writing,
  // resolving and reading it is the larger part of post-processing's cost, hence its packed colour.
  const sceneRT = (post.sceneRT = packedTarget(4, 4, { samples }));
  sceneRT.depthTexture = new THREE.DepthTexture(4, 4);
  sceneRT.depthTexture.type = THREE.UnsignedIntType;
  // The composer's own buffers stay at their smallest: no pass reads or writes them (shader warm-up renders into one).
  post.composer = createComposer(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  post.composer.renderTarget1.setSize = post.composer.renderTarget2.setSize = function () {};
  post.rayRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false });
  post.maskRT = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RedFormat, depthBuffer: false });
  post.aoRT = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    format: THREE.RGFormat,
    depthBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  // Half-size intermediate target for the separable bilateral blur of AO (never full-size).
  post.aoBlurRT = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    format: THREE.RGFormat,
    depthBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  post.fxRT = halfResParticles ? new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }) : null;
}

/**
 * Let go of the chain's passes, composer and targets, the bloom's and the running picture's, before the chain is built anew.
 * @param {import('./post.js').PostRecord} post - The chain's record.
 * @param {{ target: THREE.WebGLRenderTarget }} dof - The depth of field's state (`dof.js`).
 * @param {() => void} disposeHistory - Lets the running picture's targets go (`taa.js`).
 */
export function releaseChain(post, dof, disposeHistory) {
  for (const pass of post.composer.passes) pass.dispose();
  post.composer.dispose();
  post.sceneRT.dispose();
  post.aoRT.dispose();
  post.aoBlurRT.dispose();
  post.rayRT.dispose();
  post.maskRT.dispose();
  post.fxRT?.dispose();
  post.fxRT = null;
  dof.target.dispose();
  disposeHistory();
}
