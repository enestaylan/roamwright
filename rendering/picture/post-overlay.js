/**
 * What is drawn over the finished picture at the screen's full size, whatever size the world is drawn at: names and marks,
 * depth-tested against the scene and graded as the picture is.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

// After the grade, a sprite's colour is graded as the picture's was, and its alpha made right for blending over colour the final
// pass has already encoded for the screen.
const OVER_ENCODED = `/* glsl */
  if (uGraded > 0.5) {
    gl_FragColor.rgb = gradeTail(gl_FragColor.rgb, gl_FragCoord.xy * uScreenPx);
    gl_FragColor.a = 1.0 - pow(1.0 - gl_FragColor.a, 1.0 / 2.2);
  }`;

/**
 * Make the overlay drawn over the picture at full size.
 * @param {object} parts
 * @param {THREE.WebGLRenderer} parts.renderer - The renderer the overlay is drawn with.
 * @param {THREE.Camera} parts.camera - The camera the overlay is seen through.
 * @param {import('./post.js').PostGrade} parts.grade - The grade's uniforms, shared with the final pass.
 * @param {string} parts.gradeText - The grade's shader text (`post-shaders.js`'s `GRADE`), which defines `gradeTail`.
 * @param {boolean} [parts.shareSizePrograms=true] - Select perspective sizing by a uniform so both sprite forms share a program.
 * @returns {{ overlay: THREE.Scene, drawnAtFullSize: (sprite: THREE.Sprite) => void, drawOverlay: () => void }} The overlay's
 *   scene; `drawnAtFullSize` adds a sprite to it, patching its material to be graded as the picture is (while post-processing
 *   is on; else as the canvas does); `drawOverlay` draws it over the picture on the screen, without clearing.
 */
export function createOverlay({ renderer, camera, grade, gradeText, shareSizePrograms = true }) {
  const overlay = new THREE.Scene();
  function drawnAtFullSize(sprite) {
    const material = sprite.material;
    // Three skips this scale for a screen-fixed sprite. Include it in both programs and select it by a uniform instead.
    const perspectiveSize = material.sizeAttenuation ? 0 : 1;
    if (shareSizePrograms) material.sizeAttenuation = false;
    material.onBeforeCompile = shader => {
      if (shareSizePrograms) {
        shader.uniforms.uPerspectiveSize = { value: perspectiveSize };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uPerspectiveSize;')
          .replace(
            'if ( isPerspective ) scale *= - mvPosition.z;',
            'if ( isPerspective ) scale *= mix( 1.0, - mvPosition.z, uPerspectiveSize );',
          );
      }
      Object.assign(shader.uniforms, grade);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform float uGraded; uniform vec2 uScreenPx;\n${gradeText}\nvoid main() {`)
        .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>\n${OVER_ENCODED}`);
    };
    material.customProgramCacheKey = () => 'drawn-at-full-size';
    overlay.add(sprite);
  }
  function drawOverlay() {
    const clears = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(overlay, camera);
    renderer.autoClear = clears;
  }
  return { overlay, drawnAtFullSize, drawOverlay };
}
