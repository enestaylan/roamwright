/**
 * The scene's depth made small, for an ambient occlusion that is worked out at that size anyway: it reads the depth up to seventeen
 * times a pixel all over a patch of the picture, and out of a large picture nearly every one of those reads goes past the card's cache.
 * It is half the size of the picture, and a third where the picture is very large: shade that soft shows no more in finer pixels.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { QUAD_VS } from './post-shaders.js';
import { disposeFullScreen, fullScreen } from './post-quad.js';

const LARGE = 1800; // rows from which on a picture has a third: its occlusion is then as fine as that of a picture of 1,440 rows

/**
 * How many texels of the picture lie between two of its small depth, each way.
 *
 * @param {number} height The picture's rows, pixels.
 * @returns {number} Two, or three from 1,800 rows on.
 */
export const texelsApart = height => (height >= LARGE ? 3 : 2);

// One texel of every four or nine, the middle one where there is one, and not their mean: a mean depth at an outline belongs to nothing
// that is there.
const PICK_FS = /* glsl */ `uniform sampler2D tDepth; uniform vec2 uPick;
  void main() { gl_FragColor = vec4(texelFetch(tDepth, min(ivec2(floor(gl_FragCoord.xy) * uPick.x + uPick.y), textureSize(tDepth, 0) - 1), 0).r); }`;

/**
 * Makes the pass that takes the depth down.
 *
 * @param {THREE.Texture} depth The scene's depth.
 * @returns {{ material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget, uniforms: { tDepth: { value: THREE.Texture }, uFullPx: { value: THREE.Vector2 }, uPick: { value: THREE.Vector2 } }, setSize:
 *   (width: number, height: number, apart: number) => void, draw: (renderer: THREE.WebGLRenderer, camera: THREE.Camera, texel:
 *   THREE.Vector2) => void, dispose: () => void }} `uniforms` are what the occlusion's shader reads of it: the depth, a texel of
 *   the picture, and which texels were taken, so many apart and the how manieth of them. `material` draws into `target`. `setSize` takes the small size and the texels
 *   between two of it ({@link texelsApart}), `draw` the size of a texel of the picture, 0 to 1.
 */
export function createSmallDepth(depth) {
  const pick = new THREE.Vector2(2, 0),
    target = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.FloatType,
      format: THREE.RedFormat,
      depthBuffer: false,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    }),
    material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: QUAD_VS,
      fragmentShader: PICK_FS,
      uniforms: { tDepth: { value: depth }, uPick: { value: pick } },
    }),
    uniforms = { tDepth: { value: target.texture }, uFullPx: { value: new THREE.Vector2(0.001, 0.001) }, uPick: { value: pick } },
    scene = fullScreen(material);
  return {
    material,
    target,
    uniforms,
    setSize(width, height, apart) {
      target.setSize(width, height);
      pick.set(apart, Math.floor((apart - 1) / 2));
    },
    draw(renderer, camera, texel) {
      uniforms.uFullPx.value.copy(texel);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      material.dispose();
      disposeFullScreen(scene);
    },
  };
}
