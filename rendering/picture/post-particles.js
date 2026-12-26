/**
 * Particles drawn over the picture the scene pass made, and what they read to fade where they meet the scene.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { QUAD_VS } from './post-shaders.js';

const _clearColor = new THREE.Color();
const _saved = []; // reusable per-child blend/depth state records (zero per-frame allocation)

/**
 * The uniforms particles read to fade where they meet the scene, shared with their materials.
 * @typedef {object} SceneDepth
 * @property {{ value: THREE.Texture | null }} uDepth - The distance to what the scene drew at each pixel: the occlusion pass's
 *   half-size target, which keeps it beside the occlusion.
 * @property {{ value: THREE.Vector2 }} uDepthPx - The size of one of its pixels, as a share of it.
 * @property {{ value: number }} uSoft - 1 where particles draw full-size over half-size depth, 2 where particles draw into a
 *   half-size target matching `uDepth`, else 0.
 */

/**
 * Make the uniforms particles read to fade where they meet the scene, none set yet.
 * @returns {SceneDepth}
 */
export function createSceneDepth() {
  return { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } };
}

/**
 * Composite material blending a half-resolution premultiplied-transmittance particle target (`rgb` accumulated colour/glow,
 * `a` remaining transmittance) over the full-size HDR scene target.
 * @param {THREE.Texture} texture - Half-resolution particle target texture.
 * @returns {THREE.ShaderMaterial}
 */
export function createParticleCompositeMaterial(texture) {
  return new THREE.ShaderMaterial({
    uniforms: { tFx: { value: texture } },
    vertexShader: QUAD_VS,
    fragmentShader: 'uniform sampler2D tFx; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tFx, vUv); }',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendEquationAlpha: THREE.AddEquation,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
}

/**
 * Whether any particle pool in `fxScene` currently has live visible particles.
 * @param {THREE.Scene} fxScene - Particle overlay scene.
 * @returns {boolean}
 */
export function particlesShown(fxScene) {
  const list = fxScene.children;
  for (let i = 0; i < list.length; i++) if (list[i].visible) return true;
  return false;
}

/**
 * Runs `draw` with the particles' materials set as they draw into the half-size target: premultiplied colour, alpha keeping
 * the transmittance, no depth test; puts them back after it. A card builds a pipeline per blend state, so a warm draw meant
 * to build the pipelines of that pass (rendering/loading/warm-pipelines.js) is run inside this too.
 * @param {THREE.Scene} fxScene - The particles' scene (its children's materials are set).
 * @param {() => void} draw - The draw.
 */
export function asHalfSizeParticles(fxScene, draw) {
  const list = fxScene.children;
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    const mat = list[i].material;
    if (!mat) continue;
    let rec = _saved[count];
    if (!rec)
      _saved[count] = rec = { mat: null, blending: 0, blendSrc: 0, blendDst: 0, blendSrcAlpha: 0, blendDstAlpha: 0, depthTest: true };
    rec.mat = mat;
    rec.blending = mat.blending;
    rec.blendSrc = mat.blendSrc;
    rec.blendDst = mat.blendDst;
    rec.blendSrcAlpha = mat.blendSrcAlpha;
    rec.blendDstAlpha = mat.blendDstAlpha;
    rec.depthTest = mat.depthTest;
    count++;
    const add = mat.blending === THREE.AdditiveBlending;
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = add ? THREE.OneFactor : THREE.SrcAlphaFactor;
    mat.blendDst = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    mat.depthTest = false;
  }
  try {
    draw();
  } finally {
    for (let i = 0; i < count; i++) {
      const rec = _saved[i],
        mat = rec.mat;
      mat.blending = rec.blending;
      mat.blendSrc = rec.blendSrc;
      mat.blendDst = rec.blendDst;
      mat.blendSrcAlpha = rec.blendSrcAlpha;
      mat.blendDstAlpha = rec.blendDstAlpha;
      mat.depthTest = rec.depthTest;
      rec.mat = null;
    }
  }
}

/**
 * The target the particles draw into on their own, when they do: the half-size one, where the chain keeps it and the scene's
 * target has one sample a pixel; else null (they draw over the scene's target, as they are).
 * @param {import('./post.js').PostChain} chain - The chain.
 * @returns {THREE.WebGLRenderTarget | null}
 */
export function halfSizeParticlesTarget(chain) {
  const { post } = chain;
  return post.on && chain.halfResParticles && post.fxRT && post.fxCompScene && post.sceneRT && !post.samples ? post.fxRT : null;
}

// Draw particles into the half-resolution target with premultiplied colour + transmittance alpha, then composite onto `target`.
function drawHalfResParticles(chain, passRenderer, target) {
  const { post, sceneDepth } = chain;
  sceneDepth.uSoft.value = 2;
  sceneDepth.uDepth.value = post.aoRT.texture;
  sceneDepth.uDepthPx.value.set(1 / post.aoRT.width, 1 / post.aoRT.height);
  const clears = passRenderer.autoClear,
    resolves = target?.resolveDepthBuffer,
    prevAlpha = passRenderer.getClearAlpha();
  passRenderer.getClearColor(_clearColor);
  passRenderer.autoClear = false;
  passRenderer.setClearColor(0x000000, 1);
  passRenderer.setRenderTarget(post.fxRT);
  passRenderer.clear(true, false, false);
  asHalfSizeParticles(chain.fxScene, () => passRenderer.render(chain.fxScene, chain.camera));
  passRenderer.setClearColor(_clearColor, prevAlpha);
  if (target) target.resolveDepthBuffer = false;
  passRenderer.setRenderTarget(target);
  passRenderer.render(post.fxCompScene, post.aoCam);
  if (target) target.resolveDepthBuffer = resolves;
  passRenderer.autoClear = clears;
}

/**
 * Draw the particles over what is in `target` (null: the screen), without clearing it. Over a target of one sample a pixel they
 * fade by the depth the occlusion pass has just kept; when `halfResParticles` is enabled on the chain they render into the
 * half-size `post.fxRT` target and composite bilinearly over `target` for a 4x fragment reduction.
 * @param {import('./post.js').PostChain} chain - The chain: its `fxScene`, `camera`, `post` and `sceneDepth`.
 * @param {THREE.WebGLRenderer} passRenderer - The renderer to draw with.
 * @param {THREE.WebGLRenderTarget | null} target - What to draw over.
 */
export function drawParticlesOver(chain, passRenderer, target) {
  const { post, sceneDepth } = chain;
  if (!particlesShown(chain.fxScene)) return;
  const soft = target !== null && !post.samples;
  if (soft && chain.halfResParticles && post.fxRT && post.fxCompScene) {
    drawHalfResParticles(chain, passRenderer, target);
    return;
  }
  sceneDepth.uSoft.value = soft ? 1 : 0;
  if (soft) {
    sceneDepth.uDepth.value = post.aoRT.texture;
    sceneDepth.uDepthPx.value.set(1 / post.aoRT.width, 1 / post.aoRT.height);
  }
  const clears = passRenderer.autoClear,
    resolves = target?.resolveDepthBuffer;
  passRenderer.autoClear = false;
  if (target) target.resolveDepthBuffer = false;
  passRenderer.setRenderTarget(target);
  passRenderer.render(chain.fxScene, chain.camera);
  if (target) target.resolveDepthBuffer = resolves;
  passRenderer.autoClear = clears;
}
