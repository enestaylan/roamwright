/**
 * How a town of today is brought to the screen: the engine's chain of passes, for the dark where things meet, the glow of lamps at night
 * and smooth edges, gathered over several frames.
 *
 * ```js
 * const picture = createCityPicture({ renderer, scene, camera });
 * picture.draw(seconds); // each frame, in place of `renderer.render`
 * ```
 *
 * @level world
 * @need a town of today brought to the screen, with its dark corners and the glow of its lamps
 * @module
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { createPostProcessing } from '../picture/post.js';

/**
 * Builds the chain.
 *
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer The renderer.
 * @param {THREE.Scene} o.scene The scene.
 * @param {THREE.PerspectiveCamera} o.camera The camera.
 * @returns {{ draw: (seconds: number) => void, size: () => void }} `draw` draws a frame, `size` fits the passes to the canvas.
 */
export function createCityPicture({ renderer, scene, camera }) {
  const skyMask = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader:
        'uniform sampler2D tDepth; uniform vec2 uPx; void main() { gl_FragColor = vec4(vec3(1.0 - step(0.9999, texture2D(tDepth, gl_FragCoord.xy * uPx).r)), 1.0); }',
    }),
  );
  let frame = 0;
  const { post, setPost, sizePost } = createPostProcessing({
      renderer,
      scene,
      camera,
      fxScene: new THREE.Scene(),
      skyMask,
      getFrame: () => frame,
      occlusionSmallDepth: true,
      contactRadius: 0.5,
      contactStrength: () => 1.1,
      adaptationStrength: 0,
      bloom: { strength: 0.34 },
      grade: { contrast: 0.1, vignette: 0.1 },
      createComposer: target => new EffectComposer(renderer, target),
    }),
    drawing = new THREE.Vector2();
  // the running picture smooths leaves, railings and far windows, whose edges lie within a face and not at its rim, where several
  // samples a pixel do nothing and cost more
  setPost(true, 0, true);
  // the dark where things meet reaches a forearm's length: at its full strength an arm at someone's side draws a stain on a pale shirt
  post.final.uniforms.uAO.value = 0.5;

  return {
    size() {
      renderer.getDrawingBufferSize(drawing);
      sizePost(drawing.x, drawing.y);
    },
    draw(seconds) {
      frame++;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
        { uniforms } = post.final;
      uniforms.uAspect.value = camera.aspect;
      uniforms.uTan.value.set(tan * camera.aspect, tan);
      uniforms.uExposure.value = renderer.toneMappingExposure;
      post.composer.render(seconds);
    },
  };
}
