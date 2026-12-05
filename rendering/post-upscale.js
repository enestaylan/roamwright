/**
 * The upscale at the end of the post-processing chain. Where a device cannot hold its preset at the picture's size, the world
 * is drawn smaller (`post.scale` of each side) and brought up to the picture's size after the final pass, by an edge-adaptive
 * upscale and a sharpening pass (the method of AMD's FSR 1). Its targets exist only while the world is drawn smaller.
 * @module
 */
import * as THREE from 'three';
import { EASU_FS, QUAD_VS, RCAS_FS } from './post-shaders.js';

// how far below its fullest the upscale's sharpening is held, in stops (0 is the strongest; FSR suggests about 0.2)
const SHARPEN_STOPS = 0.25;

/**
 * The upscale's two passes and their targets.
 * @typedef {object} Upscale
 * @property {THREE.WebGLRenderTarget | null} low - The graded picture at the drawn size, while the world is drawn smaller.
 * @property {THREE.WebGLRenderTarget | null} full - The picture after the first pass, at the screen's size, while it is.
 * @property {THREE.ShaderMaterial} easu - The first pass: the edge-adaptive upscale.
 * @property {THREE.ShaderMaterial} rcas - The second pass: sharpening, onto the screen.
 */

const upscaleTarget = () =>
  new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

/**
 * Make the upscale's two passes, with no targets until the world is drawn smaller.
 * @param {{ value: number }} uTime - The clock the chain's grading shares, which the sharpening's dither reads.
 * @returns {Upscale}
 */
export function createUpscale(uTime) {
  return {
    low: null,
    full: null,
    easu: new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: QUAD_VS,
      fragmentShader: EASU_FS,
      uniforms: { tSrc: { value: null }, uSrcSize: { value: new THREE.Vector2(1, 1) } },
    }),
    rcas: new THREE.ShaderMaterial({
      depthFunc: THREE.AlwaysDepth,
      vertexShader: QUAD_VS,
      fragmentShader: RCAS_FS,
      uniforms: {
        tSrc: { value: null },
        tDepth: { value: null },
        uPx: { value: new THREE.Vector2(1, 1) },
        uSharp: { value: Math.pow(2, -SHARPEN_STOPS) },
        uTime,
      },
    }),
  };
}

/**
 * Size the upscale for a world drawn at `drawnWidth` x `drawnHeight` pixels on a screen of `width` x `height`: its targets are
 * made when the world is first drawn smaller than the screen, and let go when it is drawn at the screen's size again.
 * @param {Upscale} upscale - The upscale.
 * @param {number} drawnWidth - Pixels across the world is drawn at.
 * @param {number} drawnHeight - Pixels down.
 * @param {number} width - Pixels across the screen.
 * @param {number} height - Pixels down.
 */
export function sizeUpscale(upscale, drawnWidth, drawnHeight, width, height) {
  const smaller = drawnWidth < width || drawnHeight < height;
  if (smaller !== !!upscale.low) {
    if (smaller) {
      upscale.low = upscaleTarget();
      upscale.full = upscaleTarget();
    } else {
      upscale.low.dispose();
      upscale.full.dispose();
      upscale.low = upscale.full = null;
    }
  }
  if (!smaller) return;
  upscale.low.setSize(drawnWidth, drawnHeight);
  upscale.full.setSize(width, height);
  upscale.easu.uniforms.tSrc.value = upscale.low.texture;
  upscale.easu.uniforms.uSrcSize.value.set(drawnWidth, drawnHeight);
  upscale.rcas.uniforms.tSrc.value = upscale.full.texture;
  upscale.rcas.uniforms.uPx.value.set(1 / width, 1 / height);
}

/**
 * Bring the picture in `upscale.low` up to the screen: upscaled into `upscale.full`, then sharpened onto the screen.
 * @param {Upscale} upscale - The upscale, sized for a world drawn smaller.
 * @param {THREE.WebGLRenderer} passRenderer - The renderer to draw with.
 * @param {{ easu: THREE.Scene, rcas: THREE.Scene }} quads - The full-screen quads of the two passes.
 * @param {THREE.Camera} camera - The camera the quads are drawn through.
 */
export function drawUpscale(upscale, passRenderer, quads, camera) {
  passRenderer.setRenderTarget(upscale.full);
  passRenderer.render(quads.easu, camera);
  passRenderer.setRenderTarget(null);
  passRenderer.render(quads.rcas, camera);
}
