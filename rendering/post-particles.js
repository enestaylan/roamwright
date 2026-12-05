/**
 * Particles drawn over the picture the scene pass made, and what they read to fade where they meet the scene.
 * @module
 */
import * as THREE from 'three';

/**
 * The uniforms particles read to fade where they meet the scene, shared with their materials.
 * @typedef {object} SceneDepth
 * @property {{ value: THREE.Texture | null }} uDepth - The distance to what the scene drew at each pixel: the occlusion pass's
 *   half-size target, which keeps it beside the occlusion.
 * @property {{ value: THREE.Vector2 }} uDepthPx - The size of one of its pixels, as a share of it.
 * @property {{ value: number }} uSoft - 1 where there is such a depth to fade by (only with post-processing), else 0.
 */

/**
 * Make the uniforms particles read to fade where they meet the scene, none set yet.
 * @returns {SceneDepth}
 */
export function createSceneDepth() {
  return { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } };
}

// Whether any particle is alive (empty pools have their visibility turned off).
function particlesShown(fxScene) {
  const list = fxScene.children;
  for (let i = 0; i < list.length; i++) if (list[i].visible) return true;
  return false;
}

/**
 * Draw the particles over what is in `target` (null: the screen), without clearing it. Over a target of one sample a pixel they
 * fade by the depth the occlusion pass has just kept; without post-processing, or over a multisampled target, they meet the
 * scene hard, as its depth is not read (a multisampled target's colour is resolved again after them, its depth is not).
 * @param {import('./post.js').PostChain} chain - The chain: its `fxScene`, `camera`, `post` and `sceneDepth`.
 * @param {THREE.WebGLRenderer} passRenderer - The renderer to draw with.
 * @param {THREE.WebGLRenderTarget | null} target - What to draw over.
 */
export function drawParticlesOver(chain, passRenderer, target) {
  const { post, sceneDepth } = chain;
  if (!particlesShown(chain.fxScene)) return;
  const soft = target !== null && !post.samples;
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
