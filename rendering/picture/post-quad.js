/**
 * The quad a post-processing pass draws with: one plane covering the screen, and the camera that frames it.
 *
 * ```js
 * const pass = fullScreen(new THREE.ShaderMaterial());
 * renderer.render(pass, quadCamera());
 * ```
 *
 * @level part
 * @need a pass of my own over the finished picture
 * @module
 */
import * as THREE from 'three';

/**
 * Make a scene of one quad that covers the screen, drawn with `material`, for a post-processing pass.
 * @param {THREE.Material | null} material - What the quad is drawn with; null where the pass sets it before each draw.
 * @returns {THREE.Scene} The scene, its quad its only child and never culled.
 */
export function fullScreen(material) {
  const passScene = new THREE.Scene(),
    fullscreenQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  fullscreenQuad.frustumCulled = false;
  passScene.add(fullscreenQuad);
  return passScene;
}

/**
 * Let go of the geometry made by `fullScreen`. Its material is owned separately: some passes share one with another pass or
 * with the chain that outlives them.
 * @param {THREE.Scene} passScene - The scene made by `fullScreen`.
 */
export function disposeFullScreen(passScene) {
  passScene.children[0].geometry.dispose();
}

/**
 * Make the camera a full-screen quad is drawn through: an orthographic view of the square from -1 to 1.
 * @returns {THREE.OrthographicCamera}
 */
export function quadCamera() {
  return new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
